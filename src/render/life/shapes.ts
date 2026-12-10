// Low-poly shapes of the life layer as plain typed arrays (pure, node-testable). Every agent mesh is one instanced
// geometry: position, normal and aPart = (part, shape, anim group / glow corner x, anim sign / glow corner y).
// Parts: 0 body · 1 lamp (emissive) · 2 glow billboard corner · 3 accent colour · 4 head / skin · 5 dark (rotors,
// wheels) · 6 pennant (only with flag 2) · 7 fur. Shape -1 = always drawn; otherwise only for instances of that shape.

export const PART_BODY = 0, PART_LAMP = 1, PART_GLOW = 2, PART_ACCENT = 3, PART_HEAD = 4, PART_DARK = 5, PART_PENNANT = 6, PART_FUR = 7;
/** Anim groups (aPart.z of solid parts): 1 leg swing, 2 tail, 4 flame flicker, 5 flag wave. */
export const ANIM_LEG = 1, ANIM_TAIL = 2, ANIM_FLAME = 4, ANIM_FLAG = 5;

export const SHAPE_ROVER = 0, SHAPE_BOAT = 1, SHAPE_CART = 2;
export const SHAPE_FOX = 0, SHAPE_TORCH = 1, SHAPE_BANNER = 2;

export interface ShapeData { position: Float32Array; normal: Float32Array; part: Float32Array; triangles: number }

class Builder {
  private p: number[] = [];
  private n: number[] = [];
  private a: number[] = [];
  shape = -1;

  private vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, part: number, g: number, s: number): void {
    this.p.push(x, y, z);
    this.n.push(nx, ny, nz);
    this.a.push(part, this.shape, g, s);
  }
  tri(v: readonly number[][], part: number, anim: readonly (readonly [number, number])[] | null = null): void {
    const [a, b, c] = v;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    for (let i = 0; i < 3; i++) this.vert(v[i][0], v[i][1], v[i][2], nx, ny, nz, part, anim ? anim[i][0] : 0, anim ? anim[i][1] : 0);
  }
  quad(a: number[], b: number[], c: number[], d: number[], part: number, anim: readonly (readonly [number, number])[] | null = null): void {
    this.tri([a, b, c], part, anim ? [anim[0], anim[1], anim[2]] : null);
    this.tri([a, c, d], part, anim ? [anim[0], anim[2], anim[3]] : null);
  }
  /** Axis-aligned box from its base centre. `animBottom` tags the four bottom corners (legs) or all corners. */
  box(cx: number, y0: number, cz: number, w: number, h: number, d: number, part: number, animBottom: [number, number] | null = null, animAll: [number, number] | null = null): void {
    const x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2, y1 = y0 + h;
    const b = animBottom ?? [0, 0];
    const t = animAll ?? [0, 0];
    const lo: [number, number] = animAll ? t : b, hi: [number, number] = animAll ? t : [0, 0];
    const A = (y: number): [number, number] => (y === y0 ? lo : hi);
    const f = (q: number[][]): void => this.quad(q[0], q[1], q[2], q[3], part, [A(q[0][1]), A(q[1][1]), A(q[2][1]), A(q[3][1])]);
    f([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]);
    f([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]]);
    f([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]]);
    f([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]]);
    f([[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]]);
    if (y0 > 0.001) f([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]);
  }
  /** Tapered n-sided prism (closed top). */
  prism(cx: number, cz: number, y0: number, y1: number, r0: number, r1: number, sides: number, part: number): void {
    for (let i = 0; i < sides; i++) {
      const a0 = (i / sides) * Math.PI * 2, a1 = ((i + 1) / sides) * Math.PI * 2;
      const p = (a: number, r: number, y: number): number[] => [cx + Math.sin(a) * r, y, cz + Math.cos(a) * r];
      this.quad(p(a0, r0, y0), p(a1, r0, y0), p(a1, r1, y1), p(a0, r1, y1), part);
      this.tri([[cx, y1, cz], p(a0, r1, y1), p(a1, r1, y1)], part);
    }
  }
  /** Octahedron, optionally squashed in y. */
  octa(cx: number, cy: number, cz: number, r: number, part: number, sy = 1, anim: [number, number] | null = null): void {
    const top = [cx, cy + r * sy, cz], bot = [cx, cy - r * sy, cz];
    const ring = [[cx + r, cy, cz], [cx, cy, cz + r], [cx - r, cy, cz], [cx, cy, cz - r]];
    const an = anim ? [anim, anim, anim] as const : null;
    for (let i = 0; i < 4; i++) {
      const a = ring[i], b = ring[(i + 1) % 4];
      this.tri([top, b, a], part, an);
      this.tri([bot, a, b], part, an);
    }
  }
  /** A flat disc facing up. */
  disc(cx: number, y: number, cz: number, r: number, sides: number, part: number): void {
    for (let i = 0; i < sides; i++) {
      const a0 = (i / sides) * Math.PI * 2, a1 = ((i + 1) / sides) * Math.PI * 2;
      this.tri([[cx, y, cz], [cx + Math.sin(a0) * r, y, cz + Math.cos(a0) * r], [cx + Math.sin(a1) * r, y, cz + Math.cos(a1) * r]], part);
    }
  }
  /** A camera-facing glow: four corners around a local centre; normal.x = radius in local units, normal.y = minimum radius in pixels. */
  glow(cx: number, cy: number, cz: number, radius: number, minPx: number): void {
    const c: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
    for (const [qx, qy] of c) {
      this.p.push(cx, cy, cz);
      this.n.push(radius, minPx, 0);
      this.a.push(PART_GLOW, this.shape, qx, qy);
    }
  }
  /** Double-sided flat quad (flags, pennants). */
  sheet(a: number[], b: number[], c: number[], d: number[], part: number, anim: readonly (readonly [number, number])[] | null = null): void {
    this.quad(a, b, c, d, part, anim);
    const r = anim ? [anim[0], anim[3], anim[2], anim[1]] : null;
    this.quad(a, d, c, b, part, r);
  }
  done(): ShapeData {
    return { position: new Float32Array(this.p), normal: new Float32Array(this.n), part: new Float32Array(this.a), triangles: this.p.length / 9 };
  }
}

/** A citizen: about half a unit tall (readable from the default zoom), coat, head, a lantern in the right hand. */
export function citizenShape(): ShapeData {
  const b = new Builder();
  b.prism(0, 0, 0, 0.17, 0.05, 0.075, 5, PART_DARK);
  b.prism(0, 0, 0.17, 0.37, 0.088, 0.062, 6, PART_BODY);
  b.octa(0, 0.44, 0, 0.058, PART_HEAD, 1.15);
  b.box(0.1, 0.2, 0.05, 0.012, 0.08, 0.012, PART_DARK);
  b.box(0.1, 0.24, 0.05, 0.045, 0.05, 0.045, PART_LAMP);
  b.glow(0.1, 0.265, 0.05, 0.34, 2.4);
  return b.done();
}

/** A salvage drone: squashed body, four rotors, an accent stripe, a belly lamp and an optional pennant. */
export function droneShape(): ShapeData {
  const b = new Builder();
  b.octa(0, 0, 0, 0.17, PART_BODY, 0.45);
  for (const [x, z] of [[0.22, 0.22], [-0.22, 0.22], [0.22, -0.22], [-0.22, -0.22]]) {
    b.box(x / 2, -0.012, z / 2, Math.abs(x) * 1.0 + 0.02, 0.024, 0.03, PART_DARK);
    b.disc(x, 0.03, z, 0.1, 6, PART_DARK);
  }
  b.box(0, 0.05, 0, 0.06, 0.03, 0.22, PART_ACCENT);
  b.box(0, -0.1, 0, 0.05, 0.03, 0.05, PART_LAMP);
  b.glow(0, -0.1, 0, 0.75, 2.0);
  // pennant on a short mast behind
  b.box(0, 0.02, -0.17, 0.012, 0.3, 0.012, PART_PENNANT);
  b.sheet([0, 0.32, -0.17], [0, 0.32, -0.47], [0, 0.26, -0.47], [0, 0.2, -0.17], PART_PENNANT, [[ANIM_FLAG, 0], [ANIM_FLAG, 1], [ANIM_FLAG, 1], [ANIM_FLAG, 0]]);
  return b.done();
}

/** One maglev car, 1.7 long along +z (its heading), standing on the rail. */
export function trainShape(): ShapeData {
  const b = new Builder();
  b.box(0, 0.06, 0, 0.5, 0.36, 1.56, PART_BODY);
  b.box(0, 0.42, 0, 0.36, 0.06, 1.3, PART_ACCENT);
  b.box(0, 0.22, 0, 0.52, 0.08, 1.36, PART_LAMP);
  b.box(0, 0, 0, 0.3, 0.06, 1.4, PART_DARK);
  b.glow(0, 0.2, 0.8, 0.55, 2.0);
  b.glow(0, 0.2, -0.8, 0.4, 1.4);
  return b.done();
}

/** Convoy rover, boat and scrap cart in one geometry (shape per instance). */
export function convoyShape(): ShapeData {
  const b = new Builder();
  b.shape = SHAPE_ROVER;
  b.box(0, 0.1, -0.06, 0.48, 0.24, 0.66, PART_BODY);
  b.box(0, 0.34, 0.16, 0.42, 0.2, 0.26, PART_ACCENT);
  for (const [x, z] of [[0.24, 0.22], [-0.24, 0.22], [0.24, -0.26], [-0.24, -0.26]]) b.box(x, 0, z, 0.08, 0.16, 0.16, PART_DARK);
  b.box(0, 0.54, 0.2, 0.3, 0.04, 0.05, PART_LAMP);
  b.box(0, 0.34, -0.3, 0.5, 0.1, 0.12, PART_DARK);
  b.glow(0.16, 0.22, 0.3, 0.45, 1.8);
  b.glow(-0.16, 0.22, 0.3, 0.45, 1.8);
  b.shape = SHAPE_BOAT;
  b.prism(0, 0, -0.02, 0.16, 0.2, 0.28, 6, PART_BODY);
  b.box(0, 0.16, -0.04, 0.24, 0.18, 0.3, PART_ACCENT);
  b.box(0, 0.16, 0.12, 0.016, 0.5, 0.016, PART_DARK);
  b.box(0, 0.64, 0.12, 0.05, 0.05, 0.05, PART_LAMP);
  b.glow(0, 0.66, 0.12, 0.6, 2.0);
  b.shape = SHAPE_CART;
  b.box(0, 0.08, 0, 0.28, 0.14, 0.36, PART_BODY);
  b.octa(0, 0.25, 0, 0.13, PART_DARK, 0.6);
  for (const x of [0.16, -0.16]) b.box(x, 0, 0.02, 0.04, 0.14, 0.14, PART_DARK);
  b.box(0, 0.16, -0.26, 0.2, 0.02, 0.18, PART_DARK);
  b.box(0.12, 0.22, 0.16, 0.012, 0.18, 0.012, PART_DARK);
  b.sheet([0.12, 0.4, 0.16], [0.12, 0.4, 0.38], [0.12, 0.33, 0.38], [0.12, 0.3, 0.16], PART_PENNANT, [[ANIM_FLAG, 0], [ANIM_FLAG, 1], [ANIM_FLAG, 1], [ANIM_FLAG, 0]]);
  b.box(0, 0.2, 0.2, 0.03, 0.03, 0.03, PART_LAMP);
  b.glow(0, 0.22, 0.2, 0.3, 1.2);
  return b.done();
}

/** Set-piece props: the fox, a torch of the torch lane, the map banner at the post. */
export function propShape(): ShapeData {
  const b = new Builder();
  b.shape = SHAPE_FOX;
  b.box(0, 0.11, 0, 0.12, 0.11, 0.34, PART_FUR);
  b.box(0, 0.16, 0.2, 0.1, 0.09, 0.1, PART_FUR);
  b.box(0, 0.15, 0.27, 0.05, 0.04, 0.07, PART_FUR);
  b.box(0.03, 0.25, 0.19, 0.025, 0.05, 0.02, PART_FUR);
  b.box(-0.03, 0.25, 0.19, 0.025, 0.05, 0.02, PART_FUR);
  b.box(0, 0.14, -0.27, 0.07, 0.07, 0.2, PART_FUR, null, [ANIM_TAIL, 1]);
  b.box(0, 0.15, -0.39, 0.06, 0.06, 0.06, PART_HEAD, null, [ANIM_TAIL, 1]);
  for (const [x, z, s] of [[0.04, 0.12, 1], [-0.04, 0.12, -1], [0.04, -0.12, -1], [-0.04, -0.12, 1]] as const) b.box(x, 0, z, 0.03, 0.12, 0.03, PART_DARK, [ANIM_LEG, s]);
  b.shape = SHAPE_TORCH;
  b.box(0, 0, 0, 0.035, 0.85, 0.035, PART_DARK);
  b.prism(0, 0, 0.82, 0.88, 0.04, 0.06, 5, PART_DARK);
  b.octa(0, 0.95, 0, 0.06, PART_LAMP, 1.5, [ANIM_FLAME, 1]);
  b.glow(0, 0.96, 0, 1.0, 3.0);
  b.shape = SHAPE_BANNER;
  b.box(0, 0, 0, 0.04, 1.6, 0.04, PART_DARK);
  b.box(0, 1.6, 0, 0.07, 0.07, 0.07, PART_LAMP);
  b.glow(0, 1.63, 0, 0.5, 2.0);
  b.sheet([0.02, 1.5, 0], [0.62, 1.5, 0], [0.62, 0.9, 0], [0.02, 0.9, 0], PART_ACCENT, [[ANIM_FLAG, 0], [ANIM_FLAG, 1], [ANIM_FLAG, 1], [ANIM_FLAG, 0]]);
  return b.done();
}

/** Open cylinder along +y (0..1), radius 1, `seg` segments and 3 rings: position + aV (v along the beam). */
export function beamShape(seg = 12): { position: Float32Array; index: Uint16Array } {
  const p: number[] = [];
  const idx: number[] = [];
  const rings = [0, 0.35, 1];
  for (const y of rings) for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2; p.push(Math.sin(a), y, Math.cos(a)); }
  const row = seg + 1;
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < seg; i++) {
    const a = r * row + i, b = a + 1, c = a + row, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  return { position: new Float32Array(p), index: new Uint16Array(idx) };
}

/** Unit quad for sprites. */
export function quadShape(): { position: Float32Array; index: Uint16Array } {
  return { position: new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), index: new Uint16Array([0, 1, 2, 0, 2, 3]) };
}
