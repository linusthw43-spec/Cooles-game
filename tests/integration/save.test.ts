// Saves with real systems and real content (ARCHITECTURE 17.1, 19): round trips, the late-game size budget, CRC and
// .bak fallback through the host, migrations and the committed save fixture of format v1.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SAVE_VERSION } from '../../src/core';
import type { GameState } from '../../src/core';
import { content } from '../../src/content';
import { SAVE_KEYS, createGameHost, fromBase64 } from '../../src/app/GameHost';
import { applyFixture } from '../../src/app/fixtures';
import { createGameSim } from '../../src/sim';
import { MIGRATIONS, crc32, migrate, parseSave, sanitize, serialize } from '../../src/sim/save';
import { fakePlatform } from './harness';
import { playPrologue } from './prologueBot';

// Wall-clock budgets are measured on a developer machine; shared CI runners are slower and noisier.
const CI_SLACK = process.env.CI ? 3 : 1;

const META = { nowMs: 1, hiddenAtMs: null, build: 'test' };

function reload(state: GameState): ReturnType<typeof createGameSim> {
  const parsed = parseSave(serialize(state, META));
  if (!parsed.ok) throw new Error(parsed.error);
  return createGameSim(content, { load: sanitize(migrate(parsed.env).state, content) }, { debug: true });
}

async function lateHost(): Promise<Awaited<ReturnType<typeof createGameHost>>> {
  const host = await createGameHost(fakePlatform(), content, { test: true, seed: 9 });
  applyFixture(host, 'late', 9);
  return host;
}

describe('save round trips with the real systems', () => {
  it('after the prologue: serialize -> parse -> sanitize -> load gives the same hash, and both cities run on identically', () => {
    const run = playPrologue(5, 20);
    const sim = run.sim;
    const loaded = reload(sim.snapshot());
    expect(loaded.hash()).toBe(sim.hash());
    sim.advance(480);
    loaded.advance(480);
    expect(loaded.hash()).toBe(sim.hash());
  });

  it('the late-game fixture stays under 300 KB and reloads with the same hash', async () => {
    const host = await lateHost();
    expect(host.view.state.story.chapter).toBeGreaterThanOrEqual(6);
    const text = fromBase64(host.exportSave())!;
    expect(text.length).toBeLessThan(300 * 1024);
    const parsed = parseSave(text);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const loaded = createGameSim(content, { load: sanitize(parsed.env.state, content) }, { debug: true });
    expect(loaded.hash()).toBe(host.hash());
  });

  it('a late-game save is written in under 10 ms', async () => {
    const host = await lateHost();
    const state = host.view.state as GameState;
    const t0 = performance.now();
    for (let i = 0; i < 5; i++) serialize(state, META);
    expect((performance.now() - t0) / 5).toBeLessThan(10 * CI_SLACK);
  });
});

describe('damaged saves and the .bak fallback', () => {
  it('parseSave names the failure: parse, app, crc, newer', () => {
    const good = serialize(playPrologue(3, 1).sim.snapshot(), META);
    expect(parseSave('{').ok).toBe(false);
    expect(parseSave('{"app":"other"}')).toEqual({ ok: false, error: 'app' });
    expect(parseSave(good.replace('"residents":', '"residents" :').replace(/"seed":(\d+)/, (_m, n: string) => `"seed":${Number(n) + 1}`))).toEqual({ ok: false, error: 'crc' });
    expect(parseSave(good.replace(`"v":${SAVE_VERSION},`, `"v":${SAVE_VERSION + 1},`))).toEqual({ ok: false, error: 'newer' });
  });

  it('a corrupt main save falls back to main.bak in a new host', async () => {
    const platform = fakePlatform();
    const host = await createGameHost(platform, content, { test: true, seed: 4 });
    host.newGame({ title: 'lichtwartin', difficulty: 'standard' });
    host.advance(40);
    host.saveNow();
    const first = host.hash();
    host.advance(40);
    host.saveNow();                                   // main = second save, main.bak = first save
    platform.data.set(SAVE_KEYS.main, platform.data.get(SAVE_KEYS.main)!.slice(0, -40));
    const next = await createGameHost(platform, content, { test: true, seed: 4 });
    expect(next.hasSave()).toBe(true);
    expect(next.continueGame()).toBe(true);
    expect(next.hash()).toBe(first);
  });
});

describe('migrations and the committed v1 fixture', () => {
  it('every version below SAVE_VERSION has a migration step or needs none (v1 is the first released format)', () => {
    for (const v of Object.keys(MIGRATIONS).map(Number)) expect(v).toBeLessThan(SAVE_VERSION);
    expect(SAVE_VERSION).toBe(1);
  });

  it('the v1 fixture parses, keeps its CRC, sanitizes, loads and runs', () => {
    const text = readFileSync(resolve(__dirname, 'saves', 'v1-prologue.json'), 'utf8');
    const parsed = parseSave(text);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.env.crc).toBe(crc32(JSON.stringify(parsed.env.state)));
    const env = migrate(parsed.env);
    expect(env.v).toBe(SAVE_VERSION);
    const sim = createGameSim(content, { load: sanitize(env.state, content) }, { debug: true });
    expect(sim.state.story.chapter).toBe(parsed.env.state.story.chapter);
    expect(sim.state.buildings.list.length).toBe(parsed.env.state.buildings.list.length);
    expect(sim.q.economy.housing().residents).toBe(parsed.env.state.pop.residents);
    const h = sim.hash();
    expect(reload(sim.snapshot()).hash()).toBe(h);
    expect(() => sim.advance(960)).not.toThrow();
  });

  it('sanitize repairs a save with unknown ids and missing slices without throwing', () => {
    const state = JSON.parse(JSON.stringify(playPrologue(8, 4).sim.snapshot())) as GameState;
    (state.buildings.list as unknown as Record<string, unknown>[]).push({ ...state.buildings.list[0]!, id: 9999, type: 'abgerissen' });
    state.research.done.push('xx_unknown');
    delete (state as unknown as Record<string, unknown>).weather;
    state.story.ending = 'gibtsnicht' as GameState['story']['ending'];
    const out = sanitize(state, content);
    expect(out.buildings.list.some((b) => b.id === 9999)).toBe(false);
    expect(out.research.done).not.toContain('xx_unknown');
    expect(out.story.ending).toBeNull();
    expect(() => createGameSim(content, { load: out }, { debug: true }).advance(40)).not.toThrow();
  });
});
