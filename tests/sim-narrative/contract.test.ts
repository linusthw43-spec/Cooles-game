// Foundation stub: pins the frozen export of sim-narrative (ARCHITECTURE 3.1). The module replaces this file with its real suite.
import { describe, expect, it } from 'vitest';
import { narrativeSystem } from '../../src/sim/narrative';
import { makeTestSim } from '../fixtures';

describe('sim-narrative contract', () => {
  it('exports narrativeSystem with id narrative and a query factory', () => {
    expect(narrativeSystem.id).toBe('narrative');
    expect(typeof narrativeSystem.queries).toBe('function');
  });

  it('runs in the kernel next to the three fakes, deterministically', () => {
    const a = makeTestSim({ real: { narrative: narrativeSystem } });
    const b = makeTestSim({ real: { narrative: narrativeSystem } });
    a.advance(8);
    b.advance(8);
    expect(a.q.narrative).toBeTypeOf('object');
    expect(a.hash()).toBe(b.hash());
  });
});
