// Test bench of sim-city: the real city system next to the foundation fakes, plus small world helpers.
import { DISTRICTS, MAP_H, MAP_W, Terrain, idx } from '../../src/core';
import type { BuildingId, Command, ContentDB, DistrictId, GameState, LightQueries, Rot, Sim, SimContext, SimEvent, SimSystem, WorldGen } from '../../src/core';
import { neutralLightQueries, simpleLightSystem } from '../../src/sim/kernel';
import { citySystem } from '../../src/sim/city';
import { makeTestContent, makeTestSim } from '../fixtures';
import type { TestSimOptions } from '../fixtures';

export function city(opts: TestSimOptions = {}): Sim {
  return makeTestSim({ ...opts, real: { city: citySystem, ...opts.real } });
}

const OK = { ok: true } as const;

/** Test content without Helfer, for tests that count resources exactly. */
export function calm(): ContentDB {
  const content = makeTestContent();
  content.balance.helperSecondsPerRubble = 1e7;
  return content;
}


export interface LabLight {
  system: SimSystem<LightQueries>; dark: Set<number>; hidden: Set<number>; saum: { x: number; y: number }[] | null;
  queue: SimEvent[]; ctx: SimContext | null;
}

/**
 * The fake light system with test switches: cells can be made dark (level 0) or unexplored, the Saum sample can be fixed,
 * and `fire` lets it emit any event another system would send (phases, pulse, flood end, tended Quelle).
 */
export function labLight(): LabLight {
  const base = simpleLightSystem();
  const lab: LabLight = {
    dark: new Set<number>(), hidden: new Set<number>(), saum: null, queue: [], ctx: null,
    system: {
      ...base,
      queries: (ctx) => {
        lab.ctx = ctx;
        const q = neutralLightQueries(ctx);
        return {
          ...q,
          levelAt: (x, y) => (lab.dark.has(idx(x, y)) || lab.hidden.has(idx(x, y)) ? 0 : q.levelAt(x, y)),
          exploredAt: (x, y) => !lab.hidden.has(idx(x, y)) && q.exploredAt(x, y),
          saumCells: (max) => (lab.saum ? lab.saum.slice(0, max) : q.saumCells(max)),
        };
      },
      commands: {
        ...base.commands,
        'light/stimmung': {
          check: () => OK,
          run: (ctx) => {
            for (const ev of lab.queue.splice(0)) ctx.emit(ev);
          },
        },
      },
    },
  };
  return lab;
}

/** Lets the lab light system emit events as if sim-light (or the day clock) had sent them. */
export function fire(sim: Sim, lab: LabLight, ...evs: SimEvent[]): void {
  lab.queue.push(...evs);
  ok(sim, { type: 'light/stimmung', district: 'laternenviertel', mode: 'strahl' });
}

/** Writable view of the state for arranging what the fakes own (Funken, chapter, ending, edicts). */
export function raw(sim: Sim): GameState {
  return sim.state as GameState;
}

export function rectOfDistrict(sim: Sim, d: DistrictId): { x: number; y: number; w: number; h: number } {
  return sim.content.districts[d].rect;
}

/** All cells where `canPlace` accepts the building, scanning the district row by row. */
export function spots(sim: Sim, building: BuildingId, district: DistrictId = 'laternenviertel', rot: Rot = 0, max = 400): { x: number; y: number }[] {
  const r = rectOfDistrict(sim, district);
  const out: { x: number; y: number }[] = [];
  for (let y = r.y; y < r.y + r.h && out.length < max; y++) {
    for (let x = r.x; x < r.x + r.w && out.length < max; x++) if (sim.q.city.canPlace(building, x, y, rot).ok) out.push({ x, y });
  }
  return out;
}

/** The n-th spot where the building can be placed so that it touches no other candidate footprint of earlier picks (spacing 4). */
export function spot(sim: Sim, building: BuildingId, district: DistrictId = 'laternenviertel', n = 0): { x: number; y: number } {
  const all = spots(sim, building, district);
  const picked: { x: number; y: number }[] = [];
  for (const s of all) {
    if (picked.every((p) => Math.abs(p.x - s.x) >= 4 || Math.abs(p.y - s.y) >= 4)) picked.push(s);
    if (picked.length > n) return picked[n]!;
  }
  throw new Error('lab: no spot ' + n + ' for ' + building + ' in ' + district);
}

export function ok(sim: Sim, cmd: Command): void {
  const r = sim.dispatch(cmd);
  if (!r.ok) throw new Error('lab: ' + cmd.type + ' rejected: ' + r.reason);
}

export function reason(sim: Sim, cmd: Command): string {
  const r = sim.can(cmd);
  return r.ok ? 'ok' : r.reason;
}

/** Places a building and returns its id. */
export function build(sim: Sim, building: BuildingId, at: { x: number; y: number }, rot: Rot = 0): number {
  const id = sim.state.buildings.nextId;
  ok(sim, { type: 'build/place', building, x: at.x, y: at.y, rot });
  return id;
}

export function events<T extends SimEvent['type']>(list: SimEvent[], type: T): Extract<SimEvent, { type: T }>[] {
  return list.filter((e) => e.type === type) as Extract<SimEvent, { type: T }>[];
}

export function rubbleCells(sim: Sim, district?: DistrictId): { x: number; y: number; i: number }[] {
  const out: { x: number; y: number; i: number }[] = [];
  const w = sim.derived.world;
  for (let i = 0; i < MAP_W * MAP_H; i++) {
    if (w.rubble[i] !== 1) continue;
    const x = i % MAP_W;
    const y = Math.floor(i / MAP_W);
    if (district && DISTRICTS[w.district[i]! - 1] !== district) continue;
    if (sim.q.city.rubbleAt(x, y)) out.push({ x, y, i });
  }
  return out;
}

export function terrainAt(w: WorldGen, x: number, y: number): Terrain {
  return w.terrain[idx(x, y)] as Terrain;
}

export const seconds = (sim: Sim, s: number): void => sim.advance(Math.round(s * 4));
