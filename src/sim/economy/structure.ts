// Structural data of sim-economy (ARCHITECTURE 12.3): entries, workforce allocation, caps, housing, auras and the cached modifier values.
// Recomputed when stale (events, mods/changed) at the start of the tick and lazily inside the queries.
import { AURA_KINDS, DEPOSIT_KINDS, DISTRICTS, GOODS, RESOURCES, centerCell, footprintRect, forEachCellInRadius, idx, inMap, rectCenter } from '../../core';
import type { AuraKind, BuildingInst, CellRect, DepositKind, DistrictId, LandmarkId, ResourceId, SimContext, StatScope } from '../../core';
import { MAX_EDICT_SLOTS, RES_INDEX, ROOT_TYPES, isBuilt, isRunning, levelDef } from './rt';
import type { Entry, Flow, Home, Runtime } from './rt';

const JOB_ORDER: Record<string, number> = { versorgung: 0, produktion: 1, dienste: 2, none: 3 };

export function rectOf(ctx: SimContext, b: BuildingInst): CellRect {
  return footprintRect(ctx.content.buildings[b.type].size, b.x, b.y, b.rot);
}

export function scopeOf(ctx: SimContext, b: BuildingInst, district: DistrictId | null): StatScope {
  const def = ctx.content.buildings[b.type];
  const scope: StatScope = { building: b.type, category: def.category, instance: b.id };
  if (district) scope.district = district;
  return scope;
}

/** Two rects share an edge (corners do not count). */
function touches(a: CellRect, b: CellRect): boolean {
  const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  if ((a.x + a.w === b.x || b.x + b.w === a.x) && overlapY > 0) return true;
  return (a.y + a.h === b.y || b.y + b.h === a.y) && overlapX > 0;
}

/** Ids of the buildings whose footprint shares an edge with `rect` (slot buildings: neighbours in the slot grid). */
function neighbours(ctx: SimContext, b: BuildingInst, rect: CellRect): BuildingInst[] {
  const { derived, content } = ctx;
  const out: BuildingInst[] = [];
  if (content.buildings[b.type].placement === 'slot') {
    const own = derived.world.sites.find((s) => s.id === b.site)?.slot;
    if (!own) return out;
    for (const o of ctx.state.buildings.list) {
      if (o === b || !o.site) continue;
      const slot = derived.world.sites.find((s) => s.id === o.site)?.slot;
      if (slot && Math.abs(slot.col - own.col) + Math.abs(slot.deck - own.deck) === 1) out.push(o);
    }
    return out;
  }
  const seen = new Set<number>();
  const probe = (x: number, y: number): void => {
    if (!inMap(x, y)) return;
    const v = derived.occupancy[idx(x, y)]!;
    if (v < 0 || v === b.id || seen.has(v)) return;
    seen.add(v);
    const o = derived.buildingIndex.get(v);
    if (o) out.push(o);
  };
  for (let x = rect.x; x < rect.x + rect.w; x++) {
    probe(x, rect.y - 1);
    probe(x, rect.y + rect.h);
  }
  for (let y = rect.y; y < rect.y + rect.h; y++) {
    probe(rect.x - 1, y);
    probe(rect.x + rect.w, y);
  }
  return out;
}

/** Deposit factor (balance.depositBonus) times adjacency factor (balance.adjacency). */
function siteBonus(ctx: SimContext, b: BuildingInst, rect: CellRect, district: DistrictId | null): number {
  const { balance, derived } = ctx;
  let bonus = 1;
  for (const kind of DEPOSIT_KINDS as readonly DepositKind[]) {
    const rule = balance.depositBonus[kind];
    if (!rule || !rule.buildings.includes(b.type)) continue;
    let best = 0;
    for (const d of derived.world.deposits) {
      if (d.kind !== kind || !touches(rect, d.rect)) continue;
      best = Math.max(best, kind === 'schrotthalde' ? d.richness : rule.mul);
    }
    if (best > 0) bonus *= best;
  }
  let near: BuildingInst[] | null = null;
  for (const rule of balance.adjacency) {
    if (!rule.buildings.includes(b.type)) continue;
    if (rule.district && rule.district !== district) continue;
    near ??= neighbours(ctx, b, rect);
    let n = 0;
    for (const o of near) if (isRunning(o) && rule.neighbours.includes(o.type)) n++;
    bonus *= 1 + Math.min(rule.max, rule.mulPer * n);
  }
  return bonus;
}

function flows(ctx: SimContext, bundle: Partial<Record<ResourceId, number>> | undefined, scope: StatScope | null, bonus: number): Flow[] {
  const out: Flow[] = [];
  if (!bundle) return out;
  for (const res of RESOURCES) {
    const rate = bundle[res] ?? 0;
    if (rate <= 0) continue;
    let mul = 1;
    if (scope) {
      mul = ctx.stat('output', 1, { ...scope, resource: res }) * bonus;
      if (res === 'wissen') mul *= ctx.stat('wissenOutput', 1, scope);
    }
    out.push({ res, ri: RES_INDEX[res], rate, mul: Math.max(0, mul) });
  }
  return out;
}

/** Workers the city can hand out right now: half the residents, minus expedition crews, minus those resting in a Rueckzug. */
export function workforceTotal(ctx: SimContext, extraCrew = 0): { total: number; resting: number } {
  const { state, balance } = ctx;
  let crew = extraCrew;
  for (const e of state.expeditions.active) crew += e.crew;
  const base = Math.max(0, Math.floor(state.pop.residents * balance.workforceShare) - crew);
  const z = balance.zuversicht;
  let resting = 0;
  if (state.pop.band === 'rueckzug') {
    const lo = z.rueckzug ?? 30;
    const hi = z.rueckzugEnd ?? 35;
    const depth = hi > lo ? Math.min(1, Math.max(0, (hi - state.pop.zuversicht) / (hi - lo))) : 1;
    resting = Math.floor(base * (z.rueckzugShare ?? 0.2) * depth);
  }
  return { total: base - resting, resting };
}

/** Staffing (12.3 step 1): one worker for every staffed building first, then fill up, both by job class and id. Returns the workers per entry. */
export function allocate(entries: readonly Entry[], total: number): number[] {
  const order: number[] = [];
  entries.forEach((e, i) => { if (e.running && e.need > 0) order.push(i); });
  order.sort((a, b) => {
    const ea = entries[a]!;
    const eb = entries[b]!;
    return (JOB_ORDER[ea.def.jobClass] ?? 3) - (JOB_ORDER[eb.def.jobClass] ?? 3) || ea.inst.id - eb.inst.id;
  });
  const have = entries.map(() => 0);
  let left = total;
  for (const i of order) {
    if (left <= 0) break;
    have[i] = 1;
    left--;
  }
  for (const i of order) {
    if (left <= 0) break;
    const add = Math.min(left, entries[i]!.need - have[i]!);
    have[i]! += add;
    left -= add;
  }
  return have;
}

export function refreshWorkforce(ctx: SimContext, rt: Runtime): void {
  const w = workforceTotal(ctx);
  rt.resting = w.resting;
  const have = allocate(rt.entries, w.total);
  let employed = 0;
  let needed = 0;
  rt.entries.forEach((e, i) => {
    e.have = have[i]!;
    e.ref.workers = e.have;
    if (e.running) {
      employed += e.have;
      needed += e.need;
    }
  });
  ctx.derived.econ.workforce = { total: w.total, employed, needed };
  rt.workStale = false;
}

function refreshAuras(ctx: SimContext, rt: Runtime): void {
  const { state, derived, content, balance } = ctx;
  for (const k of AURA_KINDS) rt.auraF[k].fill(0);
  const stamp = (kind: AuraKind, rect: CellRect, strength: number, radius: number, district: DistrictId | null): void => {
    const s = strength * ctx.stat('auraStrength', 1, district ? { aura: kind, district } : { aura: kind });
    if (s <= 0) return;
    const field = rt.auraF[kind];
    const c = rectCenter(rect);
    forEachCellInRadius(c.cx, c.cy, radius, (_x, _y, i) => { if (field[i]! < s) field[i] = s; });
  };
  for (const b of state.buildings.list) {
    if (!isBuilt(b)) continue;
    const def = content.buildings[b.type];
    const auras = levelDef(def, b.level).aura;
    if (!auras) continue;
    const rect = rectOf(ctx, b);
    const district = ctx.districtAt(centerCell(rect).x, centerCell(rect).y);
    for (const a of auras) {
      if (a.kind === 'rauch' && b.state === 'paused') continue;   // a paused works makes neither smoke nor noise
      stamp(a.kind, rect, a.strength, a.radius, district);
    }
  }
  for (const site of derived.world.ruins) {
    if (site.landmark) {
      const ls = state.landmarks[site.landmark as LandmarkId];
      const aura = ls && ls.stage >= 3 && ls.purpose ? content.landmarks[site.landmark]?.purposes[ls.purpose].aura : undefined;
      if (aura) stamp(aura.kind, site.rect, aura.strength, aura.radius, site.district);
      continue;
    }
    if (state.ruins[site.id]?.s !== 'preserved') continue;
    const kind = content.ruinArchetypes.find((a) => a.id === site.archetype)?.preserveAura ?? 'kultur';
    stamp(kind, site.rect, 1, balance.preserve.auraRadius, site.district);
  }
  for (const k of AURA_KINDS) {
    const f = rt.auraF[k];
    const out = derived.aura[k];
    for (let i = 0; i < f.length; i++) out[i] = Math.min(127, Math.round(f[i]!));
  }
}

function refreshHomeMeans(rt: Runtime): void {
  let cap = 0;
  const sum: Record<AuraKind, number> = { gruen: 0, kultur: 0, rauch: 0 };
  for (const h of rt.homes) {
    cap += h.capacity;
    for (const k of AURA_KINDS) sum[k] += h.capacity * rt.auraF[k][h.ci]!;
  }
  for (const k of AURA_KINDS) rt.auraMean[k] = cap > 0 ? sum[k] / cap : 0;
}

export function edictSlots(ctx: SimContext): number {
  return Math.max(0, Math.min(MAX_EDICT_SLOTS, Math.floor(ctx.stat('edictSlots', 0) + 1e-9)));
}

/** Rebuilds everything structural from the state. Pure with respect to GameState: it writes Derived and the runtime only. */
export function refreshStructure(ctx: SimContext, rt: Runtime): void {
  const { state, derived, content, balance } = ctx;
  const E = derived.econ;
  const blass = state.light.blass.length > 0 ? new Set(state.light.blass) : null;
  rt.blassLen = state.light.blass.length;
  const storage = {} as Record<ResourceId, number>;
  for (const r of RESOURCES) storage[r] = 0;

  const list = state.buildings.list.slice().sort((a, b) => a.id - b.id);
  const old = rt.byId;
  rt.entries = [];
  rt.byId = new Map();
  rt.homes = [];
  rt.services = [];
  E.building.clear();
  let capacity = 0;
  let comfortSum = 0;

  for (const b of list) {
    const def = content.buildings[b.type];
    if (!def) continue;
    const lv = levelDef(def, b.level);
    const rect = rectOf(ctx, b);
    const c = centerCell(rect);
    const district = ctx.districtAt(c.x, c.y);
    const built = isBuilt(b);
    let bonus = -1;
    const siteFactor = (): number => (bonus < 0 ? (bonus = siteBonus(ctx, b, rect, district)) : bonus);

    if (built && lv.storage) {
      const f = lv.produces || lv.workers > 0 ? 1 : siteFactor();
      for (const g of GOODS) storage[g] += (lv.storage[g] ?? 0) * f;
    }
    if (built && lv.housing) {
      const scope = scopeOf(ctx, b, district);
      const home: Home = {
        inst: b, x: c.x, y: c.y, ci: idx(c.x, c.y), district,
        capacity: Math.max(0, Math.floor(ctx.stat('housingCapacity', lv.housing.capacity, scope) + 1e-9)),
        comfort: ctx.stat('comfort', lv.housing.comfort, scope) - (blass?.has(idx(c.x, c.y)) ? 1 : 0),
      };
      rt.homes.push(home);
      capacity += home.capacity;
      comfortSum += home.capacity * home.comfort;
    }

    const root = !!lv.generates && ROOT_TYPES.includes(b.type);
    const works = lv.workers > 0 || !!lv.produces || !!lv.service || (!!lv.generates && !root);
    if (!works) continue;
    const scope = scopeOf(ctx, b, district);
    const running = isRunning(b);
    const gen = !!lv.generates && !lv.produces;
    const prev = old.get(b.id);
    const e: Entry = {
      inst: b, def, lv, district, x: c.x, y: c.y, ci: idx(c.x, c.y), scope,
      gen, onDemand: gen && lv.generates?.onDemand === true, running,
      need: lv.workers > 0 ? Math.max(1, Math.round(ctx.stat('workersNeeded', lv.workers, scope))) : 0, have: 0,
      outs: [], ins: [], fuel: [],
      bonus: running && !gen ? siteFactor() : 1, statMul: 1,
      radiant: ctx.stat('radiantBonus', 0, scope),
      boosted: state.boosts.some((s) => s.building === b.type && s.district === district && s.until > ctx.tick),
      fLight: prev?.fLight ?? 1, fWorkers: prev?.fWorkers ?? 1, fInputs: prev?.fInputs ?? 1, fEnergy: prev?.fEnergy ?? 1,
      fMood: prev?.fMood ?? 1, fBonus: prev?.fBonus ?? 1, cut: prev?.cut ?? 1,
      ref: {
        eff: prev && prev.running === running ? prev.ref.eff : 0,
        status: b.state === 'queued' ? 'queued' : b.state === 'constructing' || b.level < 1 ? 'constructing' : b.state === 'paused' ? 'paused' : prev?.ref.status ?? 'ok',
        workers: 0,
      },
    };
    if (running) {
      e.outs = flows(ctx, lv.produces, scope, e.bonus);
      e.ins = flows(ctx, lv.consumes, null, 1);
      e.fuel = flows(ctx, lv.generates?.fuel, null, 1);
      e.statMul = e.outs.length > 0 ? e.outs[0]!.mul / (e.bonus || 1) : ctx.stat('output', 1, scope);
    }
    if (!running) e.ref.eff = 0;
    rt.entries.push(e);
    rt.byId.set(b.id, e);
    E.building.set(b.id, e.ref);
    if (lv.service && running) rt.services.push({ entry: e, kind: lv.service.kind, capacity: lv.service.capacity });
  }

  // caps (12.3 step 4)
  for (const r of RESOURCES) E.caps[r] = Infinity;
  for (const g of GOODS) E.caps[g] = Math.max(0, Math.floor(ctx.stat('storageCap', storage[g], { resource: g }) + 1e-9));
  E.caps.funken = Math.max(0, ctx.stat('funkenCap', balance.funken.cap));
  E.housing = { capacity, avgComfort: capacity > 0 ? comfortSum / capacity : 0 };

  // cached modifier values
  rt.consNahrung = Math.max(0, ctx.stat('consumption', balance.consumption.nahrung, { resource: 'nahrung' }));
  rt.consWasser = Math.max(0, ctx.stat('consumption', balance.consumption.wasser, { resource: 'wasser' }));
  rt.kantineFood = balance.zuversicht.kantineFood ?? 0.2;
  rt.serviceCoverage = Math.max(0, ctx.stat('serviceCoverage', 1));
  rt.zuzugRate = Math.max(0, ctx.stat('zuzugRate', 1));
  rt.funkenPerMin = Math.max(0, ctx.stat('funkenPerMin', 0));
  rt.zGlobal = ctx.stat('zuversicht', 0);
  let zd = 0;
  if (capacity > 0) {
    const perDistrict = new Map<DistrictId, number>();
    for (const h of rt.homes) if (h.district) perDistrict.set(h.district, (perDistrict.get(h.district) ?? 0) + h.capacity);
    for (const d of DISTRICTS) {
      const cap = perDistrict.get(d);
      if (cap) zd += (cap / capacity) * (ctx.stat('zuversicht', 0, { district: d }) - rt.zGlobal);
    }
  }
  rt.zDistrict = zd;

  refreshWorkforce(ctx, rt);
  if (rt.auraStale) {
    refreshAuras(ctx, rt);
    rt.auraStale = false;
  }
  refreshHomeMeans(rt);
  rt.stale = false;
}
