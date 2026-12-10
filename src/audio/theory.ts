// Music theory of the score (ARCHITECTURE 16). Pure.
// The whole score lives on one pitch-class set: D Dorian at night, its relative major (C Ionian) by day. Both are the
// white keys, so modulation between night and day is a shift of weight (tonal centre, chord choice), never a key change.

/** Pitch classes of D Dorian / C major (C D E F G A B). */
export const DIATONIC: readonly number[] = [0, 2, 4, 5, 7, 9, 11];
/** D Dorian as semitone offsets from D. */
export const DORIAN_STEPS: readonly number[] = [0, 2, 3, 5, 7, 9, 10];
/** D minor pentatonic (night plucks) and C major pentatonic (day plucks), as pitch classes. */
export const PENTA_NIGHT: readonly number[] = [2, 5, 7, 9, 0];
export const PENTA_DAY: readonly number[] = [0, 2, 4, 7, 9];

export const D2 = 38;
export const D3 = 50;
export const D4 = 62;

export function isDiatonic(midi: number): boolean {
  return DIATONIC.includes(((Math.round(midi) % 12) + 12) % 12);
}

/** MIDI note of a D-Dorian scale degree (0 = D4; 7 = D5; negative degrees go down). */
export function degreeMidi(degree: number, base = D4): number {
  const oct = Math.floor(degree / 7);
  const step = degree - oct * 7;
  return base + oct * 12 + DORIAN_STEPS[step];
}

/** Nearest diatonic note at or above `midi`. */
export function snapUp(midi: number): number {
  let m = Math.round(midi);
  while (!isDiatonic(m)) m += 1;
  return m;
}

/** MIDI note of a pentatonic index within a register starting at `low`. */
export function pentaMidi(set: readonly number[], index: number, low: number): number {
  const sorted = PENTA_SORTED.get(set) ?? sortedOf(set);
  const oct = Math.floor(index / sorted.length);
  const step = index - oct * sorted.length;
  const lowOct = Math.floor(low / 12) * 12;
  let m = lowOct + oct * 12 + sorted[step];
  while (m < low) m += 12;
  return m;
}
function sortedOf(set: readonly number[]): readonly number[] {
  const s = [...set].sort((a, b) => a - b);
  PENTA_SORTED.set(set, s);
  return s;
}
const PENTA_SORTED = new Map<readonly number[], readonly number[]>();

export function midiHz(midi: number, cents = 0): number {
  return 440 * Math.pow(2, (midi - 69 + cents / 100) / 12);
}

/** Triad on a D-Dorian degree (root, third, fifth as degrees; diatonic by construction). */
export function triad(root: number): [number, number, number] {
  return [root, root + 2, root + 4];
}

// Chord chains (root degrees, D = 0). Degree 5 (B diminished) is never a root.
// Night: Dorian colour (i, IV major, VII, v). Day: the same notes leaning on C, F, G, Am.
export const NIGHT_CHAINS: readonly (readonly number[])[] = [
  [0, 3, 0, 6], [0, 2, 6, 3], [0, 4, 3, 0], [0, 6, 2, 3], [0, 3, 4, 0], [0, 1, 3, 6],
];
export const DAY_CHAINS: readonly (readonly number[])[] = [
  [6, 2, 3, 6], [6, 4, 2, 3], [2, 3, 6, 4], [6, 3, 4, 2], [2, 6, 3, 6], [4, 2, 6, 3],
];

/** Stable integer hash of three integers to [0, 1). */
export function hash01(a: number, b: number, c: number): number {
  let h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13) ^ (b | 0), 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 16) ^ Math.imul(c | 0, 0x27d4eb2f), 0x165667b1);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
