// Analytic picking (ARCHITECTURE 14.3). Pure math: ray -> plane Y = 0 -> DDA through the cells along the ray using the
// top heights, so that a tall building in front of a cell is hit first. The world is flat: no terrain stepping.
import { MAP_H, MAP_W } from '../../core/constants';

export interface Ray { ox: number; oy: number; oz: number; dx: number; dy: number; dz: number }

/** Intersection of a ray with the ground plane; null when the ray does not go down. */
export function rayGround(r: Ray): { x: number; z: number; t: number } | null {
  if (r.dy >= -1e-7) return null;
  const t = -r.oy / r.dy;
  if (t < 0) return null;
  return { x: r.ox + r.dx * t, z: r.oz + r.dz * t, t };
}

/**
 * The first cell whose column (0 .. topHeightAt) the ray enters, walking from where the ray drops below `maxHeight`
 * down to the ground. Falls back to the ground cell; null when that lies outside the map.
 */
export function pickCell(r: Ray, topHeightAt: (x: number, y: number) => number, maxHeight = 24): { x: number; y: number; top: boolean } | null {
  const g = rayGround(r);
  if (!g) return null;
  const tStart = r.oy > maxHeight ? (maxHeight - r.oy) / r.dy : 0;
  let x = r.ox + r.dx * tStart;
  let z = r.oz + r.dz * tStart;
  const ex = g.x, ez = g.z;
  let cx = Math.floor(x), cz = Math.floor(z);
  const endX = Math.floor(ex), endZ = Math.floor(ez);
  const sx = r.dx > 0 ? 1 : -1, sz = r.dz > 0 ? 1 : -1;
  const span = g.t - tStart;
  // parametric DDA over u in [0, 1] along the horizontal segment (x, z) -> (ex, ez)
  const lx = ex - x, lz = ez - z;
  const tDeltaX = lx !== 0 ? Math.abs(1 / lx) : Infinity;
  const tDeltaZ = lz !== 0 ? Math.abs(1 / lz) : Infinity;
  let tMaxX = lx !== 0 ? ((sx > 0 ? cx + 1 - x : x - cx) * tDeltaX) : Infinity;
  let tMaxZ = lz !== 0 ? ((sz > 0 ? cz + 1 - z : z - cz) * tDeltaZ) : Infinity;
  const yAt = (uu: number): number => r.oy + r.dy * (tStart + span * uu);
  for (let guard = 0; guard < 600; guard++) {
    const uExit = Math.min(1, tMaxX, tMaxZ);
    if (cx >= 0 && cz >= 0 && cx < MAP_W && cz < MAP_H) {
      const top = topHeightAt(cx, cz);
      if (top > 0 && yAt(uExit) <= top) return { x: cx, y: cz, top: true };
    }
    if (uExit >= 1 || (cx === endX && cz === endZ)) break;
    if (tMaxX < tMaxZ) { cx += sx; tMaxX += tDeltaX; } else { cz += sz; tMaxZ += tDeltaZ; }
  }
  if (endX < 0 || endZ < 0 || endX >= MAP_W || endZ >= MAP_H) return null;
  return { x: endX, y: endZ, top: false };
}

/** Nearest of the projected points within `radius` CSS pixels of (px, py); -1 if none. Used for pickups and Quellen (28 px). */
export function pickPoint(points: readonly { x: number; y: number; visible: boolean }[], px: number, py: number, radius = 28): number {
  let best = -1;
  let bestD = radius * radius;
  for (let i = 0; i < points.length; i++) {
    const p = points[i]!;
    if (!p.visible) continue;
    const d = (p.x - px) * (p.x - px) + (p.y - py) * (p.y - py);
    if (d <= bestD) { bestD = d; best = i; }
  }
  return best;
}

/** Cells crossed by the ground segment (x0, z0) -> (x1, z1), in order, in-map only (sweep tool: a fast swipe must not skip cells). */
export function cellsOnSegment(x0: number, z0: number, x1: number, z1: number, out: number[] = []): number[] {
  let cx = Math.floor(x0), cz = Math.floor(z0);
  const ex = Math.floor(x1), ez = Math.floor(z1);
  const lx = x1 - x0, lz = z1 - z0;
  const sx = lx > 0 ? 1 : -1, sz = lz > 0 ? 1 : -1;
  const tDeltaX = lx !== 0 ? Math.abs(1 / lx) : Infinity;
  const tDeltaZ = lz !== 0 ? Math.abs(1 / lz) : Infinity;
  let tMaxX = lx !== 0 ? ((sx > 0 ? cx + 1 - x0 : x0 - cx) * tDeltaX) : Infinity;
  let tMaxZ = lz !== 0 ? ((sz > 0 ? cz + 1 - z0 : z0 - cz) * tDeltaZ) : Infinity;
  for (let guard = 0; guard < 600; guard++) {
    if (cx >= 0 && cz >= 0 && cx < MAP_W && cz < MAP_H) out.push(cz * MAP_W + cx);
    if (cx === ex && cz === ez) break;
    if (Math.min(tMaxX, tMaxZ) > 1) break;
    if (tMaxX < tMaxZ) { cx += sx; tMaxX += tDeltaX; } else { cz += sz; tMaxZ += tDeltaZ; }
  }
  return out;
}
