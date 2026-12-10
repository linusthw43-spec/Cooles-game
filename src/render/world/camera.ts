// Camera rig math (ARCHITECTURE 14.3). Pure: no DOM, no three. Target / yaw / distance, pitch coupled to zoom,
// critically damped spring, bounds from the open districts.
import { MAP_H, MAP_W } from '../../core/constants';
import { clamp } from '../../core/grid';
import type { CameraState } from '../../core/ports';
import type { CellRect } from '../../core/types';

export const MIN_DISTANCE = 12;
export const MAX_DISTANCE = 140;
export const FOV_DEG = 30;
export const PITCH_NEAR = (30 * Math.PI) / 180;
export const PITCH_FAR = (68 * Math.PI) / 180;
const BOUNDS_MARGIN = 6;

export interface Bounds { x0: number; z0: number; x1: number; z1: number }

/** Camera elevation above the ground plane for a zoom distance: 30 degrees close up, 68 degrees at the far end. */
export function pitchOf(distance: number): number {
  const k = clamp((distance - MIN_DISTANCE) / (MAX_DISTANCE - MIN_DISTANCE), 0, 1);
  const eased = 1 - (1 - k) * (1 - k);                                // tilt up quickly, flatten out near the map view
  return PITCH_NEAR + (PITCH_FAR - PITCH_NEAR) * eased;
}

/** World position of the camera for a state. `pitch` overrides the zoom coupling (cinematics, attract mode). */
export function cameraPosition(s: CameraState, out: { x: number; y: number; z: number }, pitch?: number): { x: number; y: number; z: number } {
  const p = pitch ?? pitchOf(s.distance);
  const horizontal = Math.cos(p) * s.distance;
  out.x = s.tx + Math.sin(s.yaw) * horizontal;
  out.y = Math.sin(p) * s.distance;
  out.z = s.tz + Math.cos(s.yaw) * horizontal;
  return out;
}

/** The area the camera target may roam: the bounding box of the given district rects plus a margin; the whole map if none is given. */
export function boundsOf(rects: readonly CellRect[]): Bounds {
  if (rects.length === 0) return { x0: 0, z0: 0, x1: MAP_W, z1: MAP_H };
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const r of rects) {
    x0 = Math.min(x0, r.x); z0 = Math.min(z0, r.y);
    x1 = Math.max(x1, r.x + r.w); z1 = Math.max(z1, r.y + r.h);
  }
  return { x0: Math.max(-BOUNDS_MARGIN, x0 - BOUNDS_MARGIN), z0: Math.max(-BOUNDS_MARGIN, z0 - BOUNDS_MARGIN), x1: Math.min(MAP_W + BOUNDS_MARGIN, x1 + BOUNDS_MARGIN), z1: Math.min(MAP_H + BOUNDS_MARGIN, z1 + BOUNDS_MARGIN) };
}

export function clampState(s: CameraState, b: Bounds): CameraState {
  s.distance = clamp(s.distance, MIN_DISTANCE, MAX_DISTANCE);
  s.tx = clamp(s.tx, b.x0, b.x1);
  s.tz = clamp(s.tz, b.z0, b.z1);
  return s;
}

/** Shortest signed angle from a to b. */
export function angleDelta(a: number, b: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Yaw target of the compass button: the next 90 degree step (clockwise) or the nearest north. */
export function compassTarget(yaw: number, to: 'next' | 'north'): number {
  const quarter = Math.PI / 2;
  if (to === 'north') return Math.round(yaw / (Math.PI * 2)) * Math.PI * 2;
  return (Math.floor(yaw / quarter + 1e-4) + 1) * quarter;
}

/** One axis of a critically damped spring (closed form, stable for any dt). */
export interface Spring { x: number; v: number }
export function springStep(s: Spring, target: number, omega: number, dt: number): void {
  const d = s.x - target;
  const e = Math.exp(-omega * dt);
  const c = s.v + omega * d;
  s.x = target + (d + c * dt) * e;
  s.v = (s.v - c * omega * dt) * e;
  if (Math.abs(s.x - target) < 1e-5 && Math.abs(s.v) < 1e-5) { s.x = target; s.v = 0; }
}

/**
 * The rig: `cur` is what is drawn, `goal` is where it settles. Direct manipulation writes both (the grabbed point stays
 * under the finger); wheel, keys, double-tap, inertia and the bounds move only the goal and the spring follows.
 */
export class CameraRig {
  readonly cur: CameraState = { tx: MAP_W / 2, tz: MAP_H / 2, distance: 46, yaw: 0 };
  readonly goal: CameraState = { tx: MAP_W / 2, tz: MAP_H / 2, distance: 46, yaw: 0 };
  bounds: Bounds = { x0: 0, z0: 0, x1: MAP_W, z1: MAP_H };
  private readonly sx: Spring = { x: 0, v: 0 };
  private readonly sz: Spring = { x: 0, v: 0 };
  private readonly sd: Spring = { x: 0, v: 0 };
  private readonly sy: Spring = { x: 0, v: 0 };
  private vx = 0;                                                    // inertia, world units per second
  private vz = 0;

  /** Jump: both current and goal. */
  set(s: Partial<CameraState>): void {
    Object.assign(this.goal, s);
    clampState(this.goal, this.bounds);
    Object.assign(this.cur, this.goal);
    this.sx.v = this.sz.v = this.sd.v = this.sy.v = 0;
    this.vx = this.vz = 0;
  }

  /** Direct manipulation: move both by a delta. */
  nudge(dx: number, dz: number): void {
    this.goal.tx = this.cur.tx = clamp(this.cur.tx + dx, this.bounds.x0, this.bounds.x1);
    this.goal.tz = this.cur.tz = clamp(this.cur.tz + dz, this.bounds.z0, this.bounds.z1);
    this.sx.v = this.sz.v = 0;
    this.vx = this.vz = 0;
  }

  /** Direct zoom / rotation (pinch, twist): both current and goal. */
  direct(distance: number, yaw: number): void {
    this.goal.distance = this.cur.distance = clamp(distance, MIN_DISTANCE, MAX_DISTANCE);
    this.goal.yaw = this.cur.yaw = yaw;
    this.sd.v = this.sy.v = 0;
  }

  fling(vx: number, vz: number): void { this.vx = vx; this.vz = vz; }
  stop(): void { this.vx = this.vz = 0; Object.assign(this.goal, this.cur); this.sx.v = this.sz.v = this.sd.v = this.sy.v = 0; }

  get moving(): boolean {
    const c = this.cur, g = this.goal;
    return Math.abs(c.tx - g.tx) + Math.abs(c.tz - g.tz) + Math.abs(c.distance - g.distance) + Math.abs(c.yaw - g.yaw) > 1e-4 || this.vx !== 0 || this.vz !== 0;
  }

  step(dtSec: number): void {
    const dt = Math.min(dtSec, 0.25);
    if (this.vx !== 0 || this.vz !== 0) {
      this.goal.tx += this.vx * dt;
      this.goal.tz += this.vz * dt;
      const decay = Math.exp(-dt * 4.5);
      this.vx *= decay; this.vz *= decay;
      if (Math.hypot(this.vx, this.vz) < 0.05) this.vx = this.vz = 0;
    }
    clampState(this.goal, this.bounds);
    const omega = 16;
    this.sx.x = this.cur.tx; springStep(this.sx, this.goal.tx, omega, dt); this.cur.tx = this.sx.x;
    this.sz.x = this.cur.tz; springStep(this.sz, this.goal.tz, omega, dt); this.cur.tz = this.sz.x;
    this.sd.x = this.cur.distance; springStep(this.sd, this.goal.distance, omega, dt); this.cur.distance = this.sd.x;
    this.sy.x = this.cur.yaw; springStep(this.sy, this.goal.yaw, omega * 0.75, dt); this.cur.yaw = this.sy.x;
  }
}
