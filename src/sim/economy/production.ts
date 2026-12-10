// The production pass (ARCHITECTURE 12.3 steps 2-4): efficiency, chains with input factor and cap cut-off, generator fuel and standby,
// what the residents eat and drink, the Notgroschen and the per-minute rates. It works on a scratch copy of the stocks, so the same
// code serves the tick (commit) and the lazy refresh of the queries and of rebuild (dry run: only Derived changes).
import { EPS, GOODS, RESOURCES, TICKS_PER_MINUTE } from '../../core';
import type { BuildingStatus, SimContext } from '../../core';
import { ON_DEMAND_SHARE, RES_INDEX, SHORTAGE_TICKS, UPGRADING_FACTOR, levelAt } from './rt';
import type { Entry, Runtime } from './rt';

const N = RESOURCES.length;
const SCHROTT = RES_INDEX.schrott;
const NAHRUNG = RES_INDEX.nahrung;
const WASSER = RES_INDEX.wasser;
const SOFTLOCK_SOURCES: readonly string[] = ['bergungshof', 'demontagewerk'];

function idle(e: Entry): void {
  const s = e.inst.state;
  e.ref.eff = 0;
  e.ref.status = s === 'queued' ? 'queued' : s === 'paused' ? 'paused' : 'constructing';
  e.fLight = e.fWorkers = e.fInputs = e.fEnergy = e.fMood = e.fBonus = 1;
  e.cut = 1;
}

export function serviceCoverage(ctx: SimContext, rt: Runtime, kind: 'kantine' | 'klinik' | 'schule'): number {
  let capacity = 0;
  for (const s of rt.services) if (s.kind === kind) capacity += s.capacity * Math.min(1, s.entry.ref.eff);
  if (capacity <= 0) return 0;
  const residents = ctx.state.pop.residents;
  return residents > 0 ? Math.min(1, (capacity * rt.serviceCoverage) / residents) : 1;
}

export function runProduction(ctx: SimContext, rt: Runtime, commit: boolean): void {
  const { state, derived, balance } = ctx;
  const caps = derived.econ.caps;
  const { stock, prod, cons, potential } = rt;
  for (let i = 0; i < N; i++) {
    stock[i] = state.res[RESOURCES[i]!] ?? 0;
    prod[i] = 0;
    cons[i] = 0;
    potential[i] = 0;
  }
  rt.food.clear();
  const z = balance.zuversicht;
  const mood = z.prodBase + z.prodPerPoint * state.pop.zuversicht;
  const standby = rt.energyCapacity > 0 && state.light.battery >= ON_DEMAND_SHARE * rt.energyCapacity;
  const table = balance.lightEfficiency;
  let softSource = false;

  for (const e of rt.entries) {
    if (!e.running) {
      idle(e);
      continue;
    }
    const level = levelAt(ctx, rt, e.x, e.y);
    const staff = e.need > 0 ? e.have / e.need : 1;
    const up = e.inst.state === 'upgrading' ? UPGRADING_FACTOR : 1;
    e.fWorkers = staff;
    e.cut = 1;
    let status: BuildingStatus = 'ok';

    if (e.gen) {
      const light = level >= 1 ? 1 : 0;
      e.fLight = light;
      e.fEnergy = 1;
      e.fMood = 1;
      e.fBonus = up;
      const base = light * staff * up;
      let fuel = 1;
      if (e.onDemand && standby) {
        e.fInputs = 1;
        e.ref.eff = 0;
        e.ref.status = light > 0 ? 'bereit' : 'dunkel';
        continue;
      }
      if (base > 0) {
        for (const f of e.fuel) {
          const want = (f.rate / TICKS_PER_MINUTE) * base;
          if (want > EPS) fuel = Math.min(fuel, stock[f.ri]! / want);
        }
        fuel = Math.max(0, Math.min(1, fuel));
        for (const f of e.fuel) {
          const take = Math.min(stock[f.ri]!, (f.rate / TICKS_PER_MINUTE) * base * fuel);
          stock[f.ri]! -= take;
          cons[f.ri]! += take;
          potential[f.ri]! -= take;
        }
      }
      e.fInputs = fuel;
      e.ref.eff = base * fuel;
      if (light <= 0) status = 'dunkel';
      else if (fuel < 1 - 1e-6) status = 'mangel';
      else if (staff < 1) status = 'unterbesetzt';
      e.ref.status = status;
      continue;
    }

    const pref = e.lv.lightPref ?? table;
    const light = Math.max(0, (pref[level] ?? 0) + (level === 3 ? e.radiant : 0));
    const energy = e.lv.energy > 0 ? rt.energyFactor : 1;
    const m = e.need > 0 ? mood : 1;
    const activity = light * staff * energy * up;
    e.fLight = light;
    e.fEnergy = energy;
    e.fMood = m;
    e.fBonus = e.bonus * e.statMul * up;

    let inputs = 1;
    if (activity > 0) {
      for (const f of e.ins) {
        const want = (f.rate / TICKS_PER_MINUTE) * activity;
        if (want > EPS) inputs = Math.min(inputs, stock[f.ri]! / want);
      }
      inputs = Math.max(0, Math.min(1, inputs));
    }
    e.fInputs = inputs;
    const run = activity * m * inputs;

    let cut = 1;
    if (e.outs.length > 0 && run > 0) {
      cut = 0;
      for (const o of e.outs) {
        const amount = (o.rate / TICKS_PER_MINUTE) * run * o.mul;
        const room = caps[o.res] - stock[o.ri]!;
        cut = Math.max(cut, amount <= EPS ? 1 : Math.max(0, Math.min(1, room / amount)));
      }
    }
    e.cut = cut;
    if (run > 0) {
      for (const f of e.ins) {
        const full = (f.rate / TICKS_PER_MINUTE) * activity * inputs;
        const take = Math.min(stock[f.ri]!, full * cut);
        stock[f.ri]! -= take;
        cons[f.ri]! += take;
        potential[f.ri]! -= full;
      }
      for (const o of e.outs) {
        const amount = (o.rate / TICKS_PER_MINUTE) * run * o.mul;
        const add = Math.max(0, Math.min(amount * cut, caps[o.res] - stock[o.ri]!));
        stock[o.ri]! += add;
        prod[o.ri]! += add;
        potential[o.ri]! += amount;
        if (o.ri === NAHRUNG) rt.food.set(e.inst.type, (rt.food.get(e.inst.type) ?? 0) + amount);
      }
    }
    e.ref.eff = activity * m * e.bonus * e.statMul * inputs;
    if (light <= 0) status = 'dunkel';
    else if (inputs < 1 - 1e-6) status = 'mangel';
    else if (energy < 1 - 1e-6) status = 'energie';
    else if (staff < 1) status = 'unterbesetzt';
    else if (cut < 1 - 1e-6) status = 'voll';
    e.ref.status = status;
    if (e.ref.eff > 0 && SOFTLOCK_SOURCES.includes(e.inst.type)) softSource = true;
  }

  // Notgroschen: the city can never run dry of Schrott (12.3 step 12)
  rt.softlock = false;
  if ((state.res.schrott ?? 0) < balance.softlock.schrottBelow && !softSource && prod[SCHROTT]! - cons[SCHROTT]! <= EPS
    && state.buildings.list.some((b) => b.type === 'unterschlupf')) {
    const add = balance.softlock.schrottPerMin / TICKS_PER_MINUTE;
    stock[SCHROTT]! += add;
    prod[SCHROTT]! += add;
    potential[SCHROTT]! += add;
    rt.softlock = true;
  }

  // residents (12.3 step 3)
  rt.coverage.kantine = serviceCoverage(ctx, rt, 'kantine');
  rt.coverage.klinik = serviceCoverage(ctx, rt, 'klinik');
  rt.coverage.schule = serviceCoverage(ctx, rt, 'schule');
  const residents = state.pop.residents;
  const needs: [number, number, 'nahrung' | 'wasser'][] = [
    [NAHRUNG, (residents * rt.consNahrung * (1 - rt.kantineFood * rt.coverage.kantine)) / TICKS_PER_MINUTE, 'nahrung'],
    [WASSER, (residents * rt.consWasser) / TICKS_PER_MINUTE, 'wasser'],
  ];
  for (const [ri, want, key] of needs) {
    const paid = Math.min(stock[ri]!, want);
    stock[ri]! -= paid;
    cons[ri]! += want;                              // the true demand, so that the net rate shows the gap
    potential[ri]! -= want;
    if (!commit) continue;
    const share = want > EPS ? 1 - paid / want : 0;
    const sh = state.pop.shortage;
    sh[key] += (share - sh[key]) / SHORTAGE_TICKS;
    if (sh[key] < 1e-5) sh[key] = 0;
    const flag = 'short.' + key;
    const active = (state.ext.economy[flag] ?? 0) === 1;
    if (!active && share > 0 && sh[key] >= 0.05) {
      state.ext.economy[flag] = 1;
      ctx.emit({ type: 'res/shortage', res: key, active: true });
    } else if (active && share <= 0 && sh[key] < 0.02) {
      delete state.ext.economy[flag];
      ctx.emit({ type: 'res/shortage', res: key, active: false });
    }
  }

  const rates = derived.econ.rates;
  for (let i = 0; i < N; i++) {
    const r = rates[RESOURCES[i]!];
    r.prod = prod[i]! * TICKS_PER_MINUTE;
    r.cons = cons[i]! * TICKS_PER_MINUTE + rt.flows[i]!;
  }
  if (!commit) return;

  for (let i = 0; i < N; i++) {
    const id = RESOURCES[i]!;
    if (id === 'funken') continue;
    const delta = stock[i]! - (state.res[id] ?? 0);
    if (delta !== 0) ctx.res.add(id, delta);
  }
  for (const g of GOODS) {
    const i = RES_INDEX[g];
    const full = caps[g] > 0 && (state.res[g] ?? 0) >= caps[g] - 1e-4 ? 1 : 0;
    if (full === 1 && rt.full[i] === 0 && prod[i]! > 0) ctx.emit({ type: 'res/capReached', res: g });
    rt.full[i] = full;
  }
}

/** Marks which goods already sit at their cap, so that a reload does not announce them again. */
export function primeFull(ctx: SimContext, rt: Runtime): void {
  const caps = ctx.derived.econ.caps;
  for (const g of GOODS) rt.full[RES_INDEX[g]] = caps[g] > 0 && (ctx.state.res[g] ?? 0) >= caps[g] - 1e-4 ? 1 : 0;
}
