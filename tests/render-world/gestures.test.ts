// Gesture recogniser (ARCHITECTURE 14.3): a pure state machine, driven here with synthetic pointer samples.
import { describe, expect, it } from 'vitest';
import { DOUBLE_TAP_MS, GestureRecognizer, LONG_PRESS_MS, TAP_MS, TWIST_DEAD_ZONE } from '../../src/render/world/gestures';
import type { GestureAction } from '../../src/render/world/gestures';

const kinds = (a: GestureAction[]): string[] => a.map((x) => x.k);
const DEG = Math.PI / 180;

/** Two fingers on a circle of radius r around (200, 300), turned by `deg`. */
function pair(r: number, deg: number): [[number, number], [number, number]] {
  const c = Math.cos(deg * DEG) * r, s = Math.sin(deg * DEG) * r;
  return [[200 - c, 300 - s], [200 + c, 300 + s]];
}
/** Plays key frames [radius, degrees] with both fingers, finely interpolated and one finger per event like real pointer events. */
function twoFinger(rec: GestureRecognizer, steps: [number, number][], shift: [number, number] = [0, 0]): GestureAction[] {
  const out: GestureAction[] = [];
  const [a0, b0] = pair(steps[0]![0], steps[0]![1]);
  out.push(...rec.down(1, a0[0], a0[1], 0), ...rec.down(2, b0[0], b0[1], 5));
  let t = 10;
  const SUB = 24, total = (steps.length - 1) * SUB;
  let n = 0;
  for (let i = 1; i < steps.length; i++) {
    for (let k = 1; k <= SUB; k++) {
      const f = k / SUB;
      n++;
      const [a, b] = pair(steps[i - 1]![0] + (steps[i]![0] - steps[i - 1]![0]) * f, steps[i - 1]![1] + (steps[i]![1] - steps[i - 1]![1]) * f);
      const sx = (shift[0] * n) / total, sy = (shift[1] * n) / total;
      out.push(...rec.move(1, a[0] + sx, a[1] + sy, t), ...rec.move(2, b[0] + sx, b[1] + sy, t + 1));
      t += 8;
    }
  }
  out.push(...rec.up(1, 0, 0, t), ...rec.up(2, 0, 0, t + 5));
  return out;
}
const twistSum = (a: GestureAction[]): number => a.reduce((s, x) => s + (x.k === 'twist' ? x.angle : 0), 0);
const pinchProduct = (a: GestureAction[]): number => a.reduce((s, x) => s * (x.k === 'pinch' ? x.factor : 1), 1);

describe('one finger', () => {
  it('reports a tap below 250 ms and 10 px', () => {
    const rec = new GestureRecognizer();
    rec.down(1, 100, 100, 0);
    rec.move(1, 104, 103, 40);
    expect(rec.up(1, 104, 103, 120)).toEqual([{ k: 'tap', x: 100, y: 100 }]);
    expect(rec.active).toBe(false);
  });

  it('does not tap after 250 ms or beyond 10 px', () => {
    const slow = new GestureRecognizer();
    slow.down(1, 100, 100, 0);
    expect(kinds(slow.up(1, 100, 100, TAP_MS + 30))).toEqual([]);
    const far = new GestureRecognizer();
    far.down(1, 100, 100, 0);
    const moved = far.move(1, 100, 112, 30);
    expect(kinds(moved)).toEqual(['dragStart', 'drag']);
    expect(kinds(far.up(1, 100, 112, 300))).toEqual(['dragEnd', 'gesture']);
  });

  it('fires the long-press once after 450 ms and then no tap', () => {
    const rec = new GestureRecognizer();
    rec.down(1, 50, 60, 1000);
    expect(rec.poll(1000 + LONG_PRESS_MS - 1)).toEqual([]);
    expect(rec.poll(1000 + LONG_PRESS_MS)).toEqual([{ k: 'longPress', x: 50, y: 60 }]);
    expect(rec.poll(1000 + LONG_PRESS_MS + 100)).toEqual([]);
    expect(rec.up(1, 50, 60, 1000 + LONG_PRESS_MS + 150)).toEqual([]);
  });

  it('a drag cancels the long-press and ends with a fling velocity and one pan gesture', () => {
    const rec = new GestureRecognizer();
    rec.down(1, 100, 100, 0);
    const all: GestureAction[] = [];
    for (let i = 1; i <= 10; i++) all.push(...rec.move(1, 100 + i * 10, 100, i * 10));
    expect(rec.poll(600)).toEqual([]);
    const end = rec.up(1, 200, 100, 105);
    const dragEnd = end.find((a) => a.k === 'dragEnd');
    expect(dragEnd && dragEnd.k === 'dragEnd' && dragEnd.vx).toBeGreaterThan(500);
    expect(end.filter((a) => a.k === 'gesture')).toEqual([{ k: 'gesture', kind: 'pan' }]);
    expect(all[0]).toEqual({ k: 'dragStart', x: 100, y: 100 });
  });

  it('a finger that rests before lifting does not fling', () => {
    const rec = new GestureRecognizer();
    rec.down(1, 100, 100, 0);
    for (let i = 1; i <= 5; i++) rec.move(1, 100 + i * 10, 100, i * 10);
    const end = rec.up(1, 150, 100, 400);
    expect(end[0]).toMatchObject({ k: 'dragEnd', vx: 0, vy: 0 });
  });

  it('a cancelled pointer neither taps nor flings', () => {
    const rec = new GestureRecognizer();
    rec.down(1, 10, 10, 0);
    expect(rec.cancel(1, 50)).toEqual([]);
    expect(rec.active).toBe(false);
  });
});

describe('two fingers: pinch and the twist dead zone', () => {
  it('only zooms while the twist stays below 15 degrees', () => {
    const rec = new GestureRecognizer();
    const out = twoFinger(rec, [[60, 0], [80, 4], [100, 9], [120, 14]]);
    expect(out.some((a) => a.k === 'twist')).toBe(false);
    expect(pinchProduct(out)).toBeCloseTo(0.5, 5);                       // fingers twice as far apart: half the distance
    expect(out.filter((a) => a.k === 'gesture')).toEqual([{ k: 'gesture', kind: 'zoom' }]);
  });

  it('starts rotating once the angle has changed by 15 degrees since touch-down, then zoom and rotation both apply', () => {
    const rec = new GestureRecognizer();
    const out = twoFinger(rec, [[100, 0], [100, 8], [100, 16], [110, 26], [120, 40]]);
    expect(rec.isRotating).toBe(false);                                   // reset when the fingers lift
    // the dead zone itself is swallowed: only what comes after 15 degrees turns the camera
    expect(twistSum(out)).toBeGreaterThan(24 * DEG);
    expect(twistSum(out)).toBeLessThan(40 * DEG - TWIST_DEAD_ZONE + 1e-9);
    expect(pinchProduct(out)).toBeCloseTo(100 / 120, 5);
    expect(out.filter((a) => a.k === 'gesture').map((a) => (a.k === 'gesture' ? a.kind : ''))).toEqual(['zoom', 'rotate']);
  });

  it('a slow twist that never leaves the dead zone accumulates from touch-down, not per sample', () => {
    const rec = new GestureRecognizer();
    const out = twoFinger(rec, [[100, 0], [100, 5], [100, 10], [100, 14.5], [100, 20]]);
    expect(twistSum(out)).toBeGreaterThan(4 * DEG);                       // what lies beyond 15 degrees, and nothing of the dead zone
    expect(twistSum(out)).toBeLessThan(5 * DEG + 1e-9);
  });

  it('ignores twist completely with the rotation lock', () => {
    const rec = new GestureRecognizer();
    rec.rotationLock = true;
    const out = twoFinger(rec, [[100, 0], [100, 20], [130, 45], [130, 80]]);
    expect(out.some((a) => a.k === 'twist')).toBe(false);
    expect(out.filter((a) => a.k === 'gesture')).toEqual([{ k: 'gesture', kind: 'zoom' }]);
    expect(pinchProduct(out)).toBeCloseTo(100 / 130, 5);
  });

  it('reports the moving midpoint so that the pinch can pan', () => {
    const rec = new GestureRecognizer();
    const out = twoFinger(rec, [[50, 0], [50, 0]], [30, 40]);
    const pinches = out.filter((a) => a.k === 'pinch');
    const last = pinches[pinches.length - 1]!;
    expect(last.k === 'pinch' && [last.cx, last.cy]).toEqual([230, 340]);
    expect(out.some((a) => a.k === 'twist')).toBe(false);
    expect(out.filter((a) => a.k === 'gesture')).toEqual([{ k: 'gesture', kind: 'pan' }]);
  });

  it('the second finger ends a running drag; the remaining finger pans on but cannot tap', () => {
    const rec = new GestureRecognizer();
    rec.down(1, 100, 100, 0);
    rec.move(1, 100, 130, 20);
    expect(kinds(rec.down(2, 200, 100, 30))).toEqual(['dragEnd']);
    expect(kinds(rec.up(2, 200, 100, 60))).toEqual(['dragStart']);
    expect(kinds(rec.up(1, 100, 130, 80))).toContain('dragEnd');
    expect(kinds(rec.up(1, 100, 130, 80))).toEqual([]);
  });
});

describe('double-tap', () => {
  const tap = (rec: GestureRecognizer, t: number): GestureAction[] => { rec.down(1, 150, 200, t); return rec.up(1, 150, 200, t + 60); };

  it('a plain double-tap is one zoom step', () => {
    const rec = new GestureRecognizer();
    expect(kinds(tap(rec, 0))).toEqual(['tap']);
    rec.down(1, 155, 204, 200);
    expect(rec.up(1, 155, 204, 260)).toEqual([{ k: 'doubleTap', x: 155, y: 204 }, { k: 'gesture', kind: 'zoom' }]);
  });

  it('double-tap-and-drag zooms: up zooms out, down zooms in, about the point of the second tap', () => {
    const rec = new GestureRecognizer();
    tap(rec, 0);
    rec.down(1, 150, 200, 180);
    const down = [...rec.move(1, 150, 230, 220), ...rec.move(1, 150, 280, 260)];
    expect(kinds(down)).toEqual(['zoomDrag', 'zoomDrag']);
    expect(down.every((a) => a.k === 'zoomDrag' && a.factor < 1 && a.x === 150 && a.y === 200)).toBe(true);
    const up = rec.move(1, 150, 180, 300);
    expect(up[0]!.k === 'zoomDrag' && up[0]!.factor).toBeGreaterThan(1);
    expect(rec.poll(2000)).toEqual([]);                                  // no long-press while zooming
    expect(rec.up(1, 150, 180, 2100)).toEqual([{ k: 'gesture', kind: 'zoom' }]);
  });

  it('a second tap that comes too late or too far away is just a tap', () => {
    const late = new GestureRecognizer();
    tap(late, 0);
    late.down(1, 150, 200, 60 + DOUBLE_TAP_MS + 20);
    expect(kinds(late.up(1, 150, 200, 60 + DOUBLE_TAP_MS + 80))).toEqual(['tap']);
    const far = new GestureRecognizer();
    tap(far, 0);
    far.down(1, 250, 200, 150);
    expect(kinds(far.up(1, 250, 200, 200))).toEqual(['tap']);
  });
});

describe('mouse', () => {
  it('left-drag pans, right-drag rotates, a click taps without arming a double-tap', () => {
    const rec = new GestureRecognizer();
    rec.down(1, 10, 10, 0, { mouse: true, button: 0 });
    expect(kinds(rec.move(1, 40, 10, 10))).toEqual(['dragStart', 'drag']);
    rec.up(1, 40, 10, 20);
    rec.down(1, 10, 10, 100, { mouse: true, button: 2 });
    const r = rec.move(1, 60, 10, 120);
    expect(kinds(r)).toEqual(['twist']);
    expect(rec.up(1, 60, 10, 140)).toEqual([{ k: 'gesture', kind: 'rotate' }]);
    rec.down(1, 5, 5, 200, { mouse: true, button: 0 });
    expect(kinds(rec.up(1, 5, 5, 230))).toEqual(['tap']);
    rec.down(1, 5, 5, 300, { mouse: true, button: 0 });
    expect(kinds(rec.up(1, 5, 5, 330))).toEqual(['tap']);
  });

  it('right-drag does nothing with the rotation lock', () => {
    const rec = new GestureRecognizer();
    rec.rotationLock = true;
    rec.down(1, 10, 10, 0, { mouse: true, button: 2 });
    expect(rec.move(1, 80, 10, 20)).toEqual([]);
  });
});
