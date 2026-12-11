// View-model functions of the screens: pure, DOM-free, unit-tested (tests/ui-screens). Screens turn their results into elements.
import { ENDING_IDS, EXP_POLICIES, RESEARCH_BRANCHES, RESOURCES, SKILL_IDS, SPECIALIST_IDS } from '../../core/ids';
import type { BookmarkId } from '../../core/ports';
import type { EndingId, ExpPolicy, NodeId, ResearchBranch, ResearchId, ResourceId, SkillId, SpecialistId, UiScreenId } from '../../core/ids';
import { EDICT_LOOKS } from '../../core/content';
import type { NodeKind, ResearchDef, SpecialistDef } from '../../core/content';
import type { EchoRef, Expedition } from '../../core/state';
import type { OfflineSummary } from '../../core/sim';
import type { SimEvent } from '../../core/events';
import { CODEX_CATEGORIES } from '../../core/types';
import type { Bundle, Effect, MemberStatus } from '../../core/types';
import { fmtNum, t } from '../../core/strings';

// ------------------------------------------------------------------------------------------------ parameters (13.5)

/** Screen ids registered by this module (ARCHITECTURE 13.5). */
export const SCREEN_IDS = [
  'title', 'newgame', 'credits', 'expeditions', 'team', 'event', 'report', 'research', 'wachbuch', 'echo', 'specialists', 'stadt', 'trade',
  'settings', 'photo', 'chapter', 'offline', 'assembly', 'ending', 'legacy',
] as const;


export const WACHBUCH_TABS = ['echos', 'stimmen', 'orte', 'fundstuecke', 'sternbilder', 'andenken', 'chronik', 'erfolge'] as const;
export type WachbuchTab = (typeof WACHBUCH_TABS)[number];
export const STADT_TABS = ['zuversicht', 'erlasse', 'praegung', 'rang'] as const;
export type StadtTab = (typeof STADT_TABS)[number];
export const NODE_KINDS: readonly NodeKind[] = ['ruinenfeld', 'depot', 'signal', 'archiv', 'werk', 'daemmerknoten', 'tor', 'kurios', 'splitter'];
export const SUPPLIES = ['knapp', 'normal', 'reichlich'] as const;
export type Supply = (typeof SUPPLIES)[number];
export const TALENTS: readonly SpecialistDef['expeditionTalent'][] = ['schluesselbund', 'pfiff', 'kurs_halten', 'belesen', 'zaeh', 'heilkunde', 'erinnerung', 'praezision'];
export const MEMBER_STATUSES: readonly MemberStatus[] = ['erschoepft', 'verletzt', 'verdaemmert'];

function rec(p: unknown): Record<string, unknown> {
  return p && typeof p === 'object' ? (p as Record<string, unknown>) : {};
}

/** `wachbuch: { tab? }` — an unknown or missing tab opens the echos. */
export function wachbuchTab(p: unknown): WachbuchTab {
  const tab = rec(p).tab;
  return (WACHBUCH_TABS as readonly unknown[]).includes(tab) ? (tab as WachbuchTab) : 'echos';
}

/** `stadt: { tab? }` — an unknown or missing tab opens the Zuversicht. */
export function stadtTab(p: unknown): StadtTab {
  const tab = rec(p).tab;
  return (STADT_TABS as readonly unknown[]).includes(tab) ? (tab as StadtTab) : 'zuversicht';
}

/** `event` / `report`: `{ expedition: number }`. */
export function expeditionParam(p: unknown): number | null {
  const id = rec(p).expedition;
  return typeof id === 'number' && Number.isFinite(id) ? id : null;
}

/** `chapter: { chapter; phase }`. */
export function chapterParam(p: unknown): { chapter: number; phase: 'intro' | 'outro' } | null {
  const r = rec(p);
  if (typeof r.chapter !== 'number' || !Number.isInteger(r.chapter) || r.chapter < 0) return null;
  return { chapter: r.chapter, phase: r.phase === 'outro' ? 'outro' : 'intro' };
}

/** `team: { node }`, `research: { focus? }`, `echo: { index }`, `ending: { ending }`. */
export function stringParam(p: unknown, key: string): string | null {
  const v = rec(p)[key];
  return typeof v === 'string' && v !== '' ? v : null;
}
export function indexParam(p: unknown, key: string): number | null {
  const v = rec(p)[key];
  return typeof v === 'number' && Number.isInteger(v) && v >= 0 ? v : null;
}
export function endingParam(p: unknown): EndingId | null {
  const v = rec(p).ending;
  return (ENDING_IDS as readonly unknown[]).includes(v) ? (v as EndingId) : null;
}

/** Chapter cards arrive in bursts (`chapterComplete` and the next `chapter` in one step): the queue keeps both, in order, once each. */
export function enqueueCard<T extends { chapter: number; phase: string }>(queue: readonly T[], card: T): T[] {
  if (queue.some((c) => c.chapter === card.chapter && c.phase === card.phase)) return [...queue];
  const out = [...queue, card];
  out.sort((a, b) => a.chapter - b.chapter || (a.phase === 'outro' ? -1 : 1) - (b.phase === 'outro' ? -1 : 1));
  return out;
}

// ------------------------------------------------------------------------------------------------ expedition map

export const MAP_SIZE = 1000;
/** The Wartungshof on the expedition map: the Leuchtfeuer at the heart of the Laternenviertel (map units = world cells × 1000 / 128). */
export const MAP_HOME: readonly [number, number] = [480, 570];
export type NodeState = 'hidden' | 'visible' | 'available' | 'active' | 'cleared';

/** How far the fog is pushed back around a node (map units); cleared places light more of the map than merely known ones. */
export function fogRadius(state: NodeState): number {
  switch (state) {
    case 'cleared': return 120;
    case 'active': return 95;
    case 'available': return 80;
    case 'visible': return 48;
    default: return 0;
  }
}

/** Where the marker of a running expedition stands on the map: outbound home → place, inbound place → home, at home once returned. */
export function markerPos(exp: Pick<Expedition, 'phase' | 'startTick' | 'arriveTick' | 'returnTick'>, node: readonly [number, number], now: number, home: readonly [number, number] = MAP_HOME): [number, number] {
  const lerp = (a: readonly [number, number], b: readonly [number, number], f: number): [number, number] => {
    const k = Math.max(0, Math.min(1, f));
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  };
  if (exp.phase === 'outbound') return lerp(home, node, (now - exp.startTick) / Math.max(1, exp.arriveTick - exp.startTick));
  if (exp.phase === 'inbound') return lerp(node, home, (now - exp.arriveTick) / Math.max(1, exp.returnTick - exp.arriveTick));
  return [home[0], home[1]];
}

export type PhaseKey = 'outbound' | 'radio' | 'inbound' | 'report' | 'haul';
/** The one line every expedition row shows; radio and report mean the player has something to decide. */
export function expeditionPhase(exp: Pick<Expedition, 'phase'>, undecided: number): PhaseKey {
  if (exp.phase === 'outbound') return 'outbound';
  if (exp.phase === 'inbound') return undecided > 0 ? 'radio' : 'inbound';
  return undecided > 0 ? 'report' : 'haul';
}
/** The screen a tap on an expedition row opens. */
export function phaseTarget(phase: PhaseKey): UiScreenId | null {
  return phase === 'radio' ? 'event' : phase === 'report' || phase === 'haul' ? 'report' : null;
}

/** Crew stepper bounds: the node's own range, never more than the city can spare right now (the minimum always stays selectable). */
export function crewBounds(nodeCrew: readonly [number, number], crewAvailable: number): { min: number; max: number } {
  const min = Math.max(0, nodeCrew[0]);
  return { min, max: Math.max(min, Math.min(nodeCrew[1], Math.floor(crewAvailable))) };
}
export function clampCrew(v: number, b: { min: number; max: number }): number {
  return Math.max(b.min, Math.min(b.max, Math.round(v)));
}

/** Production impact of the extra crew, rounded for display; `lost` counts workers pulled out of running buildings. */
export function impactSummary(impact: { before: number; after: number; unstaffed: { building: number; lost: number }[] }): { before: number; after: number; lost: number; buildings: number; none: boolean } {
  const lost = impact.unstaffed.reduce((s, u) => s + u.lost, 0);
  const before = Math.round(impact.before * 100);
  const after = Math.round(impact.after * 100);
  return { before, after, lost, buildings: impact.unstaffed.length, none: lost === 0 && after >= before };
}

/** Chance tone: the exact number is always shown, the tone only adds a shape and colour cue. */
export function chanceTone(chance: number): 'good' | 'fair' | 'poor' {
  return chance >= 70 ? 'good' : chance >= 40 ? 'fair' : 'poor';
}

// ------------------------------------------------------------------------------------------------ effects as reward chips

export interface FxChip { icon: string; text: string; tone: 'good' | 'bad' | 'info' }

function signed(n: number): string {
  return (n > 0 ? '+' : n < 0 ? '−' : '') + fmtNum(Math.abs(n));
}

/** Names of blueprints come from the research node that needs them (content keeps no blueprint names). */
// CONTRACT-GAP: content keeps no blueprint names; the name comes from the research node that needs the blueprint.
export function blueprintName(id: string, research: readonly Pick<ResearchDef, 'id' | 'blueprint'>[]): string {
  const node = research.find((r) => r.blueprint === id);
  if (node) return t('scr.fx.blueprint', { name: t('research.' + node.id + '.name') });
  return t(id.startsWith('bp_zier') ? 'scr.fx.zierplan' : 'scr.fx.blueprint.any');
}

/** One or more chips per effect; effects without a visible result (routing, flags, clocks) give none. */
export function effectChips(e: Effect, research: readonly Pick<ResearchDef, 'id' | 'blueprint'>[] = []): FxChip[] {
  switch (e.k) {
    case 'res': {
      const out: FxChip[] = [];
      for (const id of RESOURCES) {
        const n = e.bundle[id];
        if (n) out.push({ icon: 'res.' + id, text: signed(Math.round(n)) + ' ' + t('res.' + id + '.name'), tone: n > 0 ? 'good' : 'bad' });
      }
      return out;
    }
    case 'echo': return [{ icon: 's-echo', text: t('scr.fx.echo', { name: t('echo.' + e.id + '.title') }), tone: 'info' }];
    case 'alltagsEcho': return [{ icon: 's-echo', text: t('scr.fx.alltag'), tone: 'info' }];
    case 'blueprint': return [{ icon: 's-scroll', text: blueprintName(e.id, research), tone: 'good' }];
    case 'specialist': return [{ icon: 's-person', text: t('scr.fx.specialist', { name: t('spec.' + e.id + '.name') }), tone: 'good' }];
    case 'splitter': return [{ icon: 's-shard', text: t('scr.fx.splitter'), tone: 'info' }];
    case 'residents': return e.n > 0 ? [{ icon: 'people', text: t('scr.fx.residents', { n: e.n }), tone: 'good' }] : [];
    case 'pool': return [{ icon: 'people', text: e.add ? t('scr.fx.poolAdd', { n: e.add }) : t('scr.fx.pool'), tone: 'good' }];
    case 'codex': return [{ icon: 's-star', text: t('scr.fx.codex.' + e.category, { name: t('codex.' + e.category + '.' + e.id + '.name') }), tone: 'good' }];
    case 'unlockBuilding': return [{ icon: 'build', text: t('scr.fx.building', { name: t('building.' + e.id + '.name') }), tone: 'good' }];
    case 'revealNode': return [{ icon: 'map', text: t('scr.fx.node', { name: t('node.' + e.id + '.name') }), tone: 'info' }];
    case 'sightDistrict':
    case 'openDistrict': return [{ icon: 'map', text: t('scr.fx.district', { name: t('district.' + e.id + '.name') }), tone: 'good' }];
    case 'wunderteil': return [{ icon: 's-star', text: t(e.n === 1 ? 'scr.fx.wunderteil.1' : 'scr.fx.wunderteil', { n: e.n }), tone: 'good' }];
    case 'zuversicht': return e.delta !== 0 ? [{ icon: 's-heart', text: t('scr.fx.zuversicht', { n: signed(e.delta) }), tone: e.delta > 0 ? 'good' : 'bad' }] : [];
    case 'licht': return e.n !== 0 ? [{ icon: 's-lamp', text: t('scr.fx.licht', { n: signed(e.n) }), tone: e.n > 0 ? 'good' : 'bad' }] : [];
    case 'proviant': return e.n !== 0 ? [{ icon: 'res.nahrung', text: t('scr.fx.proviant', { n: signed(e.n) }), tone: e.n > 0 ? 'good' : 'bad' }] : [];
    case 'lootMul': return e.pct !== 0 ? [{ icon: 's-box', text: t('scr.fx.loot', { n: signed(e.pct) }), tone: e.pct > 0 ? 'good' : 'bad' }] : [];
    case 'rast': return e.pct > 0 ? [{ icon: 's-timer', text: t('scr.fx.rast', { n: fmtNum(e.pct) }), tone: 'bad' }] : [];
    case 'status': return [{ icon: 'alert', text: t('scr.fx.status.' + e.who, { status: t('scr.status.' + e.status) }), tone: 'bad' }];
    case 'skill': return e.n !== 0 ? [{ icon: 's-up', text: t('scr.fx.skill', { n: signed(e.n), skill: t('scr.skill.' + e.id) }), tone: e.n > 0 ? 'good' : 'bad' }] : [];
    default: return [];
  }
}

export function effectsChips(list: readonly Effect[], research: readonly Pick<ResearchDef, 'id' | 'blueprint'>[] = []): FxChip[] {
  return list.flatMap((e) => effectChips(e, research));
}

/** The line under the rank badge: the top rank says so, every other rank names the Leuchtkraft for the next one (also while a rank-up is pending). */
export function rankLine(r: { rank: number; leuchtkraft: number; next: number }, maxRank: number): string {
  const n = fmtNum(Math.floor(r.leuchtkraft));
  return r.rank >= maxRank ? t('scr.stadt.rank.max', { n }) : t('scr.stadt.rank.next', { n, next: fmtNum(r.next) });
}

/** Effects of a claim the sim does not announce by event: they come from the trip's committed haul (and the first-clear rewards). */
const CLAIM_SILENT = new Set<Effect['k']>(['zuversicht', 'residents', 'pool', 'rast', 'status']);

/**
 * What a claim actually brought, for the unpacked chest: the stock gain, everything the claim announced by event (echos, codex
 * entries, blueprints, Wunderteile, specialists, places, districts, Splitter; ring extras and foray blueprints included, which the
 * screen cannot predict), then the silent effects of the haul. Every announced item appears once, in the order of the claim.
 */
export function claimEffects(gain: Bundle, events: readonly SimEvent[], echos: readonly EchoRef[], silent: readonly Effect[]): Effect[] {
  const out: Effect[] = [];
  if (Object.keys(gain).length > 0) out.push({ k: 'res', bundle: gain });
  for (const ev of events) {
    switch (ev.type) {
      case 'echo/found': {
        const ref = echos[ev.index];
        if (ref) out.push(ref.k === 'echo' ? { k: 'echo', id: ref.id } : { k: 'alltagsEcho' });
        break;
      }
      case 'codex/added': out.push({ k: 'codex', category: ev.category, id: ev.id }); break;
      case 'unlock/blueprint': out.push({ k: 'blueprint', id: ev.id }); break;
      case 'unlock/building': out.push({ k: 'unlockBuilding', id: ev.id }); break;
      case 'wunderteil/found': out.push({ k: 'wunderteil', n: ev.n }); break;
      case 'specialist/joined': out.push({ k: 'specialist', id: ev.id }); break;
      case 'node/revealed': out.push({ k: 'revealNode', id: ev.id }); break;
      case 'district/sighted': out.push({ k: 'sightDistrict', id: ev.id }); break;
      case 'district/opened': out.push({ k: 'openDistrict', id: ev.id }); break;
      case 'splitter/recovered': out.push({ k: 'splitter', bindung: 0 }); break;
      default: break;
    }
  }
  for (const e of silent) if (CLAIM_SILENT.has(e.k)) out.push(e);
  return out;
}

/** Positive stock changes between two snapshots (the haul as it actually arrived in storage, Funken included). */
export function stockGain(before: Readonly<Record<ResourceId, number>>, after: Readonly<Record<ResourceId, number>>): Bundle {
  const out: Bundle = {};
  for (const id of RESOURCES) {
    const d = Math.round((after[id] ?? 0) - (before[id] ?? 0));
    if (d > 0) out[id] = d;
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ research tree

export const RESEARCH_CELL = { w: 168, h: 76, gapX: 28, gapY: 14, bandGap: 30, labelW: 44, pad: 20 } as const;
export interface ResearchLayout {
  width: number; height: number;
  nodes: { id: ResearchId; x: number; y: number; branch: ResearchBranch }[];
  bands: { branch: ResearchBranch; y: number; h: number }[];
  columns: { tier: number; x: number }[];
}

/** Places every node: columns are tiers (Verfeinerungen in their own column), bands are branches, rows inside a band come from `pos`. */
export function researchLayout(defs: readonly Pick<ResearchDef, 'id' | 'branch' | 'pos'>[]): ResearchLayout {
  const C = RESEARCH_CELL;
  const cols = [...new Set(defs.map((d) => d.pos[0]))].sort((a, b) => a - b);
  const colX = new Map<number, number>();
  cols.forEach((c, i) => colX.set(c, C.pad + C.labelW + i * (C.w + C.gapX)));
  const bands: ResearchLayout['bands'] = [];
  let y = C.pad;
  for (const branch of RESEARCH_BRANCHES) {
    const mine = defs.filter((d) => d.branch === branch);
    if (mine.length === 0) continue;
    const rows = Math.max(...mine.map((d) => d.pos[1])) + 1;
    const h = rows * C.h + (rows - 1) * C.gapY;
    bands.push({ branch, y, h });
    y += h + C.bandGap;
  }
  const bandY = new Map(bands.map((b) => [b.branch, b.y]));
  const nodes = defs.map((d) => ({ id: d.id, branch: d.branch, x: colX.get(d.pos[0])!, y: bandY.get(d.branch)! + d.pos[1] * (C.h + C.gapY) }));
  return {
    width: C.pad * 2 + C.labelW + cols.length * C.w + Math.max(0, cols.length - 1) * C.gapX,
    height: y - C.bandGap + C.pad,
    nodes, bands,
    columns: cols.map((tier) => ({ tier, x: colX.get(tier)! })),
  };
}

/** The Datenkern line of a node: »Für die Geschichte nötig: X · du hast: Y · frei: Z«. */
export function datenkernLine(need: number, dk: { have: number; reserved: number; free: number }, story: boolean): string {
  return t(story ? 'scr.research.dk.story' : 'scr.research.dk', { need, have: dk.have, free: dk.free, reserved: dk.reserved });
}

/** Whether the `reserved` rejection applies: the player has the cores, but they are held back for story research. */
export function blockedByReserve(need: number, dk: { have: number; free: number }, story: boolean): boolean {
  return !story && need > dk.free && need <= dk.have;
}

// ------------------------------------------------------------------------------------------------ Wachbuch

export const ECHO_THREADS = ['A', 'B', 'C', 'D', 'E', 'F', 'P'] as const;
export type EchoGroupKey = (typeof ECHO_THREADS)[number] | 'alltag';

/** Echos grouped by thread in thread order, Alltags-Echos last; each entry keeps its index into state.story.echos. */
export function groupEchos(echos: readonly EchoRef[], threadOf: (id: string) => string | null): { key: EchoGroupKey; items: { index: number; ref: EchoRef }[] }[] {
  const groups = new Map<EchoGroupKey, { index: number; ref: EchoRef }[]>();
  echos.forEach((ref, index) => {
    const key: EchoGroupKey = ref.k === 'alltag' ? 'alltag' : ((threadOf(ref.id) as EchoGroupKey | null) ?? 'P');
    const list = groups.get(key) ?? [];
    list.push({ index, ref });
    groups.set(key, list);
  });
  const order: EchoGroupKey[] = [...ECHO_THREADS, 'alltag'];
  return order.filter((k) => groups.has(k)).map((key) => ({ key, items: groups.get(key)! }));
}

/** Wachbuch tabs that have something to show; Echos, Stimmen, Chronik and Erfolge are always there. */
export function visibleWachbuchTabs(counts: Partial<Record<WachbuchTab, number>>): WachbuchTab[] {
  const always: WachbuchTab[] = ['echos', 'stimmen', 'chronik', 'erfolge'];
  return WACHBUCH_TABS.filter((tab) => always.includes(tab) || (counts[tab] ?? 0) > 0);
}

/** Collected Echos per thread of the authored arc (the length of each Lichterkette). */
export function echoCounts(threads: readonly string[]): Partial<Record<EchoGroupKey, number>> {
  const out: Partial<Record<EchoGroupKey, number>> = {};
  for (const th of threads) out[th as EchoGroupKey] = (out[th as EchoGroupKey] ?? 0) + 1;
  return out;
}

/** Every collectible of a codex category in content order, marked found or not (unknown ones are shown as »?«). */
export function codexEntries(all: readonly string[], found: readonly string[]): { id: string; found: boolean }[] {
  const have = new Set(found);
  const out = all.map((id) => ({ id, found: have.has(id) }));
  for (const id of found) if (!all.includes(id)) out.push({ id, found: true });   // carried over from an older Wache
  return out;
}

export const ACH_GROUPS = ['baumeister', 'lichtwart', 'entdecker', 'chronist', 'gemeinschaft'] as const;
/** Achievements in the five groups of 16.2, done first inside each group, content order otherwise. */
export function achievementGroups(defs: readonly { id: string; group: (typeof ACH_GROUPS)[number] }[], done: (id: string) => boolean): { group: (typeof ACH_GROUPS)[number]; done: number; items: { id: string; done: boolean }[] }[] {
  return ACH_GROUPS.map((group) => {
    const items = defs.filter((d) => d.group === group).map((d, i) => ({ id: d.id, done: done(d.id), i }));
    items.sort((a, b) => Number(b.done) - Number(a.done) || a.i - b.i);
    return { group, done: items.filter((x) => x.done).length, items: items.map(({ id, done: d }) => ({ id, done: d })) };
  }).filter((g) => g.items.length > 0);
}

// ------------------------------------------------------------------------------------------------ specialists

/** Fährte progress 0..3 as filled steps. */
export function faehrteSteps(step: number): boolean[] {
  return [0, 1, 2].map((i) => i < step);
}
/** XP fraction towards the next level (0..1). */
export function xpShare(xp: number, xpNext: number): number {
  return xpNext > 0 ? Math.max(0, Math.min(1, xp / xpNext)) : 1;
}
export const SPECIALIST_ORDER: readonly SpecialistId[] = SPECIALIST_IDS;
export const SKILL_ORDER: readonly SkillId[] = SKILL_IDS;

/** Five pips for a skill of 0..5. */
export function skillPips(n: number): boolean[] {
  return [0, 1, 2, 3, 4].map((i) => i < Math.round(n));
}

// ------------------------------------------------------------------------------------------------ Stadt, trade

/** A breakdown (Zuversicht parts, Leuchtkraft parts) without zero rows, largest effect first, so every number explains itself. */
export function breakdownRows(parts: readonly { key: string; value: number }[]): { key: string; value: number }[] {
  return parts.filter((p) => Math.abs(p.value) >= 0.05).map((p, i) => ({ ...p, i })).sort((a, b) => Math.abs(b.value) - Math.abs(a.value) || a.i - b.i).map(({ key, value }) => ({ key, value }));
}

/** The largest amount of a good that can be traded now: the stock and the remaining day volume (in Schrott-Äquivalent) both cap it. */
export function maxTradeAmount(stock: number, volumeLeftSe: number, sePerUnit: number): number {
  if (sePerUnit <= 0) return 0;
  return Math.max(0, Math.floor(Math.min(stock, volumeLeftSe / sePerUnit) + 1e-9));
}

// ------------------------------------------------------------------------------------------------ Versammlung, endings, legacy

/** The mood at the fire as whole percentages that add up to 100 (largest remainder), in the order of ENDING_IDS. */
export function moodShares(mood: Partial<Record<EndingId, number>>): Record<EndingId, number> {
  const raw = ENDING_IDS.map((id) => Math.max(0, mood[id] ?? 0));
  const sum = raw.reduce((a, b) => a + b, 0);
  const out = {} as Record<EndingId, number>;
  if (sum <= 0) { for (const id of ENDING_IDS) out[id] = 0; return out; }
  const exact = raw.map((v) => (v / sum) * 100);
  const floor = exact.map(Math.floor);
  let left = 100 - floor.reduce((a, b) => a + b, 0);
  const order = exact.map((v, i) => ({ i, r: v - floor[i]! })).sort((a, b) => b.r - a.r || a.i - b.i);
  for (const o of order) { if (left <= 0) break; floor[o.i]! += 1; left -= 1; }
  ENDING_IDS.forEach((id, i) => { out[id] = floor[i]!; });
  return out;
}

/** The text keys of an ending sequence in order ('ending.<id>.text.<1..>'), as far as they exist. */
export function endingLines(id: EndingId, exists: (key: string) => boolean): string[] {
  const out: string[] = [];
  for (let i = 1; i <= 20; i++) {
    const key = 'ending.' + id + '.text.' + i;
    if (!exists(key)) break;
    out.push(key);
  }
  return out;
}

/** Legacy selection: perks cost points, Eide multiply the points the next Wache will earn. */
export function legacyBudget(points: number, perks: readonly { id: string; cost: number }[], chosen: readonly string[]): { spent: number; left: number; ok: boolean } {
  const spent = perks.filter((p) => chosen.includes(p.id)).reduce((s, p) => s + p.cost, 0);
  return { spent, left: points - spent, ok: spent <= points };
}
export function eideMultiplier(eide: readonly { id: string; pointsMul: number }[], chosen: readonly string[]): number {
  return eide.filter((e) => chosen.includes(e.id)).reduce((m, e) => m * e.pointsMul, 1);
}
export const LEGACY_KEEPS = ['wachbuch', 'sternbilder', 'enden', 'echos'] as const;

export function toggleIn(list: readonly string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

export const CREDIT_ROWS = ['made', 'art', 'sound', 'text', 'tech', 'thanks'] as const;

export function bookmarkLabel(b: { id: BookmarkId; chapter: number }): string {
  return b.id === 'vorabend' ? t('scr.title.bookmark.vorabend') : t('scr.title.bookmark.kapitel', { n: b.chapter });
}

// ------------------------------------------------------------------------------------------------ offline summary

export interface OfflineLine { icon: string; text: string }
/** The lines of »Während du fort warst …« in a fixed order; zero values are left out. */
export function offlineLines(s: OfflineSummary): OfflineLine[] {
  const out: OfflineLine[] = [];
  out.push({ icon: 's-timer', text: t('scr.offline.away', { time: awayText(s.elapsedMs) }) });
  if (s.finishedJobs > 0) out.push({ icon: 'build', text: t(s.finishedJobs === 1 ? 'scr.offline.jobs.1' : 'scr.offline.jobs', { n: s.finishedJobs }) });
  if (s.expeditionsClaimed > 0) out.push({ icon: 's-box', text: t(s.expeditionsClaimed === 1 ? 'scr.offline.claimed.1' : 'scr.offline.claimed', { n: s.expeditionsClaimed }) });
  if (s.reportsWaiting > 0) out.push({ icon: 's-scroll', text: t(s.reportsWaiting === 1 ? 'scr.offline.reports.1' : 'scr.offline.reports', { n: s.reportsWaiting }) });
  if (s.arrivals > 0) out.push({ icon: 'people', text: t(s.arrivals === 1 ? 'scr.offline.arrivals.1' : 'scr.offline.arrivals', { n: s.arrivals }) });
  if (s.wissenToQueue > 0) out.push({ icon: 'res.wissen', text: t('scr.offline.wissen', { n: fmtNum(Math.round(s.wissenToQueue)) }) });
  if (s.nightBridged) out.push({ icon: 's-bolt', text: t('scr.offline.night') });
  return out;
}

/** Absence in words: »12 Minuten«, »3 Stunden 10 Minuten«. */
export function awayText(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60000));
  if (min < 60) return t(min === 1 ? 'scr.offline.min.1' : 'scr.offline.min', { n: min });
  const h = Math.floor(min / 60);
  const m = min % 60;
  const hours = t(h === 1 ? 'scr.offline.h.1' : 'scr.offline.h', { n: h });
  return m === 0 ? hours : hours + ' ' + t(m === 1 ? 'scr.offline.min.1' : 'scr.offline.min', { n: m });
}

export type NextStep = 'report' | 'collect' | 'research' | 'build';
/** One suggested next step: waiting reports first, then a full Rücklage, then an empty research queue, else build. */
export function suggestNext(o: { reportsWaiting: number; ruecklageEmpty: boolean; researchUnlocked: boolean; queueEmpty: boolean }): NextStep {
  if (o.reportsWaiting > 0) return 'report';
  if (!o.ruecklageEmpty) return 'collect';
  if (o.researchUnlocked && o.queueEmpty) return 'research';
  return 'build';
}

// ------------------------------------------------------------------------------------------------ settings, save text, photo

export const QUALITY_OPTIONS = ['auto', 'low', 'medium', 'high'] as const;
export const FPS_OPTIONS = [30, 60] as const;
export const TEXT_SCALES = [0.9, 1, 1.15, 1.3] as const;
export const PLACEMENT_MODES = ['fadenkreuz', 'ziehen'] as const;

/** Percent label of a 0..1 volume. */
export function volumeText(v: number): string {
  return t('unit.percent', { n: Math.round(Math.max(0, Math.min(1, v)) * 100) });
}

/** Save text as the player pastes it: whitespace and line breaks from messengers are removed before the host decodes it. */
export function cleanSaveText(text: string): string {
  return text.replace(/\s+/g, '');
}

/** The reason text of a failed import (host error codes: parse, crc, version, …). */
export function importErrorKey(error: string | undefined): string {
  const known = ['parse', 'crc', 'newer', 'app', 'empty'];
  return 'scr.settings.import.error.' + (error && known.includes(error) ? error : 'other');
}

/** File name of a photo: afterlight-<stadt>-tag<n>.png, ASCII only. */
export function photoName(city: string, day: number): string {
  const slug = city.toLowerCase().replace(/\u00e4/g, 'ae').replace(/\u00f6/g, 'oe').replace(/\u00fc/g, 'ue').replace(/\u00df/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return `afterlight-${slug || 'stadt'}-tag${Math.max(0, Math.floor(day))}.png`;
}

// ------------------------------------------------------------------------------------------------ string keys built at run time

/** Every `scr.*` key that the screens build from ids at run time (the test checks each one against the table). */
export function dynamicScreenKeys(): string[] {
  const keys: string[] = [];
  for (const s of SKILL_IDS) keys.push('scr.skill.' + s);
  for (const p of EXP_POLICIES) keys.push('scr.policy.' + p, 'scr.policy.' + p + '.desc');
  for (const s of SUPPLIES) keys.push('scr.supply.' + s, 'scr.supply.' + s + '.sub');
  for (const k of TALENTS) keys.push('scr.talent.' + k);
  for (const k of NODE_KINDS) keys.push('scr.kind.' + k);
  for (const s of MEMBER_STATUSES) keys.push('scr.status.' + s);
  for (const w of ['leader', 'random', 'all']) keys.push('scr.fx.status.' + w);
  for (const c of ['fundstuecke', 'sternbilder', 'nachtleben', 'orte', 'lichtfarben', 'braeuche', 'andenken']) keys.push('scr.fx.codex.' + c);
  for (const p of ['outbound', 'radio', 'inbound', 'report', 'haul'] as const) keys.push('scr.exp.phase.' + p);
  for (const r of ['niedrig', 'mittel', 'hoch']) keys.push('scr.team.risk.' + r);
  for (const d of ['leicht', 'mittel', 'schwer']) keys.push('scr.event.difficulty.' + d);
  for (const tab of WACHBUCH_TABS) keys.push('scr.wachbuch.tab.' + tab);
  for (const e of ['echos', 'fundstuecke', 'sternbilder', 'andenken', 'chronik']) keys.push('scr.wachbuch.empty.' + e);
  for (const k of ['music', 'sfx']) keys.push('scr.settings.' + k);
  for (const tab of STADT_TABS) keys.push('scr.stadt.tab.' + tab);
  for (const s of ['hidden', 'locked', 'available', 'queued', 'active', 'done']) keys.push('scr.research.state.' + s);
  for (const e of ENDING_IDS) keys.push('scr.ending.rules.' + e);
  for (const q of QUALITY_OPTIONS) keys.push('scr.settings.quality.' + q);
  for (const m of PLACEMENT_MODES) keys.push('scr.settings.placement.' + m, 'scr.settings.placement.' + m + '.desc');
  for (const n of ['report', 'collect', 'research', 'build'] as const) keys.push('scr.offline.next.' + n);
  for (const e of ['parse', 'crc', 'newer', 'app', 'empty', 'other']) keys.push('scr.settings.import.error.' + e);
  for (const g of ['baumeister', 'lichtwart', 'entdecker', 'chronist', 'gemeinschaft']) keys.push('scr.wachbuch.ach.' + g);
  for (const k of ['ok', 'warn']) keys.push('scr.trade.volume.' + k);
  for (const k of ['erlass', 'brauch']) keys.push('scr.stadt.edict.kind.' + k);
  for (const k of CREDIT_ROWS) keys.push('scr.credits.' + k, 'scr.credits.' + k + '.v');
  for (const d of ['gelassen', 'standard', 'fordernd']) keys.push('scr.newgame.diff.' + d);
  for (const b of ['rueckzug', 'normal', 'aufbruch']) keys.push('scr.stadt.band.' + b);
  for (const l of EDICT_LOOKS) keys.push('scr.stadt.look.' + l);
  for (const c of CODEX_CATEGORIES) keys.push('scr.wachbuch.cat.' + c);
  for (const k of LEGACY_KEEPS) keys.push('scr.legacy.keep.' + k);
  for (const f of FPS_OPTIONS) keys.push('scr.settings.fps.' + f);
  for (const c of ['lichtecho', 'schrift', 'aufzeichnung', 'splitter']) keys.push('scr.wachbuch.carrier.' + c);
  return keys;
}

/** Policies as offered in the team builder, »Ich entscheide selbst« first. */
export const POLICY_ORDER: readonly ExpPolicy[] = EXP_POLICIES;
export type { NodeId };
