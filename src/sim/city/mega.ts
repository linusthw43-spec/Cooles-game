// sim-city: megaprojects and Wunder. Deliveries, deeds, the pinned standing order and Wunderteile.
import { EPS, GOODS, MEGAPROJECT_IDS } from '../../core';
import type { Bundle, Command, CommandHandler, CommandResult, MegaprojectDef, MegaprojectId, MegaprojectState, SimContext } from '../../core';
import { OK, PIN_KEEP_SHARE, addInto, bundleKeys, extGet, extSet, isEmpty, no, rt, seValue } from './rt';
import { placeFixed } from './buildings';

type Handler<T extends Command['type']> = CommandHandler<Extract<Command, { type: T }>>;

const FLOW_SECONDS = 60;

export function mpState(ctx: SimContext, id: MegaprojectId): MegaprojectState {
  return ctx.state.megaprojects.progress[id] ?? { stage: 0, delivered: {}, partsUsed: 0 };
}

function mpWrite(ctx: SimContext, id: MegaprojectId): MegaprojectState {
  const p = ctx.state.megaprojects.progress;
  return p[id] ?? (p[id] = { stage: 0, delivered: {}, partsUsed: 0 });
}

export function mpDone(ctx: SimContext, def: MegaprojectDef): boolean {
  return mpState(ctx, def.id).stage >= def.stages.length;
}

/** Deliveries may start: the district is open, the chapter is reached and `requires` holds. */
export function mpAvailable(ctx: SimContext, def: MegaprojectDef): boolean {
  if (!ctx.districtOpen(def.district)) return false;
  if (def.kind === 'chapter' && ctx.state.story.chapter < def.chapter) return false;
  return ctx.req(def.requires);
}

/** Goods still missing for the current stage. */
export function mpNeed(ctx: SimContext, def: MegaprojectDef): Bundle {
  const st = mpState(ctx, def.id);
  const stage = def.stages[st.stage];
  const out: Bundle = {};
  if (!stage) return out;
  for (const r of bundleKeys(stage.cost)) {
    const lack = (stage.cost[r] ?? 0) - (st.delivered[r] ?? 0);
    if (lack > EPS) out[r] = lack;
  }
  return out;
}

export function mpDeliverable(ctx: SimContext, def: MegaprojectDef): Bundle {
  const need = mpNeed(ctx, def);
  const out: Bundle = {};
  for (const r of bundleKeys(need)) {
    const take = Math.min(need[r] ?? 0, ctx.res.get(r));
    if (take > EPS) out[r] = take;
  }
  return out;
}

/** Wunderteile that can still go into the current stage. */
export function partsUsable(ctx: SimContext, def: MegaprojectDef): number {
  if (def.kind !== 'wunder' || mpDone(ctx, def) || isEmpty(mpNeed(ctx, def))) return 0;
  const { partShare, partMaxShare } = ctx.balance.wunder;
  if (partShare <= 0) return 0;
  const left = Math.floor(partMaxShare / partShare + EPS) - mpState(ctx, def.id).partsUsed;
  return Math.max(0, Math.min(ctx.state.megaprojects.parts, left));
}

export function deedOf(ctx: SimContext, def: MegaprojectDef): { key: string; done: boolean; focus?: MegaprojectDef['stages'][number]['focus'] } | null {
  const st = mpState(ctx, def.id);
  const stage = def.stages[st.stage];
  if (!stage?.requires) return null;
  const deed: { key: string; done: boolean; focus?: MegaprojectDef['stages'][number]['focus'] } = { key: 'mega.' + def.id + '.deed.' + (st.stage + 1), done: ctx.req(stage.requires) };
  if (stage.focus) deed.focus = stage.focus;
  return deed;
}

function wunderIndex(ctx: SimContext, id: MegaprojectId): number {
  return Math.max(0, MEGAPROJECT_IDS.filter((m) => ctx.content.megaprojects[m]?.kind === 'wunder').indexOf(id));
}

/** Announces a fulfilled deed once and completes every stage whose delivery and deed are both there (in either order). */
export function checkStage(ctx: SimContext, def: MegaprojectDef): void {
  for (let guard = 0; guard < 16; guard++) {
    const st = mpState(ctx, def.id);
    const stage = def.stages[st.stage];
    if (!stage || !mpAvailable(ctx, def)) return;
    const deed = ctx.req(stage.requires);
    if (stage.requires && deed && extGet(ctx, 'deed.' + def.id) < st.stage + 1) {
      extSet(ctx, 'deed.' + def.id, st.stage + 1);
      ctx.emit({ type: 'megaproject/deed', id: def.id, stage: st.stage + 1 });
    }
    if (!deed || !isEmpty(mpNeed(ctx, def))) return;
    const w = mpWrite(ctx, def.id);
    w.stage += 1;
    w.delivered = {};
    w.partsUsed = 0;
    ctx.apply(stage.effects, 'megaproject');
    ctx.invalidateMods();
    ctx.emit({ type: 'megaproject/stage', id: def.id, stage: w.stage });
    if (def.kind === 'wunder') {
      const levels = ctx.content.buildings.wunder?.levels.length ?? 1;
      const level = Math.min(levels, w.stage);
      const existing = ctx.state.buildings.list.find((b) => b.site === def.id);
      if (!existing) {
        placeFixed(ctx, 'wunder', rt(ctx).siteById.get(def.id), { variant: wunderIndex(ctx, def.id), level });
      } else if (existing.level !== level) {
        existing.level = level;
        ctx.emit({ type: 'building/completed', id: existing.id, level });
      }
    }
    if (w.stage >= def.stages.length) {
      ctx.emit({ type: 'megaproject/completed', id: def.id });
      if (ctx.state.megaprojects.pinned === def.id) ctx.state.megaprojects.pinned = null;
    }
  }
}

function deliver(ctx: SimContext, def: MegaprojectDef, bundle: Bundle): void {
  if (isEmpty(bundle) || !ctx.res.pay(bundle)) return;
  addInto(mpWrite(ctx, def.id).delivered, bundle);
}

/** One Wunderteil pays `partShare` of the stage's value, spread over the goods still missing in proportion to their value. */
function useParts(ctx: SimContext, def: MegaprojectDef, parts: number): void {
  const st = mpWrite(ctx, def.id);
  const stage = def.stages[st.stage];
  if (!stage) return;
  for (let n = 0; n < parts; n++) {
    const need = mpNeed(ctx, def);
    const missing = seValue(ctx, need);
    if (missing <= EPS) break;
    const share = Math.min(1, (ctx.balance.wunder.partShare * seValue(ctx, stage.cost)) / missing);
    for (const r of bundleKeys(need)) st.delivered[r] = (st.delivered[r] ?? 0) + (need[r] ?? 0) * share;
    st.partsUsed += 1;
    ctx.state.megaprojects.parts = Math.max(0, ctx.state.megaprojects.parts - 1);
  }
}

function deliverCheck(ctx: SimContext, cmd: { id: MegaprojectId; parts?: number }): CommandResult {
  const def = ctx.content.megaprojects[cmd.id] as MegaprojectDef | undefined;
  if (!def) return no('not_found');
  if (mpDone(ctx, def)) return no('max_level');
  if (!ctx.districtOpen(def.district)) return no('district_closed');
  if (!mpAvailable(ctx, def)) return no('requirements');
  const parts = cmd.parts ?? 0;
  if (!Number.isInteger(parts) || parts < 0 || (parts > 0 && def.kind !== 'wunder')) return no('invalid');
  if (parts > partsUsable(ctx, def)) return no('limit');
  if (parts > 0 || !isEmpty(mpDeliverable(ctx, def))) return OK;
  return isEmpty(mpNeed(ctx, def)) ? no('requirements') : no('nothing');
}

const deliverCmd: Handler<'megaproject/deliver'> = {
  check: deliverCheck,
  run(ctx, cmd) {
    const def = ctx.content.megaprojects[cmd.id];
    const parts = cmd.parts ?? 0;
    if (parts > 0) useParts(ctx, def, parts);
    const bundle = mpDeliverable(ctx, def);
    deliver(ctx, def, bundle);
    ctx.emit({ type: 'megaproject/delivered', id: def.id, bundle, parts });
    checkStage(ctx, def);
  },
};

const pin: Handler<'megaproject/pin'> = {
  check(ctx, cmd) {
    if (cmd.id === null) return ctx.state.megaprojects.pinned === null ? no('nothing') : OK;
    const def = ctx.content.megaprojects[cmd.id] as MegaprojectDef | undefined;
    if (!def) return no('not_found');
    if (mpDone(ctx, def)) return no('max_level');
    if (!mpAvailable(ctx, def)) return no('requirements');
    return ctx.state.megaprojects.pinned === cmd.id ? no('nothing') : OK;
  },
  run(ctx, cmd) {
    ctx.state.megaprojects.pinned = cmd.id;
  },
};

/** Dauerauftrag: once per second everything above 90 % of a good's cap flows into the pinned project. */
function standingOrder(ctx: SimContext): Bundle {
  const moved: Bundle = {};
  const id = ctx.state.megaprojects.pinned;
  const def = id ? ctx.content.megaprojects[id] : undefined;
  if (!def || mpDone(ctx, def) || !mpAvailable(ctx, def)) return moved;
  const need = mpNeed(ctx, def);
  for (const r of GOODS) {
    const lack = need[r] ?? 0;
    const cap = ctx.res.cap(r);
    if (lack <= EPS || !Number.isFinite(cap)) continue;
    const take = Math.min(lack, ctx.res.get(r) - PIN_KEEP_SHARE * cap);
    if (take > EPS) moved[r] = take;
  }
  deliver(ctx, def, moved);
  return moved;
}

/** Runs once per second: the standing order, its average drain (derived.city.flows) and the deed check of every open project. */
export function megaSecond(ctx: SimContext): void {
  const r = rt(ctx);
  const moved = standingOrder(ctx);
  if (r.flowRing.length > 0 || !isEmpty(moved)) {
    if (r.flowRing.length < FLOW_SECONDS) r.flowRing.push(moved);
    else r.flowRing[r.flowPos] = moved;
    r.flowPos = (r.flowPos + 1) % FLOW_SECONDS;
    const flows: Bundle = {};
    for (const b of r.flowRing) addInto(flows, b);
    if (isEmpty(flows)) {
      r.flowRing = [];
      r.flowPos = 0;
    }
    ctx.derived.city.flows = flows;
  }
  for (const id of MEGAPROJECT_IDS) {
    const def = ctx.content.megaprojects[id] as MegaprojectDef | undefined;
    if (def && !mpDone(ctx, def)) checkStage(ctx, def);
  }
}

/** The current chapter project: the unfinished chapter megaproject of the highest reached chapter that is open for deliveries. */
export function activeMegaproject(ctx: SimContext): MegaprojectId | null {
  let best: MegaprojectDef | null = null;
  for (const id of MEGAPROJECT_IDS) {
    const def = ctx.content.megaprojects[id] as MegaprojectDef | undefined;
    if (!def || def.kind !== 'chapter' || mpDone(ctx, def) || !mpAvailable(ctx, def)) continue;
    if (def.chapter === ctx.state.story.chapter) return def.id;
    if (!best || def.chapter < best.chapter) best = def;
  }
  return best ? best.id : null;
}

export const megaCommands = { 'megaproject/deliver': deliverCmd, 'megaproject/pin': pin };
