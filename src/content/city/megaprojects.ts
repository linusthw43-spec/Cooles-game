// content-city: the seven chapter megaprojects and the six Wunder (GAME_DESIGN 9.3, 16.3).
// Megaprojects are paid in partial deliveries; a stage completes when its delivery is complete AND its deed (`requires`) holds.
// No stage costs Datenkerne. Node ids in deeds are critical nodes of content-story (GAME_DESIGN 12.5).
import type { Bundle, DistrictId, MegaprojectDef, MegaprojectId, Modifier } from '../../core';

type Stage = MegaprojectDef['stages'][number];
const STATIONS: readonly DistrictId[] = ['laternenviertel', 'glashafen', 'athenaeum', 'sohle'];

const mp_altfeuer: MegaprojectDef = {
  id: 'mp_altfeuer', kind: 'chapter', district: 'laternenviertel', chapter: 1, size: [3, 3], height: 4,
  requires: { k: 'chapter', min: 1 },
  stages: [
    { cost: { schrott: 80 }, effects: [] },
    { cost: { schrott: 120, bauteile: 20 }, effects: [] },
    {
      // Tat: die Leuchtkristalle aus dem Keller des Lampenwerks
      cost: { schrott: 100, bauteile: 20 }, requires: { k: 'node', id: 'n1_lampenwerk_keller' }, focus: { k: 'node', id: 'n1_lampenwerk_keller' },
      effects: [{ k: 'beaconLevel', level: 2 }, { k: 'pool', id: 'pool_k1_lichtsucher' }],
    },
  ],
};

const mp_molenfeuer: MegaprojectDef = {
  id: 'mp_molenfeuer', kind: 'chapter', district: 'glashafen', chapter: 2, size: [4, 4], height: 14,
  requires: { k: 'district', id: 'glashafen', state: 'open' },
  stages: [
    { cost: { schrott: 150, bauteile: 30 }, effects: [{ k: 'igniteAltfeuer', id: 'glashafen' }] },
    {
      // Tat: 40 % des Glashafens beleuchtet
      cost: { schrott: 400, bauteile: 60, lichtglas: 40 }, requires: { k: 'lit', district: 'glashafen', min: 0.4 }, focus: { k: 'district', id: 'glashafen' },
      effects: [],
    },
    {
      // Tat: ein Gebäude auf dem Wasser
      cost: { bauteile: 90, lichtglas: 60, legierung: 45 }, requires: { k: 'stat', id: 'builtOnWater', min: 1 }, focus: { k: 'building', id: 'hausboot' },
      effects: [{ k: 'unlockBuilding', id: 'tauschposten' }, { k: 'pool', id: 'pool_k2_heimkehrer' }],
    },
  ],
};

const mp_sternwarte: MegaprojectDef = {
  id: 'mp_sternwarte', kind: 'chapter', district: 'athenaeum', chapter: 3, size: [5, 5], height: 10,
  requires: { k: 'district', id: 'athenaeum', state: 'open' },
  stages: [
    // the Athenäum's own fire: from here on a district that is half lit chooses its Prägung (GAME_DESIGN 10.6, ARCHITECTURE 5.2a)
    { cost: { schrott: 300, bauteile: 100 }, effects: [{ k: 'igniteAltfeuer', id: 'athenaeum' }, { k: 'unlockFeature', id: 'praegung' }] },
    { cost: { schrott: 600, bauteile: 200, lichtglas: 120 }, effects: [] },
    {
      // Tat: die Kurbel ist gangbar
      cost: { bauteile: 150, lichtglas: 60, legierung: 110 }, requires: { k: 'node', id: 'n3_kuppel' }, focus: { k: 'node', id: 'n3_kuppel' },
      effects: [],
    },
    {
      // Tat: die Stadt hält eine Dunkelstunde (the button at the project, ARCHITECTURE 12.2)
      cost: { legierung: 60, photonik: 25 }, requires: { k: 'flag', id: 'dunkelstunde_gehalten' }, focus: { k: 'megaproject', id: 'mp_sternwarte' },
      effects: [{ k: 'unlockFeature', id: 'stars' }, { k: 'beaconLevel', level: 3 }, { k: 'pool', id: 'pool_k3_lichtsucher' }],
    },
  ],
};

const stationCost: Bundle = { legierung: 120, bauteile: 250, lichtglas: 80, photonik: 14 };
const mp_schleife: MegaprojectDef = {
  id: 'mp_schleife', kind: 'chapter', district: 'sohle', chapter: 4, size: [4, 4], height: 5,
  requires: { k: 'district', id: 'sohle', state: 'open' },
  stages: [
    { cost: { schrott: 400, bauteile: 150, legierung: 30 }, effects: [{ k: 'igniteAltfeuer', id: 'sohle' }] },
    // four stations; Tat: das Altfeuer des Stationsbezirks brennt. A connected district works 5 % better (6.3)
    ...STATIONS.map((d): Stage => ({
      cost: { ...stationCost }, requires: { k: 'district', id: d, state: 'lit' }, focus: { k: 'district', id: d },
      effects: [{ k: 'placeFixed', building: 'bahnstation', site: 'bahnstation_' + d }],
      mods: [{ stat: 'output', op: 'mul', value: 0.05, district: d }],
    })),
    {
      // Ringschluss. Tat: zwei Dämmerquellen versiegelt
      cost: { legierung: 180, photonik: 60, bauteile: 500 }, requires: { k: 'stat', id: 'quellenSealed', min: 2 }, focus: { k: 'screen', id: 'megaproject' },
      effects: [{ k: 'beaconLevel', level: 4 }],
      mods: [{ stat: 'expTravelTime', op: 'mul', value: -0.3 }],
    },
  ],
};

const mp_wabenkern: MegaprojectDef = {
  id: 'mp_wabenkern', kind: 'chapter', district: 'wabe', chapter: 5, size: [4, 4], height: 16,
  requires: { k: 'district', id: 'wabe', state: 'open' },
  // the 12 Wabenplätze become usable four at a time after stages 4, 5 and 6 (ARCHITECTURE 12.1)
  stages: [
    { cost: { schrott: 800, bauteile: 300, legierung: 60 }, effects: [{ k: 'igniteAltfeuer', id: 'wabe' }] },
    { cost: { schrott: 1800, bauteile: 540, lichtglas: 180 }, effects: [] },
    {
      // Tat: 60 % der Wabe beleuchtet
      cost: { legierung: 300, bauteile: 300, photonik: 36 }, requires: { k: 'lit', district: 'wabe', min: 0.6 }, focus: { k: 'district', id: 'wabe' },
      effects: [],
    },
    { cost: { legierung: 240, lichtglas: 240, photonik: 72 }, effects: [{ k: 'pool', id: 'pool_k5_stille' }] },
    {
      // Tat: 20 Stille sind eingezogen (Wabensegmente auf Kerzenhöhe)
      cost: { legierung: 210, photonik: 78, kernzellen: 7 }, requires: { k: 'stat', id: 'arrived.stille', min: 20 }, focus: { k: 'building', id: 'wabensegment' },
      effects: [],
    },
    {
      // Tat: eine Dämmerquelle gebettet
      cost: { legierung: 150, photonik: 66, kernzellen: 8, bauteile: 240 }, requires: { k: 'stat', id: 'quellenBedded', min: 1 }, focus: { k: 'district', id: 'wabe' },
      effects: [],
    },
  ],
};

const mp_halle: MegaprojectDef = {
  id: 'mp_halle', kind: 'chapter', district: 'lichthof', chapter: 6, size: [6, 6], height: 9,
  requires: { k: 'district', id: 'lichthof', state: 'open' },
  stages: [
    { cost: { schrott: 1000, bauteile: 400, legierung: 100 }, effects: [{ k: 'igniteAltfeuer', id: 'lichthof' }] },
    {
      // Tat: zwei Wahrzeichen des Lichthofs restauriert
      cost: { legierung: 600, photonik: 150, bauteile: 720, lichtglas: 360 }, requires: { k: 'landmark', district: 'lichthof', count: 2 }, focus: { k: 'district', id: 'lichthof' },
      effects: [],
    },
    {
      // Tat: sechs Ruinen des Lichthofs bewahrt und bezogen
      cost: { legierung: 480, photonik: 210, kernzellen: 24 }, requires: { k: 'stat', id: 'ruinsOccupied.lichthof', min: 6 }, focus: { k: 'district', id: 'lichthof' },
      effects: [],
    },
    {
      // Tat: ein Fest – Zuversicht ≥ 75 einen ganzen Spieltag lang
      cost: { legierung: 660, photonik: 180, kernzellen: 30, bauteile: 600 }, requires: { k: 'stat', id: 'festtage', min: 1 }, focus: { k: 'screen', id: 'stadt' },
      effects: [{ k: 'beaconLevel', level: 5 }, { k: 'pool', id: 'pool_k6_heimkehrer' }],
    },
  ],
};

const mp_anker: MegaprojectDef = {
  id: 'mp_anker', kind: 'chapter', district: 'anker', chapter: 7, size: [6, 6], height: 30,
  requires: { k: 'district', id: 'anker', state: 'open' },
  stages: [
    { cost: { schrott: 1500, bauteile: 500, legierung: 150 }, effects: [{ k: 'igniteAltfeuer', id: 'anker' }] },
    { cost: { schrott: 3000, bauteile: 900, legierung: 360 }, effects: [] },
    {
      // Tat: einen Sturm ohne Abdunkeln überstanden
      cost: { legierung: 720, lichtglas: 480, photonik: 120 }, requires: { k: 'stat', id: 'stormsHeld', min: 1 }, focus: { k: 'screen', id: 'energy' },
      effects: [],
    },
    {
      // Tat: Forschung en9. Lohn: der Kranzempfänger (+800 E)
      cost: { legierung: 480, photonik: 180, kernzellen: 18, bauteile: 480 }, requires: { k: 'research', id: 'en9' }, focus: { k: 'research', id: 'en9' },
      effects: [{ k: 'placeFixed', building: 'kranzempfaenger', site: 'kranzempfaenger' }],
    },
    {
      // Tat: Wenzel leitet den Kranzempfänger; der Spiegelgang ist begangen
      cost: { legierung: 300, photonik: 210, kernzellen: 24, lichtglas: 360 },
      requires: { k: 'all', of: [{ k: 'specialistAt', id: 'wenzel', building: 'kranzempfaenger' }, { k: 'node', id: 'n7_spiegelgang' }] },
      focus: { k: 'building', id: 'kranzempfaenger' },
      effects: [],
    },
    {
      // Tat: 80 % des Ankers beleuchtet
      cost: { legierung: 240, photonik: 120, kernzellen: 18, bauteile: 420 }, requires: { k: 'lit', district: 'anker', min: 0.8 }, focus: { k: 'district', id: 'anker' },
      effects: [{ k: 'pool', id: 'pool_k7_heimkehrer' }],
    },
  ],
};

// ---- Wunder: 6 kinds × 5 stages at fixed sites. Stage 1 is about 120 000 SE, every further stage costs 1.5 times the one before.
// Stage 2 and 4 open a Heimkehrer pool (+80 / +120), every stage carries the small permanent bonus of its kind.
const WUNDER_STAGE_1: Bundle = { legierung: 1800, photonik: 600, kernzellen: 50, bauteile: 2500, lichtglas: 1080 };
const WUNDER_GROWTH = 1.5;

function wunderCost(stage: number): Bundle {
  const f = WUNDER_GROWTH ** stage;
  const out: Bundle = {};
  for (const [good, n] of Object.entries(WUNDER_STAGE_1) as [keyof Bundle, number][]) out[good] = Math.round((n * f) / 5) * 5;
  return out;
}

function wunder(id: MegaprojectId, district: DistrictId, height: number, bonus: Modifier): MegaprojectDef {
  const stages: Stage[] = [];
  for (let s = 0; s < 5; s++) {
    stages.push({
      cost: wunderCost(s),
      effects: s === 1 ? [{ k: 'pool', id: 'pool_wunder', add: 80 }] : s === 3 ? [{ k: 'pool', id: 'pool_wunder', add: 120 }] : [],
      mods: [{ ...bonus }],
    });
  }
  return { id, kind: 'wunder', district, chapter: 8, size: [4, 4], height, requires: { k: 'feature', id: 'wunder' }, stages };
}

export const megaprojects: Record<MegaprojectId, MegaprojectDef> = {
  mp_altfeuer, mp_molenfeuer, mp_sternwarte, mp_schleife, mp_wabenkern, mp_halle, mp_anker,
  w_lichtdom: wunder('w_lichtdom', 'laternenviertel', 18, { stat: 'lightDraw', op: 'mul', value: -0.03 }),
  w_weltenuhr: wunder('w_weltenuhr', 'glashafen', 16, { stat: 'buildTime', op: 'mul', value: -0.05 }),
  w_himmelsgarten: wunder('w_himmelsgarten', 'wabe', 15, { stat: 'zuversicht', op: 'add', value: 1 }),
  w_bibliothek: wunder('w_bibliothek', 'athenaeum', 14, { stat: 'wissenOutput', op: 'mul', value: 0.05 }),
  w_tiefenspeicher: wunder('w_tiefenspeicher', 'sohle', 12, { stat: 'storageCap', op: 'mul', value: 0.05 }),
  w_fernfeuer: wunder('w_fernfeuer', 'anker', 20, { stat: 'expLoot', op: 'mul', value: 0.04 }),
};
