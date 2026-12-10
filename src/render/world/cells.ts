// Per-cell data for the ground (ARCHITECTURE 14.3): packs uCellTex and the two private ground textures from plain arrays.
// Pure typed-array code; the facade feeds it from SimView and uploads the results.
import { MAP_H, MAP_W } from '../../core/constants';

const N = MAP_W * MAP_H;
const T_STREET = 2, T_WATER = 3;

export const CELL_FLAG = { street: 1, blass: 2, rubble: 4, waterEdge: 8, kerze: 16 } as const;

export interface CellInput {
  terrain: Uint8Array; district: Uint8Array;     // WorldGen
  rubble: Uint8Array;                            // 1 = rubble right now
  blass: Uint8Array;                             // 1 = Blassland
  kerzeDistricts: readonly boolean[];            // by district value (index + 1)
  height: Float32Array;                          // top height per cell, world units
  glow: Uint8Array;                              // 0..255: how much a building on this cell lights its surroundings
}

export class CellData {
  /** uCellTex: R terrain | district << 3, G top height / 16, B emissive spill, A flags. */
  readonly cell: Uint8Array;
  /** Private, nearest: R street neighbours (1 N, 2 E, 4 S, 8 W), G water neighbours (same bits; for water cells: land neighbours), B per-cell random, A height step to the south-east (unused bits 255). */
  readonly aux = new Uint8Array(N * 4);
  /** Private, linear: R contact darkening, G blurred building glow, B soft light pool, A overlay value. */
  readonly soft = new Uint8Array(N * 4);
  private readonly a = new Float32Array(N);
  private readonly b = new Float32Array(N);

  constructor(cell?: Uint8Array) { this.cell = cell ?? new Uint8Array(N * 4); }

  pack(inp: CellInput): void {
    const { terrain, district, rubble, blass, height, glow } = inp;
    const cell = this.cell, aux = this.aux;
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
      const i = y * MAP_W + x, o = i * 4;
      const t = terrain[i]! & 7, d = district[i]! & 15;
      const tn = y > 0 ? terrain[i - MAP_W]! : 0, ts = y < MAP_H - 1 ? terrain[i + MAP_W]! : 0;
      const tw = x > 0 ? terrain[i - 1]! : 0, te = x < MAP_W - 1 ? terrain[i + 1]! : 0;
      const street = (tn === T_STREET ? 1 : 0) | (te === T_STREET ? 2 : 0) | (ts === T_STREET ? 4 : 0) | (tw === T_STREET ? 8 : 0);
      const isWater = t === T_WATER;
      const other = (v: number): boolean => (isWater ? v !== T_WATER : v === T_WATER);
      // at the map border water continues outwards, land does not turn into shore
      const wn = y > 0 ? other(tn) : false, ws = y < MAP_H - 1 ? other(ts) : false, ww = x > 0 ? other(tw) : false, we = x < MAP_W - 1 ? other(te) : false;
      const water = (wn ? 1 : 0) | (we ? 2 : 0) | (ws ? 4 : 0) | (ww ? 8 : 0);
      let flags = 0;
      if (t === T_STREET) flags |= CELL_FLAG.street;
      if (blass[i]) flags |= CELL_FLAG.blass;
      if (rubble[i]) flags |= CELL_FLAG.rubble;
      if (!isWater && water !== 0) flags |= CELL_FLAG.waterEdge;
      if (inp.kerzeDistricts[d]) flags |= CELL_FLAG.kerze;
      cell[o] = t | (d << 3);
      cell[o + 1] = Math.min(255, Math.round((height[i]! / 16) * 255));
      cell[o + 2] = glow[i]!;
      cell[o + 3] = flags;
      aux[o] = street;
      aux[o + 1] = water;
      let h = (x * 374761393 + y * 668265263) | 0;
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      aux[o + 2] = (h ^ (h >>> 16)) & 255;
      aux[o + 3] = 255;
    }
    // contact darkening and glow: blurred masks
    const a = this.a, b = this.b, soft = this.soft;
    for (let i = 0; i < N; i++) a[i] = Math.min(1, height[i]! / 2.5);
    blur(a, b);
    for (let i = 0; i < N; i++) soft[i * 4] = Math.round(Math.min(1, a[i]!) * 255);
    for (let i = 0; i < N; i++) a[i] = glow[i]! / 255;
    blur(a, b); blur(a, b);
    for (let i = 0; i < N; i++) soft[i * 4 + 1] = Math.round(Math.min(1, a[i]! * 1.6) * 255);
  }

  setSoftLight(light: Uint8Array): void {
    const soft = this.soft;
    for (let i = 0; i < N; i++) soft[i * 4 + 2] = light[i]!;
  }

  /** Overlay scalar 0..255 per cell (0 = no data). */
  setOverlay(values: Uint8Array | null): void {
    const soft = this.soft;
    if (!values) { for (let i = 0; i < N; i++) soft[i * 4 + 3] = 0; return; }
    for (let i = 0; i < N; i++) soft[i * 4 + 3] = values[i]!;
  }
}

/** In-place 3x3 tent blur (separable 1-2-1), clamped at the border. */
export function blur(a: Float32Array, tmp: Float32Array): void {
  for (let y = 0; y < MAP_H; y++) {
    const row = y * MAP_W;
    for (let x = 0; x < MAP_W; x++) tmp[row + x] = (a[row + (x > 0 ? x - 1 : x)]! + a[row + x]! * 2 + a[row + (x < MAP_W - 1 ? x + 1 : x)]!) * 0.25;
  }
  for (let y = 0; y < MAP_H; y++) {
    const row = y * MAP_W, up = (y > 0 ? y - 1 : y) * MAP_W, dn = (y < MAP_H - 1 ? y + 1 : y) * MAP_W;
    for (let x = 0; x < MAP_W; x++) a[row + x] = (tmp[up + x]! + tmp[row + x]! * 2 + tmp[dn + x]!) * 0.25;
  }
}

/** Placement snapping order of 13.2 is in lod.ts; this is the bit mask of failing footprint cells the ground shader draws (up to 5 x 5). */
export function footprintMask(rect: { x: number; y: number; w: number; h: number }, cells: readonly { x: number; y: number; ok: boolean }[]): number {
  let mask = 0;
  for (const c of cells) {
    if (c.ok) continue;
    const lx = c.x - rect.x, ly = c.y - rect.y;
    if (lx < 0 || ly < 0 || lx >= 5 || ly >= 5) continue;
    mask |= 1 << (ly * 5 + lx);
  }
  return mask;
}
