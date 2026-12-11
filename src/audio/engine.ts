// WebAudio backend (ARCHITECTURE 16). Graph: music, sfx and ui buses -> master -> compressor -> destination; reverb send
// through one ConvolverNode with a generated 2.8 s noise impulse; a tempo delay for the plucks; a wind bed made of
// filtered noise. No AudioWorklet, no samples. Every sound is a set of parts played through pooled voices
// (24 or 48 in total): a voice owns its filter, envelope gain, panner and sends; per note only the sources are new.
import { BEAT, LOOKAHEAD_SEC, composeTo, mixParams } from './composer';
import type { ComposerContext, NoteSink, Scene, VoiceId } from './composer';
import type { SfxPart } from './sfx';
import { partLength } from './sfx';
import { pickVoice, tailFrom, voiceParts, voicePriority } from './voices';
import type { VoicePart, VoiceSlot } from './voices';
import { hash01 } from './theory';

export type Pool = 'music' | 'sfx' | 'ui';
interface Voice extends VoiceSlot {
  filter: BiquadFilterNode; env: GainNode; pan: StereoPannerNode; rev: GainNode; dly: GainNode;
  // end: context time at which the voice is silent again · rel: when its release starts · prio: voicePriority of its note
  srcs: AudioScheduledSourceNode[];
}
type Part = SfxPart & Partial<Pick<VoicePart, 'unison' | 'delay' | 'detune'>>;

const INTERVAL_MS = 40;
/**
 * Voices per pool: 48 in total normally, 24 once the device shows it is struggling. The score's bed alone holds up to
 * 16 voices (overlapping drone and pad notes with their long releases); with every night layer on it peaks near 34.
 */
export const POOLS: Record<24 | 48, Record<Pool, number>> = { 48: { music: 34, sfx: 11, ui: 3 }, 24: { music: 17, sfx: 5, ui: 2 } };
/** Sound effects all share one priority: among themselves the oldest tail goes first. */
const SFX_PRIO = 1;

export interface MusicInput { tier: number; night01: number; ctx: ComposerContext; seed: number }

export class AudioEngine {
  readonly ctx: AudioContext;
  private readonly master: GainNode;
  private readonly musicIn: GainNode;
  private readonly musicFilter: BiquadFilterNode;
  private readonly musicGain: GainNode;
  private readonly sfxGain: GainNode;
  private readonly uiGain: GainNode;
  private readonly ambGain: GainNode;
  private readonly windFilter: BiquadFilterNode;
  private readonly windGain: GainNode;
  private readonly revMusic: GainNode;
  private readonly revSfx: GainNode;
  private readonly delayIn: GainNode;
  private readonly noise: AudioBuffer;
  private pools: Record<Pool, Voice[]> = { music: [], sfx: [], ui: [] };
  private budget: 24 | 48 = 48;
  private timer: ReturnType<typeof setInterval> | null = null;
  private origin = 0;                                  // context time of music time 0
  private cursor = 0;                                  // music time scheduled up to
  private lastTick = 0;
  private late = 0;
  private lateSince = 0;
  private music: MusicInput | null = null;
  private scene: Scene = 'title';
  private volume = { music: 0.7, sfx: 0.8 };
  private nextGust = 0;
  private readonly tmp: VoicePart[] = [];
  private readonly sink: NoteSink;

  constructor(ctx: AudioContext) {
    this.ctx = ctx;
    const c = ctx;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 3.5; comp.attack.value = 0.006; comp.release.value = 0.25;
    comp.connect(c.destination);
    this.master = c.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(comp);

    this.musicIn = c.createGain();
    this.musicFilter = c.createBiquadFilter();
    this.musicFilter.type = 'lowpass';
    this.musicFilter.frequency.value = 4000;
    this.musicFilter.Q.value = 0.5;
    this.musicGain = c.createGain();
    this.musicGain.gain.value = 0;
    this.musicIn.connect(this.musicFilter).connect(this.musicGain).connect(this.master);
    this.sfxGain = c.createGain();
    this.sfxGain.connect(this.master);
    this.uiGain = c.createGain();
    this.uiGain.connect(this.master);

    // reverb: a generated 2.8 s stereo noise impulse with an exponential tail
    const conv = c.createConvolver();
    conv.buffer = this.impulse(2.8);
    const revOut = c.createGain();
    revOut.gain.value = 0.55;
    conv.connect(revOut).connect(this.master);
    this.revMusic = c.createGain();
    this.revMusic.connect(conv);
    this.revSfx = c.createGain();
    this.revSfx.gain.value = 0.7;
    this.revSfx.connect(conv);

    // tempo delay for the plucks (dotted eighth), damped in the feedback loop, part of the music bus
    this.delayIn = c.createGain();
    const delay = c.createDelay(2);
    delay.delayTime.value = BEAT * 0.75;
    const fb = c.createGain();
    fb.gain.value = 0.38;
    const damp = c.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 2400;
    this.delayIn.connect(delay);
    delay.connect(damp).connect(fb).connect(delay);
    damp.connect(this.musicIn);

    // the wind bed
    this.noise = this.noiseBuffer(2);
    const wind = c.createBufferSource();
    wind.buffer = this.noise;
    wind.loop = true;
    this.windFilter = c.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.value = 420;
    this.windFilter.Q.value = 0.8;
    this.windGain = c.createGain();
    this.windGain.gain.value = 0;
    this.ambGain = c.createGain();
    this.ambGain.gain.value = 0;
    wind.connect(this.windFilter).connect(this.windGain).connect(this.ambGain).connect(this.master);
    wind.start();

    this.allocVoices();
    this.sink = {
      note: (t, dur, midi, vel, voice, pan, detune) => this.playNote(t, dur, midi, vel, voice, pan, detune),
    };
    this.applyMix(0);
  }

  // ---- lifecycle
  start(): void {
    if (this.timer) return;
    this.origin = this.ctx.currentTime + 0.05;
    this.cursor = 0;
    this.lastTick = this.ctx.currentTime;
    this.timer = setInterval(() => this.tick(), INTERVAL_MS);
  }
  suspend(): void {
    if (this.timer) { clearInterval(this.timer); this.timer = null; }
    void this.ctx.suspend().catch(() => undefined);
  }
  resume(): void {
    void this.ctx.resume().catch(() => undefined);
    if (!this.timer) {
      this.lastTick = this.ctx.currentTime;
      this.timer = setInterval(() => this.tick(), INTERVAL_MS);
    }
  }

  // ---- inputs
  setMusic(m: MusicInput): void { this.music = m; }
  setScene(scene: Scene): void {
    this.scene = scene;
    this.applyMix(0.6);
  }
  setVolume(v: { music: number; sfx: number }): void {
    this.volume = { music: clamp01(v.music), sfx: clamp01(v.sfx) };
    this.applyMix(0.08);
  }

  /** Plays a sound effect's parts `delay` seconds from now. */
  playSfx(parts: readonly SfxPart[], pool: 'sfx' | 'ui', opts: { gain: number; pan: number; delay: number }): void {
    if (this.ctx.state !== 'running') return;
    const t0 = this.ctx.currentTime + 0.01 + Math.max(0, opts.delay);
    for (const p of parts) this.start1(p, pool, t0 + p.t, opts.gain, opts.pan, SFX_PRIO);
  }

  // ---- scheduler
  private tick(): void {
    const c = this.ctx;
    if (c.state !== 'running') return;
    const now = c.currentTime;
    // CONTRACT-GAP: createAudio gets no quality preset (and audio may not read navigator), so the voice budget adapts to timer lateness.
    // a device that cannot keep the 40 ms timer gets half the voices
    if (now - this.lastTick > 0.15) {
      if (now - this.lateSince > 10) { this.late = 0; this.lateSince = now; }
      this.late += 1;
      if (this.late >= 3 && this.budget === 48) { this.budget = 24; this.allocVoices(); }
    }
    this.lastTick = now;
    const m = this.music;
    if (!m) return;
    const horizon = now - this.origin + LOOKAHEAD_SEC + INTERVAL_MS / 1000;
    if (this.cursor < now - this.origin) this.cursor = now - this.origin;   // after a stall: never schedule into the past
    if (horizon > this.cursor) {
      composeTo(this.sink, m.seed, this.cursor, horizon, m.tier, m.night01, m.ctx);
      this.cursor = horizon;
    }
    this.modulate(now, m);
  }

  private modulate(now: number, m: MusicInput): void {
    const mp = mixParams(m.night01, m.ctx);
    this.musicFilter.frequency.setTargetAtTime(mp.cutoff, now, 1.2);
    this.revMusic.gain.setTargetAtTime(mp.reverb, now, 1.5);
    const titleWind = this.scene === 'title' ? 0.7 : 1;
    if (now >= this.nextGust) {
      // gusts: a storm makes them frequent and strong; otherwise the wind just breathes
      const k = Math.floor(now * 3);
      const strength = mp.wind * (0.7 + 0.6 * hash01(k, 1, 7)) * (1 + mp.gust * hash01(k, 2, 7) * 1.5) * titleWind;
      this.windGain.gain.setTargetAtTime(Math.min(0.5, strength * 0.55), now, mp.gust > 0 ? 0.35 : 1.6);
      this.windFilter.frequency.setTargetAtTime(300 + 500 * hash01(k, 3, 7) + 600 * mp.gust, now, 0.9);
      this.nextGust = now + (mp.gust > 0 ? 0.6 + hash01(k, 4, 7) * 1.4 : 2 + hash01(k, 5, 7) * 3);
    }
    const duck = mp.duck;
    this.musicGain.gain.setTargetAtTime(this.musicLevel() * duck, now, 0.4);
  }

  private musicLevel(): number {
    const v = this.volume.music;
    return v * v * 0.9;
  }
  private applyMix(fade: number): void {
    const now = this.ctx.currentTime;
    const s = this.volume.sfx;
    const tc = Math.max(0.01, fade);
    const duck = this.scene === 'dialogue' ? 0.5 : 1;
    this.musicGain.gain.setTargetAtTime(this.musicLevel() * duck, now, tc);
    this.ambGain.gain.setTargetAtTime(this.musicLevel() * 0.9, now, tc);
    this.sfxGain.gain.setTargetAtTime(s * s, now, 0.03);
    this.uiGain.gain.setTargetAtTime(s * s * 0.8, now, 0.03);
  }

  private playNote(t: number, dur: number, midi: number, vel: number, voice: VoiceId, pan: number, detune: number): void {
    const now = this.ctx.currentTime;
    let at = this.origin + t;
    if (at < now) at = now + 0.005;
    const parts = this.tmp;
    parts.length = 0;
    voiceParts({ t, dur, midi, vel, voice, pan, detune }, parts);
    const prio = voicePriority(voice);
    for (const p of parts) this.start1(p, 'music', at + p.t, 1, 0, prio);
  }

  // ---- voices
  private allocVoices(): void {
    const c = this.ctx;
    const sizes = POOLS[this.budget];
    for (const pool of ['music', 'sfx', 'ui'] as const) {
      for (const v of this.pools[pool]) { v.pan.disconnect(); v.rev.disconnect(); v.dly.disconnect(); }
      const list: Voice[] = [];
      this.pools[pool] = list;
      for (let i = 0; i < sizes[pool]; i++) {
        const filter = c.createBiquadFilter();
        const env = c.createGain();
        env.gain.value = 0;
        const pan = c.createStereoPanner();
        const rev = c.createGain();
        const dly = c.createGain();
        dly.gain.value = 0;
        filter.connect(env).connect(pan);
        pan.connect(pool === 'music' ? this.musicIn : pool === 'sfx' ? this.sfxGain : this.uiGain);
        env.connect(rev).connect(pool === 'music' ? this.revMusic : this.revSfx);
        if (pool === 'music') env.connect(dly).connect(this.delayIn);
        list.push({ filter, env, pan, rev, dly, end: 0, rel: 0, prio: 0, srcs: [] });
      }
    }
  }

  private start1(p: Part, pool: Pool, at: number, gainMul: number, panAdd: number, prio: number): void {
    const list = this.pools[pool];
    const k = pickVoice(list, at, prio);
    if (k < 0) return;                                 // every voice holds something more important: drop this part
    const v = list[k];
    const c = this.ctx;
    let t0 = at;
    const g = v.env.gain;
    if (v.end > at) {                                  // steal: a 15 ms fade, then the new note
      g.cancelScheduledValues(at);
      g.setTargetAtTime(0, at, 0.004);
      for (const s of v.srcs) { try { s.stop(at + 0.02); } catch { /* already stopped */ } }
      t0 = at + 0.02;
    }
    v.srcs = [];
    const len = partLength(p);
    const end = t0 + len;
    const peak = Math.min(1, p.gain * gainMul);
    g.cancelScheduledValues(t0);
    g.setValueAtTime(0, t0);
    g.linearRampToValueAtTime(peak, t0 + p.a);
    if (p.hold > 0) g.setValueAtTime(peak, t0 + p.a + p.hold);
    g.linearRampToValueAtTime(peak * p.s, t0 + p.a + p.hold + p.d);
    g.linearRampToValueAtTime(0, end);
    v.end = end + 0.02;
    v.rel = t0 + tailFrom(p);
    v.prio = prio;

    const f = v.filter;
    f.frequency.cancelScheduledValues(t0);
    if (p.filter) {
      f.type = p.filter.type;
      f.Q.setValueAtTime(p.filter.q, t0);
      f.frequency.setValueAtTime(p.filter.f0, t0);
      if (p.filter.f1 !== p.filter.f0) f.frequency.exponentialRampToValueAtTime(Math.max(20, p.filter.f1), t0 + Math.max(0.01, len * 0.8));
    } else {
      f.type = 'lowpass';
      f.Q.setValueAtTime(0.0001, t0);
      f.frequency.setValueAtTime(18000, t0);
    }
    v.pan.pan.setValueAtTime(Math.max(-1, Math.min(1, p.pan + panAdd)), t0);
    v.rev.gain.setValueAtTime(p.reverb, t0);
    v.dly.gain.setValueAtTime(p.delay ?? 0, t0);

    const stopAt = end + 0.05;
    if (p.wave === 'noise') {
      const src = c.createBufferSource();
      src.buffer = this.noise;
      src.loop = true;
      src.connect(f);
      src.start(t0, hash01(Math.floor(t0 * 1000), 9, 1) * 1.8);
      src.stop(stopAt);
      src.addEventListener('ended', () => src.disconnect(), { once: true });
      v.srcs.push(src);
      return;
    }
    const n = p.unison ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const o = c.createOscillator();
      o.type = p.wave;
      o.frequency.setValueAtTime(p.f0, t0);
      if (p.glide > 0 && p.f1 !== p.f0) o.frequency.linearRampToValueAtTime(p.f1, t0 + p.glide);
      o.detune.setValueAtTime((p.detune ?? 0) + (n === 2 ? (i === 0 ? -1 : 1) * (p.unison ?? 0) : 0), t0);
      if (n === 2) {
        const half = c.createGain();
        half.gain.value = 0.62;
        o.connect(half).connect(f);
        o.addEventListener('ended', () => { o.disconnect(); half.disconnect(); }, { once: true });
      } else {
        o.connect(f);
        o.addEventListener('ended', () => o.disconnect(), { once: true });
      }
      o.start(t0);
      o.stop(stopAt);
      v.srcs.push(o);
    }
  }

  // ---- buffers
  private noiseBuffer(sec: number): AudioBuffer {
    const c = this.ctx;
    const len = Math.floor(c.sampleRate * sec);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    let s = 0x2545f491;
    for (let i = 0; i < len; i++) {
      s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
      d[i] = ((s >>> 0) / 4294967296) * 2 - 1;
    }
    return buf;
  }
  private impulse(sec: number): AudioBuffer {
    const c = this.ctx;
    const len = Math.floor(c.sampleRate * sec);
    const buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let s = ch ? 0x68e31da4 : 0x1b873593;
      for (let i = 0; i < len; i++) {
        s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
        const t = i / len;
        const pre = Math.min(1, i / (c.sampleRate * 0.012));           // a short pre-delay swell
        d[i] = (((s >>> 0) / 4294967296) * 2 - 1) * Math.pow(1 - t, 3.2) * pre;
      }
    }
    return buf;
  }
}

function clamp01(v: number): number {
  return Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : 0;
}
