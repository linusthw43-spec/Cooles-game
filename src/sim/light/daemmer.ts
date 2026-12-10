// The Dämmer and its appearances: Quellen (sealing, bedding), Dämmerflut / Sternennacht, Ankerwetter, Lichtpuls and Dunkelstunde timers,
// Zehrlampen and Blassland (ARCHITECTURE 12.2, GAME_DESIGN 6.5, 13).
import { DAY_TICKS, DISTRICTS, PHASE_START, forEachCellInRadius, idx } from '../../core';
import type { OfflineInfo, OfflineSummary, SimContext, WeatherId } from '../../core';
import { capacityOf, ensureModel, forecastFromQuery } from './energy';
import { ensureField, reachOf, targetHolds } from './field';
import { epilogue, ext, floodKind, hasDaemmer, markAllDirty, setExt, weatherDistrict, weatherForecastLength } from './runtime';
import type { Runtime, Src } from './runtime';

// ---- Dämmerquellen

export function quelleNeed(ctx: SimContext, target: 'siegeln' | 'betten'): number {
  const q = ctx.balance.quelle;
  return Math.max(1, Math.round((target === 'siegeln' ? q.sealDays : q.bedDays) * DAY_TICKS));
}

/** Is the tended condition of this Quelle met right now (actual field)? */
export function quelleHolding(ctx: SimContext, q: { id: string; x: number; y: number }): boolean {
  const st = ctx.state.light.quellen[q.id];
  if (!st || st.mode !== 'offen' || !hasDaemmer(ctx)) return false;
  return targetHolds(st.target, ctx.derived.light.level[idx(q.x, q.y)]!);
}

/** Is this source a Hüterlicht of that Quelle (within the guard radius)? */
export function guardsQuelle(ctx: SimContext, s: { cx: number; cy: number }, q: { x: number; y: number }): boolean {
  const gr = ctx.balance.quelle.guardRadius + 0.5;
  const dx = s.cx - q.x - 0.5;
  const dy = s.cy - q.y - 0.5;
  return dx * dx + dy * dy <= gr * gr + 1e-9;
}

function completeQuelle(ctx: SimContext, rt: Runtime, q: { id: string; district: (typeof DISTRICTS)[number] }): void {
  const st = ctx.state.light.quellen[q.id]!;
  const bedded = st.target === 'betten';
  st.mode = bedded ? 'schlafstatt' : 'lichtquell';
  st.progress = quelleNeed(ctx, st.target);
  ctx.addStat('quellenTended.' + q.district);
  ctx.emit({ type: 'quelle/tended', id: q.id, mode: st.mode, first: true });
  ctx.apply(bedded ? ctx.balance.quelle.bedReward : ctx.balance.quelle.reward, 'quelle');
  ctx.invalidateMods();
  markAllDirty(rt);
}

/** Cumulative progress: grows while the condition holds, decays slowly otherwise, never resets. */
export function quellenTick(ctx: SimContext, rt: Runtime): void {
  if (!hasDaemmer(ctx)) return;
  const decay = ctx.balance.quelle.decay;
  for (const q of ctx.derived.world.quellen) {
    const st = ctx.state.light.quellen[q.id];
    if (!st || st.mode !== 'offen') continue;
    const need = quelleNeed(ctx, st.target);
    if (st.progress >= need) {
      completeQuelle(ctx, rt, q);
      continue;
    }
    if (quelleHolding(ctx, q)) {
      const before = st.progress;
      st.progress += 1;
      if (before === 0) rt.fieldDirty = true;            // its lights become Hüterlichter
      if (st.progress >= need) completeQuelle(ctx, rt, q);
    } else if (st.progress > 0) {
      st.progress = Math.max(0, st.progress - decay);
      if (st.progress === 0) rt.fieldDirty = true;
    }
  }
}

export function schlafstaetten(ctx: SimContext): number {
  let n = 0;
  for (const id of Object.keys(ctx.state.light.quellen)) if (ctx.state.light.quellen[id]!.mode === 'schlafstatt') n++;
  return n;
}

// ---- Dämmerflut / Sternennacht

export function floodLead(ctx: SimContext): number {
  return 1 + Math.max(0, Math.round(ctx.stat('floodForecastDays', 0)));
}

function announceFlood(ctx: SimContext): void {
  const f = ctx.state.light.flood;
  if (f.nextDay < 0 || ext(ctx, 'floodAnnounced', -1) === f.nextDay) return;
  if (ctx.day < f.nextDay - floodLead(ctx)) return;
  setExt(ctx, 'floodAnnounced', f.nextDay);
  ctx.emit({ type: 'flood/forecast', day: f.nextDay });
}

/** Draws the next flood day, counted from `from` (day-clock days, so it can neither trigger nor expire offline). */
export function scheduleFlood(ctx: SimContext, from: number): void {
  const f = ctx.state.light.flood;
  if (!ctx.feature('flood') || floodKind(ctx) === 'none') {
    f.nextDay = -1;
    return;
  }
  const [lo, hi] = ctx.balance.floodIntervalDays;
  let factor = 0;
  for (const d of DISTRICTS) if (ctx.state.districts[d].state === 'open') factor = Math.max(factor, ctx.content.districts[d].floodFactor);
  const frequency = Math.max(0.1, ctx.stat('floodFrequency', factor > 0 ? factor : 1));
  const raw = lo + ctx.rng('events').int(Math.max(1, Math.round(hi - lo) + 1));
  f.nextDay = from + Math.max(floodLead(ctx), Math.round(raw / frequency));
  announceFlood(ctx);
}

function startFlood(ctx: SimContext, rt: Runtime): void {
  const f = ctx.state.light.flood;
  f.active = true;
  f.dimmed = false;
  rt.modelDirty = true;                                    // 'flood' phase modifiers now match
  ctx.emit({ type: 'flood/started' });
}

function endFlood(ctx: SimContext, rt: Runtime): void {
  const f = ctx.state.light.flood;
  f.active = false;
  rt.modelDirty = true;
  ctx.emit({ type: 'flood/ended', held: !f.dimmed });
  f.dimmed = false;
  scheduleFlood(ctx, ctx.day);
}

export function floodOnPhase(ctx: SimContext, rt: Runtime, phase: string, day: number): void {
  const f = ctx.state.light.flood;
  if (f.active && phase !== 'nacht') {
    endFlood(ctx, rt);
  } else if (!f.active && phase === 'nacht' && f.nextDay === day && ctx.feature('flood') && floodKind(ctx) !== 'none') {
    startFlood(ctx, rt);
  }
}

export function floodOnDay(ctx: SimContext, day: number): void {
  const f = ctx.state.light.flood;
  if (!ctx.feature('flood') || floodKind(ctx) === 'none') return;
  if (!f.active && (f.nextDay < 0 || day > f.nextDay)) scheduleFlood(ctx, day);
  else announceFlood(ctx);
}

/** An ending may remove the flood entirely; a running one ends quietly. */
export function floodOnEnding(ctx: SimContext, rt: Runtime): void {
  const f = ctx.state.light.flood;
  if (floodKind(ctx) === 'none') {
    if (f.active) {
      f.active = false;
      rt.modelDirty = true;
      ctx.emit({ type: 'flood/ended', held: !f.dimmed });
    }
    f.dimmed = false;
    f.nextDay = -1;
  } else if (ctx.feature('flood') && f.nextDay < 0) {
    scheduleFlood(ctx, ctx.day);
  }
}

// ---- Ankerwetter

function drawWeather(ctx: SimContext): WeatherId {
  const d = weatherDistrict(ctx);
  const kinds = d ? ctx.content.districts[d].weather?.kinds : undefined;
  if (!kinds || kinds.length === 0) return 'wechselhaft';
  return ctx.rng('events').weighted(kinds, (k) => k.weight).id;
}

/** Keeps `1 + forecastDays` entries ahead. Returns true if entries were drawn. */
export function fillWeather(ctx: SimContext): boolean {
  const w = ctx.state.light.weather;
  const need = weatherForecastLength(ctx);
  let drawn = false;
  while (w.next.length < need) {
    w.next.push(drawWeather(ctx));
    drawn = true;
  }
  return drawn;
}

export function weatherOnUnlock(ctx: SimContext): void {
  const w = ctx.state.light.weather;
  w.day = ctx.day;
  fillWeather(ctx);
  ctx.invalidateMods();
  ctx.emit({ type: 'weather/changed', today: w.today, tomorrow: w.next[0] ?? w.today });
}

export function weatherOnDay(ctx: SimContext, day: number): void {
  if (!ctx.feature('weather')) return;
  const L = ctx.state.light;
  const w = L.weather;
  if (w.today === 'sturm') ctx.emit({ type: 'weather/stormEnded', held: !L.stormDimmed });
  L.stormDimmed = false;
  w.today = w.next.shift() ?? drawWeather(ctx);
  w.day = day;
  fillWeather(ctx);
  ctx.invalidateMods();
  ctx.emit({ type: 'weather/changed', today: w.today, tomorrow: w.next[0] ?? w.today });
}

// ---- Lichtpuls and Dunkelstunde timers

export function timersTick(ctx: SimContext, rt: Runtime): void {
  const L = ctx.state.light;
  if (L.pulse && ctx.tick >= L.pulse.until) {
    L.pulse = null;
    ctx.invalidateMods();                                  // mods/changed marks field and model stale
  }
  if (ext(ctx, 'dsActive') === 1 && L.dunkelstunde && ctx.tick >= L.dunkelstunde.until) {
    setExt(ctx, 'dsActive', 0);
    rt.fieldDirty = true;
    ctx.setFlag('dunkelstunde_gehalten', 1);
    ctx.emit({ type: 'light/dunkelstunde', active: false });
  }
}

/** Morgen ending: there is no natural night, only the daily window. A default window stands in until the player schedules one. */
export function ensureNightWindow(ctx: SimContext): void {
  const epi = epilogue(ctx);
  if (!epi || epi.night !== 'window' || ctx.state.time.nightWindow) return;
  // CONTRACT-GAP: with nightWindow null the kernel keeps the natural night, which the Morgen epilogue must not have
  ctx.setNightWindow({ start: PHASE_START.nacht, length: Math.max(1, Math.round((epi.windowSeconds ?? 90) * 4)) });
}

// ---- Zehrlampen

function lampLit(s: Src): boolean {
  return s.type === 'zehrlampe' && (s.mode === 'voll' || s.mode === 'gedimmt');
}

/** Counts lamp-ticks and turns everything a burning Zehrlampe lights into Blassland, for good. */
export function zehrTick(ctx: SimContext, rt: Runtime): void {
  const L = ctx.state.light;
  let lamps = 0;
  let any = false;
  for (const s of rt.sources) {
    if (s.type !== 'zehrlampe') continue;
    any = true;
    if (lampLit(s)) lamps++;
  }
  if (!any) return;
  if (ctx.flag('zehr_gebaut') < 1) ctx.setFlag('zehr_gebaut', 1);
  L.zehrTicks += lamps;
  if (!rt.blassDirty) return;
  rt.blassDirty = false;
  const district = ctx.derived.world.district;
  for (const s of rt.sources) {
    if (!lampLit(s)) continue;
    forEachCellInRadius(s.cx, s.cy, reachOf(s, s.mode === 'gedimmt'), (_x, _y, i) => {
      if (rt.blassMask[i] === 1 || rt.openIdx[district[i]!] !== 1) return;
      rt.blassMask[i] = 1;
      L.blass.push(i);
    });
  }
}

// ---- offline (ARCHITECTURE 17.2)

export function offlineLight(ctx: SimContext, rt: Runtime, info: OfflineInfo, summary: OfflineSummary): void {
  const L = ctx.state.light;
  const T = info.ticks;
  // the kernel has already jumped the tick by T: shift what was still running on leaving
  if (L.pulse && ctx.tick - T < L.pulse.until) L.pulse.until += T;
  if (L.dunkelstunde && ext(ctx, 'dsActive') === 1 && ctx.tick - T < L.dunkelstunde.until) L.dunkelstunde.until += T;

  // Quellen: absence counts if the condition holds now and the forecast on leaving was positive for their Hüterlichter
  if (hasDaemmer(ctx)) {
    const f = forecastFromQuery(ctx);
    for (const q of ctx.derived.world.quellen) {
      const st = L.quellen[q.id];
      if (!st || st.mode !== 'offen' || !quelleHolding(ctx, q)) continue;
      if (f.reached.some((s) => guardsQuelle(ctx, s, q))) continue;
      st.progress = Math.min(quelleNeed(ctx, st.target), st.progress + T);
    }
  }

  // a night is bridged to the minimum battery share; nothing bad happens while away
  if (info.resumedAtNight) {
    const floor = ctx.balance.offline.minBatteryShare * capacityOf(ctx, ensureModel(ctx, ensureField(ctx)));
    if (L.battery < floor) {
      L.battery = floor;
      summary.nightBridged = true;
    }
  }
  rt.fieldDirty = true;
}
