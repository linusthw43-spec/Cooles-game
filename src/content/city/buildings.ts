// content-city: all 61 buildings (GAME_DESIGN 6.2 and 8.1–8.8). Costs are per level ("Stufe 1 | +Stufe 2 | +Stufe 3"), rates per minute at 100 %.
// Unlock ownership follows ARCHITECTURE 5.2a: research, megaproject stages and ranks unlock here; hausboot, labor, zehrlampe,
// schwellenhaus, garten_der_namen and fundsockel are unlocked by content-story and therefore carry no unlock of their own.
import type { BuildCategory, BuildingDef, BuildingId, BuildingLevelDef, Bundle, LightSpec, VisualFamily } from '../../core';

type Lv = Partial<BuildingLevelDef> & { cost: Bundle };
type Extra = Partial<Omit<BuildingDef, 'id' | 'category' | 'size' | 'placement' | 'levels' | 'visual'>>;
type Placement = BuildingDef['placement'];

/** Build time by footprint (8.0): up to 4 cells 8 s, 6 cells 20 s, 9 cells 45 s, 16 cells 90 s. */
function buildSeconds(size: readonly [number, number]): number {
  const area = size[0] * size[1];
  return area <= 4 ? 8 : area <= 6 ? 20 : area <= 9 ? 45 : 90;
}

function b(
  id: BuildingId, category: BuildCategory, size: readonly [number, number], placement: Placement,
  family: VisualFamily, height: readonly number[], levels: Lv[], extra: Extra = {},
): BuildingDef {
  const staffed = levels.some((l) => (l.workers ?? 0) > 0);
  const jobClass: BuildingDef['jobClass'] = !staffed ? 'none' : category === 'versorgung' ? 'versorgung' : category === 'produktion' ? 'produktion' : 'dienste';
  return {
    id, category, size, placement, jobClass,
    levels: levels.map((l) => ({ buildSeconds: buildSeconds(size), workers: 0, energy: 0, ...l })),
    visual: { family, height },
    ...extra,
  };
}

const light = (core: number, bright: number, dim: number, draw: number): LightSpec => ({ core, bright, dim, draw });
const rauch = (radius: number): NonNullable<BuildingLevelDef['aura']> => [{ kind: 'rauch', strength: 1, radius }];
const gruen = (strength: number, radius: number): NonNullable<BuildingLevelDef['aura']> => [{ kind: 'gruen', strength, radius }];
const kultur = (strength: number, radius: number): NonNullable<BuildingLevelDef['aura']> => [{ kind: 'kultur', strength, radius }];
/** Depot storage (8.6): Schrott and Nahrung share the first column; Bauteile and Lichtglas the second. */
const depotStore = (a: number, bl: number, le: number, ph: number, kz: number): Bundle =>
  ({ schrott: a, nahrung: a, bauteile: bl, lichtglas: bl, legierung: le, photonik: ph, kernzellen: kz });
/** Base storage of the Unterschlupf (8.6). */
const homeStore = (a: number, bl: number, le: number, ph: number, kz: number): Bundle =>
  ({ schrott: a, wasser: a, nahrung: a, bauteile: bl, lichtglas: bl, legierung: le, photonik: ph, kernzellen: kz });
const ZWIELICHT_LIEBE: readonly [number, number, number, number] = [0, 1, 0.85, 0.7];

const LIST: BuildingDef[] = [
  // ------------------------------------------------------------------------------------------------ licht (6.2)
  b('leuchtfeuer', 'licht', [3, 3], 'fixed', 'light', [5, 6, 7.5, 9, 11], [
    { cost: {}, light: light(0, 4, 6, 0), generates: { e: 12, kind: 'firm' } },
    { cost: {}, light: light(0, 5, 7, 0), generates: { e: 16, kind: 'firm' } },
    { cost: {}, light: light(2, 6, 8, 0), generates: { e: 22, kind: 'firm' } },
    { cost: {}, light: light(3, 8, 10, 0), generates: { e: 30, kind: 'firm' } },
    { cost: {}, light: light(4, 10, 12, 0), generates: { e: 40, kind: 'firm' } },
  ]),
  b('altfeuer', 'licht', [3, 3], 'fixed', 'light', [6], [{ cost: {}, light: light(2, 6, 8, 0), generates: { e: 6, kind: 'firm' } }]),
  b('lichtquell', 'licht', [1, 1], 'fixed', 'light', [1.2], [{ cost: {}, light: light(1, 2, 3, 0), generates: { e: 6, kind: 'firm' } }]),
  b('schlafstatt', 'licht', [1, 1], 'fixed', 'green', [0.3], [{ cost: {} }]),
  b('lichtmast', 'licht', [1, 1], 'lot', 'light', [2.4], [{ cost: { schrott: 15 }, light: light(0, 1, 3, 1.5) }], { startUnlocked: true, convertTo: 'lichtrelais' }),
  b('lichtrelais', 'licht', [1, 1], 'lot', 'light', [3.4], [{ cost: { bauteile: 12, lichtglas: 6 }, light: light(0, 3, 5, 4) }]),
  b('lichtbogenturm', 'licht', [2, 2], 'lot', 'light', [7], [{ cost: { legierung: 20, photonik: 8 }, light: light(2, 6, 8, 12) }]),
  b('zehrlampe', 'licht', [1, 1], 'lot', 'light', [2.8], [{ cost: { bauteile: 20 }, light: light(0, 4, 6, 0) }], { maxCount: 3, restyle: false }),

  // ------------------------------------------------------------------------------------------------ energie (8.2)
  b('solarsegel', 'energie', [1, 2], 'lot', 'energy', [1.6, 2.2, 3], [
    { cost: { schrott: 30 }, generates: { e: 8, kind: 'solar' } },
    { cost: { schrott: 50, lichtglas: 10 }, generates: { e: 13, kind: 'solar' } },
    { cost: { bauteile: 26, lichtglas: 20, photonik: 5 }, generates: { e: 20, kind: 'solar' } },
  ], { startUnlocked: true }),
  b('brennkammer', 'energie', [2, 2], 'lot', 'energy', [2.6, 3.6], [
    { cost: { schrott: 40 }, workers: 1, generates: { e: 14, kind: 'firm', fuel: { schrott: 1.5 }, onDemand: true }, aura: rauch(3) },
    { cost: { schrott: 80, bauteile: 26 }, workers: 2, generates: { e: 24, kind: 'firm', fuel: { schrott: 2.2 }, onDemand: true }, aura: rauch(3) },
  ], { jobClass: 'produktion' }),
  b('speicherbank', 'energie', [1, 2], 'lot', 'energy', [1.4, 2, 2.8], [
    { cost: { schrott: 40 }, battery: 250 },
    { cost: { bauteile: 26, legierung: 10 }, battery: 700 },
    { cost: { legierung: 40, photonik: 13 }, battery: 1800 },
  ], { startUnlocked: true }),
  b('windfaenger', 'energie', [1, 1], 'lot', 'energy', [3.2, 4.2, 5.4], [
    { cost: { bauteile: 10 }, generates: { e: 6, kind: 'wind' } },
    { cost: { bauteile: 12, legierung: 8 }, generates: { e: 11, kind: 'wind' } },
    { cost: { legierung: 20, photonik: 6 }, generates: { e: 18, kind: 'wind' } },
  ]),
  b('gezeitenturbine', 'energie', [2, 3], 'water', 'energy', [1.2, 1.6, 2.2], [
    { cost: { legierung: 12, bauteile: 20 }, workers: 1, generates: { e: 28, kind: 'tide' } },
    { cost: { legierung: 52 }, workers: 2, generates: { e: 50, kind: 'tide' } },
    { cost: { legierung: 90, photonik: 20 }, workers: 3, generates: { e: 85, kind: 'tide' } },
  ], { jobClass: 'produktion' }),
  b('geothermiesonde', 'energie', [3, 3], 'deposit', 'energy', [3.5, 4.5, 6], [
    { cost: { legierung: 40, bauteile: 60, photonik: 6 }, workers: 4, generates: { e: 90, kind: 'firm' } },
    { cost: { legierung: 130, photonik: 26 }, workers: 6, generates: { e: 150, kind: 'firm' } },
    { cost: { legierung: 260, photonik: 65, kernzellen: 3 }, workers: 8, generates: { e: 240, kind: 'firm' } },
  ], { depositKind: 'waermeschacht', jobClass: 'produktion' }),
  b('lichtkernreaktor', 'energie', [4, 4], 'lot', 'energy', [5, 6.5], [
    { cost: { legierung: 200, photonik: 50, kernzellen: 4 }, workers: 8, generates: { e: 400, kind: 'firm', fuel: { kernzellen: 0.05 } } },
    { cost: { legierung: 450, photonik: 130, kernzellen: 13 }, workers: 12, generates: { e: 700, kind: 'firm', fuel: { kernzellen: 0.08 } } },
  ], { jobClass: 'produktion' }),
  b('kranzempfaenger', 'energie', [4, 4], 'fixed', 'mega', [9], [{ cost: {}, workers: 6, generates: { e: 800, kind: 'firm' } }], { jobClass: 'produktion' }),

  // ------------------------------------------------------------------------------------------------ versorgung (8.3)
  b('kondensator', 'versorgung', [2, 2], 'lot', 'industry', [2, 2.8, 3.8], [
    { cost: { schrott: 25 }, workers: 1, energy: 1, produces: { wasser: 5 } },
    { cost: { schrott: 80, bauteile: 12 }, workers: 2, energy: 1.8, produces: { wasser: 11 } },
    { cost: { bauteile: 40, lichtglas: 20, legierung: 6 }, workers: 3, energy: 3, produces: { wasser: 20 } },
  ], { startUnlocked: true }),
  b('hydrokultur', 'versorgung', [2, 3], 'lot', 'green', [1.8, 2.8, 4.4], [
    { cost: { schrott: 35 }, workers: 2, energy: 2, produces: { nahrung: 4 }, consumes: { wasser: 2 } },
    { cost: { schrott: 80, bauteile: 20 }, workers: 4, energy: 3.6, produces: { nahrung: 8.8 }, consumes: { wasser: 4.4 } },
    { cost: { bauteile: 50, lichtglas: 26, legierung: 8 }, workers: 7, energy: 6, produces: { nahrung: 16 }, consumes: { wasser: 8 } },
  ], { startUnlocked: true }),
  b('pilzkeller', 'versorgung', [2, 2], 'lot', 'green', [1.2, 1.6, 2.2], [
    { cost: { schrott: 30, bauteile: 5 }, workers: 2, produces: { nahrung: 3 }, lightPref: ZWIELICHT_LIEBE },
    { cost: { bauteile: 32 }, workers: 4, produces: { nahrung: 6.6 }, lightPref: ZWIELICHT_LIEBE },
    { cost: { bauteile: 50, legierung: 16 }, workers: 6, produces: { nahrung: 12 }, lightPref: ZWIELICHT_LIEBE },
  ]),
  b('algenbecken', 'versorgung', [2, 3], 'water', 'harbour', [0.8, 1.4, 2.4], [
    { cost: { bauteile: 30, lichtglas: 8 }, workers: 4, energy: 3, produces: { nahrung: 7 } },
    { cost: { bauteile: 65, legierung: 16 }, workers: 7, energy: 5.4, produces: { nahrung: 15.4 } },
    { cost: { legierung: 65, photonik: 10 }, workers: 12, energy: 9, produces: { nahrung: 28 } },
  ]),
  b('gewaechshaus', 'versorgung', [3, 3], 'lot', 'green', [3, 3.8, 5], [
    { cost: { lichtglas: 24, bauteile: 30, legierung: 6 }, workers: 5, energy: 6, produces: { nahrung: 10 }, consumes: { wasser: 4 }, aura: gruen(1, 3) },
    { cost: { lichtglas: 50, legierung: 40 }, workers: 9, energy: 10.8, produces: { nahrung: 22 }, consumes: { wasser: 8.8 }, aura: gruen(1, 3) },
    { cost: { legierung: 90, photonik: 26 }, workers: 15, energy: 18, produces: { nahrung: 40 }, consumes: { wasser: 16 }, aura: gruen(1, 3) },
  ]),
  // CONTRACT-GAP: "Küste oder Sohle" is not a placement kind; authored as a lot building restricted to the two districts
  b('wasserwerk', 'versorgung', [3, 3], 'lot', 'industry', [2.6, 3.4, 4.6], [
    { cost: { legierung: 20, bauteile: 30 }, workers: 4, energy: 12, produces: { wasser: 30 } },
    { cost: { legierung: 65, bauteile: 50 }, workers: 7, energy: 21.6, produces: { wasser: 66 } },
    { cost: { legierung: 130, photonik: 20 }, workers: 12, energy: 36, produces: { wasser: 120 } },
  ], { districts: ['glashafen', 'sohle'] }),
  b('kantine', 'versorgung', [2, 3], 'lot', 'civic', [2.2, 3, 4], [
    { cost: { schrott: 60, bauteile: 20 }, workers: 3, energy: 2, service: { kind: 'kantine', capacity: 80 } },
    { cost: { bauteile: 65, lichtglas: 13 }, workers: 5, energy: 3.6, service: { kind: 'kantine', capacity: 180 } },
    { cost: { legierung: 40, lichtglas: 40 }, workers: 9, energy: 6, service: { kind: 'kantine', capacity: 320 } },
  ], { jobClass: 'dienste' }),
  b('klinik', 'versorgung', [2, 3], 'lot', 'civic', [2.6, 3.4, 4.6], [
    { cost: { bauteile: 30, lichtglas: 10 }, workers: 4, energy: 4, service: { kind: 'klinik', capacity: 120 }, mods: [{ stat: 'injuryTime', op: 'mul', value: -0.5 }] },
    { cost: { bauteile: 65, legierung: 20 }, workers: 7, energy: 7.2, service: { kind: 'klinik', capacity: 260 }, mods: [{ stat: 'injuryTime', op: 'mul', value: -0.5 }] },
    { cost: { legierung: 65, photonik: 13 }, workers: 12, energy: 12, service: { kind: 'klinik', capacity: 480 }, mods: [{ stat: 'injuryTime', op: 'mul', value: -0.5 }] },
  ], { jobClass: 'dienste' }),

  // ------------------------------------------------------------------------------------------------ wohnen (8.4)
  b('unterschlupf', 'wohnen', [3, 3], 'fixed', 'habitat', [1.6, 3, 5.5], [
    { cost: {}, housing: { capacity: 6, comfort: 1 }, storage: homeStore(150, 60, 30, 15, 3) },
    { cost: { schrott: 80, bauteile: 15 }, housing: { capacity: 10, comfort: 2 }, storage: homeStore(300, 120, 60, 30, 6) },
    { cost: { bauteile: 80, legierung: 26 }, housing: { capacity: 16, comfort: 3 }, storage: homeStore(600, 240, 120, 60, 12) },
  ]),
  b('notquartier', 'wohnen', [2, 2], 'lot', 'habitat', [1.4], [{ cost: { schrott: 20 }, housing: { capacity: 4, comfort: 1 } }], { startUnlocked: true, convertTo: 'wohnmodul' }),
  b('wohnmodul', 'wohnen', [2, 2], 'lot', 'habitat', [1.8, 3.2, 5.6], [
    { cost: { schrott: 30, bauteile: 8 }, housing: { capacity: 8, comfort: 2 } },
    { cost: { bauteile: 26, lichtglas: 8 }, housing: { capacity: 14, comfort: 2 } },
    { cost: { legierung: 26, lichtglas: 13 }, housing: { capacity: 22, comfort: 3 } },
  ]),
  b('hausboot', 'wohnen', [2, 2], 'water', 'harbour', [1.2, 1.6, 2], [
    { cost: { bauteile: 20, lichtglas: 4 }, housing: { capacity: 10, comfort: 2 } },
    { cost: { bauteile: 40, lichtglas: 13 }, housing: { capacity: 16, comfort: 3 } },
    { cost: { legierung: 26, lichtglas: 20 }, housing: { capacity: 24, comfort: 3 } },
  ]),
  b('wohnturm', 'wohnen', [3, 3], 'lot', 'habitat', [6, 9, 13], [
    { cost: { legierung: 30, lichtglas: 20, bauteile: 40 }, housing: { capacity: 60, comfort: 3 } },
    { cost: { legierung: 80, lichtglas: 50 }, housing: { capacity: 95, comfort: 3 } },
    { cost: { legierung: 130, photonik: 20 }, housing: { capacity: 140, comfort: 4 } },
  ]),
  b('wabensegment', 'wohnen', [3, 3], 'slot', 'habitat', [4, 4.4, 5], [
    { cost: { legierung: 150, photonik: 40, kernzellen: 2 }, housing: { capacity: 200, comfort: 4 } },
    { cost: { legierung: 320, photonik: 80, kernzellen: 5 }, housing: { capacity: 320, comfort: 4 } },
    { cost: { legierung: 520, photonik: 130, kernzellen: 10 }, housing: { capacity: 460, comfort: 5 } },
  ], { districts: ['wabe'] }),

  // ------------------------------------------------------------------------------------------------ produktion (8.5)
  b('bergungshof', 'produktion', [3, 3], 'deposit', 'industry', [2.4, 3.2, 4.4], [
    { cost: { schrott: 30 }, workers: 3, energy: 2, produces: { schrott: 6 } },
    { cost: { schrott: 80, bauteile: 20 }, workers: 5, energy: 3.6, produces: { schrott: 13.2 } },
    { cost: { bauteile: 60, legierung: 18 }, workers: 9, energy: 6, produces: { schrott: 24 } },
  ], { depositKind: 'schrotthalde', startUnlocked: true }),
  b('werkstatt', 'produktion', [2, 3], 'lot', 'industry', [2.2, 3, 4], [
    { cost: { schrott: 45 }, workers: 3, energy: 3, produces: { bauteile: 2 }, consumes: { schrott: 6 } },
    { cost: { schrott: 100, bauteile: 20 }, workers: 5, energy: 5.4, produces: { bauteile: 4.4 }, consumes: { schrott: 13.2 } },
    { cost: { bauteile: 50, legierung: 22 }, workers: 9, energy: 9, produces: { bauteile: 8 }, consumes: { schrott: 24 } },
  ]),
  b('glashuette', 'produktion', [2, 3], 'lot', 'industry', [2.6, 3.4, 4.4], [
    { cost: { schrott: 60, bauteile: 15 }, workers: 3, energy: 6, produces: { lichtglas: 1.5 }, consumes: { schrott: 6, wasser: 3 } },
    { cost: { bauteile: 50, lichtglas: 14 }, workers: 5, energy: 10.8, produces: { lichtglas: 3.3 }, consumes: { schrott: 13.2, wasser: 6.6 } },
    { cost: { bauteile: 80, legierung: 40 }, workers: 9, energy: 18, produces: { lichtglas: 6 }, consumes: { schrott: 24, wasser: 12 } },
  ]),
  b('schmelzwerk', 'produktion', [3, 3], 'lot', 'industry', [3.4, 4.6, 6], [
    { cost: { schrott: 120, bauteile: 40 }, workers: 5, energy: 15, produces: { legierung: 1.5 }, consumes: { schrott: 12, bauteile: 1.5 }, aura: rauch(4) },
    { cost: { bauteile: 100, legierung: 20 }, workers: 9, energy: 27, produces: { legierung: 3.3 }, consumes: { schrott: 26.4, bauteile: 3.3 }, aura: rauch(4) },
    { cost: { legierung: 100, photonik: 14 }, workers: 15, energy: 45, produces: { legierung: 6 }, consumes: { schrott: 48, bauteile: 6 }, aura: rauch(4) },
  ]),
  b('photoniklabor', 'produktion', [3, 3], 'lot', 'science', [3, 3.8, 5], [
    { cost: { legierung: 24, lichtglas: 24, bauteile: 30 }, workers: 6, energy: 20, produces: { photonik: 0.8 }, consumes: { lichtglas: 1.6, bauteile: 1.6 } },
    { cost: { legierung: 65, photonik: 8 }, workers: 11, energy: 36, produces: { photonik: 1.76 }, consumes: { lichtglas: 3.52, bauteile: 3.52 } },
    { cost: { legierung: 150, photonik: 28, kernzellen: 1 }, workers: 18, energy: 60, produces: { photonik: 3.2 }, consumes: { lichtglas: 6.4, bauteile: 6.4 } },
  ]),
  b('kernschmiede', 'produktion', [4, 4], 'lot', 'science', [3.6, 4.6, 6], [
    { cost: { legierung: 110, photonik: 20 }, workers: 10, energy: 50, produces: { kernzellen: 0.2 }, consumes: { photonik: 0.4, legierung: 0.6 } },
    { cost: { legierung: 190, photonik: 28, kernzellen: 1 }, workers: 18, energy: 90, produces: { kernzellen: 0.44 }, consumes: { photonik: 0.88, legierung: 1.32 } },
    { cost: { legierung: 380, photonik: 80, kernzellen: 5 }, workers: 30, energy: 150, produces: { kernzellen: 0.8 }, consumes: { photonik: 1.6, legierung: 2.4 } },
  ]),
  // noise is authored as `rauch` (ARCHITECTURE 12.3)
  b('demontagewerk', 'produktion', [4, 4], 'lot', 'industry', [4, 5.2, 7], [
    { cost: { legierung: 40, bauteile: 60 }, workers: 8, energy: 20, produces: { schrott: 20 }, aura: rauch(4) },
    { cost: { legierung: 120, photonik: 12 }, workers: 14, energy: 36, produces: { schrott: 44 }, aura: rauch(4) },
    { cost: { legierung: 240, photonik: 40 }, workers: 24, energy: 60, produces: { schrott: 80 }, aura: rauch(4) },
  ]),

  // ------------------------------------------------------------------------------------------------ logistik (8.6)
  b('depot', 'logistik', [2, 2], 'lot', 'industry', [1.6, 2.4, 3.6], [
    { cost: { schrott: 25 }, storage: depotStore(250, 120, 60, 30, 6) },
    { cost: { schrott: 80, bauteile: 20 }, storage: depotStore(700, 350, 175, 90, 18) },
    { cost: { bauteile: 50, legierung: 26 }, storage: depotStore(1800, 900, 450, 225, 45) },
  ], { startUnlocked: true }),
  b('zisterne', 'logistik', [2, 2], 'lot', 'industry', [1.4, 2.2, 3.2], [
    { cost: { schrott: 25 }, storage: { wasser: 300 } },
    { cost: { schrott: 80, bauteile: 12 }, storage: { wasser: 800 } },
    { cost: { bauteile: 40, legierung: 20 }, storage: { wasser: 2000 } },
  ], { startUnlocked: true }),
  b('drohnenhub', 'logistik', [2, 2], 'lot', 'transit', [3.2], [{
    cost: { legierung: 30, photonik: 10 }, workers: 2, energy: 8,
    mods: [{ stat: 'buildTime', op: 'mul', value: -0.2 }, { stat: 'output', op: 'mul', value: 0.05, category: 'produktion' }],
  }]),
  b('bahnstation', 'logistik', [3, 3], 'fixed', 'transit', [3], [{ cost: {}, workers: 2, energy: 10 }]),

  // ------------------------------------------------------------------------------------------------ wissen (8.6)
  b('archiv', 'wissen', [2, 2], 'lot', 'science', [2.2, 3, 4], [
    { cost: { schrott: 50, bauteile: 10 }, workers: 2, energy: 1, produces: { wissen: 0.8 } },
    { cost: { bauteile: 50, lichtglas: 16 }, workers: 4, energy: 1.8, produces: { wissen: 1.8 } },
    { cost: { legierung: 40, photonik: 10 }, workers: 6, energy: 3, produces: { wissen: 3.2 } },
  ], { unlockWhen: { k: 'echos', min: 1 } }),
  b('labor', 'wissen', [3, 3], 'lot', 'science', [3, 4, 5.4], [
    { cost: { legierung: 24, lichtglas: 36, bauteile: 50 }, workers: 6, energy: 10, produces: { wissen: 4 } },
    { cost: { legierung: 80, photonik: 16 }, workers: 11, energy: 18, produces: { wissen: 8.8 } },
    { cost: { legierung: 180, photonik: 52, kernzellen: 1 }, workers: 18, energy: 30, produces: { wissen: 16 } },
  ]),
  b('schule', 'wissen', [3, 3], 'lot', 'civic', [2.6, 3.4, 4.6], [
    { cost: { bauteile: 60, lichtglas: 20, legierung: 10 }, workers: 4, energy: 2, service: { kind: 'schule', capacity: 400 }, mods: [{ stat: 'output', op: 'mul', value: 0.03 }, { stat: 'specialistXp', op: 'mul', value: 0.25 }] },
    { cost: { legierung: 52, photonik: 13 }, workers: 7, energy: 3.6, service: { kind: 'schule', capacity: 900 }, mods: [{ stat: 'output', op: 'mul', value: 0.06 }, { stat: 'specialistXp', op: 'mul', value: 0.25 }] },
    { cost: { legierung: 100, photonik: 32 }, workers: 12, energy: 6, service: { kind: 'schule', capacity: 1600 }, mods: [{ stat: 'output', op: 'mul', value: 0.09 }, { stat: 'specialistXp', op: 'mul', value: 0.25 }] },
  ]),

  // ------------------------------------------------------------------------------------------------ erkundung (8.6)
  b('kundschafterposten', 'erkundung', [2, 2], 'lot', 'transit', [2.4, 3.2, 4.4], [
    { cost: { schrott: 40 }, energy: 1, teamSlots: 1, gearTier: 0 },
    { cost: { bauteile: 40, lichtglas: 13 }, energy: 1.8, teamSlots: 2, gearTier: 1 },
    { cost: { legierung: 40, photonik: 13 }, energy: 3, teamSlots: 3, gearTier: 2 },
  ], { unlockWhen: { k: 'chapter', min: 1 } }),
  b('funkturm', 'erkundung', [1, 1], 'lot', 'transit', [5.5], [{
    cost: { bauteile: 30, lichtglas: 10 }, workers: 1, energy: 3,
    mods: [{ stat: 'zuzugRate', op: 'mul', value: 0.25 }], modsEach: [{ stat: 'zuzugRate', op: 'mul', value: 0.1 }], maxStack: 3,
  }]),

  // ------------------------------------------------------------------------------------------------ gemeinschaft (8.7)
  b('laternenplatz', 'gemeinschaft', [2, 2], 'lot', 'civic', [1.8, 3], [
    { cost: { schrott: 45 }, light: light(0, 2, 4, 3), aura: kultur(1, 4) },
    { cost: { bauteile: 26, lichtglas: 6 }, light: light(0, 3, 5, 4), aura: kultur(2, 5) },
  ], { unlockWhen: { k: 'chapter', min: 1 } }),
  b('marktplatz', 'gemeinschaft', [3, 3], 'lot', 'civic', [2, 2.8], [
    { cost: { schrott: 80, bauteile: 20 }, workers: 2, aura: kultur(2, 6), mods: [{ stat: 'edictSlots', op: 'add', value: 1 }] },
    { cost: { bauteile: 80, lichtglas: 26 }, workers: 4, aura: kultur(3, 8), mods: [{ stat: 'edictSlots', op: 'add', value: 2 }] },
  ], { unlockWhen: { k: 'chapter', min: 2 } }),
  b('tauschposten', 'gemeinschaft', [2, 3], 'coast', 'harbour', [2.6], [{
    cost: { bauteile: 60, legierung: 15 }, workers: 2, mods: [{ stat: 'tradeRatio', op: 'min', value: 2 }],
  }]),
  // Wabe as a plug-in puzzle (8.7): a radius of 3 from the centre of a 3×3 slot reaches the edge neighbours and not the diagonal ones
  b('gartendeck', 'gemeinschaft', [3, 3], 'slot', 'green', [3.6], [{
    cost: { legierung: 150, photonik: 40, kernzellen: 1 }, workers: 20, produces: { nahrung: 30 }, aura: gruen(2, 3),
  }], { districts: ['wabe'], jobClass: 'versorgung' }),
  b('lichtdeck', 'gemeinschaft', [3, 3], 'slot', 'light', [4.2], [{
    cost: { legierung: 150, photonik: 40, kernzellen: 1 }, workers: 4, light: { core: 4, bright: 8, dim: 12, draw: 60, slotBoost: 4 },
  }], { districts: ['wabe'] }),
  b('garten_der_namen', 'gemeinschaft', [3, 3], 'lot', 'green', [1.6], [{
    cost: { bauteile: 200, lichtglas: 60 }, mods: [{ stat: 'zuversicht', op: 'add', value: 3 }],
  }], { maxCount: 1, restyle: false }),
  b('schwellenhaus', 'gemeinschaft', [3, 3], 'lot', 'civic', [5], [{
    cost: { legierung: 600, photonik: 250, kernzellen: 30, lichtglas: 400 }, workers: 4,
  }], { maxCount: 1, restyle: false }),
  b('wunder', 'gemeinschaft', [4, 4], 'fixed', 'mega', [5, 8, 11, 14, 18], [{ cost: {} }, { cost: {} }, { cost: {} }, { cost: {} }, { cost: {} }], { variants: 6 }),

  // ------------------------------------------------------------------------------------------------ dekor (8.8): no game strength, only Leuchtkraft and looks
  b('gruenflaeche', 'dekor', [1, 1], 'lot', 'green', [0.4], [{ cost: { schrott: 5 }, leuchtkraft: 2, aura: gruen(1, 2) }], { unlockWhen: { k: 'chapter', min: 1 }, restyle: false }),
  b('baumreihe', 'dekor', [1, 2], 'lot', 'green', [2.6], [{ cost: { schrott: 12 }, buildSeconds: 8, leuchtkraft: 5, aura: gruen(1, 2) }], { variants: 3, restyle: false }),
  b('leuchtbanner', 'dekor', [1, 1], 'lot', 'deco', [3], [{ cost: { bauteile: 8 }, leuchtkraft: 6 }], { variants: 3 }),
  b('lichtskulptur', 'dekor', [1, 1], 'lot', 'deco', [2.4], [{ cost: { bauteile: 20, lichtglas: 8 }, leuchtkraft: 15 }], { variants: 6, restyle: false }),
  b('brunnen', 'dekor', [2, 2], 'lot', 'deco', [1.4], [{ cost: { bauteile: 30, lichtglas: 10 }, leuchtkraft: 20, aura: kultur(1, 3) }], { variants: 3, restyle: false }),
  b('musterlampe', 'dekor', [1, 1], 'lot', 'deco', [2.6], [{ cost: { bauteile: 10, lichtglas: 4 }, leuchtkraft: 8 }], { variants: 12, unlockWhen: { k: 'landmark', count: 1 }, restyle: false }),
  b('fundsockel', 'dekor', [1, 1], 'lot', 'deco', [1.2], [{ cost: { bauteile: 15 }, leuchtkraft: 10 }], { restyle: false }),
];

function toRecord(list: BuildingDef[]): Record<BuildingId, BuildingDef> {
  const out: Partial<Record<BuildingId, BuildingDef>> = {};
  for (const def of list) out[def.id] = def;
  return out as Record<BuildingId, BuildingDef>;
}

export const buildings: Record<BuildingId, BuildingDef> = toRecord(LIST);
