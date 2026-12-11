// sim-city: reclaiming the dark city. Rubble (tap, wipe, Helfer), ruins (Bergen, Bewahren, release) and landmark restoration.
import { DISTRICTS, MAP_W, TICKS_PER_SECOND, idx, inMap } from '../../core';
import type { Bundle, Command, CommandHandler, CommandResult, LandmarkId, LandmarkState, Rng, RuinSite, SimContext } from '../../core';
import { OK, SWEEP_MAX, extAdd, extBundle, extClear, extGet, extSet, grant, isEmpty, no, rectLight, rt, scaled } from './rt';
import { queueOpen, recomputeVerbuende, submitJob } from './jobs';
import { districtChapter, landmarkSwitchCost, preserveCost, stageOf } from './values';

type Handler<T extends Command['type']> = CommandHandler<Extract<Command, { type: T }>>;

// ------------------------------------------------------------------------------------------------ rubble

export function rubbleAt(ctx: SimContext, x: number, y: number): boolean {
  if (!inMap(x, y)) return false;
  const i = idx(x, y);
  return ctx.derived.world.rubble[i] === 1 && rt(ctx).cleared[i] === 0;
}

/** A small seeded bundle that fits the chapter of the district (GAME_DESIGN 9.1). */
function rubbleLoot(rng: Rng, chapter: number): Bundle {
  const loot: Bundle = { schrott: 3 + rng.int(4) + chapter };
  if (chapter >= 2 && rng.chance(0.3)) loot.bauteile = 1 + rng.int(1 + Math.floor(chapter / 2));
  if (chapter >= 3 && rng.chance(0.2)) loot.lichtglas = 1 + rng.int(2);
  if (chapter >= 5 && rng.chance(0.15)) loot.legierung = 1;
  return loot;
}

/** Rubble is the district's to give: light spilling over a border does not open a district (its loot scales with its chapter). */
function inOpenDistrict(ctx: SimContext, x: number, y: number): boolean {
  const d = ctx.districtAt(x, y);
  return d !== null && ctx.districtOpen(d);
}

function clearRubble(ctx: SimContext, i: number, auto: boolean): void {
  const r = rt(ctx);
  const x = i % MAP_W;
  const y = (i - x) / MAP_W;
  r.cleared[i] = 1;
  ctx.state.map.rubbleCleared.push(i);
  ctx.derived.occupancy[i] = -1;
  const d = ctx.districtAt(x, y);
  if (d) r.rubbleLeft[d] = Math.max(0, r.rubbleLeft[d] - 1);
  const loot = rubbleLoot(ctx.rng('loot'), d ? districtChapter(ctx, d) : 1);
  grant(ctx, loot, 'rubble');
  ctx.emit({ type: 'rubble/cleared', x, y, loot, auto });
}

const clear: Handler<'rubble/clear'> = {
  check(ctx, cmd) {
    if (!Number.isInteger(cmd.x) || !Number.isInteger(cmd.y) || !inMap(cmd.x, cmd.y)) return no('invalid');
    if (!rubbleAt(ctx, cmd.x, cmd.y)) return no('nothing');
    if (!inOpenDistrict(ctx, cmd.x, cmd.y)) return no('district_closed');
    if (!ctx.q.light.exploredAt(cmd.x, cmd.y)) return no('unexplored');
    return ctx.q.light.levelAt(cmd.x, cmd.y) >= 1 ? OK : no('dark');
  },
  run(ctx, cmd) {
    clearRubble(ctx, idx(cmd.x, cmd.y), false);
    compact(ctx);
  },
};

function sweepCells(ctx: SimContext, cells: readonly number[]): number[] {
  const out: number[] = [];
  for (const i of cells) {
    if (!Number.isInteger(i) || i < 0 || i >= ctx.derived.world.rubble.length || out.includes(i)) continue;
    const x = i % MAP_W;
    const y = (i - x) / MAP_W;
    if (rubbleAt(ctx, x, y) && inOpenDistrict(ctx, x, y) && ctx.q.light.levelAt(x, y) >= 1) out.push(i);
  }
  return out;
}

const sweep: Handler<'rubble/sweep'> = {
  check(ctx, cmd) {
    if (!Array.isArray(cmd.cells) || cmd.cells.length === 0) return no('invalid');
    if (cmd.cells.length > SWEEP_MAX) return no('limit');
    return sweepCells(ctx, cmd.cells).length > 0 ? OK : no('nothing');
  },
  run(ctx, cmd) {
    for (const i of sweepCells(ctx, cmd.cells)) clearRubble(ctx, i, false);
    compact(ctx);
  },
};

function compact(ctx: SimContext): void {
  const r = rt(ctx);
  r.rubbleOrder = r.rubbleOrder.filter((i) => r.cleared[i] === 0);
}

/** Helfer: every `helperSecondsPerRubble` seconds each free worker clears the lit rubble cell nearest to the Leuchtfeuer. */
export function helperTick(ctx: SimContext): void {
  const r = rt(ctx);
  if (r.rubbleOrder.length === 0) return;
  const period = Math.max(1, Math.round(ctx.balance.helperSecondsPerRubble * TICKS_PER_SECOND));
  const acc = extGet(ctx, 'helperAcc') + 1;
  if (acc < period) {
    extSet(ctx, 'helperAcc', acc);
    return;
  }
  extSet(ctx, 'helperAcc', 0);
  let helpers = Math.min(SWEEP_MAX, Math.floor(ctx.q.economy.workforce().helpers + 1e-6));
  if (helpers <= 0) return;
  let any = false;
  for (const i of r.rubbleOrder) {
    if (helpers <= 0) break;
    if (r.cleared[i] === 1) continue;
    const x = i % MAP_W;
    const y = (i - x) / MAP_W;
    if (ctx.q.light.levelAt(x, y) < 1 || !inOpenDistrict(ctx, x, y)) continue;
    clearRubble(ctx, i, true);
    helpers--;
    any = true;
  }
  if (any) compact(ctx);
}

// ------------------------------------------------------------------------------------------------ ruins

function ruinAccess(ctx: SimContext, site: RuinSite): CommandResult {
  if (!ctx.districtOpen(site.district)) return no('district_closed');
  const light = rectLight(ctx, site.rect);
  if (!light.explored) return no('unexplored');
  return light.lit ? OK : no('dark');
}

export function salvageCheck(ctx: SimContext, ruin: number): CommandResult {
  const site = rt(ctx).ruinById.get(ruin);
  if (!site) return no('not_found');
  if (site.landmark !== undefined || site.protected) return no('protected');
  const rs = ctx.state.ruins[ruin];
  if (rs?.s === 'gone') return no('not_found');
  if (rs && rs.s !== 'preserved') return no('busy');
  if (rs?.tenant !== undefined) return no('occupied');
  const access = ruinAccess(ctx, site);
  if (!access.ok) return access;
  return queueOpen(ctx) ? OK : no('queue_full');
}

const salvage: Handler<'ruin/salvage'> = {
  check: (ctx, cmd) => salvageCheck(ctx, cmd.ruin),
  run(ctx, cmd) {
    if (ctx.state.ruins[cmd.ruin]?.s === 'preserved') extSet(ctx, 'wasPreserved.' + cmd.ruin, 1);
    ctx.state.ruins[cmd.ruin] = { s: 'queued', op: 'salvage' };
    submitJob(ctx, { k: 'ruin', ruin: cmd.ruin });
  },
};

export function preserveCheck(ctx: SimContext, ruin: number): CommandResult {
  if (!ctx.feature('preserve')) return no('locked');
  const site = rt(ctx).ruinById.get(ruin);
  if (!site) return no('not_found');
  if (site.landmark !== undefined) return no('invalid');
  const rs = ctx.state.ruins[ruin];
  if (rs?.s === 'gone') return no('not_found');
  if (rs?.s === 'preserved') return no('nothing');
  if (rs) return no('busy');
  const access = ruinAccess(ctx, site);
  if (!access.ok) return access;
  const missing = ctx.res.missing(preserveCost(ctx, site));
  if (!isEmpty(missing)) return no('cost', missing);
  return queueOpen(ctx) ? OK : no('queue_full');
}

const preserve: Handler<'ruin/preserve'> = {
  check: (ctx, cmd) => preserveCheck(ctx, cmd.ruin),
  run(ctx, cmd) {
    const cost = preserveCost(ctx, rt(ctx).ruinById.get(cmd.ruin)!);
    ctx.res.pay(cost);
    extClear(ctx, 'rp', cmd.ruin);
    extAdd(ctx, 'rp', cmd.ruin, cost);
    ctx.state.ruins[cmd.ruin] = { s: 'queued', op: 'preserve' };
    submitJob(ctx, { k: 'ruin', ruin: cmd.ruin });
  },
};

const release: Handler<'ruin/release'> = {
  check(ctx, cmd) {
    if (!rt(ctx).ruinById.has(cmd.ruin)) return no('not_found');
    const rs = ctx.state.ruins[cmd.ruin];
    if (!rs || rs.s !== 'preserved') return no('invalid');
    return rs.tenant === undefined ? OK : no('occupied');
  },
  run(ctx, cmd) {
    const refund = scaled(extBundle(ctx, 'rp', cmd.ruin), ctx.balance.refund.partial, Math.floor);
    extClear(ctx, 'rp', cmd.ruin);
    delete ctx.state.ruins[cmd.ruin];
    grant(ctx, refund, 'refund');
    ctx.emit({ type: 'ruin/released', ruin: cmd.ruin });
  },
};

// ------------------------------------------------------------------------------------------------ landmarks

export function landmarkSite(ctx: SimContext, id: LandmarkId): RuinSite | undefined {
  return ctx.derived.world.ruins.find((r) => r.landmark === id);
}

export function landmarkState(ctx: SimContext, id: LandmarkId): LandmarkState {
  return ctx.state.landmarks[id] ?? { stage: 0, working: false };
}

export function restoreCheck(ctx: SimContext, id: LandmarkId, purpose?: 'a' | 'b'): CommandResult {
  const def = ctx.content.landmarks[id];
  const site = landmarkSite(ctx, id);
  if (!def || !site) return no('not_found');
  const l = landmarkState(ctx, id);
  if (l.stage >= 3) return no('max_level');
  if (l.working || l.queued) return no('busy');
  if (l.stage === 2 && purpose !== 'a' && purpose !== 'b') return no('invalid');
  const access = ruinAccess(ctx, site);
  if (!access.ok) return access;
  const missing = ctx.res.missing(stageOf(def, l.stage)?.cost ?? {});
  if (!isEmpty(missing)) return no('cost', missing);
  return queueOpen(ctx) ? OK : no('queue_full');
}

const restore: Handler<'landmark/restore'> = {
  check: (ctx, cmd) => restoreCheck(ctx, cmd.id, cmd.purpose),
  run(ctx, cmd) {
    const def = ctx.content.landmarks[cmd.id];
    const l: LandmarkState = ctx.state.landmarks[cmd.id] ?? (ctx.state.landmarks[cmd.id] = { stage: 0, working: false });
    ctx.res.pay(stageOf(def, l.stage)?.cost ?? {});
    if (l.stage === 2 && cmd.purpose) l.purpose = cmd.purpose;
    l.queued = true;
    submitJob(ctx, { k: 'landmark', id: cmd.id });
  },
};

export function switchCheck(ctx: SimContext, id: LandmarkId): CommandResult {
  const def = ctx.content.landmarks[id];
  if (!def) return no('not_found');
  const l = landmarkState(ctx, id);
  if (l.stage < 3) return no('invalid');
  if (l.switched) return no('limit');
  const missing = ctx.res.missing(landmarkSwitchCost(def));
  return isEmpty(missing) ? OK : no('cost', missing);
}

const switchPurpose: Handler<'landmark/switch'> = {
  check: (ctx, cmd) => switchCheck(ctx, cmd.id),
  run(ctx, cmd) {
    const def = ctx.content.landmarks[cmd.id];
    const l = ctx.state.landmarks[cmd.id]!;
    ctx.res.pay(landmarkSwitchCost(def));
    l.purpose = l.purpose === 'a' ? 'b' : 'a';
    l.switched = true;
    ctx.emit({ type: 'landmark/switched', id: cmd.id });
    ctx.apply(def.purposes[l.purpose].effects ?? [], 'landmark');
    recomputeVerbuende(ctx, false);
    ctx.invalidateMods();
  },
};

/** Share of a district's rubble and ruin cells that has been dealt with (cleared, salvaged, preserved or restored). */
export function reclaimedShare(ctx: SimContext, d: (typeof DISTRICTS)[number]): number {
  const r = rt(ctx);
  const total = r.rubbleTotal[d] + r.ruinCells[d];
  if (total <= 0) return 1;
  let done = r.rubbleTotal[d] - r.rubbleLeft[d];
  for (const site of ctx.derived.world.ruins) {
    if (site.district !== d) continue;
    const handled = site.landmark !== undefined
      ? (ctx.state.landmarks[site.landmark]?.stage ?? 0) >= 3
      : ctx.state.ruins[site.id]?.s === 'gone' || ctx.state.ruins[site.id]?.s === 'preserved';
    if (handled) done += site.rect.w * site.rect.h;
  }
  return done / total;
}

export const reclaimCommands = {
  'rubble/clear': clear, 'rubble/sweep': sweep, 'ruin/salvage': salvage, 'ruin/preserve': preserve, 'ruin/release': release,
  'landmark/restore': restore, 'landmark/switch': switchPurpose,
};
