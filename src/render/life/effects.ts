// Particles and rings (ARCHITECTURE 14.5): construction sparks, salvage dust, reveal shimmer, embers of an ignition,
// pickup bursts, Quelle motes, the Daemmerflut front and storm streaks; reveal, completion, Lichtpuls and Waechter rings.
// Fixed pools with a free list; nothing is allocated after construction.

export interface SpriteSink {
  push(x: number, y: number, z: number, size: number, r: number, g: number, b: number, alpha: number, kind: number, phase: number, param: number, minPx: number): void;
}
export type VisibleFn = (x: number, z: number) => boolean;

export class Particles {
  readonly cap: number;
  private readonly x: Float32Array; private readonly y: Float32Array; private readonly z: Float32Array;
  private readonly vx: Float32Array; private readonly vy: Float32Array; private readonly vz: Float32Array;
  private readonly life: Float32Array; private readonly max: Float32Array;
  private readonly size: Float32Array; private readonly grow: Float32Array;
  private readonly rgb: Float32Array;
  private readonly kind: Uint8Array;
  private readonly over: Float32Array;          // coverage for fog puffs (0 = additive)
  private readonly grav: Float32Array; private readonly drag: Float32Array;
  private readonly free: Int32Array;
  private nFree: number;
  live = 0;

  constructor(cap: number) {
    this.cap = cap;
    const f = (): Float32Array => new Float32Array(Math.max(1, cap));
    this.x = f(); this.y = f(); this.z = f(); this.vx = f(); this.vy = f(); this.vz = f();
    this.life = f(); this.max = f(); this.size = f(); this.grow = f(); this.over = f(); this.grav = f(); this.drag = f();
    this.rgb = new Float32Array(Math.max(1, cap) * 3);
    this.kind = new Uint8Array(Math.max(1, cap));
    this.free = new Int32Array(Math.max(1, cap));
    this.nFree = 0;
    this.clear();
  }
  clear(): void {
    this.nFree = 0;
    for (let i = this.cap - 1; i >= 0; i--) { this.life[i] = 0; this.free[this.nFree++] = i; }
    this.live = 0;
  }
  /** Returns false when the pool is full (the effect simply gets thinner). */
  emit(kind: number, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, r: number, g: number, b: number, grav = 0, drag = 0, over = 0, grow = 0): boolean {
    if (this.nFree === 0) return false;
    const i = this.free[--this.nFree];
    this.x[i] = x; this.y[i] = y; this.z[i] = z; this.vx[i] = vx; this.vy[i] = vy; this.vz[i] = vz;
    this.life[i] = life; this.max[i] = life; this.size[i] = size; this.grow[i] = grow;
    this.rgb[i * 3] = r; this.rgb[i * 3 + 1] = g; this.rgb[i * 3 + 2] = b;
    this.kind[i] = kind; this.grav[i] = grav; this.drag[i] = drag; this.over[i] = over;
    this.live++;
    return true;
  }
  update(dt: number): void {
    for (let i = 0; i < this.cap; i++) {
      if (this.life[i] <= 0) continue;
      this.life[i] -= dt;
      if (this.life[i] <= 0) { this.free[this.nFree++] = i; this.live--; continue; }
      const k = Math.max(0, 1 - this.drag[i] * dt);
      this.vx[i] *= k; this.vz[i] *= k;
      this.vy[i] = this.vy[i] * k - this.grav[i] * dt;
      this.x[i] += this.vx[i] * dt; this.y[i] += this.vy[i] * dt; this.z[i] += this.vz[i] * dt;
      if (this.y[i] < 0.02 && this.vy[i] < 0) { this.y[i] = 0.02; this.vy[i] *= -0.25; this.vx[i] *= 0.5; this.vz[i] *= 0.5; }
      this.size[i] += this.grow[i] * dt;
    }
  }
  draw(sink: SpriteSink, visible: VisibleFn): void {
    for (let i = 0; i < this.cap; i++) {
      if (this.life[i] <= 0) continue;
      if (!visible(this.x[i], this.z[i])) continue;
      const age = 1 - this.life[i] / this.max[i];
      const fade = Math.min(1, age * 6) * (1 - age * age);
      const over = this.over[i];
      // additive particles fade through their colour, fog puffs through their coverage
      const k = over > 0 ? 1 : fade;
      sink.push(this.x[i], this.y[i], this.z[i], this.size[i], this.rgb[i * 3] * k, this.rgb[i * 3 + 1] * k, this.rgb[i * 3 + 2] * k, over * fade, this.kind[i], i * 0.618, 0, 0);
    }
  }
}

export const RING_REVEAL = 0, RING_PULSE = 1, RING_BOW = 2, RING_DONE = 3, RING_WAECHTER = 4;

export class Rings {
  private readonly cap = 24;
  private readonly x = new Float32Array(24); private readonly z = new Float32Array(24);
  private readonly t = new Float32Array(24); private readonly dur = new Float32Array(24);
  private readonly r0 = new Float32Array(24); private readonly r1 = new Float32Array(24);
  private readonly rgb = new Float32Array(72);
  private readonly kind = new Uint8Array(24);
  private readonly on = new Uint8Array(24);

  clear(): void { this.on.fill(0); }
  spawn(kind: number, x: number, z: number, r0: number, r1: number, dur: number, r: number, g: number, b: number): void {
    let i = 0;
    let oldest = 0;
    for (; i < this.cap; i++) { if (!this.on[i]) break; if (this.t[i] / this.dur[i] > this.t[oldest] / this.dur[oldest]) oldest = i; }
    if (i === this.cap) i = oldest;
    this.on[i] = 1; this.kind[i] = kind; this.x[i] = x; this.z[i] = z; this.t[i] = 0; this.dur[i] = dur; this.r0[i] = r0; this.r1[i] = r1;
    this.rgb[i * 3] = r; this.rgb[i * 3 + 1] = g; this.rgb[i * 3 + 2] = b;
  }
  update(dt: number): void {
    for (let i = 0; i < this.cap; i++) if (this.on[i]) { this.t[i] += dt; if (this.t[i] >= this.dur[i]) this.on[i] = 0; }
  }
  draw(sink: SpriteSink, kinds: { ring: number; bow: number }): void {
    for (let i = 0; i < this.cap; i++) {
      if (!this.on[i]) continue;
      const u = this.t[i] / this.dur[i];
      const kind = this.kind[i];
      const ease = 1 - (1 - u) * (1 - u);
      const radius = this.r0[i] + (this.r1[i] - this.r0[i]) * (kind === RING_BOW ? u : ease);
      const fade = Math.min(1, u * 8) * Math.pow(1 - u, kind === RING_REVEAL ? 1.2 : 1.6);
      const th = kind === RING_REVEAL ? 0.16 : kind === RING_DONE ? 0.3 : kind === RING_WAECHTER ? 0.1 : 0.08;
      const k = kind === RING_WAECHTER ? 1.4 : 1;
      sink.push(this.x[i], 0.05, this.z[i], Math.max(0.05, radius), this.rgb[i * 3] * fade * k, this.rgb[i * 3 + 1] * fade * k, this.rgb[i * 3 + 2] * fade * k, kind === RING_BOW ? fade : 0,
        kind === RING_BOW ? kinds.bow : kinds.ring, u, th, 0);
    }
  }
}
