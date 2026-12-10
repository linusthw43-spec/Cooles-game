// Every SfxId as a small synth patch (ARCHITECTURE 16). Pure: a patch is a list of parts with envelopes, glides and
// filters, so tests can render every sound in node; the engine plays the same parts through pooled WebAudio voices.
import type { SfxId } from '../core/ports';
import { echoMotif, kiBlip, placeMidi } from './composer';
import { degreeMidi, midiHz } from './theory';

export type Wave = 'sine' | 'triangle' | 'square' | 'sawtooth' | 'noise';
export interface SfxFilter { type: 'lowpass' | 'highpass' | 'bandpass'; f0: number; f1: number; q: number }
export interface SfxPart {
  wave: Wave;
  t: number;                 // start offset, seconds
  f0: number; f1: number;    // frequency glide (Hz); noise parts ignore it
  glide: number;             // seconds from f0 to f1
  a: number; hold: number; d: number; s: number; r: number;   // attack, hold at peak, decay to s × peak, release (seconds)
  gain: number;              // peak, 0..1
  filter: SfxFilter | null;
  pan: number;
  reverb: number;            // send 0..1
  midi: number;              // scale note of a tonal part, -1 otherwise
}
export type SfxBus = 'ui' | 'sfx';
export interface SfxOpts { pitch?: number; variant?: number; climb?: number }

export function busOf(id: SfxId): SfxBus {
  return id.startsWith('ui.') ? 'ui' : 'sfx';
}

interface PartOpts { t?: number; a?: number; hold?: number; d?: number; s?: number; r?: number; gain?: number; to?: number; glide?: number; filter?: SfxFilter | null; pan?: number; reverb?: number }
function part(wave: Wave, f: number, o: PartOpts, midi = -1): SfxPart {
  return {
    wave, t: o.t ?? 0, f0: f, f1: o.to ?? f, glide: o.glide ?? 0,
    a: o.a ?? 0.005, hold: o.hold ?? 0, d: o.d ?? 0.1, s: o.s ?? 0, r: o.r ?? 0.05,
    gain: o.gain ?? 0.3, filter: o.filter ?? null, pan: o.pan ?? 0, reverb: o.reverb ?? 0.15, midi,
  };
}
/** A tonal part on a scale degree (D4 = 0). */
function tone(wave: Wave, degree: number, o: PartOpts): SfxPart {
  const m = degreeMidi(degree);
  return part(wave, midiHz(m), o, m);
}
function toneMidi(wave: Wave, m: number, o: PartOpts): SfxPart {
  return part(wave, midiHz(m), o, m);
}
function noise(o: PartOpts & { filter: SfxFilter }): SfxPart {
  return part('noise', 0, o);
}
const lp = (f0: number, f1 = f0, q = 0.7): SfxFilter => ({ type: 'lowpass', f0, f1, q });
const hp = (f0: number, f1 = f0, q = 0.7): SfxFilter => ({ type: 'highpass', f0, f1, q });
const bp = (f0: number, f1 = f0, q = 1.2): SfxFilter => ({ type: 'bandpass', f0, f1, q });
/** A struck bell: fundamental plus two inharmonic partials. */
function bell(degree: number, t: number, gain: number, decay = 1.6, octave = 0): SfxPart[] {
  const m = degreeMidi(degree) + octave * 12;
  const f = midiHz(m);
  return [
    part('sine', f, { t, a: 0.003, d: decay, gain, reverb: 0.45 }, m),
    part('sine', f * 2.76, { t, a: 0.002, d: decay * 0.45, gain: gain * 0.3, reverb: 0.45 }),
    part('sine', f * 5.4, { t, a: 0.001, d: decay * 0.2, gain: gain * 0.14, reverb: 0.45 }),
  ];
}

type Patch = (o: SfxOpts) => SfxPart[];
const PATCHES: Record<SfxId, Patch> = {
  'ui.tap': () => [part('sine', 1320, { to: 1180, glide: 0.04, d: 0.05, r: 0.03, gain: 0.18, reverb: 0 }), part('triangle', 2640, { d: 0.03, gain: 0.05, reverb: 0 })],
  'ui.confirm': () => [tone('sine', 11, { d: 0.12, gain: 0.2, reverb: 0.1 }), tone('sine', 14, { t: 0.07, d: 0.22, gain: 0.22, reverb: 0.15 })],
  'ui.deny': () => [part('square', 220, { to: 180, glide: 0.1, d: 0.08, s: 0.3, r: 0.05, gain: 0.1, filter: lp(900), reverb: 0 }), part('square', 196, { t: 0.11, to: 160, glide: 0.1, d: 0.1, gain: 0.09, filter: lp(800), reverb: 0 })],
  'ui.open': () => [part('triangle', 520, { to: 780, glide: 0.12, a: 0.01, d: 0.14, gain: 0.12, reverb: 0.05 }), noise({ a: 0.02, d: 0.12, gain: 0.05, filter: bp(2000, 4200) })],
  'ui.close': () => [part('triangle', 760, { to: 480, glide: 0.12, a: 0.01, d: 0.12, gain: 0.11, reverb: 0.05 }), noise({ a: 0.01, d: 0.1, gain: 0.04, filter: bp(3600, 1800) })],
  'ui.tab': () => [part('triangle', 930, { d: 0.04, r: 0.02, gain: 0.12, reverb: 0 })],

  'build.place': (o) => {
    const m = placeMidi(o.climb ?? 0);
    return [
      part('sine', 150, { to: 62, glide: 0.12, d: 0.16, gain: 0.42, reverb: 0.05 }),
      noise({ d: 0.05, gain: 0.16, filter: lp(1800, 400) }),
      toneMidi('triangle', m, { t: 0.03, d: 0.35, gain: 0.2, reverb: 0.3 }),
      toneMidi('sine', m + 12, { t: 0.03, d: 0.2, gain: 0.06, reverb: 0.3 }),
    ];
  },
  'build.queue': () => [tone('sine', 9, { d: 0.07, gain: 0.14, reverb: 0.1 }), tone('sine', 11, { t: 0.08, d: 0.09, gain: 0.12, reverb: 0.1 }), noise({ d: 0.02, gain: 0.05, filter: hp(3000) })],
  'build.complete': () => [
    ...[7, 9, 11, 14].map((d, i) => tone('triangle', d, { t: i * 0.07, d: 0.45, gain: 0.17, reverb: 0.4 })),
    noise({ t: 0.25, a: 0.02, d: 0.5, gain: 0.05, filter: hp(6000) }),
  ],
  'build.upgrade': () => [
    part('sawtooth', 147, { a: 0.04, hold: 0.2, d: 0.4, s: 0.2, r: 0.3, gain: 0.12, filter: lp(300, 2600, 2) }),
    tone('triangle', 7, { t: 0.32, d: 0.6, gain: 0.16, reverb: 0.4 }), tone('triangle', 11, { t: 0.36, d: 0.6, gain: 0.13, reverb: 0.4 }), tone('triangle', 14, { t: 0.4, d: 0.8, gain: 0.14, reverb: 0.4 }),
  ],
  'build.demolish': () => [noise({ a: 0.01, hold: 0.1, d: 0.6, gain: 0.32, filter: lp(1400, 160) }), part('sine', 92, { to: 46, glide: 0.4, d: 0.5, gain: 0.35, reverb: 0.05 })],
  'rubble.clear': () => [noise({ d: 0.09, gain: 0.2, filter: bp(1500, 900, 1.5) }), noise({ t: 0.05, d: 0.06, gain: 0.12, filter: bp(2600, 1700, 1.5) }), tone('triangle', 4, { t: 0.02, d: 0.06, gain: 0.05, reverb: 0 })],
  'ruin.salvage': () => [
    noise({ a: 0.01, hold: 0.06, d: 0.45, gain: 0.26, filter: lp(2000, 300) }),
    part('square', 311, { t: 0.08, d: 0.25, gain: 0.07, filter: lp(2400) }), part('square', 523, { t: 0.08, d: 0.18, gain: 0.05, filter: lp(2400) }),
    part('sine', 840, { t: 0.08, d: 0.5, gain: 0.06, reverb: 0.4 }),
  ],
  'ruin.preserve': () => [
    tone('triangle', 0, { a: 0.18, hold: 0.2, d: 0.6, gain: 0.12, reverb: 0.5 }), tone('triangle', 2, { a: 0.2, hold: 0.2, d: 0.6, gain: 0.1, reverb: 0.5 }), tone('triangle', 4, { a: 0.22, hold: 0.2, d: 0.6, gain: 0.1, reverb: 0.5 }),
    ...bell(11, 0.3, 0.14, 1.4),
  ],
  'landmark.restore': () => [
    ...bell(0, 0, 0.3, 2.4, -1),
    tone('sawtooth', -7, { a: 0.5, hold: 0.6, d: 1.2, gain: 0.08, filter: lp(500, 1800), reverb: 0.6 }),
    tone('triangle', 2, { t: 0.2, a: 0.5, hold: 0.5, d: 1.2, gain: 0.1, reverb: 0.6 }), tone('triangle', 4, { t: 0.25, a: 0.5, hold: 0.5, d: 1.2, gain: 0.09, reverb: 0.6 }), tone('triangle', 8, { t: 0.3, a: 0.5, hold: 0.5, d: 1.4, gain: 0.08, reverb: 0.6 }),
  ],

  'light.ignite': () => [
    noise({ a: 0.12, d: 0.35, gain: 0.14, filter: hp(800, 5000) }),
    part('sine', 220, { to: 440, glide: 0.3, a: 0.05, d: 0.5, gain: 0.2, reverb: 0.4 }),
    ...bell(11, 0.28, 0.16, 1.6),
  ],
  'light.fail': () => [
    part('sine', 440, { to: 210, glide: 0.4, a: 0.01, hold: 0.05, d: 0.4, gain: 0.18, filter: lp(1600, 500), reverb: 0.2 }),
    part('square', 120, { t: 0.05, d: 0.04, gain: 0.05, filter: lp(900) }), part('square', 120, { t: 0.16, d: 0.04, gain: 0.04, filter: lp(900) }),
    noise({ t: 0.02, d: 0.25, gain: 0.07, filter: bp(4000, 2000, 2) }),
  ],
  'light.pulse': () => [
    part('sine', 82, { to: 55, glide: 0.8, a: 0.02, hold: 0.1, d: 1.0, gain: 0.42, reverb: 0.3 }),
    noise({ a: 0.25, d: 0.9, gain: 0.12, filter: bp(500, 3000, 0.8) }),
    tone('triangle', 14, { t: 0.3, a: 0.1, d: 1.0, gain: 0.1, reverb: 0.7 }), tone('triangle', 18, { t: 0.4, a: 0.1, d: 1.0, gain: 0.08, reverb: 0.7 }),
  ],
  'night.warning': () => [
    tone('sawtooth', -7, { a: 0.06, hold: 0.25, d: 0.25, s: 0.4, r: 0.2, gain: 0.12, filter: lp(700) }),
    tone('sawtooth', -8, { t: 0.55, a: 0.06, hold: 0.35, d: 0.3, s: 0.4, r: 0.3, gain: 0.12, filter: lp(650) }),
  ],
  'flood.start': () => [
    noise({ a: 0.9, hold: 0.8, d: 1.5, gain: 0.32, filter: lp(140, 420) }),
    tone('sawtooth', -14, { a: 0.8, hold: 0.8, d: 1.4, gain: 0.08, filter: lp(320), reverb: 0.4 }), tone('sawtooth', -13, { a: 0.9, hold: 0.7, d: 1.4, gain: 0.07, filter: lp(320), reverb: 0.4 }),
  ],
  'storm.start': () => [
    noise({ a: 0.4, hold: 0.6, d: 1.2, gain: 0.22, filter: bp(400, 1700, 1.8) }),
    noise({ t: 0.5, a: 0.05, hold: 0.2, d: 1.6, gain: 0.3, filter: lp(260, 90) }),
  ],
  'quelle.sealed': () => [
    ...[11, 14, 15, 18].map((d, i) => tone('sine', d, { t: i * 0.09, d: 0.7, gain: 0.14, reverb: 0.6 })),
    part('sine', 110, { to: 70, glide: 0.2, d: 0.3, gain: 0.25, reverb: 0.1 }),
  ],
  'quelle.bedded': () => [
    tone('triangle', -7, { a: 0.4, hold: 0.4, d: 1.2, gain: 0.12, reverb: 0.6 }), tone('triangle', -3, { a: 0.45, hold: 0.4, d: 1.2, gain: 0.1, reverb: 0.6 }), tone('triangle', 2, { a: 0.5, hold: 0.4, d: 1.3, gain: 0.09, reverb: 0.6 }),
    noise({ a: 0.4, d: 1.0, gain: 0.05, filter: lp(900) }),
  ],
  'pickup': () => [tone('sine', 14, { a: 0.003, d: 0.14, gain: 0.2, reverb: 0.3 }), tone('sine', 18, { t: 0.06, d: 0.26, gain: 0.17, reverb: 0.4 }), noise({ d: 0.05, gain: 0.04, filter: hp(7000) })],

  'expedition.depart': () => [
    tone('sawtooth', 0, { a: 0.06, hold: 0.25, d: 0.3, s: 0.5, r: 0.2, gain: 0.12, filter: lp(1200) }),
    tone('sawtooth', 4, { t: 0.45, a: 0.06, hold: 0.45, d: 0.4, s: 0.5, r: 0.4, gain: 0.12, filter: lp(1300), reverb: 0.4 }),
    noise({ a: 0.3, hold: 0.4, d: 0.8, gain: 0.1, filter: lp(240) }),
  ],
  'expedition.funk': () => [
    noise({ a: 0.02, hold: 0.5, d: 0.2, gain: 0.06, filter: bp(2200, 2200, 3) }),
    ...[0, 0.12, 0.24, 0.5].map((t, i) => part('square', 1180, { t: 0.08 + t, d: i === 3 ? 0.16 : 0.06, gain: 0.06, filter: bp(1180, 1180, 4), reverb: 0 })),
  ],
  'expedition.return': () => [
    tone('sawtooth', 4, { a: 0.05, hold: 0.2, d: 0.3, s: 0.5, r: 0.2, gain: 0.11, filter: lp(1300) }),
    tone('sawtooth', 7, { t: 0.35, a: 0.06, hold: 0.5, d: 0.5, s: 0.5, r: 0.5, gain: 0.12, filter: lp(1500), reverb: 0.4 }),
    tone('triangle', 2, { t: 0.35, a: 0.2, hold: 0.4, d: 0.7, gain: 0.08, reverb: 0.5 }), tone('triangle', 11, { t: 0.4, a: 0.2, hold: 0.4, d: 0.8, gain: 0.07, reverb: 0.5 }),
  ],
  'expedition.choice': () => [tone('triangle', 8, { d: 0.18, gain: 0.16, reverb: 0.2 }), tone('triangle', 7, { t: 0.09, d: 0.3, gain: 0.14, reverb: 0.25 })],
  'check.ok': () => [tone('sine', 11, { d: 0.18, gain: 0.18, reverb: 0.3 }), tone('sine', 14, { t: 0.1, d: 0.4, gain: 0.2, reverb: 0.4 }), tone('sine', 16, { t: 0.2, d: 0.5, gain: 0.12, reverb: 0.5 })],
  'check.fail': () => [tone('triangle', 2, { d: 0.22, gain: 0.16, filter: lp(1400), reverb: 0.2 }), tone('triangle', 0, { t: 0.16, d: 0.5, gain: 0.16, filter: lp(900), reverb: 0.3 })],

  'research.done': () => [...[7, 8, 11, 14].map((d, i) => tone('triangle', d, { t: i * 0.06, d: 0.4, gain: 0.13, filter: lp(5200), reverb: 0.5 })), ...bell(14, 0.3, 0.12, 1.3)],
  'echo.found': (o) => echoMotif(o.variant ?? 0).flatMap((n) => {
    const f = midiHz(n.midi);
    return [
      part('sine', f, { t: n.dt, a: 0.004, d: n.dur * 1.4, gain: n.vel * 0.5, reverb: 0.6 }, n.midi),
      part('sine', f * 2.76, { t: n.dt, a: 0.002, d: n.dur * 0.5, gain: n.vel * 0.12, reverb: 0.6 }),
      part('triangle', f / 2, { t: n.dt, a: 0.05, d: n.dur * 1.2, gain: n.vel * 0.12, reverb: 0.6 }, n.midi - 12),
    ];
  }),
  'echo.open': () => [tone('sine', 4, { a: 0.35, hold: 0.1, d: 0.5, gain: 0.16, reverb: 0.6 }), tone('sine', 7, { t: 0.25, a: 0.3, d: 0.8, gain: 0.14, reverb: 0.7 }), noise({ a: 0.3, d: 0.4, gain: 0.03, filter: hp(5000) })],
  'ki.blip': (o) => kiBlip(o.variant ?? 0).flatMap((n) => [
    toneMidi('square', n.midi, { t: n.dt, a: 0.003, d: n.dur, r: 0.02, gain: n.vel * 0.3, filter: lp(2600), reverb: 0.15 }),
    toneMidi('sine', n.midi, { t: n.dt, a: 0.003, d: n.dur * 1.6, gain: n.vel * 0.4, reverb: 0.15 }),
  ]),
  'rank.up': () => [...[0, 4, 7, 9, 11].map((d, i) => tone('triangle', d, { t: i * 0.08, d: 0.6, gain: 0.13, reverb: 0.5 })), ...bell(14, 0.42, 0.18, 1.8)],
  'achievement': () => [...bell(14, 0, 0.16, 1.4), ...bell(15, 0.12, 0.12, 1.3), ...bell(18, 0.24, 0.12, 1.6), noise({ t: 0.1, a: 0.05, d: 0.6, gain: 0.04, filter: hp(7000) })],
  'chapter': () => [
    tone('sawtooth', -7, { a: 1.2, hold: 1.0, d: 1.6, gain: 0.08, filter: lp(400, 2000), reverb: 0.7 }),
    tone('triangle', 0, { a: 1.0, hold: 1.0, d: 1.6, gain: 0.1, reverb: 0.7 }), tone('triangle', 2, { a: 1.1, hold: 1.0, d: 1.6, gain: 0.09, reverb: 0.7 }),
    tone('triangle', 4, { a: 1.2, hold: 1.0, d: 1.6, gain: 0.09, reverb: 0.7 }), tone('triangle', 8, { a: 1.3, hold: 1.0, d: 1.6, gain: 0.07, reverb: 0.7 }),
    ...bell(7, 0.9, 0.22, 2.2), ...bell(11, 1.5, 0.14, 2.0),
  ],
  'funken': () => [part('sine', 2200, { to: 3100, glide: 0.06, d: 0.08, gain: 0.08, reverb: 0.2 }), noise({ d: 0.02, gain: 0.03, filter: hp(6000) })],
};

/** The parts of a sound effect. `pitch` shifts every part by semitones (play opts); `variant` picks the Echo thread or the blip. */
export function sfxParts(id: SfxId, opts: SfxOpts = {}): SfxPart[] {
  const parts = PATCHES[id](opts);
  const k = opts.pitch ? Math.pow(2, opts.pitch / 12) : 1;
  if (k !== 1) for (const p of parts) { p.f0 *= k; p.f1 *= k; if (p.midi >= 0) p.midi += opts.pitch ?? 0; }
  return parts;
}

export function partLength(p: SfxPart): number {
  return p.a + p.hold + p.d + p.r;
}
export function sfxDuration(parts: readonly SfxPart[]): number {
  let end = 0;
  for (const p of parts) end = Math.max(end, p.t + partLength(p));
  return end;
}
/** Envelope value of a part at `t` seconds after its own start (0 outside). Mirrors the engine's automation. */
export function envelopeAt(p: SfxPart, t: number): number {
  if (t <= 0) return 0;
  if (t < p.a) return p.gain * (t / p.a);
  let u = t - p.a;
  if (u < p.hold) return p.gain;
  u -= p.hold;
  const sus = p.gain * p.s;
  if (u < p.d) return p.gain + (sus - p.gain) * (u / p.d);
  u -= p.d;
  if (u < p.r) return sus * (1 - u / p.r);
  return 0;
}
/** Instantaneous frequency of a part (linear glide). */
export function freqAt(p: SfxPart, t: number): number {
  if (p.glide <= 0 || t >= p.glide) return p.f1;
  return p.f0 + (p.f1 - p.f0) * Math.max(0, t / p.glide);
}
