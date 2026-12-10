// Citizens and everyone else on foot (ARCHITECTURE 14.5, 14.6). Pure structure-of-arrays simulation: walkers follow the
// street graph toward destinations weighted by the time of day; children with lanterns walk to the Saum; Echos walk
// as light after the Abend ending; scrap carts roll under the Bergungspraemie. Standing roles (queues at depots,
// people on the roofs, musicians) are placed by the layer and only animated here. No allocation after construction.
import { MAP_W } from '../../core/constants';
import { DEST_HOME, DEST_PLAZA, DEST_SAUM, UNREACHABLE } from './streets';
import type { StreetNet } from './streets';

export const ROLE_WALKER = 0, ROLE_CHILD = 1, ROLE_LIGHT = 2, ROLE_CART = 3;
export const ROLE_COUNT = 4;

/** Destination weights over the day (phase01: 0 morning .. 1 next morning, from the day clock). */
export function destWeights(dayPhase01: number, out: Float32Array): Float32Array {
  const h = dayPhase01;
  // home · work · plaza · saum (children only)
  if (h < 0.08) w4(out, 0.35, 0.5, 0.15);                 // morning: out to work
  else if (h < 0.42) w4(out, 0.15, 0.6, 0.25);            // day
  else if (h < 0.6) w4(out, 0.25, 0.2, 0.55);             // dusk and evening: the plazas fill
  else if (h < 0.9) w4(out, 0.7, 0.08, 0.22);             // night: home
  else w4(out, 0.45, 0.4, 0.15);                          // dawn
  return out;
}
function w4(out: Float32Array, home: number, work: number, plaza: number): void {
  out[0] = home; out[1] = work; out[2] = plaza; out[3] = 0;
}

export class Crowd {
  readonly cap: number;
  readonly active: Uint8Array;
  readonly role: Uint8Array;
  readonly cell: Int32Array;
  readonly prev: Int32Array;
  readonly next: Int32Array;
  readonly t: Float32Array;          // progress cell -> next
  readonly speed: Float32Array;      // cells per second
  readonly lane: Float32Array;       // lateral offset
  readonly dest: Uint8Array;
  readonly wait: Float32Array;       // seconds standing still
  readonly fade: Float32Array;       // 0..1 appear / disappear
  readonly dying: Uint8Array;
  readonly seed: Float32Array;       // 0..1 per agent
  readonly anim: Float32Array;       // walk cycle
  readonly x: Float32Array;
  readonly z: Float32Array;
  readonly heading: Float32Array;
  readonly lamp: Float32Array;       // rgb per agent
  /** Live agents per role. */
  readonly live = new Int32Array(ROLE_COUNT);
  private readonly weights = new Float32Array(4);
  private readonly staying = new Int32Array(ROLE_COUNT);
  private spawnAcc = 0;

  constructor(cap: number) {
    this.cap = cap;
    this.active = new Uint8Array(cap); this.role = new Uint8Array(cap);
    this.cell = new Int32Array(cap); this.prev = new Int32Array(cap); this.next = new Int32Array(cap);
    this.t = new Float32Array(cap); this.speed = new Float32Array(cap); this.lane = new Float32Array(cap);
    this.dest = new Uint8Array(cap); this.wait = new Float32Array(cap); this.fade = new Float32Array(cap);
    this.dying = new Uint8Array(cap); this.seed = new Float32Array(cap); this.anim = new Float32Array(cap);
    this.x = new Float32Array(cap); this.z = new Float32Array(cap); this.heading = new Float32Array(cap);
    this.lamp = new Float32Array(cap * 3);
  }

  clear(): void {
    this.active.fill(0);
    this.live.fill(0);
  }

  /**
   * Advances everyone by dt seconds. `targets[role]` is the wanted head count; the crowd grows by at most a few agents
   * per second (they fade in on a lit street) and shrinks by letting agents fade out where they are.
   */
  update(dt: number, net: StreetNet, targets: Int32Array, dayPhase01: number, rnd: () => number, lampOf: (cell: number, out: Float32Array, o: number) => void): void {
    const cap = this.cap;
    const staying = this.staying;
    staying.fill(0);
    for (let i = 0; i < cap; i++) if (this.active[i] && !this.dying[i]) staying[this.role[i]]++;
    // shrink: fade out surplus agents where they are
    for (let role = 0; role < ROLE_COUNT; role++) {
      let surplus = staying[role] - targets[role];
      for (let i = 0; i < cap && surplus > 0; i++) {
        if (this.active[i] && this.role[i] === role && !this.dying[i]) { this.dying[i] = 1; surplus--; staying[role]--; }
      }
    }
    // grow: a few spawns per second (they fade in on a lit street)
    this.spawnAcc = Math.min(40, this.spawnAcc + dt * 14);
    if (net.count > 0) {
      for (let role = 0; role < ROLE_COUNT; role++) {
        while (staying[role] < targets[role] && this.spawnAcc >= 1) {
          if (!this.spawn(role, net, dayPhase01, rnd, lampOf)) break;
          staying[role]++;
          this.spawnAcc -= 1;
        }
      }
    }
    destWeights(dayPhase01, this.weights);
    for (let i = 0; i < cap; i++) {
      if (!this.active[i]) continue;
      // fades
      if (this.dying[i] || !net.walk[this.cell[i]]) {
        this.dying[i] = 1;
        this.fade[i] -= dt * 1.6;
        if (this.fade[i] <= 0) { this.active[i] = 0; this.live[this.role[i]]--; continue; }
      } else if (this.fade[i] < 1) this.fade[i] = Math.min(1, this.fade[i] + dt * 1.2);
      this.move(i, dt, net, rnd);
    }
  }

  /** Fills the street with the wanted crowd at once (after a rebuild). */
  populate(net: StreetNet, targets: Int32Array, dayPhase01: number, rnd: () => number, lampOf: (cell: number, out: Float32Array, o: number) => void): void {
    this.clear();
    if (net.count === 0) return;
    for (let role = 0; role < ROLE_COUNT; role++) {
      for (let k = 0; k < targets[role]; k++) {
        if (!this.spawn(role, net, dayPhase01, rnd, lampOf)) break;
        const i = this.lastSpawn;
        this.fade[i] = 1;
        this.t[i] = rnd();
        this.place(i);
      }
    }
  }


  private lastSpawn = -1;
  private spawn(role: number, net: StreetNet, dayPhase01: number, rnd: () => number, lampOf: (cell: number, out: Float32Array, o: number) => void): boolean {
    let i = -1;
    for (let k = 0; k < this.cap; k++) if (!this.active[k]) { i = k; break; }
    if (i < 0) return false;
    // children start near homes and plazas; everyone else anywhere on the lit streets
    let cell = net.cells[Math.floor(rnd() * net.count)];
    if (role === ROLE_CHILD) {
      for (let tries = 0; tries < 6; tries++) {
        const c = net.cells[Math.floor(rnd() * net.count)];
        if (net.dist(c, DEST_SAUM) >= 4 && net.dist(c, DEST_SAUM) !== UNREACHABLE) { cell = c; break; }
      }
    }
    this.active[i] = 1;
    this.role[i] = role;
    this.cell[i] = cell;
    this.prev[i] = -1;
    this.next[i] = cell;
    this.t[i] = 1;
    this.lane[i] = (rnd() - 0.5) * 0.5;
    this.speed[i] = role === ROLE_CHILD ? 1.05 + rnd() * 0.3 : role === ROLE_CART ? 0.55 + rnd() * 0.15 : role === ROLE_LIGHT ? 0.5 + rnd() * 0.2 : 0.55 + rnd() * 0.35;
    this.dest[i] = role === ROLE_CHILD ? DEST_SAUM : this.pickDest(dayPhase01, rnd, net);
    this.wait[i] = 0;
    this.fade[i] = 0;
    this.dying[i] = 0;
    this.seed[i] = rnd();
    this.anim[i] = rnd() * 6.28;
    lampOf(cell, this.lamp, i * 3);
    this.live[role]++;
    this.lastSpawn = i;
    this.place(i);
    return true;
  }

  private pickDest(dayPhase01: number, rnd: () => number, net: StreetNet): number {
    destWeights(dayPhase01, this.weights);
    let total = 0;
    for (let d = 0; d < 3; d++) if (net.hasDest[d]) total += this.weights[d];
    if (total <= 0) return DEST_PLAZA;
    let r = rnd() * total;
    for (let d = 0; d < 3; d++) {
      if (!net.hasDest[d]) continue;
      r -= this.weights[d];
      if (r <= 0) return d;
    }
    return DEST_HOME;
  }

  private move(i: number, dt: number, net: StreetNet, rnd: () => number): void {
    if (this.wait[i] > 0) {
      this.wait[i] -= dt;
      if (this.wait[i] <= 0 && this.role[i] !== ROLE_CHILD) this.dest[i] = this.pickDest(this.weightsPhase, rnd, net);
      this.place(i);
      return;
    }
    this.t[i] += dt * this.speed[i];
    this.anim[i] += dt * this.speed[i] * 9;
    while (this.t[i] >= 1) {
      this.t[i] -= 1;
      const at = this.next[i];
      this.prev[i] = this.cell[i];
      this.cell[i] = at;
      if (net.dist(at, this.dest[i]) === 0 && rnd() < 0.7) {
        // arrived: stand a while (children stay at the Saum holding their lanterns up)
        this.wait[i] = this.role[i] === ROLE_CHILD ? 1e9 : 2 + rnd() * 7;
        this.next[i] = at;
        this.t[i] = 0;
        break;
      }
      const nx = net.next(at, this.prev[i], this.dest[i], rnd());
      if (nx < 0) { this.next[i] = at; this.wait[i] = 1 + rnd() * 2; this.t[i] = 0; break; }
      this.next[i] = nx;
    }
    this.place(i);
  }
  /** Phase used for re-picking destinations; set by the layer once per frame. */
  weightsPhase = 0.3;

  /** World position and heading from cell, next cell and progress. */
  private place(i: number): void {
    const a = this.cell[i], b = this.next[i];
    const ax = a % MAP_W, ay = (a - ax) / MAP_W;
    const bx = b % MAP_W, by = (b - bx) / MAP_W;
    const t = this.t[i] > 1 ? 1 : this.t[i];
    const dx = bx - ax, dy = by - ay;
    // lane offset perpendicular to the walking direction keeps passers-by apart
    const px = -dy * this.lane[i], py = dx * this.lane[i];
    this.x[i] = ax + 0.5 + dx * t + px;
    this.z[i] = ay + 0.5 + dy * t + py;
    if (dx !== 0 || dy !== 0) this.heading[i] = Math.atan2(dx, dy);
  }
}
