// Shared helpers of the integration suite (ARCHITECTURE 19): real systems, real content, a fake platform for the host.
import type { BuildingId, NewGameOptions, Platform, ResourceId, Sim, SimView, SyncStore } from '../../src/core';
import { content } from '../../src/content';
import { createGameSim } from '../../src/sim';

export const TICKS_PER_MIN = 240;

export function newSim(seed: number, extra: Partial<NewGameOptions> = {}): Sim {
  return createGameSim(content, { new: { seed, nowMs: 0, title: 'lichtwartin', difficulty: 'standard', ...extra } }, { debug: true });
}

export function fakePlatform(): Platform & { data: Map<string, string>; clock: { now: number }; fire(kind: 'pause' | 'resume'): void } {
  const data = new Map<string, string>();
  const clock = { now: 1_700_000_000_000 };
  const storage: SyncStore = { get: (k) => data.get(k) ?? null, set: (k, v) => { data.set(k, v); return true; }, remove: (k) => { data.delete(k); } };
  const hooks = { pause: [] as (() => void)[], resume: [] as (() => void)[] };
  return {
    kind: 'web', now: () => clock.now, storage, mirror: null,
    haptics: { tap: () => {}, impact: () => {}, success: () => {} },
    lifecycle: { onPause: (f) => { hooks.pause.push(f); }, onResume: (f) => { hooks.resume.push(f); }, onBack: () => {} },
    share: null, safeArea: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
    data, clock, fire: (kind) => { for (const f of hooks[kind]) f(); },
  };
}

export function beacon(view: SimView): { x: number; y: number } {
  const b = view.state.buildings.list.find((x) => x.type === 'leuchtfeuer');
  if (!b) throw new Error('no Leuchtfeuer');
  return { x: b.x + 1, y: b.y + 1 };
}

/** Cells in square rings around (cx, cy), nearest ring first and nearest cell first within a ring (as the HUD's ringCells). */
export function* rings(cx: number, cy: number, rMax: number): Generator<{ x: number; y: number }> {
  yield { x: cx, y: cy };
  for (let r = 1; r <= rMax; r++) {
    const ring: { x: number; y: number }[] = [];
    for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) === r) ring.push({ x, y });
    ring.sort((a, b) => Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy));
    yield* ring;
  }
}

/** True when the level-1 cost of the building is in stock. */
export function affordable(view: SimView, building: BuildingId): boolean {
  const cost = view.content.buildings[building].levels[0]!.cost;
  return Object.entries(cost).every(([id, n]) => view.q.economy.resource(id as ResourceId).amount + 1e-6 >= (n ?? 0));
}

/** Places the building on the first accepted cell nearest to (cx, cy); returns the building id or null. */
export function placeNear(sim: Sim, building: BuildingId, cx: number, cy: number, rMax = 16): number | null {
  for (const c of rings(cx, cy, rMax)) {
    for (const rot of [0, 1] as const) {
      if (!sim.q.city.canPlace(building, c.x, c.y, rot).ok) continue;
      const before = sim.state.buildings.nextId;
      if (sim.dispatch({ type: 'build/place', building, x: c.x, y: c.y, rot }).ok) return before;
    }
  }
  return null;
}

/** Decides every waiting expedition event with the first option the sim accepts and claims returned expeditions. */
export function tendExpeditions(sim: Sim): number {
  let claimed = 0;
  for (const e of sim.state.expeditions.active.slice()) {   // claiming removes from the list
    if (e.eventIndex < e.events.length && e.phase !== 'outbound') {
      const def = sim.content.events.find((x) => x.id === e.events[e.eventIndex]);
      for (const o of def?.options ?? []) if (sim.dispatch({ type: 'expedition/choose', id: e.id, option: o.id }).ok) break;
    }
    if (e.phase === 'returned' && sim.dispatch({ type: 'expedition/claim', id: e.id }).ok) claimed++;
  }
  return claimed;
}
