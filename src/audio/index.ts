// Audio entry (ARCHITECTURE 13.3, 16). Foundation stub: a silent AudioPort with the final signature.
// Owner: life-fx-audio replaces the body with the WebAudio synthesiser.
import { SFX_IDS } from '../core/ports';
import type { AudioPort } from '../core/ports';

export { SFX_IDS };

export function createAudio(opts: { test: boolean }): AudioPort {
  const state = { unlocked: false, suspended: false, music: 0.7, sfx: 0.8, scene: 'title' as 'title' | 'game' | 'dialogue' | 'ending', played: 0, test: opts.test };
  return {
    unlock() { state.unlocked = true; },
    play(id) { if (state.unlocked && !state.suspended && SFX_IDS.includes(id)) state.played += 1; },
    onSimEvent() { /* stingers arrive with life-fx-audio */ },
    frame() { /* adaptive music arrives with life-fx-audio */ },
    setMix(mix) { state.music = mix.music; state.sfx = mix.sfx; },
    setScene(scene) { state.scene = scene; },
    suspend() { state.suspended = true; },
    resume() { state.suspended = false; },
  };
}
