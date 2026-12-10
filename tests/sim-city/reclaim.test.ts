// Rubble, ruins (Bergen, Bewahren, Einzug) and landmark restoration with Verbuende (ARCHITECTURE 12.1).
import { describe, expect, it } from 'vitest';
import { idx } from '../../src/core';
import type { LandmarkId, RuinSite, Sim } from '../../src/core';
import { completeTimers, grant, makeTestContent, openDistrict, unlock } from '../fixtures';
import { build, calm, city, events, labLight, ok, raw, reason, rubbleCells, seconds } from './lab';

const RICH = { schrott: 5000, bauteile: 5000, lichtglas: 5000, legierung: 5000 };
const HOME = makeTestContent().districts.laternenviertel.landmarks;

function rich(sim: Sim): Sim {
  grant(sim, RICH);
  return sim;
}

function ruinsOf(sim: Sim, archetype?: string): RuinSite[] {
  return sim.derived.world.ruins.filter((r) => r.district === 'laternenviertel' && !r.landmark && (!archetype || r.archetype === archetype));
}

function restore(sim: Sim, id: LandmarkId, purpose: 'a' | 'b'): void {
  for (let stage = 0; stage < 3; stage++) {
    ok(sim, stage === 2 ? { type: 'landmark/restore', id, purpose } : { type: 'landmark/restore', id });
    completeTimers(sim);
  }
}

describe('rubble', () => {
  it('rubble/clear is instant, pays a small seeded bundle and frees the cell', () => {
    const light = labLight();
    const sim = city({ real: { light: light.system } });
    const cells = rubbleCells(sim, 'laternenviertel');
    const c = cells[0]!;
    const before = sim.state.res.schrott;
    sim.drainEvents();
    expect(reason(sim, { type: 'rubble/clear', x: -1, y: 0 })).toBe('invalid');
    expect(reason(sim, { type: 'rubble/clear', x: 0.5, y: 0 })).toBe('invalid');
    expect(reason(sim, { type: 'rubble/clear', x: 0, y: 0 })).toBe('nothing');
    light.dark.add(c.i);
    expect(reason(sim, { type: 'rubble/clear', x: c.x, y: c.y })).toBe('dark');
    light.dark.clear();
    light.hidden.add(c.i);
    expect(reason(sim, { type: 'rubble/clear', x: c.x, y: c.y })).toBe('unexplored');
    light.hidden.clear();
    expect(sim.q.city.rubbleAt(c.x, c.y)).toBe(true);
    ok(sim, { type: 'rubble/clear', x: c.x, y: c.y });
    expect(sim.q.city.rubbleAt(c.x, c.y)).toBe(false);
    expect(sim.q.city.rubbleAt(-5, 3)).toBe(false);
    expect(sim.state.map.rubbleCleared).toEqual([c.i]);
    const ev = events(sim.drainEvents(), 'rubble/cleared');
    expect(ev.length).toBe(1);
    expect(ev[0]).toMatchObject({ x: c.x, y: c.y, auto: false });
    expect(ev[0]!.loot.schrott).toBeGreaterThanOrEqual(4);
    expect(ev[0]!.loot.schrott).toBeLessThanOrEqual(7);
    expect(sim.state.res.schrott).toBe(before + ev[0]!.loot.schrott!);
    expect(reason(sim, { type: 'rubble/clear', x: c.x, y: c.y })).toBe('nothing');
    expect(sim.q.city.canPlace('lichtmast', c.x, c.y, 0).ok).toBe(true);
  });

  it('rubble/sweep clears every lit rubble cell of the list, at most 32', () => {
    const light = labLight();
    const sim = city({ real: { light: light.system } });
    const cells = rubbleCells(sim, 'laternenviertel');
    expect(cells.length).toBeGreaterThan(34);
    expect(reason(sim, { type: 'rubble/sweep', cells: [] })).toBe('invalid');
    expect(reason(sim, { type: 'rubble/sweep', cells: cells.slice(0, 33).map((c) => c.i) })).toBe('limit');
    expect(reason(sim, { type: 'rubble/sweep', cells: [0, 1, -4, 1e9] })).toBe('nothing');
    light.dark.add(cells[2]!.i);
    sim.drainEvents();
    ok(sim, { type: 'rubble/sweep', cells: [cells[0]!.i, cells[1]!.i, cells[1]!.i, cells[2]!.i, 0] });
    const ev = events(sim.drainEvents(), 'rubble/cleared');
    expect(ev.map((e) => idx(e.x, e.y))).toEqual([cells[0]!.i, cells[1]!.i]);
    expect(ev.every((e) => !e.auto)).toBe(true);
    expect(sim.q.city.rubbleAt(cells[2]!.x, cells[2]!.y)).toBe(true);
    ok(sim, { type: 'rubble/sweep', cells: cells.slice(3, 35).map((c) => c.i) });
    expect(sim.state.map.rubbleCleared.length).toBe(34);
  });

  it('Helfer clear the lit rubble nearest to the Leuchtfeuer on their own', () => {
    const sim = city();
    const total = rubbleCells(sim).length;
    const helpers = sim.q.economy.workforce().helpers;
    expect(helpers).toBeGreaterThan(0);
    const period = sim.content.balance.helperSecondsPerRubble;
    sim.drainEvents();
    seconds(sim, period - 1);
    expect(events(sim.drainEvents(), 'rubble/cleared').length).toBe(0);
    seconds(sim, 1);
    const ev = events(sim.drainEvents(), 'rubble/cleared');
    expect(ev.length).toBe(Math.min(32, Math.floor(helpers)));
    expect(ev.every((e) => e.auto)).toBe(true);
    const b = sim.state.buildings.list.find((x) => x.type === 'leuchtfeuer')!;
    const dist = (x: number, y: number): number => Math.hypot(x - b.x - 1, y - b.y - 1);
    const far = Math.max(...ev.map((e) => dist(e.x, e.y)));
    for (const c of rubbleCells(sim, 'laternenviertel')) expect(dist(c.x, c.y)).toBeGreaterThanOrEqual(far - 1e-9);
    expect(rubbleCells(sim).length).toBe(total - ev.length);
    // closed districts are dark: their rubble stays
    const closed = rubbleCells(sim, 'glashafen').length;
    seconds(sim, period * 40);
    expect(rubbleCells(sim, 'laternenviertel').length).toBe(0);
    expect(rubbleCells(sim, 'glashafen').length).toBe(closed);
    expect(sim.q.city.districtInfo('laternenviertel').reclaimedShare).toBeGreaterThan(0);
  });
});

describe('ruins', () => {
  it('ruin/salvage takes the archetype time, pays the yield plus Wissen and frees the ground', () => {
    const sim = city({ content: calm() });
    const site = ruinsOf(sim, 'wohnblock')[0]!;
    const info = sim.q.city.ruinInfo(site.id);
    expect(info).toMatchObject({ state: null, seconds: 30, salvageWissen: 3, canSalvage: { ok: true }, landmark: null });
    expect(info.site).toBe(site);
    expect(info.yield.schrott).toBeGreaterThan(0);
    expect(info.noteKey).toMatch(/\S/);
    expect(sim.q.city.ruinAt(site.rect.x, site.rect.y)).toBe(site);
    const before = { ...sim.state.res };
    sim.drainEvents();
    ok(sim, { type: 'ruin/salvage', ruin: site.id });
    expect(sim.state.ruins[site.id]).toMatchObject({ s: 'salvaging', op: 'salvage' });
    expect(sim.q.city.crews().busy).toBe(1);
    expect(reason(sim, { type: 'ruin/salvage', ruin: site.id })).toBe('busy');
    seconds(sim, 30);
    expect(sim.state.ruins[site.id]).toEqual({ s: 'gone' });
    expect(sim.state.res.schrott).toBe(before.schrott + info.yield.schrott!);
    expect(sim.state.res.bauteile).toBe(before.bauteile + (info.yield.bauteile ?? 0));
    expect(sim.state.res.wissen).toBe(before.wissen + 3);
    expect(sim.q.city.ruinAt(site.rect.x, site.rect.y)).toBeNull();
    expect(sim.q.city.canPlace('lichtmast', site.rect.x, site.rect.y, 0).ok).toBe(true);
    const ev = sim.drainEvents();
    expect(events(ev, 'ruin/salvageStarted').length).toBe(1);
    expect(events(ev, 'ruin/salvaged')[0]).toMatchObject({ ruin: site.id, loot: { ...info.yield, wissen: 3 } });
    expect(sim.state.stats.ruinsSalvaged).toBe(1);
    expect(reason(sim, { type: 'ruin/salvage', ruin: site.id })).toBe('not_found');
    expect(reason(sim, { type: 'ruin/salvage', ruin: 99999 })).toBe('not_found');
    expect(sim.q.city.districtInfo('laternenviertel').ruins).toMatchObject({ gone: 1, preserved: 0 });
  });

  it('rejects salvage of protected, unlit, unexplored and closed ruins', () => {
    const light = labLight();
    const sim = city({ real: { light: light.system } });
    const site = ruinsOf(sim)[0]!;
    const lm = sim.derived.world.ruins.find((r) => r.landmark === HOME[0])!;
    expect(reason(sim, { type: 'ruin/salvage', ruin: lm.id })).toBe('protected');
    const closed = sim.derived.world.ruins.find((r) => r.district === 'lichthof' && !r.landmark)!;
    expect(reason(sim, { type: 'ruin/salvage', ruin: closed.id })).toBe('protected');
    const harbour = sim.derived.world.ruins.find((r) => r.district === 'glashafen' && !r.landmark)!;
    expect(reason(sim, { type: 'ruin/salvage', ruin: harbour.id })).toBe('district_closed');
    for (let y = site.rect.y; y < site.rect.y + site.rect.h; y++) for (let x = site.rect.x; x < site.rect.x + site.rect.w; x++) light.dark.add(idx(x, y));
    expect(reason(sim, { type: 'ruin/salvage', ruin: site.id })).toBe('dark');
    expect(sim.q.city.ruinInfo(site.id).canSalvage).toEqual({ ok: false, reason: 'dark' });
    light.dark.clear();
    for (let y = site.rect.y; y < site.rect.y + site.rect.h; y++) for (let x = site.rect.x; x < site.rect.x + site.rect.w; x++) light.hidden.add(idx(x, y));
    expect(reason(sim, { type: 'ruin/salvage', ruin: site.id })).toBe('unexplored');
    light.hidden.clear();
    expect(reason(sim, { type: 'ruin/salvage', ruin: site.id })).toBe('ok');
  });

  it('ruin/preserve costs Bauteile, ends preserved; ruin/release refunds the partial share', () => {
    const sim = city({ content: calm() });
    const site = ruinsOf(sim, 'halle')[0]!;
    expect(reason(sim, { type: 'ruin/preserve', ruin: site.id })).toBe('locked');
    unlock(sim, 'preserve');
    const info = sim.q.city.ruinInfo(site.id).preserve;
    expect(info.cost.bauteile).toBeGreaterThan(0);
    expect(info.wissen).toBe(6);
    expect(info.aura).toBe('kultur');
    expect(info.seconds).toBeGreaterThanOrEqual(90);
    expect(info.seconds).toBeLessThanOrEqual(240);
    grant(sim, { bauteile: -100000 });
    expect(sim.can({ type: 'ruin/preserve', ruin: site.id })).toEqual({ ok: false, reason: 'cost', detail: info.cost });
    expect(reason(sim, { type: 'ruin/preserve', ruin: 99999 })).toBe('not_found');
    const lm = sim.derived.world.ruins.find((r) => r.landmark === HOME[0])!;
    expect(reason(sim, { type: 'ruin/preserve', ruin: lm.id })).toBe('invalid');
    expect(reason(sim, { type: 'ruin/release', ruin: site.id })).toBe('invalid');
    expect(reason(sim, { type: 'ruin/release', ruin: 99999 })).toBe('not_found');
    grant(sim, { bauteile: 1000 });
    const wissen = sim.state.res.wissen;
    sim.drainEvents();
    ok(sim, { type: 'ruin/preserve', ruin: site.id });
    expect(sim.state.res.bauteile).toBe(1000 - info.cost.bauteile!);
    expect(sim.state.ruins[site.id]).toMatchObject({ s: 'preserving', op: 'preserve' });
    expect(reason(sim, { type: 'ruin/preserve', ruin: site.id })).toBe('busy');
    seconds(sim, info.seconds);
    expect(sim.state.ruins[site.id]).toEqual({ s: 'preserved' });
    expect(sim.state.res.wissen).toBe(wissen + 6);
    const ev = sim.drainEvents();
    expect(events(ev, 'ruin/preserveStarted').length).toBe(1);
    expect(events(ev, 'ruin/preserved')).toEqual([{ type: 'ruin/preserved', ruin: site.id }]);
    expect(reason(sim, { type: 'ruin/preserve', ruin: site.id })).toBe('nothing');
    expect(sim.q.city.districtInfo('laternenviertel').ruins.preserved).toBe(1);
    expect(sim.q.city.canPlace('lichtmast', site.rect.x, site.rect.y, 0).reason).toBe('occupied');
    // a preserved ruin may still be salvaged; cancelling that order leaves it preserved
    grant(sim, { schrott: 200 });
    ok(sim, { type: 'build/place', building: 'hydrokultur', ...firstSpot(sim), rot: 0 });
    ok(sim, { type: 'build/place', building: 'hydrokultur', ...firstSpot(sim), rot: 0 });
    ok(sim, { type: 'ruin/salvage', ruin: site.id });
    expect(sim.state.ruins[site.id]).toEqual({ s: 'queued', op: 'salvage' });
    ok(sim, { type: 'job/cancel', index: 0 });
    expect(sim.state.ruins[site.id]).toEqual({ s: 'preserved' });
    const stock = sim.state.res.bauteile;
    ok(sim, { type: 'ruin/release', ruin: site.id });
    expect(sim.state.ruins[site.id]).toBeUndefined();
    expect(sim.state.res.bauteile).toBe(stock + Math.floor(info.cost.bauteile! * 0.75));
    expect(events(sim.drainEvents(), 'ruin/released')).toEqual([{ type: 'ruin/released', ruin: site.id }]);
    // protected ruins (Lichthof) can only be preserved
    openDistrict(sim, 'lichthof');
    const hof = sim.derived.world.ruins.find((r) => r.district === 'lichthof' && !r.landmark)!;
    expect(hof.protected).toBe(true);
    expect(reason(sim, { type: 'ruin/salvage', ruin: hof.id })).toBe('protected');
    expect(reason(sim, { type: 'ruin/preserve', ruin: hof.id })).toBe('ok');
  });

  it('Einzug: a building moves into a preserved shell for less cost and time, and leaves it standing', () => {
    const sim = rich(city());
    unlock(sim, 'preserve');
    const site = ruinsOf(sim, 'wohnblock').find((r) => r.rect.w * r.rect.h === 6) ?? ruinsOf(sim, 'wohnblock')[0]!;
    const type = site.rect.w * site.rect.h === 6 ? 'hydrokultur' : 'depot';
    expect(sim.q.city.einzug(type)).toEqual([]);
    ok(sim, { type: 'ruin/preserve', ruin: site.id });
    completeTimers(sim);
    const offers = sim.q.city.einzug(type);
    expect(offers.length).toBe(1);
    expect(offers[0]).toMatchObject({ ruin: site.id, rect: site.rect });
    const o = offers[0]!;
    const base = sim.q.city.buildCost(type).schrott!;
    const stock = sim.state.res.schrott;
    sim.drainEvents();
    const check = sim.q.city.canPlace(type, o.rect.x, o.rect.y, o.rot);
    expect(check.ok).toBe(true);
    const id = build(sim, type, o.rect, o.rot);
    expect(sim.state.res.schrott).toBe(stock - Math.ceil(base * 0.7 - 1e-9));
    const b = sim.derived.buildingIndex.get(id)!;
    expect(b.shell).toBe(site.id);
    expect(sim.state.ruins[site.id]).toEqual({ s: 'preserved', tenant: id });
    expect(events(sim.drainEvents(), 'ruin/occupied')).toEqual([{ type: 'ruin/occupied', ruin: site.id, building: id }]);
    const total = sim.q.city.timer(id)!.totalSec;
    expect(total).toBe(type === 'hydrokultur' ? 10 : 4);
    expect(sim.q.city.einzug(type)).toEqual([]);
    expect(reason(sim, { type: 'ruin/salvage', ruin: site.id })).toBe('occupied');
    expect(reason(sim, { type: 'ruin/release', ruin: site.id })).toBe('occupied');
    seconds(sim, total);
    expect(b.state).toBe('active');
    expect(sim.q.city.buildingAt(site.rect.x, site.rect.y)?.id).toBe(id);
    ok(sim, { type: 'build/demolish', id });
    expect(sim.state.ruins[site.id]).toEqual({ s: 'preserved' });
    expect(sim.q.city.ruinAt(site.rect.x, site.rect.y)).toBe(site);
    expect(sim.q.city.einzug(type).length).toBe(1);
    // a standing building can move into the shell as well
    const other = build(sim, type, firstSpot(sim, type));
    completeTimers(sim);
    ok(sim, { type: 'build/move', id: other, x: o.rect.x, y: o.rect.y, rot: o.rot });
    expect(sim.state.ruins[site.id]).toEqual({ s: 'preserved', tenant: other });
    expect(sim.derived.buildingIndex.get(other)!.shell).toBe(site.id);
    completeTimers(sim);
    const away = firstSpot(sim, type);
    ok(sim, { type: 'build/move', id: other, x: away.x, y: away.y, rot: 0 });
    expect(sim.state.ruins[site.id]).toEqual({ s: 'preserved' });
    expect(sim.derived.buildingIndex.get(other)!.shell).toBeUndefined();
  });
});

function firstSpot(sim: Sim, type: 'hydrokultur' | 'depot' = 'hydrokultur'): { x: number; y: number } {
  const r = sim.content.districts.laternenviertel.rect;
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (sim.q.city.canPlace(type, x, y, 0).ok) return { x, y };
  throw new Error('no spot');
}

describe('landmarks', () => {
  it('are restored in three paid, timed stages; the last one needs a purpose', () => {
    const sim = city({ content: calm() });
    const id = HOME[0]!;
    const site = sim.derived.world.ruins.find((r) => r.landmark === id)!;
    let info = sim.q.city.landmarkInfo(id);
    expect(info).toMatchObject({ state: { stage: 0, working: false }, next: { cost: { schrott: 40 }, seconds: 30 }, remainingSec: 0, canSwitch: false, visible: true });
    expect(info.site).toBe(site);
    expect(sim.q.city.ruinInfo(site.id).landmark).toBe(id);
    expect(reason(sim, { type: 'landmark/restore', id: 'nope' as LandmarkId })).toBe('not_found');
    grant(sim, { schrott: -100000 });
    expect(sim.can({ type: 'landmark/restore', id })).toEqual({ ok: false, reason: 'cost', detail: { schrott: 40 } });
    grant(sim, { schrott: 100, bauteile: 40 });
    const wissen = sim.state.res.wissen;
    sim.drainEvents();
    ok(sim, { type: 'landmark/restore', id });
    expect(sim.state.res.schrott).toBe(60);
    expect(sim.state.landmarks[id]).toMatchObject({ stage: 0, working: true });
    expect(sim.q.city.crews().busy).toBe(1);
    expect(reason(sim, { type: 'landmark/restore', id })).toBe('busy');
    seconds(sim, 10);
    expect(sim.q.city.landmarkInfo(id).remainingSec).toBe(20);
    seconds(sim, 20);
    expect(sim.state.landmarks[id]).toMatchObject({ stage: 1, working: false });
    expect(sim.state.res.wissen).toBe(wissen + 12);
    ok(sim, { type: 'landmark/restore', id });
    seconds(sim, 60);
    expect(sim.state.landmarks[id]!.stage).toBe(2);
    expect(reason(sim, { type: 'landmark/restore', id })).toBe('invalid');
    expect(reason(sim, { type: 'landmark/switch', id })).toBe('invalid');
    ok(sim, { type: 'landmark/restore', id, purpose: 'b' });
    seconds(sim, 90);
    expect(sim.state.landmarks[id]).toMatchObject({ stage: 3, working: false, purpose: 'b' });
    expect(sim.state.res).toMatchObject({ schrott: 0, bauteile: 0 });
    // purpose b grants its effect (20 Wissen) on top of three stage rewards
    expect(sim.state.res.wissen).toBe(wissen + 36 + 20);
    const ev = sim.drainEvents();
    expect(events(ev, 'landmark/stageStarted').map((e) => e.stage)).toEqual([1, 2, 3]);
    expect(events(ev, 'landmark/stage').map((e) => e.stage)).toEqual([1, 2, 3]);
    expect(events(ev, 'landmark/restored')).toEqual([{ type: 'landmark/restored', id, purpose: 'b' }]);
    expect(events(ev, 'mods/changed').length).toBeGreaterThan(0);
    expect(sim.state.stats.landmarksRestored).toBe(1);
    expect(reason(sim, { type: 'landmark/restore', id, purpose: 'a' })).toBe('max_level');
    info = sim.q.city.landmarkInfo(id);
    expect(info.next).toBeNull();
    // switching once, for a quarter of the summed stage costs
    expect(info.canSwitch).toBe(false);
    expect(sim.can({ type: 'landmark/switch', id })).toEqual({ ok: false, reason: 'cost', detail: { schrott: 25, bauteile: 10 } });
    grant(sim, { schrott: 25, bauteile: 10 });
    expect(sim.q.city.landmarkInfo(id).canSwitch).toBe(true);
    ok(sim, { type: 'landmark/switch', id });
    expect(sim.state.landmarks[id]).toMatchObject({ purpose: 'a', switched: true });
    expect(sim.state.res).toMatchObject({ schrott: 0, bauteile: 0 });
    expect(events(sim.drainEvents(), 'landmark/switched')).toEqual([{ type: 'landmark/switched', id }]);
    expect(reason(sim, { type: 'landmark/switch', id })).toBe('limit');
    expect(reason(sim, { type: 'landmark/switch', id: 'nope' as LandmarkId })).toBe('not_found');
    expect(sim.q.city.districtInfo('laternenviertel').reclaimedShare).toBeGreaterThan(0);
  });

  it('contribute their purpose modifiers and form Verbuende', () => {
    const content = makeTestContent();
    const v = content.verbuende[0]!;
    const parts = v.parts.map((p) => p.landmark);
    const sim = rich(city({ content }));
    grant(sim, { bauteile: 20000, schrott: 20000 });
    for (const p of parts) openDistrict(sim, content.landmarks[p].district);
    expect(sim.q.city.verbuende()).toEqual([{ def: v, active: false }]);
    restore(sim, parts[0]!, 'a');
    expect(sim.derived.city.verbuende).toEqual([]);
    sim.drainEvents();
    restore(sim, parts[1]!, 'b');
    expect(sim.derived.city.verbuende).toEqual([]);
    ok(sim, { type: 'landmark/switch', id: parts[1]! });
    expect(sim.derived.city.verbuende).toEqual([v.id]);
    expect(sim.q.city.verbuende()).toEqual([{ def: v, active: true }]);
    expect(events(sim.drainEvents(), 'verbund/changed')).toEqual([{ type: 'verbund/changed', id: v.id, active: true }]);
    // survives a save round trip without announcing itself again
    const again = city({ content, load: JSON.parse(JSON.stringify(sim.snapshot())) });
    expect(again.derived.city.verbuende).toEqual([v.id]);
    expect(events(again.drainEvents(), 'verbund/changed')).toEqual([]);
    expect(raw(again).landmarks[parts[1]!]).toMatchObject({ stage: 3, purpose: 'a', switched: true });
  });
});
