// Timbres of the score's voices (ARCHITECTURE 16): every NoteEvent becomes one or more synth parts with the same
// shape as a sound effect, so the engine has exactly one way to make a sound. Pure.
import type { NoteEvent, VoiceId } from './composer';
import type { SfxPart, SfxFilter, Wave } from './sfx';
import { midiHz } from './theory';

export interface VoicePart extends SfxPart { unison: number; delay: number; detune: number }

function vp(wave: Wave, f: number, o: Partial<VoicePart>): VoicePart {
  return {
    wave, t: o.t ?? 0, f0: f, f1: o.f1 ?? f, glide: o.glide ?? 0,
    a: o.a ?? 0.01, hold: Math.max(0, o.hold ?? 0), d: o.d ?? 0.2, s: o.s ?? 0, r: o.r ?? 0.1,
    gain: o.gain ?? 0.2, filter: o.filter ?? null, pan: o.pan ?? 0, reverb: o.reverb ?? 0.3, midi: o.midi ?? -1,
    unison: o.unison ?? 0, delay: o.delay ?? 0, detune: o.detune ?? 0,
  };
}
const lp = (f0: number, f1 = f0, q = 0.6): SfxFilter => ({ type: 'lowpass', f0, f1, q });
const bp = (f0: number, f1 = f0, q = 1.2): SfxFilter => ({ type: 'bandpass', f0, f1, q });

/** The parts that sound one note of the score. */
export function voiceParts(n: NoteEvent, out: VoicePart[] = []): VoicePart[] {
  const f = n.midi >= 0 ? midiHz(n.midi) : 0;
  const v = n.vel, pan = n.pan, midi = n.midi, detune = n.detune;
  const sustain = (a: number): number => Math.max(0, n.dur - a);
  switch (n.voice as VoiceId) {
    case 'drone':
      out.push(vp('sawtooth', f, { a: 2.2, hold: sustain(2.2), d: 0.01, s: 1, r: 2.4, gain: v * 0.32, unison: 8, detune, filter: lp(340, 420), pan, reverb: 0.35, midi }));
      out.push(vp('sine', f / 2, { a: 2.0, hold: sustain(2.0), d: 0.01, s: 1, r: 2.2, gain: v * 0.3, pan, reverb: 0.1, midi: midi - 12 }));
      break;
    case 'bell':
      out.push(vp('sine', f, { a: 0.003, d: 3.2, gain: v * 0.42, pan, reverb: 0.6, midi }));
      out.push(vp('sine', f * 2.76, { a: 0.002, d: 1.3, gain: v * 0.12, pan, reverb: 0.6 }));
      out.push(vp('sine', f * 5.4, { a: 0.001, d: 0.6, gain: v * 0.05, pan, reverb: 0.6 }));
      break;
    case 'pad':
      out.push(vp('sawtooth', f, { a: 1.6, hold: sustain(1.6), d: 0.01, s: 1, r: 2.6, gain: v * 0.3, unison: 11, detune, filter: lp(900, 1500, 0.8), pan, reverb: 0.5, midi }));
      break;
    case 'pluck':
      out.push(vp('triangle', f, { a: 0.004, d: 0.5, r: 0.08, gain: v * 0.55, pan, reverb: 0.35, delay: 0.45, midi }));
      out.push(vp('sine', f * 2, { a: 0.002, d: 0.16, gain: v * 0.12, pan, reverb: 0.35, delay: 0.45, midi: midi + 12 }));
      break;
    case 'pulse':
      out.push(vp('triangle', f, { a: 0.01, d: 0.16, r: 0.05, gain: v * 0.8, filter: lp(700), pan, reverb: 0.15, midi }));
      break;
    case 'sub':
      out.push(vp('sine', f, { a: 0.08, hold: sustain(0.08), d: 0.01, s: 1, r: 0.35, gain: v * 0.7, pan, reverb: 0, midi }));
      break;
    case 'pass':
      out.push(vp('noise', 0, { a: 1.1, hold: 0.4, d: 1.7, gain: v * 0.6, filter: bp(300, 1700, 1.6), pan, reverb: 0.4 }));
      out.push(vp('sine', 196, { f1: 150, glide: 3.2, a: 1.2, hold: 0.3, d: 1.6, gain: v * 0.12, pan, reverb: 0.3 }));
      break;
    case 'chirp':
      out.push(vp('sine', f, { f1: f * 1.26, glide: 0.04, a: 0.004, d: 0.055, gain: v * 0.5, pan, reverb: 0.3, midi }));
      break;
    case 'cricket':
      for (let i = 0; i < 3; i++) out.push(vp('sine', 4300, { t: i * 0.045, a: 0.004, d: 0.024, gain: v, pan, reverb: 0.2 }));
      break;
    case 'cluster':
      out.push(vp('triangle', f, { a: 1.8, hold: sustain(1.8), d: 0.01, s: 1, r: 2.5, gain: v * 0.45, unison: 14, detune, filter: lp(700), pan, reverb: 0.55, midi }));
      break;
    case 'noct_frog':
      out.push(vp('square', f / 2, { f1: f * 0.42, glide: 0.12, a: 0.01, d: 0.18, gain: v * 0.32, filter: lp(700, 500, 3), pan, reverb: 0.4, midi: midi - 12 }));
      out.push(vp('square', f / 2, { t: 0.22, f1: f * 0.42, glide: 0.1, a: 0.01, d: 0.14, gain: v * 0.22, filter: lp(650, 450, 3), pan, reverb: 0.4, midi: midi - 12 }));
      out.push(vp('sine', f, { a: 0.3, hold: sustain(0.6), d: 0.3, r: 0.6, gain: v * 0.35, pan, reverb: 0.5, midi }));
      break;
    case 'noct_tide':
      out.push(vp('sine', f, { a: 0.9, hold: sustain(1.2), d: 0.4, s: 0.6, r: 1.2, gain: v * 0.5, pan, reverb: 0.6, midi }));
      out.push(vp('noise', 0, { a: 1.0, hold: 0.4, d: 1.4, gain: v * 0.22, filter: lp(520, 260), pan: -pan, reverb: 0.5 }));
      break;
    case 'noct_wind':
      out.push(vp('sine', f, { a: 0.28, hold: sustain(0.5), d: 0.2, s: 0.8, r: 0.8, gain: v * 0.5, unison: 6, pan, reverb: 0.55, midi }));
      out.push(vp('noise', 0, { a: 0.2, hold: sustain(0.4), d: 0.3, r: 0.5, gain: v * 0.08, filter: bp(f * 2, f * 2, 6), pan, reverb: 0.5 }));
      break;
    case 'ensemble':
      out.push(vp('triangle', f, { a: 0.005, d: Math.max(0.5, n.dur), r: 0.15, gain: v * 0.55, pan, reverb: 0.45, midi }));
      out.push(vp('square', f, { a: 0.004, d: 0.18, gain: v * 0.1, filter: lp(1800, 900), pan, reverb: 0.45, midi }));
      break;
  }
  return out;
}

/**
 * How much a score voice matters when the pool is full: 2 the bed (drone, pad, sub line), 1 the melodic layers and the
 * Daemmer cluster, 0 decoration. A note never steals a voice that matters more; it is dropped instead, so a struggling device
 * plays a thinner score rather than a chopped one.
 */
export function voicePriority(voice: VoiceId): 0 | 1 | 2 {
  switch (voice) {
    case 'drone': case 'pad': case 'sub': return 2;
    case 'cluster': case 'bell': case 'ensemble': case 'noct_frog': case 'noct_tide': case 'noct_wind': case 'pass': return 1;
    default: return 0;
  }
}

/** What the allocator needs to know about a pooled voice (context times in seconds). */
export interface VoiceSlot { end: number; rel: number; prio: number }

/**
 * From when on a part counts as a tail that may be taken over (offset from its start): a sustained part once its
 * release begins, a struck part (no sustain) half way through its decay.
 */
export function tailFrom(p: { a: number; hold: number; d: number; s: number; r: number }): number {
  return p.s > 0 ? p.a + p.hold + p.d : p.a + p.hold + p.d * 0.5;
}

/**
 * Picks the voice for a part starting at `at` with priority `prio`: a free voice; else the voice whose note is already
 * in its release and ends first; else the least important sustained voice not above `prio`, the one ending first;
 * else -1 (drop the part). Pure, so the policy is tested without WebAudio.
 */
export function pickVoice(slots: readonly VoiceSlot[], at: number, prio: number): number {
  let tail = -1, held = -1;
  for (let i = 0; i < slots.length; i++) {
    const s = slots[i];
    if (s.end <= at) return i;
    if (s.rel <= at) {
      if (tail < 0 || s.end < slots[tail].end) tail = i;
    } else if (s.prio <= prio) {
      const h = held >= 0 ? slots[held] : null;
      if (!h || s.prio < h.prio || (s.prio === h.prio && s.end < h.end)) held = i;
    }
  }
  return tail >= 0 ? tail : held;
}
