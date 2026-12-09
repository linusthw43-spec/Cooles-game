// Seeded deterministic RNG (ARCHITECTURE 4.5): sfc32 with its state stored in the save.
import { hashString } from './grid';

export type RngState = [number, number, number, number];                    // sfc32
export type RngStream = 'world' | 'events' | 'expeditions' | 'ambient' | 'loot';
export const RNG_STREAMS: readonly RngStream[] = ['world', 'events', 'expeditions', 'ambient', 'loot'];

export interface Rng {
  next(): number;                 // [0, 1)
  int(n: number): number;         // 0..n-1
  range(lo: number, hi: number): number;
  chance(p: number): boolean;     // p in 0..1
  pick<T>(arr: readonly T[]): T;
  weighted<T>(items: readonly T[], weight: (t: T) => number): T;
}

function step(s: RngState): number {
  const t = (((s[0] + s[1]) | 0) + s[3]) | 0;
  s[3] = (s[3] + 1) | 0;
  s[0] = s[1] ^ (s[1] >>> 9);
  s[1] = (s[2] + (s[2] << 3)) | 0;
  s[2] = (s[2] << 21) | (s[2] >>> 11);
  s[2] = (s[2] + t) | 0;
  return (t >>> 0) / 4294967296;
}

/** Wraps a state array; every call mutates `state` in place, so a state that lives in GameState is saved with it. */
export function makeRng(state: RngState): Rng {
  const next = (): number => step(state);
  return {
    next,
    int: (n) => (n <= 1 ? 0 : Math.floor(next() * n)),
    range: (lo, hi) => lo + next() * (hi - lo),
    chance: (p) => next() < p,
    pick: (arr) => {
      if (arr.length === 0) throw new Error('rng.pick: empty array');
      return arr[Math.floor(next() * arr.length)]!;
    },
    weighted: (items, weight) => {
      if (items.length === 0) throw new Error('rng.weighted: empty array');
      let total = 0;
      for (const it of items) total += Math.max(0, weight(it));
      if (total <= 0) return items[0]!;
      let r = next() * total;
      for (const it of items) {
        r -= Math.max(0, weight(it));
        if (r < 0) return it;
      }
      return items[items.length - 1]!;
    },
  };
}

function mix(h: number): number {
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) | 0;
}

export function seedState(seed: number, salt: string): RngState {
  const s0 = (Math.floor(seed) | 0) ^ 0x9e3779b9;
  const h = hashString(salt) | 0;
  const state: RngState = [mix(s0), mix(s0 ^ h), mix(h + 0x7f4a7c15), 1];
  for (let i = 0; i < 12; i++) step(state);
  return state;
}

/** Throwaway generator (worldgen, per-expedition rolls, cosmetics). */
export function localRng(seed: number, salt: string): Rng {
  return makeRng(seedState(seed, salt));
}
