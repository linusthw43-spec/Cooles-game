// Blueprint completeness and vertex budgets (ARCHITECTURE 14.4, 18).
import { describe, expect, it } from 'vitest';
import { BUILDING_IDS, LANDMARK_IDS, MEGAPROJECT_IDS } from '../../src/core/ids';
import { makeTestContent } from '../fixtures';
import { BUILDING_BLUEPRINTS } from '../../src/render/buildings/blueprints/buildings';
import { LANDMARK_BLUEPRINTS, landmarkLevel } from '../../src/render/buildings/blueprints/landmarks';
import { MEGA_BLUEPRINTS } from '../../src/render/buildings/blueprints/megas';
import { ANDENKEN_PROPS, PROP_BLUEPRINTS } from '../../src/render/buildings/blueprints/props';
import { RUIN_BLUEPRINTS, RUIN_FAMILIES, RUIN_LEVELS, RUIN_STATE, ruinFamily } from '../../src/render/buildings/blueprints/ruins';
import { compile, designDims, vertexBudget } from '../../src/render/buildings/procgen/compile';
import type { Blueprint, CompileDims } from '../../src/render/buildings/procgen/compile';

const content = makeTestContent();
const STYLES = [0, 1, 2, 3, 4];

function check(bp: Blueprint, level: number, style: number, dims?: CompileDims): { v0: number; v1: number } {
  const t0 = compile(bp, level, 1, 0, style, dims), t1 = compile(bp, level, 1, 1, style, dims);
  const where = `${bp.kind} ${bp.id} L${level} style ${style}`;
  expect(t0.vertexCount, where).toBeGreaterThan(0);
  expect(t1.vertexCount, where).toBeGreaterThan(0);
  expect(t0.dropped, where + ': LOD0 parts dropped').toBe(0);
  expect(t0.vertexCount, where).toBeLessThanOrEqual(vertexBudget(bp.kind, level, 0, bp.id));
  expect(t1.vertexCount, where).toBeLessThanOrEqual(vertexBudget(bp.kind, level, 1, bp.id));
  expect(t0.indexCount % 3).toBe(0);
  for (let i = 0; i < t0.indexCount; i++) if (t0.index[i]! >= t0.vertexCount) throw new Error(where + ': index out of range');
  return { v0: t0.vertexCount, v1: t1.vertexCount };
}

describe('building blueprints', () => {
  it('cover every building id and level, in every Baustil, within the LOD0 and LOD1 budgets', () => {
    expect(Object.keys(BUILDING_BLUEPRINTS).sort()).toEqual([...BUILDING_IDS].sort());
    for (const id of BUILDING_IDS) {
      const bp = BUILDING_BLUEPRINTS[id];
      expect(bp.levels, id).toBeGreaterThanOrEqual(content.buildings[id].levels.length);
      expect(bp.heights.length, id).toBe(bp.levels);
      for (let lv = 1; lv <= bp.levels; lv++) for (const style of STYLES) check(bp, lv, style);
    }
  });
  it('LOD budgets: 500 / 800 / 1200 at LOD0, 120 at LOD1', () => {
    expect([1, 2, 3].map((l) => vertexBudget('building', l, 0))).toEqual([500, 800, 1200]);
    expect(vertexBudget('building', 3, 1)).toBe(120);
    expect([vertexBudget('landmark', 0, 0), vertexBudget('mega', 0, 0), vertexBudget('landmark', 0, 1), vertexBudget('ruin', 0, 0), vertexBudget('ruin', 0, 1)]).toEqual([3500, 3500, 600, 160, 40]);
  });
  it('stay inside their footprint and within 15 % of the design height', () => {
    for (const id of BUILDING_IDS) {
      const bp = BUILDING_BLUEPRINTS[id];
      for (let lv = 1; lv <= bp.levels; lv++) {
        const t = compile(bp, lv, 1, 0, 0), d = designDims(bp, lv);
        expect(Math.max(-t.min[0], t.max[0]) * 2, `${id} L${lv} width`).toBeLessThanOrEqual(d.w + 0.01);
        expect(Math.max(-t.min[2], t.max[2]) * 2, `${id} L${lv} depth`).toBeLessThanOrEqual(d.d + 0.01);
        expect(Math.abs(t.max[1] - d.h), `${id} L${lv} height`).toBeLessThanOrEqual(d.h * 0.15);
        expect(t.min[1], `${id} L${lv} below ground`).toBeGreaterThanOrEqual(-0.3);
      }
    }
  });
  it('stretch to the dimensions the content gives (test content uses placeholder sizes)', () => {
    for (const id of BUILDING_IDS) {
      const def = content.buildings[id], bp = BUILDING_BLUEPRINTS[id];
      for (let lv = 1; lv <= def.levels.length; lv++) {
        const h = def.visual.height[lv - 1] ?? 1;
        const t = compile(bp, lv, 0, 0, 0, { w: def.size[0], d: def.size[1], h });
        expect(t.dropped, id).toBe(0);
        expect(t.max[1], id).toBeCloseTo(h, 3);
      }
    }
  });
});

describe('ruin blueprints', () => {
  it('cover every archetype of the content in every state: ruin, preserved, shell with tenant, rubble', () => {
    expect(RUIN_LEVELS).toBe(4);
    expect(Object.values(RUIN_STATE).sort()).toEqual([0, 1, 2, 3]);
    const archetypes = [...content.ruinArchetypes.map((a) => ({ id: a.id, sizes: a.sizes, h: a.height })), { id: 'hof', sizes: [[4, 4]] as const, h: [1, 2] as const }, { id: 'turm_k5', sizes: [[2, 2]] as const, h: [6, 9] as const }];
    for (const a of archetypes) for (const size of a.sizes) for (const h of a.h) {
      const fam = ruinFamily(a.id, size[0]!, size[1]!, h);
      expect(RUIN_FAMILIES).toContain(fam);
      for (let st = 0; st < RUIN_LEVELS; st++) check(RUIN_BLUEPRINTS[fam], st, 0, { w: size[0]!, d: size[1]!, h, tint: 0x3a3440 });
    }
    expect(ruinFamily('wohnblock_k3', 2, 3, 4)).toBe('wohnblock');
    expect(ruinFamily('unbekannt', 2, 2, 9)).toBe('turm');
  });
  it('a tenant draws only its hero part into the shell', () => {
    const bp = BUILDING_BLUEPRINTS.werkstatt, full = compile(bp, 1, 0, 0, 0), hero = compile(bp, 1, 0, 0, 0, { ...designDims(bp, 1), heroOnly: true });
    expect(hero.vertexCount).toBeGreaterThan(0);
    expect(hero.vertexCount).toBeLessThan(full.vertexCount);
  });
});

describe('landmark blueprints', () => {
  it('cover every landmark: ruin, two restoration stages and both final purposes', () => {
    expect(Object.keys(LANDMARK_BLUEPRINTS).sort()).toEqual([...LANDMARK_IDS].sort());
    expect([landmarkLevel(0, undefined), landmarkLevel(1, undefined), landmarkLevel(2, undefined), landmarkLevel(3, 'a'), landmarkLevel(3, 'b')]).toEqual([0, 1, 2, 3, 4]);
    for (const id of LANDMARK_IDS) {
      const bp = LANDMARK_BLUEPRINTS[id];
      expect(bp.levels).toBe(5);
      const counts = [0, 1, 2, 3, 4].map((lv) => check(bp, lv, 0).v0);
      expect(new Set(counts.slice(3)).size + (counts[3] === counts[4] ? 1 : 0), id).toBeGreaterThanOrEqual(2);
      // the content's own dimensions (the test content may differ from the design size)
      const def = content.landmarks[id];
      for (let lv = 0; lv < 5; lv++) check(bp, lv, 0, { w: def.size[0], d: def.size[1], h: def.height });
    }
  });
});

describe('megastructure blueprints', () => {
  it('cover every megaproject and Wunder with one blueprint level per stage (0 = the bare site)', () => {
    expect(Object.keys(MEGA_BLUEPRINTS).sort()).toEqual([...MEGAPROJECT_IDS].sort());
    for (const id of MEGAPROJECT_IDS) {
      const bp = MEGA_BLUEPRINTS[id];
      expect(bp.levels, id).toBeGreaterThanOrEqual(content.megaprojects[id].stages.length + 1);
      const seen = new Set<string>();
      for (let lv = 0; lv < bp.levels; lv++) {
        const { v0 } = check(bp, lv, 0);
        const t = compile(bp, lv, 1, 0, 0);
        seen.add(`${v0}:${t.max[1].toFixed(2)}:${t.glow.length}:${Array.from(t.color.subarray(0, 64)).join('')}`);
      }
      expect(seen.size, id + ': stages must differ').toBeGreaterThanOrEqual(Math.ceil(bp.levels / 2));
    }
  });
});

describe('prop blueprints', () => {
  it('compile within the prop budget: lamps of the five Baustile, edict props, Andenken, site furniture', () => {
    for (const id of ANDENKEN_PROPS) expect(PROP_BLUEPRINTS[`andenken_${id}`], id).toBeDefined();
    for (const bp of Object.values(PROP_BLUEPRINTS)) for (let lv = 0; lv < bp.levels; lv++) for (const style of STYLES) {
      const t = compile(bp, lv, 1, 0, style, { w: bp.id === 'garland' ? 1 : bp.id === 'viaduct' ? 4 : 2, d: bp.id === 'viaduct' || bp.id === 'garland' ? 1 : 2, h: bp.id === 'skyline' ? 20 : 1.5 });
      expect(t.vertexCount, bp.id).toBeGreaterThan(0);
      expect(t.dropped, bp.id).toBe(0);
      expect(t.vertexCount, bp.id).toBeLessThanOrEqual(vertexBudget('prop', lv, 0));
    }
    const lamps = STYLES.map((s) => compile(PROP_BLUEPRINTS.lamp, 0, 1, 0, s));
    for (const l of lamps) { expect(l.glow.length).toBe(1); expect(l.vertexCount).toBeLessThanOrEqual(120); }
    expect(compile(PROP_BLUEPRINTS.lamp, 1, 1, 0, 0).vertexCount).toBeGreaterThan(lamps[0]!.vertexCount);
  });
});
