// Trade and edicts (ARCHITECTURE 12.3 steps 8 and 9). The ratio floors are hard: worst-case trading in a circle always loses.
import { EPS, GOODS, localRng } from '../../core';
import type { Bundle, CommandResult, EdictDef, EdictId, GoodId, ResourceId, SimContext, TradeOffer } from '../../core';
import { OK, ext, no, setExt } from './rt';
import { edictSlots } from './structure';

const isGood = (id: unknown): id is GoodId => typeof id === 'string' && (GOODS as readonly string[]).includes(id);

// ------------------------------------------------------------------------------------------------ known resources

/** A resource the player has met: tier-0 goods, anything in stock or seen before, anything an unlocked building makes. */
export function known(ctx: SimContext, id: ResourceId): boolean {
  if (id === 'funken') return ctx.feature('funken');
  if (id === 'wissen') return ctx.feature('research') || ctx.res.get('wissen') > 0;
  if (ctx.content.resources[id]?.tier === 0 && id !== 'datenkerne') return true;
  return ext(ctx, 'seen.' + id) === 1 || ctx.res.get(id) > 0;
}

/** Once per second: remember what has been in stock or can be produced. */
export function noteSeen(ctx: SimContext): void {
  for (const g of GOODS) {
    if (ext(ctx, 'seen.' + g) === 1) continue;
    if (ctx.res.get(g) > 0) setExt(ctx, 'seen.' + g, 1);
  }
  if (ext(ctx, 'seen.datenkerne') !== 1 && ctx.res.get('datenkerne') > 0) setExt(ctx, 'seen.datenkerne', 1);
  for (const id of ctx.state.unlocks.buildings) {
    const def = ctx.content.buildings[id];
    if (!def) continue;
    for (const lv of def.levels) {
      if (!lv.produces) continue;
      for (const g of GOODS) if ((lv.produces[g] ?? 0) > 0 && ext(ctx, 'seen.' + g) !== 1) setExt(ctx, 'seen.' + g, 1);
    }
  }
}

// ------------------------------------------------------------------------------------------------ trade

export function tradeRatio(ctx: SimContext): number {
  const t = ctx.balance.trade;
  return Math.max(t.minRatio, ctx.stat('tradeRatio', t.ratio));
}

function volumeCap(ctx: SimContext): number {
  const { balance, derived } = ctx;
  let se = 0;
  for (const g of GOODS) {
    const cap = derived.econ.caps[g];
    if (Number.isFinite(cap)) se += cap * balance.se[g];
  }
  return Math.max(0, balance.trade.volumeShare * se * ctx.stat('tradeVolume', 1));
}

export function volumeLeft(ctx: SimContext): number {
  const used = ctx.state.trade.day === ctx.day ? ctx.state.trade.volumeUsed : 0;
  return Math.max(0, volumeCap(ctx) - used);
}

export function tradeQuote(ctx: SimContext, give: GoodId, get: GoodId, amount: number): { receive: number; allowed: CommandResult } {
  if (!isGood(give) || !isGood(get) || give === get || !Number.isFinite(amount) || amount <= 0) return { receive: 0, allowed: no('invalid') };
  const se = ctx.balance.se;
  const receive = (amount * se[give]) / se[get] / tradeRatio(ctx);
  let allowed: CommandResult = OK;
  if (!ctx.feature('trade')) allowed = no('locked');
  else if (!known(ctx, give) || !known(ctx, get)) allowed = no('locked');
  else if (!ctx.res.has({ [give]: amount })) allowed = no('cost', ctx.res.missing({ [give]: amount }));
  else if (amount * se[give] > volumeLeft(ctx) + EPS) allowed = no('limit');
  return { receive, allowed };
}

/** Whatever does not fit goes to the Ruecklage; nothing a trade bought is ever lost. */
function store(ctx: SimContext, bundle: Bundle): void {
  const over = ctx.res.addBundle(bundle);
  const r = ctx.state.offline.ruecklage;
  for (const id of Object.keys(over) as ResourceId[]) r[id] = (r[id] ?? 0) + (over[id] ?? 0);
}

export function exchange(ctx: SimContext, give: GoodId, get: GoodId, amount: number): void {
  const q = tradeQuote(ctx, give, get, amount);
  const t = ctx.state.trade;
  if (t.day !== ctx.day) rollDay(ctx);
  ctx.res.pay({ [give]: amount });
  store(ctx, { [get]: q.receive });
  t.volumeUsed += amount * ctx.balance.se[give];
  ctx.emit({ type: 'trade/done' });
}

export function canOffer(ctx: SimContext, index: number): CommandResult {
  if (!ctx.feature('trade')) return no('locked');
  const o = ctx.state.trade.offers[index];
  if (!Number.isInteger(index) || !o) return no('not_found');
  if (o.taken) return no('nothing');
  if (!ctx.res.has(o.give)) return no('cost', ctx.res.missing(o.give));
  return OK;
}

export function takeOffer(ctx: SimContext, index: number): void {
  const o = ctx.state.trade.offers[index]!;
  ctx.res.pay(o.give);
  store(ctx, o.get);
  o.taken = true;
  ctx.emit({ type: 'trade/done' });
}

/** New game-day: the volume is fresh and the day's offers are drawn (seeded by the save seed and the day, so a reload never changes them). */
export function rollDay(ctx: SimContext): void {
  const { state, balance } = ctx;
  const t = state.trade;
  t.day = ctx.day;
  t.volumeUsed = 0;
  t.offers = [];
  if (!ctx.feature('trade')) return;
  const goods = GOODS.filter((g) => known(ctx, g));
  if (goods.length < 2) return;
  const count = Math.max(0, Math.floor(ctx.stat('tradeOffers', balance.trade.offers) + 1e-9));
  const ratio = Math.max(balance.trade.minOfferRatio, balance.trade.offerRatio);
  const rng = localRng(state.seed, 'trade:' + ctx.day);
  const budget = Math.max(20, volumeCap(ctx));
  const se = balance.se;
  for (let i = 0; i < count; i++) {
    const get = rng.pick(goods);
    const give = rng.pick(goods.filter((g) => g !== get));
    const value = budget * rng.range(0.08, 0.2);                 // SE the offer hands out
    const getN = Math.max(1, Math.round(value / se[get]));
    const giveN = Math.max(1, Math.ceil((getN * se[get] * ratio) / se[give] - 1e-9));   // rounded against the player: never better than the floor
    const offer: TradeOffer = { give: { [give]: giveN }, get: { [get]: getN }, taken: false };
    t.offers.push(offer);
  }
}

// ------------------------------------------------------------------------------------------------ edicts

export const findEdict = (ctx: SimContext, id: EdictId): EdictDef | undefined => ctx.content.edicts.find((e) => e.id === id);

export function canSetEdict(ctx: SimContext, slot: number, edict: EdictId | null): CommandResult {
  if (!ctx.feature('edicts')) return no('locked');
  const slots = edictSlots(ctx);
  if (!Number.isInteger(slot) || slot < 0 || slot >= slots) return no('invalid');
  const e = ctx.state.edicts;
  const current = e.active[slot] ?? null;
  if (edict !== null) {
    const def = findEdict(ctx, edict);
    if (!def) return no('not_found');
    if (!ctx.req(def.requires)) return no('requirements');
    if (current !== edict && e.active.some((a, i) => a === edict && i < slots)) return no('busy');
  }
  if (current === edict) return no('nothing');
  if ((e.changedDay[slot] ?? -1) === ctx.day) return no('cooldown');
  return OK;
}

export function setEdict(ctx: SimContext, slot: number, edict: EdictId | null): void {
  const e = ctx.state.edicts;
  while (e.active.length <= slot) e.active.push(null);
  while (e.changedDay.length <= slot) e.changedDay.push(-1);
  for (let i = 0; i < e.active.length; i++) if (edict !== null && i !== slot && e.active[i] === edict) e.active[i] = null;   // a copy left in a lost slot
  e.active[slot] = edict;
  e.changedDay[slot] = ctx.day;
  ctx.invalidateMods();
  ctx.emit({ type: 'edict/changed', slot });
}

export function edictInfo(ctx: SimContext): { slots: number; active: (EdictId | null)[]; available: EdictId[]; canChange: boolean } {
  const slots = edictSlots(ctx);
  const e = ctx.state.edicts;
  const active: (EdictId | null)[] = [];
  let free = false;
  for (let i = 0; i < slots; i++) {
    active.push(e.active[i] ?? null);
    if ((e.changedDay[i] ?? -1) !== ctx.day) free = true;
  }
  const unlocked = ctx.feature('edicts');
  return {
    slots, active,
    available: unlocked ? ctx.content.edicts.filter((d) => ctx.req(d.requires)).map((d) => d.id) : [],
    canChange: unlocked && free,
  };
}
