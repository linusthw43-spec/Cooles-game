// The integer light field and the network (ARCHITECTURE 12.2, GAME_DESIGN 6.1-6.3).
// Every recompute is a full one (well under the 4 ms budget), so "full" and "incremental" results cannot differ.
import { DISTRICTS, EPS, MAP_W, centerCell, footprintRect, forEachCellInRadius, forEachCellInRect, idx, rectCenter } from '../../core';
import type { CellRect, DistrictId, FixedSite, QuelleState, SimContext, SourceMode, StatScope } from '../../core';
import { writeDraws } from './energy';
import { CELLS, ROOT_TYPES, dunkelstundeActive, ext, hasDaemmer, isBuilt, lightSpecOf, nightModeDepth, runtimeOf } from './runtime';
import type { Runtime, Src } from './runtime';

export function levelOfSum(sum: number): 0 | 1 | 2 | 3 {
  return sum <= 0 ? 0 : sum === 1 ? 1 : sum <= 3 ? 2 : 3;
}

export function quelleState(ctx: SimContext, id: string): QuelleState | null {
  return ctx.state.light.quellen[id] ?? null;
}

/** An untended Quelle (it still subtracts light while the Dämmer exists). */
export function quelleOpen(ctx: SimContext, id: string): boolean {
  const s = ctx.state.light.quellen[id];
  return !s || s.mode === 'offen';
}

/** The condition of a target at a given light level: Strahlend for sealing, Zwielicht or Hell for bedding. */
export function targetHolds(target: 'siegeln' | 'betten', level: number): boolean {
  return target === 'siegeln' ? level === 3 : level === 1 || level === 2;
}

export function scopeOf(district: DistrictId | null, building: Src['type'], instance?: number): StatScope {
  const scope: StatScope = { building };
  if (district) scope.district = district;
  if (instance !== undefined) scope.instance = instance;
  return scope;
}

/** The binding radius rule of 5.3: r_k = spec.k > 0 ? spec.k + stat('lightRadius') : 0. */
export function radiusOf(k: number, bonus: number): number {
  return k > 0 ? Math.max(0, k + bonus) : 0;
}

/** Cells of the wabenslot sites sharing an edge (in the slot grid) with the given site; by id, or by the rect a placement would cover exactly. */
export function slotNeighbourCells(ctx: SimContext, siteId: string | undefined, rect?: CellRect): number[] | null {
  if (!siteId && !rect) return null;
  const sites = ctx.derived.world.sites;
  const own = sites.find((s) => s.kind === 'wabenslot' && s.slot
    && (siteId ? s.id === siteId : !!rect && s.rect.x === rect.x && s.rect.y === rect.y && s.rect.w === rect.w && s.rect.h === rect.h));
  if (!own || !own.slot) return null;
  const cells: number[] = [];
  for (const s of sites as FixedSite[]) {
    if (s.kind !== 'wabenslot' || !s.slot || s === own) continue;
    if (Math.abs(s.slot.col - own.slot.col) + Math.abs(s.slot.deck - own.slot.deck) !== 1) continue;
    forEachCellInRect(s.rect, (_x, _y, i) => { cells.push(i); });
  }
  return cells;
}

function collectSources(ctx: SimContext, rt: Runtime): void {
  const { state, content } = ctx;
  const list: Src[] = [];
  for (const b of state.buildings.list) {
    if (!isBuilt(b)) continue;
    const spec = lightSpecOf(ctx, b.type, b.level);
    if (!spec) continue;
    const rect = footprintRect(content.buildings[b.type].size, b.x, b.y, b.rot);
    const { cx, cy } = rectCenter(rect);
    const c = centerCell(rect);
    const district = ctx.districtAt(c.x, c.y);
    const scope = scopeOf(district, b.type, b.id);
    const bonus = ctx.stat('lightRadius', 0, scope);
    const root = ROOT_TYPES.includes(b.type);
    list.push({
      id: b.id, type: b.type, district, cx, cy, ci: idx(c.x, c.y), spec, root, paused: !root && b.state === 'paused',
      rCore: radiusOf(spec.core, bonus), rBright: radiusOf(spec.bright, bonus), rDim: radiusOf(spec.dim, bonus),
      baseDraw: root ? 0 : Math.max(0, ctx.stat('lightDraw', spec.draw, scope)),
      slotCells: spec.slotBoost ? slotNeighbourCells(ctx, b.site) : null,
      guarded: false, nominalDepth: -1, nightLit: false, mode: 'getrennt', depth: -1,
    });
  }
  list.sort((a, b) => a.id - b.id);
  rt.sources = list;
  rt.byId.clear();
  for (const s of list) rt.byId.set(s.id, s);
}

/** Radius of the lit disc of a source in a given mode (0 = it lights nothing around itself). */
export function reachOf(s: { rCore: number; rBright: number; rDim: number }, dimmed: boolean): number {
  const full = Math.max(s.rCore, s.rBright, s.rDim);
  if (full <= 0) return 0;
  return dimmed ? Math.max(1, s.rDim - 2) : full;
}

/** Adds one source to `work`: 3 / 2 / 1 by ring (the highest of the three), or a flat 1 on the reduced disc when dimmed. */
export function stampSource(work: Int16Array, s: Pick<Src, 'cx' | 'cy' | 'rCore' | 'rBright' | 'rDim' | 'slotCells' | 'spec'>, dimmed: boolean): void {
  const reach = reachOf(s, dimmed);
  if (reach > 0) {
    if (dimmed) {
      forEachCellInRadius(s.cx, s.cy, reach, (_x, _y, i) => { work[i]! += 1; });
    } else {
      const c2 = s.rCore > 0 ? (s.rCore + 0.5) * (s.rCore + 0.5) + 1e-9 : -1;
      const b2 = s.rBright > 0 ? (s.rBright + 0.5) * (s.rBright + 0.5) + 1e-9 : -1;
      const d2 = s.rDim > 0 ? (s.rDim + 0.5) * (s.rDim + 0.5) + 1e-9 : -1;
      forEachCellInRadius(s.cx, s.cy, reach, (_x, _y, i, dd) => { work[i]! += dd <= c2 ? 3 : dd <= b2 ? 2 : dd <= d2 ? 1 : 0; });
    }
  }
  if (s.slotCells && s.spec.slotBoost) {
    const boost = dimmed ? Math.min(1, s.spec.slotBoost) : s.spec.slotBoost;
    for (const i of s.slotCells) work[i]! += boost;
  }
}

function subtractQuellen(ctx: SimContext, work: Int16Array): void {
  if (!hasDaemmer(ctx)) return;
  const [r0, r1] = ctx.balance.quelle.radius;
  const inner = (r0 + 0.5) * (r0 + 0.5) + 1e-9;
  for (const q of ctx.derived.world.quellen) {
    if (!quelleOpen(ctx, q.id)) continue;
    const reach = q.strength >= 2 ? Math.max(r0, r1) : r0;
    forEachCellInRadius(q.x + 0.5, q.y + 0.5, reach, (_x, _y, i, d2) => { work[i]! -= d2 <= inner ? q.strength : 1; });
    work[idx(q.x, q.y)]! += q.strength - 1;          // "im Auge ist es still": the own cell always counts 1
  }
}

/** One network pass. `actual` false: every source at full power (nominal depths). `actual` true: with the modes already stored in `s.mode`. */
function runPass(ctx: SimContext, rt: Runtime, actual: boolean): void {
  const work = rt.work;
  const district = ctx.derived.world.district;
  const open = rt.openIdx;
  work.fill(0);
  subtractQuellen(ctx, work);
  let pending: Src[] = [];
  for (const s of rt.sources) {
    if (s.root) {
      stampSource(work, s, false);
      s.nominalDepth = 0;
      s.depth = 0;
      s.mode = 'voll';
      continue;
    }
    const want: SourceMode = actual ? s.mode : s.paused ? 'aus' : 'voll';
    if (want === 'aus') {
      if (actual) s.depth = -1;
      else s.nominalDepth = -1;
      continue;
    }
    pending.push(s);
  }
  for (let round = 1; pending.length > 0; round++) {
    const reached: Src[] = [];
    const rest: Src[] = [];
    for (const s of pending) {
      if (open[district[s.ci]!] === 1 && work[s.ci]! >= 1) reached.push(s);
      else rest.push(s);
    }
    if (reached.length === 0) break;
    for (const s of reached) {
      stampSource(work, s, actual && s.mode === 'gedimmt');
      if (actual) s.depth = round;
      else s.nominalDepth = round;
    }
    pending = rest;
  }
  for (const s of pending) {
    if (actual) {
      s.depth = -1;
      s.mode = 'getrennt';
    } else {
      s.nominalDepth = -1;
    }
  }
}

function levelInWork(ctx: SimContext, rt: Runtime, x: number, y: number): number {
  const i = idx(x, y);
  const dv = ctx.derived.world.district[i]!;
  if (dv === 0 || rt.openIdx[dv] !== 1) return 0;
  const lv = levelOfSum(rt.work[i]!);
  return lv === 3 && rt.kerzeIdx[dv] === 1 ? 2 : lv;
}

/** Hüterlichter and the Rückzug order, from the nominal pass. */
function computeGuardsAndOrder(ctx: SimContext, rt: Runtime): void {
  const guards: { x: number; y: number }[] = [];
  if (hasDaemmer(ctx)) {
    for (const q of ctx.derived.world.quellen) {
      const st = quelleState(ctx, q.id);
      if (!st || st.mode !== 'offen') continue;
      if (st.progress > 0 || targetHolds(st.target, levelInWork(ctx, rt, q.x, q.y))) guards.push({ x: q.x + 0.5, y: q.y + 0.5 });
    }
  }
  const gr = ctx.balance.quelle.guardRadius + 0.5;
  const gr2 = gr * gr + 1e-9;
  const cand: Src[] = [];
  for (const s of rt.sources) {
    s.guarded = false;
    if (s.root) continue;
    for (const g of guards) {
      const dx = s.cx - g.x;
      const dy = s.cy - g.y;
      if (dx * dx + dy * dy <= gr2) {
        s.guarded = true;
        break;
      }
    }
    if (!s.paused && s.nominalDepth >= 0 && s.baseDraw > EPS) cand.push(s);
  }
  cand.sort((a, b) => (b.nominalDepth - a.nominalDepth) || (b.id - a.id));
  rt.orderU = cand.filter((s) => !s.guarded);
  rt.orderG = cand.filter((s) => s.guarded);
}

/** Number of Rückzug steps currently applied, clamped to what the present order allows. */
export function retreatSteps(ctx: SimContext, rt: Runtime): number {
  return Math.max(0, Math.min(ext(ctx, 'retreat'), 2 * (rt.orderU.length + rt.orderG.length)));
}

/** Mode each source should have before connectivity is checked: Rückzug steps, night mode, Dunkelstunde. Returns true if any differs from full power. */
function assignModes(ctx: SimContext, rt: Runtime): boolean {
  const n = retreatSteps(ctx, rt);
  const u = rt.orderU.length;
  const g = rt.orderG.length;
  const nightDepth = nightModeDepth(ctx, ctx.phase === 'nacht');
  const dark = dunkelstundeActive(ctx);
  let forced = false;
  for (const s of rt.sources) {
    if (!s.root) s.mode = s.paused ? 'aus' : 'voll';
  }
  const step = (list: Src[], dimFrom: number, offFrom: number): void => {
    for (let j = 0; j < list.length; j++) {
      const s = list[j]!;
      if (n > offFrom + j) s.mode = 'aus';
      else if (n > dimFrom + j) s.mode = 'gedimmt';
    }
  };
  step(rt.orderU, 0, u);
  step(rt.orderG, 2 * u, 2 * u + g);
  for (const s of rt.sources) {
    if (s.root) continue;
    if (s.mode !== 'voll') {
      if (!s.paused) forced = true;
      continue;
    }
    const night = !s.guarded && s.baseDraw > EPS && s.nominalDepth >= nightDepth;
    if (night || dark) {
      s.mode = 'gedimmt';
      forced = true;
    }
  }
  return forced;
}

/**
 * Which sources still hang on the network tonight once the night mode has dimmed its sources: a dimmed source lights a smaller disc,
 * so what hangs beyond it is `getrennt` and draws nothing. The forecast counts only these. Runs after the field is final (it reuses `work`).
 */
function nightReach(ctx: SimContext, rt: Runtime): void {
  const depth = nightModeDepth(ctx, true);
  if (depth === Infinity) {
    for (const s of rt.sources) s.nightLit = s.root || (!s.paused && s.nominalDepth >= 0);
    return;
  }
  const saved = rt.sources.map((s) => [s.mode, s.depth] as const);
  for (const s of rt.sources) {
    if (s.root) continue;
    s.mode = s.paused ? 'aus' : !s.guarded && s.baseDraw > EPS && s.nominalDepth >= depth ? 'gedimmt' : 'voll';
  }
  runPass(ctx, rt, true);
  rt.sources.forEach((s, i) => {
    s.nightLit = s.mode === 'voll' || s.mode === 'gedimmt';
    s.mode = saved[i]![0];
    s.depth = saved[i]![1];
  });
}

export interface RecomputeOptions { silent: boolean; reveal: boolean }

/** Full recompute of sources, network, field and the derived light slice. Emits light/changed and light/source unless silent. */
export function recomputeField(ctx: SimContext, rt: Runtime, opts: RecomputeOptions): void {
  const { state, derived } = ctx;
  const L = derived.light;
  rt.fieldDirty = false;
  rt.modelDirty = true;

  DISTRICTS.forEach((d, i) => {
    rt.openIdx[i + 1] = state.districts[d].state === 'open' ? 1 : 0;
    rt.kerzeIdx[i + 1] = state.light.stimmung[d]?.mode === 'kerze' ? 1 : 0;
  });

  const oldModes = new Map<number, SourceMode>();
  for (const [id, e] of L.source) oldModes.set(id, e.mode);

  collectSources(ctx, rt);
  runPass(ctx, rt, false);
  computeGuardsAndOrder(ctx, rt);
  if (assignModes(ctx, rt)) {
    runPass(ctx, rt, true);
  } else {
    for (const s of rt.sources) {
      if (s.root) continue;
      s.depth = s.nominalDepth;
      s.mode = s.paused ? 'aus' : s.nominalDepth >= 0 ? 'voll' : 'getrennt';
    }
  }

  // ---- finalize: levels, explored, per-district shares, change rect
  const work = rt.work;
  const dist = derived.world.district;
  const open = rt.openIdx;
  const kerze = rt.kerzeIdx;
  const litBy = new Int32Array(DISTRICTS.length + 1);
  const totalBy = new Int32Array(DISTRICTS.length + 1);
  let minX = MAP_W;
  let minY = CELLS;
  let maxX = -1;
  let maxY = -1;
  let newlyLit = 0;
  let newlyRevealed = 0;
  let lit = 0;
  let score = 0;
  let touched = false;
  for (let i = 0; i < CELLS; i++) {
    const dv = dist[i]!;
    let sum = 0;
    let lv = 0;
    if (dv !== 0) {
      totalBy[dv]!++;
      if (open[dv] === 1) {
        const w = work[i]!;
        sum = w > 127 ? 127 : w < -128 ? -128 : w;
        lv = levelOfSum(sum);
        if (lv === 3 && kerze[dv] === 1) lv = 2;
      }
    }
    if (L.sum[i] !== sum) {
      L.sum[i] = sum;
      touched = true;
    }
    const old = L.level[i]!;
    let mark = false;
    if (old !== lv) {
      L.level[i] = lv;
      mark = true;
      if (old === 0) newlyLit++;
    }
    if (lv >= 1) {
      lit++;
      litBy[dv]!++;
      score += lv === 1 ? 0.5 : lv === 2 ? 1 : 1.5;
      if (opts.reveal && L.explored[i] === 0) {
        L.explored[i] = 1;
        newlyRevealed++;
        mark = true;
      }
    }
    if (mark) {
      const x = i % MAP_W;
      const y = (i - x) / MAP_W;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  DISTRICTS.forEach((d, i) => {
    L.litByDistrict[d] = { lit: litBy[i + 1]!, total: totalBy[i + 1]! };
  });
  L.litCells = lit;
  L.litScore = score;
  const changed = maxX >= 0;
  if (changed || touched) L.version++;

  // ---- derived source table
  L.source.clear();
  let lamps = false;
  for (const s of rt.sources) {
    const lit1 = s.mode === 'voll' || s.mode === 'gedimmt';
    L.source.set(s.id, { mode: s.mode, depth: s.depth, draw: 0, spec: s.spec });
    if (s.type === 'zehrlampe' && lit1) lamps = true;
    if (!opts.silent && oldModes.has(s.id) && oldModes.get(s.id) !== s.mode) ctx.emit({ type: 'light/source', id: s.id, mode: s.mode });
  }
  if (lamps) rt.blassDirty = true;
  writeDraws(ctx, rt);                                     // the draw column is current as soon as the field is (pressure follows the lit share)
  nightReach(ctx, rt);

  if (!opts.silent && changed) {
    const ev = { type: 'light/changed' as const, rect: { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 }, newlyLit, newlyRevealed };
    ctx.emit(rt.from ? { ...ev, from: rt.from } : ev);
  }
  rt.from = null;
}

/** Lazy refresh used by the tick, the queries and beforeSave. */
export function ensureField(ctx: SimContext): Runtime {
  const rt = runtimeOf(ctx);
  if (rt.fieldDirty) recomputeField(ctx, rt, { silent: false, reveal: true });
  return rt;
}
