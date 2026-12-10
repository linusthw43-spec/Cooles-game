// Test bench for sim-narrative: the real narrative system next to the three foundation fakes (ARCHITECTURE 19).
// The economy fake gets two knobs: extra modifiers and a way to emit events of other systems.
import type { BuildingId, Command, CommandResult, ContentDB, EconomyQueries, Effect, GameState, Modifier, Sim, SimContext, SimEvent, SimSystem } from '../../src/core';
import { simpleEconomySystem } from '../../src/sim/kernel';
import { narrativeSystem } from '../../src/sim/narrative';
import { grant, makeTestContent, makeTestSim, place, unlock } from '../fixtures';

export interface Lab {
  sim: Sim;
  ctx: SimContext;
  content: ContentDB;
  /** Mutable view of the state for the slices of OTHER systems (population, megaprojects, light). */
  state: GameState;
  q: Sim['q']['narrative'];
  setMods(mods: Modifier[]): void;
  /** Emits an event as if another system had raised it (delivered within the next tick). */
  emit(ev: SimEvent): void;
  fx(...effects: Effect[]): void;
  do(cmd: Command): CommandResult;
  /** Dispatches and throws when the command is rejected. */
  ok(cmd: Command): void;
  reason(cmd: Command): string;
  events(): SimEvent[];
  eventsOf<T extends SimEvent['type']>(type: T): Extract<SimEvent, { type: T }>[];
  place(building: BuildingId, x?: number, y?: number): number;
  seconds(n: number): void;
  minutes(n: number): void;
  flag(id: string, v?: number): void;
  /** Sets `gate_<n>` flags until the story stands in `chapter` (the fixture chapters 2..7 complete on that flag). */
  toChapter(chapter: number): void;
  /** Runs the day clock to the start of the next night. */
  toNight(): void;
  reload(): Lab;
}

export interface LabOptions { content?: ContentDB; load?: GameState; seed?: number; mods?: Modifier[]; tutorial?: boolean }

/** Free building ground of the schematic laternenviertel, away from the fixed sites. */
export const GROUND = { x: 46, y: 48 };

export function lab(opts: LabOptions = {}): Lab {
  const content = opts.content ?? makeTestContent();
  let mods: Modifier[] = [...(opts.mods ?? [])];
  let captured: SimContext | null = null;
  const outbox: SimEvent[] = [];
  const base = simpleEconomySystem();
  const economy: SimSystem<EconomyQueries> = {
    ...base,
    queries(ctx) {
      captured = ctx;
      return base.queries(ctx);
    },
    tick(ctx) {
      base.tick?.(ctx);
      for (const ev of outbox.splice(0)) ctx.emit(ev);
    },
    collectModifiers(ctx, out) {
      base.collectModifiers?.(ctx, out);
      for (const m of mods) out.push(m);
    },
    commands: { ...base.commands, 'offline/collect': { check: () => ({ ok: true }), run: (ctx) => ctx.invalidateMods() } },
  };
  const sim = makeTestSim({ real: { narrative: narrativeSystem, economy }, content, seed: opts.seed, load: opts.load });
  const ctx = captured!;
  const state = sim.state as GameState;
  let log: SimEvent[] = [];
  const pull = (): void => { log = log.concat(sim.drainEvents()); };
  const self: Lab = {
    sim, ctx, content, state, q: sim.q.narrative,
    setMods(next) {
      mods = [...next];
      sim.dispatch({ type: 'offline/collect' });
    },
    emit: (ev) => { outbox.push(ev); },
    fx(...effects) {
      const r = sim.dispatch({ type: 'debug/effects', effects });
      if (!r.ok) throw new Error('debug/effects rejected');
    },
    do: (cmd) => sim.dispatch(cmd),
    ok(cmd) {
      const r = sim.dispatch(cmd);
      if (!r.ok) throw new Error(cmd.type + ' rejected: ' + r.reason);
    },
    reason(cmd) {
      const r = sim.dispatch(cmd);
      return r.ok ? 'ok' : r.reason;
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
    place(building, x, y) {
      const spot = sim.state.buildings.nextId;                 // a fresh lot per building, stable across reloads
      return place(sim, building, x ?? GROUND.x + (spot % 4) * 4, y ?? GROUND.y + Math.floor(spot / 4) * 4);
    },
    seconds: (n) => sim.advance(Math.round(n * 4)),
    minutes: (n) => sim.advance(Math.round(n * 240)),
    flag(id, v = 1) {
      self.ok({ type: 'debug/flag', id, v });
    },
    toChapter(chapter) {
      for (let guard = 0; guard < 40 && sim.state.story.chapter < chapter; guard++) {
        const now = sim.state.story.chapter;
        if (now === 0) self.place('lichtmast');
        else if (now === 1) {
          state.megaprojects.progress.mp_altfeuer = { stage: content.megaprojects.mp_altfeuer.stages.length, delivered: {}, partsUsed: 0 };
          if (state.pop.residents < 20) self.fx({ k: 'residents', n: 20 - state.pop.residents });
        } else self.flag('gate_' + now);
        self.seconds(1);
      }
      if (sim.state.story.chapter < chapter) throw new Error('lab: chapter ' + chapter + ' not reached');
    },
    toNight() {
      if (sim.state.time.hold) self.fx({ k: 'clock', hold: false });
      for (let guard = 0; guard < 4000 && sim.clock.phase === 'nacht'; guard++) sim.tick();
      for (let guard = 0; guard < 4000 && sim.clock.phase !== 'nacht'; guard++) sim.tick();
    },
    reload() {
      const saved = JSON.parse(JSON.stringify(sim.snapshot())) as GameState;
      return lab({ ...opts, content, load: saved });
    },
  };
  if (!opts.load && opts.tutorial !== true) {
    sim.dispatch({ type: 'tutorial/skip' });
    unlock(sim, 'expeditions');
    grant(sim, { nahrung: 2000, wasser: 2000, schrott: 2000 });
  }
  return self;
}

export type Supply = 'knapp' | 'normal' | 'reichlich';
export type Policy = 'selbst' | 'vorsichtig' | 'ausgewogen' | 'riskant';

/** Launches and returns the expedition id. */
export function launch(l: Lab, node: string, o: { leader?: 'ilka' | 'yaro' | null; crew?: number; supply?: Supply; policy?: Policy; foray?: boolean } = {}): number {
  const id = l.sim.state.expeditions.nextId;
  l.ok({ type: 'expedition/launch', node, leader: o.leader ?? null, crew: o.crew ?? 0, supply: o.supply ?? 'normal', policy: o.policy ?? 'selbst', foray: o.foray });
  return id;
}

/** Runs the clock until the expedition is home (or gone because a Vorgabe has claimed it). */
export function home(l: Lab, id: number): void {
  for (let guard = 0; guard < 200_000; guard++) {
    const exp = l.sim.state.expeditions.active.find((e) => e.id === id);
    if (!exp || exp.phase === 'returned') return;
    l.sim.tick();
  }
  throw new Error('lab: expedition ' + id + ' never came home');
}

/** Decides every open event with the first unlocked option and claims. */
export function playOut(l: Lab, id: number): void {
  home(l, id);
  for (let guard = 0; guard < 20; guard++) {
    const ev = l.q.pendingEvent(id);
    if (!ev) break;
    l.ok({ type: 'expedition/choose', id, option: ev.options.find((o) => !o.locked)!.id });
  }
  if (l.sim.state.expeditions.active.some((e) => e.id === id)) l.ok({ type: 'expedition/claim', id });
}

/** A session that touches every slice: tutorial, dialogues, expeditions with checks, specialists, chapters, echos, rings. */
export function session(seed: number, reloadAt?: number): Lab {
  let l = lab({ seed, tutorial: true });
  const steps: ((l: Lab) => void)[] = [
    (x) => { x.ok({ type: 'ui/note', id: 'camera_moved' }); x.ok({ type: 'ui/note', id: 'accent_chosen' }); x.seconds(3); },
    (x) => { x.place('lichtmast'); x.seconds(4); grant(x.sim, { nahrung: 3000, wasser: 3000, schrott: 3000, funken: 30 }); },
    (x) => { launch(x, 'n1_apotheke', { policy: 'riskant' }); x.sim.advance(200); },
    (x) => { x.sim.advance(400); x.ok({ type: 'debug/completeTimers' }); x.place('kundschafterposten'); x.fx({ k: 'unlockFeature', id: 'specialists' }); },
    (x) => { launch(x, 'n1_zettelwand', { leader: 'ilka', crew: 2, supply: 'reichlich' }); launch(x, 'n1_depot', { crew: 1, policy: 'ausgewogen' }); x.sim.advance(900); },
    (x) => { x.ok({ type: 'expedition/choose', id: 2, option: 'b' }); x.do({ type: 'expedition/reroll', id: 2 }); x.sim.advance(300); },
    (x) => { x.do({ type: 'expedition/rush', id: 3 }); playOut(x, 2); x.sim.advance(2000); },
    (x) => { x.fx({ k: 'alltagsEcho' }, { k: 'specialist', id: 'yaro' }); x.ok({ type: 'story/readEcho', index: 0 }); x.seconds(2); },
    (x) => { x.ok({ type: 'debug/completeTimers' }); x.seconds(1); x.ok({ type: 'specialist/assign', id: 'ilka', building: x.sim.state.buildings.list.find((b) => b.type === 'lichtmast')!.id }); x.minutes(2); },
    (x) => { x.fx({ k: 'unlockFeature', id: 'rings' }); x.seconds(2); const n = x.q.nodes().find((y) => y.def.proc && y.state === 'available')!; const id = launch(x, n.def.id, { leader: 'yaro' }); home(x, id); },
    (x) => { x.sim.applyOffline(3 * 3_600_000); x.seconds(5); },
  ];
  steps.forEach((step, i) => {
    step(l);
    if (i === reloadAt) l = l.reload();
  });
  return l;
}

