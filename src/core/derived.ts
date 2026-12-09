// Derived data (ARCHITECTURE 6.1). Frozen contract.
import { MAP_H, MAP_W } from './constants';
import { DISTRICTS, RESOURCES } from './ids';
import type { AuraKind, DepositKind, DistrictId, EchoId, LandmarkId, MegaprojectId, ResourceId } from './ids';
import type { Bundle, Cell, CellRect } from './types';
import type { ContentDB, LightSpec } from './content';
import type { BuildingInst } from './state';
export interface WorldGen {                                         // sim-city: generateWorld(); read by everyone
  terrain: Uint8Array;                 // Terrain per cell
  district: Uint8Array;                // 0 = outside, else DISTRICTS index + 1
  rubble: Uint8Array;                  // 1 = rubble at generation time
  ruins: RuinSite[];
  deposits: DepositSite[];
  quellen: { id: string; x: number; y: number; strength: 1 | 2 | 3; district: DistrictId }[];
  sites: FixedSite[];
  echoSites: { x: number; y: number; echo: EchoId }[];
  maglev: Cell[][];                    // polylines of the Schleife viaduct, in cell coordinates
}
export const enum Terrain { Void = 0, Lot = 1, Street = 2, Water = 3, Plaza = 4 }
export interface RuinSite { id: number; archetype: string; rect: CellRect; height: number; district: DistrictId; landmark?: LandmarkId; protected: boolean; note: number; variant: number }   // protected: can only be preserved (lichthof)
export interface DepositSite { id: number; kind: DepositKind; rect: CellRect; richness: number; district: DistrictId }
export interface FixedSite {
  id: string; kind: 'leuchtfeuer' | 'unterschlupf' | 'altfeuer' | 'megaproject' | 'bahnstation' | 'wabenslot' | 'wunder' | 'kranzempfaenger';
  rect: CellRect; district: DistrictId; ref?: string;
  slot?: { col: number; deck: number };                             // wabenslot: 4 columns × 3 decks; two slots are neighbours when they share an edge in this grid
  unlock?: { megaproject: MegaprojectId; stage: number };           // wabenslot: usable once that stage is complete (4 slots each after stages 4, 5, 6 of mp_wabenkern)
}

export interface Derived {
  world: WorldGen;                                                  // sim-city (create/rebuild)
  occupancy: Int32Array;               // sim-city: per cell: -1 free, >= 0 BuildingInst.id, -2 - ruinId for ruins, OCC_BLOCKED (-1_000_000) for rubble/deposits/reserved sites
  buildingIndex: Map<number, BuildingInst>;                         // sim-city
  city: { crews: { total: number; busy: number }; flows: Bundle; verbuende: string[] };   // sim-city; flows = per-minute drain of the pinned megaproject (economy adds it to rates.cons for display)
  light: {                                                          // sim-light
    sum: Int8Array; level: Uint8Array;                              // level 0 Dämmer, 1 Zwielicht, 2 Hell, 3 Strahlend
    explored: Uint8Array;                                           // 1 = revealed at least once. Source of truth at runtime (state.light.explored is only its saved form)
    source: Map<number, { mode: SourceMode; depth: number; draw: number; spec: LightSpec }>;   // per light-source building id
    litByDistrict: Record<DistrictId, { lit: number; total: number }>;
    litCells: number; litScore: number;                             // litScore: Zwielicht 0.5, Hell 1, Strahlend 1.5
    version: number;                                                // incremented on every field change (render uses it)
  };
  energy: { supply: number; demand: number; lightDemand: number; buildingDemand: number; capacity: number; shortage: boolean; buildingFactor: number; nightForecast: { ok: boolean; deficitLd: number }; nightFirm: number };   // sim-light; nightFirm = generation available during 'nacht' without solar
  aura: Record<AuraKind, Int8Array>;                                // sim-economy
  econ: {                                                           // sim-economy
    caps: Record<ResourceId, number>;
    rates: Record<ResourceId, { prod: number; cons: number }>;      // per minute, current
    building: Map<number, { eff: number; status: BuildingStatus; workers: number }>;   // EVERY building that has workers, production or `generates` — generators included (12.3)
    workforce: { total: number; employed: number; needed: number };
    housing: { capacity: number; avgComfort: number };
    leuchtkraft: number;
  };
  mods: unknown;                                                    // kernel-internal index; use ctx.stat()
}

/** The kernel allocates every slice of Derived with these neutral defaults BEFORE any system runs, so that a system may read any slice at any time (7.4):
 *  typed arrays zero-filled at map size (occupancy filled with -1), empty Maps, litByDistrict zeros, energy { supply 0, demand 0, capacity 0, shortage false, buildingFactor 1, nightForecast ok },
 *  econ.caps Infinity for every resource, rates 0, workforce 0, housing 0, leuchtkraft 0, city.crews { total: balance.crewsBase, busy 0 }, world = an empty 128×128 WorldGen. */

export type SourceMode = 'voll' | 'gedimmt' | 'aus' | 'getrennt';
export type BuildingStatus = 'ok' | 'queued' | 'constructing' | 'paused' | 'dunkel' | 'unterbesetzt' | 'mangel' | 'voll' | 'energie' | 'bereit';   // bereit = on-demand generator on standby

/** Value in Derived.occupancy for rubble, deposits and reserved sites. Ruins are stored as -2 - ruinId, free cells as -1. */
export const OCC_BLOCKED = -1_000_000;

export function emptyWorld(): WorldGen {
  const n = MAP_W * MAP_H;
  return { terrain: new Uint8Array(n), district: new Uint8Array(n), rubble: new Uint8Array(n), ruins: [], deposits: [], quellen: [], sites: [], echoSites: [], maglev: [] };
}

export function emptyDerived(content: ContentDB): Derived {
  const n = MAP_W * MAP_H;
  const perRes = <T>(make: () => T): Record<ResourceId, T> => {
    const out = {} as Record<ResourceId, T>;
    for (const id of RESOURCES) out[id] = make();
    return out;
  };
  const litByDistrict = {} as Record<DistrictId, { lit: number; total: number }>;
  for (const d of DISTRICTS) litByDistrict[d] = { lit: 0, total: 0 };
  return {
    world: emptyWorld(),
    occupancy: new Int32Array(n).fill(-1),
    buildingIndex: new Map(),
    city: { crews: { total: content.balance.crewsBase, busy: 0 }, flows: {}, verbuende: [] },
    light: {
      sum: new Int8Array(n), level: new Uint8Array(n), explored: new Uint8Array(n), source: new Map(),
      litByDistrict, litCells: 0, litScore: 0, version: 0,
    },
    energy: { supply: 0, demand: 0, lightDemand: 0, buildingDemand: 0, capacity: 0, shortage: false, buildingFactor: 1, nightForecast: { ok: true, deficitLd: 0 }, nightFirm: 0 },
    aura: { gruen: new Int8Array(n), kultur: new Int8Array(n), rauch: new Int8Array(n) },
    econ: {
      caps: perRes(() => Infinity),
      rates: perRes(() => ({ prod: 0, cons: 0 })),
      building: new Map(),
      workforce: { total: 0, employed: 0, needed: 0 },
      housing: { capacity: 0, avgComfort: 0 },
      leuchtkraft: 0,
    },
    mods: null,
  };
}
