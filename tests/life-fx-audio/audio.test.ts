// Audio (ARCHITECTURE 16): composer determinism and musical constraints, every SfxId rendered through the pure paths,
// the event mapping, and the AudioPort's gesture / test-mode rules against a fake AudioContext.
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SfxId } from '../../src/core/ports';
import type { SimEvent } from '../../src/core/events';
import { SFX_IDS, createAudio } from '../../src/audio';
import { BAR, VOICE_IDS, UNPITCHED, chordRoot, compose, defaultContext, echoMotif, kiBlip, mixParams, placeMidi, tierOf } from '../../src/audio/composer';
import type { ComposerContext, NoteEvent, VoiceId } from '../../src/audio/composer';
import { busOf, envelopeAt, freqAt, partLength, sfxDuration, sfxParts } from '../../src/audio/sfx';
import { pickVoice, tailFrom, voiceParts, voicePriority } from '../../src/audio/voices';
import type { VoiceSlot } from '../../src/audio/voices';
import { POOLS } from '../../src/audio/engine';
import { checkFollowUp, nightOf, reactionOf } from '../../src/audio/mood';
import { DIATONIC, NIGHT_CHAINS, isDiatonic } from '../../src/audio/theory';

// Exhaustive over the closed union: adding an SfxId without listing it here fails to compile.
const ALL: Record<SfxId, true> = {
  'ui.tap': true, 'ui.confirm': true, 'ui.deny': true, 'ui.open': true, 'ui.close': true, 'ui.tab': true,
  'build.place': true, 'build.queue': true, 'build.complete': true, 'build.upgrade': true, 'build.demolish': true, 'rubble.clear': true, 'ruin.salvage': true, 'ruin.preserve': true, 'landmark.restore': true,
  'light.ignite': true, 'light.fail': true, 'light.pulse': true, 'night.warning': true, 'flood.start': true, 'storm.start': true, 'quelle.sealed': true, 'quelle.bedded': true, 'pickup': true,
  'expedition.depart': true, 'expedition.funk': true, 'expedition.return': true, 'expedition.choice': true, 'check.ok': true, 'check.fail': true,
  'research.done': true, 'echo.found': true, 'echo.open': true, 'ki.blip': true, 'rank.up': true, 'achievement': true, 'chapter': true, 'funken': true,
};

const ctxWith = (o: Partial<ComposerContext>): ComposerContext => ({ ...defaultContext(), ...o });
const voices = (notes: NoteEvent[]): Set<VoiceId> => new Set(notes.map((n) => n.voice));

describe('SFX_IDS', () => {
  it('is complete against the SfxId union, without duplicates, and re-exported by src/audio', () => {
    expect(new Set(SFX_IDS)).toEqual(new Set(Object.keys(ALL)));
    expect(SFX_IDS.length).toBe(Object.keys(ALL).length);
    expect(new Set(SFX_IDS).size).toBe(SFX_IDS.length);
  });

  it('every sound renders through the pure path with a clean envelope', () => {
    for (const id of SFX_IDS) {
      const parts = sfxParts(id, { variant: 3, climb: 2 });
      expect(parts.length, id).toBeGreaterThan(0);
      const dur = sfxDuration(parts);
      expect(dur, id).toBeGreaterThan(0.03);
      expect(dur, id).toBeLessThan(5);
      for (const p of parts) {
        expect(envelopeAt(p, 0), id).toBe(0);
        expect(envelopeAt(p, partLength(p) + 1e-6), id).toBe(0);
        let peak = 0;
        for (let t = 0; t <= partLength(p); t += 0.002) peak = Math.max(peak, envelopeAt(p, t));
        expect(peak, id).toBeLessThanOrEqual(1);
        expect(peak, id).toBeGreaterThan(0);
        if (p.wave !== 'noise') {
          for (const t of [0, p.glide / 2, p.glide, partLength(p)]) {
            const f = freqAt(p, t);
            expect(f, id).toBeGreaterThan(20);
            expect(f, id).toBeLessThan(16000);
          }
        } else expect(p.filter, id).not.toBeNull();
        if (p.midi >= 0) expect(isDiatonic(p.midi), `${id} ${p.midi}`).toBe(true);
      }
    }
  });

  it('routes ui sounds to the ui bus and everything else to the sfx bus', () => {
    for (const id of SFX_IDS) expect(busOf(id)).toBe(id.startsWith('ui.') ? 'ui' : 'sfx');
  });

  it('consecutive placements climb the scale; the Echo motif and Kandela stay in the mode', () => {
    for (let s = 1; s < 15; s++) expect(placeMidi(s)).toBeGreaterThan(placeMidi(s - 1));
    for (let v = 0; v < 7; v++) {
      const m = echoMotif(v);
      expect(m).toHaveLength(4);
      for (let i = 1; i < 4; i++) { expect(m[i].midi).toBeGreaterThan(m[i - 1].midi); expect(m[i].dt).toBeGreaterThan(m[i - 1].dt); }
      for (const n of m) expect(isDiatonic(n.midi)).toBe(true);
    }
    expect(echoMotif(0).map((n) => n.midi)).not.toEqual(echoMotif(1).map((n) => n.midi));
    for (let n = 0; n < 50; n++) {
      const b = kiBlip(n);
      expect(b.length).toBeGreaterThanOrEqual(2);
      expect(b.length).toBeLessThanOrEqual(4);
      for (const x of b) expect(isDiatonic(x.midi)).toBe(true);
    }
    expect(kiBlip(1)).toEqual(kiBlip(1));
  });
});

describe('composer', () => {
  it('is deterministic and independent of the look-ahead slicing', () => {
    const c = ctxWith({ density: 0.8, green: 0.6, darkness: 0.4, maglev: true, konzert: true, nocturne: 2 });
    const a = compose(42, 0, 3, 0.7, c, 60);
    const b = compose(42, 0, 3, 0.7, c, 60);
    expect(a).toEqual(b);
    expect(a.length).toBeGreaterThan(50);
    const sliced: NoteEvent[] = [];
    for (let t = 0; t < 60 - 1e-9; t += 0.12) sliced.push(...compose(42, t, 3, 0.7, c, Math.min(0.12, 60 - t)));
    const order = (x: NoteEvent, y: NoteEvent): number => x.t - y.t || x.voice.localeCompare(y.voice) || x.midi - y.midi || x.pan - y.pan;
    expect([...sliced].sort(order)).toEqual([...a].sort(order));
    expect(compose(43, 0, 3, 0.7, c, 60)).not.toEqual(a);
  });

  it('keeps every pitch in D Dorian / C major and every voice in its register', () => {
    const ranges: Partial<Record<VoiceId, [number, number]>> = { drone: [38, 45], bell: [60, 90], pad: [45, 74], pluck: [62, 98], sub: [26, 49], pulse: [50, 62], cluster: [50, 57] };
    for (const night of [0, 0.5, 1]) {
      for (const tier of [0, 1, 2, 3]) {
        const notes = compose(7, 100, tier, night, ctxWith({ density: 1, green: 1, darkness: 0.6, nocturne: 3, konzert: true, maglev: true }), 120);
        for (const n of notes) {
          if (UNPITCHED.has(n.voice)) { expect(n.midi).toBe(-1); continue; }
          expect(DIATONIC.includes(n.midi % 12), `${n.voice} ${n.midi}`).toBe(true);
          const r = ranges[n.voice];
          if (r) { expect(n.midi, n.voice).toBeGreaterThanOrEqual(r[0]); expect(n.midi, n.voice).toBeLessThanOrEqual(r[1]); }
          expect(n.vel).toBeGreaterThan(0);
          expect(n.vel).toBeLessThanOrEqual(1);
          expect(n.dur).toBeGreaterThan(0);
        }
      }
    }
  });

  it('is Dorian at night (phrases start on D) and leans to the relative major by day', () => {
    for (let p = 0; p < 40; p++) expect(chordRoot(9, p * 8, 1)).toBe(0);
    let cf = 0;
    for (let p = 0; p < 200; p++) { const r = chordRoot(9, p * 8, 0); if (r === 6 || r === 2) cf++; }
    expect(cf / 200).toBeGreaterThan(0.7);
    expect(NIGHT_CHAINS.every((c) => c[0] === 0 && !c.includes(5))).toBe(true);
  });

  it('adds layers by city tier and drone + heartbeat bell from the start', () => {
    const c = ctxWith({ density: 1 });
    const at = (tier: number): Set<VoiceId> => voices(compose(3, 0, tier, 0.8, c, BAR * 16));
    expect(at(0)).toEqual(new Set(['drone', 'bell']));
    expect(at(1)).toEqual(new Set(['drone', 'bell', 'pad']));
    expect(at(2)).toEqual(new Set(['drone', 'bell', 'pad', 'pluck']));
    expect(at(3)).toEqual(new Set(['drone', 'bell', 'pad', 'pluck', 'pulse', 'sub']));
    expect(tierOf(0)).toBe(0);
    expect(tierOf(30)).toBe(1);
    expect(tierOf(100)).toBe(2);
    expect(tierOf(1000)).toBe(3);
  });

  it('pluck density follows the residents', () => {
    const count = (d: number): number => compose(5, 0, 2, 0.5, ctxWith({ density: d }), BAR * 32).filter((n) => n.voice === 'pluck').length;
    expect(count(1)).toBeGreaterThan(count(0) * 2);
  });

  it('modulates by darkness, shortage, storm, Dunkelstunde, greenery, the Nocturne and the concert', () => {
    const span = BAR * 16;
    expect(voices(compose(1, 0, 3, 1, ctxWith({ dunkelstunde: true, density: 1, green: 1, konzert: true }), span))).toEqual(new Set(['drone', 'bell']));
    expect(voices(compose(1, 0, 0, 1, ctxWith({ darkness: 0.8 }), span)).has('cluster')).toBe(true);
    expect(voices(compose(1, 0, 0, 1, ctxWith({ darkness: 0.8, daemmer: false }), span)).has('cluster')).toBe(false);
    const pads = (shortage: boolean): number => Math.max(...compose(1, 0, 1, 1, ctxWith({ shortage }), span).filter((n) => n.voice === 'pad').map((n) => Math.abs(n.detune)));
    expect(pads(true)).toBeGreaterThan(pads(false) * 3);
    expect(voices(compose(1, 0, 0, 0, ctxWith({ green: 1 }), span)).has('chirp')).toBe(true);
    expect(voices(compose(1, 0, 0, 1, ctxWith({ green: 1 }), span)).has('cricket')).toBe(true);
    expect(voices(compose(1, 0, 0, 1, ctxWith({ nocturne: 1 }), span)).has('noct_frog')).toBe(true);
    expect(voices(compose(1, 0, 0, 1, ctxWith({ nocturne: 2 }), span)).has('noct_tide')).toBe(true);
    expect(voices(compose(1, 0, 0, 1, ctxWith({ nocturne: 3 }), span)).has('noct_wind')).toBe(true);
    expect(voices(compose(1, 0, 0, 0, ctxWith({ nocturne: 3 }), span)).has('noct_wind')).toBe(false);
    expect(voices(compose(1, 0, 0, 1, ctxWith({ konzert: true }), span)).has('ensemble')).toBe(true);
    expect(voices(compose(1, 0, 3, 1, ctxWith({ maglev: true }), BAR * 64)).has('pass')).toBe(true);
    const day = mixParams(0, defaultContext()), night = mixParams(1, defaultContext());
    expect(night.cutoff).toBeLessThan(day.cutoff);
    expect(night.reverb).toBeGreaterThan(day.reverb);
    expect(mixParams(0, ctxWith({ darkness: 1 })).cutoff).toBeLessThan(day.cutoff);
    expect(mixParams(0, ctxWith({ storm: 1 })).gust).toBe(1);
    expect(mixParams(0, ctxWith({ scene: 'dialogue' })).duck).toBeLessThan(1);
  });

  it('every voice has a timbre whose pitched parts stay in the mode', () => {
    for (const voice of VOICE_IDS) {
      const midi = UNPITCHED.has(voice) ? -1 : 62;
      const parts = voiceParts({ t: 0, dur: 2, midi, vel: 0.5, voice, pan: 0, detune: 0 });
      expect(parts.length, voice).toBeGreaterThan(0);
      for (const p of parts) if (p.midi >= 0) expect(isDiatonic(p.midi), voice).toBe(true);
    }
  });

  it('follows the day clock: day, dusk ramp, night, dawn ramp', () => {
    expect(nightOf(0)).toBe(0);
    expect(nightOf(1380)).toBeCloseTo(0.5);
    expect(nightOf(1800)).toBe(1);
    expect(nightOf(2340)).toBeCloseTo(0.5);
  });
});

/** Plays `notes` through a music pool of `size` voices with the engine's policy; counts parts cut before their release. */
function playThroughPool(notes: NoteEvent[], size: number): { cut: Record<number, number>; dropped: Record<number, number>; parts: number } {
  const parts: { at: number; rel: number; end: number; prio: number }[] = [];
  for (const n of notes) {
    const prio = voicePriority(n.voice);
    for (const p of voiceParts(n)) { const at = n.t + p.t, end = at + partLength(p); parts.push({ at, rel: at + tailFrom(p), end, prio }); }
  }
  parts.sort((a, b) => a.at - b.at);
  const slots: VoiceSlot[] = Array.from({ length: size }, () => ({ end: 0, rel: 0, prio: 0 }));
  const cut: Record<number, number> = { 0: 0, 1: 0, 2: 0 }, dropped: Record<number, number> = { 0: 0, 1: 0, 2: 0 };
  for (const p of parts) {
    const k = pickVoice(slots, p.at, p.prio);
    if (k < 0) { dropped[p.prio]++; continue; }
    const s = slots[k];
    if (s.end > p.at && s.rel > p.at) cut[s.prio]++;
    s.end = p.end + 0.02; s.rel = p.rel; s.prio = p.prio;
  }
  return { cut, dropped, parts: parts.length };
}

describe('voice pools', () => {
  it('never chop the bed: on the low budget decoration is dropped instead of cutting drone and pad', () => {
    for (const tier of [1, 2, 3]) {
      for (const extra of [{ density: 0.5 }, { density: 1, konzert: true, nocturne: 1 as const, green: 1, darkness: 0.5, maglev: true }]) {
        const notes = compose(3, 0, tier, 1, ctxWith(extra), 240);
        const low = playThroughPool(notes, POOLS[24].music);
        expect(low.cut[2]).toBe(0);
        expect(low.dropped[2]).toBe(0);
        // the normal budget plays a plain city without cutting or dropping anything
        if (!('konzert' in extra)) {
          const normal = playThroughPool(notes, POOLS[48].music);
          expect(normal.cut[0] + normal.cut[1] + normal.cut[2]).toBe(0);
          expect(normal.dropped[0] + normal.dropped[1] + normal.dropped[2]).toBe(0);
        }
      }
    }
  });

  it('pick a free voice, then a tail, then the least important held voice, else drop', () => {
    const s = (end: number, rel: number, prio: number): VoiceSlot => ({ end, rel, prio });
    expect(pickVoice([s(5, 4, 2), s(1, 0, 2)], 2, 0)).toBe(1);             // free
    expect(pickVoice([s(9, 8, 0), s(6, 1, 2), s(5, 1, 2)], 2, 0)).toBe(2);  // tails first, the earliest end
    expect(pickVoice([s(9, 8, 2), s(7, 6, 1), s(8, 6, 0)], 2, 1)).toBe(2);  // least important held voice
    expect(pickVoice([s(9, 8, 2), s(7, 6, 2)], 2, 1)).toBe(-1);             // only more important notes sound: drop
    expect(POOLS[48].music + POOLS[48].sfx + POOLS[48].ui).toBe(48);
    expect(POOLS[24].music + POOLS[24].sfx + POOLS[24].ui).toBe(24);
  });
});

describe('sim events', () => {
  it('map to sound effects; ui sounds and Kandela come from the UI', () => {
    const evs: SimEvent[] = [
      { type: 'building/placed', id: 1 }, { type: 'job/queued', job: { k: 'building', id: 1 } }, { type: 'building/completed', id: 1, level: 1 }, { type: 'building/completed', id: 1, level: 2 },
      { type: 'building/removed', id: 1, building: 'lichtmast', rect: { x: 0, y: 0, w: 1, h: 1 } }, { type: 'rubble/cleared', x: 0, y: 0, loot: {}, auto: false },
      { type: 'ruin/salvaged', ruin: 1, loot: {} }, { type: 'ruin/preserved', ruin: 1 }, { type: 'landmark/restored', id: 'leuchtturm_am_kai' as never, purpose: 'a' },
      { type: 'light/changed', rect: { x: 0, y: 0, w: 3, h: 3 }, newlyLit: 9, newlyRevealed: 9, from: { x: 1, y: 1 } }, { type: 'light/source', id: 1, mode: 'aus' }, { type: 'light/pulse', district: 'laternenviertel' },
      { type: 'light/forecast', ok: false, deficitLd: 3 }, { type: 'flood/started' }, { type: 'weather/changed', today: 'sturm', tomorrow: 'klar' },
      { type: 'quelle/tended', id: 'q', mode: 'lichtquell', first: true }, { type: 'quelle/tended', id: 'q', mode: 'schlafstatt', first: true }, { type: 'pickup/collected', id: 1, kind: 'saumlicht', x: 0, y: 0, auto: false },
      { type: 'expedition/launched', id: 1 }, { type: 'expedition/eventPending', id: 1, via: 'funk' }, { type: 'expedition/returned', id: 1, reportPending: true },
      { type: 'expedition/eventResolved', id: 1, event: 'ev01' as never, option: 'a', success: true, key: 'k', auto: false },
      { type: 'expedition/eventResolved', id: 1, event: 'ev01' as never, option: 'a', success: false, key: 'k', auto: false },
      { type: 'research/completed', id: 'li1' as never }, { type: 'echo/found', index: 0 }, { type: 'echo/read', index: 0 }, { type: 'rank/up', rank: 2 },
      { type: 'achievement/unlocked', id: 'a' as never }, { type: 'story/chapter', chapter: 2 }, { type: 'funken/gained', n: 1, reason: 'x' },
    ];
    const heard = new Set<SfxId>();
    for (const ev of evs) {
      const r = reactionOf(ev);
      if (r) heard.add(r.id);
      const f = checkFollowUp(ev);
      if (f) heard.add(f.id);
    }
    for (const id of SFX_IDS) if (!id.startsWith('ui.') && id !== 'ki.blip') expect(heard.has(id), id).toBe(true);
    expect(reactionOf({ type: 'rubble/cleared', x: 0, y: 0, loot: {}, auto: true })).toBeNull();
    expect(reactionOf({ type: 'time/day', day: 3 })).toBeNull();
  });
});

// ---- a minimal fake WebAudio graph
function fakeAudio(): { ctor: new () => unknown; made: number; oscillators: number; calls: string[] } {
  const stats = { made: 0, oscillators: 0, calls: [] as string[] };
  const param = (): Record<string, unknown> => {
    const p: Record<string, unknown> = { value: 0 };
    for (const k of ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'setTargetAtTime', 'cancelScheduledValues']) p[k] = () => p;
    return p;
  };
  const node = (): Record<string, unknown> => ({
    connect: (n: unknown) => n, disconnect: () => undefined, start: () => undefined, stop: () => undefined,
    gain: param(), frequency: param(), Q: param(), detune: param(), pan: param(), delayTime: param(),
    threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), type: '', buffer: null, loop: false, addEventListener: () => {},
  });
  class Ctx {
    currentTime = 1;
    sampleRate = 8000;
    state = 'running';
    destination = node();
    constructor() { stats.made += 1; }
    createGain() { return node(); }
    createBiquadFilter() { return node(); }
    createDynamicsCompressor() { return node(); }
    createConvolver() { return node(); }
    createDelay() { return node(); }
    createStereoPanner() { return node(); }
    createBufferSource() { return node(); }
    createOscillator() { stats.oscillators += 1; return node(); }
    createBuffer(_c: number, n: number) { return { getChannelData: () => new Float32Array(n) }; }
    suspend() { stats.calls.push('suspend'); return Promise.resolve(); }
    resume() { stats.calls.push('resume'); return Promise.resolve(); }
  }
  return Object.assign(stats, { ctor: Ctx });
}

describe('AudioPort', () => {
  afterEach(() => { vi.useRealTimers(); delete (globalThis as Record<string, unknown>).AudioContext; });

  it('never creates an AudioContext in test mode', () => {
    const fake = fakeAudio();
    (globalThis as Record<string, unknown>).AudioContext = fake.ctor;
    const audio = createAudio({ test: true });
    audio.unlock();
    for (const id of SFX_IDS) audio.play(id);
    audio.setMix({ music: 0.5, sfx: 0.5 });
    audio.setScene('game');
    audio.suspend();
    audio.resume();
    expect(fake.made).toBe(0);
  });

  it('starts only after the first gesture, once, and follows suspend and resume', () => {
    vi.useFakeTimers();
    const fake = fakeAudio();
    (globalThis as Record<string, unknown>).AudioContext = fake.ctor;
    const audio = createAudio({ test: false });
    audio.setScene('game');
    for (const id of SFX_IDS) audio.play(id);
    audio.onSimEvent({ type: 'building/placed', id: 1 });
    expect(fake.made).toBe(0);
    expect(fake.oscillators).toBe(0);
    audio.unlock();
    audio.unlock();
    expect(fake.made).toBe(1);
    audio.play('ui.tap');
    expect(fake.oscillators).toBeGreaterThan(0);
    audio.suspend();
    expect(fake.calls).toContain('suspend');
    const before = fake.oscillators;
    audio.play('pickup');
    expect(fake.oscillators).toBe(before);
    audio.resume();
    expect(fake.calls.filter((c) => c === 'resume').length).toBeGreaterThanOrEqual(2);
    audio.suspend();
  });

  it('schedules the score from the timer once a frame has described the city', () => {
    vi.useFakeTimers();
    const fake = fakeAudio();
    (globalThis as Record<string, unknown>).AudioContext = fake.ctor;
    const audio = createAudio({ test: false });
    audio.unlock();
    const view = {
      state: { seed: 5, pop: { residents: 300 }, light: { weather: { today: 'klar' }, dunkelstunde: null }, districts: {}, flags: {}, edicts: { active: [] }, megaprojects: { progress: {} }, story: { ending: null, echos: [] }, time: { tick: 0 } },
      derived: { light: { level: new Uint8Array(128 * 128).fill(2) }, aura: { gruen: new Int8Array(128 * 128) }, energy: { shortage: false } },
      content: { endings: {}, edicts: [], echos: [] },
      clock: { tick: 0, day: 0, phase: 'nacht', tickInDay: 1800 },
    };
    audio.frame({ view: view as never, camera: { tx: 64, tz: 64, distance: 40, yaw: 0 }, litShareOnScreen: 1, dtMs: 100 });
    const before = fake.oscillators;
    vi.advanceTimersByTime(200);
    expect(fake.oscillators).toBeGreaterThan(before);
    audio.suspend();
  });
});
