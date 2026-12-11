// content-story: Neue Wache (GAME_DESIGN 16.4) — legacy perks (5–40 points) and Eide (voluntary hardships, +25 % points each).
// Text keys: 'perk.<id>.name' | '.desc', 'eid.<id>.name' | '.desc'.
import type { EidDef, LegacyPerkDef } from '../../core';

/** Larger than any radius a Zehrlampe can reach with every bonus, so the clamp of the radius rule takes it to 0. */
const ZEHR_RADIUS_CUT = 99;

export const legacyPerks: LegacyPerkDef[] = [
  { id: 'starterkiste', cost: 5, mods: [], effects: [{ k: 'res', bundle: { schrott: 300, bauteile: 50 } }] },
  { id: 'bekannte_orte', cost: 10, mods: [], effects: ['n1_lampenwerk_keller', 'n1_zettelwand', 'n1_letzter_zug', 'n1_wohnturm', 'n1_hafentor'].map((id) => ({ k: 'revealNode' as const, id })) },
  // CONTRACT-GAP: no stat makes a team immune to »verdämmert«; the perk halves every status instead.
  { id: 'pfiff', cost: 15, mods: [{ stat: 'injuryTime', op: 'mul', value: -0.5 }], effects: [] },
  { id: 'funkenreserve', cost: 20, mods: [{ stat: 'funkenCap', op: 'add', value: 25 }], effects: [] },
  { id: 'ilkas_schluesselbund', cost: 25, mods: [], effects: [{ k: 'blueprint', id: 'bp_relais' }] },
  { id: 'eingespielte_haende', cost: 40, mods: [{ stat: 'buildTime', op: 'mul', value: -0.1 }], effects: [] },
];

export const eide: EidDef[] = [
  { id: 'lange_naechte', pointsMul: 1.25, mods: [{ stat: 'nightPhi', op: 'mul', value: 0.15 }] },
  { id: 'karger_boden', pointsMul: 1.25, mods: [{ stat: 'output', op: 'mul', value: -0.3, building: 'bergungshof' }] },
  { id: 'dichter_daemmer', pointsMul: 1.25, mods: [{ stat: 'pressure', op: 'mul', value: 0.25 }] },
  // CONTRACT-GAP: an Eid cannot lock a building; a Zehrlampe under this oath gives no light at all. The radius rule of 5.3 is
  // r = max(0, spec.k + stat('lightRadius', 0)): the bonus is queried with base 0, so only a large negative `add` reaches the spec radius.
  { id: 'ohne_zehrlicht', pointsMul: 1.25, mods: [{ stat: 'lightRadius', op: 'add', value: -ZEHR_RADIUS_CUT, building: 'zehrlampe' }] },
];
