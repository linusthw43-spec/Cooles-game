// Districts: sighting, opening, Altfeuer, fixed buildings from effects, Praegung, accents (ARCHITECTURE 12.1).
import { describe, expect, it } from 'vitest';
import type { DistrictId, Effect, Sim } from '../../src/core';
import { makeTestContent, openDistrict, unlock } from '../fixtures';
import { city, events, labLight, ok, raw, reason } from './lab';

const fx = (sim: Sim, ...effects: Effect[]): void => ok(sim, { type: 'debug/effects', effects });

describe('districts', () => {
  it('are sighted, opened and get their Altfeuer through effects', () => {
    const sim = city();
    sim.drainEvents();
    expect(sim.state.districts.glashafen.state).toBe('hidden');
    fx(sim, { k: 'sightDistrict', id: 'glashafen' }, { k: 'sightDistrict', id: 'glashafen' });
    expect(sim.state.districts.glashafen.state).toBe('sighted');
    fx(sim, { k: 'openDistrict', id: 'glashafen' }, { k: 'openDistrict', id: 'glashafen' }, { k: 'sightDistrict', id: 'glashafen' });
    expect(sim.state.districts.glashafen.state).toBe('open');
    fx(sim, { k: 'igniteAltfeuer', id: 'glashafen' }, { k: 'igniteAltfeuer', id: 'glashafen' });
    expect(sim.state.districts.glashafen.altfeuer).toBe(true);
    const site = sim.derived.world.sites.find((s) => s.id === 'altfeuer_glashafen')!;
    const fire = sim.state.buildings.list.filter((b) => b.type === 'altfeuer');
    expect(fire.length).toBe(1);
    expect(fire[0]).toMatchObject({ site: site.id, x: site.rect.x, y: site.rect.y, level: 1, state: 'active' });
    const ev = sim.drainEvents();
    expect(events(ev, 'district/sighted')).toEqual([{ type: 'district/sighted', id: 'glashafen' }]);
    expect(events(ev, 'district/opened')).toEqual([{ type: 'district/opened', id: 'glashafen' }]);
    expect(events(ev, 'district/altfeuer')).toEqual([{ type: 'district/altfeuer', id: 'glashafen' }]);
    expect(events(ev, 'building/completed').map((e) => e.id)).toEqual([fire[0]!.id]);
    const info = sim.q.city.districtInfo('glashafen');
    expect(info.state).toMatchObject({ state: 'open', altfeuer: true });
    expect(info.ruins.total).toBe(sim.derived.world.ruins.filter((r) => r.district === 'glashafen' && !r.landmark).length);
    expect(info.reclaimedShare).toBe(0);
  });

  it('places stations, the Kranzempfaenger and the beacon level on effects', () => {
    const sim = city();
    fx(sim, { k: 'placeFixed', building: 'bahnstation', site: 'bahnstation_glashafen' });
    fx(sim, { k: 'placeFixed', building: 'bahnstation', site: 'bahnstation_glashafen' });
    fx(sim, { k: 'placeFixed', building: 'bahnstation', site: 'station_sohle' });
    fx(sim, { k: 'placeFixed', building: 'bahnstation', site: 'somewhere' });
    fx(sim, { k: 'placeFixed', building: 'kranzempfaenger', site: 'kranzempfaenger' });
    const stations = sim.state.buildings.list.filter((b) => b.type === 'bahnstation');
    expect(stations.map((b) => b.site).slice(0, 2)).toEqual(['bahnstation_glashafen', 'bahnstation_sohle']);
    expect(stations.length).toBe(3);
    expect(new Set(stations.map((b) => b.site)).size).toBe(3);
    const kranz = sim.state.buildings.list.find((b) => b.type === 'kranzempfaenger')!;
    expect(kranz.site).toBe('kranzempfaenger');
    // a station draws energy and has workers: it may be paused, never removed
    expect(reason(sim, { type: 'build/pause', id: stations[0]!.id, paused: true })).toBe('ok');
    expect(reason(sim, { type: 'build/demolish', id: stations[0]!.id })).toBe('protected');
    for (let n = 0; n < 4; n++) fx(sim, { k: 'placeFixed', building: 'bahnstation', site: 'x' + n });
    expect(sim.state.buildings.list.filter((b) => b.type === 'bahnstation').length).toBe(4);
    sim.drainEvents();
    fx(sim, { k: 'beaconLevel', level: 4 }, { k: 'beaconLevel', level: 4 });
    const beacon = sim.state.buildings.list.find((b) => b.type === 'leuchtfeuer')!;
    expect(beacon.level).toBe(4);
    expect(events(sim.drainEvents(), 'building/completed')).toEqual([{ type: 'building/completed', id: beacon.id, level: 4 }]);
    fx(sim, { k: 'beaconLevel', level: 99 });
    expect(beacon.level).toBe(5);
  });

  it('district/praegung needs half the district lit and may be changed once per game-day', () => {
    const light = labLight();
    const sim = city({ real: { light: light.system } });
    const a = { type: 'district/praegung', district: 'laternenviertel', praegung: 'laternenviertel_werkbank' } as const;
    const b = { type: 'district/praegung', district: 'laternenviertel', praegung: 'laternenviertel_abendmarkt' } as const;
    expect(reason(sim, a)).toBe('locked');
    unlock(sim, 'praegung');
    expect(reason(sim, { ...a, district: 'nope' as DistrictId })).toBe('invalid');
    expect(reason(sim, { ...a, district: 'glashafen' })).toBe('district_closed');
    openDistrict(sim, 'glashafen');
    expect(reason(sim, { ...a, district: 'glashafen' })).toBe('invalid');
    expect(reason(sim, { ...a, praegung: 'nope' })).toBe('invalid');
    sim.derived.light.litByDistrict.laternenviertel = { lit: 40, total: 100 };
    expect(reason(sim, a)).toBe('requirements');
    expect(sim.q.city.districtInfo('laternenviertel')).toMatchObject({ litShare: 0.4, canChoosePraegung: { ok: false, reason: 'requirements' } });
    sim.derived.light.litByDistrict.laternenviertel = { lit: 50, total: 100 };
    const info = sim.q.city.districtInfo('laternenviertel');
    expect(info).toMatchObject({ litShare: 0.5, canChoosePraegung: { ok: true } });
    expect(info.praegungen).toEqual(['laternenviertel_werkbank', 'laternenviertel_abendmarkt']);
    expect(light.ctx!.stat('zuversicht', 0, { district: 'laternenviertel' })).toBe(0);
    sim.drainEvents();
    ok(sim, b);
    expect(sim.state.districts.laternenviertel).toMatchObject({ praegung: b.praegung, praegungDay: 0 });
    const ev = sim.drainEvents();
    expect(events(ev, 'district/praegung')).toEqual([{ type: 'district/praegung', id: 'laternenviertel' }]);
    expect(events(ev, 'style/changed').length).toBe(1);
    expect(events(ev, 'mods/changed').length).toBe(1);
    expect(light.ctx!.stat('zuversicht', 0, { district: 'laternenviertel' })).toBe(2);
    expect(reason(sim, b)).toBe('nothing');
    expect(reason(sim, a)).toBe('cooldown');
    expect(sim.q.city.districtInfo('laternenviertel').canChoosePraegung).toEqual({ ok: false, reason: 'cooldown' });
    // the next game-day it may be chosen again
    ok(sim, { type: 'debug/effects', effects: [{ k: 'clock', hold: false }] });
    sim.advance(2400);
    sim.derived.light.litByDistrict.laternenviertel = { lit: 50, total: 100 };
    expect(sim.clock.day).toBe(1);
    ok(sim, a);
    expect(sim.state.districts.laternenviertel).toMatchObject({ praegung: a.praegung, praegungDay: 1 });
    expect(light.ctx!.stat('zuversicht', 0, { district: 'laternenviertel' })).toBe(0);
    expect(light.ctx!.stat('output', 1, { district: 'laternenviertel', category: 'produktion' })).toBeCloseTo(1.05, 6);
  });

  it('district/accent and style/accent colour the city', () => {
    const sim = city();
    const cmd = { type: 'district/accent', district: 'laternenviertel', accent: 2 } as const;
    expect(reason(sim, cmd)).toBe('locked');
    unlock(sim, 'accentColors');
    expect(reason(sim, { ...cmd, district: 'nope' as DistrictId })).toBe('invalid');
    expect(reason(sim, { ...cmd, district: 'glashafen' })).toBe('district_closed');
    expect(reason(sim, { ...cmd, accent: 99 })).toBe('invalid');
    expect(reason(sim, { ...cmd, accent: 1.5 })).toBe('invalid');
    expect(reason(sim, { ...cmd, accent2: 99 })).toBe('invalid');
    expect(reason(sim, { ...cmd, accent2: 3 })).toBe('locked');
    sim.drainEvents();
    ok(sim, cmd);
    expect(sim.state.districts.laternenviertel.accent).toBe(2);
    unlock(sim, 'gradients');
    expect(reason(sim, { ...cmd, accent: null, accent2: 3 })).toBe('invalid');
    ok(sim, { ...cmd, accent2: 3 });
    expect(sim.state.districts.laternenviertel).toMatchObject({ accent: 2, accent2: 3 });
    ok(sim, { ...cmd, accent: 4 });
    expect(sim.state.districts.laternenviertel).toMatchObject({ accent: 4, accent2: 3 });
    ok(sim, { ...cmd, accent: null });
    expect(sim.state.districts.laternenviertel).toMatchObject({ accent: null, accent2: null });
    expect(reason(sim, { type: 'style/accent', accent: 99 })).toBe('invalid');
    expect(reason(sim, { type: 'style/accent', accent: null as unknown as number })).toBe('invalid');
    ok(sim, { type: 'style/accent', accent: 5 });
    expect(sim.state.style.accent).toBe(5);
    expect(events(sim.drainEvents(), 'style/changed').length).toBe(5);
  });

  it('contributes the modifiers of open districts only', () => {
    const content = makeTestContent();
    content.districts.glashafen.mods = [{ stat: 'crews', op: 'add', value: 2 }];
    content.districts.laternenviertel.mods = [
      { stat: 'buildTime', op: 'mul', value: -0.5, district: 'laternenviertel' }, { stat: 'buildCost', op: 'mul', value: 1, category: 'versorgung' },
    ];
    const sim = city({ content });
    expect(sim.q.city.crews().total).toBe(2);
    expect(sim.q.city.buildCost('hydrokultur')).toEqual({ schrott: 70 });
    expect(sim.q.city.buildCost('depot')).toEqual({ schrott: 25 });
    ok(sim, { type: 'debug/grant', bundle: { schrott: 1000 } });
    const r = content.districts.laternenviertel.rect;
    let at: { x: number; y: number } | null = null;
    for (let y = r.y; y < r.y + r.h && !at; y++) for (let x = r.x; x < r.x + r.w && !at; x++) if (sim.q.city.canPlace('hydrokultur', x, y, 0).ok) at = { x, y };
    ok(sim, { type: 'build/place', building: 'hydrokultur', x: at!.x, y: at!.y, rot: 0 });
    // double cost for the category, half the time in this district
    expect(sim.state.res.schrott).toBe(1000 - 70);
    expect(sim.q.city.timer(sim.state.buildings.nextId - 1)).toMatchObject({ totalSec: 10 });
    sim.drainEvents();
    openDistrict(sim, 'glashafen');
    sim.tick();
    expect(events(sim.drainEvents(), 'mods/changed').length).toBeGreaterThan(0);
    expect(sim.q.city.crews().total).toBe(4);
    expect(raw(sim).districts.glashafen.state).toBe('open');
  });
});
