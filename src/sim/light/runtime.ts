// sim-light internals: the per-sim runtime (never saved) and small shared helpers.
// `lightSystem` is one object shared by every Sim, so all caches live in a Runtime keyed by the sim's context.
import { DISTRICTS, MAP_H, MAP_W } from '../../core';
import type { BuildingId, BuildingInst, DistrictId, EndingDef, LightSpec, SimContext, SourceMode } from '../../core';

export const CELLS = MAP_W * MAP_H;
/** Length of the voluntary Dunkelstunde (ARCHITECTURE 12.2: 30 s). */
export const DUNKELSTUNDE_TICKS = 120;
/** The Rückzug is evaluated every this many ticks (ARCHITECTURE 12.2). */
export const RETREAT_PERIOD = 20;
/** Recovery thresholds of the Rückzug: battery share and generation surplus. */
export const RECOVER_BATTERY_SHARE = 0.05;
export const RECOVER_SURPLUS = 1.05;
export const MIN_BUILDING_FACTOR = 0.25;
export const COAST_WIND = 1.5;

export const ROOT_TYPES: readonly BuildingId[] = ['leuchtfeuer', 'altfeuer', 'lichtquell'];

/** One light source building as the field, the network and the energy step see it. */
export interface Src {
  id: number; type: BuildingId; district: DistrictId | null;
  cx: number; cy: number;              // centre of the footprint (cell units)
  ci: number;                          // index of the centre cell
  spec: LightSpec; root: boolean; paused: boolean;
  rCore: number; rBright: number; rDim: number;   // radii after the binding lightRadius rule
  baseDraw: number;                    // stat('lightDraw', spec.draw, scope)
  slotCells: number[] | null;          // cells of the edge-adjacent wabenslot sites (slotBoost)
  guarded: boolean;                    // Hüterlicht
  nominalDepth: number;                // depth with every source at full power; -1 = never reached
  nightLit: boolean;                   // still connected tonight once the night mode has dimmed its sources (forecast)
  mode: SourceMode; depth: number;     // result of the last recompute
}

export interface Gen { id: number; base: number; kind: 'firm' | 'solar' | 'wind' | 'tide'; district: DistrictId | null; coast: boolean; root: boolean }
export interface Consumer { id: number; energy: number; ci: number; paused: boolean }
export interface EnergyModel { gens: Gen[]; consumers: Consumer[]; batteryBase: number }

export interface Runtime {
  fieldDirty: boolean;
  modelDirty: boolean;
  sources: Src[];
  byId: Map<number, Src>;
  /** Rückzug order: unguarded sources (deepest first, then highest id), then the Hüterlichter in the same order. */
  orderU: Src[];
  orderG: Src[];
  work: Int16Array;
  openIdx: Uint8Array;                 // by WorldGen.district value (0 = outside): 1 = open
  kerzeIdx: Uint8Array;
  from: { x: number; y: number } | null;   // centre of the source completed most recently (reveal wave origin)
  blassMask: Uint8Array;
  blassDirty: boolean;
  saumVersion: number;
  saum: number[];
  pendingPulse: DistrictId | null;     // light/pulse is announced once the pulse modifiers are in the index
  model: EnergyModel | null;
  busy: boolean;                       // re-entrancy guard for queries that ask sim-economy
  lastVersion: number;                 // field version already reported to the counters
}

const RUNTIMES = new WeakMap<SimContext, Runtime>();

export function createRuntime(ctx: SimContext): Runtime {
  const rt: Runtime = {
    fieldDirty: true, modelDirty: true, sources: [], byId: new Map(), orderU: [], orderG: [],
    work: new Int16Array(CELLS), openIdx: new Uint8Array(DISTRICTS.length + 1), kerzeIdx: new Uint8Array(DISTRICTS.length + 1),
    from: null, blassMask: new Uint8Array(CELLS), blassDirty: false, saumVersion: -1, saum: [],
    pendingPulse: null, model: null, busy: false, lastVersion: -1,
  };
  RUNTIMES.set(ctx, rt);
  return rt;
}

export function runtimeOf(ctx: SimContext): Runtime {
  return RUNTIMES.get(ctx) ?? createRuntime(ctx);
}

// ---- small state helpers

export function epilogue(ctx: SimContext): EndingDef['epilogue'] | null {
  const id = ctx.state.story.ending;
  return id ? ctx.content.endings[id]?.epilogue ?? null : null;
}

/** False once an ending removed the Dämmer: no fog, no open Quellen. */
export function hasDaemmer(ctx: SimContext): boolean {
  return epilogue(ctx)?.daemmer ?? true;
}

export function floodKind(ctx: SimContext): 'flut' | 'sternennacht' | 'none' {
  return epilogue(ctx)?.flood ?? 'flut';
}

export function windowNight(ctx: SimContext): boolean {
  return epilogue(ctx)?.night === 'window';
}

export function ext(ctx: SimContext, key: string, fallback = 0): number {
  const v = ctx.state.ext.light[key];
  return v === undefined ? fallback : v;
}

export function setExt(ctx: SimContext, key: string, v: number): void {
  ctx.state.ext.light[key] = v;
}

/** A building that exists functionally (first construction finished). */
export function isBuilt(b: BuildingInst): boolean {
  return b.level >= 1 && (b.state === 'active' || b.state === 'upgrading' || b.state === 'paused');
}

export function lightSpecOf(ctx: SimContext, type: BuildingId, level: number): LightSpec | null {
  const def = ctx.content.buildings[type];
  if (!def) return null;
  const lv = def.levels[Math.min(def.levels.length, Math.max(1, level)) - 1];
  return lv?.light ?? null;
}

export function dunkelstundeActive(ctx: SimContext): boolean {
  const d = ctx.state.light.dunkelstunde;
  return d !== null && ext(ctx, 'dsActive') === 1 && ctx.tick < d.until;
}

/** Night modes act during 'nacht' only and need the feature. */
export function nightModeDepth(ctx: SimContext, phaseIsNight: boolean): number {
  if (!phaseIsNight || !ctx.feature('nightModes')) return Infinity;
  const m = ctx.state.light.nightMode;
  return m === 'sparen' ? 2 : m === 'notlicht' ? 1 : Infinity;
}

export function markAllDirty(rt: Runtime): void {
  rt.fieldDirty = true;
  rt.modelDirty = true;
}

// ---- weather lookups (Ankerwetter)

export type WeatherKindDef = NonNullable<import('../../core').DistrictDef['weather']>['kinds'][number];

/** The district whose DistrictDef carries weather kinds (the Anker), or null. */
export function weatherDistrict(ctx: SimContext): DistrictId | null {
  for (const d of DISTRICTS) if (ctx.content.districts[d].weather) return d;
  return null;
}

export function weatherKind(ctx: SimContext, id: string): WeatherKindDef | null {
  const d = weatherDistrict(ctx);
  if (!d) return null;
  return ctx.content.districts[d].weather?.kinds.find((k) => k.id === id) ?? null;
}

/** Number of forecast entries kept in state.light.weather.next. */
export function weatherForecastLength(ctx: SimContext): number {
  return 1 + Math.max(0, Math.round(ctx.stat('forecastDays', 0)));
}
