// Offline model of ARCHITECTURE 17.2 end to end, with real systems: only the host measures the gap; work timers come due,
// the day clock stands still, no time/phase or time/day events; expeditions always come home.
import { describe, expect, it } from 'vitest';
import type { AppEvent, GameState, SimEvent } from '../../src/core';
import { OFFLINE_TIMER_CAP_TICKS, TICK_MS } from '../../src/core';
import { content } from '../../src/content';
import { createGameHost } from '../../src/app/GameHost';
import { createGameSim } from '../../src/sim';
import { beacon, fakePlatform, placeNear } from './harness';
import { playPrologue } from './prologueBot';

const HOUR = 3_600_000;

describe('offline jump (17.2)', () => {
  it('a long gap lets work timers come due while the time of day and the day count stay where they were', () => {
    const sim = playPrologue(12, 20).sim;
    sim.dispatch({ type: 'debug/grant', bundle: { schrott: 400 } });
    const home = beacon(sim);
    const id = placeNear(sim, 'notquartier', home.x, home.y)!;
    expect(sim.state.buildings.list.find((b) => b.id === id)!.state).not.toBe('active');
    sim.drainEvents();
    const clock = { ...sim.clock };
    const summary = sim.applyOffline(3 * HOUR);
    const events = sim.drainEvents();
    expect(summary.simulated).toBe(false);
    expect(sim.state.buildings.list.find((b) => b.id === id)!.state).toBe('active');
    expect(sim.clock.tickInDay).toBe(clock.tickInDay + 1);     // only the one ordinary tick after the jump
    expect(sim.clock.day).toBe(clock.day);
    expect(events.some((e) => e.type === 'time/phase' || e.type === 'time/day')).toBe(false);
  });

  it('timers advance at most 16 h; play time is not counted', () => {
    const sim = playPrologue(13, 20).sim;
    const tick = sim.state.time.tick;
    const play = sim.state.meta.playTicks;
    sim.applyOffline(48 * HOUR);
    expect(sim.state.time.tick - tick).toBe(OFFLINE_TIMER_CAP_TICKS + 1);
    expect(sim.state.meta.playTicks).toBe(play);
  });

  it('short gaps are simulated tick by tick', () => {
    const sim = playPrologue(14, 12).sim;
    const tick = sim.state.time.tick;
    const summary = sim.applyOffline(2 * 60_000);
    expect(summary.simulated).toBe(true);
    expect(sim.state.time.tick - tick).toBe((2 * 60_000) / TICK_MS);
  });

  it('an 8 h side trip started before a 16 h jump is home and claimable afterwards', () => {
    const sim = playPrologue(15, 25).sim;
    sim.dispatch({ type: 'debug/grant', bundle: { nahrung: 200, wasser: 200 } });
    const node = sim.content.nodes.find((n) => n.id === 'n1_zettelwand')!;
    sim.dispatch({ type: 'debug/effects', effects: [{ k: 'revealNode', id: node.id }] });
    const r = sim.dispatch({ type: 'expedition/launch', node: node.id, leader: null, crew: 0, supply: 'normal', policy: 'selbst' });
    expect(r).toEqual({ ok: true });
    // stretch the trip to 8 h (the cap of ring and late side trips) through a save round trip
    const state = JSON.parse(JSON.stringify(sim.snapshot())) as GameState;
    const e = state.expeditions.active[state.expeditions.active.length - 1]!;
    const eight = (8 * HOUR) / TICK_MS;
    e.durationTicks = eight;
    e.arriveTick = e.startTick + eight / 2;
    e.returnTick = e.startTick + eight;
    const loaded = createGameSim(content, { load: state }, { debug: true });
    loaded.applyOffline(16 * HOUR);
    const back = loaded.state.expeditions.active.find((x) => x.id === e.id);
    expect(back?.phase).toBe('returned');
    // undecided events wait for the debrief; once decided the report can be claimed
    const open = (): { id: number; event: string } | null => {
      const x = loaded.state.expeditions.active.find((y) => y.id === e.id);
      return x && x.eventIndex < x.events.length ? { id: x.id, event: x.events[x.eventIndex]! } : null;
    };
    for (let guard = 0, next = open(); guard < 8 && next; guard++, next = open()) {
      const def = loaded.content.events.find((x) => x.id === next.event)!;
      const free = def.options.find((o) => loaded.can({ type: 'expedition/choose', id: next.id, option: o.id }).ok)!;
      loaded.dispatch({ type: 'expedition/choose', id: next.id, option: free.id });
    }
    expect(loaded.dispatch({ type: 'expedition/claim', id: e.id })).toEqual({ ok: true });
  });

  it('with a Vorgabe the expedition has already unpacked when the app comes back', () => {
    const sim = playPrologue(16, 25).sim;
    // n1_lampenwerk_keller has no personal event (ev31 has a Vorgabe for every policy); a personal one always waits (12.3)
    sim.dispatch({ type: 'debug/effects', effects: [{ k: 'revealNode', id: 'n1_lampenwerk_keller' }] });
    expect(sim.content.events.find((x) => x.id === 'ev31')!.manual).toBeFalsy();
    expect(sim.dispatch({ type: 'expedition/launch', node: 'n1_lampenwerk_keller', leader: null, crew: 0, supply: 'normal', policy: 'vorsichtig' })).toEqual({ ok: true });
    const id = sim.state.expeditions.active[sim.state.expeditions.active.length - 1]!.id;
    sim.drainEvents();
    const summary = sim.applyOffline(10 * HOUR);
    const events = sim.drainEvents() as SimEvent[];
    expect(sim.state.expeditions.active.some((x) => x.id === id)).toBe(false);
    expect(events.some((ev) => ev.type === 'expedition/claimed' && ev.id === id && ev.auto)).toBe(true);
    expect(summary.expeditionsClaimed).toBeGreaterThanOrEqual(1);
  });
});

describe('the host measures the gap', () => {
  it('pause saves with hiddenAtMs; resume two hours later reports an offline summary and keeps the time of day', async () => {
    const platform = fakePlatform();
    const host = await createGameHost(platform, content, { test: false, seed: 6 });
    host.newGame({ title: 'lichtwart', difficulty: 'standard' });
    host.dispatch({ type: 'debug/effects', effects: [{ k: 'clock', hold: false }] });
    host.step(1000);
    const seen: AppEvent[] = [];
    host.app.onAny((ev) => seen.push(ev));
    const before = { ...host.view.clock };
    platform.fire('pause');
    platform.clock.now += 2 * HOUR;
    platform.fire('resume');
    const offline = seen.find((ev) => ev.type === 'app/offline');
    expect(offline && offline.type === 'app/offline' ? offline.summary.elapsedMs : 0).toBe(2 * HOUR);
    expect(host.view.clock.day).toBe(before.day);
    expect(Math.abs(host.view.clock.tickInDay - before.tickInDay)).toBeLessThanOrEqual(1);
  });

  it('a save continued in a new host after 5 h measures the gap from hiddenAtMs', async () => {
    const platform = fakePlatform();
    const host = await createGameHost(platform, content, { test: false, seed: 6 });
    host.newGame({ title: 'lichtwart', difficulty: 'standard' });
    platform.fire('pause');
    platform.clock.now += 5 * HOUR;
    const next = await createGameHost(platform, content, { test: false, seed: 6 });
    const seen: AppEvent[] = [];
    next.app.onAny((ev) => seen.push(ev));
    expect(next.continueGame()).toBe(true);
    const offline = seen.find((ev) => ev.type === 'app/offline');
    expect(offline && offline.type === 'app/offline' ? offline.summary.elapsedMs : 0).toBe(5 * HOUR);
  });
});
