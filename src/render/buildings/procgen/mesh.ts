// Procedural geometry kit, part 1 (ARCHITECTURE 14.4): the mesh builder and its primitives. Pure TypeScript, no three.js,
// runs in node. Everything is emitted into growable typed arrays in the vertex layout the batcher uploads unchanged:
//   position  Float32 x3   local space (origin = footprint centre on the ground, x east, z south, y up)
//   normal    Int8 x4      normalised normal, w unused
//   uv        Int16 x2     1/256 units. Wall faces: window cells (integer counts per face). Other faces: metres.
//                          Spinning parts: horizontal offset from the pivot (the pivot itself is in `position`)
//   color     Uint8 x4     rgb = linear albedo or emissive colour, a = material parameter (window style, strength * 32)
//   mat       Uint8 x4     mode, flags, spin speed (128 = 0, 16 steps = 1 rad/s), animation
// Winding is counter-clockwise seen from outside. Boxes have no bottom face: nothing in this game is seen from below.

export const MODE = { plain: 0, wall: 1, emit: 2, accent: 3, glass: 4, leaf: 5, roof: 6, water: 7 } as const;
export const FLAG = { spin: 1, lamp: 2 } as const;
/** Animation of emissive faces (modes emit and accent), evaluated in the fragment shader. */
export const ANIM = { steady: 0, pulse: 1, blink: 2, chase: 3, level: 4, flicker: 5, spectrum: 6, sweep: 7, breathe: 8, twinkle: 9, night: 10 } as const;

/** Window cell size (width, height in world units) per window style; the shader draws one window per cell. */
export const WINDOW_CELL: readonly (readonly [number, number])[] = [
  [0.5, 0.55],    // 0 square punched windows
  [0.34, 0.9],    // 1 tall slits
  [1.0, 0.6],     // 2 ribbon bands
  [0.28, 0.42],   // 3 ribbed glass (industrial grid)
  [0.6, 0.6],     // 4 portholes
  [0.6, 0.9],     // 5 arched
  [0.8, 0.6],     // 6 paired
  [0.5, 0.48],    // 7 honeycomb
];

export interface Mat { readonly c: number; readonly m: number; readonly p: number; readonly a: number }

export function mat(c: number, m: number = MODE.plain, p = 0, a: number = ANIM.steady): Mat { return { c, m, p, a }; }
/** sRGB display colour (palette tokens) -> linear, as 0xRRGGBB. Emissive colours are authored as display colours. */
export function lin(hex: number): number {
  const f = (v: number): number => { const c = v / 255; return Math.round((c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)) * 255); };
  return (f((hex >> 16) & 255) << 16) | (f((hex >> 8) & 255) << 8) | f(hex & 255);
}
/** Scales an albedo (variation between neighbours); clamps per channel. */
export function shade(hex: number, k: number): number {
  const f = (v: number): number => Math.max(0, Math.min(255, Math.round(v * k)));
  return (f((hex >> 16) & 255) << 16) | (f((hex >> 8) & 255) << 8) | f(hex & 255);
}
export function mixHex(a: number, b: number, t: number): number {
  const f = (s: number): number => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
  return (f(16) << 16) | (f(8) << 8) | f(0);
}

/** A glow sprite anchor: colour < 0 means "the object's accent colour". prio 0 = street level, 1 = signature (kept at LOD1), 2 = landmark. */
export interface GlowPoint { x: number; y: number; z: number; size: number; color: number; prio: number }

export interface MeshTemplate {
  vertexCount: number; indexCount: number;
  position: Float32Array; normal: Int8Array; uv: Int16Array; color: Uint8Array; mat: Uint8Array;
  index: Uint32Array;
  min: [number, number, number]; max: [number, number, number];
  glow: GlowPoint[];
  /** Parts skipped because the vertex budget was exhausted (0 for every shipped LOD0 template; test-asserted). */
  dropped: number;
}

const TAU = Math.PI * 2;

export class MeshBuilder {
  private pos = new Float32Array(3 * 256);
  private nrm = new Int8Array(4 * 256);
  private uvs = new Int16Array(2 * 256);
  private col = new Uint8Array(4 * 256);
  private mt = new Uint8Array(4 * 256);
  private idx = new Uint32Array(1024);
  private nv = 0;
  private ni = 0;
  private cap = 256;
  private m: number[] = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];   // row-major 3x3 + translation (x, y, z at 9..11)
  private stack: number[][] = [];
  private flip = false;
  private cur: Mat = mat(0x808080);
  private flags = 0;
  private spinSpeed = 128;
  private pivot: [number, number, number] | null = null;
  private enabled = true;
  readonly glowPoints: GlowPoint[] = [];
  dropped = 0;
  /** 0 = full detail, 1 = massing. */
  readonly lod: 0 | 1;
  private readonly budget: number;

  constructor(lod: 0 | 1, budget: number) { this.lod = lod; this.budget = budget; }

  // ---- state
  get vertexCount(): number { return this.nv; }
  /** Geometry outside `only()` blocks is suppressed while `gate` is set (hero-only compilation for tenants of preserved ruins). */
  setGate(on: boolean): void { this.enabled = !on; }
  only(fn: () => void): void { const e = this.enabled; this.enabled = true; fn(); this.enabled = e; }
  /** Runs fn at LOD0 only. */
  dt(fn: () => void): void { if (this.lod === 0) fn(); }
  /** True if `cost` more vertices fit; counts the part as dropped otherwise. */
  protected fit(cost: number): boolean {
    if (!this.enabled) return false;
    if (this.nv + cost > this.budget) { this.dropped++; return false; }
    return true;
  }
  /** Segment count after LOD reduction. */
  protected seg(n: number): number { return this.lod === 1 ? Math.max(4, Math.min(6, Math.round(n / 2))) : n; }

  push(): void { this.stack.push(this.m.slice()); }
  pop(): void { const m = this.stack.pop(); if (m) { this.m = m; this.flip = det(m) < 0; } }
  private mul(a: number[], t: [number, number, number]): void {
    const m = this.m;
    const r = [
      m[0]! * a[0]! + m[1]! * a[3]! + m[2]! * a[6]!, m[0]! * a[1]! + m[1]! * a[4]! + m[2]! * a[7]!, m[0]! * a[2]! + m[1]! * a[5]! + m[2]! * a[8]!,
      m[3]! * a[0]! + m[4]! * a[3]! + m[5]! * a[6]!, m[3]! * a[1]! + m[4]! * a[4]! + m[5]! * a[7]!, m[3]! * a[2]! + m[4]! * a[5]! + m[5]! * a[8]!,
      m[6]! * a[0]! + m[7]! * a[3]! + m[8]! * a[6]!, m[6]! * a[1]! + m[7]! * a[4]! + m[8]! * a[7]!, m[6]! * a[2]! + m[7]! * a[5]! + m[8]! * a[8]!,
      m[0]! * t[0] + m[1]! * t[1] + m[2]! * t[2] + m[9]!, m[3]! * t[0] + m[4]! * t[1] + m[5]! * t[2] + m[10]!, m[6]! * t[0] + m[7]! * t[1] + m[8]! * t[2] + m[11]!,
    ];
    this.m = r;
    this.flip = det(r) < 0;
  }
  move(x: number, y: number, z: number): this { this.mul([1, 0, 0, 0, 1, 0, 0, 0, 1], [x, y, z]); return this; }
  /** Rotation about the vertical axis; positive angles turn +x towards +z. */
  turn(a: number): this { const c = Math.cos(a), s = Math.sin(a); this.mul([c, 0, -s, 0, 1, 0, s, 0, c], [0, 0, 0]); return this; }
  scale(sx: number, sy: number, sz: number): this { this.mul([sx, 0, 0, 0, sy, 0, 0, 0, sz], [0, 0, 0]); return this; }
  /** Lean: x and z shift by kx, kz per unit of height (ruin modifier). */
  lean(kx: number, kz: number): this { this.mul([1, kx, 0, 0, 1, 0, 0, kz, 1], [0, 0, 0]); return this; }
  /** Tilt about the x axis (towards +z) or z axis. */
  tiltX(a: number): this { const c = Math.cos(a), s = Math.sin(a); this.mul([1, 0, 0, 0, c, -s, 0, s, c], [0, 0, 0]); return this; }
  tiltZ(a: number): this { const c = Math.cos(a), s = Math.sin(a); this.mul([c, -s, 0, s, c, 0, 0, 0, 1], [0, 0, 0]); return this; }
  at(x: number, y: number, z: number, fn: () => void): void { this.push(); this.move(x, y, z); fn(); this.pop(); }
  rot(a: number, fn: () => void): void { this.push(); this.turn(a); fn(); this.pop(); }
  mirrorX(fn: () => void): void { fn(); this.push(); this.scale(-1, 1, 1); fn(); this.pop(); }
  mirrorZ(fn: () => void): void { fn(); this.push(); this.scale(1, 1, -1); fn(); this.pop(); }
  /** n copies around the vertical axis; fn receives the copy index. */
  ringOf(n: number, fn: (i: number) => void, phase = 0): void {
    for (let i = 0; i < n; i++) { this.push(); this.turn(phase + (i / n) * TAU); fn(i); this.pop(); }
  }
  /** nx x nz copies centred on the origin with pitch (px, pz). */
  grid(nx: number, nz: number, px: number, pz: number, fn: (i: number, j: number) => void): void {
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) this.at((i - (nx - 1) / 2) * px, 0, (j - (nz - 1) / 2) * pz, () => fn(i, j));
  }
  /** n copies stacked upwards with pitch dy. */
  stack_(n: number, dy: number, fn: (i: number) => void): void { for (let i = 0; i < n; i++) this.at(0, i * dy, 0, () => fn(i)); }
  /**
   * Everything emitted inside spins about the vertical axis through (x, y, z): the pivot goes into `position`,
   * the horizontal offset into `uv` (so spinning parts cannot carry windows). speed in rad/s, |speed| <= 7.9.
   */
  spin(x: number, y: number, z: number, speed: number, fn: () => void): void {
    this.push(); this.move(x, y, z);
    const m = this.m;
    this.pivot = [m[9]!, m[10]!, m[11]!];
    this.flags |= FLAG.spin;
    this.spinSpeed = Math.max(1, Math.min(255, Math.round(128 + speed * 16)));
    fn();
    this.flags &= ~FLAG.spin; this.pivot = null; this.spinSpeed = 128;
    this.pop();
  }
  /** Marks everything inside as a street lamp: its height follows Kerzenhöhe and »Sparflamme« in the vertex shader. */
  lampScaled(fn: () => void): void { this.flags |= FLAG.lamp; fn(); this.flags &= ~FLAG.lamp; }

  // ---- raw emission
  private grow(nv: number, ni: number): void {
    if (this.nv + nv > this.cap) {
      let c = this.cap;
      while (this.nv + nv > c) c *= 2;
      const g = <T extends Float32Array | Int8Array | Int16Array | Uint8Array>(a: T, n: number): T => { const b = new (a.constructor as new (n: number) => T)(n); b.set(a); return b; };
      this.pos = g(this.pos, c * 3); this.nrm = g(this.nrm, c * 4); this.uvs = g(this.uvs, c * 2); this.col = g(this.col, c * 4); this.mt = g(this.mt, c * 4);
      this.cap = c;
    }
    if (this.ni + ni > this.idx.length) { const b = new Uint32Array(Math.max(this.idx.length * 2, this.ni + ni)); b.set(this.idx); this.idx = b; }
  }
  /** One vertex in local coordinates of the current transform. Returns its index. */
  protected vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, mode = this.cur.m): number {
    const m = this.m, i = this.nv++;
    let wx = m[0]! * x + m[1]! * y + m[2]! * z + m[9]!;
    const wy = m[3]! * x + m[4]! * y + m[5]! * z + m[10]!;
    let wz = m[6]! * x + m[7]! * y + m[8]! * z + m[11]!;
    let tx = m[0]! * nx + m[1]! * ny + m[2]! * nz, ty = m[3]! * nx + m[4]! * ny + m[5]! * nz, tz = m[6]! * nx + m[7]! * ny + m[8]! * nz;
    const l = Math.hypot(tx, ty, tz) || 1;
    tx /= l; ty /= l; tz /= l;
    if (this.pivot) {
      u = wx - this.pivot[0]; v = wz - this.pivot[2];
      wx = this.pivot[0]; wz = this.pivot[2];
    }
    this.pos[i * 3] = wx; this.pos[i * 3 + 1] = wy; this.pos[i * 3 + 2] = wz;
    this.nrm[i * 4] = Math.round(tx * 127); this.nrm[i * 4 + 1] = Math.round(ty * 127); this.nrm[i * 4 + 2] = Math.round(tz * 127);
    this.uvs[i * 2] = Math.max(-32768, Math.min(32767, Math.round(u * 256))); this.uvs[i * 2 + 1] = Math.max(-32768, Math.min(32767, Math.round(v * 256)));
    const c = this.cur;
    this.col[i * 4] = (c.c >> 16) & 255; this.col[i * 4 + 1] = (c.c >> 8) & 255; this.col[i * 4 + 2] = c.c & 255; this.col[i * 4 + 3] = c.p;
    this.mt[i * 4] = mode; this.mt[i * 4 + 1] = this.flags; this.mt[i * 4 + 2] = this.spinSpeed; this.mt[i * 4 + 3] = c.a;
    return i;
  }
  protected tri(a: number, b: number, c: number): void {
    const i = this.ni;
    this.idx[i] = a;
    if (this.flip) { this.idx[i + 1] = c; this.idx[i + 2] = b; } else { this.idx[i + 1] = b; this.idx[i + 2] = c; }
    this.ni += 3;
  }
  /** Flat quad a, b, c, d (counter-clockwise seen from outside) with uv (0,0) (U,0) (U,V) (0,V). */
  protected quadRaw(a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[], U: number, V: number, mode = this.cur.m): void {
    this.grow(4, 6);
    const ux = b[0]! - a[0]!, uy = b[1]! - a[1]!, uz = b[2]! - a[2]!, vx = d[0]! - a[0]!, vy = d[1]! - a[1]!, vz = d[2]! - a[2]!;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const i0 = this.vert(a[0]!, a[1]!, a[2]!, nx, ny, nz, 0, 0, mode), i1 = this.vert(b[0]!, b[1]!, b[2]!, nx, ny, nz, U, 0, mode);
    const i2 = this.vert(c[0]!, c[1]!, c[2]!, nx, ny, nz, U, V, mode), i3 = this.vert(d[0]!, d[1]!, d[2]!, nx, ny, nz, 0, V, mode);
    this.tri(i0, i1, i2); this.tri(i0, i2, i3);
  }
  private triRaw(a: readonly number[], b: readonly number[], c: readonly number[]): void {
    this.grow(3, 3);
    const ux = b[0]! - a[0]!, uy = b[1]! - a[1]!, uz = b[2]! - a[2]!, vx = c[0]! - a[0]!, vy = c[1]! - a[1]!, vz = c[2]! - a[2]!;
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const mode = this.cur.m === MODE.wall ? MODE.plain : this.cur.m;
    const i0 = this.vert(a[0]!, a[1]!, a[2]!, nx, ny, nz, 0, 0, mode), i1 = this.vert(b[0]!, b[1]!, b[2]!, nx, ny, nz, 1, 0, mode), i2 = this.vert(c[0]!, c[1]!, c[2]!, nx, ny, nz, 0.5, 1, mode);
    this.tri(i0, i1, i2);
  }
  /** A vertical or sloped side face of width W and height H: window cells for wall materials, metres otherwise. */
  private side(a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[], W: number, H: number): void {
    const cur = this.cur;
    if (cur.m === MODE.wall) {
      const cell = WINDOW_CELL[cur.p] ?? WINDOW_CELL[0]!;
      if (W < cell[0] * 0.7 || H < cell[1] * 0.8) { this.quadRaw(a, b, c, d, W, H, MODE.plain); return; }
      this.quadRaw(a, b, c, d, Math.max(1, Math.round(W / cell[0])), Math.max(1, Math.round(H / cell[1])));
    } else this.quadRaw(a, b, c, d, W, H);
  }

  // ---- primitives
  /** Axis-aligned box: centre (x, z), base y, size (sx, sy, sz). Four sides and a top. */
  box(x: number, y: number, z: number, sx: number, sy: number, sz: number, m: Mat, top = true): void {
    if (sx <= 0 || sy <= 0 || sz <= 0 || !this.fit(top ? 20 : 16)) return;
    this.cur = m;
    const hx = sx / 2, hz = sz / 2, x0 = x - hx, x1 = x + hx, z0 = z - hz, z1 = z + hz, y1 = y + sy;
    this.side([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], sx, sy);
    this.side([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], sz, sy);
    this.side([x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0], sx, sy);
    this.side([x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], sz, sy);
    if (top) this.quadRaw([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], sx, sz, m.m === MODE.wall ? MODE.roof : m.m);
  }
  /** Frustum of a pyramid: base (sx, sz), top (sx * k, sz * k), k = 0 gives a pyramid. */
  pyramid(x: number, y: number, z: number, sx: number, sz: number, h: number, m: Mat, k = 0): void {
    if (!this.fit(k > 0 ? 20 : 16)) return;
    this.cur = m;
    const hx = sx / 2, hz = sz / 2, tx = hx * k, tz = hz * k, y1 = y + h;
    const sl = Math.hypot(h, hx - tx), sl2 = Math.hypot(h, hz - tz);
    this.side([x - hx, y, z + hz], [x + hx, y, z + hz], [x + tx, y1, z + tz], [x - tx, y1, z + tz], sx, sl2);
    this.side([x + hx, y, z + hz], [x + hx, y, z - hz], [x + tx, y1, z - tz], [x + tx, y1, z + tz], sz, sl);
    this.side([x + hx, y, z - hz], [x - hx, y, z - hz], [x - tx, y1, z - tz], [x + tx, y1, z - tz], sx, sl2);
    this.side([x - hx, y, z - hz], [x - hx, y, z + hz], [x - tx, y1, z + tz], [x - tx, y1, z - tz], sz, sl);
    if (k > 0) this.quadRaw([x - tx, y1, z + tz], [x + tx, y1, z + tz], [x + tx, y1, z - tz], [x - tx, y1, z - tz], sx * k, sz * k, m.m === MODE.wall ? MODE.roof : m.m);
  }
  /** Gable roof (triangular prism) with the ridge along x ('x') or z ('z'). */
  gable(x: number, y: number, z: number, sx: number, sz: number, h: number, m: Mat, axis: 'x' | 'z' = 'x'): void {
    if (!this.fit(14)) return;
    this.cur = m.m === MODE.wall ? { ...m, m: MODE.roof } : m;
    const hx = sx / 2, hz = sz / 2, y1 = y + h;
    if (axis === 'x') {
      const sl = Math.hypot(h, hz);
      this.quadRaw([x - hx, y, z + hz], [x + hx, y, z + hz], [x + hx, y1, z], [x - hx, y1, z], sx, sl);
      this.quadRaw([x + hx, y, z - hz], [x - hx, y, z - hz], [x - hx, y1, z], [x + hx, y1, z], sx, sl);
      this.triRaw([x + hx, y, z + hz], [x + hx, y, z - hz], [x + hx, y1, z]);
      this.triRaw([x - hx, y, z - hz], [x - hx, y, z + hz], [x - hx, y1, z]);
    } else {
      const sl = Math.hypot(h, hx);
      this.quadRaw([x + hx, y, z + hz], [x + hx, y, z - hz], [x, y1, z - hz], [x, y1, z + hz], sz, sl);
      this.quadRaw([x - hx, y, z - hz], [x - hx, y, z + hz], [x, y1, z + hz], [x, y1, z - hz], sz, sl);
      this.triRaw([x - hx, y, z + hz], [x + hx, y, z + hz], [x, y1, z + hz]);
      this.triRaw([x + hx, y, z - hz], [x - hx, y, z - hz], [x, y1, z - hz]);
    }
  }
  /** Shed roof (wedge): rises towards dir 0 = -z, 1 = +x, 2 = +z, 3 = -x. */
  shed(x: number, y: number, z: number, sx: number, sz: number, h: number, m: Mat, dir = 0): void {
    if (!this.fit(14)) return;
    this.push(); this.move(x, y, z); this.turn((dir * Math.PI) / 2);
    const swap = dir % 2 === 1, ax = swap ? sz : sx, az = swap ? sx : sz, hx = ax / 2, hz = az / 2;
    const roof = m.m === MODE.wall ? { ...m, m: MODE.roof } : m;
    this.cur = roof;
    this.quadRaw([-hx, 0, hz], [hx, 0, hz], [hx, h, -hz], [-hx, h, -hz], ax, Math.hypot(h, az));
    this.cur = m;
    this.side([hx, 0, -hz], [-hx, 0, -hz], [-hx, h, -hz], [hx, h, -hz], ax, h);
    this.cur = roof;
    this.triRaw([hx, 0, hz], [hx, 0, -hz], [hx, h, -hz]);
    this.triRaw([-hx, 0, -hz], [-hx, 0, hz], [-hx, h, -hz]);
    this.pop();
  }
  /** Cylinder or cone frustum, smooth shaded: base radius r, top radius r2 (default r). `flat` gives faceted sides (hexagons). */
  cyl(x: number, y: number, z: number, r: number, h: number, m: Mat, seg = 8, r2 = r, flat = false): void {
    const n = flat ? seg : this.seg(seg);
    const cap = r2 > 0.001;
    if (r <= 0 || h <= 0 || !this.fit((flat ? n * 4 : (n + 1) * 2) + (cap ? n : 0))) return;
    this.cur = m;
    const slope = (r - r2) / h, len = Math.hypot(1, slope);
    const cell = m.m === MODE.wall ? WINDOW_CELL[m.p] ?? WINDOW_CELL[0]! : null;
    const circ = TAU * Math.max(r, r2);
    const U = cell ? Math.max(n, Math.round(circ / cell[0])) : circ, V = cell ? Math.max(1, Math.round(h / cell[1])) : h;
    const mode = cell && h < cell[1] * 0.8 ? MODE.plain : m.m;
    if (flat) {
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * TAU, a1 = ((i + 1) / n) * TAU;
        const p = (a: number, rr: number, yy: number): number[] => [x + Math.cos(a) * rr, yy, z + Math.sin(a) * rr];
        const fu = cell ? Math.max(1, Math.round(U / n)) : circ / n;
        this.quadRaw(p(a1, r, y), p(a0, r, y), p(a0, r2, y + h), p(a1, r2, y + h), fu, V, mode);
      }
    } else {
      this.grow((n + 1) * 2, n * 6);
      const base = this.nv;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * TAU, c = Math.cos(a), s = Math.sin(a);
        this.vert(x + c * r, y, z + s * r, c / len, slope / len, s / len, (1 - i / n) * U, 0, mode);
        this.vert(x + c * r2, y + h, z + s * r2, c / len, slope / len, s / len, (1 - i / n) * U, V, mode);
      }
      for (let i = 0; i < n; i++) {
        const b0 = base + i * 2, b1 = base + (i + 1) * 2;
        this.tri(b1, b0, b0 + 1); this.tri(b1, b0 + 1, b1 + 1);
      }
    }
    if (cap) this.fan(x, y + h, z, r2, n, m.m === MODE.wall ? MODE.roof : m.m);
  }
  private fan(x: number, y: number, z: number, r: number, n: number, mode: number): void {
    this.grow(n, (n - 2) * 3);
    const base = this.nv;
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU; this.vert(x + Math.cos(a) * r, y, z + Math.sin(a) * r, 0, 1, 0, Math.cos(a) * r, Math.sin(a) * r, mode); }
    for (let i = 1; i < n - 1; i++) this.tri(base, base + i + 1, base + i);
  }
  /** Flat disc facing up. */
  disc(x: number, y: number, z: number, r: number, m: Mat, seg = 10): void {
    const n = this.seg(seg);
    if (!this.fit(n)) return;
    this.cur = m;
    this.fan(x, y, z, r, n, m.m);
  }
  /** Dome: radius r, height h (h = r is a hemisphere), from elevation angle `from` (0 = equator). */
  dome(x: number, y: number, z: number, r: number, h: number, m: Mat, seg = 10, rings = 3, open = 0): void {
    const n = this.seg(seg), k = this.lod === 1 ? 2 : rings;
    if (!this.fit((n + 1) * (k + 1))) return;
    this.cur = m;
    this.grow((n + 1) * (k + 1), n * k * 6);
    const base = this.nv;
    const top = (Math.PI / 2) * (1 - open);
    for (let j = 0; j <= k; j++) {
      const e = (j / k) * top, ce = Math.cos(e), se = Math.sin(e);
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * TAU, c = Math.cos(a), s = Math.sin(a);
        const ny = se * (r / Math.max(h, 0.001));
        const l = Math.hypot(ce, ny) || 1;
        this.vert(x + c * ce * r, y + se * h, z + s * ce * r, (c * ce) / l, ny / l, (s * ce) / l, (1 - i / n) * n, j, m.m === MODE.wall ? MODE.plain : m.m);
      }
    }
    for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) {
      const a = base + j * (n + 1) + i, b = a + 1, c = a + (n + 1), dd = c + 1;
      this.tri(b, a, c); this.tri(b, c, dd);
    }
  }
  /** Sphere of radius r centred at (x, y, z). */
  ball(x: number, y: number, z: number, r: number, m: Mat, seg = 8): void {
    this.dome(x, y, z, r, r, m, seg, 2);
    this.push(); this.move(x, y, z); this.scale(1, -1, 1); this.dome(0, 0, 0, r, r, m, seg, 2); this.pop();
  }
  /** Square beam between two points, thickness t (no end caps). */
  beam(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, t: number, m: Mat): void {
    if (!this.fit(16)) return;
    this.cur = m.m === MODE.wall ? { ...m, m: MODE.plain } : m;
    const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, len = Math.hypot(dx, dy, dz) || 1;
    // two unit vectors perpendicular to the axis
    let ax = -dz, ay = 0, az = dx;
    let al = Math.hypot(ax, az);
    if (al < 1e-5) { ax = 1; az = 0; al = 1; }
    ax /= al; az /= al;
    const bx = (dy * az - dz * ay) / len, by = (dz * ax - dx * az) / len, bz = (dx * ay - dy * ax) / len;
    const h = t / 2;
    const corner = (sa: number, sb: number, e: number): number[] => [
      (e ? x1 : x0) + (ax * sa + bx * sb) * h, (e ? y1 : y0) + (ay * sa + by * sb) * h, (e ? z1 : z0) + (az * sa + bz * sb) * h,
    ];
    const ring: [number, number][] = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    for (let i = 0; i < 4; i++) {
      const p = ring[i]!, q = ring[(i + 1) % 4]!;
      const a = corner(p[0], p[1], 0), b = corner(q[0], q[1], 0), c = corner(q[0], q[1], 1), d = corner(p[0], p[1], 1);
      // orientation: the outward direction of this face is the mean of the two ring corners
      const ox = ax * (p[0] + q[0]) + bx * (p[1] + q[1]), oy = ay * (p[0] + q[0]) + by * (p[1] + q[1]), oz = az * (p[0] + q[0]) + bz * (p[1] + q[1]);
      const ux = b[0]! - a[0]!, uy = b[1]! - a[1]!, uz = b[2]! - a[2]!, vx = d[0]! - a[0]!, vy = d[1]! - a[1]!, vz = d[2]! - a[2]!;
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      if (nx * ox + ny * oy + nz * oz >= 0) this.quadRaw(a, b, c, d, t, len); else this.quadRaw(b, a, d, c, t, len);
    }
  }
  /** Single-sided quad through four points (counter-clockwise seen from the visible side). */
  quad(a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[], m: Mat): void {
    if (!this.fit(4)) return;
    this.cur = m.m === MODE.wall ? { ...m, m: MODE.plain } : m;
    if (m.a === ANIM.level) { this.quadRaw(a, b, c, d, 1, 1); return; }                 // charge columns fill along a normalised v
    this.quadRaw(a, b, c, d, Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!), Math.hypot(d[0]! - a[0]!, d[1]! - a[1]!, d[2]! - a[2]!));
  }
  /** Double-sided panel (sails, banners, fins, nets). */
  panel(a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[], m: Mat): void {
    if (!this.fit(8)) return;
    this.quad(a, b, c, d, m); this.quad(b, a, d, c, m);
  }
  /** Double-sided triangle. */
  tri2(a: readonly number[], b: readonly number[], c: readonly number[], m: Mat): void {
    if (!this.fit(6)) return;
    this.cur = m;
    this.triRaw(a, b, c); this.triRaw(b, a, c);
  }
  /** Horizontal ring (annulus with a rim): outer radius r, band width w, height h. */
  ringH(x: number, y: number, z: number, r: number, w: number, h: number, m: Mat, seg = 12): void {
    const n = this.seg(seg), inner = this.lod === 0;
    if (!this.fit((n + 1) * (inner ? 6 : 4))) return;
    this.cur = m.m === MODE.wall ? { ...m, m: MODE.plain } : m;
    const ri = Math.max(0.001, r - w), circ = TAU * r;
    this.grow((n + 1) * (inner ? 6 : 4), n * (inner ? 18 : 12));
    const base = this.nv, stride = inner ? 6 : 4;
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * TAU, c = Math.cos(a), s = Math.sin(a), u = (1 - i / n) * circ;
      this.vert(x + c * r, y, z + s * r, c, 0, s, u, 0); this.vert(x + c * r, y + h, z + s * r, c, 0, s, u, h);
      this.vert(x + c * r, y + h, z + s * r, 0, 1, 0, u, 0); this.vert(x + c * ri, y + h, z + s * ri, 0, 1, 0, u, w);
      if (inner) { this.vert(x + c * ri, y + h, z + s * ri, -c, 0, -s, u, h); this.vert(x + c * ri, y, z + s * ri, -c, 0, -s, u, 0); }
    }
    for (let i = 0; i < n; i++) {
      const b0 = base + i * stride, b1 = b0 + stride;
      for (let k = 0; k < stride; k += 2) { this.tri(b1 + k, b0 + k, b0 + k + 1); this.tri(b1 + k, b0 + k + 1, b1 + k + 1); }
    }
  }
  /** Vertical ring (wheel, clock face rim, accelerator): plane normal along z (axis 'z') or x; band width w, thickness t; arc 0..1 of a full turn. */
  ringV(x: number, y: number, z: number, r: number, w: number, t: number, m: Mat, seg = 14, axis: 'x' | 'z' = 'z', arc = 1, start = 0): void {
    const n = Math.max(3, Math.round(this.seg(seg) * Math.max(arc, 0.34)));
    if (!this.fit((n + 1) * 6)) return;
    this.cur = m.m === MODE.wall ? { ...m, m: MODE.plain } : m;
    this.push(); this.move(x, y, z); if (axis === 'x') this.turn(Math.PI / 2);
    const ri = Math.max(0.001, r - w), h = t / 2, circ = TAU * r * arc;
    this.grow((n + 1) * 6, n * 18);
    const base = this.nv;
    for (let i = 0; i <= n; i++) {
      const a = start * TAU + (i / n) * TAU * arc, c = Math.cos(a), s = Math.sin(a), u = (i / n) * circ;
      this.vert(c * ri, s * ri, h, 0, 0, 1, u, 0); this.vert(c * r, s * r, h, 0, 0, 1, u, w);
      this.vert(c * r, s * r, -h, 0, 0, -1, u, w); this.vert(c * ri, s * ri, -h, 0, 0, -1, u, 0);
      this.vert(c * r, s * r, h, c, s, 0, u, 0); this.vert(c * r, s * r, -h, c, s, 0, u, t);
    }
    for (let i = 0; i < n; i++) {
      const b0 = base + i * 6, b1 = b0 + 6;
      for (let k = 0; k < 6; k += 2) { this.tri(b0 + k, b0 + k + 1, b1 + k + 1); this.tri(b0 + k, b1 + k + 1, b1 + k); }
    }
    this.pop();
  }
  /** A glow sprite anchor in local coordinates. color < 0 = the object's accent. */
  glow(x: number, y: number, z: number, size: number, color = -1, prio = 0): void {
    if (!this.enabled) return;
    const m = this.m;
    this.glowPoints.push({ x: m[0]! * x + m[1]! * y + m[2]! * z + m[9]!, y: m[3]! * x + m[4]! * y + m[5]! * z + m[10]!, z: m[6]! * x + m[7]! * y + m[8]! * z + m[11]!, size, color, prio });
  }

  /** Finishes the mesh. `fitHeight` > 0 rescales y so that the top sits exactly at that height (footprint heights are contractual). */
  finish(fitHeight = 0): MeshTemplate {
    const nv = this.nv, pos = this.pos.slice(0, nv * 3);
    let minX = Infinity, minY = Infinity, minZ = Infinity, maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    const uv = this.uvs, mt = this.mt;
    for (let i = 0; i < nv; i++) {
      const x = pos[i * 3]!, z = pos[i * 3 + 2]!, y = pos[i * 3 + 1]!;
      if (mt[i * 4 + 1]! & FLAG.spin) {                              // conservative bound of a spinning vertex: its circle
        const r = Math.hypot(uv[i * 2]!, uv[i * 2 + 1]!) / 256;
        minX = Math.min(minX, x - r); maxX = Math.max(maxX, x + r); minZ = Math.min(minZ, z - r); maxZ = Math.max(maxZ, z + r);
      } else {
        minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
      }
      minY = Math.min(minY, y); maxY = Math.max(maxY, y);
    }
    if (nv === 0) { minX = minY = minZ = maxX = maxY = maxZ = 0; }
    const glow = this.glowPoints.map((g) => ({ ...g }));
    if (fitHeight > 0 && maxY > 0.01) {
      const k = fitHeight / maxY;
      for (let i = 0; i < nv; i++) pos[i * 3 + 1]! *= k;
      for (const g of glow) g.y *= k;
      minY *= k; maxY = fitHeight;
    }
    return {
      vertexCount: nv, indexCount: this.ni,
      position: pos, normal: this.nrm.slice(0, nv * 4), uv: this.uvs.slice(0, nv * 2), color: this.col.slice(0, nv * 4), mat: this.mt.slice(0, nv * 4),
      index: this.idx.slice(0, this.ni),
      min: [minX, minY, minZ], max: [maxX, maxY, maxZ], glow, dropped: this.dropped,
    };
  }
}

function det(m: readonly number[]): number {
  return m[0]! * (m[4]! * m[8]! - m[5]! * m[7]!) - m[1]! * (m[3]! * m[8]! - m[5]! * m[6]!) + m[2]! * (m[3]! * m[7]! - m[4]! * m[6]!);
}

/** Empty template (objects that draw nothing at a LOD). */
export function emptyTemplate(): MeshTemplate {
  return new MeshBuilder(0, 0).finish();
}
