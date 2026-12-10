// Visual tokens of ARCHITECTURE 15.3 as data (tokens.css carries the same values; a unit test keeps them in step).
export const TOKENS = {
  'ink-950': '#05070D', 'ink-900': '#080C16', 'ink-800': '#0C1322', 'ink-700': '#121C30', 'ink-600': '#1A2740', 'ink-500': '#26375A',
  'indigo-400': '#3A4E7E',
  'teal-600': '#145A63', 'teal-500': '#1E7C86', 'teal-300': '#63B7BC',
  'mist-400': '#7F93AB', 'mist-300': '#9FB2C8', 'mist-100': '#D5DFEA', 'paper': '#EEF3F8',
  'amber-300': '#FFD58A', 'amber-400': '#FFC266', 'amber-500': '#FFB347', 'amber-600': '#F0932B', 'ember': '#FF7A3D',
  'cyan-200': '#B5F5F7', 'cyan-400': '#45E0E8', 'cyan-500': '#1FC8D6', 'cyan-700': '#0E7C8C',
  'daemmer-900': '#120F26', 'daemmer-700': '#2A2448', 'daemmer-500': '#4B4273', 'daemmer-300': '#8A7DB8', 'daemmer-100': '#C9C0E6',
  'ok': '#78D98B', 'danger': '#FF5468',
} as const;
export type TokenId = keyof typeof TOKENS;

/** Every foreground / background pair the kit and the HUD use for text. Each must keep a contrast of at least 4.5 (15.3). */
export const TEXT_PAIRS: readonly (readonly [TokenId, TokenId])[] = [
  ['paper', 'ink-800'], ['mist-100', 'ink-800'], ['mist-300', 'ink-800'], ['mist-400', 'ink-800'],
  ['paper', 'ink-700'], ['mist-100', 'ink-700'], ['mist-300', 'ink-700'], ['mist-400', 'ink-700'],
  ['mist-100', 'ink-600'], ['mist-300', 'ink-600'], ['paper', 'ink-900'], ['mist-300', 'ink-900'],
  ['amber-300', 'ink-800'], ['amber-400', 'ink-800'], ['amber-500', 'ink-800'], ['amber-400', 'ink-700'], ['ember', 'ink-800'], ['ember', 'ink-700'],
  ['cyan-200', 'ink-800'], ['cyan-400', 'ink-800'], ['cyan-400', 'ink-700'], ['teal-300', 'ink-800'],
  ['daemmer-300', 'ink-800'], ['daemmer-100', 'ink-800'], ['daemmer-100', 'daemmer-700'],
  ['ok', 'ink-800'], ['ok', 'ink-700'], ['danger', 'ink-800'], ['danger', 'ink-700'],
  ['ink-950', 'amber-500'], ['ink-950', 'amber-400'], ['ink-950', 'cyan-400'], ['ink-950', 'ember'], ['ink-950', 'danger'], ['ink-950', 'ok'],
  ['teal-300', 'ink-700'], ['cyan-200', 'ink-700'], ['amber-300', 'ink-700'], ['amber-300', 'ink-600'], ['ember', 'ink-600'], ['cyan-200', 'teal-600'],
];

function channel(v: number): number {
  const c = v / 255;
  return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

/** WCAG relative luminance of '#RRGGBB'. */
export function luminance(hex: string): number {
  const n = parseInt(hex.replace('#', ''), 16);
  return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

/** WCAG contrast ratio (1..21) of two '#RRGGBB' colours. */
export function contrastRatio(a: string, b: string): number {
  const la = luminance(a);
  const lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** 0xRRGGBB -> '#rrggbb' */
export function cssColor(color: number): string {
  return '#' + (color & 0xffffff).toString(16).padStart(6, '0');
}
