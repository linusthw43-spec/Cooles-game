// sim-narrative: the expedition state machine (ARCHITECTURE 12.4). A team never stops and never waits on the road:
// outbound -> inbound -> returned, all due times are absolute ticks; decisions are taken by radio or at the debrief and never time out.
import { BLUEPRINT_IDS, EPS, EXP_POLICIES, TICKS_PER_MINUTE, clamp, localRng } from '../../core';
import type {
  Bundle, Command, CommandHandler, CommandResult, Effect, EventOptionDef, ExpPolicy, Expedition, ExpeditionEventDef, ExpeditionNodeDef, MemberStatus,
  NodeId, ResourceId, SimContext, SpecialistDef, SpecialistId,
} from '../../core';
import { generateRing, isCatchUpNode, isGuardian, isRingNode, ringLaunch } from './rings';
import { OK, eventDef, ext, no, nodeDef, rt, setExt, specialistFree, teamInfo } from './rt';
import { addXp, setStatus } from './specialists';

type Cmd<T extends Command['type']> = CommandHandler<Extract<Command, { type: T }>>;
type Supply = Expedition['supply'];
export type NodeStatus = 'hidden' | 'visible' | 'available' | 'active' | 'cleared';

const EXP_ONLY: ReadonlySet<Effect['k']> = new Set(['status', 'rast', 'licht', 'proviant', 'lootMul', 'skill']);
const ZIER = BLUEPRINT_IDS.filter((id) => id.startsWith('bp_zier_'));
const TAG_LICHTSCHLOSS = 'lichtschloss';
const TAG_IRRWEG = 'irrweg';
const FORAYS_PER_FRAGMENT = 4;
const FRAGMENTS_PER_BLUEPRINT = 3;                  // CONTRACT-GAP: fragments have no state field; counted in ext.narrative.fragments
const CLAIMED_KEPT = 12;
const NOVELTY_EVERY = 4;                            // every 4th ring expedition brings a missing Fundstück for sure

export const findExpedition = (ctx: SimContext, id: number): Expedition | undefined => ctx.state.expeditions.active.find((e) => e.id === id);

function daemmerExists(ctx: SimContext): boolean {
  const ending = ctx.state.story.ending;
  return ending ? ctx.content.endings[ending].epilogue.daemmer : true;
}

/** New Echos stop where the epilogue turned the Saum into fading flakes (the Nachleuchten is spent). */
export function echosStillForm(ctx: SimContext): boolean {
  const ending = ctx.state.story.ending;
  return !ending || ctx.content.endings[ending].epilogue.saum !== 'flocke';
}

const leaderDef = (ctx: SimContext, exp: Expedition): SpecialistDef | undefined => (exp.leader ? ctx.content.specialists[exp.leader] : undefined);
const members = (ctx: SimContext, crew: number, leader: SpecialistId | null): number => ctx.balance.expedition.scouts + crew + (leader ? 1 : 0);

// ---------------------------------------------------------------------------------------------- map

function linksOpen(ctx: SimContext, def: ExpeditionNodeDef): boolean {
  if (def.links.length === 0) return true;
  const nodes = ctx.state.expeditions.nodes;
  return def.links.some((l) => nodes[l]?.cleared === true);
}

export function nodeStatus(ctx: SimContext, def: ExpeditionNodeDef): NodeStatus {
  const X = ctx.state.expeditions;
  if (X.active.some((e) => e.node === def.id)) return 'active';
  const entry = X.nodes[def.id];
  if (entry?.cleared) return 'cleared';
  const open = linksOpen(ctx, def);
  if (open && ctx.req(def.requires)) return 'available';
  return open || entry?.revealed ? 'visible' : 'hidden';
}

// ---------------------------------------------------------------------------------------------- planning

export function tripMinutes(ctx: SimContext, def: ExpeditionNodeDef, foray: boolean): number {
  const base = foray ? def.streifzug?.durationMin ?? def.durationMin : def.durationMin;
  return Math.max(1 / 60, ctx.stat('expTravelTime', base, {}));
}

export function supplyCost(ctx: SimContext, def: ExpeditionNodeDef, leader: SpecialistId | null, crew: number, supply: Supply, foray: boolean): Bundle {
  if (def.free) return {};
  const B = ctx.balance.expedition;
  const level = B.supply[supply];
  const minutes = Math.min(tripMinutes(ctx, def, foray), B.supplyMinutesCap);
  const ringMul = def.tier > 7 ? Math.pow(B.ring.supplyMul, def.tier - 7) : 1;
  const per = members(ctx, crew, leader) * minutes * level.cost * ctx.stat('expSupplyCost', 1) * ringMul;
  const out: Bundle = {};
  const put = (id: ResourceId, v: number): void => { if (v > EPS) out[id] = Math.ceil(v - EPS); };
  put('nahrung', B.supplyPerMemberMin.nahrung * per);
  put('wasser', B.supplyPerMemberMin.wasser * per);
  put('schrott', B.lichtCostSchrott * def.tier * level.licht);
  return out;
}

export function crewLimits(ctx: SimContext): { cap: number; available: number } {
  const B = ctx.balance.expedition;
  const cap = Math.max(1, Math.floor(B.crewShareMax * ctx.q.economy.workforce().total));
  let out = 0;
  for (const e of ctx.state.expeditions.active) out += e.crew;
  return { cap, available: Math.max(0, cap - out) };
}

export function slotUse(ctx: SimContext): { slots: number; used: number; resting: number } {
  const X = ctx.state.expeditions;
  let resting = 0;
  for (const t of X.slotRest) if (t > ctx.tick) resting++;
  return { slots: teamInfo(ctx).slots, used: X.active.length, resting };
}

export interface LaunchPlan { node: NodeId; leader: SpecialistId | null; crew: number; supply: Supply; policy: ExpPolicy; foray?: boolean }

export function checkLaunch(ctx: SimContext, plan: LaunchPlan): CommandResult {
  const { state, content, balance } = ctx;
  if (!ctx.feature('expeditions')) return no('locked');
  const def = nodeDef(ctx, plan.node);
  if (!def) return no('not_found');
  if (!balance.expedition.supply[plan.supply] || !EXP_POLICIES.includes(plan.policy)) return no('invalid');
  const foray = plan.foray === true;
  const status = nodeStatus(ctx, def);
  if (status === 'active') return no('busy');
  if (foray) {
    if (status !== 'cleared' || !def.streifzug) return no('requirements');
  } else if (status === 'cleared') {
    return no('invalid');
  } else if (status !== 'available') {
    return no('requirements');
  }
  const use = slotUse(ctx);
  if (use.used + use.resting >= use.slots) return no('team_slots');
  if (!Number.isInteger(plan.crew) || plan.crew < def.crew[0] || plan.crew > def.crew[1] || plan.crew > crewLimits(ctx).available) return no('crew');
  if (plan.leader !== null) {
    if (!content.specialists[plan.leader] || !state.specialists[plan.leader]) return no('invalid');
    if (!specialistFree(ctx, plan.leader)) return no('leader_busy');
  }
  const missing = ctx.res.missing(supplyCost(ctx, def, plan.leader, plan.crew, plan.supply, foray));
  if (Object.keys(missing).length > 0) return no('supplies', missing);
  return OK;
}

function launch(ctx: SimContext, plan: LaunchPlan): void {
  const { state, balance } = ctx;
  const X = state.expeditions;
  const def = nodeDef(ctx, plan.node)!;
  const foray = plan.foray === true;
  ctx.res.pay(supplyCost(ctx, def, plan.leader, plan.crew, plan.supply, foray));
  const id = X.nextId++;
  const seed = ctx.rng('expeditions').int(0x7fffffff);
  const duration = Math.max(2, Math.round(tripMinutes(ctx, def, foray) * TICKS_PER_MINUTE));
  const level = balance.expedition.supply[plan.supply];
  const daemmer = daemmerExists(ctx);
  let events: string[] = [];
  if (!foray) {
    events = isRingNode(def.id)
      ? ringLaunch(ctx, def, id, seed)
      : def.events.filter((e) => { const ev = eventDef(ctx, e); return !!ev && (daemmer || !ev.needsDaemmer); });
  }
  const exp: Expedition = {
    id, node: def.id, foray, leader: plan.leader, crew: plan.crew, supply: plan.supply, policy: plan.policy,
    phase: 'outbound', startTick: ctx.tick, arriveTick: ctx.tick + Math.floor(duration / 2), returnTick: ctx.tick + duration, durationTicks: duration,
    events, eventIndex: 0,
    licht: Math.max(0, Math.round(level.licht + ctx.stat('expLicht', 0))), proviant: level.proviant,
    fails: 0, lootMul: 1, skillBonus: {}, rastPct: 0, seed, rerolled: [], log: [], haul: [], pendingFx: null, rushed: false, recalled: false,
  };
  X.active.push(exp);
  X.lastPolicy = plan.policy;
  X.slotRest = X.slotRest.filter((t) => t > ctx.tick);
  if (plan.leader) state.specialists[plan.leader]!.at = { k: 'expedition', id };
  ctx.emit({ type: 'expedition/launched', id });
  ctx.invalidateMods();                             // the leader's passive leaves the city with them
}

// ---------------------------------------------------------------------------------------------- options, checks, outcomes

const undecided = (exp: Expedition): number => exp.events.length - exp.eventIndex;

export function currentEvent(ctx: SimContext, exp: Expedition): ExpeditionEventDef | undefined {
  const id = exp.events[exp.eventIndex];
  return id === undefined ? undefined : eventDef(ctx, id);
}

/** Drops event ids the content no longer knows, so that an expedition can never hang on one. */
function skipUnknown(ctx: SimContext, exp: Expedition): void {
  while (exp.eventIndex < exp.events.length && !eventDef(ctx, exp.events[exp.eventIndex]!)) exp.events.splice(exp.eventIndex, 1);
}

/** Commits the outcome of the most recently decided option (pools, haul, Rast, statuses). `dry`: on a copy, for queries. */
export function commitPending(ctx: SimContext, exp: Expedition, dry: boolean): void {
  const fx = exp.pendingFx;
  if (!fx) return;
  exp.pendingFx = null;
  const last = exp.log[exp.log.length - 1];
  const ev = last ? eventDef(ctx, last.event) : undefined;
  const opt = ev?.options.find((o) => o.id === last?.option);
  const talent = leaderDef(ctx, exp)?.expeditionTalent;
  const daemmer = daemmerExists(ctx);
  for (const f of fx) {
    switch (f.k) {
      case 'licht': exp.licht = Math.max(0, exp.licht + f.n); break;
      case 'proviant': exp.proviant = Math.max(0, exp.proviant + f.n); break;
      case 'lootMul': exp.lootMul *= 1 + f.pct / 100; break;
      case 'skill': exp.skillBonus[f.id] = (exp.skillBonus[f.id] ?? 0) + f.n; break;
      case 'rast':
        if (talent === 'kurs_halten' && ev?.tags?.includes(TAG_IRRWEG)) break;      // Kurs halten: no time lost on wrong turns
        exp.rastPct += f.pct;
        break;
      case 'status': {
        if (f.status === 'verdaemmert' && (!daemmer || talent === 'pfiff')) break;  // Pfiff: nobody in the team verdämmert
        if (talent === 'praezision' && last && !last.success && opt?.check?.skill === 'technik') break;
        if (f.status === 'erschoepft' && talent === 'zaeh' && ext(ctx, 'xz' + exp.id) === 0) {
          if (!dry) setExt(ctx, 'xz' + exp.id, 1);  // Zäh: the team shrugs off the first exhaustion
          break;
        }
        exp.haul.push(f);
        break;
      }
      default: exp.haul.push(f);
    }
  }
}

/** The expedition as queries present it: pools, bonuses and haul as if the pending outcome were committed. */
export function committedView(ctx: SimContext, exp: Expedition): Expedition {
  if (!exp.pendingFx) return exp;
  const view: Expedition = { ...exp, skillBonus: { ...exp.skillBonus }, haul: [...exp.haul], pendingFx: [...exp.pendingFx] };
  commitPending(ctx, view, true);
  view.pendingFx = exp.pendingFx;
  return view;
}

const team = (exp: Expedition): SpecialistId[] => (exp.leader ? [exp.leader] : []);

export function optionLock(ctx: SimContext, exp: Expedition, opt: EventOptionDef): 'requirements' | 'supplies' | null {
  if (!ctx.req(opt.requires, { team: team(exp) })) return 'requirements';
  if ((opt.cost?.licht ?? 0) > exp.licht || (opt.cost?.proviant ?? 0) > exp.proviant) return 'supplies';
  return null;
}

/** Lock per option, in order. An event is never a dead end: if content left every option locked, the first one opens. */
export function optionLocks(ctx: SimContext, exp: Expedition, ev: ExpeditionEventDef): ('requirements' | 'supplies' | null)[] {
  const locks: ('requirements' | 'supplies' | null)[] = ev.options.map((o) => optionLock(ctx, exp, o));
  if (locks.length > 0 && !locks.includes(null)) locks[0] = null;
  return locks;
}

const hadCheck = (ctx: SimContext, entry: Expedition['log'][number]): boolean =>
  !entry.success || eventDef(ctx, entry.event)?.options.find((o) => o.id === entry.option)?.check !== undefined;

/** Exact success chance in percent, or null when the option needs no check (also: Schlüsselbund on a Lichtschloss). `upto`: log entries that count. */
export function checkChance(ctx: SimContext, exp: Expedition, ev: ExpeditionEventDef, opt: EventOptionDef, upto: number = exp.log.length): number | null {
  if (!opt.check) return null;
  const leader = leaderDef(ctx, exp);
  if (leader?.expeditionTalent === 'schluesselbund' && ev.tags?.includes(TAG_LICHTSCHLOSS)) return null;
  const B = ctx.balance.expedition;
  const info = teamInfo(ctx);
  const tier = nodeDef(ctx, exp.node)?.tier ?? 1;
  const bonus = exp.skillBonus[opt.check.skill] ?? 0;
  const skill = (leader ? leader.skills[opt.check.skill] : 1) + bonus;
  const level = exp.leader ? ctx.state.specialists[exp.leader]?.level ?? 0 : 0;
  let fails = 0;
  let streak = 0;
  for (let i = 0; i < upto && i < exp.log.length; i++) {
    const entry = exp.log[i]!;
    if (!entry.success) { fails++; streak++; } else if (hadCheck(ctx, entry)) streak = 0;
  }
  let p = B.checkBase[opt.check.difficulty] + B.perSkill * skill + B.perLeaderLevel * level + B.perGear * info.gearTier
    + B.perExtraCrew * Math.min(B.maxExtraCrew, exp.crew) + B.supply[exp.supply].check + ctx.stat('expCheck', 0)
    + B.pechschutz * fails - B.tierPenalty * Math.max(0, tier - 2 * info.postTier);
  p = clamp(Math.round(p), B.clamp[0], B.clamp[1]);
  if (streak >= 2) p = Math.max(p, 80);             // after two failures in a row the next check is at least 80
  return p;
}

interface Outcome { success: boolean; key: string; effects: Effect[] }

/** The outcome of an option is a pure function of the expedition seed: radio, debrief and a reload always agree. */
function rollOutcome(ctx: SimContext, exp: Expedition, ev: ExpeditionEventDef, opt: EventOptionDef, reroll: number, upto: number): Outcome {
  const rng = localRng(exp.seed, ev.id + ':' + opt.id + ':' + reroll);
  const p = checkChance(ctx, exp, ev, opt, upto);
  if (p !== null && !(rng.next() * 100 < p)) {
    return { success: false, key: 'fail', effects: opt.fail ? [...opt.fail] : [{ k: 'rast', pct: ctx.balance.expedition.failRastPct }] };
  }
  if (opt.rolled && opt.rolled.length > 0) {
    const r = rng.weighted(opt.rolled, (x) => x.weight);
    return { success: true, key: r.key, effects: [...opt.ok, ...r.effects] };
  }
  return { success: true, key: 'ok', effects: [...opt.ok] };
}

/** Effects of a logged outcome as content defines them (for the report). */
export function outcomeEffects(ctx: SimContext, entry: Expedition['log'][number]): Effect[] {
  const opt = eventDef(ctx, entry.event)?.options.find((o) => o.id === entry.option);
  if (!opt) return [];
  if (!entry.success) return opt.fail ? [...opt.fail] : [{ k: 'rast', pct: ctx.balance.expedition.failRastPct }];
  const rolled = opt.rolled?.find((r) => r.key === entry.key);
  return rolled ? [...opt.ok, ...rolled.effects] : [...opt.ok];
}

function decide(ctx: SimContext, exp: Expedition, optionId: string, auto: boolean): void {
  commitPending(ctx, exp, false);
  const ev = currentEvent(ctx, exp)!;
  const opt = ev.options.find((o) => o.id === optionId)!;
  exp.licht = Math.max(0, exp.licht - (opt.cost?.licht ?? 0));
  exp.proviant = Math.max(0, exp.proviant - (opt.cost?.proviant ?? 0));
  const out = rollOutcome(ctx, exp, ev, opt, 0, exp.log.length);
  if (!out.success) exp.fails += 1;
  exp.log.push({ event: ev.id, option: opt.id, success: out.success, key: out.key, auto });
  exp.pendingFx = out.effects;
  exp.eventIndex += 1;
  if (opt.then !== undefined && eventDef(ctx, opt.then)) exp.events.splice(exp.eventIndex, 0, opt.then);
  skipUnknown(ctx, exp);
  ctx.emit({ type: 'expedition/eventResolved', id: exp.id, event: ev.id, option: opt.id, success: out.success, key: out.key, auto });
}

const isFree = (o: EventOptionDef): boolean => !o.cost && !o.check && !o.requires;

function pickAuto(ctx: SimContext, exp: Expedition, ev: ExpeditionEventDef): EventOptionDef | undefined {
  const want = exp.policy === 'selbst' ? undefined : ev.auto?.[exp.policy];
  const wanted = ev.options.find((o) => o.id === want);
  if (wanted && optionLock(ctx, exp, wanted) === null) return wanted;
  return ev.options.find(isFree) ?? ev.options.find((o) => optionLock(ctx, exp, o) === null) ?? ev.options[0];
}

/** A Vorgabe decides everything that is still open, in order, up to the first personal (manual) event. */
function autoDecide(ctx: SimContext, exp: Expedition): void {
  if (exp.policy === 'selbst') return;
  for (let guard = 0; guard < 32 && undecided(exp) > 0; guard++) {
    commitPending(ctx, exp, false);
    const ev = currentEvent(ctx, exp);
    if (!ev || ev.manual) return;
    const opt = pickAuto(ctx, exp, ev);
    if (!opt) return;
    decide(ctx, exp, opt.id, true);
  }
}

// ---------------------------------------------------------------------------------------------- travel

/** Arrival and return of everything that is due, in order. Runs every tick and once inside offline(). */
export function stepExpeditions(ctx: SimContext): void {
  const now = ctx.tick;
  for (const exp of ctx.state.expeditions.active) {
    if (exp.phase === 'outbound' && now >= exp.arriveTick) {
      exp.phase = 'inbound';                        // the team is already on its way back
      skipUnknown(ctx, exp);
      ctx.emit({ type: 'expedition/arrived', id: exp.id });
      if (undecided(exp) > 0) ctx.emit({ type: 'expedition/eventPending', id: exp.id, via: 'funk' });
    }
    if (exp.phase === 'inbound' && now >= exp.returnTick) {
      exp.phase = 'returned';
      skipUnknown(ctx, exp);
      autoDecide(ctx, exp);
      const open = undecided(exp) > 0;
      ctx.emit({ type: 'expedition/returned', id: exp.id, reportPending: open });
      if (open) ctx.emit({ type: 'expedition/eventPending', id: exp.id, via: 'bericht' });
    }
  }
}

/** True when a returned expedition unpacks by itself: a Vorgabe is set and nothing is left to decide. */
export const claimsItself = (exp: Expedition): boolean => exp.phase === 'returned' && exp.policy !== 'selbst' && undecided(exp) === 0;

/** Called on the system's own 'expedition/returned' (after the kernel counted it). */
export function onReturned(ctx: SimContext, id: number): void {
  const exp = findExpedition(ctx, id);
  if (exp && claimsItself(exp)) claim(ctx, exp, true);
}

// ---------------------------------------------------------------------------------------------- claim

const round1 = (v: number): number => Math.round(v * 10) / 10;

export function bulkLoot(ctx: SimContext, exp: Expedition, def: ExpeditionNodeDef): Bundle {
  const B = ctx.balance.expedition;
  const mul = exp.lootMul * ctx.stat('expLoot', 1) * (exp.licht <= 0 ? 0.5 : 1) * (exp.foray ? B.streifzugLoot : 1);
  const out: Bundle = {};
  for (const id of Object.keys(def.loot) as ResourceId[]) {
    const v = (def.loot[id] ?? 0) * mul;
    const n = id === 'datenkerne' ? Math.round(v) : round1(v);
    if (n > 0) out[id] = n;
  }
  return out;
}

export function notesWissen(ctx: SimContext, bulk: Bundle): number {
  const se = ctx.balance.se as Partial<Record<ResourceId, number>>;
  let total = 0;
  for (const id of Object.keys(bulk) as ResourceId[]) total += (bulk[id] ?? 0) * (se[id] ?? 0);
  return round1((ctx.balance.research.notesShare * total) / Math.max(EPS, ctx.balance.expedition.notesSe));
}

function ringExtras(ctx: SimContext, exp: Expedition, def: ExpeditionNodeDef, grant: Effect[]): void {
  const { state, content } = ctx;
  if (!isGuardian(def) && localRng(exp.seed, 'wunderteil').chance(ctx.balance.wunder.partChance)) grant.push({ k: 'wunderteil', n: 1 });
  const n = ext(ctx, 'ringExp') + 1;
  setExt(ctx, 'ringExp', n);
  const rng = localRng(exp.seed, 'novelty');
  const missingF = content.fundstuecke.map((f) => f.id).filter((id) => !state.codex.fundstuecke.includes(id));
  const missingS = ctx.feature('stars') ? content.codex.sternbilder.filter((id) => !state.codex.sternbilder.includes(id)) : [];
  const fund = (): void => { grant.push({ k: 'codex', category: 'fundstuecke', id: missingF[rng.int(missingF.length)]! }); };
  if (n % NOVELTY_EVERY === 0 && missingF.length > 0) { fund(); return; }
  const kinds: { k: 'alltag' | 'fund' | 'stern'; w: number }[] = [];
  if (echosStillForm(ctx)) kinds.push({ k: 'alltag', w: 6 });
  if (missingF.length > 0) kinds.push({ k: 'fund', w: 2.5 });
  if (missingS.length > 0) kinds.push({ k: 'stern', w: 1.5 });
  if (kinds.length === 0) return;                   // the pools are exhausted
  const kind = rng.weighted(kinds, (x) => x.w).k;
  if (kind === 'alltag') grant.push({ k: 'alltagsEcho' });
  else if (kind === 'fund') fund();
  else grant.push({ k: 'codex', category: 'sternbilder', id: missingS[rng.int(missingS.length)]! });
}

function ringProgress(ctx: SimContext): void {
  const X = ctx.state.expeditions;
  const ring = X.ring;
  const nodes = X.ringNodes.filter((n) => isRingNode(n.id));
  if (ring <= 0 || nodes.length === 0 || !nodes.every((n) => X.nodes[n.id]?.cleared)) return;
  const H = ctx.balance.heimkehrer;
  ctx.emit({ type: 'ring/cleared', ring });
  ctx.maxStat('ringMax', ring);
  ctx.apply([{ k: 'pool', id: 'pool_ring', add: Math.min(H.ringMax, H.ringBase + H.ringStep * (ring - 1)) }], 'ring');
  generateRing(ctx, ring + 1);
}

/** Grants the haul, clears the node (first clear), gives XP, applies statuses and Rast, frees the slot. */
export function claim(ctx: SimContext, exp: Expedition, auto: boolean): void {
  commitPending(ctx, exp, false);
  const { state, balance } = ctx;
  const X = state.expeditions;
  const B = balance.expedition;
  const at = X.active.indexOf(exp);
  if (at >= 0) X.active.splice(at, 1);
  const kept = rt(ctx).claimed;
  kept.push({ ...exp, log: exp.log.map((l) => ({ ...l })) });
  if (kept.length > CLAIMED_KEPT) kept.shift();
  const def = nodeDef(ctx, exp.node);
  const tier = def?.tier ?? 1;
  const grant: Effect[] = [];
  let first = false;
  if (def && !exp.recalled) {
    const entry = X.nodes[def.id] ?? (X.nodes[def.id] = { cleared: false, revealed: true, forays: 0 });
    first = !exp.foray && !entry.cleared;
    if (first) grant.push(...def.rewards);          // uniques: ALWAYS granted, whatever was chosen or rolled
    if (first || exp.foray) {
      const bulk = bulkLoot(ctx, exp, def);
      if (Object.keys(bulk).length > 0) grant.push({ k: 'res', bundle: bulk });
      const notes = notesWissen(ctx, bulk);
      if (notes > 0) grant.push({ k: 'res', bundle: { wissen: notes } });
    }
    if (exp.foray) {
      entry.forays += 1;
      X.pityCounter += 1;
      if (X.pityCounter % FORAYS_PER_FRAGMENT === 0) {
        let fragments = ext(ctx, 'fragments') + 1;
        const next = ZIER.find((id) => !state.unlocks.blueprints.includes(id));
        if (fragments >= FRAGMENTS_PER_BLUEPRINT && next) {
          fragments -= FRAGMENTS_PER_BLUEPRINT;
          grant.push({ k: 'blueprint', id: next });
        }
        setExt(ctx, 'fragments', next ? fragments : 0);
      }
    }
    if (first && isRingNode(def.id)) ringExtras(ctx, exp, def, grant);
    if (first) entry.cleared = true;
    entry.revealed = true;
  }

  // committed option effects; statuses and Rast are applied to the people, never to the travel clock
  const statuses: Extract<Effect, { k: 'status' }>[] = [];
  for (const e of exp.haul) {
    if (e.k === 'status') statuses.push(e);
    else if (!EXP_ONLY.has(e.k)) grant.push(e);
  }
  const leader = exp.leader ? state.specialists[exp.leader] : undefined;
  const talent = leaderDef(ctx, exp)?.expeditionTalent;
  const count = members(ctx, exp.crew, exp.leader);
  const rest = Math.round((exp.rastPct / 100) * ctx.stat('expRast', 1) * exp.durationTicks);
  let slotTicks = rest;
  const onLeader: { status: MemberStatus; ticks: number }[] = [];
  statuses.forEach((s, i) => {
    const minutes = ctx.stat('injuryTime', s.minutes > 0 ? s.minutes : B.injuryMinPerTier * tier);
    const ticks = Math.max(1, Math.round(minutes * TICKS_PER_MINUTE));
    const hitsLeader = !!leader && (s.who !== 'random' || localRng(exp.seed, 'status:' + i).int(count) === 0);
    if (hitsLeader && !(s.status === 'verdaemmert' && talent === 'erinnerung')) onLeader.push({ status: s.status, ticks });
    if (!hitsLeader || s.who === 'all') slotTicks = Math.max(slotTicks, ticks);   // scouts and crew: the team slot rests instead
  });
  onLeader.sort((a, b) => b.ticks - a.ticks);
  if (talent === 'heilkunde') onLeader.shift();     // Heilkunde: lifts one status on the way home
  if (exp.leader && leader) {
    leader.at = null;
    if (rest > 0) leader.restUntil = Math.max(leader.restUntil, ctx.tick + rest);
    if (onLeader[0]) setStatus(ctx, exp.leader, onLeader[0].status, ctx.tick + onLeader[0].ticks);
    if (!exp.recalled) {
      let passed = 0;
      for (const entry of exp.log) if (entry.success && hadCheck(ctx, entry)) passed++;
      addXp(ctx, exp.leader, (B.xp.base + B.xp.perTier * tier + B.xp.perCheck * passed) * (exp.foray ? B.streifzugLoot : 1));
    }
  }
  X.slotRest = X.slotRest.filter((t) => t > ctx.tick);
  if (slotTicks > 0) X.slotRest.push(ctx.tick + slotTicks);
  setExt(ctx, 'xz' + exp.id, 0);
  setExt(ctx, 'xb' + exp.id, 0);
  setExt(ctx, 'xe' + exp.id, 0);

  if (first && def) ctx.emit({ type: 'node/cleared', id: def.id });
  ctx.emit({ type: 'expedition/claimed', id: exp.id, tier, auto });
  ctx.apply(grant, 'expedition');
  if (first && def) {
    if (isCatchUpNode(def.id)) X.ringNodes = X.ringNodes.filter((n) => n.id !== def.id);
    else if (isRingNode(def.id)) ringProgress(ctx);
  }
  ctx.invalidateMods();                             // the leader is back in the city
}

// ---------------------------------------------------------------------------------------------- commands

function checkChoose(ctx: SimContext, id: number, option: string): CommandResult {
  const exp = findExpedition(ctx, id);
  if (!exp) return no('not_found');
  if (exp.phase === 'outbound') return no('busy');  // nothing to decide before the radio call
  const ev = currentEvent(ctx, exp);
  if (!ev) return no('nothing');
  const view = committedView(ctx, exp);
  const at = ev.options.findIndex((o) => o.id === option);
  if (at < 0) return no('invalid');
  const lock = optionLocks(ctx, view, ev)[at];
  return lock ? no(lock) : OK;
}

/** Zweiter Blick: the last decided check failed and its event was not re-rolled yet. Belesen makes one failed Wissen check free. */
export function rerollInfo(ctx: SimContext, exp: Expedition): { allowed: CommandResult; cost: number } {
  const cost = ctx.balance.funken.zweiterBlick;
  const last = exp.log[exp.log.length - 1];
  const opt = last ? eventDef(ctx, last.event)?.options.find((o) => o.id === last.option) : undefined;
  if (!last || last.success || !opt?.check || !exp.pendingFx) return { allowed: no('nothing'), cost };
  if (exp.rerolled.includes(last.event)) return { allowed: no('limit'), cost };
  const free = leaderDef(ctx, exp)?.expeditionTalent === 'belesen' && opt.check.skill === 'wissen' && ext(ctx, 'xb' + exp.id) === 0;
  if (free) return { allowed: OK, cost: 0 };
  return { allowed: ctx.res.get('funken') + EPS >= cost ? OK : no('funken'), cost };
}

function reroll(ctx: SimContext, exp: Expedition): void {
  const info = rerollInfo(ctx, exp);
  const last = exp.log[exp.log.length - 1]!;
  const ev = eventDef(ctx, last.event)!;
  const opt = ev.options.find((o) => o.id === last.option)!;
  if (info.cost > 0) ctx.spendFunken(info.cost, 'zweiterBlick');
  exp.rerolled.push(last.event);
  if (info.cost === 0) setExt(ctx, 'xb' + exp.id, 1);   // Belesen: the free re-roll of this trip is used
  const out = rollOutcome(ctx, exp, ev, opt, 1, exp.log.length - 1);
  if (out.success) {
    exp.fails = Math.max(0, exp.fails - 1);
    ctx.addStat('checksPassed');
  }
  exp.log[exp.log.length - 1] = { ...last, success: out.success, key: out.key };
  exp.pendingFx = out.effects;
}

export const expeditionCommands: {
  'expedition/launch': Cmd<'expedition/launch'>; 'expedition/choose': Cmd<'expedition/choose'>; 'expedition/reroll': Cmd<'expedition/reroll'>;
  'expedition/recall': Cmd<'expedition/recall'>; 'expedition/rush': Cmd<'expedition/rush'>; 'expedition/claim': Cmd<'expedition/claim'>;
  'expedition/policy': Cmd<'expedition/policy'>;
} = {
  'expedition/launch': { check: checkLaunch, run: launch },
  'expedition/choose': {
    check: (ctx, cmd) => checkChoose(ctx, cmd.id, cmd.option),
    run(ctx, cmd) {
      const exp = findExpedition(ctx, cmd.id)!;
      decide(ctx, exp, cmd.option, false);
      if (exp.phase === 'returned') autoDecide(ctx, exp);   // a Vorgabe carries on after a personal event
      if (undecided(exp) > 0) ctx.emit({ type: 'expedition/eventPending', id: exp.id, via: exp.phase === 'returned' ? 'bericht' : 'funk' });
    },
  },
  'expedition/reroll': {
    check(ctx, cmd) {
      const exp = findExpedition(ctx, cmd.id);
      return exp ? rerollInfo(ctx, exp).allowed : no('not_found');
    },
    run: (ctx, cmd) => reroll(ctx, findExpedition(ctx, cmd.id)!),
  },
  'expedition/recall': {
    check(ctx, cmd) {
      const exp = findExpedition(ctx, cmd.id);
      if (!exp) return no('not_found');
      return exp.phase === 'outbound' ? OK : no('invalid');
    },
    run(ctx, cmd) {
      const exp = findExpedition(ctx, cmd.id)!;
      const def = nodeDef(ctx, exp.node);
      const now = ctx.tick;
      exp.recalled = true;
      exp.phase = 'inbound';
      exp.arriveTick = now;
      exp.returnTick = now + Math.max(1, now - exp.startTick);
      exp.events = exp.events.slice(0, exp.eventIndex);   // the events are skipped, the node stays uncleared
      if (def) {
        const paid = supplyCost(ctx, def, exp.leader, exp.crew, exp.supply, exp.foray);
        const refund: Bundle = {};
        for (const id of Object.keys(paid) as ResourceId[]) refund[id] = Math.floor((paid[id] ?? 0) * ctx.balance.expedition.recallRefund);
        ctx.apply([{ k: 'res', bundle: refund }], 'recall');
      }
      ctx.emit({ type: 'expedition/recalled', id: exp.id });
    },
  },
  'expedition/rush': {
    check(ctx, cmd) {
      const exp = findExpedition(ctx, cmd.id);
      if (!exp) return no('not_found');
      if (exp.phase === 'returned') return no('invalid');
      if (exp.rushed) return no('limit');
      return ctx.res.get('funken') + EPS >= ctx.balance.funken.eilmarsch.cost ? OK : no('funken');
    },
    run(ctx, cmd) {
      const exp = findExpedition(ctx, cmd.id)!;
      const E = ctx.balance.funken.eilmarsch;
      ctx.spendFunken(E.cost, 'eilmarsch');
      const keep = clamp(1 - E.pct / 100, 0, 1);
      const now = ctx.tick;
      exp.rushed = true;
      if (exp.arriveTick > now) exp.arriveTick = now + Math.floor((exp.arriveTick - now) * keep);
      exp.returnTick = Math.max(exp.arriveTick, now + Math.floor((exp.returnTick - now) * keep));
    },
  },
  'expedition/claim': {
    check(ctx, cmd) {
      const exp = findExpedition(ctx, cmd.id);
      if (!exp) return no('not_found');
      if (exp.phase !== 'returned') return no('busy');
      return undecided(exp) > 0 ? no('requirements') : OK;
    },
    run: (ctx, cmd) => claim(ctx, findExpedition(ctx, cmd.id)!, false),
  },
  'expedition/policy': {
    check(ctx, cmd) {
      const exp = findExpedition(ctx, cmd.id);
      if (!exp) return no('not_found');
      if (!EXP_POLICIES.includes(cmd.policy)) return no('invalid');
      return exp.policy === cmd.policy ? no('nothing') : OK;
    },
    run(ctx, cmd) {
      const exp = findExpedition(ctx, cmd.id)!;
      exp.policy = cmd.policy;
      ctx.state.expeditions.lastPolicy = cmd.policy;
      if (exp.phase !== 'returned') return;
      autoDecide(ctx, exp);                         // home already: the new Vorgabe acts at once
      if (claimsItself(exp)) claim(ctx, exp, true);
      else if (undecided(exp) > 0) ctx.emit({ type: 'expedition/eventPending', id: exp.id, via: 'bericht' });
    },
  },
};

export const undecidedCount = undecided;
