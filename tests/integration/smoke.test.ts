// Foundation stub for the integration suite of ARCHITECTURE 19 (owner: app-integration): real systems + real content.
import { describe, expect, it } from 'vitest';
import type { NewGameOptions } from '../../src/core';
import { content } from '../../src/content';
import { createGameSim } from '../../src/sim';
import { parseSave, sanitize, serialize } from '../../src/sim/save';

const NEW: NewGameOptions = { seed: 11, nowMs: 0, title: 'lichtwartin', difficulty: 'standard' };

describe('integration smoke', () => {
  it('same seed and same ticks give the same hash', () => {
    const a = createGameSim(content, { new: NEW }, { debug: true });
    const b = createGameSim(content, { new: NEW }, { debug: true });
    a.advance(240);
    b.advance(240);
    expect(a.hash()).toBe(b.hash());
  });

  it('serialize -> parseSave -> sanitize -> load keeps the hash', () => {
    const sim = createGameSim(content, { new: NEW }, { debug: true });
    sim.advance(120);
    const parsed = parseSave(serialize(sim.snapshot(), { nowMs: 1, hiddenAtMs: null, build: 'test' }));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const loaded = createGameSim(content, { load: sanitize(parsed.env.state, content) }, { debug: true });
    expect(loaded.hash()).toBe(sim.hash());
  });
});
