// Static surroundings, pure (ARCHITECTURE 14.4): the border meshes of raised and sunken districts, the backdrop skyline
// of the dead city and the greenery that returns where the light stays. Everything is emitted as templates in world
// coordinates (the batcher places them at the origin).
import { DAY_TICKS, MAP_H, MAP_W } from '../../core/constants';
import { Terrain } from '../../core/derived';
import { idx } from '../../core/grid';
import { DISTRICTS } from '../../core/ids';
import type { SimView } from '../../core/sim';
import { PROP_BLUEPRINTS } from './blueprints/props';
import { template } from './procgen/compile';
import { ALB, Kit, P, mat, shade } from './procgen/kit';
import type { MeshTemplate } from './procgen/mesh';

function worldKit(budget: number): Kit { return new Kit({ w: 1, d: 1, h: 1, level: 0, style: 0, seed: 1, family: 'civic', lod: 0, budget }); }

/**
 * Border of the districts whose `elevation` hint is not 0: a retaining wall with a parapet around sunken districts
 * (a canyon edge), stepped terraces around raised ones. Only cells OUTSIDE every district that are Void are used,
 * so a border never covers a buildable cell.
 */
export function buildBorder(view: SimView): MeshTemplate {
  const k = worldKit(40_000), world = view.derived.world;
  const free = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < MAP_W && y < MAP_H && world.district[idx(x, y)] === 0 && world.terrain[idx(x, y)] === Terrain.Void;
  for (const id of DISTRICTS) {
    const def = view.content.districts[id];
    if (!def || def.elevation === 0) continue;
    const r = def.rect, e = def.elevation, stone = shade(lin8(def.palette.ground), 1.5);
    const run = (x0: number, y0: number, dx: number, dy: number, n: number): void => {
      let start = -1;
      for (let i = 0; i <= n; i++) {
        const ok = i < n && free(x0 + dx * i, y0 + dy * i);
        if (ok && start < 0) start = i;
        if ((!ok || (i - start >= 8 && ok)) && start >= 0) {
          const len = i - start, cx = x0 + dx * (start + len / 2) + (dx ? 0 : 0.5), cz = y0 + dy * (start + len / 2) + (dy ? 0 : 0.5);
          const sx = dx ? len : 1, sz = dy ? len : 1;
          if (e < 0) {                                       // canyon edge: wall, parapet, a buttress per run
            const h = 0.5 + -e * 0.45;
            k.box(cx, 0, cz, sx * (dx ? 1 : 0.7), h, sz * (dy ? 1 : 0.7), P(stone));
            k.box(cx, h, cz, sx * (dx ? 1 : 0.25), 0.16, sz * (dy ? 1 : 0.25), mat(ALB.dark));
            k.pyramid(cx, 0, cz, dx ? 0.7 : 1, dy ? 0.7 : 1, h * 0.8, P(shade(stone, 0.8)), 0.5);
          } else {                                           // terraces stepping down to the old ground
            for (let s = 0; s < e; s++) k.box(cx, 0, cz, sx * (dx ? 1 : 1 - s * 0.3), 0.3 * (s + 1), sz * (dy ? 1 : 1 - s * 0.3), P(shade(stone, 1 - s * 0.12)));
          }
          start = ok ? i : -1;
        }
      }
    };
    run(r.x, r.y - 1, 1, 0, r.w); run(r.x, r.y + r.h, 1, 0, r.w);
    run(r.x - 1, r.y, 0, 1, r.h); run(r.x + r.w, r.y, 0, 1, r.h);
  }
  return k.finish();
}
function lin8(hex: number): number {
  const f = (v: number): number => Math.round(Math.pow(v / 255, 2.2) * 255);
  return (f((hex >> 16) & 255) << 16) | (f((hex >> 8) & 255) << 8) | f(hex & 255);
}

export interface Placed { tpl: MeshTemplate; x: number; z: number; rot: number }

/** The skyline beyond the map edge: dark towers of the old city, the same on every device (seeded by the world seed). */
export function buildBackdrop(seed: number): Placed[] {
  const out: Placed[] = [];
  let s = (seed ^ 0x9e3779b9) >>> 0 || 1;
  const r = (): number => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  const N = 84;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + r() * 0.05, far = 12 + r() * 30;
    // a point on the map rectangle's outline, pushed outwards
    const cx = Math.cos(a), cz = Math.sin(a), m = Math.max(Math.abs(cx), Math.abs(cz));
    const x = MAP_W / 2 + (cx / m) * (MAP_W / 2 + far), z = MAP_H / 2 + (cz / m) * (MAP_H / 2 + far);
    const w = 3 + Math.floor(r() * 4), d = 3 + Math.floor(r() * 4), h = Math.round((8 + r() * r() * 34) / 2) * 2;
    out.push({ tpl: template(PROP_BLUEPRINTS.skyline, 0, i & 7, 0, 0, { w, d, h }), x, z, rot: i & 3 });
  }
  return out;
}

/** Game ticks for a lit lot to green over completely (14.4: "in stages over about five game-days"). */
export const GROWTH_TICKS = 5 * DAY_TICKS;
/** Game ticks for an unlit lot to lose its green again. */
export const WITHER_TICKS = DAY_TICKS;

/**
 * Per-cell growth 0..1 of the returning green; render-side and cosmetic, not saved. It advances with game time (so it
 * stands still while the game is paused and follows the game speed) and only while a cell is lit.
 */
export class Growth {
  readonly g = new Float32Array(MAP_W * MAP_H);
  private tick = -1;
  /** After a load or a new game every lit, explored cell starts at 60 %. */
  seed(view: SimView): void {
    const lv = view.derived.light.level, ex = view.derived.light.explored;
    for (let i = 0; i < this.g.length; i++) this.g[i] = lv[i]! >= 2 && ex[i]! > 0 ? 0.6 : 0;
    this.tick = view.state.time.tick;
  }
  /** Advances to the view's current tick. Returns true when a cell crossed a visible step (a quarter). */
  step(view: SimView): boolean {
    const now = view.state.time.tick;
    if (this.tick < 0 || now < this.tick) { this.tick = now; return false; }
    const dt = now - this.tick;
    if (dt === 0) return false;
    this.tick = now;
    const lv = view.derived.light.level, g = this.g, up = dt / GROWTH_TICKS, down = dt / WITHER_TICKS;
    let changed = false;
    for (let i = 0; i < g.length; i++) {
      const v = g[i]!, t = lv[i]! >= 2 ? Math.min(1, v + up) : Math.max(0, v - down);
      if (t !== v) { if (Math.floor(t * 4) !== Math.floor(v * 4)) changed = true; g[i] = t; }
    }
    return changed;
  }
}

/**
 * Plants on free, lit lots: [tufts and bushes, trees]. `blass(i)` tells whether a cell is Blass (nothing grows there).
 * At most `cap` plants; the pattern is a stable hash of the cell, so a plant never jumps.
 */
export function buildGreenery(view: SimView, growth: Growth, blass: (i: number) => boolean, cap: number): [Placed[], Placed[]] {
  const low: Placed[] = [], trees: Placed[] = [], world = view.derived.world, occ = view.derived.occupancy;
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    const i = y * MAP_W + x;
    if (world.terrain[i] !== Terrain.Lot || occ[i] !== -1) continue;
    const g = growth.g[i]!;
    if (g < 0.25 || blass(i)) continue;
    let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177); h = (h ^ (h >>> 16)) >>> 0;
    const pick = (h & 1023) / 1023, gruen = Math.max(0, Math.min(4, view.derived.aura.gruen[i]!));
    if (pick > 0.16 * (1 + 0.5 * gruen)) continue;           // the »grün« aura of parks and gardens thickens the green
    const ox = x + 0.25 + ((h >>> 10) & 31) / 62, oz = y + 0.25 + ((h >>> 15) & 31) / 62, size = Math.floor(g * 4) / 4;
    const kind = pick < 0.025 * (1 + gruen) ? 2 : pick < 0.08 * (1 + 0.5 * gruen) ? 1 : 0;
    if (low.length + trees.length >= cap) return [low, trees];
    (kind === 2 ? trees : low).push({ tpl: template(PROP_BLUEPRINTS.plant, kind, 0, 0, 0, { w: 1, d: 1, h: size, count: (h >>> 20) & 3 }), x: ox, z: oz, rot: (h >>> 22) & 3 });
  }
  return [low, trees];
}
