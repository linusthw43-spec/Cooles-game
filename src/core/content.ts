// Content schemas (ARCHITECTURE 5). Frozen contract.
import type { AchievementId, AuraKind, BlueprintId, BuildCategory, BuildingId, DayPhase, DepositKind, DialogueId, DifficultyId, DistrictId, EchoId, EdictId, EndingId, EventId, FocusTarget, FundstueckId, GoodId, LandmarkId, MegaprojectId, NodeId, PoolId, PoolKind, PraegungId, ResearchBranch, ResearchId, ResourceId, SkillId, SpecialistId, UiAnchorId, WeatherId } from './ids';
import type { Bundle, Cell, CellRect, CodexCategory, Effect, Requirement } from './types';
import type { Modifier } from './stats';
import type { StringTable } from './strings';
export interface ContentDB extends CityContent, StoryContent { strings: StringTable }

export interface CityContent {
  balance: BalanceDef;
  resources: Record<ResourceId, ResourceDef>;
  buildings: Record<BuildingId, BuildingDef>;
  districts: Record<DistrictId, DistrictDef>;
  landmarks: Record<LandmarkId, LandmarkDef>;
  megaprojects: Record<MegaprojectId, MegaprojectDef>;
  research: ResearchDef[];
  edicts: EdictDef[];
  praegungen: PraegungDef[];
  verbuende: VerbundDef[];             // landmark purpose combinations (GAME_DESIGN 9.2)
  ranks: RankRewardDef[];              // index = rank
  achievements: AchievementDef[];
  difficulties: Record<DifficultyId, { mods: Modifier[] }>;
  accents: AccentDef[];                // player light colours; index is stored in saves
  ruinArchetypes: RuinArchetypeDef[];
}

export interface StoryContent {
  chapters: ChapterDef[];              // index = chapter 0..7
  dialogues: DialogueDef[];
  echos: EchoDef[];
  specialists: Record<SpecialistId, SpecialistDef>;
  nodes: ExpeditionNodeDef[];          // authored expedition map
  events: ExpeditionEventDef[];        // authored events and procedural templates
  proc: ProcTables;                    // grammar tables for endless expeditions and Alltags-Echos
  pools: Record<PoolId, PoolDef>;
  endings: Record<EndingId, EndingDef>;
  legacyPerks: LegacyPerkDef[];
  eide: EidDef[];
  tutorial: TutorialStepDef[];
  nightTalks: { authored: DialogueId[]; askAt: { bindung: number; splitter: number; dialogue: DialogueId } };   // Nachtgespräche; askAt = »Und was willst du?«
  nachleuchten: { pctByChapter: readonly number[]; zehrLossPerLampHour: number; maxZehrLoss: number };   // Nachleuchten-Anzeige (12.4): an authored step per chapter, never a timer
  assemblyMood: Record<PoolKind, Partial<Record<EndingId, number>>>;   // how strongly each population group leans towards each seat at the Versammlung (12.4)
  fundstuecke: FundstueckDef[];
  codex: Record<CodexCategory, string[]>;   // all collectible ids per category
  ambient: { geruechte: { chapter: number; keys: string[] }[]; ruinNotes: number; names: string[] };
}

export interface ResourceDef { id: ResourceId; tier: number; storable: boolean }   // icon id by convention: 'res.<id>'

export interface LightSpec { core: number; bright: number; dim: number; draw: number; slotBoost?: number }   // radii in cells (0 = none); draw in E; slotBoost (Lichtdeck): added to the light sum on the wabenslot sites sharing an edge with its own slot
export type GenKind = 'firm' | 'solar' | 'wind' | 'tide';

export interface BuildingLevelDef {
  cost: Bundle;                        // cost to reach this level from the previous one (level 1 = build cost)
  buildSeconds: number;
  workers: number;
  energy: number;                      // non-light E draw
  produces?: Bundle;
  consumes?: Bundle;
  generates?: { e: number; kind: GenKind; fuel?: Bundle; onDemand?: boolean };   // fuel per minute; onDemand = only when battery < 30 %
  battery?: number;                    // Ld capacity
  light?: LightSpec;
  housing?: { capacity: number; comfort: number };
  storage?: Bundle;                    // added cap per resource
  aura?: { kind: AuraKind; strength: number; radius: number }[];
  service?: { kind: 'kantine' | 'klinik' | 'schule'; capacity: number };
  lightPref?: readonly [number, number, number, number];   // efficiency at light level 0..3; default balance.lightEfficiency
  mods?: Modifier[];                   // global modifiers while at least one building of this type is active; counted ONCE per type (highest active level wins)
  modsEach?: Modifier[];               // global modifiers counted once per ADDITIONAL active building of this type (2nd, 3rd, …), at most `maxStack` times
  maxStack?: number;                   // default 0 (no stacking). Example funkturm: mods +25 %, modsEach +10 %, maxStack 3 → at most +55 %
  teamSlots?: number;                  // kundschafterposten
  gearTier?: number;
  leuchtkraft?: number;                // decorative score
}

export interface BuildingDef {
  id: BuildingId;
  category: BuildCategory;
  size: readonly [number, number];
  placement: 'lot' | 'water' | 'coast' | 'deposit' | 'slot' | 'fixed';
  // lot: terrain lot/plaza · water: all cells water · coast: lot cells, at least one 4-neighbour is water
  // deposit: lot cells adjacent to a deposit of `depositKind` · slot: must exactly cover a free 'wabenslot' site · fixed: never placed by the player
  depositKind?: DepositKind;
  districts?: DistrictId[];            // allowed districts (default: all)
  forbiddenDistricts?: DistrictId[];
  maxCount?: number;                   // at most this many (schwellenhaus 1, garten_der_namen 1, …); reason 'limit'
  startUnlocked?: boolean;             // otherwise unlocked by an 'unlockBuilding' effect or by `unlockWhen`
  unlockWhen?: Requirement;            // kernel checks once per second and unlocks the building when it holds (e.g. archiv: { k: 'echos', min: 1 })
  restyle?: boolean;                   // default true for placement 'lot' | 'water' | 'coast' | 'deposit': the district's Prägung / Bezirksgewand changes its Baustil
  levels: BuildingLevelDef[];          // 1..3 entries (wunder: 5, leuchtfeuer: 5)
  convertTo?: BuildingId;              // in-place type change (lichtmast -> lichtrelais, notquartier -> wohnmodul); same size
  jobClass: 'versorgung' | 'produktion' | 'dienste' | 'none';    // workforce priority class
  variants?: number;                   // cosmetic variants selectable by the player (dekor). musterlampe: selectable = min(variants, 1 + stat 'landmarksRestored'); bp_zier_<n> unlocks one more variant of its decoration
  visual: { family: VisualFamily; height: readonly number[] };   // world-unit height per level (picking, shadows)
}
export type VisualFamily = 'light' | 'energy' | 'habitat' | 'industry' | 'science' | 'civic' | 'green' | 'transit' | 'harbour' | 'deco' | 'mega';

export interface DistrictDef {
  id: DistrictId;
  chapter: number;                     // chapter in which it opens
  rect: CellRect;                      // macro layout on the 128 x 128 map (authored)
  altfeuer: { nr: number; site: Cell };   // 3x3 site min corner; laternenviertel's is the Leuchtfeuer
  pBase: number;                       // base Dämmerdruck
  solarFactor: number;                 // 0 in sohle
  phiOverride?: number;                // sohle: permanent 1.25
  windFactor: number;
  floodFactor: number;                 // flood frequency multiplier while this district is open
  elevation: number;                   // VISUAL HINT ONLY, in half-units (-3 sohle .. +2 athenaeum): ground tint, fog depth and the kind of border mesh. The map itself is flat
  minBuildable: number;                // share of cells that must be buildable once all removable ruins are gone (0.45; lichthof 0.25)
  ruinsProtected?: boolean;            // lichthof: ordinary ruins can only be preserved, never salvaged
  weather?: { kinds: { id: WeatherId; weight: number; solar: number; wind: number; pressure: number }[] };   // anker: per game-day, applies to generators and pressure in this district
  waterRows?: number;                  // glashafen: rows of water at the southern edge of the rect
  mods: Modifier[];                    // district rule twist as modifiers (scope district)
  megaproject: MegaprojectId;
  landmarks: readonly [LandmarkId, LandmarkId, LandmarkId];
  ruinWeights: Record<string, number>; // archetype id -> weight
  counts: { rubble: number; ruins: number; schrotthalden: number; quellen: number; echoSites: number; special: Partial<Record<DepositKind, number>> };
  palette: { accent: number; ground: number; ruin: number };     // 0xRRGGBB hints for render
}

export interface LandmarkDef {
  id: LandmarkId; district: DistrictId; size: readonly [number, number]; height: number;
  stages: readonly [StageDef, StageDef, StageDef];                // restoration stages
  purposes: { a: PurposeDef; b: PurposeDef };   // landmarks are never salvaged; the decision is the purpose (render shows a different final stage per purpose)
  leuchtkraft: number;
}
export interface StageDef { cost: Bundle; seconds: number }
export interface PurposeDef { mods: Modifier[]; aura?: { kind: AuraKind; strength: number; radius: number }; effects?: Effect[] }
export interface VerbundDef { id: string; parts: { landmark: LandmarkId; purpose: 'a' | 'b' }[]; mods: Modifier[] }   // active while every part is restored with that purpose

export interface MegaprojectDef {
  id: MegaprojectId; kind: 'chapter' | 'wunder';
  district: DistrictId; chapter: number;
  size: readonly [number, number]; height: number;                // site footprint (worldgen reserves it)
  requires?: Requirement;              // when deliveries may start
  stages: { cost: Bundle; requires?: Requirement; focus?: FocusTarget; effects: Effect[]; mods?: Modifier[] }[];
  // mods accumulate per completed stage. `requires` is the stage's *Tat* (deed): the stage completes when the delivery is complete AND the deed holds,
  // in either order; label key 'mega.<id>.deed.<n>'. No stage of any megaproject costs datenkerne (content test).
}

export interface ResearchDef {
  id: ResearchId; branch: ResearchBranch; tier: number;           // tier 1..7 = chapter
  cost: number;                        // Wissen
  datenkerne?: number;
  requires?: ResearchId[];
  blueprint?: BlueprintId;             // hidden ("???") until found
  gate?: Requirement;                  // e.g. { k: 'splitter', min: n } for the erinnerung branch
  story?: boolean;                     // Pflichtknoten: needed by a chapter gate or megaproject stage; its datenkerne are reserved (12.3)
  effects: Effect[]; mods: Modifier[];
  pos: readonly [number, number];      // layout on the research screen (column = tier, row within branch)
  repeatable?: { costMul: number; dkEvery: number };              // Verfeinerungen: cost × costMul^n
}

export interface EdictDef { id: EdictId; kind: 'erlass' | 'brauch'; requires?: Requirement; mods: Modifier[]; look: EdictLook; special?: 'dunkelstunde' | 'laternenlauf' }   // special: rules that are not modifiers (12.1 pickups, 12.2 Dunkelstunde)
/** How an active edict shows in the city; closed union, one per edict, owners in 14.6. */
export type EdictLook = 'werkslicht' | 'girlanden' | 'halbflamme' | 'torfeuer' | 'ausgabe' | 'wimpel' | 'zyanlicht' | 'fackelspalier' | 'pflanzkuebel' | 'gedaempft' | 'fensterfest' | 'laternenlauf' | 'dunkelstunde' | 'konzert';
export interface PraegungDef { id: PraegungId; district: DistrictId; mods: Modifier[]; style: 1 | 2 | 3 }   // style = Baustil index used by render-buildings for all `restyle` buildings of the district (0 = no Prägung, 4 = Bezirksgewand of the Wunder)
export interface RankRewardDef { effects: Effect[]; mods?: Modifier[] }
export interface AchievementDef { id: AchievementId; group: 'baumeister' | 'lichtwart' | 'entdecker' | 'chronist' | 'gemeinschaft'; req: Requirement; reward?: Effect[] }
export interface AccentDef { id: string; color: number }
export interface RuinArchetypeDef { id: string; sizes: readonly (readonly [number, number])[]; height: readonly [number, number]; salvage: Bundle; seconds: number; preserveAura: 'kultur' | 'gruen' }

export type FunkenGainId =
  | 'reveal10' | 'rubble2' | 'buildingHeld' | 'upgradeHeld' | 'ruin' | 'landmarkStage' | 'event' | 'expeditionBase' | 'expeditionPerTier'
  | 'research' | 'echo' | 'saumlicht' | 'milestone' | 'heldNight';   // values in GAME_DESIGN 4.4

export interface BalanceDef {
  lightEfficiency: readonly [number, number, number, number];     // by light level: 0, 0.7, 1.0, 1.15
  phi: Record<DayPhase, number>;       // light draw factor: tag 1, daemmerung 1.25, nacht 1.5, morgengrauen 1.25
  softNights: number; softNightPhi: number;                        // first 3 nights 1.25
  solarByPhase: Record<DayPhase, number>;                          // 1, 0.5, 0, 0.5
  windByPhase: Record<DayPhase, number>;                           // 0.8, 1.2, 1.3, 1.2
  tideMin: number; tideMax: number;                                // 0.4, 1.6 (two tides per day)
  pressureSpan: readonly [number, number];                         // P = pBase × (1.25 − 0.5 × litShare)
  floodPressure: number;               // 4/3
  floodIntervalDays: readonly [number, number];                    // 5..8
  dimFactor: number;                   // Gedimmt draws 0.4
  batteryEfficiency: number;           // 0.9
  consumption: { nahrung: number; wasser: number; energy: number };   // per resident-minute: 0.15, 0.10, 0.03
  workforceShare: number;              // 0.5
  zuversicht: { base: number; speedPerMin: number; prodBase: number; prodPerPoint: number; zuzugLo: number; zuzugSpan: number; [k: string]: number };
  zuzugSecondsPerResident: number;     // 30
  buildSecondsByArea: { maxArea: number; seconds: number }[];
  levelGates: { level2: ResearchId; level3: ResearchId };
  refund: { fullSeconds: number; partial: number };                // 60 s, 0.75
  crewsBase: number;                   // 2
  buildQueueMax: number;               // 12 (Bauliste)
  helperSecondsPerRubble: number;      // 20
  preserve: { costShare: number; seconds: readonly [number, number]; lkPerCell: number; auraRadius: number; einzug: { costMul: number; timeMul: number } };   // 0.4 of the salvage value in bauteile; 90..240 s; 8; 2; 0.7 / 0.5
  funken: {
    cap: number; nightMul: number; holdSeconds: number;             // 40, 1.25, 60
    gains: Record<FunkenGainId, number>;                             // the ONLY source of Funken (12.3)
    rushSecondsPerFunke: number;                                     // 10
    schub: { base: number; perBuilding: number; maxCost: number; seconds: number; mul: number; max: number };   // 6 + 1 per building, max 20; 180 s; ×2; 2 at once
    eilmarsch: { cost: number; pct: number }; zweiterBlick: number;  // 10; 6
    geistesblitz: { cost: number; minutes: number; minPerChapter: number };   // 8, 3, 10
    lichtpuls: { cost: number; seconds: number; radius: number; pressureMul: number; saum: readonly [number, number] };   // 15, 45, +1, 0.75, 1..2 Saumlichter
  };
  trade: { ratio: number; minRatio: number; volumeShare: number; offerRatio: number; minOfferRatio: number; offers: number };   // minRatio 1.25, minOfferRatio 1.1 are hard floors
  offline: { rate: number; hours: number; minBatteryShare: number };   // 0.0625, 8, 0.4
  rank: { lkPerRankSq: number; flatFrom: number; flatStep: number; max: number; lk: Record<string, number> };   // LK >= 28 × r² up to rank 30, then +1 500 per rank up to 50
  research: { queue: number; echoWissen: readonly number[]; alltagShare: number; notesShare: number; ruinSalvage: number; ruinPreserve: number; landmarkStage: number };
  // queue 5; echoWissen by chapter 0..7 = 15,15,40,90,160,250,350,450; 0.2; 0.18 of bulk-loot SE; 3 / 6 / 12 × district chapter
  wunder: { partShare: number; partMaxShare: number; partChance: number };   // 0.05, 0.3, 0.25
  heimkehrer: { ringBase: number; ringStep: number; ringMax: number };       // 60, 10, 150
  kerze: { lightDraw: number; saumMul: number; alltagChance: number; zuversicht: number };   // Kerzenhöhe: -0.25, 2, 0.6, +2
  catchUpFactor: number;               // 1.5 × chapterTargetMinutes -> Aufholhilfe is offered
  expedition: {
    checkBase: { leicht: number; mittel: number; schwer: number };   // 70, 50, 30
    perSkill: number; perLeaderLevel: number; perGear: number; perExtraCrew: number; maxExtraCrew: number;
    supply: Record<'knapp' | 'normal' | 'reichlich', { cost: number; check: number; licht: number; proviant: number }>;
    tierPenalty: number; pechschutz: number; clamp: readonly [number, number];
    scouts: number; crewShareMax: number; recallRefund: number;     // 2 fixed scouts per team; extra crew ≤ 20 % of the workforce over all teams (min 1); 0.5
    notesSe: number;                                                 // 4 SE per Wissen for Expeditionsnotizen
    supplyPerMemberMin: { nahrung: number; wasser: number }; supplyMinutesCap: number; lichtCostSchrott: number;
    failRastPct: number; streifzugLoot: number; tierLoot: readonly number[];
    xp: { base: number; perTier: number; perCheck: number; leadPerMin: number; curve: readonly [number, number] };
    injuryMinPerTier: number; ring: { lootMul: number; durMul: number; supplyMul: number; nodes: number };
  };
  quelle: { sealDays: number; bedDays: number; decay: number; radius: readonly [number, number]; guardRadius: number; reward: Effect[]; bedReward: Effect[]; schlafstattZ: number; schlafstattZMax: number };   // 1, 1, 0.25, [3,5], 5
  saumlicht: { perPhase: readonly [number, number]; echoChance: number; cap: number; treibgutCap: number; autoShare: number };   // pickups never expire; cap 6 each; Laternenlauf auto-collects at 0.5
  softlock: { schrottBelow: number; schrottPerMin: number };
  baseMods: Modifier[];                // always-on rules expressed as modifiers (e.g. kondensator +25 % at night, ×2 during a flood)
  depositBonus: Record<DepositKind, { buildings: BuildingId[]; mul: number }>;   // adjacency to a deposit: schrotthalde uses the deposit's richness instead of `mul`
  adjacency: { buildings: BuildingId[]; neighbours: BuildingId[]; mulPer: number; max: number; district?: DistrictId }[];   // e.g. Labor next to Labor/Archiv/Schule
  se: Record<GoodId | 'wissen', number>;                           // Schrott-Äquivalent, balancing and trade only
  chapterTargetMinutes: readonly number[];                         // reference active time per chapter (balance bot)
}

export interface ChapterDef {
  chapter: number;                     // 0..7
  district: DistrictId | null;
  gates: { id: string; req: Requirement; focus?: FocusTarget }[];   // all true => chapter complete; label key 'chapter.<n>.gate.<id>'
  onStart: Effect[]; onComplete: Effect[];
}
// FocusTarget, UiScreenId, UiAnchorId: core/ids.ts (section 4.2)

export type SpeakerId = 'ki' | 'erzaehler' | SpecialistId | 'bewohner' | 'elin';
export interface DialogueDef {
  id: DialogueId; speaker: SpeakerId;
  lines: number;                       // text keys 'dlg.<id>.<i>' for i in 1..lines
  trigger?: Requirement;               // fired once when true (checked every second); otherwise fired by an effect
  chapter?: number;                    // only eligible in this chapter or later
  priority?: number;                   // higher shows first; default 0
  modal?: boolean;                     // true: full dialogue overlay; false: HUD bubble
  choices?: { id: string; effects: Effect[]; requires?: Requirement }[];   // label key 'dlg.<id>.choice.<choiceId>'
  onShown?: Effect[];
}

export interface EchoDef {
  id: EchoId; thread: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'P';
  chapter: number; carrier: 'lichtecho' | 'schrift' | 'aufzeichnung' | 'splitter';
  wissen: number;                      // lump of Wissen on first read
  specialist?: SpecialistId;           // personal echos
  citySite?: DistrictId | 'start';     // if set: placed as a pickup in a ruin of that district by worldgen; 'start' = in the ruin the first Lichtmast of the prologue reveals (B3)
}                                      // text keys 'echo.<id>.title' | '.place' | '.body'

export interface SpecialistDef {
  id: SpecialistId; chapter: number;
  skills: Record<SkillId, number>;     // 0..5
  lead: { categories?: BuildCategory[]; buildings?: BuildingId[]; mods: Modifier[] };   // applied with scope instance; scaled +3 %/level
  onLeuchtfeuer?: Modifier[];          // ilka: global effect when leading the Leuchtfeuer
  passive?: Modifier[];                // active while in the city (not on expedition)
  expeditionTalent: 'schluesselbund' | 'pfiff' | 'kurs_halten' | 'belesen' | 'zaeh' | 'heilkunde' | 'erinnerung' | 'praezision';
  faehrte: { steps: readonly [Requirement, Requirement, Requirement]; rewards: readonly [Effect[], Effect[], Effect[]] };
  stance: { default: EndingId; afterFaehrte: EndingId };          // lines 'assembly.<id>.<stance>.<1|2>'
}

export type NodeKind = 'ruinenfeld' | 'depot' | 'signal' | 'archiv' | 'werk' | 'daemmerknoten' | 'tor' | 'kurios' | 'splitter';
export interface ExpeditionNodeDef {
  id: NodeId; chapter: number; tier: number;                       // tier 1..7 (+ ring)
  sector: DistrictId | 'umland';
  kind: NodeKind;
  pos: readonly [number, number];      // 0..1000 map coordinates for the expedition screen
  links: NodeId[];                     // a node is 'available' when any linked node is cleared (or it has no links) and `requires` holds
  requires?: Requirement;
  critical: boolean;                   // on the main path (marked * in GAME_DESIGN 12.5). Content tests: durationMin ≤ the tier cap, no blueprint/specialist/Splitter/gate on a non-critical node
  durationMin: number;                 // round trip, real minutes
  crew: readonly [number, number];     // min, max EXTRA crew from the workforce (the two fixed scouts and the leader are not counted); usually [0, 4]
  free?: boolean;                      // no supplies charged (n1_apotheke in the prologue)
  events: EventId[];                   // 1..3, decided in order (by radio after arrival or at the debrief, 12.4)
  loot: Bundle;                        // first-clear bulk loot at reward factor 1.0
  rewards: Effect[];                   // guaranteed first-clear rewards: ALWAYS granted on claim, whatever was chosen or rolled
  streifzug?: { durationMin: number };                             // repeatable foray after clearing
  proc?: { nameSeed: number };         // procedural nodes carry their generated name seed
}

export type Difficulty = 'leicht' | 'mittel' | 'schwer';
export interface ExpeditionEventDef {
  id: EventId;
  kind: 'authored' | 'template';       // templates are used by the ring generator
  illustration: IllustrationId;
  tags?: string[];                     // for template cooldowns
  manual?: boolean;                    // personal event: never auto-resolved by a policy, always waits for the player (radio or debrief)
  needsDaemmer?: boolean;              // not used once an ending removed the Dämmer
  auto?: Record<'vorsichtig' | 'ausgewogen' | 'riskant', string>;   // option id each policy picks; required unless `manual` (content test); falls back to the free option if unaffordable
  options: EventOptionDef[];           // 2..4; at least one option has no cost, no check and no requirement (content test)
}
export interface EventOptionDef {
  id: string;                          // 'a' | 'b' | 'c' | 'd'
  requires?: Requirement;              // e.g. { k: 'specialist', id: 'yaro', inTeam: true }; hidden if not met and `hideIfLocked`
  hideIfLocked?: boolean;
  cost?: { licht?: number; proviant?: number };                    // option disabled if the pool is too small
  check?: { skill: SkillId; difficulty: Difficulty };
  ok: Effect[];                        // applied on success or when there is no check
  fail?: Effect[];                     // applied on failed check (default: rast failRastPct)
  rolled?: { weight: number; effects: Effect[]; key: string }[];   // alternative to ok: weighted outcome (text key suffix `key`)
  then?: EventId;                      // follow-up event (e.g. "who looks first?")
}
// text keys: 'ev.<id>.title' | '.intro' | '.<opt>.label' | '.<opt>.ok' | '.<opt>.fail' | '.<opt>.<rolledKey>'
// Ending-specific wording: if the key '<key>@<endingId>' exists it replaces '<key>' after that ending (templates only; content test: every template has '@morgen' and '@abend' intros)
export type IllustrationId = 'strasse' | 'innenraum' | 'hafen' | 'tiefe' | 'garten' | 'halle' | 'himmel' | 'schemen' | 'begegnung' | 'maschine';

export interface ProcTables {
  ortstypen: { key: string; sectors: (DistrictId | 'umland')[]; artikel: 'der' | 'die' | 'das' }[];
  adjektive: string[]; zustaende: string[]; begegnungen: string[]; komplikationen: string[];   // string keys under 'proc.*'
  templates: EventId[];                // ids of ExpeditionEventDef with kind 'template' usable while the Dämmer exists
  templatesByEnding: Partial<Record<EndingId, EventId[]>>;   // additional templates after an ending (abend: pt_altdunkel, pt_nachleuchten; morgen: pt_fensterbitte, pt_bleibende)
  ringEvents: Partial<Record<MegaprojectId, EventId[]>>;       // event family unlocked by stage 4 of a Wunder
  fensterbitten: { key: string; want: { building?: BuildingId; aura?: AuraKind; accent?: number } }[];   // Morgen ending: placement wishes (12.1)
  alltag: { rollen: number; momente: number; details: number; gesten: number };               // counts; keys 'alltag.rolle.<i>' ...
  wunderOrte: EventId[];               // rare authored one-off sites
}

export interface PoolDef { id: PoolId; size: number; kind: PoolKind; needs?: { building: BuildingId; maxLight?: 1 | 2 } }   // needs: people of this pool only move into free capacity of that building type whose centre cell has at most that light level (pool_k5_stille: wabensegment at most Hell, i.e. in practice a district on Kerzenhöhe)
export interface EndingDef {
  id: EndingId; requires?: Requirement;
  effects: Effect[];                   // applied when chosen
  epilogue: {
    mods: Modifier[]; sky: 'gold' | 'stars' | 'normal'; kiVoice: boolean;
    daemmer: boolean;                  // false: no fog, no Quellen, no Schemen; `needsDaemmer` events are excluded
    darkPressure?: number;             // abend: P_d is this constant (0.75) instead of the pressure formula; unlit cells stay unexplored and unbuildable in every ending
    night: 'cycle' | 'window';         // window (morgen): no natural night; one player-scheduled Dunkelstunde of `windowSeconds` per game-day counts as 'nacht'
    windowSeconds?: number;            // 90
    saum: 'saumlicht' | 'flocke' | 'bitte';        // which pickup kind spawns at the Saum (zwielicht/waechter · abend · morgen)
    flood: 'flut' | 'sternennacht' | 'none';       // sternennacht: same schedule, no pressure, bonus modifiers with phase 'flood'
  };
}
export interface LegacyPerkDef { id: string; cost: number; mods: Modifier[]; effects: Effect[] }
export interface EidDef { id: string; pointsMul: number; mods: Modifier[] }
export interface TutorialStepDef { id: string; anchor?: UiAnchorId; cell?: 'leuchtfeuer' | 'nearestRubble' | 'nearestRuin' | 'startEcho' | 'schrotthalde'; completeWhen: Requirement; effects?: Effect[]; prompt?: 'accent' | 'name' }   // text 'tut.<id>'; UI-only steps complete on flags 'ui_<UiNoteId>'; prompt: the HUD shows the fire-colour or city-name prompt for this step (15.4)
export interface FundstueckDef { id: FundstueckId; decor: boolean }   // placeable on a fundsockel if decor
export const EDICT_LOOKS: readonly EdictLook[] = ['werkslicht', 'girlanden', 'halbflamme', 'torfeuer', 'ausgabe', 'wimpel', 'zyanlicht', 'fackelspalier', 'pflanzkuebel', 'gedaempft', 'fensterfest', 'laternenlauf', 'dunkelstunde', 'konzert'];
export const FUNKEN_GAIN_IDS: readonly FunkenGainId[] = ['reveal10', 'rubble2', 'buildingHeld', 'upgradeHeld', 'ruin', 'landmarkStage', 'event', 'expeditionBase', 'expeditionPerTier', 'research', 'echo', 'saumlicht', 'milestone', 'heldNight'];
