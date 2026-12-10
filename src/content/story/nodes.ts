// content-story: the 48 authored places of the expedition map (GAME_DESIGN 12.5). Text keys: 'node.<id>.name' | '.desc'.
// `critical` = main path (*): within the tier cap (8/15/20/22/23/30/30 min), carries every blueprint, specialist, Splitter and gate.
// `rewards` are certain on the first clear whatever is chosen or rolled; uniques live only here, never in an event option.
// Datenkerne per chapter 2..7: 3 / 8 / 8 / 9 / 10 / 10 (48), of them on the main path 3 / 6 / 5 / 5 / 3 / 6 (28).
import type { BlueprintId, Bundle, DistrictId, Effect, EventId, ExpeditionNodeDef, GoodId, NodeId, NodeKind, SpecialistId } from '../../core';

// CONTRACT-GAP: the two content halves never import each other, so the Schrott-Äquivalente and the loot base per tier of
// `BalanceDef` (se, expedition.tierLoot; GAME_DESIGN 7, 12.4) are repeated here to size the first-clear loot.
const SE: Record<GoodId, number> = { schrott: 1, wasser: 0.5, nahrung: 2, bauteile: 6, lichtglas: 10, legierung: 24, photonik: 55, kernzellen: 360 };
const TIER_LOOT: readonly number[] = [40, 120, 250, 450, 750, 1050, 1300];
/** Main-path duration cap per tier in minutes (GAME_DESIGN 12.2). */
export const TIER_CAP_MIN: readonly number[] = [8, 15, 20, 22, 23, 30, 30];
/** Longest voluntary side trip per tier in minutes (GAME_DESIGN 12.2). */
export const SIDE_CAP_MIN: readonly number[] = [20, 45, 120, 240, 360, 480, 480];

/** First-clear bulk loot worth I × (1.2 + 0.4 × √minutes) SE, split by `shares` (40 % are goods one tier ahead of the city). */
function loot(tier: number, minutes: number, shares: Partial<Record<GoodId, number>>): Bundle {
  const total = (TIER_LOOT[tier - 1] ?? 40) * (1.2 + 0.4 * Math.sqrt(minutes));
  const out: Bundle = {};
  for (const good of Object.keys(shares) as GoodId[]) out[good] = Math.max(1, Math.round((total * (shares[good] ?? 0)) / SE[good]));
  return out;
}

// the usual mixes per tier: what the city makes itself (60 %) and one tier ahead (40 %)
const MIX: readonly Partial<Record<GoodId, number>>[] = [
  { schrott: 0.45, nahrung: 0.15, bauteile: 0.4 },
  { schrott: 0.25, bauteile: 0.35, lichtglas: 0.25, legierung: 0.15 },
  { bauteile: 0.3, lichtglas: 0.3, legierung: 0.25, photonik: 0.15 },
  { bauteile: 0.2, lichtglas: 0.2, legierung: 0.2, photonik: 0.4 },
  { lichtglas: 0.15, legierung: 0.25, photonik: 0.2, kernzellen: 0.4 },
  { legierung: 0.3, photonik: 0.3, kernzellen: 0.4 },
  { legierung: 0.3, photonik: 0.3, kernzellen: 0.4 },
];

const echo = (id: string): Effect => ({ k: 'echo', id });
const bp = (id: BlueprintId): Effect => ({ k: 'blueprint', id });
const dk = (n: number): Effect => ({ k: 'res', bundle: { datenkerne: n } });
const joins = (id: SpecialistId): Effect => ({ k: 'specialist', id });
const splitter: Effect = { k: 'splitter', bindung: 0 };   // how gently she was fetched is decided in the event (0–2 Bindung)
const fund = (id: string): Effect => ({ k: 'codex', category: 'fundstuecke', id });
const nachtleben = (id: string): Effect => ({ k: 'codex', category: 'nachtleben', id });
const opens = (id: DistrictId): Effect[] => [{ k: 'openDistrict', id }, { k: 'codex', category: 'orte', id }];

interface Opt { side?: boolean; mix?: Partial<Record<GoodId, number>>; crew?: readonly [number, number]; streifzug?: number; free?: boolean }

function node(
  id: NodeId, chapter: number, sector: DistrictId | 'umland', kind: NodeKind, pos: readonly [number, number], links: NodeId[],
  durationMin: number, events: EventId[], rewards: Effect[], o: Opt = {},
): ExpeditionNodeDef {
  const tier = Math.max(1, chapter);
  const def: ExpeditionNodeDef = {
    id, chapter, tier, sector, kind, pos, links, critical: !o.side, durationMin, crew: o.crew ?? [0, 4], events,
    loot: loot(tier, durationMin, o.mix ?? MIX[tier - 1]!), rewards,
  };
  if (chapter > 0) def.requires = { k: 'chapter', min: chapter };
  if (o.free) def.free = true;
  if (o.streifzug) def.streifzug = { durationMin: o.streifzug };
  return def;
}

export const nodes: ExpeditionNodeDef[] = [
  // ---- Prolog: the first expedition costs nothing and takes 90 seconds
  node('n1_apotheke', 0, 'laternenviertel', 'ruinenfeld', [455, 560], [], 1.5, ['ev01'], [echo('A2'), bp('bp_arzttasche')],
    { free: true, crew: [0, 2], streifzug: 5, mix: { schrott: 0.6, bauteile: 0.4 } }),

  // ---- Kapitel 1 · Laternenviertel (Stufe 1)
  node('n1_lampenwerk_keller', 1, 'laternenviertel', 'werk', [560, 470], ['n1_apotheke'], 4, ['ev31'], [echo('A1'), fund('pruefstempel')],
    { streifzug: 6, mix: { schrott: 0.3, bauteile: 0.4, lichtglas: 0.3 } }),
  node('n1_zettelwand', 1, 'laternenviertel', 'signal', [410, 470], ['n1_apotheke'], 6, ['ev04'], [echo('D2')]),
  node('n1_letzter_zug', 1, 'laternenviertel', 'signal', [350, 560], ['n1_zettelwand'], 7, ['ev05'],
    [joins('yaro'), echo('D1'), fund('linie4_schild'), { k: 'unlockBuilding', id: 'fundsockel' }], { streifzug: 8 }),
  node('n1_wohnturm', 1, 'laternenviertel', 'kurios', [610, 590], ['n1_zettelwand', 'n1_lampenwerk_keller'], 18, ['ev02'],
    [echo('D3'), { k: 'residents', n: 4 }, { k: 'revealNode', id: 'n1_hafentor' }, { k: 'revealNode', id: 'n2_kranwarte' }, fund('kreidestueck')],
    { side: true, streifzug: 10 }),
  node('n1_hafentor', 1, 'laternenviertel', 'tor', [480, 660], ['n1_letzter_zug'], 8, ['ev03', 'ev32'], [...opens('glashafen'), bp('bp_relais')]),

  // ---- Kapitel 2 · Glashafen (Stufe 2)
  node('n2_kranwarte', 2, 'glashafen', 'splitter', [560, 740], ['n1_hafentor'], 10, ['ev06'], [splitter, echo('E2')]),
  node('n2_containerlabyrinth', 2, 'glashafen', 'depot', [400, 750], ['n1_hafentor'], 12, ['ev07'], [bp('bp_glasguss'), bp('bp_algenkultur'), fund('schablone')],
    { streifzug: 10, mix: { schrott: 0.2, bauteile: 0.3, lichtglas: 0.5 } }),
  node('n2_stellwerk', 2, 'glashafen', 'archiv', [640, 810], ['n2_kranwarte', 'n2_containerlabyrinth'], 12, ['ev33', 'ev28'], [echo('A3'), bp('bp_windfang'), dk(1)]),
  node('n2_dockwrack', 2, 'glashafen', 'werk', [330, 840], ['n2_containerlabyrinth'], 15, ['ev34', 'pt_wasser'],
    [bp('bp_legierung'), bp('bp_hausboot'), { k: 'unlockBuilding', id: 'hausboot' }, bp('bp_gezeiten'), dk(2)],
    { streifzug: 12, mix: { bauteile: 0.4, lichtglas: 0.2, legierung: 0.4 } }),
  node('n2_molenkopf', 2, 'glashafen', 'kurios', [520, 900], ['n2_kranwarte'], 30, ['ev08'],
    [echo('D4'), { k: 'codex', category: 'lichtfarben', id: 'hafengruen' }, fund('bojenglocke')], { side: true }),
  node('n2_kaufhaus', 2, 'umland', 'ruinenfeld', [760, 880], ['n2_stellwerk'], 40, ['ev23'], [nachtleben('fuchs'), fund('apothekerwaage')],
    { side: true, streifzug: 15, mix: { schrott: 0.2, nahrung: 0.3, wasser: 0.1, bauteile: 0.25, lichtglas: 0.15 } }),
  node('n2_campusbruecke', 2, 'glashafen', 'tor', [720, 700], ['n2_stellwerk', 'n2_dockwrack'], 14, ['ev35'], opens('athenaeum')),

  // ---- Kapitel 3 · Athenäum (Stufe 3)
  node('n3_hoersaal9', 3, 'athenaeum', 'signal', [790, 610], ['n2_campusbruecke'], 12, ['ev36'], [joins('sunniva'), echo('C4'), fund('hoersaalklingel')]),
  node('n3_gaesteliste', 3, 'athenaeum', 'splitter', [860, 540], ['n3_hoersaal9'], 16, ['ev37'], [splitter, echo('E4'), dk(2)]),
  node('n3_optikwerk', 3, 'athenaeum', 'werk', [730, 520], ['n3_hoersaal9'], 18, ['ev38', 'pt_lampenkaefer'],
    [bp('bp_optik'), bp('bp_labor'), { k: 'unlockBuilding', id: 'labor' }, dk(2)], { streifzug: 15, mix: { bauteile: 0.25, lichtglas: 0.35, photonik: 0.4 } }),
  node('n3_kuppel', 3, 'athenaeum', 'kurios', [900, 440], ['n3_gaesteliste', 'n3_optikwerk'], 20, ['ev13'], [echo('F1'), dk(2), nachtleben('waldkauz'), fund('kurbelgriff')]),
  node('n3_pruefungssaal', 3, 'athenaeum', 'archiv', [940, 620], ['n3_hoersaal9'], 60, ['ev14'], [echo('B5'), dk(1)], { side: true }),
  node('n3_gemalte_sterne', 3, 'umland', 'kurios', [960, 520], ['n3_gaesteliste'], 90, ['ev26'],
    [{ k: 'codex', category: 'lichtfarben', id: 'deckenblau' }, bp('bp_dachgaerten'), dk(1)], { side: true, streifzug: 20 }),
  node('n3_schacht9', 3, 'athenaeum', 'tor', [640, 560], ['n3_kuppel', 'n3_optikwerk'], 18, ['ev17', 'ev20'], opens('sohle')),

  // ---- Kapitel 4 · Die Sohle (Stufe 4)
  node('n4_markthoehle', 4, 'sohle', 'signal', [270, 560], ['n3_schacht9'], 14, ['ev18', 'ev29'],
    [bp('bp_zehrlampe'), { k: 'unlockBuilding', id: 'zehrlampe' }, { k: 'flag', id: 'zehrlicht_bekannt', op: 'set', v: 1 }, { k: 'pool', id: 'pool_k4_glutleute' }, fund('zollmarke')]),
  node('n4_schuldbuch', 4, 'sohle', 'archiv', [190, 600], ['n4_markthoehle'], 16, ['ev39'], [joins('tome'), echo('C3')]),
  node('n4_staubmuehle', 4, 'sohle', 'werk', [250, 470], ['n4_markthoehle'], 18, ['ev16'], [echo('C5'), dk(2), fund('staubglas')], { streifzug: 15 }),
  node('n4_zisterne', 4, 'sohle', 'splitter', [120, 520], ['n4_schuldbuch', 'n4_staubmuehle'], 20, ['ev19'], [splitter, echo('E5'), dk(1)]),
  node('n4_waermeschacht', 4, 'sohle', 'werk', [170, 420], ['n4_staubmuehle'], 22, ['ev40', 'pt_tiefdaemmer'], [bp('bp_geothermie'), bp('bp_lichtbogen'), dk(2)],
    { streifzug: 18, mix: { bauteile: 0.2, legierung: 0.4, photonik: 0.4 } }),
  node('n4_ventilhalle', 4, 'sohle', 'daemmerknoten', [60, 600], ['n4_zisterne'], 120, ['ev41', 'ev20'], [echo('A8'), dk(3), fund('ventilrad')], { side: true }),
  node('n4_wabentor', 4, 'sohle', 'tor', [130, 350], ['n4_zisterne', 'n4_waermeschacht'], 20, ['ev42'], [...opens('wabe'), nachtleben('zwergfledermaus')]),

  // ---- Kapitel 5 · Die Wabe (Stufe 5)
  node('n5_terrasse14', 5, 'wabe', 'signal', [200, 270], ['n4_wabentor'], 15, ['ev10'], [joins('jorinde'), echo('F2'), nachtleben('leuchtmoos')]),
  node('n5_wabe7', 5, 'wabe', 'splitter', [130, 200], ['n4_wabentor', 'n5_terrasse14'], 18, ['ev11'], [splitter, echo('E3'), echo('B4'), dk(1)]),
  node('n5_nachthaus', 5, 'wabe', 'archiv', [290, 200], ['n4_wabentor', 'n5_terrasse14'], 20, ['ev15'], [echo('C6'), echo('F5'), dk(2), fund('dunkle_laterne')]),
  node('n5_leselampe', 5, 'wabe', 'kurios', [210, 130], ['n5_wabe7', 'n5_nachthaus'], 20, ['ev30'], [joins('odile'), echo('B2')]),
  node('n5_reaktorhalle', 5, 'wabe', 'werk', [350, 120], ['n5_nachthaus'], 23, ['ev43', 'pt_lichtschloss'], [bp('bp_kernfertigung'), bp('bp_kernzuendung'), dk(2)],
    { streifzug: 20, mix: { legierung: 0.3, photonik: 0.3, kernzellen: 0.4 } }),
  node('n5_haengender_garten', 5, 'wabe', 'ruinenfeld', [70, 290], ['n5_terrasse14'], 150, ['ev12'], [dk(2), fund('saatkiste')],
    { side: true, mix: { nahrung: 0.3, lichtglas: 0.2, legierung: 0.2, photonik: 0.3 } }),
  node('n5_honig', 5, 'umland', 'kurios', [60, 110], ['n5_wabe7'], 240, ['ev09'], [dk(2), nachtleben('nachtfalter'), fund('honigglas')],
    { side: true, mix: { nahrung: 0.4, legierung: 0.3, photonik: 0.3 } }),
  node('n5_ratstreppe', 5, 'wabe', 'tor', [400, 220], ['n5_leselampe', 'n5_reaktorhalle'], 22, ['ev44'], opens('lichthof')),

  // ---- Kapitel 6 · Lichthof (Stufe 6)
  node('n6_halle', 6, 'lichthof', 'archiv', [470, 270], ['n5_ratstreppe'], 22, ['ev21'], [echo('B6'), dk(2), nachtleben('siebenschlaefer')]),
  node('n6_ratstafel', 6, 'lichthof', 'archiv', [540, 200], ['n6_halle'], 24, ['ev45'], [echo('A5'), dk(1), fund('ratsglocke')]),
  node('n6_stimmspeicher', 6, 'lichthof', 'splitter', [610, 260], ['n6_ratstafel'], 28, ['ev22'], [splitter, echo('A6'), echo('E6'), echo('A7'), fund('stimmkarte')]),
  node('n6_antrag', 6, 'lichthof', 'archiv', [440, 150], ['n6_halle'], 180, ['ev46'], [echo('B7'), dk(3)], { side: true }),
  node('n6_these', 6, 'lichthof', 'archiv', [560, 100], ['n6_ratstafel'], 240, ['ev47'], [{ k: 'flag', id: 'these_gefunden', op: 'set', v: 1 }, dk(2), fund('druckletter')], { side: true }),
  node('n6_postamt', 6, 'umland', 'signal', [500, 60], ['n6_halle'], 300, ['ev27'], [echo('D5'), { k: 'residents', n: 12 }, dk(2)], { side: true }),
  node('n6_ankertor', 6, 'lichthof', 'tor', [690, 200], ['n6_stimmspeicher'], 26, ['ev48', 'ev28'], opens('anker')),

  // ---- Kapitel 7 · Der Anker (Stufe 7)
  node('n7_signal', 7, 'anker', 'signal', [760, 250], ['n6_ankertor'], 20, ['ev24'], [joins('wenzel'), fund('uhr_0312')]),
  node('n7_steigkabine', 7, 'anker', 'werk', [830, 190], ['n7_signal'], 26, ['ev25'], [dk(3), fund('steigeisen')]),
  node('n7_hochwacht', 7, 'anker', 'splitter', [900, 110], ['n7_steigkabine'], 30, ['ev49'], [splitter, echo('E7')]),
  node('n7_spiegelgang', 7, 'anker', 'kurios', [950, 200], ['n7_hochwacht'], 28, ['ev50'], [dk(3), { k: 'codex', category: 'lichtfarben', id: 'kranzweiss' }, fund('spiegelscherbe')]),
  node('n7_montagefeld', 7, 'anker', 'ruinenfeld', [860, 300], ['n7_steigkabine'], 300, ['ev51'], [fund('kranz_ii_blatt'), dk(4)], { side: true, streifzug: 20 }),
  node('n7_fallkapseln', 7, 'umland', 'kurios', [940, 340], ['n7_signal'], 420, ['ev52'], [fund('logbuch'), { k: 'alltagsEcho' }], { side: true }),
];
