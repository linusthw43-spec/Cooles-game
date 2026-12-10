// The city system as a whole: determinism, save round trip, offline rules (ARCHITECTURE 17.2, 19).
import { describe, expect, it } from 'vitest';
import type { Sim } from '../../src/core';
import { grant, makeTestContent, releaseClock, reload, unlock } from '../fixtures';
import { citySystem } from '../../src/sim/city';
import { build, city, events, ok, rubbleCells, seconds, spot } from './lab';

/** A fixed little session that touches most of the city. */
function play(sim: Sim): void {
  grant(sim, { schrott: 3000, bauteile: 800, lichtglas: 200 });
  unlock(sim, 'preserve', 'archiv', 'bulkTools');
  ok(sim, { type: 'debug/effects', effects: [{ k: 'maxLevel', level: 2 }] });
  releaseClock(sim);
  const mast = build(sim, 'lichtmast', spot(sim, 'lichtmast'));
  for (let n = 0; n < 5; n++) build(sim, 'hydrokultur', spot(sim, 'hydrokultur'));
  const depot = build(sim, 'depot', spot(sim, 'depot'));
  seconds(sim, 12);
  const rubble = rubbleCells(sim, 'laternenviertel');
  ok(sim, { type: 'rubble/clear', x: rubble[0]!.x, y: rubble[0]!.y });
  ok(sim, { type: 'rubble/sweep', cells: rubble.slice(1, 9).map((c) => c.i) });
  const ruins = sim.derived.world.ruins.filter((r) => r.district === 'laternenviertel' && !r.landmark);
  ok(sim, { type: 'ruin/salvage', ruin: ruins[0]!.id });
  ok(sim, { type: 'ruin/preserve', ruin: ruins[1]!.id });
  ok(sim, { type: 'landmark/restore', id: sim.content.districts.laternenviertel.landmarks[0]! });
  ok(sim, { type: 'build/upgrade', id: depot });
  ok(sim, { type: 'megaproject/deliver', id: 'mp_altfeuer' });
  ok(sim, { type: 'megaproject/pin', id: 'mp_altfeuer' });
  seconds(sim, 30);
  ok(sim, { type: 'build/demolish', id: mast });
  ok(sim, { type: 'pickup/collect', id: sim.state.pickups.list[0]!.id });
  sim.advance(2400);
}

describe('determinism and saves', () => {
  it('same seed and commands give the same hash; another seed does not', () => {
    const a = city({ seed: 11 });
    const b = city({ seed: 11 });
    const c = city({ seed: 12 });
    expect(a.hash()).toBe(b.hash());
    play(a);
    play(b);
    play(c);
    expect(a.hash()).toBe(b.hash());
    expect(a.hash()).not.toBe(c.hash());
    expect(a.drainEvents()).toEqual(b.drainEvents());
  });

  it('a save round trip restores state and derived data and continues identically', () => {
    const a = city({ seed: 5 });
    play(a);
    for (let n = 0; n < 4; n++) build(a, 'hydrokultur', spot(a, 'hydrokultur'));
    seconds(a, 3);
    expect(a.state.jobs.length).toBeGreaterThan(0);
    const b = reload(a, { real: { city: citySystem } });
    expect(b.hash()).toBe(a.hash());
    expect(Array.from(b.derived.occupancy)).toEqual(Array.from(a.derived.occupancy));
    expect(b.derived.city.crews).toEqual(a.derived.city.crews);
    expect([...b.derived.buildingIndex.keys()]).toEqual([...a.derived.buildingIndex.keys()]);
    expect(b.derived.world.ruins).toEqual(a.derived.world.ruins);
    expect(b.q.city.jobs().map((j) => j.etaSec)).toEqual(a.q.city.jobs().map((j) => j.etaSec));
    expect(rubbleCells(b).length).toBe(rubbleCells(a).length);
    expect(b.q.city.districtInfo('laternenviertel').reclaimedShare).toBe(a.q.city.districtInfo('laternenviertel').reclaimedShare);
    for (const s of [a, b]) {
      s.drainEvents();
      s.advance(1200);
      ok(s, { type: 'megaproject/deliver', id: 'mp_altfeuer' });
      s.advance(1200);
    }
    expect(b.hash()).toBe(a.hash());
    expect(b.drainEvents()).toEqual(a.drainEvents());
    // snapshots are plain JSON
    expect(JSON.parse(JSON.stringify(a.snapshot()))).toEqual(a.snapshot());
  });
});

describe('offline', () => {
  function queued(): { sim: Sim; ids: number[] } {
    const content = makeTestContent();
    content.balance.helperSecondsPerRubble = 1e7;
    const sim = city({ content });
    grant(sim, { schrott: 1000 });
    const ids = [0, 1, 2, 3, 4].map(() => build(sim, 'hydrokultur', spot(sim, 'hydrokultur')));
    ids.push(build(sim, 'lichtmast', spot(sim, 'lichtmast')));
    return { sim, ids };
  }

  it('a long absence works the Bauliste off and reports the finished jobs', () => {
    const { sim, ids } = queued();
    const pickups = sim.state.pickups.list.length;
    sim.drainEvents();
    const summary = sim.applyOffline(3_600_000);
    expect(summary.simulated).toBe(false);
    expect(summary.finishedJobs).toBe(6);
    expect(ids.map((id) => sim.derived.buildingIndex.get(id)!.state)).toEqual(['active', 'active', 'active', 'active', 'active', 'active']);
    expect(sim.state.jobs).toEqual([]);
    expect(sim.q.city.crews().busy).toBe(0);
    expect(sim.state.pickups.list.length).toBe(pickups);
    const ev = sim.drainEvents();
    expect(events(ev, 'building/completed').length).toBe(6);
    expect(events(ev, 'time/phase')).toEqual([]);
  });

  it('counts exactly the jobs that fit into the absence; the rest continues from where the crews got to', () => {
    const { sim, ids } = queued();
    const a = sim.derived.buildingIndex.get(ids[0]!)!;
    const total = a.timerEnd! - sim.state.time.tick;
    expect(total).toBe(80);
    const snap = JSON.parse(JSON.stringify(sim.snapshot()));
    for (const b of snap.buildings.list) if (b.timerEnd !== undefined && b.type === 'hydrokultur') b.timerEnd += 1200 - 100;
    // both crews now finish 5 s before the end of a 300.25 s absence: two more jobs start then and are still running afterwards
    const late = city({ content: sim.content, load: snap });
    const summary = late.applyOffline(5 * 60_000 + 250);
    expect(summary.simulated).toBe(false);
    expect(summary.finishedJobs).toBe(3);
    const states = ids.map((id) => late.derived.buildingIndex.get(id)!.state);
    expect(states).toEqual(['active', 'active', 'constructing', 'constructing', 'queued', 'active']);
    expect(late.state.jobs).toEqual([{ k: 'building', id: ids[4]! }]);
    expect(late.q.city.crews().busy).toBe(2);
    // the follow-up jobs started when the crews came free, not when the player returned
    expect(late.q.city.timer(ids[2]!)).toMatchObject({ remainingSec: 14.5, totalSec: 20 });
  });

  it('a short absence is simulated tick by tick', () => {
    const { sim, ids } = queued();
    const summary = sim.applyOffline(25_000);
    expect(summary.simulated).toBe(true);
    expect(summary.finishedJobs).toBe(0);
    expect(ids.map((id) => sim.derived.buildingIndex.get(id)!.state)).toEqual(['active', 'active', 'constructing', 'constructing', 'queued', 'active']);
    expect(sim.q.city.timer(ids[2]!)).toMatchObject({ remainingSec: 15 });
  });
});
