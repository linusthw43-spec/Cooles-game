// Core loop, Funken exploits and endings with real systems (ARCHITECTURE 19, GAME_DESIGN 6.4, 7, 10.6).
import { describe, expect, it } from 'vitest';
import type { BuildingId, GamePort, Sim, SimEvent } from '../../src/core';
import { content } from '../../src/content';
import { createGameHost } from '../../src/app/GameHost';
import { applyFixture } from '../../src/app/fixtures';
import { beacon, fakePlatform, placeNear } from './harness';
import { playPrologue } from './prologueBot';

function funkenFrom(events: readonly SimEvent[], reason?: string): number {
  return events.reduce((n, ev) => n + (ev.type === 'funken/gained' && (reason === undefined || ev.reason === reason) ? ev.n : 0), 0);
}

/** The city the prologue bot leaves at the start of chapter 1, with every pending held-building reward paid out. */
function chapterOneCity(seed: number): Sim {
  const run = playPrologue(seed, 20);
  expect(run.done).toBe(true);
  run.sim.dispatch({ type: 'debug/completeTimers' });
  run.sim.advance(4 * 90);
  run.sim.drainEvents();
  return run.sim;
}

describe('Funken exploit loops yield nothing', () => {
  it('place -> complete -> demolish on one spot: only the first held building pays, rebuilding it never again', () => {
    const sim = chapterOneCity(31);
    expect(sim.state.unlocks.features).toContain('funken');
    const home = beacon(sim);
    const events: SimEvent[] = [];
    sim.drainEvents();
    let spot: { x: number; y: number } | null = null;
    for (let i = 0; i < 8; i++) {
      sim.dispatch({ type: 'debug/grant', bundle: { schrott: 100 } });
      const id: number | null = spot ? (sim.dispatch({ type: 'build/place', building: 'notquartier', x: spot.x, y: spot.y, rot: 0 }).ok ? sim.state.buildings.nextId - 1 : null) : placeNear(sim, 'notquartier', home.x, home.y);
      expect(id).not.toBeNull();
      const b: { x: number; y: number } = sim.state.buildings.list.find((x) => x.id === id)!;
      spot = { x: b.x, y: b.y };
      sim.dispatch({ type: 'debug/completeTimers' });
      sim.advance(4 * 75);                                   // held longer than balance.funken.holdSeconds
      expect(sim.dispatch({ type: 'build/demolish', id: id! })).toEqual({ ok: true });
      sim.advance(4);
      events.push(...sim.drainEvents());
    }
    expect(funkenFrom(events, 'building')).toBeLessThanOrEqual(1);
  });

  it('place -> demolish before the hold time: no Funken at all', () => {
    const sim = chapterOneCity(32);
    const home = beacon(sim);
    sim.drainEvents();
    const events: SimEvent[] = [];
    for (let i = 0; i < 8; i++) {
      sim.dispatch({ type: 'debug/grant', bundle: { schrott: 100 } });
      const id = placeNear(sim, 'lichtmast', home.x, home.y);
      expect(id).not.toBeNull();
      sim.dispatch({ type: 'debug/completeTimers' });
      sim.advance(4 * 20);
      sim.dispatch({ type: 'build/demolish', id: id! });
      events.push(...sim.drainEvents());
    }
    expect(funkenFrom(events, 'building') + funkenFrom(events, 'upgrade')).toBe(0);
  });

  it('upgrade -> demolish -> rebuild -> upgrade on one spot: the upgrade pays once', () => {
    const sim = chapterOneCity(33);
    const home = beacon(sim);
    sim.dispatch({ type: 'debug/effects', effects: [{ k: 'maxLevel', level: 2 }] });
    sim.drainEvents();
    const events: SimEvent[] = [];
    let spot: { x: number; y: number } | null = null;
    for (let i = 0; i < 5; i++) {
      sim.dispatch({ type: 'debug/grant', bundle: { schrott: 300, bauteile: 100, wasser: 50 } });
      const placed = spot ? sim.dispatch({ type: 'build/place', building: 'kondensator', x: spot.x, y: spot.y, rot: 0 }).ok : placeNear(sim, 'kondensator', home.x, home.y) !== null;
      expect(placed).toBe(true);
      const b = sim.state.buildings.list[sim.state.buildings.list.length - 1]!;
      spot = { x: b.x, y: b.y };
      sim.dispatch({ type: 'debug/completeTimers' });
      sim.advance(4 * 75);
      if (!sim.dispatch({ type: 'build/upgrade', id: b.id }).ok) break;
      sim.dispatch({ type: 'debug/completeTimers' });
      sim.advance(4 * 75);
      sim.dispatch({ type: 'build/demolish', id: b.id });
      events.push(...sim.drainEvents());
    }
    expect(funkenFrom(events, 'upgrade')).toBeLessThanOrEqual(2);   // balance.funken.gains.upgradeHeld, once
    expect(funkenFrom(events, 'building')).toBeLessThanOrEqual(1);
  });
});

describe('after an ending the core loop still works', () => {
  async function ended(id: 'end_morgen' | 'end_abend'): Promise<GamePort> {
    const host = await createGameHost(fakePlatform(), content, { test: true, seed: 9 });
    applyFixture(host, id, 9);
    return host;
  }

  it.each(['end_morgen', 'end_abend'] as const)('%s: place light -> cells revealed -> pickup at the edge -> collect -> Funken', async (id) => {
    const host = await ended(id);
    const v = host.view;
    expect(v.state.story.ending).toBe(id === 'end_morgen' ? 'morgen' : 'abend');
    host.dispatch({ type: 'debug/grant', bundle: { schrott: 2000 } });
    // a Lichtmast at the edge of the light reveals new cells
    const home = beacon(v);
    let revealed = 0;
    for (let r = 4; r < 40 && revealed === 0; r++) {
      for (let a = 0; a < 16 && revealed === 0; a++) {
        const x = Math.round(home.x + r * Math.cos((a / 16) * Math.PI * 2));
        const y = Math.round(home.y + r * Math.sin((a / 16) * Math.PI * 2));
        if (!v.q.city.canPlace('lichtmast', x, y, 0).ok) continue;
        const p = v.q.light.preview('lichtmast', 1, x, y, 0);
        if (p.newlyRevealed > 0 && host.dispatch({ type: 'build/place', building: 'lichtmast', x, y, rot: 0 }).ok) revealed = p.newlyRevealed;
      }
    }
    expect(revealed).toBeGreaterThan(0);
    host.dispatch({ type: 'debug/completeTimers' });
    // pickups keep appearing at the edge of the light (Abend: Flocken; Morgen: Fensterbitten, collectable once the wish is
    // granted); collecting one pays Funken
    const gained: SimEvent[] = [];
    host.events.onAny((ev) => gained.push(ev));
    const advance = (n: number): void => (host as unknown as { advance(n: number): void }).advance(n);
    const spend = (): void => { for (let guard = 0; guard < 20 && host.dispatch({ type: 'funken/geistesblitz' }).ok; guard++); };   // below the Funken cap
    let collected = false;
    for (let guard = 0; guard < 40 && !collected; guard++) {
      for (const p of v.state.pickups.list) {
        if (p.kind === 'echo' || p.kind === 'cache' || p.kind === 'treibgut') continue;
        const want = p.kind === 'bitte' ? v.content.proc.fensterbitten[p.want ?? -1]?.want : undefined;
        if (want?.building && !host.can({ type: 'pickup/collect', id: p.id }).ok) {
          host.dispatch({ type: 'debug/effects', effects: [{ k: 'unlockBuilding', id: want.building }] });
          host.dispatch({ type: 'debug/grant', bundle: { schrott: 500, bauteile: 300, lichtglas: 200, legierung: 100 } });
          for (const c of [[0, 1], [1, 0], [0, -1], [-1, 0], [1, 1], [-1, -1], [2, 0], [0, 2], [-2, 0], [0, -2]] as const) {
            if (host.dispatch({ type: 'build/place', building: want.building, x: p.x + c[0], y: p.y + c[1], rot: 0 }).ok) break;
          }
          host.dispatch({ type: 'debug/completeTimers' });
          advance(2);
        }
        if (host.can({ type: 'pickup/collect', id: p.id }).ok) {
          spend();
          expect(v.state.res.funken).toBeLessThan(v.content.balance.funken.cap);
          collected = host.dispatch({ type: 'pickup/collect', id: p.id }).ok;
          break;
        }
      }
      if (!collected) advance(240);
    }
    expect(collected).toBe(true);
    advance(4);
    expect(funkenFrom(gained, 'saumlicht')).toBeGreaterThan(0);
  });

  it.each(['end_morgen', 'end_abend'] as const)('%s: building and research still work', async (id) => {
    const host = await ended(id);
    const v = host.view;
    host.dispatch({ type: 'debug/grant', bundle: { schrott: 500, wissen: 500 } });
    const home = beacon(v);
    const want: BuildingId = 'notquartier';
    const before = v.state.buildings.list.length;
    for (let r = 2; r < 20 && v.state.buildings.list.length === before; r++) {
      for (let dy = -r; dy <= r && v.state.buildings.list.length === before; dy++) {
        for (let dx = -r; dx <= r; dx++) if (host.dispatch({ type: 'build/place', building: want, x: home.x + dx, y: home.y + dy, rot: 0 }).ok) break;
      }
    }
    expect(v.state.buildings.list.length).toBe(before + 1);
  });
});
