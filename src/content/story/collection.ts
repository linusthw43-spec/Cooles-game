// content-story data file (foundation stub: re-exports the placeholder data of ./_stub).
import type { FundstueckDef, StoryContent } from '../../core';
import { stub } from './_stubData';

export const fundstuecke: FundstueckDef[] = stub.fundstuecke;
export const codex: StoryContent['codex'] = stub.codex;
export const ambient: StoryContent['ambient'] = stub.ambient;
