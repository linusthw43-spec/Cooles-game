// Foundation stub: pins the frozen export of sim-light (ARCHITECTURE 3.1). The module replaces this file with its real suite.
import { describe, expect, it } from 'vitest';
import { lightSystem } from '../../src/sim/light';
import { makeTestSim } from '../fixtures';

describe('sim-light contract', () => {
  it('exports lightSystem with id light and a query factory', () => {
    expect(lightSystem.id).toBe('light');
    expect(typeof lightSystem.queries).toBe('function');
  });

  it('runs in the kernel next to the three fakes, deterministically', () => {
    const a = makeTestSim({ real: { light: lightSystem } });
    const b = makeTestSim({ real: { light: lightSystem } });
    a.advance(8);
    b.advance(8);
    expect(a.q.light).toBeTypeOf('object');
    expect(a.hash()).toBe(b.hash());
  });
});
