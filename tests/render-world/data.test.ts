// The two data textures as pure typed-array code (ARCHITECTURE 14.2, 14.3): displayed light field and cell packing.
import { describe, expect, it } from 'vitest';
import { CELL_FLAG, CellData, blur } from '../../src/render/world/cells';
import { LightField, WAVE_SPEED } from '../../src/render/world/lightField';
import { DETAIL_LAYERS, DETAIL_SIZE, NOISE_SIZE, detailPixels, noisePixels, valueNoise } from '../../src/render/world/textures';

const N = 128 * 128;
const at = (x: number, y: number): number => y * 128 + x;

function field(cx: number, cy: number, r: number): { level: Uint8Array; explored: Uint8Array } {
  const level = new Uint8Array(N), explored = new Uint8Array(N);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) {
    const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
    if (d <= r) { level[at(x, y)] = d <= r - 2 ? 2 : 1; explored[at(x, y)] = 1; }
  }
  return { level, explored };
}

describe('LightField', () => {
  it('an instant sync writes R = level / 3, G = explored and needs no stepping', () => {
    const lf = new LightField();
    const f = field(64, 64, 6);
    lf.sync(f.level, f.explored, null, true);
    expect(lf.busy).toBe(false);
    expect(lf.data[at(64, 64) * 4]).toBe(170);
    expect(lf.data[at(64, 64) * 4 + 1]).toBe(255);
    expect(lf.data[at(69, 64) * 4]).toBe(85);
    expect(lf.data[at(90, 64) * 4]).toBe(0);
    expect(lf.data[at(90, 64) * 4 + 1]).toBe(0);
    expect(lf.step(0.1)).toBe(false);
  });

  it('new light rolls out from its source as a wave of about 12 cells per second with a ring pulse on the front', () => {
    const lf = new LightField();
    lf.sync(new Uint8Array(N), new Uint8Array(N), null, true);
    const f = field(64.5, 64.5, 10);
    lf.sync(f.level, f.explored, { x: 64.5, y: 64.5 }, false);
    expect(lf.busy).toBe(true);
    const near = at(65, 64), far = at(73, 64);                           // 1 and 9 cells from the origin
    for (let t = 0; t < 0.3; t += 1 / 60) lf.step(1 / 60);
    expect(lf.level[near]).toBeGreaterThan(0.8);
    expect(lf.level[far]).toBe(0);                                        // the front has not arrived: 9 cells need 0.75 s
    expect(lf.data[far * 4 + 3]).toBe(0);
    for (let t = 0.3; t < 9 / WAVE_SPEED + 0.05; t += 1 / 60) lf.step(1 / 60);
    expect(lf.data[far * 4 + 3]).toBeGreaterThan(150);                    // ring pulse rides on the front
    expect(lf.data[near * 4 + 3]).toBeLessThan(80);                       // and has already faded behind it
    for (let t = 0; t < 3; t += 1 / 30) lf.step(1 / 30);
    expect(lf.level[far]).toBe(1);
    expect(lf.seen[far]).toBe(1);
    expect(lf.data[far * 4 + 3]).toBe(0);
    expect(lf.busy).toBe(false);
  });

  it('light that goes out fades without a wave, and what was explored stays', () => {
    const lf = new LightField();
    const f = field(40, 40, 5);
    lf.sync(f.level, f.explored, null, true);
    lf.sync(new Uint8Array(N), f.explored, { x: 40, y: 40 }, false);
    lf.step(0.05);
    expect(lf.level[at(44, 40)]).toBeLessThan(1);
    expect(lf.data[at(44, 40) * 4 + 3]).toBe(0);
    for (let i = 0; i < 80; i++) lf.step(0.05);
    expect(lf.level[at(40, 40)]).toBe(0);
    expect(lf.data[at(40, 40) * 4 + 1]).toBe(255);
    expect(lf.busy).toBe(false);
  });

  it('replay darkens everything and reveals it again from the origin (prologue ignition)', () => {
    const lf = new LightField();
    const f = field(64, 64, 8);
    lf.sync(f.level, f.explored, null, true);
    lf.replay({ x: 64, y: 64 }, 5);
    expect(lf.data[at(64, 64) * 4]).toBe(0);
    expect(lf.data[at(64, 64) * 4 + 1]).toBe(0);
    for (let i = 0; i < 200; i++) lf.step(1 / 30);
    expect(lf.data[at(64, 64) * 4]).toBe(170);
    expect(lf.busy).toBe(false);
  });

  it('keeps the soft pool, the network depth and the dark-chunk count that drives the fog index buffer', () => {
    const lf = new LightField();
    const level = new Uint8Array(N).fill(2), explored = new Uint8Array(N).fill(1);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) level[at(x, y)] = 0;   // chunk 0 stays dark
    lf.sync(level, explored, null, true);
    expect(lf.darkPerChunk[0]).toBe(256);
    expect(lf.darkPerChunk[1]).toBe(0);
    expect(lf.darkPerChunk[63]).toBe(0);
    expect(lf.soft[at(64, 64)]).toBe(170);
    expect(lf.soft[at(16, 8)]).toBeGreaterThan(40);                        // the pool edge is soft
    expect(lf.soft[at(16, 8)]).toBeLessThan(170);
    const v = lf.darkVersion;
    level.fill(2);
    lf.sync(level, explored, null, true);
    expect(lf.darkPerChunk[0]).toBe(0);
    expect(lf.darkVersion).toBe(v + 1);
    const depth = new Uint8Array(N).fill(255);
    depth[at(3, 3)] = 16;
    lf.setDepth(depth);
    expect(lf.data[at(3, 3) * 4 + 2]).toBe(16);
  });
});

describe('CellData', () => {
  const input = (): { terrain: Uint8Array; district: Uint8Array; rubble: Uint8Array; blass: Uint8Array; kerzeDistricts: boolean[]; height: Float32Array; glow: Uint8Array } => ({
    terrain: new Uint8Array(N).fill(1), district: new Uint8Array(N).fill(1), rubble: new Uint8Array(N), blass: new Uint8Array(N),
    kerzeDistricts: [false, false, true], height: new Float32Array(N), glow: new Uint8Array(N),
  });

  it('packs uCellTex as documented: R terrain + district, G height / 16, B spill, A flags', () => {
    const inp = input();
    inp.terrain[at(10, 10)] = 2; inp.terrain[at(11, 10)] = 2; inp.terrain[at(20, 20)] = 3;
    inp.district[at(5, 5)] = 2;
    inp.rubble[at(6, 6)] = 1; inp.blass[at(7, 7)] = 1;
    inp.height[at(8, 8)] = 8; inp.height[at(9, 9)] = 40; inp.glow[at(8, 8)] = 200;
    const c = new CellData();
    c.pack(inp);
    const px = (x: number, y: number): number[] => Array.from(c.cell.subarray(at(x, y) * 4, at(x, y) * 4 + 4));
    expect(px(10, 10)).toEqual([2 | (1 << 3), 0, 0, CELL_FLAG.street]);
    expect(px(5, 5)).toEqual([1 | (2 << 3), 0, 0, CELL_FLAG.kerze]);
    expect(px(6, 6)[3]).toBe(CELL_FLAG.rubble);
    expect(px(7, 7)[3]).toBe(CELL_FLAG.blass);
    expect(px(8, 8).slice(1, 3)).toEqual([128, 200]);
    expect(px(9, 9)[1]).toBe(255);                                        // clamped at 16 world units
    expect(px(20, 20)[0] & 7).toBe(3);
    expect(px(19, 20)[3]).toBe(CELL_FLAG.waterEdge);
    expect(px(20, 20)[3]).toBe(0);                                         // water itself is not a quay
    // street neighbour bits: 1 N, 2 E, 4 S, 8 W
    expect(c.aux[at(10, 10) * 4]).toBe(2);
    expect(c.aux[at(11, 10) * 4]).toBe(8);
    expect(c.aux[at(10, 9) * 4]).toBe(4);
  });

  it('contact darkening hugs buildings and the warm light gathers at buildings and light sources', () => {
    const inp = input();
    for (let y = 30; y < 33; y++) for (let x = 30; x < 33; x++) { inp.height[at(x, y)] = 5; inp.glow[at(x, y)] = 170; }
    const c = new CellData();
    c.pack({ ...inp, sources: [{ x: 80.5, y: 80.5, radius: 3, strength: 1 }, { x: 100.5, y: 80.5, radius: 3, strength: 0.45 }] });
    const soft = (x: number, y: number, ch: number): number => c.soft[at(x, y) * 4 + ch]!;
    expect(soft(31, 31, 0)).toBe(255);
    expect(soft(33, 31, 0)).toBeGreaterThan(60);
    expect(soft(33, 31, 0)).toBeLessThan(soft(32, 31, 0));
    expect(soft(36, 31, 0)).toBe(0);
    expect(soft(33, 31, 1)).toBeGreaterThan(20);
    expect(soft(80, 80, 1)).toBeGreaterThan(180);
    expect(soft(83, 80, 1)).toBeLessThan(soft(81, 80, 1));
    expect(soft(100, 80, 1)).toBeLessThan(soft(80, 80, 1) * 0.6);          // a dimmed source glows less
    expect(soft(90, 60, 1)).toBe(0);
  });

  it('keeps the light pool and the overlay in their own channels', () => {
    const c = new CellData();
    c.pack(input());
    const light = new Uint8Array(N).fill(99), ov = new Uint8Array(N).fill(7);
    c.setSoftLight(light);
    c.setOverlay(ov);
    expect(Array.from(c.soft.subarray(0, 4))).toEqual([0, 0, 99, 7]);
    c.setOverlay(null);
    expect(c.soft[3]).toBe(0);
    expect(c.soft[2]).toBe(99);
  });

  it('blur preserves the sum away from the border', () => {
    const a = new Float32Array(N), tmp = new Float32Array(N);
    a[at(50, 50)] = 16;
    blur(a, tmp);
    let sum = 0;
    for (let i = 0; i < N; i++) sum += a[i]!;
    expect(sum).toBeCloseTo(16, 5);
    expect(a[at(50, 50)]).toBeCloseTo(4, 5);
    expect(a[at(51, 51)]).toBeCloseTo(1, 5);
  });
});

describe('procedural textures', () => {
  it('value noise is deterministic, tileable and inside 0..1', () => {
    const a = valueNoise(64, 8, 5), b = valueNoise(64, 8, 5), c = valueNoise(64, 8, 6);
    expect(Array.from(a)).toEqual(Array.from(b));
    expect(Array.from(a)).not.toEqual(Array.from(c));
    let min = 1, max = 0, seam = 0;
    for (let i = 0; i < a.length; i++) { min = Math.min(min, a[i]!); max = Math.max(max, a[i]!); }
    for (let y = 0; y < 64; y++) seam = Math.max(seam, Math.abs(a[y * 64]! - a[y * 64 + 63]!));
    expect(min).toBeGreaterThanOrEqual(0);
    expect(max).toBeLessThanOrEqual(1);
    expect(seam).toBeLessThan(0.2);                                        // wraps without a visible edge
  });
  it('has the documented sizes (RGBA8, no binary assets)', () => {
    expect(noisePixels()).toHaveLength(NOISE_SIZE * NOISE_SIZE * 4);
    const d = detailPixels();
    expect(d).toHaveLength(DETAIL_SIZE * DETAIL_SIZE * 4 * DETAIL_LAYERS);
    const mean = (layer: number): number => { let s = 0; const o = layer * DETAIL_SIZE * DETAIL_SIZE * 4; for (let i = 0; i < DETAIL_SIZE * DETAIL_SIZE; i++) s += d[o + i * 4 + 1]!; return s / (DETAIL_SIZE * DETAIL_SIZE); };
    for (let l = 0; l < DETAIL_LAYERS; l++) { expect(mean(l)).toBeGreaterThan(70); expect(mean(l)).toBeLessThan(160); }   // a modulation around neutral 128
  });
});
