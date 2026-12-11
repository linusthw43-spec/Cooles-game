// Host, settings and the pure render helpers of the foundation (ARCHITECTURE 13.1, 13.4, 14.2, 17).
import { describe, expect, it } from 'vitest';
import type { AppEvent, Platform, SyncStore } from '../../src/core';
import { SAVE_KEYS, createGameHost, fromBase64, toBase64 } from '../../src/app/GameHost';
import { DEFAULT_SETTINGS, normalizeSettings } from '../../src/app/settings';
import { QUALITY } from '../../src/render/shared/quality';
import { selectLod0, selectVisible, snapCell } from '../../src/render/world/lod';
import { parseSave } from '../../src/sim/save';
import { makeTestContent } from '../fixtures';

function fakePlatform(): Platform & { data: Map<string, string>; clock: { now: number }; fire(kind: 'pause' | 'resume'): void } {
  const data = new Map<string, string>();
  const clock = { now: 1_000_000 };
  const storage: SyncStore = { get: (k) => data.get(k) ?? null, set: (k, v) => { data.set(k, v); return true; }, remove: (k) => { data.delete(k); } };
  const hooks = { pause: [] as (() => void)[], resume: [] as (() => void)[] };
  return {
    kind: 'web', now: () => clock.now, storage, mirror: null,
    haptics: { tap: () => {}, impact: () => {}, success: () => {} },
    lifecycle: { onPause: (f) => { hooks.pause.push(f); }, onResume: (f) => { hooks.resume.push(f); }, onBack: () => {} },
    share: null, safeArea: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
    data, clock, fire: (kind) => { for (const f of hooks[kind]) f(); },
  };
}

/** A cell next to the Leuchtfeuer where the real placement rules accept the building (lit, explored, free). */
function freeCell(host: { view: { state: { buildings: { list: readonly { type: string; x: number; y: number }[] } }; q: { city: { canPlace(b: 'lichtmast', x: number, y: number, rot: 0): { ok: boolean } } } } }, building: 'lichtmast'): { x: number; y: number } {
  const beacon = host.view.state.buildings.list.find((b) => b.type === 'leuchtfeuer')!;
  for (let r = 2; r < 12; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (host.view.q.city.canPlace(building, beacon.x + dx, beacon.y + dy, 0).ok) return { x: beacon.x + dx, y: beacon.y + dy };
      }
    }
  }
  throw new Error('no free cell near the Leuchtfeuer');
}

describe('GameHost', () => {
  it('always holds a sim: the attract sim rejects commands and is never saved', async () => {
    const platform = fakePlatform();
    const host = await createGameHost(platform, makeTestContent(), { test: false });
    expect(host.mode).toBe('attract');
    expect(host.view.state.time.tick).toBe(40);
    expect(host.view.state.seed).toBe(31);
    expect(host.dispatch({ type: 'game/pause', paused: true })).toEqual({ ok: false, reason: 'locked' });
    host.saveNow();
    expect(host.hasSave()).toBe(false);
    expect(platform.data.size).toBe(0);
  });

  it('new game, save, continue in a new host: equal hash and a measured offline gap', async () => {
    const platform = fakePlatform();
    const content = makeTestContent();
    const host = await createGameHost(platform, content, { test: false, seed: 5 });
    const seen: AppEvent['type'][] = [];
    host.app.onAny((ev) => seen.push(ev.type));
    const sim: string[] = [];
    host.events.onAny((ev) => sim.push(ev.type));
    host.newGame({ title: 'lichtwartin', difficulty: 'gelassen' });
    expect(host.mode).toBe('game');
    expect(seen).toEqual(['app/simReplaced', 'app/saved']);
    expect(sim).toContain('game/started');
    expect(host.view.state.seed).toBe(5);
    const spot = freeCell(host, 'lichtmast');
    expect(host.dispatch({ type: 'build/place', building: 'lichtmast', x: spot.x, y: spot.y, rot: 0 }).ok).toBe(true);
    expect(sim).toContain('building/placed');
    for (let i = 0; i < 4; i++) expect(host.step(250)).toBeCloseTo(0);   // one tick per 250 ms; a longer frame is clamped to 250 ms
    expect(host.step(1000)).toBeCloseTo(0);
    expect(host.view.state.time.tick).toBe(5);
    host.step(100);
    expect(host.step(25)).toBeCloseTo(0.5);
    host.step(125);
    expect(host.view.state.time.tick).toBe(6);
    host.saveNow();
    const hash = host.hash();
    const env = parseSave(platform.data.get(SAVE_KEYS.main)!);
    expect(env.ok && env.env.savedAtMs).toBe(1_000_000);
    expect(platform.data.has(SAVE_KEYS.mainBak)).toBe(true);

    platform.clock.now += 3 * 3_600_000;                       // three hours later, new process
    const again = await createGameHost(platform, content, { test: false });
    expect(again.mode).toBe('attract');
    expect(again.hasSave('main')).toBe(true);
    expect(again.hasSave('branch')).toBe(false);
    const offline: AppEvent[] = [];
    again.app.on('app/offline', (ev) => offline.push(ev));
    const before = parseSave(platform.data.get(SAVE_KEYS.main)!);
    expect(again.continueGame()).toBe(true);
    expect(again.mode).toBe('game');
    expect(offline.length).toBe(1);
    expect(again.view.state.settings.title).toBe('lichtwartin');
    expect(again.view.state.time.tick).toBeGreaterThan(6 + 3 * 3600 * 4);
    expect(again.view.clock.tick).toBe(0);                     // the day clock is still held and did not move
    expect(before.ok && before.env.state.time.tick).toBe(6);
    expect(hash).toMatch(/^[0-9a-f]{16}$/);
  });

  it('continue without a gap restores the exact hash; pause/resume measures the gap in memory', async () => {
    const platform = fakePlatform();
    const content = makeTestContent();
    const host = await createGameHost(platform, content, { test: false });
    host.newGame({ title: 'lichtwart', difficulty: 'standard', seed: 9 });
    host.step(250);
    host.step(250);
    host.saveNow();
    const hash = host.hash();
    const again = await createGameHost(platform, content, { test: false });
    expect(again.continueGame('main')).toBe(true);
    expect(again.hash()).toBe(hash);

    const events: AppEvent['type'][] = [];
    again.app.onAny((ev) => events.push(ev.type));
    platform.fire('pause');
    platform.clock.now += 60_000;                              // a short app switch is ordinary play
    platform.fire('resume');
    expect(events).toEqual(['app/saved', 'app/pause', 'app/resume']);
    expect(again.view.state.time.tick).toBe(2 + 240);
    platform.fire('pause');
    platform.clock.now -= 5_000_000;                           // a clock set backwards gives 0
    platform.fire('resume');
    expect(again.view.state.time.tick).toBe(2 + 240);
  });

  it('exports and imports a save as text, refuses garbage, and resets to the attract sim', async () => {
    const platform = fakePlatform();
    const content = makeTestContent();
    const host = await createGameHost(platform, content, { test: true });
    host.newGame({ title: 'lichtwart', difficulty: 'standard', seed: 3 });
    host.dispatch({ type: 'debug/grant', bundle: { schrott: 77 } });
    host.advance(12);
    const text = host.exportSave();
    const hash = host.hash();
    expect(fromBase64(text)).toContain('"app":"afterlight"');
    host.dispatch({ type: 'debug/grant', bundle: { schrott: 5 } });
    expect(host.hash()).not.toBe(hash);
    expect(host.importSave('not a save')).toEqual({ ok: false, error: 'parse' });
    expect(host.importSave(toBase64('{"app":"other"}'))).toEqual({ ok: false, error: 'app' });
    expect(host.importSave(text)).toEqual({ ok: true });
    expect(host.hash()).toBe(hash);
    expect(host.step(5000)).toBe(0);                           // test mode: the clock only advances through the hook
    expect(host.view.state.time.tick).toBe(12);
    host.resetAll();
    expect(host.mode).toBe('attract');
    expect(host.hasSave()).toBe(false);
    expect([...platform.data.keys()].filter((k) => k.startsWith('afterlight/save'))).toEqual([]);
  });

  it('a corrupt main save falls back to the previous good one', async () => {
    const platform = fakePlatform();
    const content = makeTestContent();
    const host = await createGameHost(platform, content, { test: false });
    host.newGame({ title: 'lichtwart', difficulty: 'standard', seed: 3 });
    host.step(250);
    host.saveNow();
    platform.data.set(SAVE_KEYS.main, platform.data.get(SAVE_KEYS.main)!.replace('"seed":3', '"seed":4'));
    const again = await createGameHost(platform, content, { test: false });
    expect(again.hasSave()).toBe(true);
    expect(again.continueGame()).toBe(true);
    expect(again.view.state.seed).toBe(3);
  });

  it('settings are validated, stored and announced', async () => {
    const platform = fakePlatform();
    const host = await createGameHost(platform, makeTestContent(), { test: false });
    expect(host.settings).toEqual(DEFAULT_SETTINGS);
    const seen: AppEvent[] = [];
    host.app.on('app/settings', (ev) => seen.push(ev));
    host.setSettings({ fps: 30, music: 7, textScale: 2 as never });
    expect(host.settings).toMatchObject({ fps: 30, music: 1, textScale: 1 });
    expect(seen.length).toBe(1);
    expect(normalizeSettings(JSON.parse(platform.data.get('afterlight/settings')!))).toEqual(host.settings);
    expect(normalizeSettings('nonsense')).toEqual(DEFAULT_SETTINGS);
  });
});

describe('render helpers', () => {
  it('LOD0 selection follows the binding rule of 14.2', () => {
    const cam = { tx: 64, tz: 64, distance: 40 };
    const visible = selectVisible(cam);
    expect(visible.length).toBeGreaterThan(0);
    for (const preset of ['low', 'medium', 'high'] as const) {
      const q = QUALITY[preset];
      const lod0 = selectLod0(visible, cam, q);
      expect(lod0.length).toBeLessThanOrEqual(q.lod0MaxChunks);
      expect(lod0.every((c) => visible.includes(c))).toBe(true);
      expect(lod0.every((c) => Math.max(Math.abs((c % 8) - 4), Math.abs(Math.floor(c / 8) - 4)) <= q.lod0Radius)).toBe(true);
      expect(selectLod0(visible, { ...cam, distance: q.lod0Distance + 1 }, q)).toEqual([]);
    }
    expect(selectLod0(selectVisible({ tx: 72, tz: 72, distance: 40 }), { tx: 72, tz: 72, distance: 40 }, QUALITY.low)[0]).toBe(4 * 8 + 4);     // nearest first
  });

  it('placement snapping takes the raw cell, then the nearest valid neighbour, else the failing raw cell', () => {
    const only = (ox: number, oy: number) => (x: number, y: number) => ({ ok: x === ox && y === oy, x, y });
    expect(snapCell(5, 5, only(5, 5))).toMatchObject({ x: 5, y: 5 });
    expect(snapCell(5, 5, only(6, 5))).toMatchObject({ x: 6, y: 5 });
    expect(snapCell(5, 5, only(4, 4))).toMatchObject({ x: 4, y: 4 });
    expect(snapCell(5, 5, only(9, 9))).toMatchObject({ x: 5, y: 5, check: { ok: false } });
  });
});
