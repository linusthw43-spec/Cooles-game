// Test bench for sim-economy: the real economy system next to the three foundation fakes (ARCHITECTURE 19).
// The narrative fake gets a few knobs: the chapter, extra modifiers, and a way to emit events of other systems.
import type { BuildingId, ContentDB, Effect, Expedition, GameState, Modifier, NarrativeQueries, Sim, SimContext, SimEvent, SimSystem } from '../../src/core';
import { idx } from '../../src/core';
import { economySystem } from '../../src/sim/economy';
import { simpleNarrativeSystem } from '../../src/sim/kernel';
import { makeTestContent, makeTestSim, place, unlock } from '../fixtures';

export interface Lab {
  sim: Sim;
  ctx: SimContext;
  content: ContentDB;
  /** Mutable view of the state for the slices of OTHER systems (battery, expeditions, ruins, story). */
  state: GameState;
  setMods(mods: Modifier[]): void;
  /** Emits an event as if another system had raised it (delivered at the end of the next tick). */
  emit(ev: SimEvent): void;
  fx(...effects: Effect[]): void;
  events(): SimEvent[];
  eventsOf<T extends SimEvent['type']>(type: T): Extract<SimEvent, { type: T }>[];
  setLevel(x: number, y: number, level: number, w?: number, h?: number): void;
  place(building: BuildingId, x: number, y: number): number;
  seconds(n: number): void;
  funken(): number;
  res(id: keyof GameState['res']): number;
  crew(n: number): void;
  reload(): Lab;
}

export interface LabOptions { content?: ContentDB; chapter?: number; load?: GameState; seed?: number; housing?: number; features?: boolean; mods?: Modifier[] }

/** Free building ground of the schematic laternenviertel, away from the fixed sites. */
export const GROUND = { x: 46, y: 48 };

export function lab(opts: LabOptions = {}): Lab {
  const content = opts.content ?? makeTestContent();
  if (opts.housing !== undefined && !opts.load) content.buildings.unterschlupf.levels[0]!.housing = { capacity: opts.housing, comfort: 1 };
  let mods: Modifier[] = [...(opts.mods ?? [])];
  let captured: SimContext | null = null;
  const outbox: SimEvent[] = [];
  const base = simpleNarrativeSystem({ chapter: opts.chapter ?? 1 });
  const narrative: SimSystem<NarrativeQueries> = {
    ...base,
    queries(ctx) {
      captured = ctx;
      return base.queries(ctx);
    },
    tick(ctx) {
      for (const ev of outbox.splice(0)) ctx.emit(ev);
    },
    collectModifiers(_ctx, out) {
      for (const m of mods) out.push(m);
    },
    commands: {
      'story/nightTalk': { check: () => ({ ok: true }), run: (ctx) => ctx.invalidateMods() },
    },
  };
  const sim = makeTestSim({ real: { economy: economySystem, narrative }, content, seed: opts.seed, load: opts.load });
  const ctx = captured!;
  const state = sim.state as GameState;
  if (!opts.load && opts.features !== false) unlock(sim, 'research', 'funken', 'trade', 'edicts');
  let log: SimEvent[] = [];
  const pull = (): void => { log = log.concat(sim.drainEvents()); };
  const self: Lab = {
    sim, ctx, content, state,
    setMods(next) {
      mods = [...next];
      sim.dispatch({ type: 'story/nightTalk' });
    },
    emit(ev) {
      outbox.push(ev);
    },
    fx(...effects) {
      const r = sim.dispatch({ type: 'debug/effects', effects });
      if (!r.ok) throw new Error('debug/effects rejected');
    },
    events() {
      pull();
      const out = log;
      log = [];
      return out;
    },
    eventsOf(type) {
      pull();
      return log.filter((e): e is Extract<SimEvent, { type: typeof type }> => e.type === type);
    },
    setLevel(x, y, level, w = 1, h = 1) {
      for (let dy = 0; dy < h; dy++) for (let dx = 0; dx < w; dx++) sim.derived.light.level[idx(x + dx, y + dy)] = level;
    },
    place: (building, x, y) => place(sim, building, x, y),
    seconds(n) {
      sim.advance(Math.round(n * 4));
    },
    funken: () => sim.state.res.funken,
    res: (id) => sim.state.res[id],
    crew(n) {
      const exp = { id: state.expeditions.nextId++, node: 'n', foray: false, leader: null, crew: n, phase: 'outbound' } as unknown as Expedition;
      state.expeditions.active.push(exp);
      outbox.push({ type: 'expedition/launched', id: exp.id });
    },
    reload() {
      const saved = JSON.parse(JSON.stringify(sim.snapshot())) as GameState;
      return lab({ ...opts, content, load: saved });
    },
  };
  return self;
}

/** A lab with `n` residents housed in the Unterschlupf (capacity raised for the test). */
export function town(n: number, opts: LabOptions = {}): Lab {
  const l = lab({ housing: Math.max(n, 6), ...opts });
  if (n > 0) l.fx({ k: 'residents', n });
  return l;
}
