// Id unions (ARCHITECTURE 4.2). Frozen contract.
export type GoodId = 'schrott' | 'wasser' | 'nahrung' | 'bauteile' | 'lichtglas' | 'legierung' | 'photonik' | 'kernzellen';
export type ResourceId = GoodId | 'wissen' | 'datenkerne' | 'funken';
export const GOODS: readonly GoodId[] = ['schrott', 'wasser', 'nahrung', 'bauteile', 'lichtglas', 'legierung', 'photonik', 'kernzellen'];            // in the order above (= tier order)
export const RESOURCES: readonly ResourceId[] = ['schrott', 'wasser', 'nahrung', 'bauteile', 'lichtglas', 'legierung', 'photonik', 'kernzellen', 'wissen', 'datenkerne', 'funken'];

export type DistrictId = 'laternenviertel' | 'glashafen' | 'athenaeum' | 'sohle' | 'wabe' | 'lichthof' | 'anker';
export const DISTRICTS: readonly DistrictId[] = ['laternenviertel', 'glashafen', 'athenaeum', 'sohle', 'wabe', 'lichthof', 'anker'];    // in this order; index + 1 is the value in WorldGen.district

export type BuildCategory = 'licht' | 'energie' | 'versorgung' | 'wohnen' | 'produktion' | 'logistik' | 'wissen' | 'erkundung' | 'gemeinschaft' | 'dekor';

export type BuildingId =
  // licht
  | 'leuchtfeuer' | 'altfeuer' | 'lichtquell' | 'schlafstatt' | 'lichtmast' | 'lichtrelais' | 'lichtbogenturm' | 'zehrlampe'
  // energie
  | 'solarsegel' | 'brennkammer' | 'speicherbank' | 'windfaenger' | 'gezeitenturbine' | 'geothermiesonde' | 'lichtkernreaktor' | 'kranzempfaenger'
  // versorgung
  | 'kondensator' | 'hydrokultur' | 'pilzkeller' | 'algenbecken' | 'gewaechshaus' | 'wasserwerk' | 'kantine' | 'klinik'
  // wohnen
  | 'unterschlupf' | 'notquartier' | 'wohnmodul' | 'hausboot' | 'wohnturm' | 'wabensegment'
  // produktion
  | 'bergungshof' | 'werkstatt' | 'glashuette' | 'schmelzwerk' | 'photoniklabor' | 'kernschmiede' | 'demontagewerk'
  // logistik
  | 'depot' | 'zisterne' | 'drohnenhub' | 'bahnstation'
  // wissen
  | 'archiv' | 'labor' | 'schule'
  // erkundung
  | 'kundschafterposten' | 'funkturm'
  // gemeinschaft
  | 'laternenplatz' | 'marktplatz' | 'tauschposten' | 'gartendeck' | 'lichtdeck' | 'garten_der_namen' | 'schwellenhaus' | 'wunder'
  // dekor
  | 'gruenflaeche' | 'baumreihe' | 'leuchtbanner' | 'lichtskulptur' | 'brunnen' | 'musterlampe' | 'fundsockel';
export const BUILDING_IDS: readonly BuildingId[] = ['leuchtfeuer', 'altfeuer', 'lichtquell', 'schlafstatt', 'lichtmast', 'lichtrelais', 'lichtbogenturm', 'zehrlampe', 'solarsegel', 'brennkammer', 'speicherbank', 'windfaenger', 'gezeitenturbine', 'geothermiesonde', 'lichtkernreaktor', 'kranzempfaenger', 'kondensator', 'hydrokultur', 'pilzkeller', 'algenbecken', 'gewaechshaus', 'wasserwerk', 'kantine', 'klinik', 'unterschlupf', 'notquartier', 'wohnmodul', 'hausboot', 'wohnturm', 'wabensegment', 'bergungshof', 'werkstatt', 'glashuette', 'schmelzwerk', 'photoniklabor', 'kernschmiede', 'demontagewerk', 'depot', 'zisterne', 'drohnenhub', 'bahnstation', 'archiv', 'labor', 'schule', 'kundschafterposten', 'funkturm', 'laternenplatz', 'marktplatz', 'tauschposten', 'gartendeck', 'lichtdeck', 'garten_der_namen', 'schwellenhaus', 'wunder', 'gruenflaeche', 'baumreihe', 'leuchtbanner', 'lichtskulptur', 'brunnen', 'musterlampe', 'fundsockel'];

export type LandmarkId =
  | 'lampenwerk' | 'schleifenbahnhof' | 'wasserturm'                 // laternenviertel
  | 'trockendock' | 'kuehlhaus' | 'zollhaus'                         // glashafen
  | 'hoersaalzentrum' | 'lesesaal' | 'druckerei'                     // athenaeum
  | 'zisterne_der_tausend_lampen' | 'ventilhalle' | 'markthoehle'    // sohle
  | 'palmenhaus' | 'wabe7' | 'nachthaus'                             // wabe
  | 'ratssaal' | 'urkundenamt' | 'kolonnade'                         // lichthof
  | 'montagehalle' | 'wetterstation' | 'himmelsdeck';                // anker
export const LANDMARK_IDS: readonly LandmarkId[] = ['lampenwerk', 'schleifenbahnhof', 'wasserturm', 'trockendock', 'kuehlhaus', 'zollhaus', 'hoersaalzentrum', 'lesesaal', 'druckerei', 'zisterne_der_tausend_lampen', 'ventilhalle', 'markthoehle', 'palmenhaus', 'wabe7', 'nachthaus', 'ratssaal', 'urkundenamt', 'kolonnade', 'montagehalle', 'wetterstation', 'himmelsdeck'];

export type MegaprojectId =
  | 'mp_altfeuer' | 'mp_molenfeuer' | 'mp_sternwarte' | 'mp_schleife' | 'mp_wabenkern' | 'mp_halle' | 'mp_anker'   // chapters 1..7
  | 'w_lichtdom' | 'w_weltenuhr' | 'w_himmelsgarten' | 'w_bibliothek' | 'w_tiefenspeicher' | 'w_fernfeuer';       // Wunder (endless)
export const MEGAPROJECT_IDS: readonly MegaprojectId[] = ['mp_altfeuer', 'mp_molenfeuer', 'mp_sternwarte', 'mp_schleife', 'mp_wabenkern', 'mp_halle', 'mp_anker', 'w_lichtdom', 'w_weltenuhr', 'w_himmelsgarten', 'w_bibliothek', 'w_tiefenspeicher', 'w_fernfeuer'];

export type SpecialistId = 'ilka' | 'yaro' | 'nuri' | 'sunniva' | 'tome' | 'jorinde' | 'odile' | 'wenzel';
export type SkillId = 'technik' | 'spuersinn' | 'wissen' | 'zuspruch' | 'ausdauer';
export type ResearchBranch = 'licht' | 'energie' | 'leben' | 'handwerk' | 'erkundung' | 'erinnerung';
export type EndingId = 'morgen' | 'abend' | 'zwielicht' | 'waechter';
export type DifficultyId = 'gelassen' | 'standard' | 'fordernd';
export type DayPhase = 'tag' | 'daemmerung' | 'nacht' | 'morgengrauen';
export type AuraKind = 'gruen' | 'kultur' | 'rauch';
export type DepositKind = 'schrotthalde' | 'waermeschacht' | 'alte_zisterne' | 'fruchthof';
export type FeatureId =
  | 'expeditions' | 'research' | 'specialists' | 'funken' | 'nightModes' | 'forecast' | 'trade' | 'edicts' | 'flood'
  | 'pressureOverlay' | 'sealing' | 'bedding' | 'stimmung' | 'weather' | 'nightTalks' | 'gradients' | 'accentColors' | 'praegung'
  | 'preserve' | 'bulkTools' | 'rings' | 'wunder' | 'legacy' | 'photo' | 'stars';
export type WeatherId = 'klar' | 'wechselhaft' | 'sturm';
export type PoolKind = 'lichtsucher' | 'gefundene' | 'heimkehrer' | 'stille' | 'glutleute';
export type ExpPolicy = 'selbst' | 'vorsichtig' | 'ausgewogen' | 'riskant';

// Open-ended id spaces are validated by content tests, not by the type system:
export type ResearchId = string;     // 'li1'..'li8', 'en1'..'en9', 'le1'..'le12', 'ha1'..'ha11', 'ex1'..'ex6', 'er1'..'er7', 'vf_<line>'
export type EdictId = string;        // 'lange_schichten', ...
export type PraegungId = string;     // '<district>_<name>'
export type NodeId = string;         // 'n1_apotheke', ... ; procedural: 'r<ring>_<index>'
export type EventId = string;        // 'ev01', ... ; procedural templates: 'pt_<name>'
export type EchoId = string;         // 'A1'..'F5', 'P-I1'.. ; see GAME_DESIGN. Echo ids are the one exception to the snake_case rule (2.2)
export type DialogueId = string;

// Ids that BOTH content modules (and sim systems) reference are closed unions, so a typo is a compile error:
export type BlueprintId =
  | 'bp_relais' | 'bp_lichtbogen' | 'bp_windfang' | 'bp_gezeiten' | 'bp_geothermie' | 'bp_kernzuendung'
  | 'bp_arzttasche' | 'bp_algenkultur' | 'bp_dachgaerten' | 'bp_glasguss' | 'bp_legierung' | 'bp_optik' | 'bp_kernfertigung'
  | 'bp_hausboot' | 'bp_labor' | 'bp_zehrlampe' | 'bp_zier_1' | 'bp_zier_2' | 'bp_zier_3' | 'bp_zier_4';
export const BLUEPRINT_IDS: readonly BlueprintId[] = ['bp_relais', 'bp_lichtbogen', 'bp_windfang', 'bp_gezeiten', 'bp_geothermie', 'bp_kernzuendung', 'bp_arzttasche', 'bp_algenkultur', 'bp_dachgaerten', 'bp_glasguss', 'bp_legierung', 'bp_optik', 'bp_kernfertigung', 'bp_hausboot', 'bp_labor', 'bp_zehrlampe', 'bp_zier_1', 'bp_zier_2', 'bp_zier_3', 'bp_zier_4'];
export type PoolId =
  | 'pool_k0_lichtsucher' | 'pool_k1_lichtsucher' | 'pool_k1_gefundene' | 'pool_k2_heimkehrer' | 'pool_k2_gefundene'
  | 'pool_k3_lichtsucher' | 'pool_k3_gefundene' | 'pool_k4_glutleute' | 'pool_k4_gefundene' | 'pool_k5_stille' | 'pool_k5_gefundene'
  | 'pool_k6_heimkehrer' | 'pool_k7_heimkehrer' | 'pool_ring' | 'pool_wunder';   // pool_ring / pool_wunder are topped up by `pool` effects with `add`
export const POOL_IDS: readonly PoolId[] = ['pool_k0_lichtsucher', 'pool_k1_lichtsucher', 'pool_k1_gefundene', 'pool_k2_heimkehrer', 'pool_k2_gefundene', 'pool_k3_lichtsucher', 'pool_k3_gefundene', 'pool_k4_glutleute', 'pool_k4_gefundene', 'pool_k5_stille', 'pool_k5_gefundene', 'pool_k6_heimkehrer', 'pool_k7_heimkehrer', 'pool_ring', 'pool_wunder'];
/** Flags that more than one module reads or writes. Any other flag id must be private to one content file. Patterns: 'faehrte_<SpecialistId>', 'ui_<UiNoteId>'. */
export type SharedFlag =
  | 'kandela_bindung' | 'nachtgespraeche' | 'these_gefunden' | 'und_du' | 'versammlung_offen' | 'dunkelstunde_gehalten'
  | 'zehr_gebaut' | 'zehrlicht_bekannt' | 'zehr_gekauft' | 'schemen_gesehen' | 'schemen_gegruesst'
  | 'zettel_gehaengt' | 'zettel_verheizt' | 'hat_post' | 'glut_respekt' | 'fuchs' | 'nocturne' | 'nocturne_klang';
export const SHARED_FLAGS: readonly SharedFlag[] = ['kandela_bindung', 'nachtgespraeche', 'these_gefunden', 'und_du', 'versammlung_offen', 'dunkelstunde_gehalten', 'zehr_gebaut', 'zehrlicht_bekannt', 'zehr_gekauft', 'schemen_gesehen', 'schemen_gegruesst', 'zettel_gehaengt', 'zettel_verheizt', 'hat_post', 'glut_respekt', 'fuchs', 'nocturne', 'nocturne_klang'];
export type UiNoteId = 'camera_moved' | 'overlay_opened' | 'photo_taken' | 'placement_moved' | 'accent_chosen' | 'city_named';   // onboarding facts the UI reports (command 'ui/note')

// UI ids live in core so that content (tutorial anchors, gate focus) and the UI agree; ui/kit/api.ts re-exports them.
export type UiScreenId =
  // owned by ui-hud-build
  | 'hud' | 'build' | 'inspector' | 'placement' | 'goals' | 'resource' | 'storage' | 'energy' | 'megaproject' | 'district' | 'dialogue' | 'buildqueue'
  // owned by ui-screens
  | 'title' | 'newgame' | 'expeditions' | 'team' | 'event' | 'report' | 'research' | 'wachbuch' | 'echo' | 'specialists' | 'stadt' | 'trade'
  | 'settings' | 'chapter' | 'offline' | 'assembly' | 'ending' | 'legacy' | 'photo' | 'credits';
export type UiAnchorId = string;     // 'nav.build', 'nav.expeditions', 'hud.res.schrott', 'build.card.<buildingId>', 'placement.confirm', 'hud.goals', 'inspector.upgrade', … (data-anchor attribute)
export type FocusTarget =
  | { k: 'screen'; id: UiScreenId } | { k: 'building'; id: BuildingId } | { k: 'megaproject'; id: MegaprojectId }
  | { k: 'node'; id: NodeId } | { k: 'district'; id: DistrictId } | { k: 'research'; id: ResearchId } | { k: 'cell'; x: number; y: number };
export type AchievementId = string;
export type FundstueckId = string;
export type Tick = number;

// Value lists of the closed unions above (same order), for iteration and tests.
export const BUILD_CATEGORIES: readonly BuildCategory[] = ['licht', 'energie', 'versorgung', 'wohnen', 'produktion', 'logistik', 'wissen', 'erkundung', 'gemeinschaft', 'dekor'];
export const SPECIALIST_IDS: readonly SpecialistId[] = ['ilka', 'yaro', 'nuri', 'sunniva', 'tome', 'jorinde', 'odile', 'wenzel'];
export const SKILL_IDS: readonly SkillId[] = ['technik', 'spuersinn', 'wissen', 'zuspruch', 'ausdauer'];
export const RESEARCH_BRANCHES: readonly ResearchBranch[] = ['licht', 'energie', 'leben', 'handwerk', 'erkundung', 'erinnerung'];
export const ENDING_IDS: readonly EndingId[] = ['morgen', 'abend', 'zwielicht', 'waechter'];
export const DIFFICULTY_IDS: readonly DifficultyId[] = ['gelassen', 'standard', 'fordernd'];
export const DAY_PHASES: readonly DayPhase[] = ['tag', 'daemmerung', 'nacht', 'morgengrauen'];
export const AURA_KINDS: readonly AuraKind[] = ['gruen', 'kultur', 'rauch'];
export const DEPOSIT_KINDS: readonly DepositKind[] = ['schrotthalde', 'waermeschacht', 'alte_zisterne', 'fruchthof'];
export const FEATURE_IDS: readonly FeatureId[] = ['expeditions', 'research', 'specialists', 'funken', 'nightModes', 'forecast', 'trade', 'edicts', 'flood', 'pressureOverlay', 'sealing', 'bedding', 'stimmung', 'weather', 'nightTalks', 'gradients', 'accentColors', 'praegung', 'preserve', 'bulkTools', 'rings', 'wunder', 'legacy', 'photo', 'stars'];
export const WEATHER_IDS: readonly WeatherId[] = ['klar', 'wechselhaft', 'sturm'];
export const POOL_KINDS: readonly PoolKind[] = ['lichtsucher', 'gefundene', 'heimkehrer', 'stille', 'glutleute'];
export const EXP_POLICIES: readonly ExpPolicy[] = ['selbst', 'vorsichtig', 'ausgewogen', 'riskant'];
export const UI_NOTE_IDS: readonly UiNoteId[] = ['camera_moved', 'overlay_opened', 'photo_taken', 'placement_moved', 'accent_chosen', 'city_named'];
export const UI_SCREEN_IDS: readonly UiScreenId[] = ['hud', 'build', 'inspector', 'placement', 'goals', 'resource', 'storage', 'energy', 'megaproject', 'district', 'dialogue', 'buildqueue', 'title', 'newgame', 'expeditions', 'team', 'event', 'report', 'research', 'wachbuch', 'echo', 'specialists', 'stadt', 'trade', 'settings', 'chapter', 'offline', 'assembly', 'ending', 'legacy', 'photo', 'credits'];
