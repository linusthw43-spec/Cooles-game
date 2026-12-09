// Queries (ARCHITECTURE 10). Frozen contract.
import type { AchievementId, BuildingId, DistrictId, EdictId, EndingId, EventId, FocusTarget, GoodId, LandmarkId, MegaprojectId, NodeId, PraegungId, ResearchId, ResourceId, SkillId, SpecialistId, Tick, WeatherId } from './ids';
import type { Bundle, Cell, CellRect, Effect, Rot } from './types';
import type { DialogueDef, Difficulty, EidDef, ExpeditionNodeDef, IllustrationId, LegacyPerkDef, LightSpec, NodeKind, SpecialistDef, StageDef, TutorialStepDef, VerbundDef } from './content';
import type { BuildingInst, DistrictState, EchoRef, Expedition, InboxItem, Job, LandmarkState, MegaprojectState, Pickup, QuelleState, RuinState, SpecialistState, TradeOffer } from './state';
import type { BuildingStatus, FixedSite, RuinSite, SourceMode } from './derived';
import type { ReasonCode } from './commands';
import type { CommandResult } from './sim';
export interface Queries { city: CityQueries; light: LightQueries; economy: EconomyQueries; narrative: NarrativeQueries }

export interface PlacementCheck { ok: boolean; reason?: ReasonCode; rect: CellRect; cells: { x: number; y: number; ok: boolean }[] }
export interface CityQueries {
  canPlace(building: BuildingId, x: number, y: number, rot: Rot, movingId?: number): PlacementCheck;
  buildList(): { id: BuildingId; unlocked: boolean; affordable: boolean; cost: Bundle; count: number }[];   // every buildable def
  buildCost(building: BuildingId): Bundle;                          // level 1, modifiers applied
  upgradeInfo(id: number): { cost: Bundle; seconds: number; allowed: CommandResult } | null;   // null at max level
  convertInfo(id: number): { to: BuildingId; cost: Bundle; allowed: CommandResult } | null;
  refund(id: number): Bundle;
  timer(id: number): { remainingSec: number; totalSec: number; rushFunken: number } | null;
  crews(): { total: number; busy: number };
  jobs(): { job: Job; label: { k: 'building' | 'ruin' | 'landmark'; id: string }; etaSec: number }[];   // the Bauliste in order
  bulkInfo(op: 'upgrade' | 'convert', building: BuildingId, district: DistrictId): { count: number; affordable: number; cost: Bundle; costAffordable: Bundle; seconds: number; allowed: CommandResult };
  einzug(building: BuildingId): { ruin: number; rect: CellRect; rot: Rot }[];   // preserved ruins without tenant whose footprint fits this building exactly
  buildingAt(x: number, y: number): BuildingInst | null;
  ruinAt(x: number, y: number): RuinSite | null;                    // null if gone
  ruinInfo(ruin: number): { site: RuinSite; state: RuinState | null; yield: Bundle; seconds: number; preserve: { cost: Bundle; seconds: number; wissen: number; aura: 'kultur' | 'gruen' }; salvageWissen: number; canSalvage: CommandResult; noteKey: string; landmark: LandmarkId | null };
  landmarkInfo(id: LandmarkId): { state: LandmarkState; site: RuinSite; next: StageDef | null; remainingSec: number; canSwitch: boolean; visible: boolean };
  megaprojectInfo(id: MegaprojectId): { state: MegaprojectState; done: boolean; available: boolean; need: Bundle; deliverable: Bundle; deed: { key: string; done: boolean; focus?: FocusTarget } | null; parts: { have: number; usable: number; sharePerPart: number }; site: FixedSite };
  verbuende(): { def: VerbundDef; active: boolean }[];
  activeMegaproject(): MegaprojectId | null;                        // the current chapter project
  districtInfo(id: DistrictId): { state: DistrictState; litShare: number; reclaimedShare: number; praegungen: PraegungId[]; canChoosePraegung: CommandResult; ruins: { total: number; preserved: number; gone: number } };
  rubbleAt(x: number, y: number): boolean;
  pickupAt(x: number, y: number): Pickup | null;                    // within 1 cell
  freeSlots(): FixedSite[];                                         // free wabenslot sites
}

export interface LightQueries {
  levelAt(x: number, y: number): 0 | 1 | 2 | 3;
  exploredAt(x: number, y: number): boolean;
  preview(building: BuildingId, level: number, x: number, y: number, rot: Rot): { connected: boolean; newlyLit: number; newlyRevealed: number; radius: number };
  energy(): { supply: number; demand: number; lightDemand: number; buildingDemand: number; stored: number; capacity: number; net: number; shortage: boolean; nightFirm: number; nightDemand: number };
  forecast(): { ok: boolean; deficitLd: number; emptyInSec: number | null };   // for the coming (or current) night, including tomorrow's weather
  forecastWith(change: { building: BuildingId; level: number; district: DistrictId; remove?: boolean }): { ok: boolean; deficitLd: number };   // placement preview: »hält heute Nacht: ja/nein«
  source(id: number): { mode: SourceMode; depth: number; draw: number; spec: LightSpec } | null;
  pressure(district: DistrictId): number;
  quellen(): { id: string; x: number; y: number; strength: number; district: DistrictId; visible: boolean; state: QuelleState; progress: number; holding: boolean; holdsTonight: boolean; canConvert: CommandResult }[];   // progress 0..1; holding = the condition is met right now; holdsTonight = the forecast says the Rückzug will not reach its Hüterlichter
  flood(): { forecastDay: number | null; active: boolean; kind: 'flut' | 'sternennacht' };
  weather(): { district: DistrictId; today: WeatherId; forecast: WeatherId[] } | null;   // null until feature 'weather'
  stimmung(district: DistrictId): { mode: 'strahl' | 'kerze'; canChange: CommandResult };
  dunkelstunde(): { active: boolean; remainingSec: number; window: { startSec: number; lengthSec: number } | null; allowed: CommandResult };
  guarded(id: number): boolean;                                     // Hüterlicht: the source is within guardRadius of a Quelle in progress (dimmed last, exempt from night modes)
  saumCells(max: number): Cell[];                                   // sample of dark cells adjacent to light (pickups, Schemen)
}

export interface EconomyQueries {
  resource(id: ResourceId): { amount: number; cap: number; prod: number; cons: number; net: number; etaSec: number | null };   // eta to full (net > 0) or empty (net < 0)
  producers(id: ResourceId): { building: number; rate: number }[];
  building(id: number): { status: BuildingStatus; efficiency: number; factors: { light: number; workers: number; inputs: number; energy: number; mood: number; bonus: number }; produces: Bundle; consumes: Bundle; workers: { have: number; need: number }; boosted: boolean } | null;
  workforce(): { total: number; employed: number; needed: number; helpers: number };
  housing(): { capacity: number; residents: number; avgComfort: number; waiting: number };
  zuversicht(): { value: number; target: number; band: 'rueckzug' | 'normal' | 'aufbruch'; parts: { key: string; value: number }[] };   // key -> t('z.' + key)
  wissenRate(): number;
  research(id: ResearchId): { state: 'hidden' | 'locked' | 'available' | 'queued' | 'active' | 'done'; cost: number; progress: number; level: number; missing: ResearchId[]; needsBlueprint: boolean; etaSec: number | null };
  researchQueue(): { queue: ResearchId[]; max: number; suggestion: ResearchId | null };   // suggestion: cheapest available node when the queue is empty
  datenkerne(): { have: number; reserved: number; free: number };  // reserved = datenkerne of not-yet-done `story` research with tier ≤ current chapter
  wissenSources(): { key: string; perMin: number }[];              // breakdown for the research screen
  schub(building: BuildingId, district: DistrictId): { cost: number; count: number; active: boolean; allowed: CommandResult };
  geistesblitz(): { wissen: number; cost: number; allowed: CommandResult };
  pinned(): ResourceId | null;
  hudResources(): ResourceId[];                                     // at most 3: the goods the tracked goal currently needs (pinned first), unlocked resources only
  workforceImpact(extraCrew: number): { before: number; after: number; unstaffed: { building: number; lost: number }[] };   // team builder preview
  trade(): { unlocked: boolean; ratio: number; volumeLeft: number; offers: TradeOffer[] };   // ratio ≥ balance.trade.minRatio, always
  tradeQuote(give: GoodId, get: GoodId, amount: number): { receive: number; allowed: CommandResult };
  edicts(): { slots: number; active: (EdictId | null)[]; available: EdictId[]; canChange: boolean };
  rank(): { rank: number; leuchtkraft: number; next: number; parts: { key: string; value: number }[] };
  funken(): { value: number; cap: number };
  ruecklage(): { bundle: Bundle; empty: boolean };
  achievement(id: AchievementId): { done: boolean; at: Tick | null };
}

export interface EventPresentation {
  expedition: number; event: EventId; illustration: IllustrationId;
  title: string; intro: string;                                     // final German text, tokens resolved
  via: 'funk' | 'bericht';                                          // decided by radio while the team is on its way back, or at the debrief
  manual: boolean;
  options: { id: string; label: string; locked: boolean; lockKey?: string; cost: { licht?: number; proviant?: number }; check?: { skill: SkillId; difficulty: Difficulty; chance: number } }[];   // chance is ALWAYS the exact percentage
  canReroll: CommandResult;                                         // Zweiter Blick on the previous failed check
}
export interface NarrativeQueries {
  nodes(): { def: ExpeditionNodeDef; state: 'hidden' | 'visible' | 'available' | 'active' | 'cleared'; name: string }[];   // includes current ring nodes
  forecast(node: NodeId, leader: SpecialistId | null, crew: number, supply: 'knapp' | 'normal' | 'reichlich', foray?: boolean): { durationSec: number; cost: Bundle; licht: number; proviant: number; allowed: CommandResult; risk: 'niedrig' | 'mittel' | 'hoch'; preview: { kind: NodeKind; events: number; sure: Effect[] } | null };   // preview needs the node to be cleared-adjacent and research ex1
  teams(): { slots: number; used: number; resting: number; crewAvailable: number; crewCap: number; postTier: number; gearTier: number };
  expedition(id: number): { exp: Expedition; nodeName: string; progress: number; remainingSec: number; undecided: number; reportReady: boolean } | null;
  pendingEvent(id: number): EventPresentation | null;
  outcomeText(id: number, logIndex: number): { text: string; effects: Effect[] };   // result text of a resolved event option
  specialist(id: SpecialistId): { def: SpecialistDef; state: SpecialistState; joined: boolean; xpNext: number; available: boolean } ;
  chapter(): { chapter: number; gates: { id: string; done: boolean; focus?: FocusTarget }[]; complete: boolean };
  echo(index: number): { ref: EchoRef; title: string; place: string; body: string; thread: string; carrier: string };
  inbox(): { item: InboxItem; def: DialogueDef }[];
  kiName(): string;                                                 // 'Docht' until 4 Splitter, then 'Kandela'
  tokens(): Record<string, string>;                                 // {KI}, {Titel}, {Stadt}
  endings(): { id: EndingId; available: boolean; hint: string | null }[];   // the four seats at the fire; hint = one line on what is missing (final German text), null when available
  assembly(): { state: 'closed' | 'ready' | 'open'; canCall: CommandResult; speakers: { id: SpecialistId; stance: EndingId; lines: [string, string] }[]; mood: Record<EndingId, number> };
  nightTalk(): { available: boolean; bindung: number; allowed: CommandResult };
  nachleuchten(): { pct: number; zehrLoss: number } | null;         // Nachleuchten-Anzeige (from chapter 5): authored step by chapter minus the Zehrlicht loss; never a function of time
  catchUp(): { node: NodeId; good: ResourceId } | null;             // Aufholhilfe offer
  tutorial(): { step: TutorialStepDef; text: string; replay: boolean } | null;
  legacy(): { points: number; perks: { def: LegacyPerkDef; owned: boolean }[]; eide: EidDef[] };
  chronik(): { day: number; text: string }[];
}
