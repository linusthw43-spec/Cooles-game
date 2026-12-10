// sim-light: the light field that pushes back the Dämmer, the network, the energy balance and everything the Dämmer does
// (ARCHITECTURE 12.2, GAME_DESIGN 5, 6, 13). Writes only state.light, state.ext.light, derived.light and derived.energy.
import { centerCell, footprintRect, packBits, unpackBits } from '../../core';
import type { BuildingId, LightQueries, Modifier, SimContext, SimEvent, SimSystem } from '../../core';
import { lightCommands } from './commands';
import { ensureNightWindow, fillWeather, floodOnDay, floodOnEnding, floodOnPhase, offlineLight, quellenTick, scheduleFlood, schlafstaetten, timersTick, weatherOnDay, weatherOnUnlock, zehrTick } from './daemmer';
import { capacityOf, energyTick, ensureModel, forecastFromQuery } from './energy';
import { ensureField, recomputeField, retreatSteps } from './field';
import { makeLightQueries } from './queries';
import { CELLS, createRuntime, ext, markAllDirty, runtimeOf, setExt, weatherDistrict, weatherKind, windowNight } from './runtime';
import type { Runtime } from './runtime';

function onPhase(ctx: SimContext, rt: Runtime, ev: Extract<SimEvent, { type: 'time/phase' }>): void {
  const L = ctx.state.light;
  if (ev.phase === 'nacht') {
    L.nights += 1;
    setExt(ctx, 'inNight', 1);
    setExt(ctx, 'nightDimmed', ext(ctx, 'retreat') > 0 ? 1 : 0);
    if (windowNight(ctx)) ctx.emit({ type: 'light/dunkelstunde', active: true });
  } else if (ext(ctx, 'inNight') === 1) {
    setExt(ctx, 'inNight', 0);
    if (ext(ctx, 'nightDimmed') === 0) ctx.addStat('nightsHeld');
    if (windowNight(ctx)) ctx.emit({ type: 'light/dunkelstunde', active: false });
  }
  floodOnPhase(ctx, rt, ev.phase, ev.day);
  refresh(ctx, rt);                                        // night modes and phase-scoped modifiers
  if (ev.phase === 'daemmerung') {
    const f = forecastFromQuery(ctx);
    ctx.emit({ type: 'light/forecast', ok: f.ok, deficitLd: f.deficitLd });
  }
}

function hasLight(ctx: SimContext, type: BuildingId | undefined): boolean {
  const def = type ? ctx.content.buildings[type] : undefined;
  return !!def && def.levels.some((lv) => lv.light !== undefined);
}

/** Marks everything stale and recomputes at once, so light/changed and light/source leave in the same drain as their cause. */
function refresh(ctx: SimContext, rt: Runtime): void {
  markAllDirty(rt);
  ensureField(ctx);
}

function onEvent(ctx: SimContext, ev: SimEvent): void {
  const rt = runtimeOf(ctx);
  switch (ev.type) {
    case 'building/placed':
      markAllDirty(rt);                                    // usually followed by building/completed; queries refresh lazily until then
      break;
    case 'building/completed': {
      const b = ctx.building(ev.id);
      rt.modelDirty = true;
      if (!b || !hasLight(ctx, b.type)) break;
      rt.from = centerCell(footprintRect(ctx.content.buildings[b.type].size, b.x, b.y, b.rot));
      refresh(ctx, rt);
      break;
    }
    case 'building/upgradeStarted': case 'building/moved': case 'building/paused':
      rt.modelDirty = true;
      if (hasLight(ctx, ctx.building(ev.id)?.type)) refresh(ctx, rt);
      break;
    case 'building/converted':
      rt.modelDirty = true;
      if (hasLight(ctx, ev.from) || hasLight(ctx, ctx.building(ev.id)?.type)) refresh(ctx, rt);
      break;
    case 'building/removed':
      rt.modelDirty = true;
      if (hasLight(ctx, ev.building)) refresh(ctx, rt);
      break;
    case 'district/opened': case 'district/altfeuer':
      refresh(ctx, rt);
      break;
    case 'time/phase':
      onPhase(ctx, rt, ev);
      break;
    case 'time/day':
      floodOnDay(ctx, ev.day);
      weatherOnDay(ctx, ev.day);
      break;
    case 'mods/changed':
      if (ctx.feature('weather')) fillWeather(ctx);        // a longer forecast (Wetterstation) is drawn at once
      refresh(ctx, rt);                                    // the pulse radius is in the field (and explored) before anyone hears of it
      if (rt.pendingPulse) {
        const district = rt.pendingPulse;
        rt.pendingPulse = null;
        ctx.emit({ type: 'light/pulse', district });
      }
      break;
    case 'unlock/feature':
      if (ev.id === 'flood') scheduleFlood(ctx, ctx.day);
      else if (ev.id === 'weather') weatherOnUnlock(ctx);
      else if (ev.id === 'nightModes') refresh(ctx, rt);
      break;
    case 'story/ending':
      ensureNightWindow(ctx);
      floodOnEnding(ctx, rt);
      refresh(ctx, rt);
      break;
    default:
      break;
  }
}

function collectModifiers(ctx: SimContext, out: Modifier[]): void {
  const { state, balance, content } = ctx;
  const L = state.light;
  if (L.pulse && ctx.tick < L.pulse.until) {
    const p = balance.funken.lichtpuls;
    out.push({ stat: 'lightRadius', op: 'add', value: p.radius, district: L.pulse.district });
    out.push({ stat: 'pressure', op: 'mul', value: p.pressureMul - 1, district: L.pulse.district });
  }
  for (const d of Object.keys(L.stimmung) as (keyof typeof L.stimmung)[]) {
    if (L.stimmung[d]?.mode !== 'kerze') continue;
    const k = balance.kerze;
    out.push({ stat: 'lightDraw', op: 'mul', value: k.lightDraw, district: d });
    out.push({ stat: 'saumRate', op: 'mul', value: k.saumMul - 1, district: d });
    out.push({ stat: 'alltagChance', op: 'add', value: k.alltagChance - balance.saumlicht.echoChance, district: d });
    out.push({ stat: 'zuversicht', op: 'add', value: k.zuversicht, district: d });
  }
  const wd = weatherDistrict(ctx);
  const kind = wd && ctx.feature('weather') ? weatherKind(ctx, L.weather.today) : null;
  if (wd && kind) {
    if (kind.solar !== 1) out.push({ stat: 'solarOutput', op: 'mul', value: kind.solar - 1, district: wd });
    if (kind.pressure !== 1) out.push({ stat: 'pressure', op: 'mul', value: kind.pressure - 1, district: wd });
    if (kind.wind !== 1) {
      // CONTRACT-GAP: a modifier cannot be scoped to a generator kind; the wind factor is emitted once per building type that generates wind
      for (const id of Object.keys(content.buildings) as (keyof typeof content.buildings)[]) {
        if (content.buildings[id].levels.some((lv) => lv.generates?.kind === 'wind')) out.push({ stat: 'energyOutput', op: 'mul', value: kind.wind - 1, district: wd, building: id });
      }
    }
  }
  const beds = schlafstaetten(ctx);
  if (beds > 0) out.push({ stat: 'zuversicht', op: 'add', value: Math.min(balance.quelle.schlafstattZMax, beds * balance.quelle.schlafstattZ) });
}

export const lightSystem: SimSystem<LightQueries> = {
  id: 'light',

  queries(ctx) {
    createRuntime(ctx);
    return makeLightQueries(ctx);
  },

  create(ctx) {
    ctx.state.light.battery = 0;
  },

  rebuild(ctx) {
    const { state, derived } = ctx;
    const rt = runtimeOf(ctx);
    // 7.4: the first rebuild runs before the modifier index exists; it must not reveal anything a modifier would have kept dark
    const withMods = derived.mods !== null && derived.mods !== undefined;
    if (state.light.explored) {
      const saved = unpackBits(state.light.explored, CELLS);
      for (let i = 0; i < CELLS; i++) if (saved[i] === 1) derived.light.explored[i] = 1;
    }
    rt.blassMask.fill(0);
    for (const i of state.light.blass) if (i >= 0 && i < CELLS) rt.blassMask[i] = 1;
    ensureNightWindow(ctx);
    recomputeField(ctx, rt, { silent: true, reveal: withMods });
    const E = derived.energy;
    E.capacity = capacityOf(ctx, ensureModel(ctx, rt));
    E.buildingFactor = ext(ctx, 'bfac', 1);
    E.shortage = retreatSteps(ctx, rt) > 0 || E.buildingFactor < 1;
    rt.lastVersion = -1;
  },

  tick(ctx) {
    const rt = runtimeOf(ctx);
    timersTick(ctx, rt);
    ensureField(ctx);
    zehrTick(ctx, rt);
    energyTick(ctx, rt);
    quellenTick(ctx, rt);
    ensureField(ctx);                                      // a Rückzug step or a tended Quelle is in the field before sim-economy reads it
    const L = ctx.derived.light;
    if (L.version !== rt.lastVersion) {
      rt.lastVersion = L.version;
      ctx.maxStat('litCellsMax', L.litCells);
    }
  },

  onEvent,
  commands: lightCommands,
  collectModifiers,

  offline(ctx, info, summary) {
    offlineLight(ctx, runtimeOf(ctx), info, summary);
  },

  beforeSave(ctx) {
    ensureField(ctx);                                      // explored must include what a pending recompute would reveal
    ctx.state.light.explored = packBits(ctx.derived.light.explored);
  },
};
