// Lighting rig (ARCHITECTURE 14.3): keyframed looks over the day clock for every shared uniform and the sky. Pure numbers
// (linear RGB triplets), so the curves are testable without WebGL. The facade copies the result into the uniforms.
import { DAY_TICKS, PHASE_START } from '../../core/constants';
import { clamp } from '../../core/grid';

export type Rgb = [number, number, number];

export interface Look {
  night: number;              // 0 day .. 1 night
  sun: Rgb;                   // directional light (sun, at night the moon)
  sky: Rgb; ground: Rgb;      // hemisphere
  fog: Rgb;                   // Daemmer and haze colour
  zenith: Rgb; horizon: Rgb;  // sky gradient
  exposure: number; emissive: number; desat: number;
  haze: number;               // distance haze density
  stars: number;              // 0..1 before the Daemmer ceiling
}

function srgb(hex: number, gain = 1): Rgb {
  const f = (v: number): number => { const c = v / 255; return (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)) * gain; };
  return [f((hex >> 16) & 255), f((hex >> 8) & 255), f(hex & 255)];
}

interface Key extends Look { t: number }

const NIGHT: Omit<Look, 'night'> = {
  sun: [0.060, 0.085, 0.150], sky: [0.030, 0.043, 0.075], ground: [0.012, 0.015, 0.026], fog: srgb(0x1b1832),
  zenith: srgb(0x070a16), horizon: srgb(0x26335e), exposure: 1.3, emissive: 2.0, desat: 0.9, haze: 0.0045, stars: 1,
};
const DAY: Omit<Look, 'night'> = {
  sun: [1.05, 0.97, 0.84], sky: [0.36, 0.40, 0.48], ground: [0.20, 0.19, 0.18], fog: srgb(0x5c5682),
  zenith: srgb(0x4f6aa6), horizon: srgb(0xc9c0e6), exposure: 1.0, emissive: 0.55, desat: 0.82, haze: 0.0032, stars: 0,
};

/** Keys in day-clock ticks. Tag 0 .. 1320, Daemmerung .. 1440, Nacht .. 2280, Morgengrauen .. 2400. */
const KEYS: Key[] = [
  { t: 0, night: 0.12, sun: [0.95, 0.74, 0.50], sky: [0.32, 0.35, 0.46], ground: [0.19, 0.16, 0.15], fog: srgb(0x8d7fa6), zenith: srgb(0x556a9e), horizon: srgb(0xf0c9a8), exposure: 1.04, emissive: 0.85, desat: 0.82, haze: 0.0036, stars: 0 },
  { t: 240, night: 0, ...DAY },
  { t: 1180, night: 0, ...DAY },
  { t: PHASE_START.daemmerung, night: 0.2, sun: [0.98, 0.66, 0.36], sky: [0.29, 0.29, 0.41], ground: [0.17, 0.13, 0.12], fog: srgb(0x7d6890), zenith: srgb(0x3f4f86), horizon: srgb(0xf2a66a), exposure: 1.05, emissive: 1.05, desat: 0.84, haze: 0.0036, stars: 0 },
  { t: 1380, night: 0.62, sun: [0.42, 0.19, 0.13], sky: [0.15, 0.15, 0.27], ground: [0.07, 0.06, 0.08], fog: srgb(0x4b4273), zenith: srgb(0x202a58), horizon: srgb(0x9a5c78), exposure: 1.16, emissive: 1.5, desat: 0.86, haze: 0.004, stars: 0.25 },
  { t: 1412, night: 0.82, sun: [0.0, 0.0, 0.0], sky: [0.08, 0.09, 0.17], ground: [0.035, 0.035, 0.055], fog: srgb(0x342c58), zenith: srgb(0x10152e), horizon: srgb(0x4a3e6c), exposure: 1.24, emissive: 1.8, desat: 0.88, haze: 0.0043, stars: 0.6 },
  { t: PHASE_START.nacht + 60, night: 1, ...NIGHT },
  { t: PHASE_START.morgengrauen, night: 1, ...NIGHT },
  { t: 2308, night: 0.85, sun: [0.0, 0.0, 0.0], sky: [0.075, 0.085, 0.16], ground: [0.035, 0.033, 0.05], fog: srgb(0x383058), zenith: srgb(0x121834), horizon: srgb(0x5a4a70), exposure: 1.24, emissive: 1.8, desat: 0.88, haze: 0.0043, stars: 0.5 },
  { t: 2350, night: 0.5, sun: [0.50, 0.33, 0.33], sky: [0.16, 0.17, 0.28], ground: [0.08, 0.07, 0.085], fog: srgb(0x655a88), zenith: srgb(0x2a3566), horizon: srgb(0xc08a90), exposure: 1.14, emissive: 1.35, desat: 0.85, haze: 0.004, stars: 0.1 },
  { t: DAY_TICKS, night: 0.12, sun: [0.95, 0.74, 0.50], sky: [0.32, 0.35, 0.46], ground: [0.19, 0.16, 0.15], fog: srgb(0x8d7fa6), zenith: srgb(0x556a9e), horizon: srgb(0xf0c9a8), exposure: 1.04, emissive: 0.85, desat: 0.82, haze: 0.0036, stars: 0 },
];

/** Ticks at which the directional light switches between sun and moon (its colour is black at both). */
export const SUN_SET_TICK = 1412;
export const SUN_RISE_TICK = 2308;
/** 03:12 on the city clock (06:00 at tick 0): the lamp in the east blinks around this tick. */
export const LAMP_TICK = Math.round(((21 + 12 / 60) / 24) * DAY_TICKS);
/** Night tick used when no clock applies (attract mode): 03:12. */
export const ATTRACT_TICK = LAMP_TICK;

export function emptyLook(): Look {
  return { night: 0, sun: [0, 0, 0], sky: [0, 0, 0], ground: [0, 0, 0], fog: [0, 0, 0], zenith: [0, 0, 0], horizon: [0, 0, 0], exposure: 1, emissive: 1, desat: 0.8, haze: 0.003, stars: 0 };
}

const RGB_FIELDS = ['sun', 'sky', 'ground', 'fog', 'zenith', 'horizon'] as const;
const NUM_FIELDS = ['night', 'exposure', 'emissive', 'desat', 'haze', 'stars'] as const;

export function mixLook(a: Look, b: Look, k: number, out: Look): Look {
  for (const f of RGB_FIELDS) {
    const x = a[f], y = b[f], o = out[f];
    o[0] = x[0] + (y[0] - x[0]) * k; o[1] = x[1] + (y[1] - x[1]) * k; o[2] = x[2] + (y[2] - x[2]) * k;
  }
  for (const f of NUM_FIELDS) out[f] = a[f] + (b[f] - a[f]) * k;
  return out;
}

/** The look at a (fractional) tick of the day clock. Writes into `out`. */
export function lookAt(tick: number, out: Look): Look {
  const t = ((tick % DAY_TICKS) + DAY_TICKS) % DAY_TICKS;
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1]!.t <= t) i++;
  const a = KEYS[i]!, b = KEYS[i + 1]!;
  const span = Math.max(1e-6, b.t - a.t);
  const k = clamp((t - a.t) / span, 0, 1);
  return mixLook(a, b, k * k * (3 - 2 * k), out);
}

/**
 * Direction TOWARDS the directional light (x east, z south). The arc is turned 40 degrees against the compass so that
 * shadows never hide behind the buildings in the default view (camera in the south, looking north): the morning sun
 * comes from the south-east, the midday sun from the south-west (shadows fall to the right), the evening sun from the
 * north-west (long shadows towards the viewer, back-lit skyline). The moon stays high in the north-west.
 */
export function sunDirection(tick: number, out: { x: number; y: number; z: number }): { x: number; y: number; z: number } {
  const t = ((tick % DAY_TICKS) + DAY_TICKS) % DAY_TICKS;
  const dayLen = DAY_TICKS - SUN_RISE_TICK + SUN_SET_TICK;
  const isDay = t >= SUN_RISE_TICK || t < SUN_SET_TICK;
  let az: number, el: number;
  if (isDay) {
    const f = ((t - SUN_RISE_TICK + DAY_TICKS) % DAY_TICKS) / dayLen;
    az = (40 / 180 + f) * Math.PI;
    el = (16 + 38 * Math.sin(f * Math.PI)) * (Math.PI / 180);
  } else {
    const f = (t - SUN_SET_TICK) / (SUN_RISE_TICK - SUN_SET_TICK);
    az = Math.PI * (1.12 + 0.3 * f);
    el = (46 + 10 * Math.sin(f * Math.PI)) * (Math.PI / 180);
  }
  out.x = Math.cos(az) * Math.cos(el);
  out.y = Math.sin(el);
  out.z = Math.sin(az) * Math.cos(el) * 0.8;
  const n = Math.hypot(out.x, out.y, out.z);
  out.x /= n; out.y /= n; out.z /= n;
  return out;
}

/** Tick used for the look while an ending has replaced the natural night by a window: stays inside the daylight keys. */
export function windowDayTick(tickInDay: number): number {
  return 700 + 430 * Math.sin((tickInDay / DAY_TICKS) * Math.PI * 2);
}

export interface Mood { flood: boolean; storm: boolean; shortage: boolean; dunkelstunde: boolean; gedaempft: boolean }

/** uPressure target: the Daemmer presses in at night, in a flood, in a storm and while energy is short. */
export function pressureTarget(night: number, m: Mood): number {
  return clamp(0.12 + 0.48 * night + (m.flood ? 0.3 : 0) + (m.storm ? 0.18 : 0) + (m.shortage ? 0.22 : 0), 0, 1);
}

/** uDim target: Dunkelstunde sinks the whole city, »Stille Nacht« dims it at night. */
export function dimTarget(night: number, m: Mood): number {
  return Math.max(m.dunkelstunde ? 0.9 : 0, m.gedaempft ? 0.4 * night : 0);
}

const GOLD_ZENITH = srgb(0xc9973f);
const GOLD_HORIZON = srgb(0xffe6ad);
const GOLD_SUN: Rgb = [1.08, 0.86, 0.56];
const GOLD_SKY: Rgb = [0.46, 0.40, 0.30];
const GOLD_FOG = srgb(0xe2c690);

/** Epilogue looks (14.3). gold: a golden Schirm over the day; stars: clear air and the full star field; daemmer false: no violet. */
export function applyEpilogue(l: Look, sky: 'gold' | 'stars' | 'normal', daemmer: boolean, starsUnlocked: boolean, dunkel: number): Look {
  if (sky === 'gold') {
    const k = 1 - l.night;
    for (let i = 0; i < 3; i++) {
      l.zenith[i] = l.zenith[i]! + (GOLD_ZENITH[i]! - l.zenith[i]!) * k * 0.9;
      l.horizon[i] = l.horizon[i]! + (GOLD_HORIZON[i]! - l.horizon[i]!) * k * 0.9;
      l.sun[i] = l.sun[i]! + (GOLD_SUN[i]! - l.sun[i]!) * k * 0.8;
      l.sky[i] = l.sky[i]! + (GOLD_SKY[i]! - l.sky[i]!) * k * 0.7;
      l.fog[i] = l.fog[i]! + (GOLD_FOG[i]! - l.fog[i]!) * k * 0.8;
    }
    l.stars = l.night * dunkel;                                      // no stars except inside the Dunkelstunde window
    l.haze *= 0.6;
  } else if (sky === 'stars') {
    l.stars = Math.max(l.stars, l.night) * 1.6;
    l.haze *= 0.25;
  } else if (!starsUnlocked) {
    l.stars = 0;                                                     // the Daemmer ceiling hides them until the city has earned its sky
  }
  if (!daemmer) {
    const g = (l.fog[0] + l.fog[1] + l.fog[2]) / 3;
    l.fog[0] = g * 0.9; l.fog[1] = g * 0.98; l.fog[2] = g * 1.12;    // plain air, not violet
    l.desat = Math.min(l.desat, 0.7);
  }
  return l;
}
