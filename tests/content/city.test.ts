// Validation suite of content-city (ARCHITECTURE 19): the shipped city half, joined with the fixture's story half where a rule spans both.
import { describe, expect, it } from 'vitest';
import {
  AURA_KINDS, BLUEPRINT_IDS, BUILD_CATEGORIES, BUILDING_IDS, DEPOSIT_KINDS, DIFFICULTY_IDS, DISTRICTS, EDICT_LOOKS, FEATURE_IDS, FUNKEN_GAIN_IDS, GOODS,
  LANDMARK_IDS, MEGAPROJECT_IDS, POOL_IDS, POOL_KINDS, RESEARCH_BRANCHES, RESOURCES, SHARED_FLAGS, SPECIALIST_IDS, STAT_IDS,
} from '../../src/core';
import type { BuildingDef, BuildingId, Bundle, DistrictId, Effect, GoodId, Modifier, Requirement, ResearchDef } from '../../src/core';
import { cityContent } from '../../src/content/city';
import { VERFEINERUNG } from '../../src/content/city/research';
import { MEISTER_KINDS, meisterId, RANK_MAX } from '../../src/content/city/progression';
import { BASE_ACCENTS, RUIN_FAMILIES, ruinArchetypeId } from '../../src/content/city/style';
import { cityStrings } from '../../src/content/strings/de/city';
import { makeTestStoryContent } from '../fixtures';

const c = cityContent;
const buildings = Object.values(c.buildings);
const megaprojects = Object.values(c.megaprojects);
const landmarks = Object.values(c.landmarks);
const districts = Object.values(c.districts);
const researchById = new Map<string, ResearchDef>(c.research.map((r) => [r.id, r]));
const tree = c.research.filter((r) => !r.repeatable);

// ---------------------------------------------------------------------------------------------- collectors
interface Tagged<T> { where: string; v: T }
const mods: Tagged<Modifier>[] = [];
const effects: Tagged<Effect>[] = [];
const reqs: Tagged<Requirement>[] = [];
const addMods = (where: string, list: readonly Modifier[] | undefined): void => { for (const v of list ?? []) mods.push({ where, v }); };
const addEffects = (where: string, list: readonly Effect[] | undefined): void => { for (const v of list ?? []) effects.push({ where, v }); };
const addReq = (where: string, r: Requirement | undefined): void => {
  if (!r) return;
  if (r.k === 'all' || r.k === 'any') { for (const sub of r.of) addReq(where, sub); return; }
  if (r.k === 'not') { addReq(where, r.of); return; }
  reqs.push({ where, v: r });
};

addMods('balance.baseMods', c.balance.baseMods);
addEffects('balance.quelle.reward', c.balance.quelle.reward);
addEffects('balance.quelle.bedReward', c.balance.quelle.bedReward);
for (const b of buildings) {
  addReq('building ' + b.id, b.unlockWhen);
  b.levels.forEach((lv, i) => { addMods('building ' + b.id + ' L' + (i + 1), lv.mods); addMods('building ' + b.id + ' L' + (i + 1), lv.modsEach); });
}
for (const d of districts) addMods('district ' + d.id, d.mods);
for (const l of landmarks) for (const p of ['a', 'b'] as const) { addMods('landmark ' + l.id + '.' + p, l.purposes[p].mods); addEffects('landmark ' + l.id + '.' + p, l.purposes[p].effects); }
for (const v of c.verbuende) addMods('verbund ' + v.id, v.mods);
for (const mp of megaprojects) {
  addReq('mega ' + mp.id, mp.requires);
  mp.stages.forEach((s, i) => { const w = 'mega ' + mp.id + ' stage ' + (i + 1); addReq(w, s.requires); addEffects(w, s.effects); addMods(w, s.mods); });
}
for (const r of c.research) { addReq('research ' + r.id, r.gate); addEffects('research ' + r.id, r.effects); addMods('research ' + r.id, r.mods); }
for (const e of c.edicts) { addReq('edict ' + e.id, e.requires); addMods('edict ' + e.id, e.mods); }
for (const p of c.praegungen) addMods('praegung ' + p.id, p.mods);
c.ranks.forEach((r, i) => { addEffects('rank ' + i, r.effects); addMods('rank ' + i, r.mods); });
for (const a of c.achievements) { addReq('ach ' + a.id, a.req); addEffects('ach ' + a.id, a.reward); }
for (const id of DIFFICULTY_IDS) addMods('difficulty ' + id, c.difficulties[id].mods);

function unique(ids: readonly string[]): string[] {
  const seen = new Set<string>(); const dup: string[] = [];
  for (const id of ids) { if (seen.has(id)) dup.push(id); seen.add(id); }
  return dup;
}
const SNAKE = /^[a-z][a-z0-9_]*$/;
const bundleOk = (b: Bundle | undefined): boolean => Object.entries(b ?? {}).every(([k, n]) => (RESOURCES as readonly string[]).includes(k) && typeof n === 'number' && Number.isFinite(n) && n > 0);

// ---------------------------------------------------------------------------------------------- ids
describe('content-city: ids', () => {
  it('has exactly the entries of the closed unions', () => {
    const exact = (rec: Record<string, { id: string }>, ids: readonly string[], what: string): void => {
      expect(Object.keys(rec).sort(), what).toEqual([...ids].sort());
      for (const id of ids) expect(rec[id]?.id, what + ' ' + id).toBe(id);
    };
    exact(c.resources, RESOURCES, 'resources');
    exact(c.buildings, BUILDING_IDS, 'buildings');
    exact(c.districts, DISTRICTS, 'districts');
    exact(c.landmarks, LANDMARK_IDS, 'landmarks');
    exact(c.megaprojects, MEGAPROJECT_IDS, 'megaprojects');
    expect(Object.keys(c.difficulties).sort()).toEqual([...DIFFICULTY_IDS].sort());
    expect(BUILDING_IDS.length).toBe(61);
    expect(LANDMARK_IDS.length).toBe(21);
  });

  it('ids of the open lists are unique and snake_case', () => {
    const lists: Record<string, string[]> = {
      research: c.research.map((r) => r.id), edicts: c.edicts.map((e) => e.id), praegungen: c.praegungen.map((p) => p.id), verbuende: c.verbuende.map((v) => v.id),
      achievements: c.achievements.map((a) => a.id), accents: c.accents.map((a) => a.id), ruinArchetypes: c.ruinArchetypes.map((a) => a.id),
    };
    for (const [what, ids] of Object.entries(lists)) {
      expect(unique(ids), what).toEqual([]);
      for (const id of ids) expect(SNAKE.test(id), what + ' ' + id).toBe(true);
    }
  });

  it('resource tiers follow the production chain', () => {
    GOODS.forEach((g, i) => { if (i > 0) expect(c.resources[g].tier, g).toBeGreaterThanOrEqual(c.resources[GOODS[i - 1]!].tier); });
    for (const g of GOODS) expect(c.resources[g].storable, g).toBe(true);
    for (const id of ['wissen', 'datenkerne', 'funken'] as const) expect(c.resources[id].storable, id).toBe(false);
  });
});

// ---------------------------------------------------------------------------------------------- references
describe('content-city: references', () => {
  const story = makeTestStoryContent();
  const inList = (list: readonly string[], v: string | undefined): boolean => v === undefined || list.includes(v);
  const STAT_COUNTERS = /^(days|nights|builtTotal|builtOnWater|upgrades|landmarksRestored|megaStages|wunderStages|altfeuerLit|quellenSealed|quellenBedded|quellenTended|floodsHeld|stormsHeld|expeditionsReturned|nodesCleared|ringsCleared|checksPassed|echosRead|alltagFound|researchDone|trades|specialistsJoined|faehrtenDone|ruinsPreserved|residentsMax|zuversichtMax|festtage|litCellsMax|nightsHeld)$/;
  const statOk = (id: string): boolean => {
    if (STAT_COUNTERS.test(id)) return true;
    const dot = id.indexOf('.'); if (dot < 0) return false;
    const head = id.slice(0, dot); const tail = id.slice(dot + 1);
    if (head === 'built') return (BUILDING_IDS as readonly string[]).includes(tail);
    if (head === 'arrived') return (POOL_KINDS as readonly string[]).includes(tail);
    if (head === 'pickups') return SNAKE.test(tail);
    if (['landmarksRestored', 'quellenTended', 'ruinsPreserved', 'ruinsOccupied', 'level3'].includes(head)) return (DISTRICTS as readonly string[]).includes(tail);
    return false;
  };

  it('every modifier names a known stat and a valid scope', () => {
    for (const { where, v } of mods) {
      expect(STAT_IDS.includes(v.stat), where + ' stat ' + v.stat).toBe(true);
      expect(Number.isFinite(v.value), where).toBe(true);
      expect(inList(DISTRICTS, v.district) && inList(BUILDING_IDS, v.building) && inList(BUILD_CATEGORIES, v.category) && inList(RESOURCES, v.resource) && inList(AURA_KINDS, v.aura), where + ' scope').toBe(true);
      expect(v.instance, where).toBeUndefined();
      if (v.op === 'mul') expect(v.value, where + ' mul ' + v.stat).toBeGreaterThan(-1);
    }
  });

  it('factor stats are never raised by `add`: their base is 1, so an add of n multiplies by 1 + n (regression: Tiefenarchiv)', () => {
    // stats the sims read as stat(id, 1) or stat(id, <per-building factor>): every bonus on them is a percentage
    const FACTOR = new Set<string>(['output', 'wissenOutput', 'echoWissen', 'solarOutput', 'energyOutput', 'lightDraw', 'pressure', 'buildingEnergy', 'consumption',
      'zuzugRate', 'buildTime', 'buildCost', 'upgradeCost', 'salvageYield', 'expTravelTime', 'expLoot', 'expSupplyCost', 'tradeVolume', 'serviceCoverage',
      'auraStrength', 'greeneryGrowth', 'funkenGain', 'specialistXp', 'injuryTime', 'workersNeeded', 'floodFrequency', 'floodPressure', 'preserveCost']);
    for (const { where, v } of mods) expect(v.op === 'add' && FACTOR.has(v.stat), where + ' adds to factor stat ' + v.stat).toBe(false);
  });

  it('Sparflamme removes the whole Strahlend bonus, even with Spektralfilter researched', () => {
    const value = (list: Modifier[]): number => {
      const add = list.filter((m) => m.stat === 'radiantBonus' && m.op === 'add').reduce((n, m) => n + m.value, 0);
      return list.filter((m) => m.stat === 'radiantBonus' && m.op === 'min').reduce((n, m) => Math.min(n, m.value), add);
    };
    const spar = c.edicts.find((e) => e.id === 'sparflamme')!.mods;
    const li4 = researchById.get('li4')!.mods;
    expect(c.balance.lightEfficiency[3]! + value([...spar])).toBeCloseTo(1);
    expect(c.balance.lightEfficiency[3]! + value([...li4, ...spar])).toBeCloseTo(1);
    expect(c.balance.lightEfficiency[3]! + value([...li4])).toBeCloseTo(1.2);
  });

  it('every requirement resolves', () => {
    for (const { where, v } of reqs) {
      switch (v.k) {
        case 'research': expect(researchById.has(v.id), where + ' research ' + v.id).toBe(true); break;
        case 'feature': expect(FEATURE_IDS.includes(v.id), where).toBe(true); break;
        case 'building': expect(c.buildings[v.id], where).toBeDefined(); expect(v.level ?? 1, where).toBeLessThanOrEqual(c.buildings[v.id].levels.length); break;
        case 'district': expect(c.districts[v.id], where).toBeDefined(); break;
        case 'megaproject': expect(c.megaprojects[v.id], where).toBeDefined(); expect(v.stage ?? 1, where).toBeLessThanOrEqual(c.megaprojects[v.id].stages.length); break;
        case 'landmark': expect(inList(LANDMARK_IDS, v.id) && inList(DISTRICTS, v.district), where).toBe(true); expect(v.count ?? 1, where).toBeLessThanOrEqual(v.district ? 3 : 21); break;
        case 'lit': expect(c.districts[v.district], where).toBeDefined(); expect(v.min > 0 && v.min <= 1, where).toBe(true); break;
        case 'specialistAt': expect(SPECIALIST_IDS.includes(v.id) && c.buildings[v.building] !== undefined, where).toBe(true); break;
        case 'specialist': expect(SPECIALIST_IDS.includes(v.id), where).toBe(true); break;
        case 'node': expect(/^n[1-7]_[a-z0-9_]+$/.test(v.id), where + ' node ' + v.id).toBe(true); break;
        case 'flag': expect((SHARED_FLAGS as readonly string[]).includes(v.id) || SPECIALIST_IDS.some((s) => v.id === 'faehrte_' + s), where + ' flag ' + v.id).toBe(true); break;
        case 'stat': expect(statOk(v.id), where + ' stat ' + v.id).toBe(true); break;
        case 'chapter': expect(v.min >= 0 && v.min <= 7, where).toBe(true); break;
        case 'rank': expect(v.min <= RANK_MAX, where).toBe(true); break;
        case 'res': expect(bundleOk(v.bundle), where).toBe(true); break;
        default: break;
      }
    }
  });

  it('every effect resolves, and no res effect grants Funken', () => {
    for (const { where, v } of effects) {
      switch (v.k) {
        case 'res': expect(bundleOk(v.bundle), where).toBe(true); expect(v.bundle.funken, where + ' funken').toBeUndefined(); break;
        case 'unlockBuilding': expect(c.buildings[v.id], where).toBeDefined(); expect(c.buildings[v.id].placement, where + ' unlocks a fixed building').not.toBe('fixed'); break;
        case 'unlockFeature': expect(FEATURE_IDS.includes(v.id), where).toBe(true); break;
        case 'blueprint': expect(BLUEPRINT_IDS.includes(v.id), where).toBe(true); break;
        case 'pool': expect(POOL_IDS.includes(v.id), where).toBe(true); break;
        case 'beaconLevel': expect(v.level >= 2 && v.level <= c.buildings.leuchtfeuer.levels.length, where).toBe(true); break;
        case 'placeFixed': expect(c.buildings[v.building]?.placement, where).toBe('fixed'); expect(/^(bahnstation_[a-z]+|kranzempfaenger)$/.test(v.site), where).toBe(true); break;
        case 'igniteAltfeuer': case 'openDistrict': case 'sightDistrict': expect(c.districts[v.id], where).toBeDefined(); break;
        case 'specialist': expect(SPECIALIST_IDS.includes(v.id), where).toBe(true); break;
        default: break;
      }
    }
  });

  it('the unlock split of table 5.2a holds: city never unlocks what the story owns', () => {
    const storyBuildings: BuildingId[] = ['hausboot', 'labor', 'zehrlampe', 'schwellenhaus', 'garten_der_namen', 'fundsockel'];
    const cityFeatures = ['nightModes', 'pressureOverlay', 'sealing', 'gradients', 'rings', 'stars', 'praegung'];   // praegung and stars: K3 megaproject (5.2a)
    const unlockedFeatures: string[] = [];
    for (const { where, v } of effects) {
      if (v.k === 'unlockBuilding') expect(storyBuildings.includes(v.id), where + ' ' + v.id).toBe(false);
      if (v.k === 'unlockFeature') unlockedFeatures.push(v.id);
    }
    expect(unlockedFeatures.sort()).toEqual(cityFeatures.sort());
    for (const id of storyBuildings) { expect(c.buildings[id].startUnlocked ?? false, id).toBe(false); expect(c.buildings[id].unlockWhen, id).toBeUndefined(); }
  });

  it('every player-placed building can be unlocked by the city half or by the story', () => {
    const storyBuildings = new Set<string>(['hausboot', 'labor', 'zehrlampe', 'schwellenhaus', 'garten_der_namen', 'fundsockel']);
    const unlocked = new Set<string>();
    for (const { v } of effects) if (v.k === 'unlockBuilding') unlocked.add(v.id);
    for (const b of buildings) {
      if (b.placement === 'fixed') { expect(b.startUnlocked ?? false, b.id).toBe(false); continue; }
      const ways = (b.startUnlocked ? 1 : 0) + (b.unlockWhen ? 1 : 0) + (unlocked.has(b.id) ? 1 : 0) + (storyBuildings.has(b.id) ? 1 : 0);
      expect(ways, b.id + ' has no unlock').toBeGreaterThanOrEqual(1);
    }
    for (const b of buildings) if (b.convertTo) { expect(c.buildings[b.convertTo], b.id).toBeDefined(); expect(c.buildings[b.convertTo].size, b.id).toEqual(b.size); }
  });

  it('buildings are well-formed', () => {
    for (const b of buildings) {
      expect(BUILD_CATEGORIES.includes(b.category), b.id).toBe(true);
      const maxLevels = b.id === 'leuchtfeuer' || b.id === 'wunder' ? 5 : 3;
      expect(b.levels.length >= 1 && b.levels.length <= maxLevels, b.id + ' levels').toBe(true);
      expect(b.visual.height.length, b.id + ' heights').toBe(b.levels.length);
      expect(b.size[0] >= 1 && b.size[1] >= 1, b.id).toBe(true);
      if (b.placement === 'deposit') expect(DEPOSIT_KINDS.includes(b.depositKind!), b.id).toBe(true);
      for (const d of [...(b.districts ?? []), ...(b.forbiddenDistricts ?? [])]) expect(c.districts[d], b.id).toBeDefined();
      for (const lv of b.levels) {
        expect(bundleOk(lv.cost) && bundleOk(lv.produces) && bundleOk(lv.consumes) && bundleOk(lv.storage) && bundleOk(lv.generates?.fuel), b.id + ' bundles').toBe(true);
        expect(lv.cost.datenkerne ?? 0, b.id).toBe(0); expect(lv.cost.funken ?? 0, b.id).toBe(0); expect(lv.cost.wissen ?? 0, b.id).toBe(0);
        expect(lv.produces?.funken, b.id).toBeUndefined(); expect(lv.produces?.datenkerne, b.id).toBeUndefined();
        expect(lv.workers >= 0 && lv.energy >= 0 && lv.buildSeconds >= 0, b.id).toBe(true);
        if (lv.workers > 0) expect(b.jobClass, b.id + ' has workers but no job class').not.toBe('none');
        if (lv.light) expect(lv.light.core <= lv.light.bright && lv.light.bright <= lv.light.dim, b.id + ' light radii').toBe(true);
        for (const a of lv.aura ?? []) expect(AURA_KINDS.includes(a.kind) && a.radius > 0, b.id).toBe(true);
      }
    }
    expect(c.balance.levelGates.level2).toBe('ha2'); expect(c.balance.levelGates.level3).toBe('ha7');
  });

  it('districts, landmarks and megaprojects point at each other consistently', () => {
    const seenLandmarks: string[] = []; const seenMega: string[] = [];
    const archetypes = new Set(c.ruinArchetypes.map((a) => a.id));
    districts.forEach((d, i) => {
      expect(d.chapter, d.id).toBe(i + 1);
      expect(c.megaprojects[d.megaproject]?.district, d.id).toBe(d.id);
      expect(c.megaprojects[d.megaproject]?.kind, d.id).toBe('chapter');
      seenMega.push(d.megaproject);
      for (const l of d.landmarks) { expect(c.landmarks[l]?.district, l).toBe(d.id); seenLandmarks.push(l); }
      const inRect = (x: number, y: number): boolean => x >= d.rect.x && y >= d.rect.y && x + 3 <= d.rect.x + d.rect.w && y + 3 <= d.rect.y + d.rect.h;
      expect(inRect(d.altfeuer.site.x, d.altfeuer.site.y), d.id + ' altfeuer inside rect').toBe(true);
      expect(d.rect.x >= 0 && d.rect.y >= 0 && d.rect.x + d.rect.w <= 128 && d.rect.y + d.rect.h <= 128, d.id + ' rect on map').toBe(true);
      const weights = Object.entries(d.ruinWeights);
      expect(weights.length, d.id).toBeGreaterThan(0);
      for (const [id, w] of weights) { expect(archetypes.has(id), d.id + ' archetype ' + id).toBe(true); expect(w, d.id).toBeGreaterThan(0); }
      for (const k of Object.keys(d.counts.special)) expect((DEPOSIT_KINDS as readonly string[]).includes(k), d.id).toBe(true);
      for (const w of d.weather?.kinds ?? []) expect(w.weight, d.id).toBeGreaterThan(0);
    });
    for (let i = 0; i < districts.length; i++) for (let j = i + 1; j < districts.length; j++) {
      const a = districts[i]!.rect; const b = districts[j]!.rect;
      expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h, districts[i]!.id + ' overlaps ' + districts[j]!.id).toBe(false);
    }
    expect(unique(districts.map((d) => String(d.altfeuer.nr)))).toEqual([]);
    expect(seenLandmarks.sort()).toEqual([...LANDMARK_IDS].sort());
    expect(seenMega.sort()).toEqual(megaprojects.filter((m) => m.kind === 'chapter').map((m) => m.id).sort());
    expect(districts.reduce((n, d) => n + d.counts.quellen, 0)).toBeGreaterThan(0);
    for (const family of RUIN_FAMILIES) for (let ch = 1; ch <= 7; ch++) expect(archetypes.has(ruinArchetypeId(family, ch)), family + ' K' + ch).toBe(true);
    for (const a of c.ruinArchetypes) { expect(a.sizes.length, a.id).toBeGreaterThan(0); expect(bundleOk(a.salvage) && a.seconds > 0 && a.height[0] <= a.height[1], a.id).toBe(true); }
  });

  it('landmarks have three paid stages and two different purposes; Verbünde name real parts', () => {
    for (const l of landmarks) {
      expect(l.stages.length, l.id).toBe(3);
      for (const s of l.stages) { expect(bundleOk(s.cost) && Object.keys(s.cost).length > 0 && s.seconds > 0, l.id).toBe(true); expect(s.cost.datenkerne ?? 0, l.id).toBe(0); }
      for (const p of ['a', 'b'] as const) expect(l.purposes[p].mods.length + (l.purposes[p].aura ? 1 : 0) + (l.purposes[p].effects?.length ?? 0), l.id + '.' + p + ' is empty').toBeGreaterThan(0);
      expect(JSON.stringify(l.purposes.a), l.id).not.toBe(JSON.stringify(l.purposes.b));
    }
    expect(landmarks.length * 2).toBe(42);
    for (const v of c.verbuende) {
      expect(v.parts.length, v.id).toBeGreaterThanOrEqual(2); expect(v.mods.length, v.id).toBeGreaterThan(0);
      for (const p of v.parts) expect(c.landmarks[p.landmark], v.id).toBeDefined();
      expect(unique(v.parts.map((p) => p.landmark)), v.id).toEqual([]);
    }
  });

  it('megaprojects: no stage costs Datenkerne, chapter projects ignite their Altfeuer, Wunder are gated', () => {
    for (const mp of megaprojects) {
      expect(mp.stages.length, mp.id).toBeGreaterThanOrEqual(3);
      for (const s of mp.stages) {
        expect(bundleOk(s.cost) && Object.keys(s.cost).length > 0, mp.id).toBe(true);
        expect(s.cost.datenkerne ?? 0, mp.id).toBe(0); expect(s.cost.funken ?? 0, mp.id).toBe(0); expect(s.cost.wissen ?? 0, mp.id).toBe(0);
      }
      if (mp.kind === 'wunder') {
        expect(mp.stages.length, mp.id).toBe(5);
        expect(JSON.stringify(mp.requires), mp.id).toContain('"wunder"');
        expect(mp.stages[0]!.cost, mp.id).toEqual({ legierung: 1800, photonik: 600, kernzellen: 50, bauteile: 2500, lichtglas: 1080 });
        for (let i = 1; i < 5; i++) for (const g of Object.keys(mp.stages[0]!.cost) as GoodId[]) expect(mp.stages[i]!.cost[g]! / mp.stages[i - 1]!.cost[g]!, mp.id).toBeCloseTo(1.5, 1);
      } else if (mp.chapter >= 2) {
        expect(mp.stages[0]!.effects.some((fx) => fx.k === 'igniteAltfeuer' && fx.id === mp.district), mp.id + ' stage 1 ignites').toBe(true);
      }
    }
    expect(megaprojects.filter((m) => m.kind === 'wunder').length).toBe(6);
    expect(megaprojects.filter((m) => m.kind === 'chapter').map((m) => m.chapter)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    const levels = effects.filter((e) => e.v.k === 'beaconLevel').map((e) => (e.v.k === 'beaconLevel' ? e.v.level : 0)).sort();
    expect(levels).toEqual([2, 3, 4, 5]);
  });

  it('joins with the story half: fixture references resolve in the shipped city content', () => {
    const fx: Effect[] = [
      ...story.chapters.flatMap((ch) => [...ch.onStart, ...ch.onComplete]), ...story.nodes.flatMap((n) => n.rewards),
      ...story.tutorial.flatMap((t) => t.effects ?? []), ...story.legacyPerks.flatMap((p) => p.effects),
    ];
    for (const e of fx) {
      if (e.k === 'unlockBuilding') expect(c.buildings[e.id], e.id).toBeDefined();
      if (e.k === 'openDistrict' || e.k === 'igniteAltfeuer') expect(c.districts[e.id], e.id).toBeDefined();
    }
    for (const pool of Object.values(story.pools)) if (pool.needs) expect(c.buildings[pool.needs.building]?.levels.some((lv) => lv.housing), pool.id).toBe(true);
    const named = new Set(c.research.map((r) => r.blueprint).filter((b): b is NonNullable<typeof b> => b !== undefined));
    for (const node of story.nodes) for (const e of node.rewards) if (e.k === 'blueprint' && !e.id.startsWith('bp_zier')) expect(named.has(e.id) || ['bp_hausboot', 'bp_labor', 'bp_zehrlampe'].includes(e.id), e.id).toBe(true);
    expect(story.chapters.length).toBe(c.balance.chapterTargetMinutes.length);
  });
});

// ---------------------------------------------------------------------------------------------- research
describe('content-city: research', () => {
  it('has 53 nodes in 7 tiers with the authored Wissen sums', () => {
    expect(tree.length).toBe(53);
    const sums = [0, 0, 0, 0, 0, 0, 0];
    for (const r of tree) { expect(r.tier >= 1 && r.tier <= 7, r.id).toBe(true); sums[r.tier - 1]! += r.cost; }
    expect(sums).toEqual([240, 900, 2800, 6000, 11000, 14000, 16500]);
    const counts: Record<string, number> = {};
    for (const r of tree) counts[r.branch] = (counts[r.branch] ?? 0) + 1;
    expect(counts).toEqual({ licht: 8, energie: 9, leben: 12, handwerk: 11, erkundung: 6, erinnerung: 7 });
    for (const r of c.research) expect(RESEARCH_BRANCHES.includes(r.branch) && r.cost > 0 && Number.isInteger(r.cost), r.id).toBe(true);
  });

  it('Datenkerne total 35, 13 of them on story nodes; li3 never costs one', () => {
    const total = tree.reduce((n, r) => n + (r.datenkerne ?? 0), 0);
    const story = tree.filter((r) => r.story).reduce((n, r) => n + (r.datenkerne ?? 0), 0);
    expect(total).toBe(35); expect(story).toBe(13);
    expect(researchById.get('li3')?.datenkerne ?? 0).toBe(0);
    expect(tree.filter((r) => r.story).map((r) => r.id).sort()).toEqual(['en6', 'en9', 'ha1', 'ha10', 'ha2', 'ha3', 'ha4', 'ha6', 'le12', 'le2', 'li2', 'li3'].sort());
  });

  it('the graph is acyclic, every prerequisite exists and lies in the same or an earlier tier', () => {
    const state = new Map<string, 0 | 1 | 2>();
    const visit = (id: string): boolean => {
      if (state.get(id) === 2) return true;
      if (state.get(id) === 1) return false;
      state.set(id, 1);
      for (const dep of researchById.get(id)?.requires ?? []) if (!visit(dep)) return false;
      state.set(id, 2); return true;
    };
    for (const r of c.research) {
      for (const dep of r.requires ?? []) {
        const d = researchById.get(dep);
        expect(d, r.id + ' requires ' + dep).toBeDefined();
        expect(d!.tier, r.id + ' requires a later tier').toBeLessThanOrEqual(r.tier);
        expect(d!.repeatable, r.id).toBeUndefined();
      }
      expect(visit(r.id), r.id + ' is in a cycle').toBe(true);
    }
  });

  it('every node is reachable: gates only ask for chapter or Splitter, blueprints exist and are used once', () => {
    for (const r of c.research) {
      const gates: Requirement[] = !r.gate ? [] : r.gate.k === 'all' ? r.gate.of : [r.gate];
      for (const g of gates) {
        expect(g.k === 'chapter' || g.k === 'splitter', r.id + ' gate ' + g.k).toBe(true);
        if (g.k === 'chapter') expect(g.min, r.id).toBeLessThanOrEqual(r.tier);
        if (g.k === 'splitter') { expect(r.branch, r.id).toBe('erinnerung'); expect(g.min, r.id).toBeLessThanOrEqual(7); }
      }
      if (r.blueprint) expect(BLUEPRINT_IDS.includes(r.blueprint), r.id).toBe(true);
      if (r.story) expect(r.branch, r.id + ': story nodes are never Splitter-gated').not.toBe('erinnerung');
    }
    expect(unique(tree.map((r) => r.blueprint).filter((b): b is NonNullable<typeof b> => b !== undefined))).toEqual([]);
    expect(unique(c.research.map((r) => r.branch + ':' + r.pos.join(',')))).toEqual([]);
    for (const r of tree) expect(r.pos[0], r.id + ' column').toBe(r.tier);
    expect(effects.filter((e) => e.v.k === 'maxLevel').map((e) => e.where).sort()).toEqual(['research ha2', 'research ha7']);
  });

  it('Verfeinerungen are repeatable, open after the tree and never unlock anything', () => {
    const vf = c.research.filter((r) => r.repeatable);
    expect(vf.length).toBe(6);
    for (const r of vf) {
      expect(r.id.startsWith('vf_'), r.id).toBe(true);
      expect(r.repeatable!.costMul, r.id).toBe(VERFEINERUNG.costMul);
      expect(r.repeatable!.costMul > 1 && r.repeatable!.dkEvery >= 1, r.id).toBe(true);
      expect(r.effects, r.id).toEqual([]); expect(r.mods.length, r.id).toBe(1);
      expect(r.tier, r.id).toBe(7);
    }
  });

  it('the Wissen budget fits: story nodes within 35 % and whole tiers within 95 % of what a chapter yields', () => {
    const wissen = [305, 1040, 3030, 6380, 12060, 15980, 18460];   // model income per chapter (GAME_DESIGN 12.3)
    for (let t = 1; t <= 7; t++) {
      const all = tree.filter((r) => r.tier === t);
      expect(all.reduce((n, r) => n + r.cost, 0), 'tier ' + t).toBeLessThanOrEqual(0.95 * wissen[t - 1]!);
      expect(all.filter((r) => r.story).reduce((n, r) => n + r.cost, 0), 'story tier ' + t).toBeLessThanOrEqual(0.35 * wissen[t - 1]!);
    }
  });
});

// ---------------------------------------------------------------------------------------------- economy invariants
describe('content-city: economy invariants', () => {
  const STORY_UNLOCK: Partial<Record<BuildingId, number>> = { hausboot: 2, labor: 3, zehrlampe: 4, schwellenhaus: 7, garten_der_namen: 2, fundsockel: 1 };
  const rankChapter = (rank: number): number => (rank <= 2 ? 0 : rank <= 7 ? 1 : rank <= 11 ? 2 : rank <= 14 ? 3 : rank <= 18 ? 4 : rank <= 22 ? 5 : rank <= 26 ? 6 : 7);
  const reqChapter = (r: Requirement | undefined): number => {
    if (!r) return 0;
    if (r.k === 'chapter') return r.min;
    if (r.k === 'all') return Math.max(...r.of.map(reqChapter));
    if (r.k === 'any') return Math.min(...r.of.map(reqChapter));
    if (r.k === 'echos' || r.k === 'landmark') return 1;
    if (r.k === 'research') return researchById.get(r.id)?.tier ?? 7;
    if (r.k === 'megaproject') return c.megaprojects[r.id].chapter;
    return 0;
  };
  const unlockChapter = new Map<BuildingId, number>();
  const note = (id: BuildingId, ch: number): void => { unlockChapter.set(id, Math.min(unlockChapter.get(id) ?? 99, ch)); };
  for (const b of buildings) {
    if (b.startUnlocked) note(b.id, 0);
    if (b.unlockWhen) note(b.id, reqChapter(b.unlockWhen));
    if (STORY_UNLOCK[b.id] !== undefined) note(b.id, STORY_UNLOCK[b.id]!);
  }
  for (const r of c.research) for (const fx of r.effects) if (fx.k === 'unlockBuilding') note(fx.id, r.tier);
  for (const mp of megaprojects) for (const s of mp.stages) for (const fx of s.effects) if (fx.k === 'unlockBuilding') note(fx.id, mp.chapter);
  c.ranks.forEach((r, rank) => { for (const fx of r.effects) if (fx.k === 'unlockBuilding') note(fx.id, rankChapter(rank)); });
  const firstChapter = (b: BuildingDef): number => {
    const district = Math.min(...(b.districts ?? DISTRICTS).filter((d: DistrictId) => !(b.forbiddenDistricts ?? []).includes(d)).map((d) => c.districts[d].chapter));
    return Math.max(unlockChapter.get(b.id) ?? 0, district);
  };

  /** Storage a player has reached by a chapter: the Unterschlupf and a modest number of depots, both at the level the chapter allows. */
  const DEPOTS = [1, 2, 3, 4, 5, 6, 8, 8];
  const capAt = (chapter: number, good: GoodId): number => {
    const level = chapter >= 4 ? 3 : chapter >= 2 ? 2 : 1;
    const home = c.buildings.unterschlupf.levels[level - 1]!.storage?.[good] ?? 0;
    const depot = c.buildings.depot.levels[level - 1]!.storage?.[good] ?? 0;
    return home + DEPOTS[chapter]! * depot;
  };
  const checkCost = (what: string, cost: Bundle, chapter: number): void => {
    for (const g of GOODS) {
      const n = cost[g] ?? 0;
      if (n > 0) expect(n, what + ': ' + n + ' ' + g + ' in chapter ' + chapter + ' (cap ' + capAt(chapter, g) + ')').toBeLessThanOrEqual(0.8 * capAt(chapter, g));
    }
  };

  it('no price exceeds 80 % of the storage reachable when it unlocks', () => {
    for (const b of buildings) {
      if (b.placement === 'fixed') continue;
      const base = firstChapter(b);
      b.levels.forEach((lv, i) => checkCost('building ' + b.id + ' L' + (i + 1), lv.cost, Math.max(base, i === 0 ? 0 : i === 1 ? 2 : 4)));
    }
    for (const l of landmarks) l.stages.forEach((s, i) => checkCost('landmark ' + l.id + ' stage ' + (i + 1), s.cost, c.districts[l.district].chapter));
    // the dearest ruin a district can hold, preserved instead of salvaged (cost share in Bauteile of its salvage value)
    for (const d of districts) for (const id of Object.keys(d.ruinWeights)) {
      const a = c.ruinArchetypes.find((x) => x.id === id)!;
      const se = GOODS.reduce((n, g) => n + (a.salvage[g] ?? 0) * c.balance.se[g], 0);
      const area0 = a.sizes[0]![0] * a.sizes[0]![1];
      const worst = Math.max(...a.sizes.map((s) => s[0] * s[1])) / area0 * 1.2;
      checkCost('preserve ' + id + ' in ' + d.id, { bauteile: Math.ceil(se * worst * c.balance.preserve.costShare / c.balance.se.bauteile) }, d.chapter);
    }
  });

  it('bootstrapping: no producer needs its own good or a later one to be built, and the start needs only Schrott', () => {
    const tier = (g: GoodId): number => GOODS.indexOf(g);
    for (const g of GOODS) {
      const producers = buildings.filter((b) => b.placement !== 'fixed' && (b.levels[0]!.produces?.[g] ?? 0) > 0);
      expect(producers.length, 'nobody produces ' + g).toBeGreaterThan(0);
      const earliest = producers.filter((b) => firstChapter(b) === Math.min(...producers.map(firstChapter)));
      const ok = earliest.some((b) => (Object.keys(b.levels[0]!.cost) as GoodId[]).every((k) => tier(k) < tier(g) || (k === 'schrott' && g === 'schrott'))
        && (Object.keys(b.levels[0]!.consumes ?? {}) as GoodId[]).every((k) => tier(k) < tier(g) || c.resources[k].tier < c.resources[g].tier));
      expect(ok, 'first producer of ' + g + ' cannot be bootstrapped').toBe(true);
    }
    for (const b of buildings.filter((x) => x.startUnlocked)) {
      const cost = b.levels[0]!.cost;
      expect(Object.keys(cost).every((k) => k === 'schrott'), b.id + ' start cost').toBe(true);
      expect(cost.schrott ?? 0, b.id).toBeLessThanOrEqual(150);
    }
    // a chain never feeds on itself
    for (const b of buildings) for (const lv of b.levels) for (const g of Object.keys(lv.produces ?? {})) expect(lv.consumes?.[g as GoodId], b.id + ' consumes its own product').toBeUndefined();
    // the soft-lock rule covers the one good everything starts from
    expect(c.balance.softlock.schrottPerMin).toBeGreaterThan(0);
    expect(c.buildings.bergungshof.startUnlocked).toBe(true);
  });

  it('upgrades give more than they take: output, storage, housing and light never shrink with the level', () => {
    for (const b of buildings) for (let i = 1; i < b.levels.length; i++) {
      const a = b.levels[i - 1]!; const z = b.levels[i]!;
      for (const g of Object.keys(a.produces ?? {}) as GoodId[]) expect(z.produces?.[g] ?? 0, b.id + ' L' + (i + 1) + ' ' + g).toBeGreaterThan(a.produces![g]!);
      for (const g of Object.keys(a.storage ?? {}) as GoodId[]) expect(z.storage?.[g] ?? 0, b.id + ' L' + (i + 1)).toBeGreaterThan(a.storage![g]!);
      if (a.housing) expect(z.housing!.capacity, b.id).toBeGreaterThan(a.housing.capacity);
      if (a.generates) expect(z.generates!.e, b.id).toBeGreaterThan(a.generates.e);
      if (a.battery) expect(z.battery!, b.id).toBeGreaterThan(a.battery);
      if (a.light) expect(z.light!.dim, b.id).toBeGreaterThanOrEqual(a.light.dim);
    }
  });

  it('trading in a circle always loses: the worst-case ratio stays above 1', () => {
    const t = c.balance.trade;
    expect(t.minRatio).toBeGreaterThanOrEqual(1.25); expect(t.minOfferRatio).toBeGreaterThanOrEqual(1.1);
    expect(t.ratio).toBeGreaterThanOrEqual(t.minRatio); expect(t.offerRatio).toBeGreaterThanOrEqual(t.minOfferRatio);
    let worst = t.ratio;
    for (const { where, v } of mods) if (v.stat === 'tradeRatio') {
      expect(v.op, where + ': trade ratios do not stack').toBe('min');
      expect(v.value, where).toBeGreaterThanOrEqual(t.minRatio);
      worst = Math.min(worst, v.value);
    }
    expect(Math.max(worst, t.minRatio)).toBeGreaterThan(1);
    expect(Math.min(worst, t.offerRatio, t.minOfferRatio)).toBeGreaterThan(1);
    for (const g of GOODS) expect(c.balance.se[g], g).toBeGreaterThan(0);
  });

  it('balance tables are complete and inside their hard limits', () => {
    const b = c.balance;
    expect(b.lightEfficiency).toEqual([0, 0.7, 1, 1.15]);
    for (const id of FUNKEN_GAIN_IDS) expect(b.funken.gains[id], id).toBeGreaterThan(0);
    expect(Object.keys(b.funken.gains).sort()).toEqual([...FUNKEN_GAIN_IDS].sort());
    for (const k of DEPOSIT_KINDS) { expect(b.depositBonus[k], k).toBeDefined(); for (const id of b.depositBonus[k].buildings) expect(c.buildings[id], k).toBeDefined(); }
    for (const a of b.adjacency) { for (const id of [...a.buildings, ...a.neighbours]) expect(c.buildings[id], id).toBeDefined(); expect(a.max, 'adjacency').toBeGreaterThanOrEqual(a.mulPer); }
    expect(b.chapterTargetMinutes.length).toBe(8);
    expect(b.research.echoWissen.length).toBe(8);
    expect(b.expedition.tierLoot.length).toBeGreaterThanOrEqual(7);
    expect(b.rank.max).toBe(RANK_MAX);
    expect(b.buildSecondsByArea.length).toBeGreaterThan(0);
    for (let i = 1; i < b.buildSecondsByArea.length; i++) expect(b.buildSecondsByArea[i]!.maxArea).toBeGreaterThan(b.buildSecondsByArea[i - 1]!.maxArea);
    expect(b.offline.rate * b.offline.hours).toBeLessThanOrEqual(0.5);
    for (const fx of [...b.quelle.reward, ...b.quelle.bedReward]) if (fx.k === 'res') expect(fx.bundle.funken).toBeUndefined();
    expect(b.funken.schub.base + b.funken.schub.perBuilding).toBeLessThanOrEqual(b.funken.schub.maxCost);
    expect(b.funken.schub.maxCost).toBeLessThanOrEqual(b.funken.cap);
  });
});

// ---------------------------------------------------------------------------------------------- edicts, Prägungen, progression
describe('content-city: edicts, Prägungen, ranks, achievements', () => {
  it('every edict has its own look; exactly two carry a special rule', () => {
    expect(c.edicts.filter((e) => e.kind === 'erlass').length).toBe(10);
    expect(c.edicts.filter((e) => e.kind === 'brauch').length).toBe(4);
    for (const e of c.edicts) expect(EDICT_LOOKS.includes(e.look), e.id + ' look').toBe(true);
    expect(c.edicts.map((e) => e.look).sort()).toEqual([...EDICT_LOOKS].sort());
    expect(c.edicts.filter((e) => e.special).map((e) => e.special).sort()).toEqual(['dunkelstunde', 'laternenlauf']);
    for (const e of c.edicts) {
      expect(e.mods.length + (e.special ? 1 : 0), e.id + ' does nothing').toBeGreaterThan(0);
      if (e.kind === 'brauch') expect(e.requires, e.id + ': Bräuche are earned').toBeDefined();
    }
  });

  it('every district has three Prägungen with the Baustil indices 1, 2, 3', () => {
    expect(c.praegungen.length).toBe(21);
    for (const d of DISTRICTS) {
      const own = c.praegungen.filter((p) => p.district === d);
      expect(own.map((p) => p.style), d).toEqual([1, 2, 3]);
      for (const p of own) { expect(p.id.startsWith(d + '_'), p.id).toBe(true); expect(p.mods.length, p.id).toBeGreaterThan(0); }
    }
  });

  it('rank rewards run to 50 and unlock each decoration once', () => {
    expect(c.ranks.length).toBe(RANK_MAX + 1); expect(RANK_MAX).toBe(50);
    expect(c.ranks[0]!.effects).toEqual([]);
    const unlocks = c.ranks.flatMap((r) => r.effects).filter((fx) => fx.k === 'unlockBuilding').map((fx) => (fx.k === 'unlockBuilding' ? fx.id : ''));
    expect(unlocks.sort()).toEqual(['baumreihe', 'brunnen', 'leuchtbanner', 'lichtskulptur']);
    for (let r = 1; r <= RANK_MAX; r++) expect(c.ranks[r]!.effects.length + (c.ranks[r]!.mods?.length ?? 0), 'rank ' + r + ' gives nothing').toBeGreaterThan(0);
    const lk = c.balance.rank.lk;
    for (const k of Object.keys(lk)) expect(lk[k], k).toBeGreaterThan(0);
  });

  it('achievements cover every group and the six masteries of each district', () => {
    for (const group of ['baumeister', 'lichtwart', 'entdecker', 'chronist', 'gemeinschaft'] as const) expect(c.achievements.filter((a) => a.group === group).length, group).toBeGreaterThanOrEqual(4);
    const ids = new Set(c.achievements.map((a) => a.id));
    for (const d of DISTRICTS) for (const kind of MEISTER_KINDS) expect(ids.has(meisterId(kind, d)), kind + ' ' + d).toBe(true);
    expect(c.achievements.length).toBe(40 + DISTRICTS.length * MEISTER_KINDS.length);
  });

  it('accents: eight to choose from, the others are finds; colours are distinct', () => {
    expect(BASE_ACCENTS).toBe(8); expect(c.accents.length).toBe(12);
    expect(unique(c.accents.map((a) => String(a.color)))).toEqual([]);
    for (const a of c.accents) expect(a.color >= 0 && a.color <= 0xffffff, a.id).toBe(true);
  });

  it('difficulty only moves pressure, flood frequency and loot; standard is neutral', () => {
    expect(c.difficulties.standard.mods).toEqual([]);
    for (const id of DIFFICULTY_IDS) for (const m of c.difficulties[id].mods) expect(['pressure', 'floodFrequency', 'expLoot'].includes(m.stat), id + ' ' + m.stat).toBe(true);
  });
});

// ---------------------------------------------------------------------------------------------- strings
describe('content-city: strings', () => {
  const has = (key: string): void => { expect(cityStrings[key], 'missing string ' + key).toBeTruthy(); };

  it('every key implied by the content exists', () => {
    for (const cat of BUILD_CATEGORIES) has('cat.' + cat);
    for (const branch of RESEARCH_BRANCHES) has('branch.' + branch);
    for (const b of buildings) {
      has('building.' + b.id + '.name'); has('building.' + b.id + '.desc');
      for (let lv = 2; lv <= b.levels.length; lv++) has('building.' + b.id + '.lv' + lv);
    }
    for (const d of DISTRICTS) { has('district.' + d + '.name'); has('district.' + d + '.desc'); has('district.' + d + '.rule'); has('altfeuer.' + d + '.name'); }
    for (const l of LANDMARK_IDS) for (const suffix of ['name', 'ruin', 'a.name', 'a.desc', 'b.name', 'b.desc']) has('landmark.' + l + '.' + suffix);
    for (const v of c.verbuende) { has('verbund.' + v.id + '.name'); has('verbund.' + v.id + '.desc'); }
    for (const mp of megaprojects) {
      has('mega.' + mp.id + '.name'); has('mega.' + mp.id + '.desc');
      mp.stages.forEach((s, i) => { has('mega.' + mp.id + '.stage.' + (i + 1)); if (s.requires) has('mega.' + mp.id + '.deed.' + (i + 1)); });
    }
    for (const r of c.research) { has('research.' + r.id + '.name'); has('research.' + r.id + '.desc'); }
    for (const e of c.edicts) { has('edict.' + e.id + '.name'); has('edict.' + e.id + '.desc'); }
    for (const p of c.praegungen) { has('praegung.' + p.id + '.name'); has('praegung.' + p.id + '.desc'); }
    for (const a of c.achievements) { has('ach.' + a.id + '.name'); has('ach.' + a.id + '.desc'); }
    for (let r = 0; r <= RANK_MAX; r++) has('rank.' + r + '.title');
    for (const a of c.accents) has('accent.' + a.id);
    for (const k of Object.keys(c.balance.rank.lk)) has('lk.' + k);
    for (const k of ['base', 'nahrung', 'wasser', 'vielfalt', 'wohnen', 'enge', 'licht', 'strahlend', 'dunkel', 'gruen', 'kultur', 'rauch', 'klinik', 'kantine', 'schule', 'arbeit', 'ereignisse', 'erlasse']) has('z.' + k);
  });

  it('no key is orphaned: deeds and level lines belong to something that exists', () => {
    for (const key of Object.keys(cityStrings)) {
      const deed = /^mega\.([a-z_0-9]+)\.(deed|stage)\.(\d+)$/.exec(key);
      if (deed) {
        const mp = megaprojects.find((m) => m.id === deed[1]);
        expect(mp, key).toBeDefined();
        const stage = mp!.stages[Number(deed[3]) - 1];
        expect(stage, key).toBeDefined();
        if (deed[2] === 'deed') expect(stage!.requires, key + ' has no deed').toBeDefined();
      }
      const lv = /^building\.([a-z_0-9]+)\.lv(\d)$/.exec(key);
      if (lv) expect(c.buildings[lv[1] as BuildingId]?.levels.length ?? 0, key).toBeGreaterThanOrEqual(Number(lv[2]));
      const named = /^(research|edict|praegung|ach|verbund)\.([a-z_0-9]+)\.(name|desc)$/.exec(key);
      if (named) {
        const pool: Record<string, string[]> = { research: c.research.map((r) => r.id), edict: c.edicts.map((e) => e.id), praegung: c.praegungen.map((p) => p.id), ach: c.achievements.map((a) => a.id), verbund: c.verbuende.map((v) => v.id) };
        expect(pool[named[1]!]!.includes(named[2]!), key).toBe(true);
      }
    }
  });

  it('keys stay inside the prefixes this module owns', () => {
    const owned = /^(building|cat|district|altfeuer|landmark|verbund|mega|research|branch|edict|praegung|ach|rank|accent|z|lk)\./;
    for (const key of Object.keys(cityStrings)) expect(owned.test(key), key).toBe(true);
  });

  it('texts are typeset German: no HTML, no straight quotes, no ASCII umlaut spellings, numbers keep their unit', () => {
    for (const [key, text] of Object.entries(cityStrings)) {
      expect(text.trim(), key).toBe(text);
      expect(/[<>"']/.test(text), key + ' markup or straight quote').toBe(false);
      expect(/\s{2,}/.test(text), key + ' double space').toBe(false);
      expect(/\d %/.test(text), key + ' breaking space before %').toBe(false);
      expect(/\b(fuer|ueber|koennen|waehrend|naechst|groess|moeglich|Gebaeude|Daemmer|Staedte|zurueck)\w*/.test(text), key + ' ASCII umlaut').toBe(false);
      expect((text.match(/»/g) ?? []).length, key + ' unbalanced »«').toBe((text.match(/«/g) ?? []).length);
      expect(/\d-\d|[ ]-\d/.test(text), key + ' hyphen used as minus').toBe(false);
    }
    const names = Object.entries(cityStrings).filter(([k]) => /^building\.[a-z_0-9]+\.name$/.test(k)).map(([, v]) => v);
    expect(unique(names)).toEqual([]);
    for (const [key, text] of Object.entries(cityStrings)) if (key.endsWith('.name') || key.endsWith('.title')) expect(text.length, key + ' too long for a card').toBeLessThanOrEqual(34);
  });
});
