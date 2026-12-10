// content-city: rank rewards (GAME_DESIGN 16.1), achievements incl. the Bezirksmeisterschaften (16.2, 16.3) and difficulty (20).
import { DISTRICTS } from '../../core';
import type { AchievementDef, BuildingId, Bundle, DifficultyId, DistrictId, Effect, Modifier, RankRewardDef, Requirement } from '../../core';
import { districts } from './districts';

// ---- ranks: index = rank, 0..50. Rewards alternate: Funken cap (4, 9, 14, 19, 24, 29 → 70), crews (5, 12, 20), decoration (3, 6, 10, 15),
// lumps of Wissen and goods in between; ranks 31–50 belong to the endless game. Every rank has a title string ('rank.<n>.title').
export const RANK_MAX = 50;
const funkenCap: RankRewardDef = { effects: [], mods: [{ stat: 'funkenCap', op: 'add', value: 5 }] };
const crew: RankRewardDef = { effects: [], mods: [{ stat: 'crews', op: 'add', value: 1 }] };
const deko = (id: BuildingId): RankRewardDef => ({ effects: [{ k: 'unlockBuilding', id }] });
const gift = (bundle: Bundle, ...more: Effect[]): RankRewardDef => ({ effects: [{ k: 'res', bundle }, ...more] });
const echo: Effect = { k: 'alltagsEcho' };

const RANKS: Record<number, RankRewardDef> = {
  1: gift({ wissen: 10 }),
  2: gift({ schrott: 40 }),
  3: deko('baumreihe'),
  4: funkenCap,
  5: crew,
  6: deko('leuchtbanner'),
  7: gift({ bauteile: 20 }),
  8: gift({ wissen: 60 }),
  9: funkenCap,
  10: deko('brunnen'),
  11: gift({ lichtglas: 20 }),
  12: crew,
  13: gift({ wissen: 200 }),
  14: funkenCap,
  15: deko('lichtskulptur'),
  16: gift({ legierung: 30 }),
  17: gift({ wissen: 400 }),
  18: gift({ photonik: 15 }),
  19: funkenCap,
  20: crew,
  21: gift({ wissen: 800 }),
  22: gift({ legierung: 80, photonik: 20 }),
  23: gift({ wissen: 1000 }, echo),
  24: funkenCap,
  25: gift({ kernzellen: 3 }),
  26: gift({ wissen: 1400 }),
  27: gift({ legierung: 150, photonik: 40 }),
  28: gift({ wissen: 1800 }, echo),
  29: funkenCap,
  30: gift({ kernzellen: 8, wissen: 2500 }),
};

function makeRanks(): RankRewardDef[] {
  const out: RankRewardDef[] = [{ effects: [] }];
  for (let r = 1; r <= RANK_MAX; r++) {
    const authored = RANKS[r];
    if (authored) out.push(authored);
    // endless ranks: every one brings Wissen for the Verfeinerungen, every second an everyday echo, every fifth Kernzellen for the Wunder
    else out.push(gift({ wissen: 3000, ...(r % 5 === 0 ? { kernzellen: 10 } : {}) }, ...(r % 2 === 0 ? [echo] : [])));
  }
  return out;
}

export const ranks: RankRewardDef[] = makeRanks();

// ---- achievements: 40 in five groups (cosmetic: no rewards), plus the six Bezirksmeisterschaften per district ('meister_…', +400 Leuchtkraft each)
type Group = AchievementDef['group'];
const stat = (id: string, min: number): Requirement => ({ k: 'stat', id, min });
const a = (id: string, group: Group, req: Requirement): AchievementDef => ({ id, group, req });

const ACHIEVEMENTS: AchievementDef[] = [
  // Baumeister
  a('erste_schritte', 'baumeister', stat('builtTotal', 10)),
  a('richtfest', 'baumeister', stat('builtTotal', 50)),
  a('stadt_aus_licht', 'baumeister', stat('builtTotal', 150)),
  a('nachgelegt', 'baumeister', stat('upgrades', 25)),
  a('kronenlicht', 'baumeister', { k: 'any', of: DISTRICTS.map((d) => stat('level3.' + d, 1)) }),
  a('alte_pracht', 'baumeister', stat('landmarksRestored', 1)),
  a('einundzwanzig', 'baumeister', stat('landmarksRestored', 21)),
  a('grosses_werk', 'baumeister', stat('megaStages', 32)),
  // Lichtwart
  a('erstes_licht', 'lichtwart', stat('built.lichtmast', 1)),
  a('fuenfhundert_felder', 'lichtwart', stat('litCellsMax', 500)),
  a('lichtermeer', 'lichtwart', stat('litCellsMax', 6000)),
  a('ruhige_naechte', 'lichtwart', stat('nightsHeld', 10)),
  a('flutfest', 'lichtwart', stat('floodsHeld', 3)),
  a('sturmfest', 'lichtwart', stat('stormsHeld', 3)),
  a('atemschacht', 'lichtwart', stat('quellenTended', 1)),
  a('alle_feuer', 'lichtwart', stat('altfeuerLit', 6)),
  // Entdecker
  a('erster_gang', 'entdecker', stat('expeditionsReturned', 1)),
  a('weite_wege', 'entdecker', stat('expeditionsReturned', 25)),
  a('hundert_heimkehren', 'entdecker', stat('expeditionsReturned', 100)),
  a('kartenwerk', 'entdecker', stat('nodesCleared', 48)),
  a('erster_ring', 'entdecker', stat('ringsCleared', 1)),
  a('fuenf_ringe', 'entdecker', stat('ringsCleared', 5)),
  a('sichere_hand', 'entdecker', stat('checksPassed', 50)),
  a('acht_stimmen', 'entdecker', stat('specialistsJoined', 8)),
  // Chronist
  a('erstes_echo', 'chronist', stat('echosRead', 1)),
  a('zwanzig_echos', 'chronist', stat('echosRead', 20)),
  a('alle_faeden', 'chronist', stat('echosRead', 62)),
  a('alltag', 'chronist', stat('alltagFound', 25)),
  a('wiedergefunden', 'chronist', stat('researchDone', 20)),
  a('nichts_vergessen', 'chronist', stat('researchDone', 53)),
  a('bewahrt', 'chronist', stat('ruinsPreserved', 10)),
  a('acht_faehrten', 'chronist', stat('faehrtenDone', 8)),
  // Gemeinschaft
  a('vierzig_fenster', 'gemeinschaft', stat('residentsMax', 40)),
  a('kleine_stadt', 'gemeinschaft', stat('residentsMax', 420)),
  a('grosse_stadt', 'gemeinschaft', stat('residentsMax', 1400)),
  a('aufbruch', 'gemeinschaft', stat('zuversichtMax', 75)),
  a('festwoche', 'gemeinschaft', stat('festtage', 5)),
  a('guter_handel', 'gemeinschaft', stat('trades', 10)),
  a('platz_gemacht', 'gemeinschaft', stat('arrived.stille', 150)),
  a('am_saum', 'gemeinschaft', stat('pickups.saumlicht', 30)),
];

/** The six masteries of a district (16.3). */
export const MEISTER_KINDS = ['licht', 'wahrzeichen', 'stufe3', 'zuversicht', 'quellen', 'gedaechtnis'] as const;
export type MeisterKind = (typeof MEISTER_KINDS)[number];
export const meisterId = (kind: MeisterKind, district: DistrictId): string => 'meister_' + kind + '_' + district;

function meister(kind: MeisterKind, d: DistrictId): AchievementDef {
  const def = districts[d];
  switch (kind) {
    case 'licht': return a(meisterId(kind, d), 'lichtwart', { k: 'lit', district: d, min: 0.95 });
    case 'wahrzeichen': return a(meisterId(kind, d), 'baumeister', { k: 'landmark', district: d, count: 3 });
    case 'stufe3': return a(meisterId(kind, d), 'baumeister', stat('level3.' + d, 1));
    // CONTRACT-GAP: no Requirement reads the Zuversicht of one district; "Z ≥ 85" is the city's best value while this district is lit and half lit up
    case 'zuversicht': return a(meisterId(kind, d), 'gemeinschaft', { k: 'all', of: [{ k: 'district', id: d, state: 'lit' }, { k: 'lit', district: d, min: 0.5 }, stat('zuversichtMax', 85)] });
    case 'quellen': return a(meisterId(kind, d), 'lichtwart', stat('quellenTended.' + d, def.counts.quellen));
    case 'gedaechtnis': return a(meisterId(kind, d), 'chronist', stat('ruinsPreserved.' + d, Math.ceil(def.counts.ruins / 2)));
  }
}

export const achievements: AchievementDef[] = [
  ...ACHIEVEMENTS,
  ...DISTRICTS.flatMap((d) => MEISTER_KINDS.map((kind) => meister(kind, d))),
];

// ---- difficulty: changes only Dämmerdruck, flood frequency and loot, by 20 % (20, rule 13)
const tilt = (sign: 1 | -1): Modifier[] => [
  { stat: 'pressure', op: 'mul', value: 0.2 * sign },
  { stat: 'floodFrequency', op: 'mul', value: 0.2 * sign },
  { stat: 'expLoot', op: 'mul', value: -0.2 * sign },
];

export const difficulties: Record<DifficultyId, { mods: Modifier[] }> = {
  gelassen: { mods: tilt(-1) },
  standard: { mods: [] },
  fordernd: { mods: tilt(1) },
};
