// sim-city internals: the per-sim runtime (never saved), derived-slice maintenance and small shared helpers.
// `citySystem` is one object shared by every Sim, so every cache lives in a Runtime keyed by the sim's context.
import { DISTRICTS, EPS, MAP_H, MAP_W, OCC_BLOCKED, RESOURCES, TICKS_PER_SECOND, centerCell, footprintRect, forEachCellInRect, idx, inMap } from '../../core';
import type {
  BuildingDef, BuildingId, BuildingInst, Bundle, CellRect, CommandResult, DistrictId, EndingDef, FixedSite, LandmarkId, ReasonCode, ResourceId,
  RuinSite, RuinState, SimContext,
} from '../../core';
import { generateWorld } from './world';

export const CELLS = MAP_W * MAP_H;
export const OK: CommandResult = { ok: true };
export const no = (reason: ReasonCode, detail?: Bundle | string): CommandResult => (detail === undefined ? { ok: false, reason } : { ok: false, reason, detail });

/** A level-1 building (or conversion target) with at most this many base seconds never needs a crew (12.1). */
export const CREWLESS_SECONDS = 8;
export const MOVE_SECONDS = 30;
export const SWEEP_MAX = 32;
export const SWITCH_SHARE = 0.25;
export const PRAEGUNG_LIT_SHARE = 0.5;
export const BITTE_RADIUS = 6;
export const PIN_KEEP_SHARE = 0.9;
/** Running work on an existing building, stored in `state.ext.city['op.<id>']`. */
export const OP_UPGRADE = 1;
export const OP_CONVERT = 2;
export const OP_MOVE = 3;

export interface Runtime {
  ruinById: Map<number, RuinSite>;
  siteById: Map<string, FixedSite>;
  siteAt: Int16Array;                  // cell -> index into world.sites + 1 (0 = none)
  depositAt: Int16Array;               // cell -> index into world.deposits + 1
  cleared: Uint8Array;                 // 1 = rubble cell already cleared
  rubbleOrder: number[];               // remaining rubble cells, nearest to the Leuchtfeuer first
  rubbleTotal: Record<DistrictId, number>;
  rubbleLeft: Record<DistrictId, number>;
  ruinCells: Record<DistrictId, number>;
  timedBuildings: Set<number>;         // ids of buildings, ruins and landmarks that carry a timerEnd
  timedRuins: Set<number>;
  timedLandmarks: Set<LandmarkId>;
  crewsDirty: boolean;
  flowRing: Bundle[];                  // megaproject Dauerauftrag: amounts moved in each of the last 60 seconds
  flowPos: number;
}

const RUNTIMES = new WeakMap<SimContext, Runtime>();

export function rt(ctx: SimContext): Runtime {
  let r = RUNTIMES.get(ctx);
  if (!r) {
    r = buildRuntime(ctx);
    RUNTIMES.set(ctx, r);
  }
  return r;
}

const perDistrict = (): Record<DistrictId, number> => {
  const out = {} as Record<DistrictId, number>;
  for (const d of DISTRICTS) out[d] = 0;
  return out;
};

/** Rebuilds the world, the occupancy grid, the building index and every cache from the state (create, load). */
export function buildRuntime(ctx: SimContext): Runtime {
  const { state, derived, content } = ctx;
  const world = generateWorld(content, state.seed);
  derived.world = world;
  const r: Runtime = {
    ruinById: new Map(), siteById: new Map(), siteAt: new Int16Array(CELLS), depositAt: new Int16Array(CELLS), cleared: new Uint8Array(CELLS),
    rubbleOrder: [], rubbleTotal: perDistrict(), rubbleLeft: perDistrict(), ruinCells: perDistrict(),
    timedBuildings: new Set(), timedRuins: new Set(), timedLandmarks: new Set(), crewsDirty: true, flowRing: [], flowPos: 0,
  };
  RUNTIMES.set(ctx, r);
  const occ = derived.occupancy;
  occ.fill(-1);
  derived.buildingIndex.clear();
  for (const i of state.map.rubbleCleared) if (i >= 0 && i < CELLS) r.cleared[i] = 1;
  for (let i = 0; i < CELLS; i++) {
    if (world.rubble[i] !== 1) continue;
    const d = DISTRICTS[world.district[i]! - 1];
    if (d) r.rubbleTotal[d]++;
    if (r.cleared[i] === 1) continue;
    occ[i] = OCC_BLOCKED;
    r.rubbleOrder.push(i);
    if (d) r.rubbleLeft[d]++;
  }
  const beacon = world.sites.find((s) => s.kind === 'leuchtfeuer');
  const bx = beacon ? beacon.rect.x + 1 : MAP_W / 2;
  const by = beacon ? beacon.rect.y + 1 : MAP_H / 2;
  const dist = (i: number): number => {
    const x = i % MAP_W;
    const y = (i - x) / MAP_W;
    return (x - bx) * (x - bx) + (y - by) * (y - by);
  };
  r.rubbleOrder.sort((a, b) => dist(a) - dist(b) || a - b);
  world.deposits.forEach((d, n) => forEachCellInRect(d.rect, (_x, _y, i) => { occ[i] = OCC_BLOCKED; r.depositAt[i] = n + 1; }));
  world.sites.forEach((s, n) => {
    r.siteById.set(s.id, s);
    forEachCellInRect(s.rect, (_x, _y, i) => {
      r.siteAt[i] = n + 1;
      if (s.kind !== 'wabenslot') occ[i] = OCC_BLOCKED;
    });
  });
  for (const q of world.quellen) if (inMap(q.x, q.y)) occ[idx(q.x, q.y)] = OCC_BLOCKED;
  for (const ruin of world.ruins) {
    r.ruinById.set(ruin.id, ruin);
    r.ruinCells[ruin.district] += ruin.rect.w * ruin.rect.h;
    const rs = state.ruins[ruin.id];
    if (rs?.s === 'gone') continue;
    forEachCellInRect(ruin.rect, (_x, _y, i) => { occ[i] = -2 - ruin.id; });
    if (rs?.timerEnd !== undefined) r.timedRuins.add(ruin.id);
  }
  for (const id of Object.keys(state.landmarks) as LandmarkId[]) if (state.landmarks[id]?.timerEnd !== undefined) r.timedLandmarks.add(id);
  for (const b of state.buildings.list) {
    if (!content.buildings[b.type]) continue;
    derived.buildingIndex.set(b.id, b);
    occupy(ctx, b);
    if (b.timerEnd !== undefined) r.timedBuildings.add(b.id);
  }
  return r;
}

// ------------------------------------------------------------------------------------------------ geometry and occupancy

export function defOf(ctx: SimContext, b: BuildingInst): BuildingDef {
  return ctx.content.buildings[b.type];
}

export function rectOf(ctx: SimContext, b: BuildingInst): CellRect {
  return footprintRect(defOf(ctx, b).size, b.x, b.y, b.rot);
}

/** Cells a building blocks: its footprint, and for a fixed building the whole reserved site. */
export function occupy(ctx: SimContext, b: BuildingInst): void {
  const occ = ctx.derived.occupancy;
  forEachCellInRect(rectOf(ctx, b), (_x, _y, i) => { occ[i] = b.id; });
  const site = b.site !== undefined ? rt(ctx).siteById.get(b.site) : undefined;
  if (site && site.kind !== 'wabenslot') forEachCellInRect(site.rect, (_x, _y, i) => { occ[i] = b.id; });
}

/** Frees the cells of a building; a preserved shell shows through again. */
export function vacate(ctx: SimContext, b: BuildingInst): void {
  const occ = ctx.derived.occupancy;
  const r = rt(ctx);
  const back = b.shell !== undefined ? -2 - b.shell : -1;
  forEachCellInRect(rectOf(ctx, b), (_x, _y, i) => { if (occ[i] === b.id) occ[i] = back; });
  const site = b.site !== undefined ? r.siteById.get(b.site) : undefined;
  if (site && site.kind !== 'wabenslot') forEachCellInRect(site.rect, (_x, _y, i) => { if (occ[i] === b.id || occ[i] === -1) occ[i] = OCC_BLOCKED; });
  const q = b.site !== undefined ? ctx.derived.world.quellen.find((x) => x.id === b.site) : undefined;
  if (q) occ[idx(q.x, q.y)] = OCC_BLOCKED;
}

export function districtOfRect(ctx: SimContext, r: CellRect): DistrictId | null {
  const c = centerCell(r);
  return ctx.districtAt(c.x, c.y);
}

export function districtOf(ctx: SimContext, b: BuildingInst): DistrictId | null {
  return districtOfRect(ctx, rectOf(ctx, b));
}

export function sameRect(a: CellRect, b: CellRect): boolean {
  return a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
}

export function ruinState(ctx: SimContext, ruin: number): RuinState | null {
  return ctx.state.ruins[ruin] ?? null;
}

/** True when some cell of the rect is lit (level >= 1); `explored` when some cell was revealed at least once. */
export function rectLight(ctx: SimContext, r: CellRect): { lit: boolean; explored: boolean } {
  let lit = false;
  let explored = false;
  forEachCellInRect(r, (x, y) => {
    if (!lit && ctx.q.light.levelAt(x, y) >= 1) lit = true;
    if (!explored && ctx.q.light.exploredAt(x, y)) explored = true;
  });
  return { lit, explored: explored || lit };
}

// ------------------------------------------------------------------------------------------------ bundles

export function bundleKeys(b: Bundle): ResourceId[] {
  return RESOURCES.filter((r) => (b[r] ?? 0) > EPS);
}

export function addInto(target: Bundle, b: Bundle, factor = 1): Bundle {
  for (const r of bundleKeys(b)) target[r] = (target[r] ?? 0) + (b[r] ?? 0) * factor;
  return target;
}

export function scaled(b: Bundle, factor: number, round: (n: number) => number = (n) => n): Bundle {
  const out: Bundle = {};
  for (const r of bundleKeys(b)) {
    const v = round((b[r] ?? 0) * factor);
    if (v > EPS) out[r] = v;
  }
  return out;
}

export function isEmpty(b: Bundle): boolean {
  return bundleKeys(b).length === 0;
}

/** Whole numbers, at least 1 for every good that costs anything. */
export const roundCost = (n: number): number => (n <= EPS ? 0 : Math.max(1, Math.round(n)));

/** Grants a bundle through the kernel so that caps apply and the overflow is announced (`res/overflow`). */
export function grant(ctx: SimContext, b: Bundle, source: string): void {
  if (!isEmpty(b)) ctx.apply([{ k: 'res', bundle: b }], source);
}

export function seValue(ctx: SimContext, b: Bundle): number {
  const se = ctx.balance.se as Partial<Record<ResourceId, number>>;
  let v = 0;
  for (const r of bundleKeys(b)) v += (b[r] ?? 0) * (se[r] ?? 1);
  return v;
}

// ------------------------------------------------------------------------------------------------ state.ext.city records

const key = (prefix: string, id: number | string, res: ResourceId): string => prefix + '.' + id + '.' + res;

/** Reads a bundle stored as `<prefix>.<id>.<res>` numbers in state.ext.city. */
export function extBundle(ctx: SimContext, prefix: string, id: number | string): Bundle {
  const ext = ctx.state.ext.city;
  const out: Bundle = {};
  for (const r of RESOURCES) {
    const v = ext[key(prefix, id, r)];
    if (v !== undefined && v > EPS) out[r] = v;
  }
  return out;
}

export function extAdd(ctx: SimContext, prefix: string, id: number | string, b: Bundle, factor = 1): void {
  const ext = ctx.state.ext.city;
  for (const r of bundleKeys(b)) {
    const k = key(prefix, id, r);
    const v = (ext[k] ?? 0) + (b[r] ?? 0) * factor;
    if (v > EPS) ext[k] = v;
    else delete ext[k];
  }
}

export function extClear(ctx: SimContext, prefix: string, id: number | string): void {
  const ext = ctx.state.ext.city;
  for (const r of RESOURCES) delete ext[key(prefix, id, r)];
}

export function extGet(ctx: SimContext, k: string): number {
  return ctx.state.ext.city[k] ?? 0;
}

export function extSet(ctx: SimContext, k: string, v: number): void {
  if (v === 0) delete ctx.state.ext.city[k];
  else ctx.state.ext.city[k] = v;
}

// ------------------------------------------------------------------------------------------------ misc

export const ticksOf = (seconds: number): number => Math.max(1, Math.round(seconds * TICKS_PER_SECOND));

export function epilogue(ctx: SimContext): EndingDef['epilogue'] | null {
  const e = ctx.state.story.ending;
  return e ? ctx.content.endings[e]?.epilogue ?? null : null;
}

export function countOfType(ctx: SimContext, type: BuildingId): number {
  let n = 0;
  for (const b of ctx.state.buildings.list) if (b.type === type) n++;
  return n;
}

export function litShare(ctx: SimContext, d: DistrictId): number {
  // CONTRACT-GAP: LightQueries has no lit-share query; the kernel's own requirement check reads the same slice
  const l = ctx.derived.light.litByDistrict[d];
  return l && l.total > 0 ? l.lit / l.total : 0;
}
