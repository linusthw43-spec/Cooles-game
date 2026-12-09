// Grid helpers (ARCHITECTURE 4.4). World convention: cell (x, y), x east, y south, i = y * MAP_W + x.
import { DAY_TICKS, MAP_H, MAP_W, PHASE_START } from './constants';
import type { DayPhase, Tick } from './ids';
import type { Cell, CellRect, Rot } from './types';

export function idx(x: number, y: number): number {
  return y * MAP_W + x;
}

export function inMap(x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < MAP_W && y < MAP_H;
}

export function footprintRect(size: readonly [number, number], x: number, y: number, rot: Rot): CellRect {
  const swap = rot === 1 || rot === 3;
  return { x, y, w: swap ? size[1] : size[0], h: swap ? size[0] : size[1] };
}

export function rectCenter(r: CellRect): { cx: number; cy: number } {
  return { cx: r.x + r.w / 2, cy: r.y + r.h / 2 };
}

export function centerCell(r: CellRect): Cell {
  return { x: Math.floor(r.x + r.w / 2), y: Math.floor(r.y + r.h / 2) };
}

export function forEachCellInRect(r: CellRect, fn: (x: number, y: number, i: number) => void): void {
  const x1 = Math.min(MAP_W, r.x + r.w);
  const y1 = Math.min(MAP_H, r.y + r.h);
  for (let y = Math.max(0, r.y); y < y1; y++) {
    for (let x = Math.max(0, r.x); x < x1; x++) fn(x, y, y * MAP_W + x);
  }
}

/** Euclidean disc: calls fn for every in-map cell whose centre is within `radius` (+0.5 tolerance) of (cx, cy). d2 = squared distance. */
export function forEachCellInRadius(cx: number, cy: number, radius: number, fn: (x: number, y: number, i: number, d2: number) => void): void {
  if (radius < 0) return;
  const reach = radius + 0.5;
  const r2 = reach * reach;
  const x0 = Math.max(0, Math.floor(cx - reach - 0.5));
  const x1 = Math.min(MAP_W - 1, Math.ceil(cx + reach - 0.5));
  const y0 = Math.max(0, Math.floor(cy - reach - 0.5));
  const y1 = Math.min(MAP_H - 1, Math.ceil(cy + reach - 0.5));
  for (let y = y0; y <= y1; y++) {
    const dy = y + 0.5 - cy;
    for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx;
      const d2 = dx * dx + dy * dy;
      if (d2 <= r2 + 1e-9) fn(x, y, y * MAP_W + x, d2);
    }
  }
}

export function tickInDay(clock: Tick): number {
  return ((clock % DAY_TICKS) + DAY_TICKS) % DAY_TICKS;
}

export function dayOf(clock: Tick): number {
  return Math.floor(clock / DAY_TICKS);
}

export function phaseAt(clock: Tick): DayPhase {
  const t = tickInDay(clock);
  if (t >= PHASE_START.morgengrauen) return 'morgengrauen';
  if (t >= PHASE_START.nacht) return 'nacht';
  if (t >= PHASE_START.daemmerung) return 'daemmerung';
  return 'tag';
}

export function dayClock(time: { tick: Tick; clockOffset: Tick }): Tick {
  return time.tick - time.clockOffset;
}

/** 0..1..0 over one period, pure arithmetic. */
export function triangleWave(tick: Tick, periodTicks: number): number {
  if (periodTicks <= 0) return 0;
  const p = (((tick % periodTicks) + periodTicks) % periodTicks) / periodTicks;
  return p < 0.5 ? p * 2 : 2 - p * 2;
}

export function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

/** Packs a 0/1 byte array into a base64 bitset (6 cells per character, no padding). */
export function packBits(a: Uint8Array): string {
  let out = '';
  for (let i = 0; i < a.length; i += 6) {
    let v = 0;
    for (let b = 0; b < 6; b++) if (i + b < a.length && a[i + b]) v |= 1 << b;
    out += B64[v];
  }
  return out;
}

export function unpackBits(s: string, length: number): Uint8Array {
  const out = new Uint8Array(length);
  for (let c = 0; c < s.length; c++) {
    const v = B64.indexOf(s[c]!);
    if (v <= 0) continue;
    const base = c * 6;
    for (let b = 0; b < 6; b++) if (v & (1 << b) && base + b < length) out[base + b] = 1;
  }
  return out;
}

/** 32-bit FNV-1a, unsigned. */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}
