// Placement snapping (ARCHITECTURE 13.2) and the per-cell validity mask the ground shader draws.
import { describe, expect, it } from 'vitest';
import { footprintMask } from '../../src/render/world/cells';
import { snapCell } from '../../src/render/world/lod';

type Check = { ok: boolean; reason?: string };
const only = (...ok: [number, number][]) => (x: number, y: number): Check => (ok.some(([ax, ay]) => ax === x && ay === y) ? { ok: true } : { ok: false, reason: 'occupied' });

describe('snapCell', () => {
  it('keeps the raw cell when it is valid and asks nobody else', () => {
    let calls = 0;
    const r = snapCell(10, 10, () => { calls++; return { ok: true }; });
    expect(r).toMatchObject({ x: 10, y: 10 });
    expect(calls).toBe(1);
  });

  it('prefers edge neighbours over diagonal ones (order of distance)', () => {
    expect(snapCell(10, 10, only([11, 11], [10, 11]))).toMatchObject({ x: 10, y: 11, check: { ok: true } });
    expect(snapCell(10, 10, only([9, 9], [11, 10]))).toMatchObject({ x: 11, y: 10 });
    expect(snapCell(10, 10, only([9, 11]))).toMatchObject({ x: 9, y: 11 });
  });

  it('never snaps further than one cell', () => {
    const r = snapCell(10, 10, only([12, 10], [10, 8]));
    expect(r).toMatchObject({ x: 10, y: 10, check: { ok: false, reason: 'occupied' } });
  });

  it('returns the raw cell with its failing check when nothing around is valid', () => {
    const seen: string[] = [];
    const r = snapCell(3, 4, (x, y) => { seen.push(x + ',' + y); return { ok: false, reason: x === 3 && y === 4 ? 'dark' : 'terrain' }; });
    expect(r).toEqual({ x: 3, y: 4, check: { ok: false, reason: 'dark' } });
    expect(seen).toHaveLength(9);
    expect(new Set(seen).size).toBe(9);
  });
});

describe('footprintMask', () => {
  it('sets one bit per failing cell, row by row', () => {
    const rect = { x: 20, y: 30, w: 3, h: 2 };
    const cells = [
      { x: 20, y: 30, ok: true }, { x: 21, y: 30, ok: false }, { x: 22, y: 30, ok: true },
      { x: 20, y: 31, ok: false }, { x: 21, y: 31, ok: true }, { x: 22, y: 31, ok: false },
    ];
    expect(footprintMask(rect, cells)).toBe((1 << 1) | (1 << 5) | (1 << 7));
  });
  it('ignores cells outside a 5 x 5 footprint and is 0 for a valid one', () => {
    expect(footprintMask({ x: 0, y: 0, w: 2, h: 2 }, [{ x: 0, y: 0, ok: true }, { x: 7, y: 0, ok: false }, { x: -1, y: 0, ok: false }])).toBe(0);
  });
});
