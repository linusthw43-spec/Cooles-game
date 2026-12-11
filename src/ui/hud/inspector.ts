// Inspector for every PickResult kind (ARCHITECTURE 13.2, 15.4): buildings (status, factors, in/out, workers, specialist, upgrade, convert,
// move, pause, rush, demolish, style, bulk tools, Schub, Leuchtfeuer), ruins (Bergen | Bewahren, release, tenant), landmarks (stages, purposes,
// Verbund), megaprojects, Daemmerquellen (target, progress, Umbetten); pickups are collected directly and rubble is cleared on tap.
import type { BuildingId, DistrictId, LandmarkId, SpecialistId } from '../../core/ids';
import { DISTRICTS, SPECIALIST_IDS } from '../../core/ids';
import type { PickResult } from '../../core/ports';
import type { BuildingInst } from '../../core/state';
import type { CommandResult } from '../../core/sim';
import { MAP_W } from '../../core/constants';
import { footprintRect } from '../../core/grid';
import type { CellRect } from '../../core/types';
import { fmtDuration, fmtNum, t } from '../../core/strings';
import { Button, CostRow, Icon, Meter, Portrait, Scope, Sheet, Swatches, h, keyedList, onTap } from '../kit';
import { thumb } from './build';
import { megaprojectPanel } from './panels';
import type { Hud } from './shared';
import { actionButton, fresh, bundleText, fill, line, rateRows, reasonText, ring, section, timerBlock } from './shared';

const FACTORS = ['light', 'workers', 'inputs', 'energy', 'mood', 'bonus'] as const;

function districtAt(hud: Hud, x: number, y: number): DistrictId {
  const d = x >= 0 && y >= 0 && x < MAP_W && y < MAP_W ? hud.game.view.derived.world.district[y * MAP_W + x] ?? 0 : 0;
  return (d > 0 ? DISTRICTS[d - 1] : undefined) ?? 'laternenviertel';
}
const feature = (hud: Hud, id: string): boolean => hud.game.view.state.unlocks.features.includes(id as never);

/** Dispatch and report: a toast for rejections, an optional toast for success. */
function run(hud: Hud, cmd: Parameters<Hud['game']['dispatch']>[0], ok?: string): CommandResult {
  const r = hud.game.dispatch(cmd);
  if (!r.ok) hud.ui.toast(reasonText(r), { kind: 'warn' });
  else if (ok) hud.ui.toast(ok, { kind: 'good' });
  return r;
}

/** Two-step destructive button: the first tap arms it (3 s), the second confirms. */
function armedButton(s: Scope, o: { label: string; armed: string; icon: string; anchor: string; allowed: () => CommandResult; onConfirm: () => void }): HTMLElement {
  let armedUntil = 0;
  const btn = Button(s, {
    label: () => (Date.now() < armedUntil ? o.armed : o.label), icon: o.icon, kind: 'danger', anchor: o.anchor,
    disabled: () => !o.allowed().ok,
    onTap: () => {
      if (Date.now() < armedUntil) { armedUntil = 0; o.onConfirm(); return; }
      armedUntil = Date.now() + 3000;
      s.refresh();
    },
  });
  s.bind(() => Date.now() < armedUntil, (on) => { btn.classList.toggle('is-armed', on); });
  return btn;
}

// ------------------------------------------------------------------------------------------------ building

function buildingBody(hud: Hud, s: Scope, id: number): { title: () => string; body: HTMLElement } {
  const { game, ui } = hud;
  const inst = (): BuildingInst | undefined => game.view.derived.buildingIndex.get(id) ?? game.view.state.buildings.list.find((b) => b.id === id) as BuildingInst | undefined;
  const b0 = inst()!;
  const type: BuildingId = b0.type;
  const def = game.view.content.buildings[type];
  const district = districtAt(hud, b0.x + (def.size[0] >> 1), b0.y + (def.size[1] >> 1));
  const name = t('building.' + type + '.name');
  const body = h('div.hud-insp');

  // ---- head: thumbnail, level, status
  const lvl = h('span.hud-insp__lvl');
  const status = h('span.hud-status');
  s.bind(() => { const b = inst(); return b ? `${b.level}|${b.state}|${game.view.q.economy.building(id)?.status ?? ''}` : ''; }, (k) => {
    const [level, st, econ] = k.split('|') as [string, string, string];
    lvl.textContent = Number(level) > 0 ? t('unit.level', { n: level }) : '';
    const key = st === 'active' ? (econ || 'ok') : st;
    status.dataset.status = key;
    status.replaceChildren(Icon(key === 'ok' ? 'check' : key === 'paused' ? 'pause' : key === 'queued' || key === 'constructing' || key === 'upgrading' ? 'timer' : 'alert', 15), h('span', null, t('hud.status.' + key)));
  });
  body.appendChild(h('div.hud-insp__head', null, thumb(hud, { building: type, level: Math.max(1, b0.level), size: 72 }, 'hud-thumb hud-thumb--md'), h('div.hud-insp__headtext', null, lvl, status, h('p.hud-insp__desc', null, t('building.' + type + '.desc')))));

  // ---- timer (construction, upgrade, move) and Bauliste position
  const timerSlot = h('div');
  s.bind(() => { const b = inst(); return b ? (b.state === 'constructing' || b.state === 'upgrading' ? 'run' : b.state === 'queued' || b.pending ? 'wait' : '') : ''; }, (mode) => {
    timerSlot.replaceChildren();
    const ts = fresh(s, timerSlot);
    if (mode === 'run') timerSlot.appendChild(timerBlock(ts, hud, id, 'inspector.rush'));
    else if (mode === 'wait') {
      const idx = game.view.state.jobs.findIndex((j) => j.k === 'building' && j.id === id);
      timerSlot.appendChild(h('div.hud-wait', null, Icon('hammer', 18), h('span', null, t('hud.insp.queued', { n: idx + 1 })),
        idx >= 0 ? Button(ts, { label: t('hud.queue.cancel'), kind: 'ghost', anchor: 'inspector.cancelJob', onTap: () => run(hud, { type: 'job/cancel', index: game.view.state.jobs.findIndex((j) => j.k === 'building' && j.id === id) }, t('hud.queue.cancelled')) }) : null));
    }
  });
  body.appendChild(timerSlot);

  // ---- efficiency and factors (every building with workers, production or generation)
  const econ = (): ReturnType<typeof game.view.q.economy.building> => game.view.q.economy.building(id);
  if (econ()) {
    const factors = h('div.hud-factors');
    for (const f of FACTORS) {
      const v = h('b');
      const row = h('div.hud-factor', null, h('span', null, t('hud.factor.' + f)), v);
      s.bind(() => Math.round((econ()?.factors[f] ?? 1) * 100), (pct) => { v.textContent = pct + ' %'; row.dataset.tone = pct < 100 ? (pct < 50 ? 'bad' : 'warn') : pct > 100 ? 'good' : 'normal'; row.hidden = pct === 100 && f !== 'light' && f !== 'workers'; });
      factors.appendChild(row);
    }
    const eff = h('div.hud-eff', null, h('div.hud-eff__head', null, h('span', null, t('hud.insp.efficiency')), h('b')), Meter(s, { value: () => econ()?.efficiency ?? 0, max: () => Math.max(1, econ()?.efficiency ?? 0), tone: () => ((econ()?.efficiency ?? 0) < 0.5 ? 'danger' : 'amber') }));
    const effVal = eff.querySelector('b')!;
    s.bind(() => Math.round((econ()?.efficiency ?? 0) * 100), (p) => { effVal.textContent = p + ' %'; });
    const flows = h('div.hud-flows');
    s.bind(() => { const e = econ(); return e ? JSON.stringify([e.produces, e.consumes]) : ''; }, () => {
      const e = econ();
      flows.replaceChildren();
      if (!e) return;
      if (Object.keys(e.produces).length) flows.appendChild(rateRows(e.produces, 1));
      if (Object.keys(e.consumes).length) flows.appendChild(rateRows(e.consumes, -1));
    });
    const workers = line(s, t('hud.insp.workers'), () => { const e = econ(); return e ? `${fmtNum(e.workers.have)} / ${fmtNum(e.workers.need)}` : ''; }, { icon: 'people', tone: () => { const e = econ(); return e && e.workers.have < e.workers.need ? 'warn' : 'normal'; } });
    s.bind(() => (econ()?.workers.need ?? 0) > 0, (on) => { workers.hidden = !on; });
    body.appendChild(section(t('hud.insp.work'), eff, factors, flows, workers));
  }

  // ---- light source and housing facts
  const level = (): number => Math.max(1, inst()?.level ?? 1);
  const facts = h('div.hud-facts');
  if (def.levels.some((l) => l.light)) {
    facts.appendChild(line(s, t('hud.insp.light'), () => { const src = game.view.q.light.source(id); return src ? t('hud.source.' + src.mode) + (src.draw > 0 ? ' · ' + fmtNum(src.draw, 1) + ' ' + t('unit.energy') : '') : t('hud.source.none'); }, { icon: 'beam', tone: () => { const m = game.view.q.light.source(id)?.mode; return m === 'voll' ? 'good' : m === 'gedimmt' ? 'warn' : m ? 'bad' : 'normal'; } }));
    const guard = line(s, t('hud.insp.guard'), () => t('hud.insp.guard.on'), { icon: 'quelle' });
    s.bind(() => game.view.q.light.guarded(id), (on) => { guard.hidden = !on; });
    facts.appendChild(guard);
  }
  if (def.levels.some((l) => l.housing)) facts.appendChild(line(s, t('hud.insp.housing'), () => fmtNum(def.levels[level() - 1]?.housing?.capacity ?? 0), { icon: 'person' }));
  if (def.levels.some((l) => l.battery)) facts.appendChild(line(s, t('hud.insp.battery'), () => fmtNum(def.levels[level() - 1]?.battery ?? 0) + ' Ld', { icon: 'battery' }));
  if (def.levels.some((l) => l.generates)) facts.appendChild(line(s, t('hud.insp.generates'), () => fmtNum(def.levels[level() - 1]?.generates?.e ?? 0, 1) + ' ' + t('unit.energy'), { icon: 'energy' }));
  if (facts.childElementCount) body.appendChild(section(null, facts));

  // ---- actions
  const acts = h('div.hud-acts');
  const up = (): ReturnType<typeof game.view.q.city.upgradeInfo> => game.view.q.city.upgradeInfo(id);
  // fixed buildings are not built up: the Leuchtfeuer grows with the Wunder stages (beaconLevel), a Wunder with its own stages
  const builtUp = !(def.placement === 'fixed' && type !== 'unterschlupf');
  if (def.levels.length > 1 && type === 'leuchtfeuer') {
    const next = h('p.hud-act__what');
    const how = h('p.hud-muted', null, t('hud.insp.growsWithWunder'));
    s.bind(() => inst()?.level ?? 0, (l) => {
      const more = l > 0 && l < def.levels.length;
      next.textContent = more ? t('building.' + type + '.lv' + (l + 1)) : '';
      next.hidden = !more;
      how.hidden = !more;
    });
    acts.appendChild(h('div.hud-actcard', null, how, next));
  } else if (def.levels.length > 1 && builtUp) {
    const cost = h('div.hud-act__cost');
    const upBtn = actionButton(s, {
      label: t('hud.insp.upgrade'), icon: 'up', kind: 'primary', anchor: 'inspector.upgrade',
      allowed: () => up()?.allowed ?? { ok: false, reason: 'max_level' },
      detail: () => { const u = up(); return u ? t('hud.insp.upgrade.detail', { time: fmtDuration(u.seconds) }) : ''; },
      onTap: () => { if (run(hud, { type: 'build/upgrade', id }).ok) hud.audio.play('build.upgrade'); },
    });
    const lv = h('p.hud-act__what');
    s.bind(() => { const b = inst(); return b ? b.level : 0; }, (l) => { const key = 'building.' + type + '.lv' + (l + 1); lv.textContent = l > 0 && l < def.levels.length ? t(key) : ''; lv.hidden = !(l > 0 && l < def.levels.length); });
    s.bind(() => up() !== null, (has) => { cost.replaceChildren(...(has ? [CostRow(s, () => up()?.cost ?? {})] : [])); cost.hidden = !has; });   // at the last level the button's note says why
    acts.appendChild(h('div.hud-actcard', null, upBtn, cost, lv));
  }
  if (def.convertTo) {
    const to = def.convertTo;
    const conv = (): ReturnType<typeof game.view.q.city.convertInfo> => game.view.q.city.convertInfo(id);
    acts.appendChild(h('div.hud-actcard', null,
      actionButton(s, { label: t('hud.insp.convert', { name: t('building.' + to + '.name') }), icon: 'swap', anchor: 'inspector.convert', allowed: () => conv()?.allowed ?? { ok: false, reason: 'invalid' }, onTap: () => { run(hud, { type: 'build/convert', id }); } }),
      CostRow(s, () => conv()?.cost ?? {})));
  }
  const small = h('div.hud-acts__row');
  if (def.placement !== 'fixed') {
    small.appendChild(Button(s, { label: t('hud.insp.move'), icon: 'move', anchor: 'inspector.move', disabled: () => { const b = inst(); return !b || (b.state !== 'active' && b.state !== 'paused') || !!b.pending; }, onTap: () => { const b = inst(); if (b) hud.startPlacement({ building: b.type, movingId: b.id, rot: b.rot, at: { x: b.x, y: b.y } }); } }));
  }
  if (econ() || def.levels.some((l) => l.light || l.generates)) {
    const paused = (): boolean => inst()?.state === 'paused';
    small.appendChild(Button(s, {
      label: () => (paused() ? t('hud.insp.resume') : t('hud.insp.pause')), icon: 'pause', anchor: 'inspector.pause',
      disabled: () => !game.can({ type: 'build/pause', id, paused: !paused() }).ok,
      onTap: () => { run(hud, { type: 'build/pause', id, paused: !paused() }); },
    }));
  }
  if (def.placement !== 'fixed') {
    const refund = (): string => bundleText(game.view.q.city.refund(id));
    const demo = armedButton(s, {
      label: t('hud.insp.demolish'), armed: t('hud.insp.demolish.confirm'), icon: 'trash', anchor: 'inspector.demolish',
      allowed: () => game.can({ type: 'build/demolish', id }),
      onConfirm: () => { if (run(hud, { type: 'build/demolish', id }).ok) { ui.close('inspector'); hud.render.select(null); } },
    });
    const refundNote = h('small.hud-muted');
    s.bind(refund, (txt) => { refundNote.textContent = txt ? t('hud.insp.refund', { what: txt }) : ''; });
    small.appendChild(h('div.hud-demo', null, demo, refundNote));
  }
  if (small.childElementCount) acts.appendChild(small);
  if (acts.childElementCount) body.appendChild(section(t('hud.insp.actions'), acts));

  // ---- bulk tools and Schub (all of this type in the district)
  const bulk = h('div.hud-bulk');
  const bulkRow = (op: 'upgrade' | 'convert'): HTMLElement => {
    const info = (): ReturnType<typeof game.view.q.city.bulkInfo> => game.view.q.city.bulkInfo(op, type, district);
    const txt = h('small.hud-bulk__txt');
    s.bind(() => { const i = info(); return `${i.count}|${i.affordable}|${fmtDuration(i.seconds)}`; }, (k) => {
      const [count, aff, time] = k.split('|') as [string, string, string];
      txt.textContent = t('hud.bulk.preview', { count, aff, time });
    });
    const row = h('div.hud-bulk__row', null,
      actionButton(s, { label: t(op === 'upgrade' ? 'hud.bulk.upgrade' : 'hud.bulk.convert'), icon: op === 'upgrade' ? 'up' : 'swap', anchor: 'inspector.bulk.' + op, allowed: () => info().allowed, onTap: () => {
        const i = info();
        if (run(hud, { type: 'build/bulk', op, building: type, district }).ok) ui.toast(t('hud.bulk.done', { n: i.affordable }), { kind: 'good' });
      } }),
      txt, CostRow(s, () => info().costAffordable));
    s.bind(() => feature(hud, 'bulkTools') && info().count > 1, (on) => { row.hidden = !on; });
    return row;
  };
  if (def.levels.length > 1) bulk.appendChild(bulkRow('upgrade'));
  if (def.convertTo) bulk.appendChild(bulkRow('convert'));
  const sch = (): ReturnType<typeof game.view.q.economy.schub> => game.view.q.economy.schub(type, district);
  const schubTxt = h('small.hud-bulk__txt');
  const schub = h('div.hud-bulk__row', null,
    actionButton(s, { label: t('hud.schub'), icon: 'bolt', anchor: 'inspector.schub', allowed: () => (sch().active ? { ok: false, reason: 'busy' } : sch().allowed), onTap: () => { run(hud, { type: 'boost/schub', building: type, district }, t('hud.schub.done', { name })); } }),
    schubTxt);
  s.bind(() => { const x = sch(); return `${x.cost}|${x.count}|${x.active ? 1 : 0}`; }, (k) => {
    const [cost, count, active] = k.split('|') as [string, string, string];
    schubTxt.textContent = active === '1' ? t('hud.schub.active') : t('hud.schub.preview', { cost, count });
  });
  s.bind(() => feature(hud, 'funken') && Object.keys(econ()?.produces ?? {}).length > 0, (on) => { schub.hidden = !on; });
  bulk.appendChild(schub);
  const bulkSec = section(t('hud.bulk.title'), bulk);
  s.bind(() => [...bulk.children].some((r) => !(r as HTMLElement).hidden), (on) => { bulkSec.hidden = !on; });
  body.appendChild(bulkSec);

  // ---- specialist slot
  if (def.placement !== 'fixed' || type === 'leuchtfeuer') body.appendChild(specialistSlot(hud, s, id));

  // ---- style: accent and variant (and the Fundsockel item)
  body.appendChild(styleSection(hud, s, id, type));

  if (type === 'leuchtfeuer') body.appendChild(beaconSection(hud, s));
  return { title: () => name, body };
}

function specialistSlot(hud: Hud, s: Scope, building: number): HTMLElement {
  const { game } = hud;
  const here = (): SpecialistId | null => SPECIALIST_IDS.find((sp) => { const st = game.view.state.specialists[sp]; return !!st && st.at?.k === 'building' && st.at.id === building; }) ?? null;
  const host = h('div.hud-spec');
  const sec = section(t('hud.spec.title'), host);
  s.bind(() => `${feature(hud, 'specialists') ? 1 : 0}|${here() ?? ''}|${SPECIALIST_IDS.filter((sp) => game.view.q.narrative.specialist(sp).joined && game.view.q.narrative.specialist(sp).available).join(',')}`, (k) => {
    const [on, cur, avail] = k.split('|') as [string, string, string];
    sec.hidden = on !== '1' || (!cur && !avail);
    host.replaceChildren();
    const cs = fresh(s, host);
    if (cur) {
      const sp = cur as SpecialistId;
      host.appendChild(h('div.hud-spec__cur', null, Portrait(sp, 40), h('div', null, h('b', null, t('spec.' + sp + '.name')), h('small', null, t('spec.' + sp + '.lead'))),
        Button(cs, { label: t('hud.spec.unassign'), kind: 'ghost', anchor: 'inspector.spec.off', onTap: () => { run(hud, { type: 'specialist/assign', id: sp, building: null }); } })));
      return;
    }
    host.appendChild(h('p.hud-muted', null, t('hud.spec.empty')));
    const row = h('div.hud-spec__list');
    for (const id of avail.split(',').filter(Boolean) as SpecialistId[]) {
      const b = h('button.hud-spec__pick', { type: 'button', 'data-anchor': 'inspector.spec.' + id }, Portrait(id, 32), h('span', null, t('spec.' + id + '.name')));
      onTap(b, () => { run(hud, { type: 'specialist/assign', id, building }, t('hud.spec.assigned', { name: t('spec.' + id + '.name') })); });
      row.appendChild(b);
    }
    host.appendChild(row);
  });
  return sec;
}

function styleSection(hud: Hud, s: Scope, id: number, type: BuildingId): HTMLElement {
  const { game } = hud;
  const def = game.view.content.buildings[type];
  const inst = (): BuildingInst | undefined => game.view.derived.buildingIndex.get(id);
  const host = h('div.hud-style');
  const sec = section(t('hud.style.title'), host);
  const accents = game.view.content.accents;
  if (type !== 'leuchtfeuer' && def.placement !== 'fixed') {
    const sw = Swatches(s, {
      colors: () => accents.map((a, i) => ({ id: i, color: a.color, locked: !game.can({ type: 'build/style', id, accent: i }).ok })),
      active: () => inst()?.accent ?? null,
      onSelect: (accent) => { run(hud, { type: 'build/style', id, accent }); },
    });
    sw.dataset.anchor = 'inspector.accent';
    host.appendChild(h('div.hud-style__row', null, h('span.hud-style__label', null, t('hud.style.accent')), sw));
  }
  if ((def.variants ?? 0) > 1) {
    const row = h('div.hud-style__variants');
    for (let v = 0; v < def.variants!; v++) {
      const b = Button(s, { label: String(v + 1), anchor: 'inspector.variant.' + v, disabled: () => !game.can({ type: 'build/style', id, variant: v }).ok && inst()?.variant !== v, onTap: () => { run(hud, { type: 'build/style', id, variant: v }); } });
      s.bind(() => inst()?.variant === v, (on) => { b.classList.toggle('is-active', on); });
      row.appendChild(b);
    }
    host.appendChild(h('div.hud-style__row', null, h('span.hud-style__label', null, t('hud.style.variant')), row));
  }
  if (type === 'fundsockel') {
    const row = h('div.hud-style__items');
    keyedList(row, s, () => game.view.content.fundstuecke.filter((f) => f.decor && game.view.state.codex.fundstuecke.includes(f.id)).map((f) => f.id), (x) => x, (item, rs) => {
      const b = Button(rs, { label: t('codex.fundstuecke.' + item + '.name'), anchor: 'inspector.item.' + item, onTap: () => { run(hud, { type: 'build/style', id, item: inst()?.item === item ? null : item }); } });
      rs.bind(() => inst()?.item === item, (on) => { b.classList.toggle('is-active', on); });
      return b;
    });
    const empty = h('p.hud-muted', null, t('hud.style.items.none'));
    s.bind(() => row.childElementCount === 0, (e) => { empty.hidden = !e; });
    host.appendChild(h('div.hud-style__row', null, h('span.hud-style__label', null, t('hud.style.item')), row, empty));
  }
  sec.hidden = host.childElementCount === 0;
  return sec;
}

/** Leuchtfeuer: fire colour, the sealed hatch, the four seats once the Versammlung is ready, and the night talk. */
function beaconSection(hud: Hud, s: Scope): HTMLElement {
  const { game, ui } = hud;
  const accents = game.view.content.accents;
  const sw = Swatches(s, {
    colors: () => accents.map((a, i) => ({ id: i, color: a.color, locked: !game.can({ type: 'style/accent', accent: i }).ok && game.view.state.style.accent !== i })),
    active: () => game.view.state.style.accent,
    onSelect: (accent) => { run(hud, { type: 'style/accent', accent }); },
  });
  sw.dataset.anchor = 'inspector.fire';
  const accentName = h('small.hud-muted');
  s.bind(() => game.view.state.style.accent, (i) => { const a = accents[i]; accentName.textContent = a ? t('accent.' + a.id) : ''; });
  const seats = h('div.hud-seats');
  s.bind(() => game.view.state.story.assembly, (st) => {
    seats.replaceChildren();
    const cs = fresh(s, seats);
    if (st === 'closed') { seats.appendChild(h('p.hud-hatch', null, Icon('hatch', 18), h('span', null, t('hud.beacon.hatch')))); return; }
    for (const e of game.view.q.narrative.endings()) {
      seats.appendChild(h('div.hud-seat', { 'data-available': String(e.available) }, Icon('seat', 20), h('div', null, h('b', null, t('ending.' + e.id + '.name')), h('small', null, e.available ? t('hud.beacon.seat.ok') : (e.hint ?? '')))));
    }
    if (st === 'ready') seats.appendChild(actionButton(cs, { label: t('hud.beacon.assembly'), icon: 'people', kind: 'primary', anchor: 'inspector.assembly', allowed: () => game.view.q.narrative.assembly().canCall, onTap: () => { if (run(hud, { type: 'story/assembly' }).ok) ui.open('assembly'); } }));
    else seats.appendChild(Button(cs, { label: t('hud.beacon.assembly.open'), icon: 'people', kind: 'primary', anchor: 'inspector.assembly', onTap: () => ui.open('assembly') }));
  });
  const talk = actionButton(s, { label: t('hud.beacon.talk'), icon: 'flame', anchor: 'inspector.nightTalk', allowed: () => game.view.q.narrative.nightTalk().allowed, onTap: () => { run(hud, { type: 'story/nightTalk' }); } });
  s.bind(() => feature(hud, 'nightTalks') && game.view.clock.phase === 'nacht', (on) => { talk.hidden = !on; });
  return section(t('hud.beacon.title'), h('div.hud-style__row', null, h('span.hud-style__label', null, t('hud.beacon.fire')), sw), accentName, talk, seats);
}

// ------------------------------------------------------------------------------------------------ ruin

function ruinBody(hud: Hud, s: Scope, ruin: number): { title: () => string; body: HTMLElement } {
  const { game, ui } = hud;
  const info = (): ReturnType<typeof game.view.q.city.ruinInfo> => game.view.q.city.ruinInfo(ruin);
  const i0 = info();
  const district = i0.site.district;
  const body = h('div.hud-insp');
  body.appendChild(h('p.hud-note', null, t(i0.noteKey)));
  const host = h('div');
  body.appendChild(host);
  s.bind(() => info().state?.s ?? 'new', (st) => {
    host.replaceChildren();
    const cs = fresh(s, host);
    if (st === 'gone') { queueMicrotask(() => ui.close('inspector')); return; }
    if (st === 'queued' || st === 'salvaging' || st === 'preserving') {
      host.appendChild(h('p.hud-wait', null, Icon(st === 'preserving' ? 'ruin' : 'hammer', 18), h('span', null, t('hud.ruin.' + st))));
      if (st === 'queued') {
        host.appendChild(Button(cs, { label: t('hud.queue.cancel'), kind: 'ghost', anchor: 'inspector.cancelJob', onTap: () => run(hud, { type: 'job/cancel', index: game.view.state.jobs.findIndex((j) => j.k === 'ruin' && j.ruin === ruin) }, t('hud.queue.cancelled')) }));
      } else host.appendChild(timerBlock(cs, hud, -1 - ruin, 'inspector.rush'));
      return;
    }
    if (st === 'preserved') {
      const r = info();
      const tenant = r.state?.tenant;
      host.appendChild(section(t('hud.ruin.preserved'),
        h('p', null, t('hud.ruin.aura', { aura: t('hud.aura.' + r.preserve.aura) })),
        tenant !== undefined ? h('p', null, Icon('city', 16), ' ', t('hud.ruin.tenant', { name: t('building.' + (game.view.derived.buildingIndex.get(tenant)?.type ?? 'unterschlupf') + '.name') })) : h('p.hud-muted', null, t('hud.ruin.empty')),
        tenant === undefined ? actionButton(cs, { label: t('hud.ruin.release'), icon: 'swap', kind: 'ghost', anchor: 'inspector.release', allowed: () => game.can({ type: 'ruin/release', ruin }), onTap: () => { run(hud, { type: 'ruin/release', ruin }); } }) : null));
      return;
    }
    // Bergen | Bewahren side by side, with numbers and what is lost for good
    const salvage = h('div.hud-choice', { 'data-choice': 'salvage' },
      h('div.hud-choice__head', null, Icon('hammer', 20), h('b', null, t('hud.ruin.salvage'))),
      h('div.hud-choice__rows', null,
        h('div.hud-choice__label', null, t('hud.ruin.yield')), CostRow(cs, () => info().yield, { showMissing: false }),
        h('div.hud-choice__label', null, t('hud.ruin.wissen', { n: fmtNum(info().salvageWissen) })),
        h('div.hud-choice__label', null, t('hud.ruin.time', { time: fmtDuration(info().seconds) }))),
      h('p.hud-choice__loss', null, Icon('alert', 15), h('span', null, t('hud.ruin.salvage.loss'))),
      actionButton(cs, { label: t('hud.ruin.salvage.do'), anchor: 'inspector.salvage', allowed: () => info().canSalvage, onTap: () => { if (run(hud, { type: 'ruin/salvage', ruin }).ok) hud.audio.play('ruin.salvage'); } }));
    const preserve = h('div.hud-choice', { 'data-choice': 'preserve' },
      h('div.hud-choice__head', null, Icon('ruin', 20), h('b', null, t('hud.ruin.preserve'))),
      h('div.hud-choice__rows', null,
        h('div.hud-choice__label', null, t('hud.ruin.cost')), CostRow(cs, () => info().preserve.cost),
        h('div.hud-choice__label', null, t('hud.ruin.wissen', { n: fmtNum(info().preserve.wissen) })),
        h('div.hud-choice__label', null, t('hud.ruin.time', { time: fmtDuration(info().preserve.seconds) }))),
      h('p.hud-choice__gain', null, Icon('heart', 15), h('span', null, t('hud.ruin.preserve.gain', { aura: t('hud.aura.' + info().preserve.aura) }))),
      actionButton(cs, { label: t('hud.ruin.preserve.do'), kind: 'primary', anchor: 'inspector.preserve', allowed: () => game.can({ type: 'ruin/preserve', ruin }), onTap: () => { if (run(hud, { type: 'ruin/preserve', ruin }).ok) hud.audio.play('ruin.preserve'); } }));
    host.appendChild(h('div.hud-choices', null, salvage, preserve));
  });
  return { title: () => t('hud.ruin.title', { district: t('district.' + district + '.name') }), body };
}

// ------------------------------------------------------------------------------------------------ landmark

function landmarkBody(hud: Hud, s: Scope, id: LandmarkId): { title: () => string; body: HTMLElement } {
  const { game } = hud;
  const info = (): ReturnType<typeof game.view.q.city.landmarkInfo> => game.view.q.city.landmarkInfo(id);
  const body = h('div.hud-insp');
  body.appendChild(h('p.hud-note', null, t('landmark.' + id + '.ruin')));
  const dots = h('div.hud-stages');
  s.bind(() => info().state.stage, (n) => {
    dots.replaceChildren(...[1, 2, 3].map((i) => h('span.hud-stage', { 'data-done': String(i <= n) }, String(i))), h('span.hud-stages__txt', null, t('hud.lm.stage', { n })));
  });
  body.appendChild(dots);
  const host = h('div');
  body.appendChild(host);
  const purposeCard = (cs: Scope, p: 'a' | 'b', action: boolean): HTMLElement => {
    const st = info().state;
    const card = h('div.hud-choice', { 'data-choice': p, 'data-chosen': String(st.purpose === p) },
      thumb(hud, { landmark: id, purpose: p, size: 120 }, 'hud-thumb hud-thumb--wide'),
      h('b', null, t('landmark.' + id + '.' + p + '.name')),
      h('p.hud-choice__desc', null, t('landmark.' + id + '.' + p + '.desc')));
    if (action) card.appendChild(actionButton(cs, { label: t('hud.lm.restoreAs'), ...(p === 'a' ? { kind: 'primary' as const } : {}), anchor: 'inspector.purpose.' + p, allowed: () => game.can({ type: 'landmark/restore', id, purpose: p }), onTap: () => { if (run(hud, { type: 'landmark/restore', id, purpose: p }).ok) hud.audio.play('landmark.restore'); } }));
    return card;
  };
  s.bind(() => { const i = info(); return `${i.state.stage}|${i.state.working ? 1 : 0}|${i.state.queued ? 1 : 0}|${i.state.purpose ?? ''}|${i.canSwitch ? 1 : 0}`; }, () => {
    host.replaceChildren();
    const cs = fresh(s, host);
    const i = info();
    const st = i.state;
    if (st.working) { host.appendChild(timerBlock(cs, hud, -1 - i.site.id, 'inspector.rush')); return; }
    if (st.queued) {
      host.appendChild(h('p.hud-wait', null, Icon('hammer', 18), h('span', null, t('hud.lm.queued'))));
      host.appendChild(Button(cs, { label: t('hud.queue.cancel'), kind: 'ghost', anchor: 'inspector.cancelJob', onTap: () => run(hud, { type: 'job/cancel', index: game.view.state.jobs.findIndex((j) => j.k === 'landmark' && j.id === id) }, t('hud.queue.cancelled')) }));
      return;
    }
    if (st.stage >= 3) {
      if (st.purpose) host.appendChild(purposeCard(cs, st.purpose, false));
      if (i.canSwitch) host.appendChild(actionButton(cs, { label: t('hud.lm.switch'), icon: 'swap', anchor: 'inspector.switch', allowed: () => game.can({ type: 'landmark/switch', id }), onTap: () => { run(hud, { type: 'landmark/switch', id }); } }));
      return;
    }
    if (i.next) {
      host.appendChild(section(t('hud.lm.next', { n: st.stage + 1 }), h('div.hud-line', null, h('span.hud-line__label', null, t('hud.ruin.cost')), CostRow(cs, () => info().next?.cost ?? {})), h('div.hud-line', null, h('span.hud-line__label', null, t('hud.ruin.time', { time: fmtDuration(i.next.seconds) })))));
    }
    if (st.stage === 2) {
      host.appendChild(h('p.hud-muted', null, t('hud.lm.choose')));
      host.appendChild(h('div.hud-choices', null, purposeCard(cs, 'a', true), purposeCard(cs, 'b', true)));
    } else {
      host.appendChild(actionButton(cs, { label: t('hud.lm.restore'), icon: 'landmark', kind: 'primary', anchor: 'inspector.restore', allowed: () => game.can({ type: 'landmark/restore', id }), onTap: () => { if (run(hud, { type: 'landmark/restore', id }).ok) hud.audio.play('landmark.restore'); } }));
      host.appendChild(h('div.hud-choices.is-preview', null, purposeCard(cs, 'a', false), purposeCard(cs, 'b', false)));
    }
  });
  const verb = h('div.hud-verbund');
  s.bind(() => game.view.q.city.verbuende().filter((v) => v.def.parts.some((p) => p.landmark === id)).map((v) => v.def.id + (v.active ? '+' : '')).join(','), (k) => {
    verb.replaceChildren();
    for (const v of game.view.q.city.verbuende().filter((x) => x.def.parts.some((p) => p.landmark === id))) {
      const parts = v.def.parts.map((p) => t('landmark.' + p.landmark + '.' + p.purpose + '.name')).join(' + ');
      verb.appendChild(h('div.hud-verbund__item', { 'data-active': String(v.active) }, Icon(v.active ? 'check' : 'landmark', 16), h('div', null, h('b', null, t('verbund.' + v.def.id + '.name')), h('small', null, parts), h('small', null, t('verbund.' + v.def.id + '.desc')))));
    }
    void k;
  });
  const verbSec = section(t('hud.lm.verbund'), verb);
  s.bind(() => verb.childElementCount > 0, (on) => { verbSec.hidden = !on; });
  body.appendChild(verbSec);
  return { title: () => t('landmark.' + id + '.name'), body };
}

// ------------------------------------------------------------------------------------------------ Daemmerquelle

function quelleBody(hud: Hud, s: Scope, id: string): { title: () => string; body: HTMLElement } {
  const { game } = hud;
  const q = (): ReturnType<typeof game.view.q.light.quellen>[number] | undefined => game.view.q.light.quellen().find((x) => x.id === id);
  const body = h('div.hud-insp');
  const head = h('div.hud-quelle', null, ring(s, () => q()?.progress ?? 0, 64, 'violet'), h('div.hud-quelle__txt'));
  const txt = head.lastElementChild as HTMLElement;
  s.bind(() => { const x = q(); return x ? `${x.state.mode}|${x.state.target}|${x.holding ? 1 : 0}|${x.holdsTonight ? 1 : 0}|${x.strength}` : ''; }, (k) => {
    const [mode, target, holding, tonight, strength] = k.split('|') as [string, string, string, string, string];
    fill(txt,
      h('b', null, t('hud.quelle.mode.' + mode)),
      h('small', null, t('hud.quelle.strength', { n: strength })),
      mode === 'offen' ? h('span.hud-fact', { 'data-tone': holding === '1' ? 'good' : 'bad' }, Icon(holding === '1' ? 'check' : 'alert', 15), h('span', null, t(holding === '1' ? 'hud.quelle.holding' : 'hud.quelle.notHolding.' + target))) : null,
      mode === 'offen' ? h('span.hud-fact', { 'data-tone': tonight === '1' ? 'good' : 'bad' }, Icon('moon', 15), h('span', null, t(tonight === '1' ? 'hud.quelle.tonight.ok' : 'hud.quelle.tonight.bad'))) : null,
    );
  });
  body.appendChild(head);
  const host = h('div');
  s.bind(() => { const x = q(); return x ? `${x.state.mode}|${x.state.target}` : ''; }, (k) => {
    host.replaceChildren();
    const cs = fresh(s, host);
    const [mode, target] = k.split('|') as [string, string];
    if (!mode) return;
    if (mode === 'offen') {
      const row = h('div.hud-choices');
      for (const tg of ['siegeln', 'betten'] as const) {
        const on = target === tg;
        row.appendChild(h('div.hud-choice', { 'data-choice': tg, 'data-chosen': String(on) },
          h('div.hud-choice__head', null, Icon(tg === 'siegeln' ? 'beam' : 'candle', 20), h('b', null, t('hud.quelle.' + tg))),
          h('p.hud-choice__desc', null, t('hud.quelle.' + tg + '.desc')),
          on ? h('span.hud-badge', null, t('hud.quelle.current')) : actionButton(cs, { label: t('hud.quelle.choose'), anchor: 'inspector.quelle.' + tg, allowed: () => game.can({ type: 'quelle/target', id, target: tg }), onTap: () => { run(hud, { type: 'quelle/target', id, target: tg }); } })));
      }
      host.appendChild(row);
    } else {
      host.appendChild(h('p', null, t('hud.quelle.done.' + mode)));
      host.appendChild(actionButton(cs, { label: t('hud.quelle.convert'), icon: 'swap', anchor: 'inspector.quelle.convert', allowed: () => q()?.canConvert ?? { ok: false, reason: 'not_found' }, onTap: () => { run(hud, { type: 'quelle/convert', id }); } }));
    }
  });
  body.appendChild(host);
  return { title: () => t('hud.quelle.title'), body };
}

// ------------------------------------------------------------------------------------------------ registration

/** Ground rect of an inspected building or ruin (the targets a tap can lie under the sheet). */
function targetRect(hud: Hud, hit: PickResult): CellRect | null {
  const v = hud.game.view;
  if (hit.k === 'building') {
    const b = v.derived.buildingIndex.get(hit.id);
    const def = b ? v.content.buildings[b.type] : undefined;
    return b && def ? footprintRect(def.size, b.x, b.y, b.rot) : null;
  }
  if (hit.k === 'ruin') return v.derived.world.ruins.find((r) => r.id === hit.ruin)?.rect ?? null;
  return null;
}

/** A tapped building low on the screen ends up under the sheet that opens for it: the camera glides it into the free area. */
function keepInView(hud: Hud, scope: Scope, el: HTMLElement, hit: PickResult): void {
  const r = targetRect(hud, hit);
  if (!r) return;
  let live = true;
  scope.add(() => { live = false; });
  requestAnimationFrame(() => {
    if (!live || !el.isConnected) return;
    const cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    const p = hud.render.project(cx, 0.5, cy);
    const box = el.getBoundingClientRect();                       // its size: the sheet may still be sliding in
    let top = 0;
    for (const band of document.querySelectorAll<HTMLElement>('[data-inset="top"]')) top = Math.max(top, band.getBoundingClientRect().bottom);
    const landscape = window.innerWidth > window.innerHeight;
    const left = hud.game.settings.leftHanded;
    const covered = !p.visible || p.y < top + 8
      || (landscape ? (left ? p.x < box.width + 16 : p.x > window.innerWidth - box.width - 16) : p.y > window.innerHeight - box.height - 24);
    if (covered) void hud.render.camera.focusCell(Math.floor(cx), Math.floor(cy));
  });
}

export function registerInspector(hud: Hud): void {
  const { ui, game, render } = hud;

  hud.inspect = (hit: PickResult): void => {
    if (game.mode !== 'game') return;
    if (hit.k === 'pickup') {
      const r = game.dispatch({ type: 'pickup/collect', id: hit.id });
      if (!r.ok) ui.toast(reasonText(r), { kind: 'warn' });
      return;
    }
    if (hit.k === 'cell') {
      if (game.view.q.city.rubbleAt(hit.x, hit.y)) {
        const r = game.dispatch({ type: 'rubble/clear', x: hit.x, y: hit.y });
        if (!r.ok) ui.toast(reasonText(r), { kind: 'warn' });
        return;
      }
      render.select(null);
      ui.close('inspector');
      return;
    }
    // the inspector selects its target itself: selecting here would be undone by the dispose of the inspector it replaces
    ui.open('inspector', hit);
  };

  ui.register({
    id: 'inspector', layer: 'sheet',
    create(_ui, params) {
      const scope = new Scope();
      const hit = params as PickResult | undefined;
      let made: { title: () => string; body: HTMLElement } | null = null;
      if (hit?.k === 'building' && game.view.derived.buildingIndex.has(hit.id)) made = buildingBody(hud, scope, hit.id);
      else if (hit?.k === 'ruin') made = ruinBody(hud, scope, hit.ruin);
      else if (hit?.k === 'landmark') made = landmarkBody(hud, scope, hit.id);
      else if (hit?.k === 'megaproject') made = { title: () => t('mega.' + hit.id + '.name'), body: megaprojectPanel(hud, scope, hit.id) };
      else if (hit?.k === 'quelle') made = quelleBody(hud, scope, hit.id);
      if (!made) {
        queueMicrotask(() => ui.close('inspector'));
        return { el: h('div'), scope };
      }
      if (hit?.k === 'building') scope.bind(() => game.view.derived.buildingIndex.has(hit.id), (alive) => { if (!alive) queueMicrotask(() => ui.close('inspector')); });
      render.select(hit!);
      scope.add(() => render.select(null));
      const el = Sheet({ title: made.title(), onClose: () => ui.close('inspector') }, made.body);
      el.dataset.kind = hit!.k;
      keepInView(hud, scope, el, hit!);
      return { el, scope };
    },
  });
}

