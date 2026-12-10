// Readability by silhouette (ARCHITECTURE 14.4): 32 x 32 masks from two azimuths, IoU at most 0.8.
import { describe, expect, it } from 'vitest';
import { BUILDING_IDS, LANDMARK_IDS } from '../../src/core/ids';
import { BUILDING_BLUEPRINTS } from '../../src/render/buildings/blueprints/buildings';
import { LANDMARK_BLUEPRINTS } from '../../src/render/buildings/blueprints/landmarks';
import { compile, iou, silhouette, silhouetteIoU } from '../../src/render/buildings/procgen/compile';
import type { MeshTemplate } from '../../src/render/buildings/procgen/mesh';

describe('silhouettes', () => {
  it('the mask rasteriser and IoU behave', () => {
    const t = compile(BUILDING_BLUEPRINTS.wohnturm, 3, 0, 0, 0);
    const m = silhouette(t, 0.6, 2.4, 13);
    const filled = m.reduce((a, b) => a + b, 0);
    expect(m.length).toBe(32 * 32);
    expect(filled).toBeGreaterThan(40);
    expect(filled).toBeLessThan(900);
    expect(iou(m, m)).toBe(1);
    expect(silhouetteIoU(t, t, 3, 3)).toBe(1);
  });
  it('both purposes of every landmark differ (42 final stages)', () => {
    for (const id of LANDMARK_IDS) {
      const bp = LANDMARK_BLUEPRINTS[id], a = compile(bp, 3, 0, 0, 0), b = compile(bp, 4, 0, 0, 0);
      expect(silhouetteIoU(a, b, bp.size[0], bp.size[1]), id).toBeLessThanOrEqual(0.8);
    }
  });
  it('every pair of buildings (type, level) with the same footprint differs', () => {
    const all: { id: string; lv: number; t: MeshTemplate; size: readonly [number, number] }[] = [];
    for (const id of BUILDING_IDS) { const bp = BUILDING_BLUEPRINTS[id]; for (let lv = 1; lv <= bp.levels; lv++) all.push({ id, lv, t: compile(bp, lv, 3, 0, 0), size: bp.size }); }
    const bad: string[] = [];
    let pairs = 0;
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i]!, b = all[j]!;
      if (a.size[0] !== b.size[0] || a.size[1] !== b.size[1]) continue;
      pairs++;
      const v = silhouetteIoU(a.t, b.t, a.size[0], a.size[1]);
      if (v > 0.8) bad.push(`${a.id} L${a.lv} ~ ${b.id} L${b.lv}: ${v.toFixed(2)}`);
    }
    expect(pairs).toBeGreaterThan(500);
    expect(bad).toEqual([]);
  });
});
