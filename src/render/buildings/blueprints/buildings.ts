// Blueprints of the 61 buildings (GAME_DESIGN 6.2, 8.2 - 8.8). One function per type; the level adds mass (L2), then a
// crown light in the accent colour and one animated element (L3). The hero part of each type sits inside `k.only()`:
// a tenant of a preserved ruin shows only that part on top of the old facade.
import type { VisualFamily } from '../../../core/content';
import type { BuildingId } from '../../../core/ids';
import { A, ALB, ANIM, C, E, GL, Kit, MODE, P, WALL, lin, mat, shade } from '../procgen/kit';
import type { Blueprint } from '../procgen/compile';

const TAU = Math.PI * 2;
const B = {} as Record<BuildingId, Blueprint>;

function def(id: BuildingId, family: VisualFamily, size: readonly [number, number], heights: readonly number[], build: (k: Kit, lv: number) => void): void {
  B[id] = { id, kind: 'building', family, size, heights, levels: heights.length, build };
}
/** Paved pad over the whole footprint. */
function pad(k: Kit, hex: number = ALB.concrete, y = 0.05): void { k.box(0, 0, 0, k.fw - 0.08, y, k.fd - 0.08, mat(hex)); }
/** Door on the +z face of a block. */
function door(k: Kit, x: number, z: number, w = 0.3, h = 0.42, m = mat(ALB.dark)): void {
  k.dt(() => k.quad([x - w / 2, 0.02, z + 0.012], [x + w / 2, 0.02, z + 0.012], [x + w / 2, h, z + 0.012], [x - w / 2, h, z + 0.012], m));
}

// ================================================================================================ light
def('leuchtfeuer', 'light', [3, 3], [5, 6, 7.5, 9, 11], (k, lv) => {
  const { w, h, t } = k, stone = P(ALB.concrete);
  k.box(0, 0, 0, w * 0.82, h * 0.1, w * 0.82, stone);
  k.pyramid(0, h * 0.1, 0, w * 0.52, w * 0.52, h * 0.62, WALL(ALB.iron, 1), 0.6);
  k.only(() => {
    k.cyl(0, h * 0.72, 0, w * 0.24, h * 0.03, t.D, 8);
    k.cyl(0, h * 0.75, 0, w * 0.13, h * 0.14, A(3.4, ANIM.pulse, 0.25), 8);
    k.glow(0, h * 0.82, 0, 3.4 + lv * 0.6, -1, 2);
    k.pyramid(0, h * 0.89, 0, w * 0.36, w * 0.36, h * 0.11, t.D);
  });
  k.dt(() => { k.ringOf(4, () => k.box(w * 0.14, h * 0.75, 0, 0.05, h * 0.14, 0.05, t.D, false), Math.PI / 4); door(k, 0, w * 0.41, 0.4, 0.55); });
  if (lv >= 2) { k.ringOf(4, () => k.pyramid(w * 0.32, h * 0.1, 0, w * 0.26, w * 0.26, h * 0.44, stone, 0.5)); k.ringH(0, h * 0.45, 0, w * 0.25, 0.08, 0.06, t.D, 8); }
  if (lv >= 3) {
    k.ringOf(4, () => { k.box(w * 0.36, 0, w * 0.36, 0.14, h * 0.4, 0.14, stone); k.bulb(w * 0.36, h * 0.4, w * 0.36, 0.12, A(2.4), 1.2, 1); });
    k.ringH(0, h * 0.775, 0, w * 0.3, 0.05, 0.04, A(2, ANIM.chase), 10);
  }
  if (lv >= 4) { k.cyl(0, h * 0.5, 0, w * 0.2, h * 0.04, t.D, 8, w * 0.47); k.cyl(0, h * 0.54, 0, w * 0.47, h * 0.02, t.D, 8); k.ringOf(4, () => k.box(w * 0.42, h * 0.56, 0, 0.1, h * 0.12, 0.1, A(2, ANIM.steady, 0.2)), 0.78); k.spin(0, h * 0.6, 0, 0.5, () => k.ringH(0, 0, 0, w * 0.42, 0.06, 0.05, A(1.8), 12)); k.dt(() => k.ringOf(8, () => k.box(w * 0.27, h * 0.72, 0, 0.2, 0.03, 0.04, t.D))); }
  if (lv >= 5) { k.ringOf(6, () => k.pyramid(w * 0.2, h * 0.86, 0, 0.1, 0.1, h * 0.14, A(1.6, ANIM.steady, 0.4))); k.spin(0, h * 0.5, 0, -0.35, () => k.ringH(0, 0, 0, w * 0.48, 0.05, 0.04, A(1.5), 12)); }
});

def('altfeuer', 'light', [3, 3], [6], (k) => {
  const { w, h, t } = k;
  k.cyl(0, 0, 0, w * 0.42, h * 0.06, P(ALB.concrete), 6, w * 0.38, true);
  k.only(() => {
    k.ringOf(3, () => k.beam(w * 0.36, h * 0.06, 0, w * 0.07, h * 0.74, 0, 0.16, t.D), 0.5);
    k.cyl(0, h * 0.72, 0, w * 0.1, h * 0.08, t.D, 6, w * 0.2);
    k.pyramid(0, h * 0.8, 0, w * 0.3, w * 0.3, h * 0.2, A(3.2, ANIM.flicker, 0.2));
    k.glow(0, h * 0.86, 0, 3.6, -1, 2);
  });
  k.ringH(0, h * 0.4, 0, w * 0.27, 0.07, 0.07, t.M, 9);
  k.dt(() => k.ringOf(3, () => k.bulb(w * 0.36, h * 0.06, 0, 0.1, A(1.6), 0.7), 0.5));
});

def('lichtquell', 'light', [1, 1], [1.2], (k) => {
  const { w, h } = k;
  k.cyl(0, 0, 0, w * 0.44, h * 0.22, P(ALB.concrete), 8, w * 0.36);
  k.only(() => { k.cyl(0, h * 0.22, 0, w * 0.16, h * 0.78, E(C.cyanPale, 2.6, ANIM.breathe), 6, w * 0.04); k.glow(0, h * 0.6, 0, 1.8, lin(C.cyanPale), 1); });
  k.dt(() => k.ringOf(4, () => k.box(w * 0.36, h * 0.22, 0, 0.07, 0.1, 0.07, k.t.D)));
});

def('schlafstatt', 'green', [1, 1], [0.3], (k) => {
  const { w, h } = k;
  k.cyl(0, 0, 0, w * 0.5, h * 0.5, k.t.Lf, 8, w * 0.42);
  k.disc(0, h * 0.34, 0, w * 0.3, mat(ALB.moss, MODE.leaf), 8);
  k.only(() => k.ringOf(6, () => { k.box(w * 0.4, h * 0.5, 0, 0.05, h * 0.5, 0.05, E(C.warmWhite, 1.4, ANIM.breathe)); }));
  k.glow(0, h, 0, 0.9, lin(C.warmWhite), 0);
});

def('lichtmast', 'light', [1, 1], [2.4], (k) => {
  const { h, t } = k;
  k.box(0, 0, 0, 0.2, h * 0.07, 0.2, P(ALB.concrete));
  k.box(0, h * 0.07, 0, 0.07, h * 0.75, 0.07, t.D, false);
  k.only(() => { k.box(0, h * 0.82, 0, 0.2, h * 0.11, 0.2, A(2.8)); k.pyramid(0, h * 0.93, 0, 0.3, 0.3, h * 0.07, t.D); k.glow(0, h * 0.87, 0, 1.5, -1, 1); });
});

def('lichtrelais', 'light', [1, 1], [3.4], (k) => {
  const { h, t } = k;
  k.cyl(0, 0, 0, 0.2, h * 0.08, P(ALB.concrete), 6, 0.14);
  k.box(0, h * 0.08, 0, 0.1, h * 0.62, 0.1, t.M, false);
  k.only(() => {
    k.cyl(0, h * 0.7, 0, 0.3, h * 0.035, t.D, 6, 0.3, true);
    k.cyl(0, h * 0.735, 0, 0.14, h * 0.16, A(3, ANIM.steady, 0.15), 6, 0.2, true);
    k.cyl(0, h * 0.895, 0, 0.3, h * 0.03, t.D, 6, 0.1, true);
    k.box(0, h * 0.925, 0, 0.035, h * 0.075, 0.035, t.D, false);
    k.glow(0, h * 0.8, 0, 2, -1, 1);
  });
  k.dt(() => k.ringOf(3, () => k.box(0.2, h * 0.4, 0, 0.16, 0.2, 0.03, mat(0x10182c, MODE.glass, 0)), 0.4));
});

def('lichtbogenturm', 'light', [2, 2], [7], (k) => {
  const { w, h, t } = k;
  k.box(0, 0, 0, w * 0.8, h * 0.08, w * 0.5, P(ALB.concrete));
  k.only(() => {
    k.mirrorX(() => k.beam(w * 0.34, h * 0.08, 0, w * 0.2, h * 0.74, 0, 0.26, t.M));
    k.ringV(0, h * 0.74, 0, w * 0.25, 0.09, 0.09, A(3.2, ANIM.chase, 0.2), 12, 'z', 0.5, 0);
    k.glow(0, h * 0.88, 0, 3, -1, 2);
  });
  k.mirrorX(() => k.box(w * 0.2, h * 0.74, 0, 0.14, h * 0.05, 0.14, t.D));
  k.dt(() => { k.beam(-w * 0.3, h * 0.36, 0, w * 0.3, h * 0.36, 0, 0.07, t.D); k.mirrorX(() => k.bulb(w * 0.36, h * 0.08, 0, 0.1, A(1.6), 0.7)); });
});

def('zehrlampe', 'light', [1, 1], [2.8], (k) => {
  const { h } = k, black = P(0x121216);
  k.pyramid(0, 0, 0, 0.34, 0.34, h * 0.2, black, 0.3);
  k.push(); k.lean(0.08, -0.05);
  k.box(0, h * 0.2, 0, 0.06, h * 0.5, 0.06, black, false);
  k.only(() => { k.pyramid(0, h * 0.7, 0, 0.16, 0.16, h * 0.3, E(C.cold, 3.2, ANIM.steady)); k.glow(0, h * 0.82, 0, 1.6, lin(C.cold), 1); });
  k.pop();
  k.dt(() => k.ringOf(3, () => k.beam(0.05, h * 0.62, 0, 0.2, h * 0.86, 0, 0.03, black), 0.3));
});

// ================================================================================================ energy
def('solarsegel', 'energy', [1, 2], [1.6, 2.2, 3], (k, lv) => {
  const { w, d, h, t } = k, cell = mat(0x0e1a34, MODE.glass, 0);
  k.box(0, 0, 0, w * 0.5, 0.08, d * 0.6, P(ALB.concrete));
  if (lv < 3) {
    k.box(0, 0.08, 0, 0.08, h * 0.5, 0.08, t.D, false);
    k.only(() => {
      k.push(); k.move(0, h * 0.5, 0); k.tiltX(-0.6);
      k.box(0, 0, 0, w * 0.95, 0.04, d * (lv === 1 ? 0.62 : 0.5), cell);
      k.pop();
      if (lv === 2) { k.push(); k.move(0, h * 0.74, -d * 0.2); k.tiltX(-0.6); k.box(0, 0, 0, w * 0.95, 0.04, d * 0.42, cell); k.pop(); k.box(0, 0.08, -d * 0.2, 0.06, h * 0.72, 0.06, t.D, false); }
    });
    return;
  }
  k.box(0, 0.08, 0, 0.1, h * 0.55, 0.1, t.M, false);
  k.only(() => k.spin(0, h * 0.55, 0, 0.12, () => {
    k.ringOf(5, () => { k.push(); k.move(w * 0.24, 0.1, 0); k.tiltZ(0.75); k.box(0, 0, 0, w * 0.44, 0.03, w * 0.36, cell); k.pop(); });
  }));
  k.crown(0, h * 0.86, 0, 0.1);
});

def('brennkammer', 'energy', [2, 2], [2.6, 3.6], (k, lv) => {
  const { w, d, h, t } = k;
  k.box(-w * 0.1, 0, 0, w * 0.74, h * 0.42, d * 0.8, P(ALB.brick));
  k.only(() => { k.chimney(w * 0.28, 0, -d * 0.2, 0.2, h * 0.98, E(C.ember, 2.2, ANIM.flicker)); });
  k.quad([-w * 0.3, h * 0.08, d * 0.401], [w * 0.05, h * 0.08, d * 0.401], [w * 0.05, h * 0.26, d * 0.401], [-w * 0.3, h * 0.26, d * 0.401], E(C.ember, 1.8, ANIM.flicker));
  k.dt(() => { k.pipes([[-w * 0.3, h * 0.42, 0], [-w * 0.3, h * 0.55, 0], [w * 0.28, h * 0.55, -d * 0.2]], 0.08); k.vent(-w * 0.2, h * 0.42, -d * 0.2); });
  if (lv >= 2) { k.chimney(w * 0.28, 0, d * 0.22, 0.17, h * 0.82, E(C.ember, 2, ANIM.flicker)); k.box(-w * 0.1, h * 0.42, -d * 0.05, w * 0.5, h * 0.16, d * 0.5, t.P2); k.crown(-w * 0.1, h * 0.58, -d * 0.05, 0.1); }
});

def('speicherbank', 'energy', [1, 2], [1.4, 2, 2.8], (k, lv) => {
  const { w, d, h, t } = k, n = lv + 1;
  k.box(0, 0, 0, w, 0.1, d, P(ALB.concrete));
  k.only(() => {
    for (let i = 0; i < n; i++) {
      const z = -d / 2 + (d * (i + 0.5)) / n, hh = h * (0.78 + 0.22 * ((i + lv) % 2));
      k.box(0, 0.1, z, w * 0.8, hh - 0.1, (d / n) * 0.72, t.P);
      k.quad([-w * 0.14, 0.2, z + (d / n) * 0.361], [w * 0.14, 0.2, z + (d / n) * 0.361], [w * 0.14, hh - 0.1, z + (d / n) * 0.361], [-w * 0.14, hh - 0.1, z + (d / n) * 0.361], E(C.cyan, 1.8, ANIM.level));
      k.dt(() => k.quad([w * 0.401, 0.2, z + 0.1], [w * 0.401, 0.2, z - 0.1], [w * 0.401, hh - 0.1, z - 0.1], [w * 0.401, hh - 0.1, z + 0.1], E(C.cyan, 1.8, ANIM.level)));
    }
  });
  k.glow(0, h * 0.6, d * 0.3, 1, lin(C.cyan), 0);
  if (lv >= 3) k.crown(0, h * 0.94, -d / 2 + d / 8, 0.09);
});

def('windfaenger', 'energy', [1, 1], [3.2, 4.2, 5.4], (k, lv) => {
  const { h, t } = k;
  k.pyramid(0, 0, 0, 0.44, 0.44, h * 0.12, P(ALB.concrete), 0.5);
  k.box(0, h * 0.12, 0, 0.08, h * 0.83, 0.08, t.M, false);
  k.only(() => k.spin(0, h * 0.42, 0, 2.2 + lv * 0.5, () => {
    const n = lv === 1 ? 2 : 3, hh = h * 0.5, twist = lv >= 2 ? 0.5 : 0;
    k.ringOf(n, () => {
      k.panel([0.1, 0, 0], [0.36, 0, 0.02], [0.36 * Math.cos(twist), hh, 0.36 * Math.sin(twist) + 0.02], [0.1 * Math.cos(twist), hh, 0.1 * Math.sin(twist)], P(ALB.white));
    });
    if (lv >= 3) k.ringH(0, hh * 0.5, 0, 0.42, 0.05, 0.05, A(2.2), 10);
  }));
  k.cyl(0, h * 0.94, 0, 0.1, h * 0.06, lv >= 3 ? A(2.2, ANIM.pulse) : t.D, 6, 0.04);
  if (lv >= 3) k.glow(0, h * 0.67, 0, 1.7, -1, 1);
});

def('gezeitenturbine', 'energy', [2, 3], [1.2, 1.6, 2.2], (k, lv) => {
  const { w, d, h, t } = k;
  k.box(0, 0, 0, w * 0.5, h * 0.3, d * 0.9, P(ALB.hull));
  k.only(() => {
    k.mirrorX(() => { k.cyl(w * 0.38, 0, d * 0.22, 0.17, h * 0.5, E(C.amber, 0.25), 7, 0.1); k.cyl(w * 0.38, h * 0.5, d * 0.22, 0.05, h * 0.2, t.D, 5); });
    k.box(0, h * 0.3, -d * 0.12, w * 0.36, h * 0.38, d * 0.3, t.P2);
  });
  k.strip(-w * 0.26, h * 0.06, d * 0.451, w * 0.26, h * 0.06, d * 0.451, E(C.cyan, 2, ANIM.chase));
  k.dt(() => { k.strip(w * 0.251, h * 0.06, d * 0.45, w * 0.251, h * 0.06, -d * 0.45, E(C.cyan, 2, ANIM.chase)); k.strip(-w * 0.251, h * 0.06, -d * 0.45, -w * 0.251, h * 0.06, d * 0.45, E(C.cyan, 2, ANIM.chase)); });
  if (lv >= 2) { k.mirrorX(() => k.cyl(w * 0.38, 0, -d * 0.28, 0.17, h * 0.42, E(C.amber, 0.25), 7, 0.1)); k.box(0, h * 0.3, d * 0.26, w * 0.4, h * 0.5, d * 0.3, t.W2); }
  if (lv >= 3) k.box(0, h * 0.3, d * 0.06, w * 0.3, h * 0.3, d * 0.14, t.P2);
  if (lv >= 3) { k.box(0, h * 0.68, -d * 0.12, 0.08, h * 0.24, 0.08, t.M, false); k.crown(0, h * 0.92, -d * 0.12, 0.1); } else k.antenna(0, h * 0.68, -d * 0.12, h * 0.32);
});

def('geothermiesonde', 'energy', [3, 3], [3.5, 4.5, 6], (k, lv) => {
  const { w, d, h, t } = k;
  pad(k, ALB.dark);
  k.box(-w * 0.2, 0, d * 0.18, w * 0.5, h * 0.24, d * 0.5, t.P);
  k.only(() => {
    k.ringOf(4, () => k.beam(w * 0.17, h * 0.24, w * 0.17, 0.03, h * 0.84, 0.03, 0.08, t.M), 0);
    k.at(-w * 0.2, 0, d * 0.18, () => { k.box(0, h * 0.84, 0, 0.16, h * 0.08, 0.16, t.D); k.dt(() => k.ringH(0, h * 0.54, 0, 0.3, 0.05, 0.05, t.M, 6)); });
  });
  const towers = lv + 0;
  for (let i = 0; i < towers; i++) {
    const x = w * 0.26, z = -d * 0.3 + i * d * 0.3, hh = h * (0.62 - i * 0.07);
    k.cyl(x, 0, z, w * 0.13, hh, P(ALB.concrete), 8, w * 0.1);
    k.disc(x, hh + 0.01, z, w * 0.075, E(C.ember, 2.2, ANIM.breathe), 6);
    k.glow(x, hh + 0.3, z, 1.6, lin(C.ember), 1);
  }
  k.dt(() => k.pipes([[-w * 0.2, h * 0.12, -d * 0.07], [-w * 0.2, h * 0.12, -d * 0.3], [w * 0.14, h * 0.12, -d * 0.3]], 0.12));
  if (lv >= 3) k.crown(-w * 0.2, h * 0.92, d * 0.18, 0.12);
});

def('lichtkernreaktor', 'energy', [4, 4], [5, 6.5], (k, lv) => {
  const { w, h, t } = k;
  k.cyl(0, 0, 0, w * 0.46, h * 0.2, WALL(ALB.steel, 2), 12, w * 0.44);
  k.only(() => {
    k.ringOf(4, () => k.beam(w * 0.36, h * 0.2, 0, w * 0.12, h * 0.52, 0, 0.2, t.M), Math.PI / 4);
    k.ball(0, h * 0.56, 0, w * 0.19, A(3, ANIM.breathe, 0.35), 10);
    k.glow(0, h * 0.56, 0, 4.2, -1, 2);
  });
  k.ringH(0, h * 0.2, 0, w * 0.44, w * 0.1, h * 0.05, t.D, 12);
  k.ringOf(4, () => { k.box(w * 0.4, 0, 0, w * 0.14, h * 0.34, w * 0.2, t.P2); }, 0);
  if (lv >= 2) {
    k.spin(0, h * 0.56, 0, 0.6, () => k.ringH(0, -0.05, 0, w * 0.3, 0.07, 0.1, A(2, ANIM.chase), 14));
    k.ringOf(4, () => k.box(w * 0.4, h * 0.34, 0, 0.12, h * 0.56, 0.12, t.M), 0);
    k.ringH(0, h * 0.86, 0, w * 0.42, 0.08, 0.08, t.M, 12);
    k.crown(0, h * 0.9, 0, 0.16);
  } else k.cyl(0, h * 0.75, 0, 0.05, h * 0.25, t.D, 5);
});

def('kranzempfaenger', 'mega', [4, 4], [9], (k) => {
  const { w, h, t } = k;
  k.cyl(0, 0, 0, w * 0.34, h * 0.18, WALL(0x464658, 7), 10, w * 0.3);
  k.only(() => {
    k.cyl(0, h * 0.18, 0, w * 0.1, h * 0.22, t.M, 8, w * 0.07);
    k.cyl(0, h * 0.4, 0, w * 0.12, h * 0.2, P(ALB.white), 14, w * 0.47);
    k.cyl(0, h * 0.43, 0, 0.07, h * 0.57, E(C.cold, 3, ANIM.breathe), 5, 0.02);
    k.glow(0, h * 0.62, 0, 4.5, lin(C.cold), 2);
  });
  k.ringOf(4, () => { k.box(w * 0.42, 0, w * 0.42, 0.22, h * 0.34, 0.22, t.P2); k.bulb(w * 0.42, h * 0.34, w * 0.42, 0.14, E(C.cold, 2.2, ANIM.blink), 1, 1, lin(C.cold)); });
  k.dt(() => k.ringOf(8, () => k.beam(w * 0.14, h * 0.42, 0, w * 0.44, h * 0.585, 0, 0.04, t.D)));
});

// ================================================================================================ supply
def('kondensator', 'industry', [2, 2], [2, 2.8, 3.8], (k, lv) => {
  const { w, d, h, t } = k;
  k.box(0, 0, 0, w * 0.86, h * 0.14, d * 0.86, P(ALB.concrete));
  k.cyl(-w * 0.14, h * 0.14, d * 0.1, w * 0.24, h * (lv === 1 ? 0.5 : 0.36), t.M, 8);
  k.only(() => {
    if (lv < 3) {
      const n = lv === 1 ? 3 : 5;
      for (let i = 0; i < n; i++) k.ringH(-w * 0.14, h * (0.5 + 0.1 * (lv === 1 ? 1.4 : 0)) + i * h * 0.07, d * 0.1, w * (0.3 - i * 0.012), 0.05, 0.04, P(ALB.copper), 8);
    } else {
      k.box(-w * 0.14, h * 0.5, d * 0.1, 0.08, h * 0.5, 0.08, t.D, false);
      k.ringOf(6, (i) => k.tri2([0.04, h * 0.4, 0], [w * 0.36, h * 0.46, 0], [0.04, h * (0.98 - (i % 2) * 0.1), 0], mat(0x4a5a66)), 0.4);
    }
  });
  k.cyl(w * 0.26, h * 0.14, -d * 0.24, w * (lv === 3 ? 0.17 : 0.12), h * (lv === 3 ? 0.62 : 0.26), P(ALB.teal), 6);
  k.dt(() => k.pipes([[w * 0.26, h * 0.3, -d * 0.24], [w * 0.26, h * 0.3, d * 0.1], [w * 0.1, h * 0.3, d * 0.1]], 0.07));
  if (lv >= 2) k.at(-w * 0.14, 0, d * 0.1, () => k.strip(0, h * 0.16, w * 0.245, 0, h * 0.48, w * 0.245, E(C.cyan, 1.6)));
  if (lv === 2) k.box(w * 0.2, h * 0.14, d * 0.24, w * 0.42, h * 0.36, d * 0.34, t.W2);
  if (lv >= 3) { k.at(-w * 0.14, 0, d * 0.1, () => k.crown(0, h * 0.95, 0, 0.08)); }
});

def('hydrokultur', 'green', [2, 3], [1.8, 2.8, 4.4], (k, lv) => {
  const { w, d, h, t } = k, grow = E(C.pink, 1.5);
  if (lv < 3) {
    k.box(0, 0, 0, w * 0.92, 0.1, d * 0.92, P(ALB.concrete));
    k.only(() => {
      const rows = lv === 1 ? 2 : 3, tiers = lv === 1 ? 2 : 4;
      for (let r = 0; r < rows; r++) {
        const x = -w * 0.32 + (w * 0.64 * r) / (rows - 1);
        k.mirrorZ(() => k.box(x, 0.1, d * 0.4, 0.05, h - 0.1, 0.05, t.D, false));
        for (let i = 0; i < tiers; i++) { const y = 0.25 + ((h - 0.4) * i) / (tiers - 1 || 1); k.box(x, y, 0, w * 0.2, 0.06, d * 0.8, i % 2 ? t.Lf2 : t.Lf); k.dt(() => k.strip(x, y - 0.03, -d * 0.38, x, y - 0.03, d * 0.38, grow, 0.03)); }
      }
    });
    k.dt(() => k.tank(w * 0.34, 0.1, -d * 0.36, 0.1, h * 0.4));
    return;
  }
  k.box(0, 0, 0, w * 0.92, h * 0.1, d * 0.92, P(ALB.concrete));
  k.only(() => {
    k.box(0, h * 0.1, 0, w * 0.7, h * 0.78, d * 0.6, GL(C.pink, 1.3));
    for (let i = 0; i < 5; i++) k.box(0, h * (0.2 + i * 0.15), 0, w * 0.74, 0.05, d * 0.64, i % 2 ? t.Lf2 : t.Lf);
  });
  k.box(0, h * 0.88, 0, w * 0.76, h * 0.04, d * 0.66, t.D);
  k.crown(0, h * 0.92, 0, 0.13);
  k.dt(() => k.mirrorZ(() => k.tank(0, h * 0.1, d * 0.38, 0.12, h * 0.2)));
});

def('pilzkeller', 'green', [2, 2], [1.2, 1.6, 2.2], (k, lv) => {
  const { w, d, h, t } = k, shroom = E(C.moss, 1.2 + lv * 0.5, ANIM.breathe);
  k.dome(0, 0, 0, w * 0.48, h * (lv === 1 ? 0.7 : 0.5), mat(ALB.moss, MODE.leaf), 9, 2);
  k.box(0, 0, d * 0.34, w * 0.34, h * 0.4, d * 0.24, P(ALB.wood));
  door(k, 0, d * 0.46, 0.26, h * 0.3, E(C.moss, 0.9));
  k.only(() => {
    const n = 2 + lv * 2;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + 0.4, r = w * (0.2 + 0.16 * ((i * 7) % 3) / 2), x = Math.cos(a) * r, z = Math.sin(a) * r * 0.8 - d * 0.06;
      const sh = h * (0.5 + 0.5 * ((i * 5) % 4) / 3) * (lv === 1 ? 0.9 : 1);
      k.box(x, h * 0.2, z, 0.05, sh - h * 0.2 - 0.06, 0.05, P(0x6a6456), false);
      k.cyl(x, sh - 0.07, z, 0.13 + lv * 0.02, 0.07, shroom, 6, 0.04);
    }
  });
  k.glow(0, h * 0.8, 0, 1.2 + lv * 0.3, lin(C.moss), 0);
  if (lv >= 3) { k.box(0, h * 0.4, d * 0.34, 0.06, h * 0.5, 0.06, t.Wd, false); k.crown(0, h * 0.9, d * 0.34, 0.08); }
});

def('algenbecken', 'harbour', [2, 3], [0.8, 1.4, 2.4], (k, lv) => {
  const { w, d, h, t } = k, algae = mat(lin(0x3ad28a), MODE.water, 40 + lv * 14);
  k.box(0, 0, 0, w * 0.96, 0.14, d * 0.96, P(ALB.hull));
  k.only(() => {
    k.grid(2, 3, w * 0.46, d * 0.31, () => k.box(0, 0.14, 0, w * 0.38, 0.05, d * 0.24, algae));
    if (lv >= 2) k.grid(1, 3, 0, d * 0.31, () => k.box(0, 0.14, 0, 0.08, h * (lv === 2 ? 0.9 : 0.5), 0.08, t.M, false));
    if (lv >= 3) k.grid(2, 2, w * 0.5, d * 0.4, (i, j) => { k.cyl(0, 0.19, 0, 0.13, h * (0.72 + 0.14 * ((i + j) % 2)), GL(0x3ad28a, 1.8), 6); });
  });
  if (lv === 2) k.dt(() => k.pipes([[0, h * 0.86, -d * 0.31], [0, h * 0.86, d * 0.31]], 0.07, GL(0x3ad28a, 1.5)));
  k.glow(0, 0.4, 0, 1.4, lin(0x3ad28a), 0);
  if (lv >= 3) k.crown(0, h * 0.9, 0, 0.1);
});

def('gewaechshaus', 'green', [3, 3], [3, 3.8, 5], (k, lv) => {
  const { w, d, h, t } = k, glass = GL(C.moss, 0.9);
  k.only(() => {
    if (lv === 1) {                                        // a long vaulted glasshouse
      [1, 0.42, 0.78].forEach((f, i) => { const x = w * (i - 1) * 0.31; k.box(x, 0, 0, w * 0.28, h * f * 0.6, d * (0.6 + 0.16 * i), glass); k.gable(x, h * f * 0.6, 0, w * 0.28, d * (0.6 + 0.16 * i), h * f * 0.4, glass, 'z'); });
    } else {
      k.box(0, 0, 0, w * 0.94, h * 0.08, d * 0.94, P(ALB.concrete));
      k.dome(-w * 0.16, h * 0.08, d * 0.1, w * 0.3, h * (lv === 2 ? 0.6 : 0.5), glass, 10, 3);
      k.cyl(w * 0.22, h * 0.08, -d * 0.2, w * 0.2, h * (lv === 2 ? 0.5 : 0.56), glass, 8);
      k.dome(w * 0.22, h * (lv === 2 ? 0.58 : 0.64), -d * 0.2, w * 0.2, h * (lv === 2 ? 0.42 : 0.26), glass, 8, 3);
      if (lv === 3) { k.cyl(-w * 0.28, h * 0.08, -d * 0.28, w * 0.14, h * 0.7, glass, 8); k.dome(-w * 0.28, h * 0.78, -d * 0.28, w * 0.14, h * 0.14, glass, 8, 2); }
    }
  });
  k.tree(lv === 1 ? 0 : -w * 0.16, h * 0.08, lv === 1 ? 0 : d * 0.1, h * 0.4, 2);
  k.dt(() => { k.bush(w * 0.36, 0.02, d * 0.3, 0.2); k.box(-w * 0.38, 0, -d * 0.34, w * 0.16, h * 0.2, d * 0.2, t.P); });
  if (lv >= 3) { k.cyl(w * 0.22, h * 0.88, -d * 0.2, 0.1, h * 0.05, t.D, 6); k.crown(w * 0.22, h * 0.93, -d * 0.2, 0.11); }
});

def('wasserwerk', 'industry', [3, 3], [2.6, 3.4, 4.6], (k, lv) => {
  const { w, d, h, t } = k;
  pad(k);
  const hy = h * (lv === 1 ? 0.7 : lv === 2 ? 0.34 : 0.3);
  k.box(-w * 0.18, 0, -d * 0.16, w * 0.56, hy, d * 0.6, t.W);
  const top = hy + k.roof(-w * 0.18, hy, -d * 0.16, w * 0.56, d * 0.6);
  k.only(() => {
    k.mirrorZ(() => k.box(w * 0.3, 0.05, d * 0.2, w * 0.3, 0.12, d * 0.3, P(ALB.concrete)));
    k.mirrorZ(() => k.box(w * 0.3, 0.17, d * 0.2, w * 0.24, 0.02, d * 0.24, mat(lin(C.cyan), MODE.water, 60)));
    k.pipes([[-w * 0.4, h * 0.2, d * 0.3], [w * 0.1, h * 0.2, d * 0.3], [w * 0.1, h * 0.2, d * 0.46]], 0.16);
    k.pipes([[-w * 0.1, h * 0.36, d * 0.14], [-w * 0.1, h * 0.36, d * 0.46]], 0.16);
  });
  k.glow(w * 0.3, 0.4, 0, 1.6, lin(C.cyan), 0);
  if (lv >= 2) k.at(w * 0.28, 0, -d * 0.28, () => { k.ringOf(4, () => k.box(w * 0.1, 0.05, w * 0.1, 0.08, h * 0.6, 0.08, t.M, false), 0); k.cyl(0, h * 0.52, 0, w * 0.1, h * 0.06, t.M, 8, w * 0.21); k.cyl(0, h * 0.58, 0, w * 0.21, h * 0.3, t.M, 8); k.cyl(0, h * 0.88, 0, w * 0.21, h * 0.1, t.R, 8, 0.03); });
  if (lv >= 3) { k.box(-w * 0.18, top - 0.02, -d * 0.2, w * 0.4, h * 0.22, d * 0.4, t.W2); k.box(-w * 0.18, top + h * 0.22, -d * 0.2, 0.07, h * 0.1, 0.07, t.D, false); k.crown(-w * 0.18, top + h * 0.3, -d * 0.2, 0.1); }
});

def('kantine', 'civic', [2, 3], [2.2, 3, 4], (k, lv) => {
  const { w, d, h, t } = k;
  const y = h * (lv === 1 ? 0.58 : lv === 2 ? 0.42 : 0.34);
  k.box(0, 0, -d * 0.2, w * 0.9, y, d * 0.5, t.W);
  const top = y + k.roof(0, y, -d * 0.2, w * 0.9, d * 0.5);
  k.only(() => {                                           // the evening terrace under an awning and chains of light
    k.box(0, 0, d * 0.24, w * 0.9, 0.06, d * 0.4, P(ALB.wood));
    k.quad([-w * 0.45, y * 0.8, d * 0.05], [w * 0.45, y * 0.8, d * 0.05], [w * 0.45, y * 0.6, d * 0.44], [-w * 0.45, y * 0.6, d * 0.44], P(0x6a3a2a));
    k.quad([w * 0.45, y * 0.8, d * 0.05], [-w * 0.45, y * 0.8, d * 0.05], [-w * 0.45, y * 0.6, d * 0.44], [w * 0.45, y * 0.6, d * 0.44], P(0x6a3a2a));
    k.mirrorX(() => k.box(w * 0.42, 0, d * 0.42, 0.04, y * 0.62, 0.04, t.D, false));
    k.strip(-w * 0.44, y * 0.58, d * 0.44, w * 0.44, y * 0.58, d * 0.44, E(C.amber, 1.8, ANIM.twinkle), 0.035);
  });
  k.chimney(w * 0.28, top - 0.05, -d * 0.36, 0.09, h * 0.24);
  k.glow(0, y * 0.5, d * 0.4, 1.3, lin(C.amber), 0);
  k.dt(() => k.grid(2, 1, w * 0.4, 0, () => k.box(0, 0.06, d * 0.26, 0.3, 0.2, 0.3, t.Wd)));
  if (lv >= 2) { k.box(lv === 2 ? -w * 0.2 : w * 0.2, y, -d * 0.24, w * 0.44, h * (lv === 2 ? 0.4 : 0.16), d * 0.4, t.W2); k.dt(() => k.strip(-w * 0.43, y + h * 0.1, -d * 0.03, w * 0.23, y + h * 0.1, -d * 0.03, E(C.amber, 1.8, ANIM.twinkle), 0.035)); }
  if (lv >= 3) { k.box(0, 0, -d * 0.4, w * 0.5, h * 0.86, d * 0.18, t.P2); k.pyramid(0, h * 0.86, -d * 0.4, w * 0.54, d * 0.2, h * 0.1, t.R); k.crown(0, h * 0.95, -d * 0.4, 0.08); k.box(0, y + h * 0.24, d * 0.24, w * 0.9, 0.07, d * 0.42, P(0x6a3a2a)); k.mirrorX(() => k.box(w * 0.42, y * 0.6, d * 0.42, 0.05, y * 0.4 + h * 0.24, 0.05, t.D, false)); }
});

def('klinik', 'civic', [2, 3], [2.6, 3.4, 4.6], (k, lv) => {
  const { w, d, h, t } = k, white = WALL(ALB.white, k.t.win), cross = E(C.green, 2.4), tower = h * (lv === 1 ? 0.84 : 0.8);
  k.box(-w * 0.16, 0, 0.06 * d, w * 0.56, h * (lv === 1 ? 0.4 : 0.34), d * 0.8, white);
  k.box(w * 0.26, 0, -d * 0.24, w * 0.32, tower, d * 0.36, P(ALB.white));
  k.only(() => {
    k.at(w * 0.26, tower * 0.86, -d * 0.24 + d * 0.182, () => { k.box(0, -0.16, 0, 0.09, 0.32, 0.02, cross); k.box(0, -0.045, 0, 0.3, 0.09, 0.02, cross); });
    k.glow(w * 0.26, tower * 0.86, -d * 0.02, 1.5, lin(C.green), 1);
  });
  k.box(w * 0.26, tower, -d * 0.24, w * 0.36, h * 0.03, d * 0.4, t.D);
  if (lv >= 2) { const y = h * 0.34; k.box(-w * 0.16, y, 0.06 * d, w * 0.5, 0.08, d * 0.74, t.Lf); k.box(-w * 0.2, y + 0.08, -d * 0.2, w * 0.4, h * 0.22, d * 0.26, white); k.dt(() => { k.tree(-w * 0.2, y + 0.08, d * 0.26, h * 0.24, 0); k.bush(-w * 0.14, y + 0.08, d * 0.06, 0.15); }); }
  if (lv >= 3) { k.box(-w * 0.16, h * 0.34 + 0.08, d * 0.28, w * 0.5, h * 0.36, d * 0.34, white); k.box(w * 0.26, tower + h * 0.03, -d * 0.24, 0.06, h * 0.1, 0.06, t.D, false); k.crown(w * 0.26, tower + h * 0.12, -d * 0.24, 0.09); } else k.dt(() => k.vent(-w * 0.2, h * (lv === 1 ? 0.4 : 0.56) + 0.08, d * 0.2));
});

// ================================================================================================ housing
def('unterschlupf', 'habitat', [3, 3], [1.6, 3, 5.5], (k, lv) => {
  const { w, d, h, t } = k, conc = P(ALB.concrete);
  if (lv === 1) {
    k.pyramid(0, 0, 0, w * 0.9, d * 0.9, h * 0.62, conc, 0.72);
    k.only(() => { k.box(0, h * 0.62, -d * 0.05, w * 0.3, h * 0.2, d * 0.3, t.D); k.box(w * 0.2, h * 0.62, d * 0.1, 0.05, h * 0.38, 0.05, t.D, false); k.bulb(w * 0.2, h * 0.92, d * 0.1, 0.11, A(2.4), 1.2, 1); });
    door(k, 0, d * 0.39, 0.44, h * 0.34, E(C.amber, 1.1)); k.glow(0, h * 0.3, d * 0.45, 1, lin(C.amber), 0);
    k.dt(() => k.rubble(-w * 0.3, h * 0.62, -d * 0.2, 0.5, 0.5, 3));
    return;
  }
  const baseH = lv === 2 ? h * 0.36 : h * 0.2, hallH = lv === 2 ? h * 0.3 : h * 0.2, hw = lv === 2 ? 0.46 : 0.66;
  k.pyramid(0, 0, 0, w * 0.9, d * 0.9, baseH, conc, lv === 2 ? 0.7 : 0.86);
  const hx = lv === 2 ? -w * 0.12 : 0, hz = lv === 2 ? -d * 0.12 : 0;
  k.box(hx, baseH, hz, w * hw, hallH, d * hw, t.W);
  const y = baseH + hallH;
  k.only(() => {
    if (lv === 2) { k.box(w * 0.3, baseH, d * 0.3, 0.07, h * 0.56, 0.07, t.D, false); k.box(w * 0.3, baseH + h * 0.56, d * 0.3, 0.2, h * 0.07, 0.2, A(2.6)); k.glow(w * 0.3, h * 0.94, d * 0.3, 1.6, -1, 1); k.gable(hx, y, hz, w * 0.5, d * 0.5, h * 0.14, t.R, 'z'); } else {
      k.box(0, y, 0, w * 0.44, h * 0.14, d * 0.44, t.W2);
      k.box(0, y + h * 0.14, 0, w * 0.18, h * 0.32, d * 0.18, t.W);
      k.pyramid(0, y + h * 0.46, 0, w * 0.24, d * 0.24, h * 0.05, t.R, 0.6);
      k.banner(0, y + h * 0.51, 0, h * 0.09);
      k.crown(w * 0.3, y, d * 0.3, 0.1);
    }
  });
  door(k, 0, d * 0.35, 0.4, h * 0.2 + 0.4, E(C.amber, 1.1));
  k.dt(() => { k.balconies(0, h * 0.34, d * 0.35, w * 0.6, lv, h * 0.14); k.vent(w * 0.2, y, -d * 0.2); });
});

def('notquartier', 'habitat', [2, 2], [1.4], (k) => {
  const { w, d, h } = k, ruin = P(ALB.ruin), canvas = [P(0x5a4a36), P(0x4a5246), P(0x5a3c30)];
  pad(k, ALB.soil, 0.04);
  k.rbox(-w * 0.42, 0, 0, 0.14, h, d * 0.9, ruin, 0.8); k.rbox(0, 0, -d * 0.42, w * 0.9, h * 0.9, 0.14, ruin, 0.9);
  k.only(() => {
    k.gable(-w * 0.08, 0.04, d * 0.16, w * 0.5, d * 0.5, h * 0.5, canvas[0]!, 'z');
    k.gable(w * 0.24, 0.04, -d * 0.12, w * 0.36, d * 0.44, h * 0.4, canvas[1]!, 'x');
  });
  k.dt(() => { k.box(w * 0.26, 0.04, d * 0.3, 0.1, 0.12, 0.1, P(ALB.iron)); k.box(w * 0.26, 0.16, d * 0.3, 0.06, 0.07, 0.06, E(C.ember, 2.2, ANIM.flicker)); });
  k.glow(w * 0.26, 0.3, d * 0.3, 1.1, lin(C.ember), 0);
});

def('wohnmodul', 'habitat', [2, 2], [1.8, 3.2, 5.6], (k, lv) => {
  const { w, d, h, t } = k, n = lv === 1 ? 1 : lv === 2 ? 2 : 4, mh = (h * 0.9) / n, v = k.r();
  let y = 0;
  k.only(() => {
    for (let i = 0; i < n; i++) {
      const ox = (i % 2 ? 1 : -1) * w * 0.05 * (i ? 1 : 0), oz = (i % 3 === 1 ? -1 : 1) * d * 0.05 * (i ? 1 : 0), sx = w * (0.86 - (i > 1 ? 0.12 : 0)), sz = d * ((lv === 1 ? 0.56 : 0.8) - (i > 2 ? 0.14 : 0));
      k.box(ox, y, oz, sx, mh - 0.06, sz, i % 2 ? t.W2 : t.W);
      k.box(ox, y + mh - 0.06, oz, sx + 0.06, 0.06, sz + 0.06, t.D);
      k.balconies(ox + (v < 0.5 ? -1 : 1) * sx * 0.2, y + mh * 0.25, oz + sz / 2, sx * 0.4, 1, 1);
      y += mh;
    }
  });
  const top = y + k.roof(0, y, 0, w * 0.6, d * 0.56);
  k.dt(() => { k.planter(w * 0.3, 0, d * 0.42); if (lv >= 2) k.planter(-w * 0.3, mh, d * 0.36); door(k, v < 0.5 ? w * 0.2 : -w * 0.2, d * 0.4); k.vent(-w * 0.14, y, -d * 0.1); });
  if (lv >= 3) k.crown(w * 0.12, top, 0, 0.1);
});

def('hausboot', 'harbour', [2, 2], [1.2, 1.6, 2], (k, lv) => {
  const { w, d, h, t } = k, hull = [P(0x3a2e28), P(0x2c3e4a), P(0x4a3a2a)], cabin = [WALL(0x5a4a3c, 4), WALL(0x4c5a52, 4), WALL(0x5c5040, 4)];
  k.box(0, 0, 0, w * 0.16, 0.16, d * 0.96, P(ALB.wood));
  k.only(() => {
    const boats: [number, number, number][] = lv === 1 ? [[-w * 0.3, 0.1, 0.5], [w * 0.3, -0.16, 0.42]] : lv === 2 ? [[-w * 0.3, 0.26, 0.4], [w * 0.3, 0.2, 0.42], [-w * 0.3, -0.22, 0.4]] : [[-w * 0.3, 0.26, 0.4], [w * 0.3, 0.26, 0.4], [-w * 0.3, -0.22, 0.4], [w * 0.3, -0.22, 0.4]];
    boats.forEach(([x, zf, len], i) => {
      const z = d * zf, l = d * len;
      k.pyramid(x, 0.22, z, w * 0.34, l, -0.22, hull[i % 3]!, 0.7);
      k.box(x, 0.2, z, w * 0.34, 0.04, l, hull[i % 3]!);
      k.box(x, 0.24, z - l * 0.08, w * 0.26, h * (0.3 + 0.1 * (i % 2)) + (lv === 3 && i === 0 ? h * 0.2 : 0), l * 0.6, cabin[i % 3]!);
    });
  });
  k.dt(() => k.mirrorZ(() => k.box(0, 0.16, d * 0.44, 0.05, h * 0.6, 0.05, t.D, false)));
  if (lv >= 2) { k.strip(0, h * 0.5, -d * 0.44, 0, h * 0.5, d * 0.44, E(C.amber, 1.8, ANIM.twinkle), 0.035); k.glow(0, h * 0.55, 0, 1.2, lin(C.amber), 0); }
  if (lv >= 3) { k.box(0, 0.16, 0, 0.06, h * 0.78, 0.06, t.D, false); k.crown(0, h * 0.92, 0, 0.08); } else k.box(0, 0.16, 0, 0.05, h - 0.16, 0.05, t.D, false);
});

def('wohnturm', 'habitat', [3, 3], [6, 9, 13], (k, lv) => {
  const { w, d, h, t } = k, v = k.r();
  k.box(0, 0, 0, w * 0.92, h * 0.07, d * 0.92, t.P2);
  k.only(() => {
    k.box(0, h * 0.07, 0, w * (lv === 1 ? 0.54 : 0.7), h * 0.6, d * (lv === 1 ? 0.54 : 0.7), t.W);
    k.box(v < 0.5 ? w * 0.08 : -w * 0.08, h * 0.67, -d * 0.06, w * 0.56, h * 0.22, d * 0.56, t.W2);
  });
  k.box(w * 0.36, h * 0.07, 0, w * 0.14, h * (lv === 2 ? 0.9 : 0.5 + lv * 0.06), d * 0.3, t.P);
  k.dt(() => { k.mirrorX(() => k.fins(0, h * 0.07, d * 0.35, w * 0.7, h * 0.6, 2)); k.balconies(-w * 0.1, h * 0.14, d * 0.35, w * 0.3, Math.min(8, 3 + lv * 2), (h * 0.5) / (3 + lv * 2)); door(k, 0, d * 0.46, 0.4, 0.4); });
  k.box(-w * 0.18, h * 0.67, d * 0.22, w * 0.3, 0.06, d * 0.22, t.Lf);
  k.dt(() => k.tree(-w * 0.2, h * 0.67, d * 0.24, 0.6, 0));
  const ty = h * 0.89;
  if (lv >= 2) k.box(v < 0.5 ? w * 0.08 : -w * 0.08, ty, -d * 0.06, w * 0.3, h * 0.05, d * 0.3, t.P2);
  if (lv >= 3) { k.crown(v < 0.5 ? w * 0.08 : -w * 0.08, h * 0.94, -d * 0.06, 0.18); k.ringH(v < 0.5 ? w * 0.08 : -w * 0.08, h * 0.885, -d * 0.06, w * 0.34, 0.05, 0.05, A(1.8, ANIM.chase), 4); } else k.antenna(v < 0.5 ? w * 0.08 : -w * 0.08, lv === 2 ? h * 0.94 : ty, -d * 0.06, h * (lv === 2 ? 0.06 : 0.11));
});

def('wabensegment', 'habitat', [3, 3], [4, 4.4, 5], (k, lv) => {
  const { w, h, t } = k, hexWall = WALL(0x4c5648, 7), hexWall2 = WALL(0x565040, 7), r = w * 0.17;
  // a cluster of honeycomb cells of unequal height: every level adds cells around the first three
  const cells: [number, number, number][] = [[-0.16, 0.1, 0.66], [0.12, -0.1, 1], [0.14, 0.24, 0.42]];
  if (lv >= 2) cells.push([-0.3, -0.22, 0.3], [0.33, -0.3, 1]);
  if (lv >= 3) cells.push([-0.12, 0.33, 0.94], [0.34, 0.06, 0.6]);
  if (lv >= 2) k.cyl(0, 0, 0, w * (lv === 2 ? 0.42 : 0.5), h * 0.04, P(ALB.concrete), 6, w * (lv === 2 ? 0.42 : 0.5), true);
  k.only(() => {
    cells.forEach(([x, z, f], i) => {
      const hh = h * 0.9 * f;
      k.cyl(w * x, 0, w * z, r, hh, i % 2 ? hexWall2 : hexWall, 6, r, true);
      k.cyl(w * x, hh, w * z, r * 1.08, h * 0.02, t.D, 6, r * 1.08, true);
      if (f < 0.9) k.dt(() => k.bush(w * x, h * 0.02 + hh, w * z, 0.18));
    });
  });
  if (lv >= 3) { k.cyl(w * 0.12, h * 0.92, -w * 0.1, r * 0.5, h * 0.02, t.P2, 6, r * 0.5, true); k.crown(w * 0.12, h * 0.94, -w * 0.1, 0.12); } else k.antenna(w * 0.12, h * 0.92, -w * 0.1, h * 0.08, null);
});

// ================================================================================================ production
def('bergungshof', 'industry', [3, 3], [2.4, 3.2, 4.4], (k, lv) => {
  const { w, d, h, t } = k;
  pad(k, ALB.soil, 0.04);
  k.box(-w * 0.26, 0, -d * 0.26, w * 0.4, h * 0.44, d * 0.4, t.W);
  k.shed(-w * 0.26, h * 0.44, -d * 0.26, w * 0.44, d * 0.44, h * 0.14, t.R, 0);
  k.only(() => k.crane(w * 0.3, 0, -d * 0.3, h * 0.86, w * 0.5, 2.2));
  k.pyramid(w * 0.2, 0.04, d * 0.24, w * 0.44, d * 0.4, h * 0.26, P(ALB.rust), 0.3);
  k.dt(() => { k.rubble(w * 0.2, 0.2, d * 0.24, w * 0.3, d * 0.3, 5, mat(ALB.rust)); k.container(-w * 0.3, 0.04, d * 0.3, 0.5, 0.26, 0x4a5a4a); });
  const pads = lv === 1 ? 1 : lv === 2 ? 3 : 6;
  for (let i = 0; i < pads; i++) { const x = -w * 0.38 + (i % 3) * w * 0.17, z = d * (0.06 + Math.floor(i / 3) * 0.12); k.cyl(x, 0.04, z, 0.12, 0.05, t.D, 6); k.dt(() => k.box(x, 0.09, z, 0.07, 0.05, 0.07, E(C.amber, 1.6, ANIM.blink))); }
  if (lv >= 2) { k.box(-w * 0.26, h * 0.44, -d * 0.38, w * 0.3, h * 0.16, d * 0.14, t.P2); k.box(-w * 0.26, 0.04, d * 0.3, w * 0.42, h * 0.3, d * 0.34, t.W2); k.beam(w * 0.14, h * 0.24, d * 0.24, -w * 0.26, h * 0.66, -d * 0.26, 0.16, t.M); }
  if (lv >= 3) { k.box(w * 0.3, 0.04, d * 0.3, w * 0.3, h * 0.56, d * 0.3, t.W2); k.box(-w * 0.34, h * 0.6, -d * 0.38, 0.07, h * 0.3, 0.07, t.D, false); k.crown(-w * 0.34, h * 0.9, -d * 0.38, 0.1); }
});

def('werkstatt', 'industry', [2, 3], [2.2, 3, 4], (k, lv) => {
  const { w, d, h, t } = k;
  const y = h * (lv === 1 ? 0.44 : lv === 2 ? 0.36 : 0.3);
  k.box(0, 0, 0.05 * d, w * 0.9, y, d * 0.78, t.W);
  k.only(() => {
    const n = 3, pz = (d * 0.78) / n;
    for (let i = 0; i < n; i++) k.shed(0, y, -d * 0.34 + pz * (i + 0.5), w * 0.9, pz, h * 0.16, t.R, 0);
    k.quad([-w * 0.3, 0.02, d * 0.441], [w * 0.1, 0.02, d * 0.441], [w * 0.1, y * 0.7, d * 0.441], [-w * 0.3, y * 0.7, d * 0.441], E(0xbfe8ff, 1.3, ANIM.flicker));
  });
  k.glow(-w * 0.1, y * 0.3, d * 0.5, 1.2, lin(0xbfe8ff), 0);
  k.chimney(w * 0.3, 0, -d * 0.4, 0.1, h * (lv === 1 ? 0.96 : 0.8));
  if (lv >= 2) {
    k.box(-w * 0.24, y, 0, 0.2, h * 0.3, 0.2, t.D);
    k.spin(-w * 0.24, y + h * 0.3, 0, 0.5, () => { k.beam(0, 0, 0, 0.3, h * 0.2, 0, 0.08, P(0xa06020)); k.beam(0.3, h * 0.2, 0, 0.46, h * 0.06, 0, 0.06, P(0xa06020)); });
  }
  if (lv >= 3) { k.mirrorZ(() => k.box(-w * 0.4, 0, d * 0.44, 0.1, h * 0.9, 0.1, t.M, false)); k.box(-w * 0.4, h * 0.86, 0, 0.12, 0.1, d * 0.94, t.M); k.crown(-w * 0.4, h * 0.9, 0, 0.1); }
});

def('glashuette', 'industry', [2, 3], [2.6, 3.4, 4.4], (k, lv) => {
  const { w, d, h, t } = k, glowM = E(C.ember, 1.4 + lv * 0.5, ANIM.breathe);
  k.box(0, 0, d * 0.2, w * 0.9, h * 0.34, d * 0.52, t.W);
  k.gable(0, h * 0.34, d * 0.2, w * 0.94, d * 0.56, h * 0.12, t.R, 'x');
  k.only(() => {
    k.cyl(0, 0, -d * 0.2, w * 0.42, h * 0.4, P(ALB.brick), 9, w * 0.34);
    k.cyl(0, h * 0.4, -d * 0.2, w * 0.34, h * 0.56, P(shade(ALB.brick, 0.9)), 9, w * 0.12);
    k.disc(0, h * 0.965, -d * 0.2, w * 0.1, glowM, 6);
    k.glow(0, h, -d * 0.2, 1.6 + lv * 0.4, lin(C.ember), 1);
  });
  k.dt(() => k.ringOf(4, () => k.quad([-0.08, h * 0.08, w * 0.405], [0.08, h * 0.08, w * 0.405], [0.08, h * 0.2, w * 0.39], [-0.08, h * 0.2, w * 0.39], glowM), 0.3));
  if (lv >= 2) { k.pyramid(w * 0.2, 0, d * 0.4, w * 0.36, d * 0.2, h * 0.16, P(0x6a6450), 0.2); k.cyl(-w * 0.22, h * 0.34, d * 0.26, w * 0.2, h * 0.4, P(ALB.brick), 8, w * 0.08); }
  if (lv >= 3) { k.box(w * 0.24, h * 0.34, d * 0.3, w * 0.36, h * 0.3, d * 0.3, t.W2); k.box(-w * 0.22, h * 0.74, d * 0.26, 0.07, h * 0.12, 0.07, t.D, false); k.crown(-w * 0.22, h * 0.86, d * 0.26, 0.09); k.ringH(0, h * 0.6, -d * 0.2, w * 0.3, 0.04, 0.05, glowM, 9); }
});

def('schmelzwerk', 'industry', [3, 3], [3.4, 4.6, 6], (k, lv) => {
  const { w, d, h, t } = k, pour = E(C.ember, 2.4, ANIM.flicker);
  k.box(-w * 0.2, 0, d * 0.26, w * 0.54, h * 0.22, d * 0.4, t.W);
  k.only(() => {                                           // the blast furnace: a truncated cone, a glowing tap hole, the inclined hoist
    k.cyl(w * 0.1, 0, -d * 0.06, w * 0.3, h * 0.5, P(ALB.iron), 8, w * 0.2);
    k.cyl(w * 0.1, h * 0.5, -d * 0.06, w * 0.2, h * 0.16, P(ALB.rust), 8, w * 0.1);
    k.beam(-w * 0.4, 0.1, d * 0.3, w * 0.1, h * 0.66, -d * 0.06, 0.16, t.M);
    k.quad([-w * 0.02, h * 0.04, d * 0.461], [-w * 0.34, h * 0.04, d * 0.461], [-w * 0.34, h * 0.16, d * 0.461], [-w * 0.02, h * 0.16, d * 0.461], pour);
    k.ringH(w * 0.1, h * 0.3, -d * 0.06, w * 0.27, 0.05, 0.06, pour, 8);
  });
  k.glow(-w * 0.14, h * 0.14, d * 0.5, 1.8, lin(C.ember), 1);
  k.chimney(w * 0.38, 0, -d * 0.38, w * 0.07, h * (0.8 + lv * 0.06), E(C.ember, 1.6, ANIM.flicker));
  if (lv >= 2) k.mirrorZ(() => { k.cyl(-w * 0.34, 0, -d * 0.14, w * 0.11, h * 0.56, t.M, 8); k.dome(-w * 0.34, h * 0.56, -d * 0.14, w * 0.11, h * 0.08, t.M, 8, 2); });
  if (lv >= 3) { k.box(w * 0.3, 0, d * 0.3, w * 0.3, h * 0.44, d * 0.3, t.P2); k.chimney(w * 0.3, h * 0.44, d * 0.3, w * 0.06, h * 0.4); k.crown(w * 0.1, h * 0.68, -d * 0.06, 0.1); }
});

def('photoniklabor', 'science', [3, 3], [3, 3.8, 5], (k, lv) => {
  const { w, d, h, t } = k, spec = mat(0xffffff, MODE.emit, 58, ANIM.spectrum), y = h * (lv === 1 ? 0.3 : 0.26), glass = GL(C.cyanPale, 0.9);
  const bw = w * (lv === 1 ? 0.6 : 0.86);
  k.box(0, 0, 0, bw, y, d * 0.86, WALL(ALB.white, 1));
  k.box(0, y, 0, bw + 0.1, h * 0.04, d * 0.9, t.D);
  k.only(() => {                                           // the prism roof: one great prism, later a field of them around a spire
    if (lv === 1) { k.pyramid(0, y + h * 0.04, 0, bw * 0.9, d * 0.8, h * 0.6, glass); k.pyramid(0, y + h * 0.58, 0, w * 0.08, w * 0.08, h * 0.08, spec); } else {
      k.grid(2, 2, w * 0.4, d * 0.4, (i, j) => {
        const tall = i === 0 && j === 1, mid = lv === 3 && i === 1 && j === 0, hh = h * (tall ? 0.68 : mid ? 0.5 : 0.16);
        k.pyramid(0, y + h * 0.04, 0, w * 0.36, d * 0.36, hh, glass, tall ? 0.3 : 0);
        if (tall) k.pyramid(0, y + h * 0.04 + hh, 0, w * 0.11, d * 0.11, h * 0.02, spec);
      });
    }
  });
  k.dt(() => { k.mirrorX(() => k.strip(bw / 2 + 0.01, h * 0.06, d * 0.3, bw / 2 + 0.01, y * 0.9, d * 0.3, spec, 0.04)); door(k, 0, d * 0.43, 0.4, 0.5); });
  k.glow(0, h * 0.7, 0, 2, lin(C.cyanPale), 1);
  if (lv >= 3) { k.box(w * 0.3, y + h * 0.04, d * 0.3, w * 0.2, h * 0.5, d * 0.2, t.P2); k.crown(w * 0.3, y + h * 0.56, d * 0.3, 0.12); }
});

def('kernschmiede', 'science', [4, 4], [3.6, 4.6, 6], (k, lv) => {
  const { w, h, t } = k;
  k.cyl(0, 0, 0, w * 0.2, h * 0.5, WALL(ALB.wall, 1), 8, w * 0.2);
  k.cyl(0, h * 0.5, 0, w * 0.24, h * 0.08, t.D, 8, w * 0.16);
  k.only(() => {
    k.ringH(0, h * 0.12, 0, w * 0.47, w * 0.1, h * 0.16, P(ALB.steel), 16);
    k.spin(0, h * 0.285, 0, 0.9 + lv * 0.7, () => k.ringOf(3, () => k.box(w * 0.42, 0, 0, 0.14, 0.05, 0.5, A(2.6))));
  });
  k.ringOf(4, () => { k.box(w * 0.3, 0, 0, w * 0.14, h * 0.2, 0.3, t.P2); }, Math.PI / 4);
  k.ringOf(8, () => k.box(w * 0.42, 0, 0, 0.16, h * 0.12, 0.16, t.D, false));
  k.glow(0, h * 0.3, w * 0.42, 1.8, -1, 1);
  if (lv >= 2) { k.cyl(0, h * 0.58, 0, w * 0.1, h * 0.26, t.M, 6, w * 0.07); k.ringOf(4, () => k.beam(w * 0.2, h * 0.5, 0, w * 0.42, h * 0.28, 0, 0.08, t.M), Math.PI / 4); }
  if (lv >= 3) { k.push(); k.move(0, h * 0.62, 0); k.tiltX(0.45); k.ringH(0, 0, 0, w * 0.3, 0.07, 0.07, A(2.2, ANIM.chase), 14); k.pop(); k.crown(0, h * 0.86, 0, 0.14); } else k.antenna(0, h * (lv === 2 ? 0.84 : 0.58), 0, h * (lv === 2 ? 0.16 : 0.42));
});

def('demontagewerk', 'industry', [4, 4], [4, 5.2, 7], (k, lv) => {
  const { w, d, h, t } = k, slab = P(0x26282e);
  pad(k, ALB.soil, 0.04);
  k.push(); k.lean(0.05, 0);
  k.rbox(-w * 0.16, 0, -d * 0.2, w * 0.5, lv === 1 ? h * 0.92 : lv === 2 ? h * 0.5 : h * 0.26, d * 0.34, slab, 0.5);
  k.pop();
  k.only(() => {
    k.crane(w * 0.34, 0, d * 0.1, h * 0.7, w * 0.46, 2.8, P(0xa06020));
    if (lv >= 2) { k.crane(-w * 0.38, 0, d * 0.3, h * 0.56, w * 0.36, -0.9, P(0xa06020)); k.box(w * 0.32, 0, -d * 0.32, w * 0.3, h * 0.46, d * 0.3, t.W2); k.shed(w * 0.32, h * 0.46, -d * 0.32, w * 0.32, d * 0.32, h * 0.08, t.R, 0); }
  });
  k.box(w * 0.14, 0, d * 0.32, w * 0.46, h * 0.2, d * 0.24, t.W);
  k.shed(w * 0.14, h * 0.2, d * 0.32, w * 0.5, d * 0.28, h * 0.07, t.R, 0);
  k.dt(() => { k.rubble(-w * 0.1, 0.04, d * 0.1, w * 0.5, d * 0.3, 6, mat(0x33363c)); k.quad([-w * 0.3, h * 0.3, -d * 0.029], [-w * 0.1, h * 0.3, -d * 0.029], [-w * 0.1, h * 0.36, -d * 0.029], [-w * 0.3, h * 0.36, -d * 0.029], E(0xbfe8ff, 2, ANIM.flicker)); });
  k.glow(-w * 0.2, h * 0.33, 0, 1.3, lin(0xbfe8ff), 0);
  if (lv >= 3) { k.box(w * 0.32, h * 0.46, -d * 0.32, w * 0.2, h * 0.34, d * 0.2, t.P2); k.box(-w * 0.34, 0, -d * 0.36, w * 0.24, h * 0.6, d * 0.2, t.W2); k.crane(-w * 0.1, h * 0.26, -d * 0.2, h * 0.64, w * 0.3, 0.6, P(0xa06020)); k.crown(-w * 0.1, h * 0.93, -d * 0.2, 0.12); }
});

// ================================================================================================ logistics, knowledge, exploration
def('depot', 'industry', [2, 2], [1.6, 2.4, 3.6], (k, lv) => {
  const { w, d, h, t } = k, cols = [0x5a3a2a, 0x2e4a52, 0x4a4a30, 0x3a3a48, 0x56402a];
  pad(k);
  k.only(() => {
    k.mirrorX(() => k.mirrorZ(() => k.box(w * 0.42, 0.05, d * 0.42, 0.07, h * 0.86, 0.07, t.D, false)));
    k.box(0, h * 0.86, 0, w * 0.96, h * 0.05, d * 0.96, t.R);
    k.gable(0, h * 0.91, 0, w * 0.96, d * 0.5, h * 0.09, t.R, 'x');
  });
  const layers = lv === 1 ? 2 : lv === 2 ? 4 : 6, ch = (h * 0.74) / Math.max(layers, 3);
  for (let i = 0; i < layers; i++) { const row = i % 2; k.box(row ? w * 0.18 : -w * 0.2, 0.05 + Math.floor(i / 2) * ch, row ? -d * 0.1 : d * 0.08, w * 0.36, ch * 0.94, d * (row ? 0.56 : 0.66), mat(cols[(i + lv) % 5]!)); }
  k.dt(() => k.strip(-w * 0.44, h * 0.84, d * 0.45, w * 0.44, h * 0.84, d * 0.45, E(C.amber, 1.5), 0.035));
  if (lv >= 3) k.crown(0, h * 0.96, 0, 0.09);
});

def('zisterne', 'industry', [2, 2], [1.4, 2.2, 3.2], (k, lv) => {
  const { w, h, t } = k, water = GL(C.cyan, 0.8);
  k.only(() => {
    if (lv < 3) {
      k.ringOf(4, () => k.box(w * 0.28, 0, w * 0.28, 0.09, h * 0.3, 0.09, t.D, false));
      k.cyl(0, h * 0.3, 0, w * (lv === 1 ? 0.36 : 0.42), h * 0.5, P(ALB.teal), 10);
      k.cyl(0, h * 0.8, 0, w * (lv === 1 ? 0.37 : 0.43), h * 0.2, t.D, 10, 0.03);
    } else {
      k.mirrorX(() => { k.cyl(w * 0.22, 0, 0, w * 0.21, h * 0.74, P(ALB.teal), 9); k.dome(w * 0.22, h * 0.74, 0, w * 0.21, h * 0.1, t.D, 9, 2); });
      k.box(0, h * 0.3, 0, w * 0.2, h * 0.08, 0.14, t.M);
    }
  });
  k.dt(() => { k.quad([-0.07, h * 0.36, w * (lv === 1 ? 0.362 : lv === 2 ? 0.422 : 0.212)], [0.07, h * 0.36, w * (lv === 1 ? 0.362 : lv === 2 ? 0.422 : 0.212)], [0.07, h * 0.72, w * (lv === 1 ? 0.362 : lv === 2 ? 0.422 : 0.212)], [-0.07, h * 0.72, w * (lv === 1 ? 0.362 : lv === 2 ? 0.422 : 0.212)], lv === 3 ? t.D : water); k.pipes([[w * 0.4, 0.06, 0], [w * 0.4, 0.06, w * 0.4]], 0.08); });
  if (lv >= 3) { k.box(0, h * 0.38, 0, 0.07, h * 0.52, 0.07, t.M, false); k.crown(0, h * 0.9, 0, 0.1); }
});

def('drohnenhub', 'transit', [2, 2], [3.2], (k) => {
  const { w, h, t } = k;
  k.cyl(0, 0, 0, w * 0.3, h * 0.5, WALL(ALB.slate, 2), 6, w * 0.22, true);
  k.only(() => {
    k.cyl(0, h * 0.5, 0, w * 0.22, h * 0.06, t.D, 6, w * 0.48, true);
    k.cyl(0, h * 0.56, 0, w * 0.48, h * 0.03, t.M, 6, w * 0.48, true);
    k.ringH(0, h * 0.59, 0, w * 0.4, 0.06, 0.02, A(2, ANIM.chase), 6);
    k.ringOf(3, () => { k.box(w * 0.2, h * 0.6, 0, 0.14, 0.05, 0.14, t.D); k.dt(() => k.box(w * 0.2, h * 0.65, 0, 0.3, 0.015, 0.03, t.D)); }, 0.5);
  });
  k.glow(0, h * 0.64, 0, 1.6, -1, 1);
  k.antenna(-w * 0.34, h * 0.59, -w * 0.2, h * 0.41);
  k.dt(() => k.ringOf(3, () => k.box(w * 0.36, 0, 0, 0.3, 0.22, 0.3, mat(0x4a5a4a)), 1.1));
});

def('bahnstation', 'transit', [3, 3], [3], (k) => {
  const { w, d, h, t } = k;
  k.mirrorX(() => k.mirrorZ(() => k.box(w * 0.34, 0, d * 0.3, 0.2, h * 0.36, 0.2, P(ALB.concrete), false)));
  k.box(0, h * 0.36, 0, w * 0.96, h * 0.08, d * 0.8, P(ALB.concrete));
  k.only(() => {
    for (let i = 0; i < 3; i++) k.ringV(0, h * 0.44, -d * 0.3 + i * d * 0.3, w * 0.44, 0.08, 0.1, t.M, 10, 'z', 0.5, 0);
    k.box(0, h * 0.44, 0, w * 0.96, 0.05, 0.3, t.D);
    k.strip(-w * 0.46, h * 0.5, 0, w * 0.46, h * 0.5, 0, E(C.cyan, 2, ANIM.chase), 0.05);
  });
  k.dt(() => { k.mirrorZ(() => k.strip(-w * 0.44, h * 0.445, d * 0.39, w * 0.44, h * 0.445, d * 0.39, A(1.6), 0.04)); k.box(w * 0.3, 0, d * 0.42, 0.3, h * 0.36, 0.16, t.P2); });
  k.box(0, h * 0.44 + w * 0.42, 0, 0.14, 0.1, d * 0.7, t.M);
  k.glow(0, h * 0.6, 0, 1.8, lin(C.cyan), 1);
});

def('archiv', 'science', [2, 2], [2.2, 3, 4], (k, lv) => {
  const { w, d, h, t } = k, shelf = E(C.cyan, 1.5, ANIM.steady), stone = P(0x48505c);
  k.box(0, 0, 0, w * 0.92, h * 0.08, d * 0.92, stone);
  const sx = w * 0.4, sz = d * 0.78, top = h * 0.84;
  k.only(() => {                                           // a card-index tower: slim stack, shelves of cyan light
    k.box(0, h * 0.08, 0, sx, top - h * 0.08, sz, stone);
    for (const side of [1, -1]) for (let j = -1; j <= 1; j++) k.quad([side * (sx / 2 + 0.012), h * 0.16, side * j * sz * 0.3 + 0.04 * side], [side * (sx / 2 + 0.012), h * 0.16, side * j * sz * 0.3 - 0.04 * side], [side * (sx / 2 + 0.012), top * 0.94, side * j * sz * 0.3 - 0.04 * side], [side * (sx / 2 + 0.012), top * 0.94, side * j * sz * 0.3 + 0.04 * side], shelf);
  });
  k.mirrorX(() => k.box(w * 0.33, h * 0.08, 0, w * 0.2, h * (lv === 1 ? 0.3 : lv === 2 ? 0.2 : 0.5), sz * (lv === 3 ? 0.5 : 0.8), t.P2));
  k.gable(0, top, 0, sx + 0.08, sz + 0.08, h * 0.16, t.R, 'z');
  k.glow(w * 0.3, h * 0.5, 0, 1.2, lin(C.cyan), 0);
  if (lv >= 2) k.box(0, h * 0.08, -d * 0.36, w * 0.86, h * 0.44, d * 0.16, stone);
  if (lv >= 3) k.crown(0, h * 0.96, 0, 0.08);
});

def('labor', 'science', [3, 3], [3, 4, 5.4], (k, lv) => {
  const { w, d, h, t } = k;
  k.box(-w * 0.12, 0, d * 0.06, w * 0.64, h * 0.42, d * 0.76, t.W);
  k.box(w * 0.3, 0, -d * 0.16, w * 0.3, h * 0.3, d * 0.5, t.W2);
  k.only(() => {
    k.cyl(-w * 0.12, h * 0.42, -d * 0.02, w * 0.22, h * 0.14, P(ALB.white), 10);
    k.dome(-w * 0.12, h * 0.56, -d * 0.02, w * 0.22, h * 0.26, P(ALB.white), 10, 3);
    k.quad([-w * 0.16, h * 0.57, -d * 0.02 + w * 0.2], [-w * 0.08, h * 0.57, -d * 0.02 + w * 0.2], [-w * 0.1, h * 0.8, -d * 0.02 + w * 0.06], [-w * 0.14, h * 0.8, -d * 0.02 + w * 0.06], E(C.cyan, 2.2));
  });
  k.glow(-w * 0.12, h * 0.7, d * 0.16, 1.6, lin(C.cyan), 1);
  k.dish(w * 0.3, h * 0.3, -d * 0.2, w * 0.13, 0.8);
  if (lv >= 2) { k.box(w * 0.3, h * 0.3, 0, w * 0.22, h * 0.2, d * 0.2, t.P2); k.dt(() => k.strip(-w * 0.44, h * 0.43, d * 0.44, w * 0.2, h * 0.43, d * 0.44, E(C.cyan, 1.4), 0.04)); }
  if (lv >= 3) { k.cyl(w * 0.3, h * 0.5, 0, w * 0.13, h * 0.3, P(ALB.white), 8); k.dome(w * 0.3, h * 0.8, 0, w * 0.13, h * 0.1, P(ALB.white), 8, 2); k.crown(w * 0.3, h * 0.92, 0, 0.1); } else k.antenna(-w * 0.12, h * 0.82, -d * 0.02, h * 0.18, null);
});

def('schule', 'civic', [3, 3], [2.6, 3.4, 4.6], (k, lv) => {
  const { w, d, h, t } = k, y = h * (lv === 1 ? 0.44 : lv === 2 ? 0.34 : 0.26), tw = y + h * (lv === 1 ? 0.36 : 0.44);
  k.box(0, 0, -d * 0.3, w * 0.9, y, d * 0.3, t.W);
  k.mirrorX(() => k.box(w * 0.32, 0, d * 0.08, w * 0.26, y, d * 0.5, t.W));
  k.roof(-w * 0.26, y, -d * 0.3, w * 0.36, d * 0.3);
  k.only(() => {                                           // the bell tower over the entrance
    k.box(0, y, -d * 0.3, w * 0.2, tw - y, w * 0.2, t.P2);
    k.pyramid(0, tw, -d * 0.3, w * 0.26, w * 0.26, h - tw, t.R);
    k.quad([-w * 0.06, tw - h * 0.2, -d * 0.3 + w * 0.102], [w * 0.06, tw - h * 0.2, -d * 0.3 + w * 0.102], [w * 0.06, tw - h * 0.06, -d * 0.3 + w * 0.102], [-w * 0.06, tw - h * 0.06, -d * 0.3 + w * 0.102], E(C.warmWhite, 1.6));
  });
  k.tree(0, 0, d * 0.16, h * 0.34, 0);
  k.dt(() => { k.box(0, 0, d * 0.16, w * 0.3, 0.04, d * 0.34, t.Lf); k.banner(w * 0.14, 0, d * 0.4, 0.9); });
  if (lv >= 2) k.box(w * 0.32, y, -d * 0.1, w * 0.26, h * 0.44, d * 0.7, t.W2);
  if (lv >= 3) { k.box(-w * 0.32, y, -d * 0.1, w * 0.26, h * 0.2, d * 0.7, t.W2); k.dome(-w * 0.32, y + h * 0.2, -d * 0.2, w * 0.12, h * 0.14, P(ALB.white), 8, 2); k.crown(0, h * 0.9, -d * 0.3 + w * 0.2, 0.07); }
});

def('kundschafterposten', 'transit', [2, 2], [2.4, 3.2, 4.4], (k, lv) => {
  const { w, d, h, t } = k, wood = P(ALB.wood);
  k.box(-w * 0.2, 0, d * 0.2, w * 0.44, h * 0.2, d * 0.44, P(ALB.canvas));
  k.only(() => {
    k.ringOf(4, () => k.beam(w * 0.3, 0, w * 0.3, w * 0.2, h * 0.6, w * 0.2, 0.07, wood), 0);
    k.at(w * 0.08, 0, -d * 0.08, () => { /* the watch platform sits on the stilts */ });
    k.box(0, h * 0.6, 0, w * 0.56, h * 0.04, w * 0.56, wood);
    k.box(0, h * 0.64, 0, w * 0.4, h * 0.16, w * 0.4, t.W);
    k.pyramid(0, h * 0.8, 0, w * 0.6, w * 0.6, h * 0.12, t.R, 0.15);
    k.banner(w * 0.24, h * 0.64, w * 0.24, h * 0.3, mat(0x000000, MODE.accent, 30));
  });
  k.bulb(-w * 0.24, h * 0.64, w * 0.24, 0.1, E(C.amber, 2.4, ANIM.blink), 1.1, 0, lin(C.amber));
  k.dt(() => { k.beam(-w * 0.3, h * 0.3, w * 0.3, w * 0.3, h * 0.3, w * 0.3, 0.04, wood); k.container(w * 0.28, 0, d * 0.3, 0.3, 0.3, 0x4a4a30); });
  if (lv >= 2) k.box(w * 0.22, 0, -d * 0.24, w * 0.4, h * 0.16, d * 0.36, P(ALB.canvas));
  if (lv >= 3) { k.box(0, h * 0.86, 0, 0.05, h * 0.08, 0.05, t.D, false); k.crown(0, h * 0.94, 0, 0.08); } else k.box(0, h * 0.86, 0, 0.04, h * 0.14, 0.04, t.D, false);
});

def('funkturm', 'transit', [1, 1], [5.5], (k) => {
  const { h, t } = k;
  k.box(0, 0, 0, 0.5, h * 0.05, 0.5, P(ALB.concrete));
  k.only(() => {
    k.ringOf(4, () => k.beam(0.2, h * 0.05, 0.2, 0.04, h * 0.8, 0.04, 0.045, t.M), 0);
    k.box(0, h * 0.8, 0, 0.05, h * 0.2, 0.05, t.D, false);
    k.at(0, h * 0.62, 0, () => { k.cyl(0.1, 0, 0, 0.03, 0.1, P(ALB.white), 6, 0.14); });
  });
  k.dt(() => { for (let i = 1; i < 5; i++) { const s = 0.2 - (0.16 * i) / 5; k.ringOf(4, () => k.beam(s, h * (0.05 + i * 0.15), s, -s, h * (0.05 + i * 0.15), s, 0.03, t.D), 0); } });
  k.bulb(0, h * 0.97, 0, 0.09, E(C.red, 2.6, ANIM.blink), 1.2, 1, lin(C.red));
});

// ================================================================================================ community
def('laternenplatz', 'civic', [2, 2], [1.8, 3], (k, lv) => {
  const { w, d, h, t } = k;
  pad(k, ALB.sand, 0.06);
  k.only(() => {
    if (lv === 1) { k.cyl(0, 0.06, 0, w * 0.2, h * 0.12, P(ALB.concrete), 8); k.fireBowl(0, h * 0.12 + 0.06, 0, h * 0.42, C.ember); k.box(0, h * 0.86, 0, 0.03, h * 0.14, 0.03, t.D, false); } else {
      k.cyl(0, 0.06, 0, w * 0.22, h * 0.1, P(ALB.concrete), 8);
      k.spin(0, h * 0.14, 0, 0.3, () => {
        k.ringV(0, h * 0.36, 0, h * 0.3, 0.07, 0.07, A(2.8, ANIM.pulse, 0.1), 12);
        k.ringV(0, h * 0.36, 0, h * 0.2, 0.05, 0.05, A(2.4, ANIM.steady, 0.3), 10, 'x');
      });
      k.pyramid(0, h * 0.7, 0, 0.12, 0.12, h * 0.3, A(2.6, ANIM.steady, 0.3));
      k.glow(0, h * 0.5, 0, 2.6, -1, 2);
    }
  });
  k.mirrorX(() => k.mirrorZ(() => k.lamp(w * 0.4, 0.06, d * 0.4, h * (lv === 1 ? 0.5 : 0.36), 0)));
  k.dt(() => k.mirrorX(() => k.box(w * 0.26, 0.06, 0, 0.12, 0.1, 0.4, t.Wd)));
});

def('marktplatz', 'civic', [3, 3], [2, 2.8], (k, lv) => {
  const { w, d, h, t } = k, cloth = [0x6a3028, 0x2e5058, 0x6a5a28, 0x3c5a34];
  pad(k, ALB.sand, 0.06);
  k.only(() => {
    k.box(0, 0.06, 0, 0.09, h * 0.84, 0.09, t.D, false);
    k.cyl(0, h * 0.88, 0, 0.16, h * 0.12, A(2.4, ANIM.steady, 0.2), 6, 0.05);
    k.glow(0, h * 0.9, 0, 2, -1, 1);
    k.ringOf(4, () => k.strip(0, h * 0.86, 0, w * 0.44, h * 0.4, w * 0.44, E(C.amber, 1.8, ANIM.twinkle), 0.035), 0);
  });
  const stalls = lv === 1 ? 4 : 6;
  for (let i = 0; i < stalls; i++) {
    const a = (i / stalls) * TAU + 0.4, x = Math.cos(a) * w * 0.32, z = Math.sin(a) * d * 0.32;
    k.push(); k.move(x, 0.06, z); k.turn(-a + Math.PI / 2);
    k.box(0, 0, 0, w * 0.2, h * 0.16, w * 0.12, t.Wd);
    k.gable(0, h * 0.3, 0, w * 0.24, w * 0.18, h * 0.12, mat(cloth[i % 4]!), 'x');
    k.dt(() => k.mirrorX(() => k.box(w * 0.1, h * 0.16, 0, 0.03, h * 0.14, 0.03, t.D, false)));
    k.pop();
  }
  k.mirrorX(() => k.mirrorZ(() => k.box(w * 0.44, 0.06, w * 0.44, 0.05, h * 0.4, 0.05, t.D, false)));
  if (lv >= 2) { k.box(-w * 0.36, 0.06, -d * 0.4, w * 0.2, h * 0.5, 0.08, t.P2); k.sign(-w * 0.36, h * 0.2, -d * 0.4 + 0.05, w * 0.16, h * 0.26, E(C.warmWhite, 1.2)); k.box(w * 0.36, 0.06, -d * 0.4, 0.12, h * 0.66, 0.12, t.P); k.box(w * 0.36, h * 0.66 + 0.06, -d * 0.4, 0.2, 0.2, 0.2, E(C.warmWhite, 1.6)); }
});

def('tauschposten', 'harbour', [2, 3], [2.6], (k) => {
  const { w, d, h, t } = k;
  k.box(0, 0, -d * 0.14, w * 0.86, h * 0.4, d * 0.6, t.W);
  k.gable(0, h * 0.4, -d * 0.14, w * 0.92, d * 0.66, h * 0.16, t.R, 'z');
  k.box(0, 0, d * 0.34, w * 0.6, 0.12, d * 0.3, P(ALB.wood));
  k.only(() => {
    k.box(w * 0.3, 0.12, d * 0.4, 0.06, h * 0.88 - 0.12, 0.06, t.D, false);
    k.beam(w * 0.3 - 0.3, h * 0.8, d * 0.4, w * 0.3 + 0.3, h * 0.8, d * 0.4, 0.04, t.D);
    k.box(w * 0.3 - 0.28, h * 0.68, d * 0.4, 0.1, 0.1, 0.1, E(C.green, 2.2)); k.box(w * 0.3, h * 0.88, d * 0.4, 0.1, 0.1, 0.1, E(C.amber, 2.2)); k.box(w * 0.3 + 0.28, h * 0.68, d * 0.4, 0.1, 0.1, 0.1, E(C.red, 2.2));
    k.glow(w * 0.3, h * 0.8, d * 0.4, 1.4, lin(C.amber), 1);
  });
  k.dt(() => { k.container(-w * 0.2, 0.12, d * 0.34, 0.3, 0.26, 0x5a3a2a); k.container(-w * 0.2, 0.38, d * 0.36, 0.26, 0.22, 0x2e4a52); door(k, 0, d * 0.161, 0.34, 0.44, E(C.amber, 1)); });
});

def('gartendeck', 'green', [3, 3], [3.6], (k) => {
  const { w, h, t } = k;
  k.cyl(0, 0, 0, w * 0.5, h * 0.08, P(ALB.concrete), 6, w * 0.5, true);
  k.cyl(0, h * 0.08, 0, w * 0.46, h * 0.06, t.Lf, 6, w * 0.46, true);
  k.only(() => {
    k.tree(0, h * 0.14, 0, h * 0.86, 2);
    k.ringOf(3, () => k.tree(w * 0.28, h * 0.14, 0, h * 0.5, 0, t.Lf2), 0.3);
    k.ringOf(3, () => { k.box(w * 0.3, h * 0.14, 0, 0.05, h * 0.42, 0.05, t.D, false); k.box(w * 0.3, h * 0.56, 0, 0.3, 0.04, 0.08, E(C.pink, 2)); }, 0.3 + Math.PI / 3);
  });
  k.glow(0, h * 0.5, 0, 2, lin(C.pink), 1);
  k.dt(() => k.ringOf(3, () => k.bush(w * 0.36, h * 0.14, 0, 0.16), 0.1));
});

def('lichtdeck', 'light', [3, 3], [4.2], (k) => {
  const { w, h, t } = k;
  k.cyl(0, 0, 0, w * 0.5, h * 0.08, P(ALB.concrete), 6, w * 0.5, true);
  k.cyl(0, h * 0.08, 0, w * 0.3, h * 0.2, WALL(0x464658, 7), 6, w * 0.24, true);
  k.only(() => {
    k.ringOf(6, () => k.beam(w * 0.22, h * 0.28, 0, w * 0.42, h * 0.9, 0, 0.09, A(2.6, ANIM.steady, 0.2)));
    k.pyramid(0, h * 0.28, 0, w * 0.3, w * 0.3, h * 0.72, A(3.2, ANIM.pulse, 0.35));
    k.glow(0, h * 0.7, 0, 5, -1, 2);
  });
  k.ringH(0, h * 0.08, 0, w * 0.46, 0.08, 0.05, A(1.8, ANIM.chase), 6);
  k.dt(() => k.ringOf(6, () => k.box(w * 0.43, h * 0.08, 0, 0.08, 0.14, 0.08, t.D)));
});

def('garten_der_namen', 'green', [3, 3], [1.6], (k) => {
  const { w, d, h, t } = k, n = Math.min(48, Math.max(0, k.count));
  k.box(0, 0, 0, k.fw - 0.08, 0.05, k.fd - 0.08, t.Lf);
  k.box(0, 0.05, 0, w * 0.12, 0.012, d * 0.96, P(ALB.sand)); k.box(0, 0.05, 0, w * 0.96, 0.012, d * 0.12, P(ALB.sand));
  k.only(() => {
    for (let i = 0; i < n; i++) {
      const ring = i < 8 ? 0 : i < 24 ? 1 : 2, m = ring === 0 ? 8 : ring === 1 ? 16 : 24, j = ring === 0 ? i : ring === 1 ? i - 8 : i - 24;
      const a = (j / m) * TAU + ring * 0.2, r = w * (0.17 + ring * 0.13), hh = h * (0.5 + 0.5 * k.hash(i, ring, 3));
      k.box(Math.cos(a) * r, 0.05, Math.sin(a) * r, 0.06, hh - 0.05, 0.06, E(i % 7 === 3 ? C.cyanPale : C.warmWhite, 1.7, ANIM.breathe), k.lod === 0 && n < 30);
    }
  });
  k.cyl(0, 0.05, 0, w * 0.07, h * 0.16, P(ALB.concrete), 6);
  k.box(0, h * 0.16 + 0.05, 0, 0.04, h * 0.84 - 0.05, 0.04, n > 0 ? E(C.warmWhite, 1.2) : t.D, false);
  k.glow(0, h * 0.6, 0, 1.2 + Math.min(2, n * 0.05), lin(C.warmWhite), 1);
  k.dt(() => k.mirrorX(() => k.mirrorZ(() => k.bush(w * 0.42, 0.05, d * 0.42, 0.18))));
});

def('schwellenhaus', 'civic', [3, 3], [5], (k) => {
  const { w, d, h } = k, stone = P(0x4e4a52);
  k.box(0, 0, 0, w * 0.94, h * 0.05, d * 0.6, stone);
  k.only(() => {                                           // a threshold: two pylons, a low lintel, amber on one side and violet on the other
    k.mirrorX(() => k.box(w * 0.36, h * 0.05, 0, w * 0.16, h * 0.95, d * 0.3, WALL(0x4e4a52, 1)));
    k.box(0, h * 0.56, 0, w * 0.6, h * 0.1, d * 0.22, stone);
    k.quad([-w * 0.28, h * 0.05, 0.01], [0, h * 0.05, 0.01], [0, h * 0.56, 0.01], [-w * 0.28, h * 0.56, 0.01], E(C.amber, 1.5, ANIM.breathe));
    k.quad([0, h * 0.05, 0.01], [w * 0.28, h * 0.05, 0.01], [w * 0.28, h * 0.56, 0.01], [0, h * 0.56, 0.01], E(C.violet, 1.3, ANIM.breathe));
    k.quad([0, h * 0.05, -0.01], [-w * 0.28, h * 0.05, -0.01], [-w * 0.28, h * 0.56, -0.01], [0, h * 0.56, -0.01], E(C.amber, 1.5, ANIM.breathe));
    k.quad([w * 0.28, h * 0.05, -0.01], [0, h * 0.05, -0.01], [0, h * 0.56, -0.01], [w * 0.28, h * 0.56, -0.01], E(C.violet, 1.3, ANIM.breathe));
  });
  k.glow(-w * 0.1, h * 0.4, 0.2, 2, lin(C.amber), 1); k.glow(w * 0.1, h * 0.4, 0.2, 2, lin(C.violet), 1);
  k.dt(() => { k.mirrorX(() => k.fireBowl(w * 0.4, h * 0.05, d * 0.36, 0.3, C.amber)); for (let i = 1; i <= 3; i++) k.box(0, 0, d * (0.3 + i * 0.035), w * 0.5, h * 0.05 - i * 0.05, d * 0.04, stone); });
});

// The Wunder building mirrors the megaproject of its site (the megastructure layer draws it); this blueprint is the
// generic form used for thumbnails: a stepped spire that gains a tier per level.
def('wunder', 'mega', [4, 4], [5, 8, 11, 14, 18], (k, lv) => {
  const { w, h, t } = k;
  k.box(0, 0, 0, w * 0.9, h * 0.08, w * 0.9, P(0x464658));
  k.only(() => {
    for (let i = 0; i < lv; i++) { const s = 0.74 - i * (lv >= 4 ? 0.12 : 0.07), y0 = h * (0.08 + (0.8 * i) / lv); k.cyl(0, y0, 0, w * s * 0.5, (h * 0.8) / lv, WALL(i % 2 ? 0x3a3c4c : 0x464658, 7), 6, w * (s - 0.08) * 0.5, true); k.ringH(0, y0, 0, w * s * 0.52, 0.06, 0.05, A(1.8, ANIM.chase), 6); }
    k.pyramid(0, h * 0.88, 0, w * 0.14, w * 0.14, h * 0.12, A(3, ANIM.pulse, 0.3));
    k.glow(0, h * 0.92, 0, 4 + lv, -1, 2);
  });
  k.ringOf(4, (i) => k.box(w * 0.4, 0, w * 0.4, 0.3, i < lv - 1 ? h * (lv >= 4 && (i % 2 === 0 || lv === 5) ? 0.96 : 0.5) : h * 0.12, 0.3, t.P2));
  if (lv >= 4) k.cyl(0, h * 0.08, 0, w * 0.47, h * 0.14, P(0x3a3c4c), 6, w * 0.34, true);
  if (lv >= 5) k.cyl(0, h * 0.8, 0, w * 0.2, h * 0.04, t.D, 6, w * 0.46, true);
});

// ================================================================================================ decoration
def('gruenflaeche', 'green', [1, 1], [0.4], (k) => {
  const { w, d, h, t } = k, stage = Math.max(0, Math.min(2, k.count));
  k.box(0, 0, 0, k.fw - 0.06, h * 0.14, k.fd - 0.06, stage === 0 ? mat(0x2c4030, MODE.leaf) : t.Lf);
  k.only(() => {
    k.pyramid(-w * 0.2, h * 0.14, d * 0.16, 0.26, 0.26, h * (0.3 + stage * 0.28), t.Lf2, 0.3);
    if (stage >= 1) k.pyramid(w * 0.22, h * 0.14, -d * 0.2, 0.3, 0.3, h * 0.6, t.Lf, 0.3);
    if (stage >= 2) { k.pyramid(w * 0.1, h * 0.14, d * 0.22, 0.2, 0.2, h * 0.5, t.Lf2, 0.3); k.dt(() => { k.box(-w * 0.3, h * 0.14, -d * 0.28, 0.05, h * 0.3, 0.05, E(C.pink, 0.9)); k.box(w * 0.34, h * 0.14, d * 0.1, 0.05, h * 0.26, 0.05, E(C.gold, 0.9)); }); }
  });
});

def('baumreihe', 'green', [1, 2], [2.6], (k) => {
  const { w, d, h, t } = k, kind = ((k.count % 3) + 3) % 3;
  k.box(0, 0, 0, w * 0.7, 0.06, d, P(ALB.soil));
  k.only(() => {
    const n = kind === 1 ? 3 : 2;
    for (let i = 0; i < n; i++) k.tree(0, 0.06, -d * 0.36 + (d * 0.72 * (i + 0.5)) / n, Math.min(h * (i % 2 ? 0.86 : 1) - 0.06, kind === 2 ? 1.5 : 1.8), kind, i % 2 ? t.Lf2 : t.Lf);
  });
  k.lamp(0, 0.06, 0, h - 0.06, 0);
});

def('leuchtbanner', 'deco', [1, 1], [3], (k) => {
  const { h, t } = k, kind = ((k.count % 3) + 3) % 3, cloth = A(1.3);
  k.box(0, 0, 0, 0.24, 0.08, 0.24, P(ALB.concrete));
  k.box(0, 0.08, 0, 0.05, h - 0.08, 0.05, t.D, false);
  k.only(() => {
    if (kind === 0) k.panel([0.04, h * 0.4, 0], [0.34, h * 0.4, 0], [0.34, h * 0.97, 0], [0.04, h * 0.97, 0], cloth);
    else if (kind === 1) { k.beam(-0.3, h * 0.95, 0, 0.3, h * 0.95, 0, 0.04, t.D); k.mirrorX(() => k.panel([0.1, h * 0.5, 0], [0.3, h * 0.56, 0], [0.3, h * 0.93, 0], [0.1, h * 0.93, 0], cloth)); } else { k.tri2([0.04, h * 0.97, 0], [0.04, h * 0.45, 0], [0.42, h * 0.78, 0], cloth); k.tri2([-0.04, h * 0.7, 0], [-0.04, h * 0.4, 0], [-0.3, h * 0.58, 0], cloth); }
  });
  k.glow(0.15, h * 0.75, 0, 1.2, -1, 0);
});

def('lichtskulptur', 'deco', [1, 1], [2.4], (k) => {
  const { h } = k, kind = ((k.count % 6) + 6) % 6, m = A(2.6, ANIM.pulse, 0.15), m2 = A(2.2, ANIM.steady, 0.4);
  k.cyl(0, 0, 0, 0.32, h * 0.1, P(ALB.concrete), 6, 0.26);
  k.only(() => {
    const y = h * 0.1, s = h * 0.9;
    if (kind === 0) { k.box(0, y, 0, 0.05, s * 0.56, 0.05, k.t.D, false); k.spin(0, y, 0, 0.5, () => { k.ringV(0, s * 0.58, 0, 0.42, 0.07, 0.07, m, 12); k.ringV(0, s * 0.58, 0, 0.3, 0.05, 0.05, m2, 10, 'x'); }); } else if (kind === 1) { for (let i = 0; i < 7; i++) { const a = i * 0.9; k.box(Math.cos(a) * 0.2, y + (s * i) / 7.4, Math.sin(a) * 0.2, 0.12, s / 6, 0.12, i % 2 ? m : m2); } k.box(0, y, 0, 0.04, s * 0.99, 0.04, k.t.D, false); } else if (kind === 2) { k.ringOf(3, (i) => { k.push(); k.lean(0.16, 0); k.pyramid(0.14, y, 0, 0.16, 0.16, s * (1 - i * 0.2), i % 2 ? m2 : m); k.pop(); }); } else if (kind === 3) { k.box(0, y, 0, 0.06, s * 0.45, 0.06, k.t.D, false); k.ball(0, y + s * 0.72, 0, s * 0.27, m, 8); } else if (kind === 4) { k.ringV(0, y, 0, s * 0.42, 0.09, 0.12, m, 12, 'z', 0.5); k.box(0, y, 0, 0.08, s, 0.08, m2); } else { k.pyramid(0, y, 0, 0.28, 0.28, s, m, 0.12); k.dt(() => k.ringH(0, y + s * 0.5, 0, 0.3, 0.04, 0.04, m2, 6)); }
  });
  k.glow(0, h * 0.6, 0, 1.8, -1, 1);
});

def('brunnen', 'deco', [2, 2], [1.4], (k) => {
  const { w, h, t } = k, kind = ((k.count % 3) + 3) % 3, water = mat(lin(C.cyan), MODE.water, 46), jet = E(C.cyanPale, 1.8, ANIM.flicker);
  k.only(() => {
    if (kind === 1) { k.box(0, 0, 0, w * 0.9, h * 0.2, w * 0.9, P(ALB.sand)); k.box(0, h * 0.2, 0, w * 0.76, 0.012, w * 0.76, water); k.box(0, 0, 0, w * 0.22, h * 0.6, w * 0.22, P(ALB.sand)); k.ringOf(4, () => k.beam(w * 0.11, h * 0.56, 0, w * 0.26, h * 0.24, 0, 0.04, jet)); k.pyramid(0, h * 0.6, 0, 0.1, 0.1, h * 0.4, jet); } else {
      k.cyl(0, 0, 0, w * 0.46, h * 0.2, P(ALB.sand), kind === 2 ? 6 : 12, w * 0.46, kind === 2);
      k.disc(0, h * 0.2 + 0.012, 0, w * 0.38, water, kind === 2 ? 6 : 12);
      k.cyl(0, 0, 0, w * 0.07, h * 0.5, P(ALB.sand), 6);
      k.cyl(0, h * 0.5, 0, w * 0.07, h * 0.08, P(ALB.sand), 8, w * 0.22);
      k.disc(0, h * 0.58 + 0.012, 0, w * 0.19, water, 8);
      k.cyl(0, h * 0.58, 0, 0.05, h * 0.42, jet, 5, 0.01);
      if (kind === 2) k.dt(() => k.ringOf(6, () => k.box(w * 0.4, h * 0.2, 0, 0.07, 0.1, 0.07, t.D)));
    }
  });
  k.glow(0, h * 0.5, 0, 1.6, lin(C.cyan), 0);
});

def('musterlampe', 'deco', [1, 1], [2.6], (k) => {
  // the twelve historical lamp forms of the Musterallee: four posts x three heads
  const { h, t } = k, v = ((k.count % 12) + 12) % 12, post = v % 4, head = Math.floor(v / 4), m = A(2.8, ANIM.steady, 0.15);
  k.cyl(0, 0, 0, 0.17, h * 0.06, P(ALB.iron), 6, 0.12);
  const top = h * 0.76;
  if (post === 0) k.box(0, h * 0.06, 0, 0.06, top - h * 0.06, 0.06, t.D, false);
  else if (post === 1) k.cyl(0, h * 0.06, 0, 0.07, top - h * 0.06, P(ALB.iron), 6, 0.03);
  else if (post === 2) { k.mirrorX(() => k.beam(0.1, h * 0.06, 0, 0.03, top, 0, 0.04, t.D)); k.dt(() => k.box(0, h * 0.4, 0, 0.14, 0.03, 0.03, t.D)); } else { k.box(0, h * 0.06, 0, 0.05, top * 0.6, 0.05, t.D, false); k.ringV(0, top * 0.66, 0, top * 0.34, 0.04, 0.04, t.D, 8, 'z', 0.5, 0); }
  k.only(() => {
    if (post === 3) { k.mirrorX(() => { k.box(top * 0.32, top * 0.5, 0, 0.12, h * 0.1, 0.12, m); k.pyramid(top * 0.32, top * 0.5 + h * 0.1, 0, 0.17, 0.17, h * 0.05, t.D); }); k.box(0, top * 0.98, 0, 0.05, h - top * 0.98, 0.05, t.D, false); } else if (head === 0) { k.box(0, top, 0, 0.17, h * 0.15, 0.17, m); k.pyramid(0, top + h * 0.15, 0, 0.26, 0.26, h * 0.09, t.D); } else if (head === 1) { k.ball(0, top + h * 0.1, 0, h * 0.085, m, 6); k.box(0, top + h * 0.185, 0, 0.03, h * 0.055, 0.03, t.D, false); } else { k.cyl(0, top, 0, 0.05, h * 0.2, m, 6, 0.14); k.cyl(0, top + h * 0.2, 0, 0.19, h * 0.04, t.D, 6, 0.04); }
  });
  k.glow(0, top + h * 0.08, 0, 1.4, -1, 0);
});

def('fundsockel', 'deco', [1, 1], [1.2], (k) => {
  const { h, t } = k, kind = ((k.count % 5) + 5) % 5, col = [C.cyanPale, C.gold, C.warmWhite, C.pink, C.moss][kind]!;
  k.box(0, 0, 0, 0.5, h * 0.1, 0.5, P(ALB.concrete));
  k.box(0, h * 0.1, 0, 0.34, h * 0.42, 0.34, P(ALB.sand));
  k.only(() => {
    const y = h * 0.52;
    if (kind === 0) k.pyramid(0, y, 0, 0.16, 0.16, h * 0.34, E(col, 1.8, ANIM.breathe));
    else if (kind === 1) k.ringV(0, y + h * 0.17, 0, h * 0.16, 0.04, 0.05, E(col, 1.8, ANIM.breathe), 8);
    else if (kind === 2) k.box(0, y, 0, 0.14, h * 0.26, 0.1, E(col, 1.6, ANIM.breathe));
    else if (kind === 3) k.ball(0, y + h * 0.16, 0, h * 0.13, E(col, 1.7, ANIM.breathe), 6);
    else k.cyl(0, y, 0, 0.1, h * 0.3, E(col, 1.6, ANIM.breathe), 5, 0.03);
    k.dt(() => k.box(0, y, 0, 0.28, h * 0.4, 0.28, mat(lin(col), MODE.glass, 10), false));
  });
  k.box(0, h * 0.92, 0, 0.32, h * 0.08, 0.32, t.D);
  k.glow(0, h * 0.7, 0, 0.9, lin(col), 0);
});

export const BUILDING_BLUEPRINTS: Readonly<Record<BuildingId, Blueprint>> = B;
