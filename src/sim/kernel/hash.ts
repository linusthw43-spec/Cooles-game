// Stable hashing and plain-JSON cloning of GameState (ARCHITECTURE 7.1, 17.1).
import type { GameState } from '../../core';

function write(v: unknown, out: string[]): void {
  if (v === null || v === undefined) {
    out.push('null');
  } else if (typeof v === 'number') {
    out.push(Number.isFinite(v) ? String(Math.round(v * 1000) / 1000 + 0) : 'null');
  } else if (typeof v === 'string') {
    out.push(JSON.stringify(v));
  } else if (typeof v === 'boolean') {
    out.push(v ? 'true' : 'false');
  } else if (Array.isArray(v)) {
    out.push('[');
    for (let i = 0; i < v.length; i++) {
      if (i) out.push(',');
      write(v[i], out);
    }
    out.push(']');
  } else if (typeof v === 'object') {
    const o = v as Record<string, unknown>;
    const keys = Object.keys(o).filter((k) => o[k] !== undefined).sort();
    out.push('{');
    for (let i = 0; i < keys.length; i++) {
      if (i) out.push(',');
      out.push(JSON.stringify(keys[i]), ':');
      write(o[keys[i]!], out);
    }
    out.push('}');
  } else {
    out.push('null');
  }
}

/** Canonical text of a value: sorted keys, undefined dropped, numbers rounded to 1e-3. */
export function stableStringify(v: unknown): string {
  const out: string[] = [];
  write(v, out);
  return out.join('');
}

function fnv(s: string, seed: number): number {
  let h = seed >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Hash of a GameState WITHOUT `meta` and `time.paused` (wall-clock independent). 16 hex characters. */
export function hashState(state: GameState): string {
  const { meta: _meta, time, ...rest } = state;
  const { paused: _paused, ...timeRest } = time;
  const text = stableStringify({ ...rest, time: timeRest });
  const hex = (n: number): string => n.toString(16).padStart(8, '0');
  return hex(fnv(text, 0x811c9dc5)) + hex(fnv(text, 0x9747b28c));
}

export function cloneJson<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}
