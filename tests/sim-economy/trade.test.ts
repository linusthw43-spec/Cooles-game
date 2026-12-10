import { describe, expect, it } from 'vitest';
import { DAY_TICKS, GOODS } from '../../src/core';
import type { GoodId } from '../../src/core';
import { grant } from '../fixtures';
import { GROUND, lab } from './lab';

const G = GROUND;

function tradeLab(opts: Parameters<typeof lab>[0] = {}) {
  const l = lab(opts);
  l.place('depot', G.x, G.y);
  l.place('depot', G.x + 3, G.y);
  grant(l.sim, { schrott: 300, bauteile: 50, lichtglas: 20 });
  l.fx({ k: 'clock', hold: false });
  l.seconds(1);
  return l;
}

describe('trade', () => {
  it('exchanges at the standard ratio and counts the daily volume', () => {
    const l = tradeLab();
    const q = l.sim.q.economy;
    expect(q.trade()).toMatchObject({ unlocked: true, ratio: 2 });
    const volume = q.trade().volumeLeft;
    expect(volume).toBeGreaterThan(100);
    expect(q.tradeQuote('schrott', 'bauteile', 60)).toEqual({ receive: 5, allowed: { ok: true } });
    const s = l.res('schrott');
    const b = l.res('bauteile');
    expect(l.sim.dispatch({ type: 'trade/exchange', give: 'schrott', get: 'bauteile', amount: 60 })).toEqual({ ok: true });
    expect(l.res('schrott')).toBeCloseTo(s - 60);
    expect(l.res('bauteile')).toBeCloseTo(b + 5);
    expect(q.trade().volumeLeft).toBeCloseTo(volume - 60);
    expect(l.eventsOf('trade/done')).toHaveLength(1);
    expect(l.sim.state.stats.trades).toBe(1);
  });

  it('rejections: locked, invalid, cost, limit', () => {
    const l = tradeLab({ features: false });
    const cmd = (give: GoodId, get: GoodId, amount: number) => l.sim.dispatch({ type: 'trade/exchange', give, get, amount });
    expect(cmd('schrott', 'bauteile', 10)).toEqual({ ok: false, reason: 'locked' });
    l.fx({ k: 'unlockFeature', id: 'trade' });
    expect(cmd('schrott', 'schrott', 10)).toEqual({ ok: false, reason: 'invalid' });
    expect(cmd('schrott', 'bauteile', 0)).toEqual({ ok: false, reason: 'invalid' });
    expect(cmd('schrott', 'bauteile', Number.NaN)).toEqual({ ok: false, reason: 'invalid' });
    expect(cmd('schrott', 'wissen' as GoodId, 10)).toEqual({ ok: false, reason: 'invalid' });
    expect(cmd('schrott', 'kernzellen', 10)).toEqual({ ok: false, reason: 'locked' });       // never seen
    const have = l.res('schrott');
    expect(cmd('schrott', 'bauteile', have + 50)).toMatchObject({ ok: false, reason: 'cost', detail: { schrott: 50 } });
    grant(l.sim, { bauteile: 300 });
    const left = l.sim.q.economy.trade().volumeLeft;
    expect(cmd('bauteile', 'schrott', left / 6 + 1)).toEqual({ ok: false, reason: 'limit' });
    expect(cmd('bauteile', 'schrott', left / 6)).toEqual({ ok: true });
    expect(l.sim.q.economy.trade().volumeLeft).toBeCloseTo(0);
    expect(cmd('schrott', 'wasser', 1)).toEqual({ ok: false, reason: 'limit' });
    l.sim.advance(DAY_TICKS);
    expect(l.sim.q.economy.trade().volumeLeft).toBeCloseTo(left);                          // a new game-day
  });

  it('the best single ratio counts and it never falls below the hard floor', () => {
    const l = tradeLab({ mods: [{ stat: 'tradeRatio', op: 'min', value: 1.5 }, { stat: 'tradeRatio', op: 'min', value: 1.6 }] });
    expect(l.sim.q.economy.trade().ratio).toBe(1.5);
    l.setMods([{ stat: 'tradeRatio', op: 'min', value: 1.0 }, { stat: 'tradeRatio', op: 'mul', value: -0.9 }]);
    expect(l.sim.q.economy.trade().ratio).toBe(1.25);
  });

  it('worst case: trading in a circle never returns more than it cost', () => {
    const l = tradeLab({ mods: [{ stat: 'tradeRatio', op: 'min', value: 0.1 }, { stat: 'tradeVolume', op: 'mul', value: 1000 }] });
    grant(l.sim, { wasser: 100, nahrung: 100, legierung: 20, photonik: 5, kernzellen: 1 });
    for (const a of GOODS) {
      for (const b of GOODS) {
        if (a === b) continue;
        const start = l.res(a);
        const amount = Math.min(start, 10);
        if (amount <= 0) continue;
        const beforeB = l.res(b);
        if (!l.sim.dispatch({ type: 'trade/exchange', give: a, get: b, amount }).ok) continue;
        const got = l.res(b) - beforeB + (l.sim.state.offline.ruecklage[b] ?? 0);
        (l.state.offline.ruecklage as Record<string, number>)[b] = 0;
        l.sim.dispatch({ type: 'trade/exchange', give: b, get: a, amount: Math.min(got, l.res(b)) });
        const back = l.res(a) + (l.sim.state.offline.ruecklage[a] ?? 0);
        (l.state.offline.ruecklage as Record<string, number>)[a] = 0;
        expect(back, a + '>' + b).toBeLessThanOrEqual(start - amount + amount / (1.25 * 1.25) + 1e-9);
      }
    }
  });

  it('what a trade buys beyond the cap waits in the Ruecklage', () => {
    const l = tradeLab({ mods: [{ stat: 'tradeVolume', op: 'mul', value: 100 }] });
    grant(l.sim, { bauteile: 240 });
    const cap = l.sim.q.economy.resource('schrott').cap;
    grant(l.sim, { schrott: cap - 10 - l.res('schrott') });
    l.sim.dispatch({ type: 'trade/exchange', give: 'bauteile', get: 'schrott', amount: 20 });   // 60 Schrott
    expect(l.res('schrott')).toBe(cap);
    expect(l.sim.state.offline.ruecklage.schrott).toBeCloseTo(50);
  });

  it('draws the daily offers, never better than the offer floor, the same after a reload', () => {
    const l = tradeLab();
    const offers = l.sim.q.economy.trade().offers;
    expect(offers).toHaveLength(3);
    const se = l.content.balance.se;
    for (const o of offers) {
      const [give, giveN] = Object.entries(o.give)[0] as [GoodId, number];
      const [get, getN] = Object.entries(o.get)[0] as [GoodId, number];
      expect(give).not.toBe(get);
      expect((giveN * se[give]) / (getN * se[get])).toBeGreaterThanOrEqual(1.2 - 1e-9);
      expect(o.taken).toBe(false);
    }
    expect(l.reload().sim.q.economy.trade().offers).toEqual(offers);
    l.sim.advance(DAY_TICKS);
    expect(l.sim.q.economy.trade().offers).toHaveLength(3);
    expect(l.sim.q.economy.trade().offers).not.toEqual(offers);
    const more = tradeLab({ mods: [{ stat: 'tradeOffers', op: 'add', value: 2 }] });
    more.sim.advance(DAY_TICKS);
    expect(more.sim.q.economy.trade().offers).toHaveLength(5);
  });

  it('offer floor is hard even if the balance asks for less', () => {
    const content = lab().content;
    content.balance.trade.offerRatio = 0.5;
    const l = tradeLab({ content });
    const se = content.balance.se;
    for (const o of l.sim.q.economy.trade().offers) {
      const [give, giveN] = Object.entries(o.give)[0] as [GoodId, number];
      const [get, getN] = Object.entries(o.get)[0] as [GoodId, number];
      expect((giveN * se[give]) / (getN * se[get])).toBeGreaterThanOrEqual(1.1 - 1e-9);
    }
  });

  it('trade/offer: success and rejections', () => {
    const l = tradeLab({ features: false });
    expect(l.sim.dispatch({ type: 'trade/offer', index: 0 })).toEqual({ ok: false, reason: 'locked' });
    l.fx({ k: 'unlockFeature', id: 'trade' });
    const offers = l.sim.q.economy.trade().offers;
    expect(offers.length).toBe(3);
    expect(l.sim.dispatch({ type: 'trade/offer', index: 7 })).toEqual({ ok: false, reason: 'not_found' });
    expect(l.sim.dispatch({ type: 'trade/offer', index: 0.5 })).toEqual({ ok: false, reason: 'not_found' });
    const o = offers[0]!;
    const [give, giveN] = Object.entries(o.give)[0] as [GoodId, number];
    const [get, getN] = Object.entries(o.get)[0] as [GoodId, number];
    grant(l.sim, { [give]: -l.res(give) });
    expect(l.sim.dispatch({ type: 'trade/offer', index: 0 })).toMatchObject({ ok: false, reason: 'cost' });
    grant(l.sim, { [give]: giveN + 1 });
    const before = l.res(get) + (l.sim.state.offline.ruecklage[get] ?? 0);
    const volume = l.sim.q.economy.trade().volumeLeft;
    expect(l.sim.dispatch({ type: 'trade/offer', index: 0 })).toEqual({ ok: true });
    expect(l.res(give)).toBeCloseTo(1);
    expect(l.res(get) + (l.sim.state.offline.ruecklage[get] ?? 0)).toBeCloseTo(before + getN);
    expect(l.sim.q.economy.trade().offers[0]!.taken).toBe(true);
    expect(l.sim.q.economy.trade().volumeLeft).toBeCloseTo(volume, 0);   // offers do not use the daily volume
    expect(l.sim.dispatch({ type: 'trade/offer', index: 0 })).toEqual({ ok: false, reason: 'nothing' });
  });
});

describe('edicts', () => {
  it('slots come from the edictSlots stat, at most four', () => {
    const l = lab();
    expect(l.sim.q.economy.edicts()).toEqual({ slots: 0, active: [], available: ['lange_schichten', 'neue_dunkelstunde', 'laternenlauf'], canChange: false });
    l.place('marktplatz', G.x, G.y);
    expect(l.sim.q.economy.edicts()).toMatchObject({ slots: 1, active: [null], canChange: true });
    l.setMods([{ stat: 'edictSlots', op: 'add', value: 9 }]);
    expect(l.sim.q.economy.edicts().slots).toBe(4);
  });

  it('edict/set: success, modifiers, once per game-day and slot; every rejection', () => {
    const l = lab({ features: false, chapter: 0, mods: [{ stat: 'edictSlots', op: 'add', value: 2 }] });
    const set = (slot: number, edict: string | null) => l.sim.dispatch({ type: 'edict/set', slot, edict });
    expect(set(0, 'lange_schichten')).toEqual({ ok: false, reason: 'locked' });
    expect(l.sim.q.economy.edicts().available).toEqual([]);
    l.fx({ k: 'unlockFeature', id: 'edicts' }, { k: 'clock', hold: false });
    expect(set(2, 'lange_schichten')).toEqual({ ok: false, reason: 'invalid' });
    expect(set(-1, 'lange_schichten')).toEqual({ ok: false, reason: 'invalid' });
    expect(set(0, 'nope')).toEqual({ ok: false, reason: 'not_found' });
    expect(set(0, 'neue_dunkelstunde')).toEqual({ ok: false, reason: 'requirements' });   // needs chapter 1
    expect(set(0, null)).toEqual({ ok: false, reason: 'nothing' });
    expect(set(0, 'lange_schichten')).toEqual({ ok: true });
    expect(l.eventsOf('edict/changed')).toEqual([{ type: 'edict/changed', slot: 0 }]);
    expect(l.ctx.stat('output', 1, { category: 'produktion' })).toBeCloseTo(1.1);
    expect(l.ctx.stat('zuversicht', 0)).toBe(-3);
    expect(l.sim.state.stats.edictsSet).toBe(1);
    expect(set(0, null)).toEqual({ ok: false, reason: 'cooldown' });
    expect(set(1, 'lange_schichten')).toEqual({ ok: false, reason: 'busy' });
    expect(set(1, 'laternenlauf')).toEqual({ ok: true });
    expect(l.sim.q.economy.edicts()).toMatchObject({ active: ['lange_schichten', 'laternenlauf'], canChange: false });
    l.sim.advance(DAY_TICKS);
    expect(l.sim.q.economy.edicts().canChange).toBe(true);
    expect(set(0, null)).toEqual({ ok: true });
    expect(l.ctx.stat('output', 1, { category: 'produktion' })).toBe(1);
  });

  it('an edict in a slot that was lost stops counting', () => {
    const l = lab();
    const m = l.place('marktplatz', G.x, G.y);
    l.sim.dispatch({ type: 'edict/set', slot: 0, edict: 'lange_schichten' });
    expect(l.ctx.stat('zuversicht', 0)).toBe(-3);
    l.sim.dispatch({ type: 'build/demolish', id: m });
    expect(l.sim.q.economy.edicts().slots).toBe(0);
    expect(l.ctx.stat('zuversicht', 0)).toBe(0);
    l.place('marktplatz', G.x, G.y);
    expect(l.ctx.stat('zuversicht', 0)).toBe(-3);          // the slot is back, and so is the edict
  });
});
