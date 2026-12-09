// content-story data file (foundation stub: re-exports the placeholder data of ./_stub).
import type { DialogueDef, StoryContent } from '../../core';
import { stub } from './_stubData';

export const dialogues: DialogueDef[] = stub.dialogues;
export const nightTalks: StoryContent['nightTalks'] = stub.nightTalks;
