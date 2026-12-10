// Scene layout and draw-call accounting (ARCHITECTURE 14.4, 18), on a recorded city of the test sim.
import { describe, expect, it } from 'vitest';
import { CHUNK, MAP_H, MAP_W } from '../../src/core/constants';
import { Terrain } from '../../src/core/derived';
import { idx } from '../../src/core/grid';
import { BUILDING_IDS } from '../../src/core/ids';
import type { Sim } from '../../src/core/sim';
import { beacon, completeTimers, grant, makeTestSim, place, unlock } from '../fixtures';
import { buildBackdrop, buildBorder, buildGreenery, Growth } from '../../src/render/buildings/environment';
import { DRAW_CALL_BUDGET, chunkOfObject, collect, countDrawCalls, quadrantOf, superChunkOf } from '../../src/render/buildings/layout';
import type { LayoutEnv, SceneObject } from '../../src/render/buildings/layout';
import { template } from '../../src/render/buildings/procgen/compile';

const ENV: LayoutEnv = { styleOf: () => 0, accentColor: () => 0xffb347, looks: new Set() };
const PRESETS = { low: { preset: 'low', lod0MaxChunks: 16, meshesPerChunk: 1, r: 2 }, medium: { preset: 'medium', lod0MaxChunks: 28, meshesPerChunk: 2, r: 3 }, high: { preset: 'high', lod0MaxChunks: 40, meshesPerChunk: 2, r: 4 } } as const;
const NC = MAP_W / CHUNK;

/** A late city: as many buildings of as many kinds as the test sim lets us place around the beacon. */
function lateCity(): { sim: Sim; ids: number[] } {
  const sim = makeTestSim();
  unlock(sim, ...BUILDING_IDS);
  const b = beacon(sim), ids: number[] = [];
  let k = 0;
  for (let round = 0; round < 3; round++) {
    grant(sim, { schrott: 50000, bauteile: 50000, wasser: 50000, nahrung: 50000 });
    for (let y = b.y - 24; y < b.y + 24; y += 3) for (let x = b.x - 24; x < b.x + 24; x += 3) {
      const type = BUILDING_IDS[k % BUILDING_IDS.length]!;
      if (type === 'leuchtfeuer' || type === 'wunder' || !sim.q.city.canPlace(type, x, y, 0).ok) { k++; continue; }
      const id = place(sim, type, x, y, (k % 4) as 0 | 1 | 2 | 3);
      if (id >= 0) ids.push(id);
      k++;
    }
    completeTimers(sim);
  }
  return { sim, ids };
}
function lod0Around(tc: number, p: { lod0MaxChunks: number; r: number }): number[] {
  const tx = tc % NC, ty = Math.floor(tc / NC), out: { c: number; d: number }[] = [];
  for (let c = 0; c < NC * NC; c++) { const d = Math.max(Math.abs((c % NC) - tx), Math.abs(Math.floor(c / NC) - ty)); if (d <= p.r) out.push({ c, d: Math.hypot((c % NC) - tx, Math.floor(c / NC) - ty) }); }
  return out.sort((a, b) => a.d - b.d || a.c - b.c).slice(0, p.lod0MaxChunks).map((e) => e.c);
}

describe('collect', () => {
  const { sim, ids } = lateCity();
  const objects = collect(sim, ENV);
  const byKey = new Map(objects.map((o) => [o.key, o]));
  it('draws every building of the state exactly once, on its footprint', () => {
    expect(new Set(objects.map((o) => o.key)).size).toBe(objects.length);
    for (const b of sim.state.buildings.list) {
      const o = byKey.get(`b${b.id}`);
      expect(o, b.type).toBeDefined();
      expect(o!.pick).toEqual({ k: 'building', id: b.id });
      expect(o!.rect!.x).toBe(b.x); expect(o!.rect!.y).toBe(b.y);
      expect(o!.cx).toBe(o!.rect!.x + o!.rect!.w / 2);
      expect(o!.topH).toBeGreaterThan(0);
      expect(chunkOfObject(o!)).toBe(Math.floor(o!.cz / CHUNK) * NC + Math.floor(o!.cx / CHUNK));
    }
    expect(ids.length + 1).toBeGreaterThan(1);
  });
  it('draws every standing ruin and landmark of the world', () => {
    for (const r of sim.derived.world.ruins) {
      if (sim.state.ruins[r.id]?.s === 'gone') continue;
      const o = byKey.get(r.landmark ? `l${r.landmark}` : `r${r.id}`);
      if (!r.landmark && sim.derived.occupancy[idx(r.rect.x, r.rect.y)] !== -2 - r.id) continue;
      expect(o, r.archetype).toBeDefined();
      expect(o!.layer).toBe(1);
      expect(o!.far).toBe(true);
    }
  });
  it('a construction site rises with its timer under a scaffold; the finished building has neither', () => {
    const s2 = makeTestSim();
    unlock(s2, 'wohnmodul');
    grant(s2, { schrott: 5000, bauteile: 5000 });
    const b = beacon(s2);
    let id = -1;
    for (let d = 4; d < 14 && id < 0; d++) for (const [x, y] of [[b.x + d, b.y], [b.x, b.y + d], [b.x - d, b.y], [b.x, b.y - d]] as const) if (id < 0 && s2.q.city.canPlace('wohnmodul', x, y, 0).ok) id = place(s2, 'wohnmodul', x, y, 0);
    expect(id).toBeGreaterThanOrEqual(0);
    const during = collect(s2, ENV), o = during.find((q) => q.key === `b${id}`)!;
    const inst = s2.state.buildings.list.find((q) => q.id === id)!;
    if (inst.state === 'queued') expect(o.bp.id).toBe('stakes');
    else if (inst.state === 'constructing') { expect(o.timer).toEqual({ kind: 'rise', of: 'building', id }); expect(during.some((q) => q.key === `b${id}s` && q.bp.id === 'scaffold')).toBe(true); }
    completeTimers(s2);
    const after = collect(s2, ENV), o2 = after.find((q) => q.key === `b${id}`)!;
    expect(o2.timer).toBeUndefined();
    expect(o2.bp.id).toBe('wohnmodul');
    expect(after.some((q) => q.key === `b${id}s`)).toBe(false);
    if (inst.state !== 'active') expect(o2.sig).not.toBe(o.sig);
    // the same rules on a hand-made state: queued -> staked footprint, constructing -> rising under a scaffold
    const view = { ...s2, state: { ...s2.state, buildings: { ...s2.state.buildings, list: s2.state.buildings.list.map((q) => (q.id === id ? { ...q, state: 'constructing' as const, level: 0 } : q)) } } } as unknown as Sim;
    const forced = collect(view, ENV);
    expect(forced.find((q) => q.key === `b${id}`)!.timer).toEqual({ kind: 'rise', of: 'building', id });
    expect(forced.some((q) => q.key === `b${id}s` && q.bp.id === 'scaffold')).toBe(true);
    const queued = { ...s2, state: { ...s2.state, buildings: { ...s2.state.buildings, list: s2.state.buildings.list.map((q) => (q.id === id ? { ...q, state: 'queued' as const, level: 0 } : q)) } } } as unknown as Sim;
    expect(collect(queued, ENV).find((q) => q.key === `b${id}`)!.bp.id).toBe('stakes');
  });
  it('edict looks add their props; style and accent come from the context', () => {
    const plain = collect(sim, ENV).length;
    const festive = collect(sim, { ...ENV, looks: new Set(['girlanden', 'torfeuer', 'pflanzkuebel'] as const), styleOf: () => 3, accentColor: () => 0x112233 });
    expect(festive.length).toBeGreaterThanOrEqual(plain);
    for (const o of festive) if (o.bp.id === 'lamp') { expect(o.level).toBe(1); expect(o.lamp).toBe(true); }
    expect(festive.every((o) => o.bp.kind !== 'building' || o.accent === 0x112233 || sim.state.buildings.list.some((b) => `b${b.id}` === o.key && b.accent !== undefined))).toBe(true);
  });
  it('every template of the layout compiles at both LODs', () => {
    for (const o of objects) {
      expect(template(o.bp, o.level, o.seed, 0, o.style, o.dims).dropped, o.key).toBe(0);
      if (o.far) expect(template(o.bp, o.level, o.seed, 1, o.style, o.dims).vertexCount, o.key).toBeGreaterThan(0);
    }
  });

  it('draw calls stay inside the budget of every preset: recorded city and a full map', () => {
    const content = new Uint8Array(NC * NC);
    let megaQuadrants = 0;
    const quads = new Set<number>();
    for (const o of objects as SceneObject[]) { if (o.layer === 2) quads.add(quadrantOf(o)); else content[chunkOfObject(o)]! |= o.layer === 0 ? 1 : 2; }
    megaQuadrants = quads.size;
    expect(content.some((c) => c !== 0)).toBe(true);
    for (const p of Object.values(PRESETS)) {
      let worstRecorded = 0, worstFull = 0;
      for (let tc = 0; tc < NC * NC; tc++) {
        const lod0 = lod0Around(tc, p);
        expect(lod0.length).toBeLessThanOrEqual(p.lod0MaxChunks);
        worstRecorded = Math.max(worstRecorded, countDrawCalls({ quality: p, lod0, chunkContent: (c) => content[c]!, megaQuadrants, backdrop: true, border: true, greenery: true, glow: true, ghost: 2 }));
        worstFull = Math.max(worstFull, countDrawCalls({ quality: p, lod0, chunkContent: () => 3, megaQuadrants: 4, backdrop: true, border: true, greenery: true, glow: true, ghost: 2 }));
      }
      expect(worstRecorded, p.preset).toBeLessThanOrEqual(worstFull);
      expect(worstFull, p.preset).toBeLessThanOrEqual(DRAW_CALL_BUDGET[p.preset]);
    }
    expect(DRAW_CALL_BUDGET).toEqual({ low: 44, medium: 86, high: 110 });
    // far away nothing is LOD0: 16 super-chunks at most
    expect(countDrawCalls({ quality: PRESETS.high, lod0: [], chunkContent: () => 3, megaQuadrants: 4, backdrop: true, border: true, greenery: true, glow: true, ghost: 0 })).toBe(16 + 4 + 1 + 1 + 2 + 1);
    expect(superChunkOf(0)).toBe(0); expect(superChunkOf(NC + 1)).toBe(0); expect(superChunkOf(2)).toBe(1); expect(superChunkOf(NC * NC - 1)).toBe(15);
  });
});

describe('environment', () => {
  const sim = makeTestSim();
  it('the border never covers a cell of a district or anything but void', () => {
    const t = buildBorder(sim), world = sim.derived.world;
    for (let f = 0; f < t.indexCount; f += 3) {
      let x = 0, z = 0;
      for (let k = 0; k < 3; k++) { x += t.position[t.index[f + k]! * 3]! / 3; z += t.position[t.index[f + k]! * 3 + 2]! / 3; }
      // faces lie on cell edges: one of the cells touching the centroid must be a free void cell
      let ok = false;
      for (const ex of [-1e-3, 1e-3]) for (const ez of [-1e-3, 1e-3]) {
        const cx = Math.floor(x + ex), cz = Math.floor(z + ez);
        if (cx >= 0 && cz >= 0 && cx < MAP_W && cz < MAP_H && world.district[idx(cx, cz)] === 0 && world.terrain[idx(cx, cz)] === Terrain.Void) ok = true;
      }
      expect(ok, `border triangle at ${x.toFixed(2)}, ${z.toFixed(2)}`).toBe(true);
    }
    expect(t.dropped).toBe(0);
  });
  it('the backdrop stands outside the map and is the same for the same seed', () => {
    const a = buildBackdrop(77), b = buildBackdrop(77);
    expect(a.length).toBeGreaterThan(40);
    expect(a.map((p) => [p.x, p.z, p.rot])).toEqual(b.map((p) => [p.x, p.z, p.rot]));
    for (const p of a) expect(p.x < -3 || p.z < -3 || p.x > MAP_W + 3 || p.z > MAP_H + 3).toBe(true);
    expect(a.reduce((n, p) => n + p.tpl.vertexCount, 0)).toBeLessThan(6000);
  });
  it('green returns only to free, lit lots, never to Blass cells, and respects its cap', () => {
    const g = new Growth();
    g.seed(sim);
    const world = sim.derived.world, lit = sim.derived.light.level;
    const [low, trees] = buildGreenery(sim, g, () => false, 5000);
    for (const p of [...low, ...trees]) {
      const i = idx(Math.floor(p.x), Math.floor(p.z));
      expect(world.terrain[i]).toBe(Terrain.Lot);
      expect(sim.derived.occupancy[i]).toBe(-1);
      expect(lit[i]).toBeGreaterThanOrEqual(2);
    }
    expect(buildGreenery(sim, g, () => true, 5000).flat().length).toBe(0);
    const capped = buildGreenery(sim, g, () => false, 3);
    expect(capped[0].length + capped[1].length).toBeLessThanOrEqual(3);
    const dark = new Growth();
    expect(buildGreenery(sim, dark, () => false, 5000).flat().length).toBe(0);
    expect(typeof dark.step(sim, 1)).toBe('boolean');
  });
});
