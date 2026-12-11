// sim-economy: production, people, progress (ARCHITECTURE 12.3). Owner: module `sim-economy`.
// Writes only the economy slices of GameState and Derived; asks the other systems through ctx.q; Funken have this one writer.
import { GOODS, RESOURCES, TICKS_PER_SECOND } from '../../core';
import type { BuildingId, Bundle, EconomyQueries, Modifier, ResourceId, SimContext, SimEvent, SimSystem } from '../../core';
import { applyEffect, computeZuversicht, offlineZuzug, onDay, setTemp, tickZuversicht, tickZuzug } from './people';
import { primeFull, runProduction } from './production';
import { canPin, computeLeuchtkraft, expireBoosts, funkenEvent, schubInfo, tickAchievements, tickFunken, tickRank } from './progress';
import { ensure, makeQueries, potentialNet } from './queries';
import { canEnqueue, dequeue, enqueue, findNode, geistesblitz, refineLevel, tickResearch } from './research';
import { ACHIEVEMENT_PERIOD, OK, RANK_PERIOD, RES_INDEX, isRunning, levelDef, no, runtime } from './rt';
import type { Runtime } from './rt';
import { edictSlots, refreshStructure, refreshWorkforce } from './structure';
import { canOffer, canSetEdict, exchange, findEdict, noteSeen, rollDay, setEdict, takeOffer, tradeQuote } from './trade';

/** Captures the values of the other systems that the queries may not read directly later (7.3). Only called inside tick()/rebuild(). */
function capture(ctx: SimContext, rt: Runtime): void {
  const { derived } = ctx;
  rt.energyFactor = derived.energy.buildingFactor;
  rt.energyCapacity = derived.energy.capacity;
  rt.litScore = derived.light.litScore;
  for (let i = 0; i < RESOURCES.length; i++) rt.flows[i] = Math.max(0, derived.city.flows[RESOURCES[i]!] ?? 0);
}

function rebuild(ctx: SimContext): void {
  const rt = runtime(ctx);
  rt.direct = true;
  try {
    capture(ctx, rt);
    rt.stale = true;
    rt.auraStale = true;
    refreshStructure(ctx, rt);
    runProduction(ctx, rt, false);
    computeZuversicht(ctx, rt);
    computeLeuchtkraft(ctx, rt);
    primeFull(ctx, rt);
    rt.lastWissen = ctx.state.res.wissen ?? 0;
  } finally {
    rt.direct = false;
  }
}

function tick(ctx: SimContext): void {
  const rt = runtime(ctx);
  const { state } = ctx;
  rt.direct = true;
  try {
    capture(ctx, rt);
    // Wissen that arrived from actions since the last tick, as a slow average per minute (display only)
    const wissen = state.res.wissen ?? 0;
    const lump = rt.lastWissen >= 0 ? Math.max(0, wissen - rt.lastWissen) : 0;
    rt.lumpAvg += (lump * 240 - rt.lumpAvg) / 1200;

    expireBoosts(ctx);
    if (state.light.blass.length !== rt.blassLen) rt.stale = true;   // Zehrlampen turned cells into Blassland: comfort changes
    if (rt.stale) refreshStructure(ctx, rt);
    else if (rt.workStale) refreshWorkforce(ctx, rt);
    runProduction(ctx, rt, true);
    tickZuzug(ctx, rt);
    tickZuversicht(ctx, rt);
    tickResearch(ctx);
    tickFunken(ctx, rt);
    if (ctx.tick % TICKS_PER_SECOND === 0) noteSeen(ctx);
    if (ctx.tick % RANK_PERIOD === 0) tickRank(ctx, rt);
    if (ctx.tick % ACHIEVEMENT_PERIOD === 0) tickAchievements(ctx);
    if (state.trade.day !== ctx.day && ctx.feature('trade')) rollDay(ctx);
    rt.lastWissen = state.res.wissen ?? 0;
  } finally {
    rt.direct = false;
  }
}

/** Which building types contribute `mods` right now, at which level and how often: the modifier index follows this signature. */
function buildingModSignature(ctx: SimContext): string {
  const top = activeTypes(ctx);
  let sig = '';
  for (const [type, t] of top) {
    const lv = levelDef(ctx.content.buildings[type]!, t.level);
    if (lv.mods?.length || lv.modsEach?.length) sig += type + ':' + t.level + ':' + Math.min(t.count - 1, lv.maxStack ?? 0) + ';';
  }
  return sig;
}

function activeTypes(ctx: SimContext): Map<BuildingId, { level: number; count: number }> {
  const top = new Map<BuildingId, { level: number; count: number }>();
  for (const b of ctx.state.buildings.list) {
    if (!isRunning(b) || !ctx.content.buildings[b.type]) continue;
    const t = top.get(b.type);
    if (t) {
      t.count++;
      if (b.level > t.level) t.level = b.level;
    } else {
      top.set(b.type, { level: b.level, count: 1 });
    }
  }
  return top;
}

function onEvent(ctx: SimContext, ev: SimEvent): void {
  const rt = runtime(ctx);
  const type = ev.type;
  if (type.startsWith('building/') || type.startsWith('ruin/') || type.startsWith('landmark/')) {
    rt.stale = true;
    rt.auraStale = true;
    if (type.startsWith('building/') && buildingModSignature(ctx) !== rt.modSig) ctx.invalidateMods();
  }
  switch (type) {
    case 'mods/changed': {
      rt.stale = true;
      rt.auraStale = true;
      if (edictSlots(ctx) !== rt.collectedSlots) ctx.invalidateMods();   // the slot count itself is a modifier; collect once more with it
      break;
    }
    case 'game/loaded': case 'game/started': case 'time/phase': case 'flood/started': case 'district/opened': case 'quelle/tended':
      rt.stale = true;
      break;
    case 'expedition/launched': case 'expedition/recalled': case 'expedition/returned': case 'expedition/claimed':
      rt.workStale = true;
      break;
    case 'flood/ended': {
      rt.stale = true;
      const z = ctx.balance.zuversicht;
      const delta = ev.held ? z.floodHeld ?? 0 : z.floodLost ?? 0;
      if (delta !== 0) setTemp(ctx, 'flut', delta, 1);
      break;
    }
    case 'time/day':
      onDay(ctx);
      rollDay(ctx);
      break;
    case 'unlock/feature':
      if (ev.id === 'trade') rollDay(ctx);
      break;
    case 'effect':
      if (ev.effect.k === 'residents' || ev.effect.k === 'pool' || ev.effect.k === 'zuversicht') {
        ensure(ctx, rt);
        applyEffect(ctx, rt, ev.effect, ev.source);
      }
      break;
    case 'res/overflow': {
      // what a reward could not store waits in the Ruecklage (core/types.ts, Effect 'res')
      const r = ctx.state.offline.ruecklage;
      for (const id of Object.keys(ev.bundle) as ResourceId[]) {
        if (id !== 'funken' && (ev.bundle[id] ?? 0) > 0) r[id] = (r[id] ?? 0) + (ev.bundle[id] ?? 0);
      }
      break;
    }
    default: break;
  }
  funkenEvent(ctx, ev);
}

function collectModifiers(ctx: SimContext, out: Modifier[]): void {
  const { state, content, balance } = ctx;
  // CONTRACT-GAP: 5.3 names no collector for balance.baseMods; sim-economy contributes them (they are always-on economy rules)
  for (const m of balance.baseMods) out.push(m);
  for (const m of content.difficulties[state.settings.difficulty]?.mods ?? []) out.push(m);

  for (const id of state.research.done) for (const m of findNode(ctx, id)?.mods ?? []) out.push(m);
  for (const id of Object.keys(state.research.refine)) {
    const n = refineLevel(ctx, id);
    if (n > 0) for (const m of findNode(ctx, id)?.mods ?? []) out.push({ ...m, value: m.value * n });
  }

  const slots = edictSlots(ctx);
  runtime(ctx).collectedSlots = slots;
  const seen = new Set<string>();
  for (let i = 0; i < slots; i++) {
    const id = state.edicts.active[i];
    if (!id || seen.has(id)) continue;
    seen.add(id);
    for (const m of findEdict(ctx, id)?.mods ?? []) out.push(m);
  }

  for (let r = 1; r <= state.rank; r++) for (const m of content.ranks[r]?.mods ?? []) out.push(m);

  // buildings' mods: once per type (highest active level), modsEach once per additional active building up to maxStack
  runtime(ctx).modSig = buildingModSignature(ctx);
  for (const [type, t] of activeTypes(ctx)) {
    const lv = levelDef(content.buildings[type]!, t.level);
    for (const m of lv.mods ?? []) out.push(m);
    const extra = Math.min(lv.maxStack ?? 0, t.count - 1);
    if (extra > 0) for (const m of lv.modsEach ?? []) out.push({ ...m, value: m.value * extra });
  }

  for (const s of state.boosts) {
    if (s.until > ctx.tick) out.push({ stat: 'output', op: 'mul', value: balance.funken.schub.mul - 1, building: s.building, district: s.district });
  }
  if (state.pop.band === 'aufbruch') out.push({ stat: 'funkenGain', op: 'mul', value: balance.zuversicht.aufbruchFunken ?? 0.1 });
}

/** The Nachtwache (17.2): frozen timers shift, a share of the net income goes to the Ruecklage, Wissen straight into the stock. */
const offline: NonNullable<SimSystem['offline']> = (ctx, info, summary) => {
  const rt = runtime(ctx);
  const { state, balance } = ctx;
  const T = info.ticks;
  for (const t of state.pop.zTemp) t.until += T;
  for (const b of state.boosts) b.until += T;
  for (const p of state.funken.pending) p.at += T;
  if (state.pop.lowSince !== null) state.pop.lowSince += T;

  ensure(ctx, rt);
  const hours = Math.max(0, ctx.stat('offlineHours', balance.offline.hours));
  const minutes = Math.min(info.elapsedMs / 60_000, hours * 60);
  const share = minutes * balance.offline.rate;
  const added: Bundle = {};
  for (const g of GOODS) {
    const n = Math.max(0, potentialNet(rt, RES_INDEX[g])) * share;
    if (n <= 1e-6) continue;
    state.offline.ruecklage[g] = (state.offline.ruecklage[g] ?? 0) + n;
    added[g] = n;
  }
  const wissen = Math.max(0, potentialNet(rt, RES_INDEX.wissen)) * share;
  if (wissen > 1e-6) ctx.res.add('wissen', wissen);
  summary.ruecklage = added;
  summary.wissenToQueue = wissen;
  summary.arrivals = offlineZuzug(ctx, rt, minutes);
  rt.lastWissen = state.res.wissen ?? 0;
};

function canCollect(ctx: SimContext): ReturnType<typeof no> {
  const r = ctx.state.offline.ruecklage;
  let any = false;
  let fits = false;
  for (const id of RESOURCES) {
    if ((r[id] ?? 0) <= 1e-9) continue;
    any = true;
    if (ctx.res.cap(id) - ctx.res.get(id) > 1e-6) fits = true;
  }
  return !any ? no('nothing') : fits ? OK : no('limit');
}

export const economySystem: SimSystem<EconomyQueries> = {
  id: 'economy',
  queries: makeQueries,
  rebuild,
  tick,
  onEvent,
  collectModifiers,
  offline,
  commands: {
    'research/enqueue': {
      check: (ctx, cmd) => canEnqueue(ctx, cmd.id),
      run: (ctx, cmd) => enqueue(ctx, cmd.id),
    },
    'research/dequeue': {
      check: (ctx, cmd) => (ctx.state.research.queue.includes(cmd.id) ? OK : no('not_found')),
      run: (ctx, cmd) => dequeue(ctx, cmd.id),
    },
    'trade/exchange': {
      check: (ctx, cmd) => {
        ensure(ctx, runtime(ctx));
        return tradeQuote(ctx, cmd.give, cmd.get, cmd.amount).allowed;
      },
      run: (ctx, cmd) => exchange(ctx, cmd.give, cmd.get, cmd.amount),
    },
    'trade/offer': {
      check: (ctx, cmd) => (ctx.state.trade.day === ctx.day ? canOffer(ctx, cmd.index) : no(ctx.feature('trade') ? 'not_found' : 'locked')),
      run: (ctx, cmd) => {
        ensure(ctx, runtime(ctx));
        takeOffer(ctx, cmd.index);
      },
    },
    'edict/set': {
      check: (ctx, cmd) => canSetEdict(ctx, cmd.slot, cmd.edict),
      run: (ctx, cmd) => setEdict(ctx, cmd.slot, cmd.edict),
    },
    'boost/schub': {
      check: (ctx, cmd) => schubInfo(ctx, cmd.building, cmd.district).allowed,
      run: (ctx, cmd) => {
        const info = schubInfo(ctx, cmd.building, cmd.district);
        if (!ctx.spendFunken(info.cost, 'schub')) return;
        ctx.state.boosts.push({ building: cmd.building, district: cmd.district, until: ctx.tick + ctx.balance.funken.schub.seconds * TICKS_PER_SECOND });
        ctx.invalidateMods();
      },
    },
    'funken/geistesblitz': {
      check: (ctx) => geistesblitz(ctx, ctx.q.economy.wissenRate()).allowed,
      run: (ctx) => {
        const g = geistesblitz(ctx, ctx.q.economy.wissenRate());
        if (ctx.spendFunken(g.cost, 'geistesblitz')) ctx.res.add('wissen', g.wissen);
      },
    },
    'resource/pin': {
      check: (ctx, cmd) => canPin(ctx, cmd.res),
      run: (ctx, cmd) => { ctx.state.pinned = cmd.res; },
    },
    'offline/collect': {
      check: (ctx) => {
        ensure(ctx, runtime(ctx));
        return canCollect(ctx);
      },
      run: (ctx) => {
        ensure(ctx, runtime(ctx));
        const r = ctx.state.offline.ruecklage;
        const moved: Bundle = {};
        for (const id of RESOURCES) {
          const n = r[id] ?? 0;
          if (n <= 1e-9) {
            delete r[id];
            continue;
          }
          const rest = id === 'funken' ? n : ctx.res.add(id, n);
          if (n - rest > 1e-9) moved[id] = n - rest;
          if (rest > 1e-9) r[id] = rest;
          else delete r[id];
        }
        ctx.emit({ type: 'offline/collected', bundle: moved });
      },
    },
  },
};
