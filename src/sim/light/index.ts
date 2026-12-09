// sim-light (foundation stub): light network, energy, the Dämmer. Owner: module `sim-light` (ARCHITECTURE 12.2).
// The stub lights every cell of every open district at level 2.
import type { LightQueries, SimSystem } from '../../core';
import { simpleLightSystem } from '../kernel';

export const lightSystem: SimSystem<LightQueries> = simpleLightSystem();
