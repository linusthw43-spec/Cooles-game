import { describe, expect, it } from 'vitest';
import type { Command } from '../../src/core';
import { narrativeSystem } from '../../src/sim/narrative';
import { makeTestSim } from '../fixtures';
import { session } from './lab';

describe('sim-narrative contract', () => {
  it('exports narrativeSystem with id narrative, a query factory and a handler for each of its commands', () => {
    expect(narrativeSystem.id).toBe('narrative');
    expect(typeof narrativeSystem.queries).toBe('function');
    expect(Object.keys(narrativeSystem.commands ?? {}).sort()).toEqual([
      'expedition/choose', 'expedition/claim', 'expedition/launch', 'expedition/policy', 'expedition/recall', 'expedition/reroll', 'expedition/rush',
      'specialist/assign', 'story/ack', 'story/assembly', 'story/constellation', 'story/ending', 'story/nightTalk', 'story/readEcho', 'tutorial/restart', 'tutorial/skip',
    ]);
  });

  it('runs in the kernel next to the three fakes; can() never mutates', () => {
    const sim = makeTestSim({ real: { narrative: narrativeSystem } });
    sim.advance(8);
    const hash = sim.hash();
    const probes: Command[] = [
      { type: 'expedition/launch', node: 'n1_apotheke', leader: null, crew: 0, supply: 'normal', policy: 'selbst' },
      { type: 'expedition/choose', id: 1, option: 'a' }, { type: 'expedition/reroll', id: 1 }, { type: 'expedition/claim', id: 1 },
      { type: 'story/nightTalk' }, { type: 'story/assembly' }, { type: 'story/ending', ending: 'morgen' }, { type: 'tutorial/skip' }, { type: 'tutorial/restart' },
      { type: 'story/readEcho', index: 0 }, { type: 'specialist/assign', id: 'ilka', building: 1 },
    ];
    for (const cmd of probes) sim.can(cmd);
    sim.q.narrative.nodes();
    sim.q.narrative.forecast('n1_apotheke', null, 0, 'normal');
    sim.q.narrative.assembly();
    sim.q.narrative.legacy();
    expect(sim.hash()).toBe(hash);
  });
});

describe('determinism and saving', () => {
  it('same seed and same commands give the same hash; another seed does not', () => {
    const a = session(21);
    const b = session(21);
    expect(a.sim.hash()).toBe(b.sim.hash());
    expect(JSON.stringify(a.sim.snapshot().expeditions)).toBe(JSON.stringify(b.sim.snapshot().expeditions));
    expect(session(22).sim.hash()).not.toBe(a.sim.hash());
  });

  it('a save round trip at any point of the session leaves the outcome untouched', () => {
    const straight = session(21).sim.hash();
    for (const at of [2, 4, 5, 6, 9]) expect(session(21, at).sim.hash(), 'reload after step ' + at).toBe(straight);
  });

  it('the narrative slices survive snapshot -> JSON -> load unchanged', () => {
    const l = session(4);
    const hash = l.sim.hash();
    const again = l.reload();
    expect(again.sim.hash()).toBe(hash);
    const a = l.sim.snapshot();
    const b = again.sim.snapshot();
    for (const key of ['specialists', 'expeditions', 'story', 'codex', 'legacy'] as const) expect(b[key]).toEqual(a[key]);
    expect(b.ext.narrative).toEqual(a.ext.narrative);
    expect(again.q.nodes().map((n) => [n.def.id, n.state, n.name])).toEqual(l.q.nodes().map((n) => [n.def.id, n.state, n.name]));
    again.sim.advance(40);
    l.sim.advance(40);
    expect(again.sim.hash()).toBe(l.sim.hash());
  });
});
