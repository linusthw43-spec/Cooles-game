// Placement, the Bauliste and every build/* command (ARCHITECTURE 12.1).
import { describe, expect, it } from 'vitest';
import { Terrain, footprintRect, idx } from '../../src/core';
import type { Sim } from '../../src/core';
import { beacon, completeTimers, grant, makeTestContent, openDistrict, unlock } from '../fixtures';
import { build, city, events, labLight, ok, raw, reason, rubbleCells, seconds, spot, spots, terrainAt } from './lab';

const LM = makeTestContent().districts.laternenviertel.landmarks[0];
const RICH = { schrott: 5000, bauteile: 5000, lichtglas: 5000, legierung: 5000, photonik: 5000, kernzellen: 500 };

function rich(sim: Sim): Sim {
  grant(sim, RICH);
  return sim;
}

function maxLevel(sim: Sim, level: 2 | 3): void {
  ok(sim, { type: 'debug/effects', effects: [{ k: 'maxLevel', level }] });
}

describe('new game', () => {
  it('places Leuchtfeuer and Unterschlupf, opens the home district and lays out echo pickups', () => {
    const sim = city();
    const types = sim.state.buildings.list.map((b) => b.type).sort();
    expect(types).toEqual(['leuchtfeuer', 'unterschlupf']);
    for (const b of sim.state.buildings.list) {
      expect(b.level).toBe(1);
      expect(b.state).toBe('active');
      expect(b.site).toBe(b.type);
      expect(sim.derived.occupancy[idx(b.x + 1, b.y + 1)]).toBe(b.id);
    }
    expect(sim.state.districts.laternenviertel).toMatchObject({ state: 'open', altfeuer: true });
    expect(sim.state.districts.glashafen.state).not.toBe('open');
    expect(sim.state.pickups.list.length).toBe(sim.derived.world.echoSites.length);
    expect(sim.state.pickups.list.every((p) => p.kind === 'echo' && p.echo !== undefined)).toBe(true);
    expect(sim.q.city.crews()).toEqual({ total: 2, busy: 0 });
    expect(sim.q.city.buildingAt(beacon(sim).x, beacon(sim).y)?.type).toBe('leuchtfeuer');
  });
});

describe('build/place', () => {
  it('pays, builds a small building without a crew and completes it', () => {
    const sim = rich(city());
    const at = spot(sim, 'lichtmast');
    sim.drainEvents();
    const id = build(sim, 'lichtmast', at);
    expect(sim.state.res.schrott).toBe(RICH.schrott - 15);
    const b = sim.derived.buildingIndex.get(id)!;
    expect(b).toMatchObject({ state: 'constructing', level: 0, x: at.x, y: at.y });
    expect(sim.q.city.crews().busy).toBe(0);
    expect(sim.q.city.timer(id)).toMatchObject({ remainingSec: 8, totalSec: 8 });
    expect(sim.q.city.canPlace('lichtmast', at.x, at.y, 0).reason).toBe('occupied');
    seconds(sim, 8);
    expect(b).toMatchObject({ state: 'active', level: 1 });
    expect(b.timerEnd).toBeUndefined();
    const ev = sim.drainEvents();
    expect(events(ev, 'building/placed').map((e) => e.id)).toEqual([id]);
    expect(events(ev, 'building/completed')).toEqual([{ type: 'building/completed', id, level: 1 }]);
    expect(sim.state.stats.builtTotal).toBe(3);
    expect(sim.q.city.timer(id)).toBeNull();
  });

  it('gives larger buildings to a crew and queues the rest (never "busy")', () => {
    const sim = rich(city());
    sim.drainEvents();
    const a = build(sim, 'hydrokultur', spot(sim, 'hydrokultur', 'laternenviertel', 0));
    const b = build(sim, 'hydrokultur', spot(sim, 'hydrokultur', 'laternenviertel', 0));
    const c = build(sim, 'hydrokultur', spot(sim, 'hydrokultur', 'laternenviertel', 0));
    const get = (id: number) => sim.derived.buildingIndex.get(id)!;
    expect(get(a).state).toBe('constructing');
    expect(get(b).state).toBe('constructing');
    expect(get(c)).toMatchObject({ state: 'queued', level: 0 });
    expect(get(c).timerEnd).toBeUndefined();
    expect(sim.q.city.crews()).toEqual({ total: 2, busy: 2 });
    expect(sim.state.jobs).toEqual([{ k: 'building', id: c }]);
    const ev = sim.drainEvents();
    expect(events(ev, 'job/started').length).toBe(2);
    expect(events(ev, 'job/queued')).toEqual([{ type: 'job/queued', job: { k: 'building', id: c } }]);
    const list = sim.q.city.jobs();
    expect(list.length).toBe(1);
    expect(list[0]).toMatchObject({ label: { k: 'building', id: 'hydrokultur' }, etaSec: 40 });
    seconds(sim, 20);
    expect(get(a).state).toBe('active');
    expect(get(c).state).toBe('constructing');
    expect(sim.state.jobs.length).toBe(0);
    seconds(sim, 20);
    expect(get(c)).toMatchObject({ state: 'active', level: 1 });
    expect(sim.q.city.crews().busy).toBe(0);
  });

  it('rejects with the reason of every placement rule', () => {
    const light = labLight();
    const sim = rich(city({ real: { light: light.system } }));
    const w = sim.derived.world;
    const free = spot(sim, 'lichtmast');
    expect(reason(sim, { type: 'build/place', building: 'nope' as 'lichtmast', x: free.x, y: free.y, rot: 0 })).toBe('unknown');
    expect(reason(sim, { type: 'build/place', building: 'lichtmast', x: 1.5, y: free.y, rot: 0 })).toBe('unknown');
    expect(reason(sim, { type: 'build/place', building: 'werkstatt', x: free.x, y: free.y, rot: 0 })).toBe('locked');
    expect(reason(sim, { type: 'build/place', building: 'altfeuer', x: free.x, y: free.y, rot: 0 })).toBe('locked');
    // terrain: outside the map, void, street
    expect(sim.q.city.canPlace('lichtmast', -1, 4, 0).reason).toBe('terrain');
    expect(sim.q.city.canPlace('lichtmast', 0, 0, 0).reason).toBe('terrain');
    const r = sim.content.districts.laternenviertel.rect;
    expect(terrainAt(w, r.x, r.y)).toBe(Terrain.Street);
    const street = sim.q.city.canPlace('solarsegel', r.x, r.y, 0);
    expect(street.ok).toBe(false);
    expect(street.reason).toBe('terrain');
    expect(street.cells.some((c) => !c.ok)).toBe(true);
    expect(street.rect).toEqual(footprintRect([1, 2], r.x, r.y, 0));
    // closed district
    const g = sim.content.districts.glashafen.rect;
    expect(sim.q.city.canPlace('lichtmast', g.x + 5, g.y + 3, 0).reason).toBe('district_closed');
    // occupied: rubble, a building, a ruin
    const rubble = rubbleCells(sim, 'laternenviertel')[0]!;
    expect(sim.q.city.canPlace('lichtmast', rubble.x, rubble.y, 0).reason).toBe('occupied');
    expect(sim.q.city.canPlace('lichtmast', beacon(sim).x, beacon(sim).y, 0).reason).toBe('occupied');
    const ruin = w.ruins.find((x) => x.district === 'laternenviertel')!;
    expect(sim.q.city.canPlace('lichtmast', ruin.rect.x, ruin.rect.y, 0).reason).toBe('occupied');
    const dep = w.deposits.find((x) => x.district === 'laternenviertel')!;
    expect(sim.q.city.canPlace('lichtmast', dep.rect.x, dep.rect.y, 0).reason).toBe('occupied');
    // light
    light.dark.add(idx(free.x, free.y));
    expect(sim.q.city.canPlace('lichtmast', free.x, free.y, 0).reason).toBe('dark');
    light.dark.clear();
    light.hidden.add(idx(free.x, free.y));
    expect(sim.q.city.canPlace('lichtmast', free.x, free.y, 0).reason).toBe('unexplored');
    light.hidden.clear();
    expect(sim.q.city.canPlace('lichtmast', free.x, free.y, 0).ok).toBe(true);
  });

  it('rejects for cost, limit and variants', () => {
    const sim = city();
    const free = spot(sim, 'lichtmast');
    grant(sim, { schrott: -100000 });
    const poor = sim.can({ type: 'build/place', building: 'lichtmast', x: free.x, y: free.y, rot: 0 });
    expect(poor).toEqual({ ok: false, reason: 'cost', detail: { schrott: 15 } });
    rich(sim);
    expect(reason(sim, { type: 'build/place', building: 'lichtmast', x: free.x, y: free.y, rot: 0, variant: 3 })).toBe('invalid');
    unlock(sim, 'zehrlampe', 'musterlampe', 'lichtskulptur');
    for (let n = 0; n < 3; n++) build(sim, 'zehrlampe', spot(sim, 'zehrlampe'));
    const next = spot(sim, 'lichtmast');
    expect(reason(sim, { type: 'build/place', building: 'zehrlampe', x: next.x, y: next.y, rot: 0 })).toBe('limit');
    // Musterlampe: one variant per restored landmark
    expect(reason(sim, { type: 'build/place', building: 'musterlampe', x: next.x, y: next.y, rot: 0, variant: 1 })).toBe('locked');
    expect(reason(sim, { type: 'build/place', building: 'musterlampe', x: next.x, y: next.y, rot: 0, variant: 0 })).toBe('ok');
    expect(reason(sim, { type: 'build/place', building: 'musterlampe', x: next.x, y: next.y, rot: 0, variant: 12 })).toBe('invalid');
    // decorations: the variants tied to bp_zier blueprints stay locked without them
    const total = sim.content.buildings.lichtskulptur.variants!;
    expect(reason(sim, { type: 'build/place', building: 'lichtskulptur', x: next.x, y: next.y, rot: 0, variant: total - 1 })).toBe('locked');
    expect(reason(sim, { type: 'build/place', building: 'lichtskulptur', x: next.x, y: next.y, rot: 0, variant: 0 })).toBe('ok');
  });

  it('rejects with queue_full only when the Bauliste is full; small buildings still go through', () => {
    const sim = rich(city());
    const max = sim.content.balance.buildQueueMax;
    const places = spots(sim, 'hydrokultur').filter((s, _i, all) => all.indexOf(s) % 1 === 0);
    const taken: { x: number; y: number }[] = [];
    for (const s of places) {
      if (taken.length >= max + 2) break;
      if (sim.q.city.canPlace('hydrokultur', s.x, s.y, 0).ok) {
        build(sim, 'hydrokultur', s);
        taken.push(s);
      }
    }
    expect(taken.length).toBe(max + 2);
    expect(sim.state.jobs.length).toBe(max);
    const more = spot(sim, 'hydrokultur');
    expect(reason(sim, { type: 'build/place', building: 'hydrokultur', x: more.x, y: more.y, rot: 0 })).toBe('queue_full');
    expect(reason(sim, { type: 'build/place', building: 'lichtmast', x: more.x, y: more.y, rot: 0 })).toBe('ok');
    const ruin = sim.derived.world.ruins.find((x) => x.district === 'laternenviertel' && !x.landmark)!;
    expect(reason(sim, { type: 'ruin/salvage', ruin: ruin.id })).toBe('queue_full');
    const etas = sim.q.city.jobs().map((j) => j.etaSec);
    expect(etas[0]).toBe(40);
    expect(etas[max - 1]).toBe(20 * (1 + max / 2));
    // the whole list is worked off in order
    seconds(sim, 20 * (1 + max / 2) + 1);
    expect(sim.state.jobs.length).toBe(0);
    expect(sim.state.buildings.list.filter((b) => b.type === 'hydrokultur' && b.state === 'active').length).toBe(max + 2);
  });

  it('builds on deposits, water, coast and Wabenslots by their rules', () => {
    const sim = rich(city());
    unlock(sim, 'hausboot', 'tauschposten', 'wabensegment', 'gezeitenturbine', 'geothermiesonde');
    // deposit
    const yard = spots(sim, 'bergungshof');
    expect(yard.length).toBeGreaterThan(0);
    const lot = spot(sim, 'hydrokultur');
    const far = spots(sim, 'depot').find((s) => !sim.q.city.canPlace('bergungshof', s.x, s.y, 0).ok && sim.q.city.canPlace('bergungshof', s.x, s.y, 0).reason === 'no_deposit');
    expect(far).toBeDefined();
    expect(sim.q.city.canPlace('geothermiesonde', yard[0]!.x, yard[0]!.y, 0).reason).toBe('no_deposit');
    build(sim, 'bergungshof', yard[0]!);
    // district rule
    expect(sim.q.city.canPlace('gezeitenturbine', lot.x, lot.y, 0).reason).toBe('terrain');
    expect(sim.q.city.canPlace('wabensegment', lot.x, lot.y, 0).reason).toBe('terrain');
    // water and coast
    openDistrict(sim, 'glashafen');
    const g = sim.content.districts.glashafen.rect;
    expect(sim.q.city.canPlace('hausboot', lot.x, lot.y, 0).reason).toBe('terrain');
    const boat = spots(sim, 'hausboot', 'glashafen', 0, 1)[0]!;
    expect(terrainAt(sim.derived.world, boat.x, boat.y)).toBe(Terrain.Water);
    build(sim, 'hausboot', boat);
    expect(sim.q.city.canPlace('lichtmast', g.x + 3, g.y + g.h - 2, 0).reason).toBe('terrain');
    const coast = spots(sim, 'tauschposten', 'glashafen', 0, 1)[0]!;
    expect(coast).toBeDefined();
    build(sim, 'tauschposten', coast);
    const inland = spots(sim, 'hydrokultur', 'glashafen').find((s) => sim.q.city.canPlace('tauschposten', s.x, s.y, 0).reason === 'terrain');
    expect(inland).toBeDefined();
    // Wabenslots
    openDistrict(sim, 'wabe');
    const slots = sim.q.city.freeSlots();
    expect(slots.length).toBe(0);
    const deck0 = sim.derived.world.sites.filter((s) => s.kind === 'wabenslot' && s.slot!.deck === 0);
    const deck1 = sim.derived.world.sites.filter((s) => s.kind === 'wabenslot' && s.slot!.deck === 1);
    expect(sim.q.city.canPlace('wabensegment', deck0[0]!.rect.x, deck0[0]!.rect.y, 0).reason).toBe('locked');
    expect(sim.q.city.canPlace('wabensegment', deck0[0]!.rect.x + 1, deck0[0]!.rect.y, 0).reason).toBe('no_slot');
    expect(sim.q.city.canPlace('hydrokultur', deck0[0]!.rect.x, deck0[0]!.rect.y, 0).ok).toBe(false);
    raw(sim).megaprojects.progress.mp_wabenkern = { stage: 4, delivered: {}, partsUsed: 0 };
    expect(sim.q.city.freeSlots().map((s) => s.id).sort()).toEqual(deck0.map((s) => s.id).sort());
    expect(sim.q.city.canPlace('wabensegment', deck1[0]!.rect.x, deck1[0]!.rect.y, 0).reason).toBe('locked');
    const id = build(sim, 'wabensegment', deck0[0]!.rect);
    expect(sim.derived.buildingIndex.get(id)!.site).toBe(deck0[0]!.id);
    expect(sim.q.city.freeSlots().length).toBe(3);
    expect(sim.q.city.canPlace('wabensegment', deck0[0]!.rect.x, deck0[0]!.rect.y, 0).reason).toBe('occupied');
  });

  it('lists what can be built with cost, count and affordability', () => {
    const sim = city();
    grant(sim, { schrott: -100000 });
    grant(sim, { schrott: 20 });
    const list = sim.q.city.buildList();
    const mast = list.find((e) => e.id === 'lichtmast')!;
    expect(mast).toEqual({ id: 'lichtmast', unlocked: true, affordable: true, cost: { schrott: 15 }, count: 0 });
    expect(list.find((e) => e.id === 'hydrokultur')).toMatchObject({ unlocked: true, affordable: false });
    expect(list.find((e) => e.id === 'werkstatt')).toMatchObject({ unlocked: false });
    expect(list.find((e) => e.id === 'leuchtfeuer')).toBeUndefined();
    expect(sim.q.city.buildCost('hydrokultur')).toEqual({ schrott: 35 });
    build(sim, 'lichtmast', spot(sim, 'lichtmast'));
    expect(sim.q.city.buildList().find((e) => e.id === 'lichtmast')).toMatchObject({ count: 1, affordable: false });
  });
});

describe('job/cancel', () => {
  it('refunds a waiting building in full and removes it', () => {
    const sim = rich(city());
    build(sim, 'hydrokultur', spot(sim, 'hydrokultur'));
    build(sim, 'hydrokultur', spot(sim, 'hydrokultur'));
    const at = spot(sim, 'hydrokultur');
    const before = sim.state.res.schrott;
    const c = build(sim, 'hydrokultur', at);
    expect(sim.state.res.schrott).toBe(before - 35);
    seconds(sim, 5);
    sim.drainEvents();
    expect(reason(sim, { type: 'job/cancel', index: 1 })).toBe('not_found');
    expect(reason(sim, { type: 'job/cancel', index: -1 })).toBe('not_found');
    ok(sim, { type: 'job/cancel', index: 0 });
    expect(sim.state.res.schrott).toBe(before);
    expect(sim.derived.buildingIndex.has(c)).toBe(false);
    expect(sim.state.jobs).toEqual([]);
    expect(sim.q.city.canPlace('hydrokultur', at.x, at.y, 0).ok).toBe(true);
    const ev = sim.drainEvents();
    expect(events(ev, 'job/cancelled')).toEqual([{ type: 'job/cancelled', job: { k: 'building', id: c } }]);
    expect(events(ev, 'building/removed').map((e) => e.id)).toEqual([c]);
  });

  it('takes back a waiting upgrade, ruin job and landmark stage', () => {
    const sim = rich(city());
    unlock(sim, 'preserve');
    maxLevel(sim, 2);
    const s = build(sim, 'solarsegel', spot(sim, 'solarsegel'));
    seconds(sim, 9);
    build(sim, 'hydrokultur', spot(sim, 'hydrokultur'));
    build(sim, 'hydrokultur', spot(sim, 'hydrokultur'));
    const before = { ...sim.state.res };
    ok(sim, { type: 'build/upgrade', id: s });
    const ruins = sim.derived.world.ruins.filter((x) => x.district === 'laternenviertel' && !x.landmark);
    ok(sim, { type: 'ruin/salvage', ruin: ruins[0]!.id });
    ok(sim, { type: 'ruin/preserve', ruin: ruins[1]!.id });
    ok(sim, { type: 'landmark/restore', id: LM });
    expect(sim.state.jobs.map((j) => j.k)).toEqual(['building', 'ruin', 'ruin', 'landmark']);
    expect(sim.derived.buildingIndex.get(s)).toMatchObject({ pending: 'upgrade', state: 'active', level: 1 });
    expect(sim.state.ruins[ruins[0]!.id]).toEqual({ s: 'queued', op: 'salvage' });
    expect(sim.state.ruins[ruins[1]!.id]).toEqual({ s: 'queued', op: 'preserve' });
    expect(sim.state.landmarks[LM]).toMatchObject({ stage: 0, queued: true });
    expect(sim.q.city.jobs().map((j) => j.label.k)).toEqual(['building', 'ruin', 'ruin', 'landmark']);
    expect(reason(sim, { type: 'build/upgrade', id: s })).toBe('busy');
    expect(reason(sim, { type: 'ruin/salvage', ruin: ruins[0]!.id })).toBe('busy');
    expect(reason(sim, { type: 'ruin/preserve', ruin: ruins[0]!.id })).toBe('busy');
    expect(reason(sim, { type: 'landmark/restore', id: LM })).toBe('busy');
    for (let n = 0; n < 4; n++) ok(sim, { type: 'job/cancel', index: 0 });
    expect(sim.state.res.schrott).toBe(before.schrott);
    expect(sim.state.res.bauteile).toBe(before.bauteile);
    expect(sim.state.res.lichtglas).toBe(before.lichtglas);
    expect(sim.derived.buildingIndex.get(s)!.pending).toBeUndefined();
    expect(sim.state.ruins[ruins[0]!.id]).toBeUndefined();
    expect(sim.state.ruins[ruins[1]!.id]).toBeUndefined();
    expect(sim.state.landmarks[LM]).toMatchObject({ stage: 0, working: false });
    expect(sim.state.landmarks[LM]!.queued).toBeUndefined();
    // a demolished building takes its waiting job with it
    ok(sim, { type: 'build/upgrade', id: s });
    expect(sim.state.jobs.length).toBe(1);
    ok(sim, { type: 'build/demolish', id: s });
    expect(sim.state.jobs.length).toBe(0);
  });
});

describe('build/upgrade', () => {
  it('needs the level gate, pays, takes twice the build time and completes', () => {
    const sim = rich(city());
    const s = build(sim, 'solarsegel', spot(sim, 'solarsegel'));
    expect(reason(sim, { type: 'build/upgrade', id: s })).toBe('busy');
    seconds(sim, 8);
    expect(reason(sim, { type: 'build/upgrade', id: 999 })).toBe('not_found');
    expect(reason(sim, { type: 'build/upgrade', id: s })).toBe('level_gate');
    expect(sim.q.city.upgradeInfo(s)).toMatchObject({ cost: { schrott: 50, lichtglas: 10 }, seconds: 16, allowed: { ok: false, reason: 'level_gate' } });
    maxLevel(sim, 2);
    const leucht = sim.state.buildings.list.find((b) => b.type === 'leuchtfeuer')!;
    expect(reason(sim, { type: 'build/upgrade', id: leucht.id })).toBe('protected');
    grant(sim, { lichtglas: -100000 });
    expect(sim.can({ type: 'build/upgrade', id: s })).toEqual({ ok: false, reason: 'cost', detail: { lichtglas: 10 } });
    grant(sim, { lichtglas: 100 });
    sim.drainEvents();
    ok(sim, { type: 'build/upgrade', id: s });
    const b = sim.derived.buildingIndex.get(s)!;
    expect(b).toMatchObject({ state: 'upgrading', level: 1 });
    expect(sim.state.res.lichtglas).toBe(90);
    expect(sim.q.city.crews().busy).toBe(1);
    expect(sim.q.city.timer(s)).toMatchObject({ remainingSec: 16, totalSec: 16 });
    expect(events(sim.drainEvents(), 'building/upgradeStarted').length).toBe(1);
    seconds(sim, 16);
    expect(b).toMatchObject({ state: 'active', level: 2 });
    expect(events(sim.drainEvents(), 'building/completed')).toEqual([{ type: 'building/completed', id: s, level: 2 }]);
    expect(reason(sim, { type: 'build/upgrade', id: s })).toBe('level_gate');
    maxLevel(sim, 3);
    ok(sim, { type: 'build/upgrade', id: s });
    completeTimers(sim);
    expect(b.level).toBe(3);
    expect(reason(sim, { type: 'build/upgrade', id: s })).toBe('max_level');
    expect(sim.q.city.upgradeInfo(s)).toBeNull();
    expect(sim.q.city.upgradeInfo(999)).toBeNull();
    // the Unterschlupf is upgraded like any building
    const home = sim.state.buildings.list.find((x) => x.type === 'unterschlupf')!;
    ok(sim, { type: 'build/upgrade', id: home.id });
    completeTimers(sim);
    expect(home.level).toBe(2);
  });
});

describe('build/convert', () => {
  it('pays the difference, runs the target build time and emits building/converted', () => {
    const sim = rich(city());
    const m = build(sim, 'lichtmast', spot(sim, 'lichtmast'));
    const d = build(sim, 'depot', spot(sim, 'depot'));
    seconds(sim, 8);
    expect(reason(sim, { type: 'build/convert', id: 999 })).toBe('not_found');
    expect(reason(sim, { type: 'build/convert', id: d })).toBe('invalid');
    expect(reason(sim, { type: 'build/convert', id: m })).toBe('locked');
    expect(sim.q.city.convertInfo(d)).toBeNull();
    expect(sim.q.city.convertInfo(m)).toMatchObject({ to: 'lichtrelais', cost: { bauteile: 12, lichtglas: 6 }, allowed: { ok: false, reason: 'locked' } });
    unlock(sim, 'lichtrelais', 'wohnmodul');
    grant(sim, { bauteile: -100000 });
    expect(sim.can({ type: 'build/convert', id: m })).toEqual({ ok: false, reason: 'cost', detail: { bauteile: 12 } });
    grant(sim, { bauteile: 100 });
    sim.drainEvents();
    ok(sim, { type: 'build/convert', id: m });
    expect(sim.state.res.bauteile).toBe(88);
    const b = sim.derived.buildingIndex.get(m)!;
    expect(b).toMatchObject({ type: 'lichtmast', state: 'upgrading' });
    expect(sim.q.city.crews().busy).toBe(0);
    expect(reason(sim, { type: 'build/convert', id: m })).toBe('busy');
    seconds(sim, 8);
    expect(b).toMatchObject({ type: 'lichtrelais', state: 'active', level: 1 });
    const ev = sim.drainEvents();
    expect(events(ev, 'building/converted')).toEqual([{ type: 'building/converted', id: m, from: 'lichtmast' }]);
    expect(events(ev, 'building/completed').length).toBe(0);
    // schrott-for-schrott: the target cost minus half of what the old level cost
    const n = build(sim, 'notquartier', spot(sim, 'notquartier'));
    seconds(sim, 8);
    expect(sim.q.city.convertInfo(n)!.cost).toEqual({ schrott: 20, bauteile: 8 });
    // demolishing shortly after returns everything spent on the instance
    const stock = sim.state.res.schrott;
    ok(sim, { type: 'build/convert', id: n });
    ok(sim, { type: 'build/demolish', id: n });
    expect(sim.state.res.schrott).toBe(stock + 20);
  });
});

describe('build/move', () => {
  it('is free, re-checks the placement and puts the building into upgrading for 30 s', () => {
    const sim = rich(city());
    const from = spot(sim, 'depot');
    const d = build(sim, 'depot', from);
    const to = spot(sim, 'depot');
    expect(reason(sim, { type: 'build/move', id: d, x: to.x, y: to.y, rot: 0 })).toBe('busy');
    seconds(sim, 8);
    const stock = { ...sim.state.res };
    expect(reason(sim, { type: 'build/move', id: 999, x: to.x, y: to.y, rot: 0 })).toBe('not_found');
    expect(reason(sim, { type: 'build/move', id: d, x: from.x, y: from.y, rot: 0 })).toBe('nothing');
    expect(reason(sim, { type: 'build/move', id: d, x: beacon(sim).x, y: beacon(sim).y, rot: 0 })).toBe('occupied');
    expect(reason(sim, { type: 'build/move', id: d, x: 0, y: 0, rot: 0 })).toBe('terrain');
    const home = sim.state.buildings.list.find((x) => x.type === 'unterschlupf')!;
    expect(reason(sim, { type: 'build/move', id: home.id, x: to.x, y: to.y, rot: 0 })).toBe('protected');
    // overlapping its own footprint is fine
    expect(sim.q.city.canPlace('depot', from.x, from.y, 0, d).ok).toBe(true);
    sim.drainEvents();
    ok(sim, { type: 'build/move', id: d, x: to.x, y: to.y, rot: 0 });
    const b = sim.derived.buildingIndex.get(d)!;
    expect(b).toMatchObject({ x: to.x, y: to.y, state: 'upgrading', level: 1 });
    expect(sim.state.res).toEqual(stock);
    expect(sim.q.city.crews().busy).toBe(0);
    expect(sim.q.city.buildingAt(from.x, from.y)).toBeNull();
    expect(sim.q.city.buildingAt(to.x, to.y)?.id).toBe(d);
    expect(sim.q.city.timer(d)).toMatchObject({ remainingSec: 30 });
    seconds(sim, 30);
    expect(b.state).toBe('active');
    const ev = sim.drainEvents();
    expect(events(ev, 'building/moved')).toEqual([{ type: 'building/moved', id: d, fromX: from.x, fromY: from.y }]);
    expect(events(ev, 'building/completed').length).toBe(0);
  });
});

describe('build/demolish', () => {
  it('refunds everything within the full-refund window and the partial share afterwards', () => {
    const sim = rich(city());
    maxLevel(sim, 2);
    const at = spot(sim, 'depot');
    const a = build(sim, 'depot', at);
    const b = build(sim, 'depot', spot(sim, 'depot'));
    seconds(sim, 8);
    ok(sim, { type: 'build/upgrade', id: b });
    completeTimers(sim);
    expect(sim.q.city.refund(a)).toEqual({ schrott: 25 });
    expect(sim.q.city.refund(b)).toEqual({ schrott: 105, bauteile: 20 });
    seconds(sim, 60);
    expect(sim.q.city.refund(a)).toEqual({ schrott: 18 });
    expect(sim.q.city.refund(b)).toEqual({ schrott: 78, bauteile: 15 });
    expect(sim.q.city.refund(999)).toEqual({});
    const stock = sim.state.res.schrott;
    sim.drainEvents();
    expect(reason(sim, { type: 'build/demolish', id: 999 })).toBe('not_found');
    const leucht = sim.state.buildings.list.find((x) => x.type === 'leuchtfeuer')!;
    expect(reason(sim, { type: 'build/demolish', id: leucht.id })).toBe('protected');
    ok(sim, { type: 'build/demolish', id: a });
    expect(sim.state.res.schrott).toBe(stock + 18);
    expect(sim.derived.buildingIndex.has(a)).toBe(false);
    expect(sim.q.city.buildingAt(at.x, at.y)).toBeNull();
    expect(sim.q.city.canPlace('depot', at.x, at.y, 0).ok).toBe(true);
    const ev = events(sim.drainEvents(), 'building/removed');
    expect(ev).toEqual([{ type: 'building/removed', id: a, building: 'depot', rect: { x: at.x, y: at.y, w: 2, h: 2 } }]);
    expect(sim.state.stats.demolished).toBe(1);
  });
});

describe('build/pause', () => {
  it('toggles between active and paused', () => {
    const sim = rich(city());
    const k = build(sim, 'kondensator', spot(sim, 'kondensator'));
    expect(reason(sim, { type: 'build/pause', id: k, paused: true })).toBe('busy');
    seconds(sim, 8);
    expect(reason(sim, { type: 'build/pause', id: 999, paused: true })).toBe('not_found');
    expect(reason(sim, { type: 'build/pause', id: k, paused: false })).toBe('nothing');
    const leucht = sim.state.buildings.list.find((x) => x.type === 'leuchtfeuer')!;
    expect(reason(sim, { type: 'build/pause', id: leucht.id, paused: true })).toBe('protected');
    sim.drainEvents();
    ok(sim, { type: 'build/pause', id: k, paused: true });
    expect(sim.derived.buildingIndex.get(k)!.state).toBe('paused');
    expect(reason(sim, { type: 'build/pause', id: k, paused: true })).toBe('nothing');
    ok(sim, { type: 'build/pause', id: k, paused: false });
    expect(sim.derived.buildingIndex.get(k)!.state).toBe('active');
    expect(events(sim.drainEvents(), 'building/paused').map((e) => e.paused)).toEqual([true, false]);
  });
});

describe('build/rush', () => {
  it('finishes any running timer of the city for Funken', () => {
    const sim = rich(city());
    const h = build(sim, 'hydrokultur', spot(sim, 'hydrokultur'));
    expect(reason(sim, { type: 'build/rush', id: h })).toBe('locked');
    unlock(sim, 'funken', 'preserve');
    expect(reason(sim, { type: 'build/rush', id: 999 })).toBe('not_found');
    expect(reason(sim, { type: 'build/rush', id: -999 })).toBe('not_found');
    expect(sim.can({ type: 'build/rush', id: h })).toEqual({ ok: false, reason: 'funken', detail: { funken: 2 } });
    expect(sim.q.city.timer(h)).toEqual({ remainingSec: 20, totalSec: 20, rushFunken: 2 });
    grant(sim, { funken: 30 });
    seconds(sim, 10.5);
    expect(sim.q.city.timer(h)!.rushFunken).toBe(1);
    sim.drainEvents();
    ok(sim, { type: 'build/rush', id: h });
    expect(sim.state.res.funken).toBe(29);
    expect(sim.derived.buildingIndex.get(h)).toMatchObject({ state: 'active', level: 1 });
    const ev = sim.drainEvents();
    expect(events(ev, 'funken/spent')).toEqual([{ type: 'funken/spent', n: 1, on: 'rush' }]);
    expect(events(ev, 'building/completed').length).toBe(1);
    expect(reason(sim, { type: 'build/rush', id: h })).toBe('nothing');
    // ruins and landmarks are addressed with -1 - ruinId
    const ruin = sim.derived.world.ruins.find((x) => x.district === 'laternenviertel' && !x.landmark && x.archetype === 'halle')!;
    expect(reason(sim, { type: 'build/rush', id: -1 - ruin.id })).toBe('nothing');
    ok(sim, { type: 'ruin/salvage', ruin: ruin.id });
    expect(sim.q.city.timer(-1 - ruin.id)).toEqual({ remainingSec: 60, totalSec: 60, rushFunken: 6 });
    ok(sim, { type: 'build/rush', id: -1 - ruin.id });
    expect(sim.state.ruins[ruin.id]).toEqual({ s: 'gone' });
    expect(sim.state.res.funken).toBe(23);
    const lm = sim.derived.world.ruins.find((x) => x.landmark === LM)!;
    expect(sim.q.city.timer(-1 - lm.id)).toBeNull();
    ok(sim, { type: 'landmark/restore', id: LM });
    expect(sim.q.city.timer(-1 - lm.id)).toEqual({ remainingSec: 30, totalSec: 30, rushFunken: 3 });
    ok(sim, { type: 'build/rush', id: -1 - lm.id });
    expect(sim.state.landmarks[LM]).toMatchObject({ stage: 1, working: false });
    expect(sim.state.res.funken).toBe(20);
    expect(sim.q.city.crews().busy).toBe(0);
  });
});

describe('build/style', () => {
  it('sets variant, accent and the item of a Fundsockel', () => {
    const content = makeTestContent();
    const sim = rich(city({ content }));
    unlock(sim, 'musterlampe', 'fundsockel');
    const m = build(sim, 'musterlampe', spot(sim, 'musterlampe'));
    const f = build(sim, 'fundsockel', spot(sim, 'fundsockel'));
    const leucht = sim.state.buildings.list.find((x) => x.type === 'leuchtfeuer')!;
    expect(reason(sim, { type: 'build/style', id: 999, accent: 1 })).toBe('not_found');
    expect(reason(sim, { type: 'build/style', id: m })).toBe('nothing');
    expect(reason(sim, { type: 'build/style', id: m, variant: 99 })).toBe('invalid');
    expect(reason(sim, { type: 'build/style', id: m, variant: 1 })).toBe('locked');
    expect(reason(sim, { type: 'build/style', id: leucht.id, variant: 0 })).toBe('protected');
    expect(reason(sim, { type: 'build/style', id: m, accent: 1 })).toBe('locked');
    unlock(sim, 'accentColors');
    expect(reason(sim, { type: 'build/style', id: m, accent: 99 })).toBe('invalid');
    expect(reason(sim, { type: 'build/style', id: m, item: 'x' })).toBe('invalid');
    expect(reason(sim, { type: 'build/style', id: f, item: 'unknown_thing' })).toBe('invalid');
    raw(sim).stats.landmarksRestored = 2;
    sim.drainEvents();
    ok(sim, { type: 'build/style', id: m, variant: 2, accent: 3 });
    expect(sim.derived.buildingIndex.get(m)).toMatchObject({ variant: 2, accent: 3 });
    expect(reason(sim, { type: 'build/style', id: m, variant: 3 })).toBe('locked');
    ok(sim, { type: 'build/style', id: m, accent: null });
    expect(sim.derived.buildingIndex.get(m)!.accent).toBeUndefined();
    raw(sim).codex.andenken.push('andenken_1');
    ok(sim, { type: 'build/style', id: f, item: 'andenken_1' });
    expect(sim.derived.buildingIndex.get(f)!.item).toBe('andenken_1');
    const decor = content.fundstuecke.find((x) => x.decor);
    if (decor) {
      expect(reason(sim, { type: 'build/style', id: f, item: decor.id })).toBe('invalid');
      raw(sim).codex.fundstuecke.push(decor.id);
      ok(sim, { type: 'build/style', id: f, item: decor.id });
      expect(sim.derived.buildingIndex.get(f)!.item).toBe(decor.id);
    }
    ok(sim, { type: 'build/style', id: f, item: null });
    expect(sim.derived.buildingIndex.get(f)!.item).toBeUndefined();
    expect(events(sim.drainEvents(), 'building/styled').length).toBeGreaterThanOrEqual(4);
  });
});

describe('build/bulk', () => {
  it('upgrades every eligible building of a type as far as resources and the Bauliste allow', () => {
    const sim = rich(city());
    const ids = [0, 1, 2, 3].map(() => build(sim, 'depot', spot(sim, 'depot')));
    seconds(sim, 8);
    const cmd = { type: 'build/bulk', op: 'upgrade', building: 'depot', district: 'laternenviertel' } as const;
    expect(reason(sim, cmd)).toBe('locked');
    unlock(sim, 'bulkTools');
    expect(reason(sim, { ...cmd, building: 'nope' as 'depot' })).toBe('unknown');
    expect(reason(sim, cmd)).toBe('nothing');
    expect(sim.q.city.bulkInfo('upgrade', 'depot', 'laternenviertel')).toMatchObject({ count: 0, affordable: 0, allowed: { ok: false, reason: 'nothing' } });
    maxLevel(sim, 2);
    expect(reason(sim, { ...cmd, district: 'glashafen' })).toBe('nothing');
    grant(sim, { bauteile: -100000 });
    expect(reason(sim, cmd)).toBe('cost');
    grant(sim, { bauteile: 50 });
    const info = sim.q.city.bulkInfo('upgrade', 'depot', 'laternenviertel');
    expect(info).toMatchObject({ count: 4, affordable: 2, cost: { schrott: 320, bauteile: 80 }, costAffordable: { schrott: 160, bauteile: 40 }, seconds: 32, allowed: { ok: true } });
    ok(sim, cmd);
    expect(sim.state.res.bauteile).toBe(10);
    expect(ids.map((id) => sim.derived.buildingIndex.get(id)!.state)).toEqual(['upgrading', 'upgrading', 'active', 'active']);
    grant(sim, { bauteile: 500 });
    ok(sim, cmd);
    expect(sim.state.jobs.length).toBe(2);
    expect(ids.map((id) => sim.derived.buildingIndex.get(id)!.pending)).toEqual([undefined, undefined, 'upgrade', 'upgrade']);
    expect(reason(sim, cmd)).toBe('nothing');
    seconds(sim, 33);
    expect(ids.map((id) => sim.derived.buildingIndex.get(id)!.level)).toEqual([2, 2, 2, 2]);
  });

  it('converts in bulk', () => {
    const sim = rich(city());
    unlock(sim, 'bulkTools', 'lichtrelais');
    const ids = [0, 1, 2].map(() => build(sim, 'lichtmast', spot(sim, 'lichtmast')));
    seconds(sim, 8);
    expect(sim.q.city.bulkInfo('convert', 'lichtmast', 'laternenviertel')).toMatchObject({ count: 3, affordable: 3, cost: { bauteile: 36, lichtglas: 18 }, seconds: 24 });
    ok(sim, { type: 'build/bulk', op: 'convert', building: 'lichtmast', district: 'laternenviertel' });
    seconds(sim, 8);
    expect(ids.map((id) => sim.derived.buildingIndex.get(id)!.type)).toEqual(['lichtrelais', 'lichtrelais', 'lichtrelais']);
    expect(sim.q.city.bulkInfo('convert', 'depot', 'laternenviertel').count).toBe(0);
  });
});

describe('level3 counter', () => {
  it('is set once ten player buildings stand in a district and every upgradable one is at its last level', () => {
    const sim = rich(city());
    maxLevel(sim, 3);
    const zisterne = build(sim, 'zisterne', spot(sim, 'zisterne'));
    for (let n = 0; n < 9; n++) build(sim, 'lichtmast', spot(sim, 'lichtmast'));
    seconds(sim, 8);
    expect(sim.state.stats['level3.laternenviertel'] ?? 0).toBe(0);
    ok(sim, { type: 'build/upgrade', id: zisterne });
    completeTimers(sim);
    sim.tick();
    expect(sim.state.stats['level3.laternenviertel']).toBe(1);
    expect(sim.state.stats['level3.glashafen'] ?? 0).toBe(0);
  });
});
