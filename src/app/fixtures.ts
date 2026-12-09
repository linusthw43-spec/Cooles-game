// Test fixtures of the host (ARCHITECTURE 13.1): cities built with commands only, for e2e and screenshots.
// Foundation version: built against whatever the four systems support today; app-integration extends the late ones.
import type { BuildingId, DistrictId } from '../core/ids';
import type { GamePort } from '../core/ports';

export const FIXTURES = ['new', 'prolog', 'mid', 'late', 'end_morgen', 'end_abend'] as const;
export type FixtureId = (typeof FIXTURES)[number];

export function isFixture(v: string | null | undefined): v is FixtureId {
  return !!v && (FIXTURES as readonly string[]).includes(v);
}

function placeNear(game: GamePort, building: BuildingId, cx: number, cy: number, n: number): void {
  let placed = 0;
  for (let r = 3; r < 18 && placed < n; r += 3) {
    for (let a = 0; a < 8 && placed < n; a++) {
      const x = Math.round(cx + Math.cos((a / 8) * Math.PI * 2 + r) * r);
      const y = Math.round(cy + Math.sin((a / 8) * Math.PI * 2 + r) * r);
      if (!game.view.q.city.canPlace(building, x, y, 0).ok) continue;
      if (game.dispatch({ type: 'build/place', building, x, y, rot: 0 }).ok) placed += 1;
    }
  }
}

/** Starts a new game and plays the given fixture into it. A fixture always ends in game mode. */
export function applyFixture(game: GamePort, id: FixtureId, seed?: number): void {
  game.newGame({ title: 'lichtwart', difficulty: 'standard', ...(seed !== undefined ? { seed } : {}) });
  if (id === 'new') return;
  const beacon = game.view.state.buildings.list.find((b) => b.type === 'leuchtfeuer');
  const cx = beacon ? beacon.x + 1 : 64;
  const cy = beacon ? beacon.y + 1 : 64;
  const grant = (): void => { game.dispatch({ type: 'debug/grant', bundle: { schrott: 4000, wasser: 2000, nahrung: 2000, bauteile: 2000 } }); };
  const unlocked = (b: BuildingId): boolean => game.view.state.unlocks.buildings.includes(b);
  const build = (list: [BuildingId, number][]): void => {
    for (const [b, n] of list) if (unlocked(b)) placeNear(game, b, cx, cy, n);
    game.dispatch({ type: 'debug/completeTimers' });
  };
  grant();
  game.dispatch({ type: 'debug/flag', id: 'ui_camera_moved', v: 1 });
  build([['lichtmast', 3], ['solarsegel', 1], ['notquartier', 2]]);
  if (id === 'prolog') return;
  const open = (d: DistrictId): void => { game.dispatch({ type: 'debug/effects', effects: [{ k: 'openDistrict', id: d }] }); };
  grant();
  build([['lichtmast', 5], ['bergungshof', 2], ['kondensator', 2], ['hydrokultur', 2], ['depot', 1], ['werkstatt', 1], ['notquartier', 4]]);
  open('glashafen');
  if (id === 'mid') return;
  for (const d of ['athenaeum', 'sohle', 'wabe', 'lichthof', 'anker'] as const) open(d);
  grant();
  build([['lichtmast', 8], ['wohnmodul', 6], ['laternenplatz', 2], ['speicherbank', 2]]);
  // 'end_morgen' and 'end_abend' additionally choose an ending once sim-narrative provides the Versammlung.
}
