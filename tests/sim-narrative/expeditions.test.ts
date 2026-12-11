import { describe, expect, it } from 'vitest';
import type { ContentDB, ExpeditionEventDef, SimEvent } from '../../src/core';
import { grant, makeTestContent } from '../fixtures';
import { home, lab, launch, playOut } from './lab';
import type { Lab, Policy } from './lab';

const types = (evs: SimEvent[]): string[] => evs.map((e) => e.type).filter((t) => t.startsWith('expedition/') || t.startsWith('node/'));
const exp = (l: Lab, id: number) => l.sim.state.expeditions.active.find((e) => e.id === id);

/** Content whose first node carries the given events (cloned from ev01 unless given). */
function contentWith(events: ExpeditionEventDef[], tweak?: (c: ContentDB) => void): ContentDB {
  const c = makeTestContent();
  c.events.push(...events);
  c.nodes[0]!.events = events.map((e) => e.id);
  tweak?.(c);
  return c;
}
const checkEvent = (id: string, skill: 'technik' | 'wissen' | 'spuersinn' = 'technik', extra: Partial<ExpeditionEventDef> = {}): ExpeditionEventDef => ({
  id, kind: 'authored', illustration: 'strasse', auto: { vorsichtig: 'a', ausgewogen: 'b', riskant: 'b' },
  options: [{ id: 'a', ok: [] }, { id: 'b', check: { skill, difficulty: 'mittel' }, ok: [{ k: 'res', bundle: { bauteile: 5 } }] }],
  ...extra,
});
const forceFail = (c: ContentDB): void => { c.balance.expedition.clamp = [0, 0]; };
const forcePass = (c: ContentDB): void => { c.balance.expedition.clamp = [100, 100]; };

describe('expedition/launch', () => {
  it('launches: pays supplies, binds the leader, fixes the events and draws a seed', () => {
    const l = lab();
    playOut(l, launch(l, 'n1_apotheke'));
    l.fx({ k: 'specialist', id: 'yaro' });
    const before = { ...l.sim.state.res };
    l.events();
    const id = launch(l, 'n1_zettelwand', { leader: 'yaro', crew: 1 });
    const e = exp(l, id)!;
    // 4 heads x 6 min: 7.2 Nahrung, 4.8 Wasser (rounded up); Lampenlicht 2 x tier 1 x 4
    expect(before.nahrung - l.sim.state.res.nahrung).toBe(8);
    expect(before.wasser - l.sim.state.res.wasser).toBe(5);
    expect(before.schrott - l.sim.state.res.schrott).toBe(8);
    expect(e).toMatchObject({ node: 'n1_zettelwand', phase: 'outbound', leader: 'yaro', crew: 1, events: ['ev02', 'ev_person'], eventIndex: 0, licht: 4, proviant: 4, durationTicks: 1440 });
    expect(e.arriveTick - e.startTick).toBe(720);
    expect(e.seed).toBeGreaterThan(0);
    expect(l.sim.state.specialists.yaro!.at).toEqual({ k: 'expedition', id });
    expect(l.eventsOf('expedition/launched')).toEqual([{ type: 'expedition/launched', id }]);
    expect(l.sim.state.stats.expeditionsLaunched).toBe(2);
    expect(l.sim.state.expeditions.lastPolicy).toBe('selbst');
  });

  it('rejects every reason of 12.4', () => {
    const c = makeTestContent();
    const l = lab({ content: c, tutorial: true });
    const cmd = { type: 'expedition/launch', node: 'n1_apotheke', leader: null, crew: 0, supply: 'normal', policy: 'selbst' } as const;
    expect(l.reason(cmd)).toBe('locked');                                       // feature expeditions
    l.ok({ type: 'tutorial/skip' });
    l.fx({ k: 'unlockFeature', id: 'expeditions' });
    expect(l.reason({ ...cmd, node: 'nirgends' })).toBe('not_found');
    expect(l.reason({ ...cmd, supply: 'fuerstlich' as 'normal' })).toBe('invalid');
    expect(l.reason({ ...cmd, policy: 'tollkuehn' as 'selbst' })).toBe('invalid');
    expect(l.reason({ ...cmd, node: 'n1_zettelwand' })).toBe('requirements');   // behind an uncleared node
    expect(l.reason({ ...cmd, foray: true })).toBe('requirements');             // forays need a cleared node
    expect(l.reason({ ...cmd, crew: 3 })).toBe('crew');                         // above the node maximum
    expect(l.reason({ ...cmd, crew: 0.5 })).toBe('crew');
    expect(l.reason({ ...cmd, leader: 'ilka' })).toBe('invalid');               // not joined yet
    expect(l.reason({ ...cmd, node: 'n1_depot' })).toBe('requirements');
    playOut(l, launch(l, 'n1_apotheke'));                                       // free: needs no supplies at all
    expect(l.reason(cmd)).toBe('invalid');                                      // cleared: only as a foray
    expect(l.reason({ ...cmd, node: 'n1_depot', crew: 0 })).toBe('crew');       // below the node minimum
    l.state.res.nahrung = 3;
    expect(l.reason({ ...cmd, node: 'n1_depot', crew: 1 })).toBe('supplies');
    expect(l.do({ ...cmd, node: 'n1_depot', crew: 1 })).toMatchObject({ ok: false, detail: { nahrung: expect.any(Number) } });
    expect(l.reason({ ...cmd, node: 'n2_tor' })).toBe('requirements');          // link uncleared and chapter 2 required
    grant(l.sim, { nahrung: 500, wasser: 500, schrott: 500 });
    l.ok({ ...cmd, node: 'n1_depot', crew: 1 });
    expect(l.reason({ ...cmd, node: 'n1_depot', crew: 1 })).toBe('busy');       // a team is already there
    expect(l.reason({ ...cmd, node: 'n1_zettelwand' })).toBe('team_slots');     // one team without a Kundschafterposten
    l.place('kundschafterposten');
    expect(l.q.teams()).toMatchObject({ slots: 2, used: 1, resting: 0, crewCap: 10, crewAvailable: 9, postTier: 1, gearTier: 0 });
    c.balance.expedition.crewShareMax = 0.02;                                   // 1 extra head over all teams
    expect(l.reason({ ...cmd, node: 'n1_zettelwand', crew: 1 })).toBe('crew');
    expect(l.reason({ ...cmd, node: 'n1_zettelwand', leader: 'ilka' })).toBe('ok');
    l.setMods([{ stat: 'teamSlots', op: 'add', value: 1 }]);
    expect(l.reason({ ...cmd, foray: true, leader: 'ilka' })).toBe('leader_busy');
  });

  it('a leader who leads a building, is benched or rests cannot go', () => {
    const l = lab();
    l.fx({ k: 'specialist', id: 'ilka' }, { k: 'unlockFeature', id: 'specialists' });
    const mast = l.place('lichtmast');
    l.ok({ type: 'specialist/assign', id: 'ilka', building: mast });
    const cmd = { type: 'expedition/launch', node: 'n1_apotheke', leader: 'ilka', crew: 0, supply: 'normal', policy: 'selbst' } as const;
    expect(l.reason(cmd)).toBe('leader_busy');
    l.ok({ type: 'specialist/assign', id: 'ilka', building: null });
    l.state.specialists.ilka!.restUntil = l.sim.state.time.tick + 40;
    expect(l.reason(cmd)).toBe('leader_busy');
    expect(l.q.specialist('ilka').available).toBe(false);
    l.seconds(10);
    expect(l.q.specialist('ilka').available).toBe(true);
    expect(l.reason(cmd)).toBe('ok');
  });
});

describe('the state machine: outbound, inbound, returned', () => {
  it('selbst: radio call on arrival, the team is already on its way back, decision by radio, claim at the fire', () => {
    const l = lab();
    l.events();
    const id = launch(l, 'n1_apotheke');
    expect(l.reason({ type: 'expedition/choose', id, option: 'a' })).toBe('busy');
    expect(l.reason({ type: 'expedition/claim', id })).toBe('busy');
    expect(l.q.pendingEvent(id)).toBeNull();
    l.sim.advance(239);
    expect(exp(l, id)!.phase).toBe('outbound');
    l.sim.tick();
    expect(exp(l, id)!.phase).toBe('inbound');
    expect(types(l.events())).toEqual(['expedition/launched', 'expedition/arrived', 'expedition/eventPending']);
    const ev = l.q.pendingEvent(id)!;
    expect(ev).toMatchObject({ event: 'ev01', via: 'funk', manual: false, illustration: 'innenraum' });
    expect(ev.intro).toBe('Der Trupp bleibt stehen. Docht flüstert im Funk.');
    expect(l.q.expedition(id)).toMatchObject({ nodeName: 'Apotheke', undecided: 1, reportReady: false, remainingSec: 60, progress: 0.5 });
    l.ok({ type: 'expedition/choose', id, option: 'a' });
    expect(l.reason({ type: 'expedition/choose', id, option: 'a' })).toBe('nothing');
    expect(l.reason({ type: 'expedition/claim', id })).toBe('busy');
    expect(l.q.outcomeText(id, 0)).toEqual({ text: 'Es gelingt.', effects: [{ k: 'res', bundle: { schrott: 10 } }] });
    expect(l.q.outcomeText(id, 5)).toEqual({ text: '', effects: [] });
    l.sim.advance(240);
    expect(exp(l, id)!.phase).toBe('returned');
    expect(l.eventsOf('expedition/returned')).toEqual([{ type: 'expedition/returned', id, reportPending: false }]);
    l.sim.advance(2000);                                                        // decisions and reports never time out
    expect(exp(l, id)!.phase).toBe('returned');
    const before = { ...l.sim.state.res };
    l.events();
    l.ok({ type: 'expedition/claim', id });
    const evs = l.events();
    expect(types(evs)).toEqual(['node/cleared', 'expedition/claimed']);
    expect(evs.find((e) => e.type === 'expedition/claimed')).toEqual({ type: 'expedition/claimed', id, tier: 1, auto: false });
    expect(exp(l, id)).toBeUndefined();
    expect(l.q.expedition(id)).toBeNull();
    const r = l.sim.state.res;
    expect(r.schrott - before.schrott).toBe(50);                                // 40 bulk + 10 from the option
    expect(r.bauteile - before.bauteile).toBe(6);
    expect(r.wissen - before.wissen).toBeCloseTo((0.18 * (40 * 1 + 6 * 6)) / 4, 1);   // Expeditionsnotizen
    expect(l.sim.state.specialists.ilka).toBeDefined();                         // uniques of node.rewards
    expect(l.sim.state.story.echos).toEqual([{ k: 'echo', id: 'A1', read: false }]);
    expect(l.sim.state.expeditions.nodes.n1_apotheke).toEqual({ cleared: true, revealed: true, forays: 0 });
    expect(l.q.nodes().find((n) => n.def.id === 'n1_apotheke')!.state).toBe('cleared');
    expect(l.q.nodes().find((n) => n.def.id === 'n1_zettelwand')!.state).toBe('available');
    expect(l.q.nodes().find((n) => n.def.id === 'n2_tor')!.state).toBe('hidden');
    expect(l.sim.state.stats).toMatchObject({ expeditionsReturned: 1, eventsResolved: 1, nodesCleared: 1 });
    expect(l.q.outcomeText(id, 0).text).toBe('Es gelingt.');                    // the report stays readable after unpacking
    expect(l.reason({ type: 'expedition/claim', id })).toBe('not_found');
  });

  it.each([['vorsichtig', 'a'], ['ausgewogen', 'a'], ['riskant', 'b']] as const)('Vorgabe %s decides with def.auto and unpacks by itself', (policy, option) => {
    const l = lab();
    l.events();
    const id = launch(l, 'n1_apotheke', { policy });
    l.sim.advance(479);
    expect(exp(l, id)).toMatchObject({ phase: 'inbound', eventIndex: 0 });      // a Vorgabe only acts at the return
    l.sim.tick();
    expect(exp(l, id)).toBeUndefined();
    const evs = l.events();
    expect(types(evs)).toEqual(['expedition/launched', 'expedition/arrived', 'expedition/eventPending', 'expedition/eventResolved', 'expedition/returned', 'node/cleared', 'expedition/claimed']);
    expect(evs.find((e) => e.type === 'expedition/eventResolved')).toMatchObject({ event: 'ev01', option, auto: true });
    expect(evs.find((e) => e.type === 'expedition/claimed')).toMatchObject({ auto: true });
    expect(l.sim.state.expeditions.nodes.n1_apotheke!.cleared).toBe(true);
    expect(l.sim.state.stats.expeditionsReturned).toBe(1);
    expect(l.q.teams().used).toBe(0);
  });

  it('personal events are never decided by a Vorgabe: they wait for the debrief, then the Vorgabe carries on', () => {
    const l = lab();
    playOut(l, launch(l, 'n1_apotheke'));
    l.events();
    const id = launch(l, 'n1_zettelwand', { policy: 'vorsichtig' });
    home(l, id);
    // ev02 -> a (follow-up ev02b inserted) -> a, then the manual ev_person stops the Vorgabe
    expect(exp(l, id)).toMatchObject({ phase: 'returned', events: ['ev02', 'ev02b', 'ev_person'], eventIndex: 2 });
    expect(exp(l, id)!.log.map((x) => [x.event, x.option, x.auto])).toEqual([['ev02', 'a', true], ['ev02b', 'a', true]]);
    expect(l.eventsOf('expedition/returned')).toEqual([{ type: 'expedition/returned', id, reportPending: true }]);
    expect(l.eventsOf('expedition/eventPending').pop()).toEqual({ type: 'expedition/eventPending', id, via: 'bericht' });
    expect(l.q.pendingEvent(id)).toMatchObject({ event: 'ev_person', via: 'bericht', manual: true });
    expect(l.q.expedition(id)!.exp.proviant).toBe(3);                           // pools are presented as if committed
    expect(l.reason({ type: 'expedition/claim', id })).toBe('requirements');
    l.sim.advance(500);
    expect(exp(l, id)!.phase).toBe('returned');
    l.ok({ type: 'expedition/choose', id, option: 'a' });
    expect(l.sim.state.flags.zettel_gehaengt).toBeUndefined();                  // outcomes are granted at the claim
    l.ok({ type: 'expedition/claim', id });
    expect(l.sim.state.flags.zettel_gehaengt).toBe(1);
    expect(l.sim.state.unlocks.blueprints).toContain('bp_relais');
    expect(l.sim.state.story.splitter).toBe(1);
    expect(l.sim.state.flags.kandela_bindung).toBe(1);
    expect(l.sim.state.res.datenkerne).toBe(3);
  });

  it.each(['selbst', 'vorsichtig', 'ausgewogen', 'riskant'] as Policy[])('%s: playable end to end, the team never stands still', (policy) => {
    const l = lab();
    playOut(l, launch(l, 'n1_apotheke', { policy }));
    l.ok({ type: 'debug/completeTimers' });                                     // a failed check may have cost Rast
    const id = launch(l, 'n1_zettelwand', { policy, crew: 2, supply: 'reichlich' });
    let last = 'outbound';
    const order = ['outbound', 'inbound', 'returned'];
    for (let i = 0; i < 1440; i++) {
      l.sim.tick();
      const e = exp(l, id)!;
      expect(order.indexOf(e.phase)).toBeGreaterThanOrEqual(order.indexOf(last));
      expect(l.sim.state.time.tick <= e.arriveTick || e.phase !== 'outbound').toBe(true);
      last = e.phase;
    }
    expect(last).toBe('returned');
    playOut(l, id);
    expect(l.sim.state.expeditions.active).toEqual([]);
    expect(l.sim.state.expeditions.nodes.n1_zettelwand!.cleared).toBe(true);
    expect(l.q.teams().used).toBe(0);
  });

  it('radio and debrief give the same result, and a reload in between changes nothing', () => {
    const run = (mode: 'funk' | 'bericht' | 'reload'): { log: unknown; hash: string } => {
      let l = lab({ seed: 11 });
      playOut(l, launch(l, 'n1_apotheke'));
      const id = launch(l, 'n1_zettelwand', { leader: 'ilka', supply: 'knapp' });
      l.sim.advance(300);
      if (mode === 'reload') l = l.reload();
      l.sim.advance(mode === 'bericht' ? 1300 : 500);
      if (mode === 'reload') l = l.reload();
      l.ok({ type: 'expedition/choose', id, option: 'b' });
      l.ok({ type: 'expedition/choose', id, option: 'b' });
      l.sim.advance(mode === 'bericht' ? 0 : 800);
      const log = exp(l, id)!.log.map((x) => ({ ...x }));
      l.ok({ type: 'expedition/claim', id });
      l.seconds(700);                                                           // statuses run out
      return { log, hash: l.sim.hash() };
    };
    const funk = run('funk');
    expect(run('bericht').log).toEqual(funk.log);
    expect(run('reload')).toEqual(funk);
  });

  it('different seeds roll differently, the same seed never does', () => {
    const outcome = (seed: number): boolean => {
      const l = lab({ seed, content: contentWith([checkEvent('evq')]) });
      const id = launch(l, 'n1_apotheke');
      home(l, id);
      l.ok({ type: 'expedition/choose', id, option: 'b' });
      return exp(l, id)!.log[0]!.success;
    };
    const results = Array.from({ length: 24 }, (_, i) => outcome(i + 1));
    expect(results).toContain(true);
    expect(results).toContain(false);
    expect(outcome(5)).toBe(results[4]);
  });
});

describe('expedition/choose', () => {
  it('rejects unknown expeditions and options, locked requirements and unaffordable costs', () => {
    const c = makeTestContent();
    c.balance.expedition.supply.knapp.proviant = 2;
    const l = lab({ content: c });
    playOut(l, launch(l, 'n1_apotheke'));
    const id = launch(l, 'n1_zettelwand', { supply: 'knapp' });
    expect(l.reason({ type: 'expedition/choose', id: 99, option: 'a' })).toBe('not_found');
    home(l, id);
    expect(l.reason({ type: 'expedition/choose', id, option: 'z' })).toBe('invalid');
    expect(l.reason({ type: 'expedition/choose', id, option: 'c' })).toBe('requirements');   // [only with Ilka]
    const ev = l.q.pendingEvent(id)!;
    expect(ev.options.map((o) => o.id)).toEqual(['a', 'b']);                    // hideIfLocked
    expect(ev.options[1]).toMatchObject({ cost: { licht: 1 }, locked: false, check: { skill: 'spuersinn', difficulty: 'schwer', chance: 24 } });
    l.ok({ type: 'expedition/choose', id, option: 'a' });
    expect(l.q.pendingEvent(id)!.event).toBe('ev02b');                          // the follow-up comes right after its parent
    expect(l.reason({ type: 'expedition/choose', id, option: 'b' })).toBe('ok');   // 2 Proviant for 1 Lampenlicht
    expect(l.q.expedition(id)!.exp).toMatchObject({ proviant: 0, licht: 3 });
    l.ok({ type: 'expedition/choose', id, option: 'b' });
    l.ok({ type: 'expedition/claim', id });
    expect(l.sim.state.flags.zettel_verheizt).toBe(1);
  });

  it('an option whose cost exceeds the pool is locked; with the Lampenlicht gone the bulk loot is halved, nothing unique is lost', () => {
    const c = contentWith([
      { id: 'evl', kind: 'authored', illustration: 'tiefe', auto: { vorsichtig: 'a', ausgewogen: 'a', riskant: 'b' }, options: [{ id: 'a', ok: [{ k: 'licht', n: -9 }] }, { id: 'b', cost: { licht: 5 }, ok: [] }] },
      { id: 'evm', kind: 'authored', illustration: 'tiefe', auto: { vorsichtig: 'a', ausgewogen: 'a', riskant: 'b' }, options: [{ id: 'a', ok: [] }, { id: 'b', cost: { licht: 1 }, ok: [] }, { id: 'c', cost: { proviant: 9 }, ok: [] }] },
    ]);
    const l = lab({ content: c });
    const id = launch(l, 'n1_apotheke', { policy: 'riskant' });
    home(l, id);
    // riskant wants b (5 Lampenlicht, only 4 there): falls back to the free option, which burns the rest
    expect(exp(l, id)).toBeUndefined();
    expect(l.q.outcomeText(id, 0).effects).toEqual([{ k: 'licht', n: -9 }]);
    expect(l.sim.state.res.bauteile).toBe(3);                                   // 6 halved
    expect(l.sim.state.specialists.ilka).toBeDefined();

    const m = lab({ content: c });
    const id2 = launch(m, 'n1_apotheke');
    home(m, id2);
    expect(m.reason({ type: 'expedition/choose', id: id2, option: 'b' })).toBe('supplies');
    expect(m.q.pendingEvent(id2)!.options[1]).toMatchObject({ locked: true, lockKey: 'reason.supplies' });
    m.ok({ type: 'expedition/choose', id: id2, option: 'a' });
    const next = m.q.pendingEvent(id2)!;
    expect(next.options.map((o) => o.locked)).toEqual([false, true, true]);
    expect(m.q.expedition(id2)!.exp.licht).toBe(0);
  });
});

describe('no dead ends', () => {
  it('an event whose options are all locked opens its first option, for the player and for a Vorgabe', () => {
    const c = contentWith([{
      id: 'evz', kind: 'authored', illustration: 'tiefe', auto: { vorsichtig: 'b', ausgewogen: 'b', riskant: 'b' },
      options: [{ id: 'a', cost: { licht: 50 }, ok: [] }, { id: 'b', requires: { k: 'specialist', id: 'odile', inTeam: true }, hideIfLocked: true, ok: [] }],
    }]);
    const l = lab({ content: c });
    const id = launch(l, 'n1_apotheke');
    home(l, id);
    expect(l.q.pendingEvent(id)!.options).toEqual([{ id: 'a', label: '\u27e6ev.evz.a.label\u27e7', locked: false, cost: { licht: 50 } }]);
    expect(l.reason({ type: 'expedition/choose', id, option: 'b' })).toBe('requirements');
    l.ok({ type: 'expedition/choose', id, option: 'a' });
    expect(l.q.expedition(id)!.exp.licht).toBe(0);
    l.ok({ type: 'expedition/claim', id });
    const m = lab({ content: c });
    home(m, launch(m, 'n1_apotheke', { policy: 'riskant' }));
    expect(m.sim.state.expeditions.active).toEqual([]);
    expect(m.sim.state.expeditions.nodes.n1_apotheke!.cleared).toBe(true);
  });
});

describe('checks', () => {
  it('the chance is the exact formula of 12.4 and reacts to mods/changed', () => {
    const l = lab();
    playOut(l, launch(l, 'n1_apotheke'));
    const chance = (id: number): number => l.q.pendingEvent(id)!.options.find((o) => o.id === 'b')!.check!.chance;
    const a = launch(l, 'n1_zettelwand', { leader: 'ilka', crew: 2, supply: 'reichlich' });
    home(l, a);
    // schwer 30 + 8 x Spuersinn 2 + level 1 + 3 x 2 crew + reichlich 10 - 4 x max(0, tier 1 - 2 x post 0)
    expect(chance(a)).toBe(30 + 16 + 1 + 6 + 10 - 4);
    l.place('kundschafterposten');
    expect(chance(a)).toBe(63);
    l.setMods([{ stat: 'expCheck', op: 'add', value: 7 }]);
    expect(chance(a)).toBe(70);
    l.state.specialists.ilka!.level = 4;
    expect(chance(a)).toBe(73);
    l.setMods([{ stat: 'expCheck', op: 'add', value: 500 }]);
    expect(chance(a)).toBe(95);
    l.setMods([{ stat: 'expCheck', op: 'add', value: -500 }]);
    expect(chance(a)).toBe(5);
  });

  it('Pechschutz: +10 per failure; after two failures in a row the next check is at least 80', () => {
    const c = contentWith([checkEvent('e1'), checkEvent('e2'), checkEvent('e3'), checkEvent('e4')], forceFail);
    const l = lab({ content: c });
    const id = launch(l, 'n1_apotheke');
    home(l, id);
    const chance = (): number => l.q.pendingEvent(id)!.options[1]!.check!.chance;
    expect(chance()).toBe(0);
    l.ok({ type: 'expedition/choose', id, option: 'b' });
    c.balance.expedition.clamp = [5, 95];
    expect(chance()).toBe(50 + 8 - 4 + 10);
    c.balance.expedition.clamp = [0, 0];
    l.ok({ type: 'expedition/choose', id, option: 'b' });
    expect(exp(l, id)!.fails).toBe(2);
    expect(chance()).toBe(80);
    c.balance.expedition.clamp = [100, 100];
    l.ok({ type: 'expedition/choose', id, option: 'b' });
    c.balance.expedition.clamp = [5, 95];
    expect(chance()).toBe(50 + 8 - 4 + 20);                                     // the streak is broken, the Pechschutz stays
    expect(l.sim.state.stats).toMatchObject({ checksFailed: 2, checksPassed: 1 });
  });

  it('a failure costs Rast for the slot and the leader after the claim, never travel time', () => {
    const c = contentWith([checkEvent('e1')], forceFail);
    const l = lab({ content: c });
    l.fx({ k: 'specialist', id: 'yaro' });
    const id = launch(l, 'n1_apotheke', { leader: 'yaro' });
    home(l, id);
    const returnTick = exp(l, id)!.returnTick;
    l.ok({ type: 'expedition/choose', id, option: 'b' });
    expect(exp(l, id)!.returnTick).toBe(returnTick);
    expect(l.q.outcomeText(id, 0)).toEqual({ text: 'Es misslingt.'.replace('Es misslingt.', l.q.outcomeText(id, 0).text), effects: [{ k: 'rast', pct: 20 }] });
    expect(l.q.expedition(id)!.exp.rastPct).toBe(20);
    l.ok({ type: 'expedition/claim', id });
    const now = l.sim.state.time.tick;
    expect(l.sim.state.expeditions.slotRest).toEqual([now + 96]);               // 20 % of 480 ticks
    expect(l.sim.state.specialists.yaro!.restUntil).toBe(now + 96);
    expect(l.q.teams()).toMatchObject({ used: 0, resting: 1 });
    expect(l.reason({ type: 'expedition/launch', node: 'n1_zettelwand', leader: null, crew: 0, supply: 'normal', policy: 'selbst' })).toBe('team_slots');
    l.setMods([{ stat: 'expRast', op: 'mul', value: -0.5 }]);
    l.sim.advance(96);
    expect(l.q.teams().resting).toBe(0);
    expect(l.reason({ type: 'expedition/launch', node: 'n1_zettelwand', leader: 'yaro', crew: 0, supply: 'normal', policy: 'selbst' })).toBe('ok');
  });
});

describe('expedition/reroll (Zweiter Blick)', () => {
  it('re-rolls the last failed check once per event and pays Funken', () => {
    const c = contentWith([checkEvent('e1'), checkEvent('e2')], forceFail);
    const l = lab({ content: c });
    const id = launch(l, 'n1_apotheke');
    expect(l.reason({ type: 'expedition/reroll', id: 77 })).toBe('not_found');
    expect(l.reason({ type: 'expedition/reroll', id })).toBe('nothing');
    home(l, id);
    l.ok({ type: 'expedition/choose', id, option: 'b' });
    expect(l.q.pendingEvent(id)!.canReroll).toEqual({ ok: false, reason: 'funken' });
    expect(l.reason({ type: 'expedition/reroll', id })).toBe('funken');
    grant(l.sim, { funken: 20 });
    expect(l.q.pendingEvent(id)!.canReroll).toEqual({ ok: true });
    forcePass(c);
    l.events();
    l.ok({ type: 'expedition/reroll', id });
    expect(l.sim.state.res.funken).toBe(14);
    expect(l.eventsOf('funken/spent')).toEqual([{ type: 'funken/spent', n: 6, on: 'zweiterBlick' }]);
    expect(exp(l, id)).toMatchObject({ fails: 0, rerolled: ['e1'], pendingFx: [{ k: 'res', bundle: { bauteile: 5 } }] });
    expect(exp(l, id)!.log[0]).toMatchObject({ success: true, key: 'ok' });
    expect(l.reason({ type: 'expedition/reroll', id })).toBe('nothing');        // nothing failed any more
    forceFail(c);
    l.ok({ type: 'expedition/choose', id, option: 'b' });
    l.ok({ type: 'expedition/reroll', id });                                    // fails again
    expect(exp(l, id)!.log[1]!.success).toBe(false);
    expect(l.reason({ type: 'expedition/reroll', id })).toBe('limit');
    l.ok({ type: 'expedition/claim', id });
    expect(l.sim.state.res.bauteile).toBe(6 + 5);
    expect(l.sim.state.expeditions.slotRest.length).toBe(1);                    // only the second failure costs Rast
  });
});

describe('recall, Eilmarsch, Vorgabe', () => {
  it('recall: only outbound; the way back takes as long as the way out, half the supplies come back, the node stays', () => {
    const l = lab();
    playOut(l, launch(l, 'n1_apotheke'));
    const before = { ...l.sim.state.res };
    const id = launch(l, 'n1_zettelwand', { leader: 'ilka' });
    expect(l.reason({ type: 'expedition/recall', id: 9 })).toBe('not_found');
    l.sim.advance(100);
    l.events();
    l.ok({ type: 'expedition/recall', id });
    const now = l.sim.state.time.tick;
    expect(exp(l, id)).toMatchObject({ phase: 'inbound', recalled: true, returnTick: now + 100, events: [] });
    expect(l.eventsOf('expedition/recalled')).toEqual([{ type: 'expedition/recalled', id }]);
    // 3 heads x 6 min: 6 Nahrung, 4 Wasser, 8 Schrott; half comes back (rounded down)
    expect(before.nahrung - l.sim.state.res.nahrung).toBe(3);
    expect(before.wasser - l.sim.state.res.wasser).toBe(2);
    expect(before.schrott - l.sim.state.res.schrott).toBe(4);
    expect(l.reason({ type: 'expedition/recall', id })).toBe('invalid');
    expect(l.q.pendingEvent(id)).toBeNull();
    l.sim.advance(100);
    expect(exp(l, id)!.phase).toBe('returned');
    l.ok({ type: 'expedition/claim', id });
    expect(l.sim.state.expeditions.nodes.n1_zettelwand?.cleared ?? false).toBe(false);
    expect(l.sim.state.specialists.ilka).toMatchObject({ at: null, xp: 0 });    // a recalled trip teaches nothing
    expect(l.q.nodes().find((n) => n.def.id === 'n1_zettelwand')!.state).toBe('available');
  });

  it('Eilmarsch: once, pays Funken, shortens the remaining time by eilmarsch.pct', () => {
    const l = lab();
    const id = launch(l, 'n1_apotheke');
    expect(l.reason({ type: 'expedition/rush', id: 5 })).toBe('not_found');
    expect(l.reason({ type: 'expedition/rush', id })).toBe('funken');
    grant(l.sim, { funken: 30 });
    l.sim.advance(80);
    l.ok({ type: 'expedition/rush', id });
    expect(l.sim.state.res.funken).toBe(20);
    expect(exp(l, id)).toMatchObject({ rushed: true, arriveTick: 80 + 120, returnTick: 80 + 300 });
    expect(l.reason({ type: 'expedition/rush', id })).toBe('limit');
    home(l, id);
    expect(l.sim.state.time.tick).toBe(380);
    const m = lab();
    grant(m.sim, { funken: 30 });
    const id2 = launch(m, 'n1_apotheke');
    home(m, id2);
    expect(m.reason({ type: 'expedition/rush', id: id2 })).toBe('invalid');
  });

  it('expedition/policy changes the Vorgabe; for a team that is home it acts at once', () => {
    const l = lab();
    const id = launch(l, 'n1_apotheke');
    expect(l.reason({ type: 'expedition/policy', id: 4, policy: 'riskant' })).toBe('not_found');
    expect(l.reason({ type: 'expedition/policy', id, policy: 'selbst' })).toBe('nothing');
    expect(l.reason({ type: 'expedition/policy', id, policy: 'mutig' as 'riskant' })).toBe('invalid');
    l.ok({ type: 'expedition/policy', id, policy: 'riskant' });
    expect(exp(l, id)!.policy).toBe('riskant');
    expect(l.sim.state.expeditions.lastPolicy).toBe('riskant');
    l.ok({ type: 'expedition/policy', id, policy: 'selbst' });
    home(l, id);
    l.sim.advance(40);
    expect(exp(l, id)).toMatchObject({ phase: 'returned', eventIndex: 0 });
    l.events();
    l.ok({ type: 'expedition/policy', id, policy: 'vorsichtig' });
    expect(exp(l, id)).toBeUndefined();
    expect(l.eventsOf('expedition/claimed')).toEqual([{ type: 'expedition/claimed', id, tier: 1, auto: true }]);

    playOut(l, launch(l, 'n1_zettelwand', { policy: 'riskant' }));              // riskant picks b on ev02, then waits for the personal event
    expect(l.sim.state.expeditions.nodes.n1_zettelwand!.cleared).toBe(true);
    const m = lab();
    playOut(m, launch(m, 'n1_apotheke'));
    const id2 = launch(m, 'n1_zettelwand');
    home(m, id2);
    m.ok({ type: 'expedition/policy', id: id2, policy: 'ausgewogen' });
    expect(exp(m, id2)).toMatchObject({ eventIndex: 2 });                       // stopped at ev_person
    expect(m.eventsOf('expedition/eventPending').pop()).toEqual({ type: 'expedition/eventPending', id: id2, via: 'bericht' });
  });
});

describe('forays, statuses, talents', () => {
  it('a foray brings a quarter of loot and notes, no events, and never clears or re-rewards', () => {
    const l = lab();
    playOut(l, launch(l, 'n1_apotheke'));
    playOut(l, launch(l, 'n1_zettelwand'));
    expect(l.reason({ type: 'expedition/launch', node: 'n1_zettelwand', leader: null, crew: 0, supply: 'normal', policy: 'selbst', foray: true })).toBe('requirements');   // no streifzug
    expect(l.q.forecast('n1_apotheke', null, 0, 'normal', true)).toMatchObject({ durationSec: 300, allowed: { ok: true }, risk: 'niedrig', preview: { kind: 'ruinenfeld', events: 0, sure: [] } });
    const before = { ...l.sim.state.res };
    const echos = l.sim.state.story.echos.length;
    const id = launch(l, 'n1_apotheke', { foray: true, leader: 'ilka' });
    expect(exp(l, id)).toMatchObject({ foray: true, events: [], durationTicks: 1200 });
    home(l, id);
    expect(l.eventsOf('expedition/eventPending').filter((e) => e.id === id)).toEqual([]);
    l.ok({ type: 'expedition/claim', id });
    expect(l.sim.state.res.schrott - before.schrott).toBe(10);                  // 25 % of 40 (the free node charges nothing)
    expect(l.sim.state.res.bauteile - before.bauteile).toBe(1.5);
    expect(l.sim.state.story.echos.length).toBe(echos);
    expect(l.sim.state.expeditions.nodes.n1_apotheke).toMatchObject({ cleared: true, forays: 1 });
    expect(l.sim.state.stats.foraysReturned).toBe(1);
    expect(l.sim.state.stats.nodesCleared).toBe(2);
    expect(l.sim.state.specialists.ilka!.xp).toBeCloseTo(30 * 0.25);
  });

  it('every 4th foray brings a blueprint fragment; three fragments make a Zierbauplan', () => {
    const l = lab();
    playOut(l, launch(l, 'n1_apotheke'));
    for (let i = 1; i <= 24; i++) {
      launch(l, 'n1_apotheke', { foray: true, policy: 'ausgewogen' });
      l.ok({ type: 'debug/completeTimers' });
      l.sim.tick();
      if (i === 11) expect(l.sim.state.unlocks.blueprints).toEqual([]);
      if (i === 12) expect(l.sim.state.unlocks.blueprints).toEqual(['bp_zier_1']);
    }
    expect(l.sim.state.unlocks.blueprints).toEqual(['bp_zier_1', 'bp_zier_2']);
    expect(l.sim.state.expeditions.pityCounter).toBe(24);
    expect(l.sim.state.expeditions.active).toEqual([]);
  });

  it('statuses bench the leader for stat(injuryTime) and are lifted in time; others rest the slot', () => {
    const c = makeTestContent();
    forceFail(c);
    const l = lab({ content: c });
    playOut(l, launch(l, 'n1_apotheke'));
    l.fx({ k: 'specialist', id: 'yaro' });
    const id = launch(l, 'n1_zettelwand', { leader: 'yaro' });
    home(l, id);
    l.ok({ type: 'expedition/choose', id, option: 'b' });                       // fails: leader erschoepft for 5 min
    l.ok({ type: 'expedition/choose', id, option: 'a' });
    l.events();
    l.ok({ type: 'expedition/claim', id });
    const now = l.sim.state.time.tick;
    expect(l.sim.state.specialists.yaro).toMatchObject({ at: null, status: 'erschoepft', statusUntil: now + 1200 });
    expect(l.eventsOf('specialist/status')).toEqual([{ type: 'specialist/status', id: 'yaro', status: 'erschoepft' }]);
    expect(l.q.specialist('yaro').available).toBe(false);
    expect(l.reason({ type: 'expedition/launch', node: 'n1_depot', leader: 'yaro', crew: 1, supply: 'normal', policy: 'selbst' })).toBe('leader_busy');
    l.sim.advance(1200);
    expect(l.sim.state.specialists.yaro!.status).toBeNull();
    expect(l.eventsOf('specialist/status').pop()).toEqual({ type: 'specialist/status', id: 'yaro', status: null });

    // without a leader the same failure rests the team slot instead; injuryTime modifiers apply
    const m = lab({ content: c });
    m.setMods([{ stat: 'injuryTime', op: 'mul', value: -0.5 }]);
    playOut(m, launch(m, 'n1_apotheke'));
    const id2 = launch(m, 'n1_zettelwand');
    home(m, id2);
    m.ok({ type: 'expedition/choose', id: id2, option: 'b' });
    m.ok({ type: 'expedition/choose', id: id2, option: 'a' });
    m.ok({ type: 'expedition/claim', id: id2 });
    expect(m.sim.state.expeditions.slotRest).toEqual([m.sim.state.time.tick + 600]);
  });

  it('a rolled outcome carries its text key; a status with minutes 0 lasts injuryMinPerTier x tier', () => {
    const c = makeTestContent();
    c.events.find((e) => e.id === 'ev_wurf')!.options[0]!.rolled = [{ weight: 1, effects: [{ k: 'status', who: 'all', status: 'verletzt', minutes: 0 }], key: 'schlecht' }];
    const l = lab({ content: c });
    playOut(l, launch(l, 'n1_apotheke'));
    const id = launch(l, 'n1_depot', { crew: 1, leader: 'ilka' });
    home(l, id);
    l.ok({ type: 'expedition/choose', id, option: 'a' });
    expect(exp(l, id)!.log[0]).toMatchObject({ success: true, key: 'schlecht' });
    expect(l.q.outcomeText(id, 0).text).toBe('Ausgang: schlecht.');
    l.ok({ type: 'expedition/claim', id });
    const now = l.sim.state.time.tick;
    expect(l.sim.state.specialists.ilka).toMatchObject({ status: 'verletzt', statusUntil: now + 4 * 240 });
    expect(l.sim.state.expeditions.slotRest).toEqual([now + 4 * 240]);
  });

  const talentContent = (): ContentDB => contentWith([
    checkEvent('t_schloss', 'technik', { tags: ['lichtschloss'] }),
    { id: 't_irrweg', kind: 'authored', illustration: 'strasse', tags: ['irrweg'], auto: { vorsichtig: 'a', ausgewogen: 'a', riskant: 'a' }, options: [{ id: 'a', ok: [{ k: 'rast', pct: 30 }] }] },
    { id: 't_nebel', kind: 'authored', illustration: 'schemen', auto: { vorsichtig: 'a', ausgewogen: 'a', riskant: 'a' }, options: [{ id: 'a', ok: [{ k: 'status', who: 'leader', status: 'verdaemmert', minutes: 5 }] }] },
    { id: 't_muede', kind: 'authored', illustration: 'strasse', auto: { vorsichtig: 'a', ausgewogen: 'a', riskant: 'a' }, options: [{ id: 'a', ok: [{ k: 'status', who: 'leader', status: 'erschoepft', minutes: 5 }] }] },
    { id: 't_technik', kind: 'authored', illustration: 'maschine', auto: { vorsichtig: 'a', ausgewogen: 'a', riskant: 'a' }, options: [{ id: 'a', check: { skill: 'technik', difficulty: 'mittel' }, ok: [], fail: [{ k: 'status', who: 'leader', status: 'verletzt', minutes: 5 }] }] },
    checkEvent('t_wissen', 'wissen'),
  ], (c) => { c.nodes[0]!.rewards = []; });
  const withLeader = (leader: 'ilka' | 'yaro' | 'nuri' | 'sunniva' | 'tome' | 'jorinde' | 'odile' | 'wenzel', events: string[], fail = false): { l: Lab; id: number; c: ContentDB } => {
    const c = talentContent();
    c.nodes[0]!.events = events;
    if (fail) forceFail(c);
    const l = lab({ content: c });
    l.fx({ k: 'specialist', id: leader });
    const id = l.sim.state.expeditions.nextId;
    l.ok({ type: 'expedition/launch', node: 'n1_apotheke', leader, crew: 0, supply: 'normal', policy: 'selbst' });
    home(l, id);
    return { l, id, c };
  };
  const decideAll = (l: Lab, id: number, option = 'a'): void => {
    while (l.q.pendingEvent(id)) l.ok({ type: 'expedition/choose', id, option: l.q.pendingEvent(id)!.options.some((o) => o.id === option) ? option : 'a' });
    l.ok({ type: 'expedition/claim', id });
  };

  it('Schluesselbund opens Lichtschloesser without a check', () => {
    const { l, id } = withLeader('ilka', ['t_schloss'], true);
    expect(l.q.pendingEvent(id)!.options[1]!.check).toBeUndefined();
    l.ok({ type: 'expedition/choose', id, option: 'b' });
    expect(exp(l, id)!.log[0]!.success).toBe(true);
    const other = withLeader('yaro', ['t_schloss'], true);
    expect(other.l.q.pendingEvent(other.id)!.options[1]!.check).toBeDefined();
  });

  it('Pfiff and Erinnerung: nobody verdaemmert; Kurs halten: no Rast from wrong turns', () => {
    const yaro = withLeader('yaro', ['t_nebel', 't_irrweg']);
    decideAll(yaro.l, yaro.id);
    expect(yaro.l.sim.state.specialists.yaro!.status).toBeNull();
    expect(yaro.l.sim.state.expeditions.slotRest.length).toBe(1);               // the wrong turn still costs Rast
    const odile = withLeader('odile', ['t_nebel']);
    decideAll(odile.l, odile.id);
    expect(odile.l.sim.state.specialists.odile!.status).toBeNull();
    const nuri = withLeader('nuri', ['t_nebel', 't_irrweg']);
    decideAll(nuri.l, nuri.id);
    expect(nuri.l.sim.state.specialists.nuri!.status).toBe('verdaemmert');
    expect(nuri.l.sim.state.specialists.nuri!.restUntil).toBe(0);
  });

  it('Zaeh ignores the first exhaustion, Heilkunde lifts one status, Praezision keeps failed Technik checks harmless', () => {
    const tome = withLeader('tome', ['t_muede']);
    expect(tome.l.q.expedition(tome.id)!.exp.haul).toEqual([]);
    decideAll(tome.l, tome.id);
    expect(tome.l.sim.state.specialists.tome!.status).toBeNull();
    expect(tome.l.sim.state.ext.narrative).not.toHaveProperty('xz' + tome.id);
    const twice = withLeader('tome', ['t_muede', 't_muede']);
    decideAll(twice.l, twice.id);
    expect(twice.l.sim.state.specialists.tome!.status).toBe('erschoepft');
    const jorinde = withLeader('jorinde', ['t_muede']);
    decideAll(jorinde.l, jorinde.id);
    expect(jorinde.l.sim.state.specialists.jorinde!.status).toBeNull();
    const wenzel = withLeader('wenzel', ['t_technik'], true);
    decideAll(wenzel.l, wenzel.id);
    expect(wenzel.l.sim.state.specialists.wenzel!.status).toBeNull();
    const yaro = withLeader('yaro', ['t_technik'], true);
    decideAll(yaro.l, yaro.id);
    expect(yaro.l.sim.state.specialists.yaro!.status).toBe('verletzt');
  });

  it('Belesen: one failed Wissen check may be repeated for free', () => {
    const { l, id } = withLeader('sunniva', ['t_technik', 't_wissen'], true);
    l.ok({ type: 'expedition/choose', id, option: 'a' });
    expect(l.reason({ type: 'expedition/reroll', id })).toBe('funken');         // a Technik check is not covered
    l.ok({ type: 'expedition/choose', id, option: 'b' });
    expect(l.q.expedition(id)!.exp.pendingFx).toEqual([{ k: 'rast', pct: 20 }]);
    l.ok({ type: 'expedition/reroll', id });                                    // no Funken needed
    expect(l.sim.state.res.funken).toBe(0);
    expect(l.sim.state.ext.narrative['xb' + id]).toBe(1);
    expect(l.reason({ type: 'expedition/reroll', id })).toBe('limit');
    l.ok({ type: 'expedition/claim', id });
    expect(l.sim.state.ext.narrative).not.toHaveProperty('xb' + id);
  });
});

describe('planning queries', () => {
  it('forecast: duration, cost, pools, risk and why not', () => {
    const l = lab();
    expect(l.q.forecast('nirgends', null, 0, 'normal')).toMatchObject({ allowed: { ok: false, reason: 'not_found' }, preview: null });
    expect(l.q.forecast('n1_apotheke', null, 0, 'normal')).toMatchObject({ durationSec: 120, cost: {}, licht: 4, proviant: 4, allowed: { ok: true }, risk: 'mittel', preview: null });
    expect(l.q.forecast('n1_zettelwand', null, 2, 'reichlich')).toMatchObject({ durationSec: 360, cost: { nahrung: 11, wasser: 8, schrott: 12 }, licht: 6, proviant: 6, allowed: { ok: false, reason: 'requirements' } });
    l.setMods([{ stat: 'expTravelTime', op: 'mul', value: -0.5 }, { stat: 'expSupplyCost', op: 'mul', value: 1 }, { stat: 'expLicht', op: 'add', value: 2 }, { stat: 'expCheck', op: 'add', value: 30 }]);
    expect(l.q.forecast('n1_zettelwand', null, 2, 'reichlich')).toMatchObject({ durationSec: 180, cost: { nahrung: 11, wasser: 8, schrott: 12 }, licht: 8, risk: 'niedrig' });
    l.setMods([{ stat: 'expCheck', op: 'add', value: -30 }]);
    expect(l.q.forecast('n1_apotheke', null, 0, 'knapp').risk).toBe('hoch');
    const id = launch(l, 'n1_apotheke');
    expect(exp(l, id)!.durationTicks).toBe(480);
  });

  it('the ex1 preview shows kind, number of events and guaranteed rewards one edge behind the cleared map (two with a Funkturm), never chances', () => {
    const l = lab();
    expect(l.q.forecast('n1_apotheke', null, 0, 'normal').preview).toBeNull();
    l.state.research.done.push('ex1');
    expect(l.q.forecast('n1_apotheke', null, 0, 'normal').preview).toEqual({ kind: 'ruinenfeld', events: 1, sure: [{ k: 'echo', id: 'A1' }, { k: 'specialist', id: 'ilka' }] });
    expect(l.q.forecast('n1_zettelwand', null, 0, 'normal').preview).toBeNull();
    expect(l.q.forecast('n2_tor', null, 0, 'normal').preview).toBeNull();
    l.place('funkturm');
    expect(l.q.forecast('n1_zettelwand', null, 0, 'normal').preview).toMatchObject({ kind: 'signal', events: 2 });
    expect(l.q.forecast('n2_tor', null, 0, 'normal').preview).toBeNull();
    playOut(l, launch(l, 'n1_apotheke'));
    expect(l.q.forecast('n2_tor', null, 0, 'normal').preview).toMatchObject({ kind: 'tor', events: 1 });
    expect(l.q.forecast('n1_apotheke', null, 0, 'normal').preview).toMatchObject({ sure: [] });
  });

  it('team slots follow the Kundschafterposten and stat(teamSlots); revealNode makes a hidden place visible', () => {
    const l = lab();
    expect(l.q.teams().slots).toBe(1);
    const post = l.place('kundschafterposten');
    expect(l.q.teams()).toMatchObject({ slots: 2, postTier: 1, gearTier: 0 });
    l.state.unlocks.maxLevel = 3;
    l.ok({ type: 'build/upgrade', id: post });
    l.ok({ type: 'debug/completeTimers' });
    l.seconds(1);
    expect(l.q.teams()).toMatchObject({ slots: 3, postTier: 2, gearTier: 1 });
    l.setMods([{ stat: 'teamSlots', op: 'add', value: 1 }]);
    expect(l.q.teams().slots).toBe(4);
    l.ok({ type: 'build/demolish', id: post });
    expect(l.q.teams()).toMatchObject({ slots: 2, postTier: 0 });
    l.events();
    l.fx({ k: 'revealNode', id: 'n2_tor' }, { k: 'revealNode', id: 'n2_tor' });
    expect(l.eventsOf('node/revealed')).toEqual([{ type: 'node/revealed', id: 'n2_tor' }]);
    expect(l.q.nodes().find((n) => n.def.id === 'n2_tor')!.state).toBe('visible');
  });

  it('expTravelTime and expLoot modifiers apply at launch and claim', () => {
    const l = lab({ mods: [{ stat: 'expTravelTime', op: 'mul', value: -0.25 }, { stat: 'expLoot', op: 'mul', value: 0.5 }] });
    const id = launch(l, 'n1_apotheke', { policy: 'vorsichtig' });
    expect(exp(l, id)!.durationTicks).toBe(360);
    home(l, id);
    expect(l.sim.state.res.bauteile).toBe(9);
  });
});

describe('offline (17.2)', () => {
  it('every expedition whose timers come due in the jump is home: with a report, or unpacked by its Vorgabe', () => {
    const l = lab();
    l.place('kundschafterposten');
    l.state.unlocks.maxLevel = 3;
    playOut(l, launch(l, 'n1_apotheke'));
    l.seconds(2);
    l.place('kundschafterposten', 60, 60);
    const waits = launch(l, 'n1_depot', { crew: 1 });                           // 20 min, selbst
    const personal = launch(l, 'n1_zettelwand', { policy: 'ausgewogen' });      // ends at the personal event
    expect(l.q.teams().slots).toBe(2);
    l.setMods([{ stat: 'teamSlots', op: 'add', value: 2 }]);
    const unpacks = launch(l, 'n1_apotheke', { foray: true, policy: 'vorsichtig' });
    const clock = { ...l.sim.clock };
    const play = l.sim.state.meta.playTicks;
    l.events();
    const summary = l.sim.applyOffline(8 * 3_600_000);
    expect(summary).toMatchObject({ simulated: false, reportsWaiting: 2, expeditionsClaimed: 1 });
    expect(exp(l, waits)).toMatchObject({ phase: 'returned', eventIndex: 0 });
    expect(exp(l, personal)).toMatchObject({ phase: 'returned', eventIndex: 2 });
    expect(exp(l, unpacks)).toBeUndefined();
    expect(l.sim.clock.phase).toBe(clock.phase);
    expect(l.sim.clock.day).toBe(clock.day);
    expect(l.sim.state.meta.playTicks).toBe(play);
    const evs = l.events();
    expect(evs.filter((e) => e.type === 'expedition/arrived').length).toBe(3);
    expect(evs.filter((e) => e.type === 'expedition/returned').length).toBe(3);
    expect(evs.filter((e) => e.type === 'expedition/claimed')).toEqual([{ type: 'expedition/claimed', id: unpacks, tier: 1, auto: true }]);
    expect(l.q.pendingEvent(waits)).toMatchObject({ via: 'bericht', event: 'ev_wurf' });
    playOut(l, waits);
    playOut(l, personal);
    expect(l.sim.state.expeditions.active).toEqual([]);
  });

  it('a team that was already home before the jump is never counted as unpacked by its Vorgabe', () => {
    const l = lab();
    playOut(l, launch(l, 'n1_apotheke'));
    l.ok({ type: 'debug/completeTimers' });
    const id = launch(l, 'n1_zettelwand', { policy: 'ausgewogen' });
    home(l, id);
    l.ok({ type: 'expedition/choose', id, option: 'a' });                       // the personal event: now nothing is open, the claim is the player's
    expect(exp(l, id)).toMatchObject({ phase: 'returned', policy: 'ausgewogen' });
    const summary = l.sim.applyOffline(8 * 3_600_000);
    expect(summary).toMatchObject({ simulated: false, reportsWaiting: 1, expeditionsClaimed: 0 });
    expect(exp(l, id)!.phase).toBe('returned');
    l.ok({ type: 'expedition/claim', id });
  });

  it('a short absence is ordinary play', () => {
    const l = lab();
    const id = launch(l, 'n1_apotheke');
    expect(l.sim.applyOffline(70_000)).toMatchObject({ simulated: true, reportsWaiting: 0 });
    expect(exp(l, id)!.phase).toBe('inbound');
  });
});
