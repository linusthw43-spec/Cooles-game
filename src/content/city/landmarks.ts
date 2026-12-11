// content-city: the 21 landmarks with staged restoration and two purposes each, and the Verbünde of the Lichthof (GAME_DESIGN 9.2).
import type { Bundle, DistrictId, GoodId, LandmarkDef, LandmarkId, Modifier, PurposeDef, StageDef, VerbundDef } from '../../core';
import { balance } from './balance';
import { districts } from './districts';
import { MID_INCOME_SE } from './style';

// A landmark costs 15–25 minutes of the income of its chapter (9.1), spread over three stages that grow (25 / 35 / 40 %).
const STAGE_SHARE: readonly number[] = [0.25, 0.35, 0.4];
const STAGE_SECONDS: readonly number[] = [60, 120, 180];
/** Goods of a restoration by district chapter, as shares of the SE value (the mix follows the production of the chapter). */
const RESTORE_MIX: readonly Partial<Record<GoodId, number>>[] = [
  { schrott: 0.6, bauteile: 0.4 },
  { schrott: 0.35, bauteile: 0.35, lichtglas: 0.3 },
  { schrott: 0.15, bauteile: 0.3, lichtglas: 0.25, legierung: 0.3 },
  { bauteile: 0.25, lichtglas: 0.2, legierung: 0.35, photonik: 0.2 },
  { bauteile: 0.2, lichtglas: 0.15, legierung: 0.35, photonik: 0.25, kernzellen: 0.05 },
  { bauteile: 0.15, lichtglas: 0.15, legierung: 0.35, photonik: 0.25, kernzellen: 0.1 },
  { bauteile: 0.15, lichtglas: 0.1, legierung: 0.35, photonik: 0.25, kernzellen: 0.15 },
];

function nice(n: number): number {
  if (n < 10) return Math.max(1, Math.round(n));
  if (n < 100) return Math.round(n / 5) * 5;
  return Math.round(n / 10) * 10;
}

function stages(district: DistrictId, minutes: number): readonly [StageDef, StageDef, StageDef] {
  const chapter = districts[district].chapter;
  const value = MID_INCOME_SE[chapter - 1]! * minutes;
  const mix = RESTORE_MIX[chapter - 1]!;
  const stage = (i: number): StageDef => {
    const cost: Bundle = {};
    for (const good of Object.keys(mix) as GoodId[]) cost[good] = nice((value * STAGE_SHARE[i]! * mix[good]!) / balance.se[good]);
    return { cost, seconds: STAGE_SECONDS[i]! };
  };
  return [stage(0), stage(1), stage(2)];
}

const m = (stat: Modifier['stat'], op: Modifier['op'], value: number, scope: Partial<Modifier> = {}): Modifier => ({ stat, op, value, ...scope });
const z = (value: number): Modifier => m('zuversicht', 'add', value);

interface Row { id: LandmarkId; district: DistrictId; size: readonly [number, number]; height: number; minutes: number; a: PurposeDef; b: PurposeDef }

const ROWS: Row[] = [
  // ---- Laternenviertel
  {
    id: 'lampenwerk', district: 'laternenviertel', size: [5, 5], height: 5, minutes: 25,
    // Werkhalle: Werkstätten +20 %, Relais und Bogentürme −15 % Kosten
    a: { mods: [m('output', 'mul', 0.2, { building: 'werkstatt' }), m('buildCost', 'mul', -0.15, { building: 'lichtrelais' }), m('buildCost', 'mul', -0.15, { building: 'lichtbogenturm' })] },
    // Bergungszentrale: Bergungshöfe +15 %, Bergungsertrag +25 %
    b: { mods: [m('output', 'mul', 0.15, { building: 'bergungshof' }), m('salvageYield', 'mul', 0.25)] },
  },
  {
    id: 'schleifenbahnhof', district: 'laternenviertel', size: [4, 8], height: 6, minutes: 22,
    a: { mods: [m('buildTime', 'mul', -0.2), m('crews', 'add', 1)] },                         // Lichtuhr
    b: { mods: [m('zuzugRate', 'mul', 0.25), z(2)] },                                         // Zettelwand
  },
  {
    id: 'wasserturm', district: 'laternenviertel', size: [3, 3], height: 9, minutes: 15,
    a: { mods: [m('storageCap', 'add', 1500, { resource: 'wasser' }), m('output', 'mul', 0.1, { resource: 'wasser' })] },   // Hochbehälter
    b: { mods: [m('output', 'mul', 0.2, { building: 'kondensator', phase: 'nacht' })] },      // Nebelfänger
  },
  // ---- Glashafen
  {
    id: 'trockendock', district: 'glashafen', size: [5, 8], height: 6, minutes: 25,
    a: { mods: [m('output', 'mul', 0.2, { resource: 'legierung' })] },                         // Werft
    b: { mods: [m('output', 'mul', 0.3, { building: 'algenbecken' })], aura: { kind: 'gruen', strength: 1, radius: 8 } },   // Schwimmende Gärten
  },
  {
    id: 'kuehlhaus', district: 'glashafen', size: [4, 4], height: 5, minutes: 18,
    a: { mods: [m('storageCap', 'add', 2000, { resource: 'nahrung' }), m('expSupplyCost', 'mul', -0.2)] },   // Vorratsspeicher
    b: { mods: [z(4)] },                                                                       // Eisbad
  },
  {
    id: 'zollhaus', district: 'glashafen', size: [3, 4], height: 5, minutes: 16,
    a: { mods: [m('tradeRatio', 'min', 1.6), m('tradeOffers', 'add', 1)] },                    // Handelskontor
    b: { mods: [m('zuzugRate', 'mul', 0.25), m('expCheck', 'add', 5)] },                       // Lotsenfunk
  },
  // ---- Athenäum
  {
    id: 'hoersaalzentrum', district: 'athenaeum', size: [4, 5], height: 6, minutes: 22,
    a: { mods: [m('specialistXp', 'mul', 0.3)] },                                              // Akademie
    b: { mods: [z(4), m('edictSlots', 'add', 1)] },                                            // Bürgerforum
  },
  {
    id: 'lesesaal', district: 'athenaeum', size: [4, 4], height: 7, minutes: 20,
    // Tiefenarchiv »+3 Wi«: stat('wissenOutput', 1) is a factor on every Wissen flow in sim-economy, so an `add` of 3 would
    // quadruple all Wissen. Authored as +15 %, which is +3 Wi/min at the reference Wissen rate of chapters 3–4 (GAME_DESIGN 14).
    a: { mods: [m('wissenOutput', 'mul', 0.15)] },
    b: { mods: [m('echoWissen', 'mul', 0.5)] },                                                // Echolabor
  },
  {
    id: 'druckerei', district: 'athenaeum', size: [3, 4], height: 4, minutes: 16,
    a: { mods: [z(3)] },                                                                       // Stadtzeitung
    b: { mods: [m('output', 'mul', 0.15, { resource: 'photonik' })] },                         // Lehrwerkstatt
  },
  // ---- Sohle
  {
    id: 'zisterne_der_tausend_lampen', district: 'sohle', size: [5, 5], height: 4, minutes: 25,
    a: { mods: [m('energyOutput', 'mul', 0.25, { building: 'geothermiesonde' })] },            // Wärmetauscher
    b: { mods: [], aura: { kind: 'kultur', strength: 5, radius: 12 } },                        // Klanghalle
  },
  {
    id: 'ventilhalle', district: 'sohle', size: [4, 4], height: 5, minutes: 18,
    a: { mods: [m('pressure', 'mul', -0.15, { district: 'sohle' })] },                         // Schutzraum
    b: { mods: [z(3), m('echoWissen', 'mul', 0.25)] },                                         // Gedenkhalle
  },
  {
    id: 'markthoehle', district: 'sohle', size: [4, 6], height: 4, minutes: 20,
    a: { mods: [m('consumption', 'mul', -0.1, { resource: 'nahrung' })] },                     // Glutmarkt
    b: { mods: [m('tradeVolume', 'mul', 1)] },                                                 // Kiepenmarkt: Handelsmenge ×2
  },
  // ---- Wabe
  {
    id: 'palmenhaus', district: 'wabe', size: [6, 6], height: 7, minutes: 25,
    a: { mods: [z(2)], aura: { kind: 'kultur', strength: 4, radius: 10 } },                    // Festhalle
    // Saatgutbank: Anbau +20 %
    b: { mods: [m('output', 'mul', 0.2, { building: 'hydrokultur' }), m('output', 'mul', 0.2, { building: 'pilzkeller' }), m('output', 'mul', 0.2, { building: 'gewaechshaus' }), m('output', 'mul', 0.2, { building: 'gartendeck' })] },
  },
  {
    id: 'wabe7', district: 'wabe', size: [4, 4], height: 8, minutes: 18,
    a: { mods: [m('serviceCoverage', 'mul', 0.5, { building: 'klinik' })] },                   // Großklinik
    b: { mods: [z(4)] },                                                                       // Stiller Ort
  },
  {
    id: 'nachthaus', district: 'wabe', size: [3, 3], height: 5, minutes: 15,
    a: { mods: [], aura: { kind: 'gruen', strength: 3, radius: 12 } },                         // Nachtgarten
    b: { mods: [m('output', 'mul', 0.3, { building: 'pilzkeller' })] },                        // Dunkelkeller
  },
  // ---- Lichthof
  {
    id: 'ratssaal', district: 'lichthof', size: [5, 5], height: 8, minutes: 25,
    a: { mods: [m('edictSlots', 'add', 1), z(2)] },                                            // Versammlungshalle
    b: { mods: [m('funkenPerMin', 'add', 0.5, { phase: 'nacht' })], aura: { kind: 'kultur', strength: 4, radius: 10 } },   // Lichtspielhaus: nachts +1 Funke je 2 min
  },
  {
    id: 'urkundenamt', district: 'lichthof', size: [3, 4], height: 5, minutes: 16,
    a: { mods: [m('upgradeCost', 'mul', -0.1)] },                                              // Planungsamt
    b: { mods: [m('leuchtkraft', 'add', 300), z(3)] },                                         // Stadtmodell
  },
  {
    id: 'kolonnade', district: 'lichthof', size: [2, 8], height: 6, minutes: 18,
    a: { mods: [m('auraStrength', 'mul', 0.5, { aura: 'kultur' })] },                          // Prachtstraße
    b: { mods: [m('lightDraw', 'mul', -0.1, { building: 'lichtrelais' }), m('lightDraw', 'mul', -0.1, { building: 'lichtbogenturm' })] },   // Lichtlabor
  },
  // ---- Anker
  {
    id: 'montagehalle', district: 'anker', size: [5, 6], height: 8, minutes: 25,
    a: { mods: [m('solarOutput', 'mul', 0.2)] },                                               // Spiegelwerk
    b: { mods: [m('expTravelTime', 'mul', -0.2)] },                                            // Werft der Lüfte
  },
  {
    id: 'wetterstation', district: 'anker', size: [3, 3], height: 10, minutes: 15,
    // Sturmwarnung: Wetter und Flut 2 Tage früher, Flutdruck −25 %
    a: { mods: [m('forecastDays', 'add', 2), m('floodForecastDays', 'add', 2), m('floodPressure', 'mul', -0.25)] },
    // CONTRACT-GAP: a modifier cannot be scoped to "while a storm blows" (phase is a day phase or 'flood'); Blitzfänger pays out during a Dämmerflut only
    b: { mods: [m('energyFlat', 'add', 40, { phase: 'flood' })] },
  },
  {
    id: 'himmelsdeck', district: 'anker', size: [4, 4], height: 7, minutes: 18,
    a: { mods: [m('teamSlots', 'add', 1)] },                                                   // Landeplatz
    b: { mods: [z(5), m('leuchtkraft', 'add', 300)] },                                         // Aussichtsplattform
  },
];

function makeLandmarks(): Record<LandmarkId, LandmarkDef> {
  const out: Partial<Record<LandmarkId, LandmarkDef>> = {};
  for (const r of ROWS) {
    out[r.id] = { id: r.id, district: r.district, size: r.size, height: r.height, stages: stages(r.district, r.minutes), purposes: { a: r.a, b: r.b }, leuchtkraft: balance.rank.lk['landmark'] ?? 120 };
  }
  return out as Record<LandmarkId, LandmarkDef>;
}

export const landmarks: Record<LandmarkId, LandmarkDef> = makeLandmarks();

// The three landmarks of the Lichthof interlock: certain pairs of purposes form a Verbund with an extra bonus.
export const verbuende: VerbundDef[] = [
  {
    id: 'vb_regierungsviertel',   // Versammlungshalle + Planungsamt
    parts: [{ landmark: 'ratssaal', purpose: 'a' }, { landmark: 'urkundenamt', purpose: 'a' }],
    mods: [m('crews', 'add', 1), m('upgradeCost', 'mul', -0.05)],
  },
  {
    id: 'vb_festmeile',           // Lichtspielhaus + Prachtstraße
    parts: [{ landmark: 'ratssaal', purpose: 'b' }, { landmark: 'kolonnade', purpose: 'a' }],
    mods: [m('auraStrength', 'mul', 0.25, { aura: 'kultur' }), m('funkenGain', 'mul', 0.1)],
  },
  {
    id: 'vb_lichtschule',         // Planungsamt + Lichtlabor
    parts: [{ landmark: 'urkundenamt', purpose: 'a' }, { landmark: 'kolonnade', purpose: 'b' }],
    mods: [m('lightDraw', 'mul', -0.05), m('wissenOutput', 'mul', 0.1)],
  },
  {
    id: 'vb_musterstadt',         // Stadtmodell + Lichtlabor
    parts: [{ landmark: 'urkundenamt', purpose: 'b' }, { landmark: 'kolonnade', purpose: 'b' }],
    mods: [m('leuchtkraft', 'add', 400), m('echoWissen', 'mul', 0.25)],
  },
];
