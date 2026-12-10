// Pickups never expire; caps, Laternenlauf, Fensterbitte and the three epilogue kinds (ARCHITECTURE 12.1).
import { describe, expect, it } from 'vitest';
import { DAY_TICKS, idx } from '../../src/core';
import type { Pickup, Sim } from '../../src/core';
import { completeTimers, grant, releaseClock, unlock } from '../fixtures';
import type { LabLight } from './lab';
import { build, calm, city, events, fire, labLight, ok, raw, reason, spots } from './lab';

function lab(seed = 7): { sim: Sim; light: LabLight } {
  const light = labLight();
  const sim = city({ content: calm(), seed, real: { light: light.system } });
  return { sim, light };
}

const kind = (sim: Sim, k: Pickup['kind']): Pickup[] => sim.state.pickups.list.filter((p) => p.kind === k) as Pickup[];
const dusk = { type: 'time/phase', phase: 'daemmerung', day: 0 } as const;
const dawn = { type: 'time/phase', phase: 'morgengrauen', day: 1 } as const;

describe('pickups', () => {
  it('echo pickups wait at their sites until they are collected', () => {
    const { sim, light } = lab();
    const p = sim.state.pickups.list[0]!;
    expect(sim.q.city.pickupAt(p.x, p.y)).toBe(p);
    expect(sim.q.city.pickupAt(p.x + 1, p.y - 1)).toBe(p);
    expect(sim.q.city.pickupAt(p.x + 3, p.y)).toBeNull();
    expect(reason(sim, { type: 'pickup/collect', id: 9999 })).toBe('not_found');
    light.hidden.add(idx(p.x, p.y));
    expect(reason(sim, { type: 'pickup/collect', id: p.id })).toBe('unexplored');
    light.hidden.clear();
    const n = sim.state.pickups.list.length;
    sim.advance(DAY_TICKS * 3);
    expect(sim.state.pickups.list.length).toBe(n);
    sim.drainEvents();
    ok(sim, { type: 'pickup/collect', id: p.id });
    expect(sim.state.pickups.list.length).toBe(n - 1);
    const ev = sim.drainEvents();
    expect(events(ev, 'pickup/collected')).toEqual([{ type: 'pickup/collected', id: p.id, kind: 'echo', x: p.x, y: p.y, auto: false }]);
    expect(events(ev, 'effect').map((e) => e.effect)).toContainEqual({ k: 'echo', id: p.echo });
  });

  it('the Saum brings Saumlichter at dusk and dawn, never more than the cap, and they never expire', () => {
    const sim = city({ content: calm() });
    releaseClock(sim);
    const cap = sim.content.balance.saumlicht.cap;
    let last = 0;
    let spawned = 0;
    for (let n = 0; n < 5 * 20; n++) {
      sim.advance(DAY_TICKS / 20);
      const now = sim.state.pickups.list.filter((p) => p.kind === 'saumlicht').length;
      expect(now).toBeGreaterThanOrEqual(last);
      expect(now).toBeLessThanOrEqual(cap);
      last = now;
      spawned += events(sim.drainEvents(), 'pickup/spawned').filter((e) => e.kind === 'saumlicht').length;
    }
    expect(last).toBe(cap);
    expect(spawned).toBe(cap);
    const cells = new Set(sim.state.pickups.list.map((p) => idx(p.x, p.y)));
    expect(cells.size).toBe(sim.state.pickups.list.length);
  });

  it('collecting a Saumlicht pays a small bundle or an Alltagsecho; in the dark it cannot be reached', () => {
    const { sim, light } = lab();
    fire(sim, light, dusk, dawn, dusk);
    const lights = kind(sim, 'saumlicht');
    expect(lights.length).toBeGreaterThanOrEqual(3);
    const p = lights[0]!;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) light.dark.add(idx(p.x + dx, p.y + dy));
    expect(reason(sim, { type: 'pickup/collect', id: p.id })).toBe('dark');
    light.dark.clear();
    let loot = 0;
    let echos = 0;
    for (let round = 0; round < 12; round++) {
      for (const q of kind(sim, 'saumlicht')) {
        const before = sim.state.res.schrott;
        sim.drainEvents();
        ok(sim, { type: 'pickup/collect', id: q.id });
        const ev = sim.drainEvents();
        expect(events(ev, 'pickup/collected')).toEqual([{ type: 'pickup/collected', id: q.id, kind: 'saumlicht', x: q.x, y: q.y, auto: false }]);
        if (events(ev, 'effect').some((e) => e.effect.k === 'alltagsEcho')) {
          echos++;
          expect(sim.state.res.schrott).toBe(before);
        } else {
          loot++;
          expect(sim.state.res.schrott).toBeGreaterThanOrEqual(before + 6);
        }
      }
      fire(sim, light, round % 2 ? dusk : dawn);
    }
    expect(loot).toBeGreaterThan(0);
    expect(echos).toBeGreaterThan(0);
    expect(sim.state.res.funken).toBe(0);
  });

  it('Laternenlauf collects Saumlichter on its own at the next phase, for half the material', () => {
    const { sim, light } = lab();
    fire(sim, light, dusk, dawn);
    const waiting = kind(sim, 'saumlicht').map((p) => p.id);
    expect(waiting.length).toBeGreaterThan(0);
    raw(sim).edicts.active = ['laternenlauf'];
    sim.drainEvents();
    fire(sim, light, dusk);
    const ev = events(sim.drainEvents(), 'pickup/collected');
    expect(ev.map((e) => e.id).sort()).toEqual([...waiting].sort());
    expect(ev.every((e) => e.auto)).toBe(true);
    for (const id of waiting) expect(sim.state.pickups.list.some((p) => p.id === id)).toBe(false);
    expect(kind(sim, 'saumlicht').length).toBeGreaterThan(0);
  });

  it('after the Abend ending the Saum brings Flocken', () => {
    const { sim, light } = lab();
    raw(sim).story.ending = 'abend';
    fire(sim, light, dusk, dawn);
    expect(kind(sim, 'saumlicht').length).toBe(0);
    const flocken = kind(sim, 'flocke');
    expect(flocken.length).toBeGreaterThan(0);
    const before = sim.state.res.schrott;
    ok(sim, { type: 'pickup/collect', id: flocken[0]!.id });
    expect(sim.state.res.schrott).toBeGreaterThan(before);
  });

  it('after the Morgen ending it brings Fensterbitten at the edges of the Dunkelstunde; each needs its wish', () => {
    const { sim, light } = lab();
    raw(sim).story.ending = 'morgen';
    grant(sim, { schrott: 500 });
    const lots = spots(sim, 'gruenflaeche').filter((s, i) => i % 23 === 0).slice(0, 12);
    light.saum = lots;
    fire(sim, light, dusk, dawn);
    expect(sim.state.pickups.list.filter((p) => p.kind !== 'echo').length).toBe(0);
    for (let n = 0; n < 8; n++) fire(sim, light, { type: 'time/phase', phase: n % 2 ? 'tag' : 'nacht', day: n });
    const bitten = kind(sim, 'bitte');
    expect(bitten.length).toBe(sim.content.balance.saumlicht.cap);
    const wants = new Set(bitten.map((p) => p.want));
    expect(wants.size).toBeGreaterThan(1);
    unlock(sim, 'accentColors');
    for (const p of bitten) {
      expect(reason(sim, { type: 'pickup/collect', id: p.id })).toBe('requirements');
      const want = sim.content.proc.fensterbitten[p.want!]!.want;
      let built = -1;
      if (want.building) {
        const near = spots(sim, want.building).find((s) => Math.hypot(s.x - p.x, s.y - p.y) <= 5 && (s.x !== p.x || s.y !== p.y))!;
        built = build(sim, want.building, near);
        expect(reason(sim, { type: 'pickup/collect', id: p.id })).toBe('requirements');
        completeTimers(sim);
      } else if (want.aura) {
        sim.derived.aura[want.aura][idx(p.x + 2, p.y)] = 1;
      } else {
        ok(sim, { type: 'district/accent', district: 'laternenviertel', accent: want.accent! });
      }
      const wissen = sim.state.res.wissen;
      sim.drainEvents();
      ok(sim, { type: 'pickup/collect', id: p.id });
      expect(sim.state.res.wissen).toBe(wissen + 3);
      const ev = sim.drainEvents();
      expect(events(ev, 'effect').map((e) => e.effect)).toContainEqual({ k: 'chronik', key: 'fensterbitte' });
      if (built >= 0) ok(sim, { type: 'build/demolish', id: built });
      if (want.aura) sim.derived.aura[want.aura].fill(0);
      else if (want.accent !== undefined) ok(sim, { type: 'district/accent', district: 'laternenviertel', accent: null });
    }
    // the city-wide accent answers a colour wish as well
    fire(sim, light, { type: 'time/phase', phase: 'nacht', day: 9 }, { type: 'time/phase', phase: 'tag', day: 9 }, { type: 'time/phase', phase: 'nacht', day: 10 });
    const colour = kind(sim, 'bitte').find((p) => sim.content.proc.fensterbitten[p.want!]!.want.accent !== undefined);
    if (colour) {
      ok(sim, { type: 'style/accent', accent: sim.content.proc.fensterbitten[colour.want!]!.want.accent! });
      expect(reason(sim, { type: 'pickup/collect', id: colour.id })).toBe('ok');
    }
    // Laternenlauf only answers wishes that hold
    raw(sim).edicts.active = ['laternenlauf'];
    const open = kind(sim, 'bitte').filter((p) => !sim.can({ type: 'pickup/collect', id: p.id }).ok).map((p) => p.id);
    fire(sim, light, { type: 'time/phase', phase: 'tag', day: 10 });
    for (const id of open) expect(sim.state.pickups.list.some((p) => p.id === id)).toBe(true);
  });

  it('a flood leaves Treibgut, a Lichtpuls stirs the Saum of its district', () => {
    const { sim, light } = lab();
    sim.drainEvents();
    fire(sim, light, { type: 'flood/ended', held: true });
    const first = kind(sim, 'treibgut');
    expect(first.length).toBeGreaterThanOrEqual(3);
    expect(first.length).toBeLessThanOrEqual(6);
    fire(sim, light, { type: 'flood/ended', held: true }, { type: 'flood/ended', held: false });
    expect(kind(sim, 'treibgut').length).toBe(sim.content.balance.saumlicht.treibgutCap);
    const t = first[0]!;
    expect(t.loot!.schrott).toBeGreaterThanOrEqual(15);
    const before = sim.state.res.schrott;
    ok(sim, { type: 'pickup/collect', id: t.id });
    expect(sim.state.res.schrott).toBe(before + t.loot!.schrott!);
    fire(sim, light, { type: 'light/pulse', district: 'laternenviertel' });
    const pulse = kind(sim, 'saumlicht');
    expect(pulse.length).toBeGreaterThanOrEqual(1);
    expect(pulse.length).toBeLessThanOrEqual(2);
    for (const p of pulse) expect(sim.derived.world.district[idx(p.x, p.y)]).toBe(1);
  });

  it('a district saumRate scales the groups the Saum brings', () => {
    const content = calm();
    content.districts.laternenviertel.mods = [{ stat: 'saumRate', op: 'mul', value: 1, district: 'laternenviertel' }];
    content.balance.saumlicht.perPhase = [1, 1];
    content.balance.saumlicht.cap = 40;
    const light = labLight();
    const sim = city({ content, real: { light: light.system } });
    fire(sim, light, dusk);
    expect(kind(sim, 'saumlicht').length).toBe(2);
  });

  it('a tended Quelle becomes a Lichtquell or a Schlafstatt, and a Schlafstatt gives one Saumlicht per phase', () => {
    const { sim, light } = lab();
    const q = sim.derived.world.quellen.find((x) => x.district === 'laternenviertel')!;
    sim.drainEvents();
    fire(sim, light, { type: 'quelle/tended', id: q.id, mode: 'schlafstatt', first: true });
    const bed = sim.state.buildings.list.find((b) => b.site === q.id)!;
    expect(bed).toMatchObject({ type: 'schlafstatt', x: q.x, y: q.y, level: 1, state: 'active' });
    expect(sim.q.city.buildingAt(q.x, q.y)).toBe(bed);
    expect(events(sim.drainEvents(), 'building/completed').map((e) => e.id)).toEqual([bed.id]);
    expect(reason(sim, { type: 'build/demolish', id: bed.id })).toBe('protected');
    expect(reason(sim, { type: 'build/pause', id: bed.id, paused: true })).toBe('protected');
    light.saum = [];
    fire(sim, light, dusk);
    expect(kind(sim, 'saumlicht').map((p) => [p.x, p.y])).toEqual([[q.x, q.y]]);
    fire(sim, light, dawn);
    expect(kind(sim, 'saumlicht').length).toBe(1);
    // Umbetten swaps the building in place
    fire(sim, light, { type: 'quelle/tended', id: q.id, mode: 'lichtquell', first: false });
    const well = sim.state.buildings.list.filter((b) => b.site === q.id);
    expect(well.length).toBe(1);
    expect(well[0]).toMatchObject({ type: 'lichtquell', x: q.x, y: q.y });
    expect(sim.derived.buildingIndex.has(bed.id)).toBe(false);
    fire(sim, light, { type: 'quelle/tended', id: q.id, mode: 'lichtquell', first: false }, { type: 'quelle/tended', id: 'nope', mode: 'lichtquell', first: true });
    expect(sim.state.buildings.list.filter((b) => b.type === 'lichtquell').length).toBe(1);
  });

  it('a salvaged ruin sometimes leaves a cache that waits where the ruin stood', () => {
    let found: { sim: Sim; cache: Pickup } | null = null;
    for (let seed = 1; seed <= 6 && !found; seed++) {
      const { sim } = lab(seed);
      for (const r of sim.derived.world.ruins) {
        if (r.district !== 'laternenviertel' || r.landmark) continue;
        ok(sim, { type: 'ruin/salvage', ruin: r.id });
        completeTimers(sim);
        sim.tick();
      }
      const cache = kind(sim, 'cache')[0];
      if (cache) found = { sim, cache };
    }
    expect(found).not.toBeNull();
    const { sim, cache } = found!;
    expect(cache.loot!.schrott).toBeGreaterThan(0);
    const before = sim.state.res.schrott;
    ok(sim, { type: 'pickup/collect', id: cache.id });
    expect(sim.state.res.schrott).toBe(before + cache.loot!.schrott!);
  });
});
