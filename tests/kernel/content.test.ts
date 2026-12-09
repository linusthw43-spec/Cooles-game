import { describe, expect, it } from 'vitest';
import { BLUEPRINT_IDS, BUILDING_IDS, DISTRICTS, ENDING_IDS, LANDMARK_IDS, MEGAPROJECT_IDS, POOL_IDS, RESOURCES, SPECIALIST_IDS, has, setStrings, t } from '../../src/core';
import type { ContentDB } from '../../src/core';
import { content } from '../../src/content';
import { duplicateKeys } from '../../src/content/strings';
import { createGameSim } from '../../src/sim';
import { makeTestContent } from '../fixtures';

function complete(c: ContentDB): void {
  for (const id of BUILDING_IDS) expect(c.buildings[id]?.id, id).toBe(id);
  for (const id of DISTRICTS) expect(c.districts[id]?.id, id).toBe(id);
  for (const id of LANDMARK_IDS) expect(c.landmarks[id]?.id, id).toBe(id);
  for (const id of MEGAPROJECT_IDS) expect(c.megaprojects[id]?.id, id).toBe(id);
  for (const id of SPECIALIST_IDS) expect(c.specialists[id]?.id, id).toBe(id);
  for (const id of POOL_IDS) expect(c.pools[id]?.id, id).toBe(id);
  for (const id of ENDING_IDS) expect(c.endings[id]?.id, id).toBe(id);
  for (const id of RESOURCES) expect(c.resources[id]?.id, id).toBe(id);
  expect(c.chapters.length).toBe(8);
  expect(c.ranks.length).toBe(51);
  for (const def of Object.values(c.buildings)) {
    expect(def.levels.length, def.id).toBeGreaterThan(0);
    expect(def.visual.height.length, def.id).toBe(def.levels.length);
  }
  for (const r of c.research) if (r.blueprint) expect(BLUEPRINT_IDS).toContain(r.blueprint);
}

describe('fixture content', () => {
  it('is a complete ContentDB with all implied names', () => {
    const c = makeTestContent();
    complete(c);
    setStrings(c.strings);
    for (const id of BUILDING_IDS) expect(has('building.' + id + '.name'), id).toBe(true);
    for (const e of c.events) expect(has('ev.' + e.id + '.intro'), e.id).toBe(true);
    expect(c.events.filter((e) => e.kind === 'template').every((e) => has('ev.' + e.id + '.intro@morgen') && has('ev.' + e.id + '.intro@abend'))).toBe(true);
    expect(c.events.some((e) => e.manual)).toBe(true);
    expect(c.research.some((r) => r.story && (r.datenkerne ?? 0) > 0)).toBe(true);
    const placements = new Set(Object.values(c.buildings).map((b) => b.placement));
    expect([...placements].sort()).toEqual(['coast', 'deposit', 'fixed', 'lot', 'slot', 'water']);
    expect(c.edicts.map((e) => e.special).filter(Boolean).sort()).toEqual(['dunkelstunde', 'laternenlauf']);
  });

  it('returns independent objects', () => {
    const a = makeTestContent();
    a.balance.crewsBase = 99;
    expect(makeTestContent().balance.crewsBase).toBe(2);
  });
});

describe('shipped content and strings (foundation stub until the content modules land)', () => {
  it('is complete and has no duplicate string keys across owner files', () => {
    complete(content);
    expect(duplicateKeys()).toEqual([]);
    setStrings(content.strings);
    expect(t('res.schrott.name')).toBe('Schrott');
    expect(t('reason.dark')).not.toContain('⟦');
  });

  it('boots the composed game sim and runs a game-day', () => {
    const sim = createGameSim(content, { new: { seed: 31, nowMs: 0, title: 'lichtwart', difficulty: 'standard' } });
    sim.advance(40);
    expect(sim.state.buildings.list.some((b) => b.type === 'leuchtfeuer')).toBe(true);
    expect(sim.q.light.levelAt(sim.state.buildings.list[0]!.x, sim.state.buildings.list[0]!.y)).toBeGreaterThan(0);
    expect(sim.dispatch({ type: 'debug/grant', bundle: { schrott: 1 } })).toEqual({ ok: false, reason: 'locked' });
  });
});
