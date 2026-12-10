// Quality selection and the dynamic degradation ladder (ARCHITECTURE 18) as a pure state machine.
import { describe, expect, it } from 'vitest';
import { QUALITY } from '../../src/render/shared';
import { classifyBenchmark, createLadder, effectiveQuality, median, stepLadder, targetMs } from '../../src/render/world/quality';
import type { LadderState } from '../../src/render/world/quality';

/** Runs the ladder for `sec` seconds at a constant frame time; returns the number of changes. */
function run(l: LadderState, sec: number, frameMs: number, o: { busyMs?: number; userFps?: 30 | 60 } = {}): number {
  let changes = 0;
  const dt = 0.1;
  for (let t = 0; t < sec - 1e-9; t += dt) if (stepLadder(l, { frameMs, busyMs: o.busyMs ?? frameMs, dtSec: dt, userFps: o.userFps ?? 60 })) changes++;
  return changes;
}

describe('boot benchmark', () => {
  it('classifies the frame-time median: <= 12 ms high, <= 20 ms medium, else low', () => {
    expect(classifyBenchmark(8)).toBe('high');
    expect(classifyBenchmark(12)).toBe('high');
    expect(classifyBenchmark(12.1)).toBe('medium');
    expect(classifyBenchmark(20)).toBe('medium');
    expect(classifyBenchmark(20.1)).toBe('low');
  });
  it('median ignores outliers', () => {
    expect(median([])).toBe(0);
    expect(median([5])).toBe(5);
    expect(median([9, 200, 10, 11, 8])).toBe(10);
    expect(median([10, 12, 300, 11])).toBe(11.5);
  });
});

describe('degradation', () => {
  it('does nothing at the target', () => {
    const l = createLadder('medium', true);
    expect(run(l, 30, 16.7, { busyMs: 12 })).toBe(0);
    expect(effectiveQuality(l)).toBe(QUALITY.medium);
  });

  it('steps down in the fixed order, one step per 2 s above target + 10 %', () => {
    const l = createLadder('medium', false);
    expect(run(l, 1.9, 22)).toBe(0);
    expect(run(l, 0.2, 22)).toBe(1);
    expect([l.shadowsOff, l.fogOne, l.scale]).toEqual([true, false, 1]);
    expect(effectiveQuality(l).shadowTaps).toBe(0);
    expect(effectiveQuality(l).fogSheets).toBe(2);
    run(l, 2, 22);
    expect([l.shadowsOff, l.fogOne, l.scale]).toEqual([true, true, 1]);
    expect(effectiveQuality(l).fogSheets).toBe(1);
    run(l, 2, 22);
    expect(l.scale).toBeCloseTo(0.9, 9);
    run(l, 6, 22);
    expect(l.scale).toBeCloseTo(0.6, 9);
    run(l, 60, 22);
    expect(l.scale).toBeCloseTo(QUALITY.medium.minScale, 9);            // never below minScale
  });

  it('a frame time just inside the 10 % tolerance never degrades', () => {
    const l = createLadder('high', true);
    expect(run(l, 60, 16.7 * 1.09, { busyMs: 16 })).toBe(0);
  });

  it('a manual preset never changes preset and never caps the frame rate', () => {
    const l = createLadder('high', false);
    run(l, 300, 50);
    expect(l.preset).toBe('high');
    expect(l.fpsCap).toBe(60);
    expect(l.scale).toBeCloseTo(0.6, 9);
  });

  it('auto drops one preset after 5 more seconds, then caps at 30 fps at low and minScale', () => {
    const l = createLadder('medium', true);
    run(l, 2 + 2 + 4 * 2, 40);                                           // shadows, fog, 4 resolution steps
    expect([l.preset, l.scale]).toEqual(['medium', 0.6]);
    run(l, 4.5, 40);
    expect(l.preset).toBe('medium');
    run(l, 1, 40);
    expect(l.preset).toBe('low');
    expect(l.fpsCap).toBe(60);
    run(l, 6, 40);
    expect(l.fpsCap).toBe(30);
    expect(targetMs(l, 60)).toBeCloseTo(33.33, 1);
    expect(run(l, 60, 40)).toBe(0);                                      // nothing left to take away
  });

  it('with Settings.fps = 30 the target is 33.3 ms and the ladder never adds its own cap', () => {
    const l = createLadder('low', true);
    expect(run(l, 30, 30, { userFps: 30, busyMs: 28 })).toBe(0);
    run(l, 300, 60, { userFps: 30 });
    expect(l.fpsCap).toBe(60);
    expect(l.scale).toBeCloseTo(0.6, 9);
  });
});

describe('recovery', () => {
  const degraded = (): LadderState => {
    const l = createLadder('medium', true);
    run(l, 40, 40);
    expect([l.preset, l.fpsCap, l.scale, l.shadowsOff, l.fogOne]).toEqual(['low', 30, 0.6, true, true]);
    return l;
  };

  it('climbs the same ladder upward, one step per 5 s below 80 % of the target, and stops at the base preset', () => {
    const l = degraded();
    l.holdSec = 5; l.sinceUpSec = 999;
    expect(run(l, 4.8, 10)).toBe(0);
    run(l, 0.4, 10);
    expect(l.fpsCap).toBe(60);
    expect(l.preset).toBe('low');
    run(l, 5.2, 8);
    expect(l.preset).toBe('medium');
    expect(l.scale).toBeCloseTo(0.6, 9);
    run(l, 4 * 5.2, 8);
    expect(l.scale).toBeCloseTo(1, 9);
    expect(l.fogOne).toBe(true);
    run(l, 5.2, 8);
    expect(l.fogOne).toBe(false);
    expect(l.shadowsOff).toBe(true);
    run(l, 5.2, 8);
    expect(l.shadowsOff).toBe(false);
    expect(run(l, 60, 8)).toBe(0);
    expect(l.preset).toBe('medium');                                      // never above what the benchmark chose
  });

  it('under vsync an idle main thread counts as headroom, a busy one does not', () => {
    const busy = degraded();
    busy.fpsCap = 60;
    expect(run(busy, 30, 16.7, { busyMs: 14 })).toBe(0);
    const idle = degraded();
    idle.fpsCap = 60;
    expect(run(idle, 30, 16.7, { busyMs: 3 })).toBeGreaterThan(0);
  });

  it('a step up that does not hold doubles the waiting time', () => {
    const l = createLadder('medium', false);
    run(l, 2.1, 25);
    expect(l.shadowsOff).toBe(true);
    run(l, 5.1, 8);
    expect(l.shadowsOff).toBe(false);
    run(l, 2.1, 25);                                                      // too slow again right away
    expect(l.shadowsOff).toBe(true);
    expect(l.holdSec).toBe(10);
    run(l, 9, 8);
    expect(l.shadowsOff).toBe(true);
    run(l, 1.2, 8);
    expect(l.shadowsOff).toBe(false);
  });
});

describe('effectiveQuality', () => {
  it('only reduces shadow taps and fog sheets; budgets and LOD stay those of the preset', () => {
    const l = createLadder('high', true);
    l.shadowsOff = true; l.fogOne = true;
    const q = effectiveQuality(l);
    expect(q).toMatchObject({ preset: 'high', shadowTaps: 0, fogSheets: 1, lod0MaxChunks: QUALITY.high.lod0MaxChunks, maxDrawCalls: 150, bloom: true });
    expect(QUALITY.high.shadowTaps).toBe(8);                              // the shared constant is not mutated
  });
});
