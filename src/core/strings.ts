// String table access and German number formatting (ARCHITECTURE 11). Sim code never calls t().
import type { ResourceId } from './ids';
import type { Bundle } from './types';

export type StringTable = Record<string, string>;

let current: StringTable = {};
const NBSP = ' ';

export function setStrings(table: StringTable): void {
  current = table;
}

/** Replaces {name} tokens; a missing key renders as '⟦key⟧' so it is visible in screenshots and tests. */
export function t(key: string, params?: Record<string, string | number>): string {
  const raw = current[key];
  if (raw === undefined) return '⟦' + key + '⟧';
  if (!params) return raw;
  return raw.replace(/\{([^{}]+)\}/g, (m, name: string) => (name in params ? String(params[name]) : m));
}

export function has(key: string): boolean {
  return current[key] !== undefined;
}

/** de-DE formatting without Intl (identical in every engine): 1.250 / 12,5 */
export function fmtNum(n: number, digits?: number): string {
  if (!Number.isFinite(n)) return n > 0 ? '∞' : n < 0 ? '−∞' : '0';
  const d = digits ?? (Math.abs(n - Math.round(n)) < 1e-9 || Math.abs(n) >= 100 ? 0 : 1);
  const fixed = Math.abs(n).toFixed(d);
  const dot = fixed.indexOf('.');
  const int = dot < 0 ? fixed : fixed.slice(0, dot);
  const frac = dot < 0 ? '' : fixed.slice(dot + 1);
  let grouped = '';
  for (let i = 0; i < int.length; i++) {
    if (i > 0 && (int.length - i) % 3 === 0) grouped += '.';
    grouped += int[i];
  }
  const negative = n < 0 && Number(fixed) !== 0;
  return (negative ? '−' : '') + grouped + (frac ? ',' + frac : '');
}

/** '+4,0/min' */
export function fmtRate(perMin: number): string {
  const sign = perMin < 0 ? '−' : '+';
  return sign + fmtNum(Math.abs(perMin), 1) + '/min';
}

/** '45 s', '3:20 min', '2 h 10 min' (non-breaking spaces before units) */
export function fmtDuration(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  if (s < 60) return s + NBSP + 's';
  if (s < 3600) {
    const r = s % 60;
    return Math.floor(s / 60) + ':' + (r < 10 ? '0' : '') + r + NBSP + 'min';
  }
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h + NBSP + 'h' + (m > 0 ? ' ' + m + NBSP + 'min' : '');
}

/** '30 Schrott, 8 Bauteile' */
export function fmtBundle(b: Bundle): string {
  const parts: string[] = [];
  for (const id of Object.keys(b) as ResourceId[]) {
    const n = b[id];
    if (n === undefined || n === 0) continue;
    parts.push(fmtNum(n) + NBSP + t('res.' + id + '.name'));
  }
  return parts.join(', ');
}
