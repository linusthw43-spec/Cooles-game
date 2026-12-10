// Test bench for sim-light: the real light system next to fake systems only (ARCHITECTURE 19).
// The economy and narrative fakes are the foundation fakes plus the few knobs these tests need
// (extra modifiers, per-building efficiency, an active edict, an ending).
import type {
  BuildingId, BuildingStatus, CommandResult, ContentDB, DistrictId, EconomyQueries, EndingId, GameState, Modifier, NarrativeQueries, Sim, SimContext, SimEvent, SimSystem,
} from '../../src/core';
import { DISTRICTS, idx } from '../../src/core';
import { lightSystem } from '../../src/sim/light';
import { simpleEconomySystem, simpleNarrativeSystem } from '../../src/sim/kernel';
import { beacon, makeTestContent, makeTestSim, openDistrict, place } from '../fixtures';

const OK: CommandResult = { ok: true };

export interface Lab {
  sim: Sim;
  ctx: SimContext;
  content: ContentDB;
  /** Replaces the extra modifiers the fake economy contributes and rebuilds the index (emits mods/changed). */
  setMods(mods: Modifier[]): void;
  /** Overrides what the fake economy reports for one building (generator eff, status). */
  setEcon(id: number, eff: number, status?: BuildingStatus): void;
  setEdict(id: string | null): void;
  setEnding(id: EndingId): void;
  events(): SimEvent[];
  eventsOf<T extends SimEvent['type']>(type: T): Extract<SimEvent, { type: T }>[];
  level(x: number, y: number): number;
  mode(id: number): string | undefined;
  reload(): Lab;
}

export interface LabOptions { content?: ContentDB; mods?: Modifier[]; load?: GameState; seed?: number; power?: number }

export function lab(opts: LabOptions = {}): Lab {
  const content = opts.content ?? makeTestContent();
  let mods: Modifier[] = [...(opts.mods ?? [])];
  if (opts.power) mods.push({ stat: 'energyFlat', op: 'add', value: opts.power });
  const econ = new Map<number, { eff: number; status: BuildingStatus }>();
  let captured: SimContext | null = null;

  const baseEcon = simpleEconomySystem();
  const economy: SimSystem<EconomyQueries> = {
    ...baseEcon,
    queries(ctx) {
      const q = baseEcon.queries(ctx);
      return {
        ...q,
        building: (id) => {
          const base = q.building(id);
          const o = econ.get(id);
          return base && o ? { ...base, status: o.status, efficiency: o.eff } : base;
        },
      };
    },
    tick(ctx) {
      for (const [id, o] of econ) ctx.derived.econ.building.set(id, { eff: o.eff, status: o.status, workers: 0 });
    },
    collectModifiers(_ctx, out) {
      for (const m of mods) out.push(m);
    },
    commands: {
      'edict/set': {
        check: () => OK,
        run: (ctx, cmd) => {
          ctx.state.edicts.active[cmd.slot] = cmd.edict;
          ctx.emit({ type: 'edict/changed', slot: cmd.slot });
        },
      },
      'resource/pin': { check: () => OK, run: (ctx) => ctx.invalidateMods() },
    },
  };

  const baseNarr = simpleNarrativeSystem({ chapter: 1 });
  const narrative: SimSystem<NarrativeQueries> = {
    ...baseNarr,
    queries(ctx) {
      captured = ctx;
      return baseNarr.queries(ctx);
    },
    commands: {
      'story/ending': {
        check: () => OK,
        run: (ctx, cmd) => {
          ctx.state.story.ending = cmd.ending;
          ctx.emit({ type: 'story/ending', ending: cmd.ending });
        },
      },
    },
  };

  const sim = makeTestSim({ real: { light: lightSystem, economy, narrative }, content, ...(opts.load ? { load: opts.load } : {}), ...(opts.seed !== undefined ? { seed: opts.seed } : {}) });
  const ctx = captured!;
  let log: SimEvent[] = [];
  const pull = (): void => { log = log.concat(sim.drainEvents()); };

  const self: Lab = {
    sim, ctx, content,
    setMods(list) {
      mods = [...list];
      if (opts.power) mods.push({ stat: 'energyFlat', op: 'add', value: opts.power });
      sim.dispatch({ type: 'resource/pin', res: null });
    },
    setEcon(id, eff, status = 'ok') {
      econ.set(id, { eff, status });
      sim.derived.econ.building.set(id, { eff, status, workers: 0 });
    },
    setEdict(id) { sim.dispatch({ type: 'edict/set', slot: 0, edict: id }); },
    setEnding(id) { sim.dispatch({ type: 'story/ending', ending: id }); },
    events() {
      pull();
      const out = log;
      log = [];
      return out;
    },
    eventsOf(type) {
      pull();
      return log.filter((e) => e.type === type) as Extract<SimEvent, { type: typeof type }>[];
    },
    level: (x, y) => sim.q.light.levelAt(x, y),
    mode: (id) => sim.q.light.source(id)?.mode,
    reload() {
      const state = JSON.parse(JSON.stringify(sim.snapshot())) as GameState;
      return lab({ ...opts, content, load: state, mods: mods.filter((m) => !(opts.power && m.stat === 'energyFlat' && m.value === opts.power)) });
    },
  };
  return self;
}

/** Centre cell of the Leuchtfeuer. */
export function hearth(sim: Sim): { x: number; y: number } {
  const b = beacon(sim);
  return { x: b.x + 1, y: b.y + 1 };
}

/** A chain of Lichtmasten going north from the Leuchtfeuer, each on the last lit cell of the one before. Returns their ids. */
export function mastChain(sim: Sim, n: number, type: BuildingId = 'lichtmast'): number[] {
  const h = hearth(sim);
  const ids: number[] = [];
  let y = h.y - 6;
  for (let i = 0; i < n; i++) {
    ids.push(place(sim, type, h.x, y));
    y -= type === 'lichtrelais' ? 5 : 3;
  }
  return ids;
}

/** Three Lichtbogentürme from the Leuchtfeuer to the Quelle of the Laternenviertel (80, 49) and two Relais beside it: the Quelle's cell becomes Strahlend. */
export function lightTheQuelle(sim: Sim): { towers: number[]; relais: number[]; quelle: { id: string; x: number; y: number } } {
  const q = sim.derived.world.quellen.find((x) => x.district === 'laternenviertel')!;
  const towers = [place(sim, 'lichtbogenturm', 66, 60), place(sim, 'lichtbogenturm', 71, 55), place(sim, 'lichtbogenturm', 76, 50)];
  const relais = [place(sim, 'lichtrelais', q.x - 1, q.y), place(sim, 'lichtrelais', q.x + 1, q.y)];
  return { towers, relais, quelle: q };
}

/** A late-game sized city: all seven districts open with their Altfeuer and a Relais on every fifth cell. Returns the number of light sources. */
export function buildLateCity(sim: Sim): number {
  for (const d of DISTRICTS) {
    if (d !== 'laternenviertel') {
      openDistrict(sim, d);
      sim.dispatch({ type: 'debug/effects', effects: [{ k: 'igniteAltfeuer', id: d }] });
    }
    const r = sim.content.districts[d].rect;
    for (let y = r.y + 2; y < r.y + r.h - 1; y += 5) {
      for (let x = r.x + 2; x < r.x + r.w - 1; x += 5) {
        if (sim.derived.occupancy[idx(x, y)] === -1) place(sim, 'lichtrelais', x, y);
      }
    }
  }
  return sim.derived.light.source.size;
}

export function jumpTo(sim: Sim, phase: 'tag' | 'daemmerung' | 'nacht' | 'morgengrauen'): void {
  sim.dispatch({ type: 'debug/effects', effects: [{ k: 'clock', hold: false, jumpTo: phase }] });
  sim.tick();
}

export function litCount(sim: Sim, district: DistrictId): number {
  sim.q.light.levelAt(0, 0);
  return sim.derived.light.litByDistrict[district].lit;
}

/** Content whose Leuchtfeuer stands next to the Quelle of the Laternenviertel (80, 49), so Hüterlichter hang directly on the fire. */
export function quelleContent(): ContentDB {
  const content = makeTestContent();
  content.districts.laternenviertel.altfeuer.site = { x: 74, y: 50 };
  return content;
}

/** Two Relais (a, b) that make the Quelle's cell Strahlend and three Relais (u) far from it. Use with quelleContent(). */
export function guardLayout(sim: Sim): { a: number; b: number; u: number[]; quelle: { id: string; x: number; y: number } } {
  const quelle = sim.derived.world.quellen.find((x) => x.district === 'laternenviertel')!;
  const u = [place(sim, 'lichtrelais', 70, 51), place(sim, 'lichtrelais', 75, 57), place(sim, 'lichtrelais', 75, 46)];
  const a = place(sim, 'lichtrelais', 79, 49);
  const b = place(sim, 'lichtrelais', 81, 48);
  return { a, b, u, quelle };
}
