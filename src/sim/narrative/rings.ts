// sim-narrative: generated places — endless rings (grammar tables of content.proc), the Aufholhilfe node, generated names.
import { DISTRICTS, GOODS, clamp, localRng } from '../../core';
import type { Bundle, DistrictId, EventId, ExpeditionNodeDef, GoodId, NodeKind, Rng, SimContext } from '../../core';
import { eventDef, ext, rt, setExt, text } from './rt';

type Sector = DistrictId | 'umland';
const SECTORS: readonly Sector[] = ['umland', ...DISTRICTS];
const RING_KINDS: readonly NodeKind[] = ['ruinenfeld', 'depot', 'signal', 'archiv', 'werk', 'kurios'];
const RING_ID = /^r(\d+)_(\d+)$/;
const MAX_DURATION_MIN = 480;                       // a ring place never takes longer than 8 h
const RECENT_WINDOW = 6;                            // freshness rule: nothing repeats within six expeditions
/** Main-path duration cap per tier in minutes (ARCHITECTURE 5.2a); the Aufholhilfe node takes exactly this long.
 *  CONTRACT-GAP: the caps exist only as prose, not in BalanceDef. */
const TIER_CAP_MIN: readonly number[] = [8, 15, 20, 22, 23, 30, 30];

export const isRingNode = (id: string): boolean => RING_ID.test(id);
export const isCatchUpNode = (id: string): boolean => id.startsWith('aufhol_');
export const isGuardian = (def: ExpeditionNodeDef): boolean => isRingNode(def.id) && def.rewards.some((e) => e.k === 'wunderteil');

// ---- name seed: the grammar picks of a generated place, packed into one number (ExpeditionNodeDef.proc.nameSeed)

interface NameParts { ort: number; adj: number; zustand: number; form: number; nr: number }
const packName = (p: NameParts): number => p.ort + 64 * (p.adj + 32 * (p.zustand + 16 * (p.form + 4 * p.nr)));
function unpackName(seed: number): NameParts {
  let s = Math.max(0, Math.floor(seed));
  const ort = s % 64; s = Math.floor(s / 64);
  const adj = s % 32; s = Math.floor(s / 32);
  const zustand = s % 16; s = Math.floor(s / 16);
  const form = s % 4; s = Math.floor(s / 4);
  return { ort, adj, zustand, form, nr: s % 32 };
}

/** Final German name of any expedition node. Generated: »Der|Die|Das {Adjektiv} {Ort}« or »{Ort} {Nr.}«; rare Wunder-Orte carry their event title. */
export function nodeName(ctx: SimContext, def: ExpeditionNodeDef): string {
  if (!def.proc) return text(ctx, 'node.' + def.id + '.name');
  const proc = ctx.content.proc;
  const first = def.events[0];
  if (first !== undefined && proc.wunderOrte.includes(first)) return text(ctx, 'ev.' + first + '.title');
  const p = unpackName(def.proc.nameSeed);
  const typ = proc.ortstypen[p.ort % Math.max(1, proc.ortstypen.length)];
  if (!typ) return text(ctx, 'node.' + def.id + '.name');
  const ort = text(ctx, 'proc.ort.' + typ.key);
  const adjKey = proc.adjektive[p.adj % Math.max(1, proc.adjektive.length)];
  if (p.form === 1 || adjKey === undefined) return ort + ' ' + p.nr;
  const artikel = typ.artikel.charAt(0).toUpperCase() + typ.artikel.slice(1);
  return artikel + ' ' + text(ctx, adjKey) + ' ' + ort;
}

/** Extra tokens a generated place offers to template texts: {Ort}, {Zustand}, {Begegnung}, {Erschwernis}. */
export function placeTokens(ctx: SimContext, def: ExpeditionNodeDef, expId: number): Record<string, string> {
  const out: Record<string, string> = { Ort: nodeName(ctx, def) };
  if (!def.proc) return out;
  const proc = ctx.content.proc;
  const zustand = proc.zustaende[unpackName(def.proc.nameSeed).zustand % Math.max(1, proc.zustaende.length)];
  if (zustand !== undefined) out.Zustand = text(ctx, zustand);
  const packed = ext(ctx, 'xe' + expId);
  if (packed > 0) {
    const b = proc.begegnungen[(packed - 1) % 64];
    const k = proc.komplikationen[Math.floor((packed - 1) / 64) % 64];
    if (b !== undefined) out.Begegnung = text(ctx, b);
    if (k !== undefined) out.Erschwernis = text(ctx, k);
  }
  return out;
}

// ---- freshness

function recentSet(ctx: SimContext, prefix: string): string[] {
  const out: string[] = [];
  for (const entry of ctx.state.expeditions.recentTags) {
    for (const tag of entry.split('|')) if (tag.startsWith(prefix)) out.push(tag.slice(prefix.length));
  }
  return out;                                       // oldest first
}

/** Picks a candidate whose tag was not used recently; when every candidate was, the one whose last use is oldest. */
function pickFresh<T>(candidates: readonly T[], recent: readonly string[], rng: Rng, tagOf: (t: T) => string): T | undefined {
  if (candidates.length === 0) return undefined;
  const fresh = candidates.filter((c) => !recent.includes(tagOf(c)));
  if (fresh.length > 0) return fresh[rng.int(fresh.length)];
  let best: T = candidates[0] as T;
  let bestAt = Infinity;
  for (const c of candidates) {
    const at = recent.lastIndexOf(tagOf(c));
    if (at < bestAt) { bestAt = at; best = c; }
  }
  return best;
}

// ---- templates

/** Event templates the ring generator may use right now (12.4): the Dämmer ones only while the epilogue keeps the Dämmer, plus ending and Wunder families. */
export function ringTemplates(ctx: SimContext): EventId[] {
  const { state, content } = ctx;
  const proc = content.proc;
  const ending = state.story.ending;
  const daemmer = ending ? content.endings[ending].epilogue.daemmer : true;
  const ids: EventId[] = [...proc.templates];
  if (ending) ids.push(...(proc.templatesByEnding[ending] ?? []));
  for (const mp of Object.keys(proc.ringEvents) as (keyof typeof proc.ringEvents)[]) {
    if ((state.megaprojects.progress[mp]?.stage ?? 0) >= 4) ids.push(...(proc.ringEvents[mp] ?? []));
  }
  const out: EventId[] = [];
  for (const id of ids) {
    const def = eventDef(ctx, id);
    if (!def || out.includes(id)) continue;
    if (def.needsDaemmer && !daemmer) continue;
    out.push(id);
  }
  return out;
}

function pickTemplates(ctx: SimContext, count: number, rng: Rng, recentTags: string[]): EventId[] {
  const pool = ringTemplates(ctx);
  const out: EventId[] = [];
  const recent = [...recentTags];
  for (let i = 0; i < count; i++) {
    const rest = pool.filter((id) => !out.includes(id));
    // a template without tags is its own tag
    const pick = pickFresh(rest, recent, rng, (id) => eventDef(ctx, id)?.tags?.[0] ?? id);
    if (pick === undefined) break;
    out.push(pick);
    recent.push(...(eventDef(ctx, pick)?.tags ?? [pick]));
  }
  return out;
}

// ---- ring generation

function lootBundle(ctx: SimContext, se: number, rng: Rng): Bundle {
  const seOf = ctx.balance.se;
  const goods: GoodId[] = [];
  const pool = [...GOODS];
  for (let i = 0; i < 3 && pool.length > 0; i++) goods.push(pool.splice(rng.int(pool.length), 1)[0]!);
  const shares = [0.5, 0.3, 0.2];
  const out: Bundle = {};
  goods.forEach((g, i) => { out[g] = Math.max(1, Math.round((shares[i]! * se) / Math.max(0.01, seOf[g]))); });
  return out;
}

function perimeter(t: number, rng: Rng): readonly [number, number] {
  const side = 880;
  const d = (((t % 1) + 1) % 1) * 4 * side;
  const k = Math.floor(d / side);
  const f = d - k * side;
  let x = 60;
  let y = 60;
  if (k === 0) { x = 60 + f; y = 60; } else if (k === 1) { x = 940; y = 60 + f; } else if (k === 2) { x = 940 - f; y = 940; } else { x = 60; y = 940 - f; }
  return [clamp(Math.round(x + rng.range(-24, 24)), 20, 980), clamp(Math.round(y + rng.range(-24, 24)), 20, 980)];
}

/** Replaces the ring nodes in state.expeditions.ringNodes by ring `r` (the Aufholhilfe node, if any, stays). Deterministic in the game seed and `r`. */
export function generateRing(ctx: SimContext, r: number): void {
  const { state, content, balance } = ctx;
  const exp = state.expeditions;
  const proc = content.proc;
  const cfg = balance.expedition.ring;
  const rng = localRng(state.seed, 'ring:' + r);
  const count = Math.max(1, Math.floor(cfg.nodes));
  const usedOrte: string[] = [];
  for (const old of exp.ringNodes) {
    if (!isRingNode(old.id) || !old.proc) continue;
    const typ = proc.ortstypen[unpackName(old.proc.nameSeed).ort % Math.max(1, proc.ortstypen.length)];
    if (typ) usedOrte.push(typ.key);
    delete exp.nodes[old.id];
  }
  const sectors = SECTORS.filter((s) => proc.ortstypen.some((o) => o.sectors.includes(s)));
  const tierLoot = balance.expedition.tierLoot;
  const baseSe = (tierLoot[6] ?? tierLoot[tierLoot.length - 1] ?? 0) * Math.pow(cfg.lootMul, r);
  const durMul = Math.pow(cfg.durMul, r);
  const wunderOrte = proc.wunderOrte.filter((id) => rt(ctx).events.has(id) && ext(ctx, 'wo.' + id) === 0 && usable(ctx, id));
  const templateTags = recentSet(ctx, 't:');
  const nodes: ExpeditionNodeDef[] = [];
  const offset = rng.next();
  const daemmer = state.story.ending ? content.endings[state.story.ending].epilogue.daemmer : true;
  for (let i = 0; i <= count; i++) {
    const guardian = i === count;
    const sector: Sector = sectors.length > 0 ? sectors[rng.int(sectors.length)]! : 'umland';
    const candidates = proc.ortstypen.map((o, index) => ({ o, index })).filter((c) => c.o.sectors.includes(sector));
    const typ = pickFresh(candidates, usedOrte, rng, (c) => c.o.key);
    if (typ) usedOrte.push(typ.o.key);
    const nameSeed = packName({
      ort: (typ?.index ?? 0) % 64,
      adj: proc.adjektive.length > 0 ? rng.int(Math.min(32, proc.adjektive.length)) : 0,
      zustand: proc.zustaende.length > 0 ? rng.int(Math.min(16, proc.zustaende.length)) : 0,
      form: proc.adjektive.length === 0 || rng.chance(0.25) ? 1 : 0,
      nr: 2 + rng.int(18),
    });
    let events: EventId[];
    if (!guardian && wunderOrte.length > 0 && rng.chance(0.08)) {
      const id = wunderOrte.splice(rng.int(wunderOrte.length), 1)[0]!;
      setExt(ctx, 'wo.' + id, 1);                   // rare authored one-off sites appear once per city
      events = [id];
    } else {
      events = pickTemplates(ctx, guardian || rng.chance(0.5) ? 2 : 1, rng, templateTags);
      for (const id of events) templateTags.push(...(eventDef(ctx, id)?.tags ?? [id]));
    }
    const minutes = guardian ? 45 : 15 + rng.int(26);
    const id = 'r' + r + '_' + i;
    nodes.push({
      id, chapter: state.story.chapter, tier: 7 + r, sector,
      kind: guardian ? (daemmer ? 'daemmerknoten' : 'kurios') : RING_KINDS[rng.int(RING_KINDS.length)]!,
      pos: perimeter(offset + i / (count + 1), rng),
      links: i < 2 ? [] : ['r' + r + '_' + (i - 2), 'r' + r + '_' + (i - 1)],
      critical: false,
      durationMin: Math.min(MAX_DURATION_MIN, Math.round(minutes * durMul)),
      crew: [0, 4],
      events,
      loot: lootBundle(ctx, baseSe, rng),
      rewards: guardian ? [{ k: 'wunderteil', n: 1 }, { k: 'res', bundle: { datenkerne: 1 } }] : [],
      proc: { nameSeed },
    });
  }
  exp.ringNodes = [...exp.ringNodes.filter((n) => !isRingNode(n.id)), ...nodes];
  exp.ring = r;
}

function usable(ctx: SimContext, id: EventId): boolean {
  const def = eventDef(ctx, id);
  const ending = ctx.state.story.ending;
  return !!def && !(def.needsDaemmer && ending !== null && !ctx.content.endings[ending].epilogue.daemmer);
}

/** After an ending: uncleared ring places drop templates that no longer exist in this world (e.g. `needsDaemmer`). */
export function refreshRingEvents(ctx: SimContext): void {
  const exp = ctx.state.expeditions;
  const allowed = ringTemplates(ctx);
  const proc = ctx.content.proc;
  for (const def of exp.ringNodes) {
    if (!isRingNode(def.id) || exp.nodes[def.id]?.cleared) continue;
    if (def.events.every((id) => allowed.includes(id) || (proc.wunderOrte.includes(id) && usable(ctx, id)))) continue;
    const rng = localRng(ctx.state.seed, 'refresh:' + def.id);
    def.events = pickTemplates(ctx, Math.max(1, def.events.length), rng, recentSet(ctx, 't:'));
  }
}

/** Events of a ring expedition, fixed at launch: fresh templates, encounter and complication against the last six expeditions. Records the tags. */
export function ringLaunch(ctx: SimContext, def: ExpeditionNodeDef, expId: number, seed: number): EventId[] {
  const exp = ctx.state.expeditions;
  const proc = ctx.content.proc;
  const rng = localRng(seed, 'ring-launch');
  const first = def.events[0];
  const special = first !== undefined && proc.wunderOrte.includes(first);
  const events = special ? def.events.filter((id) => usable(ctx, id)) : pickTemplates(ctx, Math.max(1, def.events.length), rng, recentSet(ctx, 't:'));
  const tags: string[] = [];
  if (def.proc) {
    const typ = proc.ortstypen[unpackName(def.proc.nameSeed).ort % Math.max(1, proc.ortstypen.length)];
    if (typ) tags.push('o:' + typ.key);
  }
  const b = pickFresh(proc.begegnungen.map((_, i) => i), recentSet(ctx, 'b:'), rng, String);
  const k = pickFresh(proc.komplikationen.map((_, i) => i), recentSet(ctx, 'k:'), rng, String);
  if (b !== undefined) tags.push('b:' + b);
  if (k !== undefined) tags.push('k:' + k);
  setExt(ctx, 'xe' + expId, 1 + ((b ?? 0) % 64) + 64 * ((k ?? 0) % 64));
  for (const id of events) for (const tag of eventDef(ctx, id)?.tags ?? [id]) tags.push('t:' + tag);
  exp.recentTags.push(tags.join('|'));
  while (exp.recentTags.length > RECENT_WINDOW) exp.recentTags.shift();
  return [...events];
}

// ---- Aufholhilfe

/** One generated place `aufhol_<chapter>` in the chapter's sector whose loot is `good`, worth 2 × tierLoot SE (12.4). */
export function generateCatchUpNode(ctx: SimContext, chapter: number, good: GoodId): ExpeditionNodeDef {
  const { state, content, balance } = ctx;
  const tier = clamp(chapter, 1, 7);
  const sector: Sector = content.chapters[chapter]?.district ?? 'umland';
  const proc = content.proc;
  const rng = localRng(state.seed, 'aufhol:' + chapter);
  const candidates = proc.ortstypen.map((o, index) => ({ o, index })).filter((c) => c.o.sectors.includes(sector));
  const typ = candidates.length > 0 ? candidates[rng.int(candidates.length)]! : undefined;
  const near = content.nodes.filter((n) => n.sector === sector);
  const anchor = near.length > 0 ? near[rng.int(near.length)]!.pos : ([500, 500] as const);
  const se = 2 * (balance.expedition.tierLoot[tier - 1] ?? 0);
  const def: ExpeditionNodeDef = {
    id: 'aufhol_' + chapter, chapter, tier, sector, kind: 'depot',
    pos: [clamp(Math.round(anchor[0] + rng.range(-60, 60)), 20, 980), clamp(Math.round(anchor[1] + rng.range(-60, 60)), 20, 980)],
    links: [], critical: false,
    durationMin: TIER_CAP_MIN[tier - 1] ?? 30,
    crew: [0, 4],
    events: rt(ctx).events.has('pt_fund') ? ['pt_fund'] : [],
    loot: { [good]: Math.max(1, Math.round(se / Math.max(0.01, balance.se[good]))) },
    rewards: [],
    proc: {
      nameSeed: packName({
        ort: (typ?.index ?? 0) % 64,
        adj: proc.adjektive.length > 0 ? rng.int(Math.min(32, proc.adjektive.length)) : 0,
        zustand: proc.zustaende.length > 0 ? rng.int(Math.min(16, proc.zustaende.length)) : 0,
        form: proc.adjektive.length === 0 ? 1 : 0,
        nr: 2 + rng.int(18),
      }),
    },
  };
  const exp = state.expeditions;
  exp.ringNodes = [...exp.ringNodes.filter((n) => n.id !== def.id), def];
  return def;
}
