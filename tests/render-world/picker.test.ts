// Analytic picking (ARCHITECTURE 14.3): ray -> plane Y = 0 -> DDA through the cells with their top heights.
import { describe, expect, it } from 'vitest';
import { cameraPosition } from '../../src/render/world/camera';
import { cellsOnSegment, pickCell, pickPoint, rayGround } from '../../src/render/world/picker';
import type { Ray } from '../../src/render/world/picker';

const flat = (): number => 0;
const rayTo = (ox: number, oy: number, oz: number, tx: number, ty: number, tz: number): Ray => ({ ox, oy, oz, dx: tx - ox, dy: ty - oy, dz: tz - oz });

describe('rayGround', () => {
  it('hits the plane Y = 0', () => {
    const g = rayGround(rayTo(10, 20, 30, 14, 0, 22))!;
    expect(g.x).toBeCloseTo(14, 9);
    expect(g.z).toBeCloseTo(22, 9);
  });
  it('returns null for rays that do not go down', () => {
    expect(rayGround({ ox: 0, oy: 5, oz: 0, dx: 1, dy: 0, dz: 0 })).toBeNull();
    expect(rayGround({ ox: 0, oy: 5, oz: 0, dx: 0, dy: 1, dz: 0 })).toBeNull();
  });
});

describe('pickCell', () => {
  it('picks the ground cell on a flat world', () => {
    expect(pickCell(rayTo(60, 40, 90, 64.3, 0, 70.8), flat)).toEqual({ x: 64, y: 70, top: false });
  });

  it('returns null outside the map and above the horizon', () => {
    expect(pickCell(rayTo(60, 40, 90, -3.5, 0, 70), flat)).toBeNull();
    expect(pickCell(rayTo(60, 40, 90, 64, 0, 130), flat)).toBeNull();
    expect(pickCell({ ox: 60, oy: 40, oz: 90, dx: 0, dy: 0.2, dz: -1 }, flat)).toBeNull();
  });

  it('a tall building in front of the ground cell is hit first', () => {
    const tower = (x: number, y: number): number => (x === 64 && y === 72 ? 8 : 0);
    // camera in the south looking north: the ray reaches the ground at z = 68.5 but passes through the tower's column at z = 72 .. 73
    const r = rayTo(64.5, 20, 88.5, 64.5, 0, 68.5);
    expect(pickCell(r, flat)).toEqual({ x: 64, y: 68, top: false });
    expect(pickCell(r, tower)).toEqual({ x: 64, y: 72, top: true });
  });

  it('a low building does not catch a ray that passes above it', () => {
    const hut = (x: number, y: number): number => (x === 64 && y === 72 ? 1.5 : 0);
    expect(pickCell(rayTo(64.5, 20, 88.5, 64.5, 0, 68.5), hut)).toEqual({ x: 64, y: 68, top: false });
  });

  it('picks the building standing on the ground cell itself (roof)', () => {
    const block = (x: number, y: number): number => (x === 30 && y === 30 ? 4 : 0);
    expect(pickCell(rayTo(30.5, 50, 30.6, 30.5, 0, 30.5), block)).toEqual({ x: 30, y: 30, top: true });
  });

  it('agrees with the camera rig: the screen centre picks the camera target', () => {
    const pos = cameraPosition({ tx: 70.5, tz: 61.5, distance: 40, yaw: 0.7 }, { x: 0, y: 0, z: 0 });
    expect(pickCell(rayTo(pos.x, pos.y, pos.z, 70.5, 0, 61.5), flat)).toEqual({ x: 70, y: 61, top: false });
  });

  it('works for diagonal rays in all four directions', () => {
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
      const wall = (x: number, y: number): number => (x === 64 + sx * 3 && y === 64 + sz * 3 ? 10 : 0);
      const r = rayTo(64.5 + sx * 12, 14, 64.5 + sz * 12, 64.5, 0, 64.5);
      expect(pickCell(r, wall)).toEqual({ x: 64 + sx * 3, y: 64 + sz * 3, top: true });
    }
  });
});

describe('pickPoint (pickups and Quellen, 28 px)', () => {
  const pts = [{ x: 100, y: 100, visible: true }, { x: 130, y: 100, visible: true }, { x: 300, y: 300, visible: false }];
  it('takes the nearest visible point within the radius', () => {
    expect(pickPoint(pts, 112, 100)).toBe(0);
    expect(pickPoint(pts, 118, 100)).toBe(1);
    expect(pickPoint(pts, 100, 128)).toBe(0);
  });
  it('misses beyond 28 px and ignores hidden points', () => {
    expect(pickPoint(pts, 100, 129)).toBe(-1);
    expect(pickPoint(pts, 300, 300)).toBe(-1);
    expect(pickPoint([], 0, 0)).toBe(-1);
  });
});

describe('cellsOnSegment (sweep)', () => {
  it('visits every cell a fast swipe crosses, in order, without gaps', () => {
    const cells = cellsOnSegment(10.5, 20.5, 16.5, 22.5);
    expect(cells[0]).toBe(20 * 128 + 10);
    expect(cells[cells.length - 1]).toBe(22 * 128 + 16);
    for (let i = 1; i < cells.length; i++) {
      const a = cells[i - 1]!, b = cells[i]!;
      expect(Math.abs((a % 128) - (b % 128)) + Math.abs(Math.floor(a / 128) - Math.floor(b / 128))).toBe(1);
    }
    expect(new Set(cells).size).toBe(cells.length);
  });
  it('a point is one cell; cells outside the map are dropped', () => {
    expect(cellsOnSegment(5.2, 5.7, 5.3, 5.8)).toEqual([5 * 128 + 5]);
    expect(cellsOnSegment(-2.5, 3.5, 1.5, 3.5)).toEqual([3 * 128, 3 * 128 + 1]);
  });
});
