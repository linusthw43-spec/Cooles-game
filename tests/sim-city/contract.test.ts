// Foundation stub: pins the frozen exports of sim-city (ARCHITECTURE 3.1). The module replaces this file with its real suite.
import { describe, expect, it } from 'vitest';
import { MAP_H, MAP_W } from '../../src/core';
import { citySystem, generateWorld } from '../../src/sim/city';
import { makeTestContent, makeTestSim } from '../fixtures';

describe('sim-city contract', () => {
  it('exports citySystem with id city and a query factory', () => {
    expect(citySystem.id).toBe('city');
    expect(typeof citySystem.queries).toBe('function');
  });

  it('generateWorld(content, seed) returns a map-sized, deterministic WorldGen', () => {
    const content = makeTestContent();
    const a = generateWorld(content, 7);
    const b = generateWorld(content, 7);
    expect(a.terrain.length).toBe(MAP_W * MAP_H);
    expect(a.district.length).toBe(MAP_W * MAP_H);
    expect(a.rubble.length).toBe(MAP_W * MAP_H);
    expect(Array.from(a.terrain)).toEqual(Array.from(b.terrain));
  });

  it('runs in the kernel next to the three fakes, deterministically', () => {
    const a = makeTestSim({ real: { city: citySystem } });
    const b = makeTestSim({ real: { city: citySystem } });
    a.advance(8);
    b.advance(8);
    expect(typeof a.q.city.canPlace).toBe('function');
    expect(a.hash()).toBe(b.hash());
  });
});
