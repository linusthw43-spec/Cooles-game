// sim-city: the query object (ARCHITECTURE 10). Occupancy, index and crews are kept current by every mutation, so answers are always fresh.
import { DISTRICTS, idx, inMap } from '../../core';
import type { BuildingId, BuildingInst, CityQueries, FixedSite, MegaprojectDef, RuinSite, SimContext } from '../../core';
import { MOVE_SECONDS, OP_CONVERT, OP_MOVE, defOf, extGet, litShare, rt } from './rt';
import { bulkWalk, checkPlacement, convertCheck, refundOf, rushCost, timerRef, upgradeCheck } from './buildings';
import { jobEtas, syncCrews } from './jobs';
import { activeMegaproject, deedOf, mpAvailable, mpDeliverable, mpDone, mpNeed, mpState, partsUsable } from './mega';
import { pickupAt } from './pickups';
import { landmarkSite, landmarkState, reclaimedShare, rubbleAt, salvageCheck, switchCheck } from './reclaim';
import { praegungCheck } from './districts';
import {
  archetypeOf, convertCost, placeCost, preserveCost, preserveSeconds, preserveWissen, ruinYield, salvageSeconds, salvageWissen, stageOf, upgradeCost, workSeconds,
} from './values';

const NO_RUIN: RuinSite = { id: -1, archetype: '', rect: { x: 0, y: 0, w: 0, h: 0 }, height: 0, district: 'laternenviertel', protected: false, note: 0, variant: 0 };
const NO_SITE: FixedSite = { id: '', kind: 'megaproject', rect: { x: 0, y: 0, w: 0, h: 0 }, district: 'laternenviertel' };

export function makeQueries(ctx: SimContext): CityQueries {
  const { state, derived, content } = ctx;

  const buildingAt = (x: number, y: number): BuildingInst | null => {
    if (!inMap(x, y)) return null;
    const v = derived.occupancy[idx(x, y)]!;
    return v >= 0 ? derived.buildingIndex.get(v) ?? null : null;
  };

  const ruinAt = (x: number, y: number): RuinSite | null => {
    if (!inMap(x, y)) return null;
    const v = derived.occupancy[idx(x, y)]!;
    const id = v >= 0 ? derived.buildingIndex.get(v)?.shell : v <= -2 && v > -1_000_000 ? -2 - v : undefined;
    return id !== undefined ? rt(ctx).ruinById.get(id) ?? null : null;
  };

  const totalSeconds = (id: number): number => {
    if (id >= 0) {
      const b = ctx.building(id);
      if (!b) return 0;
      if (b.state === 'constructing') return workSeconds(ctx, b, 'build');
      const op = extGet(ctx, 'op.' + b.id);
      return op === OP_MOVE ? MOVE_SECONDS : workSeconds(ctx, b, op === OP_CONVERT ? 'convert' : 'upgrade');
    }
    const site = rt(ctx).ruinById.get(-1 - id);
    if (!site) return 0;
    if (site.landmark) return stageOf(content.landmarks[site.landmark], landmarkState(ctx, site.landmark).stage)?.seconds ?? 0;
    return state.ruins[site.id]?.s === 'preserving' ? preserveSeconds(ctx, site) : salvageSeconds(ctx, site);
  };

  return {
    canPlace: (building, x, y, rot, movingId) => checkPlacement(ctx, building, x, y, rot, movingId).check,

    buildList: () => {
      const counts = new Map<BuildingId, number>();
      for (const b of state.buildings.list) counts.set(b.type, (counts.get(b.type) ?? 0) + 1);
      return (Object.keys(content.buildings) as BuildingId[]).filter((id) => content.buildings[id].placement !== 'fixed').map((id) => {
        const cost = placeCost(ctx, id);
        return { id, unlocked: ctx.unlocked(id), affordable: ctx.res.has(cost), cost, count: counts.get(id) ?? 0 };
      });
    },

    buildCost: (building) => (content.buildings[building] ? placeCost(ctx, building) : {}),

    upgradeInfo: (id) => {
      const b = ctx.building(id);
      if (!b) return null;
      const def = defOf(ctx, b);
      if (b.level < 1 || b.level >= def.levels.length || (def.placement === 'fixed' && def.id !== 'unterschlupf')) return null;
      return { cost: upgradeCost(ctx, b), seconds: workSeconds(ctx, b, 'upgrade'), allowed: upgradeCheck(ctx, b) };
    },

    convertInfo: (id) => {
      const b = ctx.building(id);
      const to = b ? defOf(ctx, b).convertTo : undefined;
      if (!b || !to || !content.buildings[to]) return null;
      return { to, cost: convertCost(ctx, b), allowed: convertCheck(ctx, b) };
    },

    refund: (id) => {
      const b = ctx.building(id);
      return b ? refundOf(ctx, b) : {};
    },

    timer: (id) => {
      const ref = timerRef(ctx, id);
      if (!ref) return null;
      const remainingSec = Math.max(0, ref.end - ctx.tick) / 4;
      return { remainingSec, totalSec: Math.max(remainingSec, totalSeconds(id)), rushFunken: remainingSec > 0 ? rushCost(ctx, ref.end) : 0 };
    },

    crews: () => {
      syncCrews(ctx);
      return { total: derived.city.crews.total, busy: derived.city.crews.busy };
    },

    jobs: () => {
      const etas = jobEtas(ctx);
      return state.jobs.map((job, n) => {
        const id = job.k === 'building' ? ctx.building(job.id)?.type ?? '' : job.k === 'ruin' ? rt(ctx).ruinById.get(job.ruin)?.archetype ?? '' : job.id;
        return { job, label: { k: job.k, id }, etaSec: etas[n] ?? 0 };
      });
    },

    bulkInfo: (op, building, district) => {
      const walk = bulkWalk(ctx, op, building, district);
      const allowed = !ctx.feature('bulkTools') ? { ok: false as const, reason: 'locked' as const } : walk.affordable > 0 ? { ok: true as const } : walk.first;
      return { count: walk.count, affordable: walk.affordable, cost: walk.cost, costAffordable: walk.costAffordable, seconds: walk.seconds, allowed };
    },

    einzug: (building) => {
      const def = content.buildings[building];
      const out: { ruin: number; rect: RuinSite['rect']; rot: 0 | 1 }[] = [];
      if (!def || def.placement !== 'lot') return out;
      for (const site of derived.world.ruins) {
        const rs = state.ruins[site.id];
        if (!rs || rs.s !== 'preserved' || rs.tenant !== undefined) continue;
        if (site.rect.w === def.size[0] && site.rect.h === def.size[1]) out.push({ ruin: site.id, rect: site.rect, rot: 0 });
        else if (site.rect.w === def.size[1] && site.rect.h === def.size[0]) out.push({ ruin: site.id, rect: site.rect, rot: 1 });
      }
      return out;
    },

    buildingAt,
    ruinAt,

    ruinInfo: (ruin) => {
      const site = rt(ctx).ruinById.get(ruin) ?? NO_RUIN;
      const known = site !== NO_RUIN;
      return {
        site, state: state.ruins[ruin] ?? null,
        yield: known ? ruinYield(ctx, site) : {}, seconds: known ? salvageSeconds(ctx, site) : 0,
        preserve: {
          cost: known ? preserveCost(ctx, site) : {}, seconds: known ? preserveSeconds(ctx, site) : 0, wissen: known ? preserveWissen(ctx, site) : 0,
          aura: archetypeOf(ctx, site)?.preserveAura ?? 'kultur',
        },
        salvageWissen: known ? salvageWissen(ctx, site) : 0, canSalvage: salvageCheck(ctx, ruin), noteKey: 'ruin.note.' + site.note, landmark: site.landmark ?? null,
      };
    },

    landmarkInfo: (id) => {
      const l = landmarkState(ctx, id);
      const site = landmarkSite(ctx, id) ?? NO_RUIN;
      let visible = false;
      for (let y = site.rect.y; y < site.rect.y + site.rect.h && !visible; y++) {
        for (let x = site.rect.x; x < site.rect.x + site.rect.w; x++) if (ctx.q.light.exploredAt(x, y)) { visible = true; break; }
      }
      return {
        state: l, site, next: stageOf(content.landmarks[id], l.stage) ?? null,
        remainingSec: l.timerEnd !== undefined ? Math.max(0, l.timerEnd - ctx.tick) / 4 : 0, canSwitch: switchCheck(ctx, id).ok, visible,
      };
    },

    megaprojectInfo: (id) => {
      const def = content.megaprojects[id] as MegaprojectDef | undefined;
      const site = rt(ctx).siteById.get(id) ?? derived.world.sites.find((s) => s.ref === id) ?? NO_SITE;
      const share = content.balance.wunder.partShare;
      if (!def) return { state: mpState(ctx, id), done: false, available: false, need: {}, deliverable: {}, deed: null, parts: { have: state.megaprojects.parts, usable: 0, sharePerPart: share }, site };
      const done = mpDone(ctx, def);
      return {
        state: mpState(ctx, id), done, available: !done && mpAvailable(ctx, def), need: mpNeed(ctx, def), deliverable: done ? {} : mpDeliverable(ctx, def),
        deed: deedOf(ctx, def), parts: { have: state.megaprojects.parts, usable: partsUsable(ctx, def), sharePerPart: share }, site,
      };
    },

    verbuende: () => content.verbuende.map((def) => ({ def, active: derived.city.verbuende.includes(def.id) })),
    activeMegaproject: () => activeMegaproject(ctx),

    districtInfo: (id) => {
      const ruins = { total: 0, preserved: 0, gone: 0 };
      for (const site of derived.world.ruins) {
        if (site.district !== id || site.landmark !== undefined) continue;
        ruins.total++;
        const s = state.ruins[site.id]?.s;
        if (s === 'preserved') ruins.preserved++;
        else if (s === 'gone') ruins.gone++;
      }
      return {
        state: state.districts[id], litShare: litShare(ctx, id), reclaimedShare: DISTRICTS.includes(id) ? reclaimedShare(ctx, id) : 1,
        praegungen: content.praegungen.filter((p) => p.district === id).map((p) => p.id), canChoosePraegung: praegungCheck(ctx, id), ruins,
      };
    },

    rubbleAt: (x, y) => rubbleAt(ctx, x, y),
    pickupAt: (x, y) => pickupAt(ctx, x, y),

    freeSlots: () => derived.world.sites.filter((s) => {
      if (s.kind !== 'wabenslot' || derived.occupancy[idx(s.rect.x, s.rect.y)] !== -1) return false;
      return !s.unlock || (state.megaprojects.progress[s.unlock.megaproject]?.stage ?? 0) >= s.unlock.stage;
    }),
  };
}
