// Composition of the simulation: the ONLY file that imports more than one system (ARCHITECTURE 2.1, 7.1).
import type { ContentDB, GameState, NewGameOptions, Sim, SystemSet } from '../core';
import { createSim } from './kernel';
import { citySystem } from './city';
import { lightSystem } from './light';
import { economySystem } from './economy';
import { narrativeSystem } from './narrative';

export const SYSTEMS: SystemSet = { city: citySystem, light: lightSystem, economy: economySystem, narrative: narrativeSystem };

export function createGameSim(content: ContentDB, init: { new: NewGameOptions } | { load: GameState }, opts?: { debug?: boolean }): Sim {
  return createSim(content, init, { systems: SYSTEMS, debug: opts?.debug });
}
