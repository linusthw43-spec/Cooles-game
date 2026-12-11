// sim-city: crews, the Bauliste and every work timer of this system (buildings, ruins, landmark stages).
import { forEachCellInRect } from '../../core';
import type { BuildingInst, Bundle, Job, LandmarkId, SimContext } from '../../core';
import { OP_CONVERT, OP_MOVE, OP_UPGRADE, defOf, extClear, extGet, extSet, grant, rt, ticksOf } from './rt';
import { crewless, districtChapter, preserveSeconds, preserveWissen, ruinYield, salvageSeconds, salvageWissen, stageOf, workSeconds } from './values';

// ------------------------------------------------------------------------------------------------ crews

export function crewsTotal(ctx: SimContext): number {
  return Math.max(1, Math.floor(ctx.stat('crews', ctx.balance.crewsBase) + 1e-6));
}

/** Does the running timer of this building hold a crew? Small first constructions, small conversions and moves do not. */
export function usesCrew(ctx: SimContext, b: BuildingInst): boolean {
  if (b.timerEnd === undefined) return false;
  const def = defOf(ctx, b);
  if (b.state === 'constructing') return !crewless(def);
  if (b.state !== 'upgrading') return false;
  const op = extGet(ctx, 'op.' + b.id);
  if (op === OP_UPGRADE) return true;
  if (op === OP_CONVERT) {
    const target = def.convertTo ? ctx.content.buildings[def.convertTo] : undefined;
    return !target || !crewless(target);
  }
  return false;
}

function busyCrews(ctx: SimContext): number {
  const r = rt(ctx);
  let n = r.timedRuins.size + r.timedLandmarks.size;
  for (const id of r.timedBuildings) {
    const b = ctx.derived.buildingIndex.get(id);
    if (b && usesCrew(ctx, b)) n++;
  }
  return n;
}

/** Writes derived.city.crews (always current after a mutation of this system). */
export function syncCrews(ctx: SimContext): void {
  const crews = ctx.derived.city.crews;
  crews.total = crewsTotal(ctx);
  crews.busy = busyCrews(ctx);
  rt(ctx).crewsDirty = false;
}

export function crewFree(ctx: SimContext): boolean {
  syncCrews(ctx);
  return ctx.derived.city.crews.busy < ctx.derived.city.crews.total;
}

/** A job that needs a crew is accepted while a crew is idle or the Bauliste has room (12.1). */
export function queueOpen(ctx: SimContext): boolean {
  return ctx.state.jobs.length < ctx.balance.buildQueueMax || (ctx.state.jobs.length === 0 && crewFree(ctx));
}

// ------------------------------------------------------------------------------------------------ durations

/** Ticks a job takes once a crew starts it. */
export function jobTicks(ctx: SimContext, job: Job): number {
  if (job.k === 'building') {
    const b = ctx.derived.buildingIndex.get(job.id);
    if (!b) return 1;
    return ticksOf(workSeconds(ctx, b, b.state === 'queued' ? 'build' : b.pending === 'convert' ? 'convert' : 'upgrade'));
  }
  if (job.k === 'ruin') {
    const site = rt(ctx).ruinById.get(job.ruin);
    if (!site) return 1;
    return ticksOf(ctx.state.ruins[job.ruin]?.op === 'preserve' ? preserveSeconds(ctx, site) : salvageSeconds(ctx, site));
  }
  const def = ctx.content.landmarks[job.id];
  const stage = ctx.state.landmarks[job.id]?.stage ?? 0;
  return ticksOf(stageOf(def, stage)?.seconds ?? 1);
}

// ------------------------------------------------------------------------------------------------ starting work

/** A paused building stays paused through an upgrade or conversion: the player switched it off on purpose. */
export function holdPause(ctx: SimContext, b: BuildingInst): void {
  extSet(ctx, 'held.' + b.id, b.state === 'paused' ? 1 : 0);
}

/** Starts a timer on a building without the Bauliste (small buildings, conversions, moves). */
export function startTimer(ctx: SimContext, b: BuildingInst, ticks: number, from = ctx.tick): void {
  b.timerEnd = from + ticks;
  rt(ctx).timedBuildings.add(b.id);
}

function startJob(ctx: SimContext, job: Job, from: number): void {
  const r = rt(ctx);
  const ticks = jobTicks(ctx, job);
  if (job.k === 'building') {
    const b = ctx.derived.buildingIndex.get(job.id);
    if (!b) return;
    if (b.state === 'queued') {
      b.state = 'constructing';
    } else {
      extSet(ctx, 'op.' + b.id, b.pending === 'convert' ? OP_CONVERT : OP_UPGRADE);
      delete b.pending;
      holdPause(ctx, b);
      b.state = 'upgrading';
      ctx.emit({ type: 'building/upgradeStarted', id: b.id });
    }
    startTimer(ctx, b, ticks, from);
  } else if (job.k === 'ruin') {
    const rs = ctx.state.ruins[job.ruin];
    if (!rs) return;
    const preserve = rs.op === 'preserve';
    rs.s = preserve ? 'preserving' : 'salvaging';
    rs.timerEnd = from + ticks;
    r.timedRuins.add(job.ruin);
    ctx.emit(preserve ? { type: 'ruin/preserveStarted', ruin: job.ruin } : { type: 'ruin/salvageStarted', ruin: job.ruin });
  } else {
    const l = ctx.state.landmarks[job.id];
    if (!l) return;
    delete l.queued;
    l.working = true;
    l.timerEnd = from + ticks;
    r.timedLandmarks.add(job.id);
    ctx.emit({ type: 'landmark/stageStarted', id: job.id, stage: l.stage + 1 });
  }
  ctx.emit({ type: 'job/started', job });
  syncCrews(ctx);
}

/** Hands a paid job to a crew, or appends it to the Bauliste. The caller has put the target into its waiting form. */
export function submitJob(ctx: SimContext, job: Job): void {
  if (ctx.state.jobs.length === 0 && crewFree(ctx)) {
    startJob(ctx, job, ctx.tick);
  } else {
    ctx.state.jobs.push(job);
    ctx.emit({ type: 'job/queued', job });
  }
}

// ------------------------------------------------------------------------------------------------ finishing work

function finishBuilding(ctx: SimContext, b: BuildingInst): void {
  delete b.timerEnd;
  rt(ctx).timedBuildings.delete(b.id);
  if (b.state === 'constructing') {
    b.level = 1;
    b.state = 'active';
    ctx.emit({ type: 'building/completed', id: b.id, level: 1 });
    return;
  }
  const op = extGet(ctx, 'op.' + b.id);
  extSet(ctx, 'op.' + b.id, 0);
  extClear(ctx, 'lj', b.id);
  b.state = extGet(ctx, 'held.' + b.id) === 1 ? 'paused' : 'active';
  extSet(ctx, 'held.' + b.id, 0);
  if (op === OP_UPGRADE) {
    b.level += 1;
    ctx.emit({ type: 'building/completed', id: b.id, level: b.level });
  } else if (op === OP_CONVERT) {
    const from = b.type;
    const to = defOf(ctx, b).convertTo;
    if (to && ctx.content.buildings[to]) {
      b.type = to;
      b.level = 1;
      b.variant = 0;
      ctx.emit({ type: 'building/converted', id: b.id, from });
    }
  }
}

function finishRuin(ctx: SimContext, ruin: number): void {
  const r = rt(ctx);
  const rs = ctx.state.ruins[ruin];
  const site = r.ruinById.get(ruin);
  r.timedRuins.delete(ruin);
  if (!rs || !site) return;
  if (rs.s === 'preserving') {
    ctx.state.ruins[ruin] = { s: 'preserved' };
    grant(ctx, { wissen: preserveWissen(ctx, site) }, 'ruin');
    ctx.emit({ type: 'ruin/preserved', ruin });
    return;
  }
  const loot: Bundle = { ...ruinYield(ctx, site), wissen: salvageWissen(ctx, site) };
  ctx.state.ruins[ruin] = { s: 'gone' };
  const occ = ctx.derived.occupancy;
  forEachCellInRect(site.rect, (_x, _y, i) => { if (occ[i] === -2 - ruin) occ[i] = -1; });
  extClear(ctx, 'rp', ruin);
  extSet(ctx, 'wasPreserved.' + ruin, 0);
  grant(ctx, loot, 'ruin');
  ctx.emit({ type: 'ruin/salvaged', ruin, loot });
}

function finishLandmark(ctx: SimContext, id: LandmarkId): void {
  const l = ctx.state.landmarks[id];
  const def = ctx.content.landmarks[id];
  rt(ctx).timedLandmarks.delete(id);
  if (!l || !def) return;
  delete l.timerEnd;
  l.working = false;
  l.stage = Math.min(3, l.stage + 1) as 1 | 2 | 3;
  grant(ctx, { wissen: ctx.balance.research.landmarkStage * districtChapter(ctx, def.district) }, 'landmark');
  ctx.emit({ type: 'landmark/stage', id, stage: l.stage });
  if (l.stage === 3) {
    const purpose = l.purpose ?? 'a';
    l.purpose = purpose;
    ctx.emit({ type: 'landmark/restored', id, purpose });
    ctx.apply(def.purposes[purpose].effects ?? [], 'landmark');
    recomputeVerbuende(ctx, false);
    ctx.invalidateMods();
  }
}

/** Active Verbuende: every part restored with the named purpose. */
export function recomputeVerbuende(ctx: SimContext, silent: boolean): void {
  const before = ctx.derived.city.verbuende;
  const now: string[] = [];
  for (const v of ctx.content.verbuende) {
    const active = v.parts.length > 0 && v.parts.every((p) => {
      const l = ctx.state.landmarks[p.landmark];
      return !!l && l.stage >= 3 && l.purpose === p.purpose;
    });
    if (active) now.push(v.id);
  }
  if (!silent) {
    for (const id of now) if (!before.includes(id)) ctx.emit({ type: 'verbund/changed', id, active: true });
    for (const id of before) if (!now.includes(id)) ctx.emit({ type: 'verbund/changed', id, active: false });
  }
  ctx.derived.city.verbuende = now;
}

// ------------------------------------------------------------------------------------------------ the tick

interface Due { end: number; kind: 0 | 1 | 2; id: number | LandmarkId; crew: boolean }

function collectDue(ctx: SimContext): Due[] {
  const r = rt(ctx);
  const now = ctx.tick;
  const due: Due[] = [];
  for (const id of r.timedBuildings) {
    const b = ctx.derived.buildingIndex.get(id);
    if (!b || b.timerEnd === undefined) { r.timedBuildings.delete(id); continue; }
    if (b.timerEnd <= now) due.push({ end: b.timerEnd, kind: 0, id, crew: usesCrew(ctx, b) });
  }
  for (const id of r.timedRuins) {
    const rs = ctx.state.ruins[id];
    if (!rs || rs.timerEnd === undefined) { r.timedRuins.delete(id); continue; }
    if (rs.timerEnd <= now) due.push({ end: rs.timerEnd, kind: 1, id, crew: true });
  }
  for (const id of r.timedLandmarks) {
    const l = ctx.state.landmarks[id];
    if (!l || l.timerEnd === undefined) { r.timedLandmarks.delete(id); continue; }
    if (l.timerEnd <= now) due.push({ end: l.timerEnd, kind: 2, id, crew: true });
  }
  due.sort((a, b) => a.end - b.end || a.kind - b.kind || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return due;
}

/** Completes every due timer in the order of its end; a crew that finished pulls the next job of the Bauliste and starts it
 *  at the moment it became free, so a queue is worked off after an offline jump exactly as if the crews had kept going (17.2). */
export function processTimers(ctx: SimContext): void {
  const { state } = ctx;
  for (let guard = 0; guard < 4096; guard++) {
    const due = collectDue(ctx);
    const first = due[0];
    if (!first) break;
    if (first.kind === 0) {
      const b = ctx.derived.buildingIndex.get(first.id as number);
      if (b) finishBuilding(ctx, b);
    } else if (first.kind === 1) {
      finishRuin(ctx, first.id as number);
    } else {
      finishLandmark(ctx, first.id as LandmarkId);
    }
    syncCrews(ctx);
    if (first.crew && state.jobs.length > 0 && crewFree(ctx)) startJob(ctx, state.jobs.shift()!, first.end);
  }
  while (state.jobs.length > 0 && crewFree(ctx)) startJob(ctx, state.jobs.shift()!, ctx.tick);
  if (rt(ctx).crewsDirty) syncCrews(ctx);
}

/** How many jobs an offline jump finishes: due timers plus the queued jobs the freed crews start and finish before `now` (17.2). */
export function countFinishing(ctx: SimContext): number {
  const r = rt(ctx);
  const now = ctx.tick;
  let finished = 0;
  const slots: number[] = [];
  for (const id of r.timedBuildings) {
    const b = ctx.derived.buildingIndex.get(id);
    if (!b || b.timerEnd === undefined) continue;
    if (usesCrew(ctx, b)) slots.push(b.timerEnd);
    else if (b.timerEnd <= now && extGet(ctx, 'op.' + b.id) !== OP_MOVE) finished++;
  }
  for (const id of r.timedRuins) {
    const end = ctx.state.ruins[id]?.timerEnd;
    if (end !== undefined) slots.push(end);
  }
  for (const id of r.timedLandmarks) {
    const end = ctx.state.landmarks[id]?.timerEnd;
    if (end !== undefined) slots.push(end);
  }
  for (const end of slots) if (end <= now) finished++;
  for (let n = slots.length; n < crewsTotal(ctx); n++) slots.push(now);
  for (const job of ctx.state.jobs) {
    slots.sort((a, b) => a - b);
    const free = slots[0];
    if (free === undefined || free > now) break;
    const end = free + jobTicks(ctx, job);
    slots[0] = end;
    if (end <= now) finished++;
  }
  return finished;
}

/** Seconds until each waiting job of the Bauliste is done, in list order. */
export function jobEtas(ctx: SimContext): number[] {
  const r = rt(ctx);
  const now = ctx.tick;
  const slots: number[] = [];
  for (const id of r.timedBuildings) {
    const b = ctx.derived.buildingIndex.get(id);
    if (b && b.timerEnd !== undefined && usesCrew(ctx, b)) slots.push(Math.max(now, b.timerEnd));
  }
  for (const id of r.timedRuins) slots.push(Math.max(now, ctx.state.ruins[id]?.timerEnd ?? now));
  for (const id of r.timedLandmarks) slots.push(Math.max(now, ctx.state.landmarks[id]?.timerEnd ?? now));
  for (let n = slots.length; n < crewsTotal(ctx); n++) slots.push(now);
  return ctx.state.jobs.map((job) => {
    slots.sort((a, b) => a - b);
    const end = (slots[0] ?? now) + jobTicks(ctx, job);
    slots[0] = end;
    return (end - now) / 4;
  });
}
