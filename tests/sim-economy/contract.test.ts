// Foundation stub: pins the frozen export of sim-economy (ARCHITECTURE 3.1). The module replaces this file with its real suite.
import { describe, expect, it } from 'vitest';
import { economySystem } from '../../src/sim/economy';
import { makeTestSim } from '../fixtures';

describe('sim-economy contract', () => {
  it('exports economySystem with id economy and a query factory', () => {
    expect(economySystem.id).toBe('economy');
    expect(typeof economySystem.queries).toBe('function');
  });

  it('runs in the kernel next to the three fakes, deterministically', () => {
    const a = makeTestSim({ real: { economy: economySystem } });
    const b = makeTestSim({ real: { economy: economySystem } });
    a.advance(8);
    b.advance(8);
    expect(a.q.economy).toBeTypeOf('object');
    expect(a.hash()).toBe(b.hash());
  });
});
