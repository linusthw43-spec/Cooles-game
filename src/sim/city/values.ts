// sim-city: costs, durations and yields. Pure calculators over content, modifiers and state.
import { EPS, clamp } from '../../core';
import type { BuildingDef, BuildingId, BuildingInst, BuildingLevelDef, Bundle, DistrictId, LandmarkDef, RuinArchetypeDef, RuinSite, SimContext, StageDef } from '../../core';
import { CREWLESS_SECONDS, SWITCH_SHARE, addInto, bundleKeys, defOf, districtOf, roundCost, seValue } from './rt';

export function levelDef(def: BuildingDef, level: number): BuildingLevelDef {
  return def.levels[clamp(level - 1, 0, def.levels.length - 1)]!;
}

/** A cost bundle after the modifiers of `stat` (scope building, category, resource), in whole numbers. */
export function costWith(ctx: SimContext, base: Bundle, stat: 'buildCost' | 'upgradeCost', def: BuildingDef, mul = 1): Bundle {
  const out: Bundle = {};
  for (const r of bundleKeys(base)) {
    const v = roundCost(ctx.stat(stat, base[r] ?? 0, { building: def.id, category: def.category, resource: r }) * mul);
    if (v > 0) out[r] = v;
  }
  return out;
}

/** Level-1 cost of a building type; `einzug` applies the discount for moving into a preserved shell. */
export function placeCost(ctx: SimContext, type: BuildingId, einzug = false): Bundle {
  const def = ctx.content.buildings[type];
  return costWith(ctx, def.levels[0]?.cost ?? {}, 'buildCost', def, einzug ? ctx.balance.preserve.einzug.costMul : 1);
}

export function upgradeCost(ctx: SimContext, b: BuildingInst): Bundle {
  const def = defOf(ctx, b);
  return costWith(ctx, def.levels[b.level]?.cost ?? {}, 'upgradeCost', def);
}

/** cost(target level 1) minus half of what level 1 of the current type costs. */
export function convertCost(ctx: SimContext, b: BuildingInst): Bundle {
  const def = defOf(ctx, b);
  const target = def.convertTo ? ctx.content.buildings[def.convertTo] : undefined;
  if (!target) return {};
  const full = placeCost(ctx, target.id);
  const own = def.levels[0]?.cost ?? {};
  const out: Bundle = {};
  for (const r of bundleKeys(full)) {
    const v = Math.round((full[r] ?? 0) - 0.5 * (own[r] ?? 0));
    if (v > 0) out[r] = v;
  }
  return out;
}

export function crewless(def: BuildingDef): boolean {
  return (def.levels[0]?.buildSeconds ?? 0) <= CREWLESS_SECONDS;
}

/** Seconds to build level `level` (1-based) of a type in a district, modifiers applied. */
export function buildSeconds(ctx: SimContext, def: BuildingDef, level: number, district: DistrictId | null): number {
  const base = levelDef(def, level).buildSeconds;
  const scope = district ? { building: def.id, category: def.category, district } : { building: def.id, category: def.category };
  return Math.max(0.25, ctx.stat('buildTime', base, scope));
}

/** Seconds of the work that is queued or running on a building (first construction, upgrade or conversion). */
export function workSeconds(ctx: SimContext, b: BuildingInst, kind: 'build' | 'upgrade' | 'convert'): number {
  const def = defOf(ctx, b);
  const district = districtOf(ctx, b);
  if (kind === 'upgrade') return 2 * buildSeconds(ctx, def, b.level + 1, district);
  if (kind === 'convert') {
    const target = def.convertTo ? ctx.content.buildings[def.convertTo] : undefined;
    return target ? buildSeconds(ctx, target, 1, district) : 1;
  }
  return buildSeconds(ctx, def, 1, district) * (b.shell !== undefined ? ctx.balance.preserve.einzug.timeMul : 1);
}

// ------------------------------------------------------------------------------------------------ ruins and landmarks

export function archetypeOf(ctx: SimContext, site: RuinSite): RuinArchetypeDef | undefined {
  return ctx.content.ruinArchetypes.find((a) => a.id === site.archetype);
}

export function districtChapter(ctx: SimContext, d: DistrictId): number {
  return Math.max(1, ctx.content.districts[d]?.chapter ?? 1);
}

/** Material in the ruin before modifiers: the archetype's bundle scaled by footprint and height. */
export function ruinYieldBase(ctx: SimContext, site: RuinSite): Bundle {
  const arch = archetypeOf(ctx, site);
  if (!arch) return {};
  const first = arch.sizes[0];
  const area0 = first ? first[0] * first[1] : site.rect.w * site.rect.h;
  const lo = Math.min(arch.height[0], arch.height[1]);
  const hi = Math.max(arch.height[0], arch.height[1]);
  const t = hi > lo ? clamp((site.height - lo) / (hi - lo), 0, 1) : 0.5;
  const factor = ((site.rect.w * site.rect.h) / Math.max(1, area0)) * (0.8 + 0.4 * t);
  const out: Bundle = {};
  for (const r of bundleKeys(arch.salvage)) out[r] = Math.max(1, Math.round((arch.salvage[r] ?? 0) * factor));
  return out;
}

export function ruinYield(ctx: SimContext, site: RuinSite): Bundle {
  const mul = Math.max(0, ctx.stat('salvageYield', 1, { district: site.district }));
  const base = ruinYieldBase(ctx, site);
  const out: Bundle = {};
  for (const r of bundleKeys(base)) {
    const v = Math.round((base[r] ?? 0) * mul);
    if (v > 0) out[r] = v;
  }
  return out;
}

export function salvageSeconds(ctx: SimContext, site: RuinSite): number {
  return Math.max(1, archetypeOf(ctx, site)?.seconds ?? 30);
}

/** Bauteile worth `preserve.costShare` of the salvage value. */
export function preserveCost(ctx: SimContext, site: RuinSite): Bundle {
  const se = ctx.balance.se.bauteile > EPS ? ctx.balance.se.bauteile : 1;
  const value = seValue(ctx, ruinYieldBase(ctx, site)) * ctx.balance.preserve.costShare;
  return { bauteile: Math.max(1, Math.ceil((value / se) * Math.max(0, ctx.stat('preserveCost', 1, { district: site.district })) - EPS)) };
}

export function preserveSeconds(ctx: SimContext, site: RuinSite): number {
  const [lo, hi] = ctx.balance.preserve.seconds;
  const t = clamp((site.rect.w * site.rect.h - 4) / 12, 0, 1);
  return Math.round(lo + (hi - lo) * t);
}

export function salvageWissen(ctx: SimContext, site: RuinSite): number {
  return ctx.balance.research.ruinSalvage * districtChapter(ctx, site.district);
}

export function preserveWissen(ctx: SimContext, site: RuinSite): number {
  return ctx.balance.research.ruinPreserve * districtChapter(ctx, site.district);
}

/** Stage `index` (0-based) of a landmark, undefined once it is restored. */
export function stageOf(def: LandmarkDef | undefined, index: number): StageDef | undefined {
  return def ? (def.stages as readonly StageDef[])[index] : undefined;
}

export function landmarkSwitchCost(def: LandmarkDef): Bundle {
  const sum: Bundle = {};
  for (const s of def.stages) addInto(sum, s.cost);
  const out: Bundle = {};
  for (const r of bundleKeys(sum)) out[r] = Math.ceil((sum[r] ?? 0) * SWITCH_SHARE - EPS);
  return out;
}
