// Procedural geometry kit, part 2 (ARCHITECTURE 14.4): themes (massing language per VisualFamily, Baustil per district)
// and the kit parts every blueprint is assembled from: roofs, crowns, tanks, vents, dishes, antennas, cranes, pipe runs,
// chimneys, balconies, fins, columns, arcades, light strips, lenses, signs, planters, trees, lamps, and the ruin
// modifiers (broken boxes, lean, gaps, rubble, overgrowth). Pure TypeScript.
import type { VisualFamily } from '../../../core/content';
import { ANIM, MODE, MeshBuilder, lin, mat, mixHex, shade } from './mesh';
import type { Mat } from './mesh';

// Display colours of the light language (ARCHITECTURE 14.1, 15.3): amber = life, cyan = memory/technology, violet = Daemmer.
export const C = {
  amber: 0xffb347, amberDeep: 0xf0932b, ember: 0xff7a3d, warmWhite: 0xffe6c0, white: 0xf2f6ff, cyan: 0x45e0e8, cyanPale: 0xb5f5f7,
  red: 0xff4a3a, green: 0x6fe08a, violet: 0x9b8cff, pink: 0xff7ad9, blue: 0x5aa0ff, cold: 0xdfeaff, gold: 0xffd98a, moss: 0xa8e07a,
} as const;

/** Linear albedos (lit walls stay <= 0.35 so windows are the light sources at night). */
const ALB = {
  wall: 0x4a525e, wallWarm: 0x574e44, brick: 0x553a2e, plaster: 0x5a5448, concrete: 0x4c4c4a, steel: 0x3c4652, dark: 0x22262c, iron: 0x2e2c2a,
  slate: 0x30363f, rust: 0x5a3a26, wood: 0x4a382a, sand: 0x5a5140, white: 0x595959, teal: 0x2c4a4c, hull: 0x3a4650, canvas: 0x57503f,
  glass: 0x1a2a36, ruin: 0x2a2c30, leaf: 0x2f4a36, leaf2: 0x3d5a34, moss: 0x35502c, water: 0x10303a, soil: 0x2c2620, copper: 0x4a3626, gold: 0x5a4a22,
} as const;
export { ALB };

export interface Theme {
  W: Mat; W2: Mat;          // windowed walls (primary, secondary)
  P: Mat; P2: Mat;          // plain walls
  R: Mat; M: Mat; D: Mat;   // roof, metal, dark metal
  S: Mat; G: Mat;           // stone / concrete, glass
  Wd: Mat; Lf: Mat; Lf2: Mat; Wa: Mat; So: Mat;
  win: number;              // window style index
}

const FAMILY: Record<VisualFamily, { wall: number; wall2: number; roof: number; win: number }> = {
  light: { wall: ALB.iron, wall2: ALB.concrete, roof: ALB.dark, win: 1 },
  energy: { wall: ALB.steel, wall2: ALB.slate, roof: ALB.dark, win: 2 },
  habitat: { wall: ALB.wallWarm, wall2: ALB.plaster, roof: ALB.slate, win: 0 },
  industry: { wall: ALB.brick, wall2: ALB.rust, roof: ALB.iron, win: 2 },
  science: { wall: ALB.wall, wall2: ALB.white, roof: ALB.slate, win: 6 },
  civic: { wall: ALB.sand, wall2: ALB.plaster, roof: ALB.slate, win: 0 },
  green: { wall: ALB.wood, wall2: ALB.moss, roof: ALB.leaf, win: 0 },
  transit: { wall: ALB.slate, wall2: ALB.steel, roof: ALB.dark, win: 2 },
  harbour: { wall: ALB.teal, wall2: ALB.hull, roof: ALB.slate, win: 2 },
  deco: { wall: ALB.concrete, wall2: ALB.sand, roof: ALB.slate, win: 0 },
  mega: { wall: 0x464658, wall2: 0x3a3c4c, roof: ALB.dark, win: 7 },
};
/** Window style of each Baustil (0 keeps the family's own). */
const STYLE_WIN = [-1, 3, 1, 4, 5] as const;

export function makeTheme(family: VisualFamily, style: number, tone: number): Theme {
  const f = FAMILY[family];
  const win = style > 0 && style < STYLE_WIN.length ? STYLE_WIN[style]! : f.win;
  const k = 0.92 + tone * 0.16;
  // each Baustil also shifts the wall colour a little so that a restyled district reads at a glance
  const hue = [0xffffff, 0xfff0e0, 0xe8eeff, 0xe6f4e2, 0xfff6d8][style] ?? 0xffffff;
  const tint = (c: number): number => {
    const r = Math.round(((c >> 16) & 255) * (((hue >> 16) & 255) / 255) * k), g = Math.round(((c >> 8) & 255) * (((hue >> 8) & 255) / 255) * k), b = Math.round((c & 255) * ((hue & 255) / 255) * k);
    return (Math.min(255, r) << 16) | (Math.min(255, g) << 8) | Math.min(255, b);
  };
  return {
    W: mat(tint(f.wall), MODE.wall, win), W2: mat(tint(f.wall2), MODE.wall, win),
    P: mat(tint(f.wall)), P2: mat(tint(f.wall2)),
    R: mat(f.roof, MODE.roof), M: mat(ALB.steel), D: mat(ALB.dark),
    S: mat(ALB.concrete), G: mat(lin(C.warmWhite), MODE.glass, 26),
    Wd: mat(ALB.wood), Lf: mat(ALB.leaf, MODE.leaf), Lf2: mat(ALB.leaf2, MODE.leaf), Wa: mat(ALB.water, MODE.water, 20), So: mat(ALB.soil),
    win,
  };
}

/** Emissive in a fixed display colour; strength 1 = a lit window. */
export function E(hex: number, strength = 1.5, anim: number = ANIM.steady): Mat { return mat(lin(hex), MODE.emit, Math.min(255, Math.round(strength * 32)), anim); }
/** Emissive in the object's accent colour (district or city accent); `white` 0..1 desaturates towards white. */
export function A(strength = 1.6, anim: number = ANIM.steady, white = 0): Mat { return mat(mixHex(0x000000, 0xffffff, white), MODE.accent, Math.min(255, Math.round(strength * 32)), anim); }
/** Glass with an inner glow in the given display colour. */
export function GL(hex: number, strength = 0.8): Mat { return mat(lin(hex), MODE.glass, Math.min(255, Math.round(strength * 32))); }
export function P(hex: number): Mat { return mat(hex); }
export function WALL(hex: number, win: number): Mat { return mat(hex, MODE.wall, win); }

export interface KitParams {
  w: number; d: number; h: number;      // footprint in cells and target height in world units
  level: number; style: number; seed: number; family: VisualFamily; lod: 0 | 1; budget: number;
  /** Free parameter of a blueprint (number of steles in the Garten der Namen, design stage of a megaproject …). */
  count?: number;
  /** Base wall colour override (ruins take the district's ruin colour). */
  tint?: number;
}

export class Kit extends MeshBuilder {
  /** Usable footprint (a margin keeps neighbours apart) and full footprint. */
  readonly w: number; readonly d: number; readonly fw: number; readonly fd: number;
  readonly h: number; readonly lv: number; readonly style: number; readonly count: number; readonly tint: number;
  readonly t: Theme;
  private s: number;
  private s2: number;
  private readonly seed: number;

  constructor(p: KitParams) {
    super(p.lod, p.budget);
    this.fw = p.w; this.fd = p.d;
    const margin = Math.min(0.12, Math.min(p.w, p.d) * 0.1);
    this.w = p.w - margin * 2; this.d = p.d - margin * 2;
    this.h = p.h; this.lv = p.level; this.style = p.style; this.count = p.count ?? 0; this.tint = p.tint ?? 0;
    this.seed = p.seed;
    this.s = (p.seed * 2654435761) >>> 0 || 1;
    this.s2 = (p.seed * 40503 + 977) >>> 0 || 7;
    this.t = makeTheme(p.family, p.style, this.r());
  }

  // ---- seeded variation
  r(): number { let s = this.s; s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; this.s = s || 1; return s / 4294967296; }
  rr(a: number, b: number): number { return a + this.r() * (b - a); }
  /** Detail stream: used inside LOD0-only parts, so that the massing stream `r()` gives the same values at both LODs. */
  dr(): number { let s = this.s2; s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; this.s2 = s || 1; return s / 4294967296; }
  drr(a: number, b: number): number { return a + this.dr() * (b - a); }
  /** Stable 0..1 hash of a position (ruin damage must not depend on call order or LOD). */
  hash(x: number, z: number, i: number): number {
    let h = (Math.round(x * 64) * 374761393 + Math.round(z * 64) * 668265263 + i * 2246822519 + this.seed * 3266489917) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  ri(n: number): number { return Math.min(n - 1, Math.floor(this.r() * n)); }
  /** -1 or +1. */
  sgn(): number { return this.r() < 0.5 ? -1 : 1; }

  // ---- roofs (the Baustil decides the form)
  /** Main roof over a block whose top is at y. Returns the height it adds. Forms: flat, shed, gable-fin, moss-terrace, crown. */
  roof(x: number, y: number, z: number, sx: number, sz: number, form = this.style): number {
    const t = this.t;
    if (form === 1) {                                    // sawtooth sheds, glazed on the steep side
      const n = Math.max(1, Math.round(sx / 0.95)), px = sx / n, hh = Math.min(0.42, px * 0.5);
      for (let i = 0; i < n; i++) this.shed(x - sx / 2 + px * (i + 0.5), y, z, px, sz, hh, { ...t.R, c: t.R.c }, 1);
      this.dt(() => { for (let i = 0; i < n; i++) this.quad([x - sx / 2 + px * (i + 1) + 0.005, y + 0.04, z + sz / 2 - 0.06], [x - sx / 2 + px * (i + 1) + 0.005, y + 0.04, z - sz / 2 + 0.06], [x - sx / 2 + px * (i + 1) + 0.005, y + hh - 0.05, z - sz / 2 + 0.06], [x - sx / 2 + px * (i + 1) + 0.005, y + hh - 0.05, z + sz / 2 - 0.06], GL(C.warmWhite, 0.9)); });
      return hh;
    }
    if (form === 2) {                                    // gable with a ridge fin
      const along = sx >= sz ? 'x' : 'z', hh = Math.min(0.7, Math.min(sx, sz) * 0.38);
      this.gable(x, y, z, sx + 0.08, sz + 0.08, hh, t.R, along);
      this.dt(() => { if (along === 'x') this.box(x, y + hh - 0.02, z, sx * 0.8, 0.16, 0.05, t.D); else this.box(x, y + hh - 0.02, z, 0.05, 0.16, sz * 0.8, t.D); });
      return hh + 0.14;
    }
    if (form === 3) {                                    // moss terrace
      this.box(x, y, z, sx, 0.1, sz, t.Lf);
      this.box(x + sx * 0.12, y + 0.1, z - sz * 0.1, sx * 0.6, 0.14, sz * 0.62, t.Lf2);
      this.dt(() => { this.bush(x - sx * 0.3, y + 0.1, z + sz * 0.28, 0.16); this.bush(x + sx * 0.3, y + 0.24, z - sz * 0.2, 0.13); });
      return 0.24;
    }
    if (form === 4) {                                    // crown: stepped cap with an accent band
      this.box(x, y, z, sx * 0.86, 0.12, sz * 0.86, t.P2);
      this.box(x, y + 0.12, z, sx * 0.9, 0.05, sz * 0.9, A(1.3));
      this.box(x, y + 0.17, z, sx * 0.6, 0.16, sz * 0.6, t.R);
      return 0.33;
    }
    this.dt(() => {                                       // flat with a parapet
      const p = 0.07, ph = 0.1;
      this.box(x, y, z + sz / 2 - p / 2, sx, ph, p, t.P2); this.box(x, y, z - sz / 2 + p / 2, sx, ph, p, t.P2);
      this.box(x + sx / 2 - p / 2, y, z, p, ph, sz - p * 2, t.P2); this.box(x - sx / 2 + p / 2, y, z, p, ph, sz - p * 2, t.P2);
    });
    return 0.1;
  }

  // ---- light signatures
  /** Level-3 crown light in the accent colour (GAME_DESIGN 8.0). */
  crown(x: number, y: number, z: number, r: number): void {
    this.cyl(x, y, z, r, r * 0.45, A(2.2, ANIM.pulse), 6, r * 0.7);
    this.glow(x, y + r * 0.3, z, 1.1 + r * 2.2, -1, 1);
  }
  /** Light strip between two points. */
  strip(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, m: Mat, t = 0.05): void { this.beam(x0, y0, z0, x1, y1, z1, t, m); }
  /** A lamp head: small emissive box and a glow sprite. */
  bulb(x: number, y: number, z: number, s: number, m: Mat = A(2.4), glow = 0.9, prio = 0, color = -1): void {
    this.box(x, y, z, s, s, s, m);
    this.glow(x, y + s / 2, z, glow, color, prio);
  }
  /** Lens / searchlight head looking along +z. */
  lens(x: number, y: number, z: number, r: number, m: Mat): void {
    this.box(x, y - r, z - r * 0.6, r * 1.6, r * 2, r * 1.2, this.t.D);
    this.quad([x - r * 0.7, y - r * 0.7, z + 0.01], [x + r * 0.7, y - r * 0.7, z + 0.01], [x + r * 0.7, y + r * 0.7, z + 0.01], [x - r * 0.7, y + r * 0.7, z + 0.01], m);
  }

  // ---- equipment
  tank(x: number, y: number, z: number, r: number, h: number, m: Mat = this.t.M): void {
    this.cyl(x, y, z, r, h, m, 8);
    this.dt(() => this.dome(x, y + h, z, r, r * 0.35, m, 8, 2));
  }
  vent(x: number, y: number, z: number, s = 0.22): void { this.dt(() => { this.box(x, y, z, s, s * 0.7, s, this.t.M); this.box(x, y + s * 0.7, z, s * 1.25, s * 0.2, s * 1.25, this.t.D); }); }
  /** Dish antenna on a short mast, tilted towards angle a. */
  dish(x: number, y: number, z: number, r: number, a = 0.6): void {
    this.box(x, y, z, r * 0.25, r * 0.9, r * 0.25, this.t.D);
    this.push(); this.move(x, y + r * 0.9, z); this.turn(a); this.tiltX(0.7);
    this.cyl(0, 0, 0, r * 0.2, r * 0.45, this.t.M, 8, r);
    this.pop();
  }
  antenna(x: number, y: number, z: number, h: number, tip: Mat | null = E(C.red, 2, ANIM.blink)): void {
    this.box(x, y, z, 0.05, h, 0.05, this.t.D);
    if (tip) this.dt(() => { this.box(x, y + h, z, 0.09, 0.09, 0.09, tip); });
  }
  chimney(x: number, y: number, z: number, r: number, h: number, glow: Mat | null = null): void {
    this.cyl(x, y, z, r, h, this.t.P2, 7, r * 0.78);
    this.dt(() => this.cyl(x, y + h, z, r * 0.9, 0.08, this.t.D, 7, r * 0.9));
    if (glow) { this.disc(x, y + h + 0.085, z, r * 0.6, glow, 6); this.glow(x, y + h + 0.2, z, 0.9, glow.c, 0); }
  }
  /** Tower crane with a heron neck: mast height h, jib reach towards angle a. */
  crane(x: number, y: number, z: number, h: number, reach: number, a = 0, m: Mat = this.t.M): void {
    this.box(x, y, z, 0.14, h, 0.14, m);
    this.push(); this.move(x, y + h, z); this.turn(a);
    this.beam(-reach * 0.3, 0.05, 0, reach, 0.3, 0, 0.09, m);
    this.dt(() => {
      this.beam(0, 0.45, 0, reach * 0.8, 0.3, 0, 0.03, this.t.D); this.beam(0, 0.45, 0, -reach * 0.3, 0.05, 0, 0.03, this.t.D);
      this.box(0, 0, 0, 0.1, 0.45, 0.1, m); this.box(-reach * 0.3, -0.12, 0, 0.2, 0.18, 0.16, this.t.D);
      this.beam(reach * 0.9, 0.28, 0, reach * 0.9, -h * 0.45, 0, 0.02, this.t.D);
    });
    this.pop();
  }
  /** Pipe run through a list of points. */
  pipes(pts: readonly (readonly [number, number, number])[], t: number, m: Mat = this.t.M): void {
    for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i]!, b = pts[i + 1]!; this.beam(a[0], a[1], a[2], b[0], b[1], b[2], t, m); }
  }
  /** Balcony slabs on the +z face of a block: n rows starting at y0 with pitch dy. */
  balconies(x: number, y0: number, z: number, sx: number, n: number, dy: number, m: Mat = this.t.P2): void {
    this.dt(() => { for (let i = 0; i < n; i++) { this.box(x, y0 + i * dy, z + 0.07, sx, 0.04, 0.14, m); this.box(x, y0 + i * dy + 0.04, z + 0.13, sx, 0.1, 0.02, this.t.D); } });
  }
  /** Vertical fins along the +z face. */
  fins(x: number, y: number, z: number, sx: number, h: number, n: number, m: Mat = this.t.D): void {
    this.dt(() => { for (let i = 0; i < n; i++) this.box(x - sx / 2 + (sx * (i + 0.5)) / n, y, z + 0.04, 0.04, h, 0.1, m); });
  }
  /** A row of n columns along x. */
  columns(x: number, y: number, z: number, sx: number, h: number, n: number, r = 0.07, m: Mat = this.t.S): void {
    for (let i = 0; i < n; i++) { const cx = n === 1 ? x : x - sx / 2 + (sx * i) / (n - 1); if (this.lod === 0) this.cyl(cx, y, z, r, h, m, 6); else this.box(cx, y, z, r * 1.8, h, r * 1.8, m, false); }
  }
  /** Arcade: columns carrying a lintel. */
  arcade(x: number, y: number, z: number, sx: number, h: number, n: number, depth = 0.3, m: Mat = this.t.S): void {
    this.columns(x, y, z, sx - 0.14, h, n, 0.06, m);
    this.box(x, y + h, z, sx, 0.12, depth, m);
  }
  sign(x: number, y: number, z: number, sx: number, sy: number, m: Mat): void {
    this.dt(() => this.panel([x - sx / 2, y, z], [x + sx / 2, y, z], [x + sx / 2, y + sy, z], [x - sx / 2, y + sy, z], m));
  }
  /** Banner on a pole (accent colour unless given). */
  banner(x: number, y: number, z: number, h: number, m: Mat = A(0.9)): void {
    this.box(x, y, z, 0.04, h, 0.04, this.t.D, false);
    this.panel([x + 0.03, y + h * 0.45, z], [x + 0.3, y + h * 0.45, z], [x + 0.3, y + h * 0.98, z], [x + 0.03, y + h * 0.98, z], m);
  }
  /** Tilted solar panel facing angle a. */
  solar(x: number, y: number, z: number, sx: number, sz: number, tilt = 0.5, a = 0): void {
    this.push(); this.move(x, y, z); this.turn(a); this.tiltX(-tilt);
    this.box(0, 0, 0, sx, 0.04, sz, mat(0x10182c, MODE.glass, 0));
    this.pop();
  }
  container(x: number, y: number, z: number, sx: number, sz: number, hex: number): void { this.box(x, y, z, sx, 0.26, sz, mat(hex)); }

  // ---- green
  bush(x: number, y: number, z: number, r: number, m: Mat = this.t.Lf): void {
    if (this.lod === 1) return;
    this.pyramid(x, y, z, r * 2, r * 2, r * 1.5, m, 0.35);
  }
  /** Low-poly tree: kind 0 round, 1 conifer, 2 broad. */
  tree(x: number, y: number, z: number, h: number, kind = 0, m: Mat = this.t.Lf): void {
    this.box(x, y, z, h * 0.07, h * 0.42, h * 0.07, this.t.Wd, false);
    if (kind === 1) { this.pyramid(x, y + h * 0.25, z, h * 0.46, h * 0.46, h * 0.75, m); return; }
    const r = h * (kind === 2 ? 0.36 : 0.27);
    this.pyramid(x, y + h * 0.36, z, r * 1.5, r * 1.5, h * 0.3, m, 1.3);
    this.pyramid(x, y + h * 0.66, z, r * 1.95, r * 1.95, h * 0.34, { ...m, c: shade(m.c, 1.15) }, 0.25);
  }
  planter(x: number, y: number, z: number, s = 0.22): void {
    this.dt(() => { this.box(x, y, z, s, s * 0.6, s, this.t.So); this.bush(x, y + s * 0.6, z, s * 0.55); });
  }
  /** Climbing overgrowth patch on a block (ruin modifier). */
  overgrowth(x: number, y: number, z: number, sx: number, sz: number): void {
    this.box(x, y, z, sx, 0.07, sz, this.t.Lf2);
    this.dt(() => { this.bush(x + sx * 0.2, y + 0.07, z - sz * 0.15, Math.min(sx, sz) * 0.22); });
  }

  // ---- street furniture
  /** Street lamp. Forms follow the Baustil of the district: 0 cast-iron lantern, 1 work-yard floodlight, 2 fin mast, 3 hanging moss lantern, 4 crown globe. */
  lamp(x: number, y: number, z: number, h: number, form = 0, m: Mat = A(2.6)): void {
    const t = this.t;
    this.lampScaled(() => {
      if (form === 1) {
        this.box(x, y, z, 0.06, h, 0.06, t.D, false);
        this.box(x + 0.12, y + h - 0.04, z, 0.3, 0.05, 0.1, t.D); this.box(x + 0.2, y + h - 0.09, z, 0.14, 0.05, 0.1, m);
      } else if (form === 2) {
        this.box(x, y, z, 0.05, h, 0.12, t.M, false); this.box(x, y + h * 0.72, z, 0.07, h * 0.26, 0.05, m);
      } else if (form === 3) {
        this.box(x, y, z, 0.05, h, 0.05, t.Wd, false); this.beam(x, y + h, z, x + 0.22, y + h, z, 0.04, t.Wd);
        this.box(x + 0.2, y + h - 0.2, z, 0.11, 0.14, 0.11, m);
      } else if (form === 4) {
        this.cyl(x, y, z, 0.035, h, t.D, 5); this.ball(x, y + h + 0.07, z, 0.09, m, 6);
      } else {
        this.box(x, y, z, 0.05, h, 0.05, t.D, false); this.box(x, y + h, z, 0.13, 0.15, 0.13, m); this.pyramid(x, y + h + 0.15, z, 0.18, 0.18, 0.07, t.D);
      }
      this.glow(x + (form === 1 || form === 3 ? 0.2 : 0), y + h + (form === 3 ? -0.14 : 0.08), z, 1.25, -1, 0);
    });
  }
  /** Fire bowl / brazier with a flickering flame. */
  fireBowl(x: number, y: number, z: number, s = 0.3, color: number = C.ember): void {
    this.cyl(x, y, z, s * 0.18, s * 0.9, this.t.D, 5, s * 0.1);
    this.cyl(x, y + s * 0.9, z, s * 0.3, s * 0.3, this.t.D, 6, s * 0.55);
    this.pyramid(x, y + s * 1.2, z, s * 0.7, s * 0.7, s * 0.8, E(color, 2.6, ANIM.flicker));
    this.glow(x, y + s * 1.5, z, 1.5, lin(color), 0);
  }

  /** A string of small lights between two points, sagging in the middle (garlands, lantern chains). */
  garland(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, m: Mat = E(C.amber, 1.8, ANIM.twinkle), sag = 0.12): void {
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 - sag * Math.hypot(x1 - x0, z1 - z0), mz = (z0 + z1) / 2;
    this.beam(x0, y0, z0, mx, my, mz, 0.035, m); this.beam(mx, my, mz, x1, y1, z1, 0.035, m);
  }
  /** Scaffold around a block: corner poles, two belts and a cyan work light (construction, restoration, salvage). */
  scaffold(sx: number, sz: number, h: number): void {
    const m = mat(ALB.wood), hx = sx / 2, hz = sz / 2;
    for (const [px, pz] of [[hx, hz], [-hx, hz], [hx, -hz], [-hx, -hz]] as const) this.box(px, 0, pz, 0.06, h, 0.06, m, false);
    this.dt(() => {
      for (const y of [h * 0.48, h * 0.96]) {
        this.beam(-hx, y, hz, hx, y, hz, 0.045, m); this.beam(-hx, y, -hz, hx, y, -hz, 0.045, m);
        this.beam(hx, y, -hz, hx, y, hz, 0.045, m); this.beam(-hx, y, -hz, -hx, y, hz, 0.045, m);
      }
      this.beam(-hx, 0, hz, hx, h * 0.48, hz, 0.03, m); this.beam(hx, h * 0.48, -hz, -hx, h * 0.96, -hz, 0.03, m);
      this.box(hx, h, hz, 0.1, 0.1, 0.1, E(C.cyan, 2.2, ANIM.blink));
    });
    this.glow(hx, h + 0.05, hz, 0.8, lin(C.cyan), 0);
  }

  // ---- ruins
  /**
   * A block that can be damaged: dmg 0 = intact box, 1 = ruin (broken into uneven columns, a gap, a slight lean).
   * Intermediate values restore it piece by piece (landmark restoration stages).
   */
  rbox(x: number, y: number, z: number, sx: number, sy: number, sz: number, m: Mat, dmg: number): void {
    if (dmg <= 0.01) { this.box(x, y, z, sx, sy, sz, m); return; }
    const n = this.lod === 0 && (sx > 1.6 || sz > 1.6) ? 3 : 2;
    const alongX = sx >= sz, len = alongX ? sx : sz, piece = len / n;
    const dark = { ...m, c: shade(m.c, 1 - dmg * 0.25) };
    for (let i = 0; i < n; i++) {
      const cut = dmg * (0.15 + this.hash(x, z, i) * 0.6);
      const hh = sy * (1 - cut);
      const o = -len / 2 + piece * (i + 0.5);
      if (dmg > 0.7 && n === 3 && i === 1 && this.hash(x, z, 9) < 0.5) { this.box(alongX ? x + o : x, y, alongX ? z : z + o, alongX ? piece : sx, sy * 0.18, alongX ? sz : piece, dark); continue; }
      this.box(alongX ? x + o : x, y, alongX ? z : z + o, alongX ? piece : sx, hh, alongX ? sz : piece, dark);
    }
  }
  /** Scattered debris around (x, z) within (sx, sz). */
  rubble(x: number, y: number, z: number, sx: number, sz: number, n: number, m: Mat = mat(ALB.ruin)): void {
    this.dt(() => {
      for (let i = 0; i < n; i++) {
        const s = this.drr(0.1, 0.26);
        this.push(); this.move(x + this.drr(-sx / 2, sx / 2), y, z + this.drr(-sz / 2, sz / 2)); this.turn(this.dr() * 3); this.tiltX(this.drr(-0.5, 0.5));
        this.box(0, -s * 0.2, 0, s * this.drr(1, 1.6), s, s, { ...m, c: shade(m.c, this.drr(0.8, 1.15)) });
        this.pop();
      }
    });
  }
  /** Bracing of a preserved ruin: diagonal props against a face and a small plaque with a light. */
  brace(sx: number, sz: number, h: number): void {
    this.dt(() => {
      const m = mat(ALB.wood);
      this.beam(-sx / 2 + 0.06, 0, sz / 2 + 0.14, -sx / 2 + 0.1, h * 0.55, sz / 2, 0.05, m);
      this.beam(sx / 2 - 0.06, 0, sz / 2 + 0.14, sx / 2 - 0.1, h * 0.55, sz / 2, 0.05, m);
      this.box(0, 0, sz / 2 + 0.08, 0.26, 0.3, 0.05, this.t.D);                               // the plaque with the ruin note
      this.quad([-0.1, 0.12, sz / 2 + 0.11], [0.1, 0.12, sz / 2 + 0.11], [0.1, 0.26, sz / 2 + 0.11], [-0.1, 0.26, sz / 2 + 0.11], E(C.warmWhite, 1.2));
    });
    this.glow(0, 0.45, sz / 2 + 0.2, 0.9, lin(C.warmWhite), 0);
  }
}

export { mat, lin, shade, mixHex, MODE, ANIM };
export type { Mat };
