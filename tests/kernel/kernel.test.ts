import { describe, expect, it } from 'vitest';
import { DAY_TICKS, OFFLINE_TIMER_CAP_TICKS, PHASE_START } from '../../src/core';
import type { Modifier, SimEvent, SimSystem, SystemSet } from '../../src/core';
import { parseSave, sanitize, serialize } from '../../src/sim/save';
import { FAKES, fastForward, grant, makeTestContent, makeTestSim, openDistrict, place, releaseClock, reload, setFlag, unlock } from '../fixtures';

function recording(log: string[]): SystemSet {
  const wrap = <Q>(base: SimSystem<Q>): SimSystem<Q> => ({
    ...base,
    queries: (ctx) => { log.push('queries:' + base.id); return base.queries(ctx); },
    create: (ctx) => { log.push('create:' + base.id); base.create?.(ctx); },
    rebuild: (ctx) => { log.push('rebuild:' + base.id); base.rebuild?.(ctx); },
    collectModifiers: () => { log.push('collect:' + base.id); },
    onEvent: (ctx, ev) => { if (ev.type === 'mods/changed' || ev.type === 'game/started') log.push(ev.type + ':' + base.id); base.onEvent?.(ctx, ev); },
  });
  return { city: wrap(FAKES.city), light: wrap(FAKES.light), economy: wrap(FAKES.economy), narrative: wrap(FAKES.narrative) };
}

function withMods(mods: Modifier[]): Partial<SystemSet> {
  return { narrative: { ...FAKES.narrative, collectModifiers: (_ctx, out) => { out.push(...mods); } } };
}

describe('kernel initialisation (7.4)', () => {
  it('runs queries, create, rebuild, collectModifiers, second rebuild and the first events in the normative order', () => {
    const log: string[] = [];
    makeTestSim({ real: recording(log) });
    const ids = ['city', 'light', 'economy', 'narrative'];
    expect(log).toEqual([
      ...ids.map((i) => 'queries:' + i), ...ids.map((i) => 'create:' + i), ...ids.map((i) => 'rebuild:' + i), ...ids.map((i) => 'collect:' + i),
      'rebuild:light', 'rebuild:economy', ...ids.map((i) => 'mods/changed:' + i), ...ids.map((i) => 'game/started:' + i),
    ]);
  });

  it('starts a new game with the clock held, the root buildings and the start unlocks', () => {
    const sim = makeTestSim();
    expect(sim.state.time).toMatchObject({ tick: 0, clockOffset: 0, hold: true, paused: false });
    expect(sim.state.buildings.list.map((b) => b.type)).toEqual(['leuchtfeuer', 'unterschlupf']);
    expect(sim.state.unlocks.buildings).toContain('lichtmast');
    expect(sim.state.unlocks.buildings).not.toContain('lichtrelais');
    expect(sim.state.districts.laternenviertel.state).toBe('open');
    expect(sim.drainEvents().map((e) => e.type)).toContain('game/started');
    expect(sim.drainEvents()).toEqual([]);
  });

  it('a loaded sim skips create and emits game/loaded', () => {
    const sim = makeTestSim();
    place(sim, 'lichtmast', 60, 60);
    const log: string[] = [];
    const again = makeTestSim({ load: sim.snapshot(), real: recording(log) });
    expect(log.some((l) => l.startsWith('create:'))).toBe(false);
    expect(again.drainEvents().some((e) => e.type === 'game/loaded')).toBe(true);
    expect(again.state.buildings.list.length).toBe(3);
    expect(again.q.city.buildingAt(60, 60)?.type).toBe('lichtmast');
  });
});

describe('clock, hold and offline (7.4, 17.2)', () => {
  it('holds the day clock in the prologue while the tick runs on', () => {
    const sim = makeTestSim();
    sim.advance(100);
    expect(sim.state.time.tick).toBe(100);
    expect(sim.clock.tick).toBe(0);
    releaseClock(sim);
    sim.advance(PHASE_START.daemmerung);
    expect(sim.clock.phase).toBe('daemmerung');
    const events = sim.drainEvents();
    expect(events).toContainEqual({ type: 'time/hold', hold: false });
    expect(events).toContainEqual({ type: 'time/phase', phase: 'daemmerung', day: 0 });
  });

  it('counts days and nights from the day clock and jumps phases with a clock effect', () => {
    const sim = makeTestSim();
    releaseClock(sim);
    sim.advance(DAY_TICKS + 4);
    expect(sim.clock.day).toBe(1);
    expect(sim.state.stats.days).toBe(1);
    expect(sim.state.stats.nights).toBe(1);
    sim.dispatch({ type: 'debug/effects', effects: [{ k: 'clock', jumpTo: 'nacht' }] });
    sim.tick();
    expect(sim.clock.phase).toBe('nacht');
    expect(sim.state.stats.nights).toBe(2);
  });

  it('a long absence advances work timers but neither the day clock nor play time', () => {
    const sim = makeTestSim();
    releaseClock(sim);
    sim.advance(500);
    sim.drainEvents();
    const before = { clock: sim.clock.tick, day: sim.clock.day, phase: sim.clock.phase, tick: sim.state.time.tick, play: sim.state.meta.playTicks };
    const summary = sim.applyOffline(2 * 3_600_000);
    expect(summary.simulated).toBe(false);
    expect(sim.state.time.tick).toBe(before.tick + 2 * 3600 * 4 + 1);
    expect(sim.clock.tick).toBe(before.clock + 1);
    expect(sim.clock.phase).toBe(before.phase);
    expect(sim.state.meta.playTicks).toBe(before.play);
    expect(sim.drainEvents().some((e) => e.type === 'time/phase' || e.type === 'time/day')).toBe(false);
    expect(sim.state.stats.days ?? 0).toBe(0);
  });

  it('caps the timer jump, clamps bad gaps and simulates short absences tick by tick', () => {
    const sim = makeTestSim();
    const t0 = sim.state.time.tick;
    expect(sim.applyOffline(-5000).simulated).toBe(true);
    expect(sim.state.time.tick).toBe(t0);
    expect(sim.applyOffline(60_000).simulated).toBe(true);
    expect(sim.state.time.tick).toBe(t0 + 240);
    sim.applyOffline(1000 * 3_600_000);
    expect(sim.state.time.tick).toBe(t0 + 240 + OFFLINE_TIMER_CAP_TICKS + 1);
  });

  it('honours the night window of the Morgen ending', () => {
    const light: SimSystem<SystemSet['light'] extends SimSystem<infer Q> ? Q : never> = {
      ...FAKES.light,
      commands: { 'light/dunkelstunde': { check: () => ({ ok: true }), run: (ctx, cmd) => ctx.setNightWindow({ start: cmd.start ?? 0, length: 360 }) } },
    };
    const sim = makeTestSim({ real: { light } });
    releaseClock(sim);
    sim.dispatch({ type: 'light/dunkelstunde', start: 100 });
    sim.advance(99);
    expect(sim.clock.phase).toBe('tag');
    sim.advance(1);
    expect(sim.clock.phase).toBe('nacht');
    sim.advance(360);
    expect(sim.clock.phase).toBe('tag');
    sim.advance(PHASE_START.nacht);
    expect(sim.clock.phase).toBe('tag');                     // no natural night while a window is set
  });

  it('pause stops ticks but not commands', () => {
    const sim = makeTestSim();
    sim.dispatch({ type: 'game/pause', paused: true });
    sim.advance(10);
    expect(sim.state.time.tick).toBe(0);
    expect(sim.dispatch({ type: 'game/name', name: '  Glimmstadt ' }).ok).toBe(true);
    expect(sim.state.settings.name).toBe('Glimmstadt');
    expect(sim.dispatch({ type: 'game/name', name: '   ' })).toEqual({ ok: false, reason: 'invalid' });
  });
});

describe('hash, snapshot, save round trip (7.1, 17.1)', () => {
  it('hash ignores meta and pause, is stable across snapshot and equal after a round trip', () => {
    const a = makeTestSim({ seed: 3 });
    const b = makeTestSim({ seed: 3 });
    for (const sim of [a, b]) {
      place(sim, 'lichtmast', 58, 60);
      grant(sim, { schrott: 12.34567 });
      fastForward(sim, 5);
    }
    expect(a.hash()).toBe(b.hash());
    const h = a.hash();
    a.snapshot();
    expect(a.hash()).toBe(h);
    (a.state as { meta: { createdAtMs: number } }).meta.createdAtMs = 123456;
    a.dispatch({ type: 'game/pause', paused: true });
    expect(a.hash()).toBe(h);
    expect(reload(b).hash()).toBe(h);
    expect(makeTestSim({ seed: 4 }).hash()).not.toBe(makeTestSim({ seed: 3 }).hash());
  });

  it('serialize -> parseSave -> sanitize -> load keeps the hash; corruption and newer versions are refused', () => {
    const sim = makeTestSim();
    place(sim, 'solarsegel', 50, 50);
    fastForward(sim, 3);
    const text = serialize(sim.snapshot(), { nowMs: 1000, hiddenAtMs: null, build: 'test' });
    const parsed = parseSave(text);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.env.savedAtMs).toBe(1000);
    const loaded = makeTestSim({ load: sanitize(parsed.env.state, sim.content), content: sim.content });
    expect(loaded.hash()).toBe(sim.hash());
    expect(parseSave(text.replace('"seed":7', '"seed":8'))).toEqual({ ok: false, error: 'crc' });
    expect(parseSave('{oops')).toEqual({ ok: false, error: 'parse' });
    expect(parseSave(JSON.stringify({ app: 'other' }))).toEqual({ ok: false, error: 'app' });
    expect(parseSave(text.replace('"v":1', '"v":99'))).toEqual({ ok: false, error: 'newer' });
  });

  it('sanitize fills missing fields and drops unknown ids', () => {
    const content = makeTestContent();
    const sim = makeTestSim({ content });
    const raw = JSON.parse(JSON.stringify(sim.snapshot())) as Record<string, unknown>;
    delete raw.trade;
    (raw.buildings as { list: unknown[] }).list.push({ id: 99, type: 'gibt_es_nicht', x: 1, y: 1, rot: 0, level: 1, state: 'active', builtAt: 0, variant: 0 });
    (raw.res as Record<string, unknown>).schrott = 'viel';
    const clean = sanitize(raw as never, content);
    expect(clean.trade).toEqual({ day: -1, volumeUsed: 0, offers: [] });
    expect(clean.buildings.list.length).toBe(2);
    expect(clean.buildings.nextId).toBeGreaterThanOrEqual(3);
    expect(clean.res.schrott).toBe(20);
    expect(() => makeTestSim({ load: clean, content })).not.toThrow();
  });
});

describe('commands', () => {
  it('ui/note sets whitelisted flags only', () => {
    const sim = makeTestSim();
    expect(sim.dispatch({ type: 'ui/note', id: 'camera_moved' }).ok).toBe(true);
    expect(sim.state.flags.ui_camera_moved).toBe(1);
    expect(sim.dispatch({ type: 'ui/note', id: 'cheat' as never })).toEqual({ ok: false, reason: 'invalid' });
    expect(sim.drainEvents()).toContainEqual({ type: 'story/flag', id: 'ui_camera_moved', v: 1 });
  });

  it('rejects unknown commands and, without debug, debug commands', () => {
    const sim = makeTestSim({ debug: false });
    expect(sim.dispatch({ type: 'debug/grant', bundle: { schrott: 5 } })).toEqual({ ok: false, reason: 'locked' });
    expect(sim.can({ type: 'trade/offer', index: 0 })).toEqual({ ok: false, reason: 'unknown' });
    expect(sim.can({ type: 'build/demolish', id: 999 })).toEqual({ ok: false, reason: 'not_found' });
  });

  it('delivers the events of a command to all systems and to drainEvents, in order', () => {
    const seen: string[] = [];
    const narrative = { ...FAKES.narrative, onEvent: (_c: unknown, ev: SimEvent) => { if (ev.type.startsWith('building/')) seen.push(ev.type); } };
    const sim = makeTestSim({ real: { narrative } });
    sim.drainEvents();
    seen.length = 0;
    const id = place(sim, 'lichtmast', 60, 61);
    expect(seen).toEqual(['building/placed', 'building/completed']);
    expect(sim.drainEvents().filter((e) => e.type.startsWith('building/'))).toEqual([{ type: 'building/placed', id }, { type: 'building/completed', id, level: 1 }]);
    expect(sim.state.stats.builtTotal).toBe(3);
    expect(sim.state.stats['built.lichtmast']).toBe(1);
  });
});

describe('effects, counters and requirements (4.3, 7.5, 7.6)', () => {
  it('applies kernel effects itself and forwards the rest', () => {
    const sim = makeTestSim();
    sim.drainEvents();
    sim.dispatch({ type: 'debug/effects', effects: [
      { k: 'res', bundle: { schrott: 50, funken: 9 } }, { k: 'flag', id: 'kandela_bindung', op: 'add', v: 20, max: 12 }, { k: 'unlockBuilding', id: 'lichtrelais' },
      { k: 'unlockFeature', id: 'trade' }, { k: 'maxLevel', level: 2 }, { k: 'blueprint', id: 'bp_relais' }, { k: 'codex', category: 'andenken', id: 'tasse' },
      { k: 'echo', id: 'A1' }, { k: 'residents', n: 4 },
    ] });
    expect(sim.state.res.schrott).toBe(50);
    expect(sim.state.res.funken).toBe(0);                        // a funken entry in a res effect is dropped
    expect(sim.state.flags.kandela_bindung).toBe(12);
    expect(sim.state.unlocks).toMatchObject({ maxLevel: 2, blueprints: ['bp_relais'] });
    expect(sim.state.unlocks.features).toContain('trade');
    expect(sim.state.codex.andenken).toEqual(['tasse']);
    expect(sim.state.pop.residents).toBe(4);                     // forwarded to (fake) economy
    const types = sim.drainEvents().map((e) => e.type);
    expect(types).toEqual(expect.arrayContaining(['unlock/building', 'unlock/feature', 'unlock/level', 'unlock/blueprint', 'codex/added', 'effect', 'pop/arrived']));
    expect(sim.state.stats['arrived.lichtsucher']).toBe(4);
  });

  it('res effects overflow above the cap', () => {
    const sim = makeTestSim();
    sim.drainEvents();
    sim.dispatch({ type: 'debug/effects', effects: [{ k: 'res', bundle: { schrott: 10_500, wissen: 99_999 } }] });
    expect(sim.state.res.schrott).toBe(10_000);
    expect(sim.state.res.wissen).toBe(99_999);
    expect(sim.drainEvents()).toContainEqual({ type: 'res/overflow', bundle: { schrott: 500 } });
  });

  it('unlockWhen unlocks a building once its requirement holds', () => {
    const sim = makeTestSim();
    sim.advance(8);
    expect(sim.state.unlocks.buildings).not.toContain('archiv');
    (sim.state as unknown as { story: { echos: unknown[] } }).story.echos.push({ k: 'echo', id: 'A1', read: false });
    sim.advance(4);
    expect(sim.state.unlocks.buildings).toContain('archiv');
  });

  it('evaluates requirements against state', () => {
    const sim = makeTestSim();
    const ok = (effects: never[]): boolean => sim.can({ type: 'debug/effects', effects }).ok;
    expect(ok([])).toBe(true);
    const content = sim.content;
    content.buildings.archiv.unlockWhen = { k: 'all', of: [
      { k: 'building', id: 'lichtmast', count: 2 }, { k: 'district', id: 'glashafen' }, { k: 'not', of: { k: 'flag', id: 'nein' } },
      { k: 'any', of: [{ k: 'chapter', min: 5 }, { k: 'stat', id: 'builtTotal', min: 4 }] }, { k: 'lit', district: 'laternenviertel', min: 0.9 }, { k: 'res', bundle: { schrott: 10 } },
    ] };
    place(sim, 'lichtmast', 60, 60);
    place(sim, 'lichtmast', 61, 60);
    grant(sim, { schrott: 10 });
    sim.advance(4);
    expect(sim.state.unlocks.buildings).not.toContain('archiv');
    openDistrict(sim, 'glashafen');
    sim.advance(4);
    expect(sim.state.unlocks.buildings).toContain('archiv');
    expect(sim.state.stats.districtsOpen).toBe(2);
    setFlag(sim, 'nein');
    unlock(sim, 'lichtrelais', 'trade');
    expect(sim.state.unlocks.features).toContain('trade');
  });
});

describe('modifiers and Funken (5.3, 7.3)', () => {
  it('aggregates add and mul, then caps with min and raises with max, scoped', () => {
    let stat = 0;
    const probe: Partial<SystemSet> = {
      ...withMods([
        { stat: 'output', op: 'add', value: 2 }, { stat: 'output', op: 'mul', value: 0.5 }, { stat: 'output', op: 'mul', value: 0.1, district: 'glashafen' },
        { stat: 'tradeRatio', op: 'min', value: 1.6 }, { stat: 'tradeRatio', op: 'min', value: 1.4 }, { stat: 'crews', op: 'max', value: 5 },
        { stat: 'lightDraw', op: 'mul', value: -0.5, phase: 'nacht' },
      ]),
      city: { ...FAKES.city, tick: (ctx) => {
        stat = ctx.stat('output', 10) * 1000 + ctx.stat('output', 10, { district: 'glashafen' }) * 10 + ctx.stat('tradeRatio', 2) + ctx.stat('crews', 2) / 1000;
        stat += ctx.stat('lightDraw', 4) * 1e6 + ctx.stat('pressure', 1.3) * 1e-6;
      } },
    };
    const sim = makeTestSim({ real: probe });
    sim.tick();
    // output 18 | scoped 19.8 | tradeRatio 1.4 | crews 5 | lightDraw 4 by day | pressure base
    expect(stat).toBeCloseTo(4e6 + 18_000 + 198 + 1.4 + 0.005 + 1.3e-6, 6);
    releaseClock(sim);
    sim.dispatch({ type: 'debug/effects', effects: [{ k: 'clock', jumpTo: 'nacht' }] });
    sim.tick();
    expect(Math.floor(stat / 1e6)).toBe(2);                      // the phase-scoped modifier applies at night
  });

  it('rebuilds the index after invalidateMods and announces it', () => {
    const mods: Modifier[] = [];
    let value = 0;
    const sim = makeTestSim({ real: {
      narrative: { ...FAKES.narrative, collectModifiers: (_c, out) => { out.push(...mods); },
        onEvent: (ctx, ev) => { if (ev.type === 'story/flag') { mods.push({ stat: 'crews', op: 'add', value: 1 }); ctx.invalidateMods(); } if (ev.type === 'mods/changed') value = ctx.stat('crews', 2); } },
    } });
    sim.drainEvents();
    setFlag(sim, 'x');
    expect(value).toBe(3);
    expect(sim.drainEvents().filter((e) => e.type === 'mods/changed').length).toBe(1);
  });

  it('spendFunken is all or nothing, emits and counts; only economy may add Funken', () => {
    const results: boolean[] = [];
    const city = { ...FAKES.city, commands: { ...FAKES.city.commands,
      'build/rush': { check: () => ({ ok: true as const }), run: (ctx: Parameters<NonNullable<SimSystem['tick']>>[0]) => { results.push(ctx.spendFunken(6, 'sofortbau')); } },
      'style/accent': { check: () => ({ ok: true as const }), run: (ctx: Parameters<NonNullable<SimSystem['tick']>>[0]) => { ctx.res.add('funken', 1); } },
    } };
    const sim = makeTestSim({ real: { city } });
    sim.dispatch({ type: 'build/rush', id: 1 });
    grant(sim, { funken: 10 });
    sim.drainEvents();
    sim.dispatch({ type: 'build/rush', id: 1 });
    expect(results).toEqual([false, true]);
    expect(sim.state.res.funken).toBe(4);
    expect(sim.state.stats.funkenSpent).toBe(6);
    expect(sim.drainEvents()).toContainEqual({ type: 'funken/spent', n: 6, on: 'sofortbau' });
    expect(() => sim.dispatch({ type: 'style/accent', accent: 1 })).toThrow(/funken/);
  });

  it('resource helpers pay all or nothing and clamp to caps', () => {
    let out: unknown[] = [];
    const city = { ...FAKES.city, tick: (ctx: Parameters<NonNullable<SimSystem['tick']>>[0]) => {
      out = [ctx.res.pay({ schrott: 30, wasser: 1 }), ctx.res.missing({ schrott: 30, wasser: 1 }), ctx.res.pay({ schrott: 20 }), ctx.res.add('schrott', 20_000), ctx.res.has({ schrott: 10_000 }), ctx.res.cap('wissen')];
    } };
    const sim = makeTestSim({ real: { city } });
    grant(sim, { schrott: 25 });
    sim.tick();
    expect(out).toEqual([false, { schrott: 5, wasser: 1 }, true, 10_005, true, Infinity]);
  });
});

describe('determinism', () => {
  it('same seed and commands give the same hash; rng streams are part of the state', () => {
    const run = (): string => {
      const draws: number[] = [];
      const city = { ...FAKES.city, tick: (ctx: Parameters<NonNullable<SimSystem['tick']>>[0]) => { draws.push(ctx.rng('loot').next()); } };
      const sim = makeTestSim({ seed: 11, real: { city } });
      sim.advance(20);
      place(sim, 'notquartier', 70, 70);
      const mid = reload(sim, { real: { city } });
      mid.advance(20);
      sim.advance(20);
      expect(mid.hash()).toBe(sim.hash());
      return sim.hash() + draws.slice(0, 5).join();
    };
    expect(run()).toBe(run());
  });
});
