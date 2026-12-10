// Blueprints of everything small that is not a building (ARCHITECTURE 14.4, 14.6): street lamps per Baustil, the props
// of the visible edicts, the Andenken, construction furniture, site markers, the Schleife viaduct, greenery and the
// towers of the backdrop skyline. `k.count` is the free variant parameter; `k.fw`/`k.fd` are the full footprint.
import type { VisualFamily } from '../../../core/content';
import { A, ALB, ANIM, C, E, GL, Kit, MODE, P, lin, mat, shade } from '../procgen/kit';
import type { Blueprint } from '../procgen/compile';

export const ANDENKEN_PROPS = ['apfelbaum', 'mooskissen', 'feuerkorb', 'wellenzaehler', 'teleskop', 'zettelwand', 'tasse', 'leselampe', 'okular', 'glockenspiel', 'spiegel'] as const;
export type AndenkenProp = (typeof ANDENKEN_PROPS)[number];
export type PropId =
  | 'lamp' | 'garland' | 'feuerschale' | 'torfeuer' | 'stakes' | 'scaffold' | 'slot' | 'deposit' | 'viaduct' | 'wreck' | 'plant' | 'skyline' | 'heap'
  | `andenken_${AndenkenProp}`;

const PR = {} as Record<PropId, Blueprint>;
function def(id: PropId, family: VisualFamily, levels: number, build: (k: Kit, lv: number) => void): void {
  PR[id] = { id, kind: 'prop', family, size: [1, 1], heights: Array.from({ length: levels }, () => 1), levels, build, fit: false };
}

// level 0: the lamp of the district's Baustil · level 1: with a planter at its foot (»Grüne Stadt«)
def('lamp', 'light', 2, (k, lv) => {
  k.lamp(0, 0, 0, 1.25, k.style);
  if (lv === 1) k.dt(() => { k.box(0.16, 0, 0, 0.2, 0.14, 0.2, k.t.So); k.pyramid(0.16, 0.14, 0, 0.26, 0.26, 0.22, k.t.Lf, 0.35); });
});
// a chain of lights across a street; fw = span
def('garland', 'deco', 1, (k) => {
  const s = k.fw / 2 - 0.08;
  k.box(-s, 0, 0, 0.05, 1.7, 0.05, k.t.D, false); k.box(s, 0, 0, 0.05, 1.7, 0.05, k.t.D, false);
  k.garland(-s, 1.68, 0, s, 1.68, 0, E(C.amber, 2.2, ANIM.twinkle), 0.14);
  k.dt(() => { for (const f of [-0.5, 0, 0.5]) k.box(s * f, 1.68 - 0.14 * 2 * s * (1 - Math.abs(f)) - 0.1, 0, 0.09, 0.12, 0.09, E(f === 0 ? C.pink : C.warmWhite, 2.4, ANIM.twinkle)); });
  k.glow(0, 1.4, 0, 1.6, lin(C.amber), 0);
});
def('feuerschale', 'deco', 1, (k) => { k.fireBowl(0, 0, 0, 0.42); });
// welcome fire and banner at a district gate
def('torfeuer', 'deco', 1, (k) => {
  k.box(0, 0, 0, 0.3, 0.5, 0.3, P(ALB.concrete));
  k.fireBowl(0, 0.5, 0, 0.44);
  k.banner(0.3, 0, 0, 2.3, A(1.3));
  k.glow(0, 1.3, 0, 2.2, lin(C.ember), 1);
});
// a staked-out footprint: what a queued building looks like before the crew arrives
def('stakes', 'deco', 1, (k) => {
  const hx = k.fw / 2 - 0.1, hz = k.fd / 2 - 0.1, m = mat(ALB.wood), tape = E(C.cyan, 1.2);
  for (const [x, z] of [[hx, hz], [-hx, hz], [hx, -hz], [-hx, -hz]] as const) k.box(x, 0, z, 0.06, 0.5, 0.06, m, false);
  k.beam(-hx, 0.4, hz, hx, 0.4, hz, 0.025, tape); k.beam(-hx, 0.4, -hz, hx, 0.4, -hz, 0.025, tape);
  k.beam(hx, 0.4, -hz, hx, 0.4, hz, 0.025, tape); k.beam(-hx, 0.4, -hz, -hx, 0.4, hz, 0.025, tape);
  k.dt(() => { k.box(hx - 0.3, 0, hz - 0.3, 0.4, 0.2, 0.3, mat(ALB.wood)); k.box(-hx + 0.3, 0, -hz + 0.25, 0.3, 0.12, 0.3, P(ALB.concrete)); });
});
def('scaffold', 'deco', 1, (k) => { k.scaffold(k.fw - 0.16, k.fd - 0.16, k.h); });
// a free Wabenslot: a hexagonal docking frame that waits for its segment
def('slot', 'habitat', 1, (k) => {
  const r = Math.min(k.fw, k.fd) * 0.44;
  k.cyl(0, 0, 0, r, 0.1, P(ALB.concrete), 6, r, true);
  k.ringH(0, 0.1, 0, r * 0.9, 0.08, 0.05, A(1.4, ANIM.breathe), 6);
  k.dt(() => k.ringOf(3, () => k.box(r * 0.8, 0.1, 0, 0.1, 0.7, 0.1, k.t.M, false), 0.5));
  k.glow(0, 0.3, 0, 1.6, -1, 0);
});
// deposit markers: 0 Schrotthalde, 1 Wärmeschacht, 2 Alte Zisterne, 3 Fruchthof
def('deposit', 'industry', 1, (k) => {
  const kind = ((k.count % 4) + 4) % 4, w = k.fw, d = k.fd, r = Math.min(w, d);
  if (kind === 0) { k.pyramid(0, 0, 0, w * 0.8, d * 0.7, 0.5, P(ALB.rust), 0.3); k.rubble(0, 0.3, 0, w * 0.6, d * 0.5, 5, mat(ALB.rust)); k.dt(() => k.beam(-w * 0.2, 0.2, 0, w * 0.1, 0.9, d * 0.1, 0.06, mat(ALB.iron))); }
  else if (kind === 1) { k.cyl(0, 0, 0, r * 0.34, 0.3, P(ALB.concrete), 8, r * 0.3); k.disc(0, 0.31, 0, r * 0.26, E(C.ember, 1.4, ANIM.breathe), 8); k.dt(() => k.ringOf(3, () => k.box(r * 0.3, 0.3, 0, 0.06, 0.5, 0.06, mat(ALB.iron), false), 0.4)); k.glow(0, 0.5, 0, 1.6, lin(C.ember), 0); }
  else if (kind === 2) { k.cyl(0, 0, 0, r * 0.38, 0.16, P(ALB.concrete), 8); k.disc(0, 0.17, 0, r * 0.32, mat(lin(C.cyan), MODE.water, 50), 8); k.dt(() => k.box(r * 0.3, 0.16, 0, 0.3, 0.3, 0.3, P(ALB.concrete))); }
  else { for (let i = 0; i < 3; i++) k.tree((i - 1) * w * 0.26, 0, (k.hash(i, 4, 1) - 0.5) * d * 0.4, 0.9 + k.hash(i, 5, 1) * 0.5, 2, mat(ALB.leaf2, MODE.leaf)); }
  k.box(w * 0.4, 0, d * 0.4, 0.05, 0.9, 0.05, mat(ALB.wood), false); k.box(w * 0.4, 0.9, d * 0.4, 0.1, 0.1, 0.1, E(C.amber, 1.6, ANIM.blink));
});
// one span of the Schleife viaduct along +x (fw = span). level 0 broken, 1 restored with a running light
def('viaduct', 'transit', 2, (k, lv) => {
  const s = k.fw, conc = P(lv ? ALB.concrete : shade(ALB.concrete, 0.7));
  k.box(0, 0, 0, 0.5, 2.2, 0.5, conc);
  k.box(0, 2.2, 0, 0.9, 0.2, 0.9, conc);
  if (lv === 0) {
    if (k.hash(1, 1, 1) < 0.6) k.box(-s * 0.14, 2.4, 0, s * 0.6, 0.2, 0.8, conc);
    k.dt(() => { k.beam(s * 0.2, 2.4, 0.2, s * 0.44, 1.5, 0.3, 0.1, mat(ALB.iron)); k.rubble(s * 0.3, 0, 0, 1, 0.8, 3); });
    return;
  }
  k.box(0, 2.4, 0, s, 0.2, 0.84, conc);
  k.box(0, 2.6, 0, s, 0.06, 0.16, k.t.M);
  k.strip(-s / 2, 2.5, 0.43, s / 2, 2.5, 0.43, A(1.8, ANIM.chase), 0.05);
  k.dt(() => k.strip(-s / 2, 2.5, -0.43, s / 2, 2.5, -0.43, A(1.8, ANIM.chase), 0.05));
});
// wreckage on rubble cells: pods, signs, a toppled mast
def('wreck', 'deco', 1, (k) => {
  const v = ((k.count % 3) + 3) % 3;
  if (v === 0) { k.push(); k.turn(k.hash(1, 0, 0) * 6); k.tiltZ(0.2); k.box(0, 0, 0, 0.6, 0.3, 0.34, mat(0x3a3430)); k.box(0.1, 0.3, 0, 0.3, 0.14, 0.3, mat(ALB.glass)); k.pop(); }
  else if (v === 1) { k.box(0, 0, 0, 0.06, 0.8, 0.06, mat(ALB.iron), false); k.push(); k.move(0, 0.6, 0); k.tiltZ(0.3); k.box(0.2, 0, 0, 0.5, 0.26, 0.04, mat(0x40464e)); k.pop(); }
  else { k.beam(-0.4, 0.05, 0.1, 0.4, 0.3, -0.1, 0.07, mat(ALB.iron)); k.rubble(0, 0, 0, 0.6, 0.5, 2); }
});
// greenery: 0 grass tuft · 1 bush · 2 tree (count = species). h scales it (render-side growth)
def('plant', 'green', 3, (k, lv) => {
  const s = k.h;
  if (lv === 0) { k.pyramid(0, 0, 0, 0.34 * s, 0.34 * s, 0.2 * s, mat(ALB.moss, MODE.leaf), 0.3); k.dt(() => k.pyramid(0.16 * s, 0, 0.1 * s, 0.2 * s, 0.2 * s, 0.14 * s, mat(ALB.leaf2, MODE.leaf), 0.3)); }
  else if (lv === 1) { k.pyramid(0, 0, 0, 0.5 * s, 0.5 * s, 0.38 * s, mat(ALB.leaf, MODE.leaf), 0.4); k.dt(() => k.pyramid(0.2 * s, 0, -0.14 * s, 0.34 * s, 0.34 * s, 0.26 * s, mat(ALB.leaf2, MODE.leaf), 0.4)); }
  else k.tree(0, 0, 0, 1.5 * s, ((k.count % 3) + 3) % 3, mat(k.count % 2 ? ALB.leaf : ALB.leaf2, MODE.leaf));
});
// a tower of the dead city beyond the map: silhouette only, no light
def('skyline', 'civic', 1, (k) => {
  const w = k.fw, d = k.fd, h = k.h, m = mat(0x16181e), cut = k.hash(2, 2, 2);
  k.box(0, 0, 0, w, h * (0.6 + cut * 0.3), d, m);
  if (cut > 0.3) k.box(w * 0.16, h * 0.6, -d * 0.1, w * 0.5, h * 0.4, d * 0.6, m);
  if (cut > 0.7) k.beam(-w * 0.2, h * 0.85, 0, -w * 0.3, h * 1.12, d * 0.1, w * 0.06, m);
  else if (cut < 0.2) k.pyramid(0, h * (0.6 + cut * 0.3), 0, w, d, h * 0.2, m, 0.4);
});
// what stays for a moment when a building is torn down
def('heap', 'deco', 1, (k) => {
  const w = k.fw, d = k.fd, m = mat(ALB.ruin);
  k.pyramid(0, 0, 0, w * 0.8, d * 0.8, 0.3 + Math.min(w, d) * 0.1, m, 0.5);
  k.rubble(0, 0.1, 0, w * 0.7, d * 0.7, 5, m);
});

// ---- Andenken (GAME_DESIGN 10.6): small, warm, each readable at street zoom
const and = (id: AndenkenProp, build: (k: Kit) => void): void => def(`andenken_${id}`, 'deco', 1, build);
and('apfelbaum', (k) => {
  k.cyl(0, 0, 0, 0.3, 0.12, P(ALB.concrete), 6); k.tree(0, 0.12, 0, 1.5, 2, mat(ALB.leaf2, MODE.leaf));
  k.dt(() => { for (let i = 0; i < 5; i++) k.box(Math.cos(i * 1.3) * 0.34, 0.9 + (i % 3) * 0.14, Math.sin(i * 1.3) * 0.34, 0.07, 0.07, 0.07, E(C.red, 1.2)); });
});
and('mooskissen', (k) => { k.pyramid(0, 0, 0, 0.6, 0.5, 0.2, mat(ALB.moss, MODE.leaf), 0.6); k.dt(() => k.pyramid(0.2, 0, 0.16, 0.3, 0.3, 0.14, mat(ALB.leaf2, MODE.leaf), 0.6)); k.box(-0.2, 0.18, 0, 0.05, 0.05, 0.05, E(C.moss, 1.6, ANIM.breathe)); });
and('feuerkorb', (k) => { for (const [x, z] of [[0.14, 0.14], [-0.14, 0.14], [0.14, -0.14], [-0.14, -0.14]] as const) k.box(x, 0, z, 0.03, 0.5, 0.03, k.t.D, false); k.box(0, 0.3, 0, 0.32, 0.22, 0.32, mat(ALB.iron)); k.pyramid(0, 0.52, 0, 0.26, 0.26, 0.36, E(C.ember, 2.6, ANIM.flicker)); k.glow(0, 0.7, 0, 1.4, lin(C.ember), 0); });
and('wellenzaehler', (k) => { k.box(0, 0, 0, 0.08, 1.3, 0.08, mat(ALB.wood), false); for (let i = 0; i < 4; i++) k.box(0.06, 0.3 + i * 0.25, 0, 0.14, 0.03, 0.05, E(C.cyan, 1.2 + i * 0.3, ANIM.breathe)); k.box(0, 1.3, 0, 0.22, 0.14, 0.04, mat(ALB.copper)); });
and('teleskop', (k) => { k.ringOf(3, () => k.beam(0.16, 0, 0, 0, 0.5, 0, 0.03, k.t.D), 0.3); k.push(); k.move(0, 0.5, 0); k.tiltZ(0.7); k.cyl(0, -0.1, 0, 0.06, 0.5, mat(ALB.copper), 6, 0.04); k.pop(); k.box(0.2, 0.74, 0, 0.05, 0.05, 0.05, E(C.cold, 1.6)); });
and('zettelwand', (k) => { k.mirrorX(() => k.box(0.34, 0, 0, 0.05, 0.9, 0.05, mat(ALB.wood), false)); k.box(0, 0.3, 0, 0.7, 0.56, 0.04, mat(ALB.wood)); k.dt(() => { for (let i = 0; i < 6; i++) k.box(-0.24 + (i % 3) * 0.24, 0.38 + Math.floor(i / 3) * 0.24, 0.025, 0.14, 0.16, 0.01, i === 4 ? E(C.warmWhite, 1.4) : mat(i % 2 ? 0x6a6250 : 0x5e5a52)); }); });
and('tasse', (k) => { k.box(0, 0, 0, 0.34, 0.3, 0.34, mat(ALB.wood)); k.cyl(0, 0.3, 0, 0.07, 0.11, mat(0x5a5a58), 6); k.box(0.09, 0.33, 0, 0.04, 0.06, 0.02, mat(0x5a5a58)); k.box(0, 0.42, 0, 0.03, 0.1, 0.03, E(C.warmWhite, 0.8, ANIM.breathe)); });
and('leselampe', (k) => { k.box(0, 0, 0, 0.04, 0.9, 0.04, k.t.D, false); k.beam(0, 0.9, 0, 0.2, 1.0, 0, 0.03, k.t.D); k.pyramid(0.2, 0.86, 0, 0.2, 0.2, 0.14, E(C.warmWhite, 2.4), 0.4); k.glow(0.2, 0.86, 0, 1.2, lin(C.warmWhite), 0); });
and('okular', (k) => { k.cyl(0, 0, 0, 0.14, 0.5, mat(ALB.copper), 6); k.push(); k.move(0, 0.5, 0); k.tiltX(-0.6); k.cyl(0, 0, 0, 0.09, 0.4, mat(ALB.gold), 6, 0.06); k.disc(0, 0.41, 0, 0.055, E(C.violet, 2), 6); k.pop(); });
and('glockenspiel', (k) => { k.mirrorX(() => k.box(0.3, 0, 0, 0.05, 1.3, 0.05, k.t.D, false)); k.box(0, 1.3, 0, 0.7, 0.05, 0.05, k.t.D); for (let i = 0; i < 4; i++) k.pyramid(-0.21 + i * 0.14, 1.02 - i * 0.05, 0, 0.1, 0.1, 0.24 + i * 0.05, mat(ALB.gold), 0.5); k.box(0, 0.9, 0, 0.04, 0.04, 0.04, A(1.6, ANIM.pulse)); });
and('spiegel', (k) => { k.box(0, 0, 0, 0.3, 0.1, 0.14, P(ALB.concrete)); k.box(0, 0.1, 0, 0.44, 0.9, 0.05, mat(ALB.gold)); k.quad([-0.18, 0.16, 0.03], [0.18, 0.16, 0.03], [0.18, 0.94, 0.03], [-0.18, 0.94, 0.03], GL(C.cold, 1.4)); });

export const PROP_BLUEPRINTS: Readonly<Record<PropId, Blueprint>> = PR;
