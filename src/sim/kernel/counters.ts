// Kernel counters derived from events (ARCHITECTURE 7.6), so requirements never need a system-specific hook.
import { DISTRICTS } from '../../core';
import type { ContentDB, Derived, GameState, SimEvent } from '../../core';

export function countEvent(state: GameState, derived: Derived, content: ContentDB, ev: SimEvent): void {
  const stats = state.stats;
  const add = (id: string, n = 1): void => {
    stats[id] = (stats[id] ?? 0) + n;
  };
  switch (ev.type) {
    case 'time/day': add('days'); break;
    case 'time/phase': if (ev.phase === 'nacht') add('nights'); break;
    case 'building/completed': {
      if (ev.level <= 1) {
        const b = derived.buildingIndex.get(ev.id);
        add('builtTotal');
        if (b) {
          add('built.' + b.type);
          if (content.buildings[b.type]?.placement === 'water') add('builtOnWater');
        }
      } else {
        add('upgrades');
      }
      break;
    }
    case 'building/removed': add('demolished'); recountRuins(state, derived); break;
    case 'building/moved': recountRuins(state, derived); break;
    case 'rubble/cleared': add('rubbleCleared'); break;
    case 'ruin/salvaged': add('ruinsSalvaged'); recountRuins(state, derived); break;
    case 'ruin/preserved': case 'ruin/released': case 'ruin/occupied': recountRuins(state, derived); break;
    case 'landmark/restored': {
      add('landmarksRestored');
      const d = content.landmarks[ev.id]?.district;
      if (d) add('landmarksRestored.' + d);
      break;
    }
    case 'megaproject/stage': add(content.megaprojects[ev.id]?.kind === 'wunder' ? 'wunderStages' : 'megaStages'); break;
    case 'district/opened': add('districtsOpen'); break;
    case 'district/altfeuer': add('altfeuerLit'); break;
    case 'quelle/tended': {
      let sealed = 0;
      let bedded = 0;
      for (const id of Object.keys(state.light.quellen)) {
        const mode = state.light.quellen[id]!.mode;
        if (mode === 'lichtquell') sealed++;
        else if (mode === 'schlafstatt') bedded++;
      }
      stats.quellenSealed = sealed;
      stats.quellenBedded = bedded;
      stats.quellenTended = sealed + bedded;
      break;
    }
    case 'flood/started': add('floodsSeen'); break;
    case 'flood/ended': if (ev.held) add('floodsHeld'); break;
    case 'weather/changed': if (ev.today === 'sturm') add('stormsSeen'); break;
    case 'weather/stormEnded': if (ev.held) add('stormsHeld'); break;
    case 'pickup/collected': add('pickups.' + ev.kind); break;
    case 'expedition/launched': add('expeditionsLaunched'); break;
    case 'expedition/returned': {
      const exp = state.expeditions.active.find((e) => e.id === ev.id);
      add(exp?.foray ? 'foraysReturned' : 'expeditionsReturned');
      break;
    }
    case 'expedition/eventResolved': {
      add('eventsResolved');
      const opt = content.events.find((e) => e.id === ev.event)?.options.find((o) => o.id === ev.option);
      if (opt?.check) add(ev.success ? 'checksPassed' : 'checksFailed');
      break;
    }
    case 'node/cleared': add('nodesCleared'); break;
    case 'ring/cleared': add('ringsCleared'); break;
    case 'echo/found': add(state.story.echos[ev.index]?.k === 'alltag' ? 'alltagFound' : 'echosFound'); break;
    case 'echo/read': add('echosRead'); break;
    case 'research/completed': add('researchDone'); break;
    case 'trade/done': add('trades'); break;
    case 'edict/changed': add('edictsSet'); break;
    case 'funken/spent': add('funkenSpent', ev.n); break;
    case 'funken/gained': add('funkenEarned', ev.n); break;
    case 'specialist/joined': add('specialistsJoined'); break;
    case 'specialist/faehrte': if (ev.step >= 3) add('faehrtenDone'); break;
    case 'pop/arrived': add('arrived.' + ev.kind, ev.n); break;
    case 'story/flag': if (ev.id === 'nachtgespraeche') stats.nightTalks = ev.v; break;
    default: break;
  }
}

/** ruinsPreserved(.<district>) and ruinsOccupied.<district> are CURRENT counts, recomputed from state.ruins. */
function recountRuins(state: GameState, derived: Derived): void {
  const stats = state.stats;
  const districtOf = new Map<number, string>();
  for (const r of derived.world.ruins) districtOf.set(r.id, r.district);
  let preserved = 0;
  const perDistrict: Record<string, [number, number]> = {};
  for (const key of Object.keys(state.ruins)) {
    const rs = state.ruins[Number(key)]!;
    if (rs.s !== 'preserved') continue;
    preserved++;
    const d = districtOf.get(Number(key));
    if (!d) continue;
    const e = perDistrict[d] ?? (perDistrict[d] = [0, 0]);
    e[0]++;
    if (rs.tenant !== undefined) e[1]++;
  }
  if (preserved > 0 || stats.ruinsPreserved !== undefined) stats.ruinsPreserved = preserved;
  for (const d of DISTRICTS) {
    const e = perDistrict[d];
    if (e || stats['ruinsPreserved.' + d] !== undefined) stats['ruinsPreserved.' + d] = e ? e[0] : 0;
    if (e || stats['ruinsOccupied.' + d] !== undefined) stats['ruinsOccupied.' + d] = e ? e[1] : 0;
  }
}
