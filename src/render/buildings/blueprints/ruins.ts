// Blueprints of the ordinary ruins (GAME_DESIGN 9.1). Four archetype families; the content may add chapter variants
// ("wohnblock_k3"), which share the family's blueprint. Levels: 0 ruin · 1 preserved (secured, cleaned, plaque) ·
// 2 preserved shell with a tenant (the tenant's hero part is a second object) · 3 rubble heap (what a salvage leaves
// while it dissolves). The wall colour is the district's ruin colour (`k.tint`).
import { ALB, C, E, Kit, WALL, lin, mat, shade } from '../procgen/kit';
import type { Mat } from '../procgen/kit';
import type { Blueprint } from '../procgen/compile';

export type RuinFamily = 'wohnblock' | 'halle' | 'turm' | 'hof';
export const RUIN_FAMILIES: readonly RuinFamily[] = ['wohnblock', 'halle', 'turm', 'hof'];
export const RUIN_LEVELS = 4;
export const RUIN_STATE = { ruin: 0, preserved: 1, shell: 2, rubble: 3 } as const;

/** Linear albedo of a ruin wall from the district's display colour: kept dark so that ruins read as silhouettes. */
function wallOf(k: Kit, st: number): Mat {
  const base = k.tint > 0 ? shade(lin(k.tint), 2.1) : ALB.ruin;
  return WALL(shade(base, st === 0 ? 0.92 + k.hash(1, 2, 3) * 0.2 : 1.25), st === 0 ? 0 : 5);
}
function heap(k: Kit, m: Mat): void {
  const { w, d } = k, c = mat(shade(m.c, 0.8));
  k.box(0, 0, 0, w * 0.7, 0.16, d * 0.62, c);
  k.dt(() => {
    k.push(); k.move(w * 0.12, 0, -d * 0.08); k.turn(0.4); k.tiltX(0.25); k.box(0, 0.05, 0, w * 0.42, 0.22, d * 0.3, mat(shade(m.c, 1.05))); k.pop();
    k.push(); k.move(-w * 0.2, 0, d * 0.14); k.turn(-0.7); k.tiltZ(0.3); k.box(0, 0, 0, w * 0.3, 0.26, d * 0.2, mat(shade(m.c, 0.9))); k.pop();
    k.rubble(0, 0, 0, w * 0.5, d * 0.5, 2, c);
  });
}

function wohnblock(k: Kit, st: number): void {
  const { w, d, h } = k, m = wallOf(k, st);
  if (st === 3) { heap(k, m); return; }
  const dmg = st === 0 ? 1 : 0.35;
  k.push();
  if (st === 0) k.lean((k.hash(3, 1, 0) - 0.5) * 0.07, (k.hash(1, 3, 0) - 0.5) * 0.07);
  k.rbox(0, 0, 0, w * 0.9, h, d * 0.84, m, dmg);
  k.pop();
  if (st === 0) {
    k.dt(() => {
      k.box(w * 0.2, h * 0.34, d * 0.42, w * 0.4, 0.06, 0.24, mat(shade(m.c, 0.8)));                     // a floor slab hanging out
      k.rubble(0, 0, d * 0.5 - 0.42, w * 0.6, 0.1, 2, mat(shade(m.c, 0.85)));
    });
  } else {
    k.box(0, h * (1 - dmg * 0.75), 0, w * 0.5, 0.06, d * 0.5, mat(ALB.wood));                             // weather roof over the open storeys
    if (st === 1) k.brace(w * 0.9, d * 0.84, h);
  }
}

function halle(k: Kit, st: number): void {
  const { w, d, h } = k, m = wallOf(k, st);
  if (st === 3) { heap(k, m); return; }
  const dmg = st === 0 ? 0.9 : 0.25, wallH = h * 0.72;
  k.rbox(0, 0, 0, w * 0.92, wallH, d * 0.88, m, dmg);
  const roof = mat(shade(ALB.iron, st === 0 ? 0.8 : 1.1));
  if (st === 0) {
    k.dt(() => {
      k.gable(-w * 0.26, wallH * 0.86, 0, w * 0.34, d * 0.84, h * 0.3, roof, 'z');                          // one bay of the roof still stands
      k.beam(w * 0.4, wallH * 0.9, -d * 0.3, -w * 0.05, 0.1, d * 0.2, 0.09, roof);                          // a fallen truss
      k.rubble(w * 0.15, 0, d * 0.1, w * 0.5, d * 0.5, 2, mat(shade(m.c, 0.85)));
    });
  } else {
    k.gable(0, wallH * 0.94, 0, w * 0.94, d * 0.9, h * 0.28, roof, 'z');
    if (st === 1) k.brace(w * 0.92, d * 0.88, h);
  }
}

function turm(k: Kit, st: number): void {
  const { w, d, h } = k, m = wallOf(k, st);
  if (st === 3) { heap(k, m); return; }
  const s = Math.min(w, d);
  k.box(0, 0, 0, s * 0.78, h * 0.45, s * 0.74, m);
  k.push();
  if (st === 0) k.lean((k.hash(2, 5, 0) - 0.5) * 0.09, (k.hash(5, 2, 0) - 0.5) * 0.09);
  k.rbox(0, h * 0.45, 0, s * 0.62, h * 0.55, s * 0.58, m, st === 0 ? 0.8 : 0.3);
  k.pop();
  if (st === 0) {
    k.dt(() => {
      k.beam(s * 0.2, h * 0.78, 0, s * 0.5, h * 0.98, s * 0.1, 0.05, mat(ALB.iron));                        // bent mast
      k.rubble(0, 0, s * 0.5 - 0.42, s * 0.5, 0.1, 2, mat(shade(m.c, 0.85)));
    });
  } else {
    if (st === 2) k.dt(() => k.box(0, h * 0.45, 0, s * 0.82, 0.07, s * 0.78, mat(ALB.wood)));
    if (st === 1) { k.brace(s * 0.78, s * 0.74, h * 0.6); k.dt(() => k.box(0, h * 0.93, 0, 0.08, 0.08, 0.08, E(C.warmWhite, 1.6))); }
  }
}

function hof(k: Kit, st: number): void {
  const { w, d, h } = k, m = wallOf(k, st);
  if (st === 3) { heap(k, m); return; }
  const t = 0.3, cut = (i: number): number => (st === 0 ? 0.45 + k.hash(i, 7, 1) * 0.55 : 0.8);
  k.box(0, 0, -d * 0.46 + t / 2, w * 0.92, h * cut(0), t, m);
  k.box(-w * 0.46 + t / 2, 0, 0, t, h * cut(1), d * 0.6, m);
  if (k.lod === 0) {
    k.box(w * 0.46 - t / 2, 0, d * 0.1, t, h * cut(2), d * 0.7, m);
    if (st !== 1) k.box(w * 0.18, 0, d * 0.46 - t / 2, w * 0.5, h * cut(3) * 0.7, t, m);                   // the secured yard opens to the street
    if (st === 0) {
      k.box(-w * 0.12, 0, d * 0.05, 0.5, 0.26, 0.3, mat(0x3a3430));                                           // a wrecked pod in the yard
      k.beam(w * 0.1, 0, -d * 0.1, w * 0.16, h * 1.1, -d * 0.14, 0.07, mat(ALB.wood));                        // a dead tree
      k.beam(w * 0.14, h * 0.7, -d * 0.13, w * 0.32, h * 1.0, -d * 0.02, 0.04, mat(ALB.wood));
    } else {
      k.box(0, 0, 0, w * 0.6, 0.07, d * 0.56, k.t.Lf2);
      k.tree(w * 0.12, 0.07, -d * 0.1, Math.min(Math.max(1.2, h * 1.1), Math.min(w, d) * 0.8), 0);
      if (st === 1) k.box(w * 0.18, 0.3, d * 0.46 - 0.03, 0.34, 0.22, 0.04, E(C.warmWhite, 1.2));    // the plaque
    }
  }
}

const BUILD: Record<RuinFamily, (k: Kit, st: number) => void> = { wohnblock, halle, turm, hof };
const DESIGN: Record<RuinFamily, { size: readonly [number, number]; h: number }> = {
  wohnblock: { size: [2, 3], h: 3.5 }, halle: { size: [3, 4], h: 2.5 }, turm: { size: [2, 2], h: 7 }, hof: { size: [4, 4], h: 1.5 },
};

function bp(f: RuinFamily): Blueprint {
  return { id: f, kind: 'ruin', family: 'civic', size: DESIGN[f].size, heights: [DESIGN[f].h, DESIGN[f].h, DESIGN[f].h, 0.4], levels: RUIN_LEVELS, build: BUILD[f], fit: false };
}
export const RUIN_BLUEPRINTS: Readonly<Record<RuinFamily, Blueprint>> = { wohnblock: bp('wohnblock'), halle: bp('halle'), turm: bp('turm'), hof: bp('hof') };

/** Family of an archetype id: the id itself or its prefix ("turm_k4"); unknown ids are classified by their proportions. */
export function ruinFamily(archetype: string, w: number, d: number, h: number): RuinFamily {
  const base = archetype.replace(/_k\d+$/, '');
  if ((RUIN_FAMILIES as readonly string[]).includes(base)) return base as RuinFamily;
  if (h >= Math.max(w, d) * 1.6) return 'turm';
  if (h <= 2) return 'hof';
  return w * d >= 9 ? 'halle' : 'wohnblock';
}
