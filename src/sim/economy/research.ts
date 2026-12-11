// Research (ARCHITECTURE 12.3 step 7): the queue, the Datenkern reserve for story nodes, absorption of Wissen and the Geistesblitz.
import { EPS } from '../../core';
import type { CommandResult, EconomyQueries, ResearchDef, ResearchId, SimContext } from '../../core';
import { OK, no } from './rt';

type NodeState = ReturnType<EconomyQueries['research']>['state'];

export const findNode = (ctx: SimContext, id: ResearchId): ResearchDef | undefined => ctx.content.research.find((r) => r.id === id);
export const refineLevel = (ctx: SimContext, id: ResearchId): number => ctx.state.research.refine[id] ?? 0;
export const isDone = (ctx: SimContext, def: ResearchDef): boolean => !def.repeatable && ctx.state.research.done.includes(def.id);

/** Wissen cost of the next level of a node. */
export function costOf(ctx: SimContext, def: ResearchDef): number {
  return def.repeatable ? Math.round(def.cost * Math.pow(def.repeatable.costMul, refineLevel(ctx, def.id))) : def.cost;
}

/** Datenkerne the next level of a node needs. */
export function dkOf(ctx: SimContext, def: ResearchDef): number {
  if (!def.repeatable) return def.datenkerne ?? 0;
  const every = def.repeatable.dkEvery;
  const extra = every > 0 && (refineLevel(ctx, def.id) + 1) % every === 0 ? 1 : 0;
  return (def.datenkerne ?? 0) + extra;
}

export const hidden = (ctx: SimContext, def: ResearchDef): boolean => !!def.blueprint && !ctx.state.unlocks.blueprints.includes(def.blueprint);
/** A Pflichtknoten of the current or an earlier chapter: its Datenkerne are reserved and it may always be queued. */
const protectedNode = (ctx: SimContext, def: ResearchDef): boolean => def.story === true && def.tier <= ctx.state.story.chapter;

export function missingOf(ctx: SimContext, def: ResearchDef, alsoQueued = false): ResearchId[] {
  const { done, queue } = ctx.state.research;
  return (def.requires ?? []).filter((r) => !done.includes(r) && !(alsoQueued && queue.includes(r)));
}

/** reserved = Datenkerne of story nodes with tier <= chapter that are neither done nor already paid. */
export function reservedDk(ctx: SimContext): number {
  let sum = 0;
  for (const def of ctx.content.research) {
    if (!protectedNode(ctx, def) || isDone(ctx, def) || ctx.state.research.paid === def.id) continue;
    sum += dkOf(ctx, def);
  }
  return sum;
}

/** Datenkerne promised to queued nodes that are not paid yet and not already part of the reserve. */
function queuedDk(ctx: SimContext, except?: ResearchId): number {
  const { queue, paid } = ctx.state.research;
  let sum = 0;
  for (const id of queue) {
    if (id === paid || id === except) continue;
    const def = findNode(ctx, id);
    if (def && !protectedNode(ctx, def)) sum += dkOf(ctx, def);
  }
  return sum;
}

export function datenkerne(ctx: SimContext): { have: number; reserved: number; free: number } {
  const have = ctx.res.get('datenkerne');
  const reserved = reservedDk(ctx);
  return { have, reserved, free: Math.max(0, have - reserved - queuedDk(ctx)) };
}

/** May this node spend its Datenkerne without stranding a story node? */
function reserveCheck(ctx: SimContext, def: ResearchDef, queued: boolean): CommandResult {
  const dk = dkOf(ctx, def);
  if (dk <= 0 || protectedNode(ctx, def)) return OK;
  const have = ctx.res.get('datenkerne');
  const reserved = reservedDk(ctx);
  const left = have - queuedDk(ctx, queued ? def.id : undefined) - dk;
  if (left + EPS >= reserved) return OK;
  if (left + EPS < 0) return no('cost', { datenkerne: -left });
  return no('reserved', 'need:' + reserved + ';have:' + have);
}

export function queueMax(ctx: SimContext): number {
  return Math.max(1, Math.floor(ctx.stat('researchQueue', ctx.balance.research.queue) + 1e-9));
}

export function canEnqueue(ctx: SimContext, id: ResearchId): CommandResult {
  const def = findNode(ctx, id);
  if (!def) return no('not_found');
  if (!ctx.feature('research')) return no('locked');
  if (hidden(ctx, def)) return no('locked');
  if (isDone(ctx, def)) return no('invalid');
  const r = ctx.state.research;
  if (r.queue.includes(id)) return no('busy');
  if (missingOf(ctx, def, true).length > 0 || !ctx.req(def.gate)) return no('requirements');
  if (r.queue.length >= queueMax(ctx)) return no('queue_full');
  return reserveCheck(ctx, def, false);
}

export function nodeState(ctx: SimContext, def: ResearchDef): NodeState {
  const r = ctx.state.research;
  if (isDone(ctx, def)) return 'done';
  const at = r.queue.indexOf(def.id);
  if (at === 0) return 'active';
  if (at > 0) return 'queued';
  if (hidden(ctx, def)) return 'hidden';
  if (missingOf(ctx, def).length > 0 || !ctx.req(def.gate)) return 'locked';
  return 'available';
}

/** The cheapest node that could be queued right now (only offered while the queue is empty). */
export function suggestion(ctx: SimContext): ResearchId | null {
  if (ctx.state.research.queue.length > 0) return null;
  let best: ResearchDef | null = null;
  let bestCost = Infinity;
  for (const def of ctx.content.research) {
    const cost = costOf(ctx, def);
    if (cost >= bestCost || !canEnqueue(ctx, def.id).ok) continue;
    best = def;
    bestCost = cost;
  }
  return best ? best.id : null;
}

export function enqueue(ctx: SimContext, id: ResearchId): void {
  ctx.state.research.queue.push(id);
}

/** Removes a node and everything behind it that depends on it; a paid head gets its Datenkerne and its absorbed Wissen back. */
export function dequeue(ctx: SimContext, id: ResearchId): void {
  const r = ctx.state.research;
  const gone = new Set<ResearchId>([id]);
  const at = r.queue.indexOf(id);
  for (let i = at + 1; i < r.queue.length; i++) {
    const def = findNode(ctx, r.queue[i]!);
    if (def && (def.requires ?? []).some((q) => gone.has(q))) gone.add(def.id);
  }
  if (at === 0) {
    const def = findNode(ctx, id);
    if (r.paid === id && def) ctx.res.add('datenkerne', dkOf(ctx, def));
    if (r.progress > 0) ctx.res.add('wissen', r.progress);
    r.progress = 0;
    r.paid = null;
  }
  r.queue = r.queue.filter((q) => !gone.has(q));
}

function complete(ctx: SimContext, def: ResearchDef): void {
  const r = ctx.state.research;
  r.queue.shift();
  r.progress = 0;
  r.paid = null;
  if (def.repeatable) r.refine[def.id] = refineLevel(ctx, def.id) + 1;
  else r.done.push(def.id);
  ctx.apply(def.effects, 'research');
  ctx.invalidateMods();
  ctx.emit({ type: 'research/completed', id: def.id });
}

/**
 * The unpaid head cannot start (its Datenkerne are short or held for story research, e.g. after a chapter turned). If a protected story
 * node further back could start right now, it moves to the head, so the reserve is never locked behind a voluntary node.
 */
function promoteStoryNode(ctx: SimContext): boolean {
  const r = ctx.state.research;
  for (let i = 1; i < r.queue.length; i++) {
    const def = findNode(ctx, r.queue[i]!);
    if (!def || !protectedNode(ctx, def) || isDone(ctx, def) || missingOf(ctx, def).length > 0) continue;
    if (!ctx.res.has({ datenkerne: dkOf(ctx, def) })) continue;
    r.queue.splice(i, 1);
    r.queue.unshift(def.id);
    r.progress = 0;
    r.paid = null;
    return true;
  }
  return false;
}

/** Each tick the queue head absorbs the Wissen that is there. Nothing is lost while the queue is empty. */
export function tickResearch(ctx: SimContext): void {
  const r = ctx.state.research;
  for (let guard = 0; guard < 16 && r.queue.length > 0; guard++) {
    const id = r.queue[0]!;
    const def = findNode(ctx, id);
    if (!def || isDone(ctx, def)) {
      r.queue.shift();
      r.progress = 0;
      r.paid = null;
      continue;
    }
    if (r.paid !== id) {
      if (missingOf(ctx, def).length > 0) return;   // a prerequisite was removed from the queue by an older save
      const dk = dkOf(ctx, def);
      if (dk > 0) {
        if (!reserveCheck(ctx, def, true).ok || !ctx.res.pay({ datenkerne: dk })) {
          // waits for Datenkerne; story nodes stay safe. A story node queued behind it must not be stuck there: it goes first.
          if (promoteStoryNode(ctx)) continue;
          return;
        }
      }
      r.paid = id;
      ctx.emit({ type: 'research/started', id });
    }
    const cost = costOf(ctx, def);
    const take = Math.min(ctx.res.get('wissen'), Math.max(0, cost - r.progress));
    if (take > 0) {
      ctx.res.add('wissen', -take);
      r.progress += take;
    }
    if (r.progress + EPS < cost) return;
    complete(ctx, def);
  }
}

export function geistesblitz(ctx: SimContext, wissenRate: number): { wissen: number; cost: number; allowed: CommandResult } {
  const g = ctx.balance.funken.geistesblitz;
  const wissen = Math.max(g.minutes * wissenRate, g.minPerChapter * ctx.state.story.chapter);
  let allowed: CommandResult = OK;
  if (!ctx.feature('funken') || !ctx.feature('research')) allowed = no('locked');
  else if (wissen <= 0) allowed = no('nothing');
  else if (ctx.res.get('funken') + EPS < g.cost) allowed = no('funken');
  return { wissen, cost: g.cost, allowed };
}
