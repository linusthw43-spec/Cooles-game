// Everything that moves on its own schedule (ARCHITECTURE 14.5): salvage drones between hubs and work sites, the
// expedition convoy with its torch lane, boats at the houseboats and in the harbour, maglev trains on the Schleife.
// Structure-of-arrays, preallocated; the layer passes the agent batches in as sinks.
import { MAP_W } from '../../core/constants';
import type { CityScan, Route, Site } from './scan';
import { along } from './scan';
import { SHAPE_BANNER, SHAPE_BOAT, SHAPE_ROVER, SHAPE_TORCH } from './shapes';

export interface AgentSink {
  push(x: number, y: number, z: number, heading: number, scale: number, shape: number, lamp: number, seed: number,
    lr: number, lg: number, lb: number, flags: number, br: number, bg: number, bb: number, anim: number): void;
}
export type Visible = (x: number, z: number) => boolean;

const FLAG_PENNANT = 2, FLAG_ROCK = 16;
const smooth = (t: number): number => t * t * (3 - 2 * t);

export class Drones {
  readonly cap: number;
  private readonly active: Uint8Array;
  private readonly phase: Uint8Array;            // 0 out · 1 hover · 2 back · 3 rest
  private readonly t: Float32Array;
  private readonly dur: Float32Array;
  private readonly hx: Float32Array; private readonly hz: Float32Array; private readonly hy: Float32Array;
  private readonly tx: Float32Array; private readonly tz: Float32Array; private readonly ty: Float32Array;
  private readonly alt: Float32Array;
  private readonly seed: Float32Array;
  live = 0;

  constructor(cap: number) {
    this.cap = cap;
    this.active = new Uint8Array(cap); this.phase = new Uint8Array(cap);
    this.t = new Float32Array(cap); this.dur = new Float32Array(cap);
    this.hx = new Float32Array(cap); this.hz = new Float32Array(cap); this.hy = new Float32Array(cap);
    this.tx = new Float32Array(cap); this.tz = new Float32Array(cap); this.ty = new Float32Array(cap);
    this.alt = new Float32Array(cap); this.seed = new Float32Array(cap);
  }
  /** Wanted drones: two per hub and two per work site, nothing without a hub. */
  static want(scan: CityScan, cap: number): number {
    if (scan.hubs.length === 0) return 0;
    return Math.min(cap, scan.hubs.length * 2 + scan.work.length * 2);
  }
  reset(): void { this.active.fill(0); this.live = 0; }

  update(dt: number, scan: CityScan, want: number, rnd: () => number): void {
    for (let i = 0; i < this.cap && this.live < want; i++) {
      if (this.active[i]) continue;
      const hub = scan.hubs[Math.floor(rnd() * scan.hubs.length)];
      if (!hub) break;
      this.active[i] = 1;
      this.live++;
      this.hx[i] = hub.x; this.hz[i] = hub.z; this.hy[i] = hub.h + 0.3;
      this.seed[i] = rnd();
      this.phase[i] = 3;
      this.t[i] = 0;
      this.dur[i] = rnd() * 2;
    }
    for (let i = this.cap - 1; i >= 0 && this.live > want; i--) {
      // surplus drones finish at their hub
      if (this.active[i] && this.phase[i] === 3) { this.active[i] = 0; this.live--; }
    }
    for (let i = 0; i < this.cap; i++) {
      if (!this.active[i]) continue;
      this.t[i] += dt;
      if (this.t[i] < this.dur[i]) continue;
      this.t[i] = 0;
      const p = this.phase[i];
      if (p === 3) {
        const site: Site | undefined = scan.work.length > 0 && rnd() < 0.8 ? scan.work[Math.floor(rnd() * scan.work.length)] : undefined;
        if (site) { this.tx[i] = site.x + (rnd() - 0.5) * site.w * 0.6; this.tz[i] = site.z + (rnd() - 0.5) * site.d * 0.6; this.ty[i] = site.h + 0.7 + rnd() * 0.6; }
        else { const a = rnd() * 6.283, r = 4 + rnd() * 9; this.tx[i] = this.hx[i] + Math.cos(a) * r; this.tz[i] = this.hz[i] + Math.sin(a) * r; this.ty[i] = 2.5 + rnd() * 2; }
        this.alt[i] = 1.5 + rnd() * 2.5;
        this.phase[i] = 0;
        this.dur[i] = Math.hypot(this.tx[i] - this.hx[i], this.tz[i] - this.hz[i]) / (2.6 + this.seed[i]) + 0.6;
      } else if (p === 0) { this.phase[i] = 1; this.dur[i] = 2 + rnd() * 3.5; }
      else if (p === 1) { this.phase[i] = 2; this.dur[i] = Math.hypot(this.tx[i] - this.hx[i], this.tz[i] - this.hz[i]) / (2.6 + this.seed[i]) + 0.6; }
      else { this.phase[i] = 3; this.dur[i] = 1 + rnd() * 3; }
    }
  }

  draw(sink: AgentSink, time: number, pennants: boolean, visible: Visible, density: number): void {
    for (let i = 0; i < this.cap; i++) {
      if (!this.active[i]) continue;
      if (density < 1 && this.seed[i] > density) continue;
      const p = this.phase[i];
      let x: number, y: number, z: number, heading: number;
      const dxz = Math.atan2(this.tx[i] - this.hx[i], this.tz[i] - this.hz[i]);
      if (p === 3) { x = this.hx[i]; z = this.hz[i]; y = this.hy[i]; heading = dxz; }
      else if (p === 1) {
        x = this.tx[i] + Math.sin(time * 1.3 + this.seed[i] * 9) * 0.12;
        z = this.tz[i] + Math.cos(time * 1.1 + this.seed[i] * 7) * 0.12;
        y = this.ty[i] + Math.sin(time * 2 + this.seed[i] * 5) * 0.06;
        heading = dxz + Math.sin(time * 0.5 + this.seed[i] * 3) * 0.6;
      } else {
        const k = smooth(Math.min(1, this.t[i] / this.dur[i]));
        const u = p === 0 ? k : 1 - k;
        x = this.hx[i] + (this.tx[i] - this.hx[i]) * u;
        z = this.hz[i] + (this.tz[i] - this.hz[i]) * u;
        y = this.hy[i] + (this.ty[i] - this.hy[i]) * u + Math.sin(Math.PI * u) * this.alt[i];
        heading = p === 0 ? dxz : dxz + Math.PI;
      }
      if (!visible(x, z)) continue;
      const blink = 0.55 + 0.45 * (Math.sin(time * 5 + this.seed[i] * 30) > 0.6 ? 1 : 0.35);
      sink.push(x, y, z, heading, 1, -1, blink, this.seed[i], 0.35, 0.88, 1.0, pennants ? FLAG_PENNANT : 0, 0.25, 0.28, 0.32, 0);
    }
  }
}

interface Convoy { active: boolean; route: Route | null; s: number; dir: 1 | -1; age: number; torch: boolean }
const CONVOY_SPEED = 2.6;
const CONVOY_GAP = 1.15;
const TORCH_LIFE = 46;

export class Convoys {
  private readonly list: Convoy[] = [];
  private readonly tmp = new Float32Array(3);
  constructor() {
    for (let i = 0; i < 4; i++) this.list.push({ active: false, route: null, s: 0, dir: 1, age: 0, torch: false });
  }
  reset(): void { for (const c of this.list) c.active = false; }
  launch(route: Route, outbound: boolean, torch: boolean): void {
    const c = this.list.find((q) => !q.active) ?? this.list[0];
    c.active = true;
    c.route = route;
    c.dir = outbound ? 1 : -1;
    c.s = outbound ? 0 : route.length;
    c.age = 0;
    c.torch = torch && outbound;
  }
  get busy(): boolean { return this.list.some((c) => c.active); }
  update(dt: number): void {
    for (const c of this.list) {
      if (!c.active || !c.route) continue;
      c.age += dt;
      c.s += c.dir * CONVOY_SPEED * dt;
      const vehiclesDone = c.dir > 0 ? c.s - 2 * CONVOY_GAP > c.route.length : c.s + 2 * CONVOY_GAP < 0;
      if (vehiclesDone && (!c.torch || c.age > TORCH_LIFE)) c.active = false;
    }
  }
  draw(vehicles: AgentSink, props: AgentSink, visible: Visible): void {
    const o = this.tmp;
    for (const c of this.list) {
      if (!c.active || !c.route) continue;
      const r = c.route;
      for (let k = 0; k < 3; k++) {
        const s = c.s - c.dir * k * CONVOY_GAP;
        if (s < 0 || s > r.length) continue;
        along(r, s, o, 0);
        if (!visible(o[0], o[1])) continue;
        const heading = c.dir > 0 ? o[2] : o[2] + Math.PI;
        sink3(vehicles, o[0], o[1], heading, SHAPE_ROVER, 1, k * 0.31, 1.0, 0.86, 0.62, 0, 0.3, 0.28, 0.24);
      }
      if (!c.torch) continue;
      // the torch lane: both sides of the first stretch of the route, burning down after the convoy is gone
      const life = c.age < 1.5 ? c.age / 1.5 : c.age > TORCH_LIFE - 6 ? Math.max(0, (TORCH_LIFE - c.age) / 6) : 1;
      if (life <= 0) continue;
      const span = Math.min(r.length * 0.55, 14);
      for (let s = 1; s < span; s += 1.4) {
        along(r, s, o, 0);
        const nx = Math.cos(o[2]) * 0.85, nz = -Math.sin(o[2]) * 0.85;
        for (let side = -1; side <= 1; side += 2) {
          const x = o[0] + nx * side, z = o[1] + nz * side;
          if (!visible(x, z)) continue;
          sink3(props, x, z, 0, SHAPE_TORCH, life, s * 0.13 + side, 1.0, 0.55, 0.18, 0, 0.12, 0.1, 0.08);
        }
      }
    }
  }
}

function sink3(sink: AgentSink, x: number, z: number, heading: number, shape: number, lamp: number, seed: number, lr: number, lg: number, lb: number, flags: number, br: number, bg: number, bb: number): void {
  sink.push(x, 0, z, heading, 1, shape, lamp, seed, lr, lg, lb, flags, br, bg, bb, 0);
}

/** The map banner at the scout post while Erkundungsfieber is active. */
export function drawBanner(props: AgentSink, post: Site | null, visible: Visible): void {
  if (!post) return;
  const x = post.x + post.w / 2 + 0.25, z = post.z - post.d / 2 + 0.1;
  if (visible(x, z)) props.push(x, 0, z, Math.PI * 0.25, 1, SHAPE_BANNER, 0.8, 0.3, 1.0, 0.7, 0.35, 0, 0.1, 0.1, 0.1, 0);
}

export class Boats {
  private readonly wx = new Float32Array(4); private readonly wz = new Float32Array(4);
  private readonly fx = new Float32Array(4); private readonly fz = new Float32Array(4);
  private readonly t = new Float32Array(4); private readonly dur = new Float32Array(4);
  private n = 0;

  reset(scan: CityScan, rnd: () => number): void {
    this.n = scan.waterCount > 40 ? Math.min(3, Math.floor(scan.waterCount / 120) + 1) : 0;
    for (let i = 0; i < this.n; i++) {
      const c = scan.water[Math.floor(rnd() * scan.waterCount)];
      this.fx[i] = (c % MAP_W) + 0.5; this.fz[i] = Math.floor(c / MAP_W) + 0.5;
      this.retarget(i, scan, rnd);
    }
  }
  private retarget(i: number, scan: CityScan, rnd: () => number): void {
    for (let k = 0; k < 8; k++) {
      const c = scan.water[Math.floor(rnd() * scan.waterCount)];
      const x = (c % MAP_W) + 0.5, z = Math.floor(c / MAP_W) + 0.5;
      const d = Math.hypot(x - this.fx[i], z - this.fz[i]);
      if (d > 3 && d < 24) { this.wx[i] = x; this.wz[i] = z; this.t[i] = 0; this.dur[i] = d / 0.7; return; }
    }
    this.wx[i] = this.fx[i]; this.wz[i] = this.fz[i]; this.t[i] = 0; this.dur[i] = 6;
  }
  update(dt: number, scan: CityScan, rnd: () => number): void {
    for (let i = 0; i < this.n; i++) {
      this.t[i] += dt;
      if (this.t[i] >= this.dur[i] + 4) { this.fx[i] = this.wx[i]; this.fz[i] = this.wz[i]; this.retarget(i, scan, rnd); }
    }
  }
  draw(sink: AgentSink, scan: CityScan, time: number, visible: Visible): void {
    for (let i = 0; i < scan.boats.length && i < 12; i++) {
      const m = scan.boats[i];
      if (!visible(m.x, m.z)) continue;
      const sway = Math.sin(time * 0.4 + i * 2.1) * 0.25;
      sink.push(m.x, 0, m.z, i * 1.3 + sway, 0.95, SHAPE_BOAT, 0.8, i * 0.17, 1.0, 0.72, 0.4, FLAG_ROCK, 0.3, 0.27, 0.24, 0);
    }
    for (let i = 0; i < this.n; i++) {
      const k = smooth(Math.min(1, this.t[i] / this.dur[i]));
      const x = this.fx[i] + (this.wx[i] - this.fx[i]) * k, z = this.fz[i] + (this.wz[i] - this.fz[i]) * k;
      if (!visible(x, z)) continue;
      const heading = Math.atan2(this.wx[i] - this.fx[i], this.wz[i] - this.fz[i]);
      sink.push(x, 0, z, heading, 1.1, SHAPE_BOAT, 1, 0.5 + i * 0.1, 1.0, 0.8, 0.5, FLAG_ROCK, 0.26, 0.3, 0.33, 0);
    }
  }
}

/** Maglev trains: three cars each, shuttling along every Schleife line once its viaduct is restored. */
const CAR = 1.75;
const HALF_TRAIN = CAR * 1.5;
export class Trains {
  private readonly s = new Float32Array(16);     // centre of the middle car, arc length
  private readonly dir = new Float32Array(16);
  private readonly line = new Int32Array(16);
  private readonly dwell = new Float32Array(16);
  private n = 0;
  private readonly tmp = new Float32Array(3);

  reset(scan: CityScan, perLine: number): void {
    this.n = 0;
    scan.maglev.forEach((r, li) => {
      if (r.length < HALF_TRAIN * 2 + 1) return;
      for (let k = 0; k < perLine && this.n < 16; k++) {
        this.line[this.n] = li;
        this.s[this.n] = HALF_TRAIN + (r.length - HALF_TRAIN * 2) * (k / Math.max(1, perLine));
        this.dir[this.n] = k % 2 === 0 ? 1 : -1;
        this.dwell[this.n] = 0;
        this.n++;
      }
    });
  }
  update(dt: number, scan: CityScan): void {
    for (let i = 0; i < this.n; i++) {
      const r = scan.maglev[this.line[i]];
      if (!r) continue;
      if (this.dwell[i] > 0) { this.dwell[i] -= dt; continue; }
      const lo = HALF_TRAIN, hi = r.length - HALF_TRAIN;
      const toEnd = this.dir[i] > 0 ? hi - this.s[i] : this.s[i] - lo;
      const fromStart = hi - lo - toEnd;
      const speed = 0.6 + 5 * Math.min(1, toEnd / 6, fromStart / 6 + 0.15);   // ease into and out of the stations
      this.s[i] += this.dir[i] * speed * dt;
      if (this.s[i] >= hi) { this.s[i] = hi; this.dir[i] = -1; this.dwell[i] = 3; }
      else if (this.s[i] <= lo) { this.s[i] = lo; this.dir[i] = 1; this.dwell[i] = 3; }
    }
  }
  draw(sink: AgentSink, scan: CityScan, visible: Visible): void {
    const o = this.tmp;
    for (let i = 0; i < this.n; i++) {
      const r = scan.maglev[this.line[i]];
      if (!r) continue;
      for (let k = -1; k <= 1; k++) {
        along(r, this.s[i] + k * CAR * this.dir[i], o, 0);
        if (!visible(o[0], o[1])) continue;
        const heading = this.dir[i] > 0 ? o[2] : o[2] + Math.PI;
        sink.push(o[0], 2.62, o[1], heading, 1, -1, k === 1 ? 1 : 0.85, i * 0.2 + k * 0.05, 1.0, 0.78, 0.5, 0, 0.42, 0.45, 0.5, 0);
      }
    }
  }
}
