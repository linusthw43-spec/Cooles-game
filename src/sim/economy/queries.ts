// The query object of sim-economy (ARCHITECTURE 10). Every function first refreshes stale structural data (7.3); none of them writes GameState.
import { RESOURCES, TICKS_PER_MINUTE } from '../../core';
import type { BuildingStatus, Bundle, EconomyQueries, ResearchId, SimContext } from '../../core';
import { computeZuversicht } from './people';
import { runProduction } from './production';
import { computeLeuchtkraft, hudResources, rankThreshold, schubInfo } from './progress';
import { costOf, datenkerne, findNode, geistesblitz, missingOf, nodeState, queueMax, refineLevel, suggestion } from './research';
import { isBuilt, runtime } from './rt';
import type { Entry, Runtime } from './rt';
import { allocate, refreshStructure, refreshWorkforce, workforceTotal } from './structure';
import { edictInfo, tradeQuote, tradeRatio, volumeLeft } from './trade';

/** Lazy refresh (7.3): structure first, then a dry production pass so that efficiency, status and rates match the new structure. */
export function ensure(ctx: SimContext, rt: Runtime): void {
  if (ctx.state.light.blass.length !== rt.blassLen) rt.stale = true;   // Blassland costs comfort (12.3 step 13)
  if ((!rt.stale && !rt.workStale) || rt.refreshing) return;
  rt.refreshing = true;
  try {
    if (rt.stale) refreshStructure(ctx, rt);
    else refreshWorkforce(ctx, rt);
    runProduction(ctx, rt, false);
    computeZuversicht(ctx, rt);
  } finally {
    rt.refreshing = false;
  }
}

function perMinute(e: Entry, kind: 'out' | 'in'): Bundle {
  const out: Bundle = {};
  if (!e.running || e.ref.status === 'bereit') return out;
  const activity = e.fLight * e.fWorkers * e.fEnergy * (e.inst.state === 'upgrading' ? 0.5 : 1);
  if (kind === 'out') {
    for (const o of e.outs) out[o.res] = o.rate * activity * e.fMood * e.fInputs * o.mul * e.cut;
  } else if (e.gen) {
    for (const f of e.fuel) out[f.res] = f.rate * e.ref.eff;
  } else {
    for (const f of e.ins) out[f.res] = f.rate * activity * e.fInputs * e.cut;
  }
  return out;
}

export function makeQueries(ctx: SimContext): EconomyQueries {
  const { state, derived, balance } = ctx;
  const rt = runtime(ctx);
  const fresh = (): Runtime => {
    ensure(ctx, rt);
    return rt;
  };
  const wissenRate = (): number => {
    fresh();
    return derived.econ.rates.wissen.prod;
  };

  return {
    resource: (id) => {
      fresh();
      const r = derived.econ.rates[id] ?? { prod: 0, cons: 0 };
      const amount = state.res[id] ?? 0;
      const cap = derived.econ.caps[id] ?? Infinity;
      const net = r.prod - r.cons;
      let etaSec: number | null = null;
      if (net > 1e-9 && Number.isFinite(cap)) etaSec = (Math.max(0, cap - amount) / net) * 60;
      else if (net < -1e-9) etaSec = (amount / -net) * 60;
      return { amount, cap, prod: r.prod, cons: r.cons, net, etaSec };
    },
    producers: (id) => {
      fresh();
      const out: { building: number; rate: number }[] = [];
      for (const e of rt.entries) {
        const rate = perMinute(e, 'out')[id] ?? 0;
        if (rate > 0) out.push({ building: e.inst.id, rate });
      }
      if (id === 'schrott' && rt.softlock) {
        const home = state.buildings.list.find((b) => b.type === 'unterschlupf');
        if (home) out.push({ building: home.id, rate: balance.softlock.schrottPerMin });
      }
      return out.sort((a, b) => b.rate - a.rate || a.building - b.building);
    },
    building: (id) => {
      fresh();
      const b = derived.buildingIndex.get(id);
      if (!b) return null;
      const e = rt.byId.get(id);
      if (!e) {
        const status: BuildingStatus = b.state === 'queued' ? 'queued' : b.state === 'paused' ? 'paused' : isBuilt(b) ? 'ok' : 'constructing';
        return {
          status, efficiency: status === 'ok' ? 1 : 0, factors: { light: 1, workers: 1, inputs: 1, energy: 1, mood: 1, bonus: 1 },
          produces: {}, consumes: {}, workers: { have: 0, need: 0 }, boosted: false,
        };
      }
      return {
        status: e.ref.status, efficiency: e.ref.eff,
        factors: { light: e.fLight, workers: e.fWorkers, inputs: e.fInputs, energy: e.fEnergy, mood: e.fMood, bonus: e.fBonus },
        produces: perMinute(e, 'out'), consumes: perMinute(e, 'in'),
        workers: { have: e.have, need: e.running ? e.need : 0 }, boosted: e.boosted,
      };
    },
    workforce: () => {
      fresh();
      const w = derived.econ.workforce;
      return { total: w.total, employed: w.employed, needed: w.needed, helpers: Math.max(0, w.total - w.employed) };
    },
    housing: () => {
      fresh();
      return { capacity: derived.econ.housing.capacity, residents: state.pop.residents, avgComfort: derived.econ.housing.avgComfort, waiting: state.pop.waiting };
    },
    zuversicht: () => {
      fresh();
      computeZuversicht(ctx, rt);
      return { value: state.pop.zuversicht, target: rt.zTarget, band: state.pop.band, parts: rt.zParts.map((p) => ({ key: p.key, value: p.value })) };
    },
    wissenRate,
    research: (id) => {
      const def = findNode(ctx, id);
      if (!def) return { state: 'hidden', cost: 0, progress: 0, level: 0, missing: [], needsBlueprint: false, etaSec: null };
      const st = nodeState(ctx, def);
      const cost = costOf(ctx, def);
      const r = state.research;
      let etaSec: number | null = null;
      if (st === 'active' || st === 'queued') {
        let open = -(state.res.wissen ?? 0);
        for (const q of r.queue) {
          const d = findNode(ctx, q);
          if (d) open += costOf(ctx, d) - (q === r.queue[0] ? r.progress : 0);
          if (q === id) break;
        }
        const rate = wissenRate();
        etaSec = open <= 0 ? 0 : rate > 1e-9 ? (open / rate) * 60 : null;
      }
      return {
        state: st, cost, progress: st === 'active' ? r.progress : st === 'done' ? cost : 0, level: def.repeatable ? refineLevel(ctx, id) : st === 'done' ? 1 : 0,
        missing: missingOf(ctx, def), needsBlueprint: !!def.blueprint && !state.unlocks.blueprints.includes(def.blueprint), etaSec,
      };
    },
    researchQueue: () => ({ queue: state.research.queue.slice() as ResearchId[], max: queueMax(ctx), suggestion: suggestion(ctx) }),
    datenkerne: () => datenkerne(ctx),
    wissenSources: () => {
      fresh();
      const byType = new Map<string, number>();
      for (const e of rt.entries) {
        const rate = perMinute(e, 'out').wissen ?? 0;
        if (rate > 0) byType.set(e.inst.type, (byType.get(e.inst.type) ?? 0) + rate);
      }
      const out = [...byType].map(([key, perMin]) => ({ key, perMin })).sort((a, b) => b.perMin - a.perMin || (a.key < b.key ? -1 : 1));
      if (rt.lumpAvg > 0.005) out.push({ key: 'handeln', perMin: rt.lumpAvg });
      return out;
    },
    schub: (building, district) => schubInfo(ctx, building, district),
    geistesblitz: () => geistesblitz(ctx, wissenRate()),
    pinned: () => state.pinned,
    hudResources: () => hudResources(ctx),
    workforceImpact: (extraCrew) => {
      fresh();
      const w = derived.econ.workforce;
      const before = w.needed > 0 ? w.employed / w.needed : 1;
      const have = allocate(rt.entries, workforceTotal(ctx, Math.max(0, Math.floor(extraCrew))).total);
      let employed = 0;
      const unstaffed: { building: number; lost: number }[] = [];
      rt.entries.forEach((e, i) => {
        if (!e.running) return;
        employed += have[i]!;
        if (have[i]! < e.have) unstaffed.push({ building: e.inst.id, lost: e.have - have[i]! });
      });
      return { before, after: w.needed > 0 ? employed / w.needed : 1, unstaffed };
    },
    trade: () => {
      fresh();
      return { unlocked: ctx.feature('trade'), ratio: tradeRatio(ctx), volumeLeft: volumeLeft(ctx), offers: state.trade.day === ctx.day ? state.trade.offers : [] };
    },
    tradeQuote: (give, get, amount) => {
      fresh();
      return tradeQuote(ctx, give, get, amount);
    },
    edicts: () => edictInfo(ctx),
    rank: () => {
      fresh();
      computeLeuchtkraft(ctx, rt);
      const max = balance.rank.max;
      return {
        rank: state.rank, leuchtkraft: derived.econ.leuchtkraft, next: rankThreshold(ctx, Math.min(max, state.rank + 1)),
        parts: rt.lkParts.map((p) => ({ key: p.key, value: p.value })),
      };
    },
    funken: () => {
      fresh();
      return { value: state.res.funken ?? 0, cap: derived.econ.caps.funken };
    },
    ruecklage: () => {
      const bundle: Bundle = {};
      for (const r of RESOURCES) if ((state.offline.ruecklage[r] ?? 0) > 1e-9) bundle[r] = state.offline.ruecklage[r];
      return { bundle, empty: Object.keys(bundle).length === 0 };
    },
    achievement: (id) => ({ done: state.achievements[id] !== undefined, at: state.achievements[id] ?? null }),
  };
}

/** Net production per minute before the cap cut, as the Ruecklage uses it (17.2). */
export function potentialNet(rt: Runtime, ri: number): number {
  return rt.potential[ri]! * TICKS_PER_MINUTE;
}
