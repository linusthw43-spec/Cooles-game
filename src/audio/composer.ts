// The generative score (ARCHITECTURE 16). Pure and deterministic: the same (seed, time window, tier, night, context)
// always yields the same notes, and composing [a, c) equals composing [a, b) and then [b, c), so the backend can
// schedule in arbitrary look-ahead slices. No WebAudio here; the engine turns NoteEvents into sound.
import { D2, D3, NIGHT_CHAINS, DAY_CHAINS, PENTA_DAY, PENTA_NIGHT, degreeMidi, hash01, pentaMidi, triad } from './theory';

export type VoiceId =
  | 'drone' | 'bell' | 'pad' | 'pluck' | 'pulse' | 'sub' | 'pass'
  | 'chirp' | 'cricket' | 'cluster' | 'noct_frog' | 'noct_tide' | 'noct_wind' | 'ensemble';
export const VOICE_IDS: readonly VoiceId[] = ['drone', 'bell', 'pad', 'pluck', 'pulse', 'sub', 'pass', 'chirp', 'cricket', 'cluster', 'noct_frog', 'noct_tide', 'noct_wind', 'ensemble'];
/** Voices without a pitch (midi is -1). */
export const UNPITCHED: ReadonlySet<VoiceId> = new Set<VoiceId>(['pass', 'cricket']);

export interface NoteEvent {
  t: number;          // seconds on the music timeline
  dur: number;        // seconds until release starts
  midi: number;       // -1 for unpitched voices
  vel: number;        // 0..1
  voice: VoiceId;
  pan: number;        // -1..1
  detune: number;     // cents
}
export type Scene = 'title' | 'game' | 'dialogue' | 'ending';
export interface ComposerContext {
  scene: Scene;
  density: number;            // 0..1, residents (pluck density)
  darkness: number;           // 0..1, share of unlit Daemmer on screen
  shortage: boolean;          // energy shortage: detuned pads
  storm: number;              // 0..1
  dunkelstunde: boolean;      // the music thins to the drone and the bell
  green: number;              // 0..1, greenery near the camera (birds by day, crickets at night)
  daemmer: boolean;           // false after an ending that removed the Daemmer: no fog cluster
  nocturne: 0 | 1 | 2 | 3;    // Odile's Nocturne: 0 none, 1 frog, 2 tide, 3 wind
  konzert: boolean;           // Nachklang-Konzert: plaza ensemble at night
  maglev: boolean;            // the Schleife runs: passes in tier 3
}
export interface NoteSink { note(t: number, dur: number, midi: number, vel: number, voice: VoiceId, pan: number, detune: number): void }

export const BPM = 72;
/** Scale steps of the plaza ensemble's arpeggio over one bar of eighths. */
const KONZERT_ARP: readonly number[] = [0, 2, 4, 7, 4, 2, 4, 2];
export const BEAT = 60 / BPM;
export const BAR = BEAT * 4;
export const LOOKAHEAD_SEC = 0.12;

export function defaultContext(): ComposerContext {
  return { scene: 'game', density: 0, darkness: 0, shortage: false, storm: 0, dunkelstunde: false, green: 0, daemmer: true, nocturne: 0, konzert: false, maglev: false };
}

/** City tier from residents: 0 wind, drone and bell · 1 pad · 2 plucks · 3 pulse, sub line, maglev passes. */
export function tierOf(residents: number): 0 | 1 | 2 | 3 {
  if (residents >= 240) return 3;
  if (residents >= 60) return 2;
  if (residents >= 12) return 1;
  return 0;
}

/** Root degree (D = 0) of the chord sounding in bar `bar`. Night weight picks the Dorian chains. */
export function chordRoot(seed: number, bar: number, night01: number): number {
  const phrase = Math.floor(bar / 8);
  const night = hash01(seed, phrase, 11) < nightWeight(night01);
  const chains = night ? NIGHT_CHAINS : DAY_CHAINS;
  const chain = chains[Math.floor(hash01(seed, phrase, 12) * chains.length)];
  return chain[Math.floor((((bar % 8) + 8) % 8) / 2)];
}
function nightWeight(night01: number): number {
  return Math.min(1, Math.max(0, 0.08 + night01 * 0.92));
}

/** Iterates the grid slots k (time k * dur) inside [from, to). */
function slots(from: number, to: number, dur: number, fn: (k: number, t: number) => void): void {
  // exact membership (from <= k * dur < to) with the same products on both sides of a boundary
  let k = Math.max(0, Math.ceil(from / dur));
  while (k > 0 && (k - 1) * dur >= from) k--;
  while (k * dur < from) k++;
  for (; k * dur < to; k++) fn(k, k * dur);
}

/** Writes every note that starts inside [from, to) into `sink`. */
export function composeTo(sink: NoteSink, seed: number, from: number, to: number, tierIn: number, night01: number, ctx: ComposerContext): void {
  if (!(to > from)) return;
  const scene = ctx.scene;
  const tier = scene === 'title' ? Math.min(tierIn, 1) : scene === 'ending' ? Math.max(tierIn, 2) : tierIn;
  const night = scene === 'ending' ? night01 * 0.5 : night01;
  const thin = ctx.dunkelstunde;
  const dialogue = scene === 'dialogue';
  const s = seed | 0;

  // ---- tier 0: the D2 drone (every two bars, long cross-fade) and the beacon heartbeat bell
  slots(from, to, BAR * 2, (_k, t) => {
    sink.note(t, BAR * 2 + 1.6, D2, 0.34, 'drone', 0, ctx.shortage ? -9 : 0);
    if (tier >= 1 && !thin) sink.note(t + 0.02, BAR * 2 + 1.4, D2 + 7, 0.16, 'drone', 0.2, 0);
  });
  slots(from, to, BAR, (k, t) => {
    const r = hash01(s, k, 21);
    const pitch = scene === 'title' ? (k % 2 === 0 ? degreeMidi(4) : degreeMidi(7)) : r < 0.55 ? degreeMidi(7) : r < 0.85 ? degreeMidi(4) : degreeMidi(11);
    const every = scene === 'title' ? 2 : 1;
    if (k % every !== 0) return;
    sink.note(t, 0.25, pitch, 0.32, 'bell', -0.15, 0);
    sink.note(t + BEAT * 0.42, 0.25, pitch, 0.15, 'bell', 0.15, 0);        // the heartbeat's second, softer strike
  });
  if (thin) return;

  // ---- darkness: a quiet beating cluster when the camera looks into unlit Daemmer
  if (ctx.daemmer && ctx.darkness > 0.05) {
    slots(from, to, BAR * 2, (k, t) => {
      const v = 0.18 * Math.min(1, ctx.darkness);
      const lift = hash01(s, k, 31) < 0.5 ? 0 : 2;                         // D E F or F G A: seconds that beat
      sink.note(t + BEAT, BAR * 2, degreeMidi(lift, D3), v, 'cluster', -0.3, -7);
      sink.note(t + BEAT * 1.5, BAR * 2 - BEAT * 0.5, degreeMidi(lift + 1, D3), v * 0.9, 'cluster', 0.3, 6);
      sink.note(t + BEAT * 2, BAR * 2 - BEAT, degreeMidi(lift + 2, D3), v * 0.8, 'cluster', 0, -4);
    });
  }

  // ---- tier 1: four-voice pad over the slow chord chain
  if (tier >= 1) {
    slots(from, to, BAR * 2, (k, t) => {
      const bar = k * 2;
      const root = chordRoot(s, bar, night);
      const [a, b, c] = triad(root);
      const extra = hash01(s, k, 41) < 0.5 ? root + 6 : root + 8;          // seventh or ninth, still diatonic
      const voicing = [a - 7, b, c, extra];
      const detune = ctx.shortage ? 22 : 4;
      const vel = scene === 'title' ? 0.2 : 0.17;
      for (let i = 0; i < 4; i++) {
        let m = degreeMidi(voicing[i], D3);
        while (m > 74) m -= 12;
        while (m < 45) m += 12;
        sink.note(t + i * 0.05, BAR * 2 + 0.6, m, vel, 'pad', (i - 1.5) * 0.35, i % 2 === 0 ? detune : -detune);
      }
    });
  }

  // ---- tier 2: pentatonic plucks with delay, density follows the residents
  if (tier >= 2) {
    const p = (dialogue ? 0.5 : 1) * (0.1 + 0.42 * Math.min(1, Math.max(0, ctx.density)));
    slots(from, to, BEAT / 2, (k, t) => {
      const onBeat = k % 2 === 0 ? 1.25 : 0.8;
      if (hash01(s, k, 51) >= p * onBeat) return;
      const useNight = hash01(s, Math.floor(k / 64), 52) < nightWeight(night);
      const set = useNight ? PENTA_NIGHT : PENTA_DAY;
      const idx = Math.floor(hash01(s, k, 53) * 9);
      sink.note(t, 0.18, pentaMidi(set, idx, 62), 0.22 + 0.12 * hash01(s, k, 54), 'pluck', hash01(s, k, 55) * 1.2 - 0.6, 0);
    });
  }

  // ---- tier 3: soft pulse, sub line, maglev passes
  if (tier >= 3 && !dialogue) {
    slots(from, to, BEAT / 2, (k, t) => {
      const bar = Math.floor(k / 8);
      const root = chordRoot(s, bar, night);
      const accent = k % 8 === 0 ? 1 : k % 2 === 0 ? 0.7 : 0.45;
      sink.note(t, 0.12, degreeMidi(root, D3), 0.12 * accent, 'pulse', 0, 0);
    });
    slots(from, to, BAR / 2, (k, t) => {
      const root = chordRoot(s, Math.floor(k / 2), night);
      sink.note(t, BAR / 2 - 0.1, degreeMidi(root, D2), 0.24, 'sub', 0, 0);
    });
    if (ctx.maglev) {
      slots(from, to, BAR * 4, (k, t) => {
        if (hash01(s, k, 61) < 0.55) sink.note(t + hash01(s, k, 62) * BAR * 2, 3.2, -1, 0.3, 'pass', hash01(s, k, 63) < 0.5 ? -1 : 1, 0);
      });
    }
  }

  // ---- greenery: birds by day, crickets at night
  if (ctx.green > 0.02) {
    if (night < 0.5) {
      slots(from, to, BEAT, (k, t) => {
        if (hash01(s, k, 71) >= ctx.green * 0.22 * (1 - night * 2)) return;
        const n = 2 + Math.floor(hash01(s, k, 72) * 3);
        const base = Math.floor(hash01(s, k, 73) * 5);
        const pan = hash01(s, k, 74) * 1.6 - 0.8;
        for (let i = 0; i < n; i++) sink.note(t + i * 0.085, 0.05, pentaMidi(PENTA_DAY, base + (i % 2) * 2, 84), 0.1, 'chirp', pan, 0);
      });
    } else {
      slots(from, to, BEAT / 2, (k, t) => {
        if (hash01(s, k, 75) >= ctx.green * 0.35) return;
        sink.note(t, 0.3, -1, 0.06 + 0.04 * hash01(s, k, 76), 'cricket', hash01(s, k, 77) * 1.8 - 0.9, 0);
      });
    }
  }

  // ---- Odile's Nocturne: a slow night melody, its colour from nocturne_klang
  if (ctx.nocturne > 0 && night > 0.5 && !dialogue) {
    const voice: VoiceId = ctx.nocturne === 1 ? 'noct_frog' : ctx.nocturne === 2 ? 'noct_tide' : 'noct_wind';
    slots(from, to, BEAT * 2, (k, t) => {
      if (hash01(s, k, 81) >= 0.5) return;
      const bar = Math.floor(k / 2);
      const root = chordRoot(s, bar, night);
      const step = Math.floor(hash01(s, k, 82) * 3) * 2;                 // a chord tone, up an octave
      sink.note(t, BEAT * 1.6, degreeMidi(root + step + 7, D3), 0.2, voice, 0.25, 0);
    });
  }

  // ---- Nachklang-Konzert: a plaza ensemble at night
  if (ctx.konzert && night > 0.5 && !dialogue) {
    slots(from, to, BEAT / 2, (k, t) => {
      const bar = Math.floor(k / 8);
      const root = chordRoot(s, bar, night);
      const step = k % 8;
      const arp = KONZERT_ARP[step];
      if (step % 2 === 1 && hash01(s, k, 91) < 0.35) return;
      let m = degreeMidi(root + arp, D3);
      if (m < 57) m += 12;
      sink.note(t, 0.28, m, step === 0 ? 0.22 : 0.15, 'ensemble', -0.4, 0);
      if (step === 0) sink.note(t, BEAT * 1.8, degreeMidi(root, D3), 0.2, 'ensemble', 0.4, 0);
    });
  }
}

/** Convenience form for tests and tools: notes starting in [timeSec, timeSec + span). */
export function compose(seed: number, timeSec: number, tier: number, night01: number, ctx: ComposerContext, span = LOOKAHEAD_SEC): NoteEvent[] {
  const out: NoteEvent[] = [];
  composeTo({ note: (t, dur, midi, vel, voice, pan, detune) => { out.push({ t, dur, midi, vel, voice, pan, detune }); } }, seed, timeSec, timeSec + span, tier, night01, ctx);
  return out;
}

/** Global mix of the score: night lowers the cut-off and raises the reverb, looking into the Daemmer low-passes, storms add gusts. */
export interface MixParams { cutoff: number; reverb: number; wind: number; gust: number; duck: number }
export function mixParams(night01: number, ctx: ComposerContext): MixParams {
  const n = Math.min(1, Math.max(0, night01));
  const dark = ctx.daemmer ? Math.min(1, Math.max(0, ctx.darkness)) : 0;
  let cutoff = 5200 * Math.pow(0.42, n);                                // ~5.2 kHz by day, ~2.2 kHz at night
  cutoff *= 1 - 0.55 * dark;                                            // the Daemmer swallows the treble
  if (ctx.scene === 'dialogue') cutoff = Math.min(cutoff, 1400);
  if (ctx.dunkelstunde) cutoff = Math.min(cutoff, 1100);
  return {
    cutoff: Math.max(500, cutoff),
    reverb: 0.22 + 0.3 * n + 0.12 * dark,
    wind: 0.1 + 0.12 * n + 0.12 * dark + 0.25 * ctx.storm,
    gust: ctx.storm,
    duck: ctx.scene === 'dialogue' ? 0.5 : 1,
  };
}

// ---- stingers

export interface StingerNote { dt: number; midi: number; dur: number; vel: number }

/** The four-note Afterlight motif (A D E A, rising), varied per Echo thread (0..6): transposed by a diatonic step and re-timed. */
export function echoMotif(variant: number): StingerNote[] {
  const v = ((Math.floor(variant) % 7) + 7) % 7;
  const shift = [0, 2, -3, 1, 3, -1, -2][v];
  const times = [[0, 0.2, 0.4, 0.8], [0, 0.26, 0.4, 0.66], [0, 0.14, 0.42, 0.9], [0, 0.2, 0.3, 0.7]][v % 4];
  const degrees = [4, 7, 8, 11];
  return degrees.map((d, i) => ({ dt: times[i], midi: degreeMidi(d + shift), dur: i === 3 ? 1.4 : 0.35, vel: i === 3 ? 0.5 : 0.38 }));
}

/** Kandela speaks in scale-quantised blips: 2 to 4 short notes in the high Dorian register. */
export function kiBlip(n: number): StingerNote[] {
  const count = 2 + Math.floor(hash01(n, 3, 101) * 3);
  const out: StingerNote[] = [];
  let deg = 7 + Math.floor(hash01(n, 0, 102) * 5);
  for (let i = 0; i < count; i++) {
    out.push({ dt: i * 0.075, midi: degreeMidi(deg, 62), dur: 0.05, vel: 0.3 });
    deg += hash01(n, i, 103) < 0.5 ? -1 - Math.floor(hash01(n, i, 104) * 2) : 1 + Math.floor(hash01(n, i, 105) * 3);
    deg = Math.max(5, Math.min(15, deg));
  }
  return out;
}

/** Consecutive placements within 4 s climb the scale: step 0 is the root, every step one degree higher (two octaves at most). */
export function placeMidi(step: number): number {
  return degreeMidi(Math.min(14, Math.max(0, step)), 62);
}
