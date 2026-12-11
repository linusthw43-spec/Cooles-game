// Procedural AFTERLIGHT icon: a lit beacon tower in the dusk, rasterised without any dependency and encoded as PNG.
// Used by scripts/gen-icons.mjs (Android launcher icons) and by the Vite build (PWA icons in dist/). No binary assets
// live in the repository except the generated Android launcher PNGs (ARCHITECTURE, rules of the road 5).
import { deflateSync } from 'node:zlib';

const INK = [8, 12, 22];          // #080C16, the app background
const NIGHT = [18, 28, 48];       // #121C30
const AMBER = [255, 179, 71];     // #FFB347
const LAMP = [255, 213, 138];     // #FFD58A
const STONE = [38, 55, 90];       // #26375A
const TEAL = [99, 183, 188];      // #63B7BC

/** The icon as shapes in a unit square (0..1, y down). `inset` shrinks the motif towards the centre (adaptive / maskable safe zone). */
export function iconShapes(inset = 0) {
  const s = 1 - 2 * inset;
  const P = (x, y) => [inset + x * s, inset + y * s];
  return {
    glow: { c: P(0.5, 0.4), r: 0.5 * s },
    tower: [P(0.43, 0.84), P(0.46, 0.47), P(0.54, 0.47), P(0.57, 0.84)],
    lamp: [P(0.425, 0.36), P(0.575, 0.36), P(0.575, 0.47), P(0.425, 0.47)],
    roof: [P(0.4, 0.36), P(0.5, 0.27), P(0.6, 0.36)],
    ground: [P(0.2, 0.84), P(0.8, 0.84), P(0.8, 0.875), P(0.2, 0.875)],
    stripes: [0.56, 0.65, 0.74].map((y) => { const w = 0.06 + (y - 0.47) * 0.08; return [P(0.5 - w, y), P(0.5 + w, y), P(0.5 + w, y + 0.022), P(0.5 - w, y + 0.022)]; }),
  };
}

function inPoly(poly, x, y) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Colour of one sample point (unit coordinates). `round` cuts the square to a circle, `full` keeps the background opaque. */
function sample(sh, x, y, opts) {
  if (opts.round && (x - 0.5) ** 2 + (y - 0.5) ** 2 > 0.25) return null;
  if (opts.corner > 0) {
    const r = opts.corner;
    const cx = Math.min(Math.max(x, r), 1 - r);
    const cy = Math.min(Math.max(y, r), 1 - r);
    if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) return null;
  }
  let col = opts.transparent ? null : mix(INK, NIGHT, Math.min(1, Math.max(0, (y - 0.2) * 1.2)));
  const d = Math.hypot(x - sh.glow.c[0], (y - sh.glow.c[1]) * 1.1) / sh.glow.r;
  if (d < 1) {
    const g = (1 - d) ** 1.8;
    col = col ? mix(col, AMBER, g * 0.85) : [...AMBER, g * 0.85];
  }
  const paint = (c) => { col = c; };
  if (inPoly(sh.ground, x, y)) paint(STONE);
  if (inPoly(sh.tower, x, y)) paint(mix(STONE, NIGHT, 0.35));
  for (const st of sh.stripes) if (inPoly(st, x, y)) paint(TEAL);
  if (inPoly(sh.roof, x, y)) paint(STONE);
  if (inPoly(sh.lamp, x, y)) paint(LAMP);
  return col;
}

/** RGBA pixels of a size×size icon, 4×4 supersampled. */
export function renderIcon(size, opts = {}) {
  const o = { inset: 0, round: false, corner: 0, transparent: false, ...opts };
  const sh = iconShapes(o.inset);
  const px = new Uint8Array(size * size * 4);
  const N = 4;
  for (let py = 0; py < size; py++) {
    for (let pxx = 0; pxx < size; pxx++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < N; sy++) {
        for (let sx = 0; sx < N; sx++) {
          const c = sample(sh, (pxx + (sx + 0.5) / N) / size, (py + (sy + 0.5) / N) / size, o);
          if (!c) continue;
          const al = c.length > 3 ? c[3] : 1;
          r += c[0] * al; g += c[1] * al; b += c[2] * al; a += al;
        }
      }
      const i = (py * size + pxx) * 4;
      const n = N * N;
      px[i] = a > 0 ? Math.round(r / a) : 0;
      px[i + 1] = a > 0 ? Math.round(g / a) : 0;
      px[i + 2] = a > 0 ? Math.round(b / a) : 0;
      px[i + 3] = Math.round((a / n) * 255);
    }
  }
  return px;
}

let crcTable = null;
function crc32(buf) {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let c = 0xffffffff;
  for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  Buffer.from(data).copy(out, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

/** PNG (RGBA, 8 bit) of raw pixels. */
export function encodePng(size, rgba) {
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    Buffer.from(rgba.buffer, rgba.byteOffset + y * size * 4, size * 4).copy(raw, y * (size * 4 + 1) + 1);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/** PNG bytes of the icon at the given size. */
export function iconPng(size, opts = {}) {
  return encodePng(size, renderIcon(size, opts));
}

/** The PWA icon set: file name → PNG bytes (any-purpose with rounded corners, maskable full-bleed with a safe-zone inset). */
export function pwaIcons() {
  return {
    'icons/icon-192.png': iconPng(192, { corner: 0.18 }),
    'icons/icon-512.png': iconPng(512, { corner: 0.18 }),
    'icons/maskable-512.png': iconPng(512, { inset: 0.1 }),
    'icons/apple-touch-icon.png': iconPng(180),
  };
}

const fmt = (v) => Math.round(v * 1080) / 10;
const path = (poly) => 'M' + poly.map(([x, y]) => `${fmt(x)},${fmt(y)}`).join(' L') + ' Z';

/** Android vector drawable of the adaptive-icon foreground (108 dp canvas; the motif stays inside the 66 dp safe zone). */
export function adaptiveForegroundXml() {
  const sh = iconShapes(0.2);
  const [gx, gy] = sh.glow.c;
  const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
  const fill = (d, c) => `    <path android:pathData="${d}" android:fillColor="${c}"/>`;
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    '<!-- Generated by scripts/gen-icons.mjs: the AFTERLIGHT beacon. Do not edit by hand. -->',
    '<vector xmlns:android="http://schemas.android.com/apk/res/android" xmlns:aapt="http://schemas.android.com/aapt"',
    '    android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">',
    `    <path android:pathData="M0,0 L108,0 L108,108 L0,108 Z">`,
    '        <aapt:attr name="android:fillColor">',
    `            <gradient android:type="radial" android:centerX="${fmt(gx)}" android:centerY="${fmt(gy)}" android:gradientRadius="${fmt(sh.glow.r)}">`,
    '                <item android:offset="0" android:color="#D9FFB347"/>',
    '                <item android:offset="0.45" android:color="#55FFB347"/>',
    '                <item android:offset="1" android:color="#00FFB347"/>',
    '            </gradient>',
    '        </aapt:attr>',
    '    </path>',
    fill(path(sh.ground), hex(STONE)),
    fill(path(sh.tower), hex(mix(STONE, NIGHT, 0.35))),
    ...sh.stripes.map((st) => fill(path(st), hex(TEAL))),
    fill(path(sh.roof), hex(STONE)),
    fill(path(sh.lamp), hex(LAMP)),
    '</vector>',
    '',
  ].join('\n');
}
