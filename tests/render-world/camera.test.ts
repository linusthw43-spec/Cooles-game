// Camera rig math (ARCHITECTURE 14.3): pitch coupled to zoom, bounds, compass, critically damped spring.
import { describe, expect, it } from 'vitest';
import { CameraRig, MAX_DISTANCE, MIN_DISTANCE, PITCH_FAR, PITCH_NEAR, angleDelta, boundsOf, cameraPosition, clampState, compassTarget, pitchOf, springStep } from '../../src/render/world/camera';

describe('pitch and position', () => {
  it('couples the pitch to the zoom: 30 degrees close up, 68 degrees far out, monotonic in between', () => {
    expect(pitchOf(MIN_DISTANCE)).toBeCloseTo(PITCH_NEAR, 9);
    expect(pitchOf(MAX_DISTANCE)).toBeCloseTo(PITCH_FAR, 9);
    expect(pitchOf(1)).toBeCloseTo(PITCH_NEAR, 9);
    let last = 0;
    for (let d = MIN_DISTANCE; d <= MAX_DISTANCE; d += 4) { const p = pitchOf(d); expect(p).toBeGreaterThanOrEqual(last); last = p; }
  });

  it('places the camera at the given distance from the target, south of it at yaw 0', () => {
    const s = { tx: 60, tz: 70, distance: 40, yaw: 0 };
    const p = cameraPosition(s, { x: 0, y: 0, z: 0 });
    expect(Math.hypot(p.x - 60, p.y, p.z - 70)).toBeCloseTo(40, 9);
    expect(p.x).toBeCloseTo(60, 9);
    expect(p.z).toBeGreaterThan(70);
    expect(p.y).toBeCloseTo(Math.sin(pitchOf(40)) * 40, 9);
    const q = cameraPosition({ ...s, yaw: Math.PI / 2 }, { x: 0, y: 0, z: 0 }, 0.3);
    expect(q.x).toBeGreaterThan(60);
    expect(q.z).toBeCloseTo(70, 9);
    expect(q.y).toBeCloseTo(Math.sin(0.3) * 40, 9);
  });
});

describe('bounds', () => {
  it('cover the open districts plus a margin, the whole map without any', () => {
    expect(boundsOf([])).toEqual({ x0: 0, z0: 0, x1: 128, z1: 128 });
    expect(boundsOf([{ x: 44, y: 46, w: 40, h: 40 }])).toEqual({ x0: 38, z0: 40, x1: 90, z1: 92 });
    const two = boundsOf([{ x: 44, y: 46, w: 40, h: 40 }, { x: 0, y: 100, w: 20, h: 28 }]);
    expect(two).toEqual({ x0: -6, z0: 40, x1: 90, z1: 134 });
  });
  it('clamp target and distance', () => {
    const b = boundsOf([{ x: 44, y: 46, w: 40, h: 40 }]);
    expect(clampState({ tx: 0, tz: 500, distance: 3, yaw: 9 }, b)).toEqual({ tx: 38, tz: 92, distance: MIN_DISTANCE, yaw: 9 });
    expect(clampState({ tx: 50, tz: 50, distance: 900, yaw: 0 }, b).distance).toBe(MAX_DISTANCE);
  });
});

describe('compass', () => {
  const Q = Math.PI / 2;
  it('next goes to the following 90 degree step', () => {
    expect(compassTarget(0, 'next')).toBeCloseTo(Q, 9);
    expect(compassTarget(0.3, 'next')).toBeCloseTo(Q, 9);
    expect(compassTarget(Q, 'next')).toBeCloseTo(2 * Q, 9);
    expect(compassTarget(-0.2, 'next')).toBeCloseTo(0, 9);
    expect(compassTarget(3.9 * Q, 'next')).toBeCloseTo(4 * Q, 9);
  });
  it('north takes the shortest way back', () => {
    expect(compassTarget(0.4, 'north')).toBeCloseTo(0, 9);
    expect(compassTarget(3 * Q, 'north')).toBeCloseTo(4 * Q, 9);
    expect(compassTarget(-3 * Q, 'north')).toBeCloseTo(-4 * Q, 9);
    expect(angleDelta(0.1, Math.PI * 2 - 0.1)).toBeCloseTo(-0.2, 9);
    expect(angleDelta(-3, 3)).toBeCloseTo(6 - Math.PI * 2, 9);
  });
});

describe('spring and rig', () => {
  it('is critically damped: reaches the target without overshoot, for any step size', () => {
    for (const dt of [1 / 120, 1 / 60, 1 / 20, 0.25]) {
      const s = { x: 0, v: 0 };
      let max = 0;
      for (let t = 0; t < 2; t += dt) { springStep(s, 10, 16, dt); max = Math.max(max, s.x); }
      expect(max).toBeLessThanOrEqual(10 + 1e-9);
      expect(s.x).toBeCloseTo(10, 3);
    }
  });

  it('direct manipulation moves at once, goals are followed by the spring, bounds always hold', () => {
    const rig = new CameraRig();
    rig.bounds = boundsOf([{ x: 44, y: 46, w: 40, h: 40 }]);
    rig.set({ tx: 64, tz: 66, distance: 30, yaw: 0 });
    expect(rig.moving).toBe(false);
    rig.nudge(5, -3);
    expect([rig.cur.tx, rig.cur.tz, rig.goal.tx]).toEqual([69, 63, 69]);
    rig.nudge(500, 0);
    expect(rig.cur.tx).toBe(90);
    rig.direct(4, 1.2);
    expect([rig.cur.distance, rig.cur.yaw]).toEqual([MIN_DISTANCE, 1.2]);
    rig.goal.distance = 60; rig.goal.tx = -100;
    expect(rig.moving).toBe(true);
    for (let i = 0; i < 240; i++) rig.step(1 / 60);
    expect(rig.cur.distance).toBeCloseTo(60, 3);
    expect(rig.cur.tx).toBeCloseTo(38, 3);
    expect(rig.moving).toBe(false);
  });

  it('a fling glides on and comes to rest; stop() ends it', () => {
    const rig = new CameraRig();
    rig.set({ tx: 64, tz: 64, distance: 30, yaw: 0 });
    rig.fling(30, 0);
    rig.step(1 / 60);
    expect(rig.moving).toBe(true);
    for (let i = 0; i < 600; i++) rig.step(1 / 60);
    expect(rig.cur.tx).toBeGreaterThan(66);
    expect(rig.cur.tx).toBeLessThan(75);
    expect(rig.moving).toBe(false);
    rig.fling(30, 30);
    rig.stop();
    expect(rig.moving).toBe(false);
  });
});
