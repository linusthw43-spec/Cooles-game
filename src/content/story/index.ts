// content-story: assembles StoryContent from the data files of this directory (ARCHITECTURE 5).
import type { StoryContent } from '../../core';
import { chapters } from './chapters';
import { dialogues, nightTalks } from './dialogues';
import { echos, nachleuchten } from './echos';
import { specialists } from './specialists';
import { nodes } from './nodes';
import { events, proc } from './events';
import { pools } from './pools';
import { endings, assemblyMood } from './endings';
import { legacyPerks, eide } from './legacy';
import { tutorial } from './tutorial';
import { fundstuecke, codex, ambient } from './collection';

export const storyContent: StoryContent = {
  chapters, dialogues, nightTalks, echos, nachleuchten, specialists, nodes, events, proc, pools, endings, assemblyMood, legacyPerks, eide, tutorial, fundstuecke, codex, ambient,
};
