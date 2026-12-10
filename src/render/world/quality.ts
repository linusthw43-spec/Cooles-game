// Quality selection and the dynamic degradation ladder (ARCHITECTURE 18). Pure state machine, unit-tested.
import { QUALITY } from '../shared';
import type { QualityConfig } from '../shared';

export type Preset = 'low' | 'medium' | 'high';
const ORDER: readonly Preset[] = ['low', 'medium', 'high'];

/** Boot benchmark verdict: frame-time median at the medium preset. */
export function classifyBenchmark(medianMs: number): Preset {
  if (medianMs <= 12) return 'high';
  if (medianMs <= 20) return 'medium';
  return 'low';
}

export function median(samples: readonly number[]): number {
  if (samples.length === 0) return 0;
  const s = [...samples].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 === 1 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
}

export interface LadderState {
  base: Preset;            // what the user picked or the benchmark chose; recovery never climbs above it
  preset: Preset;          // current preset (may be below base on 'auto')
  auto: boolean;
  shadowsOff: boolean;     // step 1
  fogOne: boolean;         // step 2
  scale: number;           // step 3: resolution scale 1 .. minScale
  fpsCap: 30 | 60;         // step 5
  aboveSec: number;        // time spent above target + 10 %
  belowSec: number;        // time spent with headroom
  stuckSec: number;        // time above the target with steps 1-3 exhausted
  holdSec: number;         // how long headroom must last before the next step up (grows when a step up fails)
  sinceUpSec: number;      // time since the last step up
}

export function createLadder(base: Preset, auto: boolean): LadderState {
  return { base, preset: base, auto, shadowsOff: false, fogOne: false, scale: 1, fpsCap: 60, aboveSec: 0, belowSec: 0, stuckSec: 0, holdSec: 5, sinceUpSec: 999 };
}

export interface LadderInput {
  frameMs: number;         // frame-time EMA (interval between presented frames)
  busyMs: number;          // EMA of the time the frame actually kept the main thread busy (headroom probe under vsync)
  dtSec: number;
  userFps: 30 | 60;        // Settings.fps
}

const STEP_DOWN_SEC = 2;
const PRESET_DOWN_SEC = 5;
const STEP_UP_SEC = 5;
const MIN_SCALE_EPS = 1e-6;

export function targetMs(l: LadderState, userFps: 30 | 60): number {
  return userFps === 30 || l.fpsCap === 30 ? 1000 / 30 : 1000 / 60;
}

/**
 * Advances the ladder; returns true when something changed (the caller then re-applies the quality).
 * Down: one step per 2 s above target + 10 %: shadows off -> one fog sheet -> resolution -0.1 down to minScale;
 * only on auto: after 5 more seconds drop one preset; at low and minScale cap to 30 fps.
 * Up: the same ladder in reverse, one step per 5 s of headroom (below 80 % of the target). Under vsync the frame time
 * never drops below the target, so "the frame interval sits on the target and the main thread is idle for most of it"
 * counts as headroom too; a step up that has to be taken back doubles the waiting time (up to 60 s).
 */
export function stepLadder(l: LadderState, input: LadderInput): boolean {
  const target = targetMs(l, input.userFps);
  const minScale = QUALITY[l.preset].minScale;
  l.sinceUpSec += input.dtSec;
  if (input.frameMs > target * 1.1) {
    l.aboveSec += input.dtSec;
    l.belowSec = 0;
    const exhausted = l.shadowsOff && l.fogOne && l.scale <= minScale + MIN_SCALE_EPS;
    if (exhausted) l.stuckSec += input.dtSec;
    if (l.aboveSec < STEP_DOWN_SEC) return false;
    if (l.sinceUpSec < 8) l.holdSec = Math.min(60, l.holdSec * 2);   // the last step up did not hold
    if (!l.shadowsOff) { l.shadowsOff = true; l.aboveSec = 0; return true; }
    if (!l.fogOne) { l.fogOne = true; l.aboveSec = 0; return true; }
    if (l.scale > minScale + MIN_SCALE_EPS) { l.scale = Math.max(minScale, Math.round((l.scale - 0.1) * 10) / 10); l.aboveSec = 0; l.stuckSec = 0; return true; }
    if (!l.auto || l.stuckSec < PRESET_DOWN_SEC) return false;
    if (l.preset !== 'low') { l.preset = ORDER[ORDER.indexOf(l.preset) - 1]!; l.aboveSec = 0; l.stuckSec = 0; return true; }
    if (l.fpsCap === 60 && input.userFps === 60) { l.fpsCap = 30; l.aboveSec = 0; l.stuckSec = 0; return true; }
    return false;
  }
  l.aboveSec = 0;
  l.stuckSec = 0;
  const headroom = input.frameMs < target * 0.8 || (input.frameMs <= target * 1.04 && input.busyMs < target * 0.45);
  if (!headroom) { l.belowSec = 0; return false; }
  l.belowSec += input.dtSec;
  if (l.belowSec < Math.max(STEP_UP_SEC, l.holdSec)) return false;
  l.belowSec = 0;
  if (l.fpsCap === 30) { l.fpsCap = 60; l.sinceUpSec = 0; return true; }
  if (l.preset !== l.base) { l.preset = ORDER[ORDER.indexOf(l.preset) + 1]!; l.sinceUpSec = 0; return true; }
  if (l.scale < 1 - MIN_SCALE_EPS) { l.scale = Math.min(1, Math.round((l.scale + 0.1) * 10) / 10); l.sinceUpSec = 0; return true; }
  if (l.fogOne) { l.fogOne = false; l.sinceUpSec = 0; return true; }
  if (l.shadowsOff) { l.shadowsOff = false; l.sinceUpSec = 0; return true; }
  return false;
}

/** The QualityConfig the layers see: the current preset with the ladder's reductions applied. */
export function effectiveQuality(l: LadderState): QualityConfig {
  const q = QUALITY[l.preset];
  if (!l.shadowsOff && !l.fogOne) return q;
  return { ...q, shadowTaps: l.shadowsOff ? 0 : q.shadowTaps, fogSheets: l.fogOne ? 1 : q.fogSheets };
}
