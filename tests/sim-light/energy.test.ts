// Energy balance, night, Rückzug, forecast (ARCHITECTURE 12.2, GAME_DESIGN 5, 6.2, 6.4).
import { describe, expect, it } from 'vitest';
import { makeTestContent, openDistrict, place, releaseClock } from '../fixtures';
import { guardLayout, hearth, jumpTo, lab, mastChain, quelleContent } from './lab';

const unlock = (sim: { dispatch: (c: never) => unknown }, ...ids: string[]): void => {
  (sim.dispatch as (c: unknown) => unknown)({ type: 'debug/effects', effects: ids.map((id) => ({ k: 'unlockFeature', id })) });
};

describe('worked examples of the design document', () => {
  it('prologue: the level-1 Leuchtfeuer carries three masts, Bergungshof, Kondensator, Hydrokultur and twelve residents by day', () => {
    const l = lab();
    const sim = l.sim;
    const h = hearth(sim);
    const masts = mastChain(sim, 3);
    place(sim, 'bergungshof', h.x - 5, h.y - 4);
    place(sim, 'kondensator', h.x - 4, h.y + 2);
    place(sim, 'hydrokultur', h.x + 2, h.y + 3);
    sim.dispatch({ type: 'debug/effects', effects: [{ k: 'residents', n: 12 }] });
    sim.advance(600);                                    // the prologue clock is held in daylight
    expect(sim.clock.phase).toBe('tag');
    const e = sim.q.light.energy();
    expect(e.supply).toBe(12);
    expect(e.demand).toBeLessThanOrEqual(12);
    expect(e.buildingDemand).toBeCloseTo(2 + 1 + 2 + 12 * 0.03, 6);
    const share = sim.derived.light.litByDistrict.laternenviertel.lit / 1600;
    expect(e.lightDemand).toBeCloseTo(3 * 1.5 * (1.25 - 0.5 * share), 6);
    expect(e.lightDemand).toBeLessThanOrEqual(3 * 1.5 * 1.25);
    expect(e.shortage).toBe(false);
    expect(e.net).toBeGreaterThanOrEqual(0);
    expect(masts.map(l.mode)).toEqual(['voll', 'voll', 'voll']);
    expect(l.eventsOf('light/shortage')).toEqual([]);
    expect(sim.state.ext.light.retreat ?? 0).toBe(0);
    expect(sim.derived.energy.buildingFactor).toBe(1);
  });

  function referenceCity(opts: { banks: boolean }) {
    // GAME_DESIGN 6.4: day demand 167 E (light 97, buildings 70), night demand 215 E, night-firm generation 66 E.
    const content = makeTestContent();
    content.balance.pressureSpan = [1, 0];               // the example quotes light demand after pressure
    content.balance.softNights = 0;
    content.buildings.brennkammer.levels[0]!.generates = { e: 22, kind: 'firm' };
    const l = lab({ content });
    const sim = l.sim;
    const h = hearth(sim);
    sim.dispatch({ type: 'debug/effects', effects: [{ k: 'beaconLevel', level: 2 }] });          // 16 E
    openDistrict(sim, 'glashafen');
    sim.dispatch({ type: 'debug/effects', effects: [{ k: 'igniteAltfeuer', id: 'glashafen' }] });  // 6 E
    place(sim, 'brennkammer', 46, 48);
    place(sim, 'brennkammer', 49, 48);                   // 44 E
    const relais: number[] = [];
    for (let j = -2; j <= 2 && relais.length < 19; j++) {
      for (let i = -2; i <= 2 && relais.length < 19; i++) {
        if (i === 0 && j === 0) continue;
        relais.push(place(sim, 'lichtrelais', h.x + 5 * i, h.y + 5 * j));                          // 19 x 4 = 76
      }
    }
    const plaetze = [[2, -4], [-4, -1], [-1, 3], [-4, 3], [-4, -4]].map(([dx, dy]) => place(sim, 'laternenplatz', h.x + dx!, h.y + dy!));   // 5 x 3 = 15
    const masts = [[2, 2], [-2, 2], [2, -2], [-2, -2]].map(([dx, dy]) => place(sim, 'lichtmast', h.x + dx!, h.y + dy!));                    // 4 x 1.5 = 6
    for (let k = 0; k < 7; k++) place(sim, 'labor', 50 + 4 * k, 57);                               // 7 x 10 = 70
    for (let k = 0; k < 30; k++) place(sim, 'solarsegel', 46 + k, 80);                             // 240 E by day
    if (opts.banks) {
      for (const x of [46, 48]) {
        const id = place(sim, 'speicherbank', x, 76);
        sim.dispatch({ type: 'build/upgrade', id });     // two Speicherbaenke level 2: 1 400 Ld
      }
    }
    return { l, sim, relais, plaetze, masts };
  }

  it('the worked night of 6.4: 167 E by day, 215 E by night, 66 E night-firm, gap 149 E', () => {
    const { l, sim, relais, plaetze, masts } = referenceCity({ banks: true });
    sim.advance(1);
    expect([...relais, ...plaetze, ...masts].map(l.mode).every((m) => m === 'voll')).toBe(true);
    const e = sim.q.light.energy();
    expect(e.lightDemand).toBeCloseTo(97, 6);
    expect(e.buildingDemand).toBeCloseTo(70, 6);
    expect(e.demand).toBeCloseTo(167, 6);
    expect(e.nightDemand).toBeCloseTo(97 * 1.5 + 70, 6);         // 215.5
    expect(e.nightFirm).toBeCloseTo(66, 6);
    expect(e.capacity).toBe(1400);
    expect(e.supply).toBeCloseTo(66 + 240, 6);
    const gap = e.nightDemand - e.nightFirm;
    expect(Math.floor(gap)).toBe(149);

    // with empty stores the forecast misses the charge of the night; the rule of thumb (5 x gap) bounds it from above
    releaseClock(sim);
    jumpTo(sim, 'daemmerung');
    sim.dispatch({ type: 'debug/effects', effects: [] });
    const f = sim.q.light.forecast();
    expect(f.ok).toBe(false);
    // dusk and dawn: (97 x 1.25 + 70) - (66 + 120) for half a minute each; night: 149.5 for 3.5 minutes
    expect(f.deficitLd).toBeGreaterThan(gap * 3.5 + 2 * 0.5 * 5.25 - 6);
    expect(f.deficitLd).toBeLessThanOrEqual(gap * 3.5 + 2 * 0.5 * 5.25 + 0.01);
    expect(f.deficitLd).toBeLessThan(5 * gap);
    expect(f.deficitLd * 1 / 0.9).toBeLessThan(1400);            // "two Speicherbaenke level 2" are enough
    expect(f.emptyInSec).not.toBeNull();
    expect(l.eventsOf('light/forecast').at(-1)).toMatchObject({ ok: false });
  });

  it('the worked night holds with two level-2 Speicherbaenke and about 240 E of solar, and fails without the banks', () => {
    const { l, sim } = referenceCity({ banks: true });
    releaseClock(sim);
    sim.advance(10);
    expect(sim.q.light.forecast()).toEqual({ ok: true, deficitLd: 0, emptyInSec: null });
    sim.advance(2290);                                   // through dusk and the whole night into the dawn
    expect(sim.clock.phase).toBe('morgengrauen');
    expect(l.eventsOf('light/forecast')).toEqual([{ type: 'light/forecast', ok: true, deficitLd: 0 }]);
    expect(l.eventsOf('light/shortage')).toEqual([]);
    expect(sim.state.light.battery).toBeGreaterThan(0);
    expect(sim.state.stats.nightsHeld).toBe(1);

    const bare = referenceCity({ banks: false });
    releaseClock(bare.sim);
    bare.sim.advance(10);
    const f = bare.sim.q.light.forecast();
    expect(f.ok).toBe(false);
    expect(f.emptyInSec).toBeCloseTo((1320 - 11) / 4, 0);        // empty the moment the sun goes
    expect(bare.sim.q.light.forecastWith({ building: 'speicherbank', level: 3, district: 'laternenviertel' }).ok).toBe(true);
    bare.sim.advance(2290);
    expect(bare.l.eventsOf('light/shortage')[0]).toEqual({ type: 'light/shortage', active: true });
    expect(bare.sim.state.stats.nightsHeld ?? 0).toBe(0);
    expect(bare.sim.state.buildings.list.length).toBe(sim.state.buildings.list.length - 2);     // nothing was destroyed
  });

  it('»Sparen« takes the outer ring out of the night', () => {
    const { sim } = referenceCity({ banks: true });
    unlock(sim, 'nightModes');
    const before = sim.q.light.energy().nightDemand;
    expect(sim.dispatch({ type: 'light/nightMode', mode: 'sparen' })).toEqual({ ok: true });
    const outer = [...sim.derived.light.source.values()].filter((s) => s.depth >= 2).reduce((n, s) => n + s.spec.draw, 0);
    expect(outer).toBeGreaterThan(0);
    // the outer ring draws 40 % instead of 100 %; what hung on a dimmed source beyond its smaller disc is out for the night and draws nothing
    const saved = before - sim.q.light.energy().nightDemand;
    expect(saved).toBeGreaterThanOrEqual(outer * 1.5 * 0.6 - 1e-6);
    expect(saved).toBeLessThanOrEqual(outer * 1.5 + 1e-6);
    sim.dispatch({ type: 'light/nightMode', mode: 'notlicht' });
    expect(sim.q.light.energy().nightDemand).toBeLessThanOrEqual(70 + 97 * 1.5 * 0.4 + 1e-6);
  });

  it('the night demand the forecast counts is the demand the night really has, with night modes cutting chains', () => {
    for (const mode of ['halten', 'sparen', 'notlicht'] as const) {
      const { sim } = referenceCity({ banks: true });
      unlock(sim, 'nightModes');
      if (mode !== 'halten') sim.dispatch({ type: 'light/nightMode', mode });
      const day = sim.q.light.energy();
      const predicted = day.nightDemand - day.buildingDemand;          // light of the coming night
      releaseClock(sim);
      jumpTo(sim, 'nacht');
      sim.advance(1);
      const e = sim.q.light.energy();
      expect(sim.state.ext.light.retreat ?? 0).toBe(0);
      expect(e.lightDemand).toBeCloseTo(predicted, 6);
      expect(e.nightDemand - e.buildingDemand).toBeCloseTo(predicted, 6);
    }
  });
});

describe('demand: phase, pressure, district rules', () => {
  it('phi follows the phase; the first three nights are gentler', () => {
    const l = lab({ power: 500 });
    const sim = l.sim;
    const [id] = mastChain(sim, 1);
    sim.advance(1);
    const day = sim.q.light.source(id!)!.draw;
    const ratios: number[] = [];
    for (let n = 0; n < 4; n++) {
      jumpTo(sim, 'daemmerung');
      expect(sim.q.light.source(id!)!.draw / day).toBeCloseTo(1.25, 6);
      jumpTo(sim, 'nacht');
      ratios.push(sim.q.light.source(id!)!.draw / day);
      jumpTo(sim, 'morgengrauen');
      expect(sim.q.light.source(id!)!.draw / day).toBeCloseTo(1.25, 6);
      jumpTo(sim, 'tag');
    }
    expect(ratios.map((r) => Math.round(r * 100) / 100)).toEqual([1.25, 1.25, 1.25, 1.5]);
    expect(sim.state.light.nights).toBe(4);
    expect(sim.state.stats.nightsHeld).toBe(4);
  });

  it('pressure falls with the lit share: 1.25 at 0 % down to 0.75 at 100 %, times the district base', () => {
    const l = lab({ power: 5000 });
    const sim = l.sim;
    const share0 = sim.derived.light.litByDistrict.laternenviertel.lit / 1600;
    expect(sim.q.light.pressure('laternenviertel')).toBeCloseTo(1.25 - 0.5 * share0, 6);
    openDistrict(sim, 'sohle');
    expect(sim.q.light.pressure('sohle')).toBeCloseTo(1.3 * 1.25, 6);
    const r = sim.content.districts.laternenviertel.rect;
    l.setMods([{ stat: 'lightRadius', op: 'add', value: 40, building: 'leuchtfeuer' }]);
    expect(sim.derived.light.litByDistrict.laternenviertel.lit).toBe(r.w * r.h);
    expect(sim.q.light.pressure('laternenviertel')).toBeCloseTo(0.75, 6);
    // difficulty-style modifier
    l.setMods([{ stat: 'pressure', op: 'mul', value: 0.15 }]);
    const share = sim.derived.light.litByDistrict.laternenviertel.lit / 1600;
    expect(sim.q.light.pressure('laternenviertel')).toBeCloseTo((1.25 - 0.5 * share) * 1.15, 6);
  });

  it('Sohle: phi fixed at 1.25 and no solar yield', () => {
    const l = lab({ power: 500 });
    const sim = l.sim;
    openDistrict(sim, 'sohle');
    sim.dispatch({ type: 'debug/effects', effects: [{ k: 'igniteAltfeuer', id: 'sohle' }] });
    const s = sim.content.districts.sohle.altfeuer.site;
    const relais = place(sim, 'lichtrelais', s.x + 6, s.y + 1);
    sim.advance(1);
    const base = sim.q.light.energy().supply;
    place(sim, 'solarsegel', s.x + 4, s.y + 4);
    sim.advance(1);
    expect(sim.q.light.energy().supply).toBeCloseTo(base, 6);
    const p = sim.q.light.pressure('sohle');
    expect(sim.q.light.source(relais)!.draw).toBeCloseTo(4 * p * 1.25, 6);
    jumpTo(sim, 'nacht');
    expect(sim.q.light.source(relais)!.draw).toBeCloseTo(4 * sim.q.light.pressure('sohle') * 1.25, 6);
  });

  it('buildings draw their energy only while they work; residents draw 0.03 E each', () => {
    const l = lab({ power: 500 });
    const sim = l.sim;
    const h = hearth(sim);
    const labor = place(sim, 'labor', h.x + 2, h.y - 4);
    const post = place(sim, 'kundschafterposten', h.x - 4, h.y);          // no workers: sim-economy keeps no entry for it
    const dark = place(sim, 'kundschafterposten', h.x + 20, h.y);
    sim.advance(1);
    expect(sim.q.light.energy().buildingDemand).toBeCloseTo(10 + 1, 6);
    l.setEcon(labor, 0, 'dunkel');
    sim.advance(1);
    expect(sim.q.light.energy().buildingDemand).toBeCloseTo(1, 6);
    expect(sim.derived.energy.buildingDemand).toBeCloseTo(1, 6);
    sim.dispatch({ type: 'build/pause', id: post, paused: true });
    sim.advance(1);
    expect(sim.q.light.energy().buildingDemand).toBeCloseTo(0, 6);
    sim.dispatch({ type: 'debug/effects', effects: [{ k: 'residents', n: 100 }] });
    l.setMods([{ stat: 'buildingEnergy', op: 'mul', value: -0.5 }]);
    l.setEcon(labor, 1, 'ok');
    sim.advance(1);
    expect(sim.q.light.energy().buildingDemand).toBeCloseTo(10 * 0.5 + 3, 6);
    expect(dark).toBeGreaterThan(0);
  });

  it('lightDraw modifiers scale the draw (Kerzenhoehe: -25 % in that district)', () => {
    const l = lab({ power: 500 });
    const sim = l.sim;
    const [id] = mastChain(sim, 1);
    sim.advance(1);
    const before = sim.q.light.source(id!)!.draw;
    unlock(sim, 'stimmung');
    sim.dispatch({ type: 'light/stimmung', district: 'laternenviertel', mode: 'kerze' });
    expect(sim.q.light.source(id!)!.draw).toBeCloseTo(before * 0.75, 6);     // at once, not only after the next tick
    expect(l.ctx.stat('saumRate', 2, { district: 'laternenviertel' })).toBe(4);
    expect(l.ctx.stat('alltagChance', 0.35, { district: 'laternenviertel' })).toBeCloseTo(0.6, 6);
    expect(l.ctx.stat('zuversicht', 0, { district: 'laternenviertel' })).toBe(2);
    expect(l.ctx.stat('zuversicht', 0, { district: 'glashafen' })).toBe(0);
  });
});

describe('the draw column', () => {
  it('follows a mode change and a new source at once, with pressure and phase, even while the game stands still', () => {
    const l = lab({ power: 100 });
    const sim = l.sim;
    const ids = mastChain(sim, 2);
    releaseClock(sim);
    jumpTo(sim, 'nacht');
    sim.advance(1);
    const full = sim.q.light.source(ids[0]!)!.draw;
    expect(full).toBeGreaterThan(1.5);                    // 1.5 E x pressure x phi
    unlock(sim, 'nightModes');
    sim.dispatch({ type: 'light/nightMode', mode: 'notlicht' });
    expect(sim.q.light.source(ids[0]!)).toMatchObject({ mode: 'gedimmt' });
    const dimmed = sim.q.light.source(ids[0]!)!.draw;
    expect(dimmed).toBeGreaterThan(full * 0.4 - 1e-9);    // dimFactor; fewer lit cells raise the pressure a little
    expect(dimmed).toBeLessThan(full * 0.4 * 1.1);
    expect(sim.q.light.source(ids[1]!)).toMatchObject({ mode: 'getrennt', draw: 0 });
    const h = hearth(sim);
    const n = place(sim, 'lichtmast', h.x + 3, h.y);
    const fresh = sim.q.light.source(n)!.draw;
    sim.advance(1);
    expect(sim.q.light.source(n)!.draw).toBeCloseTo(fresh, 9);
    const total = [...sim.derived.light.source.values()].reduce((a, e) => a + e.draw, 0);
    expect(sim.q.light.energy().lightDemand).toBeCloseTo(total, 9);
  });
});

describe('generation', () => {
  it('the Leuchtfeuer always generates; generators are scaled by the efficiency sim-economy reports', () => {
    const l = lab();
    const sim = l.sim;
    const h = hearth(sim);
    sim.advance(1);
    expect(sim.q.light.energy().supply).toBe(12);
    const sail = place(sim, 'solarsegel', h.x + 2, h.y + 2);
    sim.advance(1);
    expect(sim.derived.energy.supply).toBe(20);
    l.setEcon(sail, 0.5);
    sim.advance(1);
    expect(sim.derived.energy.supply).toBe(16);
    expect(sim.q.light.energy().supply).toBe(16);
    sim.dispatch({ type: 'build/pause', id: sail, paused: true });       // the fake economy reports eff 0 for paused buildings
    l.setEcon(sail, 0, 'paused');
    sim.advance(1);
    expect(sim.derived.energy.supply).toBe(12);
    l.setMods([{ stat: 'energyFlat', op: 'add', value: 5 }, { stat: 'energyOutput', op: 'mul', value: 0.5, building: 'leuchtfeuer' }]);
    sim.advance(1);
    expect(sim.derived.energy.supply).toBe(23);
  });

  it('solar follows the phase, wind is stronger at night, on the coast and in the Anker; tides swing twice a day', () => {
    const l = lab();
    const sim = l.sim;
    const h = hearth(sim);
    const supply = () => { sim.advance(1); return sim.q.light.energy().supply - 12; };
    place(sim, 'solarsegel', h.x + 2, h.y + 2);
    expect(supply()).toBeCloseTo(8, 6);
    jumpTo(sim, 'daemmerung');
    expect(supply()).toBeCloseTo(4, 6);
    jumpTo(sim, 'nacht');
    expect(supply()).toBeCloseTo(0, 6);
    place(sim, 'windfaenger', h.x - 2, h.y + 2);
    expect(supply()).toBeCloseTo(6 * 1.3, 6);
    expect(sim.q.light.energy().nightFirm).toBeCloseTo(12 + 6 * 1.3, 6);
    jumpTo(sim, 'tag');
    expect(supply()).toBeCloseTo(8 + 6 * 0.8, 6);

    openDistrict(sim, 'glashafen');
    openDistrict(sim, 'anker');
    const g = sim.content.districts.glashafen.rect;
    const waterFrom = g.y + g.h - 10;
    const base = supply();
    place(sim, 'windfaenger', g.x + 5, waterFrom - 1);                    // a lot cell with water to its south
    expect(supply() - base).toBeCloseTo(6 * 0.8 * 1.5, 6);
    place(sim, 'windfaenger', g.x + 5, waterFrom - 3);                    // inland
    expect(supply() - base).toBeCloseTo(6 * 0.8 * 1.5 + 6 * 0.8, 6);
    const a = sim.content.districts.anker.rect;
    const base2 = supply();
    place(sim, 'windfaenger', a.x + 5, a.y + 5);
    place(sim, 'solarsegel', a.x + 7, a.y + 5);
    expect(supply() - base2).toBeCloseTo(6 * 0.8 * 1.5 + 8 * 1.25, 6);

    const base3 = supply();
    place(sim, 'gezeitenturbine', g.x + 10, waterFrom + 2);
    const tide = (supply() - base3) / 28;
    const phase = (sim.clock.tickInDay % 1200) / 1200;
    expect(tide).toBeCloseTo(0.4 + 1.2 * (phase < 0.5 ? phase * 2 : 2 - phase * 2), 6);
    expect(tide).toBeGreaterThanOrEqual(0.4);
    expect(tide).toBeLessThanOrEqual(1.6);
  });

  it('an on-demand generator on standby counts as night-firm', () => {
    const l = lab();
    const sim = l.sim;
    const h = hearth(sim);
    const id = place(sim, 'brennkammer', h.x + 2, h.y + 2);
    l.setEcon(id, 0, 'bereit');
    sim.advance(1);
    expect(sim.derived.energy.supply).toBe(12);
    expect(sim.derived.energy.nightFirm).toBe(26);
    expect(sim.q.light.energy().nightFirm).toBe(26);
    expect(sim.q.light.energy().supply).toBe(12);
  });

  it('surplus charges the Speicherbank at 90 %, shortage discharges it 1:1, never beyond its limits', () => {
    const l = lab({ power: 28 });
    const sim = l.sim;
    const h = hearth(sim);
    place(sim, 'speicherbank', h.x + 2, h.y + 2);
    sim.advance(240);
    expect(sim.q.light.energy().capacity).toBe(250);
    expect(sim.state.light.battery).toBeCloseTo(40 * 0.9, 4);
    sim.advance(240 * 10);
    expect(sim.state.light.battery).toBe(250);
    expect(sim.q.light.energy().stored).toBe(250);
    l.setMods([{ stat: 'energyFlat', op: 'add', value: -40 }]);          // net: 12 + 28 - 40 = 0
    place(sim, 'labor', h.x - 5, h.y - 5);                                // -10 E
    sim.advance(240);
    expect(sim.state.light.battery).toBeCloseTo(240, 4);
    l.setMods([{ stat: 'batteryCapacity', op: 'mul', value: -0.5 }]);
    sim.advance(1);
    expect(sim.state.light.battery).toBe(125);
    expect(sim.derived.energy.capacity).toBe(125);
  });
});

describe('Rueckzug', () => {
  function ring(n: number, power = 0) {
    const l = lab(power ? { power } : {});
    const sim = l.sim;
    const h = hearth(sim);
    const spots = [[5, 0], [-5, 0], [0, 5], [0, -5], [4, 4], [-4, -4], [4, -4], [-4, 4]];
    const ids = spots.slice(0, n).map(([dx, dy]) => place(sim, 'lichtrelais', h.x + dx!, h.y + dy!));
    return { l, sim, ids, h };
  }

  it('with empty stores sources are dimmed first, deepest and newest first, until the generation carries the rest', () => {
    const { l, sim, ids } = ring(6);
    expect(ids.map(l.mode).every((m) => m === 'voll')).toBe(true);
    sim.advance(20);
    expect(ids.map(l.mode)).toEqual(['gedimmt', 'gedimmt', 'gedimmt', 'gedimmt', 'gedimmt', 'gedimmt']);
    const e = sim.q.light.energy();
    expect(e.shortage).toBe(true);
    expect(e.demand).toBeLessThanOrEqual(e.supply + 1e-6);
    expect(sim.derived.energy.shortage).toBe(true);
    expect(l.eventsOf('light/shortage')).toEqual([{ type: 'light/shortage', active: true }]);
    expect(l.eventsOf('light/source').length).toBe(6);
    sim.advance(200);
    expect(ids.map(l.mode).every((m) => m === 'gedimmt')).toBe(true);     // stable, no flicker
    expect(l.eventsOf('light/source').length).toBe(6);
  });

  it('only when everything is dimmed are sources switched off, highest id first; roots are never touched', () => {
    const { l, sim, ids, h } = ring(8);
    sim.advance(60);
    const modes = ids.map(l.mode);
    expect(modes.includes('voll')).toBe(false);
    const off = modes.filter((m) => m === 'aus').length;
    expect(off).toBeGreaterThan(0);
    expect(off).toBeLessThan(8);
    expect(modes.slice(8 - off).every((m) => m === 'aus')).toBe(true);
    expect(modes.slice(0, 8 - off).every((m) => m === 'gedimmt')).toBe(true);
    const fire = sim.state.buildings.list.find((b) => b.type === 'leuchtfeuer')!;
    expect(l.mode(fire.id)).toBe('voll');
    expect(l.level(h.x, h.y)).toBe(2);
    expect(sim.state.buildings.list.length).toBe(10);                     // nothing is ever destroyed
    const e = sim.q.light.energy();
    expect(e.demand).toBeLessThanOrEqual(e.supply + 1e-6);
  });

  it('deepest sources go first', () => {
    const l = lab();
    const sim = l.sim;
    const ids = mastChain(sim, 5, 'lichtrelais');
    sim.advance(20);
    const modes = ids.map(l.mode);
    expect(modes[0]).toBe('voll');
    expect(modes[4]).not.toBe('voll');
    // along the chain the power never comes back once it dropped
    const rank = (m: string | undefined) => (m === 'voll' ? 0 : 1);
    for (let i = 1; i < 5; i++) expect(rank(modes[i])).toBeGreaterThanOrEqual(rank(modes[i - 1]));
  });

  it('light returns step by step once the generation carries it again', () => {
    const { l, sim, ids } = ring(6);
    sim.advance(20);
    l.events();
    l.setMods([{ stat: 'energyFlat', op: 'add', value: 100 }]);
    sim.advance(20);
    expect(ids.map(l.mode).filter((m) => m === 'voll').length).toBe(1);
    expect(l.mode(ids[0]!)).toBe('voll');                                 // reverse order: the last one dimmed returns first
    sim.advance(100);
    expect(ids.map(l.mode).every((m) => m === 'voll')).toBe(true);
    expect(l.eventsOf('light/shortage')).toEqual([{ type: 'light/shortage', active: false }]);
    expect(sim.q.light.energy().shortage).toBe(false);
  });

  it('a step does not return while the generation could not carry it (no flicker at the edge)', () => {
    const { l, sim, ids } = ring(6);
    sim.advance(20);
    const e = sim.q.light.energy();
    l.setMods([{ stat: 'energyFlat', op: 'add', value: e.demand * 1.06 - e.supply }]);    // 6 % surplus, but less than one Relais needs
    sim.advance(100);
    expect(ids.map(l.mode).every((m) => m === 'gedimmt')).toBe(true);
  });

  it('a charged battery brings the light back as well', () => {
    const { l, sim, ids, h } = ring(6);
    place(sim, 'speicherbank', h.x + 2, h.y + 2);
    sim.advance(20);
    expect(ids.map(l.mode).every((m) => m === 'gedimmt')).toBe(true);
    l.setMods([{ stat: 'energyFlat', op: 'add', value: 400 }]);
    sim.advance(20);
    l.setMods([]);
    expect(sim.state.light.battery).toBeGreaterThan(0.05 * 250);
    sim.advance(40);
    expect(ids.map(l.mode).filter((m) => m === 'voll').length).toBeGreaterThanOrEqual(2);
  });

  it('when only buildings are left they run in Sparbetrieb, never below 25 %; there is no fail state', () => {
    const { l, sim, ids, h } = ring(4);
    for (const [dx, dy] of [[-4, -5], [2, -5], [-4, 3], [2, 3], [-1, -6]]) place(sim, 'labor', h.x + dx!, h.y + dy!);   // 50 E against 12 E, all in the light of the Leuchtfeuer
    sim.advance(40);
    expect(ids.map(l.mode).every((m) => m === 'aus')).toBe(true);
    expect(sim.derived.energy.buildingFactor).toBe(0.25);
    expect(sim.q.light.energy().shortage).toBe(true);
    expect(sim.state.light.battery).toBe(0);
    sim.advance(2400);
    expect(l.level(h.x, h.y)).toBe(2);                                    // the Leuchtfeuer never goes out
    expect(sim.q.light.energy().supply).toBe(12);
    expect(sim.state.buildings.list.length).toBe(11);
    expect(sim.state.light.battery).toBeGreaterThanOrEqual(0);
    // partial: 9 of 10 E for one Labor
    for (const b of sim.state.buildings.list.filter((x) => x.type === 'labor').slice(1)) sim.dispatch({ type: 'build/demolish', id: b.id });
    sim.advance(20);
    expect(sim.derived.energy.buildingFactor).toBe(1);
    sim.advance(200);
    expect(sim.derived.energy.buildingFactor).toBeGreaterThanOrEqual(0.25);
    expect(sim.derived.energy.buildingFactor).toBeLessThanOrEqual(1);
    const r = l.reload();
    expect(r.sim.derived.energy.buildingFactor).toBe(sim.derived.energy.buildingFactor);
    expect(r.sim.derived.energy.shortage).toBe(sim.derived.energy.shortage);
  });

  it('Hueterlichter are dimmed last and are exempt from the night mode', () => {
    const l = lab({ content: quelleContent() });
    const sim = l.sim;
    unlock(sim, 'sealing', 'nightModes');
    const { a, b, u, quelle } = guardLayout(sim);
    expect(sim.q.light.guarded(a)).toBe(false);                           // no Quelle is being tended yet
    expect(sim.dispatch({ type: 'quelle/target', id: quelle.id, target: 'siegeln' })).toEqual({ ok: true });
    expect(sim.q.light.levelAt(quelle.x, quelle.y)).toBe(3);
    expect(sim.q.light.guarded(a)).toBe(true);
    expect(sim.q.light.guarded(b)).toBe(true);
    expect(u.map((id) => sim.q.light.guarded(id))).toEqual([false, false, false]);
    expect(sim.q.light.guarded(sim.state.buildings.list.find((x) => x.type === 'leuchtfeuer')!.id)).toBe(false);
    expect(sim.q.light.guarded(4242)).toBe(false);
    sim.advance(60);
    expect(l.mode(a)).toBe('voll');
    expect(l.mode(b)).toBe('voll');
    expect(u.map(l.mode).some((m) => m !== 'voll')).toBe(true);
    expect(sim.q.light.quellen().find((q) => q.id === quelle.id)!.holding).toBe(true);
    // far less power: now every unguarded source is off before a Hueterlicht is touched
    l.setMods([{ stat: 'energyFlat', op: 'add', value: -7 }]);
    sim.advance(60);
    expect(u.map(l.mode).every((m) => m === 'aus' || m === 'getrennt')).toBe(true);
    expect(l.mode(a)).not.toBe('voll');

    const n = lab({ content: quelleContent(), power: 500 });
    unlock(n.sim, 'sealing', 'nightModes');
    const g = guardLayout(n.sim);
    n.sim.dispatch({ type: 'quelle/target', id: g.quelle.id, target: 'siegeln' });
    n.sim.dispatch({ type: 'light/nightMode', mode: 'notlicht' });
    jumpTo(n.sim, 'nacht');
    expect(g.u.map(n.mode)).toEqual(['gedimmt', 'gedimmt', 'gedimmt']);
    expect([g.a, g.b].map(n.mode)).toEqual(['voll', 'voll']);
    expect(n.sim.state.stats.nightsHeld ?? 0).toBe(0);
    jumpTo(n.sim, 'morgengrauen');
    expect(g.u.map(n.mode)).toEqual(['voll', 'voll', 'voll']);
    expect(n.sim.state.stats.nightsHeld).toBe(1);                         // a night mode is not a Rueckzug
    expect(n.eventsOf('light/shortage')).toEqual([]);
  });
});

describe('night modes and forecast', () => {
  it('light/nightMode: success and rejections', () => {
    const { sim } = lab();
    expect(sim.dispatch({ type: 'light/nightMode', mode: 'sparen' })).toEqual({ ok: false, reason: 'locked' });
    unlock(sim, 'nightModes');
    expect(sim.dispatch({ type: 'light/nightMode', mode: 'halten' })).toEqual({ ok: false, reason: 'nothing' });
    expect(sim.dispatch({ type: 'light/nightMode', mode: 'dunkel' as never })).toEqual({ ok: false, reason: 'invalid' });
    expect(sim.can({ type: 'light/nightMode', mode: 'sparen' })).toEqual({ ok: true });
    expect(sim.state.light.nightMode).toBe('halten');
    expect(sim.dispatch({ type: 'light/nightMode', mode: 'sparen' })).toEqual({ ok: true });
    expect(sim.state.light.nightMode).toBe('sparen');
  });

  it('Sparen dims from depth 2 at night only, Notlicht from depth 1', () => {
    const l = lab({ power: 500 });
    const sim = l.sim;
    unlock(sim, 'nightModes');
    const ids = mastChain(sim, 3);
    sim.dispatch({ type: 'light/nightMode', mode: 'sparen' });
    expect(ids.map(l.mode)).toEqual(['voll', 'voll', 'voll']);
    jumpTo(sim, 'nacht');
    expect(l.mode(ids[0]!)).toBe('voll');
    expect(l.mode(ids[1]!)).toBe('gedimmt');
    sim.dispatch({ type: 'light/nightMode', mode: 'notlicht' });
    expect(l.mode(ids[0]!)).toBe('gedimmt');
    sim.dispatch({ type: 'light/nightMode', mode: 'halten' });
    expect(ids.map(l.mode)).toEqual(['voll', 'voll', 'voll']);
  });

  it('forecast: ok with enough stores, otherwise deficit and the time until they are empty', () => {
    const l = lab();
    const sim = l.sim;
    const h = hearth(sim);
    releaseClock(sim);
    mastChain(sim, 2);
    for (let k = 0; k < 4; k++) place(sim, 'solarsegel', h.x + 2 + k, h.y + 2);
    sim.advance(2);
    expect(sim.q.light.forecast()).toEqual({ ok: true, deficitLd: 0, emptyInSec: null });      // two masts fit under 12 E even at night
    const relais = place(sim, 'lichtrelais', h.x, h.y + 5);
    const tower = place(sim, 'lichtbogenturm', h.x - 5, h.y + 2);
    sim.advance(2);
    const f = sim.q.light.forecast();
    expect(f.ok).toBe(false);
    expect(f.deficitLd).toBeGreaterThan(0);
    expect(f.emptyInSec).toBeGreaterThan(300);
    expect(sim.derived.energy.nightForecast.ok).toBe(true);                // refreshed every 20 ticks ...
    sim.advance(20);
    expect(sim.derived.energy.nightForecast.ok).toBe(false);               // ... like this
    expect(sim.derived.energy.nightForecast.deficitLd).toBeCloseTo(sim.q.light.forecast().deficitLd, 0);
    // previews
    const worse = sim.q.light.forecastWith({ building: 'lichtbogenturm', level: 1, district: 'laternenviertel' });
    expect(worse.deficitLd).toBeGreaterThan(f.deficitLd);
    const less = sim.q.light.forecastWith({ building: 'lichtbogenturm', level: 1, district: 'laternenviertel', remove: true });
    expect(less.deficitLd).toBeLessThan(f.deficitLd);
    expect(sim.q.light.forecastWith({ building: 'speicherbank', level: 2, district: 'laternenviertel' }).ok).toBe(true);
    expect(sim.q.light.forecastWith({ building: 'geothermiesonde', level: 1, district: 'laternenviertel' }).ok).toBe(true);
    expect(sim.q.light.forecastWith({ building: 'labor', level: 1, district: 'laternenviertel' }).deficitLd).toBeGreaterThan(f.deficitLd);
    expect(sim.q.light.forecastWith({ building: 'solarsegel', level: 1, district: 'laternenviertel' }).deficitLd).toBeLessThanOrEqual(f.deficitLd);   // the sun does not help at night
    expect(sim.q.light.forecastWith({ building: 'nope' as never, level: 1, district: 'laternenviertel' }).deficitLd).toBeCloseTo(f.deficitLd, 6);
    // during the night the forecast covers the rest of it; in the dawn it looks at the next night
    jumpTo(sim, 'nacht');
    const night = sim.q.light.forecast();
    expect(night.ok).toBe(false);
    expect(night.emptyInSec).toBe(0);
    jumpTo(sim, 'morgengrauen');
    const next = sim.q.light.forecast();
    expect(next.ok).toBe(false);
    expect(next.emptyInSec).toBeGreaterThan(300);
    expect(relais + tower).toBeGreaterThan(0);
  });

  it('holdsTonight tells whether the Rueckzug will reach the Hueterlichter of a Quelle', () => {
    const l = lab({ content: quelleContent(), power: 14 });
    const sim = l.sim;
    unlock(sim, 'sealing');
    releaseClock(sim);
    const { quelle } = guardLayout(sim);
    const entry = () => sim.q.light.quellen().find((q) => q.id === quelle.id)!;
    expect(entry().holdsTonight).toBe(true);                               // not tended: nothing to hold
    sim.dispatch({ type: 'quelle/target', id: quelle.id, target: 'siegeln' });
    sim.advance(2);
    const f = sim.q.light.forecast();
    expect(f.ok).toBe(false);                                              // the night needs more than there is ...
    expect(entry().holdsTonight).toBe(true);                               // ... but dimming the three far Relais is enough
    l.setMods([{ stat: 'energyFlat', op: 'add', value: -22 }]);
    expect(entry().holdsTonight).toBe(false);
  });
});
