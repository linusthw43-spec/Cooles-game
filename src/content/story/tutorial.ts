// content-story: the prologue as linear tutorial steps (GAME_DESIGN 18). Text key 'tut.<id>'.
// The day clock is held from the first tick; the step `speicher` releases it with a `clock` effect and lets the first dusk fall.
// Order and costs are chosen so that the first Echo (step `echo`) and the first expedition (step `aufbruch`) happen before minute 6.
import type { Requirement, TutorialStepDef } from '../../core';

const built = (id: 'lichtmast' | 'bergungshof' | 'notquartier' | 'kondensator' | 'hydrokultur' | 'solarsegel' | 'speicherbank' | 'kundschafterposten'): Requirement => ({ k: 'building', id });
const stat = (id: string, min: number): Requirement => ({ k: 'stat', id, min });

export const tutorial: TutorialStepDef[] = [
  { id: 'farbe', prompt: 'accent', completeWhen: { k: 'flag', id: 'ui_accent_chosen' } },
  { id: 'kamera', completeWhen: { k: 'flag', id: 'ui_camera_moved' } },
  { id: 'truemmer', cell: 'nearestRubble', completeWhen: stat('rubbleCleared', 3) },
  { id: 'mast', anchor: 'build.card.lichtmast', cell: 'startEcho', completeWhen: built('lichtmast') },
  { id: 'echo', cell: 'startEcho', completeWhen: { k: 'echos', min: 1 }, effects: [{ k: 'unlockFeature', id: 'expeditions' }] },
  { id: 'halde', anchor: 'build.card.bergungshof', cell: 'schrotthalde', completeWhen: built('bergungshof') },
  { id: 'aufbruch', anchor: 'nav.expeditions', completeWhen: stat('expeditionsLaunched', 1), effects: [{ k: 'pool', id: 'pool_k0_lichtsucher' }] },
  // GAME_DESIGN 10.1: four Lichtsucher move into the first Notquartier at once, two more stand at the edge after the first night
  { id: 'quartier', anchor: 'build.card.notquartier', completeWhen: built('notquartier'), effects: [{ k: 'residents', n: 4 }] },
  { id: 'bericht', anchor: 'nav.expeditions', completeWhen: { k: 'node', id: 'n1_apotheke' } },
  { id: 'wasser', anchor: 'build.card.kondensator', completeWhen: built('kondensator') },
  { id: 'nahrung', anchor: 'build.card.hydrokultur', completeWhen: built('hydrokultur') },
  { id: 'segel', anchor: 'build.card.solarsegel', completeWhen: built('solarsegel') },
  {
    id: 'speicher', anchor: 'build.card.speicherbank', completeWhen: built('speicherbank'),
    effects: [{ k: 'unlockFeature', id: 'forecast' }, { k: 'clock', hold: false, jumpTo: 'daemmerung' }],
  },
  { id: 'name', prompt: 'name', completeWhen: { k: 'flag', id: 'ui_city_named' } },
  // the next step offers Bergen or Bewahren (GAME_DESIGN 18, step 11): Bewahren is unlocked here, not only with chapter 1
  { id: 'nacht', anchor: 'hud.goals', completeWhen: stat('days', 1), effects: [{ k: 'residents', n: 2 }, { k: 'unlockFeature', id: 'preserve' }] },
  { id: 'ruine', cell: 'nearestRuin', completeWhen: { k: 'any', of: [stat('ruinsSalvaged', 1), stat('ruinsPreserved', 1)] } },
  // the Kundschafterposten unlocks with chapter 1 (8.6): first the last prologue gate, twelve residents under a roof
  { id: 'dach', anchor: 'hud.goals', completeWhen: { k: 'chapter', min: 1 } },
  { id: 'posten', anchor: 'build.card.kundschafterposten', completeWhen: built('kundschafterposten') },
];
