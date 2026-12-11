// GameHost (ARCHITECTURE 13.1, 17): owns the sim, the save slots, bookmarks, settings and the offline gap.
// The host always holds a sim; before a game is started or loaded it is the attract sim.
import { OFFLINE_ELAPSED_MAX_MS, TICK_MS } from '../core/constants';
import { EventBus } from '../core/bus';
import type { Command } from '../core/commands';
import type { ContentDB } from '../core/content';
import type { SimEvent } from '../core/events';
import type { AppEvent, BookmarkId, GamePort, Platform, Settings } from '../core/ports';
import type { CommandResult, LegacyCarry, NewGameOptions, OfflineSummary, Sim } from '../core/sim';
import type { GameState } from '../core/state';
import { createGameSim } from '../sim';
import { migrate, parseSave, sanitize, serialize } from '../sim/save';
import type { SaveEnvelope } from '../sim/save';
import { loadSettings, normalizeSettings, storeSettings } from './settings';

export const SAVE_KEYS = {
  main: 'afterlight/save/main', mainBak: 'afterlight/save/main.bak', branch: 'afterlight/save/branch',
  kapitel: 'afterlight/bookmark/kapitel', vorabend: 'afterlight/bookmark/vorabend', legacy: 'afterlight/legacy',
} as const;
type SaveKey = (typeof SAVE_KEYS)[keyof typeof SAVE_KEYS];

const BUILD: string = typeof __AFTERLIGHT_BUILD__ === 'string' ? __AFTERLIGHT_BUILD__ : 'dev';
const AUTOSAVE_MS = 30_000;
const MAX_TICKS_PER_FRAME = 8;
const ATTRACT: NewGameOptions = { seed: 31, nowMs: 0, title: 'lichtwart', difficulty: 'standard' };

/** The GamePort plus the controls the composition root needs to drive it (loop, test hook). */
export interface GameHost extends GamePort {
  /** Advances real time: runs due ticks (never in test mode), delivers events, autosaves. Returns the interpolation alpha. */
  step(dtMs: number): number;
  advance(ticks: number): void;                       // test hook: explicit ticks
  hash(): string;
  offline(ms: number): OfflineSummary;                // test hook: pretend the app was away for ms
}

export function toBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
export function fromBase64(b64: string): string | null {
  try {
    const bin = atob(b64.replace(/\s+/g, ''));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

/** parse → crc → migrate → sanitize (17.1). Returns null for anything that cannot be loaded. */
export function readEnvelope(text: string | null, content: ContentDB): SaveEnvelope | null {
  if (!text) return null;
  const parsed = parseSave(text);
  if (!parsed.ok) return null;
  try {
    const env = migrate(parsed.env);
    return { ...env, state: sanitize(env.state, content) };
  } catch {
    return null;
  }
}

export async function createGameHost(platform: Platform, content: ContentDB, opts: { test: boolean; seed?: number; fixture?: string }): Promise<GameHost> {
  // ---- boot: read every key from both stores, keep the newer valid copy (13.4)
  const saves = new Map<SaveKey, SaveEnvelope>();
  const raw = new Map<SaveKey, string>();
  for (const key of Object.values(SAVE_KEYS)) {
    if (key === SAVE_KEYS.legacy) continue;
    const primaryText = platform.storage.get(key);
    let mirrorText: string | null = null;
    if (platform.mirror) { try { mirrorText = await platform.mirror.get(key); } catch { mirrorText = null; } }
    const a = readEnvelope(primaryText, content);
    const b = readEnvelope(mirrorText, content);
    const best = a && b ? (b.savedAtMs > a.savedAtMs ? b : a) : a ?? b;
    if (!best) continue;
    saves.set(key, best);
    raw.set(key, best === a ? primaryText! : mirrorText!);
    if (best === b) platform.storage.set(key, mirrorText!);          // heal the primary store from the mirror
  }
  if (!saves.has(SAVE_KEYS.main) && saves.has(SAVE_KEYS.mainBak)) {   // corrupt main: fall back to the previous good save
    saves.set(SAVE_KEYS.main, saves.get(SAVE_KEYS.mainBak)!);
    raw.set(SAVE_KEYS.main, raw.get(SAVE_KEYS.mainBak)!);
  }

  let settings: Settings = loadSettings(platform);
  const events = new EventBus<SimEvent>();
  const app = new EventBus<AppEvent>();

  let sim: Sim = createGameSim(content, { new: ATTRACT });
  sim.advance(40);
  sim.drainEvents();
  let mode: 'attract' | 'game' = 'attract';
  let slot: 'main' | 'branch' = 'main';
  let dirty = false;
  let acc = 0;
  let sinceSave = 0;
  let hiddenAtMs: number | null = null;

  const slotKey = (s: 'main' | 'branch'): SaveKey => (s === 'main' ? SAVE_KEYS.main : SAVE_KEYS.branch);
  function write(key: SaveKey, text: string, env: SaveEnvelope | null): void {
    platform.storage.set(key, text);                                 // synchronous primary first (13.4)
    platform.mirror?.set(key, text).catch(() => { /* best effort */ });
    raw.set(key, text);
    if (env) saves.set(key, env);
  }
  function remove(key: string): void {
    platform.storage.remove(key);
    platform.mirror?.remove(key).catch(() => { /* best effort */ });
    saves.delete(key as SaveKey);
    raw.delete(key as SaveKey);
  }
  function envelopeNow(hidden: number | null): { text: string; env: SaveEnvelope } {
    const state = sim.snapshot();
    const nowMs = platform.now();
    const text = serialize(state, { nowMs, hiddenAtMs: hidden, build: BUILD });
    const parsed = parseSave(text);
    const env: SaveEnvelope = parsed.ok ? parsed.env : { app: 'afterlight', v: state.v, build: BUILD, savedAtMs: nowMs, hiddenAtMs: hidden, crc: '', state };
    return { text, env };
  }
  function writeBookmark(id: BookmarkId): void {
    const { text, env } = envelopeNow(null);
    write(id === 'kapitel' ? SAVE_KEYS.kapitel : SAVE_KEYS.vorabend, text, env);
  }
  function pump(): void {
    const list = sim.drainEvents();
    if (list.length === 0) return;
    if (mode === 'game') dirty = true;
    for (const ev of list) {
      if (mode === 'game') {
        if (ev.type === 'story/chapter') writeBookmark('kapitel');
        else if (ev.type === 'story/assembly') writeBookmark('vorabend');
      }
      events.emit(ev);
    }
  }
  function replace(next: Sim, nextMode: 'attract' | 'game', nextSlot: 'main' | 'branch'): void {
    sim = next;
    mode = nextMode;
    slot = nextSlot;
    acc = 0;
    sinceSave = 0;
    dirty = nextMode === 'game';
    app.emit({ type: 'app/simReplaced', mode });
    pump();                                                           // game/started | game/loaded and everything the first ticks produced
  }
  function gap(sinceMs: number): number {
    return Math.max(0, Math.min(OFFLINE_ELAPSED_MAX_MS, platform.now() - sinceMs));
  }
  function runOffline(elapsedMs: number): OfflineSummary {
    const summary = sim.applyOffline(elapsedMs);
    pump();
    if (!summary.simulated) app.emit({ type: 'app/offline', summary });
    return summary;
  }
  function loadEnvelope(env: SaveEnvelope, into: 'main' | 'branch', measureGap: boolean): boolean {
    let next: Sim;
    try {
      next = createGameSim(content, { load: JSON.parse(JSON.stringify(env.state)) as GameState }, { debug: opts.test });
    } catch {
      return false;
    }
    replace(next, 'game', into);
    if (measureGap && !opts.test) runOffline(gap(env.hiddenAtMs ?? env.savedAtMs));
    return true;
  }
  function legacyCarry(perks: string[], eide: string[]): LegacyCarry {
    const s = sim.state;
    const ending = s.story.ending;
    // q.narrative.legacy().points = the carried balance plus what this run earned; the perks bought now are paid from it (12.4)
    const known = new Set(content.legacyPerks.map((p) => p.id));
    const bought = [...new Set(perks)].filter((id) => known.has(id));
    const sworn = [...new Set(eide)].filter((id) => content.eide.some((e) => e.id === id));
    const spent = bought.reduce((sum, id) => sum + (content.legacyPerks.find((p) => p.id === id)?.cost ?? 0), 0);
    const points = Math.max(0, Math.floor(sim.q.narrative.legacy().points) - spent);
    return {
      run: s.legacy.run + 1, perks: bought, eide: sworn, points,
      endingsSeen: ending && !s.legacy.endingsSeen.includes(ending) ? [...s.legacy.endingsSeen, ending] : [...s.legacy.endingsSeen],
      codex: JSON.parse(JSON.stringify(s.codex)) as LegacyCarry['codex'],
      echos: JSON.parse(JSON.stringify(s.story.echos)) as LegacyCarry['echos'],
      constellations: { ...s.story.constellations },
    };
  }
  function start(title: 'lichtwart' | 'lichtwartin', difficulty: NewGameOptions['difficulty'], seed: number | undefined, legacy?: LegacyCarry): void {
    const nowMs = platform.now();
    const picked = seed ?? opts.seed ?? ((nowMs ^ (nowMs / 0x100000000)) >>> 0) % 2_000_000_000;
    const next = createGameSim(content, { new: { seed: picked, nowMs, title, difficulty, ...(legacy ? { legacy } : {}) } }, { debug: opts.test });
    replace(next, 'game', 'main');
    host.saveNow();
  }

  const host: GameHost = {
    get view() { return sim; },
    get mode() { return mode; },
    get slot() { return slot; },
    can(cmd: Command): CommandResult {
      return mode === 'attract' ? { ok: false, reason: 'locked' } : sim.can(cmd);
    },
    dispatch(cmd: Command): CommandResult {
      if (mode === 'attract') return { ok: false, reason: 'locked' };
      const res = sim.dispatch(cmd);
      if (res.ok) dirty = true;
      pump();
      return res;
    },
    events, app,
    get settings() { return settings; },
    setSettings(patch) {
      settings = normalizeSettings({ ...settings, ...patch });
      storeSettings(platform, settings);
      app.emit({ type: 'app/settings', settings });
    },
    hasSave: (s = 'main') => saves.has(slotKey(s)),
    continueGame(s = 'main') {
      const env = saves.get(slotKey(s));
      if (!env) return false;
      if (mode === 'game') host.saveNow();
      return loadEnvelope(env, s, true);
    },
    newGame(o) { start(o.title, o.difficulty, o.seed); },
    startLegacy(perks, eide) {
      if (mode !== 'game') return;                                    // a legacy run continues a city, never the attract sim
      host.saveNow();                                                 // the finished city stays in main.bak behind the new run
      const carry = legacyCarry(perks, eide);
      const text = JSON.stringify(carry);
      platform.storage.set(SAVE_KEYS.legacy, text);
      platform.mirror?.set(SAVE_KEYS.legacy, text).catch(() => { /* best effort */ });
      start(sim.state.settings.title, sim.state.settings.difficulty, undefined, carry);
    },
    bookmarks() {
      const out: { id: BookmarkId; chapter: number; savedAtMs: number }[] = [];
      for (const id of ['kapitel', 'vorabend'] as const) {
        const env = saves.get(id === 'kapitel' ? SAVE_KEYS.kapitel : SAVE_KEYS.vorabend);
        if (env) out.push({ id, chapter: env.state.story.chapter, savedAtMs: env.savedAtMs });
      }
      return out;
    },
    loadBookmark(id) {
      const env = saves.get(id === 'kapitel' ? SAVE_KEYS.kapitel : SAVE_KEYS.vorabend);
      if (!env) return false;
      if (mode === 'game') host.saveNow();                           // the running city is saved first and stays untouched
      if (!loadEnvelope(env, 'branch', false)) return false;
      host.saveNow();
      return true;
    },
    exportSave() {
      if (mode === 'game') return toBase64(envelopeNow(hiddenAtMs).text);
      const text = raw.get(SAVE_KEYS.main);
      return text ? toBase64(text) : '';
    },
    importSave(text) {
      const decoded = fromBase64(text.trim());
      if (decoded === null) return { ok: false, error: 'parse' };
      const parsed = parseSave(decoded);
      if (!parsed.ok) return { ok: false, error: parsed.error };
      const env = readEnvelope(decoded, content);
      if (!env) return { ok: false, error: 'parse' };
      const before = raw.get(SAVE_KEYS.main);
      if (before) write(SAVE_KEYS.mainBak, before, saves.get(SAVE_KEYS.main) ?? null);
      write(SAVE_KEYS.main, decoded, env);
      return loadEnvelope(env, 'main', false) ? { ok: true } : { ok: false, error: 'parse' };
    },
    resetAll() {
      for (const key of Object.values(SAVE_KEYS)) remove(key);
      const next = createGameSim(content, { new: ATTRACT });
      next.advance(40);
      next.drainEvents();
      replace(next, 'attract', 'main');
    },
    saveNow() {
      if (mode !== 'game') return;
      const key = slotKey(slot);
      const previous = raw.get(key);
      if (slot === 'main' && previous) write(SAVE_KEYS.mainBak, previous, saves.get(key) ?? null);
      const { text, env } = envelopeNow(hiddenAtMs);
      write(key, text, env);
      dirty = false;
      sinceSave = 0;
      app.emit({ type: 'app/saved' });
    },
    step(dtMs) {
      if (opts.test) { pump(); return 0; }                            // in test mode the clock only advances through the hook
      acc += Math.min(Math.max(dtMs, 0), 250);
      let n = 0;
      while (acc >= TICK_MS && n < MAX_TICKS_PER_FRAME) { sim.tick(); acc -= TICK_MS; n += 1; }
      if (acc >= TICK_MS) acc = acc % TICK_MS;                        // drop what the frame budget could not simulate
      pump();
      if (mode === 'game') {
        sinceSave += dtMs;
        if (dirty && sinceSave >= AUTOSAVE_MS) host.saveNow();
      }
      return acc / TICK_MS;
    },
    advance(ticks) { sim.advance(Math.max(0, Math.floor(ticks))); pump(); },
    hash: () => sim.hash(),
    offline(ms) { return mode === 'game' ? runOffline(Math.max(0, Math.min(OFFLINE_ELAPSED_MAX_MS, ms))) : sim.applyOffline(0); },
  };

  platform.lifecycle.onPause(() => {
    hiddenAtMs = platform.now();
    host.saveNow();
    app.emit({ type: 'app/pause' });
  });
  platform.lifecycle.onResume(() => {
    const since = hiddenAtMs;
    hiddenAtMs = null;
    app.emit({ type: 'app/resume' });
    if (mode === 'game' && since !== null && !opts.test) runOffline(gap(since));
  });
  return host;
}
