// Cinematics (ARCHITECTURE 14.3): camera paths plus lighting overrides, as pure functions of time. The facade plays them.
import type { CameraState } from '../../core/ports';
import { clamp } from '../../core/grid';
import { pitchOf } from './camera';

export type CinematicId = 'prolog' | 'chapter' | 'ending_morgen' | 'ending_abend' | 'ending_zwielicht' | 'ending_waechter';

/** Lighting overrides a shot may drive. Neutral values: exposure 1, everything else 0. */
export interface CineFx {
  exposure: number;       // multiplies uExposure
  spark: number;          // glow at the beacon (ground), intensity
  sparkRadius: number;
  stars: number;          // added to the star field
  gold: number;           // 0..1 blend towards the golden sky
  dim: number;            // added to uDim
  wave: number;           // ring radius around the beacon (cells), with waveK strength
  waveK: number;
}
export function neutralFx(fx: CineFx): CineFx {
  fx.exposure = 1; fx.spark = 0; fx.sparkRadius = 1; fx.stars = 0; fx.gold = 0; fx.dim = 0; fx.wave = 0; fx.waveK = 0;
  return fx;
}

export interface Shot {
  duration: number;                                   // seconds
  /** Seconds after which the light field replays its reveal from the beacon (prologue), with the wave speed in cells / s. */
  ignite?: { at: number; speed: number };
  /** Writes camera and fx for time t; returns the camera pitch (null = zoom-coupled). */
  frame(t: number, cam: CameraState, fx: CineFx): number | null;
}

const ease = (k: number): number => { const c = clamp(k, 0, 1); return c * c * (3 - 2 * c); };
const span = (t: number, a: number, b: number): number => ease((t - a) / (b - a));
const bump = (t: number, a: number, peak: number, b: number): number => (t <= a || t >= b ? 0 : t < peak ? ease((t - a) / (peak - a)) : 1 - ease((t - peak) / (b - peak)));
const DEG = Math.PI / 180;

export function shotOf(id: CinematicId, start: CameraState, beacon: { x: number; z: number }): Shot {
  switch (id) {
    case 'prolog':
      // black -> a spark -> the beacon ignites -> the camera pulls back while the first field expands
      return {
        duration: 9.5, ignite: { at: 1.7, speed: 5 },
        frame(t, cam, fx) {
          const pull = span(t, 2.2, 9.5);
          cam.tx = beacon.x; cam.tz = beacon.z + 1.5 * pull;
          cam.distance = 13 + (34 - 13) * pull;
          cam.yaw = start.yaw + 0.55 * (1 - pull);
          const flicker = 0.5 + 0.5 * Math.sin(t * 31) * Math.sin(t * 17);
          fx.exposure = t < 0.7 ? 0 : t < 1.7 ? 0.3 * span(t, 0.7, 1.2) * (0.6 + 0.4 * flicker) : 0.3 + 0.7 * span(t, 1.7, 2.6) + 0.35 * bump(t, 1.7, 2.1, 3.4);
          fx.spark = 1.2 * span(t, 0.7, 1.5) * (0.5 + 0.5 * flicker) * (1 - span(t, 2.0, 3.0)) + 3.2 * bump(t, 1.6, 1.9, 3.2);
          fx.sparkRadius = 0.5 + 3.5 * span(t, 1.6, 3.2);
          const p = 16 * DEG;
          return p + (pitchOf(cam.distance) - p) * span(t, 4.5, 9.5);
        },
      };
    case 'chapter':
      // a breath: the city flares, a ring runs outwards, the camera leans back and returns
      return {
        duration: 5.5,
        frame(t, cam, fx) {
          const k = bump(t, 0, 2.6, 5.5);
          cam.tx = start.tx; cam.tz = start.tz;
          cam.distance = start.distance * (1 + 0.28 * k);
          cam.yaw = start.yaw + 0.45 * span(t, 0, 5.5);
          fx.exposure = 1 + 0.3 * bump(t, 0.2, 0.7, 2.2);
          fx.wave = 70 * span(t, 0.3, 3.6);
          fx.waveK = 0.9 * (1 - span(t, 2.0, 3.6)) * span(t, 0.3, 0.6);
          return null;
        },
      };
    case 'ending_morgen':
      // the Schirm wakes: gold floods the sky while the camera climbs over the whole city
      return {
        duration: 12,
        frame(t, cam, fx) {
          const k = span(t, 0.5, 11);
          cam.tx = start.tx + (beacon.x - start.tx) * k; cam.tz = start.tz + (beacon.z - start.tz) * k;
          cam.distance = start.distance + (112 - start.distance) * k;
          cam.yaw = start.yaw + 1.1 * k;
          fx.gold = span(t, 1.0, 6.5);
          fx.exposure = 1 + 0.45 * bump(t, 1.0, 4.0, 9.0);
          const p = 24 * DEG;
          return p + (pitchOf(cam.distance) - p) * span(t, 5, 12);
        },
      };
    case 'ending_abend':
      // the lights sink, the eye lifts, the stars come out
      return {
        duration: 12,
        frame(t, cam, fx) {
          const k = span(t, 0, 10);
          cam.tx = beacon.x; cam.tz = beacon.z;
          cam.distance = start.distance + (48 - start.distance) * k;
          cam.yaw = start.yaw + 0.5 * k;
          fx.dim = 0.75 * bump(t, 0.5, 4.5, 11.5);
          fx.stars = 1.6 * span(t, 2.5, 8);
          fx.exposure = 1 + 0.15 * span(t, 3, 8);
          const from = pitchOf(start.distance), low = 9 * DEG;
          return from + (low - from) * span(t, 1, 8);
        },
      };
    case 'ending_zwielicht':
      // nothing is decided: a slow walk along the edge of the light
      return {
        duration: 10,
        frame(t, cam, fx) {
          const k = span(t, 0, 10);
          cam.tx = beacon.x + Math.sin(start.yaw + k * 0.9) * 6; cam.tz = beacon.z + Math.cos(start.yaw + k * 0.9) * 6;
          cam.distance = 30 - 4 * k;
          cam.yaw = start.yaw + 0.9 * k;
          fx.exposure = 1 - 0.12 * bump(t, 0, 5, 10);
          const p = 19 * DEG;
          return p + (pitchOf(cam.distance) - p) * span(t, 8, 10);
        },
      };
    case 'ending_waechter':
      // three pulses come in from the fog
      return {
        duration: 12,
        frame(t, cam, fx) {
          const k = span(t, 0, 4);
          cam.tx = beacon.x; cam.tz = beacon.z;
          cam.distance = start.distance + (86 - start.distance) * k;
          cam.yaw = start.yaw + 0.35 * span(t, 0, 12);
          const n = t < 2 ? -1 : Math.min(2, Math.floor((t - 2) / 3));
          const local = t - 2 - n * 3;
          fx.wave = n < 0 ? 0 : 110 * (1 - span(local, 0, 2.6));
          fx.waveK = n < 0 ? 0 : 1.1 * bump(local, 0, 0.5, 2.8);
          fx.exposure = 1 + 0.12 * fx.waveK;
          return null;
        },
      };
  }
}
