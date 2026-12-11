// LightQueries (ARCHITECTURE 10). Every function refreshes the stale field lazily before answering; nothing here writes GameState.
import { DAY_TICKS, MAP_H, MAP_W, centerCell, footprintRect, forEachCellInRadius, idx, inMap, rectCenter, tickInDay } from '../../core';
import type { Cell, CommandResult, LightQueries, QuelleState, SimContext } from '../../core';
import { checkDunkelstunde, checkQuelleConvert, checkStimmung } from './commands';
import { guardsQuelle, quelleHolding, quelleNeed } from './daemmer';
import { deltaFor, floodPressureOn, forecastFromQuery, measure, pressureOf, queryDyn } from './energy';
import { ensureField, radiusOf, reachOf, scopeOf, slotNeighbourCells, stampSource } from './field';
import { dunkelstundeActive, ext, floodKind, hasDaemmer, lightSpecOf, weatherDistrict, weatherForecastLength, windowNight } from './runtime';
import type { Runtime } from './runtime';

const UNTENDED: QuelleState = { progress: 0, mode: 'offen', target: 'siegeln', changedDay: -1 };

function saumList(ctx: SimContext, rt: Runtime): number[] {
  const L = ctx.derived.light;
  if (rt.saumVersion === L.version) return rt.saum;
  const level = L.level;
  const district = ctx.derived.world.district;
  const out: number[] = [];
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const i = y * MAP_W + x;
      if (level[i] !== 0 || rt.openIdx[district[i]!] !== 1 || rt.blassMask[i] === 1) continue;
      if ((x > 0 && level[i - 1]! >= 1) || (x < MAP_W - 1 && level[i + 1]! >= 1) || (y > 0 && level[i - MAP_W]! >= 1) || (y < MAP_H - 1 && level[i + MAP_W]! >= 1)) out.push(i);
    }
  }
  rt.saum = out;
  rt.saumVersion = L.version;
  return out;
}

export function makeLightQueries(ctx: SimContext): LightQueries {
  const { state, derived, content } = ctx;

  const levelAt = (x: number, y: number): 0 | 1 | 2 | 3 => {
    if (!inMap(x, y)) return 0;
    ensureField(ctx);
    return derived.light.level[idx(x, y)] as 0 | 1 | 2 | 3;
  };

  return {
    levelAt,
    exploredAt: (x, y) => {
      if (!inMap(x, y)) return false;
      ensureField(ctx);
      return derived.light.explored[idx(x, y)] === 1;
    },

    preview: (building, level, x, y, rot) => {
      const rt = ensureField(ctx);
      const def = content.buildings[building];
      const spec = def ? lightSpecOf(ctx, building, level) : null;
      if (!def || !spec) return { connected: false, newlyLit: 0, newlyRevealed: 0, radius: 0 };
      const rect = footprintRect(def.size, x, y, rot);
      const c = centerCell(rect);
      const { cx, cy } = rectCenter(rect);
      const district = inMap(c.x, c.y) ? ctx.districtAt(c.x, c.y) : null;
      const bonus = ctx.stat('lightRadius', 0, scopeOf(district, building));
      const slotCells = spec.slotBoost ? slotNeighbourCells(ctx, undefined, rect) : null;
      const probe = { cx, cy, rCore: radiusOf(spec.core, bonus), rBright: radiusOf(spec.bright, bonus), rDim: radiusOf(spec.dim, bonus), slotCells, spec };
      const radius = reachOf(probe, false);
      const connected = inMap(c.x, c.y) && derived.light.level[idx(c.x, c.y)]! >= 1;
      if (!connected || radius <= 0) return { connected, newlyLit: 0, newlyRevealed: 0, radius };
      // stamp the candidate into the scratch grid and count what it would newly light
      const work = rt.work;
      const cells: number[] = [];
      forEachCellInRadius(cx, cy, radius, (_x, _y, i) => {
        work[i] = 0;
        cells.push(i);
      });
      if (slotCells) {
        const seen = new Set(cells);
        for (const i of slotCells) {
          if (seen.has(i)) continue;
          seen.add(i);
          work[i] = 0;
          cells.push(i);
        }
      }
      stampSource(work, probe, false);
      const districtOf = derived.world.district;
      let newlyLit = 0;
      let newlyRevealed = 0;
      for (const i of cells) {
        if (rt.openIdx[districtOf[i]!] !== 1 || derived.light.level[i] !== 0) continue;
        if (derived.light.sum[i]! + work[i]! >= 1) {
          newlyLit++;
          if (derived.light.explored[i] === 0) newlyRevealed++;
        }
      }
      return { connected, newlyLit, newlyRevealed, radius };
    },

    energy: () => {
      const rt = ensureField(ctx);
      const now = measure(ctx, rt, queryDyn(ctx, rt), false);
      const factor = ext(ctx, 'bfac', 1);
      const buildingDemand = now.building * factor + now.residents;
      const demand = now.light + buildingDemand;
      return {
        supply: now.gen, demand, lightDemand: now.light, buildingDemand, stored: Math.min(state.light.battery, now.capacity), capacity: now.capacity,
        net: now.gen - demand, shortage: ext(ctx, 'retreat') > 0 || factor < 1, nightFirm: now.nightFirm, nightDemand: now.nightDemand,
      };
    },

    forecast: () => {
      const f = forecastFromQuery(ctx);
      return { ok: f.ok, deficitLd: f.deficitLd, emptyInSec: f.emptyInSec };
    },

    forecastWith: (change) => {
      const f = forecastFromQuery(ctx, deltaFor(ctx, change.building, change.level, change.district, change.remove === true));
      return { ok: f.ok, deficitLd: f.deficitLd };
    },

    source: (id) => {
      ensureField(ctx);
      const e = derived.light.source.get(id);
      return e ? { mode: e.mode, depth: e.depth, draw: e.draw, spec: e.spec } : null;
    },

    pressure: (district) => {
      ensureField(ctx);
      return content.districts[district] ? pressureOf(ctx, district, floodPressureOn(ctx)) : 0;
    },

    quellen: () => {
      ensureField(ctx);
      const daemmer = hasDaemmer(ctx);
      const tending = derived.world.quellen.some((q) => state.light.quellen[q.id]?.mode === 'offen');
      const reached = daemmer && tending ? forecastFromQuery(ctx).reached : [];
      return derived.world.quellen.map((q) => {
        const st = state.light.quellen[q.id];
        const open = !st || st.mode === 'offen';
        const explored = derived.light.explored[idx(q.x, q.y)] === 1;
        return {
          id: q.id, x: q.x, y: q.y, strength: q.strength, district: q.district,
          visible: explored && (daemmer || !open),
          state: st ? { ...st } : { ...UNTENDED },
          progress: !st ? 0 : open ? Math.min(1, st.progress / quelleNeed(ctx, st.target)) : 1,
          holding: quelleHolding(ctx, q),
          holdsTonight: !(st && open && reached.some((s) => guardsQuelle(ctx, s, q))),
          canConvert: checkQuelleConvert(ctx, { type: 'quelle/convert', id: q.id }),
        };
      });
    },

    flood: () => {
      const f = state.light.flood;
      const kind = floodKind(ctx);
      const known = f.nextDay >= 0 && (f.active || ext(ctx, 'floodAnnounced', -1) === f.nextDay);
      return { forecastDay: kind !== 'none' && known ? f.nextDay : null, active: f.active, kind: kind === 'sternennacht' ? 'sternennacht' : 'flut' };
    },

    weather: () => {
      const district = weatherDistrict(ctx);
      if (!district || !ctx.feature('weather')) return null;
      const w = state.light.weather;
      return { district, today: w.today, forecast: w.next.slice(0, weatherForecastLength(ctx)) };
    },

    stimmung: (district) => {
      const mode = state.light.stimmung[district]?.mode ?? 'strahl';
      return { mode, canChange: checkStimmung(ctx, { type: 'light/stimmung', district, mode: mode === 'strahl' ? 'kerze' : 'strahl' }) };
    },

    dunkelstunde: () => {
      const w = state.time.nightWindow;
      const win = windowNight(ctx);
      const window = w ? { startSec: tickInDay(w.start) / 4, lengthSec: w.length / 4 } : null;
      const voluntary = dunkelstundeActive(ctx);
      const allowed: CommandResult = checkDunkelstunde(ctx, win ? { type: 'light/dunkelstunde', start: w ? tickInDay(w.start) : 0 } : { type: 'light/dunkelstunde' });
      if (voluntary) return { active: true, remainingSec: (state.light.dunkelstunde!.until - ctx.tick) / 4, window, allowed };
      if (win && w && ctx.phase === 'nacht') {
        const into = (tickInDay(ctx.clock) - tickInDay(w.start) + DAY_TICKS) % DAY_TICKS;
        return { active: true, remainingSec: Math.max(0, w.length - into) / 4, window, allowed };
      }
      return { active: false, remainingSec: 0, window, allowed };
    },

    guarded: (id) => ensureField(ctx).byId.get(id)?.guarded ?? false,

    saumCells: (max) => {
      const rt = ensureField(ctx);
      const list = saumList(ctx, rt);
      const n = list.length;
      const want = Math.min(Math.max(0, Math.floor(max)), n);
      const out: Cell[] = [];
      if (want === 0) return out;
      // an even, deterministic sample that moves with time (no saved rng is touched by a query)
      const start = ((ctx.tick * 2654435761) >>> 0) % n;
      for (let k = 0; k < want; k++) {
        const i = list[(start + Math.floor((k * n) / want)) % n]!;
        out.push({ x: i % MAP_W, y: Math.floor(i / MAP_W) });
      }
      return out;
    },
  };
}
