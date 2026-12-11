import { describe, expect, it } from 'vitest';
import { DAY_TICKS } from '../../src/core';
import { grant } from '../fixtures';
import { GROUND, lab, town } from './lab';

const G = GROUND;
const sum = (parts: { value: number }[]): number => parts.reduce((n, p) => n + p.value, 0);

describe('housing and arrivals', () => {
  it('housing capacity and comfort come from the homes; modifiers apply', () => {
    const l = lab();
    const q = l.sim.q.economy;
    expect(q.housing()).toEqual({ capacity: 6, residents: 0, avgComfort: 1, waiting: 0 });
    l.place('wohnmodul', G.x, G.y);                        // 8 places, comfort 2
    expect(q.housing().capacity).toBe(14);
    expect(q.housing().avgComfort).toBeCloseTo((6 + 16) / 14);
    l.setMods([{ stat: 'housingCapacity', op: 'mul', value: 0.5, building: 'wohnmodul' }, { stat: 'comfort', op: 'add', value: 1 }]);
    expect(q.housing().capacity).toBe(18);
    expect(q.housing().avgComfort).toBeCloseTo((6 * 2 + 12 * 3) / 18);
  });

  it('a home on a Blassland cell loses one comfort', () => {
    const l = lab();
    const id = l.place('wohnmodul', G.x, G.y);
    const b = l.ctx.building(id)!;
    l.state.light.blass.push((b.y + 1) * 128 + b.x + 1);
    l.emit({ type: 'building/styled', id });
    l.seconds(1);
    expect(l.sim.q.economy.housing().avgComfort).toBeCloseTo((6 + 8) / 14);
  });

  it('regression: Blassland that appears later costs comfort without any building event', () => {
    const l = lab();
    const id = l.place('wohnmodul', G.x, G.y);
    l.seconds(1);
    const before = l.sim.q.economy.housing().avgComfort;
    const b = l.ctx.building(id)!;
    l.state.light.blass.push((b.y + 1) * 128 + b.x + 1);       // sim-light turned the cell pale; no building/* event follows
    expect(l.sim.q.economy.housing().avgComfort).toBeCloseTo((6 + 8) / 14);
    expect(l.sim.q.economy.housing().avgComfort).toBeLessThan(before);
  });

  it('a residents effect arrives at once while housing is free; the rest waits and moves in later', () => {
    const l = lab();
    l.fx({ k: 'residents', n: 10 });
    expect(l.sim.state.pop.residents).toBe(6);
    expect(l.sim.state.pop.waiting).toBe(4);
    expect(l.sim.state.pop.byKind.lichtsucher).toBe(6);
    expect(l.eventsOf('pop/arrived')).toEqual([{ type: 'pop/arrived', n: 6, kind: 'lichtsucher' }]);
    l.place('notquartier', G.x, G.y);
    l.seconds(1);
    expect(l.sim.q.economy.housing()).toMatchObject({ capacity: 10, residents: 10, waiting: 0 });
    expect(l.sim.state.stats.residentsMax).toBe(10);
    expect(l.sim.state.stats['arrived.lichtsucher']).toBe(10);
  });

  it('an open pool sends one resident per 30 s times the Zuversicht factor while housing is free', () => {
    const l = lab({ housing: 20 });
    l.state.pop.zuversicht = 70;                           // factor 1
    l.fx({ k: 'pool', id: 'pool_k1_lichtsucher' });
    expect(l.sim.state.pop.pools.pool_k1_lichtsucher).toBe(30);
    l.seconds(31);
    expect(l.sim.state.pop.residents).toBe(1);
    expect(l.sim.state.pop.pools.pool_k1_lichtsucher).toBe(29);
    l.seconds(120);
    expect(l.sim.state.pop.residents).toBeGreaterThanOrEqual(3);
    expect(l.sim.state.pop.residents).toBeLessThanOrEqual(5);
  });

  it('nobody arrives at Zuversicht 40 or below, without housing, or from an empty pool', () => {
    const l = lab({ housing: 3 });
    l.fx({ k: 'pool', id: 'pool_k0_lichtsucher' });         // 6 people
    l.state.pop.zuversicht = 40;
    l.seconds(120);
    expect(l.sim.state.pop.residents).toBe(0);
    l.state.pop.zuversicht = 100;                          // factor 2
    l.seconds(200);
    expect(l.sim.state.pop.residents).toBe(3);             // the house is full
    l.place('wohnmodul', G.x, G.y);
    l.seconds(200);
    expect(l.sim.state.pop.residents).toBe(6);             // the pool is empty
    expect(l.sim.state.pop.pools.pool_k0_lichtsucher).toBe(0);
    l.seconds(200);
    expect(l.sim.state.pop.residents).toBe(6);
  });

  it('at most three pools send at a time and zuzugRate scales them', () => {
    const run = (pools: number, rate: number): number => {
      const l = lab({ housing: 500, mods: rate ? [{ stat: 'zuzugRate', op: 'mul', value: rate }] : [] });
      l.state.pop.zuversicht = 70;
      const ids = ['pool_k1_lichtsucher', 'pool_k1_gefundene', 'pool_k2_heimkehrer', 'pool_k2_gefundene'] as const;
      for (let i = 0; i < pools; i++) l.fx({ k: 'pool', id: ids[i]! });
      l.seconds(300);
      return l.sim.state.pop.residents;
    };
    const three = run(3, 0);
    expect(run(4, 0)).toBe(three);
    expect(run(1, 0)).toBeLessThan(three);
    expect(run(1, 1)).toBeGreaterThan(run(1, 0) * 1.5);
  });

  it('a pool with `add` is topped up', () => {
    const l = lab();
    l.fx({ k: 'pool', id: 'pool_ring', add: 60 });
    l.fx({ k: 'pool', id: 'pool_ring', add: 70 });
    expect(l.sim.state.pop.pools.pool_ring).toBe(130);
  });

  it('the Stillen only move into a Wabensegment that is at most Hell, and stay', () => {
    const l = lab({ housing: 400 });
    l.fx({ k: 'openDistrict', id: 'wabe' });
    l.state.pop.zuversicht = 100;
    l.fx({ k: 'pool', id: 'pool_k5_stille' });
    l.seconds(60);
    expect(l.sim.state.pop.byKind.stille).toBe(0);         // plenty of housing, but no Wabensegment
    const slot = l.sim.derived.world.sites.find((s) => s.kind === 'wabenslot')!.rect;
    l.place('wabensegment', slot.x, slot.y);
    l.setLevel(slot.x, slot.y, 3, 3, 3);                   // Strahlend: too bright
    l.seconds(60);
    expect(l.sim.state.pop.byKind.stille).toBe(0);
    l.setLevel(slot.x, slot.y, 2, 3, 3);
    l.seconds(60);
    const moved = l.sim.state.pop.byKind.stille;
    expect(moved).toBeGreaterThan(0);
    l.setLevel(slot.x, slot.y, 3, 3, 3);
    l.seconds(60);
    expect(l.sim.state.pop.byKind.stille).toBe(moved);     // nobody leaves, nobody new
    expect(l.sim.state.pop.residents).toBe(moved);
  });
});

describe('Zuversicht', () => {
  it('the breakdown sums exactly to the target, in a bare and in a busy city', () => {
    const l = town(30);
    let z = l.sim.q.economy.zuversicht();
    expect(sum(z.parts)).toBe(z.target);
    expect(z.parts.map((p) => p.key)).toEqual(['base', 'nahrung', 'wasser', 'vielfalt', 'wohnen', 'enge', 'licht', 'strahlend', 'dunkel', 'gruen', 'kultur', 'rauch', 'klinik', 'kantine', 'schule', 'arbeit', 'ereignisse', 'erlasse']);
    for (const p of z.parts) expect(l.content.strings['z.' + p.key], p.key).toBeTypeOf('string');

    l.place('hydrokultur', G.x, G.y);
    l.place('pilzkeller', G.x + 4, G.y);
    l.place('kantine', G.x + 8, G.y);
    l.place('laternenplatz', 70, 64);
    l.place('brennkammer', 67, 67);
    l.place('garten_der_namen', G.x + 16, G.y);
    l.place('marktplatz', G.x + 20, G.y);
    l.fx({ k: 'zuversicht', delta: 4, days: 1, key: 'fest' }, { k: 'unlockFeature', id: 'edicts' });
    l.sim.dispatch({ type: 'edict/set', slot: 0, edict: 'lange_schichten' });
    grant(l.sim, { wasser: 100 });
    l.seconds(90);
    z = l.sim.q.economy.zuversicht();
    expect(sum(z.parts)).toBe(z.target);
    const part = (key: string): number => z.parts.find((p) => p.key === key)!.value;
    expect(part('base')).toBe(40);
    expect(part('nahrung')).toBeLessThanOrEqual(0);
    expect(part('vielfalt')).toBe(3);                      // two food kinds
    expect(part('licht')).toBe(10);                        // everybody lives in Hell
    expect(part('kultur')).toBe(4);                        // Laternenplatz next to the Unterschlupf
    expect(part('rauch')).toBe(-4);
    expect(part('kantine')).toBe(3);
    expect(part('ereignisse')).toBe(4);
    expect(part('erlasse')).toBe(0);                       // garten +3, lange_schichten -3
    expect(part('arbeit')).toBe(-4);                       // 10 jobs for 15 workers: a third is idle
  });

  it('light parts: Strahlend adds, darkness counts only at night', () => {
    const l = town(6);
    const part = (key: string): number => l.sim.q.economy.zuversicht().parts.find((p) => p.key === key)!.value;
    l.setLevel(67, 64, 3, 3, 3);
    expect(part('strahlend')).toBe(5);
    expect(part('licht')).toBe(10);
    l.setLevel(67, 64, 0, 3, 3);
    expect(part('licht')).toBe(0);
    expect(part('dunkel')).toBe(0);
    l.fx({ k: 'clock', hold: false, jumpTo: 'nacht' });
    l.seconds(1);
    expect(part('dunkel')).toBe(-15);
  });

  it('comfort, crowding and work parts', () => {
    const l = town(10, { housing: 10 });
    const part = (key: string): number => l.sim.q.economy.zuversicht().parts.find((p) => p.key === key)!.value;
    expect(part('wohnen')).toBe(0);
    expect(part('arbeit')).toBe(-4);                       // everybody idle
    l.content.buildings.unterschlupf.levels[0]!.housing = { capacity: 8, comfort: 3 };
    l.emit({ type: 'building/styled', id: 1 });
    l.seconds(1);
    expect(part('wohnen')).toBe(10);
    expect(part('enge')).toBe(-12.5);                      // 25 % over
    l.place('werkstatt', G.x, G.y);
    l.place('werkstatt', G.x + 4, G.y);
    expect(part('arbeit')).toBe(-4);                       // 6 jobs for 5 workers: more than 115 %
  });

  it('district-scoped zuversicht modifiers are weighted by the residents housed there', () => {
    const l = town(6, { housing: 6 });
    l.fx({ k: 'openDistrict', id: 'glashafen' });
    l.place('wohnmodul', 40, 88);                          // 8 places in glashafen (hausboot would need water)
    l.setMods([{ stat: 'zuversicht', op: 'add', value: 7, district: 'glashafen' }, { stat: 'zuversicht', op: 'add', value: 1 }]);
    const z = l.sim.q.economy.zuversicht();
    expect(z.parts.find((p) => p.key === 'erlasse')!.value).toBeCloseTo(1 + 7 * (8 / 14));
    expect(sum(z.parts)).toBe(z.target);
  });

  it('moves 3 points per minute toward the target and mood drives productivity', () => {
    const l = town(6);
    grant(l.sim, { nahrung: 100, wasser: 100 });
    const z0 = l.sim.state.pop.zuversicht;
    expect(z0).toBe(50);
    l.seconds(60);
    expect(l.sim.state.pop.zuversicht).toBeCloseTo(47, 1);
    expect(l.sim.q.economy.zuversicht().target).toBe(46);  // base 40 + licht 10 - arbeit 4
    l.seconds(60);
    expect(l.sim.state.pop.zuversicht).toBeCloseTo(46, 5);
    expect(l.sim.state.stats.zuversichtMax).toBeCloseTo(50, 1);
  });

  it('temporary modifiers expire', () => {
    const l = town(6);
    l.fx({ k: 'zuversicht', delta: 5, days: 0.01, key: 'a' }, { k: 'zuversicht', delta: 2, days: 1, key: 'b' });
    l.fx({ k: 'zuversicht', delta: 3, days: 1, key: 'b' });  // same key: replaced
    const part = (): number => l.sim.q.economy.zuversicht().parts.find((p) => p.key === 'ereignisse')!.value;
    expect(part()).toBe(8);
    l.seconds(10);
    expect(part()).toBe(3);
    expect(l.sim.state.pop.zTemp).toHaveLength(1);
  });

  it('a held flood lifts the mood for a day, a lost one dampens it', () => {
    const l = town(6);
    l.emit({ type: 'flood/ended', held: true });
    l.seconds(1);
    expect(l.sim.state.pop.zTemp).toEqual([{ key: 'flut', delta: 5, until: expect.any(Number) }]);
    l.emit({ type: 'flood/ended', held: false });
    l.seconds(1);
    expect(l.sim.state.pop.zTemp[0]!.delta).toBe(-3);
  });

  it('Aufbruch at 75 with hysteresis, carrying a funkenGain bonus', () => {
    const l = town(6, { mods: [{ stat: 'zuversicht', op: 'add', value: 40 }] });
    grant(l.sim, { nahrung: 1000, wasser: 1000 });
    l.state.pop.zuversicht = 74.9;
    l.seconds(5);
    expect(l.sim.state.pop.band).toBe('aufbruch');
    expect(l.eventsOf('pop/mood')).toEqual([{ type: 'pop/mood', band: 'aufbruch' }]);
    expect(l.ctx.stat('funkenGain', 1)).toBeCloseTo(1.1);
    l.setMods([]);
    l.state.pop.zuversicht = 73;
    l.seconds(5);
    expect(l.sim.state.pop.band).toBe('aufbruch');         // still above 72
    l.state.pop.zuversicht = 71.9;
    l.seconds(1);
    expect(l.sim.state.pop.band).toBe('normal');
    expect(l.ctx.stat('funkenGain', 1)).toBe(1);
  });

  it('Rueckzug only after a whole game-day below 30; up to a fifth of the workforce rests until 35', () => {
    const l = town(40, { mods: [{ stat: 'zuversicht', op: 'add', value: -60 }] });
    grant(l.sim, { nahrung: 10_000, wasser: 10_000 });
    l.state.pop.zuversicht = 20;
    l.sim.advance(DAY_TICKS - 10);
    expect(l.sim.state.pop.band).toBe('normal');
    expect(l.sim.state.pop.lowSince).not.toBeNull();
    l.sim.advance(20);
    expect(l.sim.state.pop.band).toBe('rueckzug');
    expect(l.sim.q.economy.workforce().total).toBe(16);    // 20 minus a fifth
    expect(l.sim.state.pop.residents).toBe(40);            // nobody leaves
    l.setMods([]);
    l.state.pop.zuversicht = 32.4;                         // between 30 and 35: half of them are back
    l.seconds(1.25);
    expect(l.sim.state.pop.band).toBe('rueckzug');
    expect(l.sim.q.economy.workforce().total).toBe(18);
    l.state.pop.zuversicht = 35;
    l.seconds(1);
    expect(l.sim.state.pop.band).toBe('normal');
    expect(l.sim.state.pop.lowSince).toBeNull();
    expect(l.sim.q.economy.workforce().total).toBe(20);
  });

  it('a short dip does not start a Rueckzug', () => {
    const l = town(10);
    grant(l.sim, { nahrung: 10_000, wasser: 10_000 });
    l.state.pop.zuversicht = 25;
    l.seconds(5);
    expect(l.sim.state.pop.lowSince).not.toBeNull();
    l.seconds(120);
    expect(l.sim.state.pop.zuversicht).toBeGreaterThan(30);
    expect(l.sim.state.pop.lowSince).toBeNull();
    expect(l.sim.state.pop.band).toBe('normal');
  });

  it('counts Festtage: completed game-days on which Zuversicht never dropped below 75', () => {
    const l = town(6, { mods: [{ stat: 'zuversicht', op: 'add', value: 60 }] });
    grant(l.sim, { nahrung: 10_000, wasser: 10_000 });
    l.fx({ k: 'clock', hold: false });
    l.sim.advance(4);
    l.state.pop.zuversicht = 90;
    l.sim.advance(DAY_TICKS - 4);
    expect(l.sim.state.stats.festtage ?? 0).toBe(0);       // the first day began at 50
    l.sim.advance(DAY_TICKS);
    expect(l.sim.state.stats.festtage).toBe(1);
    l.state.pop.zuversicht = 60;
    l.sim.advance(DAY_TICKS);
    expect(l.sim.state.stats.festtage).toBe(1);
  });
});
