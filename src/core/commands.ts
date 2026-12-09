// Commands (ARCHITECTURE 8). Frozen contract.
import type { BuildingId, DistrictId, EdictId, EndingId, ExpPolicy, GoodId, LandmarkId, MegaprojectId, NodeId, PraegungId, ResearchId, ResourceId, SpecialistId, UiNoteId } from './ids';
import type { Bundle, Effect, Rot } from './types';
import type { NightMode } from './state';
export type Command =
  // ---- sim-city
  | { type: 'build/place'; building: BuildingId; x: number; y: number; rot: Rot; variant?: number }   // if the footprint exactly covers a preserved ruin without tenant: Einzug
  | { type: 'build/bulk'; op: 'upgrade' | 'convert'; building: BuildingId; district: DistrictId }   // every eligible building of that type in the district, cheapest first, as far as resources and the Bauliste allow
  | { type: 'build/upgrade'; id: number }
  | { type: 'build/convert'; id: number }                           // to def.convertTo
  | { type: 'build/move'; id: number; x: number; y: number; rot: Rot }
  | { type: 'build/demolish'; id: number }
  | { type: 'build/pause'; id: number; paused: boolean }
  | { type: 'build/rush'; id: number }                              // Sofortbau, pays Funken
  | { type: 'build/style'; id: number; variant?: number; accent?: number | null; item?: string | null }   // item: Fundstück / Andenken on a fundsockel
  | { type: 'job/cancel'; index: number }                           // remove a waiting job from the Bauliste (full refund)
  | { type: 'rubble/clear'; x: number; y: number }
  | { type: 'rubble/sweep'; cells: number[] }                       // wipe gesture: clears every lit rubble cell in the list (≤ 32)
  | { type: 'ruin/salvage'; ruin: number }
  | { type: 'ruin/preserve'; ruin: number }                         // Bewahren
  | { type: 'ruin/release'; ruin: number }                          // undo Bewahren (refund per the demolish rule); only without tenant
  | { type: 'landmark/restore'; id: LandmarkId; purpose?: 'a' | 'b' }   // starts the next stage; purpose required for the last stage
  | { type: 'landmark/switch'; id: LandmarkId }
  | { type: 'megaproject/deliver'; id: MegaprojectId; parts?: number }   // delivers everything currently possible to the current stage; parts = Wunderteile to add (Wunder only)
  | { type: 'megaproject/pin'; id: MegaprojectId | null }           // Dauerauftrag
  | { type: 'pickup/collect'; id: number }
  | { type: 'district/praegung'; district: DistrictId; praegung: PraegungId }
  | { type: 'district/accent'; district: DistrictId; accent: number | null; accent2?: number | null }   // accent2: gradient partner (feature 'gradients')
  | { type: 'district/gewand'; district: DistrictId; on: boolean }  // Bezirksgewand of a stage-3 Wunder
  | { type: 'style/accent'; accent: number }
  // ---- sim-light
  | { type: 'light/nightMode'; mode: NightMode }
  | { type: 'light/pulse'; district: DistrictId }                   // Lichtpuls, pays Funken
  | { type: 'light/stimmung'; district: DistrictId; mode: 'strahl' | 'kerze' }   // once per game-day per district
  | { type: 'light/dunkelstunde'; start?: number }                  // voluntary dark: 30 s now (Sternwarte deed, Brauch); Morgen ending: schedules the daily window at tickInDay `start`
  | { type: 'quelle/target'; id: string; target: 'siegeln' | 'betten' }   // what an open Quelle is being tended towards
  | { type: 'quelle/convert'; id: string }                          // Umbetten: lichtquell <-> schlafstatt, free, once per game-day
  // ---- sim-economy
  | { type: 'research/enqueue'; id: ResearchId }
  | { type: 'research/dequeue'; id: ResearchId }
  | { type: 'trade/exchange'; give: GoodId; get: GoodId; amount: number }   // amount of `give`
  | { type: 'trade/offer'; index: number }
  | { type: 'edict/set'; slot: number; edict: EdictId | null }
  | { type: 'boost/schub'; building: BuildingId; district: DistrictId }   // pays Funken; all buildings of that type in that district
  | { type: 'funken/geistesblitz' }                                 // pays Funken, grants Wissen
  | { type: 'resource/pin'; res: ResourceId | null }                // "Merken"
  | { type: 'offline/collect' }                                     // moves the Rücklage into storage as far as it fits
  // ---- sim-narrative
  | { type: 'expedition/launch'; node: NodeId; leader: SpecialistId | null; crew: number; supply: 'knapp' | 'normal' | 'reichlich'; policy: ExpPolicy; foray?: boolean }
  | { type: 'expedition/choose'; id: number; option: string }       // decides the next undecided event; valid from arrival (radio) until the claim (debrief)
  | { type: 'expedition/reroll'; id: number }                       // Zweiter Blick: re-roll the last failed check once per event, pays Funken
  | { type: 'expedition/recall'; id: number }                       // only while outbound
  | { type: 'expedition/rush'; id: number }                         // Eilmarsch, pays Funken
  | { type: 'expedition/claim'; id: number }
  | { type: 'expedition/policy'; id: number; policy: ExpPolicy }    // change the Vorgabe of a running expedition
  | { type: 'specialist/assign'; id: SpecialistId; building: number | null }
  | { type: 'story/ack'; inbox: number; choice?: string }           // dialogue seen (and answered)
  | { type: 'story/readEcho'; index: number }                       // index into state.story.echos
  | { type: 'story/assembly' }                                      // call the Versammlung at the Leuchtfeuer (story.assembly 'ready' -> 'open')
  | { type: 'story/ending'; ending: EndingId }
  | { type: 'story/nightTalk' }                                     // Nachtgespräch: once per game-night
  | { type: 'story/constellation'; id: string; name: string }
  | { type: 'tutorial/skip' }
  | { type: 'tutorial/restart' }                                    // replays the steps as a guide in the existing city (no state is reset)
  // ---- kernel
  | { type: 'game/name'; name: string }
  | { type: 'game/pause'; paused: boolean }
  | { type: 'ui/note'; id: UiNoteId }                               // the UI reports an onboarding fact; kernel sets flag 'ui_<id>' = 1 (whitelisted ids only)
  | { type: 'debug/grant'; bundle: Bundle }
  | { type: 'debug/flag'; id: string; v: number }
  | { type: 'debug/effects'; effects: Effect[] }
  | { type: 'debug/completeTimers' };

export type ReasonCode =
  | 'unknown' | 'locked' | 'cost' | 'occupied' | 'terrain' | 'unexplored' | 'dark' | 'district_closed' | 'no_deposit' | 'no_slot'
  | 'max_level' | 'level_gate' | 'busy' | 'not_found' | 'invalid' | 'requirements' | 'funken' | 'cooldown'
  | 'limit' | 'protected' | 'reserved' | 'team_slots' | 'crew' | 'leader_busy' | 'supplies' | 'queue_full' | 'nothing';
// 'reserved': datenkerne are held back for story research (detail: 'need:<x>;have:<y>'). 'queue_full': Bauliste or research queue. A busy crew is never a rejection: the job is queued.
