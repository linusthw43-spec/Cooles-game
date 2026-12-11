import { describe, expect, it } from 'vitest';
import { DAY_TICKS, OFFLINE_FULL_SIM_MAX_MS } from '../../src/core';
import type { SimEvent } from '../../src/core';
import { grant } from '../fixtures';
import { GROUND, lab, town } from './lab';

const G = GROUND;

/** A lab after its first rank-ups (the lit start district alone is worth rank 7), with the milestone Funken taken away again. */
function settled(opts: Parameters<typeof lab>[0] = {}) {
  const l = lab(opts);
  l.seconds(6);
  grant(l.sim, { funken: -l.funken() });
  l.state.stats.funkenEarned = 0;
  l.events();
  return l;
}

describe('Funken: the gain table', () => {
  it('nothing is earned before the feature exists', () => {
    const l = lab({ features: false });
    l.emit({ type: 'research/completed', id: 'x' });
    l.seconds(1);
    expect(l.funken()).toBe(0);
  });

  it('pays every row of the table from its event', () => {
    const rows: [SimEvent, number][] = [
      [{ type: 'light/changed', rect: { x: 0, y: 0, w: 1, h: 1 }, newlyLit: 0, newlyRevealed: 25 }, 2],
      [{ type: 'ruin/salvaged', ruin: 1, loot: {} }, 2],
      [{ type: 'ruin/preserved', ruin: 1 }, 2],
      [{ type: 'landmark/stage', id: 'lampenwerk', stage: 1 }, 4],
      [{ type: 'expedition/eventResolved', id: 1, event: 'ev01', option: 'a', success: true, key: 'ok', auto: false }, 3],
      [{ type: 'expedition/eventResolved', id: 1, event: 'ev01', option: 'a', success: true, key: 'ok', auto: true }, 0],
      [{ type: 'expedition/claimed', id: 1, tier: 3, auto: false }, 7],
      [{ type: 'research/completed', id: 'x' }, 4],
      [{ type: 'echo/read', index: 0 }, 3],
      [{ type: 'pickup/collected', id: 1, kind: 'saumlicht', x: 0, y: 0, auto: false }, 3],
      [{ type: 'pickup/collected', id: 1, kind: 'flocke', x: 0, y: 0, auto: true }, 1.5],
      [{ type: 'pickup/collected', id: 1, kind: 'bitte', x: 0, y: 0, auto: false }, 3],
      [{ type: 'pickup/collected', id: 1, kind: 'treibgut', x: 0, y: 0, auto: false }, 0],
      [{ type: 'story/chapter', chapter: 2 }, 10],
      [{ type: 'megaproject/stage', id: 'mp_altfeuer', stage: 1 }, 10],
      [{ type: 'flood/ended', held: true }, 15],
      [{ type: 'flood/ended', held: false }, 0],
      [{ type: 'weather/stormEnded', held: true }, 15],
      [{ type: 'rubble/cleared', x: 1, y: 1, loot: {}, auto: true }, 0],
    ];
    for (const [ev, want] of rows) {
      const l = lab();
      l.emit(ev);
      l.seconds(1);
      expect(l.funken(), ev.type).toBe(want);
      expect(l.sim.state.stats.funkenEarned ?? 0, ev.type).toBe(want);
    }
  });

  it('reveals and hand-cleared rubble accumulate across events', () => {
    const l = lab();
    l.emit({ type: 'light/changed', rect: { x: 0, y: 0, w: 1, h: 1 }, newlyLit: 0, newlyRevealed: 6 });
    l.emit({ type: 'rubble/cleared', x: 1, y: 1, loot: {}, auto: false });
    l.seconds(1);
    expect(l.funken()).toBe(0);
    expect(l.sim.state.funken).toMatchObject({ revealAcc: 6, rubbleAcc: 1 });
    l.emit({ type: 'light/changed', rect: { x: 0, y: 0, w: 1, h: 1 }, newlyLit: 0, newlyRevealed: 6 });
    l.emit({ type: 'rubble/cleared', x: 1, y: 1, loot: {}, auto: false });
    l.seconds(1);
    expect(l.funken()).toBe(2);
    expect(l.sim.state.funken).toMatchObject({ revealAcc: 2, rubbleAcc: 0 });
  });

  it('gains count x1.25 at night, follow funkenGain, and stop at the cap', () => {
    const l = lab({ mods: [{ stat: 'funkenGain', op: 'mul', value: 0.2 }] });
    l.emit({ type: 'echo/read', index: 0 });
    l.seconds(1);
    expect(l.funken()).toBeCloseTo(3.6);
    l.fx({ k: 'clock', hold: false, jumpTo: 'nacht' });
    l.emit({ type: 'echo/read', index: 0 });
    l.seconds(1);
    expect(l.funken()).toBeCloseTo(3.6 + 4.5);
    for (let i = 0; i < 4; i++) l.emit({ type: 'flood/ended', held: true });
    l.seconds(1);
    expect(l.funken()).toBe(40);
    expect(l.eventsOf('funken/gained').reduce((n, e) => n + e.n, 0)).toBeCloseTo(40);
    l.emit({ type: 'echo/read', index: 0 });
    l.seconds(1);
    expect(l.funken()).toBe(40);
  });

  it('a building pays once after it was held for 60 s; an upgrade pays 2', () => {
    const l = settled();
    const id = l.place('kondensator', G.x, G.y);
    l.seconds(59);
    expect(l.funken()).toBe(0);
    l.seconds(2);
    expect(l.funken()).toBe(1);
    expect(l.eventsOf('funken/gained')).toEqual([{ type: 'funken/gained', n: 1, reason: 'building' }]);
    l.sim.dispatch({ type: 'build/upgrade', id });
    l.seconds(61);
    expect(l.funken()).toBe(3);
    expect(l.sim.state.funken.paid[id]).toBe(2);
    l.emit({ type: 'building/completed', id, level: 2 });   // announced again: paid only once per level
    l.seconds(61);
    expect(l.funken()).toBe(3);
  });

  it('a place/demolish loop yields 0 Funken', () => {
    const l = settled();
    for (let i = 0; i < 20; i++) {
      const id = l.place('kondensator', G.x, G.y);
      l.seconds(30);
      l.sim.dispatch({ type: 'build/demolish', id });
      l.seconds(40);
    }
    expect(l.funken()).toBe(0);
    expect(l.sim.state.funken.pending).toEqual([]);
    expect(l.sim.state.stats.funkenEarned ?? 0).toBe(0);
  });

  it('an upgrade/demolish loop yields 0 Funken beyond the first honest reward', () => {
    const l = settled();
    for (let i = 0; i < 10; i++) {
      const id = l.place('kondensator', G.x, G.y);
      l.sim.dispatch({ type: 'build/upgrade', id });
      l.sim.dispatch({ type: 'build/upgrade', id });
      l.seconds(59);
      l.sim.dispatch({ type: 'build/demolish', id });
    }
    expect(l.funken()).toBe(0);
    // even with patience: holding, cashing in, demolishing and re-building on the same spot pays only the first time
    for (let i = 0; i < 5; i++) {
      const id = l.place('kondensator', G.x, G.y);
      l.sim.dispatch({ type: 'build/upgrade', id });
      l.seconds(61);
      l.sim.dispatch({ type: 'build/demolish', id });
    }
    expect(l.funken()).toBe(3);
    expect(Object.keys(l.sim.state.funken.paid)).toEqual([]);
  });

  it('decorations, moves, conversions and fixed sites never pay', () => {
    const l = settled();
    l.place('gruenflaeche', G.x, G.y);
    const mast = l.place('lichtmast', G.x + 2, G.y);
    l.seconds(61);
    expect(l.funken()).toBe(1);                              // the Lichtmast
    l.emit({ type: 'building/moved', id: mast, fromX: 0, fromY: 0 });
    l.ctx.building(mast)!.type = 'lichtrelais';
    l.emit({ type: 'building/converted', id: mast, from: 'lichtmast' });
    l.fx({ k: 'beaconLevel', level: 2 });                    // the Leuchtfeuer announces a new level
    l.seconds(61);
    expect(l.funken()).toBe(1);
  });

  it('funkenPerMin trickles in', () => {
    const l = settled({ mods: [{ stat: 'funkenPerMin', op: 'add', value: 2 }] });
    l.seconds(60);
    expect(l.funken()).toBe(2);
    expect(l.eventsOf('funken/gained')[0]).toEqual({ type: 'funken/gained', n: 1, reason: 'trickle' });
  });
});

describe('Schub', () => {
  it('doubles the yield of one building type in one district for 180 s', () => {
    const l = town(20);
    const k1 = l.place('kondensator', G.x, G.y);
    l.place('kondensator', G.x + 3, G.y);
    grant(l.sim, { funken: 20 });
    const q = l.sim.q.economy;
    expect(q.schub('kondensator', 'laternenviertel')).toEqual({ cost: 8, count: 2, active: false, allowed: { ok: true } });
    l.seconds(1);
    const before = q.building(k1)!.produces.wasser!;
    expect(l.sim.dispatch({ type: 'boost/schub', building: 'kondensator', district: 'laternenviertel' })).toEqual({ ok: true });
    expect(l.funken()).toBe(12);
    expect(q.building(k1)!.boosted).toBe(true);
    expect(q.building(k1)!.produces.wasser).toBeCloseTo(before * 2);
    expect(q.schub('kondensator', 'laternenviertel')).toMatchObject({ active: true, allowed: { ok: false, reason: 'busy' } });
    l.seconds(179);
    expect(q.building(k1)!.boosted).toBe(true);
    l.seconds(2);
    expect(q.building(k1)!.boosted).toBe(false);
    expect(q.building(k1)!.produces.wasser).toBeLessThan(before * 1.05);
    expect(l.sim.state.boosts).toEqual([]);
  });

  it('rejections: locked, invalid, nothing, funken, limit; the price is capped', () => {
    const l = town(60, { features: false });
    const cmd = (building: string, district = 'laternenviertel') => l.sim.dispatch({ type: 'boost/schub', building, district } as never);
    l.place('kondensator', G.x, G.y);
    expect(cmd('kondensator')).toEqual({ ok: false, reason: 'locked' });
    l.fx({ k: 'unlockFeature', id: 'funken' });
    expect(cmd('nope')).toEqual({ ok: false, reason: 'invalid' });
    expect(cmd('kondensator', 'nirgends')).toEqual({ ok: false, reason: 'invalid' });
    expect(cmd('depot')).toEqual({ ok: false, reason: 'invalid' });          // produces nothing
    expect(cmd('werkstatt')).toEqual({ ok: false, reason: 'nothing' });
    expect(cmd('kondensator', 'glashafen')).toEqual({ ok: false, reason: 'nothing' });
    expect(cmd('kondensator')).toEqual({ ok: false, reason: 'funken' });
    grant(l.sim, { funken: 40 });
    l.place('werkstatt', G.x + 4, G.y);
    l.place('hydrokultur', G.x + 8, G.y);
    expect(cmd('kondensator').ok).toBe(true);
    expect(cmd('werkstatt').ok).toBe(true);
    expect(cmd('hydrokultur')).toEqual({ ok: false, reason: 'limit' });      // two at once
    for (let i = 0; i < 20; i++) l.place('pilzkeller', G.x + i * 2, G.y + 6);
    expect(l.sim.q.economy.schub('pilzkeller', 'laternenviertel').cost).toBe(20);
  });
});

describe('Leuchtkraft, rank, achievements', () => {
  it('Leuchtkraft is the sum of its parts', () => {
    const l = town(10);
    l.place('musterlampe', G.x, G.y);
    l.state.story.echos.push({ k: 'echo', id: 'A1', read: true }, { k: 'alltag', seed: 1, read: true, faded: false });
    l.state.stats.landmarksRestored = 2;
    l.state.stats.quellenTended = 1;
    l.state.stats.ringsCleared = 1;
    l.state.stats.wunderStages = 1;
    l.state.research.done.push('li1');
    l.state.research.refine.vf_ertrag = 2;
    l.state.achievements.meister_licht = 5;
    l.sim.derived.world.ruins.push({ id: 5, archetype: 'turm', rect: { x: G.x + 10, y: G.y, w: 2, h: 2 }, height: 3, district: 'laternenviertel', protected: false, note: 0, variant: 0 });
    l.state.ruins[5] = { s: 'preserved' };
    l.setMods([{ stat: 'leuchtkraft', op: 'add', value: 50 }]);
    l.seconds(5);
    const r = l.sim.q.economy.rank();
    const part = (key: string): number => r.parts.find((p) => p.key === key)!.value;
    expect(part('lit')).toBe(1600);                                          // the fake field: 40 x 40 cells at Hell
    expect(part('resident')).toBe(40);
    expect(part('landmark')).toBe(240);
    expect(part('quelle')).toBe(60);
    expect(part('preservedCell')).toBe(32);
    expect(part('research')).toBe(75);
    expect(part('echo')).toBe(15);
    expect(part('alltag')).toBe(5);
    expect(part('ring')).toBe(300);
    expect(part('meister')).toBe(400);
    expect(part('wunderStage')).toBe(1000);
    expect(part('dekor')).toBe(8);
    expect(part('bonus')).toBe(50);
    expect(r.parts.reduce((n, p) => n + p.value, 0)).toBe(r.leuchtkraft);
    expect(l.sim.derived.econ.leuchtkraft).toBe(r.leuchtkraft);
  });

  it('ranks up while LK >= 28 r^2, applies rewards and modifiers, pays the milestone', () => {
    const l = lab();
    l.seconds(5);
    // LK 1600: rank 7 needs 1372, rank 8 needs 1792
    expect(l.sim.state.rank).toBe(7);
    expect(l.sim.q.economy.rank()).toMatchObject({ rank: 7, next: 1792 });
    expect(l.eventsOf('rank/up').map((e) => e.rank)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(l.sim.state.unlocks.buildings).toContain('baumreihe');             // reward of rank 3
    expect(l.sim.q.economy.funken().cap).toBe(45);                            // rank 4
    expect(l.ctx.stat('crews', 2)).toBe(3);                                   // rank 5
    expect(l.funken()).toBe(40);                                              // the milestones of one sweep meet the old cap
  });

  it('the Stadtrang starts with chapter 1: the prologue light earns no rank and no reward (GAME_DESIGN 15.1, 18)', () => {
    const l = lab({ chapter: 0 });
    l.seconds(5);
    expect(l.sim.derived.econ.leuchtkraft).toBeGreaterThan(28 * 4);           // the light alone would be worth rank 2
    expect(l.sim.state.rank).toBe(0);
    expect(l.eventsOf('rank/up')).toEqual([]);
    l.state.story.chapter = 1;
    l.seconds(5);
    expect(l.sim.state.rank).toBe(7);
    expect(l.eventsOf('rank/up').map((e) => e.rank)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('beyond rank 30 every rank needs the same flat step, up to 50', () => {
    const l = lab({ mods: [{ stat: 'leuchtkraft', op: 'add', value: 28 * 900 + 2 * 1500 - 1600 }] });
    l.seconds(5);
    expect(l.sim.state.rank).toBe(32);
    expect(l.sim.q.economy.rank().next).toBe(28 * 900 + 3 * 1500);
    l.setMods([{ stat: 'leuchtkraft', op: 'add', value: 1e7 }]);
    l.seconds(5);
    expect(l.sim.state.rank).toBe(50);
    expect(l.sim.q.economy.rank().next).toBe(28 * 900 + 20 * 1500);
  });

  it('unlocks achievements once and applies their reward', () => {
    const l = lab();
    expect(l.sim.q.economy.achievement('erste_schritte')).toEqual({ done: false, at: null });
    for (let i = 0; i < 5; i++) l.place('lichtmast', G.x + i * 2, G.y);
    l.seconds(10);
    expect(l.sim.q.economy.achievement('erste_schritte').done).toBe(true);
    expect(l.eventsOf('achievement/unlocked')).toEqual([{ type: 'achievement/unlocked', id: 'erste_schritte' }]);
    expect(l.res('wissen')).toBe(10);
    l.seconds(20);
    expect(l.res('wissen')).toBe(10);
  });
});

describe('auras', () => {
  it('stamps buildings radially with max-combine and follows auraStrength', () => {
    const l = lab();
    const A = l.sim.derived.aura;
    l.place('laternenplatz', G.x, G.y);                       // kultur 1, radius 4, centre (G.x+1, G.y+1)
    l.seconds(1);
    const i = (x: number, y: number): number => y * 128 + x;
    expect(A.kultur[i(G.x + 1, G.y + 1)]).toBe(1);
    expect(A.kultur[i(G.x + 4, G.y)]).toBe(1);
    expect(A.kultur[i(G.x + 6, G.y)]).toBe(0);
    expect(A.gruen[i(G.x + 1, G.y + 1)]).toBe(0);
    l.place('marktplatz', G.x + 3, G.y);                      // kultur 2, radius 6
    l.seconds(1);
    expect(A.kultur[i(G.x + 1, G.y + 1)]).toBe(2);            // the stronger one wins, they do not add up
    l.setMods([{ stat: 'auraStrength', op: 'mul', value: 1, aura: 'kultur' }]);
    l.seconds(1);
    expect(A.kultur[i(G.x + 1, G.y + 1)]).toBe(4);
  });

  it('smoke stops while the works is paused; demolishing clears the stamp', () => {
    const l = lab();
    const b = l.place('brennkammer', G.x, G.y);
    const at = (G.y + 1) * 128 + G.x + 1;
    l.seconds(1);
    expect(l.sim.derived.aura.rauch[at]).toBe(1);
    l.sim.dispatch({ type: 'build/pause', id: b, paused: true });
    l.seconds(1);
    expect(l.sim.derived.aura.rauch[at]).toBe(0);
    l.sim.dispatch({ type: 'build/pause', id: b, paused: false });
    l.seconds(1);
    expect(l.sim.derived.aura.rauch[at]).toBe(1);
    l.sim.dispatch({ type: 'build/demolish', id: b });
    l.seconds(1);
    expect(l.sim.derived.aura.rauch[at]).toBe(0);
  });

  it('preserved ruins and restored landmark purposes carry auras', () => {
    const l = lab();
    const ruins = l.sim.derived.world.ruins;
    ruins.push({ id: 5, archetype: 'turm', rect: { x: G.x, y: G.y, w: 2, h: 2 }, height: 3, district: 'laternenviertel', protected: false, note: 0, variant: 0 });
    ruins.push({ id: 6, archetype: 'wohnblock', rect: { x: G.x + 10, y: G.y, w: 2, h: 2 }, height: 3, district: 'laternenviertel', protected: false, note: 0, variant: 0 });
    ruins.push({ id: 7, archetype: 'landmark', rect: { x: G.x + 20, y: G.y, w: 4, h: 4 }, height: 5, district: 'laternenviertel', landmark: 'lampenwerk', protected: true, note: 0, variant: 0 });
    l.state.ruins[5] = { s: 'preserved', tenant: 12 };       // a tenant keeps the aura
    l.state.ruins[6] = { s: 'gone' };
    l.emit({ type: 'ruin/preserved', ruin: 5 });
    l.seconds(1);
    const A = l.sim.derived.aura;
    expect(A.gruen[(G.y + 1) * 128 + G.x + 1]).toBe(1);       // the turm archetype is green
    expect(A.gruen[(G.y + 1) * 128 + G.x + 2]).toBe(1);       // radius 2
    expect(A.gruen[(G.y + 1) * 128 + G.x + 4]).toBe(0);
    expect(A.kultur[(G.y + 1) * 128 + G.x + 11]).toBe(0);     // salvaged: nothing
    expect(A.kultur[(G.y + 2) * 128 + G.x + 22]).toBe(0);
    l.state.landmarks.lampenwerk = { stage: 3, working: false, purpose: 'a' };
    l.emit({ type: 'landmark/restored', id: 'lampenwerk', purpose: 'a' });
    l.seconds(1);
    expect(A.kultur[(G.y + 2) * 128 + G.x + 22]).toBe(1);
  });
});

describe('HUD helpers', () => {
  it('hudResources: at most three, the pinned one first, then what the megaproject lacks, then the basics', () => {
    const l = lab();
    const q = l.sim.q.economy;
    expect(q.hudResources()).toEqual(['schrott', 'wasser', 'nahrung']);
    grant(l.sim, { bauteile: 5, lichtglas: 1 });
    l.seconds(1);
    expect(l.sim.dispatch({ type: 'resource/pin', res: 'lichtglas' })).toEqual({ ok: true });
    expect(q.pinned()).toBe('lichtglas');
    expect(q.hudResources()).toEqual(['lichtglas', 'schrott', 'wasser']);
    const city = l.sim.q.city;
    const info = city.megaprojectInfo('mp_altfeuer');
    city.activeMegaproject = () => 'mp_altfeuer';
    city.megaprojectInfo = () => ({ ...info, need: { schrott: 10, bauteile: 30, wasser: 400 } });
    grant(l.sim, { schrott: 100 });
    expect(q.hudResources()).toEqual(['lichtglas', 'wasser', 'bauteile']);    // 200 SE of water missing, 150 SE of Bauteile, no Schrott
    l.sim.dispatch({ type: 'resource/pin', res: null });
    expect(q.hudResources()).toEqual(['wasser', 'bauteile', 'schrott']);
  });

  it('resource/pin rejections', () => {
    const l = lab();
    const pin = (res: string | null) => l.sim.dispatch({ type: 'resource/pin', res } as never);
    expect(pin(null)).toEqual({ ok: false, reason: 'nothing' });
    expect(pin('gold')).toEqual({ ok: false, reason: 'invalid' });
    expect(pin('funken')).toEqual({ ok: false, reason: 'invalid' });
    expect(pin('kernzellen')).toEqual({ ok: false, reason: 'locked' });
    expect(pin('wissen')).toEqual({ ok: true });
    expect(pin('wissen')).toEqual({ ok: false, reason: 'nothing' });
    l.fx({ k: 'unlockBuilding', id: 'werkstatt' });
    l.seconds(1);
    expect(pin('bauteile')).toEqual({ ok: true });            // an unlocked building makes it
  });
});

describe('Ruecklage and offline', () => {
  const HOUR = 3_600_000;

  function city() {
    const l = town(20);
    l.place('depot', G.x + 10, G.y);
    l.place('kondensator', G.x, G.y);
    l.place('archiv', G.x + 4, G.y);
    grant(l.sim, { nahrung: 100, wasser: 50, schrott: 100 });
    l.seconds(2);
    return l;
  }

  it('short absences are simply simulated', () => {
    const l = city();
    const s = l.sim.applyOffline(OFFLINE_FULL_SIM_MAX_MS);
    expect(s.simulated).toBe(true);
    expect(s.ruecklage).toEqual({});
  });

  it('puts 6.25 % of the positive net income of at most 8 hours aside; stocks, Zuversicht and Funken stay frozen', () => {
    const l = city();
    const q = l.sim.q.economy;
    const net = q.resource('wasser').net;
    const wissenRate = q.wissenRate();
    expect(net).toBeGreaterThan(2);
    const before = { wasser: l.res('wasser'), nahrung: l.res('nahrung'), funken: l.funken(), z: l.sim.state.pop.zuversicht, wissen: l.res('wissen') };
    const s = l.sim.applyOffline(2 * HOUR);
    expect(s.simulated).toBe(false);
    expect(s.ruecklage.wasser).toBeCloseTo(net * 120 * 0.0625, 3);
    expect(s.ruecklage.nahrung).toBeUndefined();              // a negative net rate adds nothing and takes nothing
    expect(s.wissenToQueue).toBeCloseTo(wissenRate * 120 * 0.0625, 3);
    expect(l.res('wissen') - before.wissen).toBeCloseTo(s.wissenToQueue, 1);
    expect(q.ruecklage()).toEqual({ bundle: { wasser: s.ruecklage.wasser }, empty: false });
    // only the one ordinary tick of the kernel has passed
    expect(l.res('wasser')).toBeCloseTo(before.wasser, 1);
    expect(l.res('nahrung')).toBeCloseTo(before.nahrung, 1);
    expect(l.sim.state.pop.zuversicht).toBeCloseTo(before.z, 1);
    expect(l.funken()).toBe(before.funken);
    // the cap of 8 hours, 12 with the modifier
    const long = city();
    expect(long.sim.applyOffline(30 * HOUR).ruecklage.wasser).toBeCloseTo(net * 480 * 0.0625, 3);
    const longer = city();
    longer.setMods([{ stat: 'offlineHours', op: 'add', value: 4 }]);
    expect(longer.sim.applyOffline(30 * HOUR).ruecklage.wasser).toBeCloseTo(net * 720 * 0.0625, 1);
  });

  it('a full store still fills the Ruecklage (the net income counts, not the room)', () => {
    const l = city();
    grant(l.sim, { wasser: l.sim.q.economy.resource('wasser').cap });
    l.seconds(2);
    expect(l.sim.q.economy.resource('wasser').prod).toBe(0);
    expect(l.sim.applyOffline(2 * HOUR).ruecklage.wasser).toBeGreaterThan(10);
  });

  it('works right after a load, before any tick', () => {
    const l = city();
    const net = l.sim.q.economy.resource('wasser').net;
    const again = l.reload();
    expect(again.sim.applyOffline(2 * HOUR).ruecklage.wasser).toBeCloseTo(net * 120 * 0.0625, 2);
  });

  it('the research queue absorbs the Wissen of the absence', () => {
    const l = city();
    l.place('archiv', G.x + 4, G.y + 4);
    l.seconds(1);
    l.sim.dispatch({ type: 'research/enqueue', id: 'ha1' });
    l.sim.applyOffline(8 * HOUR);
    expect(l.sim.state.research.done).toContain('ha1');
  });

  it('shifts the frozen timers and lets people arrive at the reduced rate', () => {
    const l = town(6, { housing: 60 });
    l.place('kondensator', G.x, G.y);
    grant(l.sim, { funken: 20, nahrung: 100, wasser: 100 });
    l.fx({ k: 'zuversicht', delta: 5, days: 1, key: 'fest' }, { k: 'pool', id: 'pool_k1_lichtsucher' });
    l.sim.dispatch({ type: 'boost/schub', building: 'kondensator', district: 'laternenviertel' });
    l.place('werkstatt', G.x + 4, G.y);
    l.state.pop.zuversicht = 70;
    l.state.pop.lowSince = 3;
    const t0 = l.sim.state.time.tick;
    const before = { temp: l.sim.state.pop.zTemp[0]!.until, boost: l.sim.state.boosts[0]!.until, pending: l.sim.state.funken.pending.map((p) => p.at) };
    expect(before.pending).toHaveLength(2);
    const s = l.sim.applyOffline(2 * HOUR);
    const T = l.sim.state.time.tick - t0 - 1;
    expect(T).toBe(2 * 3600 * 4);
    expect(l.sim.state.pop.zTemp[0]!.until).toBe(before.temp + T);
    expect(l.sim.state.boosts[0]!.until).toBe(before.boost + T);
    expect(l.sim.state.funken.pending.map((p) => p.at)).toEqual(before.pending.map((at) => at + T));
    expect(l.funken()).toBe(13);                              // no held-building reward fell due while away
    // 120 min x 2 residents per minute x 6.25 % = 15 arrivals
    expect(s.arrivals).toBe(15);
    expect(l.sim.state.pop.residents).toBe(21);
    expect(l.sim.state.pop.pools.pool_k1_lichtsucher).toBe(15);
  });

  it('offline/collect moves what fits and keeps the rest; rejections nothing and limit', () => {
    const l = city();
    expect(l.sim.dispatch({ type: 'offline/collect' })).toEqual({ ok: false, reason: 'nothing' });
    const cap = l.sim.q.economy.resource('wasser').cap;
    grant(l.sim, { wasser: cap - 20 - l.res('wasser') });
    l.state.offline.ruecklage = { wasser: 50, bauteile: 5 };
    expect(l.sim.dispatch({ type: 'offline/collect' })).toEqual({ ok: true });
    expect(l.res('wasser')).toBeCloseTo(cap);
    expect(l.res('bauteile')).toBeCloseTo(5);
    const moved = l.eventsOf('offline/collected')[0]!.bundle;
    expect(moved.bauteile).toBe(5);
    expect(moved.wasser).toBeGreaterThan(19);
    expect(l.sim.q.economy.ruecklage().bundle.wasser).toBeGreaterThan(29);
    expect(l.sim.q.economy.ruecklage().bundle.bauteile).toBeUndefined();
    grant(l.sim, { wasser: 10 });
    expect(l.sim.dispatch({ type: 'offline/collect' })).toEqual({ ok: false, reason: 'limit' });
  });

  it('a reward that does not fit goes to the Ruecklage', () => {
    const l = lab();
    l.fx({ k: 'res', bundle: { schrott: 500, wissen: 30 } });
    expect(l.res('schrott')).toBe(150);
    expect(l.sim.q.economy.ruecklage().bundle).toEqual({ schrott: 350 });
    expect(l.res('wissen')).toBe(30);
  });
});

describe('determinism, save round trip, mods/changed', () => {
  function play(seed: number) {
    const l = town(30, { seed, chapter: 2 });
    l.fx({ k: 'clock', hold: false }, { k: 'pool', id: 'pool_k1_lichtsucher' });
    l.place('depot', G.x + 20, G.y);
    l.place('kondensator', G.x, G.y);
    l.place('hydrokultur', G.x + 3, G.y);
    l.place('werkstatt', G.x + 6, G.y);
    l.place('archiv', G.x + 9, G.y);
    l.place('marktplatz', G.x + 12, G.y);
    l.place('wohnmodul', G.x + 16, G.y);
    l.place('bergungshof', 54, 64);
    grant(l.sim, { funken: 30, datenkerne: 6, nahrung: 100, wasser: 100 });
    l.sim.dispatch({ type: 'research/enqueue', id: 'ha1' });
    l.sim.dispatch({ type: 'research/enqueue', id: 'le2' });
    l.sim.dispatch({ type: 'edict/set', slot: 0, edict: 'lange_schichten' });
    l.sim.dispatch({ type: 'boost/schub', building: 'kondensator', district: 'laternenviertel' });
    l.sim.dispatch({ type: 'resource/pin', res: 'wasser' });
    l.seconds(200);
    l.sim.dispatch({ type: 'trade/exchange', give: 'wasser', get: 'nahrung', amount: 8 });
    l.sim.dispatch({ type: 'funken/geistesblitz' });
    l.fx({ k: 'zuversicht', delta: 3, days: 2, key: 'fest' });
    l.sim.advance(DAY_TICKS);
    return l;
  }

  it('same seed and commands give the same hash; another seed differs', () => {
    const a = play(11);
    const b = play(11);
    expect(a.sim.hash()).toBe(b.sim.hash());
    expect(a.sim.state.pop.residents).toBeGreaterThan(30);
    expect(a.sim.state.research.done).toContain('ha1');
    expect(play(12).sim.hash()).not.toBe(a.sim.hash());
  });

  it('queries never change the state', () => {
    const a = play(11);
    const before = a.sim.hash();
    const q = a.sim.q.economy;
    q.resource('schrott'); q.producers('wasser'); q.building(3); q.workforce(); q.housing(); q.zuversicht(); q.wissenRate(); q.research('ha2');
    q.researchQueue(); q.datenkerne(); q.wissenSources(); q.schub('kondensator', 'laternenviertel'); q.geistesblitz(); q.pinned(); q.hudResources();
    q.workforceImpact(2); q.trade(); q.tradeQuote('schrott', 'wasser', 5); q.edicts(); q.rank(); q.funken(); q.ruecklage(); q.achievement('x');
    expect(a.sim.hash()).toBe(before);
  });

  it('save round trip: the loaded sim has the same hash, the same derived numbers, and stays in step', () => {
    const a = play(11);
    const b = a.reload();
    expect(b.sim.hash()).toBe(a.sim.hash());
    const qa = a.sim.q.economy;
    const qb = b.sim.q.economy;
    expect(qb.workforce()).toEqual(qa.workforce());
    expect(qb.housing()).toEqual(qa.housing());
    expect(qb.resource('wasser').cap).toBe(qa.resource('wasser').cap);
    expect(qb.resource('wasser').net).toBeCloseTo(qa.resource('wasser').net, 6);
    expect(qb.zuversicht().target).toBeCloseTo(qa.zuversicht().target, 6);
    expect(qb.rank().leuchtkraft).toBe(qa.rank().leuchtkraft);
    expect(qb.trade().offers).toEqual(qa.trade().offers);
    expect(qb.edicts()).toEqual(qa.edicts());
    expect([...b.sim.derived.aura.kultur]).toEqual([...a.sim.derived.aura.kultur]);
    a.sim.advance(400);
    b.sim.advance(400);
    expect(b.sim.hash()).toBe(a.sim.hash());
  });

  it('reacts to mods/changed: caps, workforce and efficiency follow at once', () => {
    const l = town(20);
    const k = l.place('kondensator', G.x, G.y);
    const q = l.sim.q.economy;
    l.seconds(1);
    const base = q.building(k)!.produces.wasser!;
    l.setMods([
      { stat: 'storageCap', op: 'mul', value: 1 }, { stat: 'workersNeeded', op: 'add', value: 3, building: 'kondensator' },
      { stat: 'output', op: 'mul', value: 1, instance: k },
    ]);
    expect(q.resource('wasser').cap).toBe(300);
    expect(q.building(k)!.workers).toEqual({ have: 4, need: 4 });
    expect(q.workforce().employed).toBe(4);
    expect(q.building(k)!.produces.wasser).toBeCloseTo(base * 2);
    expect(l.sim.derived.econ.caps.wasser).toBe(300);
    l.setMods([]);
    l.seconds(1);
    expect(l.sim.derived.econ.caps.wasser).toBe(150);
    expect(l.sim.derived.econ.workforce.employed).toBe(1);
  });

  it('building mods count once per type, modsEach per additional building up to maxStack', () => {
    const l = town(20);
    expect(l.ctx.stat('zuzugRate', 1)).toBe(1);
    const first = l.place('funkturm', G.x, G.y);
    expect(l.ctx.stat('zuzugRate', 1)).toBeCloseTo(1.25);
    for (let i = 1; i <= 5; i++) l.place('funkturm', G.x + i * 2, G.y);
    expect(l.ctx.stat('zuzugRate', 1)).toBeCloseTo(1.25 * 1.3);              // three additional ones count
    l.sim.dispatch({ type: 'build/pause', id: first, paused: true });
    expect(l.ctx.stat('zuzugRate', 1)).toBeCloseTo(1.25 * 1.3);
    for (const b of l.sim.state.buildings.list.filter((x) => x.type === 'funkturm')) l.sim.dispatch({ type: 'build/demolish', id: b.id });
    expect(l.ctx.stat('zuzugRate', 1)).toBe(1);
  });

  it('difficulty modifiers are contributed', () => {
    const content = lab().content;
    content.difficulties.standard.mods.push({ stat: 'pressure', op: 'mul', value: 0.5 });
    expect(lab({ content }).ctx.stat('pressure', 2)).toBe(3);
  });
});
