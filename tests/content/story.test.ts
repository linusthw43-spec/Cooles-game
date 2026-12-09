// Foundation stub for the content-story validation suite (ARCHITECTURE 19). Runs against the module's own half plus the fixture's other half.
import { describe, expect, it } from 'vitest';
import { ENDING_IDS, POOL_IDS, SPECIALIST_IDS } from '../../src/core';
import { storyContent } from '../../src/content/story';
import { storyStrings } from '../../src/content/strings/de/story';

describe('content-story', () => {
  it('has an entry for every id of the closed unions and eight chapters', () => {
    for (const id of SPECIALIST_IDS) expect(storyContent.specialists[id]?.id, id).toBe(id);
    for (const id of POOL_IDS) expect(storyContent.pools[id]?.id, id).toBe(id);
    for (const id of ENDING_IDS) expect(storyContent.endings[id]?.id, id).toBe(id);
    expect(storyContent.chapters.map((c) => c.chapter)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  });

  it('ids are unique and node events resolve', () => {
    const unique = (ids: string[]): boolean => new Set(ids).size === ids.length;
    expect(unique(storyContent.nodes.map((n) => n.id))).toBe(true);
    expect(unique(storyContent.events.map((e) => e.id))).toBe(true);
    expect(unique(storyContent.echos.map((e) => e.id))).toBe(true);
    expect(unique(storyContent.dialogues.map((d) => d.id))).toBe(true);
    const events = new Set(storyContent.events.map((e) => e.id));
    for (const node of storyContent.nodes) for (const ev of node.events) expect(events.has(ev), node.id + ' -> ' + ev).toBe(true);
  });

  it('every non-manual event has an auto map and every event has intro text', () => {
    for (const ev of storyContent.events) {
      if (!ev.manual) expect(ev.auto, ev.id).toBeDefined();
      expect(storyStrings['ev.' + ev.id + '.intro'], ev.id).toBeTruthy();
    }
  });
});
