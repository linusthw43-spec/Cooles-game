import { describe, expect, it } from 'vitest';
import { grant } from '../fixtures';
import { GROUND, lab, town } from './lab';

const G = GROUND;

describe('research queue', () => {
  it('enqueue: success, and every rejection', () => {
    const l = lab({ features: false });
    const can = (id: string) => l.sim.can({ type: 'research/enqueue', id });
    expect(can('ha1')).toEqual({ ok: false, reason: 'locked' });          // feature
    l.fx({ k: 'unlockFeature', id: 'research' });
    expect(can('nope')).toEqual({ ok: false, reason: 'not_found' });
    expect(can('li2')).toEqual({ ok: false, reason: 'locked' });          // blueprint missing: "???"
    expect(can('ha2')).toEqual({ ok: false, reason: 'requirements' });    // needs ha1
    expect(can('er1')).toEqual({ ok: false, reason: 'requirements' });    // gate: one Splitter
    expect(l.sim.dispatch({ type: 'research/enqueue', id: 'ha1' })).toEqual({ ok: true });
    expect(can('ha1')).toEqual({ ok: false, reason: 'busy' });
    expect(can('ha2')).toEqual({ ok: false, reason: 'cost', detail: { datenkerne: 3 } });
    grant(l.sim, { datenkerne: 3 });
    expect(can('ha2').ok).toBe(true);                                     // its prerequisite is queued ahead
    l.content.balance.research.queue = 2;
    l.sim.dispatch({ type: 'research/enqueue', id: 'li1' });
    expect(can('ex1')).toEqual({ ok: false, reason: 'queue_full' });
    grant(l.sim, { wissen: 100 });
    l.seconds(1);
    expect(l.sim.state.research.done).toEqual(['ha1', 'li1']);
    expect(can('ha1')).toEqual({ ok: false, reason: 'invalid' });         // done
  });

  it('the head absorbs Wissen as it comes; completion applies effects and modifiers and pays Funken', () => {
    const l = lab();
    const q = l.sim.q.economy;
    expect(q.research('le2')).toMatchObject({ state: 'available', cost: 60, progress: 0, level: 0, missing: [], needsBlueprint: false, etaSec: null });
    l.sim.dispatch({ type: 'research/enqueue', id: 'le2' });
    grant(l.sim, { wissen: 25 });
    l.seconds(1);
    expect(l.eventsOf('research/started')).toEqual([{ type: 'research/started', id: 'le2' }]);
    expect(q.research('le2')).toMatchObject({ state: 'active', progress: 25 });
    expect(l.res('wissen')).toBe(0);
    grant(l.sim, { wissen: 100 });
    l.seconds(1);
    expect(q.research('le2')).toMatchObject({ state: 'done', level: 1 });
    expect(l.res('wissen')).toBe(65);                                     // nothing is lost
    expect(l.sim.state.unlocks.buildings).toContain('wohnmodul');
    expect(l.ctx.stat('housingCapacity', 100)).toBeCloseTo(105);
    expect(l.sim.q.economy.housing().capacity).toBe(6);                   // floor(6 x 1.05)
    expect(l.eventsOf('research/completed')).toHaveLength(1);
    expect(l.funken()).toBe(4);
    expect(l.sim.state.stats.researchDone).toBe(1);
  });

  it('Wissen keeps piling up while the queue is empty, and a suggestion is offered', () => {
    const l = town(10);
    l.place('archiv', G.x, G.y);
    l.seconds(60);
    expect(l.res('wissen')).toBeGreaterThan(0.7);
    expect(l.sim.q.economy.researchQueue()).toEqual({ queue: [], max: 5, suggestion: 'ha1' });
    l.sim.dispatch({ type: 'research/enqueue', id: 'li1' });
    expect(l.sim.q.economy.researchQueue().suggestion).toBeNull();
    const eta = l.sim.q.economy.research('li1').etaSec!;
    expect(eta).toBeGreaterThan(0);
    l.sim.dispatch({ type: 'research/enqueue', id: 'ha1' });
    expect(l.sim.q.economy.research('ha1').etaSec!).toBeGreaterThan(eta);
    expect(l.sim.q.economy.research('ha1').state).toBe('queued');
  });

  it('researchQueue modifier lengthens the queue', () => {
    const l = lab({ mods: [{ stat: 'researchQueue', op: 'add', value: 3 }] });
    expect(l.sim.q.economy.researchQueue().max).toBe(8);
  });

  it('dequeue: success, rejection, refund of the paid head, and dependants leave with it', () => {
    const l = lab();
    expect(l.sim.dispatch({ type: 'research/dequeue', id: 'ha1' })).toEqual({ ok: false, reason: 'not_found' });
    grant(l.sim, { datenkerne: 5, wissen: 20 });
    l.sim.dispatch({ type: 'research/enqueue', id: 'en1' });              // 50 Wissen, 2 Datenkerne
    l.sim.dispatch({ type: 'research/enqueue', id: 'ha1' });
    l.sim.dispatch({ type: 'research/enqueue', id: 'ha2' });
    l.seconds(1);
    expect(l.res('datenkerne')).toBe(3);
    expect(l.sim.state.research).toMatchObject({ paid: 'en1', progress: 20 });
    expect(l.sim.dispatch({ type: 'research/dequeue', id: 'en1' })).toEqual({ ok: true });
    expect(l.res('datenkerne')).toBe(5);
    expect(l.res('wissen')).toBe(20);
    expect(l.sim.state.research).toMatchObject({ paid: null, progress: 0, queue: ['ha1', 'ha2'] });
    l.sim.dispatch({ type: 'research/dequeue', id: 'ha1' });
    expect(l.sim.state.research.queue).toEqual([]);                       // ha2 needed ha1
  });

  it('hidden nodes appear once their blueprint is found', () => {
    const l = lab();
    grant(l.sim, { wissen: 40 });
    l.sim.dispatch({ type: 'research/enqueue', id: 'li1' });
    l.seconds(1);
    expect(l.sim.q.economy.research('li2')).toMatchObject({ state: 'hidden', needsBlueprint: true });
    l.fx({ k: 'blueprint', id: 'bp_relais' });
    expect(l.sim.q.economy.research('li2')).toMatchObject({ state: 'available', needsBlueprint: false });
    expect(l.sim.q.economy.research('ha2')).toMatchObject({ state: 'locked', missing: ['ha1'] });
    expect(l.sim.q.economy.research('nope').state).toBe('hidden');
  });

  it('repeatable nodes grow in cost, need a Datenkern every other level and stack their modifier', () => {
    const l = lab({ chapter: 7 });
    const q = l.sim.q.economy;
    grant(l.sim, { wissen: 5000, datenkerne: 20 });
    expect(q.research('vf_ertrag')).toMatchObject({ state: 'available', cost: 400, level: 0 });
    l.sim.dispatch({ type: 'research/enqueue', id: 'vf_ertrag' });
    l.seconds(1);
    expect(q.research('vf_ertrag')).toMatchObject({ state: 'available', cost: 600, level: 1 });
    expect(l.res('datenkerne')).toBe(20);
    l.sim.dispatch({ type: 'research/enqueue', id: 'vf_ertrag' });
    l.seconds(1);
    expect(l.res('datenkerne')).toBe(19);                                 // level 2 costs one
    expect(q.research('vf_ertrag')).toMatchObject({ cost: 900, level: 2 });
    expect(l.ctx.stat('output', 1)).toBeCloseTo(1.04);
    expect(l.sim.state.research.done).toEqual([]);
  });
});

describe('Datenkern reserve', () => {
  it('reports have, reserved and free', () => {
    const l = lab({ chapter: 2 });
    grant(l.sim, { datenkerne: 4 });
    expect(l.sim.q.economy.datenkerne()).toEqual({ have: 4, reserved: 3, free: 1 });   // ha2 is a story node of tier 2
    const early = lab({ chapter: 1 });
    grant(early.sim, { datenkerne: 4 });
    expect(early.sim.q.economy.datenkerne()).toEqual({ have: 4, reserved: 0, free: 4 });
  });

  it('a voluntary node is rejected with `reserved` while it would eat into the story Datenkerne', () => {
    const l = lab({ chapter: 2 });
    grant(l.sim, { datenkerne: 4, wissen: 1000 });
    expect(l.sim.dispatch({ type: 'research/enqueue', id: 'en1' })).toEqual({ ok: false, reason: 'reserved', detail: 'need:3;have:4' });
    grant(l.sim, { datenkerne: 1 });
    expect(l.sim.dispatch({ type: 'research/enqueue', id: 'en1' })).toEqual({ ok: true });
    expect(l.sim.q.economy.datenkerne().free).toBe(0);
  });

  it('story research cannot be stranded by spending Datenkerne elsewhere', () => {
    const l = lab({ chapter: 2 });
    grant(l.sim, { datenkerne: 3, wissen: 5000 });
    // every node that costs Datenkerne and is not the story node is refused ...
    for (const def of l.content.research) {
      if (!def.datenkerne || def.id === 'ha2') continue;
      const r = l.sim.dispatch({ type: 'research/enqueue', id: def.id });
      expect(r.ok, def.id).toBe(false);
    }
    // ... repeatable levels included
    l.state.research.refine.vf_ertrag = 1;                               // the next level costs a Datenkern
    expect(l.sim.dispatch({ type: 'research/enqueue', id: 'vf_ertrag' })).toMatchObject({ ok: false, reason: 'reserved' });
    // the story path itself goes through
    l.sim.dispatch({ type: 'research/enqueue', id: 'ha1' });
    expect(l.sim.dispatch({ type: 'research/enqueue', id: 'ha2' })).toEqual({ ok: true });
    l.seconds(2);
    expect(l.sim.state.research.done).toEqual(['ha1', 'ha2']);
    expect(l.res('datenkerne')).toBe(0);
    expect(l.sim.state.unlocks.maxLevel).toBe(2);
  });

  it('a later story node cannot take the Datenkerne of the current chapter either', () => {
    const l = lab({ chapter: 2 });
    grant(l.sim, { datenkerne: 6, wissen: 5000 });
    l.sim.dispatch({ type: 'research/enqueue', id: 'ha1' });
    l.sim.dispatch({ type: 'research/enqueue', id: 'ha2' });
    // ha7 (tier 4, 4 Datenkerne) is a story node of a later chapter: 6 - 4 < 3
    expect(l.sim.dispatch({ type: 'research/enqueue', id: 'ha7' })).toMatchObject({ ok: false, reason: 'reserved' });
    grant(l.sim, { datenkerne: 1 });
    expect(l.sim.dispatch({ type: 'research/enqueue', id: 'ha7' })).toEqual({ ok: true });
    l.seconds(3);
    expect(l.sim.state.research.done).toEqual(['ha1', 'ha2', 'ha7']);
  });

  it('a queued node that became unaffordable waits at the head without spending the reserve', () => {
    const l = lab({ chapter: 1 });
    grant(l.sim, { datenkerne: 2, wissen: 500 });
    l.sim.dispatch({ type: 'research/enqueue', id: 'ha1' });
    l.sim.dispatch({ type: 'research/enqueue', id: 'en1' });              // fine in chapter 1
    l.state.story.chapter = 2;                                           // the chapter turns before en1 is paid: ha2 is reserved now
    l.seconds(2);
    expect(l.sim.state.research.done).toEqual(['ha1']);
    expect(l.sim.state.research).toMatchObject({ queue: ['en1'], paid: null });
    expect(l.res('datenkerne')).toBe(2);
    expect(l.sim.q.economy.research('en1')).toMatchObject({ state: 'active', progress: 0 });
    grant(l.sim, { datenkerne: 3 });
    l.seconds(1);
    expect(l.sim.state.research.done).toEqual(['ha1', 'en1']);
    expect(l.res('datenkerne')).toBe(3);                                 // exactly the story share is left
  });
});

describe('Datenkern reserve: regressions', () => {
  it('a story node queued behind a voluntary node that waits for the reserve goes first instead of being stuck', () => {
    const l = lab({ chapter: 1 });
    grant(l.sim, { datenkerne: 3, wissen: 5000 });
    l.sim.dispatch({ type: 'research/enqueue', id: 'ha1' });
    l.seconds(1);
    expect(l.sim.state.research.done).toContain('ha1');
    grant(l.sim, { wissen: -l.res('wissen') });
    expect(l.sim.dispatch({ type: 'research/enqueue', id: 'en1' })).toEqual({ ok: true });   // fine in chapter 1
    l.state.story.chapter = 2;                                           // ha2 is reserved now: en1 may not pay
    expect(l.sim.dispatch({ type: 'research/enqueue', id: 'ha2' })).toEqual({ ok: true });
    grant(l.sim, { wissen: 5000 });
    l.seconds(2);
    expect(l.sim.state.research.done).toContain('ha2');                 // the story node was not locked behind en1
    expect(l.sim.state.research.queue).toEqual(['en1']);
    expect(l.res('datenkerne')).toBe(0);
  });
});

describe('Geistesblitz', () => {
  it('pays Funken and grants three minutes of Wissen, at least 10 x chapter', () => {
    const l = town(40, { chapter: 2 });
    expect(l.sim.dispatch({ type: 'funken/geistesblitz' })).toEqual({ ok: false, reason: 'funken' });
    grant(l.sim, { funken: 20 });
    expect(l.sim.q.economy.geistesblitz()).toEqual({ wissen: 20, cost: 8, allowed: { ok: true } });
    expect(l.sim.dispatch({ type: 'funken/geistesblitz' })).toEqual({ ok: true });
    expect(l.res('wissen')).toBe(20);
    expect(l.funken()).toBe(12);
    expect(l.eventsOf('funken/spent')).toEqual([{ type: 'funken/spent', n: 8, on: 'geistesblitz' }]);
    l.place('labor', G.x, G.y);
    l.place('labor', G.x + 3, G.y);
    l.seconds(1);
    const rate = l.sim.q.economy.wissenRate();
    expect(rate).toBeGreaterThan(7);
    expect(l.sim.q.economy.geistesblitz().wissen).toBeCloseTo(3 * rate);
  });

  it('is locked without the features and gives nothing in the prologue', () => {
    const l = lab({ features: false, chapter: 0 });
    grant(l.sim, { funken: 20 });
    expect(l.sim.dispatch({ type: 'funken/geistesblitz' })).toEqual({ ok: false, reason: 'locked' });
    l.fx({ k: 'unlockFeature', id: 'funken' }, { k: 'unlockFeature', id: 'research' });
    expect(l.sim.dispatch({ type: 'funken/geistesblitz' })).toEqual({ ok: false, reason: 'nothing' });
  });
});
