// Procedural geometry kit, part 3 (ARCHITECTURE 14.4): blueprint -> MeshTemplate, the vertex budgets, a template cache
// and the silhouette rasteriser the distinctness tests use. Pure TypeScript.
import type { VisualFamily } from '../../../core/content';
import { Kit } from './kit';
import { FLAG } from './mesh';
import type { MeshTemplate } from './mesh';

export type BlueprintKind = 'building' | 'ruin' | 'landmark' | 'mega' | 'prop';

/**
 * One procedural object. `level` means: buildings 1..n · ruins 0 ruin, 1 preserved, 2 preserved with a tenant ·
 * landmarks 0 ruin, 1 and 2 restoration stages, 3 final purpose A, 4 final purpose B · megaprojects 0..stages (completed stages).
 * `size` and `heights` are the design dimensions (GAME_DESIGN tables); the geometry stretches to whatever the content says.
 */
export interface Blueprint {
  id: string; kind: BlueprintKind; family: VisualFamily;
  size: readonly [number, number];
  heights: readonly number[];                      // design height per level (index = level - 1 for buildings, = level otherwise)
  levels: number;                                  // buildings: number of levels; others: number of valid `level` values
  build(k: Kit, level: number): void;
  /** false: the top is not rescaled to the content height (growing megastructures, flat props). Default true. */
  fit?: boolean | ((level: number) => boolean);
}

export interface CompileDims { w: number; d: number; h: number; count?: number; heroOnly?: boolean; baseY?: number; tint?: number }

/** Vertex budgets of ARCHITECTURE 14.4. Buildings above level 3 (Leuchtfeuer 4 and 5) keep the level-3 budget. */
export function vertexBudget(kind: BlueprintKind, level: number, lod: 0 | 1, id = ''): number {
  const megaClass = kind === 'landmark' || kind === 'mega' || id === 'wunder';
  if (lod === 1) return megaClass ? 600 : kind === 'ruin' ? 40 : 120;
  if (megaClass) return 3500;
  if (kind === 'ruin') return 160;
  if (kind === 'prop') return 600;
  return level <= 1 ? 500 : level === 2 ? 800 : 1200;
}

/** Design dimensions of a blueprint at a level. */
export function designDims(bp: Blueprint, level: number): CompileDims {
  const i = bp.kind === 'building' ? level - 1 : level;
  const h = bp.heights[Math.max(0, Math.min(bp.heights.length - 1, i))] ?? 1;
  return { w: bp.size[0], d: bp.size[1], h };
}

/**
 * compile(blueprint, level, variantSeed, lod, style): the typed arrays of one object in local space (origin = footprint
 * centre on the ground). `dims` overrides the design footprint and height with the content's.
 */
export function compile(bp: Blueprint, level: number, variantSeed: number, lod: 0 | 1, style: number, dims?: CompileDims): MeshTemplate {
  const dm = dims ?? designDims(bp, level);
  let budget = vertexBudget(bp.kind, level, lod, bp.id);
  if (lod === 1 && bp.kind === 'building' && bp.id !== 'wunder') {
    const area = dm.w * dm.d;                      // small buildings get by with far less than the cap: the far city is mostly them
    budget = area <= 1 ? 56 : area <= 2 ? 72 : area <= 4 ? 96 : 120;
  }
  const k = new Kit({ w: dm.w, d: dm.d, h: dm.h, level, style, seed: variantSeed + 1, family: bp.family, lod, budget, ...(dm.count !== undefined ? { count: dm.count } : {}), ...(dm.tint !== undefined ? { tint: dm.tint } : {}) });
  if (dm.heroOnly) k.setGate(true);
  if (dm.baseY) k.move(0, dm.baseY, 0);
  bp.build(k, level);
  const fit = typeof bp.fit === 'function' ? bp.fit(level) : bp.fit !== false;
  return k.finish(!fit || dm.heroOnly ? 0 : dm.h);
}

// ---- cache
const cache = new Map<string, MeshTemplate>();
const CACHE_MAX_BYTES = 14 * 1024 * 1024;
const BYTES_PER_VERTEX = 26, BYTES_PER_INDEX = 4;
let cacheBytes = 0;
function bytesOf(t: MeshTemplate): number { return 256 + t.vertexCount * BYTES_PER_VERTEX + t.indexCount * BYTES_PER_INDEX; }

export function templateKey(bp: Blueprint, level: number, variantSeed: number, lod: 0 | 1, style: number, dims: CompileDims): string {
  return `${bp.kind}:${bp.id}:${level}:${variantSeed}:${lod}:${style}:${dims.w}x${dims.d}x${dims.h}:${dims.count ?? 0}:${dims.heroOnly ? 1 : 0}:${dims.baseY ?? 0}:${dims.tint ?? 0}`;
}

/** Cached compile. Templates are immutable; the cache is bounded by size (least recently used entries go first). */
export function template(bp: Blueprint, level: number, variantSeed: number, lod: 0 | 1, style: number, dims: CompileDims): MeshTemplate {
  const key = templateKey(bp, level, variantSeed, lod, style, dims);
  let t = cache.get(key);
  if (t) { cache.delete(key); cache.set(key, t); return t; }
  t = compile(bp, level, variantSeed, lod, style, dims);
  cache.set(key, t);
  cacheBytes += bytesOf(t);
  while (cacheBytes > CACHE_MAX_BYTES && cache.size > 1) {
    const first = cache.keys().next().value;
    if (first === undefined) break;
    cacheBytes -= bytesOf(cache.get(first)!);
    cache.delete(first);
  }
  return t;
}
export function clearTemplateCache(): void { cache.clear(); cacheBytes = 0; }
export function templateCacheBytes(): number { return cacheBytes; }

// ---- silhouettes
/**
 * Orthographic silhouette of a template seen from `azimuth` (radians) at 20 degrees elevation, rasterised into an n x n
 * mask. The frame is `halfWidth` wide around the vertical axis and `height` tall, so two objects share a frame when
 * the caller passes the same numbers.
 */
export function silhouette(t: MeshTemplate, azimuth: number, halfWidth: number, height: number, n = 32): Uint8Array {
  const out = new Uint8Array(n * n);
  const ca = Math.cos(azimuth), sa = Math.sin(azimuth), el = (20 * Math.PI) / 180, ce = Math.cos(el), se = Math.sin(el);
  // right = (ca, 0, sa); up = (-sa * se, ce, ca * se)
  const px = new Float32Array(t.vertexCount), py = new Float32Array(t.vertexCount);
  const top = height * ce + halfWidth * se, bottom = -halfWidth * se;
  for (let i = 0; i < t.vertexCount; i++) {
    let x = t.position[i * 3]!, z = t.position[i * 3 + 2]!;
    const y = t.position[i * 3 + 1]!;
    if (t.mat[i * 4 + 1]! & FLAG.spin) { x += t.uv[i * 2]! / 256; z += t.uv[i * 2 + 1]! / 256; }
    const sx = x * ca + z * sa, sy = -x * sa * se + y * ce + z * ca * se;
    px[i] = ((sx + halfWidth) / (2 * halfWidth)) * n;
    py[i] = ((top - sy) / (top - bottom)) * n;
  }
  for (let f = 0; f < t.indexCount; f += 3) {
    const a = t.index[f]!, b = t.index[f + 1]!, c = t.index[f + 2]!;
    const x0 = px[a]!, y0 = py[a]!, x1 = px[b]!, y1 = py[b]!, x2 = px[c]!, y2 = py[c]!;
    const minX = Math.max(0, Math.floor(Math.min(x0, x1, x2))), maxX = Math.min(n - 1, Math.floor(Math.max(x0, x1, x2)));
    const minY = Math.max(0, Math.floor(Math.min(y0, y1, y2))), maxY = Math.min(n - 1, Math.floor(Math.max(y0, y1, y2)));
    const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (Math.abs(area) < 1e-9) continue;
    for (let y = minY; y <= maxY; y++) for (let x = minX; x <= maxX; x++) {
      if (out[y * n + x]) continue;
      for (let s = 0; s < 4; s++) {                                 // 2 x 2 samples per pixel: thin masts must not vanish
        const cx = x + 0.25 + (s & 1) * 0.5, cy = y + 0.25 + (s >> 1) * 0.5;
        const w0 = ((x1 - cx) * (y2 - cy) - (x2 - cx) * (y1 - cy)) / area, w1 = ((x2 - cx) * (y0 - cy) - (x0 - cx) * (y2 - cy)) / area, w2 = 1 - w0 - w1;
        if (w0 >= 0 && w1 >= 0 && w2 >= 0) { out[y * n + x] = 1; break; }
      }
    }
  }
  return out;
}

/** Intersection over union of two masks. */
export function iou(a: Uint8Array, b: Uint8Array): number {
  let inter = 0, union = 0;
  for (let i = 0; i < a.length; i++) { if (a[i] && b[i]) inter++; if (a[i] || b[i]) union++; }
  return union === 0 ? 1 : inter / union;
}

/** Silhouette similarity of two templates on the same footprint: the larger IoU of two azimuths (35 and 125 degrees) in a shared frame. */
export function silhouetteIoU(a: MeshTemplate, b: MeshTemplate, w: number, d: number, n = 32): number {
  const half = Math.hypot(w, d) / 2 + 0.2, height = Math.max(a.max[1], b.max[1], 0.5);
  let worst = 0;
  for (const az of [(35 * Math.PI) / 180, (125 * Math.PI) / 180]) worst = Math.max(worst, iou(silhouette(a, az, half, height, n), silhouette(b, az, half, height, n)));
  return worst;
}
