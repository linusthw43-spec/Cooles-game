// Test fixtures (foundation; nobody else edits them): test content, the four fake systems, makeTestSim and small state builders.
import type { BuildingId, Bundle, ContentDB, DistrictId, FeatureId, GameState, Rot, Sim, SystemSet } from '../../src/core';
import { createSim, simpleCitySystem, simpleEconomySystem, simpleLightSystem, simpleNarrativeSystem } from '../../src/sim/kernel';
import { makeTestCityContent } from './content/city';
import { makeTestStoryContent } from './content/story';
import { makeCityStrings, makeStoryStrings } from './content/strings';

export { makeTestBalance, makeTestCityContent } from './content/city';
export { makeTestStoryContent } from './content/story';
export { makeCityStrings, makeStoryStrings } from './content/strings';

/** Resource names etc. that the real game keeps in strings/de/common.ts. */
const COMMON: Record<string, string> = {
  'res.schrott.name': 'Schrott', 'res.wasser.name': 'Wasser', 'res.nahrung.name': 'Nahrung', 'res.bauteile.name': 'Bauteile', 'res.lichtglas.name': 'Lichtglas',
  'res.legierung.name': 'Legierung', 'res.photonik.name': 'Photonik', 'res.kernzellen.name': 'Kernzellen', 'res.wissen.name': 'Wissen',
  'res.datenkerne.name': 'Datenkerne', 'res.funken.name': 'Funken', 'title.lichtwart': 'Lichtwart', 'title.lichtwartin': 'Lichtwartin', 'ki.docht': 'Docht', 'ki.kandela': 'Kandela',
};

/** A small but complete ContentDB. Every call returns a fresh object, so a test may mutate it freely. */
export function makeTestContent(): ContentDB {
  const city = makeTestCityContent();
  const story = makeTestStoryContent();
  return { ...city, ...story, strings: { ...COMMON, ...makeCityStrings(city), ...makeStoryStrings(story) } };
}

// The four fake systems of ARCHITECTURE 19 (implemented once, in src/sim/kernel/simple.ts).
export const fakeCity = simpleCitySystem();
export const fakeLight = simpleLightSystem();
export const fakeEconomy = simpleEconomySystem();
export const fakeNarrative = simpleNarrativeSystem({ chapter: 1 });
export const FAKES: SystemSet = { city: fakeCity, light: fakeLight, economy: fakeEconomy, narrative: fakeNarrative };

export interface TestSimOptions { real?: Partial<SystemSet>; seed?: number; content?: ContentDB; debug?: boolean; load?: GameState }

/** Kernel + the fakes, with the systems passed in `real` replacing their fakes. A module test passes ONLY its own system. */
export function makeTestSim(opts: TestSimOptions = {}): Sim {
  const content = opts.content ?? makeTestContent();
  const systems: SystemSet = { ...FAKES, ...opts.real };
  const init = opts.load ? { load: opts.load } : { new: { seed: opts.seed ?? 7, nowMs: 0, title: 'lichtwart' as const, difficulty: 'standard' as const } };
  return createSim(content, init, { systems, debug: opts.debug ?? true });
}

export function fastForward(sim: Sim, seconds: number): void {
  sim.advance(Math.round(seconds * 4));
}

export function grant(sim: Sim, bundle: Bundle): void {
  must(sim, sim.dispatch({ type: 'debug/grant', bundle }));
}

export function unlock(sim: Sim, ...ids: (BuildingId | FeatureId)[]): void {
  const buildings = sim.content.buildings as Record<string, unknown>;
  must(sim, sim.dispatch({
    type: 'debug/effects',
    effects: ids.map((id) => (buildings[id] ? { k: 'unlockBuilding' as const, id: id as BuildingId } : { k: 'unlockFeature' as const, id: id as FeatureId })),
  }));
}

export function openDistrict(sim: Sim, id: DistrictId): void {
  must(sim, sim.dispatch({ type: 'debug/effects', effects: [{ k: 'openDistrict', id }] }));
}

export function setFlag(sim: Sim, id: string, v = 1): void {
  must(sim, sim.dispatch({ type: 'debug/flag', id, v }));
}

/** Releases the prologue clock hold so that the day clock runs. */
export function releaseClock(sim: Sim): void {
  must(sim, sim.dispatch({ type: 'debug/effects', effects: [{ k: 'clock', hold: false }] }));
}

/** Dispatches build/place and returns the id of the new building (throws if the command is rejected). */
export function place(sim: Sim, building: BuildingId, x: number, y: number, rot: Rot = 0): number {
  const before = sim.state.buildings.nextId;
  must(sim, sim.dispatch({ type: 'build/place', building, x, y, rot }));
  return before;
}

export function completeTimers(sim: Sim): void {
  must(sim, sim.dispatch({ type: 'debug/completeTimers' }));
  sim.tick();
}

/** Min corner of the Leuchtfeuer (3x3). */
export function beacon(sim: Sim): { x: number; y: number } {
  const b = sim.state.buildings.list.find((i) => i.type === 'leuchtfeuer');
  if (!b) throw new Error('fixture: no leuchtfeuer');
  return { x: b.x, y: b.y };
}

/** Save round trip as the host does it, minus the envelope: snapshot -> JSON -> load. */
export function reload(sim: Sim, opts: TestSimOptions = {}): Sim {
  const state = JSON.parse(JSON.stringify(sim.snapshot())) as GameState;
  return makeTestSim({ ...opts, content: opts.content ?? sim.content, load: state });
}

function must(_sim: Sim, r: { ok: boolean; reason?: string }): void {
  if (!r.ok) throw new Error('fixture command rejected: ' + r.reason);
}
