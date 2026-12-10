import { describe, expect, it } from 'vitest';
import type { ExpeditionNodeDef } from '../../src/core';
import { grant, makeTestContent } from '../fixtures';
import { home, lab, launch, playOut } from './lab';
import type { Lab } from './lab';

const ringNodes = (l: Lab): ExpeditionNodeDef[] => l.sim.state.expeditions.ringNodes as ExpeditionNodeDef[];

function ringLab(seed = 7, content = makeTestContent()): Lab {
  const l = lab({ seed, content });
  l.fx({ k: 'unlockFeature', id: 'rings' });
  l.seconds(1);
  grant(l.sim, { nahrung: 9000, wasser: 9000, schrott: 9000 });
  return l;
}

/** Sends a team with a Vorgabe to the next available ring place and fast-forwards it home. Returns the place. */
function clearNext(l: Lab): ExpeditionNodeDef {
  const next = l.q.nodes().find((n) => n.def.proc && n.state === 'available')!;
  const id = launch(l, next.def.id, { policy: 'vorsichtig' });
  l.ok({ type: 'debug/completeTimers' });
  l.sim.tick();
  if (l.sim.state.expeditions.active.some((e) => e.id === id)) throw new Error('ring expedition did not unpack');
  l.ok({ type: 'debug/completeTimers' });
  return next.def;
}

describe('endless rings', () => {
  it('feature `rings` generates ring 1 from the grammar: ring.nodes places plus a guardian, tier 8, deterministic in the seed', () => {
    const l = ringLab();
    const nodes = ringNodes(l);
    expect(l.sim.state.expeditions.ring).toBe(1);
    expect(nodes.map((n) => n.id)).toEqual(['r1_0', 'r1_1', 'r1_2', 'r1_3', 'r1_4', 'r1_5']);
    for (const n of nodes) {
      expect(n.tier).toBe(8);
      expect(n.events.length).toBeGreaterThanOrEqual(1);
      expect(n.events.every((e) => ['pt_fund', 'pt_schemen'].includes(e))).toBe(true);
      expect(n.durationMin).toBeLessThanOrEqual(480);
      expect(Object.keys(n.loot).length).toBe(3);
      expect(n.proc).toBeDefined();
    }
    const guardian = nodes[5]!;
    expect(guardian.rewards).toContainEqual({ k: 'wunderteil', n: 1 });
    expect(nodes.slice(0, 5).every((n) => n.rewards.length === 0)).toBe(true);
    // bulk loot is worth tierLoot[6] x lootMul^r
    const se = l.content.balance.se as Record<string, number>;
    const worth = Object.entries(nodes[0]!.loot).reduce((sum, [id, n]) => sum + (n ?? 0) * se[id]!, 0);
    expect(worth / (1300 * 1.15)).toBeGreaterThan(0.9);
    expect(worth / (1300 * 1.15)).toBeLessThan(1.1);
    const shown = l.q.nodes().filter((n) => n.def.proc);
    expect(shown.map((n) => n.state)).toEqual(['available', 'available', 'hidden', 'hidden', 'hidden', 'hidden']);
    for (const n of shown) expect(n.name).toMatch(/^(Der|Die|Das) .+ \S+$|^\S+ \d+$/);
    expect(JSON.stringify(ringNodes(ringLab(7)))).toBe(JSON.stringify(nodes));
    expect(JSON.stringify(ringNodes(ringLab(8)))).not.toBe(JSON.stringify(nodes));
    expect(JSON.stringify(ringNodes(l.reload()))).toBe(JSON.stringify(nodes));
  });

  it('a ring expedition fixes fresh events at launch, costs ring supplies and brings something never seen', () => {
    const l = ringLab();
    const def = ringNodes(l)[0]!;
    const plain = l.q.forecast('n1_apotheke', null, 0, 'normal');
    const f = l.q.forecast(def.id, null, 0, 'normal');
    expect(plain.cost).toEqual({});
    expect(f.cost.schrott).toBe(2 * 8 * 4);
    expect(f.cost.nahrung).toBe(Math.ceil(0.3 * 2 * Math.min(60, def.durationMin) * 1.1 - 1e-6));
    expect(f.durationSec).toBe(def.durationMin * 60);
    const id = launch(l, def.id);
    const e = l.sim.state.expeditions.active[0]!;
    expect(e.events.length).toBe(def.events.length);
    expect(l.sim.state.expeditions.recentTags.length).toBe(1);
    expect(l.sim.state.expeditions.recentTags[0]).toMatch(/^o:\w+\|b:\d\|k:\d\|t:/);
    home(l, id);
    const ev = l.q.pendingEvent(id)!;
    expect(ev.intro).not.toContain('\u27e6');
    const before = l.sim.state.story.echos.length + l.sim.state.codex.fundstuecke.length + l.sim.state.codex.sternbilder.length;
    playOut(l, id);
    const after = l.sim.state.story.echos.length + l.sim.state.codex.fundstuecke.length + l.sim.state.codex.sternbilder.length;
    expect(after).toBe(before + 1);
    expect(l.sim.state.ext.narrative).not.toHaveProperty('xe' + id);
    expect(l.sim.state.ext.narrative.ringExp).toBe(1);
  });

  it('clearing a ring: Wunderteile, a Heimkehrer pool, ring/cleared, and the next ring is generated', () => {
    const l = ringLab();
    l.events();
    const names = new Set<string>();
    for (let i = 0; i < 6; i++) {
      expect(l.sim.state.expeditions.ring).toBe(1);
      names.add(clearNext(l).id);
    }
    expect([...names].sort()).toEqual(['r1_0', 'r1_1', 'r1_2', 'r1_3', 'r1_4', 'r1_5']);
    expect(l.eventsOf('ring/cleared')).toEqual([{ type: 'ring/cleared', ring: 1 }]);
    const fx = l.eventsOf('effect').map((e) => e.effect);
    expect(fx).toContainEqual({ k: 'pool', id: 'pool_ring', add: 60 });
    expect(fx.filter((e) => e.k === 'wunderteil').length).toBeGreaterThanOrEqual(1);   // the guardian for sure
    expect(l.sim.state.megaprojects.parts).toBe(fx.filter((e) => e.k === 'wunderteil').length);
    expect(l.sim.state.stats).toMatchObject({ ringsCleared: 1, ringMax: 1, nodesCleared: 6 });
    expect(l.sim.state.expeditions.ring).toBe(2);
    const next = ringNodes(l);
    expect(next.map((n) => n.id)).toEqual(['r2_0', 'r2_1', 'r2_2', 'r2_3', 'r2_4', 'r2_5']);
    expect(next.every((n) => n.tier === 9)).toBe(true);
    expect(Object.keys(l.sim.state.expeditions.nodes).some((id) => id.startsWith('r1_'))).toBe(false);
    // every 4th ring expedition brings a missing Fundstueck for sure; the collections fill up and then run dry without harm
    expect(l.sim.state.codex.fundstuecke.length).toBeGreaterThanOrEqual(1);
    for (let i = 0; i < 6; i++) clearNext(l);
    expect(l.sim.state.expeditions.ring).toBe(3);
    expect(l.sim.state.codex.fundstuecke.length).toBe(2);
    expect(l.eventsOf('effect').map((e) => e.effect)).toContainEqual({ k: 'pool', id: 'pool_ring', add: 70 });
    expect(l.sim.state.expeditions.recentTags.length).toBe(6);                  // the freshness window
  });

  it('after an ending without the Daemmer no ring event needs it, and template texts use the ending variant', () => {
    const l = ringLab(3);
    expect(ringNodes(l).some((n) => n.events.includes('pt_schemen'))).toBe(true);
    l.toChapter(7);
    l.flag('gate_7');
    l.seconds(1);
    l.ok({ type: 'story/assembly' });
    l.ok({ type: 'story/ending', ending: 'abend' });
    expect(ringNodes(l).every((n) => n.events.length >= 1 && !n.events.includes('pt_schemen'))).toBe(true);
    for (let i = 0; i < 7; i++) {
      const next = l.q.nodes().find((n) => n.def.proc && n.state === 'available')!;
      const id = launch(l, next.def.id);
      expect(l.sim.state.expeditions.active[0]!.events).not.toContain('pt_schemen');
      home(l, id);
      expect(l.q.pendingEvent(id)!.intro).toBe('Der Trupp sieht zu den Sternen.');
      const echos = l.sim.state.story.echos.length;
      playOut(l, id);
      expect(l.sim.state.story.echos.length).toBe(echos);                       // no new Echos form after the Abend
      l.ok({ type: 'debug/completeTimers' });
    }
    expect(l.sim.state.expeditions.ring).toBe(2);
    expect(ringNodes(l).every((n) => !n.events.includes('pt_schemen') && n.kind !== 'daemmerknoten')).toBe(true);
  });

  it('rare authored Wunder-Orte appear once and carry their own name', () => {
    const c = makeTestContent();
    c.events.push({ id: 'wo_kino', kind: 'authored', illustration: 'innenraum', auto: { vorsichtig: 'a', ausgewogen: 'a', riskant: 'a' }, options: [{ id: 'a', ok: [{ k: 'codex', category: 'orte', id: 'n1_apotheke' }] }] });
    c.strings['ev.wo_kino.title'] = 'Das Kino, das noch spielt';
    c.proc.wunderOrte = ['wo_kino'];
    let found: Lab | null = null;
    for (let seed = 1; seed <= 60 && !found; seed++) {
      const l = ringLab(seed, c);
      if (ringNodes(l).some((n) => n.events[0] === 'wo_kino')) found = l;
    }
    const l = found!;
    expect(l).not.toBeNull();
    const site = l.q.nodes().filter((n) => n.def.events[0] === 'wo_kino');
    expect(site.length).toBe(1);
    expect(site[0]!.name).toBe('Das Kino, das noch spielt');
    expect(l.sim.state.ext.narrative['wo.wo_kino']).toBe(1);
    while (l.sim.state.expeditions.ring === 1) clearNext(l);
    expect(ringNodes(l).some((n) => n.events.includes('wo_kino'))).toBe(false);
    expect(l.sim.state.codex.orte).toContain('n1_apotheke');
  });

  it('Wunder at stage 4 add their event family to the generator', () => {
    const c = makeTestContent();
    c.events.push({ id: 'pt_dom', kind: 'template', illustration: 'halle', tags: ['dom'], auto: { vorsichtig: 'a', ausgewogen: 'a', riskant: 'a' }, options: [{ id: 'a', ok: [] }] });
    c.proc.ringEvents = { w_lichtdom: ['pt_dom'] };
    const plain = ringLab(5, c);
    expect(ringNodes(plain).some((n) => n.events.includes('pt_dom'))).toBe(false);
    const l = lab({ seed: 5, content: c });
    l.state.megaprojects.progress.w_lichtdom = { stage: 4, delivered: {}, partsUsed: 0 };
    l.fx({ k: 'unlockFeature', id: 'rings' });
    l.seconds(1);
    expect(ringNodes(l).some((n) => n.events.includes('pt_dom'))).toBe(true);
  });
});

describe('Aufholhilfe', () => {
  const slow = (): Lab => {
    const c = makeTestContent();
    c.balance.chapterTargetMinutes = [12, 2, 170, 220, 220, 240, 200, 200];
    const l = lab({ content: c });
    l.toChapter(1);
    return l;
  };

  it('is offered once per chapter after catchUpFactor x the target time while the megaproject misses goods', () => {
    const l = slow();
    l.state.res.bauteile = 0;
    l.minutes(2.9);
    expect(l.q.catchUp()).toBeNull();
    l.events();
    l.minutes(0.2);
    const offer = l.q.inbox().find((i) => i.def.id === 'aufholhilfe')!;
    expect(offer).toBeDefined();
    expect(l.q.catchUp()).toEqual({ node: 'aufhol_1', good: 'bauteile' });      // 30 Bauteile x 6 SE is the largest shortfall
    expect(l.reason({ type: 'story/ack', inbox: offer.item.id })).toBe('invalid');
    l.ok({ type: 'story/ack', inbox: offer.item.id, choice: 'ja' });
    expect(l.eventsOf('story/catchUp')).toEqual([{ type: 'story/catchUp', chapter: 1, node: 'aufhol_1' }]);
    const node = l.q.nodes().find((n) => n.def.id === 'aufhol_1')!;
    expect(node.state).toBe('available');
    expect(node.name.length).toBeGreaterThan(3);
    expect(node.def).toMatchObject({ tier: 1, sector: 'laternenviertel', durationMin: 8, events: ['pt_fund'], loot: { bauteile: 13 }, critical: false });   // 2 x 40 SE
    expect(l.q.catchUp()).toEqual({ node: 'aufhol_1', good: 'bauteile' });
    playOut(l, launch(l, 'aufhol_1'));
    expect(l.sim.state.res.bauteile).toBeGreaterThanOrEqual(13);
    expect(l.q.catchUp()).toBeNull();
    expect(l.q.nodes().some((n) => n.def.id === 'aufhol_1')).toBe(false);
    l.minutes(4);
    expect(l.q.inbox().some((i) => i.def.id === 'aufholhilfe')).toBe(false);    // once per chapter
  });

  it('is voluntary: declined means no node and no second offer; nothing is offered while nothing is missing', () => {
    const l = slow();
    l.state.res.bauteile = 0;
    l.minutes(3.1);
    const offer = l.q.inbox().find((i) => i.def.id === 'aufholhilfe')!;
    l.ok({ type: 'story/ack', inbox: offer.item.id, choice: 'nein' });
    expect(l.q.catchUp()).toBeNull();
    expect(l.q.nodes().some((n) => n.def.id === 'aufhol_1')).toBe(false);
    l.minutes(4);
    expect(l.q.inbox().some((i) => i.def.id === 'aufholhilfe')).toBe(false);

    const rich = slow();
    grant(rich.sim, { bauteile: 500 });
    rich.minutes(4);
    expect(rich.q.inbox().some((i) => i.def.id === 'aufholhilfe')).toBe(false);
  });
});
