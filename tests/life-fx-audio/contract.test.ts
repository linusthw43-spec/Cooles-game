// Foundation stub: pins the frozen exports of life-fx-audio (ARCHITECTURE 3.1, 13.3). The module replaces this file with its real suite.
import { describe, expect, it } from 'vitest';
import { SFX_IDS, createAudio } from '../../src/audio';
import { createLifeLayer } from '../../src/render/life';

describe('life-fx-audio contract', () => {
  it('exports createLifeLayer(rc)', () => {
    expect(typeof createLifeLayer).toBe('function');
    expect(createLifeLayer.length).toBe(1);
  });

  it('createAudio returns a complete AudioPort that works without WebAudio', () => {
    const audio = createAudio({ test: true });
    for (const fn of ['unlock', 'play', 'onSimEvent', 'frame', 'setMix', 'setScene', 'suspend', 'resume'] as const) expect(typeof audio[fn], fn).toBe('function');
    audio.unlock();
    for (const id of SFX_IDS) audio.play(id);
    audio.setMix({ music: 0.5, sfx: 0.5 });
    audio.setScene('game');
    audio.suspend();
    audio.resume();
    expect(new Set(SFX_IDS).size).toBe(SFX_IDS.length);
  });
});
