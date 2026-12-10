import { describe, expect, it } from 'vitest';
import { economySystem } from '../../src/sim/economy';
import { grant, makeTestSim } from '../fixtures';
import { GROUND, lab, town } from './lab';

const G = GROUND;

describe('sim-economy contract', () => {
  it('exports economySystem with id economy and a query factory', () => {
    expect(economySystem.id).toBe('economy');
    expect(typeof economySystem.queries).toBe('function');
  });

  it('runs in the kernel next to the three fakes, deterministically', () => {
    const a = makeTestSim({ real: { economy: economySystem } });
    const b = makeTestSim({ real: { economy: economySystem } });
    a.advance(8);
    b.advance(8);
    expect(a.q.economy).toBeTypeOf('object');
    expect(a.hash()).toBe(b.hash());
  });
});

describe('workforce', () => {
  it('is half the residents, minus expedition crews', () => {
    const l = town(21);
    expect(l.sim.q.economy.workforce()).toMatchObject({ total: 10, employed: 0, needed: 0, helpers: 10 });
    l.crew(3);
    l.seconds(1);
    expect(l.sim.q.economy.workforce().total).toBe(7);
  });

  it('gives every staffed building one worker first, then fills by job class and id', () => {
    const l = town(10);                                   // 5 workers
    const werk = l.place('werkstatt', G.x, G.y);          // produktion, needs 3
    const hydro = l.place('hydrokultur', G.x + 4, G.y);   // versorgung, needs 2
    const kant = l.place('kantine', G.x + 8, G.y);        // versorgung by category, needs 3
    grant(l.sim, { schrott: 100, wasser: 100 });
    const q = l.sim.q.economy;
    // one each (3), then versorgung by id: hydrokultur gets its second, kantine one more
    expect(q.building(hydro)!.workers).toEqual({ have: 2, need: 2 });
    expect(q.building(kant)!.workers).toEqual({ have: 2, need: 3 });
    expect(q.building(werk)!.workers).toEqual({ have: 1, need: 3 });
    expect(q.workforce()).toMatchObject({ total: 5, employed: 5, needed: 8, helpers: 0 });
    expect(q.building(werk)!.status).toBe('unterbesetzt');
    expect(l.sim.derived.econ.building.get(werk)!.workers).toBe(1);
  });

  it('free workers are Helfer and a paused building frees its people', () => {
    const l = town(20);
    const hydro = l.place('hydrokultur', G.x, G.y);
    expect(l.sim.q.economy.workforce().helpers).toBe(8);
    l.sim.dispatch({ type: 'build/pause', id: hydro, paused: true });
    expect(l.sim.q.economy.workforce().helpers).toBe(10);
    expect(l.sim.q.economy.building(hydro)).toMatchObject({ status: 'paused', efficiency: 0 });
  });

  it('workforceImpact previews who loses people to an expedition', () => {
    const l = town(10);
    const werk = l.place('werkstatt', G.x, G.y);
    const hydro = l.place('hydrokultur', G.x + 4, G.y);
    const impact = l.sim.q.economy.workforceImpact(2);
    expect(impact.before).toBe(1);
    expect(impact.after).toBeCloseTo(3 / 5);
    expect(impact.unstaffed).toEqual([{ building: werk, lost: 2 }]);
    expect(l.sim.q.economy.workforceImpact(0).unstaffed).toEqual([]);
    expect(l.sim.q.economy.building(hydro)!.workers.have).toBe(2);
  });

  it('workersNeeded modifiers change the need', () => {
    const l = town(20, { mods: [{ stat: 'workersNeeded', op: 'add', value: 2, building: 'werkstatt' }] });
    const werk = l.place('werkstatt', G.x, G.y);
    expect(l.sim.q.economy.building(werk)!.workers.need).toBe(5);
  });
});

describe('efficiency and production chains', () => {
  it('a staffed, lit kondensator produces water at light x mood', () => {
    const l = town(10);
    const k = l.place('kondensator', G.x, G.y);
    grant(l.sim, { wasser: -l.res('wasser') });
    const before = l.res('wasser');
    l.seconds(60);
    const b = l.sim.q.economy.building(k)!;
    expect(b.status).toBe('ok');
    expect(b.factors.light).toBe(1);
    expect(b.factors.mood).toBeGreaterThan(0.85);
    const made = l.res('wasser') - before + 10 * 0.1;     // residents drank 1.0
    expect(made).toBeGreaterThan(4.9);
    expect(made).toBeLessThan(5.2);
    expect(l.sim.q.economy.producers('wasser')[0]).toMatchObject({ building: k });
  });

  it('light level scales the yield: dark stops, Zwielicht 0.7, Strahlend 1.15, lightPref overrides', () => {
    const l = town(20);
    const k = l.place('kondensator', G.x, G.y);
    const p = l.place('pilzkeller', G.x + 4, G.y);
    const q = l.sim.q.economy;
    l.setLevel(G.x, G.y, 0, 3, 3);
    l.seconds(1);
    expect(q.building(k)).toMatchObject({ status: 'dunkel', efficiency: 0 });
    l.setLevel(G.x, G.y, 1, 3, 3);
    l.seconds(1);
    expect(q.building(k)!.factors.light).toBe(0.7);
    l.setLevel(G.x, G.y, 3, 3, 3);
    l.setLevel(G.x + 4, G.y, 3, 3, 3);
    l.seconds(1);
    expect(q.building(k)!.factors.light).toBe(1.15);
    expect(q.building(p)!.factors.light).toBe(0.7);
  });

  it('radiantBonus is added at Strahlend only', () => {
    const l = town(20, { mods: [{ stat: 'radiantBonus', op: 'add', value: -0.15 }] });
    const k = l.place('kondensator', G.x, G.y);
    l.setLevel(G.x, G.y, 3, 3, 3);
    l.seconds(1);
    expect(l.sim.q.economy.building(k)!.factors.light).toBeCloseTo(1.0);
  });

  it('the energy factor of sim-light scales buildings that draw energy, and only those', () => {
    const l = town(20);
    const k = l.place('kondensator', G.x, G.y);            // energy 1
    const p = l.place('pilzkeller', G.x + 4, G.y);         // energy 0
    l.sim.derived.energy.buildingFactor = 0.5;
    l.seconds(1);
    expect(l.sim.q.economy.building(k)).toMatchObject({ status: 'energie' });
    expect(l.sim.q.economy.building(k)!.factors.energy).toBe(0.5);
    expect(l.sim.q.economy.building(p)!.factors.energy).toBe(1);
  });

  it('a chain is throttled by its inputs and consumes only what it uses', () => {
    const l = town(20);
    const w = l.place('werkstatt', G.x, G.y);              // 6 schrott -> 2 bauteile per minute
    grant(l.sim, { schrott: 3 - l.res('schrott') });
    l.seconds(120);
    const b = l.sim.q.economy.building(w)!;
    expect(b.status).toBe('mangel');
    expect(b.factors.inputs).toBeLessThan(1);
    // 3 Schrott plus the Notgroschen that trickled in, all turned into Bauteile at 3:1 (times mood)
    expect(l.res('bauteile')).toBeGreaterThan(0.9);
    expect(l.res('schrott')).toBeLessThan(0.1);
  });

  it('output above the cap is cut (status voll) and the inputs are not wasted', () => {
    const l = town(20);
    const w = l.place('werkstatt', G.x, G.y);
    const cap = l.sim.q.economy.resource('bauteile').cap;
    expect(cap).toBe(60);
    grant(l.sim, { schrott: 100, bauteile: cap - l.res('bauteile') });
    const schrott = l.res('schrott');
    l.seconds(30);
    expect(l.sim.q.economy.building(w)!.status).toBe('voll');
    expect(l.res('bauteile')).toBeCloseTo(cap, 3);
    expect(l.res('schrott')).toBeCloseTo(schrott, 3);
    expect(l.sim.q.economy.resource('bauteile').prod).toBe(0);
  });

  it('announces a full store once', () => {
    const l = town(20);
    l.place('werkstatt', G.x, G.y);
    grant(l.sim, { schrott: 100, bauteile: 59.9 });
    l.seconds(20);
    expect(l.eventsOf('res/capReached').filter((e) => e.res === 'bauteile')).toHaveLength(1);
  });

  it('an upgrading building works at half speed and mood applies only to staffed buildings', () => {
    const l = town(20);
    const k = l.place('kondensator', G.x, G.y);
    l.seconds(1);
    const full = l.sim.q.economy.building(k)!.efficiency;
    l.ctx.building(k)!.state = 'upgrading';
    l.emit({ type: 'building/upgradeStarted', id: k });
    l.seconds(1);
    expect(l.sim.q.economy.building(k)!.efficiency).toBeCloseTo(full / 2, 2);
  });

  it('queued and constructing buildings have an entry with eff 0', () => {
    const l = town(20);
    const k = l.place('kondensator', G.x, G.y);
    const inst = l.ctx.building(k)!;
    inst.state = 'constructing';
    inst.level = 0;
    l.emit({ type: 'building/placed', id: k });
    l.seconds(1);
    expect(l.sim.derived.econ.building.get(k)).toMatchObject({ eff: 0, status: 'constructing' });
    inst.state = 'queued';
    l.emit({ type: 'building/placed', id: k });
    l.seconds(1);
    expect(l.sim.q.economy.building(k)).toMatchObject({ status: 'queued', efficiency: 0 });
    expect(l.sim.q.economy.building(999)).toBeNull();
  });

  it('output modifiers, base modifiers by phase and Wissen modifiers are applied', () => {
    const l = town(20, { mods: [{ stat: 'output', op: 'mul', value: 0.5, category: 'versorgung' }, { stat: 'wissenOutput', op: 'mul', value: 0.2 }] });
    const k = l.place('kondensator', G.x, G.y);
    const a = l.place('archiv', G.x + 4, G.y);
    l.seconds(1);
    const mood = l.sim.q.economy.building(k)!.factors.mood;
    expect(l.sim.q.economy.building(k)!.factors.bonus).toBeCloseTo(1.5);
    expect(l.sim.q.economy.building(k)!.produces.wasser).toBeCloseTo(5 * 1.5 * mood, 3);
    expect(l.sim.q.economy.building(a)!.produces.wissen).toBeCloseTo(0.8 * 1.2 * mood, 3);
    expect(l.sim.q.economy.wissenRate()).toBeCloseTo(0.8 * 1.2 * mood, 3);
    expect(l.sim.q.economy.wissenSources()[0]).toMatchObject({ key: 'archiv' });
    // balance.baseMods: the kondensator makes 25 % more at night
    l.fx({ k: 'clock', hold: false, jumpTo: 'nacht' });
    l.seconds(1);
    expect(l.sim.clock.phase).toBe('nacht');
    expect(l.sim.q.economy.building(k)!.factors.bonus).toBeCloseTo(1.5 * 1.25);
  });

  it('adjacency and deposit factors', () => {
    const l = town(60);
    const lab1 = l.place('labor', G.x, G.y);
    expect(l.sim.q.economy.building(lab1)!.factors.bonus).toBeCloseTo(1);
    l.place('labor', G.x + 3, G.y);                        // shares an edge
    l.place('archiv', G.x, G.y + 3);                       // shares an edge
    l.place('archiv', G.x + 3, G.y + 3);                   // touches lab1 only at the corner
    expect(l.sim.q.economy.building(lab1)!.factors.bonus).toBeCloseTo(1.2);
    // the Bergungshof takes the richness of the Schrotthalde it touches
    l.sim.derived.world.deposits[0]!.richness = 1.3;
    const hof = l.place('bergungshof', 54, 64);
    expect(l.sim.q.economy.building(hof)!.factors.bonus).toBeCloseTo(1.3);
    const far = l.place('bergungshof', G.x + 20, G.y);
    expect(l.sim.q.economy.building(far)!.factors.bonus).toBeCloseTo(1);
  });

  it('slot buildings are neighbours through the slot grid', () => {
    const content = lab().content;
    content.balance.adjacency.push({ buildings: ['gartendeck'], neighbours: ['wabensegment'], mulPer: 0.15, max: 0.3 });
    const l = town(100, { content });
    l.fx({ k: 'openDistrict', id: 'wabe' });
    const site = (col: number, deck: number) => l.sim.derived.world.sites.find((s) => s.slot?.col === col && s.slot.deck === deck)!.rect;
    const g = l.place('gartendeck', site(1, 0).x, site(1, 0).y);
    l.place('wabensegment', site(0, 0).x, site(0, 0).y);
    l.place('wabensegment', site(1, 1).x, site(1, 1).y);
    l.place('wabensegment', site(3, 2).x, site(3, 2).y);
    expect(l.sim.q.economy.building(g)!.factors.bonus).toBeCloseTo(1.3);
  });
});

describe('generators', () => {
  it('get an entry with eff; roots do not', () => {
    const l = town(10);
    const s = l.place('solarsegel', G.x, G.y);
    l.seconds(1);
    expect(l.sim.derived.econ.building.get(s)).toMatchObject({ eff: 1, status: 'ok', workers: 0 });
    const root = l.sim.state.buildings.list.find((b) => b.type === 'leuchtfeuer')!;
    expect(l.sim.derived.econ.building.has(root.id)).toBe(false);
    l.setLevel(G.x, G.y, 0, 2, 3);
    l.seconds(1);
    expect(l.sim.derived.econ.building.get(s)).toMatchObject({ eff: 0, status: 'dunkel' });
  });

  it('an on-demand generator stands by while the battery is above 30 % and burns no fuel', () => {
    const l = town(10);
    const b = l.place('brennkammer', G.x, G.y);
    grant(l.sim, { schrott: 100 });
    const schrott = l.res('schrott');
    l.seconds(10);
    expect(l.sim.derived.econ.building.get(b)).toMatchObject({ eff: 0, status: 'bereit' });
    expect(l.res('schrott')).toBe(schrott);
    expect(l.sim.q.economy.building(b)!.consumes).toEqual({});
  });

  it('runs and pays fuel when the battery is low; without fuel it reports mangel', () => {
    const l = town(10);
    const b = l.place('brennkammer', G.x, G.y);
    grant(l.sim, { schrott: 100 });
    l.state.light.battery = 100;                          // 10 % of the fake capacity
    const schrott = l.res('schrott');
    l.seconds(60);
    expect(l.sim.derived.econ.building.get(b)).toMatchObject({ eff: 1, status: 'ok', workers: 1 });
    expect(schrott - l.res('schrott')).toBeCloseTo(1.5, 2);
    expect(l.sim.q.economy.resource('schrott').cons).toBeCloseTo(1.5, 3);
    expect(l.sim.q.economy.building(b)!.consumes.schrott).toBeCloseTo(1.5, 3);
    grant(l.sim, { schrott: -l.res('schrott') });
    l.content.balance.softlock.schrottPerMin = 0.3;        // the Notgroschen covers only a fifth of the fuel
    l.seconds(2);
    const e = l.sim.derived.econ.building.get(b)!;
    expect(e.status).toBe('mangel');
    expect(e.eff).toBeCloseTo(0.2, 1);
  });

  it('an unstaffed generator is unterbesetzt', () => {
    const l = town(0);
    const b = l.place('brennkammer', G.x, G.y);
    l.state.light.battery = 0;
    l.seconds(1);
    expect(l.sim.derived.econ.building.get(b)).toMatchObject({ eff: 0, status: 'unterbesetzt' });
  });
});

describe('storage, consumption, soft-lock', () => {
  it('caps come from storage; Wissen and Datenkerne have none; storageCap and funkenCap modifiers apply', () => {
    const l = lab();
    const q = l.sim.q.economy;
    expect(q.resource('schrott').cap).toBe(150);
    expect(q.resource('wissen').cap).toBe(Infinity);
    expect(q.resource('datenkerne').cap).toBe(Infinity);
    expect(q.funken()).toEqual({ value: 0, cap: 40 });
    l.place('depot', G.x, G.y);
    expect(q.resource('schrott').cap).toBe(400);
    l.setMods([{ stat: 'storageCap', op: 'mul', value: 0.1 }, { stat: 'funkenCap', op: 'add', value: 5 }]);
    expect(q.resource('schrott').cap).toBe(440);
    expect(q.funken().cap).toBe(45);
    expect(l.ctx.res.cap('schrott')).toBe(440);
  });

  it('residents eat and drink; the kantine saves food', () => {
    const l = town(40);
    grant(l.sim, { nahrung: 100, wasser: 100 });
    const q = l.sim.q.economy;
    l.seconds(60);
    expect(100 - l.res('nahrung')).toBeCloseTo(40 * 0.15, 2);
    expect(100 - l.res('wasser')).toBeCloseTo(40 * 0.1, 2);
    expect(q.resource('nahrung').cons).toBeCloseTo(6, 3);
    expect(q.resource('nahrung').net).toBeCloseTo(-6, 3);
    expect(q.resource('nahrung').etaSec).toBeGreaterThan(0);
    l.place('kantine', G.x, G.y);                          // capacity 80 covers everyone
    l.seconds(2);
    expect(q.resource('nahrung').cons).toBeCloseTo(6 * 0.8, 1);
  });

  it('consumption modifiers apply per resource', () => {
    const l = town(40, { mods: [{ stat: 'consumption', op: 'mul', value: -0.2, resource: 'wasser' }] });
    grant(l.sim, { wasser: 100 });
    l.seconds(1);
    expect(l.sim.q.economy.resource('wasser').cons).toBeCloseTo(3.2, 3);
    expect(l.sim.q.economy.resource('nahrung').cons).toBeCloseTo(6, 3);
  });

  it('shortage is smoothed, announced, and nobody dies of it', () => {
    const l = town(40);
    grant(l.sim, { wasser: 100 });
    l.seconds(30);
    expect(l.sim.state.pop.shortage.nahrung).toBeGreaterThan(0.3);
    expect(l.sim.state.pop.shortage.wasser).toBe(0);
    expect(l.eventsOf('res/shortage')).toContainEqual({ type: 'res/shortage', res: 'nahrung', active: true });
    expect(l.sim.state.pop.residents).toBe(40);
    grant(l.sim, { nahrung: 100 });
    l.seconds(300);
    expect(l.sim.state.pop.shortage.nahrung).toBeLessThan(0.02);
    expect(l.eventsOf('res/shortage')).toContainEqual({ type: 'res/shortage', res: 'nahrung', active: false });
    expect(l.sim.state.pop.residents).toBe(40);
  });

  it('the Notgroschen trickles Schrott while there is no source, and stops with a working Bergungshof', () => {
    const l = town(10);
    l.seconds(60);
    expect(l.res('schrott')).toBeCloseTo(2, 1);
    expect(l.sim.q.economy.resource('schrott').prod).toBeCloseTo(2, 3);
    const home = l.sim.state.buildings.list.find((b) => b.type === 'unterschlupf')!;
    expect(l.sim.q.economy.producers('schrott')).toEqual([{ building: home.id, rate: 2 }]);
    const hof = l.place('bergungshof', 54, 64);
    l.seconds(2);
    expect(l.sim.q.economy.producers('schrott').map((p) => p.building)).toEqual([hof]);
    grant(l.sim, { schrott: 50 });
    l.sim.dispatch({ type: 'build/demolish', id: hof });
    l.seconds(2);
    expect(l.sim.q.economy.resource('schrott').prod).toBe(0);   // above the threshold
  });

  it('rates include the megaproject standing order of sim-city', () => {
    const l = town(0);
    l.sim.derived.city.flows = { schrott: 4 };
    grant(l.sim, { schrott: 100 });
    l.seconds(1);
    expect(l.sim.q.economy.resource('schrott').cons).toBe(4);
    expect(l.sim.q.economy.resource('schrott').etaSec).toBeCloseTo(100 / 4 * 60, 0);
  });

  it('eta to full for a rising stock', () => {
    const l = town(10);
    l.place('kondensator', G.x, G.y);
    grant(l.sim, { wasser: 10 });
    l.seconds(1);
    const r = l.sim.q.economy.resource('wasser');
    expect(r.net).toBeGreaterThan(0);
    expect(r.etaSec).toBeCloseTo(((r.cap - r.amount) / r.net) * 60, 3);
  });
});
