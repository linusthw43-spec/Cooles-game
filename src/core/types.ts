// Shared small types (ARCHITECTURE 4.3). Frozen contract.
import type { BlueprintId, BuildingId, DayPhase, DialogueId, DistrictId, EchoId, EndingId, FeatureId, LandmarkId, MegaprojectId, NodeId, PoolId, ResearchId, ResourceId, SkillId, SpecialistId } from './ids';
export type Bundle = Partial<Record<ResourceId, number>>;          // costs, rewards, rates (per minute)
export type Rot = 0 | 1 | 2 | 3;                                   // 90° steps clockwise seen from above
export interface Cell { x: number; y: number }
export interface CellRect { x: number; y: number; w: number; h: number }   // x,y = min corner
type Primitive = string | number | boolean | bigint | symbol | null | undefined;
/** Recursive readonly; typed arrays and functions stay as they are, Maps and Sets become their readonly views. */
export type DeepReadonly<T> =
  T extends Primitive | ArrayBufferView | ((...args: never[]) => unknown) ? T
  : T extends ReadonlyMap<infer K, infer V> ? ReadonlyMap<K, DeepReadonly<V>>
  : T extends ReadonlySet<infer U> ? ReadonlySet<DeepReadonly<U>>
  : { readonly [K in keyof T]: DeepReadonly<T[K]> };

/** Conditions used by unlocks, gates, triggers, event options, achievements. Evaluated by kernel `ctx.req()`. */
export type Requirement =
  | { k: 'chapter'; min: number }
  | { k: 'flag'; id: string; min?: number; max?: number }            // default min 1
  | { k: 'stat'; id: string; min: number }                           // counters, section 7.6
  | { k: 'research'; id: ResearchId }
  | { k: 'feature'; id: FeatureId }
  | { k: 'building'; id: BuildingId; count?: number; level?: number }   // active buildings of that type (at least level)
  | { k: 'residents'; min: number }
  | { k: 'res'; bundle: Bundle }                                     // currently in stock
  | { k: 'district'; id: DistrictId; state?: 'open' | 'lit' }        // 'lit' = Altfeuer ignited
  | { k: 'node'; id: NodeId }                                        // expedition node cleared
  | { k: 'megaproject'; id: MegaprojectId; stage?: number }          // stage reached (default: completed)
  | { k: 'landmark'; id?: LandmarkId; district?: DistrictId; count?: number }   // restored landmarks (optionally only those of a district)
  | { k: 'lit'; district: DistrictId; min: number }                  // lit share 0..1 of the district's cells
  | { k: 'specialistAt'; id: SpecialistId; building: BuildingId }    // the specialist currently leads a building of that type
  | { k: 'chapterMinutes'; min: number }                             // active play minutes spent in the current chapter (Aufholhilfe)
  | { k: 'specialist'; id: SpecialistId; inTeam?: boolean }          // has joined; inTeam only valid inside expedition events
  | { k: 'splitter'; min: number }
  | { k: 'echos'; min: number }
  | { k: 'rank'; min: number }
  | { k: 'ending'; id?: EndingId }                                   // any ending if id omitted
  | { k: 'all'; of: Requirement[] }
  | { k: 'any'; of: Requirement[] }
  | { k: 'not'; of: Requirement };

/** One-time state changes. Applied by kernel `ctx.apply()`. Kinds marked (exp) are handled by sim-narrative inside expeditions only. */
export type Effect =
  | { k: 'res'; bundle: Bundle }                                     // add (clamped to caps; overflow goes to the Rücklage)
  | { k: 'flag'; id: string; op: 'set' | 'add'; v: number; max?: number }   // max clamps the result of 'add' (Nachtgespräche: kandela_bindung up to 12)
  | { k: 'unlockBuilding'; id: BuildingId }
  | { k: 'unlockFeature'; id: FeatureId }
  | { k: 'maxLevel'; level: 2 | 3 }
  | { k: 'blueprint'; id: BlueprintId }
  | { k: 'echo'; id: EchoId }
  | { k: 'alltagsEcho' }                                             // procedural everyday echo
  | { k: 'residents'; n: number }                                    // immediate group (housing permitting; rest waits in a pool)
  | { k: 'pool'; id: PoolId; add?: number }                          // opens a Zuzug pool; with `add`: adds that many people to it (pool_ring, pool_wunder)
  | { k: 'specialist'; id: SpecialistId }
  | { k: 'splitter'; bindung: number }                               // +1 Splitter, + Kandela-Bindung
  | { k: 'sightDistrict'; id: DistrictId }                           // state hidden -> sighted (silhouette and name become visible)
  | { k: 'openDistrict'; id: DistrictId }
  | { k: 'igniteAltfeuer'; id: DistrictId }
  | { k: 'beaconLevel'; level: number }                              // Leuchtfeuer level
  | { k: 'revealNode'; id: NodeId }
  | { k: 'codex'; category: CodexCategory; id: string }
  | { k: 'zuversicht'; delta: number; days: number; key: string }    // temporary Z modifier
  | { k: 'dialogue'; id: DialogueId }                                // push to inbox
  | { k: 'chronik'; key: string }                                    // append a Chronik line (string key)
  | { k: 'placeFixed'; building: BuildingId; site: string }          // activate a fixed-site building (e.g. bahnstation)
  | { k: 'clock'; hold?: boolean; jumpTo?: DayPhase }                // kernel: hold/release the day clock (prologue), jump to the start of a phase
  | { k: 'wunderteil'; n: number }                                   // +n Wunderteile (sim-city)
  | { k: 'status'; who: 'leader' | 'random' | 'all'; status: MemberStatus; minutes: number }   // (exp)
  | { k: 'rast'; pct: number }                                       // (exp) after the claim, leader and team slot rest for pct % of the trip duration; never changes travel time
  | { k: 'licht'; n: number }                                        // (exp) Lampenlicht pool delta
  | { k: 'proviant'; n: number }                                     // (exp) Proviant pool delta
  | { k: 'lootMul'; pct: number }                                    // (exp) bulk loot of this trip ×(1+pct/100)
  | { k: 'skill'; id: SkillId; n: number };                          // (exp) temporary skill bonus for this trip
export type MemberStatus = 'erschoepft' | 'verletzt' | 'verdaemmert';
export type CodexCategory = 'fundstuecke' | 'sternbilder' | 'nachtleben' | 'orte' | 'lichtfarben' | 'braeuche' | 'andenken';
// A `res` effect in content must never contain `funken` (content test): Funken are only ever added by sim-economy from its gain table (12.3).
export const CODEX_CATEGORIES: readonly CodexCategory[] = ['fundstuecke', 'sternbilder', 'nachtleben', 'orte', 'lichtfarben', 'braeuche', 'andenken'];
