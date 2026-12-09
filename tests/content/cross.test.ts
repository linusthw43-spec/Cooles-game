// Foundation stub for the cross-content suite of ARCHITECTURE 5.2a (owner: app-integration). Real content of both halves.
import { describe, expect, it } from 'vitest';
import { POOL_IDS } from '../../src/core';
import type { Effect } from '../../src/core';
import { content } from '../../src/content';
import { duplicateKeys } from '../../src/content/strings';

describe('cross-content joins', () => {
  it('the string tables of the five owners do not overlap', () => {
    expect(duplicateKeys()).toEqual([]);
  });

  it('every blueprint named by research is granted by an expedition node', () => {
    const granted = new Set<string>();
    for (const node of content.nodes) for (const fx of node.rewards) if (fx.k === 'blueprint') granted.add(fx.id);
    for (const r of content.research) if (r.blueprint) expect(granted.has(r.blueprint), r.id + ' needs ' + r.blueprint).toBe(true);
  });

  it('every pool opened by a megaproject stage exists', () => {
    const pools = new Set<string>(POOL_IDS);
    const effects: Effect[] = Object.values(content.megaprojects).flatMap((mp) => mp.stages.flatMap((s) => s.effects));
    for (const fx of effects) if (fx.k === 'pool') expect(pools.has(fx.id) && content.pools[fx.id] !== undefined, fx.id).toBe(true);
  });
});
