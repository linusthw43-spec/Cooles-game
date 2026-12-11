// Energy balance, the Rückzug and the night forecast (ARCHITECTURE 12.2, GAME_DESIGN 6.4).
import { DAY_TICKS, DISTRICTS, EPS, PHASE_START, TICKS_PER_MINUTE, Terrain, centerCell, clamp, footprintRect, forEachCellInRect, idx, inMap, tickInDay, triangleWave } from '../../core';
import type { BuildingId, BuildingStatus, DayPhase, DistrictId, SimContext } from '../../core';
import { ensureField, retreatSteps, scopeOf } from './field';
import {
  COAST_WIND, MIN_BUILDING_FACTOR, RECOVER_BATTERY_SHARE, RECOVER_SURPLUS, RETREAT_PERIOD, ROOT_TYPES, epilogue, ext, floodKind, isBuilt, lightSpecOf,
  nightModeDepth, setExt, weatherDistrict, weatherKind,
} from './runtime';
import type { Consumer, EnergyModel, Gen, Runtime, Src } from './runtime';

const NOT_DRAWING: readonly BuildingStatus[] = ['queued', 'constructing', 'paused', 'dunkel'];

/** How sim-economy's per-building numbers are read: directly from Derived inside tick(), through ctx.q.economy elsewhere (7.3). */
export interface Dyn {
  eff(g: Gen): number;                 // generator efficiency now
  firmEff(g: Gen): number;             // the same with on-demand generators running
  drawing(c: Consumer): boolean;       // does the building draw its non-light energy: lit, not paused, and not reported idle by sim-economy
}

function lit(ctx: SimContext, ci: number): boolean {
  return ctx.derived.light.level[ci]! >= 1;
}

export function tickDyn(ctx: SimContext): Dyn {
  const table = ctx.derived.econ.building;
  return {
    eff: (g) => (g.root ? 1 : table.get(g.id)?.eff ?? 1),
    firmEff: (g) => {
      if (g.root) return 1;
      const e = table.get(g.id);
      // CONTRACT-GAP: no field tells what an on-demand generator would give at night; status 'bereit' is read as full output
      return e ? (e.status === 'bereit' ? 1 : e.eff) : 1;
    },
    drawing: (c) => {
      const e = table.get(c.id);
      return !c.paused && lit(ctx, c.ci) && !(e && NOT_DRAWING.includes(e.status));
    },
  };
}

/** Neutral reading used when a query re-enters while sim-economy is being asked. */
function neutralDyn(ctx: SimContext): Dyn {
  return { eff: () => 1, firmEff: () => 1, drawing: (c) => !c.paused && lit(ctx, c.ci) };
}

export function queryDyn(ctx: SimContext, rt: Runtime): Dyn {
  if (rt.busy) return neutralDyn(ctx);
  const memo = new Map<number, { status: BuildingStatus; efficiency: number } | null>();
  const get = (id: number): { status: BuildingStatus; efficiency: number } | null => {
    let e = memo.get(id);
    if (e === undefined) {
      rt.busy = true;
      try {
        e = ctx.q.economy.building(id);
      } finally {
        rt.busy = false;
      }
      memo.set(id, e);
    }
    return e;
  };
  return {
    eff: (g) => (g.root ? 1 : get(g.id)?.efficiency ?? 1),
    firmEff: (g) => {
      if (g.root) return 1;
      const e = get(g.id);
      return e ? (e.status === 'bereit' ? 1 : e.efficiency) : 1;
    },
    drawing: (c) => {
      const e = get(c.id);
      return !c.paused && lit(ctx, c.ci) && !(e && NOT_DRAWING.includes(e.status));
    },
  };
}

function onCoast(ctx: SimContext, rect: { x: number; y: number; w: number; h: number }): boolean {
  const terrain = ctx.derived.world.terrain;
  let coast = false;
  forEachCellInRect(rect, (x, y) => {
    if (coast) return;
    if ((inMap(x - 1, y) && terrain[idx(x - 1, y)] === Terrain.Water) || (inMap(x + 1, y) && terrain[idx(x + 1, y)] === Terrain.Water)
      || (inMap(x, y - 1) && terrain[idx(x, y - 1)] === Terrain.Water) || (inMap(x, y + 1) && terrain[idx(x, y + 1)] === Terrain.Water)) coast = true;
  });
  return coast;
}

/** Generator output at 100 % efficiency and kind factor 1, with the output modifiers applied. */
export function genBase(ctx: SimContext, building: BuildingId, district: DistrictId | null, e: number, kind: Gen['kind'], instance?: number): number {
  let base = e * ctx.stat('energyOutput', 1, scopeOf(district, building, instance));
  if (kind === 'solar') base *= ctx.stat('solarOutput', 1, district ? { district } : {});
  return Math.max(0, base);
}

export function ensureModel(ctx: SimContext, rt: Runtime): EnergyModel {
  if (rt.model && !rt.modelDirty) return rt.model;
  const { state, content } = ctx;
  const gens: Gen[] = [];
  const consumers: Consumer[] = [];
  let batteryBase = 0;
  for (const b of state.buildings.list) {
    if (!isBuilt(b)) continue;
    const def = content.buildings[b.type];
    const lv = def.levels[Math.min(def.levels.length, b.level) - 1];
    if (!lv) continue;
    if (lv.battery) batteryBase += lv.battery;
    if (!lv.generates && !(lv.energy > 0)) continue;
    const rect = footprintRect(def.size, b.x, b.y, b.rot);
    const c = centerCell(rect);
    const district = ctx.districtAt(c.x, c.y);
    if (lv.generates) {
      const kind = lv.generates.kind;
      gens.push({
        id: b.id, base: genBase(ctx, b.type, district, lv.generates.e, kind, b.id), kind, district,
        coast: kind === 'wind' && onCoast(ctx, rect), root: ROOT_TYPES.includes(b.type),
      });
    }
    if (lv.energy > 0) consumers.push({ id: b.id, energy: lv.energy, ci: idx(c.x, c.y), paused: b.state === 'paused' });
  }
  rt.model = { gens, consumers, batteryBase };
  rt.modelDirty = false;
  return rt.model;
}

// ---- evaluation helpers

export interface WeatherAdj { district: DistrictId; solar: number; wind: number; pressure: number }

/** Factors that turn today's weather modifiers into those of another weather kind (forecast of a night after the next day change). */
export function weatherAdjFor(ctx: SimContext, other: string | undefined): WeatherAdj | null {
  if (!ctx.feature('weather') || !other) return null;
  const district = weatherDistrict(ctx);
  const now = weatherKind(ctx, ctx.state.light.weather.today);
  const then = weatherKind(ctx, other);
  if (!district || !now || !then) return null;
  const ratio = (a: number, b: number): number => (b > EPS ? a / b : 1);
  return { district, solar: ratio(then.solar, now.solar), wind: ratio(then.wind, now.wind), pressure: ratio(then.pressure, now.pressure) };
}

function kindFactor(ctx: SimContext, g: Pick<Gen, 'kind' | 'district' | 'coast'>, phase: DayPhase, tide: number, adj: WeatherAdj | null): number {
  const B = ctx.balance;
  const d = g.district ? ctx.content.districts[g.district] : null;
  const w = adj && g.district === adj.district ? adj : null;
  switch (g.kind) {
    case 'solar': return B.solarByPhase[phase] * (d ? d.solarFactor : 1) * (w ? w.solar : 1);
    case 'wind': return B.windByPhase[phase] * (d ? d.windFactor : 1) * (g.coast ? COAST_WIND : 1) * (w ? w.wind : 1);
    case 'tide': return B.tideMin + (B.tideMax - B.tideMin) * tide;
    default: return 1;
  }
}

export function genAt(ctx: SimContext, model: EnergyModel, dyn: Dyn, phase: DayPhase, tide: number, firm: boolean, adj: WeatherAdj | null): number {
  let sum = 0;
  for (const g of model.gens) {
    const eff = firm ? dyn.firmEff(g) : dyn.eff(g);
    if (eff <= 0) continue;
    sum += g.base * eff * kindFactor(ctx, g, phase, tide, adj);
  }
  return Math.max(0, sum + ctx.stat('energyFlat', 0));
}

export function litShare(ctx: SimContext, d: DistrictId): number {
  const l = ctx.derived.light.litByDistrict[d];
  return l.total > 0 ? l.lit / l.total : 0;
}

/** Dämmerdruck of a district (GAME_DESIGN 6.4); an epilogue's constant dark pressure replaces the whole formula. */
export function pressureOf(ctx: SimContext, d: DistrictId, floodOn: boolean, adj: WeatherAdj | null = null): number {
  const epi = epilogue(ctx);
  if (epi && epi.darkPressure !== undefined) return epi.darkPressure;
  const B = ctx.balance;
  const def = ctx.content.districts[d];
  // CONTRACT-GAP: ctx.stat evaluates phase-scoped modifiers for the current phase only; the forecast therefore uses today's values for the coming night
  let p = ctx.stat('pressure', def.pBase * (B.pressureSpan[0] - B.pressureSpan[1] * litShare(ctx, d)), { district: d });
  if (adj && adj.district === d) p *= adj.pressure;
  if (floodOn) p *= ctx.stat('floodPressure', B.floodPressure);
  return Math.max(0, p);
}

export type PressureTable = Partial<Record<DistrictId, number>>;

export function pressureTable(ctx: SimContext, floodOn: boolean, adj: WeatherAdj | null = null): PressureTable {
  const out: PressureTable = {};
  for (const d of DISTRICTS) if (ctx.state.districts[d].state === 'open') out[d] = pressureOf(ctx, d, floodOn, adj);
  return out;
}

export function floodPressureOn(ctx: SimContext): boolean {
  return ctx.state.light.flood.active && floodKind(ctx) === 'flut';
}

/** phi of the night: the first `softNights` nights of a save are gentler. `coming` = a night that has not started yet. */
export function nightPhi(ctx: SimContext, coming: boolean): number {
  const B = ctx.balance;
  const soft = ctx.state.light.nights + (coming ? 1 : 0) <= B.softNights;
  return ctx.stat('nightPhi', soft ? B.softNightPhi : B.phi.nacht);
}

export function phiOf(ctx: SimContext, d: DistrictId | null, phase: DayPhase, nPhi: number): number {
  const over = d ? ctx.content.districts[d].phiOverride : undefined;
  if (over !== undefined) return over;
  return phase === 'nacht' ? nPhi : ctx.balance.phi[phase];
}

export function modeFactor(ctx: SimContext, mode: Src['mode']): number {
  return mode === 'voll' ? 1 : mode === 'gedimmt' ? ctx.balance.dimFactor : 0;
}

/** Draw of one source at full power in the given phase. */
export function fullDraw(ctx: SimContext, s: Src, phase: DayPhase, P: PressureTable, nPhi: number): number {
  return s.baseDraw * (s.district ? P[s.district] ?? 1 : 1) * phiOf(ctx, s.district, phase, nPhi);
}

function buildingEnergy(ctx: SimContext, model: EnergyModel, dyn: Dyn): number {
  let base = 0;
  for (const c of model.consumers) if (dyn.drawing(c)) base += c.energy;
  return Math.max(0, ctx.stat('buildingEnergy', base, {}));
}

function residentEnergy(ctx: SimContext): number {
  return ctx.state.pop.residents * ctx.balance.consumption.energy;
}

export function capacityOf(ctx: SimContext, model: EnergyModel): number {
  return Math.max(0, ctx.stat('batteryCapacity', model.batteryBase));
}

function tideNow(clock: number): number {
  return triangleWave(clock, DAY_TICKS / 2);
}

function tideAverage(from: number, ticks: number): number {
  const n = 8;
  let sum = 0;
  for (let i = 0; i < n; i++) sum += triangleWave(from + ((i + 0.5) * ticks) / n, DAY_TICKS / 2);
  return sum / n;
}

// ---- the Rückzug

/** Energy saved by Rückzug step `k` (0-based) in the present order, at the given full draws. */
function stepSaving(ctx: SimContext, rt: Runtime, k: number, drawOf: (s: Src) => number): number {
  const u = rt.orderU.length;
  const g = rt.orderG.length;
  const dim = ctx.balance.dimFactor;
  let s: Src | undefined;
  let off = false;
  if (k < u) s = rt.orderU[k];
  else if (k < 2 * u) { s = rt.orderU[k - u]; off = true; }
  else if (k < 2 * u + g) s = rt.orderG[k - 2 * u];
  else { s = rt.orderG[k - 2 * u - g]; off = true; }
  if (!s) return 0;
  const full = drawOf(s);
  if (off) return full * dim;
  // a source the night mode or the Dunkelstunde already dimmed saves nothing more by being dimmed
  return s.mode === 'gedimmt' && retreatSteps(ctx, rt) <= k ? 0 : full * (1 - dim);
}

export interface EnergyNow { gen: number; light: number; building: number; residents: number; capacity: number; nightFirm: number; nightDemand: number }

/** Current flows with the modes of the last recompute. Also refreshes the `draw` column of derived.light.source when `write` is set. */
export function measure(ctx: SimContext, rt: Runtime, dyn: Dyn, write: boolean): EnergyNow {
  const model = ensureModel(ctx, rt);
  const phase = ctx.phase;
  const P = pressureTable(ctx, floodPressureOn(ctx));
  const nPhi = nightPhi(ctx, false);
  let light = 0;
  for (const s of rt.sources) {
    if (s.root) continue;
    const d = fullDraw(ctx, s, phase, P, nPhi) * modeFactor(ctx, s.mode);
    light += d;
    if (write) {
      const e = ctx.derived.light.source.get(s.id);
      if (e) e.draw = d;
    }
  }
  const gen = genAt(ctx, model, dyn, phase, tideNow(ctx.clock), false, null);
  const building = buildingEnergy(ctx, model, dyn);
  const residents = residentEnergy(ctx);

  // tonight, with every reachable source at its night-mode power
  const night = nightLoad(ctx, rt, phase !== 'nacht');
  return {
    gen, light, building, residents, capacity: capacityOf(ctx, model),
    nightFirm: genAt(ctx, model, dyn, 'nacht', 0.5, true, null),
    nightDemand: night + building + residents,
  };
}

/** Refreshes the `draw` column of derived.light.source from the modes of the last recompute (roots draw nothing). */
export function writeDraws(ctx: SimContext, rt: Runtime): void {
  const table = ctx.derived.light.source;
  const P = pressureTable(ctx, floodPressureOn(ctx));
  const nPhi = nightPhi(ctx, false);
  for (const s of rt.sources) {
    const e = table.get(s.id);
    if (e) e.draw = s.root ? 0 : fullDraw(ctx, s, ctx.phase, P, nPhi) * modeFactor(ctx, s.mode);
  }
}

/** Light demand of a night with nominal modes and the night mode applied. */
function nightLoad(ctx: SimContext, rt: Runtime, coming: boolean): number {
  const P = pressureTable(ctx, floodTonight(ctx, 0));
  const nPhi = nightPhi(ctx, coming);
  const depth = nightModeDepth(ctx, true);
  const dim = ctx.balance.dimFactor;
  let sum = 0;
  for (const s of rt.sources) {
    if (s.root || !s.nightLit) continue;
    const dimmed = !s.guarded && s.baseDraw > EPS && s.nominalDepth >= depth;
    sum += fullDraw(ctx, s, 'nacht', P, nPhi) * (dimmed ? dim : 1);
  }
  return sum;
}

/** Is the night `dayOffset` days from today a Dämmerflut night (pressure variant only)? */
function floodTonight(ctx: SimContext, dayOffset: number): boolean {
  if (floodKind(ctx) !== 'flut') return false;
  const f = ctx.state.light.flood;
  if (dayOffset === 0 && f.active) return true;
  return ctx.feature('flood') && f.nextDay >= 0 && f.nextDay === ctx.day + dayOffset;
}

function setShortage(ctx: SimContext, on: boolean): void {
  if ((ext(ctx, 'short') === 1) === on) return;
  setExt(ctx, 'short', on ? 1 : 0);
  ctx.emit({ type: 'light/shortage', active: on });
}

/** Per-tick energy step: flows, battery, and every RETREAT_PERIOD ticks the Rückzug. */
export function energyTick(ctx: SimContext, rt: Runtime): void {
  const { state, derived, balance } = ctx;
  const dyn = tickDyn(ctx);
  const now = measure(ctx, rt, dyn, true);
  let factor = clamp(ext(ctx, 'bfac', 1), MIN_BUILDING_FACTOR, 1);
  const fullDemand = now.light + now.building + now.residents;
  let steps = retreatSteps(ctx, rt);
  // CONTRACT-GAP: GameState has no field for the Rueckzug position; it lives in state.ext.light ('retreat', 'bfac')
  if (steps !== ext(ctx, 'retreat')) setExt(ctx, 'retreat', steps);

  if (ctx.tick % RETREAT_PERIOD === 0) {
    const maxSteps = 2 * (rt.orderU.length + rt.orderG.length);
    const empty = state.light.battery <= EPS;
    if (empty && now.gen + EPS < fullDemand) {
      const P = pressureTable(ctx, floodPressureOn(ctx));
      const nPhi = nightPhi(ctx, false);
      const drawOf = (s: Src): number => fullDraw(ctx, s, ctx.phase, P, nPhi);
      let est = fullDemand;
      let n = steps;
      while (est > now.gen + EPS && n < maxSteps) {
        est -= stepSaving(ctx, rt, n, drawOf);
        n++;
      }
      if (n !== steps) {
        steps = n;
        setExt(ctx, 'retreat', n);
        rt.fieldDirty = true;
        // a forced step spoils the "held" rewards; night modes and the Dunkelstunde never come through here
        if (state.light.flood.active) state.light.flood.dimmed = true;
        if (ctx.feature('weather') && state.light.weather.today === 'sturm') state.light.stormDimmed = true;
        if (ctx.phase === 'nacht') setExt(ctx, 'nightDimmed', 1);
      }
      // only building demand is left to cut: Sparbetrieb, never below 25 %
      factor = est > now.gen + EPS && now.building > EPS
        ? clamp((now.gen - (est - now.building)) / now.building, MIN_BUILDING_FACTOR, 1)
        : 1;
    } else if (steps > 0 || factor < 1) {
      const charged = now.capacity > 0 && state.light.battery > RECOVER_BATTERY_SHARE * now.capacity;
      if (charged || now.gen >= RECOVER_SURPLUS * fullDemand) {
        if (factor < 1) {
          factor = 1;
        } else {
          const P = pressureTable(ctx, floodPressureOn(ctx));
          const nPhi = nightPhi(ctx, false);
          const back = stepSaving(ctx, rt, steps - 1, (s) => fullDraw(ctx, s, ctx.phase, P, nPhi));
          // without a charged battery a step only returns if the generation also carries it (no flicker)
          if (charged || now.gen + EPS >= fullDemand + back) {
            steps -= 1;
            setExt(ctx, 'retreat', steps);
            rt.fieldDirty = true;
          }
        }
      }
    }
    if (Math.abs(factor - ext(ctx, 'bfac', 1)) > EPS) setExt(ctx, 'bfac', factor);
    setShortage(ctx, steps > 0 || factor < 1);
  }

  const buildingDemand = now.building * factor + now.residents;
  const demand = now.light + buildingDemand;
  const net = now.gen - demand;
  const eff = net > 0 ? clamp(ctx.stat('batteryEfficiency', balance.batteryEfficiency), 0, 1) : 1;
  state.light.battery = clamp(state.light.battery + (net / TICKS_PER_MINUTE) * eff, 0, now.capacity);

  const E = derived.energy;
  E.supply = now.gen;
  E.demand = demand;
  E.lightDemand = now.light;
  E.buildingDemand = buildingDemand;
  E.capacity = now.capacity;
  E.buildingFactor = factor;
  E.shortage = steps > 0 || factor < 1;
  E.nightFirm = now.nightFirm;
  if (ctx.tick % RETREAT_PERIOD === 0) {
    const f = forecastNight(ctx, rt, dyn, null);
    E.nightForecast = { ok: f.ok, deficitLd: f.deficitLd };
  }
}

// ---- forecast

/** One building added to or removed from the forecast (placement preview). */
export interface ForecastDelta { sign: 1 | -1; draw: number; gen: Gen | null; battery: number; energy: number; district: DistrictId | null }

export function deltaFor(ctx: SimContext, building: BuildingId, level: number, district: DistrictId, remove: boolean): ForecastDelta | null {
  const def = ctx.content.buildings[building];
  if (!def || def.levels.length === 0) return null;
  const lv = def.levels[Math.min(def.levels.length, Math.max(1, level)) - 1]!;
  const spec = lightSpecOf(ctx, building, level);
  const root = ROOT_TYPES.includes(building);
  const gen: Gen | null = lv.generates
    ? { id: -1, base: genBase(ctx, building, district, lv.generates.e, lv.generates.kind), kind: lv.generates.kind, district, coast: false, root: true }
    : null;
  return {
    sign: remove ? -1 : 1, district,
    draw: spec && !root ? Math.max(0, ctx.stat('lightDraw', spec.draw, scopeOf(district, building))) : 0,
    gen, battery: lv.battery ?? 0, energy: lv.energy,
  };
}

interface Segment { phase: DayPhase; ticks: number; start: number; dayOffset: number }

/** The stretch from now to the end of the coming (or current) night, cut at phase boundaries. */
export function nightSegments(ctx: SimContext): Segment[] {
  const clock = ctx.clock;
  const t = tickInDay(clock);
  const w = ctx.state.time.nightWindow;
  if (w) {
    const d = (t - tickInDay(w.start) + DAY_TICKS) % DAY_TICKS;
    if (d < w.length) return [{ phase: 'nacht', ticks: w.length - d, start: clock, dayOffset: 0 }];
    return [
      { phase: 'tag', ticks: DAY_TICKS - d, start: clock, dayOffset: 0 },
      { phase: 'nacht', ticks: w.length, start: clock + DAY_TICKS - d, dayOffset: 0 },
    ];
  }
  const bounds: [DayPhase, number, number][] = [
    ['tag', PHASE_START.tag, PHASE_START.daemmerung], ['daemmerung', PHASE_START.daemmerung, PHASE_START.nacht],
    ['nacht', PHASE_START.nacht, PHASE_START.morgengrauen], ['morgengrauen', PHASE_START.morgengrauen, DAY_TICKS],
  ];
  const out: Segment[] = [];
  let at = clock;
  const dayStart = clock - t;
  for (const [phase, from, to] of bounds) {
    if (t >= to) continue;
    const begin = Math.max(t, from);
    out.push({ phase, ticks: to - begin, start: at, dayOffset: 0 });
    at = dayStart + to;
  }
  if (t >= PHASE_START.morgengrauen) {
    // the night of today is over: look at the whole next day
    for (const [phase, from, to] of bounds) out.push({ phase, ticks: to - from, start: dayStart + DAY_TICKS + from, dayOffset: 1 });
  }
  return out;
}

export interface NightForecast { ok: boolean; deficitLd: number; emptyInSec: number | null; reached: Src[] }

/** Closed-form balance of the coming (or current) night: battery walked through the remaining phases, no tick simulation. */
export function forecastNight(ctx: SimContext, rt: Runtime, dyn: Dyn, delta: ForecastDelta | null): NightForecast {
  const model = ensureModel(ctx, rt);
  const { state, balance } = ctx;
  const sign = delta ? delta.sign : 0;
  const capacity = Math.max(0, ctx.stat('batteryCapacity', model.batteryBase + (delta ? sign * delta.battery : 0)));
  const building = buildingEnergy(ctx, model, dyn) + (delta ? sign * delta.energy : 0);
  const fixed = Math.max(0, building) + residentEnergy(ctx);
  const chargeEff = clamp(ctx.stat('batteryEfficiency', balance.batteryEfficiency), 0, 1);
  const nightDepth = nightModeDepth(ctx, true);
  const dim = balance.dimFactor;
  const tomorrow = weatherAdjFor(ctx, state.light.weather.next[0]);
  const segments = nightSegments(ctx);
  const inNight = ctx.phase === 'nacht';

  let battery = Math.min(state.light.battery, capacity);
  let elapsedSec = 0;
  let deficit = 0;
  let emptyInSec: number | null = null;
  let worst = 0;
  let worstDraw: ((s: Src) => number) | null = null;

  for (const seg of segments) {
    const night = seg.phase === 'nacht';
    const adj = seg.dayOffset > 0 ? tomorrow : null;
    const P = pressureTable(ctx, night && floodTonight(ctx, seg.dayOffset), adj);
    const nPhi = nightPhi(ctx, !(inNight && seg.dayOffset === 0));
    const drawOf = (s: Src): number => fullDraw(ctx, s, seg.phase, P, nPhi) * (night && !s.guarded && s.nominalDepth >= nightDepth ? dim : 1);
    let light = 0;
    for (const s of rt.sources) {
      if (s.root || !(night ? s.nightLit : !s.paused && s.nominalDepth >= 0)) continue;
      light += drawOf(s);
    }
    if (delta && delta.draw > 0) {
      const d = delta.district;
      light += sign * delta.draw * (d ? P[d] ?? pressureOf(ctx, d, night && floodTonight(ctx, seg.dayOffset), adj) : 1) * phiOf(ctx, d, seg.phase, nPhi);
    }
    const tide = tideAverage(seg.start, seg.ticks);
    let gen = genAt(ctx, model, dyn, seg.phase, tide, true, adj);
    if (delta && delta.gen) gen += sign * delta.gen.base * kindFactor(ctx, delta.gen, seg.phase, tide, adj);
    const net = Math.max(0, gen) - (Math.max(0, light) + fixed);
    const minutes = seg.ticks / TICKS_PER_MINUTE;
    if (net >= 0) {
      battery = Math.min(capacity, battery + net * minutes * chargeEff);
    } else {
      const need = -net * minutes;
      if (battery + EPS >= need) {
        battery = Math.max(0, battery - need);
      } else {
        if (emptyInSec === null) emptyInSec = elapsedSec + (battery / -net) * 60;
        deficit += need - battery;
        battery = 0;
        if (-net > worst) {
          worst = -net;
          worstDraw = drawOf;
        }
      }
    }
    elapsedSec += seg.ticks / 4;
  }

  // which Hüterlichter would the Rückzug reach at the worst moment?
  const reached: Src[] = [];
  if (worst > EPS && worstDraw) {
    let need = worst;
    for (const s of rt.orderU) if (s.nightLit) need -= worstDraw(s);
    if (need > EPS) {
      for (const s of rt.orderG) {
        reached.push(s);
        need -= worstDraw(s) * (1 - dim);
        if (need <= EPS) break;
      }
      if (need > EPS) {
        reached.length = 0;
        for (const s of rt.orderG) reached.push(s);
      }
    }
  }
  return { ok: deficit <= EPS, deficitLd: deficit, emptyInSec: deficit <= EPS ? null : emptyInSec, reached };
}

/** Field first, then the forecast through sim-economy's query (used by events and queries, i.e. outside tick()). */
export function forecastFromQuery(ctx: SimContext, delta: ForecastDelta | null = null): NightForecast {
  const rt = ensureField(ctx);
  return forecastNight(ctx, rt, queryDyn(ctx, rt), delta);
}
