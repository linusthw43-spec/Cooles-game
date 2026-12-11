// Displayed light field (ARCHITECTURE 14.3). The sim's field changes in whole steps; what is drawn eases towards it with
// a per-cell delay proportional to the distance from the source that caused the change, so that new light rolls out as a
// wave (about 12 cells per second) with a ring pulse riding on its front. Pure typed-array code.
import { CHUNK, MAP_H, MAP_W } from '../../core/constants';

const N = MAP_W * MAP_H;
export const WAVE_SPEED = 12;            // cells per second
const MAX_DELAY = 4;                     // seconds
const EASE_RATE = 5.5;                   // 1 / s
const PULSE_DECAY = 2.4;                 // 1 / s

export class LightField {
  /** RGBA8 image of uLightTex: R eased level / 3, G eased explored, B network depth / 32, A reveal pulse. */
  readonly data: Uint8Array;
  /** Blurred eased light 0..255 (the soft pool the ground draws). */
  readonly soft = new Uint8Array(N);
  readonly level = new Float32Array(N);        // shown, 0..3
  readonly seen = new Float32Array(N);         // shown, 0..1
  private readonly targetLevel = new Uint8Array(N);
  private readonly targetSeen = new Uint8Array(N);
  private readonly delay = new Float32Array(N);
  private readonly pulse = new Float32Array(N);
  private readonly depth = new Uint8Array(N);
  private readonly tmp = new Float32Array(N);
  private readonly blurred = new Float32Array(N);
  private active = false;
  private speed = WAVE_SPEED;
  /** Per chunk: number of cells whose shown light is still (nearly) dark. The fog sheets only cover those chunks. */
  readonly darkPerChunk = new Uint16Array((MAP_W / CHUNK) * (MAP_H / CHUNK));
  darkVersion = 0;

  constructor(data?: Uint8Array) { this.data = data ?? new Uint8Array(N * 4); }

  get busy(): boolean { return this.active; }

  /**
   * Takes over a new sim field. `origin` (cell coordinates) starts a wave there; without it changed cells ease at once.
   * `instant` skips all easing (rebuild, load).
   */
  sync(level: ArrayLike<number>, explored: ArrayLike<number>, origin: { x: number; y: number } | null, instant: boolean): void {
    const tl = this.targetLevel, ts = this.targetSeen;
    for (let i = 0; i < N; i++) {
      const l = level[i]!, s = explored[i]! ? 1 : 0;
      if (l === tl[i] && s === ts[i]) continue;
      const rising = l > tl[i]! || s > ts[i]!;
      tl[i] = l; ts[i] = s;
      if (instant) continue;
      if (origin && rising) {
        const dx = (i % MAP_W) + 0.5 - origin.x, dy = Math.floor(i / MAP_W) + 0.5 - origin.y;
        this.delay[i] = Math.min(MAX_DELAY, Math.sqrt(dx * dx + dy * dy) / this.speed) + 1e-4;
      }
    }
    if (instant) {
      for (let i = 0; i < N; i++) { this.level[i] = tl[i]!; this.seen[i] = ts[i]!; this.delay[i] = 0; this.pulse[i] = 0; }
      this.write();
      this.active = false;
    } else this.active = true;
  }

  /** Replays the reveal from an origin: everything dark, then the wave (prologue ignition). */
  replay(origin: { x: number; y: number }, speed: number): void {
    for (let i = 0; i < N; i++) {
      this.level[i] = 0; this.pulse[i] = 0;
      this.seen[i] = 0;
      const dx = (i % MAP_W) + 0.5 - origin.x, dy = Math.floor(i / MAP_W) + 0.5 - origin.y;
      this.delay[i] = this.targetLevel[i]! > 0 || this.targetSeen[i]! > 0 ? Math.sqrt(dx * dx + dy * dy) / speed + 1e-4 : 0;
    }
    this.active = true;
    this.write();
  }

  /** Network depth per cell (255 = none). */
  setDepth(depth: Uint8Array): void {
    this.depth.set(depth);
    const d = this.data;
    for (let i = 0; i < N; i++) d[i * 4 + 2] = depth[i]!;
  }

  /** Advances the easing. Returns true when the image changed (upload needed). */
  step(dtSec: number): boolean {
    if (!this.active) return false;
    const k = 1 - Math.exp(-dtSec * EASE_RATE);
    const pd = Math.exp(-dtSec * PULSE_DECAY);
    const tl = this.targetLevel, ts = this.targetSeen, lv = this.level, sn = this.seen, dl = this.delay, pu = this.pulse;
    let pending = 0;
    for (let i = 0; i < N; i++) {
      let p = pu[i]!;
      if (p > 0) { p *= pd; if (p < 0.01) p = 0; pu[i] = p; if (p > 0) pending++; }
      const d = dl[i]!;
      if (d > 0) {
        const nd = d - dtSec;
        if (nd > 0) { dl[i] = nd; pending++; continue; }
        dl[i] = 0;
        pu[i] = 1;                                                   // the wave front arrives: ring pulse
        pending++;
      }
      const l = lv[i]!, t = tl[i]!;
      if (l !== t) {
        const n = l + (t - l) * k;
        if (Math.abs(n - t) < 0.01) lv[i] = t; else { lv[i] = n; pending++; }
      }
      const s = sn[i]!, u = ts[i]!;
      if (s !== u) {
        const n = s + (u - s) * k;
        if (Math.abs(n - u) < 0.01) sn[i] = u; else { sn[i] = n; pending++; }
      }
    }
    this.write();
    this.active = pending > 0;
    return true;
  }

  private write(): void {
    const d = this.data, lv = this.level, sn = this.seen, pu = this.pulse;
    for (let i = 0; i < N; i++) {
      const o = i * 4;
      d[o] = Math.round(lv[i]! * 85);
      d[o + 1] = Math.round(sn[i]! * 255);
      d[o + 3] = Math.round(pu[i]! * 255);
    }
    // soft pool: the eased level, blurred three times (sigma about 1.4 cells)
    const tmp = this.tmp, soft = this.soft, blurred = this.blurred;
    blurred.set(lv);
    for (let pass = 0; pass < 3; pass++) {
      for (let y = 0; y < MAP_H; y++) {
        const row = y * MAP_W;
        for (let x = 0; x < MAP_W; x++) tmp[row + x] = (blurred[row + (x > 0 ? x - 1 : x)]! + blurred[row + x]! * 2 + blurred[row + (x < MAP_W - 1 ? x + 1 : x)]!) * 0.25;
      }
      for (let y = 0; y < MAP_H; y++) {
        const row = y * MAP_W, up = (y > 0 ? y - 1 : y) * MAP_W, dn = (y < MAP_H - 1 ? y + 1 : y) * MAP_W;
        for (let x = 0; x < MAP_W; x++) blurred[row + x] = (tmp[up + x]! + tmp[row + x]! * 2 + tmp[dn + x]!) * 0.25;
      }
    }
    const dark = this.darkPerChunk;
    const beforeLo = this.darkBits(0), beforeHi = this.darkBits(32);
    dark.fill(0);
    const cw = MAP_W / CHUNK;
    for (let y = 0; y < MAP_H; y++) {
      const row = y * MAP_W;
      const crow = Math.floor(y / CHUNK) * cw;
      for (let x = 0; x < MAP_W; x++) {
        soft[row + x] = Math.round(blurred[row + x]! * 85);
        if (lv[row + x]! < 1.3) dark[crow + Math.floor(x / CHUNK)]! += 1;
      }
    }
    if (this.darkBits(0) !== beforeLo || this.darkBits(32) !== beforeHi) this.darkVersion++;
  }

  /** Bit set of 32 chunks from `from` that still hold unlit cells (changes rarely; drives the fog index buffer). No allocation. */
  private darkBits(from: number): number {
    let bits = 0;
    const dark = this.darkPerChunk;
    for (let i = 0; i < 32; i++) if (dark[from + i]! > 0) bits |= 1 << i;
    return bits;
  }
}
