// sim-economy (foundation stub): production, people, progress. Owner: module `sim-economy` (ARCHITECTURE 12.3).
// The stub has fixed caps, a fixed workforce and no production.
import type { EconomyQueries, SimSystem } from '../../core';
import { simpleEconomySystem } from '../kernel';

export const economySystem: SimSystem<EconomyQueries> = simpleEconomySystem();
