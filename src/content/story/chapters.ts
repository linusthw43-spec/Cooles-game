// content-story: the eight chapters (GAME_DESIGN 15.1) — gates, start and completion effects, feature unlocks of table 5.2a.
// Text keys: 'chapter.<n>.title' | '.intro' | '.outro' | '.gate.<gateId>'.
import type { ChapterDef, DistrictId, Effect, FeatureId } from '../../core';

const feature = (...ids: FeatureId[]): Effect[] => ids.map((id) => ({ k: 'unlockFeature', id }));
const sight = (id: DistrictId): Effect => ({ k: 'sightDistrict', id });
const chronik = (key: string): Effect => ({ k: 'chronik', key });
const nachtleben = (id: string): Effect => ({ k: 'codex', category: 'nachtleben', id });

export const chapters: ChapterDef[] = [
  {
    // Der erste Funke. Features `expeditions` and `forecast` are unlocked by tutorial steps (they survive a skipped tutorial).
    chapter: 0, district: null,
    gates: [
      { id: 'apotheke', req: { k: 'node', id: 'n1_apotheke' }, focus: { k: 'node', id: 'n1_apotheke' } },
      { id: 'bewohner', req: { k: 'residents', min: 12 }, focus: { k: 'building', id: 'notquartier' } },
      { id: 'nacht', req: { k: 'stat', id: 'days', min: 1 }, focus: { k: 'screen', id: 'energy' } },
    ],
    onStart: [
      { k: 'res', bundle: { schrott: 120, wasser: 40, nahrung: 40 } },   // below the Grundlager (150): the first rubble visibly fills the store
      { k: 'residents', n: 6 },
      { k: 'specialist', id: 'ilka' },
      { k: 'splitter', bindung: 0 },                 // Docht: the first of seven
      chronik('k0_start'),
    ],
    onComplete: [...feature('photo'), nachtleben('nachtkerze'), chronik('k0_ende')],
  },
  {
    // Ein Fenster
    chapter: 1, district: 'laternenviertel',
    gates: [
      { id: 'projekt', req: { k: 'megaproject', id: 'mp_altfeuer' }, focus: { k: 'megaproject', id: 'mp_altfeuer' } },
      { id: 'bewohner', req: { k: 'residents', min: 30 }, focus: { k: 'building', id: 'notquartier' } },
      { id: 'tor', req: { k: 'node', id: 'n1_hafentor' }, focus: { k: 'node', id: 'n1_hafentor' } },
    ],
    onStart: [
      ...feature('research', 'specialists', 'funken', 'preserve', 'bulkTools', 'accentColors'),
      { k: 'pool', id: 'pool_k1_gefundene' },
      { k: 'codex', category: 'orte', id: 'laternenviertel' },
      sight('glashafen'),
    ],
    onComplete: [{ k: 'unlockBuilding', id: 'garten_der_namen' }, nachtleben('grille'), chronik('k1_ende')],
  },
  {
    // Salz und Glas
    chapter: 2, district: 'glashafen',
    gates: [
      { id: 'projekt', req: { k: 'megaproject', id: 'mp_molenfeuer' }, focus: { k: 'megaproject', id: 'mp_molenfeuer' } },
      { id: 'bewohner', req: { k: 'residents', min: 80 }, focus: { k: 'building', id: 'wohnmodul' } },
      { id: 'tor', req: { k: 'node', id: 'n2_campusbruecke' }, focus: { k: 'node', id: 'n2_campusbruecke' } },
    ],
    onStart: [...feature('trade', 'edicts', 'flood'), { k: 'pool', id: 'pool_k2_gefundene' }, sight('athenaeum')],
    onComplete: [{ k: 'specialist', id: 'nuri' }, nachtleben('igel'), chronik('k2_ende')],
  },
  {
    // Die Lichtlast
    chapter: 3, district: 'athenaeum',
    gates: [
      { id: 'projekt', req: { k: 'megaproject', id: 'mp_sternwarte' }, focus: { k: 'megaproject', id: 'mp_sternwarte' } },
      { id: 'bewohner', req: { k: 'residents', min: 180 }, focus: { k: 'building', id: 'wohnmodul' } },
      { id: 'splitter', req: { k: 'splitter', min: 3 }, focus: { k: 'node', id: 'n3_gaesteliste' } },
      { id: 'tor', req: { k: 'node', id: 'n3_schacht9' }, focus: { k: 'node', id: 'n3_schacht9' } },
    ],
    onStart: [{ k: 'pool', id: 'pool_k3_gefundene' }, sight('sohle')],
    onComplete: [nachtleben('nachtigall'), chronik('k3_ende')],
  },
  {
    // Zwölftausend Stunden
    chapter: 4, district: 'sohle',
    gates: [
      { id: 'projekt', req: { k: 'megaproject', id: 'mp_schleife' }, focus: { k: 'megaproject', id: 'mp_schleife' } },
      { id: 'bewohner', req: { k: 'residents', min: 315 }, focus: { k: 'building', id: 'wohnturm' } },
      { id: 'quellen', req: { k: 'stat', id: 'quellenSealed', min: 2 }, focus: { k: 'district', id: 'sohle' } },
      { id: 'tor', req: { k: 'node', id: 'n4_wabentor' }, focus: { k: 'node', id: 'n4_wabentor' } },
    ],
    onStart: [{ k: 'pool', id: 'pool_k4_gefundene' }, sight('wabe')],
    onComplete: [chronik('k4_ende')],
  },
  {
    // Was im Nebel schläft
    chapter: 5, district: 'wabe',
    gates: [
      { id: 'projekt', req: { k: 'megaproject', id: 'mp_wabenkern' }, focus: { k: 'megaproject', id: 'mp_wabenkern' } },
      { id: 'bewohner', req: { k: 'residents', min: 560 }, focus: { k: 'building', id: 'wabensegment' } },
      { id: 'tor', req: { k: 'node', id: 'n5_ratstreppe' }, focus: { k: 'node', id: 'n5_ratstreppe' } },
    ],
    onStart: [...feature('stimmung', 'bedding', 'nightTalks'), { k: 'pool', id: 'pool_k5_gefundene' }, sight('lichthof')],
    onComplete: [nachtleben('gluehwuermchen'), chronik('k5_ende')],
  },
  {
    // Die unerlaubte Abstimmung
    chapter: 6, district: 'lichthof',
    gates: [
      { id: 'projekt', req: { k: 'megaproject', id: 'mp_halle' }, focus: { k: 'megaproject', id: 'mp_halle' } },
      { id: 'bewohner', req: { k: 'residents', min: 825 }, focus: { k: 'district', id: 'lichthof' } },
      { id: 'splitter', req: { k: 'splitter', min: 6 }, focus: { k: 'node', id: 'n6_stimmspeicher' } },
      { id: 'tor', req: { k: 'node', id: 'n6_ankertor' }, focus: { k: 'node', id: 'n6_ankertor' } },
    ],
    onStart: [sight('anker')],
    onComplete: [chronik('k6_ende')],
  },
  {
    // Der Anker. This chapter never ends by itself: when its gates hold the Versammlung can be called (ARCHITECTURE 12.4).
    chapter: 7, district: 'anker',
    gates: [
      { id: 'projekt', req: { k: 'megaproject', id: 'mp_anker' }, focus: { k: 'megaproject', id: 'mp_anker' } },
      { id: 'splitter', req: { k: 'splitter', min: 7 }, focus: { k: 'node', id: 'n7_hochwacht' } },
    ],
    onStart: [...feature('weather'), { k: 'unlockBuilding', id: 'schwellenhaus' }],
    onComplete: [{ k: 'pool', id: 'pool_ring' }, { k: 'dialogue', id: 'klappe_offen' }, chronik('k7_ende')],
  },
];
