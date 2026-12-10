// sim-narrative: per-sim runtime (content indices, caches), text resolution and small shared helpers.
// Nothing here is saved; everything is rebuilt lazily from GameState + content.
import { hashString, localRng } from '../../core';
import type {
  BuildingInst, Bundle, CommandResult, DialogueDef, EchoDef, EventId, Expedition, ExpeditionEventDef, ExpeditionNodeDef, NodeId, ReasonCode, SimContext,
  SpecialistId, SpecialistState,
} from '../../core';

export const OK: CommandResult = { ok: true };
export const no = (reason: ReasonCode, detail?: Bundle | string): CommandResult =>
  (detail === undefined ? { ok: false, reason } : { ok: false, reason, detail });

export interface TeamInfo { slots: number; postTier: number; gearTier: number; funkturm: boolean }

export interface Rt {
  nodes: Map<NodeId, ExpeditionNodeDef>;          // authored nodes
  events: Map<EventId, ExpeditionEventDef>;
  dialogues: Map<string, DialogueDef>;
  echos: Map<string, EchoDef>;
  triggered: DialogueDef[];                       // dialogues with a trigger, highest priority first (stable)
  team: TeamInfo | null;                          // cache; null = stale
  claimed: Expedition[];                          // the last claimed expeditions (session only), so that their report stays readable
}

const RTS = new WeakMap<SimContext, Rt>();

export function rt(ctx: SimContext): Rt {
  let r = RTS.get(ctx);
  if (!r) {
    const c = ctx.content;
    r = {
      nodes: new Map(c.nodes.map((n) => [n.id, n])),
      events: new Map(c.events.map((e) => [e.id, e])),
      dialogues: new Map(c.dialogues.map((d) => [d.id, d])),
      echos: new Map(c.echos.map((e) => [e.id, e])),
      triggered: c.dialogues
        .map((d, i) => ({ d, i }))
        .filter((x) => x.d.trigger !== undefined)
        .sort((a, b) => (b.d.priority ?? 0) - (a.d.priority ?? 0) || a.i - b.i)
        .map((x) => x.d),
      team: null,
      claimed: [],
    };
    RTS.set(ctx, r);
  }
  return r;
}

/** Authored node, generated ring node or the Aufholhilfe node. */
export function nodeDef(ctx: SimContext, id: NodeId): ExpeditionNodeDef | undefined {
  return rt(ctx).nodes.get(id) ?? ctx.state.expeditions.ringNodes.find((n) => n.id === id);
}

export function eventDef(ctx: SimContext, id: EventId): ExpeditionEventDef | undefined {
  return rt(ctx).events.get(id);
}

// ---- small numeric extras (state.ext.narrative)

export const ext = (ctx: SimContext, key: string): number => ctx.state.ext.narrative[key] ?? 0;
export function setExt(ctx: SimContext, key: string, v: number): void {
  if (v === 0) delete ctx.state.ext.narrative[key];
  else ctx.state.ext.narrative[key] = v;
}

// ---- team slots, post and gear tier (from the active Kundschafterposten; cached, stale on building events and mods/changed)

const works = (b: BuildingInst): boolean => (b.state === 'active' || b.state === 'upgrading') && b.level >= 1;

export function teamInfo(ctx: SimContext): TeamInfo {
  const r = rt(ctx);
  if (r.team) return r.team;
  let postSlots = 0;
  let postTier = 0;
  let gearTier = 0;
  let funkturm = false;
  for (const b of ctx.state.buildings.list) {
    if (!works(b)) continue;
    if (b.type === 'funkturm') funkturm = true;
    const def = ctx.content.buildings[b.type];
    const lv = def?.levels[Math.min(b.level, def.levels.length) - 1];
    if (!lv || lv.teamSlots === undefined) continue;
    if (lv.teamSlots > postSlots) postSlots = lv.teamSlots;
    if (b.level > postTier) postTier = b.level;
    if ((lv.gearTier ?? 0) > gearTier) gearTier = lv.gearTier ?? 0;
  }
  const slots = Math.max(1, Math.floor(1 + ctx.stat('teamSlots', postSlots) + 1e-6));
  r.team = { slots, postTier, gearTier, funkturm };
  return r.team;
}

// ---- specialists

export const EMPTY_SPECIALIST: SpecialistState = { level: 1, xp: 0, at: null, status: null, statusUntil: 0, restUntil: 0, faehrte: 0 };

export function specialistFree(ctx: SimContext, id: SpecialistId): boolean {
  const s = ctx.state.specialists[id];
  return !!s && s.at === null && s.status === null && s.restUntil <= ctx.tick;
}

// ---- text (the only sim system that resolves final German text; ARCHITECTURE 11)

const MISSING_L = '⟦';
const MISSING_R = '⟧';
export const TOKEN_LEADER = 'Anf\u00fchrer';

/** Raw string for a key; after an ending the variant '<key>@<endingId>' wins when it exists. */
export function rawText(ctx: SimContext, key: string): string | undefined {
  const table = ctx.content.strings;
  const ending = ctx.state.story.ending;
  if (ending) {
    const v = table[key + '@' + ending];
    if (v !== undefined) return v;
  }
  return table[key];
}

export const hasText = (ctx: SimContext, key: string): boolean => rawText(ctx, key) !== undefined;

export function fill(raw: string, tokens: Record<string, string | number>): string {
  return raw.replace(/\{([^{}]+)\}/g, (m, name: string) => (name in tokens ? String(tokens[name]) : m));
}

export function kiName(ctx: SimContext): string {
  const s = ctx.state.story;
  // From the fourth Splitter on she has her name back; after an ending that ends the Nachleuchten she keeps the name Docht.
  // CONTRACT-GAP: EndingDef has no field for the KI name after an ending; the Abend epilogue is recognised by saum 'flocke'.
  const ending = s.ending ? ctx.content.endings[s.ending] : undefined;
  const kandela = s.splitter >= 4 && ending?.epilogue.saum !== 'flocke';
  return ctx.content.strings[kandela ? 'ki.kandela' : 'ki.docht'] ?? (kandela ? 'Kandela' : 'Docht');
}

export function baseTokens(ctx: SimContext): Record<string, string> {
  const st = ctx.state.settings;
  const titleKey = st.title === 'lichtwartin' ? 'title.lichtwartin' : 'title.lichtwart';
  return {
    KI: kiName(ctx),
    Titel: ctx.content.strings[titleKey] ?? (st.title === 'lichtwartin' ? 'Lichtwartin' : 'Lichtwart'),
    Stadt: st.name,
  };
}

/** Final text for a key with the standard tokens (+ extra); a missing key renders visibly, like core `t()`. */
export function text(ctx: SimContext, key: string, extra?: Record<string, string | number>): string {
  const raw = rawText(ctx, key);
  if (raw === undefined) return MISSING_L + key + MISSING_R;
  return fill(raw, extra ? { ...baseTokens(ctx), ...extra } : baseTokens(ctx));
}

/** Text of the first existing key, or `fallback`. */
export function textOr(ctx: SimContext, keys: readonly string[], fallback: string, extra?: Record<string, string | number>): string {
  for (const k of keys) {
    const raw = rawText(ctx, k);
    if (raw !== undefined) return fill(raw, extra ? { ...baseTokens(ctx), ...extra } : baseTokens(ctx));
  }
  return fallback;
}

export function residentName(ctx: SimContext, seed: number, salt: string): string {
  const names = ctx.content.ambient.names;
  return names.length > 0 ? names[localRng(seed, 'name:' + salt).int(names.length)]! : '';
}

export function specialistName(ctx: SimContext, id: SpecialistId): string {
  return ctx.content.strings['spec.' + id + '.name'] ?? id;
}

export const seedOf = (a: number, salt: string): number => (hashString(a + ':' + salt) & 0x7fffffff);
