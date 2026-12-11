// Regression tests of the independent review: growth in game time, Garten der Namen steles, the night window of homes
// from the chapter-6 finale on, the blinking echo window of ruins and the »grün« aura in the greenery.
import { describe, expect, it } from 'vitest';
import { DAY_TICKS } from '../../src/core/constants';
import { Terrain } from '../../src/core/derived';
import type { Sim } from '../../src/core/sim';
import { beacon, completeTimers, grant, makeTestSim, place, unlock } from '../fixtures';
import { GROWTH_TICKS, Growth, buildGreenery } from '../../src/render/buildings/environment';
import { OBJ_FLAG, collect, gardenSteles, keepOneWindow } from '../../src/render/buildings/layout';
import type { LayoutEnv } from '../../src/render/buildings/layout';

const ENV: LayoutEnv = { styleOf: () => 0, accentColor: () => 0xffb347, looks: new Set() };
type Patch = { [k: string]: unknown };
const withState = (sim: Sim, patch: Patch): Sim => ({ ...sim, state: { ...sim.state, ...patch } }) as unknown as Sim;
const atTick = (sim: Sim, tick: number): Sim => withState(sim, { time: { ...sim.state.time, tick } });

function placeNear(sim: Sim, type: Parameters<typeof place>[1]): number {
  const b = beacon(sim);
  for (let d = 3; d < 20; d++) for (const [x, y] of [[b.x + d, b.y], [b.x, b.y + d], [b.x - d, b.y], [b.x, b.y - d], [b.x + d, b.y + d], [b.x - d, b.y - d]] as const) {
    if (sim.q.city.canPlace(type, x, y, 0).ok) { const id = place(sim, type, x, y, 0); if (id >= 0) return id; }
  }
  return -1;
}

describe('greenery growth follows game time', () => {
  const sim = makeTestSim();
  const litLot = (): number => {
    const { terrain } = sim.derived.world, lv = sim.derived.light.level;
    for (let i = 0; i < terrain.length; i++) if (terrain[i] === Terrain.Lot && lv[i]! >= 2) return i;
    return -1;
  };
  it('stands still while the game clock stands still (pause) and needs about five game-days to green a lot', () => {
    const i = litLot();
    expect(i).toBeGreaterThanOrEqual(0);
    const g = new Growth(), t0 = sim.state.time.tick;
    g.seed(sim);
    g.g[i] = 0;
    for (let f = 0; f < 600; f++) g.step(atTick(sim, t0));            // ten seconds of frames, paused
    expect(g.g[i]).toBe(0);
    g.step(atTick(sim, t0 + DAY_TICKS));
    expect(g.g[i]).toBeCloseTo(DAY_TICKS / GROWTH_TICKS, 5);
    expect(g.g[i]).toBeLessThan(0.3);
    g.step(atTick(sim, t0 + 5 * DAY_TICKS));
    expect(g.g[i]).toBe(1);
  });
  it('a load starts every lit, explored lot at 60 %', () => {
    const i = litLot(), g = new Growth();
    g.seed(sim);
    expect(g.g[i]).toBeCloseTo(0.6, 5);
  });
  it('the »grün« aura thickens the green', () => {
    const g = new Growth();
    g.seed(sim);
    g.g.fill(1);
    const plain = buildGreenery(sim, g, () => false, 1e6).flat().length;
    const aura = new Int8Array(sim.derived.aura.gruen.length).fill(3);
    const green = { ...sim, derived: { ...sim.derived, aura: { ...sim.derived.aura, gruen: aura } } } as unknown as Sim;
    expect(buildGreenery(green, g, () => false, 1e6).flat().length).toBeGreaterThan(plain);
  });
});

describe('visible story state', () => {
  it('the Garten der Namen shows one stele per collected echo and fulfilled Fensterbitte', () => {
    const sim = makeTestSim();
    unlock(sim, 'garten_der_namen');
    grant(sim, { schrott: 50000, bauteile: 50000, wasser: 50000, nahrung: 50000, lichtglas: 50000 } as never);
    const id = placeNear(sim, 'garten_der_namen');
    expect(id).toBeGreaterThanOrEqual(0);
    completeTimers(sim);
    const echos = Array.from({ length: 7 }, (_, n) => ({ k: 'alltag' as const, seed: n, read: false, faded: false }));
    const view = withState(sim, { story: { ...sim.state.story, echos }, stats: { ...sim.state.stats, 'pickups.bitte': 3 } });
    expect(gardenSteles(view)).toBe(10);
    const o = collect(view, ENV).find((q) => q.key === `b${id}`)!;
    expect(o.dims.count).toBe(10);
    const none = collect(withState(sim, { story: { ...sim.state.story, echos: [] }, stats: {} }), ENV).find((q) => q.key === `b${id}`)!;
    expect(none.dims.count).toBe(0);
    expect(none.sig).not.toBe(o.sig);
  });
  it('one window per house stays lit all night only from the chapter-6 finale on', () => {
    const sim = makeTestSim();
    unlock(sim, 'wohnmodul');
    grant(sim, { schrott: 5000, bauteile: 5000 });
    const id = placeNear(sim, 'wohnmodul');
    expect(id).toBeGreaterThanOrEqual(0);
    completeTimers(sim);
    const before = collect(sim, ENV).find((q) => q.key === `b${id}`)!;
    expect(keepOneWindow(sim)).toBe(false);
    expect(before.flags & OBJ_FLAG.keepOne).toBe(0);
    const stages = sim.content.megaprojects.mp_halle.stages.length;
    const after = withState(sim, { megaprojects: { ...sim.state.megaprojects, progress: { ...sim.state.megaprojects.progress, mp_halle: { ...sim.state.megaprojects.progress.mp_halle, stage: stages } } } });
    expect(keepOneWindow(after)).toBe(true);
    expect(collect(after, ENV).find((q) => q.key === `b${id}`)!.flags & OBJ_FLAG.keepOne).toBe(OBJ_FLAG.keepOne);
  });
  it('a ruin with an uncollected echo carries the echo flag (blinking cyan window), not the home window', () => {
    const sim = makeTestSim();
    const objs = collect(sim, ENV).filter((o) => o.key.startsWith('r'));
    for (const o of objs) expect(o.flags & OBJ_FLAG.keepOne).toBe(0);
    const site = sim.derived.world.echoSites[0];
    if (!site) return;
    const ruin = sim.derived.world.ruins.find((r) => !r.landmark && site.x >= r.rect.x && site.y >= r.rect.y && site.x < r.rect.x + r.rect.w && site.y < r.rect.y + r.rect.h);
    const o = ruin && objs.find((q) => q.key === `r${ruin.id}`);
    if (o) expect(o.flags & OBJ_FLAG.echo).toBe(OBJ_FLAG.echo);
  });
});
