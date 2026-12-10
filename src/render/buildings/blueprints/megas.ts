// Blueprints of the megastructures (GAME_DESIGN 9.3, 16.3): the seven chapter projects and the six Wunder. `level` is
// the number of completed stages (0 = the dark site), so every project grows visibly with each delivery.
import type { VisualFamily } from '../../../core/content';
import type { MegaprojectId } from '../../../core/ids';
import { A, ALB, ANIM, C, E, GL, Kit, MODE, P, WALL, lin, mat, shade } from '../procgen/kit';
import type { Blueprint } from '../procgen/compile';

const M = {} as Record<MegaprojectId, Blueprint>;

function def(id: MegaprojectId, family: VisualFamily, size: readonly [number, number], h: number, stages: number, build: (k: Kit, st: number, n: number) => void): void {
  const heights: number[] = [];
  for (let s = 0; s <= stages; s++) heights.push(h);
  M[id] = { id, kind: 'mega', family, size, heights, levels: stages + 1, fit: false, build: (k, st) => build(k, Math.max(0, Math.min(stages, st)), stages) };
}
/** The staked-out, dark site every megaproject starts as. */
function site(k: Kit, hex: number = ALB.concrete): void {
  const { w, d } = k;
  k.box(0, 0, 0, w * 0.96, 0.1, d * 0.96, P(shade(hex, 0.7)));
  k.dt(() => k.ringOf(4, () => { k.box(w * 0.44, 0.1, d * 0.44, 0.08, 0.6, 0.08, mat(ALB.wood), false); k.box(w * 0.44, 0.7, d * 0.44, 0.1, 0.1, 0.1, E(C.cyan, 1.6, ANIM.blink)); }, 0));
}

// ================================================================================================ chapter projects
// K1 »Das Altfeuer nähren«: the feeding works of the Leuchtfeuer: hopper, conduits, crystal crown.
def('mp_altfeuer', 'light', [3, 3], 4, 3, (k, st) => {
  const { w, h, t } = k;
  site(k);
  if (st < 1) { k.dt(() => { k.rubble(0, 0.1, 0, w * 0.6, w * 0.6, 3); k.cyl(0, 0.1, 0, w * 0.2, 0.3, mat(ALB.iron), 6, w * 0.26, true); }); return; }
  k.cyl(0, 0.1, 0, w * 0.34, h * 0.24, mat(ALB.iron), 6, w * 0.26, true);
  k.cyl(0, h * 0.24 + 0.1, 0, w * 0.2, h * 0.16, E(C.ember, 1.8, ANIM.flicker), 6, w * 0.24, true);
  k.glow(0, h * 0.4, 0, 2.4, lin(C.ember), 1);
  if (st >= 2) {
    k.ringOf(3, () => { k.box(w * 0.38, 0.1, 0, 0.2, h * 0.6, 0.2, t.M); k.beam(w * 0.38, h * 0.6, 0, w * 0.1, h * 0.44, 0, 0.09, t.D); k.dt(() => k.box(w * 0.38, h * 0.6 + 0.1, 0, 0.12, 0.12, 0.12, A(2.2))); }, 0.5);
  }
  if (st >= 3) {
    k.ringOf(5, (i) => { k.push(); k.move(w * 0.12, h * 0.44, 0); k.lean(0.18, 0); k.pyramid(0, 0, 0, 0.26, 0.26, h * (0.4 + (i % 2) * 0.14), A(2.8, ANIM.breathe, 0.35)); k.pop(); }, 0.2);
    k.pyramid(0, h * 0.44, 0, 0.34, 0.34, h * 0.56, A(3.2, ANIM.pulse, 0.4));
    k.glow(0, h * 0.8, 0, 4.2, -1, 2);
  }
});

// K2 »Das Molenfeuer«: the lighthouse on the mole.
def('mp_molenfeuer', 'harbour', [4, 4], 14, 3, (k, st) => {
  const { w, h, t } = k, stone = mat(ALB.concrete);
  k.cyl(0, 0, 0, w * 0.48, h * 0.05, stone, 8, w * 0.44, true);
  const shaft = h * (st === 0 ? 0.2 : st === 1 ? 0.5 : 0.72);
  k.cyl(0, h * 0.05, 0, w * 0.3, shaft, WALL(st === 0 ? ALB.ruin : ALB.white, 1), 10, w * (st === 0 ? 0.27 : 0.2));
  if (st === 0) { k.dt(() => { k.rubble(w * 0.3, 0.1, w * 0.2, w * 0.4, w * 0.4, 4); }); return; }
  k.dt(() => { for (let i = 1; i <= 3; i++) k.ringH(0, h * 0.05 + (shaft * i) / 4, 0, w * (0.3 - 0.025 * i) + 0.03, 0.06, 0.2, mat(0x5a2a22), 10); });
  if (st === 1) { k.scaffold(w * 0.5, w * 0.5, shaft + h * 0.1); return; }
  const y = h * 0.05 + shaft;
  k.cyl(0, y, 0, w * 0.34, h * 0.02, t.D, 10);
  k.dt(() => k.ringOf(8, () => k.box(w * 0.32, y + h * 0.02, 0, 0.04, h * 0.03, 0.04, t.D, false)));
  k.cyl(0, y + h * 0.02, 0, w * 0.17, h * 0.1, st >= 3 ? A(3.6, ANIM.pulse, 0.3) : mat(ALB.glass, MODE.glass, 2), 8);
  k.cyl(0, y + h * 0.12, 0, w * 0.24, h * 0.06, mat(0x5a2a22, MODE.roof), 8, 0.03);
  k.box(0, y + h * 0.18, 0, 0.05, h * 0.03, 0.05, t.D, false);
  if (st >= 3) {
    k.spin(0, y + h * 0.07, 0, 0.5, () => { k.box(w * 0.2, -h * 0.03, 0, 0.1, h * 0.06, 0.4, E(C.warmWhite, 3)); k.box(-w * 0.2, -h * 0.03, 0, 0.1, h * 0.06, 0.4, E(C.warmWhite, 3)); });
    k.glow(0, y + h * 0.07, 0, 7, -1, 2);
    k.ringOf(4, () => { k.box(w * 0.42, h * 0.05, 0, 0.14, 0.4, 0.14, t.D); k.box(w * 0.42, h * 0.05 + 0.4, 0, 0.1, 0.1, 0.1, A(2.2)); }, 0.4);
  }
});

// K3 »Die Blinde Sternwarte«: the dome that gives the sky its stars back.
def('mp_sternwarte', 'science', [5, 5], 10, 4, (k, st) => {
  const { w, h, t } = k, stone = WALL(st === 0 ? ALB.ruin : ALB.sand, 1);
  k.box(0, 0, 0, w * 0.94, h * 0.08, w * 0.94, P(ALB.concrete));
  const drum = h * (st === 0 ? 0.2 : 0.36);
  k.cyl(0, h * 0.08, 0, w * 0.4, drum, stone, 12);
  if (st === 0) { k.dt(() => k.rubble(0, h * 0.08, 0, w * 0.6, w * 0.6, 4)); return; }
  const y = h * 0.08 + drum, r = w * 0.4, copper = mat(ALB.copper, MODE.roof);
  if (st === 1) { k.scaffold(w * 0.86, w * 0.86, y + h * 0.1); return; }
  if (st === 2) {                                          // the ribs of the dome
    k.ringOf(8, () => k.ringV(0, y, 0, r, 0.1, 0.1, t.M, 12, 'z', 0.25, 0));
    k.cyl(0, y + r * (h * 0.52 / r) - 0.2, 0, 0.3, 0.2, t.M, 8);
    return;
  }
  k.push(); k.move(0, y, 0); k.scale(1, (h * 0.56) / r, 1);
  if (st >= 4) {                                           // the slit is open, the telescope looks out
    for (const sd of [1, -1]) { k.push(); k.scale(sd, 1, 1); k.move(r * 0.1, 0, 0); k.scale(0.9, 1, 1); k.dome(0, 0, 0, r, r, copper, 12, 4); k.pop(); }
  } else k.dome(0, 0, 0, r, r, copper, 12, 4);
  k.pop();
  k.ringH(0, y, 0, r + 0.08, 0.14, 0.14, t.D, 12);
  if (st >= 4) {
    k.push(); k.move(0, y + h * 0.2, r * 0.3); k.tiltX(-0.7);
    k.cyl(0, 0, 0, 0.3, h * 0.3, t.M, 8, 0.22); k.cyl(0, h * 0.3, 0, 0.24, 0.06, E(C.cyanPale, 3, ANIM.breathe), 8);
    k.pop();
    k.box(0, y + 0.1, 0, r * 0.16, h * 0.5, r * 1.9, E(C.cyan, 1.4, ANIM.breathe));
    k.glow(0, y + h * 0.4, 0, 6, lin(C.cyanPale), 2);
    k.ringOf(6, () => k.box(r + 0.1, h * 0.08, 0, 0.1, 0.3, 0.1, E(C.cyan, 2)), 0.3);
  } else k.dt(() => k.box(0, y + 0.1, 0, r * 0.12, h * 0.56, r * 1.6, t.D));
});

// K4 »Die Schleife«: the hub of the maglev ring (the viaduct itself follows the track polylines).
def('mp_schleife', 'transit', [4, 4], 5, 6, (k, st, n) => {
  const { w, h, t } = k;
  site(k, ALB.slate);
  if (st === 0) { k.dt(() => { k.box(0, 0.1, 0, w * 0.4, 0.5, w * 0.4, mat(ALB.ruin)); k.rubble(0, 0.1, w * 0.2, w * 0.7, w * 0.4, 3); }); return; }
  k.cyl(0, 0.1, 0, w * 0.3, h * 0.36, WALL(ALB.slate, 2), 8);
  k.cyl(0, h * 0.36 + 0.1, 0, w * 0.46, h * 0.08, t.D, 12);
  // one glowing segment of the ring per completed stage
  k.push(); k.move(0, h * 0.44 + 0.1, 0); k.tiltX(Math.PI / 2);
  for (let i = 0; i < n; i++) k.ringV(0, 0, 0, w * 0.44, 0.12, 0.1, i < st ? A(2.6, ANIM.chase, 0.2) : mat(ALB.dark), 3, 'z', 1 / n, i / n);
  k.pop();
  if (st >= 2) { k.cyl(0, h * 0.44 + 0.1, 0, w * 0.16, h * 0.3, GL(C.cyan, 1.2), 8); k.cyl(0, h * 0.74 + 0.1, 0, w * 0.22, h * 0.06, t.D, 8); }
  if (st >= 4) k.ringOf(4, () => { k.beam(w * 0.3, h * 0.44, 0, w * 0.46, h * 0.1, 0, 0.14, t.M); }, 0.78);
  if (st >= n) { k.box(0, h * 0.8 + 0.1, 0, 0.1, h * 0.2 - 0.1, 0.1, A(3, ANIM.pulse)); k.glow(0, h * 0.9, 0, 4, -1, 2); }
  k.glow(0, h * 0.5, 0, 1.6 + st * 0.4, -1, 1);
});

// K5 »Der Wabenkern«: the core of the honeycomb megastructure lights up cell by cell.
def('mp_wabenkern', 'mega', [4, 4], 16, 6, (k, st, n) => {
  const { w, h, t } = k, dark = WALL(0x30303c, 7), lit = WALL(0x464658, 7);
  k.cyl(0, 0, 0, w * 0.48, h * 0.04, P(ALB.concrete), 6, w * 0.48, true);
  const tiers = 6, th = (h * 0.84) / tiers;
  for (let i = 0; i < tiers; i++) {
    const r = w * (0.44 - i * 0.03), alive = i < st;
    k.cyl(0, h * 0.04 + i * th, 0, r, th * 0.9, alive ? lit : dark, 6, r - 0.06, true);
    k.cyl(0, h * 0.04 + i * th + th * 0.9, 0, r + 0.05, th * 0.1, alive ? A(2, ANIM.breathe, 0.2) : mat(ALB.dark), 6, r + 0.05, true);
    if (alive && i % 2 === 0) k.glow(r, h * 0.04 + (i + 0.5) * th, 0, 2.2, -1, 1);
  }
  if (st >= n) { k.cyl(0, h * 0.88, 0, w * 0.12, h * 0.12, A(3.4, ANIM.pulse, 0.3), 6, 0.04, true); k.glow(0, h * 0.94, 0, 6, -1, 2); } else k.dt(() => k.crane(0, h * 0.04 + Math.max(1, st) * th, 0, th * 0.9, w * 0.5, 0.6));
  k.dt(() => k.ringOf(6, () => k.beam(w * 0.46, 0, 0, w * 0.34, h * 0.3, 0, 0.12, t.M), 0.52));
});

// K6 »Die Halle der Bleibenden«: millions of lens niches.
def('mp_halle', 'civic', [6, 6], 9, 4, (k, st, n) => {
  const { w, d, h, t } = k, stone = st === 0 ? WALL(ALB.ruin, 7) : WALL(0x5a5648, 7);
  k.box(0, 0, 0, w * 0.96, h * 0.06, d * 0.96, P(ALB.concrete));
  k.rbox(0, h * 0.06, 0, w * 0.84, h * 0.4, d * 0.8, stone, st === 0 ? 0.9 : st === 1 ? 0.3 : 0);
  if (st === 0) { k.dt(() => k.rubble(0, h * 0.06, d * 0.42, w * 0.8, 0.5, 4)); return; }
  if (st === 1) { k.scaffold(w * 0.9, d * 0.86, h * 0.5); return; }
  k.pyramid(0, h * 0.46, 0, w * 0.88, d * 0.84, h * 0.3, stone, 0.5);
  k.ringOf(4, () => k.box(w * 0.4, h * 0.06, d * 0.4, w * 0.12, h * 0.56, d * 0.12, mat(0x4a4638)), 0);
  if (st >= 3) {
    k.box(0, h * 0.76, 0, w * 0.44, h * 0.06, d * 0.42, t.D);
    k.dome(0, h * 0.82, 0, w * 0.2, h * 0.18, GL(C.warmWhite, st >= n ? 2.4 : 0.6), 10, 3);
    k.arcade(0, h * 0.06, d * 0.44, w * 0.6, h * 0.3, 6, 0.3);
  }
  if (st >= n) {
    k.ringOf(4, () => { k.box(w * 0.4, h * 0.62, d * 0.4, 0.2, h * 0.16, 0.2, A(2.8, ANIM.breathe, 0.4)); k.glow(w * 0.4, h * 0.7, d * 0.4, 2.6, -1, 1); }, 0);
    for (const y of [h * 0.2, h * 0.34]) k.box(0, y, 0, w * 0.845, 0.06, d * 0.805, E(C.warmWhite, 1.8, ANIM.twinkle));
    k.glow(0, h * 0.92, 0, 7, lin(C.warmWhite), 2);
  }
});

// K7 »Der Anker«: the terminal and its tether into the sky; at the end running lights climb the rope.
def('mp_anker', 'mega', [6, 6], 30, 6, (k, st, n) => {                 // the tether rises far above the nominal height
  const { w, h, t } = k;
  k.cyl(0, 0, 0, w * 0.48, h * 0.02, P(ALB.concrete), 8, w * 0.48, true);
  if (st === 0) { k.dt(() => { k.ringOf(3, () => k.beam(w * 0.4, h * 0.02, 0, w * 0.2, h * 0.08, 0, 0.3, mat(ALB.rust)), 0.3); k.rubble(0, h * 0.02, 0, w * 0.5, w * 0.5, 4); }); return; }
  const base = h * 0.1;
  k.cyl(0, h * 0.02, 0, w * 0.4, base, WALL(0x464658, 2), 8, w * 0.3, true);
  k.ringOf(4, () => k.beam(w * 0.46, h * 0.02, 0, w * 0.16, base + h * (st >= 2 ? 0.1 : 0.04), 0, 0.34, t.M), 0.4);
  if (st >= 2) { k.cyl(0, base + h * 0.02, 0, w * 0.2, h * 0.1, WALL(0x3a3c4c, 1), 8, w * 0.14); k.ringH(0, base + h * 0.12, 0, w * 0.3, 0.2, 0.14, t.D, 10); }
  if (st >= 3) {
    k.ringOf(4, () => { k.box(w * 0.36, base, 0, 0.3, h * 0.05, 0.3, t.P2); k.box(w * 0.36, base + h * 0.05, 0, 0.16, 0.16, 0.16, A(2.4, ANIM.blink)); }, 1.18);
    k.cyl(0, base + h * 0.12, 0, w * 0.1, h * 0.1, t.M, 6, w * 0.05);
  }
  if (st >= 4) {                                           // the tether goes up
    const top = st >= 5 ? 140 : h;
    k.box(0, base + h * 0.22, 0, 0.12, top - base - h * 0.22, 0.12, st >= n ? E(C.cold, 2.6, ANIM.chase) : mat(ALB.steel), false);
    k.spin(0, base + h * 0.3, 0, 0.3, () => k.ringH(0, 0, 0, w * 0.2, 0.06, 0.06, A(2.2, ANIM.steady, 0.3), 10));
    k.glow(0, base + h * 0.3, 0, 3.6, -1, 1);
  }
  if (st >= 5) k.ringOf(3, () => { k.push(); k.move(w * 0.26, base + h * 0.12, 0); k.tiltZ(-0.5); k.cyl(0, 0, 0, 0.12, 0.3, t.M, 8, w * 0.12); k.pop(); }, 0.2);
  if (st >= n) { for (const y of [h * 0.5, h * 0.75, h]) { k.box(0, y, 0, 0.3, 0.3, 0.3, E(C.cold, 3, ANIM.pulse)); k.glow(0, y, 0, 4, lin(C.cold), 2); } }
});

// ================================================================================================ Wunder (five stages each)
def('w_lichtdom', 'mega', [4, 4], 18, 5, (k, st) => {
  const { w, h, t } = k;
  site(k);
  if (st === 0) return;
  const r = w * 0.46, ribs = [0, 4, 6, 8, 8, 8][st]!;
  k.cyl(0, 0.1, 0, r, h * 0.04, t.S, 8, r, true);
  k.push(); k.move(0, h * 0.04, 0); k.scale(1, (h * 0.9) / r, 1);
  k.ringOf(ribs, () => k.ringV(0, 0, 0, r, 0.09, 0.09, st >= 3 ? A(2, ANIM.chase, 0.3) : t.M, 12, 'z', st >= 2 ? 0.25 : 0.14, 0));
  if (st >= 4) k.dome(0, 0, 0, r * 0.9, r * 0.9, GL(C.warmWhite, st >= 5 ? 2 : 0.8), 8, 4);
  k.pop();
  if (st >= 5) { k.box(0, h * 0.92, 0, 0.2, h * 0.08, 0.2, A(3.4, ANIM.pulse, 0.3)); k.glow(0, h * 0.6, 0, 9, -1, 2); } else k.glow(0, h * 0.2, 0, 2 + st, -1, 1);
});

def('w_weltenuhr', 'mega', [4, 4], 16, 5, (k, st) => {
  const { w, h, t } = k;
  site(k);
  if (st === 0) return;
  const shaft = h * [0, 0.3, 0.5, 0.56, 0.56, 0.6][st]!;
  k.box(0, 0.1, 0, w * 0.5, shaft, w * 0.34, WALL(ALB.sand, 5));
  if (st >= 2) k.ringOf(2, () => k.box(w * 0.34, 0.1, 0, w * 0.16, shaft * 0.6, w * 0.3, t.P2));
  if (st >= 3) {
    const y = shaft + w * 0.46 + 0.1;
    const R = w * 0.46;
    k.ringV(0, y, 0, R, 0.2, 0.3, mat(ALB.gold), 16);
    for (const sz of [1, -1]) k.ringV(0, y, sz * 0.16, R * 0.9, 0.05, 0.02, A(2.4, ANIM.steady, 0.3), 16);
    k.glow(0, y, 0.3, 4, -1, 1);
    if (st >= 4) { k.push(); k.move(0, y, 0); k.beam(0, 0, 0.18, w * 0.34, 0, 0.18, 0.09, A(3, ANIM.steady, 0.4)); k.beam(0, 0, 0.18, 0, w * 0.24, 0.18, 0.11, A(3, ANIM.steady, 0.4)); k.pop(); }
    if (st >= 5) { k.spin(0, y + w * 0.5, 0, 0.3, () => k.ringH(0, 0, 0, w * 0.36, 0.07, 0.07, A(2.6, ANIM.chase, 0.2), 12)); k.pyramid(0, y + w * 0.46, 0, 0.3, 0.3, h - y - w * 0.46, A(3.2, ANIM.pulse, 0.3)); k.glow(0, y + w * 0.5, 0, 8, -1, 2); }
  }
});

def('w_himmelsgarten', 'mega', [4, 4], 15, 5, (k, st) => {
  const { w, h, t } = k;
  site(k);
  if (st === 0) return;
  k.cyl(0, 0.1, 0, w * 0.12, h * (0.16 + st * 0.15), mat(ALB.wood), 6, w * 0.07);
  for (let i = 0; i < st; i++) {
    const y = h * (0.12 + i * 0.16), r = w * (0.46 - i * 0.06);
    k.cyl(0, y, 0, r * 0.6, h * 0.03, t.S, 8, r);
    k.cyl(0, y + h * 0.03, 0, r, h * 0.015, t.Lf, 8);
    k.ringOf(3 + (i % 2), () => k.tree(r * 0.66, y + h * 0.045, 0, h * 0.13, i % 3, i % 2 ? t.Lf2 : t.Lf), i * 0.9);
    k.ringH(0, y + h * 0.02, 0, r + 0.02, 0.05, 0.05, E(C.moss, 1.8, ANIM.breathe), 8);
    if (i % 2 === 0) k.glow(r, y + h * 0.05, 0, 2.2, lin(C.moss), 1);
  }
  if (st >= 5) { k.tree(0, h * 0.76, 0, h * 0.24, 2, t.Lf); k.box(0, h * 0.76, 0, 0.12, h * 0.1, 0.12, A(3, ANIM.pulse)); k.glow(0, h * 0.9, 0, 7, lin(C.moss), 2); }
});

def('w_bibliothek', 'mega', [4, 4], 14, 5, (k, st) => {
  const { w, h, t } = k;
  site(k);
  for (let i = 0; i < st; i++) {
    const s = w * (0.92 - i * 0.16), y = 0.1 + i * h * 0.17;
    k.box(0, y, 0, s, h * 0.15, s, WALL(i % 2 ? ALB.sand : ALB.plaster, 1));
    k.box(0, y + h * 0.15, 0, s + 0.1, h * 0.02, s + 0.1, t.D);
    k.box(0, y + h * 0.05, 0, s + 0.02, h * 0.03, s + 0.02, E(C.cyan, 1.8, ANIM.chase));
    if (i % 2 === 0) k.glow(s / 2, y + h * 0.08, s / 2, 2.2, lin(C.cyan), 1);
  }
  if (st >= 5) { k.pyramid(0, 0.1 + h * 0.85, 0, w * 0.2, w * 0.2, h * 0.14, E(C.cyanPale, 3, ANIM.pulse)); k.glow(0, h * 0.92, 0, 7, lin(C.cyanPale), 2); }
});

def('w_tiefenspeicher', 'mega', [4, 4], 12, 5, (k, st) => {
  const { w, h, t } = k;
  site(k, ALB.slate);
  if (st === 0) return;
  k.cyl(0, 0.1, 0, w * 0.2, h * (0.1 + st * 0.12), GL(C.ember, 0.6 + st * 0.3), 8);
  const n = [0, 2, 4, 6, 6, 6][st]!;
  k.ringOf(n, (i) => { const hh = h * (0.34 + (i % 3) * 0.12) * (st >= 4 ? 1.3 : 1); k.tank(w * 0.34, 0.1, 0, w * 0.11, hh, mat(i % 2 ? ALB.steel : ALB.copper)); k.dt(() => k.beam(w * 0.34, hh * 0.7, 0, w * 0.1, hh * 0.5, 0, 0.08, t.M)); }, 0.3);
  if (st >= 3) k.ringH(0, h * 0.3, 0, w * 0.46, 0.08, 0.1, E(C.ember, 2, ANIM.chase), 12);
  if (st >= 5) { k.cyl(0, h * 0.7 + 0.1, 0, w * 0.26, h * 0.06, t.D, 8); k.cyl(0, h * 0.76 + 0.1, 0, w * 0.16, h * 0.24 - 0.1, E(C.ember, 3, ANIM.breathe), 8, 0.03); k.glow(0, h * 0.86, 0, 7, lin(C.ember), 2); } else k.glow(0, h * 0.2, 0, 2 + st, lin(C.ember), 1);
});

def('w_fernfeuer', 'mega', [4, 4], 20, 5, (k, st) => {
  const { w, h, t } = k;
  site(k);
  if (st === 0) return;
  const top = h * [0, 0.24, 0.44, 0.62, 0.8, 0.86][st]!;
  k.ringOf(3, () => k.beam(w * 0.42, 0.1, 0, w * 0.06, top, 0, 0.2, t.M), 0.5);
  k.cyl(0, 0.1, 0, w * 0.08, top, t.D, 6);
  for (let i = 1; i < st; i++) k.ringH(0, (top * i) / st, 0, w * (0.42 - (0.36 * i) / st) + 0.12, 0.07, 0.07, A(2.2, ANIM.chase, 0.2), 10);
  if (st >= 5) { k.cyl(0, top, 0, w * 0.16, h * 0.02, t.D, 8); k.cyl(0, top + h * 0.02, 0, w * 0.1, h * 0.08, A(3.8, ANIM.pulse, 0.3), 8); k.pyramid(0, top + h * 0.1, 0, w * 0.3, w * 0.3, h * 0.04, t.D); k.spin(0, top + h * 0.06, 0, 0.4, () => k.box(w * 0.14, -0.2, 0, 0.1, 0.4, 0.3, E(C.warmWhite, 3))); k.glow(0, top + h * 0.06, 0, 9, -1, 2); } else k.glow(0, top, 0, 2 + st, -1, 1);
});

export const MEGA_BLUEPRINTS: Readonly<Record<MegaprojectId, Blueprint>> = M;
