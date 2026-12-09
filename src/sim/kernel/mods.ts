// Modifier index and the one aggregation rule (ARCHITECTURE 5.3).
import type { DayPhase, Modifier, StatId, StatScope } from '../../core';

export type ModIndex = Map<StatId, Modifier[]>;

export function buildModIndex(list: readonly Modifier[]): ModIndex {
  const index: ModIndex = new Map();
  for (const m of list) {
    const bucket = index.get(m.stat);
    if (bucket) bucket.push(m);
    else index.set(m.stat, [m]);
  }
  return index;
}

function matches(m: Modifier, scope: StatScope | undefined, phase: DayPhase, flood: boolean): boolean {
  if (m.district !== undefined && m.district !== scope?.district) return false;
  if (m.building !== undefined && m.building !== scope?.building) return false;
  if (m.category !== undefined && m.category !== scope?.category) return false;
  if (m.resource !== undefined && m.resource !== scope?.resource) return false;
  if (m.aura !== undefined && m.aura !== scope?.aura) return false;
  if (m.instance !== undefined && m.instance !== scope?.instance) return false;
  if (m.phase !== undefined && !(m.phase === 'flood' ? flood : m.phase === phase)) return false;
  return true;
}

/** value = (base + Σ add) × Π (1 + mul); then capped by every matching 'min' and raised by every matching 'max'. */
export function evalStat(index: ModIndex, stat: StatId, base: number, scope: StatScope | undefined, phase: DayPhase, flood: boolean): number {
  const list = index.get(stat);
  if (!list) return base;
  let add = 0;
  let mul = 1;
  let lo = Infinity;
  let hi = -Infinity;
  for (let i = 0; i < list.length; i++) {
    const m = list[i]!;
    if (!matches(m, scope, phase, flood)) continue;
    if (m.op === 'add') add += m.value;
    else if (m.op === 'mul') mul *= 1 + m.value;
    else if (m.op === 'min') lo = Math.min(lo, m.value);
    else hi = Math.max(hi, m.value);
  }
  let v = (base + add) * mul;
  if (lo < v) v = lo;
  if (hi > v) v = hi;
  return v;
}
