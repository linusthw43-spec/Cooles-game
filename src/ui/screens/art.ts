// Generated 2D art of the screens (ARCHITECTURE 15.5): seeded Canvas2D vignettes per IllustrationId for radio calls and reports,
// the expedition map drawn from the world, and its fog of war. Everything is drawn once per open, never per frame.
import type { IllustrationId } from '../../core/content';
import type { WorldGen } from '../../core/derived';
import { MAP_H, MAP_W } from '../../core/constants';
import { localRng } from '../../core/rng';
import { hashString } from '../../core/grid';
import type { Rng } from '../../core/rng';
import { MAP_SIZE } from './model';

type Ctx = CanvasRenderingContext2D;
const INK = '#05070D';

function sky(c: Ctx, w: number, hgt: number, top: string, bottom: string): void {
  const g = c.createLinearGradient(0, 0, 0, hgt);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  c.fillStyle = g;
  c.fillRect(0, 0, w, hgt);
}

function glow(c: Ctx, x: number, y: number, r: number, color: string, alpha: number): void {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.globalAlpha = alpha;
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
  c.globalAlpha = 1;
}

function fogBand(c: Ctx, w: number, y: number, hgt: number, color: string, alpha: number, rng: Rng): void {
  c.globalAlpha = alpha;
  for (let i = 0; i < 9; i++) {
    const x = rng.range(-w * 0.2, w * 1.1);
    const r = rng.range(hgt * 0.8, hgt * 2.2);
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  c.globalAlpha = 1;
}

function skyline(c: Ctx, w: number, base: number, maxH: number, color: string, rng: Rng, windows: number): void {
  let x = -10;
  while (x < w + 10) {
    const bw = rng.range(24, 70);
    const bh = rng.range(maxH * 0.3, maxH);
    c.fillStyle = color;
    c.fillRect(x, base - bh, bw, bh + 2);
    if (rng.next() < 0.3) c.fillRect(x + bw * 0.4, base - bh - rng.range(8, 24), 3, 24);   // antenna
    for (let i = 0; i < windows; i++) {
      if (rng.next() > 0.18) continue;
      const wx = x + 4 + rng.int(Math.max(1, Math.floor((bw - 10) / 8))) * 8;
      const wy = base - bh + 6 + rng.int(Math.max(1, Math.floor((bh - 12) / 10))) * 10;
      c.fillStyle = rng.next() < 0.7 ? 'rgba(255,194,102,0.85)' : 'rgba(69,224,232,0.6)';
      c.fillRect(wx, wy, 3, 4);
    }
    x += bw + rng.range(-4, 6);
  }
}

function stars(c: Ctx, w: number, hgt: number, n: number, rng: Rng): void {
  for (let i = 0; i < n; i++) {
    c.globalAlpha = rng.range(0.25, 0.9);
    c.fillStyle = rng.next() < 0.85 ? '#EEF3F8' : '#B5F5F7';
    const s = rng.next() < 0.08 ? 2 : 1;
    c.fillRect(rng.range(0, w), rng.range(0, hgt), s, s);
  }
  c.globalAlpha = 1;
}

function figure(c: Ctx, x: number, base: number, s: number, color: string, lantern: boolean): void {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, base - s * 1.62, s * 0.16, 0, Math.PI * 2);
  c.fill();
  c.beginPath();
  c.moveTo(x - s * 0.22, base - s * 1.42);
  c.lineTo(x + s * 0.22, base - s * 1.42);
  c.lineTo(x + s * 0.28, base - s * 0.62);
  c.lineTo(x + s * 0.14, base);
  c.lineTo(x - s * 0.14, base);
  c.lineTo(x - s * 0.28, base - s * 0.62);
  c.closePath();
  c.fill();
  if (lantern) {
    glow(c, x + s * 0.36, base - s * 0.8, s * 1.6, 'rgba(255,179,71,0.9)', 0.55);
    c.fillStyle = '#FFD58A';
    c.fillRect(x + s * 0.3, base - s * 0.88, s * 0.12, s * 0.16);
  }
}

function grain(c: Ctx, w: number, hgt: number, rng: Rng): void {
  c.globalAlpha = 0.06;
  for (let i = 0; i < 900; i++) {
    c.fillStyle = rng.next() < 0.5 ? '#000' : '#9FB2C8';
    c.fillRect(rng.range(0, w), rng.range(0, hgt), 1, 1);
  }
  c.globalAlpha = 1;
}

function vignette(c: Ctx, w: number, hgt: number): void {
  const g = c.createRadialGradient(w / 2, hgt / 2, hgt * 0.35, w / 2, hgt / 2, w * 0.7);
  g.addColorStop(0, 'rgba(5,7,13,0)');
  g.addColorStop(1, 'rgba(5,7,13,0.85)');
  c.fillStyle = g;
  c.fillRect(0, 0, w, hgt);
}

const SCENES: Record<IllustrationId, (c: Ctx, w: number, hgt: number, rng: Rng) => void> = {
  strasse(c, w, hgt, rng) {
    sky(c, w, hgt, '#120F26', '#1A2740');
    stars(c, w, hgt * 0.4, 40, rng);
    skyline(c, w, hgt * 0.72, hgt * 0.55, '#0C1322', rng, 30);
    fogBand(c, w, hgt * 0.68, hgt * 0.18, 'rgba(138,125,184,0.5)', 0.5, rng);
    c.fillStyle = '#080C16';
    c.beginPath(); c.moveTo(0, hgt); c.lineTo(w * 0.42, hgt * 0.72); c.lineTo(w * 0.58, hgt * 0.72); c.lineTo(w, hgt); c.fill();
    for (let i = 0; i < 4; i++) {
      const x = w * (0.18 + i * 0.22);
      c.fillStyle = '#121C30';
      c.fillRect(x, hgt * 0.42, 3, hgt * 0.4);
      if (i === 1 || rng.next() < 0.3) glow(c, x + 2, hgt * 0.43, 46, 'rgba(255,194,102,0.9)', 0.5);
    }
    figure(c, w * 0.52, hgt * 0.94, hgt * 0.22, INK, true);
  },
  innenraum(c, w, hgt, rng) {
    sky(c, w, hgt, '#0C1322', '#080C16');
    c.fillStyle = '#121C30';
    for (let i = 0; i < 5; i++) c.fillRect(w * 0.06 + i * w * 0.09, hgt * 0.2, w * 0.07, hgt * 0.62);
    c.fillStyle = '#1A2740';
    for (let r = 0; r < 5; r++) for (let i = 0; i < 5; i++) if (rng.next() < 0.7) c.fillRect(w * 0.065 + i * w * 0.09, hgt * (0.24 + r * 0.11), w * rng.range(0.02, 0.06), hgt * 0.06);
    c.fillStyle = '#26375A';
    c.fillRect(w * 0.66, hgt * 0.16, w * 0.2, hgt * 0.34);
    c.fillStyle = '#3A4E7E';
    c.fillRect(w * 0.675, hgt * 0.18, w * 0.17, hgt * 0.3);
    glow(c, w * 0.76, hgt * 0.32, hgt * 0.4, 'rgba(99,183,188,0.7)', 0.4);
    c.fillStyle = '#080C16';
    c.fillRect(0, hgt * 0.82, w, hgt * 0.18);
    glow(c, w * 0.46, hgt * 0.7, hgt * 0.55, 'rgba(255,179,71,0.85)', 0.55);
    figure(c, w * 0.44, hgt * 0.96, hgt * 0.26, INK, true);
  },
  hafen(c, w, hgt, rng) {
    sky(c, w, hgt, '#0C1322', '#145A63');
    stars(c, w, hgt * 0.45, 60, rng);
    const horizon = hgt * 0.62;
    c.fillStyle = '#0C1322';
    for (let i = 0; i < 3; i++) {
      const x = w * (0.15 + i * 0.3) + rng.range(-20, 20);
      c.fillRect(x, horizon - hgt * 0.42, 5, hgt * 0.42);
      c.fillRect(x - 4, horizon - hgt * 0.42, w * 0.16, 5);
      c.beginPath(); c.moveTo(x, horizon - hgt * 0.3); c.lineTo(x + w * 0.12, horizon - hgt * 0.42); c.lineTo(x + 3, horizon - hgt * 0.42); c.fill();
      c.fillRect(x + w * 0.1, horizon - hgt * 0.42, 1, hgt * 0.16);
    }
    c.fillStyle = '#080C16';
    c.fillRect(0, horizon, w, hgt - horizon);
    c.globalAlpha = 0.5;
    for (let i = 0; i < 30; i++) {
      c.fillStyle = rng.next() < 0.5 ? '#1E7C86' : '#3A4E7E';
      c.fillRect(rng.range(0, w), rng.range(horizon + 4, hgt), rng.range(12, 60), 1);
    }
    c.globalAlpha = 1;
    glow(c, w * 0.8, horizon - 6, 40, 'rgba(255,194,102,0.9)', 0.7);
    c.fillStyle = 'rgba(255,194,102,0.35)';
    c.fillRect(w * 0.8 - 1, horizon, 3, hgt * 0.3);
    fogBand(c, w, horizon, hgt * 0.12, 'rgba(138,125,184,0.4)', 0.45, rng);
    figure(c, w * 0.3, hgt * 0.97, hgt * 0.22, INK, true);
  },
  tiefe(c, w, hgt, rng) {
    sky(c, w, hgt, '#080C16', '#2A1A12');
    const cx = w / 2;
    for (let i = 0; i < 9; i++) {
      const k = i / 9;
      const rw = w * (0.9 - k * 0.8);
      const rh = hgt * (0.26 - k * 0.2);
      const y = hgt * (0.1 + k * 0.78);
      c.strokeStyle = i % 2 ? '#26375A' : '#1A2740';
      c.lineWidth = 3 - k * 2;
      c.beginPath(); c.ellipse(cx, y, rw / 2, rh / 2, 0, 0, Math.PI * 2); c.stroke();
    }
    glow(c, cx, hgt * 0.92, hgt * 0.5, 'rgba(255,122,61,0.9)', 0.6);
    c.strokeStyle = '#121C30';
    c.lineWidth = 4;
    for (let i = 0; i < 3; i++) { const x = cx + rng.range(-w * 0.3, w * 0.3); c.beginPath(); c.moveTo(x, 0); c.lineTo(x * 0.9 + cx * 0.1, hgt); c.stroke(); }
    figure(c, cx - w * 0.12, hgt * 0.5, hgt * 0.14, INK, true);
  },
  garten(c, w, hgt, rng) {
    sky(c, w, hgt, '#0B1612', '#1F3B2C');
    for (let layer = 0; layer < 3; layer++) {
      c.fillStyle = ['#132A20', '#0E2018', '#08140F'][layer]!;
      for (let i = 0; i < 26; i++) {
        const x = rng.range(-20, w + 20);
        const base = hgt * (0.7 + layer * 0.12);
        const len = rng.range(hgt * 0.2, hgt * 0.55);
        c.beginPath();
        c.moveTo(x, base);
        c.quadraticCurveTo(x + rng.range(-40, 40), base - len * 0.6, x + rng.range(-30, 30), base - len);
        c.quadraticCurveTo(x + rng.range(-10, 10), base - len * 0.4, x + 10, base);
        c.fill();
      }
    }
    for (let i = 0; i < 22; i++) {
      const x = rng.range(0, w);
      const y = rng.range(hgt * 0.15, hgt * 0.8);
      glow(c, x, y, 9, 'rgba(212,255,140,0.95)', 0.8);
    }
    glow(c, w * 0.62, hgt * 0.8, hgt * 0.45, 'rgba(255,179,71,0.8)', 0.4);
    figure(c, w * 0.62, hgt * 0.98, hgt * 0.22, INK, true);
  },
  halle(c, w, hgt, rng) {
    sky(c, w, hgt, '#080C16', '#121C30');
    const cols = 6;
    for (let i = 0; i < cols; i++) {
      const x = (w / (cols - 1)) * i;
      c.fillStyle = '#0C1322';
      c.fillRect(x - 10, hgt * 0.15, 20, hgt * 0.85);
      c.strokeStyle = '#1A2740';
      c.lineWidth = 6;
      if (i < cols - 1) { c.beginPath(); c.arc(x + w / (cols - 1) / 2, hgt * 0.22, w / (cols - 1) / 2, Math.PI, 0); c.stroke(); }
    }
    for (let i = 0; i < 5; i++) {
      c.globalAlpha = 0.16;
      c.fillStyle = '#C9C0E6';
      const x = w * (0.1 + i * 0.2) + rng.range(-10, 10);
      c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 30, 0); c.lineTo(x + 90, hgt); c.lineTo(x + 40, hgt); c.fill();
      c.globalAlpha = 1;
    }
    fogBand(c, w, hgt * 0.85, hgt * 0.15, 'rgba(138,125,184,0.6)', 0.5, rng);
    figure(c, w * 0.5, hgt * 0.95, hgt * 0.18, INK, true);
  },
  himmel(c, w, hgt, rng) {
    sky(c, w, hgt, '#05070D', '#2A2448');
    stars(c, w, hgt * 0.8, 220, rng);
    c.strokeStyle = 'rgba(181,245,247,0.45)';
    c.lineWidth = 1.5;
    c.beginPath(); c.ellipse(w * 0.6, hgt * 0.36, w * 0.34, hgt * 0.08, -0.12, 0, Math.PI * 2); c.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      glow(c, w * 0.6 + Math.cos(a) * w * 0.34, hgt * 0.36 + Math.sin(a) * hgt * 0.08 - Math.cos(a) * 0.12 * w * 0.1, 6, 'rgba(255,233,196,1)', 0.8);
    }
    skyline(c, w, hgt * 0.95, hgt * 0.3, '#080C16', rng, 10);
    figure(c, w * 0.2, hgt * 0.95, hgt * 0.16, INK, true);
  },
  schemen(c, w, hgt, rng) {
    sky(c, w, hgt, '#120F26', '#2A2448');
    fogBand(c, w, hgt * 0.5, hgt * 0.3, 'rgba(138,125,184,0.6)', 0.6, rng);
    for (let i = 0; i < 5; i++) {
      const x = w * (0.2 + i * 0.15) + rng.range(-20, 20);
      c.globalAlpha = rng.range(0.25, 0.55);
      figure(c, x, hgt * (0.82 + rng.range(-0.04, 0.04)), hgt * rng.range(0.2, 0.28), '#C9C0E6', false);
      c.globalAlpha = 1;
    }
    fogBand(c, w, hgt * 0.85, hgt * 0.18, 'rgba(75,66,115,0.8)', 0.7, rng);
    figure(c, w * 0.12, hgt * 0.98, hgt * 0.26, INK, true);
  },
  begegnung(c, w, hgt, rng) {
    sky(c, w, hgt, '#0C1322', '#1A2740');
    skyline(c, w, hgt * 0.8, hgt * 0.4, '#0C1322', rng, 12);
    c.fillStyle = '#080C16';
    c.fillRect(0, hgt * 0.8, w, hgt * 0.2);
    glow(c, w * 0.5, hgt * 0.75, hgt * 0.5, 'rgba(255,179,71,0.8)', 0.45);
    figure(c, w * 0.38, hgt * 0.95, hgt * 0.3, INK, true);
    figure(c, w * 0.62, hgt * 0.95, hgt * 0.28, '#121C30', false);
    glow(c, w * 0.66, hgt * 0.68, 30, 'rgba(69,224,232,0.8)', 0.5);
  },
  maschine(c, w, hgt, rng) {
    sky(c, w, hgt, '#080C16', '#121C30');
    c.strokeStyle = '#26375A';
    for (let i = 0; i < 4; i++) {
      const x = rng.range(w * 0.1, w * 0.9);
      const y = rng.range(hgt * 0.2, hgt * 0.7);
      const r = rng.range(30, 70);
      c.lineWidth = 8;
      c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.stroke();
      c.lineWidth = 3;
      for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; c.beginPath(); c.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); c.lineTo(x + Math.cos(a) * (r + 10), y + Math.sin(a) * (r + 10)); c.stroke(); }
    }
    c.fillStyle = '#1A2740';
    for (let i = 0; i < 4; i++) c.fillRect(0, hgt * (0.3 + i * 0.15), w, 6);
    for (let i = 0; i < 14; i++) glow(c, rng.range(0, w), rng.range(hgt * 0.2, hgt * 0.8), 8, rng.next() < 0.5 ? 'rgba(69,224,232,1)' : 'rgba(255,122,61,1)', 0.8);
    figure(c, w * 0.7, hgt * 0.97, hgt * 0.24, INK, true);
  },
};

/** A seeded vignette for a radio call or report. */
export function illustration(id: IllustrationId, seedText: string, w = 720, hgt = 300): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = hgt;
  canvas.className = 'scr-illu';
  const c = canvas.getContext('2d');
  if (!c) return canvas;
  const rng = localRng(hashString(id + ':' + seedText), 'illu');
  (SCENES[id] ?? SCENES.strasse)(c, w, hgt, rng);
  grain(c, w, hgt, rng);
  vignette(c, w, hgt);
  return canvas;
}

/** The expedition map background: the dead city as faint streets around the world's own terrain, the lit city glowing in its middle. */
export function mapBackground(world: WorldGen, lightLevel: Uint8Array, seed: number, size = 1000): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  canvas.className = 'scr-map__bg';
  const c = canvas.getContext('2d');
  if (!c) return canvas;
  const rng = localRng(seed >>> 0, 'map');
  const k = size / MAP_SIZE;
  c.fillStyle = '#080C16';
  c.fillRect(0, 0, size, size);
  // the dead city beyond: crooked street blocks per region
  c.strokeStyle = 'rgba(38,55,90,0.55)';
  c.lineWidth = 1;
  for (let gy = 0; gy < 10; gy++) {
    for (let gx = 0; gx < 10; gx++) {
      const ox = gx * 100 * k;
      const oy = gy * 100 * k;
      const ang = rng.range(-0.25, 0.25);
      c.save();
      c.translate(ox + 50 * k, oy + 50 * k);
      c.rotate(ang);
      const step = rng.range(14, 26) * k;
      for (let s = -60 * k; s <= 60 * k; s += step) {
        if (rng.next() < 0.75) { c.beginPath(); c.moveTo(-60 * k, s); c.lineTo(60 * k, s); c.stroke(); }
        if (rng.next() < 0.75) { c.beginPath(); c.moveTo(s, -60 * k); c.lineTo(s, 60 * k); c.stroke(); }
      }
      c.restore();
    }
  }
  // the world itself, cell by cell
  const cell = size / MAP_W;
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const i = y * MAP_W + x;
      const terr = world.terrain[i]!;
      if (terr === 0) continue;
      const lit = lightLevel[i] ?? 0;
      if (terr === 3) c.fillStyle = lit ? 'rgba(30,124,134,0.55)' : 'rgba(20,90,99,0.35)';
      else if (terr === 2) c.fillStyle = lit ? 'rgba(255,194,102,0.42)' : 'rgba(58,78,126,0.38)';
      else if (terr === 4) c.fillStyle = lit ? 'rgba(255,213,138,0.32)' : 'rgba(38,55,90,0.4)';
      else c.fillStyle = lit ? 'rgba(240,147,43,0.18)' : 'rgba(26,39,64,0.35)';
      c.fillRect(x * cell, y * cell, cell + 0.5, cell + 0.5);
    }
  }
  // the light of the city as one warm bloom
  let sx = 0;
  let sy = 0;
  let n = 0;
  for (let i = 0; i < lightLevel.length; i += 3) if (lightLevel[i]) { sx += i % MAP_W; sy += Math.floor(i / MAP_W); n++; }
  if (n > 0) glow(c, (sx / n) * cell, (sy / n) * cell, Math.min(size * 0.3, Math.sqrt(n * 3) * cell * 1.6), 'rgba(255,179,71,0.5)', 0.6);
  return canvas;
}

/** Fog of war: a low-resolution veil with holes around known places and the home fire; scaled up, it blurs by itself. */
export function drawFog(canvas: HTMLCanvasElement, holes: readonly { x: number; y: number; r: number }[]): void {
  const c = canvas.getContext('2d');
  if (!c) return;
  const w = canvas.width;
  const s = w / MAP_SIZE;
  c.globalCompositeOperation = 'source-over';
  c.clearRect(0, 0, w, canvas.height);
  c.fillStyle = 'rgba(18,15,38,0.9)';
  c.fillRect(0, 0, w, canvas.height);
  c.globalCompositeOperation = 'destination-out';
  for (const hole of holes) {
    const g = c.createRadialGradient(hole.x * s, hole.y * s, 0, hole.x * s, hole.y * s, hole.r * s);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.85)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g;
    c.fillRect((hole.x - hole.r) * s, (hole.y - hole.r) * s, hole.r * 2 * s, hole.r * 2 * s);
  }
  c.globalCompositeOperation = 'source-over';
}
