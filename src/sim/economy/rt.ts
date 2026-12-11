// sim-economy internals: the per-sim runtime (never saved) and small shared helpers.
// `economySystem` is one object shared by every Sim, so all caches live in a Runtime keyed by the sim's context.
import { MAP_H, MAP_W, RESOURCES, idx, inMap } from '../../core';
import type {
  AuraKind, BuildingDef, BuildingInst, BuildingLevelDef, BuildingStatus, CommandResult, DistrictId, ResourceId, SimContext, StatScope,
} from '../../core';

export const CELLS = MAP_W * MAP_H;
/** An on-demand generator stands by while the battery holds at least this share of its capacity (core/content.ts, `generates.onDemand`). */
export const ON_DEMAND_SHARE = 0.3;
/** Shortage is smoothed over this many ticks (60 s, ARCHITECTURE 12.3 step 3). */
export const SHORTAGE_TICKS = 240;
export const UPGRADING_FACTOR = 0.5;
export const RANK_PERIOD = 20;
export const ACHIEVEMENT_PERIOD = 40;
export const MAX_ACTIVE_POOLS = 3;
export const MAX_EDICT_SLOTS = 4;
export const HUD_CHIPS = 3;
/** Buildings that feed the network as roots; they never get an efficiency entry (12.3 step 2). */
export const ROOT_TYPES: readonly string[] = ['leuchtfeuer', 'altfeuer', 'lichtquell'];

export const OK: CommandResult = { ok: true };
export const no = (reason: Exclude<CommandResult, { ok: true }>['reason'], detail?: Exclude<CommandResult, { ok: true }>['detail']): CommandResult =>
  (detail === undefined ? { ok: false, reason } : { ok: false, reason, detail });

export const RES_INDEX: Record<ResourceId, number> = (() => {
  const out = {} as Record<ResourceId, number>;
  RESOURCES.forEach((r, i) => { out[r] = i; });
  return out;
})();

export interface Flow { res: ResourceId; ri: number; rate: number; mul: number }   // rate per minute at full efficiency; mul = stat('output') (and 'wissenOutput')

/** One building that has workers, production, a service or a generator. */
export interface Entry {
  inst: BuildingInst; def: BuildingDef; lv: BuildingLevelDef;
  district: DistrictId | null; x: number; y: number; ci: number;   // centre cell
  scope: StatScope;
  gen: boolean; onDemand: boolean;
  running: boolean;                    // active or upgrading at level >= 1
  need: number; have: number;          // workers
  outs: Flow[]; ins: Flow[]; fuel: Flow[];
  bonus: number;                       // adjacency x deposit
  statMul: number;                     // stat('output') of the first output (reported efficiency)
  radiant: number;                     // stat('radiantBonus', 0, scope)
  boosted: boolean;
  // results of the last pass
  fLight: number; fWorkers: number; fInputs: number; fEnergy: number; fMood: number; fBonus: number; cut: number;
  ref: { eff: number; status: BuildingStatus; workers: number };   // the object stored in derived.econ.building
}

export interface Home { inst: BuildingInst; capacity: number; comfort: number; x: number; y: number; ci: number; district: DistrictId | null }
export interface Service { entry: Entry; kind: 'kantine' | 'klinik' | 'schule'; capacity: number }

export interface Runtime {
  stale: boolean;                      // structure: entries, workforce, caps, housing, cached stats
  workStale: boolean;                  // only the staffing changed (arrivals, crews, Rueckzug)
  auraStale: boolean;
  refreshing: boolean;                 // re-entrancy guard
  direct: boolean;                     // inside tick()/rebuild(): foreign derived slices may be read directly (7.3)
  entries: Entry[];
  byId: Map<number, Entry>;
  homes: Home[];
  services: Service[];
  resting: number;                     // workers resting during a Rueckzug
  // cached modifier values
  consNahrung: number; consWasser: number; kantineFood: number; serviceCoverage: number;
  zuzugRate: number; funkenPerMin: number; zGlobal: number; zDistrict: number;
  // values of other systems, captured inside tick()/rebuild()
  energyFactor: number; energyCapacity: number; litScore: number;
  flows: Float64Array;                 // derived.city.flows per resource (per minute)
  // scratch of the production pass
  stock: Float64Array; prod: Float64Array; cons: Float64Array; potential: Float64Array;   // per tick; potential = net before the cap cut
  food: Map<string, number>;           // potential nahrung per producer type (Nahrungsvielfalt)
  softlock: boolean;
  full: Uint8Array;                    // per resource: stock was at its cap after the last committed pass
  coverage: { kantine: number; klinik: number; schule: number };
  auraF: Record<AuraKind, Float32Array>;   // unrounded aura strengths
  auraMean: Record<AuraKind, number>;  // capacity-weighted mean at the homes
  zParts: { key: string; value: number }[];
  zTarget: number;
  lkParts: { key: string; value: number }[];
  modSig: string;                      // building `mods` signature of the last collectModifiers
  collectedSlots: number;              // edict slots used by the last collectModifiers
  lumpAvg: number;                     // Wissen per minute from actions (display only)
  lastWissen: number;
  blassLen: number;                    // state.light.blass.length at the last structural refresh (comfort -1 on Blassland)
}

const RUNTIMES = new WeakMap<SimContext, Runtime>();

export function runtime(ctx: SimContext): Runtime {
  let rt = RUNTIMES.get(ctx);
  if (!rt) {
    const n = RESOURCES.length;
    rt = {
      stale: true, workStale: false, auraStale: true, refreshing: false, direct: false,
      entries: [], byId: new Map(), homes: [], services: [], resting: 0,
      consNahrung: 0, consWasser: 0, kantineFood: 0.2, serviceCoverage: 1, zuzugRate: 1, funkenPerMin: 0, zGlobal: 0, zDistrict: 0,
      energyFactor: 1, energyCapacity: 0, litScore: 0, flows: new Float64Array(n),
      stock: new Float64Array(n), prod: new Float64Array(n), cons: new Float64Array(n), potential: new Float64Array(n),
      food: new Map(), softlock: false, full: new Uint8Array(n),
      coverage: { kantine: 0, klinik: 0, schule: 0 },
      auraF: { gruen: new Float32Array(CELLS), kultur: new Float32Array(CELLS), rauch: new Float32Array(CELLS) },
      auraMean: { gruen: 0, kultur: 0, rauch: 0 },
      zParts: [], zTarget: 0, lkParts: [], modSig: '', collectedSlots: 0, lumpAvg: 0, lastWissen: -1, blassLen: 0,
    };
    RUNTIMES.set(ctx, rt);
  }
  return rt;
}

/** Light level of a cell: straight from the field inside tick()/rebuild(), through sim-light's query anywhere else (7.3). */
export function levelAt(ctx: SimContext, rt: Runtime, x: number, y: number): number {
  if (!inMap(x, y)) return 0;
  return rt.direct ? ctx.derived.light.level[idx(x, y)] ?? 0 : ctx.q.light.levelAt(x, y);
}

export const ext = (ctx: SimContext, key: string): number => ctx.state.ext.economy[key] ?? 0;
export function setExt(ctx: SimContext, key: string, v: number): void {
  if (v === 0) delete ctx.state.ext.economy[key];
  else ctx.state.ext.economy[key] = v;
}

export const levelDef = (def: BuildingDef, level: number): BuildingLevelDef => def.levels[Math.max(0, Math.min(def.levels.length, level) - 1)]!;
export const isRunning = (b: BuildingInst): boolean => b.level >= 1 && (b.state === 'active' || b.state === 'upgrading');
/** Standing and usable (storage, housing, auras): everything that has been built once, paused or not. */
export const isBuilt = (b: BuildingInst): boolean => b.level >= 1 && b.state !== 'queued' && b.state !== 'constructing';
