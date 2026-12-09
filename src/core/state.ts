// Game state (ARCHITECTURE 6). Frozen contract.
import { SAVE_VERSION } from './constants';
import { DISTRICTS, POOL_KINDS, RESOURCES } from './ids';
import type { AchievementId, BlueprintId, BuildingId, DialogueId, DifficultyId, DistrictId, EchoId, EdictId, EndingId, EventId, ExpPolicy, FeatureId, LandmarkId, MegaprojectId, NodeId, PoolId, PoolKind, PraegungId, ResearchId, ResourceId, SkillId, SpecialistId, Tick, WeatherId } from './ids';
import { CODEX_CATEGORIES } from './types';
import type { Bundle, CodexCategory, Effect, MemberStatus, Rot } from './types';
import { RNG_STREAMS, seedState } from './rng';
import type { RngState, RngStream } from './rng';
import type { ExpeditionNodeDef } from './content';
import type { LegacyCarry } from './sim';
export interface GameState {
  v: number; seed: number;
  rng: Record<RngStream, RngState>;                                 // kernel
  time: {                                                           // kernel
    tick: Tick;                                                     // monotonic; every absolute timer in the state is compared against this
    clockOffset: Tick;                                              // day clock = tick − clockOffset (section 7.4); grows while `hold` and by offline jumps
    hold: boolean;                                                  // prologue: the day clock stands still until the tutorial releases it
    nightWindow: { start: Tick; length: Tick } | null;              // Morgen ending: day-clock window that counts as 'nacht' (sim-light sets it through ctx.setNightWindow)
    paused: boolean;
  };
  settings: { name: string; title: 'lichtwart' | 'lichtwartin'; difficulty: DifficultyId };   // kernel (commands game/*)
  res: Record<ResourceId, number>;                                  // kernel helpers only (ctx.res.*, ctx.spendFunken)
  unlocks: { buildings: BuildingId[]; features: FeatureId[]; maxLevel: 1 | 2 | 3; blueprints: BlueprintId[] };   // kernel (effects)
  stats: Record<string, number>;                                    // kernel (section 7.6)
  flags: Record<string, number>;                                    // kernel (ctx.setFlag)
  /** Small numeric state a system needs that this contract forgot. Each system writes only its own record; keys are free. Prefer this over a CONTRACT-GAP. */
  ext: { city: Record<string, number>; light: Record<string, number>; economy: Record<string, number>; narrative: Record<string, number> };

  // ---- sim-city
  map: { rubbleCleared: number[] };                                 // cell indices
  buildings: { nextId: number; list: BuildingInst[] };              // ids are never reused
  jobs: Job[];                                                      // Bauliste: paid work waiting for a free crew, in order (≤ balance.buildQueueMax)
  ruins: Record<number, RuinState>;                                 // only non-default entries; key = ruin id from WorldGen
  landmarks: Partial<Record<LandmarkId, LandmarkState>>;
  megaprojects: { progress: Partial<Record<MegaprojectId, MegaprojectState>>; pinned: MegaprojectId | null; parts: number };   // parts = unspent Wunderteile
  districts: Record<DistrictId, DistrictState>;
  pickups: { nextId: number; list: Pickup[] };                      // pickups never expire
  style: { accent: number };

  // ---- sim-light
  light: {
    explored: string;                                               // packBits of Derived.light.explored. Written ONLY in beforeSave and read ONLY in rebuild; at runtime Derived.light.explored is the source of truth
    nightMode: NightMode; battery: number;                          // Ld
    quellen: Record<string, QuelleState>;
    stimmung: Partial<Record<DistrictId, { mode: 'strahl' | 'kerze'; day: number }>>;   // Lichtstimmung; absent = 'strahl'
    weather: { day: number; today: WeatherId; next: WeatherId[] };  // next[0] = tomorrow; length = 1 + forecast days
    flood: { nextDay: number; active: boolean; dimmed: boolean };
    stormDimmed: boolean;                                           // a Rückzug step happened during today's storm
    pulse: { district: DistrictId; until: Tick } | null;
    dunkelstunde: { until: Tick; day: number } | null;              // voluntary dark (Sternwarte deed, Brauch) and the Morgen window bookkeeping
    nights: number; zehrTicks: number; blass: number[];             // cells turned Blassland by Zehrlampen
  };

  // ---- sim-economy
  pop: {
    residents: number; byKind: Record<PoolKind, number>;
    pools: Partial<Record<PoolId, number>>;                         // people left in each opened pool
    waiting: number; arrivalAcc: number;
    zuversicht: number; band: 'rueckzug' | 'normal' | 'aufbruch'; lowSince: Tick | null;
    shortage: { nahrung: number; wasser: number };                  // smoothed shortage share 0..1
    zTemp: { key: string; delta: number; until: Tick }[];
  };
  research: { done: ResearchId[]; refine: Record<ResearchId, number>; queue: ResearchId[]; progress: number; paid: ResearchId | null };   // paid = queue head whose datenkerne are already paid
  trade: { day: number; volumeUsed: number; offers: TradeOffer[] };
  edicts: { active: (EdictId | null)[]; changedDay: number[] };     // per slot
  boosts: { building: BuildingId; district: DistrictId; until: Tick }[];   // Schub: all buildings of one type in one district
  funken: { paid: Record<number, number>; pending: { id: number; level: number; at: Tick }[]; revealAcc: number; rubbleAcc: number };   // paid: building id -> highest level already rewarded
  pinned: ResourceId | null;                                        // "Merken": resource shown first in the HUD
  rank: number;
  achievements: Record<AchievementId, Tick>;
  offline: { ruecklage: Bundle };

  // ---- sim-narrative
  specialists: Partial<Record<SpecialistId, SpecialistState>>;
  expeditions: {
    nextId: number; active: Expedition[];
    nodes: Record<NodeId, { cleared: boolean; revealed: boolean; forays: number }>;
    ring: number; ringNodes: ExpeditionNodeDef[];                   // generated nodes of the current endless ring
    slotRest: Tick[];                                               // one entry per resting team slot: busy until that tick (Rast)
    lastPolicy: ExpPolicy; recentTags: string[]; pityCounter: number;
  };
  story: {
    chapter: number; chapterStartTick: Tick;                        // meta.playTicks when the chapter began (Requirement 'chapterMinutes')
    gatesDone: string[]; splitter: number;
    echos: EchoRef[]; unread: number;                               // count of unread echos
    inbox: InboxItem[]; fired: DialogueId[];
    ending: EndingId | null; assembly: 'closed' | 'ready' | 'open';  // ready = may be called at the Leuchtfeuer; open = in session
    nightTalks: { count: number; lastNight: number };
    tutorial: { step: string | null; done: boolean; replay: boolean };
    chronik: { day: number; key: string; params?: Record<string, string | number> }[];
    constellations: Record<string, string>;                         // player-named
  };
  codex: Record<CodexCategory, string[]>;
  legacy: { run: number; perks: string[]; eide: string[]; points: number; endingsSeen: EndingId[] };

  meta: { createdAtMs: number; playTicks: Tick };                   // kernel. Excluded from hash()
}

export interface BuildingInst {
  id: number; type: BuildingId; x: number; y: number; rot: Rot;
  level: number;                                                    // current functional level (1-based); 0 while first construction is queued or running
  state: 'queued' | 'constructing' | 'upgrading' | 'active' | 'paused';   // queued = paid, waiting for a crew (new construction only)
  pending?: 'upgrade' | 'convert';                                  // paid upgrade/convert waiting for a crew; the building keeps working at 100 % meanwhile
  timerEnd?: Tick;                                                  // constructing / upgrading
  builtAt: Tick; variant: number; accent?: number;
  site?: string;                                                    // fixed-site id (slots, altfeuer, bahnstation, wunder …)
  shell?: number;                                                   // ruin id of the preserved ruin this building moved into (Einzug)
  item?: string;                                                    // fundsockel: FundstueckId or Andenken id on display
}
export type Job = { k: 'building'; id: number } | { k: 'ruin'; ruin: number } | { k: 'landmark'; id: LandmarkId };
export interface RuinState { s: 'queued' | 'salvaging' | 'preserving' | 'preserved' | 'gone'; op?: 'salvage' | 'preserve'; timerEnd?: Tick; tenant?: number }   // tenant = BuildingInst.id living in the preserved shell
export interface LandmarkState { stage: 0 | 1 | 2 | 3; working: boolean; queued?: boolean; timerEnd?: Tick; purpose?: 'a' | 'b'; switched?: boolean }
export interface MegaprojectState { stage: number; delivered: Bundle; partsUsed: number }   // stage = number of completed stages; delivered / partsUsed = towards the current stage
export interface DistrictState { state: 'hidden' | 'sighted' | 'open'; altfeuer: boolean; praegung: PraegungId | null; praegungDay: number; accent: number | null; accent2: number | null; gewand: boolean }
export interface Pickup { id: number; kind: 'saumlicht' | 'treibgut' | 'echo' | 'cache' | 'flocke' | 'bitte'; x: number; y: number; echo?: EchoId; loot?: Bundle; want?: number }   // want = index into proc.fensterbitten
export interface QuelleState { progress: Tick; mode: 'offen' | 'lichtquell' | 'schlafstatt'; target: 'siegeln' | 'betten'; changedDay: number }
export type NightMode = 'halten' | 'sparen' | 'notlicht';
export interface TradeOffer { give: Bundle; get: Bundle; taken: boolean }
export interface SpecialistState { level: number; xp: number; at: { k: 'building'; id: number } | { k: 'expedition'; id: number } | null; status: MemberStatus | null; statusUntil: Tick; restUntil: Tick; faehrte: 0 | 1 | 2 | 3 }
export interface Expedition {
  id: number; node: NodeId; foray: boolean;
  leader: SpecialistId | null; crew: number;                        // crew = EXTRA people taken from the workforce (0..4); the two fixed scouts are not counted
  supply: 'knapp' | 'normal' | 'reichlich'; policy: ExpPolicy;
  phase: 'outbound' | 'inbound' | 'returned';                       // there is no waiting phase: the team never stops
  startTick: Tick; arriveTick: Tick; returnTick: Tick;              // absolute; Eilmarsch and recall rewrite them
  durationTicks: Tick;
  events: EventId[];                                                // fixed at launch (node events, or generated for ring nodes), follow-ups are inserted after their parent
  eventIndex: number;                                               // index of the next undecided event; === events.length when all are decided
  licht: number; proviant: number; fails: number; lootMul: number; skillBonus: Partial<Record<SkillId, number>>;
  rastPct: number;                                                  // accumulated Rast, applied at claim
  seed: number;                                                     // per-expedition rng seed (reloading never changes outcomes)
  rerolled: EventId[];                                              // events on which »Zweiter Blick« was used
  log: { event: EventId; option: string; success: boolean; key: string; auto: boolean }[];
  haul: Effect[];                                                   // collected so far; granted on 'expedition/claim'
  pendingFx: Effect[] | null;                                       // outcome of the most recently decided option, not yet committed (allows »Zweiter Blick«, 12.4)
  rushed: boolean; recalled: boolean;
}
export type EchoRef = { k: 'echo'; id: EchoId; read: boolean } | { k: 'alltag'; seed: number; read: boolean; faded: boolean };   // faded: found from chapter 5 on (shown with gaps)
export interface InboxItem { id: number; dialogue: DialogueId; tick: Tick }

/** A complete GameState with empty defaults for every slice (kernel: new game; save: sanitize fills missing fields from it). Content-free. */
export function emptyState(o: { seed: number; nowMs: number; title: 'lichtwart' | 'lichtwartin'; difficulty: DifficultyId; legacy?: LegacyCarry }): GameState {
  const rng = {} as Record<RngStream, RngState>;
  for (const s of RNG_STREAMS) rng[s] = seedState(o.seed, s);
  const res = {} as Record<ResourceId, number>;
  for (const r of RESOURCES) res[r] = 0;
  const districts = {} as Record<DistrictId, DistrictState>;
  for (const d of DISTRICTS) districts[d] = { state: 'hidden', altfeuer: false, praegung: null, praegungDay: -1, accent: null, accent2: null, gewand: false };
  const byKind = {} as Record<PoolKind, number>;
  for (const k of POOL_KINDS) byKind[k] = 0;
  const codex = {} as Record<CodexCategory, string[]>;
  for (const c of CODEX_CATEGORIES) codex[c] = o.legacy ? [...(o.legacy.codex[c] ?? [])] : [];
  const lg = o.legacy;
  return {
    v: SAVE_VERSION, seed: o.seed, rng,
    time: { tick: 0, clockOffset: 0, hold: false, nightWindow: null, paused: false },
    settings: { name: '', title: o.title, difficulty: o.difficulty },
    res,
    unlocks: { buildings: [], features: [], maxLevel: 1, blueprints: [] },
    stats: {}, flags: {},
    ext: { city: {}, light: {}, economy: {}, narrative: {} },
    map: { rubbleCleared: [] },
    buildings: { nextId: 1, list: [] },
    jobs: [], ruins: {}, landmarks: {},
    megaprojects: { progress: {}, pinned: null, parts: 0 },
    districts,
    pickups: { nextId: 1, list: [] },
    style: { accent: 0 },
    light: {
      explored: '', nightMode: 'halten', battery: 0, quellen: {}, stimmung: {},
      weather: { day: 0, today: 'klar', next: ['klar'] },
      flood: { nextDay: -1, active: false, dimmed: false },
      stormDimmed: false, pulse: null, dunkelstunde: null, nights: 0, zehrTicks: 0, blass: [],
    },
    pop: {
      residents: 0, byKind, pools: {}, waiting: 0, arrivalAcc: 0,
      zuversicht: 50, band: 'normal', lowSince: null, shortage: { nahrung: 0, wasser: 0 }, zTemp: [],
    },
    research: { done: [], refine: {}, queue: [], progress: 0, paid: null },
    trade: { day: -1, volumeUsed: 0, offers: [] },
    edicts: { active: [], changedDay: [] },
    boosts: [],
    funken: { paid: {}, pending: [], revealAcc: 0, rubbleAcc: 0 },
    pinned: null, rank: 0, achievements: {},
    offline: { ruecklage: {} },
    specialists: {},
    expeditions: { nextId: 1, active: [], nodes: {}, ring: 0, ringNodes: [], slotRest: [], lastPolicy: 'selbst', recentTags: [], pityCounter: 0 },
    story: {
      chapter: 0, chapterStartTick: 0, gatesDone: [], splitter: 0,
      echos: lg ? lg.echos.map((e) => ({ ...e })) : [], unread: 0,
      inbox: [], fired: [], ending: null, assembly: 'closed',
      nightTalks: { count: 0, lastNight: -1 },
      tutorial: { step: null, done: false, replay: false },
      chronik: [], constellations: lg ? { ...lg.constellations } : {},
    },
    codex,
    legacy: { run: lg?.run ?? 0, perks: lg ? [...lg.perks] : [], eide: lg ? [...lg.eide] : [], points: lg?.points ?? 0, endingsSeen: lg ? [...lg.endingsSeen] : [] },
    meta: { createdAtMs: o.nowMs, playTicks: 0 },
  };
}
