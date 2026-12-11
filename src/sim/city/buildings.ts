// sim-city: placement validation, building instances (player-built and fixed) and the build/* commands.
import { BLUEPRINT_IDS, MAP_H, MAP_W, Terrain, centerCell, footprintRect, forEachCellInRect, idx } from '../../core';
import type {
  BlueprintId, BuildingDef, BuildingId, BuildingInst, Bundle, CellRect, Command, CommandHandler, CommandResult, DistrictId, FixedSite, Job, LandmarkId,
  PlacementCheck, ReasonCode, Rot, SimContext,
} from '../../core';
import {
  MOVE_SECONDS, OK, OP_CONVERT, OP_MOVE, addInto, countOfType, defOf, districtOf, districtOfRect, extAdd, extBundle, extClear, extGet, extSet,
  grant, isEmpty, no, occupy, rectOf, rt, sameRect, scaled, ticksOf, vacate,
} from './rt';
import { crewFree, holdPause, processTimers, queueOpen, startTimer, submitJob, syncCrews } from './jobs';
import { convertCost, crewless, levelDef, placeCost, stageOf, upgradeCost, workSeconds } from './values';

type Handler<T extends Command['type']> = CommandHandler<Extract<Command, { type: T }>>;

// ------------------------------------------------------------------------------------------------ placement

export interface Placement { check: PlacementCheck; shell: number | null; slot: FixedSite | null; district: DistrictId | null }

function slotUnlocked(ctx: SimContext, site: FixedSite): boolean {
  if (!site.unlock) return true;
  return (ctx.state.megaprojects.progress[site.unlock.megaproject]?.stage ?? 0) >= site.unlock.stage;
}

/** The placement rule of 12.1, check by check in the binding order. */
export function checkPlacement(ctx: SimContext, type: BuildingId, x: number, y: number, rot: Rot, movingId?: number): Placement {
  const { state, derived, content } = ctx;
  const def = content.buildings[type] as BuildingDef | undefined;
  const rect: CellRect = def ? footprintRect(def.size, x, y, rot) : { x, y, w: 1, h: 1 };
  const cells: { x: number; y: number; ok: boolean }[] = [];
  for (let cy = rect.y; cy < rect.y + rect.h; cy++) for (let cx = rect.x; cx < rect.x + rect.w; cx++) cells.push({ x: cx, y: cy, ok: true });
  const fail = (reason: ReasonCode): Placement => ({ check: { ok: false, reason, rect, cells }, shell: null, slot: null, district: null });
  /** Marks the cells failing `bad`; true when any failed. */
  const mark = (bad: (cx: number, cy: number, i: number) => boolean): boolean => {
    let any = false;
    for (const c of cells) {
      if (bad(c.x, c.y, idx(c.x, c.y))) {
        c.ok = false;
        any = true;
      }
    }
    return any;
  };
  if (!def || !Number.isInteger(x) || !Number.isInteger(y)) return fail('unknown');
  const moving = movingId !== undefined;
  if (def.placement === 'fixed') return fail('locked');
  if (!moving && !ctx.unlocked(type)) return fail('locked');
  if (!moving && def.maxCount !== undefined && countOfType(ctx, type) >= def.maxCount) return fail('limit');

  const world = derived.world;
  const r = rt(ctx);
  if (rect.x < 0 || rect.y < 0 || rect.x + rect.w > MAP_W || rect.y + rect.h > MAP_H) return fail('terrain');
  if (mark((_x, _y, i) => world.district[i] === 0)) return fail('terrain');
  if (mark((cx, cy) => { const d = ctx.districtAt(cx, cy); return !d || !ctx.districtOpen(d); })) return fail('district_closed');
  const district = districtOfRect(ctx, rect);
  if (!district) return fail('terrain');
  if ((def.districts && !def.districts.includes(district)) || def.forbiddenDistricts?.includes(district)) return fail('terrain');

  let slot: FixedSite | null = null;
  if (def.placement === 'water') {
    if (mark((_x, _y, i) => world.terrain[i] !== Terrain.Water)) return fail('terrain');
  } else if (def.placement === 'slot') {
    slot = world.sites.find((s) => s.kind === 'wabenslot' && sameRect(s.rect, rect)) ?? null;
    if (!slot) return fail('no_slot');
    if (!slotUnlocked(ctx, slot)) return fail('locked');
  } else {
    if (mark((_x, _y, i) => world.terrain[i] !== Terrain.Lot && world.terrain[i] !== Terrain.Plaza)) return fail('terrain');
    if (def.placement === 'coast') {
      let water = false;
      forEachCellInRect({ x: rect.x - 1, y: rect.y, w: rect.w + 2, h: rect.h }, (_x, _y, i) => { if (world.terrain[i] === Terrain.Water) water = true; });
      forEachCellInRect({ x: rect.x, y: rect.y - 1, w: rect.w, h: rect.h + 2 }, (_x, _y, i) => { if (world.terrain[i] === Terrain.Water) water = true; });
      if (!water) return fail('terrain');
    } else if (def.placement === 'deposit') {
      let beside = false;
      const hit = (_x: number, _y: number, i: number): void => {
        const d = r.depositAt[i]!;
        if (d > 0 && world.deposits[d - 1]!.kind === def.depositKind) beside = true;
      };
      forEachCellInRect({ x: rect.x - 1, y: rect.y, w: rect.w + 2, h: rect.h }, hit);
      forEachCellInRect({ x: rect.x, y: rect.y - 1, w: rect.w, h: rect.h + 2 }, hit);
      if (!beside) return fail('no_deposit');
    }
  }

  if (mark((cx, cy) => !ctx.q.light.exploredAt(cx, cy))) return fail('unexplored');

  // Einzug: the footprint exactly covers a preserved ruin without tenant
  let shell: number | null = null;
  if (def.placement === 'lot') {
    const v = derived.occupancy[idx(rect.x, rect.y)]!;
    const tenantId = v >= 0 ? derived.buildingIndex.get(v)?.shell : undefined;
    const ruinId = v <= -2 && v > -1_000_000 ? -2 - v : moving && v === movingId && tenantId !== undefined ? tenantId : -1;
    const site = ruinId >= 0 ? r.ruinById.get(ruinId) : undefined;
    const rs = site ? state.ruins[site.id] : undefined;
    if (site && rs && rs.s === 'preserved' && (rs.tenant === undefined || rs.tenant === movingId) && sameRect(site.rect, rect)) shell = site.id;
  }
  const occupied = mark((_x, _y, i) => {
    const v = derived.occupancy[i]!;
    if (moving && v === movingId) return false;
    if (shell !== null && v === -2 - shell) return false;
    if (v !== -1) return true;
    const s = r.siteAt[i]!;
    return s > 0 && (!slot || world.sites[s - 1] !== slot);
  });
  if (occupied) return fail('occupied');

  const c = centerCell(rect);
  if (ctx.q.light.levelAt(c.x, c.y) < 1) return fail('dark');
  return { check: { ok: true, rect, cells }, shell, slot, district };
}

// ------------------------------------------------------------------------------------------------ instances

export function addBuilding(ctx: SimContext, type: BuildingId, x: number, y: number, rot: Rot, extra: Partial<BuildingInst> = {}): BuildingInst {
  const { state, derived } = ctx;
  const inst: BuildingInst = { id: state.buildings.nextId++, type, x, y, rot, level: 1, state: 'active', builtAt: ctx.tick, variant: 0, ...extra };
  state.buildings.list.push(inst);
  derived.buildingIndex.set(inst.id, inst);
  occupy(ctx, inst);
  return inst;
}

/** Removes an instance and everything this system keeps about it; a preserved shell stays standing. */
export function removeBuilding(ctx: SimContext, inst: BuildingInst): void {
  const { state, derived } = ctx;
  const rect = rectOf(ctx, inst);
  vacate(ctx, inst);
  leaveShell(ctx, inst);
  const at = state.buildings.list.indexOf(inst);
  if (at >= 0) state.buildings.list.splice(at, 1);
  derived.buildingIndex.delete(inst.id);
  rt(ctx).timedBuildings.delete(inst.id);
  extClear(ctx, 'p', inst.id);
  extClear(ctx, 'lj', inst.id);
  extSet(ctx, 'op.' + inst.id, 0);
  extSet(ctx, 'held.' + inst.id, 0);
  const job = state.jobs.findIndex((j) => j.k === 'building' && j.id === inst.id);
  const dropped = job >= 0 ? state.jobs.splice(job, 1)[0] : undefined;
  if (dropped) ctx.emit({ type: 'job/cancelled', job: dropped });
  ctx.emit({ type: 'building/removed', id: inst.id, building: inst.type, rect });
  syncCrews(ctx);
}

function leaveShell(ctx: SimContext, inst: BuildingInst): void {
  if (inst.shell === undefined) return;
  const rs = ctx.state.ruins[inst.shell];
  if (rs && rs.tenant === inst.id) delete rs.tenant;
  delete inst.shell;
}

/** Creates the building of a fixed site once (Leuchtfeuer, Unterschlupf, Altfeuer, Bahnstation, Kranzempfaenger, Wunder). */
export function placeFixed(ctx: SimContext, type: BuildingId, site: FixedSite | undefined, extra: Partial<BuildingInst> = {}): BuildingInst | null {
  if (!site || !ctx.content.buildings[type]) return null;
  const old = ctx.state.buildings.list.find((b) => b.site === site.id);
  if (old) return old;
  const inst = addBuilding(ctx, type, site.rect.x, site.rect.y, 0, { site: site.id, ...extra });
  ctx.emit({ type: 'building/placed', id: inst.id });
  ctx.emit({ type: 'building/completed', id: inst.id, level: inst.level });
  return inst;
}

/** The site an effect names; without an exact id, the first free site of the building's kind (optionally `<kind>_<district>`). */
export function findFixedSite(ctx: SimContext, building: BuildingId, site: string): FixedSite | undefined {
  const r = rt(ctx);
  const exact = r.siteById.get(site);
  if (exact) return exact;
  // CONTRACT-GAP: the ids of fixed sites are not part of the contract; an unknown id falls back to the first free site of the building's kind
  const taken = new Set(ctx.state.buildings.list.map((b) => b.site));
  const free = ctx.derived.world.sites.filter((s) => (s.kind as string) === building && !taken.has(s.id));
  return free.find((s) => s.id.startsWith(site) || site.endsWith(s.district)) ?? free[0];
}

// ------------------------------------------------------------------------------------------------ variants and accents

/** Number of variants the player may currently choose for a type (12.1). */
export function selectableVariants(ctx: SimContext, def: BuildingDef): number {
  const total = Math.max(1, def.variants ?? 1);
  if (def.id === 'musterlampe') return Math.min(total, 1 + ctx.statValue('landmarksRestored'));
  if (def.category !== 'dekor') return total;
  // CONTRACT-GAP: which decoration variant a bp_zier_<n> blueprint unlocks is not specified; the last variants of every decoration are gated, one per blueprint
  const zier = BLUEPRINT_IDS.filter((b) => b.startsWith('bp_zier_'));
  const gatedFrom = Math.max(1, total - zier.length);
  let open = Math.min(total, gatedFrom);
  for (let v = gatedFrom; v < total; v++) {
    const bp = zier[v - gatedFrom] as BlueprintId | undefined;
    if (!bp || !ctx.state.unlocks.blueprints.includes(bp)) break;
    open = v + 1;
  }
  return open;
}

function variantResult(ctx: SimContext, def: BuildingDef, variant: number | undefined): CommandResult {
  if (variant === undefined) return OK;
  if (!Number.isInteger(variant) || variant < 0 || variant >= Math.max(1, def.variants ?? 1)) return no('invalid');
  return variant < selectableVariants(ctx, def) ? OK : no('locked');
}

export function accentValid(ctx: SimContext, accent: number | null | undefined): boolean {
  return accent === null || accent === undefined || (Number.isInteger(accent) && accent >= 0 && accent < ctx.content.accents.length);
}

// ------------------------------------------------------------------------------------------------ single-building rules (shared with the bulk tools)

/** Fixed buildings that never change through build/* commands. */
function rooted(def: BuildingDef): boolean {
  return def.placement === 'fixed' && def.id !== 'unterschlupf';
}

const idle = (b: BuildingInst): boolean => (b.state === 'active' || b.state === 'paused') && b.pending === undefined;

export interface Wallet { stock: Bundle | null; queued: number; crewTaken: boolean }

function affordable(ctx: SimContext, cost: Bundle, wallet?: Wallet): Bundle {
  if (!wallet?.stock) return ctx.res.missing(cost);
  const missing: Bundle = {};
  for (const r of Object.keys(cost) as (keyof Bundle)[]) {
    const lack = (cost[r] ?? 0) - (wallet.stock[r] ?? ctx.res.get(r));
    if (lack > 1e-6) missing[r] = lack;
  }
  return missing;
}

function roomInQueue(ctx: SimContext, wallet?: Wallet): boolean {
  if (!wallet) return queueOpen(ctx);
  const jobs = ctx.state.jobs.length + wallet.queued;
  if (jobs < ctx.balance.buildQueueMax) return true;
  return jobs === 0 && !wallet.crewTaken && crewFree(ctx);
}

export function upgradeCheck(ctx: SimContext, b: BuildingInst | undefined, wallet?: Wallet): CommandResult {
  if (!b) return no('not_found');
  const def = defOf(ctx, b);
  if (rooted(def)) return no('protected');
  if (!idle(b)) return no('busy');
  if (b.level >= def.levels.length) return no('max_level');
  if (ctx.state.unlocks.maxLevel < Math.min(3, b.level + 1)) return no('level_gate');
  const missing = affordable(ctx, upgradeCost(ctx, b), wallet);
  if (!isEmpty(missing)) return no('cost', missing);
  return roomInQueue(ctx, wallet) ? OK : no('queue_full');
}

export function convertCheck(ctx: SimContext, b: BuildingInst | undefined, wallet?: Wallet): CommandResult {
  if (!b) return no('not_found');
  const def = defOf(ctx, b);
  const target = def.convertTo ? ctx.content.buildings[def.convertTo] : undefined;
  if (!target || rooted(def)) return no('invalid');
  if (!idle(b)) return no('busy');
  if (!ctx.unlocked(target.id)) return no('locked');
  if (target.maxCount !== undefined && countOfType(ctx, target.id) >= target.maxCount) return no('limit');
  const missing = affordable(ctx, convertCost(ctx, b), wallet);
  if (!isEmpty(missing)) return no('cost', missing);
  return crewless(target) || roomInQueue(ctx, wallet) ? OK : no('queue_full');
}

function pay(ctx: SimContext, b: BuildingInst, cost: Bundle): void {
  ctx.res.pay(cost);
  extAdd(ctx, 'p', b.id, cost);
  extClear(ctx, 'lj', b.id);
  extAdd(ctx, 'lj', b.id, cost);
}

export function runUpgrade(ctx: SimContext, b: BuildingInst): void {
  pay(ctx, b, upgradeCost(ctx, b));
  b.pending = 'upgrade';
  submitJob(ctx, { k: 'building', id: b.id });
}

export function runConvert(ctx: SimContext, b: BuildingInst): void {
  const def = defOf(ctx, b);
  const target = ctx.content.buildings[def.convertTo!];
  pay(ctx, b, convertCost(ctx, b));
  if (crewless(target)) {
    extSet(ctx, 'op.' + b.id, OP_CONVERT);
    const ticks = ticksOf(workSeconds(ctx, b, 'convert'));
    holdPause(ctx, b);
    b.state = 'upgrading';
    startTimer(ctx, b, ticks);
    ctx.emit({ type: 'building/upgradeStarted', id: b.id });
    syncCrews(ctx);
  } else {
    b.pending = 'convert';
    submitJob(ctx, { k: 'building', id: b.id });
  }
}

/** What a demolition pays back (12.1): everything spent within `refund.fullSeconds`, otherwise the partial share. */
export function refundOf(ctx: SimContext, b: BuildingInst): Bundle {
  const paid = extBundle(ctx, 'p', b.id);
  // work that no crew has started yet comes back in full, exactly as job/cancel would give it back
  if (b.state === 'queued') return scaled(paid, 1, Math.floor);
  const waiting = b.pending !== undefined ? extBundle(ctx, 'lj', b.id) : {};
  const fresh = ctx.tick - b.builtAt <= ctx.balance.refund.fullSeconds * 4;
  const share = fresh ? 1 : Math.min(1, Math.max(0, ctx.balance.refund.partial + ctx.stat('demolishRefund', 0)));
  const spent = addInto({ ...paid }, waiting, -1);
  return addInto(scaled(spent, share, Math.floor), waiting);
}

// ------------------------------------------------------------------------------------------------ commands

const place: Handler<'build/place'> = {
  check(ctx, cmd) {
    const def = ctx.content.buildings[cmd.building] as BuildingDef | undefined;
    if (!def) return no('unknown');
    const p = checkPlacement(ctx, cmd.building, cmd.x, cmd.y, cmd.rot);
    if (!p.check.ok) return no(p.check.reason ?? 'invalid');
    const variant = variantResult(ctx, def, cmd.variant);
    if (!variant.ok) return variant;
    const missing = ctx.res.missing(placeCost(ctx, cmd.building, p.shell !== null));
    if (!isEmpty(missing)) return no('cost', missing);
    return crewless(def) || queueOpen(ctx) ? OK : no('queue_full');
  },
  run(ctx, cmd) {
    const def = ctx.content.buildings[cmd.building];
    const p = checkPlacement(ctx, cmd.building, cmd.x, cmd.y, cmd.rot);
    const cost = placeCost(ctx, cmd.building, p.shell !== null);
    ctx.res.pay(cost);
    const extra: Partial<BuildingInst> = { level: 0, state: 'queued', variant: cmd.variant ?? 0 };
    if (p.slot) extra.site = p.slot.id;
    if (p.shell !== null) extra.shell = p.shell;
    const inst = addBuilding(ctx, cmd.building, cmd.x, cmd.y, cmd.rot, extra);
    extAdd(ctx, 'p', inst.id, cost);
    ctx.emit({ type: 'building/placed', id: inst.id });
    if (p.shell !== null) {
      ctx.state.ruins[p.shell]!.tenant = inst.id;
      ctx.emit({ type: 'ruin/occupied', ruin: p.shell, building: inst.id });
    }
    if (crewless(def)) {
      inst.state = 'constructing';
      startTimer(ctx, inst, ticksOf(workSeconds(ctx, inst, 'build')));
    } else {
      submitJob(ctx, { k: 'building', id: inst.id });
    }
  },
};

const upgrade: Handler<'build/upgrade'> = {
  check: (ctx, cmd) => upgradeCheck(ctx, ctx.building(cmd.id)),
  run: (ctx, cmd) => runUpgrade(ctx, ctx.building(cmd.id)!),
};

const convert: Handler<'build/convert'> = {
  check: (ctx, cmd) => convertCheck(ctx, ctx.building(cmd.id)),
  run: (ctx, cmd) => runConvert(ctx, ctx.building(cmd.id)!),
};

const move: Handler<'build/move'> = {
  check(ctx, cmd) {
    const b = ctx.building(cmd.id);
    if (!b) return no('not_found');
    if (defOf(ctx, b).placement === 'fixed') return no('protected');
    if (b.state !== 'active' || b.pending !== undefined) return no('busy');
    if (b.x === cmd.x && b.y === cmd.y && b.rot === cmd.rot) return no('nothing');
    const p = checkPlacement(ctx, b.type, cmd.x, cmd.y, cmd.rot, b.id);
    return p.check.ok ? OK : no(p.check.reason ?? 'invalid');
  },
  run(ctx, cmd) {
    const b = ctx.building(cmd.id)!;
    const p = checkPlacement(ctx, b.type, cmd.x, cmd.y, cmd.rot, b.id);
    const fromX = b.x;
    const fromY = b.y;
    vacate(ctx, b);
    leaveShell(ctx, b);
    b.x = cmd.x;
    b.y = cmd.y;
    b.rot = cmd.rot;
    if (p.slot) b.site = p.slot.id;
    if (p.shell !== null) {
      b.shell = p.shell;
      ctx.state.ruins[p.shell]!.tenant = b.id;
    }
    occupy(ctx, b);
    extSet(ctx, 'op.' + b.id, OP_MOVE);
    b.state = 'upgrading';
    startTimer(ctx, b, ticksOf(MOVE_SECONDS));
    ctx.emit({ type: 'building/moved', id: b.id, fromX, fromY });
    if (p.shell !== null) ctx.emit({ type: 'ruin/occupied', ruin: p.shell, building: b.id });
  },
};

const demolish: Handler<'build/demolish'> = {
  check(ctx, cmd) {
    const b = ctx.building(cmd.id);
    if (!b) return no('not_found');
    return defOf(ctx, b).placement === 'fixed' ? no('protected') : OK;
  },
  run(ctx, cmd) {
    const b = ctx.building(cmd.id)!;
    const refund = refundOf(ctx, b);
    removeBuilding(ctx, b);
    grant(ctx, refund, 'refund');
  },
};

const pause: Handler<'build/pause'> = {
  check(ctx, cmd) {
    const b = ctx.building(cmd.id);
    if (!b) return no('not_found');
    const def = defOf(ctx, b);
    const lv = levelDef(def, b.level);
    if (def.placement === 'fixed' && lv.workers <= 0 && lv.energy <= 0) return no('protected');
    if (b.state !== 'active' && b.state !== 'paused') return no('busy');
    return (b.state === 'paused') === cmd.paused ? no('nothing') : OK;
  },
  run(ctx, cmd) {
    const b = ctx.building(cmd.id)!;
    b.state = cmd.paused ? 'paused' : 'active';
    ctx.emit({ type: 'building/paused', id: b.id, paused: cmd.paused });
  },
};

/** The running timer `build/rush` and `q.city.timer` address. */
export type TimerRef =
  | { k: 'building'; b: BuildingInst; end: number }
  | { k: 'ruin'; ruin: number; end: number }
  | { k: 'landmark'; id: LandmarkId; end: number };

/** Ids >= 0 are building ids; a negative id -1 - ruinId addresses the timer of a ruin, or of the landmark standing on that ruin. */
export function timerRef(ctx: SimContext, id: number): TimerRef | null | undefined {
  // CONTRACT-GAP: build/rush and q.city.timer carry one numeric id although ruins and landmark stages have timers too
  if (id >= 0) {
    const b = ctx.building(id);
    if (!b) return undefined;
    return b.timerEnd !== undefined ? { k: 'building', b, end: b.timerEnd } : null;
  }
  const site = rt(ctx).ruinById.get(-1 - id);
  if (!site) return undefined;
  if (site.landmark) {
    const end = ctx.state.landmarks[site.landmark]?.timerEnd;
    return end !== undefined ? { k: 'landmark', id: site.landmark, end } : null;
  }
  const end = ctx.state.ruins[site.id]?.timerEnd;
  return end !== undefined ? { k: 'ruin', ruin: site.id, end } : null;
}

export function rushCost(ctx: SimContext, end: number): number {
  const seconds = Math.max(0, end - ctx.tick) / 4;
  return Math.max(1, Math.ceil(seconds / Math.max(1, ctx.balance.funken.rushSecondsPerFunke) - 1e-9));
}

const rush: Handler<'build/rush'> = {
  check(ctx, cmd) {
    if (!ctx.feature('funken')) return no('locked');
    const ref = timerRef(ctx, cmd.id);
    if (ref === undefined) return no('not_found');
    if (ref === null || ref.end <= ctx.tick) return no('nothing');
    const n = rushCost(ctx, ref.end);
    return ctx.res.get('funken') + 1e-6 >= n ? OK : no('funken', { funken: n });
  },
  run(ctx, cmd) {
    const ref = timerRef(ctx, cmd.id);
    if (!ref || !ctx.spendFunken(rushCost(ctx, ref.end), 'rush')) return;
    if (ref.k === 'building') ref.b.timerEnd = ctx.tick;
    else if (ref.k === 'ruin') ctx.state.ruins[ref.ruin]!.timerEnd = ctx.tick;
    else ctx.state.landmarks[ref.id]!.timerEnd = ctx.tick;
    processTimers(ctx);
  },
};

const style: Handler<'build/style'> = {
  check(ctx, cmd) {
    const b = ctx.building(cmd.id);
    if (!b) return no('not_found');
    const def = defOf(ctx, b);
    if (cmd.variant === undefined && cmd.accent === undefined && cmd.item === undefined) return no('nothing');
    if (cmd.variant !== undefined) {
      if (def.placement === 'fixed') return no('protected');
      const v = variantResult(ctx, def, cmd.variant);
      if (!v.ok) return v;
    }
    if (cmd.accent !== undefined) {
      if (!ctx.feature('accentColors')) return no('locked');
      if (!accentValid(ctx, cmd.accent)) return no('invalid');
    }
    if (cmd.item !== undefined && cmd.item !== null) {
      if (b.type !== 'fundsockel') return no('invalid');
      const decor = ctx.content.fundstuecke.some((f) => f.id === cmd.item && f.decor) && ctx.state.codex.fundstuecke.includes(cmd.item);
      if (!decor && !ctx.state.codex.andenken.includes(cmd.item)) return no('invalid');
    }
    return OK;
  },
  run(ctx, cmd) {
    const b = ctx.building(cmd.id)!;
    if (cmd.variant !== undefined) b.variant = cmd.variant;
    if (cmd.accent === null) delete b.accent;
    else if (cmd.accent !== undefined) b.accent = cmd.accent;
    if (cmd.item === null) delete b.item;
    else if (cmd.item !== undefined) b.item = cmd.item;
    ctx.emit({ type: 'building/styled', id: b.id });
  },
};

// ------------------------------------------------------------------------------------------------ bulk tools

export interface BulkWalk { count: number; affordable: number; cost: Bundle; costAffordable: Bundle; seconds: number; first: CommandResult; ids: number[] }

/** The walk of `build/bulk`: eligible buildings in id order, issued until one fails for cost or a full Bauliste. */
export function bulkWalk(ctx: SimContext, op: 'upgrade' | 'convert', type: BuildingId, district: DistrictId): BulkWalk {
  const out: BulkWalk = { count: 0, affordable: 0, cost: {}, costAffordable: {}, seconds: 0, first: no('nothing'), ids: [] };
  const def = ctx.content.buildings[type] as BuildingDef | undefined;
  if (!def) return out;
  const target = def.convertTo ? ctx.content.buildings[def.convertTo] : undefined;
  const wallet: Wallet = { stock: {}, queued: 0, crewTaken: false };
  const list = ctx.state.buildings.list.filter((b) => b.type === type && districtOf(ctx, b) === district).sort((a, b) => a.id - b.id);
  let stopped = false;
  for (const b of list) {
    const result = op === 'upgrade' ? upgradeCheck(ctx, b, wallet) : convertCheck(ctx, b, wallet);
    if (!result.ok && result.reason !== 'cost' && result.reason !== 'queue_full') continue;
    const cost = op === 'upgrade' ? upgradeCost(ctx, b) : convertCost(ctx, b);
    if (out.count === 0) out.first = result;
    out.count++;
    addInto(out.cost, cost);
    if (!result.ok) stopped = true;
    if (stopped) continue;
    out.affordable++;
    out.ids.push(b.id);
    addInto(out.costAffordable, cost);
    out.seconds += workSeconds(ctx, b, op);
    for (const r of Object.keys(cost) as (keyof Bundle)[]) wallet.stock![r] = (wallet.stock![r] ?? ctx.res.get(r)) - (cost[r] ?? 0);
    if (op === 'upgrade' || (target && !crewless(target))) {
      if (ctx.state.jobs.length + wallet.queued === 0 && !wallet.crewTaken && crewFree(ctx)) wallet.crewTaken = true;
      else wallet.queued++;
    }
  }
  return out;
}

const bulk: Handler<'build/bulk'> = {
  check(ctx, cmd) {
    if (!ctx.feature('bulkTools')) return no('locked');
    if (!ctx.content.buildings[cmd.building] || !ctx.content.districts[cmd.district]) return no('unknown');
    const walk = bulkWalk(ctx, cmd.op, cmd.building, cmd.district);
    return walk.affordable > 0 ? OK : walk.first;
  },
  run(ctx, cmd) {
    for (const id of bulkWalk(ctx, cmd.op, cmd.building, cmd.district).ids) {
      const b = ctx.building(id);
      if (!b) continue;
      const ok = cmd.op === 'upgrade' ? upgradeCheck(ctx, b) : convertCheck(ctx, b);
      if (!ok.ok) break;
      if (cmd.op === 'upgrade') runUpgrade(ctx, b);
      else runConvert(ctx, b);
    }
  },
};

// ------------------------------------------------------------------------------------------------ the Bauliste

/** Takes a waiting job back: full refund, and the target returns to what it was before the order. */
export function cancelJob(ctx: SimContext, job: Job): void {
  if (job.k === 'building') {
    const b = ctx.building(job.id);
    if (!b) return;
    if (b.state === 'queued') {
      const refund = extBundle(ctx, 'p', b.id);
      removeBuilding(ctx, b);
      grant(ctx, refund, 'refund');
    } else {
      const refund = extBundle(ctx, 'lj', b.id);
      extAdd(ctx, 'p', b.id, refund, -1);
      extClear(ctx, 'lj', b.id);
      delete b.pending;
      grant(ctx, refund, 'refund');
    }
  } else if (job.k === 'ruin') {
    const rs = ctx.state.ruins[job.ruin];
    if (!rs) return;
    if (rs.op === 'preserve') {
      grant(ctx, extBundle(ctx, 'rp', job.ruin), 'refund');
      extClear(ctx, 'rp', job.ruin);
    }
    if (extGet(ctx, 'wasPreserved.' + job.ruin) === 1) {
      ctx.state.ruins[job.ruin] = { s: 'preserved' };
      extSet(ctx, 'wasPreserved.' + job.ruin, 0);
    } else {
      delete ctx.state.ruins[job.ruin];
    }
  } else {
    const l = ctx.state.landmarks[job.id];
    const def = ctx.content.landmarks[job.id];
    if (!l || !def) return;
    delete l.queued;
    if (l.stage === 2) delete l.purpose;
    grant(ctx, stageOf(def, l.stage)?.cost ?? {}, 'refund');
  }
}

const cancel: Handler<'job/cancel'> = {
  check: (ctx, cmd) => (Number.isInteger(cmd.index) && cmd.index >= 0 && cmd.index < ctx.state.jobs.length ? OK : no('not_found')),
  run(ctx, cmd) {
    const job = ctx.state.jobs[cmd.index]!;
    ctx.state.jobs.splice(cmd.index, 1);
    cancelJob(ctx, job);
    ctx.emit({ type: 'job/cancelled', job });
  },
};

export const buildCommands = {
  'build/place': place, 'build/upgrade': upgrade, 'build/convert': convert, 'build/move': move, 'build/demolish': demolish,
  'build/pause': pause, 'build/rush': rush, 'build/style': style, 'build/bulk': bulk, 'job/cancel': cancel,
};
