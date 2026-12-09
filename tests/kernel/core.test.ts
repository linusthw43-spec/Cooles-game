import { describe, expect, it } from 'vitest';
import {
  DAY_TICKS, EventBus, MAP_H, MAP_W, PHASE_START, centerCell, fmtBundle, fmtDuration, fmtNum, fmtRate, footprintRect, forEachCellInRadius, hashString,
  localRng, makeRng, packBits, phaseAt, seedState, setStrings, t, triangleWave, unpackBits, BUILDING_IDS, LANDMARK_IDS, MEGAPROJECT_IDS, SFX_IDS, RESOURCES,
} from '../../src/core';
import type { RngState } from '../../src/core';

type Ev = { type: 'a'; n: number } | { type: 'b'; s: string };

describe('EventBus', () => {
  it('delivers synchronously in subscription order, typed and any-subscribers interleaved', () => {
    const bus = new EventBus<Ev>();
    const log: string[] = [];
    bus.on('a', (ev) => log.push('a1:' + ev.n));
    bus.onAny((ev) => log.push('any:' + ev.type));
    bus.on('a', (ev) => log.push('a2:' + ev.n));
    bus.on('b', (ev) => log.push('b:' + ev.s));
    bus.emit({ type: 'a', n: 1 });
    bus.emit({ type: 'b', s: 'x' });
    expect(log).toEqual(['a1:1', 'any:a', 'a2:1', 'any:b', 'b:x']);
  });

  it('unsubscribes, also from inside a handler', () => {
    const bus = new EventBus<Ev>();
    const log: number[] = [];
    const off = bus.on('a', (ev) => { log.push(ev.n); off(); });
    const offAny = bus.onAny(() => log.push(-1));
    bus.emit({ type: 'a', n: 1 });
    bus.emit({ type: 'a', n: 2 });
    offAny();
    bus.emit({ type: 'a', n: 3 });
    expect(log).toEqual([1, -1, -1]);
  });
});

describe('RNG', () => {
  it('is deterministic for a seed and salt', () => {
    const a = localRng(42, 'world');
    const b = localRng(42, 'world');
    const seqA = Array.from({ length: 50 }, () => a.next());
    const seqB = Array.from({ length: 50 }, () => b.next());
    expect(seqA).toEqual(seqB);
    expect(seqA.every((v) => v >= 0 && v < 1)).toBe(true);
    expect(new Set(seqA).size).toBeGreaterThan(45);
  });

  it('differs by seed and by salt', () => {
    const base = Array.from({ length: 8 }, localRng(1, 'world').next);
    expect(Array.from({ length: 8 }, localRng(2, 'world').next)).not.toEqual(base);
    expect(Array.from({ length: 8 }, localRng(1, 'loot').next)).not.toEqual(base);
  });

  it('keeps its whole state in the array, so a copied state continues the same sequence', () => {
    const state = seedState(9, 'events');
    const rng = makeRng(state);
    for (let i = 0; i < 10; i++) rng.next();
    const saved = JSON.parse(JSON.stringify(state)) as RngState;
    const next = [rng.next(), rng.int(100), rng.range(2, 5)];
    const again = makeRng(saved);
    expect([again.next(), again.int(100), again.range(2, 5)]).toEqual(next);
  });

  it('helpers stay in range', () => {
    const rng = localRng(5, 'x');
    for (let i = 0; i < 200; i++) {
      const n = rng.int(7);
      expect(n).toBeGreaterThanOrEqual(0);
      expect(n).toBeLessThan(7);
      expect(['a', 'b', 'c']).toContain(rng.pick(['a', 'b', 'c']));
      expect(rng.weighted([1, 2, 3], (v) => (v === 2 ? 1 : 0))).toBe(2);
    }
    expect(rng.chance(0)).toBe(false);
    expect(rng.chance(1)).toBe(true);
  });
});

describe('grid helpers', () => {
  it('phases follow the day clock', () => {
    expect(phaseAt(0)).toBe('tag');
    expect(phaseAt(PHASE_START.daemmerung)).toBe('daemmerung');
    expect(phaseAt(PHASE_START.nacht)).toBe('nacht');
    expect(phaseAt(PHASE_START.morgengrauen)).toBe('morgengrauen');
    expect(phaseAt(DAY_TICKS)).toBe('tag');
    expect(phaseAt(-1)).toBe('morgengrauen');
    expect(triangleWave(0, 100)).toBe(0);
    expect(triangleWave(50, 100)).toBe(1);
    expect(triangleWave(75, 100)).toBeCloseTo(0.5);
  });

  it('packs and unpacks bitsets', () => {
    const a = new Uint8Array(MAP_W * MAP_H);
    for (let i = 0; i < a.length; i += 7) a[i] = 1;
    a[a.length - 1] = 1;
    const packed = packBits(a);
    expect(packed.length).toBe(Math.ceil(a.length / 6));
    expect(Array.from(unpackBits(packed, a.length))).toEqual(Array.from(a));
    expect(unpackBits('', 12).every((v) => v === 0)).toBe(true);
  });

  it('rotated footprints, centres and discs', () => {
    expect(footprintRect([2, 3], 5, 5, 1)).toEqual({ x: 5, y: 5, w: 3, h: 2 });
    expect(centerCell({ x: 10, y: 10, w: 3, h: 3 })).toEqual({ x: 11, y: 11 });
    expect(centerCell({ x: 10, y: 10, w: 1, h: 1 })).toEqual({ x: 10, y: 10 });
    let n = 0;
    forEachCellInRadius(20.5, 20.5, 1, () => n++);
    expect(n).toBe(9);                       // radius 1 (+0.5 tolerance) around a 1x1 centre: the 3x3 block
    let edge = 0;
    forEachCellInRadius(0.5, 0.5, 3, () => edge++);
    expect(edge).toBeGreaterThan(0);         // clipped to the map
    expect(hashString('afterlight')).toBe(hashString('afterlight'));
    expect(hashString('a')).not.toBe(hashString('b'));
  });

  it('id lists match the design counts', () => {
    expect(BUILDING_IDS.length).toBe(61);
    expect(new Set(BUILDING_IDS).size).toBe(61);
    expect(LANDMARK_IDS.length).toBe(21);
    expect(MEGAPROJECT_IDS.length).toBe(13);
    expect(RESOURCES.length).toBe(11);
    expect(new Set(SFX_IDS).size).toBe(SFX_IDS.length);
  });
});

describe('strings', () => {
  it('t() resolves tokens and marks missing keys', () => {
    setStrings({ 'a.b': 'Hallo {name}, {n} Felder', 'res.schrott.name': 'Schrott', 'res.bauteile.name': 'Bauteile' });
    expect(t('a.b', { name: 'Ilka', n: 3 })).toBe('Hallo Ilka, 3 Felder');
    expect(t('a.b')).toBe('Hallo {name}, {n} Felder');
    expect(t('nope')).toBe('⟦nope⟧');
    expect(fmtBundle({ schrott: 30, bauteile: 8 })).toBe('30 Schrott, 8 Bauteile');
  });

  it('formats numbers the German way', () => {
    expect(fmtNum(1250)).toBe('1.250');
    expect(fmtNum(12.5)).toBe('12,5');
    expect(fmtNum(1234567.89, 2)).toBe('1.234.567,89');
    expect(fmtNum(-3)).toBe('−3');
    expect(fmtRate(4)).toBe('+4,0/min');
    expect(fmtRate(-0.25)).toBe('−0,3/min');
    expect(fmtDuration(45)).toBe('45 s');
    expect(fmtDuration(200)).toBe('3:20 min');
    expect(fmtDuration(7800)).toBe('2 h 10 min');
  });
});
