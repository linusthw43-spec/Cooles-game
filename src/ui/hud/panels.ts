// HUD sheets: resource explanation (with Merken), Lager, energy (forecast, Quellen, night mode, Lichtstimmung, Lichtpuls, Dunkelstunde,
// weather), goals (chapter gates, deeds, Zeig mir), Bauliste, megaproject and district panel (ARCHITECTURE 15.4; GAME_DESIGN 19).
import type { DistrictId, MegaprojectId, ResourceId } from '../../core/ids';
import { DISTRICTS, RESOURCES } from '../../core/ids';
import type { NightMode } from '../../core/state';
import { has, fmtDuration, fmtNum, fmtRate, t } from '../../core/strings';
import { Button, CostRow, Icon, Meter, ResIcon, Scope, Sheet, Stepper, Swatches, h, keyedList, onTap } from '../kit';
import type { Hud } from './shared';
import { actionButton, fresh, fill, line, reasonText, section, timerBlock } from './shared';

const NIGHT_MODES: readonly NightMode[] = ['halten', 'sparen', 'notlicht'];
const MEISTER = ['licht', 'wahrzeichen', 'stufe3', 'zuversicht', 'quellen', 'gedaechtnis'] as const;
const WEATHER_ICON: Record<string, string> = { klar: 'sun', wechselhaft: 'cloud', sturm: 'storm' };

const feature = (hud: Hud, id: string): boolean => hud.game.view.state.unlocks.features.includes(id as never);
function run(hud: Hud, cmd: Parameters<Hud['game']['dispatch']>[0], ok?: string): boolean {
  const r = hud.game.dispatch(cmd);
  if (!r.ok) hud.ui.toast(reasonText(r), { kind: 'warn' });
  else if (ok) hud.ui.toast(ok, { kind: 'good' });
  return r.ok;
}

/** Resources the player knows: tier-0 goods, anything in stock or produced, what the HUD shows; Wissen with research, Funken with the feature. */
// CONTRACT-GAP: no query lists the resources the player knows; this mirrors the HUD rule locally
export function knownResources(hud: Hud): ResourceId[] {
  const v = hud.game.view;
  const shown = v.q.economy.hudResources();
  return RESOURCES.filter((id) => {
    if (id === 'funken') return feature(hud, 'funken');
    if (id === 'wissen') return feature(hud, 'research') || v.state.res.wissen > 0;
    if (v.content.resources[id]?.tier === 0 && id !== 'datenkerne') return true;
    return v.state.res[id] > 0 || v.derived.econ.rates[id].prod > 0 || shown.includes(id);
  });
}

function etaText(r: { net: number; etaSec: number | null; amount: number; cap: number }): string {
  if (r.etaSec === null || !Number.isFinite(r.etaSec)) return r.amount >= r.cap - 0.5 && Number.isFinite(r.cap) ? t('hud.res.full') : t('hud.res.steady');
  return t(r.net > 0 ? 'hud.res.fullIn' : 'hud.res.emptyIn', { time: fmtDuration(r.etaSec) });
}

// ------------------------------------------------------------------------------------------------ resource

function resourceSheet(hud: Hud, s: Scope, id: ResourceId): HTMLElement {
  const { game, ui, render } = hud;
  const r = (): ReturnType<typeof game.view.q.economy.resource> => game.view.q.economy.resource(id);
  const amount = h('b.hud-res__amount');
  const cap = h('span.hud-res__cap');
  s.bind(() => `${Math.floor(r().amount)}|${r().cap}`, () => {
    const x = r();
    amount.textContent = fmtNum(Math.floor(x.amount));
    cap.textContent = Number.isFinite(x.cap) ? '/ ' + fmtNum(x.cap) : t('hud.res.nocap');
  });
  const meter = Meter(s, { value: () => r().amount, max: () => (Number.isFinite(r().cap) ? r().cap : Math.max(1, r().amount)), tone: () => (id === 'wissen' || id === 'datenkerne' ? 'cyan' : 'amber') });
  const head = h('div.hud-res', null, h('span.hud-res__icon', null, Icon('res.' + id, 32)), h('div.hud-res__nums', null, h('div', null, amount, ' ', cap), meter));
  const rates = h('div.hud-facts', null,
    line(s, t('hud.res.prod'), () => fmtRate(r().prod), { icon: 'up' }),
    line(s, t('hud.res.cons'), () => fmtRate(-r().cons), { icon: 'minus' }),
    line(s, t('hud.res.net'), () => fmtRate(r().net), { icon: 'pulse', tone: () => (r().net < -1e-6 ? 'warn' : r().net > 1e-6 ? 'good' : 'normal') }),
    line(s, t('hud.res.eta'), () => etaText(r()), { icon: 'timer' }));
  const producers = h('div.hud-list');
  keyedList(producers, s, () => game.view.q.economy.producers(id).slice().sort((a, b) => b.rate - a.rate).slice(0, 12), (p) => p.building, (p, rs) => {
    const inst = game.view.derived.buildingIndex.get(p.building);
    const rate = h('b');
    rs.bind(() => game.view.q.economy.producers(id).find((x) => x.building === p.building)?.rate ?? 0, (v) => { rate.textContent = fmtRate(v); });
    const row = h('button.hud-list__row', { type: 'button' }, Icon('build', 18), h('span', null, inst ? t('building.' + inst.type + '.name') : ''), rate, Icon('chevron', 16));
    onTap(row, () => {
      const b = game.view.derived.buildingIndex.get(p.building);
      if (!b) return;
      const def = game.view.content.buildings[b.type];
      void render.camera.focusCell(b.x + (def.size[0] >> 1), b.y + (def.size[1] >> 1));
      hud.inspect({ k: 'building', id: b.id });
    });
    return row;
  });
  const none = h('p.hud-muted', null, t('hud.res.noProducers'));
  s.bind(() => producers.childElementCount === 0, (e) => { none.hidden = !e; });
  const pinned = (): boolean => game.view.q.economy.pinned() === id;
  const pin = Button(s, {
    label: () => (pinned() ? t('hud.res.unpin') : t('btn.remember')), icon: 'pin', kind: 'primary', anchor: 'resource.pin',
    disabled: () => !game.can({ type: 'resource/pin', res: pinned() ? null : id }).ok,
    onTap: () => { if (run(hud, { type: 'resource/pin', res: pinned() ? null : id })) ui.close('resource'); },
  });
  const pinNote = h('small.hud-muted', null, t('hud.res.pin.note'));
  const pinRow = h('div.hud-pinrow', null, pin, pinNote);
  if (id === 'funken') pinRow.hidden = true;
  const desc = has('hud.res.desc.' + id) ? h('p.hud-insp__desc', null, t('hud.res.desc.' + id)) : null;
  return h('div.hud-insp', null, head, desc, section(null, rates), section(t('hud.res.sources'), producers, none), pinRow);
}

// ------------------------------------------------------------------------------------------------ Lager

function storageSheet(hud: Hud, s: Scope): HTMLElement {
  const { game, ui } = hud;
  const list = h('div.hud-store');
  keyedList(list, s, () => knownResources(hud), (id) => id, (id, rs) => {
    const r = (): ReturnType<typeof game.view.q.economy.resource> => game.view.q.economy.resource(id);
    const n = h('b');
    const rate = h('small');
    const eta = h('small.hud-muted');
    rs.bind(() => `${Math.floor(r().amount)}|${r().cap}|${r().net.toFixed(1)}|${Math.round(r().etaSec ?? -1)}`, () => {
      const x = r();
      n.textContent = fmtNum(Math.floor(x.amount)) + (Number.isFinite(x.cap) ? ' / ' + fmtNum(x.cap) : '');
      rate.textContent = fmtRate(x.net);
      rate.dataset.sign = x.net < -1e-6 ? 'minus' : x.net > 1e-6 ? 'plus' : 'zero';
      eta.textContent = etaText(x);
    });
    const row = h('button.hud-store__row', { type: 'button', 'data-anchor': 'storage.' + id },
      ResIcon(id), h('span.hud-store__name', null, t('res.' + id + '.name')), n,
      Meter(rs, { value: () => r().amount, max: () => (Number.isFinite(r().cap) ? r().cap : Math.max(1, r().amount)), tone: () => (id === 'wissen' || id === 'datenkerne' ? 'cyan' : 'amber') }),
      rate, eta);
    rs.bind(() => game.view.state.pinned === id, (p) => { row.classList.toggle('is-pinned', p); });
    onTap(row, () => ui.open('resource', { id }));
    return row;
  });
  const rl = (): ReturnType<typeof game.view.q.economy.ruecklage> => game.view.q.economy.ruecklage();
  const ruecklage = h('div.hud-ruecklage', null, h('div.hud-line', null, Icon('box', 18), h('span.hud-line__label', null, t('hud.storage.ruecklage')), CostRow(s, () => rl().bundle, { showMissing: false })),
    actionButton(s, { label: t('hud.storage.collect'), icon: 'check', anchor: 'storage.collect', allowed: () => game.can({ type: 'offline/collect' }), onTap: () => { run(hud, { type: 'offline/collect' }, t('hud.storage.collected')); } }));
  s.bind(() => rl().empty, (e) => { ruecklage.hidden = e; });
  return h('div.hud-insp', null, list, ruecklage);
}

// ------------------------------------------------------------------------------------------------ energy

function energySheet(hud: Hud, s: Scope): HTMLElement {
  const { game, ui, render } = hud;
  const e = (): ReturnType<typeof game.view.q.light.energy> => game.view.q.light.energy();
  const battery = h('div.hud-bat', null,
    h('div.hud-bat__head', null, Icon('battery', 20), h('span', null, t('hud.energy.battery')), h('b')),
    Meter(s, { value: () => e().stored, max: () => Math.max(1, e().capacity), tone: () => 'cyan' }));
  const batVal = battery.querySelector('b')!;
  s.bind(() => `${Math.round(e().stored)}|${Math.round(e().capacity)}`, (k) => { const [a, b] = k.split('|'); batVal.textContent = `${fmtNum(Number(a))} / ${fmtNum(Number(b))} Ld`; });
  const flows = h('div.hud-facts',
    null,
    line(s, t('hud.energy.supply'), () => fmtNum(e().supply, 1) + ' ' + t('unit.energy'), { icon: 'energy' }),
    line(s, t('hud.energy.demandLight'), () => fmtNum(e().lightDemand, 1) + ' ' + t('unit.energy'), { icon: 'beam' }),
    line(s, t('hud.energy.demandBuildings'), () => fmtNum(e().buildingDemand, 1) + ' ' + t('unit.energy'), { icon: 'build' }),
    line(s, t('hud.energy.net'), () => (e().net >= 0 ? '+' : '−') + fmtNum(Math.abs(e().net), 1) + ' ' + t('unit.energy'), { icon: 'pulse', tone: () => (e().shortage ? 'bad' : e().net < 0 ? 'warn' : 'good') }),
    line(s, t('hud.energy.nightFirm'), () => t('hud.energy.nightFirm.v', { have: fmtNum(e().nightFirm, 1), need: fmtNum(e().nightDemand, 1) }), { icon: 'moon' }));
  const shortage = h('p.hud-warn', null, Icon('alert', 18), h('span', null, t('hud.energy.shortage')));
  s.bind(() => e().shortage, (on) => { shortage.hidden = !on; });

  // forecast for the coming night
  const fc = h('div.hud-fc');
  s.bind(() => { if (!feature(hud, 'forecast')) return ''; const f = game.view.q.light.forecast(); return `${f.ok ? 1 : 0}|${Math.round(f.deficitLd)}|${f.emptyInSec === null ? '' : Math.round(f.emptyInSec / 10)}`; }, (k) => {
    fc.replaceChildren();
    fc.hidden = k === '';
    if (!k) return;
    const f = game.view.q.light.forecast();
    fc.dataset.ok = String(f.ok);
    fc.append(Icon(f.ok ? 'check' : 'alert', 22), h('div', null, h('b', null, t(f.ok ? 'hud.energy.fc.ok' : 'hud.energy.fc.bad', { n: fmtNum(Math.round(f.deficitLd)) })),
      h('small', null, f.emptyInSec === null ? t('hud.energy.fc.never') : t('hud.energy.fc.empty', { time: fmtDuration(f.emptyInSec) }))));
  });

  // Quellen: does each hold tonight?
  const quellen = h('div.hud-list');
  keyedList(quellen, s, () => (feature(hud, 'sealing') || feature(hud, 'bedding') ? game.view.q.light.quellen().filter((x) => x.visible && x.state.mode === 'offen') : []), (x) => x.id, (x, rs) => {
    const tonight = h('b');
    rs.bind(() => game.view.q.light.quellen().find((y) => y.id === x.id)?.holdsTonight ?? false, (ok) => { tonight.textContent = t(ok ? 'hud.quelle.tonight.ok' : 'hud.quelle.tonight.bad'); tonight.dataset.tone = ok ? 'good' : 'bad'; });
    const row = h('button.hud-list__row', { type: 'button' }, Icon('quelle', 18), h('span', null, t('hud.quelle.row', { district: t('district.' + x.district + '.name'), target: t('hud.quelle.' + x.state.target) })), tonight, Icon('chevron', 16));
    onTap(row, () => { void render.camera.focusCell(x.x, x.y); hud.inspect({ k: 'quelle', id: x.id }); });
    return row;
  });
  const quellenSec = section(t('hud.energy.quellen'), quellen);
  s.bind(() => quellen.childElementCount > 0, (on) => { quellenSec.hidden = !on; });

  // night mode
  const modes = h('div.hud-seg', { role: 'radiogroup' });
  for (const m of NIGHT_MODES) {
    const b = h('button.hud-seg__btn', { type: 'button', role: 'radio', 'data-anchor': 'energy.night.' + m }, h('b', null, t('hud.night.' + m)), h('small', null, t('hud.night.' + m + '.desc')));
    s.bind(() => game.view.state.light.nightMode === m, (on) => { b.classList.toggle('is-active', on); b.setAttribute('aria-checked', String(on)); });
    onTap(b, () => { run(hud, { type: 'light/nightMode', mode: m }); });
    modes.appendChild(b);
  }
  const nightSec = section(t('hud.night.title'), modes);
  s.bind(() => feature(hud, 'nightModes'), (on) => { nightSec.hidden = !on; });

  // Lichtstimmung and Lichtpuls per open district
  const districts = h('div.hud-list');
  keyedList(districts, s, () => DISTRICTS.filter((d) => game.view.state.districts[d].state === 'open'), (d) => d, (d, rs) => districtLightRow(hud, rs, d));
  const distSec = section(t('hud.energy.districts'), districts);
  s.bind(() => feature(hud, 'stimmung') || feature(hud, 'funken'), (on) => { distSec.hidden = !on; });

  // Dunkelstunde, weather, flood
  const extra = h('div.hud-facts');
  const dk = (): ReturnType<typeof game.view.q.light.dunkelstunde> => game.view.q.light.dunkelstunde();
  const dunkel = h('div.hud-line');
  s.bind(() => { const d = dk(); return `${d.active ? Math.ceil(d.remainingSec) : -1}|${d.allowed.ok ? 1 : 0}`; }, (k) => {
    const [rem, ok] = k.split('|') as [string, string];
    dunkel.replaceChildren();
    const cs = fresh(s, dunkel);
    dunkel.hidden = rem === '-1' && ok !== '1';
    if (rem !== '-1') dunkel.append(Icon('moon', 18), h('span.hud-line__label', null, t('hud.dunkel.active', { time: fmtDuration(Number(rem)) })));
    else dunkel.append(Icon('moon', 18), h('span.hud-line__label', null, t('hud.dunkel.desc')), Button(cs, { label: t('hud.dunkel.start'), anchor: 'energy.dunkel', onTap: () => { run(hud, { type: 'light/dunkelstunde' }); } }));
  });
  extra.appendChild(dunkel);
  const weather = h('div.hud-weather');
  s.bind(() => { const w = game.view.q.light.weather(); return w ? `${w.district}|${w.today}|${w.forecast.join(',')}` : ''; }, (k) => {
    weather.replaceChildren();
    weather.hidden = !k;
    if (!k) return;
    const w = game.view.q.light.weather()!;
    weather.append(h('span.hud-weather__label', null, t('hud.weather', { district: t('district.' + w.district + '.name') })),
      ...[w.today, ...w.forecast].slice(0, 4).map((id, i) => h('span.hud-weather__day', { 'data-kind': id }, Icon(WEATHER_ICON[id] ?? 'sun', 20), h('small', null, i === 0 ? t('hud.weather.today') : t('hud.weather.inDays', { n: i })), h('small', null, t('hud.weather.' + id)))));
  });
  extra.appendChild(weather);
  const flood = line(s, t('hud.flood'), () => { const f = game.view.q.light.flood(); if (f.active) return t('hud.flood.active.' + f.kind); if (f.forecastDay === null) return '';
    const n = f.forecastDay - game.view.clock.day;
    return n <= 0 ? t('hud.flood.today') : n === 1 ? t('hud.flood.tomorrow') : t('hud.flood.in', { n }); }, { icon: 'wave' });
  s.bind(() => { const f = game.view.q.light.flood(); return f.active || f.forecastDay !== null; }, (on) => { flood.hidden = !on; });
  extra.appendChild(flood);
  void ui;
  return h('div.hud-insp', null, shortage, battery, fc, section(null, flows), quellenSec, nightSec, distSec, extra);
}

function districtLightRow(hud: Hud, s: Scope, d: DistrictId): HTMLElement {
  const { game } = hud;
  const st = (): ReturnType<typeof game.view.q.light.stimmung> => game.view.q.light.stimmung(d);
  const row = h('div.hud-drow');
  const name = h('b', null, t('district.' + d + '.name'));
  const stimmung = h('div.hud-seg.hud-seg--sm');
  for (const m of ['strahl', 'kerze'] as const) {
    const b = h('button.hud-seg__btn', { type: 'button', 'data-anchor': 'energy.stimmung.' + d + '.' + m }, Icon(m === 'strahl' ? 'beam' : 'candle', 18), h('span', null, t('hud.stimmung.' + m)));
    s.bind(() => `${st().mode === m ? 1 : 0}|${st().canChange.ok ? 1 : 0}`, (k) => {
      const on = k[0] === '1';
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-disabled', String(!on && k[2] !== '1'));
    });
    onTap(b, () => { if (st().mode !== m) run(hud, { type: 'light/stimmung', district: d, mode: m }); });
    stimmung.appendChild(b);
  }
  s.bind(() => feature(hud, 'stimmung'), (on) => { stimmung.hidden = !on; });
  const pulse = Button(s, { label: t('hud.funken.pulse'), icon: 'pulse', anchor: 'energy.pulse.' + d, disabled: () => !game.can({ type: 'light/pulse', district: d }).ok, onTap: () => { run(hud, { type: 'light/pulse', district: d }, t('hud.funken.pulse.done', { district: t('district.' + d + '.name') })); } });
  s.bind(() => feature(hud, 'funken'), (on) => { pulse.hidden = !on; });
  row.append(name, stimmung, pulse);
  return row;
}

// ------------------------------------------------------------------------------------------------ goals

function goalsSheet(hud: Hud, s: Scope): HTMLElement {
  const { game, ui } = hud;
  const ch = (): ReturnType<typeof game.view.q.narrative.chapter> => game.view.q.narrative.chapter();
  const title = h('div.hud-goals__title');
  s.bind(() => ch().chapter, (n) => { title.replaceChildren(h('small', null, n === 0 ? t('hud.goals.prolog') : t('hud.goals.chapter', { n })), h('b', null, t('chapter.' + n + '.title', game.view.q.narrative.tokens()))); });
  const gates = h('div.hud-checklist');
  keyedList(gates, s, () => ch().gates, (g) => g.id, (g, rs) => {
    const row = h('div.hud-check');
    const go = Button(rs, { label: t('btn.show'), icon: 'eye', kind: 'ghost', anchor: 'goals.show.' + g.id, onTap: () => { const f = ch().gates.find((x) => x.id === g.id)?.focus; if (f) { ui.close('goals'); ui.focus(f); } } });
    rs.bind(() => ch().gates.find((x) => x.id === g.id)?.done ?? false, (done) => {
      row.dataset.done = String(done);
      fill(row, Icon(done ? 'check2' : 'box', 20), h('span.hud-check__text', null, t('chapter.' + ch().chapter + '.gate.' + g.id, game.view.q.narrative.tokens())), done || !g.focus ? null : go);
    });
    return row;
  });
  // the chapter's megaproject with its deed
  const mp = h('div');
  s.bind(() => game.view.q.city.activeMegaproject() ?? '', (id) => {
    mp.replaceChildren();
    if (!id) return;
    const cs = fresh(s, mp);
    const info = (): ReturnType<typeof game.view.q.city.megaprojectInfo> => game.view.q.city.megaprojectInfo(id as MegaprojectId);
    const deed = h('div.hud-check');
    cs.bind(() => { const d = info().deed; return d ? `${d.key}|${d.done ? 1 : 0}` : ''; }, (k) => {
      deed.replaceChildren();
      deed.hidden = !k;
      const d = info().deed;
      if (!d) return;
      deed.dataset.done = String(d.done);
      fill(deed, Icon(d.done ? 'check2' : 'star', 20), h('span.hud-check__text', null, h('small', null, t('hud.goals.deed')), t(d.key)),
        !d.done && d.focus ? Button(cs, { label: t('btn.show'), icon: 'eye', kind: 'ghost', anchor: 'goals.deed', onTap: () => { ui.close('goals'); ui.focus(d.focus!); } }) : null);
    });
    const open = h('button.hud-list__row', { type: 'button', 'data-anchor': 'goals.megaproject' }, Icon('wunder', 18), h('span', null, t('mega.' + id + '.name')), h('b'), Icon('chevron', 16));
    const pct = open.querySelector('b')!;
    cs.bind(() => { const i = info(); return `${i.state.stage}/${game.view.content.megaprojects[id as MegaprojectId].stages.length}`; }, (v) => { pct.textContent = v; });
    onTap(open, () => ui.open('megaproject', { id }));
    mp.append(section(t('hud.goals.project'), open, deed));
  });
  // Versammlung and Aufholhilfe
  const extra = h('div');
  s.bind(() => `${game.view.state.story.assembly}|${game.view.q.narrative.catchUp()?.node ?? ''}`, (k) => {
    extra.replaceChildren();
    const cs = fresh(s, extra);
    const [asm, node] = k.split('|') as [string, string];
    if (asm === 'ready') {
      extra.appendChild(h('div.hud-check', { 'data-done': 'false' }, Icon('seat', 20), h('span.hud-check__text', null, t('hud.goal.assembly.text')),
        Button(cs, { label: t('btn.show'), icon: 'eye', kind: 'ghost', anchor: 'goals.assembly', onTap: () => { ui.close('goals'); ui.focus({ k: 'building', id: 'leuchtfeuer' }); } })));
    }
    if (node) {
      const c = game.view.q.narrative.catchUp()!;
      extra.appendChild(h('div.hud-catchup', null, Icon('flame', 18), h('span', null, t('hud.goals.catchUp', { res: t('res.' + c.good + '.name'), KI: game.view.q.narrative.kiName() })),
        Button(cs, { label: t('hud.goals.catchUp.go'), anchor: 'goals.catchUp', onTap: () => { ui.close('goals'); ui.focus({ k: 'node', id: c.node }); } })));
    }
  });
  const tut = h('div.hud-goals__tut');
  s.bind(() => game.view.q.narrative.tutorial()?.text ?? '', (txt) => { tut.replaceChildren(txt ? h('p', null, Icon('flame', 16), ' ', txt) : ''); tut.hidden = !txt; });
  return h('div.hud-insp', null, title, tut, section(t('hud.goals.gates'), gates), extra, mp);
}

// ------------------------------------------------------------------------------------------------ Bauliste

function queueSheet(hud: Hud, s: Scope): HTMLElement {
  const { game, ui } = hud;
  const crews = h('div.hud-crews');
  s.bind(() => { const c = game.view.q.city.crews(); return `${c.busy}|${c.total}`; }, (k) => {
    const [busy, total] = k.split('|').map(Number) as [number, number];
    crews.replaceChildren(Icon('hammer', 20), h('span', null, t('hud.queue.crews', { busy, total })), h('span.hud-crews__dots', null, ...Array.from({ length: total }, (_, i) => h('span.hud-crews__dot', { 'data-busy': String(i < busy) }))));
  });
  // running timers: buildings, ruins and landmark stages
  const running = h('div.hud-list');
  const runningIds = (): { key: string; timer: number; label: string }[] => {
    const v = game.view;
    const out: { key: string; timer: number; label: string }[] = [];
    for (const b of v.state.buildings.list) if (b.state === 'constructing' || b.state === 'upgrading') out.push({ key: 'b' + b.id, timer: b.id, label: t(b.state === 'constructing' ? 'hud.queue.build' : 'hud.queue.upgrade', { name: t('building.' + b.type + '.name') }) });
    for (const [rid, rs] of Object.entries(v.state.ruins)) if (rs.s === 'salvaging' || rs.s === 'preserving') out.push({ key: 'r' + rid, timer: -1 - Number(rid), label: t(rs.s === 'salvaging' ? 'hud.queue.salvage' : 'hud.queue.preserve') });
    for (const [lid, ls] of Object.entries(v.state.landmarks)) {
      if (!ls?.working) continue;
      const site = v.derived.world.ruins.find((r) => r.landmark === lid);
      if (site) out.push({ key: 'l' + lid, timer: -1 - site.id, label: t('hud.queue.landmark', { name: t('landmark.' + lid + '.name') }) });
    }
    return out;
  };
  keyedList(running, s, runningIds, (x) => x.key, (x, rs) => h('div.hud-qrow', null, h('b', null, x.label), timerBlock(rs, hud, x.timer)));
  // waiting jobs, in order, with ETA and cancel
  const waiting = h('div.hud-list');
  const label = (j: ReturnType<typeof game.view.q.city.jobs>[number]): string => {
    if (j.label.k === 'building') {
      const b = j.job.k === 'building' ? game.view.derived.buildingIndex.get(j.job.id) : undefined;
      const key = b?.pending === 'upgrade' ? 'hud.queue.upgrade' : b?.pending === 'convert' ? 'hud.queue.convert' : 'hud.queue.build';
      return t(key, { name: t('building.' + j.label.id + '.name') });
    }
    if (j.label.k === 'landmark') return t('hud.queue.landmark', { name: t('landmark.' + j.label.id + '.name') });
    const rs = j.job.k === 'ruin' ? game.view.state.ruins[j.job.ruin] : undefined;
    return t(rs?.op === 'preserve' ? 'hud.queue.preserve' : 'hud.queue.salvage');
  };
  keyedList(waiting, s, () => game.view.q.city.jobs().map((j, i) => ({ j, i, key: JSON.stringify(j.job) })), (x) => x.key, (x, rs) => {
    const eta = h('small.hud-muted');
    const pos = h('span.hud-qrow__pos');
    const text = h('b', null, label(x.j));
    const idx = (): number => game.view.q.city.jobs().findIndex((y) => JSON.stringify(y.job) === x.key);
    rs.bind(() => { const i = idx(); const j = game.view.q.city.jobs()[i]; return `${i}|${j ? Math.ceil(j.etaSec) : 0}`; }, (k) => {
      const [i, sec] = k.split('|').map(Number) as [number, number];
      pos.textContent = String(i + 1);
      eta.textContent = t('hud.queue.eta', { time: fmtDuration(sec) });
    });
    const cancel = Button(rs, { label: t('hud.queue.cancel'), icon: 'close', kind: 'ghost', anchor: 'queue.cancel.' + x.i, onTap: () => { run(hud, { type: 'job/cancel', index: idx() }, t('hud.queue.cancelled')); } });
    return h('div.hud-qrow.hud-qrow--wait', null, pos, h('div.hud-qrow__txt', null, text, eta), cancel);
  });
  const emptyRun = h('p.hud-muted', null, t('hud.queue.idle'));
  s.bind(() => running.childElementCount === 0, (e) => { emptyRun.hidden = !e; });
  const emptyWait = h('p.hud-muted', null, t('hud.queue.empty'));
  s.bind(() => waiting.childElementCount === 0, (e) => { emptyWait.hidden = !e; });
  const max = h('small.hud-muted');
  s.bind(() => `${game.view.state.jobs.length}/${game.view.content.balance.buildQueueMax}`, (v) => { max.textContent = t('hud.queue.max', { v }); });
  void ui;
  return h('div.hud-insp', null, crews, section(t('hud.queue.running'), running, emptyRun), section(t('hud.queue.waiting'), max, waiting, emptyWait));
}

// ------------------------------------------------------------------------------------------------ megaproject

export function megaprojectPanel(hud: Hud, s: Scope, id: MegaprojectId): HTMLElement {
  const { game, ui } = hud;
  const def = game.view.content.megaprojects[id];
  const info = (): ReturnType<typeof game.view.q.city.megaprojectInfo> => game.view.q.city.megaprojectInfo(id);
  const body = h('div.hud-insp');
  body.appendChild(h('p.hud-insp__desc', null, t('mega.' + id + '.desc')));
  const stages = h('div.hud-stages');
  s.bind(() => info().state.stage, (n) => {
    stages.replaceChildren(...def.stages.map((_, i) => h('span.hud-stage', { 'data-done': String(i < n), 'data-current': String(i === n) }, String(i + 1))));
  });
  body.appendChild(stages);
  const host = h('div');
  body.appendChild(host);
  s.bind(() => `${info().state.stage}|${info().done ? 1 : 0}|${info().available ? 1 : 0}`, (k) => {
    host.replaceChildren();
    const cs = fresh(s, host);
    const i = info();
    if (i.done) { host.appendChild(h('p.hud-good', null, Icon('check', 18), h('span', null, t('hud.mega.done')))); return; }
    const n = i.state.stage + 1;
    host.appendChild(h('h3.hud-sec__title', null, t('hud.mega.stage', { n, total: def.stages.length }) + (has('mega.' + id + '.stage.' + n) ? ' · ' + t('mega.' + id + '.stage.' + n) : '')));
    if (!i.available) { host.appendChild(h('p.hud-muted', null, Icon('lock', 16), ' ', t('hud.mega.unavailable'))); return; }
    // delivery per resource: delivered / total of this stage
    const stageCost = def.stages[i.state.stage]?.cost ?? {};
    const rows = h('div.hud-deliver');
    for (const r of RESOURCES) {
      const total = stageCost[r];
      if (!total) continue;
      const v = h('small');
      cs.bind(() => Math.floor(info().state.delivered[r] ?? 0), (d) => { v.textContent = `${fmtNum(d)} / ${fmtNum(total)}`; });
      rows.appendChild(h('div.hud-deliver__row', null, ResIcon(r), h('span', null, t('res.' + r + '.name')), v, Meter(cs, { value: () => info().state.delivered[r] ?? 0, max: () => total })));
    }
    host.appendChild(rows);
    host.appendChild(h('div.hud-line', null, h('span.hud-line__label', null, t('hud.mega.deliverable')), CostRow(cs, () => info().deliverable, { showMissing: false })));
    let parts = 0;
    if (def.kind === 'wunder') {
      const p = (): ReturnType<typeof game.view.q.city.megaprojectInfo>['parts'] => info().parts;
      host.appendChild(h('div.hud-line', null, Icon('wunder', 18), h('span.hud-line__label', null, t('hud.mega.parts')),
        Stepper(cs, { value: () => parts, min: 0, max: () => p().usable, onChange: (v) => { parts = v; cs.refresh(); } })));
      const share = h('small.hud-muted');
      cs.bind(() => `${p().have}|${Math.round(p().sharePerPart * 100)}`, (x) => { const [have, pct] = x.split('|'); share.textContent = t('hud.mega.parts.note', { have: have!, pct: pct! }); });
      host.appendChild(share);
    }
    host.appendChild(actionButton(cs, {
      label: t('hud.mega.deliver'), icon: 'check', kind: 'primary', anchor: 'megaproject.deliver',
      allowed: () => game.can({ type: 'megaproject/deliver', id, ...(parts > 0 ? { parts } : {}) }),
      onTap: () => { if (run(hud, { type: 'megaproject/deliver', id, ...(parts > 0 ? { parts } : {}) }, t('hud.mega.delivered'))) { parts = 0; cs.refresh(); } },
    }));
    const pinned = (): boolean => game.view.state.megaprojects.pinned === id;
    const pin = Button(cs, { label: () => (pinned() ? t('hud.mega.unpin') : t('hud.mega.pin')), icon: 'pin', anchor: 'megaproject.pin', disabled: () => !game.can({ type: 'megaproject/pin', id: pinned() ? null : id }).ok, onTap: () => { run(hud, { type: 'megaproject/pin', id: pinned() ? null : id }); } });
    const flow = h('small.hud-muted');
    cs.bind(() => (pinned() ? JSON.stringify(game.view.derived.city.flows) : ''), (f) => { flow.textContent = f && f !== '{}' ? t('hud.mega.flow', { what: RESOURCES.filter((r) => (game.view.derived.city.flows[r] ?? 0) > 0).map((r) => fmtRate(game.view.derived.city.flows[r]!) + ' ' + t('res.' + r + '.name')).join(', ') }) : pinned() ? '' : t('hud.mega.pin.note'); });
    host.appendChild(h('div.hud-pinrow', null, pin, flow));
    void k;
  });
  const deed = h('div.hud-check');
  s.bind(() => { const d = info().deed; return d ? `${d.key}|${d.done ? 1 : 0}` : ''; }, (k) => {
    deed.replaceChildren();
    deed.hidden = !k;
    const d = info().deed;
    if (!d) return;
    const cs = fresh(s, deed);
    deed.dataset.done = String(d.done);
    fill(deed, Icon(d.done ? 'check2' : 'star', 20), h('span.hud-check__text', null, h('small', null, t('hud.goals.deed')), t(d.key)),
      !d.done && d.focus ? Button(cs, { label: t('btn.show'), icon: 'eye', kind: 'ghost', anchor: 'megaproject.deed', onTap: () => { ui.close('megaproject'); ui.close('inspector'); ui.focus(d.focus!); } }) : null);
  });
  body.appendChild(deed);
  return body;
}

// ------------------------------------------------------------------------------------------------ district

function districtSheet(hud: Hud, s: Scope, id: DistrictId): HTMLElement {
  const { game } = hud;
  const info = (): ReturnType<typeof game.view.q.city.districtInfo> => game.view.q.city.districtInfo(id);
  const st = (): ReturnType<typeof game.view.q.city.districtInfo>['state'] => info().state;
  const body = h('div.hud-insp');
  body.appendChild(h('p.hud-insp__desc', null, t('district.' + id + '.desc')));
  if (has('district.' + id + '.rule')) body.appendChild(h('p.hud-rule', null, Icon('info', 16), h('span', null, t('district.' + id + '.rule'))));
  const accents = game.view.content.accents;
  const colors = (): { id: number; color: number; locked?: boolean }[] => accents.map((a, i) => ({ id: i, color: a.color, locked: !game.can({ type: 'district/accent', district: id, accent: i }).ok && st().accent !== i }));
  const sw = Swatches(s, { colors, active: () => st().accent, onSelect: (accent) => { run(hud, { type: 'district/accent', district: id, accent, ...(st().accent2 !== null ? { accent2: st().accent2 } : {}) }); } });
  sw.dataset.anchor = 'district.accent';
  const sw2 = Swatches(s, { colors, active: () => st().accent2, onSelect: (accent2) => { run(hud, { type: 'district/accent', district: id, accent: st().accent, accent2: st().accent2 === accent2 ? null : accent2 }); } });
  const sw2Row = h('div.hud-style__row', null, h('span.hud-style__label', null, t('hud.district.accent2')), sw2);
  s.bind(() => feature(hud, 'gradients'), (on) => { sw2Row.hidden = !on; });
  body.appendChild(section(t('hud.district.accent'), sw, sw2Row));

  // Praegung with style preview
  const pr = h('div.hud-praeg');
  s.bind(() => `${st().praegung ?? ''}|${info().canChoosePraegung.ok ? 1 : 0}|${info().praegungen.join(',')}`, () => {
    pr.replaceChildren();
    const cs = fresh(s, pr);
    for (const p of info().praegungen) {
      const def = game.view.content.praegungen.find((x) => x.id === p);
      const chosen = st().praegung === p;
      const card = h('div.hud-choice', { 'data-chosen': String(chosen) },
        h('div.hud-choice__head', null, Icon('palette', 18), h('b', null, t('praegung.' + p + '.name'))),
        h('p.hud-choice__desc', null, t('praegung.' + p + '.desc')),
        def ? h('small.hud-muted', null, t('hud.district.style', { n: def.style })) : null,
        chosen ? h('span.hud-badge', null, t('hud.quelle.current')) : actionButton(cs, { label: t('hud.district.choose'), anchor: 'district.praegung.' + p, allowed: () => game.can({ type: 'district/praegung', district: id, praegung: p }), onTap: () => { run(hud, { type: 'district/praegung', district: id, praegung: p }); } }));
      pr.appendChild(card);
    }
    if (!info().canChoosePraegung.ok && !st().praegung) pr.appendChild(h('p.hud-muted', null, reasonText(info().canChoosePraegung)));
  });
  const prSec = section(t('hud.district.praegung'), pr);
  s.bind(() => feature(hud, 'praegung') && info().praegungen.length > 0, (on) => { prSec.hidden = !on; });
  body.appendChild(prSec);

  // Bezirksgewand
  const gewand = actionButton(s, { label: '', icon: 'wunder', anchor: 'district.gewand', allowed: () => game.can({ type: 'district/gewand', district: id, on: !st().gewand }), onTap: () => { run(hud, { type: 'district/gewand', district: id, on: !st().gewand }); } });
  const gLabel = gewand.querySelector('.k-btn__label')!;
  s.bind(() => st().gewand, (on) => { gLabel.textContent = t(on ? 'hud.district.gewand.off' : 'hud.district.gewand.on'); });
  s.bind(() => st().gewand || game.can({ type: 'district/gewand', district: id, on: true }).ok, (on) => { gewand.hidden = !on; });
  body.appendChild(gewand);
  body.appendChild(districtLightRow(hud, s, id));

  // mastery checklist (the six Bezirksmeisterschaften) and the numbers behind them
  const facts = h('div.hud-facts',
    null,
    line(s, t('hud.district.lit'), () => fmtNum(Math.round(info().litShare * 100)) + ' %', { icon: 'sun' }),
    line(s, t('hud.district.reclaimed'), () => fmtNum(Math.round(info().reclaimedShare * 100)) + ' %', { icon: 'broom' }),
    line(s, t('hud.district.ruins'), () => t('hud.district.ruins.v', { preserved: info().ruins.preserved, gone: info().ruins.gone, total: info().ruins.total }), { icon: 'ruin' }));
  const mastery = h('div.hud-checklist');
  for (const kind of MEISTER) {
    const ach = 'meister_' + kind + '_' + id;
    if (!has('ach.' + ach + '.name')) continue;
    const row = h('div.hud-check');
    s.bind(() => game.view.q.economy.achievement(ach).done, (done) => {
      row.dataset.done = String(done);
      row.replaceChildren(Icon(done ? 'check2' : 'box', 20), h('span.hud-check__text', null, h('b', null, t('ach.' + ach + '.name')), has('ach.' + ach + '.desc') ? h('small', null, t('ach.' + ach + '.desc')) : null));
    });
    mastery.appendChild(row);
  }
  body.appendChild(section(t('hud.district.mastery'), facts, mastery));
  return body;
}

// ------------------------------------------------------------------------------------------------ registration

export function registerPanels(hud: Hud): void {
  const { ui, game } = hud;
  const sheet = (id: Parameters<typeof ui.register>[0]['id'], title: (p: unknown) => string, build: (s: Scope, p: unknown) => HTMLElement, detent: 'half' | 'full' = 'half'): void => {
    ui.register({
      id, layer: 'sheet',
      create(_ui, params) {
        const scope = new Scope();
        const el = Sheet({ title: title(params), detent, onClose: () => ui.close(id) }, build(scope, params));
        scope.on(game.app, 'app/simReplaced', () => queueMicrotask(() => ui.close(id)));
        return { el, scope };
      },
    });
  };
  const resId = (p: unknown): ResourceId => {
    const id = (p as { id?: ResourceId } | undefined)?.id;
    return id && (RESOURCES as readonly string[]).includes(id) ? id : 'schrott';
  };
  sheet('resource', (p) => t('res.' + resId(p) + '.name'), (s, p) => resourceSheet(hud, s, resId(p)));
  sheet('storage', () => t('hud.storage.title'), (s) => storageSheet(hud, s));
  sheet('energy', () => t('hud.energy.title'), (s) => energySheet(hud, s));
  sheet('goals', () => t('hud.goals.title'), (s) => goalsSheet(hud, s));
  sheet('buildqueue', () => t('hud.queue.title'), (s) => queueSheet(hud, s));
  const mpId = (p: unknown): MegaprojectId => (p as { id?: MegaprojectId } | undefined)?.id ?? game.view.q.city.activeMegaproject() ?? 'mp_altfeuer';
  sheet('megaproject', (p) => t('mega.' + mpId(p) + '.name'), (s, p) => megaprojectPanel(hud, s, mpId(p)));
  const dId = (p: unknown): DistrictId => {
    const id = (p as { id?: DistrictId } | undefined)?.id;
    return id && (DISTRICTS as readonly string[]).includes(id) ? id : 'laternenviertel';
  };
  sheet('district', (p) => t('district.' + dId(p) + '.name'), (s, p) => districtSheet(hud, s, dId(p)));
}

