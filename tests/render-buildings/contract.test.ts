// Foundation stub: pins the frozen export of render-buildings (ARCHITECTURE 3.1). The module replaces this file with its real suite.
import { describe, expect, it } from 'vitest';
import { createBuildingsLayer } from '../../src/render/buildings';

describe('render-buildings contract', () => {
  it('exports createBuildingsLayer(rc)', () => {
    expect(typeof createBuildingsLayer).toBe('function');
    expect(createBuildingsLayer.length).toBe(1);
  });
});
