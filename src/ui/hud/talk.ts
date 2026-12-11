// The city's voice: Kandela bubble (non-modal dialogues and Geruechte), the modal dialogue with choices, the tutorial coach card with the
// prologue prompts (fire colour, settlement name) and the coach marks (spotlight on a UiAnchorId or a world cell). ARCHITECTURE 15.4.
import type { SpeakerId, TutorialStepDef } from '../../core/content';
import type { Cell } from '../../core/types';
import { MAP_W } from '../../core/constants';
import { OCC_BLOCKED } from '../../core/derived';
import { has, t } from '../../core/strings';
import { Button, Icon, Modal, Portrait, Scope, Swatches, TextField, Typewriter, h, onTap, uiLayer } from '../kit';
import { suggestAccents, suggestName } from './model';
import type { Hud } from './shared';
import { fresh, reasonText } from './shared';

// CONTRACT-GAP: content has no settlement name suggestions; they are authored as hud.prompt.name.s.<n>
export const NAME_SUGGESTIONS = 16;
const GERUECHT_EVERY_MS = 150_000;
const GERUECHT_SHOW_MS = 9_000;

function speakerName(hud: Hud, speaker: SpeakerId): string {
  return t('speaker.' + speaker, hud.game.view.q.narrative.tokens());
}
function line(hud: Hud, key: string): string {
  return t(key, { ...hud.game.view.q.narrative.tokens(), Name: hud.game.view.state.settings.name, n: hud.game.view.clock.day + 1 });
}

// ------------------------------------------------------------------------------------------------ bubble

interface Voice { key: string; speaker: SpeakerId; lines: string[]; inbox: number | null; auto: boolean }

/** Kandela bubble above the navigation: non-modal dialogues (acked when read), modal ones open the dialogue screen, plus occasional Geruechte. */
export function mountVoice(hud: Hud, scope: Scope, slot: HTMLElement): void {
  const { game, ui } = hud;
  const queue: Voice[] = [];
  const seen = new Set<number>();
  let current: { v: Voice; i: number; s: Scope; el: HTMLElement; timer: number } | null = null;
  let lastVoiceAt = Date.now();
  let rumour = 0;

  const close = (): void => {
    if (!current) return;
    clearTimeout(current.timer);
    current.s.dispose();
    current.el.remove();
    current = null;
    lastVoiceAt = Date.now();
  };
  const finish = (): void => {
    const v = current?.v;
    close();
    if (v && v.inbox !== null) game.dispatch({ type: 'story/ack', inbox: v.inbox });
    next();
  };
  const show = (): void => {
    if (!current) return;
    const { v, i, s } = current;
    const text = h('div.hud-bubble__text');
    text.appendChild(Typewriter(s, v.lines[i] ?? '', { cps: 52, blip: v.speaker === 'ki' }));
    const more = v.lines.length > 1 ? h('span.hud-bubble__page', null, `${i + 1}/${v.lines.length}`) : null;
    const body = h('div.hud-bubble__body', null, h('div.hud-bubble__who', null, speakerName(hud, v.speaker), more), text);
    current.el.replaceChildren(Portrait(v.speaker, 40), body, h('span.hud-bubble__next', null, Icon(i + 1 < v.lines.length ? 'chevron' : 'check', 18)));
    clearTimeout(current.timer);
    // a non-modal line never blocks the map: it turns its own page after a reading time (or on a tap) and leaves after the last one
    const readMs = v.auto ? GERUECHT_SHOW_MS : 3500 + (v.lines[i] ?? '').length * 55;
    current.timer = window.setTimeout(() => {
      if (!current || current.v !== v) return;
      if (current.i + 1 < v.lines.length) { current.i += 1; show(); } else finish();
    }, readMs);
  };
  const next = (): void => {
    if (current || queue.length === 0 || game.mode !== 'game') return;
    const v = queue.shift()!;
    const s = scope.child();
    const el = h('button.hud-bubble', { type: 'button', 'data-anchor': 'hud.bubble', 'data-speaker': v.speaker, 'aria-live': 'polite' });
    current = { v, i: 0, s, el, timer: 0 };
    onTap(el, () => {
      if (!current) return;
      const typing = el.querySelector('.k-type');
      if (typing && typing.textContent !== (current.v.lines[current.i] ?? '')) { (typing as HTMLElement).click(); return; }
      if (current.i + 1 < current.v.lines.length) { current.i += 1; show(); return; }
      finish();
    }, { sfx: 'ui.tap' });
    slot.appendChild(el);
    if (v.speaker === 'ki') hud.audio.play('ki.blip');
    show();
  };

  /** Pulls pending inbox items: modal ones (or any with choices) go to the dialogue screen, the rest to the bubble. */
  const pull = (): void => {
    if (game.mode !== 'game') return;
    for (const { item, def } of game.view.q.narrative.inbox()) {
      if (seen.has(item.id)) continue;
      if (def.modal || (def.choices && def.choices.length > 0)) {
        if (!ui.isOpen('dialogue')) { seen.add(item.id); ui.open('dialogue', { inbox: item.id }); }
        continue;
      }
      seen.add(item.id);
      const lines: string[] = [];
      for (let n = 1; n <= def.lines; n++) lines.push(line(hud, 'dlg.' + def.id + '.' + n));
      queue.push({ key: 'dlg.' + item.id, speaker: def.speaker, lines, inbox: item.id, auto: false });
    }
    next();
  };
  scope.on(game.events, 'story/dialogue', pull);
  scope.on(game.app, 'app/simReplaced', () => { queue.length = 0; seen.clear(); close(); queueMicrotask(pull); });
  // the dialogue screen closes -> look again (the next modal one may be waiting)
  scope.bind(() => ui.isOpen('dialogue'), (open) => { if (!open) pull(); });
  // Geruechte: one rumour now and then, only while nothing else speaks and no tutorial step is shown
  scope.bind(() => (Date.now() / 5000) | 0, () => {
    if (game.mode !== 'game' || current || queue.length > 0) return;
    if (game.view.q.narrative.tutorial() || Date.now() - lastVoiceAt < GERUECHT_EVERY_MS) return;
    const chapter = game.view.state.story.chapter;
    const pool = game.view.content.ambient.geruechte.filter((g) => g.chapter <= chapter).flatMap((g) => g.keys).filter((k) => has(k));
    const recent = game.view.content.ambient.geruechte.find((g) => g.chapter === chapter)?.keys.filter((k) => has(k)) ?? [];
    const list = recent.length > 0 && rumour % 3 !== 2 ? recent : pool;
    if (list.length === 0) return;
    const key = list[(game.view.state.seed + rumour * 7) % list.length]!;
    rumour += 1;
    queue.push({ key, speaker: 'bewohner', lines: [line(hud, key)], inbox: null, auto: true });
    next();
  });
  queueMicrotask(pull);
}

// ------------------------------------------------------------------------------------------------ dialogue screen

export function registerDialogue(hud: Hud): void {
  const { ui, game, audio } = hud;
  ui.register({
    id: 'dialogue', layer: 'modal',
    create(_ui, params) {
      const scope = new Scope();
      const inbox = (params as { inbox?: number } | undefined)?.inbox ?? -1;
      const found = game.view.q.narrative.inbox().find((x) => x.item.id === inbox);
      audio.setScene('dialogue');
      scope.add(() => audio.setScene('game'));
      if (!found) {
        queueMicrotask(() => ui.close('dialogue'));
        return { el: h('div'), scope };
      }
      const { def } = found;
      const lines: string[] = [];
      for (let n = 1; n <= def.lines; n++) lines.push(line(hud, 'dlg.' + def.id + '.' + n));
      let i = 0;
      const text = h('div.hud-dlg__text');
      const page = h('span.hud-dlg__page');
      const actions = h('div.hud-dlg__actions');
      const ack = (choice?: string): void => {
        const r = game.dispatch({ type: 'story/ack', inbox, ...(choice ? { choice } : {}) });
        if (!r.ok) { ui.toast(reasonText(r), { kind: 'warn' }); return; }
        ui.close('dialogue');
      };
      const render = (): void => {
        const s = fresh(scope, text);
        text.replaceChildren(Typewriter(s, lines[i] ?? '', { cps: 48, blip: def.speaker === 'ki' }));
        page.textContent = lines.length > 1 ? `${i + 1}/${lines.length}` : '';
        actions.replaceChildren();
        const last = i + 1 >= lines.length;
        if (!last) {
          actions.appendChild(Button(s, { label: t('btn.next'), kind: 'primary', anchor: 'dialogue.next', onTap: () => { s.dispose(); i += 1; render(); } }));
          return;
        }
        if (def.choices && def.choices.length > 0) {
          for (const c of def.choices) {
            const key = 'dlg.' + def.id + '.choice.' + c.id;
            const allowed = (): boolean => game.can({ type: 'story/ack', inbox, choice: c.id }).ok;
            const b = Button(s, { label: line(hud, key), anchor: 'dialogue.choice.' + c.id, disabled: () => !allowed(), onTap: () => ack(c.id) });
            b.classList.add('hud-dlg__choice');
            actions.appendChild(b);
          }
        } else {
          actions.appendChild(Button(s, { label: t('btn.ok'), kind: 'primary', anchor: 'dialogue.ok', onTap: () => ack() }));
        }
      };
      render();
      const head = h('div.hud-dlg__head', null, Portrait(def.speaker, 56), h('div.hud-dlg__who', null, h('b', null, speakerName(hud, def.speaker)), page));
      const body = h('div.hud-dlg', { 'data-speaker': def.speaker }, head, text, actions);
      onTap(text, () => { const ty = text.querySelector<HTMLElement>('.k-type'); if (ty) ty.click(); }, { sfx: null });
      const el = Modal({ dismissable: false }, body);
      return { el, scope, onBack: () => true };   // a dialogue is answered, never dismissed by back
    },
  });
}

// ------------------------------------------------------------------------------------------------ coach card and marks

function beaconCell(hud: Hud): Cell | null {
  const b = hud.game.view.state.buildings.list.find((x) => x.type === 'leuchtfeuer');
  if (!b) return null;
  const def = hud.game.view.content.buildings.leuchtfeuer;
  return { x: b.x + Math.floor(def.size[0] / 2), y: b.y + Math.floor(def.size[1] / 2) };
}

/** World cell a tutorial step points at (TutorialStepDef.cell), nearest to the Leuchtfeuer. */
export function stepCell(hud: Hud, kind: NonNullable<TutorialStepDef['cell']>): Cell | null {
  const v = hud.game.view;
  const home = beaconCell(hud);
  if (!home) return null;
  if (kind === 'leuchtfeuer') return home;
  const d2 = (c: Cell): number => (c.x - home.x) ** 2 + (c.y - home.y) ** 2;
  const best = <T>(list: readonly T[], at: (x: T) => Cell): Cell | null => {
    let out: Cell | null = null;
    let bd = Infinity;
    for (const x of list) { const c = at(x); const d = d2(c); if (d < bd) { bd = d; out = c; } }
    return out;
  };
  const explored = (c: Cell): boolean => v.q.light.exploredAt(c.x, c.y);
  if (kind === 'nearestRubble') {
    const cells: Cell[] = [];
    for (let r = 1; r <= 24; r++) {
      for (let y = home.y - r; y <= home.y + r; y++) for (let x = home.x - r; x <= home.x + r; x++) {
        if (Math.max(Math.abs(x - home.x), Math.abs(y - home.y)) !== r || x < 0 || y < 0 || x >= MAP_W || y >= MAP_W) continue;
        if (v.q.city.rubbleAt(x, y) && explored({ x, y }) && v.q.light.levelAt(x, y) > 0) cells.push({ x, y });
      }
    }
    // a cell with a building or ruin a few cells towards the camera hides behind it (the Leuchtfeuer tower above all):
    // point at the nearest cell the player can actually see and tap, and only fall back to a hidden one
    const cam = hud.render.camera.get();
    const sx = Math.sin(cam.yaw), sz = Math.cos(cam.yaw);
    const occ = v.derived.occupancy;
    const hidden = (c: Cell): boolean => {
      for (let k = 1; k <= 6; k++) {
        for (const side of [-0.7, 0, 0.7]) {
          const x = Math.round(c.x + sx * k + sz * side), y = Math.round(c.y + sz * k - sx * side);
          if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_W) continue;
          const o = occ[y * MAP_W + x]!;
          if (o >= 0 || (o <= -2 && o > OCC_BLOCKED)) return true;
        }
      }
      return false;
    };
    return best(cells.filter((c) => !hidden(c)), (c) => c) ?? best(cells, (c) => c);
  }
  if (kind === 'nearestRuin') {
    // a ruin counts as found when any of its cells was revealed (the city's rectLight); point at a revealed cell of it
    const seen: Cell[] = [];
    for (const r of v.derived.world.ruins) {
      if (r.landmark || v.state.ruins[r.id]?.s === 'gone') continue;
      const centre = { x: r.rect.x + (r.rect.w >> 1), y: r.rect.y + (r.rect.h >> 1) };
      let cell: Cell | null = explored(centre) ? centre : null;
      for (let y = r.rect.y; y < r.rect.y + r.rect.h && !cell; y++) for (let x = r.rect.x; x < r.rect.x + r.rect.w && !cell; x++) if (explored({ x, y })) cell = { x, y };
      if (cell) seen.push(cell);
    }
    return best(seen, (c) => c);
  }
  if (kind === 'startEcho') {
    const p = v.state.pickups.list.filter((x) => x.kind === 'echo');
    return best(p, (x) => ({ x: x.x, y: x.y })) ?? best(v.derived.world.echoSites, (x) => ({ x: x.x, y: x.y }));
  }
  const halden = v.derived.world.deposits.filter((d) => d.kind === 'schrotthalde');
  return best(halden, (d) => ({ x: d.rect.x + (d.rect.w >> 1), y: d.rect.y + (d.rect.h >> 1) }));
}

/** Anchor to spotlight: the step's anchor, or the way there (a build card lives in the build sheet: point at Bauen first). */
function resolveAnchor(hud: Hud, anchor: string): HTMLElement | null {
  const el = hud.ui.anchor(anchor);
  if (el && el.getClientRects().length > 0) return el;
  if (anchor.startsWith('build.card.')) {
    if (hud.ui.isOpen('placement')) return hud.ui.anchor('placement.confirm');
    return hud.ui.isOpen('build') ? null : hud.ui.anchor('nav.build');
  }
  return null;
}

/** The tutorial card in the HUD column (text, Zeig mir, Ueberspringen) with the prologue prompts, plus the coach marks in the coach layer. */
export function mountCoachCard(hud: Hud, scope: Scope, slot: HTMLElement): void {
  const { game, ui, render } = hud;
  let card: { key: string; s: Scope; el: HTMLElement } | null = null;
  const spot = h('div.hud-spot', { 'aria-hidden': 'true' });
  const pin = h('div.hud-pin', { 'aria-hidden': 'true' }, Icon('chevron', 22));
  const layer = uiLayer('coach');
  if (layer) { layer.append(spot, pin); scope.add(() => { spot.remove(); pin.remove(); }); }
  spot.hidden = true;
  pin.hidden = true;

  const stepKey = (): string => {
    if (game.mode !== 'game') return '';
    const tut = game.view.q.narrative.tutorial();
    return tut ? `${tut.step.id}|${tut.replay ? 1 : 0}` : '';
  };
  scope.bind(stepKey, (key) => {
    if (card) { card.s.dispose(); card.el.remove(); card = null; }
    if (!key) return;
    const tut = game.view.q.narrative.tutorial();
    if (!tut) return;
    const s = scope.child();
    const step = tut.step;
    const who = h('div.hud-coach__who', null, Icon('flame', 15), h('span', null, game.view.q.narrative.kiName()), tut.replay ? h('span.hud-coach__tag', null, t('hud.coach.guide')) : null);
    const text = h('p.hud-coach__text', null, tut.text);
    const body = h('div.hud-coach__body', null, who, text);
    const actions = h('div.hud-coach__actions');
    if (step.prompt === 'accent') body.appendChild(accentPrompt(hud, s));
    else if (step.prompt === 'name') body.appendChild(namePrompt(hud, s));
    if (step.cell || step.anchor) {
      actions.appendChild(Button(s, {
        label: t('btn.show'), icon: 'eye', anchor: 'coach.show', onTap: () => {
          if (step.cell) { const c = stepCell(hud, step.cell); if (c) void render.camera.focusCell(c.x, c.y, 34); }
          if (step.anchor?.startsWith('build.card.') && !ui.isOpen('build') && !ui.isOpen('placement')) ui.open('build');
        },
      }));
    }
    const skip = Button(s, { label: t('hud.coach.skip'), kind: 'ghost', anchor: 'coach.skip', onTap: () => {
      const r = game.dispatch({ type: 'tutorial/skip' });
      if (!r.ok) ui.toast(reasonText(r), { kind: 'warn' });
    } });
    actions.appendChild(skip);
    const el = h('div.hud-coach', { 'data-anchor': 'coach.card', 'data-step': step.id, role: 'note' }, body, actions);
    slot.appendChild(el);
    card = { key, s, el };
    hud.audio.play('ki.blip');
  });

  // coach marks follow their target at 10 Hz (transform only)
  let cellCache: { step: string; at: number; cell: Cell | null } = { step: '', at: 0, cell: null };
  const covering = [uiLayer('full'), uiLayer('modal')];
  scope.bind(() => {
    if (game.mode !== 'game') return '';
    if (covering.some((l) => l && l.childElementCount > 0)) return '';   // a full screen or a modal hides the world and the HUD: no marks over it
    const tut = game.view.q.narrative.tutorial();
    if (!tut) return '';
    const step = tut.step;
    let spotKey = '';
    if (step.anchor) {
      const a = resolveAnchor(hud, step.anchor);
      if (a) {
        const r = a.getBoundingClientRect();
        if (r.width > 0) spotKey = `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)},${Math.round(r.height)}`;
      }
    }
    let pinKey = '';
    if (step.cell && !ui.isOpen('placement')) {
      const now = Date.now();
      if (cellCache.step !== step.id || now - cellCache.at > 1500) cellCache = { step: step.id, at: now, cell: stepCell(hud, step.cell!) };
      const c = cellCache.cell;
      if (c) {
        const p = render.project(c.x + 0.5, 0, c.y + 0.5);
        if (p.visible) pinKey = `${Math.round(p.x)},${Math.round(p.y)}`;
      }
    }
    return spotKey + '|' + pinKey;
  }, (key) => {
    const [sk, pk] = key.split('|') as [string, string];
    spot.hidden = !sk;
    if (sk) {
      const [x, y, w, hh] = sk.split(',').map(Number) as [number, number, number, number];
      spot.style.transform = `translate(${x - 6}px, ${y - 6}px)`;
      spot.style.width = w + 12 + 'px';
      spot.style.height = hh + 12 + 'px';
    }
    pin.hidden = !pk;
    if (pk) {
      const [x, y] = pk.split(',').map(Number) as [number, number];
      pin.style.transform = `translate(${x}px, ${y}px)`;
    }
  });
}

function accentPrompt(hud: Hud, s: Scope): HTMLElement {
  const { game } = hud;
  const accents = game.view.content.accents;
  const ids = suggestAccents(Math.min(8, accents.length));
  let picked: number | null = null;
  const sw = Swatches(s, {
    colors: () => ids.map((i) => ({ id: i, color: accents[i]!.color })),
    active: () => picked,
    onSelect: (id) => {
      picked = id;
      const r = game.dispatch({ type: 'style/accent', accent: id });
      if (!r.ok) hud.ui.toast(reasonText(r), { kind: 'warn' });
      s.refresh();
    },
  });
  const ok = Button(s, {
    label: t('hud.prompt.accent.ok'), kind: 'primary', anchor: 'prompt.accent.ok', disabled: () => picked === null,
    onTap: () => { game.dispatch({ type: 'ui/note', id: 'accent_chosen' }); },
  });
  sw.dataset.anchor = 'prompt.accent';
  return h('div.hud-prompt', null, h('div.hud-prompt__row', null, sw, ok), h('small.hud-prompt__note', null, t('hud.prompt.accent.note')));
}

function namePrompt(hud: Hud, s: Scope): HTMLElement {
  const { game } = hud;
  let attempt = 0;
  const suggestions = Array.from({ length: NAME_SUGGESTIONS }, (_, i) => t('hud.prompt.name.s.' + i));
  let value = game.view.state.settings.name || suggestName(suggestions, game.view.state.seed, attempt);
  const field = TextField(s, { value: () => value, maxLength: 24, placeholder: t('hud.prompt.name.placeholder'), onChange: (v) => { value = v; s.refresh(); } });
  field.dataset.anchor = 'prompt.name';
  const again = Button(s, { icon: 'swap', anchor: 'prompt.name.again', onTap: () => { attempt += 1; value = suggestName(suggestions, game.view.state.seed, attempt); field.value = value; s.refresh(); } });
  again.setAttribute('aria-label', t('hud.prompt.name.again'));
  const ok = Button(s, {
    label: t('hud.prompt.name.ok'), kind: 'primary', anchor: 'prompt.name.ok', disabled: () => !game.can({ type: 'game/name', name: value }).ok,
    onTap: () => {
      const r = game.dispatch({ type: 'game/name', name: value });
      if (!r.ok) { hud.ui.toast(reasonText(r), { kind: 'warn' }); return; }
      field.blur();
      game.dispatch({ type: 'ui/note', id: 'city_named' });
      hud.ui.toast(t('hud.prompt.name.done', { name: value.trim() }), { kind: 'good', icon: 'flame' });
    },
  });
  s.listen(field, 'keydown', (ev) => { if ((ev as KeyboardEvent).key === 'Enter') ok.click(); });
  return h('div.hud-prompt', null, h('div.hud-prompt__row', null, field, again), ok);
}
