// Audio entry (ARCHITECTURE 13.3, 16): the AudioPort. Silent until the first user gesture calls unlock(), always silent
// in test mode (no AudioContext is ever created there). The score, the sound effects and the event mapping are pure
// (composer.ts, sfx.ts, voices.ts, mood.ts); engine.ts is the only file that touches WebAudio.
import { SFX_IDS } from '../core/ports';
import type { AudioPort, SfxId } from '../core/ports';
import type { SimView } from '../core/sim';
import type { Scene } from './composer';
import { AudioEngine } from './engine';
import type { MusicInput } from './engine';
import { checkFollowUp, createMusicState, reactionOf, readMusicState } from './mood';
import type { Reaction } from './mood';
import { busOf, sfxParts } from './sfx';
import { hash01 } from './theory';

export { SFX_IDS };

const THREADS = 'ABCDEFP';
const PLACE_CHAIN_SEC = 4;
const VALID: ReadonlySet<string> = new Set(SFX_IDS);

type AudioCtor = new (opts?: AudioContextOptions) => AudioContext;
function audioContextCtor(): AudioCtor | null {
  const g = globalThis as unknown as { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

export function createAudio(opts: { test: boolean }): AudioPort {
  let engine: AudioEngine | null = null;
  let suspended = false;
  let scene: Scene = 'title';
  let mix = { music: 0.7, sfx: 0.8 };
  let view: SimView | null = null;
  const music = createMusicState();
  const input: MusicInput = { tier: 0, night01: 0, ctx: music.ctx, seed: 1 };
  const lastAt = new Map<SfxId, number>();
  let blips = 0;
  let placeStep = 0;
  let lastPlace = -1e9;

  const now = (): number => (engine ? engine.ctx.currentTime : 0);
  function emit(id: SfxId, o: { gain?: number; pan?: number; pitch?: number; delay?: number; variant?: number; climb?: number; throttle?: number }): void {
    const e = engine;
    if (!e || suspended || e.ctx.state !== 'running') return;
    const t = now();
    const prev = lastAt.get(id) ?? -1e9;
    if (t - prev < (o.throttle ?? 0.03)) return;
    lastAt.set(id, t);
    const parts = sfxParts(id, { pitch: o.pitch, variant: o.variant, climb: o.climb });
    e.playSfx(parts, busOf(id), { gain: o.gain ?? 1, pan: o.pan ?? 0, delay: o.delay ?? 0 });
  }
  function react(r: Reaction): void {
    let variant = r.variant;
    let climb = 0;
    if (r.id === 'echo.found' && view) {
      const ref = view.state.story.echos[r.variant];
      const def = ref && ref.k === 'echo' ? view.content.echos.find((d) => d.id === ref.id) : undefined;
      variant = def ? Math.max(0, THREADS.indexOf(def.thread)) : Math.floor(hash01(r.variant, 1, 5) * 7);
    }
    if (r.id === 'build.place') {
      const t = now();
      placeStep = t - lastPlace <= PLACE_CHAIN_SEC ? placeStep + 1 : 0;
      lastPlace = t;
      climb = placeStep;
    }
    emit(r.id, { gain: r.gain, pan: r.pan, delay: r.delay, variant, climb, throttle: r.throttle });
  }

  return {
    unlock() {
      if (opts.test || engine) return;
      const Ctor = audioContextCtor();
      if (!Ctor) return;
      let ctx: AudioContext;
      try { ctx = new Ctor({ latencyHint: 'interactive' }); } catch { return; }
      engine = new AudioEngine(ctx);
      engine.setVolume(mix);
      engine.setScene(scene);
      engine.setMusic(input);
      engine.start();
      if (suspended) engine.suspend();
      else void ctx.resume().catch(() => undefined);
    },
    play(id, o) {
      if (!VALID.has(id)) return;
      if (id === 'ki.blip') {
        if (!music.kiVoice) return;                      // an epilogue without Kandela's voice
        blips += 1;
        emit(id, { gain: o?.gain, pan: o?.pan, pitch: o?.pitch, variant: blips, throttle: 0.09 });
        return;
      }
      emit(id, { gain: o?.gain, pan: o?.pan, pitch: o?.pitch });
    },
    onSimEvent(ev) {
      if (!engine || scene === 'title') return;          // the attract city behind the title stays quiet
      const r = reactionOf(ev);
      if (r) react(r);
      const f = checkFollowUp(ev);
      if (f) react(f);
    },
    frame(info) {
      view = info.view;
      if (!engine) return;
      readMusicState(music, info.view, info.camera, scene);
      input.tier = music.tier;
      input.night01 = music.night01;
      input.seed = scene === 'title' ? 1 : info.view.state.seed;
    },
    setMix(m) {
      mix = { music: m.music, sfx: m.sfx };
      engine?.setVolume(mix);
    },
    setScene(s) {
      scene = s;
      music.ctx.scene = s;
      engine?.setScene(s);
    },
    suspend() {
      suspended = true;
      engine?.suspend();
    },
    resume() {
      suspended = false;
      engine?.resume();
    },
  };
}
