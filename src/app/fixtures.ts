// Test fixtures of the host (ARCHITECTURE 13.1): cities built through the GamePort, for e2e runs and screenshots.
// Every fixture starts a new game and ends in game mode. The chapter jump of the late fixtures replays the chapters'
// own onStart/onComplete effects through `debug/effects` and marks their gates done through a save round trip
// (export → edit the story slice → import), so that the sim rebuilds everything from state exactly as after a load.
import type { BuildingId, DistrictId, EndingId, FeatureId } from '../core/ids';
import type { GamePort } from '../core/ports';
import type { Effect } from '../core/types';
import type { GameState } from '../core/state';
import { parseSave, serialize } from '../sim/save';
import { fromBase64, toBase64 } from './GameHost';

export const FIXTURES = ['new', 'prolog', 'mid', 'late', 'end_morgen', 'end_abend'] as const;
export type FixtureId = (typeof FIXTURES)[number];

export function isFixture(v: string | null | undefined): v is FixtureId {
  return !!v && (FIXTURES as readonly string[]).includes(v);
}

/** Places up to n buildings on accepted cells in rings around (cx, cy); returns how many were placed. */
function placeNear(game: GamePort, building: BuildingId, cx: number, cy: number, n: number, rMax = 22): number {
  let placed = 0;
  for (let r = 2; r <= rMax && placed < n; r += 1) {
    for (let y = cy - r; y <= cy + r && placed < n; y += 1) {
      for (let x = cx - r; x <= cx + r && placed < n; x += 1) {
        if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r || (x + y) % 2 !== 0) continue;
        if (!game.view.q.city.canPlace(building, x, y, 0).ok) continue;
        if (game.dispatch({ type: 'build/place', building, x, y, rot: 0 }).ok) placed += 1;
      }
    }
  }
  return placed;
}

const FEATURES_MID: FeatureId[] = ['expeditions', 'research', 'specialists', 'funken', 'forecast', 'nightModes'];
const FEATURES_LATE: FeatureId[] = [...FEATURES_MID, 'trade', 'edicts', 'flood', 'sealing', 'bedding', 'stimmung', 'weather', 'preserve', 'bulkTools', 'praegung', 'photo', 'stars', 'nightTalks'];

/** Moves the story to `chapter` the way play would: every chapter in between applies its onComplete and the next onStart. */
function jumpToChapter(game: GamePort, chapter: number): void {
  const chapters = game.view.content.chapters;
  const from = game.view.state.story.chapter;
  const effects: Effect[] = [];
  for (let c = from; c < chapter && c + 1 < chapters.length; c++) effects.push(...chapters[c]!.onComplete, ...chapters[c + 1]!.onStart);
  if (effects.length) game.dispatch({ type: 'debug/effects', effects });
  editState(game, (s) => {
    const target = Math.min(chapter, chapters.length - 1);
    s.story.chapter = target;
    s.story.gatesDone = [];
    if (target === chapters.length - 1) {
      // the last chapter is complete: the Versammlung can be called (story.ts: assembly 'ready', flag versammlung_offen)
      s.story.gatesDone = chapters[target]!.gates.map((g) => g.id);
      s.story.assembly = 'ready';
      s.flags.versammlung_offen = 1;
    }
  });
}

/** Save round trip with an edit in between: the only way a fixture changes state that no command reaches. */
function editState(game: GamePort, edit: (s: GameState) => void): void {
  const text = fromBase64(game.exportSave());
  const parsed = text ? parseSave(text) : null;
  if (!parsed || !parsed.ok) return;
  const state = parsed.env.state;
  edit(state);
  const next = serialize(state, { nowMs: parsed.env.savedAtMs, hiddenAtMs: null, build: parsed.env.build });
  game.importSave(toBase64(next));
}

function ending(game: GamePort, id: EndingId): void {
  game.dispatch({ type: 'story/assembly' });
  game.dispatch({ type: 'story/ending', ending: id });
}

/** Starts a new game and plays the given fixture into it. A fixture always ends in game mode. */
export function applyFixture(game: GamePort, id: FixtureId, seed?: number): void {
  game.newGame({ title: 'lichtwart', difficulty: 'standard', ...(seed !== undefined ? { seed } : {}) });
  if (id === 'new') return;
  const beacon = game.view.state.buildings.list.find((b) => b.type === 'leuchtfeuer');
  const cx = beacon ? beacon.x + 1 : 64;
  const cy = beacon ? beacon.y + 1 : 64;
  const grant = (): void => { game.dispatch({ type: 'debug/grant', bundle: { schrott: 6000, wasser: 3000, nahrung: 3000, bauteile: 3000, lichtglas: 800, legierung: 400, photonik: 200, kernzellen: 100, wissen: 400 } }); };
  const unlocked = (b: BuildingId): boolean => game.view.state.unlocks.buildings.includes(b);
  const build = (list: [BuildingId, number][]): void => {
    for (const [b, n] of list) {
      if (!unlocked(b)) game.dispatch({ type: 'debug/effects', effects: [{ k: 'unlockBuilding', id: b }] });
      placeNear(game, b, cx, cy, n);
      game.dispatch({ type: 'debug/completeTimers' });
    }
    game.dispatch({ type: 'debug/completeTimers' });
  };
  const features = (list: FeatureId[]): void => { game.dispatch({ type: 'debug/effects', effects: list.map((f) => ({ k: 'unlockFeature', id: f }) as Effect) }); };
  const open = (d: DistrictId): void => { game.dispatch({ type: 'debug/effects', effects: [{ k: 'openDistrict', id: d }, { k: 'igniteAltfeuer', id: d }] }); };

  grant();
  game.dispatch({ type: 'debug/flag', id: 'ui_camera_moved', v: 1 });
  game.dispatch({ type: 'debug/flag', id: 'ui_accent_chosen', v: 1 });
  build([['lichtmast', 3], ['solarsegel', 1], ['notquartier', 2]]);
  if (id === 'prolog') return;

  game.dispatch({ type: 'tutorial/skip' });
  game.dispatch({ type: 'debug/effects', effects: [{ k: 'clock', hold: false }] });
  features(FEATURES_MID);
  grant();
  build([['lichtmast', 6], ['bergungshof', 2], ['kondensator', 2], ['hydrokultur', 2], ['speicherbank', 1], ['depot', 1], ['werkstatt', 1], ['notquartier', 4], ['laternenplatz', 1]]);
  jumpToChapter(game, 2);
  open('glashafen');
  if (id === 'mid') return;

  features(FEATURES_LATE);
  for (const d of ['athenaeum', 'sohle', 'wabe', 'lichthof', 'anker'] as const) open(d);
  grant();
  build([['lichtmast', 10], ['lichtrelais', 4], ['wohnmodul', 8], ['laternenplatz', 2], ['speicherbank', 2], ['gruenflaeche', 3], ['marktplatz', 1], ['archiv', 1]]);
  game.dispatch({ type: 'debug/effects', effects: [{ k: 'maxLevel', level: 3 }, { k: 'beaconLevel', level: 3 }] });
  jumpToChapter(game, game.view.content.chapters.length - 1);
  if (id === 'late') return;
  ending(game, id === 'end_morgen' ? 'morgen' : 'abend');
}
