// The HUD screen (layer 'hud'): day arc, resource chips, Funken, Lager, goal and people pills, alerts, tools, voice slot,
// perf overlay and the five-destination navigation (ARCHITECTURE 15.2, 15.4; GAME_DESIGN 19).
import { GOODS } from '../../core/ids';
import type { DistrictId, ResourceId, UiScreenId } from '../../core/ids';
import type { OverlayMode } from '../../core/ports';
import { DISTRICTS } from '../../core/ids';
import { fmtDuration, fmtNum, t } from '../../core/strings';
import { Chip, Icon, Scope, h, keyedList, onTap } from '../kit';
import type { Alert, AlertInput } from './model';
import { OVERLAY_ICON, arcModel, arcPath, availableOverlays, computeAlerts, fmtChip } from './model';
import type { Hud } from './shared';
import { isLandscape, reasonText, toolButton } from './shared';
import { mountCoachCard, mountVoice } from './talk';

const NAV: { id: UiScreenId; icon: string; label: string; feature?: string }[] = [
  { id: 'build', icon: 'build', label: 'hud.nav.build' },
  { id: 'expeditions', icon: 'map', label: 'hud.nav.expeditions', feature: 'expeditions' },
  { id: 'research', icon: 'flask', label: 'hud.nav.research', feature: 'research' },
  { id: 'stadt', icon: 'city', label: 'hud.nav.stadt' },
  { id: 'wachbuch', icon: 'book', label: 'hud.nav.wachbuch' },
];
const SVG_NS = 'http://www.w3.org/2000/svg';

function svg(tag: string, attrs: Record<string, string>): SVGElement {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

/** Open a screen; if no module registered it yet, say so instead of failing silently. */
export function openScreen(hud: Hud, id: UiScreenId, params?: unknown): void {
  hud.ui.open(id, params);
  if (!hud.ui.isOpen(id)) hud.ui.toast(t('hud.soon'));
}

export function districtAtCamera(hud: Hud): DistrictId {
  const v = hud.game.view;
  const c = hud.render.camera.get();
  const x = Math.floor(c.tx), y = Math.floor(c.tz);
  const d = x >= 0 && y >= 0 && x < 128 && y < 128 ? v.derived.world.district[y * 128 + x] ?? 0 : 0;
  const id = d > 0 ? DISTRICTS[d - 1] : undefined;
  return id && v.state.districts[id].state === 'open' ? id : 'laternenviertel';
}

/** The day / forecast / battery arc (one control, 15.2). */
function dayArc(s: Scope, hud: Hud): HTMLElement {
  const root = svg('svg', { viewBox: '0 0 48 48', class: 'hud-arc__svg', 'aria-hidden': 'true' });
  const track = svg('circle', { cx: '24', cy: '24', r: '20', class: 'hud-arc__track' });
  const night = svg('path', { class: 'hud-arc__night' });
  const dayDone = svg('path', { class: 'hud-arc__done' });
  const batTrack = svg('circle', { cx: '24', cy: '24', r: '14.5', class: 'hud-arc__battrack' });
  const bat = svg('path', { class: 'hud-arc__bat' });
  const fc = svg('path', { class: 'hud-arc__fc' });
  const hand = svg('circle', { r: '3.6', class: 'hud-arc__hand' });
  root.append(track, night, dayDone, batTrack, bat, fc, hand);
  const center = h('span.hud-arc__icon');
  const el = h('button.hud-arc', { type: 'button', 'data-anchor': 'hud.energy' }, root as unknown as HTMLElement, center);
  let lastIcon = '';
  s.bind(() => {
    const v = hud.game.view;
    const e = v.q.light.energy();
    const showFc = v.state.unlocks.features.includes('forecast');
    const m = arcModel({ tickInDay: v.clock.tickInDay, phase: v.clock.phase, stored: e.stored, capacity: e.capacity, forecast: showFc ? v.q.light.forecast() : null, held: v.state.time.hold });
    return `${m.day.toFixed(3)}|${m.battery.toFixed(2)}|${String(m.forecastOk)}|${m.phase}|${m.held ? 1 : 0}|${e.shortage ? 1 : 0}`;
  }, (key) => {
    const [dayS, batS, fcS, phase, held, short] = key.split('|') as [string, string, string, string, string, string];
    const day = Number(dayS), battery = Number(batS);
    const m = arcModel({ tickInDay: 0, phase: 'tag', stored: 0, capacity: 0, forecast: null, held: false });
    night.setAttribute('d', arcPath(24, 24, 20, m.night[0], m.night[1]));
    dayDone.setAttribute('d', arcPath(24, 24, 20, 0, day));
    bat.setAttribute('d', battery > 0.005 ? arcPath(24, 24, 14.5, 0, battery) : '');
    const a = day * Math.PI * 2 - Math.PI / 2;
    hand.setAttribute('cx', (24 + Math.cos(a) * 20).toFixed(2));
    hand.setAttribute('cy', (24 + Math.sin(a) * 20).toFixed(2));
    // forecast mark at the start of the night: a notch when it holds, a wedge when it does not
    const n0 = m.night[0] * Math.PI * 2 - Math.PI / 2;
    const px = (r: number, da = 0): string => `${(24 + Math.cos(n0 + da) * r).toFixed(2)} ${(24 + Math.sin(n0 + da) * r).toFixed(2)}`;
    fc.setAttribute('d', fcS === 'null' ? '' : fcS === 'true' ? `M ${px(23.5)} L ${px(16.5)}` : `M ${px(24)} L ${px(17, -0.18)} L ${px(17, 0.18)} Z`);
    el.dataset.fc = fcS;
    el.dataset.phase = phase;
    el.classList.toggle('is-held', held === '1');
    el.classList.toggle('is-short', short === '1');
    const icon = phase === 'nacht' ? 'moon' : phase === 'tag' ? 'sun' : 'res.funken';
    if (icon !== lastIcon) { lastIcon = icon; center.replaceChildren(Icon(icon === 'res.funken' ? 'sun' : icon, 16)); center.dataset.dusk = String(icon === 'res.funken'); }
    const ok = fcS === 'null' ? '' : fcS === 'true' ? t('hud.arc.fc.ok') : t('hud.arc.fc.bad');
    el.setAttribute('aria-label', [t('hud.arc.label', { phase: t('phase.' + phase), pct: Math.round(battery * 100) }), ok].filter(Boolean).join(' · '));
  });
  onTap(el, () => hud.ui.open('energy'));
  return el;
}

function gatherAlerts(hud: Hud): AlertInput {
  const v = hud.game.view;
  const q = v.q;
  const radio: { expedition: number }[] = [];
  const reports: { expedition: number }[] = [];
  for (const e of v.state.expeditions.active) {
    const info = q.narrative.expedition(e.id);
    if (!info) continue;
    if (info.reportReady) { reports.push({ expedition: e.id }); continue; }
    if (info.undecided > 0 && e.phase !== 'returned') {
      const p = q.narrative.pendingEvent(e.id);
      if (p && p.via === 'funk') radio.push({ expedition: e.id });
    }
  }
  const e = q.light.energy();
  const fcOn = v.state.unlocks.features.includes('forecast');
  const fc = fcOn ? q.light.forecast() : null;
  const supply: AlertInput['supply'] = [];
  for (const id of ['nahrung', 'wasser'] as const) {
    const r = q.economy.resource(id);
    if (r.cons > 0) supply.push({ res: id, amount: r.amount, net: r.net, etaSec: r.net < 0 ? r.etaSec : null });
  }
  const storage: AlertInput['storage'] = [];
  for (const id of GOODS) {
    const r = q.economy.resource(id);
    if (r.amount > 0) storage.push({ res: id, amount: r.amount, cap: r.cap, net: r.net });
  }
  const w = q.economy.workforce();
  return {
    radio, reports,
    energy: { shortage: e.shortage, forecastOk: fc ? fc.ok : null, emptyInSec: fc ? fc.emptyInSec : null },
    supply, storage,
    idle: { workers: w.needed < w.total ? Math.max(0, Math.floor(w.total - w.employed - w.helpers)) : 0 },
  };
}

function alertText(a: Alert): string {
  const p: Record<string, string | number> = { ...a.params };
  if (typeof p.res === 'string') p.res = t('res.' + p.res + '.name');
  if (typeof p.sec === 'number') p.time = fmtDuration(p.sec);
  return t(a.key, p);
}

/** Funken spend menu (Schub lives in the building inspector; Geistesblitz and Lichtpuls are here). */
function funkenMenu(s: Scope, hud: Hud, close: () => void): HTMLElement {
  const { game, ui } = hud;
  const gb = h('button.hud-pop__item', { type: 'button', 'data-anchor': 'funken.geistesblitz' });
  s.bind(() => { const g = game.view.q.economy.geistesblitz(); return `${g.cost}|${g.wissen}|${g.allowed.ok ? 1 : 0}|${game.view.state.unlocks.features.includes('research') ? 1 : 0}`; }, () => {
    const g = game.view.q.economy.geistesblitz();
    gb.replaceChildren(Icon('flask', 20), h('span.hud-pop__text', null, h('b', null, t('hud.funken.geistesblitz')), h('small', null, g.allowed.ok ? t('hud.funken.geistesblitz.desc', { wissen: fmtNum(g.wissen) }) : reasonText(g.allowed))), h('span.hud-pop__cost', null, Icon('res.funken', 14), fmtNum(g.cost)));
    gb.setAttribute('aria-disabled', String(!g.allowed.ok));
  });
  onTap(gb, () => {
    const r = game.dispatch({ type: 'funken/geistesblitz' });
    ui.toast(r.ok ? t('hud.funken.geistesblitz.done') : reasonText(r), { kind: r.ok ? 'good' : 'warn' });
    if (r.ok) close();
  });
  const pulse = h('button.hud-pop__item', { type: 'button', 'data-anchor': 'funken.lichtpuls' });
  s.bind(() => { const d = districtAtCamera(hud); const r = game.can({ type: 'light/pulse', district: d }); return `${d}|${r.ok ? 1 : r.reason}`; }, () => {
    const d = districtAtCamera(hud);
    const r = game.can({ type: 'light/pulse', district: d });
    const cost = game.view.content.balance.funken.lichtpuls.cost;
    pulse.replaceChildren(Icon('pulse', 20), h('span.hud-pop__text', null, h('b', null, t('hud.funken.pulse')), h('small', null, r.ok ? t('hud.funken.pulse.desc', { district: t('district.' + d + '.name') }) : reasonText(r))), h('span.hud-pop__cost', null, Icon('res.funken', 14), fmtNum(cost)));
    pulse.setAttribute('aria-disabled', String(!r.ok));
  });
  onTap(pulse, () => {
    const d = districtAtCamera(hud);
    const r = game.dispatch({ type: 'light/pulse', district: d });
    ui.toast(r.ok ? t('hud.funken.pulse.done', { district: t('district.' + d + '.name') }) : reasonText(r), { kind: r.ok ? 'good' : 'warn' });
    if (r.ok) close();
  });
  const head = h('div.hud-pop__head');
  s.bind(() => { const f = game.view.q.economy.funken(); return `${Math.floor(f.value)}/${f.cap}`; }, (v) => { head.replaceChildren(Icon('res.funken', 18), h('span', null, t('hud.funken.title')), h('b', null, v)); });
  return h('div.hud-pop', { role: 'menu', 'data-pop': 'funken' }, head, gb, pulse, h('p.hud-pop__hint', null, t('hud.funken.schub.hint')));
}

function overlayMenu(s: Scope, hud: Hud, current: () => OverlayMode, set: (m: OverlayMode) => void): HTMLElement {
  const list = h('div.hud-pop', { role: 'menu', 'data-pop': 'overlay' }, h('div.hud-pop__head', null, Icon('layers', 18), h('span', null, t('hud.overlay.title'))));
  const items = h('div.hud-pop__list');
  list.appendChild(items);
  keyedList(items, s, () => availableOverlays(hud.game.view.state.unlocks.features), (m) => m, (m, rs) => {
    const b = h('button.hud-pop__item', { type: 'button', role: 'menuitemradio', 'data-anchor': 'overlay.' + m }, Icon(OVERLAY_ICON[m], 20), h('span.hud-pop__text', null, h('b', null, t('hud.overlay.' + m)), h('small', null, t('hud.overlay.' + m + '.desc'))));
    rs.bind(() => current() === m, (on) => { b.classList.toggle('is-active', on); b.setAttribute('aria-checked', String(on)); });
    onTap(b, () => set(m));
    return b;
  });
  return list;
}

export function registerTop(hud: Hud): void {
  const { ui, game, render } = hud;
  ui.register({
    id: 'hud', layer: 'hud',
    create() {
      const scope = new Scope();
      const features = (): readonly string[] => game.view.state.unlocks.features;
      const playing = (): boolean => game.mode === 'game';

      // ---- row 1: arc + up to three resource chips + Funken
      const chips = h('div.hud-chips', { 'data-anchor': 'hud.chips' });
      keyedList(chips, scope, (): ResourceId[] => {
        const ids = game.view.q.economy.hudResources().slice(0, 3);
        return ids.length ? ids : ['schrott'];
      }, (id) => id, (id, s) => {
        const chip = Chip(s, { icon: 'res.' + id, text: () => fmtChip(game.view.state.res[id], hud.compact()), onTap: () => ui.open('resource', { id }) });
        chip.dataset.anchor = 'hud.res.' + id;
        s.bind(() => game.view.state.pinned === id, (pin) => { chip.classList.toggle('is-pinned', pin); });
        s.bind(() => `${t('res.' + id + '.name')} ${fmtNum(Math.floor(game.view.state.res[id]))}`, (label) => { chip.setAttribute('aria-label', label); });
        return chip;
      });
      let pop: { el: HTMLElement; scope: Scope; kind: string } | null = null;
      const closePop = (): void => { if (!pop) return; pop.scope.dispose(); pop.el.remove(); pop = null; };
      const funken = Chip(scope, { icon: 'res.funken', text: () => fmtNum(Math.floor(game.view.state.res.funken)), onTap: () => togglePop('funken') });
      funken.dataset.anchor = 'hud.funken';
      funken.classList.add('hud-funken');
      scope.bind(() => features().includes('funken'), (on) => { funken.hidden = !on; });
      const row1 = h('div.hud-row1', null, dayArc(scope, hud), chips, funken);

      // ---- row 2: Lager, goal pill, people pill
      // CONTRACT-GAP: 15.2 puts the Lager chip in the top row; with five chips it does not fit 360 px at 130 % text, so it leads row 2
      const lager = h('button.hud-lager', { type: 'button', 'data-anchor': 'hud.storage', 'aria-label': t('hud.storage') }, Icon('storage', 20), h('span.hud-lager__text', null, t('hud.storage')));
      onTap(lager, () => ui.open('storage'));
      const goalText = h('span.hud-goal__text');
      const goalCount = h('span.hud-goal__count');
      const goal = h('button.hud-goal', { type: 'button', 'data-anchor': 'hud.goals' }, Icon('target', 18), goalText, goalCount);
      scope.bind(() => {
        const v = game.view;
        const ch = v.q.narrative.chapter();
        const done = ch.gates.filter((g) => g.done).length;
        const ready = v.state.story.assembly === 'ready';
        return `${ch.chapter}|${done}|${ch.gates.length}|${ready ? 1 : 0}|${ch.complete ? 1 : 0}`;
      }, (key) => {
        const [chapter, done, total, ready] = key.split('|') as [string, string, string, string];
        goalText.textContent = ready === '1' ? t('hud.goal.assembly') : t('chapter.' + chapter + '.title');
        goalCount.textContent = total === '0' ? '' : `${done}/${total}`;
        goal.classList.toggle('is-ready', ready === '1');
        goal.setAttribute('aria-label', t('hud.goal.label', { title: goalText.textContent, done, total }));
      });
      onTap(goal, () => ui.open('goals'));
      const peopleText = h('span.hud-people__n');
      const mood = h('span.hud-people__mood', null, Icon('heart', 15));
      const moodN = h('span.hud-people__z');
      const rank = h('span.hud-people__rank', null, Icon('star', 15));
      const rankN = h('span');
      rank.appendChild(rankN);
      const people = h('button.hud-people', { type: 'button', 'data-anchor': 'hud.people' }, Icon('person', 17), peopleText, mood, moodN, rank);
      scope.bind(() => {
        const v = game.view;
        const z = v.q.economy.zuversicht();
        return `${v.state.pop.residents}|${Math.round(z.value)}|${z.band}|${v.state.rank}`;
      }, (key) => {
        const [n, z, band, r] = key.split('|') as [string, string, string, string];
        peopleText.textContent = fmtNum(Number(n));
        moodN.textContent = z;
        mood.dataset.band = band;
        rankN.textContent = r;
        people.setAttribute('aria-label', t('hud.people.label', { n: fmtNum(Number(n)), z, band: t('hud.band.' + band), rank: r }));
      });
      onTap(people, () => openScreen(hud, 'stadt', { tab: 'zuversicht' }));
      const row2 = h('div.hud-row2', null, lager, goal, people);

      // ---- coach card (tutorial text) and aggregated alerts
      const coach = h('div.hud-coachslot', { 'data-inset': 'top' });   // the coach card covers the map: focus points and the reticle sit below it
      mountCoachCard(hud, scope, coach);
      const alerts = h('div.hud-alerts', { 'data-anchor': 'hud.alerts', role: 'status' });
      let alertCache: Alert[] = [];
      let alertAt = -1;
      const currentAlerts = (): Alert[] => {
        if (!playing()) return [];
        const now = Date.now();
        if (now - alertAt > 480) { alertAt = now; alertCache = computeAlerts(gatherAlerts(hud)); }
        return alertCache;
      };
      keyedList(alerts, scope, currentAlerts, (a) => a.cls, (a, s) => {
        const text = h('span.hud-alert__text');
        const icon = h('span.hud-alert__icon');
        const b = h('button.hud-alert', { type: 'button', 'data-anchor': 'hud.alert.' + a.cls }, icon, text, Icon('chevron', 16));
        let shape = '';
        s.bind(() => { const cur = currentAlerts().find((x) => x.cls === a.cls) ?? a; return `${cur.tone}|${cur.icon}|${alertText(cur)}`; }, (k) => {
          const [tone, ic, txt] = k.split('|') as [string, string, string];
          b.dataset.tone = tone;
          text.textContent = txt;
          if (ic + tone !== shape) { shape = ic + tone; icon.replaceChildren(Icon(tone === 'danger' ? 'alert' : ic, 18)); }
        });
        onTap(b, () => {
          const cur = currentAlerts().find((x) => x.cls === a.cls) ?? a;
          openScreen(hud, cur.open.id, cur.open.params);
        });
        return b;
      });
      const top = h('div.hud-top', { 'data-inset': 'top' }, row1, row2);
      const column = h('div.hud-column', null, top, coach, alerts);

      // ---- perf overlay (Settings.perfOverlay)
      const perf = h('div.hud-perf', { 'aria-hidden': 'true' });
      let perfAt = 0;
      scope.bind(() => {
        if (!game.settings.perfOverlay) return '';
        const now = Date.now();
        if (now - perfAt < 400 && perf.textContent) return perf.dataset.key ?? '';
        perfAt = now;
        const st = render.stats();
        const fps = st.frameMs > 0 ? Math.min(st.fpsCap, 1000 / st.frameMs) : 0;
        return [t('hud.perf.fps', { n: fmtNum(fps, 0), cap: st.fpsCap }), t('hud.perf.preset', { preset: t('hud.perf.preset.' + st.preset) }), t('hud.perf.draws', { n: st.drawCalls }), t('hud.perf.tris', { n: fmtNum(Math.round(st.triangles / 1000)) }), t('hud.perf.scale', { n: fmtNum(st.scale, 2) }), t('hud.perf.ms', { n: fmtNum(st.frameMs, 1) })].join('\n');
      }, (txt) => { perf.dataset.key = txt; perf.textContent = txt; perf.hidden = txt === ''; });

      // ---- tool column: compass, overlay, Bauliste
      let overlay: OverlayMode = 'none';
      const setOverlay = (m: OverlayMode): void => {
        overlay = m;
        render.setOverlay(m);
        closePop();
        if (m !== 'none' && !game.view.state.flags.ui_overlay_opened && playing()) game.dispatch({ type: 'ui/note', id: 'overlay_opened' });
      };
      const compass = toolButton('compass', t('hud.compass'), 'hud.compass', () => { void render.camera.compass('next'); });
      const needle = compass.firstElementChild as HTMLElement;
      scope.bind(() => Math.round((render.camera.get().yaw * 180) / Math.PI), (deg) => { needle.style.transform = `rotate(${-deg}deg)`; });
      let pressTimer = 0;
      scope.listen(compass, 'pointerdown', () => { pressTimer = window.setTimeout(() => { pressTimer = 0; void render.camera.compass('north'); ui.toast(t('hud.compass.north')); }, 550); });
      for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) scope.listen(compass, ev, () => { if (pressTimer) { clearTimeout(pressTimer); pressTimer = 0; } });
      const overlayBtn = toolButton('layers', t('hud.overlay.title'), 'hud.overlay', () => togglePop('overlay'));
      scope.bind(() => overlay, (m) => { overlayBtn.classList.toggle('is-active', m !== 'none'); overlayBtn.replaceChildren(Icon(OVERLAY_ICON[m], 22)); });
      const crewN = h('span.hud-tool__badge');
      const crew = toolButton('hammer', t('hud.queue.title'), 'hud.crews', () => ui.open('buildqueue'));
      crew.appendChild(crewN);
      scope.bind(() => { const c = game.view.q.city.crews(); return `${c.busy}/${c.total}|${game.view.state.jobs.length}`; }, (k) => {
        const [busy, jobs] = k.split('|') as [string, string];
        crewN.textContent = Number(jobs) > 0 ? `${busy}+${jobs}` : busy;
        crew.setAttribute('aria-label', t('hud.queue.label', { crews: busy, jobs }));
        crew.classList.toggle('is-busy', Number(jobs) > 0);
      });
      const tools = h('div.hud-tools', null, compass, overlayBtn, crew);

      // ---- voice slot (Kandela bubble, Geruechte) and wipe bar live above the navigation
      const voice = h('div.hud-voice');
      mountVoice(hud, scope, voice);
      const sweepCount = h('span.hud-sweep__n');
      const sweepDone = h('button.k-btn.k-btn--primary.hud-sweep__done', { type: 'button', 'data-anchor': 'sweep.done' }, Icon('check', 20), h('span', null, t('hud.sweep.done')));
      onTap(sweepDone, () => hud.setSweep(false), { sfx: 'ui.confirm' });
      const sweepBar = h('div.hud-sweep', { 'data-anchor': 'sweep.bar' }, Icon('hand', 22), h('div.hud-sweep__text', null, h('b', null, t('hud.sweep.title')), h('small', null, t('hud.sweep.hint'))), sweepCount, sweepDone);
      scope.bind(() => (hud.sweep.active ? hud.sweep.cleared : -1), (n) => { sweepBar.hidden = n < 0; sweepCount.textContent = n > 0 ? t('hud.sweep.count', { n }) : ''; });

      // ---- navigation (bottom bar in portrait, rail in landscape)
      const nav = h('nav.hud-nav', { 'data-inset': 'bottom', 'aria-label': t('hud.nav.label') }, NAV.map((n) => {
        const b = h('button.hud-nav__btn', { type: 'button', 'data-anchor': 'nav.' + n.id }, Icon(n.icon, 22), h('span.hud-nav__label', null, t(n.label)));
        const lock = Icon('lock', 12);
        lock.classList.add('hud-nav__lock');
        b.appendChild(lock);
        scope.bind(() => (n.feature ? features().includes(n.feature) : true), (open) => { b.classList.toggle('is-locked', !open); lock.hidden = open; });
        scope.bind(() => ui.isOpen(n.id), (on) => { b.classList.toggle('is-active', on); });
        onTap(b, () => {
          if (n.feature && !features().includes(n.feature)) { ui.toast(t('hud.nav.locked', { name: t(n.label) }), { kind: 'warn', icon: 'lock' }); return; }
          if (ui.isOpen(n.id)) { ui.close(n.id); return; }
          openScreen(hud, n.id);
        });
        return b;
      }));
      scope.bind(isLandscape, (land) => { nav.dataset.inset = land ? 'left' : 'bottom'; });
      // unread echoes: a small dot on the Wachbuch
      const wb = nav.querySelector<HTMLElement>('[data-anchor="nav.wachbuch"]');
      if (wb) scope.bind(() => game.view.state.story.unread > 0, (on) => { wb.classList.toggle('has-news', on); });

      const popHost = h('div.hud-pophost');
      function togglePop(kind: 'funken' | 'overlay'): void {
        const was = pop?.kind;
        closePop();
        if (was === kind) return;
        const s = scope.child();
        const el = kind === 'funken' ? funkenMenu(s, hud, closePop) : overlayMenu(s, hud, () => overlay, setOverlay);
        el.dataset.side = kind === 'funken' ? 'top' : 'tools';
        popHost.appendChild(el);
        pop = { el, scope: s, kind };
      }
      scope.listen(document, 'pointerdown', (ev) => {
        if (!pop) return;
        const target = ev.target as Node;
        if (pop.el.contains(target) || funken.contains(target) || overlayBtn.contains(target)) return;
        closePop();
      }, { capture: true });
      scope.on(game.app, 'app/simReplaced', () => { closePop(); overlay = 'none'; render.setOverlay('none'); });

      const el = h('div.hud-root', null, column, perf, tools, popHost, h('div.hud-bottom', null, sweepBar, voice), nav);
      scope.bind(() => game.mode, (m) => { el.dataset.mode = m; });
      return { el, scope };
    },
  });
}
