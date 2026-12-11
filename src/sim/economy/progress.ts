// Progress (ARCHITECTURE 12.3 steps 10-12 and 14): Funken (this system is the ONLY writer), Schub, Leuchtkraft and rank, achievements, HUD helpers.
import { EPS, GOODS, RESOURCES, TICKS_PER_MINUTE, TICKS_PER_SECOND } from '../../core';
import type { BuildingId, CommandResult, DistrictId, FunkenGainId, ResourceId, SimContext, SimEvent } from '../../core';
import { HUD_CHIPS, OK, ext, isRunning, no, setExt } from './rt';
import type { Runtime } from './rt';
import { rectOf } from './structure';
import { known } from './trade';

// ------------------------------------------------------------------------------------------------ Funken

/** Pays `units` times a row of the gain table. Night bonus and funkenGain apply; the result is clamped to the cap. */
export function gain(ctx: SimContext, id: FunkenGainId, reason: string, units = 1): void {
  if (!ctx.feature('funken') || units <= 0) return;
  const f = ctx.balance.funken;
  const raw = (f.gains[id] ?? 0) * units * (ctx.phase === 'nacht' ? f.nightMul : 1) * Math.max(0, ctx.stat('funkenGain', 1));
  if (raw <= 0) return;
  const added = raw - ctx.res.add('funken', raw);
  if (added > EPS) ctx.emit({ type: 'funken/gained', n: added, reason });
}

const spotKey = (type: string, x: number, y: number): string => 'fp.' + type + '.' + x + '.' + y;

/** The gain table of 12.3: every Funke comes from one of these events. */
export function funkenEvent(ctx: SimContext, ev: SimEvent): void {
  const { state, balance } = ctx;
  const F = state.funken;
  switch (ev.type) {
    case 'light/changed': {
      if (ev.newlyRevealed <= 0) return;
      F.revealAcc += ev.newlyRevealed;
      const n = Math.floor(F.revealAcc / 10);
      if (n > 0) {
        F.revealAcc -= n * 10;
        gain(ctx, 'reveal10', 'reveal', n);
      }
      return;
    }
    case 'rubble/cleared': {
      if (ev.auto) return;
      F.rubbleAcc += 1;
      const n = Math.floor(F.rubbleAcc / 2);
      if (n > 0) {
        F.rubbleAcc -= n * 2;
        gain(ctx, 'rubble2', 'rubble', n);
      }
      return;
    }
    case 'building/completed': {
      const b = ctx.building(ev.id);
      const def = b ? ctx.content.buildings[b.type] : undefined;
      if (!b || !def || def.category === 'dekor' || def.placement === 'fixed') return;
      if ((F.paid[ev.id] ?? 0) >= ev.level) return;
      F.pending = F.pending.filter((p) => !(p.id === ev.id && p.level === ev.level));
      F.pending.push({ id: ev.id, level: ev.level, at: ctx.tick + balance.funken.holdSeconds * TICKS_PER_SECOND });
      return;
    }
    case 'building/removed': {
      // a re-build on the same spot never pays again for the levels this building was already rewarded for
      const paid = F.paid[ev.id];
      if (paid !== undefined) {
        const key = spotKey(ev.building, ev.rect.x, ev.rect.y);
        if (paid > ext(ctx, key)) setExt(ctx, key, paid);
        delete F.paid[ev.id];
      }
      if (F.pending.some((p) => p.id === ev.id)) F.pending = F.pending.filter((p) => p.id !== ev.id);
      return;
    }
    case 'ruin/salvaged': case 'ruin/preserved': gain(ctx, 'ruin', 'ruin'); return;
    case 'landmark/stage': gain(ctx, 'landmarkStage', 'landmark'); return;
    case 'expedition/eventResolved': if (!ev.auto) gain(ctx, 'event', 'event'); return;
    case 'expedition/claimed':
      gain(ctx, 'expeditionBase', 'expedition');
      if (ev.tier > 0) gain(ctx, 'expeditionPerTier', 'expedition', ev.tier);
      return;
    case 'research/completed': gain(ctx, 'research', 'research'); return;
    case 'echo/read': gain(ctx, 'echo', 'echo'); return;
    case 'pickup/collected':
      if (ev.kind === 'saumlicht' || ev.kind === 'flocke' || ev.kind === 'bitte') gain(ctx, 'saumlicht', 'saumlicht', ev.auto ? balance.saumlicht.autoShare : 1);
      return;
    case 'story/chapter': case 'rank/up': case 'megaproject/stage': gain(ctx, 'milestone', ev.type); return;
    case 'flood/ended': case 'weather/stormEnded': if (ev.held) gain(ctx, 'heldNight', ev.type); return;
    default: break;
  }
}

/** Held building rewards that came due, and the funkenPerMin trickle. */
export function tickFunken(ctx: SimContext, rt: Runtime): void {
  const F = ctx.state.funken;
  if (F.pending.length > 0 && F.pending.some((p) => p.at <= ctx.tick)) {
    const due = F.pending.filter((p) => p.at <= ctx.tick);
    F.pending = F.pending.filter((p) => p.at > ctx.tick);
    for (const p of due) {
      const b = ctx.building(p.id);
      if (!b || b.level < p.level || (F.paid[p.id] ?? 0) >= p.level) continue;
      const def = ctx.content.buildings[b.type];
      if (!def || def.category === 'dekor') continue;
      const rect = rectOf(ctx, b);
      const rebuilt = ext(ctx, spotKey(b.type, rect.x, rect.y)) >= p.level;
      F.paid[p.id] = p.level;
      if (!rebuilt) gain(ctx, p.level <= 1 ? 'buildingHeld' : 'upgradeHeld', p.level <= 1 ? 'building' : 'upgrade');
    }
  }
  if (rt.funkenPerMin > 0 && ctx.feature('funken')) {
    const acc = ext(ctx, 'trickle') + rt.funkenPerMin / TICKS_PER_MINUTE;
    if (acc >= 1) {
      const added = 1 - ctx.res.add('funken', 1);
      if (added > EPS) ctx.emit({ type: 'funken/gained', n: added, reason: 'trickle' });
      setExt(ctx, 'trickle', acc - 1);
    } else {
      setExt(ctx, 'trickle', acc);
    }
  }
}

// ------------------------------------------------------------------------------------------------ Schub

export function schubInfo(ctx: SimContext, building: BuildingId, district: DistrictId): { cost: number; count: number; active: boolean; allowed: CommandResult } {
  const { state, balance, content } = ctx;
  const s = balance.funken.schub;
  const def = content.buildings[building];
  let count = 0;
  if (def) {
    for (const b of state.buildings.list) {
      if (b.type !== building || !isRunning(b)) continue;
      const r = rectOf(ctx, b);
      if (ctx.districtAt(Math.floor(r.x + r.w / 2), Math.floor(r.y + r.h / 2)) === district) count++;
    }
  }
  const cost = Math.min(s.maxCost, s.base + s.perBuilding * count);
  const live = state.boosts.filter((x) => x.until > ctx.tick);
  const active = live.some((x) => x.building === building && x.district === district);
  let allowed: CommandResult = OK;
  if (!def || !state.districts[district]) allowed = no('invalid');
  else if (!ctx.feature('funken')) allowed = no('locked');
  else if (!def.levels.some((l) => l.produces)) allowed = no('invalid');
  else if (count === 0) allowed = no('nothing');
  else if (active) allowed = no('busy');
  else if (live.length >= s.max) allowed = no('limit');
  else if (ctx.res.get('funken') + EPS < cost) allowed = no('funken');
  return { cost, count, active, allowed };
}

export function expireBoosts(ctx: SimContext): void {
  const { state } = ctx;
  if (state.boosts.length === 0 || !state.boosts.some((b) => b.until <= ctx.tick)) return;
  state.boosts = state.boosts.filter((b) => b.until > ctx.tick);
  ctx.invalidateMods();
}

// ------------------------------------------------------------------------------------------------ Leuchtkraft, rank, achievements

export function rankThreshold(ctx: SimContext, rank: number): number {
  const r = ctx.balance.rank;
  return rank <= r.flatFrom ? r.lkPerRankSq * rank * rank : r.lkPerRankSq * r.flatFrom * r.flatFrom + (rank - r.flatFrom) * r.flatStep;
}

export function computeLeuchtkraft(ctx: SimContext, rt: Runtime): void {
  const { state, derived, content, balance } = ctx;
  const w = balance.rank.lk;
  const parts: { key: string; value: number }[] = [];
  const add = (key: string, value: number): void => { parts.push({ key, value }); };
  let preserved = 0;
  for (const site of derived.world.ruins) if (!site.landmark && state.ruins[site.id]?.s === 'preserved') preserved += site.rect.w * site.rect.h;
  let echos = 0;
  let alltag = 0;
  for (const e of state.story.echos) {
    if (e.k === 'echo') echos++;
    else alltag++;
  }
  let refined = 0;
  for (const id of Object.keys(state.research.refine)) refined += state.research.refine[id] ?? 0;
  let decor = 0;
  for (const b of state.buildings.list) {
    if (b.level < 1 || b.state === 'queued' || b.state === 'constructing') continue;
    decor += content.buildings[b.type]?.levels[b.level - 1]?.leuchtkraft ?? 0;
  }
  let meister = 0;
  for (const id of Object.keys(state.achievements)) if (id.startsWith('meister_')) meister++;

  add('lit', (w.lit ?? 1) * rt.litScore);
  add('resident', (w.resident ?? 0) * state.pop.residents);
  add('landmark', (w.landmark ?? 0) * ctx.statValue('landmarksRestored'));
  add('quelle', (w.quelle ?? 0) * ctx.statValue('quellenTended'));
  add('preservedCell', (w.preservedCell ?? 0) * preserved);
  add('research', (w.research ?? 0) * (state.research.done.length + refined));
  add('echo', (w.echo ?? 0) * echos);
  add('alltag', (w.alltag ?? 0) * alltag);
  add('ring', (w.ring ?? 0) * ctx.statValue('ringsCleared'));
  add('meister', (w.meister ?? 0) * meister);
  add('wunderStage', (w.wunderStage ?? 0) * ctx.statValue('wunderStages'));
  add('dekor', decor);
  add('bonus', ctx.stat('leuchtkraft', 0));
  let sum = 0;
  for (const p of parts) sum += p.value;
  rt.lkParts = parts;
  derived.econ.leuchtkraft = sum;
}

export function tickRank(ctx: SimContext, rt: Runtime): void {
  computeLeuchtkraft(ctx, rt);
  const { state, content, balance } = ctx;
  const lk = ctx.derived.econ.leuchtkraft;
  // the Stadtrang arrives with chapter 1 (GAME_DESIGN 15.1): in the prologue the start light alone would pass ranks 1 and 2
  // and fill the store before the first rubble, which the tutorial promises to show going into the store (5.1)
  if (state.story.chapter < 1) return;
  while (state.rank < balance.rank.max && lk + EPS >= rankThreshold(ctx, state.rank + 1)) {
    state.rank += 1;
    const reward = content.ranks[state.rank];
    if (reward) ctx.apply(reward.effects, 'rank');
    ctx.invalidateMods();
    ctx.emit({ type: 'rank/up', rank: state.rank });
  }
}

export function tickAchievements(ctx: SimContext): void {
  const done = ctx.state.achievements;
  for (const a of ctx.content.achievements) {
    if (done[a.id] !== undefined || !ctx.req(a.req)) continue;
    done[a.id] = ctx.tick;
    if (a.reward) ctx.apply(a.reward, 'achievement');
    ctx.emit({ type: 'achievement/unlocked', id: a.id });
  }
}

// ------------------------------------------------------------------------------------------------ HUD helpers

/** At most three resources for the chip row: the pinned one, what the current megaproject stage still lacks, then the basics. */
export function hudResources(ctx: SimContext): ResourceId[] {
  const out: ResourceId[] = [];
  const push = (r: ResourceId): void => {
    if (out.length < HUD_CHIPS && r !== 'funken' && !out.includes(r) && known(ctx, r)) out.push(r);
  };
  const pinned = ctx.state.pinned;
  if (pinned) push(pinned);
  const mp = ctx.q.city.activeMegaproject();
  if (mp) {
    const need = ctx.q.city.megaprojectInfo(mp).need;
    const se = ctx.balance.se as Partial<Record<ResourceId, number>>;
    const lacking = (Object.keys(need) as ResourceId[])
      .map((r) => ({ r, gap: Math.max(0, (need[r] ?? 0) - ctx.res.get(r)) * (se[r] ?? 1) }))
      .filter((x) => x.gap > 0)
      .sort((a, b) => b.gap - a.gap || RESOURCES.indexOf(a.r) - RESOURCES.indexOf(b.r));
    for (const x of lacking) push(x.r);
  }
  for (const g of GOODS) push(g);
  return out;
}

export function canPin(ctx: SimContext, res: ResourceId | null): CommandResult {
  if (res !== null && !(RESOURCES as readonly string[]).includes(res)) return no('invalid');
  if (res === 'funken') return no('invalid');
  if (res === ctx.state.pinned) return no('nothing');
  if (res !== null && !known(ctx, res)) return no('locked');
  return OK;
}
