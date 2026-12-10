// LOD selection (binding rule of ARCHITECTURE 14.2), frustum visibility and the render-world draw-call column.
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { QUALITY } from '../../src/render/shared';
import { cameraPosition, pitchOf } from '../../src/render/world/camera';
import { POST_PASSES, WORLD_DRAW_CALL_BUDGET, selectLod0, selectVisible, selectVisibleFrustum, worldDrawCalls } from '../../src/render/world/lod';

const ALL = Array.from({ length: 64 }, (_, i) => i);
const PRESETS = ['low', 'medium', 'high'] as const;
const cheb = (c: number, tx: number, tz: number): number => Math.max(Math.abs((c % 8) - Math.floor(tx / 16)), Math.abs(Math.floor(c / 8) - Math.floor(tz / 16)));

/** View-projection matrix of the game camera for a camera state, as the facade builds it. */
function viewProjection(cam: { tx: number; tz: number; distance: number; yaw: number }, aspect: number): number[] {
  const c = new THREE.PerspectiveCamera(aspect >= 1 ? 30 : 50, aspect, 0.5, 1200);
  const p = cameraPosition(cam, { x: 0, y: 0, z: 0 }, pitchOf(cam.distance));
  c.position.set(p.x, p.y, p.z);
  c.lookAt(cam.tx, 0, cam.tz);
  c.updateMatrixWorld();
  c.updateProjectionMatrix();
  return new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).elements.slice();
}

describe('selectLod0', () => {
  it('is empty beyond lod0Distance on every preset', () => {
    for (const p of PRESETS) {
      const q = QUALITY[p];
      expect(selectLod0(ALL, { tx: 64, tz: 64, distance: q.lod0Distance + 0.01 }, q)).toEqual([]);
      expect(selectLod0(ALL, { tx: 64, tz: 64, distance: q.lod0Distance }, q).length).toBeGreaterThan(0);
    }
  });

  it('only takes chunks within lod0Radius (Chebyshev) of the target chunk, at most lod0MaxChunks, nearest first', () => {
    for (const p of PRESETS) {
      const q = QUALITY[p];
      const cam = { tx: 70, tz: 59, distance: 30 };
      const lod0 = selectLod0(ALL, cam, q);
      expect(lod0.length).toBeLessThanOrEqual(q.lod0MaxChunks);
      expect(lod0.length).toBe(Math.min(q.lod0MaxChunks, ALL.filter((c) => cheb(c, cam.tx, cam.tz) <= q.lod0Radius).length));
      for (const c of lod0) expect(cheb(c, cam.tx, cam.tz)).toBeLessThanOrEqual(q.lod0Radius);
      const d = (c: number): number => Math.hypot(((c % 8) + 0.5) * 16 - cam.tx, (Math.floor(c / 8) + 0.5) * 16 - cam.tz);
      for (let i = 1; i < lod0.length; i++) expect(d(lod0[i]!)).toBeGreaterThanOrEqual(d(lod0[i - 1]!) - 1e-9);
      expect(lod0[0]).toBe(Math.floor(cam.tz / 16) * 8 + Math.floor(cam.tx / 16));
    }
  });

  it('is a subset of the visible chunks and deterministic', () => {
    const visible = [27, 28, 35, 36, 44, 0];
    const a = selectLod0(visible, { tx: 64, tz: 64, distance: 20 }, QUALITY.medium);
    expect(a.every((c) => visible.includes(c))).toBe(true);
    expect(a).not.toContain(0);                                           // four chunks away: outside the medium radius of 3
    expect(selectLod0([...visible].reverse(), { tx: 64, tz: 64, distance: 20 }, QUALITY.medium)).toEqual(a);
  });

  it('clamps a target outside the map to the border chunk', () => {
    expect(selectLod0(ALL, { tx: -20, tz: 300, distance: 20 }, QUALITY.low)).toContain(56);
  });

  it('a recorded late-game layout stays inside the building budget on every preset and distance', () => {
    for (const p of PRESETS) {
      const q = QUALITY[p];
      for (const distance of [20, 60, 140]) {
        for (const [tx, tz] of [[64, 64], [20, 30], [110, 100], [0, 127]] as const) {
          const visible = selectVisibleFrustum(viewProjection({ tx, tz, distance, yaw: 0.4 }, 915 / 412), 24, []);
          const lod0 = selectLod0(visible, { tx, tz, distance }, q);
          expect(lod0.length * q.meshesPerChunk).toBeLessThanOrEqual(q.lod0MaxChunks * q.meshesPerChunk);
          if (distance === 140) expect(lod0).toEqual([]);
        }
      }
    }
  });
});

describe('visibility', () => {
  it('the frustum test keeps what the camera looks at and drops what lies behind it', () => {
    const cam = { tx: 64, tz: 64, distance: 30, yaw: 0 };                 // camera south of the target, looking north
    const vis = selectVisibleFrustum(viewProjection(cam, 412 / 915), 24, []);
    expect(vis).toContain(4 * 8 + 4);
    expect(vis).toContain(3 * 8 + 3);
    expect(vis).not.toContain(7 * 8 + 4);                                  // far behind the camera
    expect(vis.length).toBeLessThan(64);
    expect([...vis].sort((a, b) => a - b)).toEqual(vis);
  });

  it('sees the whole map from the far end of the zoom', () => {
    const vis = selectVisibleFrustum(viewProjection({ tx: 64, tz: 64, distance: 140, yaw: 0 }, 915 / 412), 24, []);
    expect(vis.length).toBeGreaterThanOrEqual(40);
  });

  it('reuses the output array', () => {
    const out = [1, 2, 3];
    expect(selectVisibleFrustum(viewProjection({ tx: 64, tz: 64, distance: 30, yaw: 0 }, 1), 24, out)).toBe(out);
    expect(selectVisible({ tx: 64, tz: 64, distance: 12 }).length).toBeGreaterThan(0);
    expect(selectVisible({ tx: 64, tz: 64, distance: 140 })).toHaveLength(64);
  });
});

describe('draw-call column of render-world (14.2): at most 6 / 8 / 14', () => {
  it('holds in the worst case on every preset: water in view, the Daemmer present, the overlay batch drawn', () => {
    for (const p of PRESETS) {
      const worst = worldDrawCalls(QUALITY[p], { water: true, daemmer: true, overlay: true });
      expect(worst, p).toBeLessThanOrEqual(WORLD_DRAW_CALL_BUDGET[p]);
    }
    expect(worldDrawCalls(QUALITY.low, { water: true, daemmer: true, overlay: true })).toBe(5);
    expect(worldDrawCalls(QUALITY.medium, { water: true, daemmer: true, overlay: true })).toBe(6);
    expect(worldDrawCalls(QUALITY.high, { water: true, daemmer: true, overlay: true })).toBe(7 + POST_PASSES);
  });

  it('shrinks when an ending removed the Daemmer or nothing is overlaid', () => {
    expect(worldDrawCalls(QUALITY.high, { water: false, daemmer: false, overlay: false })).toBe(2 + POST_PASSES);
    expect(worldDrawCalls(QUALITY.low, { water: false, daemmer: false, overlay: false })).toBe(2);
  });

  it('the owner columns still sum below the hard cap', () => {
    const buildings = { low: 44, medium: 86, high: 110 }, life = { low: 8, medium: 12, high: 16 };
    for (const p of PRESETS) expect(WORLD_DRAW_CALL_BUDGET[p] + buildings[p] + life[p]).toBeLessThanOrEqual(QUALITY[p].maxDrawCalls);
  });
});
