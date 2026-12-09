// Requirement evaluation (ARCHITECTURE 4.3). Reads state, derived and content only.
import { EPS, TICKS_PER_MINUTE } from '../../core';
import type { ContentDB, Derived, GameState, LandmarkId, Requirement, ResourceId, SpecialistId } from '../../core';

export interface ReqEnv { state: GameState; derived: Derived; content: ContentDB }

export function evalReq(env: ReqEnv, r: Requirement | undefined, local?: { team?: readonly SpecialistId[] }): boolean {
  if (!r) return true;
  const { state, derived, content } = env;
  switch (r.k) {
    case 'chapter': return state.story.chapter >= r.min;
    case 'flag': {
      const v = state.flags[r.id] ?? 0;
      return v >= (r.min ?? 1) && (r.max === undefined || v <= r.max);
    }
    case 'stat': return (state.stats[r.id] ?? 0) >= r.min;
    case 'research': return state.research.done.includes(r.id);
    case 'feature': return state.unlocks.features.includes(r.id);
    case 'building': {
      const level = Math.max(1, r.level ?? 1);
      let n = 0;
      for (const b of state.buildings.list) {
        if (b.type === r.id && b.level >= level && (b.state === 'active' || b.state === 'upgrading')) n++;
      }
      return n >= (r.count ?? 1);
    }
    case 'residents': return state.pop.residents >= r.min;
    case 'res': {
      for (const id of Object.keys(r.bundle) as ResourceId[]) {
        if ((state.res[id] ?? 0) + EPS < (r.bundle[id] ?? 0)) return false;
      }
      return true;
    }
    case 'district': {
      const d = state.districts[r.id];
      return r.state === 'lit' ? d.state === 'open' && d.altfeuer : d.state === 'open';
    }
    case 'node': return state.expeditions.nodes[r.id]?.cleared === true;
    case 'megaproject': {
      const def = content.megaprojects[r.id];
      const need = r.stage ?? def?.stages.length ?? 1;
      return (state.megaprojects.progress[r.id]?.stage ?? 0) >= need;
    }
    case 'landmark': {
      let n = 0;
      for (const id of Object.keys(state.landmarks) as LandmarkId[]) {
        const s = state.landmarks[id];
        if (!s || s.stage < 3) continue;
        if (r.id !== undefined && r.id !== id) continue;
        if (r.district !== undefined && content.landmarks[id]?.district !== r.district) continue;
        n++;
      }
      return n >= (r.count ?? 1);
    }
    case 'lit': {
      const l = derived.light.litByDistrict[r.district];
      return l.total > 0 && l.lit / l.total + EPS >= r.min;
    }
    case 'specialistAt': {
      const at = state.specialists[r.id]?.at;
      return !!at && at.k === 'building' && derived.buildingIndex.get(at.id)?.type === r.building;
    }
    case 'chapterMinutes': return (state.meta.playTicks - state.story.chapterStartTick) / TICKS_PER_MINUTE >= r.min;
    case 'specialist': {
      if (!state.specialists[r.id]) return false;
      return r.inTeam ? !!local?.team && local.team.includes(r.id) : true;
    }
    case 'splitter': return state.story.splitter >= r.min;
    case 'echos': return state.story.echos.length >= r.min;
    case 'rank': return state.rank >= r.min;
    case 'ending': return state.story.ending !== null && (r.id === undefined || state.story.ending === r.id);
    case 'all': return r.of.every((x) => evalReq(env, x, local));
    case 'any': return r.of.some((x) => evalReq(env, x, local));
    case 'not': return !evalReq(env, r.of, local);
    default: return false;
  }
}
