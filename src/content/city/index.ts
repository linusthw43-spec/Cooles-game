// content-city: assembles CityContent from the data files of this directory (ARCHITECTURE 5).
import type { CityContent } from '../../core';
import { balance } from './balance';
import { resources } from './resources';
import { buildings } from './buildings';
import { districts } from './districts';
import { landmarks, verbuende } from './landmarks';
import { megaprojects } from './megaprojects';
import { research } from './research';
import { edicts, praegungen } from './edicts';
import { ranks, achievements, difficulties } from './progression';
import { accents, ruinArchetypes } from './style';

export const cityContent: CityContent = {
  balance, resources, buildings, districts, landmarks, verbuende, megaprojects, research, edicts, praegungen, ranks, achievements, difficulties, accents, ruinArchetypes,
};
