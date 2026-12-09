// Simple reference systems: tiny, deterministic stand-ins for the four sim systems.
// They are (a) the fake systems of tests/fixtures (ARCHITECTURE 19) and (b) the foundation stubs of src/sim/<system>
// until the module engineers replace those. They deliberately implement only the behaviour documented in section 19.
import {
  DISTRICTS, ENDING_IDS, GOODS, MAP_H, MAP_W, RESOURCES, Terrain, emptyWorld, footprintRect, forEachCellInRect, idx, inMap, packBits, unpackBits,
} from '../../core';
import type {
  BuildingId, BuildingInst, CellRect, CityQueries, CommandResult, ContentDB, DistrictId, EconomyQueries, EndingId, FixedSite, LightQueries,
  NarrativeQueries, QuelleState, ResourceId, Rot, RuinSite, SimContext, SimSystem, SpecialistState, WorldGen,
} from '../../core';

const OK: CommandResult = { ok: true };
const LOCKED: CommandResult = { ok: false, reason: 'locked' };
const NOT_FOUND: CommandResult = { ok: false, reason: 'not_found' };

// ------------------------------------------------------------------------------------------------ world

/** A schematic world: every district rect is plain Lot (glashafen: its water rows), with the fixed sites, one Schrotthalde and the Quellen at fixed offsets. No ruins, no rubble. */
export function simpleWorld(content: ContentDB, _seed = 0): WorldGen {
  const w = emptyWorld();
  const site = (s: FixedSite): void => { w.sites.push(s); };
  DISTRICTS.forEach((id, di) => {
    const d = content.districts[id];
    const r = d.rect;
    if (r.w <= 0 || r.h <= 0) return;
    const waterFrom = r.y + r.h - (d.waterRows ?? 0);
    forEachCellInRect(r, (x, y, i) => {
      w.terrain[i] = y >= waterFrom ? Terrain.Water : Terrain.Lot;
      w.district[i] = di + 1;
    });
    const a = d.altfeuer.site;
    if (id === 'laternenviertel') {
      site({ id: 'leuchtfeuer', kind: 'leuchtfeuer', rect: { x: a.x, y: a.y, w: 3, h: 3 }, district: id });
      site({ id: 'unterschlupf', kind: 'unterschlupf', rect: { x: a.x + 5, y: a.y, w: 3, h: 3 }, district: id });
      w.deposits.push({ id: 0, kind: 'schrotthalde', rect: { x: a.x - 5, y: a.y, w: 2, h: 2 }, richness: 1, district: id });
    } else {
      site({ id: 'altfeuer_' + id, kind: 'altfeuer', rect: { x: a.x, y: a.y, w: 3, h: 3 }, district: id });
    }
    let mx = r.x + 2;
    for (const mp of Object.values(content.megaprojects)) {
      if (mp.district !== id) continue;
      site({ id: mp.id, kind: mp.kind === 'wunder' ? 'wunder' : 'megaproject', rect: { x: mx, y: r.y + 2, w: mp.size[0], h: mp.size[1] }, district: id, ref: mp.id });
      mx += mp.size[0] + 1;
    }
    if (id === 'wabe') {
      for (let deck = 0; deck < 3; deck++) {
        for (let col = 0; col < 4; col++) {
          site({
            id: 'slot_' + col + '_' + deck, kind: 'wabenslot', district: id, slot: { col, deck },
            rect: { x: r.x + 4 + col * 3, y: r.y + r.h - 6 - deck * 3, w: 3, h: 3 },
            unlock: { megaproject: 'mp_wabenkern', stage: 4 + deck },
          });
        }
      }
    }
    if (id === 'anker') site({ id: 'kranzempfaenger', kind: 'kranzempfaenger', rect: { x: r.x + r.w - 7, y: r.y + r.h - 7, w: 4, h: 4 }, district: id });
    for (let n = 0; n < d.counts.quellen; n++) {
      w.quellen.push({ id: 'q_' + id + '_' + n, x: r.x + r.w - 4 - n * 7, y: r.y + 3, strength: ((n % 3) + 1) as 1 | 2 | 3, district: id });
    }
  });
  return w;
}

function rectCells(r: CellRect): { x: number; y: number; ok: boolean }[] {
  const cells: { x: number; y: number; ok: boolean }[] = [];
  forEachCellInRect(r, (x, y) => cells.push({ x, y, ok: true }));
  return cells;
}

const NO_RUIN: RuinSite = { id: -1, archetype: '', rect: { x: 0, y: 0, w: 0, h: 0 }, height: 0, district: 'laternenviertel', protected: false, note: 0, variant: 0 };
const NO_SITE: FixedSite = { id: '', kind: 'megaproject', rect: { x: 0, y: 0, w: 0, h: 0 }, district: 'laternenviertel' };

// ------------------------------------------------------------------------------------------------ city

function addBuilding(ctx: SimContext, type: BuildingId, x: number, y: number, rot: Rot, extra: Partial<BuildingInst> = {}): BuildingInst {
  const { state, derived, content } = ctx;
  const inst: BuildingInst = { id: state.buildings.nextId++, type, x, y, rot, level: 1, state: 'active', builtAt: ctx.tick, variant: 0, ...extra };
  state.buildings.list.push(inst);
  derived.buildingIndex.set(inst.id, inst);
  forEachCellInRect(footprintRect(content.buildings[type].size, x, y, rot), (_x, _y, i) => { derived.occupancy[i] = inst.id; });
  return inst;
}

function removeBuilding(ctx: SimContext, inst: BuildingInst): void {
  const { state, derived, content } = ctx;
  const rect = footprintRect(content.buildings[inst.type].size, inst.x, inst.y, inst.rot);
  forEachCellInRect(rect, (_x, _y, i) => { if (derived.occupancy[i] === inst.id) derived.occupancy[i] = -1; });
  state.buildings.list = state.buildings.list.filter((b) => b !== inst);
  derived.buildingIndex.delete(inst.id);
  ctx.emit({ type: 'building/removed', id: inst.id, building: inst.type, rect });
}

export function neutralCityQueries(ctx: SimContext): CityQueries {
  const { state, derived, content } = ctx;
  const at = (x: number, y: number): BuildingInst | null => {
    if (!inMap(x, y)) return null;
    const v = derived.occupancy[idx(x, y)]!;
    return v >= 0 ? derived.buildingIndex.get(v) ?? null : null;
  };
  return {
    canPlace: (building, x, y, rot) => {
      const rect = footprintRect(content.buildings[building].size, x, y, rot);
      return { ok: true, rect, cells: rectCells(rect) };
    },
    buildList: () => (Object.keys(content.buildings) as BuildingId[]).filter((id) => content.buildings[id].placement !== 'fixed').map((id) => {
      const cost = content.buildings[id].levels[0]?.cost ?? {};
      return { id, unlocked: ctx.unlocked(id), affordable: ctx.res.has(cost), cost, count: state.buildings.list.reduce((n, b) => n + (b.type === id ? 1 : 0), 0) };
    }),
    buildCost: (building) => content.buildings[building].levels[0]?.cost ?? {},
    upgradeInfo: (id) => {
      const b = derived.buildingIndex.get(id);
      const next = b ? content.buildings[b.type].levels[b.level] : undefined;
      return b && next ? { cost: next.cost, seconds: next.buildSeconds * 2, allowed: OK } : null;
    },
    convertInfo: () => null,
    refund: () => ({}),
    timer: () => null,
    crews: () => derived.city.crews,
    jobs: () => [],
    bulkInfo: () => ({ count: 0, affordable: 0, cost: {}, costAffordable: {}, seconds: 0, allowed: { ok: false, reason: 'nothing' } }),
    einzug: () => [],
    buildingAt: at,
    ruinAt: () => null,
    ruinInfo: (ruin) => ({
      site: derived.world.ruins.find((r) => r.id === ruin) ?? NO_RUIN, state: state.ruins[ruin] ?? null, yield: {}, seconds: 0,
      preserve: { cost: {}, seconds: 0, wissen: 0, aura: 'kultur' }, salvageWissen: 0, canSalvage: LOCKED, noteKey: 'ruin.note.0', landmark: null,
    }),
    landmarkInfo: (id) => ({
      state: state.landmarks[id] ?? { stage: 0, working: false }, site: derived.world.ruins.find((r) => r.landmark === id) ?? NO_RUIN,
      next: content.landmarks[id]?.stages[0] ?? null, remainingSec: 0, canSwitch: false, visible: false,
    }),
    megaprojectInfo: (id) => ({
      state: state.megaprojects.progress[id] ?? { stage: 0, delivered: {}, partsUsed: 0 }, done: false, available: false, need: {}, deliverable: {}, deed: null,
      parts: { have: state.megaprojects.parts, usable: 0, sharePerPart: content.balance.wunder.partShare },
      site: derived.world.sites.find((s) => s.ref === id) ?? NO_SITE,
    }),
    verbuende: () => content.verbuende.map((def) => ({ def, active: derived.city.verbuende.includes(def.id) })),
    activeMegaproject: () => null,
    districtInfo: (id) => {
      const lit = derived.light.litByDistrict[id];
      return {
        state: state.districts[id], litShare: lit.total > 0 ? lit.lit / lit.total : 0, reclaimedShare: 1,
        praegungen: content.praegungen.filter((p) => p.district === id).map((p) => p.id), canChoosePraegung: LOCKED, ruins: { total: 0, preserved: 0, gone: 0 },
      };
    },
    rubbleAt: () => false,
    pickupAt: (x, y) => state.pickups.list.find((p) => Math.abs(p.x - x) <= 1 && Math.abs(p.y - y) <= 1) ?? null,
    freeSlots: () => derived.world.sites.filter((s) => s.kind === 'wabenslot' && derived.occupancy[idx(s.rect.x, s.rect.y)] === -1),
  };
}

/** fakeCity: a schematic world with the two root buildings; `build/place` appends without checks; `canPlace` is always ok. */
export function simpleCitySystem(world: (content: ContentDB, seed: number) => WorldGen = simpleWorld): SimSystem<CityQueries> {
  const siteOf = (ctx: SimContext, id: string): FixedSite | undefined => ctx.derived.world.sites.find((s) => s.id === id);
  const fixed = (ctx: SimContext, type: BuildingId, site: FixedSite | undefined): void => {
    if (!site || ctx.state.buildings.list.some((b) => b.site === site.id)) return;
    const inst = addBuilding(ctx, type, site.rect.x, site.rect.y, 0, { site: site.id });
    ctx.emit({ type: 'building/placed', id: inst.id });
    ctx.emit({ type: 'building/completed', id: inst.id, level: 1 });
  };
  const build = (ctx: SimContext): void => {
    const { state, derived, content } = ctx;
    derived.world = world(content, state.seed);
    derived.occupancy.fill(-1);
    derived.buildingIndex.clear();
    for (const b of state.buildings.list) {
      derived.buildingIndex.set(b.id, b);
      forEachCellInRect(footprintRect(content.buildings[b.type].size, b.x, b.y, b.rot), (_x, _y, i) => { derived.occupancy[i] = b.id; });
    }
  };
  return {
    id: 'city',
    queries: neutralCityQueries,
    create(ctx) {
      build(ctx);
      const d = ctx.state.districts.laternenviertel;
      d.state = 'open';
      d.altfeuer = true;
      fixed(ctx, 'leuchtfeuer', siteOf(ctx, 'leuchtfeuer'));
      fixed(ctx, 'unterschlupf', siteOf(ctx, 'unterschlupf'));
      ctx.emit({ type: 'district/opened', id: 'laternenviertel' });
    },
    rebuild: build,
    onEvent(ctx, ev) {
      if (ev.type === 'quelle/tended') {
        const q = ctx.derived.world.quellen.find((x) => x.id === ev.id);
        const old = ctx.state.buildings.list.find((b) => b.site === ev.id);
        if (old) removeBuilding(ctx, old);
        if (q) {
          const inst = addBuilding(ctx, ev.mode, q.x, q.y, 0, { site: q.id });
          ctx.emit({ type: 'building/placed', id: inst.id });
          ctx.emit({ type: 'building/completed', id: inst.id, level: 1 });
        }
        return;
      }
      if (ev.type !== 'effect') return;
      const e = ev.effect;
      const { state } = ctx;
      if (e.k === 'sightDistrict') {
        if (state.districts[e.id].state === 'hidden') {
          state.districts[e.id].state = 'sighted';
          ctx.emit({ type: 'district/sighted', id: e.id });
        }
      } else if (e.k === 'openDistrict') {
        if (state.districts[e.id].state !== 'open') {
          state.districts[e.id].state = 'open';
          ctx.emit({ type: 'district/opened', id: e.id });
        }
      } else if (e.k === 'igniteAltfeuer') {
        if (!state.districts[e.id].altfeuer) {
          state.districts[e.id].altfeuer = true;
          fixed(ctx, 'altfeuer', siteOf(ctx, 'altfeuer_' + e.id));
          ctx.emit({ type: 'district/altfeuer', id: e.id });
        }
      } else if (e.k === 'beaconLevel') {
        const lf = state.buildings.list.find((b) => b.type === 'leuchtfeuer');
        if (lf && lf.level !== e.level) {
          lf.level = e.level;
          ctx.emit({ type: 'building/completed', id: lf.id, level: e.level });
        }
      } else if (e.k === 'placeFixed') {
        fixed(ctx, e.building, siteOf(ctx, e.site));
      } else if (e.k === 'wunderteil') {
        state.megaprojects.parts += e.n;
        ctx.emit({ type: 'wunderteil/found', n: e.n });
      }
    },
    commands: {
      'build/place': {
        check: (ctx, cmd) => (ctx.content.buildings[cmd.building] ? OK : { ok: false, reason: 'unknown' }),
        run: (ctx, cmd) => {
          const rect = footprintRect(ctx.content.buildings[cmd.building].size, cmd.x, cmd.y, cmd.rot);
          const slot = ctx.derived.world.sites.find((s) => s.kind === 'wabenslot' && s.rect.x === rect.x && s.rect.y === rect.y && s.rect.w === rect.w && s.rect.h === rect.h);
          const inst = addBuilding(ctx, cmd.building, cmd.x, cmd.y, cmd.rot, { variant: cmd.variant ?? 0, ...(slot ? { site: slot.id } : {}) });
          ctx.emit({ type: 'building/placed', id: inst.id });
          ctx.emit({ type: 'building/completed', id: inst.id, level: 1 });
        },
      },
      'build/upgrade': {
        check: (ctx, cmd) => {
          const b = ctx.building(cmd.id);
          if (!b) return NOT_FOUND;
          return b.level < ctx.content.buildings[b.type].levels.length ? OK : { ok: false, reason: 'max_level' };
        },
        run: (ctx, cmd) => {
          const b = ctx.building(cmd.id)!;
          b.level += 1;
          ctx.emit({ type: 'building/completed', id: b.id, level: b.level });
        },
      },
      'build/demolish': {
        check: (ctx, cmd) => (ctx.building(cmd.id) ? OK : NOT_FOUND),
        run: (ctx, cmd) => removeBuilding(ctx, ctx.building(cmd.id)!),
      },
      'build/pause': {
        check: (ctx, cmd) => (ctx.building(cmd.id) ? OK : NOT_FOUND),
        run: (ctx, cmd) => {
          const b = ctx.building(cmd.id)!;
          b.state = cmd.paused ? 'paused' : 'active';
          ctx.emit({ type: 'building/paused', id: b.id, paused: cmd.paused });
        },
      },
    },
  };
}

// ------------------------------------------------------------------------------------------------ light

const SIMPLE_BATTERY = 1000;

function simpleField(ctx: SimContext): void {
  const { derived, state } = ctx;
  const L = derived.light;
  const open = DISTRICTS.map((d) => state.districts[d].state === 'open');
  for (const d of DISTRICTS) L.litByDistrict[d] = { lit: 0, total: 0 };
  let lit = 0;
  for (let i = 0; i < MAP_W * MAP_H; i++) {
    const di = derived.world.district[i]! - 1;
    const on = di >= 0 && open[di] === true;
    L.sum[i] = on ? 2 : 0;
    L.level[i] = on ? 2 : 0;
    if (on) L.explored[i] = 1;
    if (di >= 0) {
      const e = L.litByDistrict[DISTRICTS[di]!];
      e.total++;
      if (on) e.lit++;
    }
    if (on) lit++;
  }
  L.litCells = lit;
  L.litScore = lit;
  L.version++;
  derived.energy.capacity = SIMPLE_BATTERY;
}

export function neutralLightQueries(ctx: SimContext): LightQueries {
  const { state, derived, content } = ctx;
  const level = (x: number, y: number): 0 | 1 | 2 | 3 => (inMap(x, y) ? (derived.light.level[idx(x, y)] as 0 | 1 | 2 | 3) : 0);
  const quelleState = (id: string): QuelleState => state.light.quellen[id] ?? { progress: 0, mode: 'offen', target: 'siegeln', changedDay: -1 };
  return {
    levelAt: level,
    exploredAt: (x, y) => inMap(x, y) && derived.light.explored[idx(x, y)] === 1,
    preview: (building, lv) => ({ connected: true, newlyLit: 0, newlyRevealed: 0, radius: content.buildings[building].levels[Math.max(0, lv - 1)]?.light?.dim ?? 0 }),
    energy: () => {
      const e = derived.energy;
      return {
        supply: e.supply, demand: e.demand, lightDemand: e.lightDemand, buildingDemand: e.buildingDemand, stored: state.light.battery, capacity: e.capacity,
        net: e.supply - e.demand, shortage: e.shortage, nightFirm: e.nightFirm, nightDemand: e.demand,
      };
    },
    forecast: () => ({ ok: true, deficitLd: 0, emptyInSec: null }),
    forecastWith: () => ({ ok: true, deficitLd: 0 }),
    source: (id) => derived.light.source.get(id) ?? null,
    pressure: (district) => content.districts[district].pBase,
    quellen: () => derived.world.quellen.map((q) => ({
      id: q.id, x: q.x, y: q.y, strength: q.strength, district: q.district, visible: derived.light.explored[idx(q.x, q.y)] === 1,
      state: quelleState(q.id), progress: 0, holding: false, holdsTonight: true, canConvert: LOCKED,
    })),
    flood: () => ({ forecastDay: null, active: state.light.flood.active, kind: 'flut' }),
    weather: () => null,
    stimmung: (district) => ({ mode: state.light.stimmung[district]?.mode ?? 'strahl', canChange: LOCKED }),
    dunkelstunde: () => ({ active: false, remainingSec: 0, window: null, allowed: LOCKED }),
    guarded: () => false,
    saumCells: (max) => {
      const out: { x: number; y: number }[] = [];
      for (const d of DISTRICTS) {
        if (state.districts[d].state !== 'open') continue;
        const r = content.districts[d].rect;
        for (let x = r.x; x < r.x + r.w && out.length < max; x++) out.push({ x, y: r.y });
        for (let y = r.y + 1; y < r.y + r.h && out.length < max; y++) out.push({ x: r.x + r.w - 1, y });
        for (let x = r.x + r.w - 2; x >= r.x && out.length < max; x--) out.push({ x, y: r.y + r.h - 1 });
        for (let y = r.y + r.h - 2; y > r.y && out.length < max; y--) out.push({ x: r.x, y });
      }
      return out;
    },
  };
}

/** fakeLight: every cell of every open district has level 2 and is explored; the battery is full; no Rückzug. */
export function simpleLightSystem(): SimSystem<LightQueries> {
  return {
    id: 'light',
    queries: neutralLightQueries,
    create(ctx) {
      ctx.state.light.battery = SIMPLE_BATTERY;
    },
    rebuild(ctx) {
      if (ctx.state.light.explored) ctx.derived.light.explored.set(unpackBits(ctx.state.light.explored, MAP_W * MAP_H));
      simpleField(ctx);
    },
    onEvent(ctx, ev) {
      if (ev.type !== 'district/opened') return;
      const before = ctx.derived.light.litCells;
      simpleField(ctx);
      const rect = ctx.content.districts[ev.id].rect;
      const n = ctx.derived.light.litCells - before;
      ctx.emit({ type: 'light/changed', rect, newlyLit: n, newlyRevealed: n });
    },
    beforeSave(ctx) {
      ctx.state.light.explored = packBits(ctx.derived.light.explored);
    },
  };
}

// ------------------------------------------------------------------------------------------------ economy

const SIMPLE_CAP = 10_000;
const SIMPLE_WORKFORCE = 50;
const SIMPLE_HELPERS = 4;

function simpleEcon(ctx: SimContext): void {
  const { state, derived, content } = ctx;
  const E = derived.econ;
  for (const r of RESOURCES) E.caps[r] = Infinity;
  for (const g of GOODS) E.caps[g] = SIMPLE_CAP;
  E.caps.funken = content.balance.funken.cap;
  E.building.clear();
  let capacity = 0;
  let comfort = 0;
  for (const b of state.buildings.list) {
    const lv = content.buildings[b.type].levels[Math.max(0, b.level - 1)];
    if (!lv) continue;
    if (lv.housing) {
      capacity += lv.housing.capacity;
      comfort += lv.housing.capacity * lv.housing.comfort;
    }
    if (lv.workers > 0 || lv.produces || lv.generates) E.building.set(b.id, { eff: b.state === 'paused' ? 0 : 1, status: b.state === 'paused' ? 'paused' : 'ok', workers: lv.workers });
  }
  E.workforce = { total: SIMPLE_WORKFORCE, employed: SIMPLE_WORKFORCE - SIMPLE_HELPERS, needed: SIMPLE_WORKFORCE - SIMPLE_HELPERS };
  E.housing = { capacity, avgComfort: capacity > 0 ? comfort / capacity : 0 };
}

export function neutralEconomyQueries(ctx: SimContext): EconomyQueries {
  const { state, derived, content } = ctx;
  return {
    resource: (id) => {
      const r = derived.econ.rates[id];
      return { amount: state.res[id] ?? 0, cap: derived.econ.caps[id], prod: r.prod, cons: r.cons, net: r.prod - r.cons, etaSec: null };
    },
    producers: () => [],
    building: (id) => {
      const b = derived.buildingIndex.get(id);
      if (!b) return null;
      const lv = content.buildings[b.type].levels[Math.max(0, b.level - 1)];
      const e = derived.econ.building.get(id);
      return {
        status: e?.status ?? 'ok', efficiency: e?.eff ?? 1, factors: { light: 1, workers: 1, inputs: 1, energy: 1, mood: 1, bonus: 1 },
        produces: lv?.produces ?? {}, consumes: lv?.consumes ?? {}, workers: { have: lv?.workers ?? 0, need: lv?.workers ?? 0 }, boosted: false,
      };
    },
    workforce: () => ({ ...derived.econ.workforce, helpers: Math.max(0, derived.econ.workforce.total - derived.econ.workforce.employed) }),
    housing: () => ({ capacity: derived.econ.housing.capacity, residents: state.pop.residents, avgComfort: derived.econ.housing.avgComfort, waiting: state.pop.waiting }),
    zuversicht: () => ({ value: state.pop.zuversicht, target: state.pop.zuversicht, band: state.pop.band, parts: [{ key: 'base', value: state.pop.zuversicht }] }),
    wissenRate: () => 0,
    research: (id) => {
      const def = content.research.find((r) => r.id === id);
      const done = state.research.done.includes(id);
      const queued = state.research.queue.indexOf(id);
      return {
        state: done ? 'done' : queued === 0 ? 'active' : queued > 0 ? 'queued' : 'available', cost: def?.cost ?? 0, progress: queued === 0 ? state.research.progress : 0,
        level: state.research.refine[id] ?? 0, missing: [], needsBlueprint: false, etaSec: null,
      };
    },
    researchQueue: () => ({ queue: state.research.queue, max: content.balance.research.queue, suggestion: null }),
    datenkerne: () => ({ have: state.res.datenkerne, reserved: 0, free: state.res.datenkerne }),
    wissenSources: () => [],
    schub: () => ({ cost: content.balance.funken.schub.base, count: 0, active: false, allowed: LOCKED }),
    geistesblitz: () => ({ wissen: 0, cost: content.balance.funken.geistesblitz.cost, allowed: LOCKED }),
    pinned: () => state.pinned,
    hudResources: () => {
      const out: ResourceId[] = state.pinned ? [state.pinned] : [];
      for (const g of GOODS) if (out.length < 3 && !out.includes(g)) out.push(g);
      return out;
    },
    workforceImpact: () => ({ before: 1, after: 1, unstaffed: [] }),
    trade: () => ({ unlocked: ctx.feature('trade'), ratio: Math.max(content.balance.trade.minRatio, content.balance.trade.ratio), volumeLeft: 0, offers: state.trade.offers }),
    tradeQuote: () => ({ receive: 0, allowed: LOCKED }),
    edicts: () => ({ slots: 0, active: state.edicts.active, available: [], canChange: false }),
    rank: () => ({ rank: state.rank, leuchtkraft: derived.econ.leuchtkraft, next: content.balance.rank.lkPerRankSq * (state.rank + 1) * (state.rank + 1), parts: [] }),
    funken: () => ({ value: state.res.funken, cap: derived.econ.caps.funken }),
    ruecklage: () => ({ bundle: state.offline.ruecklage, empty: Object.keys(state.offline.ruecklage).length === 0 }),
    achievement: (id) => ({ done: state.achievements[id] !== undefined, at: state.achievements[id] ?? null }),
  };
}

/** fakeEconomy: caps 10 000 per good, workforce 50 with 4 Helfer, Zuversicht 60, eff 1 everywhere, no Funken gains. */
export function simpleEconomySystem(): SimSystem<EconomyQueries> {
  return {
    id: 'economy',
    queries: neutralEconomyQueries,
    create(ctx) {
      ctx.state.pop.zuversicht = 60;
    },
    rebuild: simpleEcon,
    onEvent(ctx, ev) {
      if (ev.type.startsWith('building/')) simpleEcon(ctx);
      if (ev.type === 'effect' && ev.effect.k === 'residents') {
        ctx.state.pop.residents += ev.effect.n;
        ctx.state.pop.byKind.lichtsucher += ev.effect.n;
        ctx.emit({ type: 'pop/arrived', n: ev.effect.n, kind: 'lichtsucher' });
      }
    },
  };
}

// ------------------------------------------------------------------------------------------------ narrative

export function neutralNarrativeQueries(ctx: SimContext): NarrativeQueries {
  const { state, content } = ctx;
  const noSpecialist: SpecialistState = { level: 1, xp: 0, at: null, status: null, statusUntil: 0, restUntil: 0, faehrte: 0 };
  const title = (): string => (state.settings.title === 'lichtwartin' ? 'Lichtwartin' : 'Lichtwart');
  return {
    nodes: () => [],
    forecast: () => ({ durationSec: 0, cost: {}, licht: 0, proviant: 0, allowed: LOCKED, risk: 'niedrig', preview: null }),
    teams: () => ({ slots: 1, used: state.expeditions.active.length, resting: 0, crewAvailable: 0, crewCap: 0, postTier: 0, gearTier: 0 }),
    expedition: () => null,
    pendingEvent: () => null,
    outcomeText: () => ({ text: '', effects: [] }),
    specialist: (id) => ({ def: content.specialists[id], state: state.specialists[id] ?? noSpecialist, joined: !!state.specialists[id], xpNext: 0, available: false }),
    chapter: () => ({
      chapter: state.story.chapter, complete: false,
      gates: (content.chapters[state.story.chapter]?.gates ?? []).map((g) => ({ id: g.id, done: state.story.gatesDone.includes(g.id), focus: g.focus })),
    }),
    echo: (index) => ({ ref: state.story.echos[index] ?? { k: 'alltag', seed: 0, read: true, faded: false }, title: '', place: '', body: '', thread: '', carrier: '' }),
    inbox: () => [],
    kiName: () => 'Docht',
    tokens: () => ({ KI: 'Docht', Titel: title(), Stadt: state.settings.name }),
    endings: () => ENDING_IDS.map((id) => ({ id, available: false, hint: null })),
    assembly: () => {
      const mood = {} as Record<EndingId, number>;
      for (const id of ENDING_IDS) mood[id] = 0;
      return { state: state.story.assembly, canCall: LOCKED, speakers: [], mood };
    },
    nightTalk: () => ({ available: false, bindung: state.flags.kandela_bindung ?? 0, allowed: LOCKED }),
    nachleuchten: () => null,
    catchUp: () => null,
    tutorial: () => null,
    legacy: () => ({ points: state.legacy.points, perks: content.legacyPerks.map((def) => ({ def, owned: state.legacy.perks.includes(def.id) })), eide: content.eide }),
    chronik: () => [],
  };
}

/** fakeNarrative: a fixed chapter, no expeditions, no dialogues. With `applyStart` it applies that chapter's onStart effects once (foundation sandbox). */
export function simpleNarrativeSystem(opts: { chapter: number; applyStart?: boolean } = { chapter: 1 }): SimSystem<NarrativeQueries> {
  return {
    id: 'narrative',
    queries: neutralNarrativeQueries,
    create(ctx) {
      ctx.state.story.chapter = opts.chapter;
      if (opts.applyStart) ctx.apply(ctx.content.chapters[opts.chapter]?.onStart ?? [], 'chapter');
    },
  };
}

/** District id of a cell in a WorldGen (helper shared by the simple systems and tests). */
export function districtOfCell(world: WorldGen, x: number, y: number): DistrictId | null {
  if (!inMap(x, y)) return null;
  const v = world.district[idx(x, y)]!;
  return v > 0 ? DISTRICTS[v - 1] ?? null : null;
}
