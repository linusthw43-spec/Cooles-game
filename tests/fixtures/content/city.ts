// Fixture city content: small but complete (every Record key exists), with the real numbers of GAME_DESIGN for the buildings it models.
import { BUILDING_IDS, DISTRICTS, LANDMARK_IDS, MEGAPROJECT_IDS } from '../../../src/core';
import type {
  BalanceDef, BuildCategory, BuildingDef, BuildingId, BuildingLevelDef, Bundle, CityContent, DistrictDef, DistrictId, LandmarkDef, LandmarkId,
  MegaprojectDef, MegaprojectId, RankRewardDef, ResearchDef, ResourceDef, ResourceId,
} from '../../../src/core';

type Lv = Partial<BuildingLevelDef> & { cost: Bundle };
type Extra = Partial<Omit<BuildingDef, 'id' | 'category' | 'size' | 'placement' | 'levels'>>;

function buildSeconds(size: readonly [number, number]): number {
  const area = size[0] * size[1];
  return area <= 4 ? 8 : area <= 6 ? 20 : area <= 9 ? 45 : 90;
}

function b(id: BuildingId, category: BuildCategory, size: readonly [number, number], placement: BuildingDef['placement'], levels: Lv[], extra: Extra = {}): BuildingDef {
  const jobClass: BuildingDef['jobClass'] = !levels.some((l) => (l.workers ?? 0) > 0) ? 'none'
    : category === 'versorgung' ? 'versorgung' : category === 'produktion' ? 'produktion' : 'dienste';
  return {
    id, category, size, placement, jobClass,
    levels: levels.map((l) => ({ buildSeconds: buildSeconds(size), workers: 0, energy: 0, ...l })),
    visual: { family: 'civic', height: levels.map((_, i) => 1 + i * 0.6) },
    ...extra,
  };
}

const sc = (n: number, more: Bundle = {}): Bundle => ({ schrott: n, ...more });
const store = (a: number, bl: number, le: number, ph: number, kz: number, wasser = 0): Bundle =>
  ({ schrott: a, nahrung: a, ...(wasser ? { wasser } : {}), bauteile: bl, lichtglas: bl, legierung: le, photonik: ph, kernzellen: kz });

function makeBuildings(): Record<BuildingId, BuildingDef> {
  const list: BuildingDef[] = [
    // ---- licht
    b('leuchtfeuer', 'licht', [3, 3], 'fixed', [
      { cost: {}, light: { core: 0, bright: 4, dim: 6, draw: 0 }, generates: { e: 12, kind: 'firm' } },
      { cost: {}, light: { core: 0, bright: 5, dim: 7, draw: 0 }, generates: { e: 16, kind: 'firm' } },
      { cost: {}, light: { core: 2, bright: 6, dim: 8, draw: 0 }, generates: { e: 22, kind: 'firm' } },
      { cost: {}, light: { core: 3, bright: 8, dim: 10, draw: 0 }, generates: { e: 30, kind: 'firm' } },
      { cost: {}, light: { core: 4, bright: 10, dim: 12, draw: 0 }, generates: { e: 40, kind: 'firm' } },
    ], { visual: { family: 'light', height: [4, 5, 6, 7, 8] } }),
    b('altfeuer', 'licht', [3, 3], 'fixed', [{ cost: {}, light: { core: 2, bright: 6, dim: 8, draw: 0 }, generates: { e: 6, kind: 'firm' } }]),
    b('lichtquell', 'licht', [1, 1], 'fixed', [{ cost: {}, light: { core: 1, bright: 2, dim: 3, draw: 0 }, generates: { e: 6, kind: 'firm' } }]),
    b('schlafstatt', 'licht', [1, 1], 'fixed', [{ cost: {} }]),
    b('lichtmast', 'licht', [1, 1], 'lot', [{ cost: sc(15), light: { core: 0, bright: 1, dim: 3, draw: 1.5 } }], { startUnlocked: true, convertTo: 'lichtrelais' }),
    b('lichtrelais', 'licht', [1, 1], 'lot', [{ cost: { bauteile: 12, lichtglas: 6 }, light: { core: 0, bright: 3, dim: 5, draw: 4 } }]),
    b('lichtbogenturm', 'licht', [2, 2], 'lot', [{ cost: { legierung: 20, photonik: 8 }, light: { core: 2, bright: 6, dim: 8, draw: 12 } }]),
    b('zehrlampe', 'licht', [1, 1], 'lot', [{ cost: { bauteile: 20 }, light: { core: 0, bright: 4, dim: 6, draw: 0 } }], { maxCount: 3 }),
    // ---- energie
    b('solarsegel', 'energie', [1, 2], 'lot', [
      { cost: sc(30), generates: { e: 8, kind: 'solar' } },
      { cost: sc(50, { lichtglas: 10 }), generates: { e: 13, kind: 'solar' } },
      { cost: { bauteile: 26, lichtglas: 20, photonik: 5 }, generates: { e: 20, kind: 'solar' } },
    ], { startUnlocked: true }),
    b('brennkammer', 'energie', [2, 2], 'lot', [
      { cost: sc(40), workers: 1, generates: { e: 14, kind: 'firm', fuel: { schrott: 1.5 }, onDemand: true }, aura: [{ kind: 'rauch', strength: 1, radius: 3 }] },
      { cost: sc(80, { bauteile: 26 }), workers: 2, generates: { e: 24, kind: 'firm', fuel: { schrott: 2.2 }, onDemand: true }, aura: [{ kind: 'rauch', strength: 1, radius: 3 }] },
    ], { jobClass: 'produktion' }),
    b('speicherbank', 'energie', [1, 2], 'lot', [
      { cost: sc(40), battery: 250 }, { cost: { bauteile: 26, legierung: 10 }, battery: 700 }, { cost: { legierung: 40, photonik: 13 }, battery: 1800 },
    ], { startUnlocked: true }),
    b('windfaenger', 'energie', [1, 1], 'lot', [
      { cost: { bauteile: 10 }, generates: { e: 6, kind: 'wind' } }, { cost: { bauteile: 12, legierung: 8 }, generates: { e: 11, kind: 'wind' } },
      { cost: { legierung: 20, photonik: 6 }, generates: { e: 18, kind: 'wind' } },
    ]),
    b('gezeitenturbine', 'energie', [2, 3], 'water', [
      { cost: { legierung: 12, bauteile: 20 }, workers: 1, generates: { e: 28, kind: 'tide' } },
      { cost: { legierung: 52 }, workers: 2, generates: { e: 50, kind: 'tide' } },
      { cost: { legierung: 90, photonik: 20 }, workers: 3, generates: { e: 85, kind: 'tide' } },
    ], { jobClass: 'produktion', districts: ['glashafen'] }),
    b('geothermiesonde', 'energie', [3, 3], 'deposit', [
      { cost: { legierung: 40, bauteile: 60, photonik: 6 }, workers: 4, generates: { e: 90, kind: 'firm' } },
      { cost: { legierung: 130, photonik: 26 }, workers: 6, generates: { e: 150, kind: 'firm' } },
    ], { depositKind: 'waermeschacht', jobClass: 'produktion' }),
    b('kranzempfaenger', 'energie', [4, 4], 'fixed', [{ cost: {}, workers: 6, generates: { e: 800, kind: 'firm' } }], { jobClass: 'produktion' }),
    // ---- versorgung
    b('kondensator', 'versorgung', [2, 2], 'lot', [
      { cost: sc(25), workers: 1, energy: 1, produces: { wasser: 5 } },
      { cost: sc(80, { bauteile: 12 }), workers: 2, energy: 1.8, produces: { wasser: 11 } },
      { cost: { bauteile: 40, lichtglas: 20, legierung: 6 }, workers: 3, energy: 3, produces: { wasser: 20 } },
    ], { startUnlocked: true }),
    b('hydrokultur', 'versorgung', [2, 3], 'lot', [
      { cost: sc(35), workers: 2, energy: 2, produces: { nahrung: 4 }, consumes: { wasser: 2 } },
      { cost: sc(80, { bauteile: 20 }), workers: 4, energy: 3.6, produces: { nahrung: 8.8 }, consumes: { wasser: 4.4 } },
      { cost: { bauteile: 50, lichtglas: 26, legierung: 8 }, workers: 7, energy: 6, produces: { nahrung: 16 }, consumes: { wasser: 8 } },
    ], { startUnlocked: true }),
    b('pilzkeller', 'versorgung', [2, 2], 'lot', [
      { cost: sc(30, { bauteile: 5 }), workers: 2, produces: { nahrung: 3 }, lightPref: [0, 1, 0.85, 0.7] },
      { cost: { bauteile: 32 }, workers: 4, produces: { nahrung: 6.6 }, lightPref: [0, 1, 0.85, 0.7] },
    ]),
    b('kantine', 'versorgung', [2, 3], 'lot', [{ cost: sc(60, { bauteile: 20 }), workers: 3, energy: 2, service: { kind: 'kantine', capacity: 80 } }]),
    // ---- wohnen
    b('unterschlupf', 'wohnen', [3, 3], 'fixed', [
      { cost: {}, housing: { capacity: 6, comfort: 1 }, storage: store(150, 60, 30, 15, 3, 150) },
      { cost: sc(80, { bauteile: 15 }), housing: { capacity: 10, comfort: 2 }, storage: store(300, 120, 60, 30, 6, 300) },
      { cost: { bauteile: 80, legierung: 26 }, housing: { capacity: 16, comfort: 3 }, storage: store(600, 240, 120, 60, 12, 600) },
    ], { visual: { family: 'habitat', height: [1.5, 2.5, 4] } }),
    b('notquartier', 'wohnen', [2, 2], 'lot', [{ cost: sc(20), housing: { capacity: 4, comfort: 1 } }], { startUnlocked: true, convertTo: 'wohnmodul' }),
    b('wohnmodul', 'wohnen', [2, 2], 'lot', [
      { cost: sc(30, { bauteile: 8 }), housing: { capacity: 8, comfort: 2 } },
      { cost: { bauteile: 26, lichtglas: 8 }, housing: { capacity: 14, comfort: 2 } },
      { cost: { legierung: 26, lichtglas: 13 }, housing: { capacity: 22, comfort: 3 } },
    ]),
    b('hausboot', 'wohnen', [2, 2], 'water', [{ cost: { bauteile: 20, lichtglas: 4 }, housing: { capacity: 10, comfort: 2 } }]),
    b('wabensegment', 'wohnen', [3, 3], 'slot', [{ cost: { legierung: 150, photonik: 40, kernzellen: 2 }, housing: { capacity: 200, comfort: 4 } }], { districts: ['wabe'] }),
    // ---- produktion
    b('bergungshof', 'produktion', [3, 3], 'deposit', [
      { cost: sc(30), workers: 3, energy: 2, produces: { schrott: 6 } },
      { cost: sc(80, { bauteile: 20 }), workers: 5, energy: 3.6, produces: { schrott: 13.2 } },
      { cost: { bauteile: 60, legierung: 18 }, workers: 9, energy: 6, produces: { schrott: 24 } },
    ], { depositKind: 'schrotthalde', startUnlocked: true }),
    b('werkstatt', 'produktion', [2, 3], 'lot', [
      { cost: sc(45), workers: 3, energy: 3, produces: { bauteile: 2 }, consumes: { schrott: 6 } },
      { cost: sc(100, { bauteile: 20 }), workers: 5, energy: 5.4, produces: { bauteile: 4.4 }, consumes: { schrott: 13.2 } },
    ]),
    b('glashuette', 'produktion', [2, 3], 'lot', [{ cost: sc(60, { bauteile: 15 }), workers: 3, energy: 6, produces: { lichtglas: 1.5 }, consumes: { schrott: 6, wasser: 3 } }]),
    // ---- logistik
    b('depot', 'logistik', [2, 2], 'lot', [
      { cost: sc(25), storage: store(250, 120, 60, 30, 6) }, { cost: sc(80, { bauteile: 20 }), storage: store(700, 350, 175, 90, 18) },
      { cost: { bauteile: 50, legierung: 26 }, storage: store(1800, 900, 450, 225, 45) },
    ], { startUnlocked: true }),
    b('zisterne', 'logistik', [2, 2], 'lot', [{ cost: sc(25), storage: { wasser: 300 } }, { cost: sc(80, { bauteile: 12 }), storage: { wasser: 800 } }], { startUnlocked: true }),
    b('bahnstation', 'logistik', [3, 3], 'fixed', [{ cost: {}, workers: 2, energy: 10 }]),
    // ---- wissen
    b('archiv', 'wissen', [2, 2], 'lot', [
      { cost: sc(50, { bauteile: 10 }), workers: 2, energy: 1, produces: { wissen: 0.8 } },
      { cost: { bauteile: 50, lichtglas: 16 }, workers: 4, energy: 1.8, produces: { wissen: 1.8 } },
    ], { unlockWhen: { k: 'echos', min: 1 } }),
    b('labor', 'wissen', [3, 3], 'lot', [{ cost: { legierung: 24, lichtglas: 36, bauteile: 50 }, workers: 6, energy: 10, produces: { wissen: 4 } }]),
    b('schule', 'wissen', [3, 3], 'lot', [{ cost: { bauteile: 60, lichtglas: 20, legierung: 10 }, workers: 4, energy: 2, service: { kind: 'schule', capacity: 400 }, mods: [{ stat: 'output', op: 'mul', value: 0.03 }] }]),
    // ---- erkundung
    b('kundschafterposten', 'erkundung', [2, 2], 'lot', [
      { cost: sc(40), energy: 1, teamSlots: 1, gearTier: 0 }, { cost: { bauteile: 40, lichtglas: 13 }, energy: 1.8, teamSlots: 2, gearTier: 1 },
      { cost: { legierung: 40, photonik: 13 }, energy: 3, teamSlots: 3, gearTier: 2 },
    ]),
    b('funkturm', 'erkundung', [1, 1], 'lot', [{
      cost: { bauteile: 30, lichtglas: 10 }, workers: 1, energy: 3,
      mods: [{ stat: 'zuzugRate', op: 'mul', value: 0.25 }], modsEach: [{ stat: 'zuzugRate', op: 'mul', value: 0.1 }], maxStack: 3,
    }]),
    // ---- gemeinschaft
    b('laternenplatz', 'gemeinschaft', [2, 2], 'lot', [
      { cost: sc(45), light: { core: 0, bright: 2, dim: 4, draw: 3 }, aura: [{ kind: 'kultur', strength: 1, radius: 4 }] },
      { cost: { bauteile: 26, lichtglas: 6 }, light: { core: 0, bright: 3, dim: 5, draw: 4 }, aura: [{ kind: 'kultur', strength: 2, radius: 5 }] },
    ]),
    b('marktplatz', 'gemeinschaft', [3, 3], 'lot', [
      { cost: sc(80, { bauteile: 20 }), workers: 2, aura: [{ kind: 'kultur', strength: 2, radius: 6 }], mods: [{ stat: 'edictSlots', op: 'add', value: 1 }] },
      { cost: { bauteile: 80, lichtglas: 26 }, workers: 4, aura: [{ kind: 'kultur', strength: 3, radius: 8 }], mods: [{ stat: 'edictSlots', op: 'add', value: 2 }] },
    ]),
    b('tauschposten', 'gemeinschaft', [2, 3], 'coast', [{ cost: { bauteile: 60, legierung: 15 }, workers: 2, mods: [{ stat: 'tradeRatio', op: 'min', value: 2 }] }]),
    b('gartendeck', 'gemeinschaft', [3, 3], 'slot', [{ cost: { legierung: 150, photonik: 40, kernzellen: 1 }, workers: 20, produces: { nahrung: 30 }, aura: [{ kind: 'gruen', strength: 2, radius: 2 }] }], { districts: ['wabe'], jobClass: 'versorgung' }),
    b('lichtdeck', 'gemeinschaft', [3, 3], 'slot', [{ cost: { legierung: 150, photonik: 40, kernzellen: 1 }, workers: 4, light: { core: 4, bright: 8, dim: 12, draw: 60, slotBoost: 4 } }], { districts: ['wabe'] }),
    b('garten_der_namen', 'gemeinschaft', [3, 3], 'lot', [{ cost: { bauteile: 200, lichtglas: 60 }, mods: [{ stat: 'zuversicht', op: 'add', value: 3 }] }], { maxCount: 1 }),
    b('schwellenhaus', 'gemeinschaft', [3, 3], 'lot', [{ cost: { legierung: 600, photonik: 250, kernzellen: 30, lichtglas: 400 }, workers: 4 }], { maxCount: 1 }),
    b('wunder', 'gemeinschaft', [4, 4], 'fixed', [1, 2, 3, 4, 5].map((n) => ({ cost: {}, leuchtkraft: n * 200 })), { variants: 6, visual: { family: 'mega', height: [3, 5, 7, 9, 12] } }),
    // ---- dekor
    b('gruenflaeche', 'dekor', [1, 1], 'lot', [{ cost: sc(5), leuchtkraft: 2, aura: [{ kind: 'gruen', strength: 1, radius: 2 }] }], { startUnlocked: true }),
    b('musterlampe', 'dekor', [1, 1], 'lot', [{ cost: { bauteile: 10, lichtglas: 4 }, leuchtkraft: 8 }], { variants: 12 }),
    b('lichtskulptur', 'dekor', [1, 1], 'lot', [{ cost: { bauteile: 20, lichtglas: 8 }, leuchtkraft: 15 }], { variants: 6 }),
    b('fundsockel', 'dekor', [1, 1], 'lot', [{ cost: { bauteile: 15 }, leuchtkraft: 10 }]),
  ];
  const out = {} as Record<BuildingId, BuildingDef>;
  for (const def of list) out[def.id] = def;
  // Every other id exists as a locked 1x1 placeholder so that Record<BuildingId, …> is complete.
  for (const id of BUILDING_IDS) if (!out[id]) out[id] = b(id, 'dekor', [1, 1], 'lot', [{ cost: sc(10), leuchtkraft: 1 }]);
  return out;
}

const DISTRICT_ROWS: [DistrictId, number, [number, number, number, number], number, number, Partial<DistrictDef>][] = [
  ['laternenviertel', 1, [44, 46, 40, 40], 7, 1.0, {}],
  ['glashafen', 2, [36, 86, 56, 30], 1, 1.15, { waterRows: 10 }],
  ['athenaeum', 3, [84, 50, 36, 36], 4, 0.95, { elevation: 2, mods: [{ stat: 'greeneryGrowth', op: 'mul', value: 1, district: 'athenaeum' }] }],
  ['sohle', 4, [8, 46, 36, 40], 12, 1.3, { elevation: -3, solarFactor: 0, phiOverride: 1.25 }],
  ['wabe', 5, [8, 6, 38, 40], 9, 1.15, {}],
  ['lichthof', 6, [46, 14, 36, 32], 2, 1.2, { minBuildable: 0.25, ruinsProtected: true, mods: [{ stat: 'auraStrength', op: 'mul', value: 0.5, aura: 'kultur', district: 'lichthof' }] }],
  ['anker', 7, [82, 6, 38, 40], 11, 1.3, {
    floodFactor: 2, windFactor: 1.5, solarFactor: 1.25,
    weather: { kinds: [
      { id: 'klar', weight: 40, solar: 1.4, wind: 0.6, pressure: 1 }, { id: 'wechselhaft', weight: 35, solar: 1, wind: 1, pressure: 1 }, { id: 'sturm', weight: 25, solar: 0.3, wind: 2.2, pressure: 1.25 },
    ] },
  }],
];
const CHAPTER_PROJECTS: MegaprojectId[] = ['mp_altfeuer', 'mp_molenfeuer', 'mp_sternwarte', 'mp_schleife', 'mp_wabenkern', 'mp_halle', 'mp_anker'];
const PALETTE = [0xffb347, 0x4fd1b0, 0xbfd8ff, 0xff7a3d, 0x7fd97a, 0xffe9a8, 0xe6eef8];

function makeDistricts(): Record<DistrictId, DistrictDef> {
  const out = {} as Record<DistrictId, DistrictDef>;
  DISTRICT_ROWS.forEach(([id, chapter, r, nr, pBase, extra], i) => {
    out[id] = {
      id, chapter, rect: { x: r[0], y: r[1], w: r[2], h: r[3] },
      altfeuer: { nr, site: { x: r[0] + Math.floor(r[2] / 2) - 2, y: r[1] + Math.floor(r[3] / 2) - 2 } },
      pBase, solarFactor: 1, windFactor: 1, floodFactor: 1, elevation: 0, minBuildable: 0.45, mods: [],
      megaproject: CHAPTER_PROJECTS[i]!,
      landmarks: [LANDMARK_IDS[i * 3]!, LANDMARK_IDS[i * 3 + 1]!, LANDMARK_IDS[i * 3 + 2]!],
      ruinWeights: { wohnblock: 3, halle: 2, turm: 1 },
      counts: {
        rubble: 70, ruins: id === 'lichthof' ? 24 : 14, schrotthalden: 3, quellen: id === 'laternenviertel' ? 1 : id === 'sohle' ? 3 : 2, echoSites: 3,
        special: id === 'sohle' ? { waermeschacht: 2, alte_zisterne: 1 } : id === 'wabe' ? { fruchthof: 1 } : {},
      },
      palette: { accent: PALETTE[i]!, ground: 0x1a2740, ruin: 0x26375a },
      ...extra,
    };
  });
  return out;
}

function makeLandmarks(): Record<LandmarkId, LandmarkDef> {
  const out = {} as Record<LandmarkId, LandmarkDef>;
  LANDMARK_IDS.forEach((id, i) => {
    const district = DISTRICTS[Math.floor(i / 3)]!;
    const k = 1 + Math.floor(i / 3);
    out[id] = {
      id, district, size: i % 3 === 0 ? [4, 4] : [3, 3], height: 4 + (i % 3),
      stages: [
        { cost: { schrott: 40 * k }, seconds: 30 }, { cost: { schrott: 60 * k, bauteile: 10 * k }, seconds: 60 }, { cost: { bauteile: 30 * k }, seconds: 90 },
      ],
      purposes: {
        a: { mods: [{ stat: 'lightDraw', op: 'mul', value: -0.1, district }], aura: { kind: 'kultur', strength: 1, radius: 5 } },
        b: { mods: [{ stat: 'output', op: 'mul', value: 0.1, district, category: 'produktion' }], effects: [{ k: 'res', bundle: { wissen: 20 } }] },
      },
      leuchtkraft: 120,
    };
  });
  out.zollhaus.purposes.a = { mods: [{ stat: 'tradeRatio', op: 'min', value: 1.5 }] };
  out.wetterstation.purposes.a = { mods: [{ stat: 'forecastDays', op: 'add', value: 2 }] };
  return out;
}

function makeMegaprojects(): Record<MegaprojectId, MegaprojectDef> {
  const out = {} as Record<MegaprojectId, MegaprojectDef>;
  const wunderDistricts: DistrictId[] = ['laternenviertel', 'glashafen', 'wabe', 'athenaeum', 'sohle', 'anker'];
  MEGAPROJECT_IDS.forEach((id, i) => {
    if (i < 7) {
      const district = DISTRICTS[i]!;
      const k = i + 1;
      const n = id === 'mp_wabenkern' ? 6 : id === 'mp_sternwarte' ? 3 : 2;
      out[id] = {
        id, kind: 'chapter', district, chapter: k, size: [4, 4], height: 8,
        stages: Array.from({ length: n }, (_, s) => ({
          cost: { schrott: 60 * k * (s + 1), bauteile: 10 * k * (s + 1) },
          effects: s === 0 ? (district === 'laternenviertel' ? [{ k: 'beaconLevel' as const, level: 2 }] : [{ k: 'igniteAltfeuer' as const, id: district }]) : [],
          mods: [{ stat: 'leuchtkraft' as const, op: 'add' as const, value: 50 }],
        })),
      };
    } else {
      const district = wunderDistricts[i - 7]!;
      out[id] = {
        id, kind: 'wunder', district, chapter: 8, size: [4, 4], height: 12, requires: { k: 'ending' },
        stages: Array.from({ length: 5 }, (_, s) => ({
          cost: { legierung: 200 * (s + 1), photonik: 50 * (s + 1) }, effects: s === 4 ? [{ k: 'pool' as const, id: 'pool_wunder' as const, add: 20 }] : [],
          mods: [{ stat: 'leuchtkraft' as const, op: 'add' as const, value: 100 }],
        })),
      };
    }
  });
  // mp_altfeuer stage 2 carries a deed (Tat) and opens a pool; mp_sternwarte's last stage is the Dunkelstunde stage.
  out.mp_altfeuer.stages[1] = {
    cost: { bauteile: 30 }, requires: { k: 'building', id: 'archiv' }, focus: { k: 'building', id: 'archiv' },
    effects: [{ k: 'pool', id: 'pool_k1_gefundene' }, { k: 'unlockFeature', id: 'stars' }], mods: [{ stat: 'crews', op: 'add', value: 1 }],
  };
  return out;
}

function makeResearch(): ResearchDef[] {
  const r = (id: string, branch: ResearchDef['branch'], tier: number, cost: number, row: number, extra: Partial<ResearchDef> = {}): ResearchDef =>
    ({ id, branch, tier, cost, effects: [], mods: [], pos: [tier, row], ...extra });
  return [
    r('li1', 'licht', 1, 40, 0, { effects: [{ k: 'unlockFeature', id: 'nightModes' }] }),
    r('li2', 'licht', 2, 90, 0, { requires: ['li1'], blueprint: 'bp_relais', effects: [{ k: 'unlockBuilding', id: 'lichtrelais' }] }),
    r('li3', 'licht', 2, 120, 1, { requires: ['li1'], effects: [{ k: 'unlockFeature', id: 'sealing' }, { k: 'unlockFeature', id: 'pressureOverlay' }] }),
    r('en1', 'energie', 1, 50, 0, { datenkerne: 2, effects: [{ k: 'unlockBuilding', id: 'brennkammer' }] }),
    r('le2', 'leben', 1, 60, 0, { effects: [{ k: 'unlockBuilding', id: 'wohnmodul' }], mods: [{ stat: 'housingCapacity', op: 'mul', value: 0.05 }] }),
    r('ha1', 'handwerk', 1, 30, 0, { effects: [{ k: 'unlockBuilding', id: 'werkstatt' }] }),
    r('ha2', 'handwerk', 2, 200, 0, { requires: ['ha1'], datenkerne: 3, story: true, effects: [{ k: 'maxLevel', level: 2 }] }),
    r('ha7', 'handwerk', 4, 900, 0, { requires: ['ha2'], datenkerne: 4, story: true, effects: [{ k: 'maxLevel', level: 3 }] }),
    r('ex1', 'erkundung', 1, 50, 0, { mods: [{ stat: 'expLoot', op: 'mul', value: 0.1 }] }),
    r('er1', 'erinnerung', 1, 80, 0, { gate: { k: 'splitter', min: 1 }, mods: [{ stat: 'echoWissen', op: 'mul', value: 0.2 }] }),
    r('vf_ertrag', 'handwerk', 7, 400, 3, { repeatable: { costMul: 1.5, dkEvery: 2 }, mods: [{ stat: 'output', op: 'mul', value: 0.02 }] }),
  ];
}

function makeRanks(): RankRewardDef[] {
  const ranks: RankRewardDef[] = Array.from({ length: 51 }, () => ({ effects: [] }));
  ranks[3] = { effects: [{ k: 'unlockBuilding', id: 'baumreihe' }] };
  ranks[4] = { effects: [], mods: [{ stat: 'funkenCap', op: 'add', value: 5 }] };
  ranks[5] = { effects: [], mods: [{ stat: 'crews', op: 'add', value: 1 }] };
  return ranks;
}

export function makeTestBalance(): BalanceDef {
  return {
    lightEfficiency: [0, 0.7, 1, 1.15],
    phi: { tag: 1, daemmerung: 1.25, nacht: 1.5, morgengrauen: 1.25 },
    softNights: 3, softNightPhi: 1.25,
    solarByPhase: { tag: 1, daemmerung: 0.5, nacht: 0, morgengrauen: 0.5 },
    windByPhase: { tag: 0.8, daemmerung: 1.2, nacht: 1.3, morgengrauen: 1.2 },
    tideMin: 0.4, tideMax: 1.6,
    pressureSpan: [1.25, 0.5],
    floodPressure: 4 / 3,
    floodIntervalDays: [5, 8],
    dimFactor: 0.4,
    batteryEfficiency: 0.9,
    consumption: { nahrung: 0.15, wasser: 0.1, energy: 0.03 },
    workforceShare: 0.5,
    zuversicht: {
      base: 40, speedPerMin: 3, prodBase: 0.85, prodPerPoint: 0.003, zuzugLo: 40, zuzugSpan: 30,
      shortage: 25, varietyPer: 3, varietyMax: 9, varietyShare: 0.15, comfortPer: 5, comfortMax: 20, crowdPerPct: 0.5, crowdMax: 15,
      lightBright: 10, lightRadiant: 5, lightDark: 15, auraPer: 4, auraMax: 2, rauchMax: 8, klinik: 5, kantine: 3, schule: 2,
      idleShare: 0.25, idle: 4, overworkShare: 1.15, overwork: 4, aufbruch: 75, aufbruchLeave: 72, aufbruchFunken: 0.1,
      rueckzug: 30, rueckzugEnd: 35, rueckzugShare: 0.2, floodHeld: 5, floodLost: -3,
    },
    zuzugSecondsPerResident: 30,
    buildSecondsByArea: [{ maxArea: 4, seconds: 8 }, { maxArea: 6, seconds: 20 }, { maxArea: 9, seconds: 45 }, { maxArea: 16, seconds: 90 }],
    levelGates: { level2: 'ha2', level3: 'ha7' },
    refund: { fullSeconds: 60, partial: 0.75 },
    crewsBase: 2,
    buildQueueMax: 12,
    helperSecondsPerRubble: 20,
    preserve: { costShare: 0.4, seconds: [90, 240], lkPerCell: 8, auraRadius: 2, einzug: { costMul: 0.7, timeMul: 0.5 } },
    funken: {
      cap: 40, nightMul: 1.25, holdSeconds: 60,
      gains: {
        reveal10: 1, rubble2: 1, buildingHeld: 1, upgradeHeld: 2, ruin: 2, landmarkStage: 4, event: 3, expeditionBase: 4, expeditionPerTier: 1,
        research: 4, echo: 3, saumlicht: 3, milestone: 10, heldNight: 15,
      },
      rushSecondsPerFunke: 10,
      schub: { base: 6, perBuilding: 1, maxCost: 20, seconds: 180, mul: 2, max: 2 },
      eilmarsch: { cost: 10, pct: 25 }, zweiterBlick: 6,
      geistesblitz: { cost: 8, minutes: 3, minPerChapter: 10 },
      lichtpuls: { cost: 15, seconds: 45, radius: 1, pressureMul: 0.75, saum: [1, 2] },
    },
    trade: { ratio: 2, minRatio: 1.25, volumeShare: 0.1, offerRatio: 1.2, minOfferRatio: 1.1, offers: 3 },
    offline: { rate: 0.0625, hours: 8, minBatteryShare: 0.4 },
    rank: {
      lkPerRankSq: 28, flatFrom: 30, flatStep: 1500, max: 50,
      lk: { lit: 1, resident: 4, landmark: 120, quelle: 60, preservedCell: 8, research: 25, echo: 15, alltag: 5, ring: 300, meister: 400, wunderStage: 1000 },
    },
    research: { queue: 5, echoWissen: [15, 15, 40, 90, 160, 250, 350, 450], alltagShare: 0.2, notesShare: 0.18, ruinSalvage: 3, ruinPreserve: 6, landmarkStage: 12 },
    wunder: { partShare: 0.05, partMaxShare: 0.3, partChance: 0.25 },
    heimkehrer: { ringBase: 60, ringStep: 10, ringMax: 150 },
    kerze: { lightDraw: -0.25, saumMul: 2, alltagChance: 0.6, zuversicht: 2 },
    catchUpFactor: 1.5,
    expedition: {
      checkBase: { leicht: 70, mittel: 50, schwer: 30 },
      perSkill: 8, perLeaderLevel: 1, perGear: 5, perExtraCrew: 3, maxExtraCrew: 3,
      supply: {
        knapp: { cost: 0.6, check: -10, licht: 2, proviant: 2 }, normal: { cost: 1, check: 0, licht: 4, proviant: 4 }, reichlich: { cost: 1.5, check: 10, licht: 6, proviant: 6 },
      },
      tierPenalty: 4, pechschutz: 10, clamp: [5, 95],
      scouts: 2, crewShareMax: 0.2, recallRefund: 0.5, notesSe: 4,
      supplyPerMemberMin: { nahrung: 0.3, wasser: 0.2 }, supplyMinutesCap: 60, lichtCostSchrott: 2,
      failRastPct: 20, streifzugLoot: 0.25, tierLoot: [40, 120, 250, 450, 750, 1050, 1300],
      xp: { base: 20, perTier: 10, perCheck: 5, leadPerMin: 1, curve: [100, 1.5] },
      injuryMinPerTier: 4, ring: { lootMul: 1.15, durMul: 1.1, supplyMul: 1.1, nodes: 5 },
    },
    quelle: {
      sealDays: 1, bedDays: 1, decay: 0.25, radius: [3, 5], guardRadius: 5,
      reward: [{ k: 'res', bundle: { datenkerne: 1 } }, { k: 'alltagsEcho' }],
      bedReward: [{ k: 'res', bundle: { datenkerne: 1 } }, { k: 'alltagsEcho' }],
      schlafstattZ: 1, schlafstattZMax: 6,
    },
    saumlicht: { perPhase: [1, 3], echoChance: 0.35, cap: 6, treibgutCap: 6, autoShare: 0.5 },
    softlock: { schrottBelow: 15, schrottPerMin: 2 },
    baseMods: [
      { stat: 'output', op: 'mul', value: 0.25, building: 'kondensator', phase: 'nacht' },
      { stat: 'output', op: 'mul', value: 1, building: 'kondensator', phase: 'flood' },
    ],
    depositBonus: {
      schrotthalde: { buildings: ['bergungshof'], mul: 1 }, waermeschacht: { buildings: ['geothermiesonde'], mul: 1 },
      alte_zisterne: { buildings: ['kondensator', 'zisterne'], mul: 1.5 }, fruchthof: { buildings: ['hydrokultur'], mul: 1.25 },
    },
    adjacency: [{ buildings: ['labor'], neighbours: ['labor', 'archiv', 'schule'], mulPer: 0.1, max: 0.3 }],
    se: { schrott: 1, wasser: 0.5, nahrung: 2, bauteile: 6, lichtglas: 10, legierung: 24, photonik: 55, kernzellen: 360, wissen: 4 },
    chapterTargetMinutes: [12, 75, 170, 220, 220, 240, 200, 200],
  };
}

const RES_TIERS: [ResourceId, number, boolean][] = [
  ['schrott', 0, true], ['wasser', 0, true], ['nahrung', 0, true], ['bauteile', 1, true], ['lichtglas', 1, true], ['legierung', 2, true],
  ['photonik', 3, true], ['kernzellen', 4, true], ['wissen', 0, false], ['datenkerne', 0, false], ['funken', 0, false],
];

export function makeTestCityContent(): CityContent {
  const resources = {} as Record<ResourceId, ResourceDef>;
  for (const [id, tier, storable] of RES_TIERS) resources[id] = { id, tier, storable };
  return {
    balance: makeTestBalance(),
    resources,
    buildings: makeBuildings(),
    districts: makeDistricts(),
    landmarks: makeLandmarks(),
    megaprojects: makeMegaprojects(),
    research: makeResearch(),
    edicts: [
      { id: 'lange_schichten', kind: 'erlass', mods: [{ stat: 'output', op: 'mul', value: 0.1, category: 'produktion' }, { stat: 'zuversicht', op: 'add', value: -3 }], look: 'werkslicht' },
      { id: 'neue_dunkelstunde', kind: 'brauch', requires: { k: 'chapter', min: 1 }, mods: [{ stat: 'zuversicht', op: 'add', value: 1 }], look: 'dunkelstunde', special: 'dunkelstunde' },
      { id: 'laternenlauf', kind: 'brauch', mods: [], look: 'laternenlauf', special: 'laternenlauf' },
    ],
    praegungen: [
      { id: 'laternenviertel_werkbank', district: 'laternenviertel', mods: [{ stat: 'output', op: 'mul', value: 0.05, district: 'laternenviertel', category: 'produktion' }], style: 1 },
      { id: 'laternenviertel_abendmarkt', district: 'laternenviertel', mods: [{ stat: 'zuversicht', op: 'add', value: 2, district: 'laternenviertel' }], style: 2 },
    ],
    verbuende: [{ id: 'rat_und_urkunde', parts: [{ landmark: 'ratssaal', purpose: 'a' }, { landmark: 'urkundenamt', purpose: 'a' }], mods: [{ stat: 'funkenGain', op: 'mul', value: 0.1 }] }],
    ranks: makeRanks(),
    achievements: [
      { id: 'erste_schritte', group: 'baumeister', req: { k: 'stat', id: 'builtTotal', min: 5 }, reward: [{ k: 'res', bundle: { wissen: 10 } }] },
      { id: 'meister_licht', group: 'lichtwart', req: { k: 'stat', id: 'litCellsMax', min: 500 } },
    ],
    difficulties: {
      gelassen: { mods: [{ stat: 'pressure', op: 'mul', value: -0.15 }] }, standard: { mods: [] }, fordernd: { mods: [{ stat: 'pressure', op: 'mul', value: 0.15 }] },
    },
    accents: [
      { id: 'bernstein', color: 0xffb347 }, { id: 'glut', color: 0xff7a3d }, { id: 'koralle', color: 0xff6b8b }, { id: 'violett', color: 0x9b8cff },
      { id: 'eisblau', color: 0x6fb8ff }, { id: 'zyan', color: 0x3de8f0 }, { id: 'mint', color: 0x6df2b0 }, { id: 'weissgold', color: 0xffe9c4 },
    ],
    ruinArchetypes: [
      { id: 'wohnblock', sizes: [[2, 2], [2, 3]], height: [2, 5], salvage: { schrott: 40, bauteile: 4 }, seconds: 30, preserveAura: 'kultur' },
      { id: 'halle', sizes: [[3, 3], [3, 4]], height: [2, 3], salvage: { schrott: 90, bauteile: 10 }, seconds: 60, preserveAura: 'kultur' },
      { id: 'turm', sizes: [[2, 2]], height: [5, 9], salvage: { schrott: 60, lichtglas: 4 }, seconds: 45, preserveAura: 'gruen' },
    ],
  };
}
