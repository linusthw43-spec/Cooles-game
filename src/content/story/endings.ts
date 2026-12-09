// content-story data file (foundation stub: re-exports the placeholder data of ./_stub).
import type { EndingDef, EndingId, StoryContent } from '../../core';
import { stub } from './_stubData';

export const endings: Record<EndingId, EndingDef> = stub.endings;
export const assemblyMood: StoryContent['assemblyMood'] = stub.assemblyMood;
