// Procedural textures of the world layer (no binary assets): a tileable noise texture shared by fog, water and sky, and
// the terrain detail array texture of the ground. Pixel generation is pure (typed arrays); only the wrappers touch three.
import * as THREE from 'three';

function mulberry(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Tileable value noise, `period` lattice cells across `size` pixels, smooth interpolation. Values 0..1. */
export function valueNoise(size: number, period: number, seed: number): Float32Array {
  const rnd = mulberry(seed);
  const lattice = new Float32Array(period * period);
  for (let i = 0; i < lattice.length; i++) lattice[i] = rnd();
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const fx = (x / size) * period, fy = (y / size) * period;
    const x0 = Math.floor(fx), y0 = Math.floor(fy);
    const tx = fx - x0, ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    const x1 = (x0 + 1) % period, y1 = (y0 + 1) % period;
    const a = lattice[y0 * period + x0]!, b = lattice[y0 * period + x1]!, c = lattice[y1 * period + x0]!, d = lattice[y1 * period + x1]!;
    out[y * size + x] = a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }
  return out;
}

export const NOISE_SIZE = 128;

/** RGBA noise: R soft blobs (period 4), G period 8, B fbm (8 + 16 + 32), A fine grain (period 32). */
export function noisePixels(): Uint8Array {
  const s = NOISE_SIZE;
  const n4 = valueNoise(s, 4, 11), n8 = valueNoise(s, 8, 23), n16 = valueNoise(s, 16, 37), n32 = valueNoise(s, 32, 53), n8b = valueNoise(s, 8, 71);
  const out = new Uint8Array(s * s * 4);
  for (let i = 0; i < s * s; i++) {
    out[i * 4] = Math.round(n4[i]! * 255);
    out[i * 4 + 1] = Math.round(n8[i]! * 255);
    out[i * 4 + 2] = Math.round(Math.min(1, n8b[i]! * 0.55 + n16[i]! * 0.3 + n32[i]! * 0.15) * 255);
    out[i * 4 + 3] = Math.round(n32[i]! * 255);
  }
  return out;
}

export const DETAIL_SIZE = 128;
export const DETAIL_LAYERS = 6;          // 0 void, 1 lot, 2 street, 3 water bed, 4 plaza, 5 rubble

/** Terrain detail as albedo modulation (128 = neutral). One repeat per cell. */
export function detailPixels(): Uint8Array {
  const s = DETAIL_SIZE;
  const out = new Uint8Array(s * s * 4 * DETAIL_LAYERS);
  const coarse = valueNoise(s, 4, 101), mid = valueNoise(s, 16, 103), fine = valueNoise(s, 64, 107), fine2 = valueNoise(s, 32, 109);
  const put = (layer: number, x: number, y: number, v: number, warm = 0): void => {
    const o = (layer * s * s + y * s + x) * 4;
    const c = Math.max(0, Math.min(255, Math.round(v * 128)));
    out[o] = Math.max(0, Math.min(255, Math.round(c * (1 + warm))));
    out[o + 1] = c;
    out[o + 2] = Math.max(0, Math.min(255, Math.round(c * (1 - warm))));
    out[o + 3] = 255;
  };
  const rnd = mulberry(977);
  // rubble: scattered blocks, painted into a height-ish buffer
  const blocks = new Float32Array(s * s);
  for (let n = 0; n < 46; n++) {
    const cx = rnd() * s, cy = rnd() * s, w = 3 + rnd() * 11, h = 2 + rnd() * 8, rot = rnd() * Math.PI, tone = 0.75 + rnd() * 0.75;
    const cs = Math.cos(rot), sn = Math.sin(rot);
    const r = Math.ceil(Math.max(w, h));
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const u = dx * cs + dy * sn, v = -dx * sn + dy * cs;
      if (Math.abs(u) > w / 2 || Math.abs(v) > h / 2) continue;
      const x = ((Math.round(cx + dx) % s) + s) % s, y = ((Math.round(cy + dy) % s) + s) % s;
      const edge = Math.min(w / 2 - Math.abs(u), h / 2 - Math.abs(v));
      blocks[y * s + x] = tone * (edge < 1 ? 0.7 : 1) * (0.92 + 0.16 * (v / h + 0.5));
    }
  }
  for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
    const i = y * s + x;
    const c = coarse[i]!, m = mid[i]!, f = fine[i]!, g = fine2[i]!;
    // 0 void: dead mottled ground
    put(0, x, y, 0.78 + c * 0.3 + m * 0.18 + (f - 0.5) * 0.14);
    // 1 lot: one concrete slab per cell with a recessed joint and a faint inner panel line
    const ex = Math.min(x, s - 1 - x), ey = Math.min(y, s - 1 - y), e = Math.min(ex, ey);
    let lot = 0.94 + (m - 0.5) * 0.16 + (f - 0.5) * 0.12 + (c - 0.5) * 0.1;
    if (e < 2) lot *= 0.62; else if (e < 4) lot *= 1.1;
    put(1, x, y, lot);
    // 2 street: asphalt, fine grain, slightly worn in the middle
    const wear = 1 - Math.abs(y / s - 0.5) * 0.12;
    put(2, x, y, (0.9 + (f - 0.5) * 0.3 + (g - 0.5) * 0.16 + (c - 0.5) * 0.14) * wear);
    // 3 water bed: flat
    put(3, x, y, 1);
    // 4 plaza: 4 x 4 pavers, every other row shifted, a few lighter stones
    const row = Math.floor((y / s) * 4);
    const px = ((x / s) * 4 + (row % 2) * 0.5) % 4;
    const col = Math.floor(px);
    const jx = Math.min(px - col, 1 - (px - col)) * (s / 4), jy = Math.min((y / s) * 4 - row, 1 - ((y / s) * 4 - row)) * (s / 4);
    const stone = ((col * 7 + row * 13) % 5) / 5;
    let plaza = 0.9 + stone * 0.22 + (f - 0.5) * 0.1;
    if (Math.min(jx, jy) < 1.2) plaza *= 0.66;
    put(4, x, y, plaza, 0.03);
    // 5 rubble: broken blocks over dark dirt
    const b = blocks[i]!;
    put(5, x, y, b > 0 ? b * (0.9 + (f - 0.5) * 0.25) : 0.5 + m * 0.25 + (f - 0.5) * 0.2, b > 0 ? 0.05 : 0);
  }
  return out;
}

export function makeNoiseTexture(): THREE.DataTexture {
  const tex = new THREE.DataTexture(noisePixels(), NOISE_SIZE, NOISE_SIZE, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function makeDetailTexture(): THREE.DataArrayTexture {
  const tex = new THREE.DataArrayTexture(detailPixels(), DETAIL_SIZE, DETAIL_SIZE, DETAIL_LAYERS);
  tex.format = THREE.RGBAFormat;
  tex.type = THREE.UnsignedByteType;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** A private 128 x 128 RGBA8 map texture over an existing pixel array. */
export function makeMapTexture(data: Uint8Array, size: number, linear: boolean): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.magFilter = tex.minFilter = linear ? THREE.LinearFilter : THREE.NearestFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}
