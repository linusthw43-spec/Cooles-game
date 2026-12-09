// sim-city (foundation stub): world, construction, reclaiming. Owner: module `sim-city` (ARCHITECTURE 12.1).
// The stub is the simple reference system of the kernel: a schematic world, the two root buildings, `build/place` without checks.
import type { CityQueries, ContentDB, SimSystem, WorldGen } from '../../core';
import { simpleCitySystem, simpleWorld } from '../kernel';

export function generateWorld(content: ContentDB, seed: number): WorldGen {
  return simpleWorld(content, seed);
}

export const citySystem: SimSystem<CityQueries> = simpleCitySystem(generateWorld);
