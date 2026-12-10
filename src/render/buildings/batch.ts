// Chunk batcher, pure part (ARCHITECTURE 14.4): merges blueprint templates with baked transforms into one growable
// vertex buffer per chunk. No three.js; the layer wraps a BatchBuffer into a BufferGeometry and re-creates GPU buffers
// only when `generation` changes (capacity growth), so placing and removing buildings does not allocate.
import type { MeshTemplate } from './procgen/mesh';
import { FLAG } from './procgen/mesh';

export interface BatchItem {
  tpl: MeshTemplate;
  x: number; y: number; z: number;      // world position of the template origin (footprint centre on the ground)
  rot: number;                          // quarter turns about +y
  slot: number;                         // row in the object state texture
  height: number;                       // object height (construction clip)
  accent: number;                       // 0xRRGGBB display colour for glow points that ask for "the accent"
  glow: boolean;                        // false: no glow sprites (under construction, unpowered)
  lamp?: boolean;                       // street lamp: its glow follows the lamp height (Sparflamme)
}
/** x, y, z, size, r, g, b (display 0..1), flags (1 lamp) */
export const GLOW_STRIDE = 8;

export class BatchBuffer {
  capV = 0; capI = 0; vertexCount = 0; indexCount = 0;
  /** Incremented whenever the arrays were re-allocated. */
  generation = 0;
  position = new Float32Array(0); normal = new Int8Array(0); uv = new Int16Array(0); color = new Uint8Array(0); mat = new Uint8Array(0);
  obj = new Uint16Array(0); index = new Uint32Array(0);
  /** Glow anchors of the merged objects (GLOW_STRIDE floats each), split by priority: [street, signature + landmark]. */
  glow: [number[], number[]] = [[], []];

  reserve(nv: number, ni: number): void {
    if (nv <= this.capV && ni <= this.capI) return;
    this.capV = Math.max(this.capV, Math.ceil(nv * 1.3 / 256) * 256);
    this.capI = Math.max(this.capI, Math.ceil(ni * 1.3 / 256) * 256);
    this.position = new Float32Array(this.capV * 3); this.normal = new Int8Array(this.capV * 4); this.uv = new Int16Array(this.capV * 2);
    this.color = new Uint8Array(this.capV * 4); this.mat = new Uint8Array(this.capV * 4); this.obj = new Uint16Array(this.capV * 2);
    this.index = new Uint32Array(this.capI);
    this.generation++;
  }
  /** Bytes held (CPU copy = what the GPU holds). */
  get bytes(): number { return this.capV * (12 + 4 + 4 + 4 + 4 + 4) + this.capI * 4; }
}

const COS = [1, 0, -1, 0], SIN = [0, 1, 0, -1];

/** Glow anchors of the items in world space, split by priority: [street, signature + landmark]. */
export function collectGlow(items: readonly BatchItem[]): [number[], number[]] {
  const out: [number[], number[]] = [[], []];
  for (const it of items) {
    if (!it.glow) continue;
    const r = ((it.rot % 4) + 4) % 4, c = COS[r]!, s = SIN[r]!;
    for (const g of it.tpl.glow) {
      const col = g.color < 0 ? it.accent : g.color, lin = g.color >= 0;
      const ch = (sh: number): number => { const f = ((col >> sh) & 255) / 255; return lin ? Math.pow(f, 1 / 2.2) : f; };
      out[g.prio > 0 ? 1 : 0].push(it.x + g.x * c - g.z * s, it.y + g.y, it.z + g.x * s + g.z * c, g.size * (g.prio > 1 ? 1.3 : 1), ch(16), ch(8), ch(0), it.lamp ? 1 : 0);
    }
  }
  return out;
}

/** Merges the items into `buf` (overwriting it). Returns the triangle count. */
export function mergeInto(buf: BatchBuffer, items: readonly BatchItem[]): number {
  let nv = 0, ni = 0;
  for (const it of items) { nv += it.tpl.vertexCount; ni += it.tpl.indexCount; }
  buf.reserve(nv, ni);
  buf.glow = collectGlow(items);
  let v0 = 0, i0 = 0;
  const P = buf.position, N = buf.normal, U = buf.uv, O = buf.obj;
  for (const it of items) {
    const t = it.tpl, n = t.vertexCount, r = ((it.rot % 4) + 4) % 4, c = COS[r]!, s = SIN[r]!;
    const hq = Math.max(1, Math.min(65535, Math.round(it.height * 256)));
    for (let i = 0; i < n; i++) {
      const x = t.position[i * 3]!, y = t.position[i * 3 + 1]!, z = t.position[i * 3 + 2]!, o = (v0 + i) * 3;
      P[o] = it.x + x * c - z * s; P[o + 1] = it.y + y; P[o + 2] = it.z + x * s + z * c;
      const nx = t.normal[i * 4]!, nz = t.normal[i * 4 + 2]!, q = (v0 + i) * 4;
      N[q] = nx * c - nz * s; N[q + 1] = t.normal[i * 4 + 1]!; N[q + 2] = nx * s + nz * c; N[q + 3] = 0;
      const u = t.uv[i * 2]!, w = t.uv[i * 2 + 1]!, e = (v0 + i) * 2;
      if (t.mat[i * 4 + 1]! & FLAG.spin) { U[e] = u * c - w * s; U[e + 1] = u * s + w * c; } else { U[e] = u; U[e + 1] = w; }
      O[e] = it.slot; O[e + 1] = hq;
    }
    buf.color.set(t.color.subarray(0, n * 4), v0 * 4);
    buf.mat.set(t.mat.subarray(0, n * 4), v0 * 4);
    const I = buf.index, m = t.indexCount;
    for (let i = 0; i < m; i++) I[i0 + i] = t.index[i]! + v0;
    v0 += n; i0 += m;
  }
  buf.vertexCount = nv; buf.indexCount = ni;
  return ni / 3;
}

/** Row allocator of the object state texture: stable slot per object key, freed slots are reused. */
export class SlotMap {
  private readonly map = new Map<string, number>();
  private readonly free: number[] = [];
  private next = 1;                      // slot 0 = "no object" (neutral state)
  constructor(readonly capacity: number) {}
  get(key: string): number {
    let s = this.map.get(key);
    if (s === undefined) {
      s = this.free.pop() ?? (this.next < this.capacity ? this.next++ : 0);
      if (s !== 0) this.map.set(key, s);
    }
    return s;
  }
  peek(key: string): number { return this.map.get(key) ?? 0; }
  /** Frees every slot whose key is not in `alive`. Returns the freed slots. */
  sweep(alive: ReadonlySet<string>): number[] {
    const out: number[] = [];
    for (const [k, s] of this.map) if (!alive.has(k)) { this.map.delete(k); this.free.push(s); out.push(s); }
    return out;
  }
  get used(): number { return this.map.size; }
  get highWater(): number { return this.next; }
  clear(): void { this.map.clear(); this.free.length = 0; this.next = 1; }
}
