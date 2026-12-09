// Merges the German string tables into the one StringTable behind t() (ARCHITECTURE 11).
import type { StringTable } from '../../core';
import { cityStrings } from './de/city';
import { commonStrings } from './de/common';
import { hudStrings } from './de/hud';
import { screensStrings } from './de/screens';
import { storyStrings } from './de/story';

/** The tables by owner file; a test asserts that no key appears in two of them. */
export const STRING_SOURCES: Record<'common' | 'city' | 'story' | 'hud' | 'screens', StringTable> = {
  common: commonStrings, city: cityStrings, story: storyStrings, hud: hudStrings, screens: screensStrings,
};

export function duplicateKeys(sources: Record<string, StringTable> = STRING_SOURCES): string[] {
  const seen = new Set<string>();
  const dup: string[] = [];
  for (const name of Object.keys(sources)) {
    for (const key of Object.keys(sources[name]!)) {
      if (seen.has(key)) dup.push(key);
      seen.add(key);
    }
  }
  return dup;
}

export const stringsDe: StringTable = { ...commonStrings, ...cityStrings, ...storyStrings, ...hudStrings, ...screensStrings };
