// Regression tests from the independent review of sim-city: refunds of waiting work, pauses through upgrades,
// the saumRate rule, hidden pickups and rubble outside the open districts.
import { describe, expect, it } from 'vitest';
import { idx } from '../../src/core';
import type { Sim } from '../../src/core';
import { grant, makeTestContent } from '../fixtures';
import { build, calm, city, events, fire, labLight, ok, raw, reason, rubbleCells, seconds, spot } from './lab';

const RICH = { schrott: 5000, bauteile: 5000, lichtglas: 5000, legierung: 5000, photonik: 5000, kernzellen: 500 };

function rich(sim: Sim): Sim {
  grant(sim, RICH);
  return sim;
}

/** Fills both crews with long jobs so that the next crew job waits in the Bauliste. */
function busyCrews(sim: Sim): void {
  build(sim, 'hydrokultur', spot(sim, 'hydrokultur'));
  build(sim, 'hydrokultur', spot(sim, 'hydrokultur'));
  expect(sim.q.city.crews().busy).toBe(2);
}

describe('review: demolishing waiting work', () => {
  it('demolishing straight from the Bauliste refunds in full and drops the job', () => {
    const sim = rich(city({ content: calm() }));
    busyCrews(sim);
    const q = build(sim, 'hydrokultur', spot(sim, 'hydrokultur'));
    const b = sim.derived.buildingIndex.get(q)!;
    b.builtAt -= 10_000;                          // as if it had waited for a long time
    const before = sim.state.res.schrott;
    const cost = sim.q.city.buildCost('hydrokultur').schrott ?? 0;
    sim.drainEvents();
    ok(sim, { type: 'build/demolish', id: q });
    expect(sim.state.res.schrott).toBe(before + cost);
    expect(events(sim.drainEvents(), 'job/cancelled')).toEqual([{ type: 'job/cancelled', job: { k: 'building', id: q } }]);
    expect(sim.state.jobs.length).toBe(0);
  });

  it('a waiting upgrade comes back in full, the rest of the building at the partial share', () => {
    const sim = rich(city({ content: calm() }));
    ok(sim, { type: 'debug/effects', effects: [{ k: 'maxLevel', level: 2 }] });
    const s = build(sim, 'solarsegel', spot(sim, 'solarsegel'));
    seconds(sim, sim.content.balance.refund.fullSeconds + 10);
    busyCrews(sim);
    const placed = sim.q.city.refund(s);
    const upgrade = sim.q.city.upgradeInfo(s)!.cost;
    ok(sim, { type: 'build/upgrade', id: s });
    expect(sim.derived.buildingIndex.get(s)!.pending).toBe('upgrade');
    const want: Record<string, number> = { ...placed };
    for (const [r, v] of Object.entries(upgrade)) want[r] = (want[r] ?? 0) + v;
    expect(sim.q.city.refund(s)).toEqual(want);
  });
});

describe('review: pauses survive upgrades and conversions', () => {
  it('a paused building is paused again once its upgrade is done', () => {
    const sim = rich(city({ content: calm() }));
    ok(sim, { type: 'debug/effects', effects: [{ k: 'maxLevel', level: 2 }] });
    const s = build(sim, 'solarsegel', spot(sim, 'solarsegel'));
    seconds(sim, 8);
    ok(sim, { type: 'build/pause', id: s, paused: true });
    ok(sim, { type: 'build/upgrade', id: s });
    expect(sim.derived.buildingIndex.get(s)!.state).toBe('upgrading');
    seconds(sim, 20);
    expect(sim.derived.buildingIndex.get(s)).toMatchObject({ state: 'paused', level: 2 });
    expect(sim.state.ext.city['held.' + s]).toBeUndefined();
    // an active one stays active
    ok(sim, { type: 'build/pause', id: s, paused: false });
    const m = build(sim, 'lichtmast', spot(sim, 'lichtmast'));
    seconds(sim, 8);
    raw(sim).unlocks.buildings.push('lichtrelais');
    ok(sim, { type: 'build/pause', id: m, paused: true });
    ok(sim, { type: 'build/convert', id: m });
    seconds(sim, 10);
    expect(sim.derived.buildingIndex.get(m)).toMatchObject({ type: 'lichtrelais', state: 'paused' });
  });
});

describe('review: Saum spawns follow stat(saumRate, rolled amount)', () => {
  it('an additive saumRate modifier adds to the rolled amount instead of multiplying every pick', () => {
    const content = calm();
    content.balance.saumlicht.perPhase = [2, 2];
    content.balance.saumlicht.cap = 50;
    content.districts.laternenviertel.mods = [...content.districts.laternenviertel.mods, { stat: 'saumRate', op: 'add', value: 1 }];
    const light = labLight();
    const sim = city({ content, real: { light: light.system } });
    const r = sim.content.districts.laternenviertel.rect;
    light.saum = Array.from({ length: 12 }, (_, n) => ({ x: r.x + 2 + n, y: r.y + 2 }));
    fire(sim, light, { type: 'time/phase', phase: 'daemmerung', day: 0 });
    expect(sim.state.pickups.list.filter((p) => p.kind === 'saumlicht').length).toBe(3);
    // the Lichtpuls brings exactly lichtpuls.saum, without the rate
    const before = sim.state.pickups.list.length;
    fire(sim, light, { type: 'light/pulse', district: 'laternenviertel' });
    const [lo, hi] = sim.content.balance.funken.lichtpuls.saum;
    const n = sim.state.pickups.list.length - before;
    expect(n).toBeGreaterThanOrEqual(lo);
    expect(n).toBeLessThanOrEqual(hi);
  });
});

describe('review: hidden pickups and closed districts', () => {
  it('pickupAt does not reveal a pickup on a cell the light never explored', () => {
    const light = labLight();
    const sim = city({ content: calm(), real: { light: light.system } });
    const p = sim.state.pickups.list[0]!;
    expect(sim.q.city.pickupAt(p.x, p.y)).toBe(p);
    light.hidden.add(idx(p.x, p.y));
    expect(sim.q.city.pickupAt(p.x, p.y)).toBeNull();
    expect(sim.q.city.pickupAt(p.x + 1, p.y)).toBeNull();
  });

  it('rubble in a district that is not open cannot be cleared, even where light spills over the border', () => {
    const sim = city({ content: makeTestContent() });
    const cell = rubbleCells(sim, 'glashafen')[0]!;
    sim.derived.light.level[cell.i] = 1;
    sim.derived.light.explored[cell.i] = 1;
    expect(reason(sim, { type: 'rubble/clear', x: cell.x, y: cell.y })).toBe('district_closed');
    expect(reason(sim, { type: 'rubble/sweep', cells: [cell.i] })).toBe('nothing');
  });
});
