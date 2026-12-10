// Megaprojects, deeds, the standing order, Wunder and Wunderteile (ARCHITECTURE 12.1).
import { describe, expect, it } from 'vitest';
import { MEGAPROJECT_IDS } from '../../src/core';
import type { MegaprojectId } from '../../src/core';
import { completeTimers, grant, openDistrict, unlock } from '../fixtures';
import { build, calm, city, events, ok, raw, reason, seconds, spot } from './lab';

const MP: MegaprojectId = 'mp_altfeuer';

describe('megaprojects', () => {
  it('megaproject/deliver moves what storage holds and completes a stage', () => {
    const sim = city({ content: calm() });
    const info = sim.q.city.megaprojectInfo(MP);
    expect(info).toMatchObject({ state: { stage: 0 }, done: false, available: true, need: { schrott: 60, bauteile: 10 }, deliverable: {}, deed: null });
    expect(info.site).toMatchObject({ id: MP, kind: 'megaproject', district: 'laternenviertel' });
    expect(sim.q.city.activeMegaproject()).toBe(MP);
    expect(reason(sim, { type: 'megaproject/deliver', id: 'nope' as MegaprojectId })).toBe('not_found');
    expect(reason(sim, { type: 'megaproject/deliver', id: MP })).toBe('nothing');
    expect(reason(sim, { type: 'megaproject/deliver', id: MP, parts: 1 })).toBe('invalid');
    expect(reason(sim, { type: 'megaproject/deliver', id: MP, parts: -1 })).toBe('invalid');
    const harbour = sim.content.districts.glashafen.megaproject;
    expect(reason(sim, { type: 'megaproject/deliver', id: harbour })).toBe('district_closed');
    expect(reason(sim, { type: 'megaproject/pin', id: harbour })).toBe('requirements');
    openDistrict(sim, 'glashafen');
    expect(reason(sim, { type: 'megaproject/deliver', id: harbour })).toBe('requirements');
    expect(sim.q.city.megaprojectInfo(harbour).available).toBe(false);
    grant(sim, { schrott: 30 });
    expect(sim.q.city.megaprojectInfo(MP).deliverable).toEqual({ schrott: 30 });
    sim.drainEvents();
    ok(sim, { type: 'megaproject/deliver', id: MP });
    expect(sim.state.res.schrott).toBe(0);
    expect(sim.state.megaprojects.progress[MP]).toMatchObject({ stage: 0, delivered: { schrott: 30 } });
    expect(events(sim.drainEvents(), 'megaproject/delivered')).toEqual([{ type: 'megaproject/delivered', id: MP, bundle: { schrott: 30 }, parts: 0 }]);
    expect(sim.q.city.megaprojectInfo(MP).need).toEqual({ schrott: 30, bauteile: 10 });
    grant(sim, { schrott: 100, bauteile: 100 });
    ok(sim, { type: 'megaproject/deliver', id: MP });
    expect(sim.state.res).toMatchObject({ schrott: 70, bauteile: 90 });
    expect(sim.state.megaprojects.progress[MP]).toEqual({ stage: 1, delivered: {}, partsUsed: 0 });
    const ev = sim.drainEvents();
    expect(events(ev, 'megaproject/stage')).toEqual([{ type: 'megaproject/stage', id: MP, stage: 1 }]);
    expect(events(ev, 'megaproject/completed')).toEqual([]);
    // the stage effect raised the Leuchtfeuer
    const beacon = sim.state.buildings.list.find((b) => b.type === 'leuchtfeuer')!;
    expect(beacon.level).toBe(2);
    expect(events(ev, 'building/completed')).toEqual([{ type: 'building/completed', id: beacon.id, level: 2 }]);
  });

  it('a stage with a deed completes once delivery and deed are both there, in either order', () => {
    const sim = city({ content: calm() });
    grant(sim, { schrott: 1000, bauteile: 1000 });
    ok(sim, { type: 'megaproject/deliver', id: MP });
    expect(sim.q.city.megaprojectInfo(MP).deed).toEqual({ key: 'mega.mp_altfeuer.deed.2', done: false, focus: { k: 'building', id: 'archiv' } });
    ok(sim, { type: 'megaproject/deliver', id: MP });
    expect(sim.state.megaprojects.progress[MP]).toMatchObject({ stage: 1, delivered: { bauteile: 30 } });
    expect(reason(sim, { type: 'megaproject/deliver', id: MP })).toBe('requirements');
    expect(sim.q.city.crews().total).toBe(2);
    seconds(sim, 3);
    sim.drainEvents();
    unlock(sim, 'archiv');
    build(sim, 'archiv', spot(sim, 'archiv'));
    seconds(sim, 2);
    expect(events(sim.drainEvents(), 'megaproject/deed')).toEqual([]);
    completeTimers(sim);
    seconds(sim, 1);
    const ev = sim.drainEvents();
    expect(events(ev, 'megaproject/deed')).toEqual([{ type: 'megaproject/deed', id: MP, stage: 2 }]);
    expect(events(ev, 'megaproject/stage')).toEqual([{ type: 'megaproject/stage', id: MP, stage: 2 }]);
    expect(events(ev, 'megaproject/completed')).toEqual([{ type: 'megaproject/completed', id: MP }]);
    expect(events(ev, 'unlock/feature').map((e) => e.id)).toContain('stars');
    expect(sim.q.city.megaprojectInfo(MP)).toMatchObject({ done: true, need: {}, deed: null });
    expect(reason(sim, { type: 'megaproject/deliver', id: MP })).toBe('max_level');
    expect(reason(sim, { type: 'megaproject/pin', id: MP })).toBe('max_level');
    expect(sim.q.city.activeMegaproject()).toBeNull();
    // the stage carries crews +1: the city reacts to mods/changed
    expect(events(ev, 'mods/changed').length).toBeGreaterThan(0);
    expect(sim.q.city.crews().total).toBe(3);
    expect(sim.derived.city.crews.total).toBe(3);
  });

  it('announces a deed done before the delivery exactly once', () => {
    const sim = city({ content: calm() });
    grant(sim, { schrott: 1000, bauteile: 1000 });
    unlock(sim, 'archiv');
    build(sim, 'archiv', spot(sim, 'archiv'));
    completeTimers(sim);
    ok(sim, { type: 'megaproject/deliver', id: MP });
    seconds(sim, 5);
    const ev = sim.drainEvents();
    expect(events(ev, 'megaproject/deed').length).toBe(1);
    expect(sim.q.city.megaprojectInfo(MP).deed).toMatchObject({ done: true });
    const again = city({ content: sim.content, load: JSON.parse(JSON.stringify(sim.snapshot())) });
    again.advance(20);
    expect(events(again.drainEvents(), 'megaproject/deed')).toEqual([]);
    ok(again, { type: 'megaproject/deliver', id: MP });
    expect(again.state.megaprojects.progress[MP]!.stage).toBe(2);
  });

  it('megaproject/pin lets everything above 90 % of a cap flow into the project', () => {
    const sim = city({ content: calm() });
    expect(reason(sim, { type: 'megaproject/pin', id: null })).toBe('nothing');
    expect(reason(sim, { type: 'megaproject/pin', id: 'nope' as MegaprojectId })).toBe('not_found');
    ok(sim, { type: 'megaproject/pin', id: MP });
    expect(sim.state.megaprojects.pinned).toBe(MP);
    expect(reason(sim, { type: 'megaproject/pin', id: MP })).toBe('nothing');
    const cap = sim.q.economy.resource('schrott').cap;
    grant(sim, { schrott: 0.9 * cap - 5, bauteile: 0.9 * sim.q.economy.resource('bauteile').cap });
    seconds(sim, 3);
    expect(sim.state.megaprojects.progress[MP]).toBeUndefined();
    expect(sim.derived.city.flows).toEqual({});
    grant(sim, { schrott: 25, bauteile: 4 });
    seconds(sim, 2);
    expect(sim.state.megaprojects.progress[MP]).toMatchObject({ stage: 0, delivered: { schrott: 20, bauteile: 4 } });
    expect(sim.state.res.schrott).toBeCloseTo(0.9 * cap, 6);
    expect(sim.derived.city.flows).toEqual({ schrott: 20, bauteile: 4 });
    // the flow average covers one minute
    seconds(sim, 61);
    expect(sim.derived.city.flows).toEqual({});
    grant(sim, { schrott: 100, bauteile: 100 });
    seconds(sim, 1);
    expect(sim.state.megaprojects.progress[MP]).toMatchObject({ stage: 1 });
    seconds(sim, 1);
    expect(sim.state.megaprojects.progress[MP]).toMatchObject({ stage: 1, delivered: { bauteile: 30 } });
    ok(sim, { type: 'megaproject/pin', id: null });
    expect(sim.state.megaprojects.pinned).toBeNull();
    // a finished project unpins itself
    ok(sim, { type: 'megaproject/pin', id: MP });
    unlock(sim, 'archiv');
    build(sim, 'archiv', spot(sim, 'archiv'));
    completeTimers(sim);
    seconds(sim, 1);
    expect(sim.state.megaprojects.progress[MP]!.stage).toBe(2);
    expect(sim.state.megaprojects.pinned).toBeNull();
  });
});

describe('Wunder', () => {
  const wunder = MEGAPROJECT_IDS.find((id) => id !== MP && !id.startsWith('mp_')) ?? MEGAPROJECT_IDS[7]!;

  it('opens after the ending, takes Wunderteile and grows a fixed building stage by stage', () => {
    const sim = city({ content: calm() });
    const def = sim.content.megaprojects[wunder];
    expect(def).toMatchObject({ kind: 'wunder', district: 'laternenviertel' });
    expect(sim.q.city.megaprojectInfo(wunder)).toMatchObject({ available: false, parts: { have: 0, usable: 0, sharePerPart: 0.05 } });
    expect(sim.q.city.megaprojectInfo(wunder).site.kind).toBe('wunder');
    expect(reason(sim, { type: 'megaproject/deliver', id: wunder })).toBe('requirements');
    expect(reason(sim, { type: 'district/gewand', district: 'laternenviertel', on: true })).toBe('requirements');
    expect(reason(sim, { type: 'district/gewand', district: 'lichthof', on: true })).toBe('invalid');
    raw(sim).story.ending = 'waechter';
    expect(sim.q.city.megaprojectInfo(wunder).available).toBe(true);
    sim.drainEvents();
    ok(sim, { type: 'debug/effects', effects: [{ k: 'wunderteil', n: 8 }, { k: 'wunderteil', n: 0 }] });
    expect(sim.state.megaprojects.parts).toBe(8);
    expect(events(sim.drainEvents(), 'wunderteil/found')).toEqual([{ type: 'wunderteil/found', n: 8 }]);
    expect(sim.q.city.megaprojectInfo(wunder).parts).toEqual({ have: 8, usable: 6, sharePerPart: 0.05 });
    expect(reason(sim, { type: 'megaproject/deliver', id: wunder, parts: 7 })).toBe('limit');
    expect(reason(sim, { type: 'megaproject/deliver', id: wunder, parts: 1.5 })).toBe('invalid');
    ok(sim, { type: 'megaproject/deliver', id: wunder, parts: 2 });
    const st = sim.state.megaprojects.progress[wunder]!;
    expect(st.partsUsed).toBe(2);
    expect(st.delivered.legierung).toBeCloseTo(20, 6);
    expect(st.delivered.photonik).toBeCloseTo(5, 6);
    expect(sim.state.megaprojects.parts).toBe(6);
    expect(sim.q.city.megaprojectInfo(wunder).parts).toEqual({ have: 6, usable: 4, sharePerPart: 0.05 });
    ok(sim, { type: 'megaproject/deliver', id: wunder, parts: 4 });
    expect(sim.state.megaprojects.progress[wunder]!.delivered.legierung).toBeCloseTo(60, 6);
    expect(reason(sim, { type: 'megaproject/deliver', id: wunder, parts: 1 })).toBe('limit');
    grant(sim, { legierung: 100000, photonik: 100000 });
    sim.drainEvents();
    ok(sim, { type: 'megaproject/deliver', id: wunder });
    expect(sim.state.megaprojects.progress[wunder]).toEqual({ stage: 1, delivered: {}, partsUsed: 0 });
    const b = sim.state.buildings.list.find((x) => x.type === 'wunder')!;
    expect(b).toMatchObject({ site: wunder, level: 1, variant: 0, state: 'active' });
    expect(events(sim.drainEvents(), 'building/completed')).toEqual([{ type: 'building/completed', id: b.id, level: 1 }]);
    expect(reason(sim, { type: 'build/demolish', id: b.id })).toBe('protected');
    expect(reason(sim, { type: 'build/move', id: b.id, x: 1, y: 1, rot: 0 })).toBe('protected');
    expect(reason(sim, { type: 'build/upgrade', id: b.id })).toBe('protected');
    expect(reason(sim, { type: 'build/convert', id: b.id })).toBe('invalid');
    ok(sim, { type: 'megaproject/deliver', id: wunder });
    expect(b.level).toBe(2);
    expect(reason(sim, { type: 'district/gewand', district: 'laternenviertel', on: true })).toBe('requirements');
    ok(sim, { type: 'megaproject/deliver', id: wunder });
    expect(b.level).toBe(3);
    sim.drainEvents();
    expect(reason(sim, { type: 'district/gewand', district: 'laternenviertel', on: false })).toBe('nothing');
    ok(sim, { type: 'district/gewand', district: 'laternenviertel', on: true });
    expect(sim.state.districts.laternenviertel.gewand).toBe(true);
    expect(events(sim.drainEvents(), 'style/changed').length).toBe(1);
    ok(sim, { type: 'megaproject/deliver', id: wunder });
    ok(sim, { type: 'megaproject/deliver', id: wunder });
    expect(b.level).toBe(5);
    expect(sim.q.city.megaprojectInfo(wunder).done).toBe(true);
    expect(events(sim.drainEvents(), 'megaproject/completed')).toEqual([{ type: 'megaproject/completed', id: wunder }]);
    expect(sim.state.buildings.list.filter((x) => x.type === 'wunder').length).toBe(1);
  });
});
