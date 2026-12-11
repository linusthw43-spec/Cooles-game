// Prologue bot (ARCHITECTURE 19, GAME_DESIGN 18): no Rückzug, no light shortage, never more than 45 s without an affordable
// next step, the first Echo and the first expedition before minute 6, the day clock held until the Speicherbank step.
import { describe, expect, it } from 'vitest';
import { TICKS_PER_MIN } from './harness';
import { playPrologue } from './prologueBot';

describe('prologue bot', () => {
  const runs = [7, 11, 23].map((seed) => [seed, playPrologue(seed)] as const);

  it.each(runs)('seed %i: the prologue ends in chapter 1 with every step done', (_seed, run) => {
    expect(run.done, JSON.stringify(run.steps)).toBe(true);
    expect(run.sim.state.story.chapter).toBeGreaterThanOrEqual(1);
    expect(run.steps.map((s) => s[0])).toEqual(run.sim.content.tutorial.map((s) => s.id));
  });

  it.each(runs)('seed %i: first Echo and first expedition before minute 6', (_seed, run) => {
    expect(run.echoTick).not.toBeNull();
    expect(run.launchTick).not.toBeNull();
    expect(run.echoTick!).toBeLessThan(6 * TICKS_PER_MIN);
    expect(run.launchTick!).toBeLessThan(6 * TICKS_PER_MIN);
  });

  it.each(runs)('seed %i: no Rückzug, no light shortage, never more than 45 s without an affordable next step', (_seed, run) => {
    expect(run.rueckzug).toBe(false);
    expect(run.lightShortage).toBe(false);
    expect(run.maxWaitSec, `waited in step ${run.waitStep}`).toBeLessThanOrEqual(45);
  });

  it.each(runs)('seed %i: the day clock stands still until the Speicherbank step', (_seed, run) => {
    const order = run.sim.content.tutorial.map((s) => s.id);
    expect(run.clockHeldUntil).not.toBeNull();
    expect(order.indexOf(run.clockHeldUntil!)).toBeGreaterThan(order.indexOf('speicher'));
  });
});
