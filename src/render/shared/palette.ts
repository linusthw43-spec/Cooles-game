// Colour tokens of ARCHITECTURE 15.3 as numbers (same values as src/ui/kit/tokens.css) plus world albedo constants.
export const PALETTE = {
  ink950: 0x05070d, ink900: 0x080c16, ink800: 0x0c1322, ink700: 0x121c30, ink600: 0x1a2740, ink500: 0x26375a,
  indigo400: 0x3a4e7e,
  teal600: 0x145a63, teal500: 0x1e7c86, teal300: 0x63b7bc,
  mist400: 0x7f93ab, mist300: 0x9fb2c8, mist100: 0xd5dfea, paper: 0xeef3f8,
  amber300: 0xffd58a, amber400: 0xffc266, amber500: 0xffb347, amber600: 0xf0932b, ember: 0xff7a3d,
  cyan200: 0xb5f5f7, cyan400: 0x45e0e8, cyan500: 0x1fc8d6, cyan700: 0x0e7c8c,
  daemmer900: 0x120f26, daemmer700: 0x2a2448, daemmer500: 0x4b4273, daemmer300: 0x8a7db8, daemmer100: 0xc9c0e6,
  ok: 0x78d98b, danger: 0xff5468,
} as const;

/** Linear-ish world albedos. Lit wall albedo stays ≤ 0.35 so that windows are the light sources at night (14.1). */
export const ALBEDO = {
  lot: 0x34342f, street: 0x1a1d23, plaza: 0x443d33, water: 0x0d2530, voidGround: 0x0a0d14, rubble: 0x2f2a25,
  wall: 0x4a525e, wallWarm: 0x574e44, roof: 0x30363f, metal: 0x3d4651, glass: 0x1a2a36, ruin: 0x2a2c30, green: 0x2f4a36,
} as const;

/** renderOrder values of ARCHITECTURE 14.2. */
export const RENDER_ORDER = {
  sky: -100, ground: 0, water: 5, buildings: 10, ruins: 11, megastructures: 12, agents: 20,
  fog0: 30, fog1: 31, fog2: 32, beams: 40, glow: 41, particles: 42, overlay: 50,
} as const;
