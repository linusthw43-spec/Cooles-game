// Save format v1 (ARCHITECTURE 17.1). Works on plain GameState objects and strings; imports only core.
import { BUILDING_IDS, DISTRICTS, RESOURCES, SAVE_VERSION, emptyState } from '../../core';
import type { BuildingId, ContentDB, DistrictId, GameState, ResourceId } from '../../core';

export interface SaveEnvelope {
  app: 'afterlight'; v: number; build: string;
  savedAtMs: number;                   // host clock at the time of writing
  hiddenAtMs: number | null;           // host clock when the app was last hidden or closed with this state (basis of the offline gap)
  crc: string;                         // CRC-32 of JSON.stringify(state)
  state: GameState;
}

let crcTable: Int32Array | null = null;

/** CRC-32 (IEEE) of a string's UTF-16 code units, as 8 hex characters. */
export function crc32(text: string): string {
  if (!crcTable) {
    crcTable = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c;
    }
  }
  let crc = -1;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    crc = crcTable[(crc ^ code) & 0xff]! ^ (crc >>> 8);
    crc = crcTable[(crc ^ (code >>> 8)) & 0xff]! ^ (crc >>> 8);
  }
  return ((crc ^ -1) >>> 0).toString(16).padStart(8, '0');
}

export function serialize(state: GameState, meta: { nowMs: number; hiddenAtMs: number | null; build: string }): string {
  const body = JSON.stringify(state);
  const head = JSON.stringify({ app: 'afterlight', v: state.v, build: meta.build, savedAtMs: meta.nowMs, hiddenAtMs: meta.hiddenAtMs, crc: crc32(body) });
  return head.slice(0, -1) + ',"state":' + body + '}';   // the state text is embedded verbatim, so the CRC matches what parseSave re-stringifies
}

export function parseSave(text: string): { ok: true; env: SaveEnvelope } | { ok: false; error: 'parse' | 'crc' | 'newer' | 'app' } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'parse' };
  }
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'parse' };
  const env = raw as Partial<SaveEnvelope>;
  if (env.app !== 'afterlight') return { ok: false, error: 'app' };
  if (typeof env.v !== 'number' || !env.state || typeof env.state !== 'object' || typeof env.crc !== 'string') return { ok: false, error: 'parse' };
  if (env.v > SAVE_VERSION) return { ok: false, error: 'newer' };
  if (crc32(JSON.stringify(env.state)) !== env.crc) return { ok: false, error: 'crc' };
  return {
    ok: true,
    env: {
      app: 'afterlight', v: env.v, build: typeof env.build === 'string' ? env.build : '', savedAtMs: Number(env.savedAtMs) || 0,
      hiddenAtMs: typeof env.hiddenAtMs === 'number' ? env.hiddenAtMs : null, crc: env.crc, state: env.state,
    },
  };
}

/** Stepwise migrations: MIGRATIONS[v] turns a state of version v into version v + 1. Every change to GameState after release adds one. */
export const MIGRATIONS: Record<number, (state: GameState) => GameState> = {};

export function migrate(env: SaveEnvelope): SaveEnvelope {
  let state = env.state;
  let v = env.v;
  while (v < SAVE_VERSION) {
    const step = MIGRATIONS[v];
    if (step) state = step(state);
    v += 1;
    state.v = v;
  }
  return v === env.v ? env : { ...env, v, state, crc: crc32(JSON.stringify(state)) };
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Fills everything missing in `value` from `defaults` (recursively for plain objects); values of a wrong basic type are replaced by the default. */
function fill(value: unknown, defaults: unknown): unknown {
  if (Array.isArray(defaults)) return Array.isArray(value) ? value : defaults;
  if (isObject(defaults)) {
    if (!isObject(value)) return defaults;
    const out: Record<string, unknown> = { ...value };
    for (const k of Object.keys(defaults)) out[k] = fill(value[k], defaults[k]);
    return out;
  }
  if (defaults === null || defaults === undefined) return value === undefined ? defaults : value;
  if (typeof defaults === 'number') return typeof value === 'number' && Number.isFinite(value) ? value : defaults;
  return typeof value === typeof defaults ? value : defaults;
}

/** Drops unknown ids (refunding buildings that no longer exist), clamps numbers and fills new fields with defaults. Never throws on a parsed save. */
export function sanitize(state: GameState, content: ContentDB): GameState {
  const base = emptyState({
    seed: typeof state.seed === 'number' ? state.seed : 1, nowMs: state.meta?.createdAtMs ?? 0,
    title: state.settings?.title === 'lichtwartin' ? 'lichtwartin' : 'lichtwart', difficulty: state.settings?.difficulty ?? 'standard',
  });
  const out = fill(state, base) as GameState;
  out.v = SAVE_VERSION;
  if (!content.difficulties[out.settings.difficulty]) out.settings.difficulty = 'standard';

  for (const r of RESOURCES) out.res[r] = Math.max(0, Number(out.res[r]) || 0);
  for (const key of Object.keys(out.res)) if (!RESOURCES.includes(key as ResourceId)) delete (out.res as Record<string, number>)[key];

  const known = (id: string): id is BuildingId => BUILDING_IDS.includes(id as BuildingId) && !!content.buildings[id as BuildingId];
  const kept: GameState['buildings']['list'] = [];
  for (const b of out.buildings.list) {
    if (b && known(b.type)) {
      const def = content.buildings[b.type];
      b.level = Math.min(Math.max(0, Math.floor(b.level)), def.levels.length);
      kept.push(b);
    } else if (b) {
      out.res.schrott += 20;            // a building type that no longer exists is refunded with a flat amount
    }
  }
  const removed = new Set(out.buildings.list.filter((b) => !kept.includes(b)).map((b) => b?.id));
  out.buildings.list = kept;
  out.buildings.nextId = Math.max(out.buildings.nextId, 1 + kept.reduce((m, b) => Math.max(m, b.id), 0));
  out.jobs = out.jobs.filter((j) => j.k !== 'building' || !removed.has(j.id));
  out.unlocks.buildings = out.unlocks.buildings.filter(known);
  out.unlocks.maxLevel = out.unlocks.maxLevel >= 3 ? 3 : out.unlocks.maxLevel >= 2 ? 2 : 1;

  for (const d of DISTRICTS) if (!isObject(out.districts[d])) out.districts[d] = base.districts[d];
  for (const key of Object.keys(out.districts)) if (!DISTRICTS.includes(key as DistrictId)) delete (out.districts as Record<string, unknown>)[key];

  const researchIds = new Set(content.research.map((r) => r.id));
  out.research.done = out.research.done.filter((id) => researchIds.has(id));
  out.research.queue = out.research.queue.filter((id) => researchIds.has(id));
  if (out.research.paid !== null && out.research.queue[0] !== out.research.paid) out.research.paid = null;

  out.time.tick = Math.max(0, Math.floor(out.time.tick));
  out.time.clockOffset = Math.floor(out.time.clockOffset);
  out.pop.residents = Math.max(0, Math.floor(out.pop.residents));
  out.pop.zuversicht = Math.min(100, Math.max(0, out.pop.zuversicht));
  out.story.chapter = Math.min(Math.max(0, Math.floor(out.story.chapter)), Math.max(0, content.chapters.length - 1));
  if (out.story.ending !== null && !content.endings[out.story.ending]) out.story.ending = null;
  return out;
}
