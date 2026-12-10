// The Dämmer and the player's levers against it: Lichtpuls, Lichtstimmung, Dunkelstunde, Quellen, flood, weather, Zehrlampen,
// epilogues, offline rules, determinism (ARCHITECTURE 12.2, 17.2; GAME_DESIGN 6.5, 13).
import { describe, expect, it } from 'vitest';
import { DAY_TICKS, PHASE_START } from '../../src/core';
import type { Effect, GameState, Sim } from '../../src/core';
import { grant, openDistrict, place, releaseClock } from '../fixtures';
import { guardLayout, hearth, jumpTo, lab, lightTheQuelle, mastChain, quelleContent } from './lab';
import type { Lab } from './lab';

const fx = (sim: Sim, ...effects: Effect[]): void => {
  expect(sim.dispatch({ type: 'debug/effects', effects })).toEqual({ ok: true });
};
const unlock = (sim: Sim, ...ids: string[]): void => fx(sim, ...ids.map((id) => ({ k: 'unlockFeature', id }) as Effect));
const funken = (l: Lab): number => l.ctx.res.get('funken');
const exploredCount = (sim: Sim): number => {
  sim.q.light.levelAt(0, 0);
  let n = 0;
  for (const v of sim.derived.light.explored) n += v;
  return n;
};
const nextDay = (sim: Sim): void => {
  const day = sim.clock.day;
  while (sim.clock.day === day) sim.advance(100);
};

describe('Lichtpuls', () => {
  it('rejections: unknown or closed district, not enough Funken, already running', () => {
    const l = lab({ power: 200 });
    const sim = l.sim;
    expect(sim.dispatch({ type: 'light/pulse', district: 'nirgendwo' as never })).toEqual({ ok: false, reason: 'invalid' });
    expect(sim.dispatch({ type: 'light/pulse', district: 'glashafen' })).toEqual({ ok: false, reason: 'district_closed' });
    grant(sim, { funken: -funken(l) });
    expect(funken(l)).toBe(0);
    expect(sim.dispatch({ type: 'light/pulse', district: 'laternenviertel' })).toEqual({ ok: false, reason: 'funken' });
    grant(sim, { funken: 40 });
    expect(sim.dispatch({ type: 'light/pulse', district: 'laternenviertel' })).toEqual({ ok: true });
    expect(sim.dispatch({ type: 'light/pulse', district: 'laternenviertel' })).toEqual({ ok: false, reason: 'busy' });
    expect(funken(l)).toBe(25);
  });

  it('costs 15 Funken, widens every radius by one for 45 s, eases the pressure and leaves the revealed ground explored', () => {
    const l = lab({ power: 200 });
    const sim = l.sim;
    mastChain(sim, 2, 'lichtrelais');
    grant(sim, { funken: 15 - funken(l) });
    sim.advance(1);
    const lit = sim.derived.light.litCells;
    const seen = exploredCount(sim);
    const pressure = sim.q.light.pressure('laternenviertel');
    l.events();
    expect(sim.dispatch({ type: 'light/pulse', district: 'laternenviertel' })).toEqual({ ok: true });
    expect(funken(l)).toBe(0);
    expect(sim.state.light.pulse).toEqual({ district: 'laternenviertel', until: l.ctx.tick + 180 });
    // the announcement leaves after the wider field exists
    const evs = l.events().map((e) => e.type);
    expect(evs).toContain('light/pulse');
    expect(evs.indexOf('light/changed')).toBeGreaterThanOrEqual(0);
    expect(evs.indexOf('light/changed')).toBeLessThan(evs.indexOf('light/pulse'));
    expect(sim.derived.light.litCells).toBeGreaterThan(lit);
    const wide = exploredCount(sim);
    expect(wide).toBeGreaterThan(seen);
    expect(sim.q.light.pressure('laternenviertel')).toBeLessThan(pressure);
    sim.advance(179);
    expect(sim.state.light.pulse).not.toBeNull();
    sim.advance(2);
    expect(sim.state.light.pulse).toBeNull();
    expect(sim.derived.light.litCells).toBe(lit);
    expect(exploredCount(sim)).toBe(wide);
    expect(sim.q.light.pressure('laternenviertel')).toBeCloseTo(pressure, 6);
    expect(l.eventsOf('light/pulse')).toEqual([]);                    // announced once, when it began
  });
});

describe('Lichtstimmung', () => {
  it('rejections and success; one change per district and day', () => {
    const l = lab({ power: 200 });
    const sim = l.sim;
    releaseClock(sim);
    const [id] = mastChain(sim, 1);
    expect(sim.dispatch({ type: 'light/stimmung', district: 'laternenviertel', mode: 'kerze' })).toEqual({ ok: false, reason: 'locked' });
    unlock(sim, 'stimmung');
    expect(sim.dispatch({ type: 'light/stimmung', district: 'laternenviertel', mode: 'neon' as never })).toEqual({ ok: false, reason: 'invalid' });
    expect(sim.dispatch({ type: 'light/stimmung', district: 'mond' as never, mode: 'kerze' })).toEqual({ ok: false, reason: 'invalid' });
    expect(sim.dispatch({ type: 'light/stimmung', district: 'glashafen', mode: 'kerze' })).toEqual({ ok: false, reason: 'district_closed' });
    expect(sim.dispatch({ type: 'light/stimmung', district: 'laternenviertel', mode: 'strahl' })).toEqual({ ok: false, reason: 'nothing' });
    sim.advance(1);
    const draw = sim.q.light.source(id!)!.draw;
    expect(sim.q.light.stimmung('laternenviertel')).toMatchObject({ mode: 'strahl' });
    expect(sim.dispatch({ type: 'light/stimmung', district: 'laternenviertel', mode: 'kerze' })).toEqual({ ok: true });
    expect(l.eventsOf('light/stimmung')).toEqual([{ type: 'light/stimmung', district: 'laternenviertel', mode: 'kerze' }]);
    expect(sim.q.light.stimmung('laternenviertel')).toMatchObject({ mode: 'kerze' });
    sim.advance(1);
    expect(sim.q.light.source(id!)!.draw).toBeCloseTo(draw * 0.75, 6);
    expect(l.ctx.stat('saumRate', 1, { district: 'laternenviertel' })).toBeCloseTo(2, 6);
    expect(l.ctx.stat('zuversicht', 0, { district: 'laternenviertel' })).toBeCloseTo(2, 6);
    expect(l.ctx.stat('alltagChance', 0.35, { district: 'laternenviertel' })).toBeCloseTo(0.6, 6);
    expect(sim.dispatch({ type: 'light/stimmung', district: 'laternenviertel', mode: 'strahl' })).toEqual({ ok: false, reason: 'cooldown' });
    expect(sim.q.light.stimmung('laternenviertel').canChange).toEqual({ ok: false, reason: 'cooldown' });
    nextDay(sim);
    expect(sim.q.light.stimmung('laternenviertel').canChange).toEqual({ ok: true });
    expect(sim.dispatch({ type: 'light/stimmung', district: 'laternenviertel', mode: 'strahl' })).toEqual({ ok: true });
    sim.advance(1);
    expect(sim.q.light.source(id!)!.draw).toBeGreaterThan(draw * 0.9);
    expect(l.ctx.stat('saumRate', 1, { district: 'laternenviertel' })).toBe(1);
  });
});

describe('Dunkelstunde', () => {
  it('is a right of the Brauch or of the last Sternwarte stage; rejections', () => {
    const l = lab({ power: 200 });
    const sim = l.sim;
    expect(sim.dispatch({ type: 'light/dunkelstunde' })).toEqual({ ok: false, reason: 'locked' });
    expect(sim.q.light.dunkelstunde()).toMatchObject({ active: false, remainingSec: 0, window: null, allowed: { ok: false, reason: 'locked' } });
    (sim.state as GameState).megaprojects.progress.mp_sternwarte = { ...(sim.state.megaprojects.progress.mp_sternwarte as object), stage: 1 } as never;
    expect(sim.dispatch({ type: 'light/dunkelstunde' })).toEqual({ ok: false, reason: 'locked' });
    (sim.state as GameState).megaprojects.progress.mp_sternwarte = { ...(sim.state.megaprojects.progress.mp_sternwarte as object), stage: 2 } as never;
    expect(sim.q.light.dunkelstunde().allowed).toEqual({ ok: true });
    delete (sim.state as GameState).megaprojects.progress.mp_sternwarte;
    l.setEdict('neue_dunkelstunde');
    expect(sim.q.light.dunkelstunde().allowed).toEqual({ ok: true });
    // the window form belongs to the Morgen epilogue alone
    expect(sim.dispatch({ type: 'light/dunkelstunde', start: 600 })).toEqual({ ok: false, reason: 'locked' });
  });

  it('thirty seconds of chosen dark: sources go out, nothing counts as a Rueckzug, once a day', () => {
    const l = lab({ power: 200 });
    const sim = l.sim;
    releaseClock(sim);
    const ids = mastChain(sim, 2, 'lichtrelais');
    const h = hearth(sim);
    l.setEdict('neue_dunkelstunde');
    sim.advance(1);
    const lit = sim.derived.light.litCells;
    l.events();
    expect(sim.dispatch({ type: 'light/dunkelstunde' })).toEqual({ ok: true });
    expect(l.eventsOf('light/dunkelstunde')).toEqual([{ type: 'light/dunkelstunde', active: true }]);
    expect(sim.q.light.dunkelstunde()).toMatchObject({ active: true, remainingSec: 30 });
    expect(sim.dispatch({ type: 'light/dunkelstunde' })).toEqual({ ok: false, reason: 'busy' });
    expect(sim.derived.light.litCells).toBeLessThan(lit);
    expect(ids.map(l.mode).every((m) => m !== 'voll')).toBe(true);
    expect(l.level(h.x, h.y)).toBeGreaterThanOrEqual(1);               // the fire itself stays
    sim.advance(119);
    expect(sim.q.light.dunkelstunde().active).toBe(true);
    expect(l.ctx.flag('dunkelstunde_gehalten')).toBe(0);
    sim.advance(2);
    expect(sim.q.light.dunkelstunde()).toMatchObject({ active: false, remainingSec: 0 });
    expect(l.eventsOf('light/dunkelstunde').at(-1)).toEqual({ type: 'light/dunkelstunde', active: false });
    expect(l.ctx.flag('dunkelstunde_gehalten')).toBe(1);
    expect(sim.derived.light.litCells).toBe(lit);
    expect(ids.map(l.mode)).toEqual(['voll', 'voll']);
    expect(l.eventsOf('light/shortage')).toEqual([]);
    expect(sim.derived.energy.shortage).toBe(false);
    expect(sim.dispatch({ type: 'light/dunkelstunde' })).toEqual({ ok: false, reason: 'cooldown' });
    nextDay(sim);
    expect(sim.dispatch({ type: 'light/dunkelstunde' })).toEqual({ ok: true });
  });

  it('Morgen epilogue: the night is a window the player places once a day', () => {
    const l = lab({ power: 200 });
    const sim = l.sim;
    releaseClock(sim);
    l.setEnding('morgen');
    const len = 90 * 4;
    expect(sim.state.time.nightWindow).toEqual({ start: PHASE_START.nacht, length: len });
    expect(sim.q.light.dunkelstunde().window).toEqual({ startSec: PHASE_START.nacht / 4, lengthSec: 90 });
    expect(sim.dispatch({ type: 'light/dunkelstunde', start: -1 })).toEqual({ ok: false, reason: 'invalid' });
    expect(sim.dispatch({ type: 'light/dunkelstunde', start: DAY_TICKS })).toEqual({ ok: false, reason: 'invalid' });
    expect(sim.dispatch({ type: 'light/dunkelstunde', start: 12.5 })).toEqual({ ok: false, reason: 'invalid' });
    const start = sim.clock.tick % DAY_TICKS + 40;
    expect(sim.dispatch({ type: 'light/dunkelstunde', start })).toEqual({ ok: true });
    expect(sim.state.time.nightWindow).toEqual({ start, length: len });
    expect(sim.dispatch({ type: 'light/dunkelstunde', start: start + 4 })).toEqual({ ok: false, reason: 'cooldown' });
    l.events();
    let guard = 0;
    while (sim.clock.phase !== 'nacht' && guard++ < DAY_TICKS) sim.tick();
    expect(sim.clock.phase).toBe('nacht');
    expect(l.eventsOf('light/dunkelstunde')).toEqual([{ type: 'light/dunkelstunde', active: true }]);
    expect(sim.dispatch({ type: 'light/dunkelstunde', start: 100 })).toEqual({ ok: false, reason: 'busy' });
    guard = 0;
    while (sim.clock.phase === 'nacht' && guard++ < DAY_TICKS) sim.tick();
    expect(guard).toBeLessThanOrEqual(len + 1);
    expect(l.eventsOf('light/dunkelstunde').at(-1)).toEqual({ type: 'light/dunkelstunde', active: false });
    // no Daemmer any more: no flood, Quellen press on nothing
    unlock(sim, 'flood');
    expect(sim.state.light.flood.nextDay).toBe(-1);
    expect(sim.q.light.flood().forecastDay).toBeNull();
    nextDay(sim);
    if (sim.clock.phase === 'nacht') {
      expect(sim.dispatch({ type: 'light/dunkelstunde', start: 100 })).toEqual({ ok: false, reason: 'busy' });
    } else {
      expect(sim.dispatch({ type: 'light/dunkelstunde', start: 100 })).toEqual({ ok: true });
    }
  });
});

describe('Daemmerquellen', () => {
  it('quelle/target: rejections', () => {
    const l = lab({ power: 500 });
    const sim = l.sim;
    const { quelle } = lightTheQuelle(sim);
    expect(sim.dispatch({ type: 'quelle/target', id: 'q_nope', target: 'siegeln' })).toEqual({ ok: false, reason: 'not_found' });
    expect(sim.dispatch({ type: 'quelle/target', id: quelle.id, target: 'essen' as never })).toEqual({ ok: false, reason: 'invalid' });
    expect(sim.dispatch({ type: 'quelle/target', id: quelle.id, target: 'siegeln' })).toEqual({ ok: false, reason: 'locked' });
    unlock(sim, 'sealing');
    expect(sim.dispatch({ type: 'quelle/target', id: quelle.id, target: 'betten' })).toEqual({ ok: false, reason: 'locked' });
    expect(sim.dispatch({ type: 'quelle/target', id: 'q_glashafen_0', target: 'siegeln' })).toEqual({ ok: false, reason: 'unexplored' });
    expect(sim.dispatch({ type: 'quelle/target', id: quelle.id, target: 'siegeln' })).toEqual({ ok: true });
    expect(sim.dispatch({ type: 'quelle/target', id: quelle.id, target: 'siegeln' })).toEqual({ ok: false, reason: 'nothing' });
    expect(sim.dispatch({ type: 'quelle/convert', id: quelle.id })).toEqual({ ok: false, reason: 'requirements' });
    expect(sim.dispatch({ type: 'quelle/convert', id: 'q_nope' })).toEqual({ ok: false, reason: 'not_found' });
    expect(sim.dispatch({ type: 'quelle/convert', id: 'q_glashafen_0' })).toEqual({ ok: false, reason: 'requirements' });
  });

  it('sealing: a full day of Strahlend on the cell, cumulative, slowly decaying, never reset; then a Lichtquell', () => {
    const l = lab({ power: 500 });
    const sim = l.sim;
    const { quelle, relais } = lightTheQuelle(sim);
    unlock(sim, 'sealing');
    const entry = () => sim.q.light.quellen().find((q) => q.id === quelle.id)!;
    expect(entry()).toMatchObject({ visible: true, holding: false, progress: 0, holdsTonight: true });
    expect(entry().state).toMatchObject({ mode: 'offen', progress: 0 });
    expect(l.level(quelle.x, quelle.y)).toBe(3);
    sim.dispatch({ type: 'quelle/target', id: quelle.id, target: 'siegeln' });
    expect(entry().holding).toBe(true);
    expect(relais.map((id) => sim.q.light.guarded(id))).toEqual([true, true]);
    sim.advance(1000);
    expect(sim.state.light.quellen[quelle.id]!.progress).toBe(1000);
    expect(entry().progress).toBeCloseTo(1000 / DAY_TICKS, 6);
    // the light fails for a while: progress melts slowly and does not fall to zero
    for (const id of relais) sim.dispatch({ type: 'build/pause', id, paused: true });
    expect(l.level(quelle.x, quelle.y)).toBeLessThan(3);
    expect(entry().holding).toBe(false);
    sim.advance(400);
    expect(sim.state.light.quellen[quelle.id]!.progress).toBeCloseTo(1000 - 400 * 0.25, 6);
    for (const id of relais) sim.dispatch({ type: 'build/pause', id, paused: false });
    const datenkerne = l.ctx.res.get('datenkerne');
    l.events();
    sim.advance(DAY_TICKS - 900 - 1);
    expect(entry().state.mode).toBe('offen');
    sim.advance(2);
    expect(entry().state).toMatchObject({ mode: 'lichtquell', target: 'siegeln' });
    expect(entry()).toMatchObject({ progress: 1, holding: false, holdsTonight: true });
    expect(l.eventsOf('quelle/tended')).toEqual([{ type: 'quelle/tended', id: quelle.id, mode: 'lichtquell', first: true }]);
    expect(l.ctx.res.get('datenkerne')).toBe(datenkerne + 1);
    expect(sim.state.stats['quellenTended.laternenviertel']).toBe(1);
    expect(relais.map((id) => sim.q.light.guarded(id))).toEqual([false, false]);
    expect(sim.dispatch({ type: 'quelle/target', id: quelle.id, target: 'siegeln' })).toEqual({ ok: false, reason: 'requirements' });
    // a tended Quelle no longer eats light
    for (const id of relais) sim.dispatch({ type: 'build/demolish', id });
    expect(l.level(quelle.x + 2, quelle.y)).toBeGreaterThanOrEqual(1);
  });

  it('bedding needs Zwielicht or Hell; quelle/convert turns Lichtquell and Schlafstatt into each other once a day', () => {
    const l = lab({ power: 500 });
    const sim = l.sim;
    releaseClock(sim);
    const { quelle, relais } = lightTheQuelle(sim);
    unlock(sim, 'sealing', 'bedding');
    for (const id of relais) sim.dispatch({ type: 'build/demolish', id });
    const lv = l.level(quelle.x, quelle.y);
    expect(lv === 1 || lv === 2).toBe(true);
    expect(sim.dispatch({ type: 'quelle/target', id: quelle.id, target: 'siegeln' })).toEqual({ ok: true });
    const entry = () => sim.q.light.quellen().find((q) => q.id === quelle.id)!;
    expect(entry().holding).toBe(false);                               // sealing wants Strahlend
    expect(sim.dispatch({ type: 'quelle/target', id: quelle.id, target: 'betten' })).toEqual({ ok: true });
    expect(entry().holding).toBe(true);
    expect(entry().canConvert).toEqual({ ok: false, reason: 'requirements' });
    sim.advance(DAY_TICKS + 1);
    expect(entry().state).toMatchObject({ mode: 'schlafstatt', target: 'betten' });
    expect(l.eventsOf('quelle/tended')).toEqual([{ type: 'quelle/tended', id: quelle.id, mode: 'schlafstatt', first: true }]);
    expect(l.ctx.stat('zuversicht', 0)).toBe(1);                       // +1 Z per Schlafstatt
    expect(entry().canConvert).toEqual({ ok: true });
    expect(sim.dispatch({ type: 'quelle/convert', id: quelle.id })).toEqual({ ok: true });
    expect(entry().state).toMatchObject({ mode: 'lichtquell', target: 'siegeln', changedDay: sim.clock.day });
    expect(l.eventsOf('quelle/tended').at(-1)).toEqual({ type: 'quelle/tended', id: quelle.id, mode: 'lichtquell', first: false });
    expect(l.ctx.stat('zuversicht', 0)).toBe(0);
    expect(sim.dispatch({ type: 'quelle/convert', id: quelle.id })).toEqual({ ok: false, reason: 'cooldown' });
    nextDay(sim);
    expect(sim.dispatch({ type: 'quelle/convert', id: quelle.id })).toEqual({ ok: true });
    expect(entry().state.mode).toBe('schlafstatt');
    expect(sim.state.stats['quellenTended.laternenviertel']).toBe(1);  // converting is not tending again
  });

  it('quelle/convert is locked until bedding is known', () => {
    const l = lab({ power: 500 });
    const sim = l.sim;
    const { quelle } = lightTheQuelle(sim);
    unlock(sim, 'sealing');
    sim.dispatch({ type: 'quelle/target', id: quelle.id, target: 'siegeln' });
    sim.advance(DAY_TICKS + 1);
    expect(sim.state.light.quellen[quelle.id]!.mode).toBe('lichtquell');
    expect(sim.dispatch({ type: 'quelle/convert', id: quelle.id })).toEqual({ ok: false, reason: 'locked' });
  });
});

describe('Daemmerflut and Sternennacht', () => {
  function floodLab(power: number) {
    const l = lab({ power });
    const sim = l.sim;
    releaseClock(sim);
    mastChain(sim, 3, 'lichtrelais');
    unlock(sim, 'flood');
    return { l, sim };
  }

  it('is drawn 5 to 8 days ahead, announced one day before, starts with the night and ends with it', () => {
    const { l, sim } = floodLab(300);
    const day = sim.state.light.flood.nextDay;
    expect(day).toBeGreaterThanOrEqual(sim.clock.day + 5);
    expect(day).toBeLessThanOrEqual(sim.clock.day + 8);
    expect(sim.q.light.flood()).toEqual({ forecastDay: null, active: false, kind: 'flut' });
    while (sim.clock.day < day - 1) nextDay(sim);
    expect(l.eventsOf('flood/forecast')).toEqual([{ type: 'flood/forecast', day }]);
    expect(sim.q.light.flood().forecastDay).toBe(day);
    nextDay(sim);
    expect(sim.q.light.flood().active).toBe(false);
    const calm = sim.q.light.pressure('laternenviertel');
    let guard = 0;
    while (sim.clock.phase !== 'nacht' && guard++ < DAY_TICKS) sim.tick();
    expect(l.eventsOf('flood/started')).toEqual([{ type: 'flood/started' }]);
    expect(sim.q.light.flood()).toEqual({ forecastDay: day, active: true, kind: 'flut' });
    expect(sim.q.light.pressure('laternenviertel')).toBeGreaterThanOrEqual(calm);
    guard = 0;
    while (sim.clock.phase === 'nacht' && guard++ < DAY_TICKS) sim.tick();
    expect(l.eventsOf('flood/ended')).toEqual([{ type: 'flood/ended', held: true }]);
    expect(sim.state.light.flood.active).toBe(false);
    expect(sim.state.light.flood.nextDay).toBeGreaterThan(day);
    expect(l.eventsOf('flood/forecast').length).toBe(1);
  });

  it('a flood night in which the light had to retreat is not held', () => {
    const { l, sim } = floodLab(0);
    const day = sim.state.light.flood.nextDay;
    while (sim.clock.day < day) nextDay(sim);
    let guard = 0;
    while (!(sim.state.light.flood.active) && guard++ < DAY_TICKS) sim.tick();
    guard = 0;
    while (sim.state.light.flood.active && guard++ < DAY_TICKS) sim.tick();
    expect(l.eventsOf('flood/ended')).toEqual([{ type: 'flood/ended', held: false }]);
    expect(sim.state.light.flood.dimmed).toBe(false);
  });

  it('Abend epilogue: the flood becomes the Sternennacht, pressure is constant, Quellen are quiet', () => {
    const { l, sim } = floodLab(300);
    const q = sim.derived.world.quellen.find((x) => x.district === 'laternenviertel')!;
    lightTheQuelle(sim);
    const before = l.level(q.x + 3, q.y);
    l.setEnding('abend');
    expect(sim.q.light.flood().kind).toBe('sternennacht');
    expect(sim.q.light.pressure('laternenviertel')).toBeCloseTo(0.75, 6);
    openDistrict(sim, 'glashafen');
    expect(sim.q.light.pressure('glashafen')).toBeCloseTo(0.75, 6);
    expect(l.level(q.x + 3, q.y)).toBeGreaterThanOrEqual(before);
    unlock(sim, 'sealing');
    expect(sim.dispatch({ type: 'quelle/target', id: q.id, target: 'siegeln' })).toEqual({ ok: false, reason: 'locked' });
    expect(sim.q.light.quellen().find((x) => x.id === q.id)!.holding).toBe(false);
    expect(sim.state.light.flood.nextDay).toBeGreaterThan(0);
  });

  it('an ending without a flood ends a running one quietly and schedules none', () => {
    const { l, sim } = floodLab(300);
    const day = sim.state.light.flood.nextDay;
    while (sim.clock.day < day) nextDay(sim);
    let guard = 0;
    while (!sim.state.light.flood.active && guard++ < DAY_TICKS) sim.tick();
    expect(sim.state.light.flood.active).toBe(true);
    l.setEnding('morgen');
    expect(sim.state.light.flood).toEqual({ nextDay: -1, active: false, dimmed: false });
    expect(l.eventsOf('flood/ended').length).toBe(1);
    nextDay(sim);
    nextDay(sim);
    expect(sim.state.light.flood.nextDay).toBe(-1);
  });

  it('a longer forecast (floodForecastDays) announces earlier', () => {
    const { l, sim } = floodLab(300);
    const day = sim.state.light.flood.nextDay;
    l.setMods([{ stat: 'floodForecastDays', op: 'add', value: 2 }]);
    while (sim.clock.day < day - 3) nextDay(sim);
    nextDay(sim);
    expect(sim.q.light.flood().forecastDay).toBe(day);
  });
});

describe('Ankerwetter', () => {
  it('is null until the feature; then today and the forecast, drawn anew every day', () => {
    const l = lab({ power: 300 });
    const sim = l.sim;
    releaseClock(sim);
    expect(sim.q.light.weather()).toBeNull();
    unlock(sim, 'weather');
    const w = sim.q.light.weather()!;
    expect(w.district).toBe('anker');
    expect(w.forecast.length).toBe(1);
    expect(l.eventsOf('weather/changed')).toEqual([{ type: 'weather/changed', today: w.today, tomorrow: w.forecast[0] }]);
    nextDay(sim);
    const w2 = sim.q.light.weather()!;
    expect(w2.today).toBe(w.forecast[0]);
    expect(sim.state.light.weather.day).toBe(sim.clock.day);
    expect(l.eventsOf('weather/changed').length).toBe(2);
    // a Wetterstation looks further
    l.setMods([{ stat: 'forecastDays', op: 'add', value: 2 }]);
    expect(sim.q.light.weather()!.forecast.length).toBe(3);
    const seen = new Set<string>();
    for (let i = 0; i < 30; i++) {
      nextDay(sim);
      seen.add(sim.q.light.weather()!.today);
    }
    expect([...seen].every((k) => ['klar', 'wechselhaft', 'sturm'].includes(k))).toBe(true);
    expect(seen.size).toBeGreaterThanOrEqual(2);
  });

  it('a storm dims the sun, drives the wind and presses on the Anker; holding it is reported the next morning', () => {
    const l = lab({ power: 300 });
    const sim = l.sim;
    releaseClock(sim);
    unlock(sim, 'weather');
    (sim.state as GameState).light.weather.today = 'sturm';
    l.setMods([]);
    expect(l.ctx.stat('solarOutput', 1, { district: 'anker' })).toBeCloseTo(0.3, 6);
    expect(l.ctx.stat('pressure', 1, { district: 'anker' })).toBeCloseTo(1.25, 6);
    expect(l.ctx.stat('pressure', 1, { district: 'laternenviertel' })).toBe(1);
    const wind = (Object.keys(sim.content.buildings) as (keyof typeof sim.content.buildings)[]).find((id) => sim.content.buildings[id].levels.some((lv) => lv.generates?.kind === 'wind'))!;
    expect(l.ctx.stat('energyOutput', 1, { district: 'anker', building: wind })).toBeCloseTo(2.2, 6);
    expect(l.ctx.stat('energyOutput', 1, { district: 'anker', building: 'brennkammer' })).toBe(1);
    l.events();
    nextDay(sim);
    expect(l.eventsOf('weather/stormEnded')).toEqual([{ type: 'weather/stormEnded', held: true }]);
    (sim.state as GameState).light.weather.today = 'klar';
    l.setMods([]);
    expect(l.ctx.stat('solarOutput', 1, { district: 'anker' })).toBeCloseTo(1.4, 6);
    expect(l.ctx.stat('pressure', 1, { district: 'anker' })).toBe(1);
  });

  it('a storm in which the light retreated is not held', () => {
    const l = lab();
    const sim = l.sim;
    releaseClock(sim);
    mastChain(sim, 3, 'lichtrelais');
    unlock(sim, 'weather');
    (sim.state as GameState).light.weather.today = 'sturm';
    sim.advance(60);
    expect(sim.state.light.stormDimmed).toBe(true);
    nextDay(sim);
    expect(l.eventsOf('weather/stormEnded')[0]).toEqual({ type: 'weather/stormEnded', held: false });
    expect(sim.state.light.stormDimmed).toBe(sim.state.light.weather.today === 'sturm');
  });
});

describe('Zehrlampen and Blassland', () => {
  it('a Zehrlampe draws nothing, never retreats, and bleaches what it lights for good', () => {
    const l = lab();
    const sim = l.sim;
    const h = hearth(sim);
    expect(l.ctx.flag('zehr_gebaut')).toBe(0);
    const lamp = place(sim, 'zehrlampe', h.x, h.y - 6);
    sim.advance(10);
    expect(l.ctx.flag('zehr_gebaut')).toBe(1);
    expect(sim.state.light.zehrTicks).toBe(10);
    expect(sim.q.light.source(lamp)).toMatchObject({ mode: 'voll', draw: 0 });
    const blass = sim.state.light.blass.length;
    expect(blass).toBeGreaterThan(100);
    expect(new Set(sim.state.light.blass).size).toBe(blass);
    // a shortage takes every other light first and never the lamp
    mastChain(sim, 1, 'lichtbogenturm');
    for (let k = 0; k < 4; k++) place(sim, 'lichtrelais', h.x + 5, h.y - 4 + 2 * k);
    sim.advance(200);
    expect(sim.derived.energy.shortage).toBe(true);
    expect(l.mode(lamp)).toBe('voll');
    // paused lamps do not count and do not bleach
    sim.dispatch({ type: 'build/pause', id: lamp, paused: true });
    const ticks = sim.state.light.zehrTicks;
    sim.advance(10);
    expect(sim.state.light.zehrTicks).toBe(ticks);
    sim.dispatch({ type: 'build/demolish', id: lamp });
    sim.advance(5);
    expect(sim.state.light.blass.length).toBe(blass);
    const r = l.reload();
    expect(r.sim.state.light.blass.length).toBe(blass);
    expect(r.sim.state.light.zehrTicks).toBe(ticks);
  });
});

describe('offline (ARCHITECTURE 17.2)', () => {
  const HOUR = 3600 * 1000;

  it('running pulse and Dunkelstunde are shifted, not consumed', () => {
    const l = lab({ power: 300 });
    const sim = l.sim;
    releaseClock(sim);
    mastChain(sim, 2, 'lichtrelais');
    l.setEdict('neue_dunkelstunde');
    grant(sim, { funken: 20 });
    sim.dispatch({ type: 'light/pulse', district: 'laternenviertel' });
    sim.dispatch({ type: 'light/dunkelstunde' });
    sim.advance(20);
    const pulseLeft = sim.state.light.pulse!.until - l.ctx.tick;
    const darkLeft = sim.state.light.dunkelstunde!.until - l.ctx.tick;
    const summary = sim.applyOffline(2 * HOUR);
    expect(summary.simulated).toBe(false);
    expect(sim.state.light.pulse!.until - l.ctx.tick).toBe(pulseLeft - 1);           // applyOffline ends with one tick
    expect(sim.state.light.dunkelstunde!.until - l.ctx.tick).toBe(darkLeft - 1);
    expect(sim.q.light.dunkelstunde().active).toBe(true);
    // an expired one is left alone
    sim.advance(200);
    const until = sim.state.light.dunkelstunde!.until;
    expect(sim.state.light.pulse).toBeNull();
    sim.applyOffline(HOUR);
    expect(sim.state.light.dunkelstunde!.until).toBe(until);
    expect(sim.state.light.pulse).toBeNull();
  });

  it('a tended Quelle keeps growing while away if its light holds and the night forecast is good', () => {
    const l = lab({ power: 500 });
    const sim = l.sim;
    releaseClock(sim);
    const { quelle, relais } = lightTheQuelle(sim);
    unlock(sim, 'sealing');
    sim.dispatch({ type: 'quelle/target', id: quelle.id, target: 'siegeln' });
    sim.advance(100);
    const before = sim.state.light.quellen[quelle.id]!.progress;
    const summary = sim.applyOffline(6 * 60 * 1000);
    expect(summary.simulated).toBe(false);
    const gained = sim.state.light.quellen[quelle.id]!.progress - before;
    expect(gained).toBe(6 * 60 * 4 + 1);                               // the absence and the closing tick
    // without the condition nothing is credited
    for (const id of relais) sim.dispatch({ type: 'build/pause', id, paused: true });
    sim.advance(2);
    const dark = sim.state.light.quellen[quelle.id]!.progress;
    sim.applyOffline(6 * 60 * 1000);
    expect(sim.state.light.quellen[quelle.id]!.progress).toBeLessThanOrEqual(dark);
    // a long absence finishes it at most, never more
    for (const id of relais) sim.dispatch({ type: 'build/pause', id, paused: false });
    sim.advance(2);
    sim.applyOffline(8 * HOUR);
    sim.advance(2);
    expect(sim.state.light.quellen[quelle.id]).toMatchObject({ mode: 'lichtquell', progress: DAY_TICKS });
  });

  it('with a bad forecast for its Hueterlichter the absence does not count', () => {
    const l = lab({ content: quelleContent(), power: 14 });
    const sim = l.sim;
    releaseClock(sim);
    unlock(sim, 'sealing');
    const { quelle } = guardLayout(sim);
    sim.dispatch({ type: 'quelle/target', id: quelle.id, target: 'siegeln' });
    sim.advance(4);
    l.setMods([{ stat: 'energyFlat', op: 'add', value: -22 }]);
    expect(sim.q.light.quellen().find((q) => q.id === quelle.id)!.holdsTonight).toBe(false);
    const before = sim.state.light.quellen[quelle.id]!.progress;
    expect(sim.applyOffline(6 * 60 * 1000).simulated).toBe(false);
    expect(sim.state.light.quellen[quelle.id]!.progress).toBeLessThanOrEqual(before + 1);
  });

  it('coming back at night finds the stores bridged to 40 %; nothing is dimmed or lost while away', () => {
    const l = lab({ power: 40 });
    const sim = l.sim;
    releaseClock(sim);
    const h = hearth(sim);
    const ids = mastChain(sim, 2, 'lichtrelais');
    const bank = place(sim, 'speicherbank', h.x + 3, h.y + 3);
    sim.advance(4);
    const capacity = sim.q.light.energy().capacity;
    expect(capacity).toBeGreaterThan(0);
    expect(sim.state.light.battery).toBeLessThan(0.4 * capacity);
    const buildings = sim.state.buildings.list.length;
    const day = sim.applyOffline(HOUR);
    expect(day).toMatchObject({ simulated: false, nightBridged: false });
    jumpTo(sim, 'nacht');
    (sim.state as GameState).light.battery = 0;
    l.events();
    const summary = sim.applyOffline(HOUR);
    expect(sim.clock.phase).toBe('nacht');                             // the day clock stood still
    expect(summary.nightBridged).toBe(true);
    expect(sim.state.light.battery).toBeGreaterThan(0.4 * capacity - 1);
    expect(sim.state.light.battery).toBeLessThanOrEqual(0.4 * capacity + 1);
    // full stores are left as they are
    (sim.state as GameState).light.battery = 0.9 * capacity;
    expect(sim.applyOffline(HOUR).nightBridged).toBe(false);
    expect(sim.state.light.battery).toBeGreaterThan(0.8 * capacity);
    expect(ids.map(l.mode)).toEqual(['voll', 'voll']);
    expect(sim.state.buildings.list.length).toBe(buildings);
    expect(l.eventsOf('light/shortage')).toEqual([]);
    expect(bank).toBeGreaterThan(0);
  });
});

describe('determinism and saves', () => {
  function script(l: Lab): void {
    const sim = l.sim;
    releaseClock(sim);
    const h = hearth(sim);
    mastChain(sim, 3, 'lichtrelais');
    lightTheQuelle(sim);
    place(sim, 'speicherbank', h.x + 3, h.y + 3);
    place(sim, 'zehrlampe', h.x - 5, h.y);
    unlock(sim, 'sealing', 'bedding', 'flood', 'weather', 'stimmung', 'nightModes');
    grant(sim, { funken: 30 });
    sim.advance(50);
    sim.dispatch({ type: 'quelle/target', id: 'q_laternenviertel_0', target: 'siegeln' });
    sim.dispatch({ type: 'light/pulse', district: 'laternenviertel' });
    sim.dispatch({ type: 'light/nightMode', mode: 'sparen' });
    sim.advance(700);
    sim.dispatch({ type: 'light/stimmung', district: 'laternenviertel', mode: 'kerze' });
    sim.advance(DAY_TICKS * 2);
  }

  it('the same seed and commands give the same hash; another seed draws another flood day or weather', () => {
    const a = lab({ power: 20, seed: 11 });
    const b = lab({ power: 20, seed: 11 });
    script(a);
    script(b);
    expect(a.sim.hash()).toBe(b.sim.hash());
    expect(a.events()).toEqual(b.events());
    const hashes = new Set<string>([a.sim.hash()]);
    for (const seed of [12, 13, 14]) {
      const c = lab({ power: 20, seed });
      script(c);
      hashes.add(c.sim.hash());
    }
    expect(hashes.size).toBeGreaterThan(1);
  });

  it('a save round trip in the middle changes nothing that follows', () => {
    const a = lab({ power: 20, seed: 5 });
    script(a);
    const b = a.reload();
    expect(b.sim.hash()).toBe(a.sim.hash());
    expect(Array.from(b.sim.derived.light.level)).toEqual(Array.from(a.sim.derived.light.level));
    expect(Array.from(b.sim.derived.light.explored)).toEqual(Array.from(a.sim.derived.light.explored));
    expect(b.sim.q.light.energy()).toEqual(a.sim.q.light.energy());
    expect(b.sim.q.light.quellen()).toEqual(a.sim.q.light.quellen());
    expect(b.sim.q.light.flood()).toEqual(a.sim.q.light.flood());
    for (const l of [a, b]) {
      l.sim.dispatch({ type: 'light/nightMode', mode: 'notlicht' });
      l.sim.advance(DAY_TICKS);
    }
    expect(b.sim.hash()).toBe(a.sim.hash());
  });

  it('there is no fail state: years of darkness leave the fire burning and every building standing', () => {
    const l = lab();
    const sim = l.sim;
    releaseClock(sim);
    const h = hearth(sim);
    mastChain(sim, 3, 'lichtbogenturm');
    for (let k = 0; k < 6; k++) place(sim, 'lichtrelais', h.x + 5, h.y - 6 + 2 * k);
    unlock(sim, 'flood', 'weather', 'nightModes');
    const n = sim.state.buildings.list.length;
    sim.advance(DAY_TICKS * 12);
    expect(sim.state.buildings.list.length).toBe(n);
    expect(l.level(h.x, h.y)).toBeGreaterThanOrEqual(2);
    expect(sim.state.light.battery).toBeGreaterThanOrEqual(0);
    expect(Number.isFinite(sim.q.light.energy().net)).toBe(true);
    expect(sim.derived.energy.buildingFactor).toBeGreaterThanOrEqual(0.25);
  });
});

describe('the lit Quelle from afar', () => {
  it('jumping through the phases keeps the forecast event once per dusk', () => {
    const l = lab({ power: 100 });
    const sim = l.sim;
    releaseClock(sim);
    jumpTo(sim, 'daemmerung');
    jumpTo(sim, 'nacht');
    jumpTo(sim, 'morgengrauen');
    expect(l.eventsOf('light/forecast').length).toBe(1);
    expect(sim.state.light.nights).toBe(1);
    expect(sim.state.stats.nightsHeld).toBe(1);
  });
});
