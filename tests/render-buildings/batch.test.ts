// The chunk batcher (ARCHITECTURE 14.4): baked transforms, glow anchors, slot allocation and stable memory.
import { describe, expect, it } from 'vitest';
import { BatchBuffer, GLOW_STRIDE, SlotMap, collectGlow, mergeInto } from '../../src/render/buildings/batch';
import type { BatchItem } from '../../src/render/buildings/batch';
import { BUILDING_BLUEPRINTS } from '../../src/render/buildings/blueprints/buildings';
import { PROP_BLUEPRINTS } from '../../src/render/buildings/blueprints/props';
import { clearTemplateCache, designDims, template, templateCacheBytes } from '../../src/render/buildings/procgen/compile';
import { FLAG } from '../../src/render/buildings/procgen/mesh';

const tplOf = (id: keyof typeof BUILDING_BLUEPRINTS, lv: number, seed = 0, lod: 0 | 1 = 0) => { const bp = BUILDING_BLUEPRINTS[id]; return template(bp, lv, seed, lod, 0, designDims(bp, lv)); };
const item = (id: keyof typeof BUILDING_BLUEPRINTS, x: number, z: number, rot = 0, slot = 1): BatchItem => ({ tpl: tplOf(id, 1), x, y: 0, z, rot, slot, height: 2, accent: 0x45e0e8, glow: true });

describe('mergeInto', () => {
  it('concatenates templates, offsets indices and writes slot and height per vertex', () => {
    const a = item('wohnmodul', 10, 20, 0, 7), b = item('kantine', 30.5, 41, 0, 9), buf = new BatchBuffer();
    const tris = mergeInto(buf, [a, b]);
    expect(buf.vertexCount).toBe(a.tpl.vertexCount + b.tpl.vertexCount);
    expect(tris).toBe((a.tpl.indexCount + b.tpl.indexCount) / 3);
    expect(buf.position[0]).toBeCloseTo(a.tpl.position[0]! + 10, 5);
    expect(buf.position[2]).toBeCloseTo(a.tpl.position[2]! + 20, 5);
    const v = a.tpl.vertexCount;
    expect(buf.position[v * 3]).toBeCloseTo(b.tpl.position[0]! + 30.5, 5);
    expect(buf.obj[0]).toBe(7); expect(buf.obj[1]).toBe(512);
    expect(buf.obj[v * 2]).toBe(9);
    let min = Infinity, max = -1;
    for (let i = a.tpl.indexCount; i < buf.indexCount; i++) { min = Math.min(min, buf.index[i]!); max = Math.max(max, buf.index[i]!); }
    expect(min).toBeGreaterThanOrEqual(v);
    expect(max).toBeLessThan(buf.vertexCount);
  });
  it('bakes quarter turns into positions, normals and spin offsets', () => {
    const t = tplOf('windfaenger', 1), buf = new BatchBuffer();
    mergeInto(buf, [{ tpl: t, x: 0, y: 0, z: 0, rot: 1, slot: 1, height: 1, accent: 0, glow: false }]);
    let spinning = 0;
    for (let i = 0; i < t.vertexCount; i++) {
      expect(buf.position[i * 3]).toBeCloseTo(-t.position[i * 3 + 2]!, 5);
      expect(buf.position[i * 3 + 2]).toBeCloseTo(t.position[i * 3]!, 5);
      expect(buf.normal[i * 4]).toBe(-t.normal[i * 4 + 2]! || 0);
      if (t.mat[i * 4 + 1]! & FLAG.spin) { spinning++; expect(buf.uv[i * 2]).toBe(-t.uv[i * 2 + 1]! || 0); expect(buf.uv[i * 2 + 1]).toBe(t.uv[i * 2]!); }
      else expect(buf.uv[i * 2]).toBe(t.uv[i * 2]!);
    }
    expect(spinning).toBeGreaterThan(0);
    // a rectangular footprint turns with the rotation
    const k = tplOf('kantine', 1), b2 = new BatchBuffer();
    mergeInto(b2, [{ tpl: k, x: 0, y: 0, z: 0, rot: 1, slot: 1, height: 1, accent: 0, glow: false }]);
    let maxX = 0, maxZ = 0;
    for (let i = 0; i < k.vertexCount; i++) { maxX = Math.max(maxX, Math.abs(b2.position[i * 3]!)); maxZ = Math.max(maxZ, Math.abs(b2.position[i * 3 + 2]!)); }
    expect(maxX).toBeLessThanOrEqual(1.5 + 1e-3);
    expect(maxZ).toBeLessThanOrEqual(1 + 1e-3);
  });
  it('collects glow anchors in world space, with the accent where the blueprint asks for it', () => {
    const lamp: BatchItem = { tpl: template(PROP_BLUEPRINTS.lamp, 0, 0, 0, 0, { w: 1, d: 1, h: 1 }), x: 5, y: 0, z: 6, rot: 2, slot: 3, height: 1, accent: 0xff0000, glow: true, lamp: true };
    const [street, sig] = collectGlow([lamp]);
    expect(street.length).toBe(GLOW_STRIDE);
    expect(sig.length).toBe(0);
    expect(street[0]).toBeCloseTo(5, 1); expect(street[2]).toBeCloseTo(6, 1); expect(street[1]).toBeGreaterThan(1);
    expect(street.slice(4, 8)).toEqual([1, 0, 0, 1]);
    expect(collectGlow([{ ...lamp, glow: false }])[0].length).toBe(0);
    const beacon = collectGlow([{ ...item('leuchtfeuer', 0, 0), tpl: tplOf('leuchtfeuer', 3) }]);
    expect(beacon[1].length).toBeGreaterThan(0);
  });
});

describe('memory', () => {
  it('200 place / remove cycles neither re-allocate the chunk buffer nor leak slots', () => {
    const base: BatchItem[] = [];
    const ids = ['wohnmodul', 'kantine', 'werkstatt', 'lichtmast', 'depot', 'archiv'] as const;
    for (let i = 0; i < 40; i++) base.push(item(ids[i % ids.length]!, (i % 8) * 2 + 1, Math.floor(i / 8) * 3 + 1, i % 4, i + 1));
    const buf = new BatchBuffer(), slots = new SlotMap(8192);
    for (let i = 0; i < 40; i++) slots.get('b' + i);
    mergeInto(buf, [...base, item('wohnturm', 14, 14, 0, 99)]);
    const gen = buf.generation, bytes = buf.bytes, high = slots.highWater;
    for (let cycle = 0; cycle < 200; cycle++) {
      const key = 'n' + cycle, slot = slots.get(key);
      mergeInto(buf, [...base, { ...item(ids[cycle % ids.length]!, 14, 14, cycle % 4, slot) }]);
      slots.sweep(new Set(Array.from({ length: 40 }, (_, i) => 'b' + i)));
      mergeInto(buf, base);
    }
    expect(buf.generation).toBe(gen);
    expect(buf.bytes).toBe(bytes);
    expect(slots.highWater).toBe(high + 1);
    expect(slots.used).toBe(40);
  });
  it('grows geometrically and reports what it holds', () => {
    const buf = new BatchBuffer();
    mergeInto(buf, [item('wohnmodul', 0, 0)]);
    const g1 = buf.generation;
    mergeInto(buf, [item('wohnmodul', 0, 0), item('wohnmodul', 2, 0)]);
    expect(buf.generation).toBeGreaterThan(g1);
    expect(buf.capV).toBeGreaterThanOrEqual(buf.vertexCount);
    expect(buf.bytes).toBe(buf.capV * 32 + buf.capI * 4);
    mergeInto(buf, []);
    expect(buf.indexCount).toBe(0);
  });
  it('slot 0 is the neutral object and an exhausted map falls back to it', () => {
    const s = new SlotMap(3);
    expect([s.get('a'), s.get('b'), s.get('c'), s.get('a')]).toEqual([1, 2, 0, 1]);
    expect(s.sweep(new Set(['b']))).toEqual([1]);
    expect(s.get('d')).toBe(1);
    expect(s.peek('zzz')).toBe(0);
  });
  it('the template cache is bounded', () => {
    clearTemplateCache();
    for (const id of Object.keys(BUILDING_BLUEPRINTS) as (keyof typeof BUILDING_BLUEPRINTS)[]) for (let seed = 0; seed < 4; seed++) for (const style of [0, 1, 2, 3, 4]) {
      const bp = BUILDING_BLUEPRINTS[id];
      for (let lv = 1; lv <= bp.levels; lv++) template(bp, lv, seed, 0, style, designDims(bp, lv));
    }
    expect(templateCacheBytes()).toBeLessThanOrEqual(14 * 1024 * 1024);
    expect(templateCacheBytes()).toBeGreaterThan(0);
    const a = tplOf('depot', 1), b = tplOf('depot', 1);
    expect(a).toBe(b);
    clearTemplateCache();
    expect(templateCacheBytes()).toBe(0);
  });
});
