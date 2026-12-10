// Blueprints of the 21 landmarks (GAME_DESIGN 9.2). Levels: 0 ruin · 1 and 2 restoration stages · 3 final stage with
// purpose A · 4 final stage with purpose B. The two finals of a landmark differ in silhouette, colour and night
// signature (column »Sichtbar«); a silhouette test holds them apart.
import type { VisualFamily } from '../../../core/content';
import type { LandmarkId } from '../../../core/ids';
import { A, ALB, ANIM, C, E, GL, Kit, MODE, P, WALL, lin, mat, shade } from '../procgen/kit';
import type { Mat } from '../procgen/kit';
import type { Blueprint } from '../procgen/compile';

const L = {} as Record<LandmarkId, Blueprint>;

interface Stage { st: number; dmg: number; a: boolean; b: boolean; fin: boolean }

function def(id: LandmarkId, family: VisualFamily, size: readonly [number, number], h: number, build: (k: Kit, s: Stage) => void): void {
  L[id] = {
    id, kind: 'landmark', family, size, heights: [h, h, h, h, h], levels: 5, fit: false,
    build: (k, st) => build(k, { st, dmg: [1, 0.6, 0.25, 0, 0][st] ?? 0, a: st === 3, b: st === 4, fin: st >= 3 }),
  };
}
/** Debris and weeds of the unrestored stages. */
function decay(k: Kit, s: Stage, m: Mat): void {
  if (s.dmg < 0.5) return;
  k.rubble(0, 0, k.d * 0.5 - 0.5, k.w * 0.7, 0.2, s.dmg > 0.9 ? 4 : 2, mat(shade(m.c, 0.8)));
  if (s.dmg > 0.9) k.dt(() => k.overgrowth(-k.w * 0.3, 0, k.d * 0.3, k.w * 0.3, k.d * 0.3));
}
/** A wall colour that darkens with the damage. */
function wall(hex: number, win: number, s: Stage): Mat { return WALL(shade(hex, 1 - s.dmg * 0.3), win); }
function door(k: Kit, x: number, z: number, w = 0.5, h = 0.7): void {
  k.dt(() => k.quad([x - w / 2, 0.02, z + 0.012], [x + w / 2, 0.02, z + 0.012], [x + w / 2, h, z + 0.012], [x - w / 2, h, z + 0.012], mat(ALB.dark)));
}

// ================================================================================================ Laternenviertel
def('lampenwerk', 'industry', [5, 5], 5, (k, s) => {
  const { w, d, h, t } = k, brick = wall(ALB.brick, 3, s);
  decay(k, s, brick);
  if (s.b) {                                               // Bergungszentrale: crane bridge over the yard, searchlight, drone swarm
    k.box(-w * 0.26, 0, 0, w * 0.4, h * 0.42, d * 0.88, brick);
    k.box(-w * 0.26, h * 0.42, 0, w * 0.42, 0.08, d * 0.9, t.D);
    k.box(w * 0.2, 0, 0, w * 0.5, 0.06, d * 0.9, P(ALB.concrete));
    for (const z of [-d * 0.4, d * 0.4]) { k.box(-w * 0.02, 0, z, 0.2, h * 0.7, 0.2, t.M, false); k.box(w * 0.44, 0, z, 0.2, h * 0.7, 0.2, t.M, false); k.beam(-w * 0.06, h * 0.7, z, w * 0.47, h * 0.7, z, 0.18, t.M); }
    k.beam(w * 0.2, h * 0.74, -d * 0.42, w * 0.2, h * 0.74, d * 0.42, 0.26, mat(ALB.rust));
    k.box(w * 0.2, h * 0.5, d * 0.1, 0.3, h * 0.2, 0.3, t.D);
    k.dt(() => { k.beam(w * 0.2, h * 0.5, d * 0.1, w * 0.2, h * 0.24, d * 0.1, 0.03, t.D); k.container(w * 0.2, 0.06, d * 0.1, 0.8, 0.5, 0x4a5a4a); k.container(w * 0.32, 0.06, -d * 0.24, 0.6, 0.9, 0x5a4636); k.container(w * 0.08, 0.06, -d * 0.3, 0.5, 0.5, 0x3a4650); });
    k.box(-w * 0.26, h * 0.5, -d * 0.24, 0.5, h * 0.36, 0.5, t.P2);
    k.spin(-w * 0.26, h * 0.86, -d * 0.24, 0.6, () => { k.box(0, 0, 0, 0.3, 0.26, 0.3, t.D); k.quad([-0.12, 0.04, 0.151], [0.12, 0.04, 0.151], [0.12, 0.22, 0.151], [-0.12, 0.22, 0.151], E(C.white, 3)); });
    k.glow(-w * 0.26, h * 0.92, -d * 0.24, 3, lin(C.white), 2);
    k.ringOf(3, () => { k.box(w * 0.2, h * 0.84, 0, 0.14, 0.05, 0.14, t.D); k.box(w * 0.2, h * 0.84, 0, 0.05, 0.05, 0.05, A(2, ANIM.blink)); }, 0.4);
    k.glow(w * 0.2, h * 0.86, 0, 1.6, -1, 1);
    return;
  }
  const hall = h * (s.fin ? 0.52 : 0.6);
  k.rbox(0, 0, -d * 0.06, w * 0.92, hall, d * 0.72, brick, s.dmg);
  k.rbox(-w * 0.2, 0, d * 0.38, w * 0.44, hall * 0.6, d * 0.16, wall(ALB.rust, 2, s), s.dmg);
  if (s.dmg < 0.9) k.chimney(w * 0.36, hall * (1 - s.dmg * 0.5), -d * 0.3, 0.22, h * (s.fin ? 0.44 : 0.3) * (1 - s.dmg * 0.4), s.a ? E(C.ember, 1.6, ANIM.flicker) : null);
  else k.dt(() => k.beam(w * 0.3, 0.1, d * 0.3, w * 0.42, hall * 0.5, -d * 0.2, 0.2, P(ALB.rust)));
  if (s.a) {                                               // Werkhalle: saw-tooth roof, weld flashes behind ribbed glass
    const n = 5, px = (w * 0.92) / n, hh = h * 0.2;
    for (let i = 0; i < n; i++) {
      const x = -w * 0.46 + px * (i + 0.5);
      k.shed(x, hall, -d * 0.06, px, d * 0.72, hh, mat(ALB.iron, MODE.roof), 1);
      k.quad([x + px / 2 + 0.006, hall + 0.05, d * 0.28], [x + px / 2 + 0.006, hall + 0.05, -d * 0.4], [x + px / 2 + 0.006, hall + hh - 0.05, -d * 0.4], [x + px / 2 + 0.006, hall + hh - 0.05, d * 0.28], i % 2 ? E(C.white, 2.2, ANIM.flicker) : GL(C.warmWhite, 1.2));
    }
    k.glow(0, hall + hh, 0, 3, lin(C.warmWhite), 2);
    k.dt(() => { door(k, -w * 0.2, d * 0.46, 0.8, 0.9); k.vent(w * 0.1, hall * 0.6, d * 0.4); k.pipes([[w * 0.36, hall, -d * 0.3], [w * 0.36, hall + 0.3, d * 0.1], [w * 0.2, hall + 0.3, d * 0.3]], 0.08); });
  }
});

def('schleifenbahnhof', 'transit', [4, 8], 6, (k, s) => {
  const { w, d, h, t } = k, stone = wall(ALB.sand, 5, s);
  decay(k, s, stone);
  const hallH = h * 0.4;
  if (s.b) {                                               // Zettelwand: open hall, a wall of a thousand small warm lights
    k.box(0, 0, 0, w * 0.94, 0.08, d * 0.94, P(ALB.concrete));
    k.box(-w * 0.4, 0, 0, w * 0.12, hallH * 1.5, d * 0.9, stone);
    k.quad([-w * 0.34 + 0.01, 0.25, d * 0.42], [-w * 0.34 + 0.01, 0.25, -d * 0.42], [-w * 0.34 + 0.01, hallH * 1.42, -d * 0.42], [-w * 0.34 + 0.01, hallH * 1.42, d * 0.42], E(C.amber, 2, ANIM.twinkle));
    for (let i = 0; i < 5; i++) { const z = -d * 0.42 + (d * 0.84 * i) / 4; k.cyl(w * 0.36, 0.08, z, 0.1, hallH * 1.3, t.S, 6); k.beam(-w * 0.34, hallH * 1.5, z, w * 0.4, hallH * 1.36, z, 0.1, t.D); }
    k.box(w * 0.02, hallH * 1.42, 0, w * 0.82, 0.07, d * 0.92, mat(ALB.slate, MODE.roof));
    k.glow(-w * 0.2, hallH * 0.8, -d * 0.2, 3.2, lin(C.amber), 2); k.glow(-w * 0.2, hallH * 0.8, d * 0.2, 3.2, lin(C.amber), 2);
    k.dt(() => { k.fireBowl(w * 0.1, 0.08, d * 0.2, 0.3); k.grid(1, 3, 0, d * 0.24, () => k.box(w * 0.08, 0.08, 0, 0.5, 0.16, 0.16, t.Wd)); });
    return;
  }
  k.rbox(0, 0, -d * 0.08, w * 0.86, hallH, d * 0.8, stone, s.dmg);
  if (s.dmg < 0.9) k.gable(0, hallH * (1 - s.dmg * 0.3), -d * 0.08, w * 0.9, d * 0.82 * (1 - s.dmg * 0.5), h * 0.16, mat(ALB.slate, MODE.roof), 'z');
  const towerH = h * (s.a ? 0.86 : s.dmg > 0.9 ? 0.34 : 0.52);
  k.rbox(0, 0, d * 0.38, w * 0.4, towerH, w * 0.4, wall(ALB.plaster, 1, s), s.dmg * 0.6);
  if (s.a) {                                               // Lichtuhr: the hand of the clock is a beam of light
    k.pyramid(0, towerH, d * 0.38, w * 0.46, w * 0.46, h * 0.14, mat(ALB.slate, MODE.roof));
    for (const side of [1, -1]) k.ringV(0, towerH * 0.82, d * 0.38 + side * (w * 0.2 + 0.03), w * 0.17, 0.035, 0.03, A(2, ANIM.steady, 0.3), 12);
    k.spin(0, towerH * 0.82, d * 0.38, 0.25, () => k.beam(0, 0, 0, d * 0.1, 0, 0, 0.07, A(3, ANIM.steady, 0.4)));
    k.glow(0, towerH * 0.82, d * 0.38 + w * 0.24, 3, -1, 2);
    k.dt(() => { door(k, 0, d * 0.38 + w * 0.2, 0.6, 0.9); k.arcade(0, 0, -d * 0.48, w * 0.8, hallH * 0.6, 4, 0.2); });
  }
});

def('wasserturm', 'industry', [3, 3], 9, (k, s) => {
  const { w, h, t } = k, steel = mat(shade(ALB.steel, 1 - s.dmg * 0.3));
  decay(k, s, steel);
  const top = h * (s.fin ? 0.6 : 0.56) * (1 - s.dmg * 0.15);
  k.ringOf(4, () => k.beam(w * 0.3, 0, w * 0.3, w * 0.2, top, w * 0.2, 0.14, steel), 0);
  k.cyl(0, 0, 0, w * 0.1, top, t.D, 6);
  k.dt(() => { k.ringH(0, top * 0.5, 0, w * 0.36, 0.06, 0.06, steel, 8); });
  if (s.a) {                                               // Hochbehälter: a glass tank that glows blue from the inside
    k.cyl(0, top, 0, w * 0.4, h * 0.03, t.D, 10);
    k.cyl(0, top + h * 0.03, 0, w * 0.36, h * 0.24, GL(C.blue, 1.8), 10);
    k.cyl(0, top + h * 0.27, 0, w * 0.4, h * 0.03, t.D, 10);
    k.cyl(0, top + h * 0.3, 0, w * 0.4, h * 0.1, mat(ALB.slate, MODE.roof), 10, 0.02);
    k.glow(0, top + h * 0.15, 0, 4, lin(C.blue), 2);
  } else if (s.b) {                                        // Nebelfänger: net sails around the tower, light drops on the nets
    k.cyl(0, top, 0, w * 0.22, h * 0.14, steel, 8);
    k.box(0, top + h * 0.14, 0, 0.08, h * 0.26, 0.08, t.D, false);
    k.ringOf(6, (i) => {
      k.beam(w * 0.2, top + h * 0.06, 0, w * 0.48, top * 0.5, 0, 0.05, t.D);
      k.panel([w * 0.2, top + h * 0.06, 0], [w * 0.48, top * 0.5, 0], [w * 0.12, h * 0.98, 0], [w * 0.12, h * 0.98, 0], mat(0x3a4852, MODE.glass, 4));
      k.beam(w * 0.47, top * 0.52, 0, w * 0.13, h * 0.97, 0, 0.035, E(C.cyanPale, 2, ANIM.twinkle));
      if (i % 2 === 0) k.glow(w * 0.3, top + h * 0.1, 0, 1.4, lin(C.cyanPale), 1);
    });
    k.glow(0, top + h * 0.3, 0, 2.6, lin(C.cyanPale), 2);
  } else {
    k.push(); k.lean(s.dmg * 0.04, 0);
    k.cyl(0, top, 0, w * 0.34, h * 0.22 * (1 - s.dmg * 0.4), steel, 8, w * 0.34 * (1 - s.dmg * 0.2));
    k.pop();
  }
});

// ================================================================================================ Glashafen
def('trockendock', 'harbour', [5, 8], 6, (k, s) => {
  const { w, d, h, t } = k, conc = mat(shade(ALB.concrete, 1 - s.dmg * 0.3));
  decay(k, s, conc);
  const wallH = h * 0.22;
  for (const sx of [-1, 1]) k.rbox(sx * w * 0.42, 0, 0, w * 0.14, wallH, d * 0.94, conc, s.dmg * 0.5);
  k.box(0, 0, -d * 0.44, w * 0.7, wallH, d * 0.08, conc);
  if (s.a) {                                               // Werft: a hull in scaffolding, portal crane, weld sparks
    k.box(0, 0, 0, w * 0.7, 0.05, d * 0.86, P(ALB.dark));
    k.push(); k.move(0, wallH * 0.5, 0);
    k.pyramid(0, 0, 0, w * 0.44, d * 0.72, h * 0.3, mat(ALB.hull), 1.3);
    k.box(0, h * 0.3, -d * 0.16, w * 0.3, h * 0.12, d * 0.2, WALL(ALB.white, 2));
    k.pop();
    k.dt(() => { for (let i = 0; i < 4; i++) { const z = -d * 0.3 + i * d * 0.2; k.beam(-w * 0.34, 0, z, -w * 0.3, h * 0.42, z, 0.05, t.Wd); k.beam(w * 0.34, 0, z, w * 0.3, h * 0.42, z, 0.05, t.Wd); } k.beam(-w * 0.32, h * 0.42, -d * 0.3, -w * 0.32, h * 0.42, d * 0.3, 0.05, t.Wd); k.beam(w * 0.32, h * 0.42, -d * 0.3, w * 0.32, h * 0.42, d * 0.3, 0.05, t.Wd); });
    for (const sx of [-1, 1]) { k.box(sx * w * 0.42, wallH, d * 0.2, 0.24, h * 0.66, 0.24, t.M, false); k.box(sx * w * 0.42, wallH, d * 0.34, 0.24, h * 0.66, 0.24, t.M, false); }
    k.box(0, h * 0.86, d * 0.27, w * 0.96, h * 0.12, d * 0.2, mat(ALB.rust));
    k.box(w * 0.1, h * 0.72, d * 0.27, 0.36, h * 0.14, 0.36, t.D);
    k.box(-w * 0.1, wallH * 0.5 + h * 0.3, d * 0.1, 0.1, 0.1, 0.1, E(C.white, 3, ANIM.flicker)); k.glow(-w * 0.1, wallH * 0.5 + h * 0.34, d * 0.1, 2.4, lin(C.white), 2);
    k.box(w * 0.42, h * 0.98, d * 0.27, 0.1, 0.1, 0.1, E(C.red, 2, ANIM.blink));
  } else if (s.b) {                                        // Schwimmende Gärten: flooded dock, green islands, light under water
    k.box(0, 0, 0.02 * d, w * 0.7, wallH * 0.7, d * 0.84, mat(lin(C.cyan), MODE.water, 40));
    const isles: [number, number, number][] = [[-0.14, -0.26, 0.9], [0.12, -0.04, 1.2], [-0.1, 0.2, 1], [0.16, 0.32, 0.7]];
    for (const [ix, iz, r] of isles) { k.cyl(w * ix, wallH * 0.7, d * iz, w * 0.13 * r, 0.1, t.Lf, 7, w * 0.11 * r); k.tree(w * ix, wallH * 0.7 + 0.1, d * iz, h * 0.6 * r, r > 1 ? 2 : 0, r > 0.95 ? t.Lf : t.Lf2); k.glow(w * ix, wallH * 0.75, d * iz, 2.2, lin(C.cyan), 1); }
    k.dt(() => { for (const [ix, iz, r] of isles) k.bush(w * (ix + 0.07), wallH * 0.7 + 0.1, d * (iz + 0.03), 0.18 * r); k.garland(-w * 0.42, wallH + 0.5, d * 0.4, w * 0.42, wallH + 0.5, d * 0.4); k.box(-w * 0.42, wallH, d * 0.4, 0.05, 0.5, 0.05, t.D, false); k.box(w * 0.42, wallH, d * 0.4, 0.05, 0.5, 0.05, t.D, false); });
    k.glow(0, wallH, 0, 4, lin(C.cyan), 2);
  } else {
    k.dt(() => { k.push(); k.move(w * 0.05, 0.05, d * 0.1); k.tiltZ(0.2 * s.dmg); k.pyramid(0, 0, 0, w * 0.3, d * 0.4, h * 0.16, mat(ALB.rust), 1.2); k.pop(); });
    if (s.dmg < 0.9) k.box(w * 0.42, wallH, d * 0.3, 0.24, h * 0.4 * (1 - s.dmg), 0.24, t.M, false);
  }
});

def('kuehlhaus', 'industry', [4, 4], 5, (k, s) => {
  const { w, d, h, t } = k, m = wall(ALB.white, 2, s), plain = mat(shade(ALB.white, 1 - s.dmg * 0.3));
  decay(k, s, m);
  if (s.b) {                                               // Eisbad: the roof cut open, a steaming pool, lampions
    k.box(0, 0, -d * 0.36, w * 0.9, h * 0.5, d * 0.16, plain); k.box(-w * 0.39, 0, d * 0.06, w * 0.12, h * 0.36, d * 0.7, plain); k.box(w * 0.39, 0, d * 0.06, w * 0.12, h * 0.26, d * 0.7, plain);
    k.box(0, 0, d * 0.06, w * 0.66, 0.14, d * 0.68, P(ALB.concrete));
    k.box(0, 0.14, d * 0.04, w * 0.52, 0.03, d * 0.5, mat(lin(C.cyanPale), MODE.water, 50));
    k.glow(0, 0.4, d * 0.04, 3.4, lin(C.cyanPale), 2);
    for (const z of [-d * 0.2, d * 0.1, d * 0.36]) { k.garland(-w * 0.39, h * 0.4, z, w * 0.39, h * 0.34, z, E(z > 0 ? C.pink : C.amber, 2, ANIM.twinkle), 0.1); }
    k.ringOf(4, (i) => { k.box(w * 0.3, 0.14, 0, 0.14, 0.14, 0.14, E(i % 2 ? C.pink : C.amber, 2.2, ANIM.breathe)); k.glow(w * 0.3, 0.3, 0, 1.2, lin(i % 2 ? C.pink : C.amber), 1); }, 0.6);
    k.dt(() => { k.cyl(-w * 0.2, 0.17, -d * 0.1, 0.16, 0.5, mat(0x595959, MODE.glass, 8), 6, 0.3); k.cyl(w * 0.14, 0.17, d * 0.12, 0.12, 0.7, mat(0x595959, MODE.glass, 8), 6, 0.34); });
    return;
  }
  k.rbox(0, 0, 0, w * 0.9, h * (s.fin ? 0.84 : 0.7), d * 0.88, s.fin ? plain : m, s.dmg);
  if (s.a) {                                               // Vorratsspeicher: a closed block with cold white light bands
    const y1 = h * 0.84;
    for (const y of [h * 0.2, h * 0.44, h * 0.68]) { k.box(0, y, 0, w * 0.905, 0.07, d * 0.885, E(C.cold, 2.2)); }
    k.grid(3, 1, w * 0.26, 0, () => { k.box(0, y1, -d * 0.2, w * 0.16, h * 0.1, d * 0.3, t.M); k.cyl(0, y1 + h * 0.1, -d * 0.2, w * 0.06, h * 0.05, t.D, 6); });
    k.box(0, y1, d * 0.26, w * 0.7, h * 0.05, d * 0.2, t.D);
    k.glow(0, h * 0.5, d * 0.46, 3.2, lin(C.cold), 2);
    door(k, 0, d * 0.44, 1, 1);
  }
});

def('zollhaus', 'civic', [3, 4], 5, (k, s) => {
  const { w, d, h, t } = k, m = wall(ALB.plaster, 5, s);
  decay(k, s, m);
  const body = h * (s.b ? 0.36 : s.a ? 0.56 : 0.6);
  k.rbox(0, 0, -d * 0.06, w * 0.88, body, d * 0.72, m, s.dmg);
  if (s.dmg < 0.9) k.arcade(0, 0, d * 0.4, w * 0.86, body * 0.62, 4, 0.3);
  if (s.a) {                                               // Handelskontor: flag masts with signal lights, the scale on the roof
    k.pyramid(0, body, -d * 0.06, w * 0.92, d * 0.76, h * 0.1, mat(ALB.slate, MODE.roof), 0.7);
    const y = body + h * 0.1;
    k.box(0, y, -d * 0.06, 0.1, h * 0.2, 0.1, mat(ALB.gold));
    k.beam(-w * 0.3, y + h * 0.2, -d * 0.06, w * 0.3, y + h * 0.2, -d * 0.06, 0.07, mat(ALB.gold));
    for (const sx of [-1, 1]) { k.cyl(sx * w * 0.3, y + h * 0.08, -d * 0.06, 0.2, 0.04, mat(ALB.gold), 6); k.dt(() => k.beam(sx * w * 0.3, y + h * 0.2, -d * 0.06, sx * w * 0.3, y + h * 0.09, -d * 0.06, 0.02, t.D)); }
    for (const sx of [-1, 1]) { k.box(sx * w * 0.4, 0, d * 0.42, 0.06, h * 0.98, 0.06, t.D, false); k.panel([sx * w * 0.4, h * 0.7, d * 0.42], [sx * w * 0.4 - sx * 0.5, h * 0.7, d * 0.42], [sx * w * 0.4 - sx * 0.5, h * 0.94, d * 0.42], [sx * w * 0.4, h * 0.94, d * 0.42], A(1.2)); k.box(sx * w * 0.4, h * 0.98, d * 0.42, 0.1, 0.1, 0.1, E(sx > 0 ? C.green : C.red, 2.4, ANIM.blink)); }
    k.glow(0, y + h * 0.2, -d * 0.06, 2.6, lin(C.gold), 2);
  } else if (s.b) {                                        // Lotsenfunk: a tall antenna mast with a blinking beacon
    k.box(0, body, -d * 0.06, w * 0.9, 0.08, d * 0.74, t.D);
    k.box(w * 0.14, body, -d * 0.16, w * 0.4, h * 0.14, d * 0.3, WALL(ALB.teal, 2));
    const y0 = body + 0.08;
    k.ringOf(3, () => k.beam(w * 0.2, y0, 0, 0.03, h * 0.86, 0, 0.05, t.M), 0.3);
    k.box(0, y0, 0, 0.07, h - y0 - 0.14, 0.07, t.D, false);
    k.dt(() => { k.ringH(0, h * 0.62, 0, w * 0.1, 0.03, 0.03, t.M, 6); k.ringH(0, h * 0.78, 0, w * 0.06, 0.03, 0.03, t.M, 6); k.dish(-w * 0.26, body + 0.08, -d * 0.2, 0.34, 2.2); });
    k.box(0, h - 0.14, 0, 0.14, 0.14, 0.14, E(C.red, 3, ANIM.blink));
    k.glow(0, h - 0.07, 0, 3, lin(C.red), 2);
    k.spin(0, h * 0.7, 0, 0.9, () => k.box(0.16, 0, 0, 0.26, 0.05, 0.08, E(C.cyan, 2)));
  }
});

// ================================================================================================ Athenäum
def('hoersaalzentrum', 'science', [4, 5], 6, (k, s) => {
  const { w, d, h, t } = k, m = wall(ALB.wall, 6, s);
  decay(k, s, m);
  if (s.b) {                                               // Bürgerforum: an open stair arena around a fire bowl
    k.box(0, 0, 0, w * 0.94, 0.08, d * 0.94, P(ALB.concrete));
    for (let i = 0; i < 4; i++) { const f = 1 - i * 0.17; k.box(0, 0.08 + i * h * 0.07, -d * 0.4 + i * d * 0.02, w * 0.9 * f, h * 0.07, d * 0.14, t.S); k.box(-w * 0.4 + i * w * 0.03, 0.08 + i * h * 0.07, d * 0.05, w * 0.12, h * 0.07, d * 0.8 * f, t.S); k.box(w * 0.4 - i * w * 0.03, 0.08 + i * h * 0.07, d * 0.05, w * 0.12, h * 0.07, d * 0.8 * f, t.S); }
    k.fireBowl(0, 0.08, d * 0.08, 0.7);
    k.glow(0, 1, d * 0.08, 4, lin(C.ember), 2);
    for (const sx of [-1, 1]) { k.banner(sx * w * 0.42, 0.08 + h * 0.28, -d * 0.42, h * 0.42); k.dt(() => k.lamp(sx * w * 0.3, 0.08, d * 0.42, 1.2, 4)); }
    return;
  }
  k.rbox(0, 0, 0, w * 0.9, h * 0.34, d * 0.88, m, s.dmg);
  if (s.a) {                                               // Akademie: shell roofs with glowing tiers
    for (let i = 0; i < 3; i++) {
      const z = d * (0.2 - i * 0.15), r = w * (0.22 + i * 0.05), y = h * 0.34;
      k.push(); k.move(0, y, z); k.tiltX(-0.3);
      k.dome(0, 0, 0, r, h * (0.3 + i * 0.14), mat(shade(ALB.white, 1.05), MODE.roof), 10, 3);
      k.pop();
      k.box(0, y, z + r * 0.1, r * 1.5, 0.08, 0.08, A(2.2, ANIM.steady, 0.3));
    }
    k.glow(0, h * 0.6, d * 0.3, 3.4, -1, 2);
    k.dt(() => { door(k, 0, d * 0.44, 0.9, 0.9); k.columns(0, 0, d * 0.46, w * 0.7, h * 0.3, 5); });
  } else if (s.dmg < 0.9) { k.dome(0, h * 0.34 * (1 - s.dmg * 0.3), -d * 0.1, w * 0.36, h * 0.3 * (1 - s.dmg), mat(shade(ALB.white, 0.8), MODE.roof), 8, 2); }
});

def('lesesaal', 'science', [4, 4], 7, (k, s) => {
  const { w, h, t } = k, m = wall(ALB.sand, 1, s);
  decay(k, s, m);
  const drum = h * (s.b ? 0.26 : 0.42), r = w * 0.4;
  k.box(0, 0, 0, w * 0.92, h * 0.1, w * 0.92, P(ALB.concrete));
  k.push(); k.lean(s.dmg * 0.02, 0);
  k.cyl(0, h * 0.1, 0, r, drum * (1 - s.dmg * 0.3), s.fin ? mat(shade(ALB.sand, 1)) : m, 12, r, false);
  k.pop();
  if (s.a) {                                               // Tiefenarchiv: closed dome, cyan light shelves behind slits
    k.dome(0, h * 0.1 + drum, 0, r, h * 0.44, mat(ALB.copper, MODE.roof), 12, 4);
    k.ringOf(12, () => k.box(r, h * 0.16, 0, 0.04, drum * 0.8, 0.12, E(C.cyan, 2.4)), 0.13);
    k.cyl(0, h * 0.96, 0, 0.1, h * 0.04, E(C.cyan, 2), 6);
    k.glow(0, h * 0.4, w * 0.42, 3, lin(C.cyan), 2); k.glow(w * 0.42, h * 0.4, 0, 3, lin(C.cyan), 1);
  } else if (s.b) {                                        // Echolabor: the dome opened like a flower, a floating sphere of voices
    const y = h * 0.1 + drum;
    k.ringOf(4, () => { k.push(); k.move(r * 0.5, y, 0); k.tiltZ(-0.35); k.scale(0.5, 1, 0.8); k.dome(0, 0, 0, r, h * 0.2, mat(ALB.copper, MODE.roof), 8, 2, 0.2); k.pop(); }, 0.78);
    k.cyl(0, y, 0, 0.08, h * 0.3, t.D, 5);
    k.ball(0, h * 0.82, 0, w * 0.15, E(C.cyanPale, 3, ANIM.breathe), 10);
    k.spin(0, h * 0.82, 0, 0.4, () => k.ringH(0, 0, 0, w * 0.24, 0.03, 0.03, E(C.cyan, 2), 12));
    k.glow(0, h * 0.82, 0, 5, lin(C.cyanPale), 2);
    k.dt(() => k.ringOf(6, () => k.box(r, h * 0.14, 0, 0.04, drum * 0.6, 0.1, E(C.warmWhite, 1.4))));
  } else if (s.dmg < 0.9) {
    k.dome(0, h * 0.1 + drum * (1 - s.dmg * 0.3), 0, r, h * 0.3, mat(shade(ALB.copper, 0.7), MODE.roof), 10, 3, s.dmg);
  }
  if (s.dmg < 0.5) k.dt(() => { door(k, 0, r, 0.7, 1); k.ringOf(4, () => k.box(w * 0.4, 0, w * 0.4, 0.2, h * 0.16, 0.2, t.S), 0); });
});

def('druckerei', 'industry', [3, 4], 4, (k, s) => {
  const { w, d, h, t } = k, m = wall(ALB.brick, 3, s);
  decay(k, s, m);
  const body = h * (s.b ? 0.4 : s.a ? 0.56 : 0.7);
  k.rbox(0, 0, 0, w * 0.88, body, d * 0.86, m, s.dmg);
  if (s.a) {                                               // Stadtzeitung: a ticker of light runs around the house
    k.box(0, body * 0.6, 0, w * 0.9, body * 0.16, d * 0.88, E(C.amber, 2.2, ANIM.chase));
    k.box(0, body, 0, w * 0.9, 0.08, d * 0.88, t.D);
    k.box(-w * 0.24, body + 0.08, -d * 0.28, w * 0.34, h * 0.44 - 0.08, d * 0.26, WALL(ALB.rust, 2));
    k.panel([-w * 0.38, body + 0.3, d * 0.36], [w * 0.38, body + 0.3, d * 0.36], [w * 0.38, body + h * 0.3, d * 0.36], [-w * 0.38, body + h * 0.3, d * 0.36], E(C.warmWhite, 2, ANIM.pulse));
    k.dt(() => { k.beam(-w * 0.3, body, d * 0.36, -w * 0.3, body + 0.3, d * 0.36, 0.05, t.D); k.beam(w * 0.3, body, d * 0.36, w * 0.3, body + 0.3, d * 0.36, 0.05, t.D); door(k, 0, d * 0.43); k.antenna(-w * 0.24, h - 0.3, -d * 0.28, 0.3); });
    k.glow(0, body * 0.7, d * 0.45, 3, lin(C.amber), 2);
  } else if (s.b) {                                        // Lehrwerkstatt: a prism roof throwing wandering spectra
    const spec = mat(0xffffff, MODE.emit, 52, ANIM.spectrum);
    k.grid(2, 3, w * 0.42, d * 0.28, (i, j) => { k.pyramid(0, body, 0, w * 0.38, d * 0.25, h * (0.3 + ((i + j) % 2) * 0.3), (i + j) % 2 ? spec : GL(C.cyanPale, 1.4)); });
    k.glow(0, h * 0.8, 0, 3.4, lin(C.cyanPale), 2);
    k.dt(() => { door(k, 0, d * 0.43); });
  } else if (s.dmg < 0.9) k.roof(0, body * (1 - s.dmg * 0.3), 0, w * 0.86, d * 0.84, 1);
});

// ================================================================================================ Sohle
def('zisterne_der_tausend_lampen', 'industry', [5, 5], 4, (k, s) => {
  const { w, d, h, t } = k, m = mat(shade(ALB.concrete, 1 - s.dmg * 0.3));
  decay(k, s, m);
  k.box(0, 0, 0, w * 0.94, h * 0.12, d * 0.94, m);
  if (s.a) {                                               // Wärmetauscher: steam columns lit red from below
    k.box(0, h * 0.12, 0, w * 0.6, h * 0.2, d * 0.6, WALL(ALB.rust, 2));
    k.ringOf(4, (i) => {
      const hh = h * (0.62 + (i % 2) * 0.24);
      k.cyl(w * 0.3, h * 0.12, w * 0.3, w * 0.13, hh, t.M, 8, w * 0.09);
      k.cyl(w * 0.3, h * 0.12 + hh, w * 0.3, w * 0.1, 0.06, E(C.red, 2.8, ANIM.flicker), 8);
      k.glow(w * 0.3, h * 0.2 + hh, w * 0.3, 2.6, lin(C.red), 1);
    }, 0);
    k.cyl(0, h * 0.32, 0, w * 0.16, h * 0.4, t.M, 8, w * 0.12);
    k.dt(() => k.ringOf(4, () => k.pipes([[w * 0.3, h * 0.4, w * 0.3], [w * 0.1, h * 0.5, w * 0.1]], 0.1), 0));
    k.glow(0, h * 0.7, 0, 3.6, lin(C.red), 2);
  } else if (s.b) {                                        // Klanghalle: an open hall of columns, a thousand small lamps pulse
    k.grid(4, 4, w * 0.26, d * 0.26, () => k.cyl(0, h * 0.12, 0, 0.12, h * 0.6, t.S, 6));
    k.box(0, h * 0.72, 0, w * 0.92, h * 0.1, d * 0.92, t.S);
    k.quad([-w * 0.44, h * 0.715, -d * 0.44], [w * 0.44, h * 0.715, -d * 0.44], [w * 0.44, h * 0.715, d * 0.44], [-w * 0.44, h * 0.715, d * 0.44], E(C.amber, 2, ANIM.twinkle));
    for (const sz of [-1, 1]) k.quad([-w * 0.46, h * 0.74, sz * d * 0.461], [w * 0.46, h * 0.74, sz * d * 0.461], [w * 0.46, h * 0.8, sz * d * 0.461], [-w * 0.46, h * 0.8, sz * d * 0.461], E(C.amber, 2, ANIM.pulse));
    k.box(0, h * 0.82, 0, w * 0.5, h * 0.18, d * 0.5, t.S);
    k.glow(0, h * 0.5, 0, 4.4, lin(C.amber), 2);
  } else {
    k.grid(3, 3, w * 0.3, d * 0.3, (i, j) => { const cut = 1 - s.dmg * k.hash(i, j, 4) * 0.8; k.cyl(0, h * 0.12, 0, 0.14, h * 0.6 * cut, t.S, 6); });
    if (s.dmg < 0.9) k.box(-w * 0.15, h * 0.72, 0, w * 0.6 * (1 - s.dmg), h * 0.1, d * 0.9, t.S);
  }
});

def('ventilhalle', 'industry', [4, 4], 5, (k, s) => {
  const { w, d, h, t } = k, m = wall(ALB.steel, 1, s), plain = mat(shade(ALB.steel, 1 - s.dmg * 0.3));
  decay(k, s, m);
  if (s.a) {                                               // Schutzraum: heavy gates, one calm green light
    k.pyramid(0, 0, 0, w * 0.94, d * 0.92, h * 0.42, plain, 0.74);
    k.box(0, h * 0.42, 0, w * 0.5, h * 0.08, d * 0.46, mat(ALB.dark));
    for (const sx of [-1, 1]) { k.box(sx * w * 0.18, 0, d * 0.42, w * 0.3, h * 0.34, 0.16, mat(ALB.iron)); k.box(sx * w * 0.41, 0, d * 0.3, w * 0.12, h * 0.4, d * 0.3, plain); }
    k.box(0, h * 0.34, d * 0.42, w * 0.72, h * 0.07, 0.16, plain);
    k.box(w * 0.3, h * 0.3, -d * 0.3, 0.16, h * 0.56, 0.16, t.D, false);
    k.box(w * 0.3, h * 0.86, -d * 0.3, 0.3, h * 0.14, 0.3, E(C.green, 2.4));
    k.glow(w * 0.3, h * 0.92, -d * 0.3, 3.6, lin(C.green), 2);
    k.dt(() => k.quad([-0.04, 0.05, d * 0.5 + 0.005], [0.04, 0.05, d * 0.5 + 0.005], [0.04, h * 0.32, d * 0.5 + 0.005], [-0.04, h * 0.32, d * 0.5 + 0.005], E(C.green, 1.6)));
    return;
  }
  k.rbox(0, 0, 0, w * 0.9, h * (s.b ? 0.5 : 0.7), d * 0.86, s.b ? WALL(ALB.steel, 1) : m, s.dmg);
  if (s.b) {                                               // Gedenkhalle: the valve wheels as wreaths of light, names on the walls
    k.gable(0, h * 0.5, 0, w * 0.94, d * 0.9, h * 0.12, mat(ALB.slate, MODE.roof), 'x');
    for (const sx of [-1, 0, 1]) { k.ringV(sx * w * 0.28, h * 0.3, d * 0.43 + 0.04, w * 0.1, 0.04, 0.06, A(2.4, ANIM.breathe, 0.2), 10); k.dt(() => k.ringV(sx * w * 0.28, h * 0.3, -d * 0.43 - 0.04, w * 0.1, 0.04, 0.06, A(2.4, ANIM.breathe, 0.2), 10)); }
    k.spin(0, h * 0.8, 0, 0.2, () => k.ringV(0, 0, 0, h * 0.2, 0.07, 0.08, A(2.6, ANIM.steady, 0.2), 14));
    k.box(0, h * 0.56, 0, 0.12, h * 0.06, 0.12, t.D, false);
    k.glow(0, h * 0.8, 0, 3.8, -1, 2); k.glow(0, h * 0.3, d * 0.5, 2.4, -1, 1);
  } else if (s.dmg < 0.9) k.dt(() => { for (const sx of [-1, 1]) k.ringV(sx * w * 0.28, h * 0.3, d * 0.43 + 0.04, w * 0.1, 0.04, 0.06, mat(ALB.rust), 8); });
});

def('markthoehle', 'civic', [4, 6], 4, (k, s) => {
  const { w, d, h, t } = k, m = mat(shade(ALB.sand, 1 - s.dmg * 0.3));
  decay(k, s, m);
  k.box(0, 0, 0, w * 0.94, 0.08, d * 0.94, P(ALB.concrete));
  if (s.a) {                                               // Glutmarkt: fire baskets and the steam of the cook shops
    for (const sx of [-1, 1]) k.box(sx * w * 0.4, 0.08, 0, w * 0.14, h * 0.5, d * 0.9, WALL(ALB.brick, 5));
    k.push(); k.move(0, h * 0.5, 0); k.scale(1, (h * 0.4) / (w * 0.47), 1); k.tiltX(Math.PI / 2);
    k.cyl(0, -d * 0.45, 0, w * 0.47, d * 0.9, mat(ALB.copper, MODE.roof), 10);
    k.pop();
    k.grid(1, 3, 0, d * 0.28, (_i, j) => { k.chimney(w * (j % 2 ? 0.2 : -0.2), h * 0.7, 0, 0.14, h * 0.3, E(C.ember, 2, ANIM.flicker)); });
    for (const sz of [-1, 1]) { k.fireBowl(-w * 0.2, 0.08, sz * d * 0.47, 0.4); k.fireBowl(w * 0.2, 0.08, sz * d * 0.47, 0.4); }
    k.glow(0, h * 0.4, d * 0.48, 3.6, lin(C.ember), 2); k.glow(0, h * 0.4, -d * 0.48, 3, lin(C.ember), 1);
  } else if (s.b) {                                        // Kiepenmarkt: stalls of carrying baskets under coloured lanterns
    const cols = [C.pink, C.amber, C.green, C.blue, C.gold, C.violet];
    k.grid(2, 4, w * 0.44, d * 0.23, (i, j) => {
      const c = cols[(i * 3 + j) % 6]!;
      k.box(0, 0.08, 0, w * 0.3, h * 0.2, d * 0.13, t.Wd);
      k.shed(0, h * 0.42, 0, w * 0.36, d * 0.18, h * 0.12, mat(shade(lin(c), 0.3), MODE.roof), i ? 3 : 1);
      k.dt(() => { k.box(-w * 0.14, 0.08, d * 0.06, 0.04, h * 0.4, 0.04, t.D, false); k.box(w * 0.14, 0.08, d * 0.06, 0.04, h * 0.4, 0.04, t.D, false); });
      k.box(0, h * 0.28, d * 0.08, 0.14, 0.16, 0.14, E(c, 2.4, ANIM.breathe));
      k.glow(0, h * 0.32, d * 0.08, 1.3, lin(c), (i + j) % 2 ? 1 : 0);
    });
    k.box(0, 0.08, 0, 0.1, h * 0.92, 0.1, t.D, false);
    for (const [sx, sz] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) k.garland(0, h, 0, sx * w * 0.44, h * 0.5, sz * d * 0.44, E(C.gold, 2, ANIM.twinkle), 0.04);
    k.glow(0, h * 0.7, 0, 3.4, lin(C.gold), 2);
  } else {
    for (const sx of [-1, 1]) k.rbox(sx * w * 0.4, 0.08, 0, w * 0.14, h * 0.5, d * 0.9, WALL(shade(ALB.brick, 1 - s.dmg * 0.3), 5), s.dmg);
    if (s.dmg < 0.9) k.box(0, h * 0.5, -d * 0.2, w * 0.9, 0.1, d * 0.5 * (1 - s.dmg), m);
  }
});

// ================================================================================================ Wabe
def('palmenhaus', 'green', [6, 6], 7, (k, s) => {
  const { w, d, h, t } = k, frame = mat(shade(ALB.white, 1 - s.dmg * 0.4));
  decay(k, s, frame);
  k.box(0, 0, 0, w * 0.94, h * 0.06, d * 0.94, P(ALB.concrete));
  if (s.a) {                                               // Festhalle: a glass house with chains of light and a stage
    k.box(0, h * 0.06, 0, w * 0.88, h * 0.3, d * 0.6, GL(C.warmWhite, 1.3));
    k.push(); k.move(0, h * 0.36, 0); k.scale(1, 1, 0.68); k.dome(0, 0, 0, w * 0.44, h * 0.56, GL(C.warmWhite, 1.5), 12, 4); k.pop();
    k.box(0, h * 0.06, d * 0.38, w * 0.4, h * 0.08, d * 0.14, t.Wd);
    k.box(0, h * 0.14, d * 0.44, w * 0.42, h * 0.26, 0.06, A(1.4));
    k.ringOf(8, () => k.garland(0, h * 0.94, 0, w * 0.44, h * 0.36, 0, E(C.amber, 2.2, ANIM.twinkle), 0.05), 0.2);
    k.box(0, h * 0.9, 0, 0.14, h * 0.1, 0.14, A(2.6, ANIM.pulse));
    k.glow(0, h * 0.6, 0, 6, lin(C.warmWhite), 2); k.glow(0, h * 0.2, d * 0.44, 2.4, -1, 1);
  } else if (s.b) {                                        // Saatgutbank: dense jungle under pink-violet grow light
    k.box(0, h * 0.06, 0, w * 0.88, h * 0.22, d * 0.88, GL(C.pink, 1));
    const spots: [number, number, number, number][] = [[0, 0, 1, 2], [-0.28, -0.26, 0.74, 0], [0.28, -0.24, 0.8, 2], [-0.26, 0.26, 0.82, 2], [0.27, 0.27, 0.7, 0], [0, -0.32, 0.6, 1], [0, 0.34, 0.56, 1], [-0.34, 0, 0.62, 0], [0.34, 0.02, 0.6, 0]];
    for (const [x, z, f, kind] of spots) k.tree(w * x * 0.8, h * 0.2, d * z * 0.8, h * (x === 0 && z === 0 ? 0.8 : 0.5 * f), kind, f > 0.75 ? t.Lf : t.Lf2);
    k.ringOf(4, () => { k.box(w * 0.42, h * 0.06, d * 0.42, 0.14, h * 0.8, 0.14, frame, false); k.box(w * 0.42, h * 0.86, d * 0.42, 0.3, 0.12, 0.3, E(C.pink, 2.6)); k.glow(w * 0.42, h * 0.9, d * 0.42, 2.2, lin(C.pink), 1); }, 0);
    k.dt(() => k.ringOf(4, () => k.beam(w * 0.42, h * 0.86, d * 0.42, w * 0.42, h * 0.86, -d * 0.42, 0.06, E(C.violet, 2)), 0));
    k.glow(0, h * 0.5, 0, 6, lin(C.pink), 2);
  } else {
    k.ringOf(4, () => k.box(w * 0.42, h * 0.06, d * 0.42, 0.14, h * 0.4 * (1 - s.dmg * 0.4), 0.14, frame, false), 0);
    k.push(); k.move(0, h * 0.06, 0); k.scale(1, 1, 0.68); k.dome(0, 0, 0, w * 0.44, h * 0.6 * (1 - s.dmg * 0.3), mat(shade(0x30404a, 1 - s.dmg * 0.4), MODE.glass, 0), 10, 3, s.dmg * 0.6); k.pop();
    k.tree(w * 0.1, h * 0.06, 0, h * 0.5, 2, t.Lf2); k.dt(() => k.bush(-w * 0.2, h * 0.06, d * 0.1, 0.4));
  }
});

def('wabe7', 'habitat', [4, 4], 8, (k, s) => {
  const { w, h, t } = k, m = wall(0x464658, 7, s);
  decay(k, s, m);
  if (s.b) {                                               // Stiller Ort: draped windows, one candle on every floor
    const cloth = mat(ALB.canvas), r = w * 0.44, top = h * 0.46;
    k.cyl(0, 0, 0, r, top, mat(0x3a3c4c), 6, r * 0.92, true);
    k.cyl(0, top, 0, r * 1.06, h * 0.03, mat(ALB.dark), 6, r * 1.06, true);
    k.cyl(0, top + h * 0.03, 0, r * 0.8, h * 0.16, cloth, 6, 0.05, true);
    for (let i = 0; i < 4; i++) {
      const y = h * (0.07 + i * 0.1), a = i * 2.2, b = a + 2.6;
      k.panel([Math.cos(a) * r * 1.05, y - 0.2, Math.sin(a) * r * 1.05], [Math.cos(a + 0.9) * r * 1.05, y - 0.2, Math.sin(a + 0.9) * r * 1.05], [Math.cos(a + 0.9) * r, y + 0.5, Math.sin(a + 0.9) * r], [Math.cos(a) * r, y + 0.5, Math.sin(a) * r], cloth);
      k.box(Math.cos(b) * r * 0.9, y, Math.sin(b) * r * 0.9, 0.09, 0.14, 0.09, E(C.amber, 2.4, ANIM.flicker));
      k.glow(Math.cos(b) * r, y + 0.1, Math.sin(b) * r, 1, lin(C.amber), i === 2 ? 2 : 1);
    }
    return;
  }
  k.push(); k.lean(s.dmg * 0.02, 0);
  k.cyl(0, 0, 0, w * 0.4, h * (s.fin ? 0.72 : 0.7) * (1 - s.dmg * 0.25), m, 6, w * 0.36, true);
  k.pop();
  if (s.a) {                                               // Großklinik: green cross light, a landing pad on the roof
    const y = h * 0.72;
    k.cyl(0, y, 0, w * 0.3, h * 0.03, t.D, 8, w * 0.48);
    k.cyl(0, y + h * 0.03, 0, w * 0.48, h * 0.02, t.D, 8);
    k.ringH(0, y + h * 0.05, 0, w * 0.46, 0.06, 0.03, E(C.green, 2.2, ANIM.chase), 10);
    k.box(0, y + h * 0.05, 0, w * 0.3, 0.02, 0.1, E(C.white, 1.6)); k.box(0, y + h * 0.05, 0, 0.1, 0.02, w * 0.3, E(C.white, 1.6));
    k.box(-w * 0.3, y + h * 0.05, -w * 0.3, 0.14, h * 0.23, 0.14, t.P2, false);
    k.box(-w * 0.3, y + h * 0.16, -w * 0.3, 0.5, 0.16, 0.08, E(C.green, 3)); k.box(-w * 0.3, y + h * 0.11, -w * 0.3, 0.16, 0.56, 0.08, E(C.green, 3));
    k.glow(-w * 0.3, y + h * 0.2, -w * 0.3, 3.4, lin(C.green), 2);
    for (let i = 0; i < 3; i++) k.ringH(0, h * (0.2 + i * 0.18), 0, w * 0.41, 0.04, 0.05, E(C.green, 1.2), 6);
    k.dt(() => door(k, 0, w * 0.33, 0.8, 0.9));
  }
});

def('nachthaus', 'green', [3, 3], 5, (k, s) => {
  const { w, d, h, t } = k, m = wall(0x2e3038, 0, s);
  decay(k, s, m);
  if (s.a) {                                               // Nachtgarten: open roof, moon flowers, a cloud of fireflies
    k.box(0, 0, -d * 0.38, w * 0.9, h * 0.5, d * 0.12, mat(0x2e3038)); k.box(-w * 0.39, 0, 0.04 * d, w * 0.12, h * 0.36, d * 0.72, mat(0x2e3038)); k.box(w * 0.39, 0, 0.04 * d, w * 0.12, h * 0.2, d * 0.72, mat(0x2e3038));
    k.box(0, 0, 0.04 * d, w * 0.66, 0.12, d * 0.72, t.Lf);
    const moon = E(C.cold, 2.4, ANIM.breathe);
    const fl: [number, number, number][] = [[-0.16, -0.1, 0.5], [0.14, 0.08, 0.7], [0, 0.24, 0.4], [0.2, -0.16, 0.36], [-0.2, 0.2, 0.3]];
    for (const [x, z, f] of fl) { k.box(w * x, 0.12, d * z, 0.04, h * f, 0.04, t.Lf2, false); k.pyramid(w * x, 0.12 + h * f, d * z, 0.3, 0.3, 0.16, moon, 1.6); k.glow(w * x, 0.2 + h * f, d * z, 1.3, lin(C.cold), 1); }
    k.tree(-w * 0.06, 0.12, -d * 0.12, h * 0.96, 1, t.Lf);
    k.dt(() => { for (let i = 0; i < 8; i++) { const a = i * 2.4, r = w * (0.12 + (i % 3) * 0.1); k.box(Math.cos(a) * r, h * (0.5 + (i % 4) * 0.12), Math.sin(a) * r, 0.04, 0.04, 0.04, E(C.moss, 3, ANIM.blink)); } });
    k.glow(0, h * 0.7, 0, 3.6, lin(C.moss), 2);
    return;
  }
  k.rbox(0, 0, 0, w * 0.8, h * (s.b ? 0.44 : 0.8), d * 0.78, s.b ? mat(0x26282e) : m, s.dmg);
  if (s.b) {                                               // Dunkelkeller: windowless, glowing mushrooms well out of the vents
    k.box(0, h * 0.44, 0, w * 0.84, 0.08, d * 0.82, mat(ALB.dark));
    const cap = E(C.cyan, 2.2, ANIM.breathe), cap2 = E(C.moss, 2, ANIM.breathe);
    k.ringOf(4, (i) => {
      k.box(w * 0.4, h * 0.2, 0, 0.04, h * 0.1, w * 0.3, mat(ALB.dark));
      for (let j = 0; j < 2; j++) k.cyl(w * 0.42, h * (0.16 + j * 0.1), w * (-0.08 + j * 0.14), 0.04, 0.1, (i + j) % 2 ? cap : cap2, 6, 0.12);
      k.glow(w * 0.46, h * 0.26, 0, 1.6, lin(C.cyan), 1);
    }, 0);
    k.cyl(w * 0.12, h * 0.46, -d * 0.1, 0.12, h * 0.34, cap2, 6, 0.07); k.cyl(w * 0.12, h * 0.8, -d * 0.1, 0.1, h * 0.14, cap2, 8, w * 0.26); k.cyl(w * 0.12, h * 0.94, -d * 0.1, w * 0.26, h * 0.06, cap2, 8, 0.1);
    k.cyl(-w * 0.2, h * 0.46, d * 0.16, 0.08, h * 0.14, cap, 6, 0.05); k.cyl(-w * 0.2, h * 0.6, d * 0.16, 0.06, h * 0.1, cap, 8, w * 0.16);
    k.glow(w * 0.12, h * 0.9, -d * 0.1, 3, lin(C.moss), 2);
  }
});

// ================================================================================================ Lichthof
def('ratssaal', 'civic', [5, 5], 8, (k, s) => {
  const { w, d, h } = k, m = wall(0x5a5648, 5, s);
  decay(k, s, m);
  k.box(0, 0, 0, w * 0.94, h * 0.05, d * 0.94, P(ALB.concrete));
  if (s.b) {                                               // Lichtspielhaus: the projector beam on the facade, neon marquee
    k.box(0, h * 0.05, -d * 0.12, w * 0.86, h * 0.28, d * 0.62, WALL(0x5a5648, 2));
    k.box(-w * 0.14, h * 0.05, d * 0.3, w * 0.56, h * 0.56, d * 0.14, mat(0x4a4638));
    k.quad([-w * 0.38, h * 0.3, d * 0.371], [w * 0.1, h * 0.3, d * 0.371], [w * 0.1, h * 0.56, d * 0.371], [-w * 0.38, h * 0.56, d * 0.371], E(C.cold, 2.4, ANIM.flicker));
    k.box(-w * 0.14, h * 0.22, d * 0.4, w * 0.6, h * 0.05, d * 0.1, E(C.pink, 2.6, ANIM.chase));
    k.box(w * 0.32, h * 0.05, d * 0.3, w * 0.16, h * 0.83, w * 0.16, mat(0x4a4638));
    for (const sx of [-1, 1]) k.box(w * 0.32 + sx * w * 0.09, h * 0.3, d * 0.3, 0.07, h * 0.56, w * 0.17, E(C.pink, 2.4, ANIM.chase));
    k.box(w * 0.32, h * 0.88, d * 0.3, 0.2, h * 0.12, 0.2, E(C.amber, 2.6, ANIM.pulse));
    k.glow(-w * 0.14, h * 0.44, d * 0.44, 5, lin(C.cold), 2); k.glow(w * 0.32, h * 0.9, d * 0.3, 3, lin(C.pink), 1);
    k.dt(() => { k.box(-w * 0.14, h * 0.05, d * 0.42, w * 0.3, 0.06, 0.14, mat(0x5a2a2a)); door(k, -w * 0.14, d * 0.37, 0.8, 0.9); });
    return;
  }
  k.rbox(0, h * 0.05, 0, w * 0.86, h * 0.4, d * 0.84, m, s.dmg);
  if (s.dmg < 0.9) k.cyl(0, h * 0.45 * (1 - s.dmg * 0.2), 0, w * 0.32, h * 0.12, m, 12);
  if (s.a) {                                               // Versammlungshalle: a dome with twelve seats of light
    k.dome(0, h * 0.57, 0, w * 0.32, h * 0.36, mat(ALB.gold, MODE.roof), 12, 4);
    k.ringOf(12, () => { k.box(w * 0.36, h * 0.45, 0, 0.12, h * 0.1, 0.12, A(2.6, ANIM.breathe, 0.3)); });
    k.ringOf(4, () => k.glow(w * 0.36, h * 0.52, 0, 1.8, -1, 1), 0.2);
    k.box(0, h * 0.93, 0, 0.1, h * 0.07, 0.1, A(3, ANIM.pulse));
    k.glow(0, h * 0.96, 0, 3.6, -1, 2);
    k.dt(() => { k.arcade(0, h * 0.05, d * 0.44, w * 0.7, h * 0.3, 6, 0.24); door(k, 0, d * 0.42, 0.9, 1.1); });
  } else if (s.dmg < 0.5) k.dome(0, h * 0.57, 0, w * 0.32, h * 0.3, mat(shade(ALB.gold, 0.6), MODE.roof), 10, 3, 0.3);
});

def('urkundenamt', 'civic', [3, 4], 5, (k, s) => {
  const { w, d, h, t } = k, m = wall(ALB.plaster, 6, s);
  decay(k, s, m);
  const body = h * (s.b ? 0.28 : s.a ? 0.6 : 0.62);
  k.rbox(0, 0, 0, w * 0.88, body, d * 0.86, m, s.dmg);
  if (s.a) {                                               // Planungsamt: bright drawing halls, a crane model on the roof
    k.box(0, body, 0, w * 0.92, 0.08, d * 0.9, t.D);
    k.box(0, body + 0.08, d * 0.12, w * 0.7, h * 0.14, d * 0.5, GL(C.warmWhite, 2.2));
    k.box(0, body + 0.08 + h * 0.14, d * 0.12, w * 0.74, 0.05, d * 0.54, t.D);
    k.crane(-w * 0.2, body + 0.08, -d * 0.14, h * 0.3, w * 0.36, 1.57, mat(ALB.gold));
    k.box(-w * 0.2, h * 0.99, -d * 0.14, 0.08, 0.08, 0.08, A(2.6, ANIM.blink));
    k.glow(0, body + h * 0.14, d * 0.4, 3.4, lin(C.warmWhite), 2);
    door(k, 0, d * 0.43);
  } else if (s.b) {                                        // Stadtmodell: under a glass roof the player's city in miniature
    k.gable(0, body, 0, w * 0.9, d * 0.88, h * 0.26, GL(C.cyanPale, 0.7), 'z');
    k.dt(() => { for (let i = 0; i < 9; i++) { const x = ((i % 3) - 1) * w * 0.14, z = (Math.floor(i / 3) - 1) * d * 0.2, hh = h * (0.05 + k.hash(i, 1, 9) * 0.12); k.box(x, body, z, w * 0.09, hh, w * 0.09, mat(ALB.dark)); k.box(x, body + hh, z, 0.05, 0.04, 0.05, i % 4 === 0 ? A(3) : E(C.amber, 2.6, ANIM.twinkle)); } });
    k.box(0, body, 0, w * 0.4, 0.03, d * 0.5, E(C.amber, 1.4, ANIM.twinkle));
    k.glow(0, body + h * 0.2, 0, 4, lin(C.amber), 2);
  } else if (s.dmg < 0.9) k.roof(0, body * (1 - s.dmg * 0.3), 0, w * 0.86, d * 0.84, 2);
});

def('kolonnade', 'civic', [2, 8], 6, (k, s) => {
  const { w, d, h, t } = k, m = mat(shade(ALB.sand, 1 - s.dmg * 0.3));
  decay(k, s, m);
  k.box(0, 0, 0, w * 0.9, 0.1, d * 0.96, m);
  const n = 4;
  for (let i = 0; i < n; i++) {
    const z = -d * 0.4 + (d * 0.8 * i) / (n - 1), cut = s.fin ? 1 : 1 - s.dmg * (0.2 + k.hash(i, 0, 5) * 0.6);
    if (s.b) {                                             // Lichtlabor: lanterns as test rigs, changing colours, measuring beams
      k.box(0, 0.1, z, 0.5, h * 0.12, 0.5, WALL(ALB.wall, 6));
      k.ringOf(3, () => k.beam(0.2, h * 0.12, 0, 0.06, h * 0.56, 0, 0.05, t.M), i);
      k.box(0, h * 0.56, z, 0.3, h * 0.2, 0.3, mat(0xffffff, MODE.emit, 64, ANIM.spectrum));
      k.dish(0, h * 0.76, z, 0.3, i * 1.3);
      k.glow(0, h * 0.66, z, 2.6, lin([C.cyan, C.pink, C.green, C.violet][i]!), i % 2 ? 2 : 1);
      if (i > 0) k.beam(0, h * 0.66, z, 0, h * 0.66, z - (d * 0.8) / (n - 1), 0.03, E(C.cyan, 2.4, ANIM.chase));
    } else {
      k.cyl(0, 0.1, z, 0.18, h * 0.66 * cut, m, 7, 0.12);
      if (s.a) {                                           // Prachtstraße: every giant lantern burns in the accent colour
        k.cyl(0, h * 0.66 + 0.1, z, 0.34, h * 0.03, t.D, 6, 0.34, true);
        k.cyl(0, h * 0.69 + 0.1, z, 0.24, h * 0.2, A(3, ANIM.steady, 0.2), 6, 0.3, true);
        k.pyramid(0, h * 0.89 + 0.1, z, 0.8, 0.8, h * 0.09, mat(ALB.dark));
        k.glow(0, h * 0.8, z, 3.2, -1, i % 2 ? 1 : 2);
        k.dt(() => k.mirrorX(() => k.banner(w * 0.36, 0.1, z + 0.5, h * 0.4)));
      } else if (cut > 0.75) k.cyl(0, 0.1 + h * 0.66 * cut, z, 0.3, h * 0.14, mat(ALB.dark), 6, 0.2, true);
    }
  }
  if (s.a) k.dt(() => k.garland(0, h * 0.7, -d * 0.4, 0, h * 0.7, d * 0.4, A(1.8, ANIM.twinkle), 0.03));
});

// ================================================================================================ Anker
def('montagehalle', 'industry', [5, 6], 8, (k, s) => {
  const { w, d, h, t } = k, m = wall(ALB.slate, 2, s);
  decay(k, s, m);
  const hall = h * (s.b ? 0.4 : s.a ? 0.7 : 0.6);
  k.rbox(0, 0, 0, w * (s.a ? 0.7 : 0.9), hall, d * 0.9, m, s.dmg);
  if (s.a) {                                               // Spiegelwerk: mirror blades on the walls throw sun and moon
    k.gable(0, hall, 0, w * 0.74, d * 0.92, h * 0.12, mat(ALB.dark, MODE.roof), 'z');
    const mirror = mat(lin(C.cold), MODE.glass, 44);
    for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) { const z = -d * 0.34 + i * d * 0.23; k.push(); k.move(sx * w * 0.38, hall * 0.5, z); k.tiltZ(sx * -1.1); k.box(0, 0, 0, 0.7, 0.05, d * 0.18, mirror); k.pop(); }
    k.spin(0, hall + h * 0.12, 0, 0.3, () => { k.push(); k.tiltX(0.6); k.box(0, 0, 0, w * 0.3, 0.06, w * 0.3, mirror); k.pop(); });
    k.box(0, hall + h * 0.04, 0, 0.14, h * 0.1, 0.14, t.D, false);
    k.glow(0, hall + h * 0.2, 0, 4, lin(C.cold), 2); k.glow(w * 0.5, hall * 0.6, 0, 2.4, lin(C.cold), 1);
    door(k, 0, d * 0.45, 1.4, 1.4);
  } else if (s.b) {                                        // Werft der Lüfte: the ribs of an airship with position lights
    k.box(0, hall, 0, w * 0.94, 0.1, d * 0.94, t.D);
    const y = hall + h * 0.34;
    for (let i = 0; i < 5; i++) { const z = -d * 0.36 + i * d * 0.18, r = w * 0.3 * Math.sin(((i + 0.7) / 5.4) * Math.PI) + 0.2; k.ringV(0, y, z, r, 0.06, 0.06, t.M, 12, 'z'); }
    for (const a of [0, 1, 2, 3]) { const c = Math.cos(a * 1.57 + 0.78) * w * 0.26, sn = Math.sin(a * 1.57 + 0.78) * w * 0.26; k.beam(c * 0.6, y + sn * 0.6, -d * 0.4, c, y + sn, 0, 0.05, t.M); k.beam(c, y + sn, 0, c * 0.6, y + sn * 0.6, d * 0.4, 0.05, t.M); }
    for (const sz of [-1, 1]) { k.beam(-w * 0.3, hall, sz * d * 0.2, 0, y - w * 0.28, sz * d * 0.2, 0.08, t.D); k.beam(w * 0.3, hall, sz * d * 0.2, 0, y - w * 0.28, sz * d * 0.2, 0.08, t.D); }
    k.box(0, y, d * 0.42, 0.1, 0.1, 0.1, E(C.red, 3, ANIM.blink)); k.box(0, y, -d * 0.42, 0.1, 0.1, 0.1, E(C.green, 3, ANIM.blink));
    k.box(0, y + w * 0.3, 0, 0.1, 0.1, 0.1, E(C.white, 3, ANIM.blink));
    k.glow(0, y + w * 0.32, 0, 2.6, lin(C.white), 2); k.glow(0, y, d * 0.44, 2, lin(C.red), 1); k.glow(0, y, -d * 0.44, 2, lin(C.green), 1);
  } else if (s.dmg < 0.9) k.dt(() => k.gable(0, hall * (1 - s.dmg * 0.3), -d * 0.2, w * 0.94, d * 0.4, h * 0.1, mat(ALB.dark, MODE.roof), 'z'));
});

def('wetterstation', 'science', [3, 3], 10, (k, s) => {
  const { w, h, t } = k, m = wall(ALB.wall, 4, s);
  decay(k, s, m);
  const hut = h * 0.2;
  k.rbox(0, 0, 0, w * 0.7, hut, w * 0.7, m, s.dmg);
  const mast = h * (s.fin ? (s.a ? 0.66 : 0.8) : 0.5 * (1 - s.dmg * 0.5));
  k.push(); k.lean(s.dmg * 0.08, s.dmg * 0.03);
  k.ringOf(3, () => k.beam(w * 0.22, hut, 0, 0.04, hut + mast, 0, 0.07, t.M), 0.4);
  k.pop();
  if (s.a) {                                               // Sturmwarnung: signal mast with storm balls and a warning light
    const y = hut + mast;
    k.beam(-w * 0.34, y * 0.8, 0, w * 0.34, y * 0.8, 0, 0.06, t.M);
    k.ball(-w * 0.3, y * 0.8 - 0.4, 0, 0.26, mat(ALB.dark), 8); k.ball(w * 0.3, y * 0.8 - 0.4, 0, 0.26, mat(ALB.dark), 8); k.ball(w * 0.3, y * 0.8 - 1, 0, 0.26, mat(ALB.dark), 8);
    k.cyl(0, y, 0, 0.16, h * 0.08, E(C.amberDeep, 3.2, ANIM.pulse), 8);
    k.pyramid(0, y + h * 0.08, 0, 0.4, 0.4, h * 0.05, t.D);
    k.spin(0, y * 0.94, 0, 2.2, () => k.ringOf(3, () => k.cyl(0.26, 0, 0, 0.07, 0.07, t.D, 5, 0.1)));
    k.glow(0, y + h * 0.04, 0, 4.2, lin(C.amberDeep), 2);
    k.dt(() => { k.dish(w * 0.2, hut, w * 0.2, 0.3, 0.8); door(k, 0, w * 0.35); });
  } else if (s.b) {                                        // Blitzfänger: a catching spire, arcs of light
    const y = hut + mast;
    k.box(0, y, 0, 0.06, h - y, 0.06, mat(ALB.copper), false);
    const arc = E(C.white, 3.4, ANIM.flicker);
    k.ringOf(3, (i) => { k.ringH(0, y * (0.5 + i * 0.15), 0, w * (0.2 - i * 0.04), 0.03, 0.03, mat(ALB.copper), 8); }, 0);
    k.beam(0, h * 0.99, 0, w * 0.2, y * 0.86, w * 0.1, 0.04, arc); k.beam(w * 0.2, y * 0.86, w * 0.1, w * 0.1, y * 0.7, -w * 0.12, 0.04, arc); k.beam(0, h * 0.99, 0, -w * 0.18, y * 0.8, -w * 0.06, 0.04, arc);
    k.ringOf(4, () => { k.box(w * 0.4, 0, w * 0.4, 0.2, hut * 1.3, 0.2, t.D); k.box(w * 0.4, hut * 1.3, w * 0.4, 0.12, 0.3, 0.12, E(C.cyan, 2.4, ANIM.level)); }, 0);
    k.glow(0, h * 0.96, 0, 4, lin(C.white), 2); k.glow(0, hut * 1.4, 0, 2.4, lin(C.cyan), 1);
  }
});

def('himmelsdeck', 'transit', [4, 4], 7, (k, s) => {
  const { w, h, t } = k, m = mat(shade(ALB.steel, 1 - s.dmg * 0.3));
  decay(k, s, m);
  const deckY = h * (s.a ? 0.7 : s.b ? 0.5 : 0.6) * (1 - s.dmg * 0.2);
  k.ringOf(4, () => k.beam(w * 0.26, 0, w * 0.26, w * 0.36, deckY, w * 0.36, 0.22, m), 0);
  k.cyl(0, 0, 0, w * 0.14, deckY, WALL(ALB.slate, 1), 8);
  k.push(); k.tiltZ(s.dmg * 0.1);
  k.cyl(0, deckY, 0, w * 0.48 * (1 - s.dmg * 0.3), h * 0.05, m, s.b ? 12 : 8);
  k.pop();
  if (s.a) {                                               // Landeplatz: landing cross, guide beacons, drones
    const y = deckY + h * 0.05 + 0.01;
    k.box(0, y, 0, w * 0.6, 0.02, 0.14, E(C.white, 2)); k.box(0, y, 0, 0.14, 0.02, w * 0.6, E(C.white, 2));
    k.ringOf(8, (i) => { k.box(w * 0.44, y, 0, 0.1, 0.12, 0.1, E(i % 2 ? C.green : C.amber, 2.6, ANIM.chase)); });
    k.box(w * 0.36, y, -w * 0.36, 0.08, h * 0.24, 0.08, t.D, false); k.box(w * 0.36, y + h * 0.24, -w * 0.36, 0.14, 0.14, 0.14, E(C.red, 3, ANIM.blink));
    k.spin(0, y + h * 0.16, 0, 1.2, () => { k.box(w * 0.3, 0, 0, 0.3, 0.07, 0.3, t.D); k.box(w * 0.3, 0.07, 0, 0.06, 0.05, 0.06, A(2.6, ANIM.blink)); });
    k.glow(0, y + 0.2, 0, 4, lin(C.white), 2); k.glow(w * 0.36, y + h * 0.26, -w * 0.36, 2, lin(C.red), 1);
  } else if (s.b) {                                        // Aussichtsplattform: telescopes, a railing of lanterns, a pavilion
    const y = deckY + h * 0.05;
    k.ringH(0, y, 0, w * 0.48, 0.04, 0.2, t.D, 12);
    k.ringOf(12, (i) => { k.box(w * 0.46, y + 0.2, 0, 0.08, 0.12, 0.08, A(2.4, ANIM.steady, 0.2)); if (i % 4 === 0) k.glow(w * 0.46, y + 0.3, 0, 1.5, -1, 1); });
    k.cyl(0, y, 0, w * 0.2, h * 0.22, GL(C.warmWhite, 1.4), 8);
    k.cyl(0, y + h * 0.22, 0, w * 0.3, h * 0.2, mat(ALB.copper, MODE.roof), 8, 0.02);
    k.box(0, y + h * 0.42, 0, 0.05, h * 0.08, 0.05, A(2.8));
    k.ringOf(3, () => { k.box(w * 0.36, y, 0, 0.05, 0.3, 0.05, t.D, false); k.push(); k.move(w * 0.36, y + 0.34, 0); k.tiltZ(0.4); k.box(0.1, 0, 0, 0.36, 0.08, 0.08, mat(ALB.gold)); k.pop(); }, 0.7);
    k.glow(0, y + h * 0.3, 0, 3.6, lin(C.warmWhite), 2);
  }
});

export const LANDMARK_BLUEPRINTS: Readonly<Record<LandmarkId, Blueprint>> = L;
/** Level of the landmark blueprint for a restoration state. */
export function landmarkLevel(stage: number, purpose: 'a' | 'b' | undefined): number {
  if (stage >= 3 && purpose) return purpose === 'a' ? 3 : 4;
  return Math.max(0, Math.min(2, stage));
}
