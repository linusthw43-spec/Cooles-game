// Sim and system contract (ARCHITECTURE 7). Frozen contract.
import type { BuildingId, DayPhase, DifficultyId, DistrictId, EndingId, FeatureId, ResourceId, SpecialistId, Tick } from './ids';
import type { Bundle, CodexCategory, DeepReadonly, Effect, Requirement } from './types';
import type { Rng, RngStream } from './rng';
import type { Modifier, StatId, StatScope } from './stats';
import type { BalanceDef, ContentDB } from './content';
import type { BuildingInst, EchoRef, GameState } from './state';
import type { Derived } from './derived';
import type { Command, ReasonCode } from './commands';
import type { SimEvent } from './events';
import type { CityQueries, EconomyQueries, LightQueries, NarrativeQueries, Queries } from './queries';
export interface SimView {
  readonly state: DeepReadonly<GameState>;
  readonly derived: Readonly<Derived>;
  readonly content: ContentDB;
  readonly q: Queries;                                              // section 10
  readonly clock: { tick: Tick; day: number; phase: DayPhase; tickInDay: number };   // from the day clock (7.4); render, UI and audio use this, never state.time.tick, for time of day
}
export interface Sim extends SimView {
  tick(): void;                                                     // one fixed step
  advance(n: number): void;                                         // n steps
  can(cmd: Command): CommandResult;                                 // pure validation
  dispatch(cmd: Command): CommandResult;                            // validate + apply, between ticks
  drainEvents(): SimEvent[];                                        // events since the last drain, in order
  applyOffline(elapsedMs: number): OfflineSummary;                  // section 17
  snapshot(): GameState;                                            // runs every beforeSave, then returns a deep plain-JSON copy of the state
  hash(): string;                                                   // runs every beforeSave, then a stable hash of GameState WITHOUT `meta` and `time.paused` (numbers rounded to 1e-3)
}
export interface OfflineInfo { ticks: Tick; elapsedMs: number; resumedAtNight: boolean }
export interface OfflineSummary { elapsedMs: number; simulated: boolean; ruecklage: Bundle; wissenToQueue: number; finishedJobs: number; reportsWaiting: number; expeditionsClaimed: number; arrivals: number; nightBridged: boolean }
export type NewGameOptions = { seed: number; nowMs: number; title: 'lichtwart' | 'lichtwartin'; difficulty: DifficultyId; legacy?: LegacyCarry };   // nowMs only fills meta.createdAtMs
export interface LegacyCarry { run: number; perks: string[]; eide: string[]; points: number; endingsSeen: EndingId[]; codex: Record<CodexCategory, string[]>; echos: EchoRef[]; constellations: Record<string, string> }
export interface SystemSet { city: SimSystem<CityQueries>; light: SimSystem<LightQueries>; economy: SimSystem<EconomyQueries>; narrative: SimSystem<NarrativeQueries> }

export interface SimSystem<Q = unknown> {
  readonly id: 'city' | 'light' | 'economy' | 'narrative';
  /** Called exactly once per sim, after the kernel allocated Derived and before create/rebuild. Returns the system's query object (section 10).
   *  The object must be valid for the lifetime of the sim; each function refreshes the system's own stale derived data lazily before answering. */
  queries(ctx: SimContext): Q;
  create?(ctx: SimContext): void;          // new game only; kernel has filled every state slice with empty defaults
  rebuild?(ctx: SimContext): void;         // after create and after load: build own Derived slices from state
  tick?(ctx: SimContext): void;            // every tick, in the order city → light → economy → narrative
  onEvent?(ctx: SimContext, ev: SimEvent): void;   // every event, including the system's own
  commands?: { [K in Command['type']]?: CommandHandler<Extract<Command, { type: K }>> };
  collectModifiers?(ctx: SimContext, out: Modifier[]): void;
  offline?(ctx: SimContext, info: OfflineInfo, summary: OfflineSummary): void;   // fills its fields of the summary
  beforeSave?(ctx: SimContext): void;      // write packed data into the state (e.g. explored bitset); must be idempotent
}
export interface CommandHandler<C> {
  check(ctx: SimContext, cmd: C): CommandResult;   // must not mutate anything
  run(ctx: SimContext, cmd: C): void;              // only called after check returned ok
}
export type CommandResult = { ok: true } | { ok: false; reason: ReasonCode; detail?: Bundle | string };

export interface SimContext {
  readonly state: GameState; readonly derived: Derived; readonly content: ContentDB; readonly balance: BalanceDef;
  readonly tick: Tick;                                              // state.time.tick (timers)
  readonly clock: Tick; readonly phase: DayPhase; readonly day: number;   // from the day clock (7.4); phase honours nightWindow
  readonly q: Queries;                                              // the four query objects; the ONLY way one system asks another a question
  rng(stream: RngStream): Rng;
  emit(ev: SimEvent): void;                                         // queued; delivered after the current system call returns
  stat(stat: StatId, base: number, scope?: StatScope): number;      // modifier aggregation (section 5.3)
  invalidateMods(): void;                                           // call when your modifier contributions changed
  req(r: Requirement | undefined, local?: { team?: readonly SpecialistId[] }): boolean;   // undefined => true
  apply(effects: readonly Effect[], source: string): void;          // section 7.5
  readonly res: {
    get(id: ResourceId): number;
    cap(id: ResourceId): number;                                    // from derived.econ.caps; Infinity for datenkerne and wissen
    has(b: Bundle): boolean;                                        // tolerant by EPS
    missing(b: Bundle): Bundle;                                     // empty object if affordable
    pay(b: Bundle): boolean;                                        // all or nothing; must not contain funken (use spendFunken)
    add(id: ResourceId, n: number): number;                         // clamps to cap, returns the overflow; throws in dev for 'funken' unless called by sim-economy
    addBundle(b: Bundle): Bundle;                                   // returns the overflow bundle
  };
  spendFunken(n: number, on: string): boolean;                      // all or nothing; pays, bumps the counter and emits 'funken/spent'. The one way any system spends Funken
  flag(id: string): number;                                         // 0 if unset
  setFlag(id: string, v: number): void;                             // emits 'story/flag'
  statValue(id: string): number; addStat(id: string, n?: number): void; maxStat(id: string, v: number): void;
  unlocked(b: BuildingId): boolean; feature(f: FeatureId): boolean;
  building(id: number): BuildingInst | undefined;                   // via derived.buildingIndex
  districtAt(x: number, y: number): DistrictId | null;
  districtOpen(id: DistrictId): boolean;
  setNightWindow(w: { start: Tick; length: Tick } | null): void;    // sim-light only (Morgen ending)
}
