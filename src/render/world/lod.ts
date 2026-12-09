// LOD selection (ARCHITECTURE 14.2, binding rule). Pure, node-testable.
import { CHUNK, MAP_H, MAP_W } from '../../core/constants';

const CX = MAP_W / CHUNK;
const CY = MAP_H / CHUNK;

/** Chunks drawn at LOD0: camera distance ≤ lod0Distance, within lod0Radius (Chebyshev) of the target's chunk, nearest first, at most lod0MaxChunks. */
export function selectLod0(visible: readonly number[], cam: { tx: number; tz: number; distance: number }, q: { lod0Radius: number; lod0Distance: number; lod0MaxChunks: number }): number[] {
  if (cam.distance > q.lod0Distance) return [];
  const tcx = Math.max(0, Math.min(CX - 1, Math.floor(cam.tx / CHUNK)));
  const tcy = Math.max(0, Math.min(CY - 1, Math.floor(cam.tz / CHUNK)));
  const near: { c: number; d: number }[] = [];
  for (const c of visible) {
    const cx = c % CX;
    const cy = Math.floor(c / CX);
    if (Math.max(Math.abs(cx - tcx), Math.abs(cy - tcy)) > q.lod0Radius) continue;
    const dx = (cx + 0.5) * CHUNK - cam.tx;
    const dz = (cy + 0.5) * CHUNK - cam.tz;
    near.push({ c, d: dx * dx + dz * dz });
  }
  near.sort((a, b) => a.d - b.d || a.c - b.c);
  return near.slice(0, q.lod0MaxChunks).map((e) => e.c);
}

/** Stub visibility: every chunk whose centre lies within a generous radius of the camera target. */
export function selectVisible(cam: { tx: number; tz: number; distance: number }): number[] {
  const out: number[] = [];
  const r = cam.distance * 1.4 + CHUNK * 2;
  for (let cy = 0; cy < CY; cy++) for (let cx = 0; cx < CX; cx++) {
    const dx = (cx + 0.5) * CHUNK - cam.tx;
    const dz = (cy + 0.5) * CHUNK - cam.tz;
    if (dx * dx + dz * dz <= r * r) out.push(cy * CX + cx);
  }
  return out;
}

/** Placement snapping (13.2): the raw cell, then its eight neighbours in order of distance; the first valid one wins. */
export function snapCell<T extends { ok: boolean }>(x: number, y: number, validate: (x: number, y: number) => T): { x: number; y: number; check: T } {
  const raw = validate(x, y);
  if (raw.ok) return { x, y, check: raw };
  const order: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
  for (const [dx, dy] of order) {
    const c = validate(x + dx, y + dy);
    if (c.ok) return { x: x + dx, y: y + dy, check: c };
  }
  return { x, y, check: raw };
}
