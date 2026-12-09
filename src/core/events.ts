// Events (ARCHITECTURE 9). Frozen contract.
import type { AchievementId, BlueprintId, BuildingId, DayPhase, DialogueId, DistrictId, EndingId, EventId, FeatureId, LandmarkId, MegaprojectId, NodeId, PoolKind, ResearchId, ResourceId, SpecialistId, WeatherId } from './ids';
import type { Bundle, Cell, CellRect, CodexCategory, Effect, MemberStatus } from './types';
import type { Job, Pickup } from './state';
import type { SourceMode } from './derived';
export type SimEvent =
  | { type: 'game/started' } | { type: 'game/loaded' }
  | { type: 'time/phase'; phase: DayPhase; day: number } | { type: 'time/day'; day: number }   // never emitted by an offline jump (the day clock stands still)
  | { type: 'time/hold'; hold: boolean } | { type: 'mods/changed' }
  | { type: 'effect'; effect: Effect; source: string }                               // routing only (7.5)
  // city
  | { type: 'building/placed'; id: number } | { type: 'building/completed'; id: number; level: number }
  | { type: 'building/upgradeStarted'; id: number } | { type: 'building/converted'; id: number; from: BuildingId }
  | { type: 'building/moved'; id: number; fromX: number; fromY: number } | { type: 'building/removed'; id: number; building: BuildingId; rect: CellRect }
  | { type: 'building/paused'; id: number; paused: boolean } | { type: 'building/styled'; id: number }
  | { type: 'rubble/cleared'; x: number; y: number; loot: Bundle; auto: boolean }   // auto: cleared by Helfer
  | { type: 'job/queued'; job: Job } | { type: 'job/started'; job: Job } | { type: 'job/cancelled'; job: Job }
  | { type: 'ruin/salvageStarted'; ruin: number } | { type: 'ruin/salvaged'; ruin: number; loot: Bundle }
  | { type: 'ruin/preserveStarted'; ruin: number } | { type: 'ruin/preserved'; ruin: number } | { type: 'ruin/released'; ruin: number } | { type: 'ruin/occupied'; ruin: number; building: number }
  | { type: 'landmark/stageStarted'; id: LandmarkId; stage: number } | { type: 'landmark/stage'; id: LandmarkId; stage: number }
  | { type: 'landmark/restored'; id: LandmarkId; purpose: 'a' | 'b' } | { type: 'landmark/switched'; id: LandmarkId } | { type: 'verbund/changed'; id: string; active: boolean }
  | { type: 'megaproject/delivered'; id: MegaprojectId; bundle: Bundle; parts: number } | { type: 'megaproject/deed'; id: MegaprojectId; stage: number } | { type: 'megaproject/stage'; id: MegaprojectId; stage: number } | { type: 'megaproject/completed'; id: MegaprojectId }
  | { type: 'wunderteil/found'; n: number }
  | { type: 'district/sighted'; id: DistrictId } | { type: 'district/opened'; id: DistrictId } | { type: 'district/altfeuer'; id: DistrictId }
  | { type: 'district/praegung'; id: DistrictId } | { type: 'style/changed' }
  | { type: 'pickup/spawned'; id: number; kind: Pickup['kind'] } | { type: 'pickup/collected'; id: number; kind: Pickup['kind']; x: number; y: number; auto: boolean }
  // light
  | { type: 'light/changed'; rect: CellRect; newlyLit: number; newlyRevealed: number; from?: Cell }   // from = source that caused it (reveal wave origin)
  | { type: 'light/source'; id: number; mode: SourceMode }
  | { type: 'light/shortage'; active: boolean } | { type: 'light/forecast'; ok: boolean; deficitLd: number }   // at every dusk
  | { type: 'light/pulse'; district: DistrictId }
  | { type: 'quelle/tended'; id: string; mode: 'lichtquell' | 'schlafstatt'; first: boolean } | { type: 'flood/forecast'; day: number } | { type: 'flood/started' } | { type: 'flood/ended'; held: boolean }
  | { type: 'light/stimmung'; district: DistrictId; mode: 'strahl' | 'kerze' } | { type: 'light/dunkelstunde'; active: boolean }
  | { type: 'weather/changed'; today: WeatherId; tomorrow: WeatherId } | { type: 'weather/stormEnded'; held: boolean }
  // economy
  | { type: 'res/shortage'; res: ResourceId; active: boolean } | { type: 'res/capReached'; res: ResourceId } | { type: 'res/overflow'; bundle: Bundle }
  | { type: 'pop/arrived'; n: number; kind: PoolKind } | { type: 'pop/mood'; band: 'rueckzug' | 'normal' | 'aufbruch' }
  | { type: 'research/started'; id: ResearchId } | { type: 'research/completed'; id: ResearchId }
  | { type: 'trade/done' } | { type: 'edict/changed'; slot: number }
  | { type: 'funken/gained'; n: number; reason: string } | { type: 'funken/spent'; n: number; on: string }
  | { type: 'rank/up'; rank: number } | { type: 'achievement/unlocked'; id: AchievementId } | { type: 'offline/collected'; bundle: Bundle }
  // narrative
  | { type: 'expedition/launched'; id: number } | { type: 'expedition/arrived'; id: number } | { type: 'expedition/eventPending'; id: number; via: 'funk' | 'bericht' }
  | { type: 'expedition/eventResolved'; id: number; event: EventId; option: string; success: boolean; key: string; auto: boolean }   // auto: decided by a Vorgabe
  | { type: 'expedition/recalled'; id: number } | { type: 'expedition/returned'; id: number; reportPending: boolean } | { type: 'expedition/claimed'; id: number; tier: number; auto: boolean }
  | { type: 'ring/cleared'; ring: number }
  | { type: 'node/revealed'; id: NodeId } | { type: 'node/cleared'; id: NodeId }
  | { type: 'specialist/joined'; id: SpecialistId } | { type: 'specialist/levelUp'; id: SpecialistId; level: number }
  | { type: 'specialist/assigned'; id: SpecialistId } | { type: 'specialist/status'; id: SpecialistId; status: MemberStatus | null } | { type: 'specialist/faehrte'; id: SpecialistId; step: number }
  | { type: 'story/dialogue'; inbox: number; dialogue: DialogueId; modal: boolean } | { type: 'story/gate'; chapter: number; gate: string }
  | { type: 'story/chapterComplete'; chapter: number } | { type: 'story/chapter'; chapter: number }
  | { type: 'story/assemblyReady' } | { type: 'story/assembly' } | { type: 'story/ending'; ending: EndingId } | { type: 'story/flag'; id: string; v: number }
  | { type: 'story/catchUp'; chapter: number; node: NodeId }
  | { type: 'echo/found'; index: number } | { type: 'echo/read'; index: number } | { type: 'splitter/recovered'; n: number }
  | { type: 'tutorial/step'; id: string | null }
  // kernel
  | { type: 'unlock/building'; id: BuildingId } | { type: 'unlock/feature'; id: FeatureId } | { type: 'unlock/level'; level: number }
  | { type: 'unlock/blueprint'; id: BlueprintId } | { type: 'codex/added'; category: CodexCategory; id: string };
