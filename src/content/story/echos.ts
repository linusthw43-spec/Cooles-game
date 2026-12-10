// content-story: the 62 Echos (GAME_DESIGN Anhang A) — 38 of the story in six threads and 24 personal ones (three per Fährte).
// Text keys: 'echo.<id>.title' | '.place' | '.body', threads 'thread.<A..P>'.
// Where an Echo is found is decided elsewhere: `citySite` (worldgen), node rewards, Fährte rewards or a dialogue (E1, F4).
import { SPECIALIST_IDS } from '../../core';
import type { EchoDef, SpecialistId, StoryContent } from '../../core';

/** Wissen of an Echo by chapter (GAME_DESIGN 14: 15 / 40 / 90 / 160 / 250 / 350 / 450, prologue like chapter 1). */
const WISSEN: readonly number[] = [15, 15, 40, 90, 160, 250, 350, 450];
type Carrier = EchoDef['carrier'];
const e = (id: string, thread: EchoDef['thread'], chapter: number, carrier: Carrier, citySite?: EchoDef['citySite']): EchoDef => {
  const def: EchoDef = { id, thread, chapter, carrier, wissen: WISSEN[chapter] ?? 15 };
  if (citySite) def.citySite = citySite;
  return def;
};

const story: EchoDef[] = [
  // A · Die Nacht
  e('A1', 'A', 1, 'schrift'), e('A2', 'A', 0, 'schrift'), e('A3', 'A', 2, 'aufzeichnung'), e('A4', 'A', 2, 'aufzeichnung', 'glashafen'),
  e('A5', 'A', 6, 'schrift'), e('A6', 'A', 6, 'aufzeichnung'), e('A7', 'A', 6, 'splitter'), e('A8', 'A', 4, 'schrift'),
  // B · Niemand verlischt
  e('B1', 'B', 1, 'schrift', 'laternenviertel'), e('B2', 'B', 5, 'lichtecho'), e('B3', 'B', 0, 'lichtecho', 'start'), e('B4', 'B', 5, 'schrift'),
  e('B5', 'B', 3, 'schrift'), e('B6', 'B', 6, 'schrift'), e('B7', 'B', 6, 'aufzeichnung'),
  // C · Die Lichtlast
  e('C1', 'C', 2, 'schrift', 'glashafen'), e('C2', 'C', 3, 'schrift', 'athenaeum'), e('C3', 'C', 4, 'schrift'), e('C4', 'C', 3, 'aufzeichnung'),
  e('C5', 'C', 4, 'schrift'), e('C6', 'C', 5, 'schrift'),
  // D · Der Auszug
  e('D1', 'D', 1, 'aufzeichnung'), e('D2', 'D', 1, 'schrift'), e('D3', 'D', 1, 'schrift'), e('D4', 'D', 2, 'schrift'), e('D5', 'D', 6, 'schrift'),
  // E · Kandela
  e('E1', 'E', 0, 'splitter'), e('E2', 'E', 2, 'splitter'), e('E3', 'E', 5, 'splitter'), e('E4', 'E', 3, 'splitter'), e('E5', 'E', 4, 'splitter'),
  e('E6', 'E', 6, 'aufzeichnung'), e('E7', 'E', 7, 'splitter'),
  // F · Nach dem Licht
  e('F1', 'F', 3, 'schrift'), e('F2', 'F', 5, 'schrift'), e('F3', 'F', 4, 'lichtecho', 'sohle'), e('F4', 'F', 0, 'aufzeichnung'), e('F5', 'F', 5, 'lichtecho'),
];

/** Personal Echos 'P-<letter><step>': the chapter in which each Fährte step can first be reached, and its carrier. */
const PERSONAL: Record<SpecialistId, { letter: string; steps: readonly [number, Carrier][] }> = {
  ilka: { letter: 'I', steps: [[1, 'schrift'], [3, 'schrift'], [4, 'schrift']] },
  yaro: { letter: 'Y', steps: [[3, 'schrift'], [3, 'lichtecho'], [5, 'lichtecho']] },
  nuri: { letter: 'N', steps: [[2, 'schrift'], [6, 'schrift'], [6, 'aufzeichnung']] },
  sunniva: { letter: 'S', steps: [[3, 'schrift'], [5, 'lichtecho'], [5, 'lichtecho']] },
  tome: { letter: 'T', steps: [[4, 'schrift'], [4, 'schrift'], [4, 'schrift']] },
  jorinde: { letter: 'J', steps: [[5, 'schrift'], [5, 'lichtecho'], [5, 'schrift']] },
  odile: { letter: 'O', steps: [[5, 'aufzeichnung'], [5, 'aufzeichnung'], [7, 'aufzeichnung']] },
  wenzel: { letter: 'W', steps: [[7, 'schrift'], [7, 'schrift'], [7, 'splitter']] },
};

/** Id of the personal Echo of a Fährte step (1..3), e.g. 'P-I1'. */
export const personalEcho = (id: SpecialistId, step: 1 | 2 | 3): string => 'P-' + PERSONAL[id].letter + step;

const personal: EchoDef[] = SPECIALIST_IDS.flatMap((id) => PERSONAL[id].steps.map(([chapter, carrier], i): EchoDef => ({
  id: personalEcho(id, (i + 1) as 1 | 2 | 3), thread: 'P', chapter, carrier, wissen: WISSEN[chapter] ?? 15, specialist: id,
})));

export const echos: EchoDef[] = [...story, ...personal];

/** Nachleuchten gauge (GAME_DESIGN 15.3): shown from chapter 5; it only sinks at authored points (61 → 58 → 55) and through burning Zehrlampen. */
export const nachleuchten: StoryContent['nachleuchten'] = {
  pctByChapter: [61, 61, 61, 61, 61, 61, 58, 55],
  zehrLossPerLampHour: 0.5,
  maxZehrLoss: 6,
};
