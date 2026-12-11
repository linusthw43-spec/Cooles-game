// sim-city: world, construction, reclaiming (ARCHITECTURE 12.1). Owner: module `sim-city`.
// Exports exactly the system object and the world generator; everything else in this directory is internal.
import { DISTRICTS, LANDMARK_IDS, MEGAPROJECT_IDS } from '../../core';
import type { CityQueries, DistrictId, Modifier, SimContext, SimSystem } from '../../core';
import { buildRuntime, defOf, districtOf, districtOfRect, rt } from './rt';
import { buildCommands, placeFixed } from './buildings';
import { applyEffect, districtCommands, onQuelleTended } from './districts';
import { countFinishing, processTimers, recomputeVerbuende, syncCrews } from './jobs';
import { megaCommands, megaSecond } from './mega';
import { onFloodEnded, onPhase, onPulse, onRuinSalvaged, pickupCommands, spawnEchoPickups } from './pickups';
import { makeQueries } from './queries';
import { helperTick, reclaimCommands } from './reclaim';

export { generateWorld } from './world';

/** Sims whose runtime was built by `create` and is still current when the first `rebuild` runs. */
const FRESH = new WeakSet<SimContext>();

/** `level3.<district>`: 1 once the district has at least ten player buildings and every upgradable one is at its last level. */
function noteLevel3(ctx: SimContext, district: DistrictId | null): void {
  if (!district || ctx.statValue('level3.' + district) >= 1) return;
  let count = 0;
  for (const b of ctx.state.buildings.list) {
    const def = defOf(ctx, b);
    if (def.placement === 'fixed' || districtOf(ctx, b) !== district) continue;
    count++;
    if (def.levels.length > 1 && b.level < def.levels.length) return;
  }
  if (count >= 10) ctx.maxStat('level3.' + district, 1);
}

export const citySystem: SimSystem<CityQueries> = {
  id: 'city',
  queries: makeQueries,

  create(ctx) {
    const r = buildRuntime(ctx);
    FRESH.add(ctx);
    const home = ctx.state.districts.laternenviertel;
    home.state = 'open';
    home.altfeuer = true;
    placeFixed(ctx, 'leuchtfeuer', r.siteById.get('leuchtfeuer'));
    placeFixed(ctx, 'unterschlupf', r.siteById.get('unterschlupf'));
    spawnEchoPickups(ctx);
    ctx.emit({ type: 'district/opened', id: 'laternenviertel' });
  },

  rebuild(ctx) {
    if (FRESH.has(ctx)) FRESH.delete(ctx);
    else buildRuntime(ctx);
    recomputeVerbuende(ctx, true);
    syncCrews(ctx);
  },

  tick(ctx) {
    if (rt(ctx).crewsDirty) syncCrews(ctx);
    processTimers(ctx);
    if (ctx.tick % 4 === 0) megaSecond(ctx);
    helperTick(ctx);
  },

  onEvent(ctx, ev) {
    switch (ev.type) {
      case 'effect': applyEffect(ctx, ev.effect); break;
      case 'quelle/tended': onQuelleTended(ctx, ev.id, ev.mode); break;
      case 'time/phase': onPhase(ctx, ev.phase); break;
      case 'flood/ended': onFloodEnded(ctx); break;
      case 'light/pulse': onPulse(ctx, ev.district); break;
      case 'ruin/salvaged': onRuinSalvaged(ctx, ev.ruin); break;
      case 'mods/changed': syncCrews(ctx); break;
      case 'building/completed': case 'building/converted': {
        const b = ctx.building(ev.id);
        if (b) noteLevel3(ctx, districtOf(ctx, b));
        break;
      }
      case 'building/removed': noteLevel3(ctx, districtOfRect(ctx, ev.rect)); break;
      default: break;
    }
  },

  commands: { ...buildCommands, ...reclaimCommands, ...megaCommands, ...pickupCommands, ...districtCommands },

  collectModifiers(ctx, out: Modifier[]) {
    const { state, content } = ctx;
    for (const id of LANDMARK_IDS) {
      const l = state.landmarks[id];
      const def = content.landmarks[id];
      if (l && def && l.stage >= 3 && l.purpose) out.push(...def.purposes[l.purpose].mods);
    }
    for (const v of content.verbuende) if (ctx.derived.city.verbuende.includes(v.id)) out.push(...v.mods);
    for (const id of MEGAPROJECT_IDS) {
      const def = content.megaprojects[id];
      const stage = state.megaprojects.progress[id]?.stage ?? 0;
      if (!def) continue;
      for (let s = 0; s < stage && s < def.stages.length; s++) out.push(...(def.stages[s]!.mods ?? []));
    }
    for (const d of DISTRICTS) {
      const ds = state.districts[d];
      const def = content.districts[d];
      if (!ds || !def || ds.state !== 'open') continue;
      out.push(...def.mods);
      const praegung = ds.praegung ? content.praegungen.find((p) => p.id === ds.praegung) : undefined;
      if (praegung) out.push(...praegung.mods);
    }
  },

  offline(ctx, _info, summary) {
    // nothing to shift: pickups never expire and every work timer is absolute (17.2)
    summary.finishedJobs += countFinishing(ctx);
  },
};
