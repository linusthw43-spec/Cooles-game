// Simulation kernel (ARCHITECTURE 7). Imports nothing but core; the four systems are handed in.
import {
  DAY_TICKS, DISTRICTS, EPS, OFFLINE_ELAPSED_MAX_MS, OFFLINE_FULL_SIM_MAX_MS, OFFLINE_TIMER_CAP_TICKS, PHASE_START, TICK_MS, UI_NOTE_IDS,
  clamp, dayOf, emptyDerived, emptyState, idx, inMap, makeRng, phaseAt, tickInDay,
} from '../../core';
import type {
  BuildingId, Bundle, Command, CommandHandler, CommandResult, ContentDB, DayPhase, Derived, Effect, GameState, LandmarkId, Modifier,
  NewGameOptions, OfflineInfo, OfflineSummary, Queries, ResourceId, Sim, SimContext, SimEvent, SimSystem, StatId, StatScope, SystemSet, Tick,
} from '../../core';
import { countEvent } from './counters';
import { cloneJson, hashState } from './hash';
import { buildModIndex, evalStat } from './mods';
import type { ModIndex } from './mods';
import { evalReq } from './req';

export { cloneJson, hashState, stableStringify } from './hash';
export { evalReq } from './req';
export { buildModIndex, evalStat } from './mods';
export * from './simple';

type SystemId = SimSystem['id'];
type AnyHandler = CommandHandler<Command>;

const MAX_EVENTS_PER_STEP = 10_000;
const NAME_MAX = 24;

export function createSim(content: ContentDB, init: { new: NewGameOptions } | { load: GameState }, opts: { systems: SystemSet; debug?: boolean }): Sim {
  const debug = opts.debug === true;
  const isNew = 'new' in init;
  const state: GameState = isNew ? emptyState(init.new) : cloneJson(init.load);
  const derived: Derived = emptyDerived(content);
  const systems: SimSystem[] = [opts.systems.city, opts.systems.light, opts.systems.economy, opts.systems.narrative];

  let modIndex: ModIndex = new Map();
  let modsDirty = false;
  let current: SystemId | null = null;
  const queue: SimEvent[] = [];
  let outbox: SimEvent[] = [];
  let eventsThisStep = 0;
  let draining = false;

  // ---- day clock (7.4)
  const clockOf = (): Tick => state.time.tick - state.time.clockOffset;
  const phaseOf = (): DayPhase => {
    const c = clockOf();
    const w = state.time.nightWindow;
    if (!w) return phaseAt(c);
    const d = (tickInDay(c) - tickInDay(w.start) + DAY_TICKS) % DAY_TICKS;
    return d < w.length ? 'nacht' : 'tag';
  };
  let lastPhase: DayPhase = 'tag';
  let lastDay = 0;

  // ---- resources
  const res: SimContext['res'] = {
    get: (id) => state.res[id] ?? 0,
    cap: (id) => derived.econ.caps[id] ?? Infinity,
    has: (b) => {
      for (const id of Object.keys(b) as ResourceId[]) if ((state.res[id] ?? 0) + EPS < (b[id] ?? 0)) return false;
      return true;
    },
    missing: (b) => {
      const out: Bundle = {};
      for (const id of Object.keys(b) as ResourceId[]) {
        const lack = (b[id] ?? 0) - (state.res[id] ?? 0);
        if (lack > EPS) out[id] = lack;
      }
      return out;
    },
    pay: (b) => {
      if ((b.funken ?? 0) > 0) {
        if (debug) throw new Error('ctx.res.pay: bundle contains funken (use ctx.spendFunken)');
        return false;
      }
      if (!res.has(b)) return false;
      for (const id of Object.keys(b) as ResourceId[]) state.res[id] = Math.max(0, (state.res[id] ?? 0) - (b[id] ?? 0));
      return true;
    },
    add: (id, n) => {
      if (id === 'funken' && current !== 'economy') {
        if (debug) throw new Error('ctx.res.add: only sim-economy adds funken');
        return n;
      }
      const cur = state.res[id] ?? 0;
      if (n <= 0) {
        state.res[id] = Math.max(0, cur + n);
        return 0;
      }
      const room = Math.max(0, res.cap(id) - cur);
      const take = Math.min(n, room);
      state.res[id] = cur + take;
      return n - take;
    },
    addBundle: (b) => {
      const over: Bundle = {};
      for (const id of Object.keys(b) as ResourceId[]) {
        const rest = res.add(id, b[id] ?? 0);
        if (rest > EPS) over[id] = rest;
      }
      return over;
    },
  };

  const emit = (ev: SimEvent): void => {
    queue.push(ev);
  };

  const setFlag = (id: string, v: number): void => {
    state.flags[id] = v;
    emit({ type: 'story/flag', id, v });
  };

  // ---- effects (7.5)
  const applyOne = (e: Effect, source: string): void => {
    switch (e.k) {
      case 'res': {
        const bundle: Bundle = { ...e.bundle };
        delete bundle.funken;                       // Funken have exactly one writer (12.3); a funken entry in content is dropped
        const over: Bundle = {};
        for (const id of Object.keys(bundle) as ResourceId[]) {
          const n = bundle[id] ?? 0;
          const cur = state.res[id] ?? 0;
          const take = n <= 0 ? n : Math.min(n, Math.max(0, res.cap(id) - cur));
          state.res[id] = Math.max(0, cur + take);
          if (n - take > EPS) over[id] = n - take;
        }
        if (Object.keys(over).length > 0) emit({ type: 'res/overflow', bundle: over });
        break;
      }
      case 'flag': {
        let v = e.op === 'set' ? e.v : (state.flags[e.id] ?? 0) + e.v;
        if (e.op === 'add' && e.max !== undefined) v = Math.min(v, e.max);
        setFlag(e.id, v);
        break;
      }
      case 'unlockBuilding':
        if (!state.unlocks.buildings.includes(e.id)) {
          state.unlocks.buildings.push(e.id);
          emit({ type: 'unlock/building', id: e.id });
        }
        break;
      case 'unlockFeature':
        if (!state.unlocks.features.includes(e.id)) {
          state.unlocks.features.push(e.id);
          emit({ type: 'unlock/feature', id: e.id });
        }
        break;
      case 'maxLevel':
        if (e.level > state.unlocks.maxLevel) {
          state.unlocks.maxLevel = e.level;
          emit({ type: 'unlock/level', level: e.level });
        }
        break;
      case 'blueprint':
        if (!state.unlocks.blueprints.includes(e.id)) {
          state.unlocks.blueprints.push(e.id);
          emit({ type: 'unlock/blueprint', id: e.id });
        }
        break;
      case 'codex': {
        const list = state.codex[e.category] ?? (state.codex[e.category] = []);
        if (!list.includes(e.id)) {
          list.push(e.id);
          emit({ type: 'codex/added', category: e.category, id: e.id });
        }
        break;
      }
      case 'clock': {
        if (e.jumpTo) {
          const c = clockOf();
          const ahead = (PHASE_START[e.jumpTo] - tickInDay(c) + DAY_TICKS) % DAY_TICKS;
          state.time.clockOffset -= ahead;          // the day clock jumps forward; absolute timers are untouched
        }
        if (e.hold !== undefined && e.hold !== state.time.hold) {
          state.time.hold = e.hold;
          emit({ type: 'time/hold', hold: e.hold });
        }
        break;
      }
      default:
        emit({ type: 'effect', effect: e, source });
    }
  };

  const q = {} as Queries;

  const ctx: SimContext = {
    state, derived, content, balance: content.balance, q,
    get tick() { return state.time.tick; },
    get clock() { return clockOf(); },
    get phase() { return phaseOf(); },
    get day() { return dayOf(clockOf()); },
    rng: (stream) => makeRng(state.rng[stream]),
    emit,
    stat: (stat: StatId, base: number, scope?: StatScope) => evalStat(modIndex, stat, base, scope, phaseOf(), state.light.flood.active),
    invalidateMods: () => { modsDirty = true; },
    req: (r, local) => evalReq(ctx, r, local),
    apply: (effects, source) => { for (const e of effects) applyOne(e, source); },
    res,
    spendFunken: (n, on) => {
      if (n <= 0) return true;
      if ((state.res.funken ?? 0) + EPS < n) return false;
      state.res.funken = Math.max(0, state.res.funken - n);
      emit({ type: 'funken/spent', n, on });        // the counter `funkenSpent` is bumped from this event (7.6)
      return true;
    },
    flag: (id) => state.flags[id] ?? 0,
    setFlag,
    statValue: (id) => state.stats[id] ?? 0,
    addStat: (id, n = 1) => { state.stats[id] = (state.stats[id] ?? 0) + n; },
    maxStat: (id, v) => { if (v > (state.stats[id] ?? 0)) state.stats[id] = v; },
    unlocked: (b) => state.unlocks.buildings.includes(b),
    feature: (f) => state.unlocks.features.includes(f),
    building: (id) => derived.buildingIndex.get(id),
    districtAt: (x, y) => {
      if (!inMap(x, y)) return null;
      const v = derived.world.district[idx(x, y)]!;
      return v > 0 ? DISTRICTS[v - 1] ?? null : null;
    },
    districtOpen: (id) => state.districts[id]?.state === 'open',
    setNightWindow: (w) => {
      if (debug && current !== null && current !== 'light') throw new Error('ctx.setNightWindow: sim-light only');
      state.time.nightWindow = w ? { start: w.start, length: w.length } : null;
    },
  };

  const run = <T>(sys: SimSystem, fn: () => T): T => {
    const prev = current;
    current = sys.id;
    try {
      return fn();
    } finally {
      current = prev;
    }
  };

  // ---- event queue: counters first, then onEvent of all four systems in order (7.4 step 4)
  const drain = (): void => {
    if (draining) return;
    draining = true;
    try {
      for (let head = 0; head < queue.length; head++) {
        if (++eventsThisStep > MAX_EVENTS_PER_STEP) {
          if (debug) throw new Error('kernel: more than ' + MAX_EVENTS_PER_STEP + ' events in one step (event loop?) at ' + queue[head]!.type);
          break;
        }
        const ev = queue[head]!;
        countEvent(state, derived, content, ev);
        outbox.push(ev);
        for (const s of systems) if (s.onEvent) run(s, () => s.onEvent!(ctx, ev));
      }
    } finally {
      queue.length = 0;
      draining = false;
    }
  };

  const rebuildMods = (): void => {
    const list: Modifier[] = [];
    for (const s of systems) if (s.collectModifiers) run(s, () => s.collectModifiers!(ctx, list));
    modIndex = buildModIndex(list);
    derived.mods = modIndex;
    modsDirty = false;
    emit({ type: 'mods/changed' });
  };

  const flushMods = (): void => {
    for (let guard = 0; modsDirty; guard++) {
      if (guard >= 8) {
        if (debug) throw new Error('kernel: modifiers are invalidated in a loop (a system invalidates on mods/changed)');
        modsDirty = false;
        break;
      }
      rebuildMods();
      drain();
    }
  };

  // ---- commands
  const handlers = new Map<string, { sys: SimSystem; h: AnyHandler }>();
  for (const s of systems) {
    const table = (s.commands ?? {}) as Record<string, AnyHandler | undefined>;
    for (const type of Object.keys(table)) {
      const h = table[type];
      if (!h) continue;
      if (handlers.has(type) && debug) throw new Error('kernel: two systems handle ' + type);
      handlers.set(type, { sys: s, h });
    }
  }

  const OK: CommandResult = { ok: true };
  const can = (cmd: Command): CommandResult => {
    switch (cmd.type) {
      case 'game/name': {
        const name = typeof cmd.name === 'string' ? cmd.name.trim() : '';
        return name.length >= 1 && name.length <= NAME_MAX ? OK : { ok: false, reason: 'invalid' };
      }
      case 'game/pause': return OK;
      case 'ui/note': return UI_NOTE_IDS.includes(cmd.id) ? OK : { ok: false, reason: 'invalid' };
      case 'debug/grant': case 'debug/flag': case 'debug/effects': case 'debug/completeTimers':
        return debug ? OK : { ok: false, reason: 'locked' };
      default: {
        const entry = handlers.get(cmd.type);
        if (!entry) return { ok: false, reason: 'unknown' };
        return run(entry.sys, () => entry.h.check(ctx, cmd));
      }
    }
  };

  const completeTimers = (): void => {
    const now = state.time.tick;
    for (const b of state.buildings.list) if (b.timerEnd !== undefined && b.timerEnd > now) b.timerEnd = now;
    for (const key of Object.keys(state.ruins)) {
      const r = state.ruins[Number(key)]!;
      if (r.timerEnd !== undefined && r.timerEnd > now) r.timerEnd = now;
    }
    for (const id of Object.keys(state.landmarks) as LandmarkId[]) {
      const l = state.landmarks[id];
      if (l && l.timerEnd !== undefined && l.timerEnd > now) l.timerEnd = now;
    }
    for (const e of state.expeditions.active) {
      if (e.arriveTick > now) e.arriveTick = now;
      if (e.returnTick > now) e.returnTick = now;
    }
    for (const id of Object.keys(state.specialists) as (keyof GameState['specialists'])[]) {
      const s = state.specialists[id]!;
      if (s.statusUntil > now) s.statusUntil = now;
      if (s.restUntil > now) s.restUntil = now;
    }
    state.expeditions.slotRest = state.expeditions.slotRest.map((t) => Math.min(t, now));
  };

  const runKernelCommand = (cmd: Command): boolean => {
    switch (cmd.type) {
      case 'game/name': state.settings.name = cmd.name.trim(); return true;
      case 'game/pause': state.time.paused = cmd.paused; return true;
      case 'ui/note': setFlag('ui_' + cmd.id, 1); return true;
      case 'debug/grant':
        for (const id of Object.keys(cmd.bundle) as ResourceId[]) state.res[id] = Math.max(0, (state.res[id] ?? 0) + (cmd.bundle[id] ?? 0));
        return true;
      case 'debug/flag': setFlag(cmd.id, cmd.v); return true;
      case 'debug/effects': ctx.apply(cmd.effects, 'debug'); return true;
      case 'debug/completeTimers': completeTimers(); return true;
      default: return false;
    }
  };

  const dispatch = (cmd: Command): CommandResult => {
    const result = can(cmd);
    if (!result.ok) return result;
    eventsThisStep = 0;
    if (!runKernelCommand(cmd)) {
      const entry = handlers.get(cmd.type)!;
      run(entry.sys, () => entry.h.run(ctx, cmd));
    }
    drain();
    flushMods();
    return OK;
  };

  // ---- tick (7.4)
  const noteClock = (): void => {
    const day = dayOf(clockOf());
    const phase = phaseOf();
    if (day !== lastDay) {
      lastDay = day;
      emit({ type: 'time/day', day });
    }
    if (phase !== lastPhase) {
      lastPhase = phase;
      emit({ type: 'time/phase', phase, day });
    }
  };

  const unlockByRequirement = (): void => {
    for (const id of Object.keys(content.buildings) as BuildingId[]) {
      const def = content.buildings[id];
      if (!def.unlockWhen || state.unlocks.buildings.includes(id)) continue;
      if (evalReq(ctx, def.unlockWhen)) applyOne({ k: 'unlockBuilding', id }, 'unlockWhen');
    }
  };

  const tick = (): void => {
    if (state.time.paused) return;
    eventsThisStep = 0;
    state.time.tick += 1;
    state.meta.playTicks += 1;
    if (state.time.hold) state.time.clockOffset += 1;
    noteClock();
    if (state.time.tick % 4 === 0) unlockByRequirement();
    drain();                                        // time and unlock events reach the systems before their tick
    for (const s of systems) {
      if (s.tick) run(s, () => s.tick!(ctx));
      drain();
    }
    flushMods();
  };

  const advance = (n: number): void => {
    for (let i = 0; i < n; i++) tick();
  };

  const beforeSave = (): void => {
    for (const s of systems) if (s.beforeSave) run(s, () => s.beforeSave!(ctx));
  };

  const applyOffline = (elapsedMs: number): OfflineSummary => {
    const ms = clamp(Number.isFinite(elapsedMs) ? elapsedMs : 0, 0, OFFLINE_ELAPSED_MAX_MS);
    const summary: OfflineSummary = {
      elapsedMs: ms, simulated: false, ruecklage: {}, wissenToQueue: 0, finishedJobs: 0, reportsWaiting: 0, expeditionsClaimed: 0, arrivals: 0, nightBridged: false,
    };
    if (ms <= OFFLINE_FULL_SIM_MAX_MS) {
      advance(Math.floor(ms / TICK_MS));
      summary.simulated = true;
      return summary;
    }
    const T = Math.min(Math.floor(ms / TICK_MS), OFFLINE_TIMER_CAP_TICKS);
    state.time.tick += T;                           // work timers come due ...
    state.time.clockOffset += T;                    // ... while the day clock stands still: no time/phase, no time/day
    const info: OfflineInfo = { ticks: T, elapsedMs: ms, resumedAtNight: phaseOf() === 'nacht' };
    eventsThisStep = 0;
    for (const s of systems) {
      if (s.offline) run(s, () => s.offline!(ctx, info, summary));
      drain();
    }
    flushMods();
    const paused = state.time.paused;
    state.time.paused = false;
    const playTicks = state.meta.playTicks;
    tick();                                         // one ordinary tick so that everything due completes
    state.meta.playTicks = playTicks;               // absence is not active play
    state.time.paused = paused;
    return summary;
  };

  // ---- initialisation (7.4, normative order)
  for (const s of systems) {
    (q as unknown as Record<SystemId, unknown>)[s.id] = run(s, () => s.queries(ctx));
  }
  if (isNew) {
    state.time.hold = true;
    for (const id of Object.keys(content.buildings) as BuildingId[]) {
      if (content.buildings[id].startUnlocked && !state.unlocks.buildings.includes(id)) state.unlocks.buildings.push(id);
    }
    for (const s of systems) if (s.create) run(s, () => s.create!(ctx));
  }
  for (const s of systems) if (s.rebuild) run(s, () => s.rebuild!(ctx));
  rebuildMods();
  for (const s of [opts.systems.light, opts.systems.economy] as SimSystem[]) if (s.rebuild) run(s, () => s.rebuild!(ctx));
  drain();
  flushMods();
  lastPhase = phaseOf();
  lastDay = dayOf(clockOf());
  emit({ type: isNew ? 'game/started' : 'game/loaded' });
  drain();
  flushMods();

  return {
    get state() { return state; },
    derived, content, q,
    get clock() {
      const c = clockOf();
      return { tick: c, day: dayOf(c), phase: phaseOf(), tickInDay: tickInDay(c) };
    },
    tick, advance, can, dispatch,
    drainEvents: () => {
      const out = outbox;
      outbox = [];
      return out;
    },
    applyOffline,
    snapshot: () => {
      beforeSave();
      return cloneJson(state);
    },
    hash: () => {
      beforeSave();
      return hashState(state);
    },
  };
}
