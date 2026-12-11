// Build menu, placement flow with the fixed bar, repeat-place and the rubble wipe tool (ARCHITECTURE 13.2, 15.4; GAME_DESIGN 8.0, 19).
import type { BuildCategory, BuildingId, DistrictId } from '../../core/ids';
import { DISTRICTS } from '../../core/ids';
import type { BuildingDef } from '../../core/content';
import type { PlacementCheck } from '../../core/queries';
import type { CommandResult } from '../../core/sim';
import type { Rot } from '../../core/types';
import { MAP_W } from '../../core/constants';
import { fmtNum, t } from '../../core/strings';
import { Button, CostRow, Icon, Scope, Sheet, Tabs, h, keyedList, onTap } from '../kit';
import type { BuildEntry } from './model';
import { buildCards, buildTabs, lockReason, repeatStep, ringCells } from './model';
import type { Hud } from './shared';
import { fresh, reasonText } from './shared';
import { stepCell } from './talk';

export const CATEGORY_ICON: Record<BuildCategory, string> = {
  licht: 'sun', energie: 'energy', versorgung: 'res.nahrung', wohnen: 'city', produktion: 'hammer', logistik: 'storage', wissen: 'flask', erkundung: 'map', gemeinschaft: 'people', dekor: 'star',
};
const THUMB = 96;
const SWEEP_BATCH = 32;

function districtOf(hud: Hud, x: number, y: number): DistrictId | null {
  if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_W) return null;
  const d = hud.game.view.derived.world.district[y * MAP_W + x] ?? 0;
  return d > 0 ? DISTRICTS[d - 1] ?? null : null;
}

/** Baustil index of a district for thumbnails: its Praegung's style, 4 with the Bezirksgewand, else 0. */
function styleOf(hud: Hud, d: DistrictId | null): number {
  if (!d) return 0;
  const st = hud.game.view.state.districts[d];
  if (st.gewand) return 4;
  const p = st.praegung ? hud.game.view.content.praegungen.find((x) => x.id === st.praegung) : undefined;
  return p ? p.style : 0;
}

/** Thumbnail image filled asynchronously from RenderPort.thumbnail (cached by the renderer). */
export function thumb(hud: Hud, req: Parameters<Hud['render']['thumbnail']>[0], cls = 'hud-thumb'): HTMLElement {
  const img = h('img', { alt: '', draggable: false, decoding: 'async' });
  const el = h('span', { class: cls }, img);
  el.classList.add('is-loading');
  hud.render.thumbnail(req).then((url) => { img.src = url; el.classList.remove('is-loading'); }, () => { el.classList.remove('is-loading'); el.classList.add('is-empty'); });
  return el;
}

/** Deposit / neighbour bonus at a candidate footprint, as a factor share (0.25 = +25 %), from balance.depositBonus and balance.adjacency. */
export function siteBonus(hud: Hud, building: BuildingId, rect: { x: number; y: number; w: number; h: number }): { deposit: number; neighbours: number } {
  const v = hud.game.view;
  const bal = v.content.balance;
  let deposit = 0;
  const touches = (r: { x: number; y: number; w: number; h: number }): boolean =>
    r.x <= rect.x + rect.w && rect.x <= r.x + r.w && r.y <= rect.y + rect.h && rect.y <= r.y + r.h;
  for (const kind of Object.keys(bal.depositBonus) as (keyof typeof bal.depositBonus)[]) {
    const rule = bal.depositBonus[kind];
    if (!rule.buildings.includes(building)) continue;
    for (const d of v.derived.world.deposits) {
      if (d.kind !== kind || !touches(d.rect)) continue;
      deposit = Math.max(deposit, kind === 'schrotthalde' ? d.richness - 1 : rule.mul - 1);
    }
  }
  let neighbours = 0;
  for (const rule of bal.adjacency) {
    if (!rule.buildings.includes(building)) continue;
    if (rule.district && districtOf(hud, rect.x, rect.y) !== rule.district) continue;
    let n = 0;
    for (const b of v.state.buildings.list) {
      if (!rule.neighbours.includes(b.type)) continue;
      const def = v.content.buildings[b.type];
      const w = b.rot % 2 === 0 ? def.size[0] : def.size[1];
      const hh = b.rot % 2 === 0 ? def.size[1] : def.size[0];
      if (touches({ x: b.x, y: b.y, w, h: hh })) n += 1;
    }
    neighbours = Math.max(neighbours, Math.min(rule.max, n * rule.mulPer));
  }
  return { deposit: Math.max(0, deposit), neighbours };
}

export function registerBuild(hud: Hud): void {
  const { ui, game, render } = hud;
  let tab: BuildCategory = 'licht';

  ui.register({
    id: 'build', layer: 'sheet',
    create(_ui, params) {
      const scope = new Scope();
      const view = (): typeof game.view => game.view;
      // one buildList per refresh for the whole sheet (tabs, list and every card read it)
      let cached: BuildEntry[] = [];
      let cachedAt = -1;
      const list = (): BuildEntry[] => {
        const now = Date.now();
        if (now - cachedAt > 50) { cachedAt = now; cached = view().q.city.buildList(); }
        return cached;
      };
      const focus = (params as { focus?: BuildingId } | undefined)?.focus;
      // the tutorial points at a card: open its tab
      const tut = view().q.narrative.tutorial();
      const tutCard = tut?.step.anchor?.startsWith('build.card.') ? (tut.step.anchor.slice('build.card.'.length) as BuildingId) : undefined;
      const want = focus ?? tutCard;
      if (want && view().content.buildings[want]) tab = view().content.buildings[want].category;
      const tabsHost = h('div.hud-build__tabs');
      scope.bind(() => buildTabs(list(), view().content).join(','), (ids) => {
        const cats = ids.split(',') as BuildCategory[];
        if (!cats.includes(tab)) tab = cats[0] ?? 'licht';
        const s = fresh(scope, tabsHost);
        tabsHost.replaceChildren(Tabs(s, {
          tabs: cats.map((c) => ({ id: c, label: t('cat.' + c), icon: CATEGORY_ICON[c] })),
          active: () => tab,
          onSelect: (id) => { tab = id as BuildCategory; scope.refresh(); },
        }));
      });

      // the wipe tool lives in the first tab (15.4)
      const wipe = h('button.hud-wipe', { type: 'button', 'data-anchor': 'build.sweep' }, Icon('hand', 22), h('span.hud-wipe__text', null, h('b', null, t('hud.sweep.tool')), h('small', null, t('hud.sweep.tool.desc'))), Icon('chevron', 18));
      onTap(wipe, () => { hud.setSweep(true); });
      scope.bind(() => tab === 'licht', (on) => { wipe.hidden = !on; });

      const grid = h('div.hud-build', { role: 'list' });
      keyedList(grid, scope, () => buildCards(list(), view().content, tab), (e) => e.id + (e.unlocked ? '' : '#'), (e, s) => buildCard(hud, s, e, list));
      const body = h('div.hud-build__body', null, tabsHost, wipe, grid);
      if (want) queueMicrotask(() => ui.anchor('build.card.' + want)?.scrollIntoView({ block: 'nearest' }));
      return { el: Sheet({ title: t('hud.build.title'), onClose: () => ui.close('build') }, body), scope };
    },
  });

  // ---- placement (layer sheet, no parameters: the request is handed over in hud.place)
  ui.register({
    id: 'placement', layer: 'sheet',
    create() {
      const scope = new Scope();
      const req = hud.place ?? { building: 'lichtmast' as BuildingId };
      const building = req.building;
      const movingId = req.movingId;
      const moving = movingId !== undefined ? game.view.state.buildings.list.find((b) => b.id === movingId) ?? null : null;
      const def = (): BuildingDef => game.view.content.buildings[building];
      const level = moving ? Math.max(1, moving.level) : 1;
      const isLight = (): boolean => !!def().levels[level - 1]?.light;
      let started = false;
      let placedHere = 0;

      const cell = (): { x: number; y: number; rot: Rot; check: PlacementCheck } => render.placement.cell();
      const command = (): Parameters<typeof game.can>[0] => {
        const c = cell();
        return moving ? { type: 'build/move', id: moving.id, x: c.x, y: c.y, rot: c.rot } : { type: 'build/place', building, x: c.x, y: c.y, rot: c.rot };
      };
      const verdict = (): CommandResult => {
        if (!started) return { ok: false, reason: 'invalid' };
        const c = cell();
        if (!c.check.ok) return { ok: false, reason: c.check.reason ?? 'invalid' };
        return game.can(command());
      };
      const center = (): { x: number; y: number; w: number; h: number } => {
        const c = cell();
        return c.check.rect.w > 0 ? c.check.rect : { x: c.x, y: c.y, w: def().size[0], h: def().size[1] };
      };

      // ---- info lines
      const status = h('div.hud-place__status');
      scope.bind(() => { const r = verdict(); return r.ok ? '' : reasonText(r); }, (txt) => {
        status.replaceChildren(Icon(txt ? 'alert' : 'check', 18), h('span', null, txt || t(moving ? 'hud.place.ok.move' : 'hud.place.ok')));
        status.dataset.tone = txt ? 'bad' : 'good';
      });
      const facts = h('div.hud-place__facts');
      const fact = (icon: string, text: string, tone: 'good' | 'bad' | 'normal' = 'normal'): HTMLElement => h('span.hud-fact', { 'data-tone': tone }, Icon(icon, 16), h('span', null, text));
      scope.bind(() => {
        if (!started) return '';
        const v = game.view;
        const c = cell();
        const r = center();
        const cx = r.x + (r.w >> 1), cy = r.y + (r.h >> 1);
        const parts: string[] = [String(v.q.light.levelAt(cx, cy))];
        if (isLight()) {
          const p = v.q.light.preview(building, level, c.x, c.y, c.rot);
          parts.push(`L${p.connected ? 1 : 0}:${p.newlyLit}:${p.radius}`);
        }
        const d = districtOf(hud, cx, cy);
        if (d && v.state.unlocks.features.includes('forecast')) {
          const f = v.q.light.forecastWith({ building, level, district: d });
          parts.push(`F${f.ok ? 1 : 0}:${Math.round(f.deficitLd)}`);
        }
        const b = siteBonus(hud, building, r);
        if (b.deposit > 0) parts.push(`D${Math.round(b.deposit * 100)}`);
        if (b.neighbours > 0) parts.push(`N${Math.round(b.neighbours * 100)}`);
        return parts.join('|');
      }, (key) => {
        facts.replaceChildren();
        if (!key) return;
        const [lvl, ...rest] = key.split('|') as [string, ...string[]];
        facts.appendChild(fact('sun', t('hud.place.light', { level: t('light.' + lvl) }), lvl === '0' ? 'bad' : 'normal'));
        for (const p of rest) {
          const [k, ...v] = p.slice(1).split(':');
          if (p[0] === 'L') {
            facts.appendChild(fact('beam', k === '1' ? t('hud.place.connected') : t('hud.place.unconnected'), k === '1' ? 'good' : 'bad'));
            if (Number(v[0]) > 0) facts.appendChild(fact('eye', t('hud.place.newlyLit', { n: fmtNum(Number(v[0])) }), 'good'));
          } else if (p[0] === 'F') {
            facts.appendChild(fact('moon', k === '1' ? t('hud.place.night.ok') : t('hud.place.night.bad', { n: fmtNum(Number(v[0])) }), k === '1' ? 'good' : 'bad'));
          } else if (p[0] === 'D') {
            facts.appendChild(fact('up', t('hud.place.deposit', { n: p.slice(1) }), 'good'));
          } else if (p[0] === 'N') {
            facts.appendChild(fact('people', t('hud.place.neighbours', { n: p.slice(1) }), 'good'));
          }
        }
      });
      // light preview ring + "newly lit" for light sources
      scope.bind(() => {
        if (!started || !isLight()) return '';
        const c = cell();
        const p = game.view.q.light.preview(building, level, c.x, c.y, c.rot);
        return `${p.connected ? 1 : 0}:${p.newlyLit}:${p.radius}`;
      }, (k) => {
        if (!k) { render.placement.setLightPreview(null); return; }
        const [conn, lit, radius] = k.split(':').map(Number) as [number, number, number];
        render.placement.setLightPreview({ connected: conn === 1, newlyLit: lit, radius });
      });

      // Einzug: a preserved shell fits this building exactly (-30 %)
      const einzug = h('div.hud-place__einzug');
      if (!moving) {
        scope.bind(() => game.view.q.city.einzug(building).length, (n) => {
          einzug.replaceChildren();
          if (n === 0) return;
          const go = Button(scope, {
            label: t('hud.place.einzug.go'), icon: 'ruin', anchor: 'placement.einzug', onTap: () => {
              const list = game.view.q.city.einzug(building);
              const c = cell();
              const best = list.slice().sort((a, b) => Math.hypot(a.rect.x - c.x, a.rect.y - c.y) - Math.hypot(b.rect.x - c.x, b.rect.y - c.y))[0];
              if (!best) return;
              while (render.placement.cell().rot % 2 !== best.rot % 2) render.placement.rotate();
              render.placement.moveTo(best.rect.x, best.rect.y);
            },
          });
          einzug.append(h('span.hud-badge', null, einzugBadge(hud)), h('span.hud-place__einzugtext', null, t('hud.place.einzug', { n })), go);
        });
      }

      // ---- the fixed bar (lower 40 %, each button >= 56 px)
      const confirm = Button(scope, {
        label: t('btn.confirm'), icon: 'check', kind: 'primary', anchor: 'placement.confirm',
        disabled: () => !verdict().ok,
        onTap: () => {
          const c = cell();
          const r = game.dispatch(command());
          if (!r.ok) { ui.toast(reasonText(r), { kind: 'warn' }); return; }
          const name = t('building.' + building + '.name');
          if (moving) {
            ui.toast(t('hud.toast.moved', { name }), { kind: 'good' });
            end();
            return;
          }
          placedHere += 1;
          ui.toast(placedHere > 1 ? t('hud.toast.placed.n', { name, n: placedHere }) : t('hud.toast.placed', { name }), { kind: 'good' });
          const step = repeatStep(def().size, c.rot);
          render.placement.moveTo(c.x + step.dx, c.y + step.dy);   // repeat-place: one footprint further, until cancelled
        },
      });
      const rotate = Button(scope, { icon: 'rotate', anchor: 'placement.rotate', onTap: () => render.placement.rotate() });
      scope.bind(() => def().size[0] !== def().size[1] || def().placement === 'coast', (can) => { rotate.disabled = !can; });
      const cancel = Button(scope, { label: t('btn.cancel'), icon: 'close', kind: 'ghost', anchor: 'placement.cancel', onTap: () => end() });
      rotate.setAttribute('aria-label', t('btn.rotate'));
      cancel.setAttribute('aria-label', t('btn.cancel'));
      const bar = h('div.hud-place__bar', null, cancel, rotate, confirm);

      const cost = moving ? h('span.hud-place__free', null, t('hud.place.moveFree')) : CostRow(scope, () => game.view.q.city.buildCost(building));
      const count = h('span.hud-place__count');
      scope.bind(() => placedHere, (n) => { count.textContent = n > 0 ? t('hud.place.placed', { n }) : ''; });
      const head = h('div.hud-place__head', null, thumb(hud, { building, level, size: 64, style: styleOf(hud, districtAtCameraSafe(hud)) }, 'hud-thumb hud-thumb--sm'), h('div.hud-place__title', null, h('b', null, t(moving ? 'hud.place.moveTitle' : 'hud.place.title', { name: t('building.' + building + '.name') })), cost), count);
      const body = h('div.hud-place', null, head, status, facts, einzug, bar);

      let ended = false;
      function end(): void {
        if (ended) return;
        ended = true;
        render.placement.setLightPreview(null);
        render.placement.end();
        if (hud.place && hud.place.building === building) hud.place = null;
        ui.close('placement');
      }
      scope.add(() => { if (!ended) { ended = true; render.placement.setLightPreview(null); render.placement.end(); } });
      scope.add(render.placement.onChange(() => {
        scope.refresh();
        if (game.mode === 'game' && started && !game.view.state.flags.ui_placement_moved) game.dispatch({ type: 'ui/note', id: 'placement_moved' });
      }));
      scope.on(game.events, 'building/completed', () => scope.refresh());
      const el = Sheet({ title: '', detent: 'peek' }, body);
      el.classList.add('hud-placesheet');
      // begin after the sheet is attached so that the reticle is centred in the free area
      queueMicrotask(() => {
        if (ended) return;
        const rot = req.rot ?? moving?.rot ?? 0;
        const at = req.at ?? (moving ? { x: moving.x, y: moving.y } : freeSpot(hud, building, rot));
        render.placement.begin({ building, level, rot, ...(movingId !== undefined ? { movingId } : {}), ...(at ? { at } : {}) },
          (x, y, rot) => game.view.q.city.canPlace(building, x, y, rot, movingId));
        started = true;
        scope.refresh();
      });
      return { el, scope, onBack: () => { end(); return true; } };
    },
  });

  // ---- wipe tool state (render.sweep)
  hud.setSweep = (on: boolean): void => {
    if (on === hud.sweep.active) return;
    if (on) {
      if (game.mode !== 'game') return;
      ui.close('build');
      ui.close('inspector');
      ui.close('placement');
      hud.sweep.active = true;
      hud.sweep.cleared = 0;
      let warned = false;
      render.sweep.begin((cells) => {
        for (let i = 0; i < cells.length; i += SWEEP_BATCH) {
          const part = cells.slice(i, i + SWEEP_BATCH).filter((c) => game.view.q.city.rubbleAt(c % MAP_W, Math.floor(c / MAP_W)));
          if (part.length === 0) continue;
          const r = game.dispatch({ type: 'rubble/sweep', cells: part });
          if (!r.ok && !warned && r.reason !== 'nothing') { warned = true; ui.toast(reasonText(r), { kind: 'warn' }); }
        }
      });
    } else {
      hud.sweep.active = false;
      render.sweep.end();
      if (hud.sweep.cleared > 0) ui.toast(t('hud.sweep.result', { n: hud.sweep.cleared }), { kind: 'good', icon: 'res.schrott' });
    }
  };
  game.events.on('rubble/cleared', (ev) => { if (hud.sweep.active && !ev.auto) hud.sweep.cleared += 1; });
}

/** The nearest valid spot around the camera target, so a new placement starts on buildable ground instead of in the Daemmer. */
// CONTRACT-GAP: no rule says where a new placement starts (PlacementSpec.at is optional); the HUD picks the nearest valid cell
function freeSpot(hud: Hud, building: BuildingId, rot: Rot): { x: number; y: number } | null {
  const c = hud.render.camera.get();
  // Prologue step »mast«: the first Lichtmast starts at the edge of the light towards the start Echo, so that
  // confirming the suggested cell lights the Echo the next step asks for (otherwise the Echo can stay in the fog).
  const tut = hud.game.view.state.story.tutorial;
  const echo = building === 'lichtmast' && !tut.done && tut.step === 'mast' ? stepCell(hud, 'startEcho') : null;
  const origin = echo ?? { x: Math.floor(c.tx), y: Math.floor(c.tz) };
  for (const cell of ringCells(origin.x, origin.y, echo ? 24 : 12, MAP_W)) {
    const r = hud.game.view.q.city.canPlace(building, cell.x, cell.y, rot);
    if (r.ok || r.reason === 'cost') return cell;
  }
  return null;
}

/** »Einzug −30 %«: the saving of moving into a preserved shell, from balance.preserve.einzug.costMul. */
function einzugBadge(hud: Hud): string {
  return t('hud.build.einzug', { n: Math.round((1 - hud.game.view.content.balance.preserve.einzug.costMul) * 100) });
}

function districtAtCameraSafe(hud: Hud): DistrictId | null {
  const c = hud.render.camera.get();
  return districtOf(hud, Math.floor(c.tx), Math.floor(c.tz));
}

function buildCard(hud: Hud, s: Scope, e: BuildEntry, list: () => readonly BuildEntry[]): HTMLElement {
  const { game, ui } = hud;
  const content = game.view.content;
  const def = content.buildings[e.id];
  const name = t('building.' + e.id + '.name');
  const entry = (): BuildEntry | undefined => list().find((x) => x.id === e.id);
  if (!e.unlocked) {
    const why = lockReason(content, e.id);
    const params: Record<string, string> = {};
    for (const [k, v] of Object.entries(why.params)) params[k] = k === 'research' ? t(v) : v;
    if (why.key === 'hud.build.lock.chapter') params.chapter = t('chapter.' + why.params.chapter + '.title');
    const card = h('button.hud-card.is-locked', { type: 'button', role: 'listitem', 'data-anchor': 'build.card.' + e.id, 'aria-disabled': 'true' },
      h('span.hud-card__lock', null, Icon('lock', 26)),
      h('span.hud-card__name', null, name), h('span.hud-card__why', null, t(why.key, params)));
    onTap(card, () => ui.toast(t(why.key, params), { icon: 'lock' }), { sfx: 'ui.deny' });
    return card;
  }
  const c = hud.render.camera.get();
  const style = styleOf(hud, districtOf(hud, Math.floor(c.tx), Math.floor(c.tz)));
  const countEl = h('span.hud-card__count');
  const why = h('span.hud-card__why');
  const badge = h('span.hud-badge.hud-card__badge', null, einzugBadge(hud));
  const card = h('button.hud-card', { type: 'button', role: 'listitem', 'data-anchor': 'build.card.' + e.id },
    thumb(hud, { building: e.id, level: 1, size: THUMB, style }), badge, countEl,
    h('span.hud-card__name', null, name), CostRow(s, () => game.view.q.city.buildCost(e.id)), why);
  s.bind(() => { const x = entry(); return x ? x.count : 0; }, (n) => { countEl.textContent = n > 0 ? '×' + n : ''; });
  s.bind(() => game.view.q.city.einzug(e.id).length > 0, (on) => { badge.hidden = !on; });
  const limit = (): string => {
    const x = entry();
    if (def.maxCount !== undefined && x && x.count >= def.maxCount) return t('reason.limit');
    return '';
  };
  s.bind(() => `${limit()}|${entry()?.affordable ? 1 : 0}`, (k) => {
    const [lim, aff] = k.split('|') as [string, string];
    why.textContent = lim;
    card.classList.toggle('is-limit', lim !== '');
    card.classList.toggle('is-poor', aff !== '1');
  });
  onTap(card, () => {
    if (limit()) { ui.toast(limit(), { kind: 'warn' }); return; }
    hud.startPlacement({ building: e.id });
  });
  return card;
}

