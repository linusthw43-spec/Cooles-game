// People (ARCHITECTURE 12.3 steps 5 and 6): Zuzug from the resident pools, arriving groups, Zuversicht with its breakdown and the three bands.
// Nobody ever dies or leaves: every function here only ever adds residents.
import { DAY_TICKS, POOL_IDS, POOL_KINDS, TICKS_PER_SECOND } from '../../core';
import type { Effect, PoolDef, PoolId, PoolKind, SimContext } from '../../core';
import { MAX_ACTIVE_POOLS, ext, levelAt, setExt } from './rt';
import type { Runtime } from './rt';
import { workforceTotal } from './structure';

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

export function freeHousing(ctx: SimContext): number {
  return Math.max(0, ctx.derived.econ.housing.capacity - ctx.state.pop.residents);
}

function arrive(ctx: SimContext, rt: Runtime, n: number, kind: PoolKind): void {
  if (n <= 0) return;
  const pop = ctx.state.pop;
  pop.residents += n;
  pop.byKind[kind] = (pop.byKind[kind] ?? 0) + n;
  ctx.maxStat('residentsMax', pop.residents);
  ctx.emit({ type: 'pop/arrived', n, kind });
  rt.workStale = true;
}

/** Free places a pool may fill right now: all free housing, or for a pool with `needs` only the free part of the qualifying buildings. */
function poolRoom(ctx: SimContext, rt: Runtime, def: PoolDef, free: number): number {
  if (!def.needs) return free;
  const needs = def.needs;
  let capacity = 0;
  for (const h of rt.homes) {
    if (h.inst.type !== needs.building) continue;
    if (needs.maxLight !== undefined && levelAt(ctx, rt, h.x, h.y) > needs.maxLight) continue;
    capacity += h.capacity;
  }
  return Math.max(0, Math.min(free, capacity - ext(ctx, 'in.' + def.id)));
}

interface OpenPool { id: PoolId; def: PoolDef; room: number }

/** The pools that send people right now: open, not empty, with room; at most three at a time, in id order. */
function activePools(ctx: SimContext, rt: Runtime): OpenPool[] {
  const out: OpenPool[] = [];
  const free = freeHousing(ctx);
  if (free <= 0) return out;
  const pools = ctx.state.pop.pools;
  for (const id of POOL_IDS) {
    if ((pools[id] ?? 0) < 1) continue;
    const def = ctx.content.pools[id];
    if (!def) continue;
    const room = poolRoom(ctx, rt, def, free);
    if (room < 1) continue;
    out.push({ id, def, room });
    if (out.length >= MAX_ACTIVE_POOLS) break;
  }
  return out;
}

/** Residents per second one open pool sends at the current Zuversicht. */
export function zuzugPerSecond(ctx: SimContext, rt: Runtime): number {
  const z = ctx.balance.zuversicht;
  const factor = clamp((ctx.state.pop.zuversicht - z.zuzugLo) / z.zuzugSpan, 0, 2);
  return (factor * rt.zuzugRate) / Math.max(1, ctx.balance.zuzugSecondsPerResident);
}

function takeFromPool(ctx: SimContext, rt: Runtime): boolean {
  const open = activePools(ctx, rt);
  if (open.length === 0) return false;
  const rot = ext(ctx, 'poolRot');
  const p = open[rot % open.length]!;
  setExt(ctx, 'poolRot', (rot + 1) % 1_000_000);
  const pools = ctx.state.pop.pools;
  pools[p.id] = (pools[p.id] ?? 0) - 1;
  setExt(ctx, 'in.' + p.id, ext(ctx, 'in.' + p.id) + 1);
  arrive(ctx, rt, 1, p.def.kind);
  return true;
}

function seatWaiting(ctx: SimContext, rt: Runtime): void {
  const pop = ctx.state.pop;
  if (pop.waiting <= 0) return;
  let free = freeHousing(ctx);
  if (free <= 0) return;
  for (const kind of POOL_KINDS) {
    if (free <= 0) break;
    const key = 'wait.' + kind;
    const n = Math.min(free, ext(ctx, key));
    if (n <= 0) continue;
    setExt(ctx, key, ext(ctx, key) - n);
    pop.waiting -= n;
    free -= n;
    arrive(ctx, rt, n, kind);
  }
  if (pop.waiting > 0 && free > 0 && POOL_KINDS.every((k) => ext(ctx, 'wait.' + k) <= 0)) {
    const n = Math.min(free, pop.waiting);          // a save without the per-kind record
    pop.waiting -= n;
    arrive(ctx, rt, n, 'lichtsucher');
  }
}

export function tickZuzug(ctx: SimContext, rt: Runtime): void {
  seatWaiting(ctx, rt);
  const pop = ctx.state.pop;
  const open = activePools(ctx, rt);
  if (open.length === 0) return;
  pop.arrivalAcc += (zuzugPerSecond(ctx, rt) * open.length) / TICKS_PER_SECOND;
  while (pop.arrivalAcc >= 1) {
    if (!takeFromPool(ctx, rt)) {
      pop.arrivalAcc = Math.min(pop.arrivalAcc, 1);
      break;
    }
    pop.arrivalAcc -= 1;
  }
}

/** Zuzug at the reduced offline rate (17.2); returns the number of arrivals. */
export function offlineZuzug(ctx: SimContext, rt: Runtime, minutes: number): number {
  const open = activePools(ctx, rt);
  let n = Math.floor(zuzugPerSecond(ctx, rt) * open.length * 60 * minutes * ctx.balance.offline.rate + 1e-9);
  let arrived = 0;
  while (n > 0 && takeFromPool(ctx, rt)) {
    n--;
    arrived++;
  }
  return arrived;
}

/** The effects routed to sim-economy (7.5). */
export function applyEffect(ctx: SimContext, rt: Runtime, e: Effect, source: string): void {
  const pop = ctx.state.pop;
  if (e.k === 'residents') {
    const n = Math.max(0, Math.floor(e.n));
    if (n <= 0) return;
    // CONTRACT-GAP: the `residents` effect carries no PoolKind; groups found by expeditions count as Gefundene, all others as Lichtsucher
    const kind: PoolKind = /^(exp|node|event|ev\d)/.test(source) ? 'gefundene' : 'lichtsucher';
    const now = Math.min(n, freeHousing(ctx));
    arrive(ctx, rt, now, kind);
    if (n > now) {
      pop.waiting += n - now;
      setExt(ctx, 'wait.' + kind, ext(ctx, 'wait.' + kind) + n - now);
    }
  } else if (e.k === 'pool') {
    const def = ctx.content.pools[e.id];
    if (!def) return;
    if (pop.pools[e.id] === undefined) pop.pools[e.id] = Math.max(0, def.size);
    if (e.add) pop.pools[e.id] = (pop.pools[e.id] ?? 0) + Math.max(0, Math.floor(e.add));
  } else if (e.k === 'zuversicht') {
    setTemp(ctx, e.key, e.delta, e.days);
  }
}

export function setTemp(ctx: SimContext, key: string, delta: number, days: number): void {
  const list = ctx.state.pop.zTemp;
  const until = ctx.tick + Math.max(0, days) * DAY_TICKS;
  const old = list.find((t) => t.key === key);
  if (old) {
    old.delta = delta;
    old.until = until;
  } else {
    list.push({ key, delta, until });
  }
}

/** Every summand of the Zuversicht target (GAME_DESIGN 10.4). The target IS the sum of these parts. */
export function computeZuversicht(ctx: SimContext, rt: Runtime): void {
  const { state, derived, balance } = ctx;
  const z = balance.zuversicht;
  const pop = state.pop;
  const E = derived.econ;
  const parts: { key: string; value: number }[] = [];
  const add = (key: string, value: number): void => { parts.push({ key, value: Object.is(value, -0) ? 0 : value }); };
  const n = (v: number | undefined, d: number): number => v ?? d;

  add('base', z.base);
  add('nahrung', -n(z.shortage, 25) * pop.shortage.nahrung);
  add('wasser', -n(z.shortage, 25) * pop.shortage.wasser);

  let food = 0;
  for (const v of rt.food.values()) food += v;
  let kinds = 0;
  if (food > 0) for (const v of rt.food.values()) if (v / food >= n(z.varietyShare, 0.15)) kinds++;
  add('vielfalt', Math.min(n(z.varietyMax, 9), n(z.varietyPer, 3) * Math.max(0, kinds - 1)));

  const cap = E.housing.capacity;
  const housed = pop.residents > 0 && cap > 0;
  add('wohnen', housed ? clamp((E.housing.avgComfort - 1) * n(z.comfortPer, 5), 0, n(z.comfortMax, 20)) : 0);
  const over = pop.residents > cap ? (cap > 0 ? (pop.residents / cap - 1) * 100 : 100) : 0;
  add('enge', -Math.min(n(z.crowdMax, 15), n(z.crowdPerPct, 0.5) * over));

  let bright = 0;
  let radiant = 0;
  let dark = 0;
  if (housed) {
    for (const h of rt.homes) {
      const level = levelAt(ctx, rt, h.x, h.y);
      if (level >= 2) bright += h.capacity;
      if (level >= 3) radiant += h.capacity;
      if (level <= 0) dark += h.capacity;
    }
    bright /= cap;
    radiant /= cap;
    dark /= cap;
  }
  add('licht', n(z.lightBright, 10) * bright);
  add('strahlend', n(z.lightRadiant, 5) * radiant);
  add('dunkel', ctx.phase === 'nacht' ? -n(z.lightDark, 15) * dark : 0);

  const per = n(z.auraPer, 4);
  const max = n(z.auraMax, 2);
  add('gruen', housed ? per * Math.min(max, rt.auraMean.gruen) : 0);
  add('kultur', housed ? per * Math.min(max, rt.auraMean.kultur) : 0);
  add('rauch', housed ? -Math.min(n(z.rauchMax, 8), per * rt.auraMean.rauch) : 0);

  add('klinik', n(z.klinik, 5) * rt.coverage.klinik);
  add('kantine', n(z.kantine, 3) * rt.coverage.kantine);
  add('schule', n(z.schule, 2) * rt.coverage.schule);

  let work = 0;
  const wf = E.workforce;
  if (wf.total > 0) {
    if ((wf.total - wf.employed) / wf.total > n(z.idleShare, 0.25)) work -= n(z.idle, 4);
    if (wf.needed / wf.total > n(z.overworkShare, 1.15)) work -= n(z.overwork, 4);
  }
  add('arbeit', work);

  let events = 0;
  for (const t of pop.zTemp) if (t.until > ctx.tick) events += t.delta;
  add('ereignisse', events);
  add('erlasse', rt.zGlobal + rt.zDistrict);

  let target = 0;
  for (const p of parts) target += p.value;
  rt.zParts = parts;
  rt.zTarget = target;
}

export function tickZuversicht(ctx: SimContext, rt: Runtime): void {
  const { state, balance } = ctx;
  const pop = state.pop;
  const z = balance.zuversicht;

  if (pop.zTemp.length > 0 && pop.zTemp.some((t) => t.until <= ctx.tick)) pop.zTemp = pop.zTemp.filter((t) => t.until > ctx.tick);
  if (ctx.tick % TICKS_PER_SECOND === 0 || rt.zParts.length === 0) computeZuversicht(ctx, rt);

  const step = z.speedPerMin / 240;
  const goal = clamp(rt.zTarget, 0, 100);
  if (pop.zuversicht < goal) pop.zuversicht = Math.min(goal, pop.zuversicht + step);
  else if (pop.zuversicht > goal) pop.zuversicht = Math.max(goal, pop.zuversicht - step);
  const v = pop.zuversicht;
  ctx.maxStat('zuversichtMax', v);
  const e = state.ext.economy;
  if (e.zMin === undefined || v < e.zMin) e.zMin = v;

  const lo = z.rueckzug ?? 30;
  let band = pop.band;
  if (v < lo) {
    if (pop.lowSince === null) pop.lowSince = ctx.tick;
  } else if (band !== 'rueckzug') {
    pop.lowSince = null;
  }
  if (band === 'rueckzug') {
    if (v >= (z.rueckzugEnd ?? 35)) {
      band = 'normal';
      pop.lowSince = null;
    }
  } else if (band === 'aufbruch') {
    if (v < (z.aufbruchLeave ?? 72)) band = 'normal';
  } else if (v >= (z.aufbruch ?? 75)) {
    band = 'aufbruch';
  } else if (pop.lowSince !== null && ctx.tick - pop.lowSince >= DAY_TICKS) {
    band = 'rueckzug';
  }
  if (band !== pop.band) {
    pop.band = band;
    ctx.emit({ type: 'pop/mood', band });
    ctx.invalidateMods();                           // Aufbruchsstimmung carries a funkenGain modifier
    rt.workStale = true;
  } else if (band === 'rueckzug' && ctx.tick % TICKS_PER_SECOND === 0 && workforceTotal(ctx).resting !== rt.resting) {
    rt.workStale = true;
  }
}

/** A game-day ended: a Festtag is a day on which Zuversicht never dropped below the Aufbruch mark. */
export function onDay(ctx: SimContext): void {
  const e = ctx.state.ext.economy;
  const z = ctx.balance.zuversicht;
  if ((e.zMin ?? ctx.state.pop.zuversicht) >= (z.aufbruch ?? 75)) ctx.addStat('festtage');
  e.zMin = ctx.state.pop.zuversicht;
}
