// content-city: light colours and ruin archetypes (GAME_DESIGN 9.1, 16.2).
import type { AccentDef, Bundle, GoodId, RuinArchetypeDef } from '../../core';
import { balance } from './balance';

// Eight colours of the Wachbuch plus the four that are found (Hafengrün, Deckenblau, Odiles Violett, Kranzweiß). The index is stored in saves: append only.
export const accents: AccentDef[] = [
  { id: 'bernstein', color: 0xffb347 }, { id: 'glut', color: 0xff7a3d }, { id: 'koralle', color: 0xff6b8b }, { id: 'violett', color: 0x9b8cff },
  { id: 'eisblau', color: 0x6fb8ff }, { id: 'zyan', color: 0x3de8f0 }, { id: 'mint', color: 0x6df2b0 }, { id: 'weissgold', color: 0xffe9c4 },
  { id: 'hafengruen', color: 0x2fbf9a }, { id: 'deckenblau', color: 0x4a6cff }, { id: 'odiles_violett', color: 0xc08cff }, { id: 'kranzweiss', color: 0xf4f8ff },
];

/** Number of accents that are available without a find (ids from here on are granted as codex entries of category `lichtfarben`). */
export const BASE_ACCENTS = 8;

// ---- ruins
// CONTRACT-GAP: a RuinArchetypeDef carries one fixed salvage bundle, but salvage must be worth 6–10 minutes of the income of the
// district's chapter. Every shape family therefore exists once per district chapter: id = family for chapter 1, '<family>_k<n>' after.
export type RuinFamily = 'wohnblock' | 'halle' | 'turm' | 'hof';
export const RUIN_FAMILIES: readonly RuinFamily[] = ['wohnblock', 'halle', 'turm', 'hof'];

interface FamilyDef {
  sizes: readonly (readonly [number, number])[];   // the first size is the reference for the salvage bundle
  height: readonly [number, number];
  minutes: number;                                 // minutes of mid-chapter income in the reference size at mid height
  seconds: number;                                 // salvage time (60–180 s)
  preserveAura: 'kultur' | 'gruen';                // overgrown ruins give green instead of culture
}
const FAMILIES: Record<RuinFamily, FamilyDef> = {
  wohnblock: { sizes: [[2, 2], [2, 3]], height: [2, 5], minutes: 5.5, seconds: 60, preserveAura: 'kultur' },
  halle: { sizes: [[3, 3], [3, 4]], height: [2, 3], minutes: 7, seconds: 120, preserveAura: 'kultur' },
  turm: { sizes: [[2, 2]], height: [5, 9], minutes: 7.5, seconds: 90, preserveAura: 'kultur' },
  hof: { sizes: [[3, 4], [4, 4]], height: [1, 2], minutes: 7, seconds: 180, preserveAura: 'gruen' },
};

/** Net income of the reference city in the middle of chapters 1..7, SE per minute (between the chapter-end values of GAME_DESIGN 21.1). */
export const MID_INCOME_SE: readonly number[] = [10, 30, 105, 235, 465, 870, 1310];

/** What lies in the ruins of a district, as shares of the SE value: goods that fit the chapter (9.1). */
const SALVAGE_MIX: readonly Partial<Record<GoodId, number>>[] = [
  { schrott: 0.75, bauteile: 0.25 },
  { schrott: 0.5, bauteile: 0.3, lichtglas: 0.2 },
  { schrott: 0.3, bauteile: 0.3, lichtglas: 0.2, legierung: 0.2 },
  { schrott: 0.2, bauteile: 0.25, lichtglas: 0.2, legierung: 0.25, photonik: 0.1 },
  { schrott: 0.15, bauteile: 0.2, lichtglas: 0.15, legierung: 0.3, photonik: 0.2 },
  { schrott: 0.1, bauteile: 0.2, lichtglas: 0.15, legierung: 0.3, photonik: 0.2, kernzellen: 0.05 },
  { schrott: 0.1, bauteile: 0.15, lichtglas: 0.15, legierung: 0.3, photonik: 0.2, kernzellen: 0.1 },
];

function nice(n: number): number {
  if (n < 10) return Math.max(1, Math.round(n));
  if (n < 100) return Math.round(n / 2) * 2;
  if (n < 400) return Math.round(n / 5) * 5;
  return Math.round(n / 10) * 10;
}

function salvage(chapter: number, minutes: number): Bundle {
  const value = MID_INCOME_SE[chapter - 1]! * minutes;
  const mix = SALVAGE_MIX[chapter - 1]!;
  const out: Bundle = {};
  for (const good of Object.keys(mix) as GoodId[]) out[good] = nice((value * mix[good]!) / balance.se[good]);
  return out;
}

export const ruinArchetypeId = (family: RuinFamily, chapter: number): string => (chapter <= 1 ? family : family + '_k' + chapter);

function makeArchetypes(): RuinArchetypeDef[] {
  const out: RuinArchetypeDef[] = [];
  for (let chapter = 1; chapter <= 7; chapter++) {
    for (const family of RUIN_FAMILIES) {
      const f = FAMILIES[family];
      out.push({ id: ruinArchetypeId(family, chapter), sizes: f.sizes, height: f.height, salvage: salvage(chapter, f.minutes), seconds: f.seconds, preserveAura: f.preserveAura });
    }
  }
  return out;
}

export const ruinArchetypes: RuinArchetypeDef[] = makeArchetypes();
