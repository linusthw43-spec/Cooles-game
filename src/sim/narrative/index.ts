// sim-narrative (foundation stub): expeditions, specialists, story. Owner: module `sim-narrative` (ARCHITECTURE 12.4).
// The stub stays in chapter 0 and applies that chapter's onStart effects (start stock) once.
import type { NarrativeQueries, SimSystem } from '../../core';
import { simpleNarrativeSystem } from '../kernel';

export const narrativeSystem: SimSystem<NarrativeQueries> = simpleNarrativeSystem({ chapter: 0, applyStart: true });
