// Pure view-model helpers of the HUD (no DOM): number formats, the day arc, alert aggregation, lock reasons, overlays.
// Kept free of DOM and of GamePort so that tests/ui-hud-build can exercise them in node.
import { DAY_TICKS, PHASE_START } from '../../core/constants';
import type { BuildCategory, BuildingId, DayPhase, ResourceId, UiScreenId } from '../../core/ids';
import { BUILD_CATEGORIES } from '../../core/ids';
import type { ContentDB } from '../../core/content';
import type { OverlayMode } from '../../core/ports';
import { fmtNum } from '../../core/strings';
import type { Bundle } from '../../core/types';

/** Chip numbers: full de-DE below 10 000 (or below 1 000 in compact mode), then 12,3k / 123k / 1,2M. Never more than five characters in compact mode. */
export function fmtChip(n: number, compact: boolean): string {
  const v = Math.max(0, Math.floor(n));
  const limit = compact ? 1000 : 10000;
  if (v < limit) return fmtNum(v);
  if (v < 1e6) {
    const k = v / 1000;
    return (k < 100 ? fmtNum(Math.floor(k * 10) / 10, k < 10 || !compact ? 1 : 0) : fmtNum(Math.floor(k))) + 'k';
  }
  const m = v / 1e6;
  return fmtNum(Math.floor(m * 10) / 10, m < 100 ? 1 : 0) + 'M';
}

export interface ArcModel {
  day: number;            // 0..1 position of the clock hand (0 = start of 'tag')
  night: [number, number];   // arc span of the night (daemmerung start .. morgengrauen end) as fractions of the day
  battery: number;        // 0..1 fill
  forecastOk: boolean | null;   // null: forecast not unlocked yet
  phase: DayPhase;
  held: boolean;          // the prologue holds the day clock
}

/** The single day / forecast / battery control of 15.2. */
export function arcModel(o: { tickInDay: number; phase: DayPhase; stored: number; capacity: number; forecast: { ok: boolean } | null; held: boolean }): ArcModel {
  return {
    day: Math.min(1, Math.max(0, o.tickInDay / DAY_TICKS)),
    night: [PHASE_START.daemmerung / DAY_TICKS, 1],
    battery: o.capacity > 0 ? Math.min(1, Math.max(0, o.stored / o.capacity)) : 0,
    forecastOk: o.forecast ? o.forecast.ok : null,
    phase: o.phase,
    held: o.held,
  };
}

/** SVG path of a circular arc on a 48 x 48 box, angles as fractions of a full turn starting at the top, clockwise. */
export function arcPath(cx: number, cy: number, r: number, from: number, to: number): string {
  const span = Math.max(0, Math.min(0.9999, to - from));
  const a0 = from * Math.PI * 2 - Math.PI / 2;
  const a1 = (from + span) * Math.PI * 2 - Math.PI / 2;
  const p = (a: number): string => `${(cx + Math.cos(a) * r).toFixed(2)} ${(cy + Math.sin(a) * r).toFixed(2)}`;
  return `M ${p(a0)} A ${r} ${r} 0 ${span > 0.5 ? 1 : 0} 1 ${p(a1)}`;
}

// ------------------------------------------------------------------------------------------------ alerts

export type AlertClass = 'radio' | 'report' | 'energy' | 'supply' | 'storage' | 'idle';
/** Fixed priority: what the player can act on and what costs the city most comes first. */
export const ALERT_ORDER: readonly AlertClass[] = ['radio', 'report', 'energy', 'supply', 'storage', 'idle'];
export const ALERTS_MAX = 3;

export interface AlertInput {
  radio: { expedition: number }[];                 // expeditions with a pending radio decision
  reports: { expedition: number }[];               // returned expeditions with a report waiting
  energy: { shortage: boolean; forecastOk: boolean | null; emptyInSec: number | null };
  supply: { res: 'nahrung' | 'wasser'; amount: number; net: number; etaSec: number | null }[];
  storage: { res: ResourceId; amount: number; cap: number; net: number }[];
  idle: { workers: number };                       // unemployed workforce
}
export interface Alert {
  cls: AlertClass;
  tone: 'danger' | 'warn' | 'info';
  icon: string;
  key: string;                                     // string key (hud.alert.*)
  params: Record<string, string | number>;
  open: { id: UiScreenId; params?: unknown };
  count: number;
}

/** One alert per problem class, at most three, in ALERT_ORDER. A chip never turns red by itself (15.2). */
export function computeAlerts(i: AlertInput): Alert[] {
  const out: Alert[] = [];
  if (i.radio.length > 0) out.push({ cls: 'radio', tone: 'info', icon: 'radio', key: i.radio.length > 1 ? 'hud.alert.radio.n' : 'hud.alert.radio', params: { n: i.radio.length }, open: { id: 'event', params: { expedition: i.radio[0]!.expedition } }, count: i.radio.length });
  if (i.reports.length > 0) out.push({ cls: 'report', tone: 'info', icon: 'scroll', key: i.reports.length > 1 ? 'hud.alert.report.n' : 'hud.alert.report', params: { n: i.reports.length }, open: { id: 'report', params: { expedition: i.reports[0]!.expedition } }, count: i.reports.length });
  if (i.energy.shortage) out.push({ cls: 'energy', tone: 'danger', icon: 'energy', key: 'hud.alert.energy.shortage', params: {}, open: { id: 'energy' }, count: 1 });
  else if (i.energy.forecastOk === false) out.push({ cls: 'energy', tone: 'warn', icon: 'moon', key: 'hud.alert.energy.forecast', params: {}, open: { id: 'energy' }, count: 1 });
  const short = i.supply.filter((s) => s.net < -1e-6 && (s.amount <= 0.5 || (s.etaSec !== null && s.etaSec < 180)));
  if (short.length > 0) {
    const worst = short.reduce((a, b) => ((a.etaSec ?? 0) <= (b.etaSec ?? 0) ? a : b));
    const empty = worst.amount <= 0.5;
    out.push({ cls: 'supply', tone: empty ? 'danger' : 'warn', icon: 'res.' + worst.res, key: empty ? 'hud.alert.supply.empty' : 'hud.alert.supply.low', params: { res: worst.res, sec: Math.max(0, Math.round(worst.etaSec ?? 0)) }, open: { id: 'resource', params: { id: worst.res } }, count: short.length });
  }
  const full = i.storage.filter((s) => s.cap > 0 && Number.isFinite(s.cap) && s.amount >= s.cap - 0.5 && s.net > 1e-6);
  if (full.length > 0) out.push({ cls: 'storage', tone: 'warn', icon: 'storage', key: full.length > 1 ? 'hud.alert.storage.n' : 'hud.alert.storage', params: { res: full[0]!.res, n: full.length - 1 }, open: full.length > 1 ? { id: 'storage' } : { id: 'resource', params: { id: full[0]!.res } }, count: full.length });
  if (i.idle.workers >= 3) out.push({ cls: 'idle', tone: 'info', icon: 'people', key: 'hud.alert.idle', params: { n: i.idle.workers }, open: { id: 'build' }, count: 1 });
  out.sort((a, b) => ALERT_ORDER.indexOf(a.cls) - ALERT_ORDER.indexOf(b.cls));
  return out.slice(0, ALERTS_MAX);
}

// ------------------------------------------------------------------------------------------------ overlays

export const OVERLAYS: readonly OverlayMode[] = ['none', 'licht', 'energie', 'zuversicht', 'druck'];
/** The overlays the player can pick right now (Daemmerdruck needs feature 'pressureOverlay'). */
export function availableOverlays(features: readonly string[]): OverlayMode[] {
  return OVERLAYS.filter((m) => m !== 'druck' || features.includes('pressureOverlay'));
}
export const OVERLAY_ICON: Record<OverlayMode, string> = { none: 'layers', licht: 'sun', energie: 'energy', zuversicht: 'heart', druck: 'eye' };

// ------------------------------------------------------------------------------------------------ build menu

/** What unlocks a locked building, as a string key + params: research that unlocks it (and its blueprint), or a generic lock. */
export function lockReason(content: ContentDB, id: BuildingId): { key: string; params: Record<string, string> } {
  const r = content.research.find((x) => x.effects.some((e) => e.k === 'unlockBuilding' && e.id === id));
  if (r) return r.blueprint ? { key: 'hud.build.lock.blueprint', params: { research: 'research.' + r.id + '.name' } } : { key: 'hud.build.lock.research', params: { research: 'research.' + r.id + '.name' } };
  const unlocks = (effects: ContentDB['chapters'][number]['onStart']): boolean => effects.some((e) => e.k === 'unlockBuilding' && e.id === id);
  for (const c of content.chapters) {
    // unlocked when a chapter starts, or when the previous one completes (then it arrives with the next chapter)
    if (unlocks(c.onStart)) return { key: 'hud.build.lock.chapter', params: { chapter: String(c.chapter) } };
    if (unlocks(c.onComplete) && content.chapters.some((x) => x.chapter === c.chapter + 1)) return { key: 'hud.build.lock.chapter', params: { chapter: String(c.chapter + 1) } };
  }
  return { key: 'hud.build.lock.story', params: {} };
}

export interface BuildEntry { id: BuildingId; unlocked: boolean; affordable: boolean; cost: Bundle; count: number }
/** Categories that have at least one unlocked building, in BUILD_CATEGORIES order; the first tab is always shown (it carries the wipe tool). */
export function buildTabs(list: readonly BuildEntry[], content: ContentDB): BuildCategory[] {
  const used = new Set(list.filter((e) => e.unlocked).map((e) => content.buildings[e.id].category));
  return BUILD_CATEGORIES.filter((c, i) => i === 0 || used.has(c));
}
/** Cards of one tab: unlocked first (in content order), then at most `lockedMax` locked ones as a look ahead. */
export function buildCards(list: readonly BuildEntry[], content: ContentDB, cat: BuildCategory, lockedMax = 2): BuildEntry[] {
  const inCat = list.filter((e) => content.buildings[e.id].category === cat && content.buildings[e.id].placement !== 'fixed');
  return [...inCat.filter((e) => e.unlocked), ...inCat.filter((e) => !e.unlocked).slice(0, lockedMax)];
}

/** Footprint step for repeat-place: one footprint further along the row, in the direction of the rotation's long side. */
export function repeatStep(size: readonly [number, number], rot: number): { dx: number; dy: number } {
  const w = rot % 2 === 0 ? size[0] : size[1];
  return { dx: w, dy: 0 };
}

/** Cells around (cx, cy) in rings of growing Chebyshev distance, nearest first inside each ring, clipped to the map. */
export function ringCells(cx: number, cy: number, rMax: number, size: number): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (let r = 0; r <= rMax; r++) {
    const ring: { x: number; y: number; d: number }[] = [];
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) {
      if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r || x < 0 || y < 0 || x >= size || y >= size) continue;
      ring.push({ x, y, d: (x - cx) ** 2 + (y - cy) ** 2 });
    }
    ring.sort((a, b) => a.d - b.d || a.y - b.y || a.x - b.x);
    for (const c of ring) out.push({ x: c.x, y: c.y });
  }
  return out;
}

/** Deterministic name suggestion for the settlement (prologue prompt 'name'). */
export function suggestName(names: readonly string[], seed: number, attempt: number): string {
  if (names.length === 0) return '';
  const i = Math.abs((seed * 2654435761 + attempt * 40503) >>> 0) % names.length;
  return names[i]!;
}

/** Up to three suggested fire colours: the first accent plus two spread over the list (prologue prompt 'accent'). */
export function suggestAccents(count: number): number[] {
  if (count <= 0) return [];
  const picks = [0, Math.floor(count / 3), Math.floor((2 * count) / 3)];
  return [...new Set(picks.filter((i) => i < count))];
}

/** Rows of a Bundle in RESOURCES order (rates, yields), dropping zeros. */
export function bundleRows(b: Bundle, order: readonly ResourceId[]): { id: ResourceId; n: number }[] {
  return order.filter((id) => (b[id] ?? 0) !== 0).map((id) => ({ id, n: b[id]! }));
}
