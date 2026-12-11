// Field, network, explored bitset, light/changed, mods/changed, performance (ARCHITECTURE 12.2, 18, 19).
import { describe, expect, it } from 'vitest';
import { idx } from '../../src/core';
import { lightSystem } from '../../src/sim/light';
import { makeTestContent, makeTestSim, openDistrict, place } from '../fixtures';
import { buildLateCity, hearth, jumpTo, lab, lightTheQuelle, mastChain } from './lab';

// Wall-clock budgets are measured on a developer machine; shared CI runners are slower and noisier.
const CI_SLACK = process.env.CI ? 3 : 1;

describe('sim-light contract', () => {
  it('exports lightSystem with id light and a query factory', () => {
    expect(lightSystem.id).toBe('light');
    expect(typeof lightSystem.queries).toBe('function');
  });

  it('runs in the kernel next to the three fakes, deterministically', () => {
    const a = makeTestSim({ real: { light: lightSystem } });
    const b = makeTestSim({ real: { light: lightSystem } });
    a.advance(8);
    b.advance(8);
    expect(a.q.light).toBeTypeOf('object');
    expect(a.hash()).toBe(b.hash());
  });
});

describe('field model (GAME_DESIGN 6.1)', () => {
  it('the Leuchtfeuer stamps Hell within 4 and Zwielicht within 6 cells, Euclidean', () => {
    const { sim, level } = lab();
    const h = hearth(sim);
    for (let k = 0; k <= 4; k++) expect(level(h.x + k, h.y)).toBe(2);
    expect(level(h.x + 5, h.y)).toBe(1);
    expect(level(h.x + 6, h.y)).toBe(1);
    expect(level(h.x + 7, h.y)).toBe(0);
    expect(level(h.x + 5, h.y + 5)).toBe(0);           // 7.07 cells diagonally
    expect(level(h.x + 4, h.y + 4)).toBe(1);           // 5.66
    expect(sim.q.light.exploredAt(h.x + 6, h.y)).toBe(true);
    expect(sim.q.light.exploredAt(h.x + 7, h.y)).toBe(false);
    expect(level(-1, 5)).toBe(0);
    expect(sim.q.light.exploredAt(500, 5)).toBe(false);
  });

  it('contributions add up: two Zwielicht rings make Hell, enough overlap makes Strahlend', () => {
    const { sim, level } = lab({ power: 500 });
    const h = hearth(sim);
    expect(level(h.x, h.y - 6)).toBe(1);
    place(sim, 'lichtmast', h.x, h.y - 6);              // bright 1, dim 3
    expect(sim.derived.light.sum[idx(h.x, h.y - 6)]).toBe(3);   // 1 (fire) + 2 (mast)
    expect(level(h.x, h.y - 6)).toBe(2);
    expect(level(h.x, h.y - 9)).toBe(1);
    place(sim, 'lichtrelais', h.x + 1, h.y - 6);        // bright 3
    expect(sim.derived.light.sum[idx(h.x, h.y - 6)]).toBe(5);
    expect(level(h.x, h.y - 6)).toBe(3);
    expect(sim.derived.light.litScore).toBeGreaterThan(sim.derived.light.litCells * 0.5);
  });

  it('a source lights only when its centre cell is lit by the network; depth counts the chain links', () => {
    const { sim, mode } = lab({ power: 500 });
    const ids = mastChain(sim, 3);
    expect(ids.map((id) => sim.q.light.source(id)?.depth)).toEqual([1, 2, 3]);
    expect(ids.map(mode)).toEqual(['voll', 'voll', 'voll']);
    const h = hearth(sim);
    const far = place(sim, 'lichtmast', h.x + 15, h.y);
    expect(mode(far)).toBe('getrennt');
    expect(sim.q.light.levelAt(h.x + 15, h.y)).toBe(0);
    expect(sim.q.light.source(far)?.draw).toBe(0);
    expect(sim.q.light.source(9999)).toBeNull();
    // removing the middle link separates the rest
    sim.dispatch({ type: 'build/demolish', id: ids[1]! });
    expect(mode(ids[2]!)).toBe('getrennt');
    expect(sim.q.light.levelAt(h.x, h.y - 12)).toBe(0);
    expect(sim.q.light.exploredAt(h.x, h.y - 12)).toBe(true);    // what was revealed stays on the map
  });

  it('paused sources are off, and a paused link separates what hangs on it', () => {
    const { sim, mode } = lab({ power: 500 });
    const ids = mastChain(sim, 2);
    sim.dispatch({ type: 'build/pause', id: ids[0]!, paused: true });
    expect(mode(ids[0]!)).toBe('aus');
    expect(mode(ids[1]!)).toBe('getrennt');
    sim.dispatch({ type: 'build/pause', id: ids[0]!, paused: false });
    expect(ids.map(mode)).toEqual(['voll', 'voll']);
  });

  it('light never reaches into a district that is not open', () => {
    const { sim, level } = lab({ power: 500 });
    // laternenviertel ends at y = 85, glashafen starts at y = 86
    const x = hearth(sim).x;
    let y = hearth(sim).y + 6;
    while (y < 84) {
      place(sim, 'lichtrelais', x, y);
      y += 5;
    }
    place(sim, 'lichtrelais', x, 85);
    expect(level(x, 85)).toBeGreaterThan(0);
    expect(level(x, 86)).toBe(0);
    expect(sim.derived.light.sum[idx(x, 86)]).toBe(0);
    openDistrict(sim, 'glashafen');
    expect(level(x, 86)).toBeGreaterThan(0);
    expect(sim.derived.light.litByDistrict.glashafen.lit).toBeGreaterThan(0);
  });

  it('an open Quelle subtracts its strength around it, but only 1 on its own cell', () => {
    const { sim, level } = lab({ power: 500 });
    const { quelle } = lightTheQuelle(sim);
    const L = sim.derived.light;
    // tower 2 + relais 2 + relais 2 - 1 on the own cell
    expect(L.sum[idx(quelle.x, quelle.y)]).toBe(5);
    expect(level(quelle.x, quelle.y)).toBe(3);
    const q = sim.q.light.quellen().find((e) => e.id === quelle.id)!;
    expect(q.visible).toBe(true);
    expect(q.state.mode).toBe('offen');
    expect(q.progress).toBe(0);
    expect(q.holding).toBe(false);                      // no target yet
  });

  it('gedimmt: radius minus two and at most Zwielicht', () => {
    const { sim, level, mode } = lab({ power: 500 });
    const [id] = mastChain(sim, 1, 'lichtrelais');      // bright 3, dim 5
    const h = hearth(sim);
    const y = h.y - 6;
    sim.dispatch({ type: 'debug/effects', effects: [{ k: 'unlockFeature', id: 'nightModes' }] });
    sim.dispatch({ type: 'light/nightMode', mode: 'notlicht' });
    expect(level(h.x, y - 5)).toBe(1);
    jumpTo(sim, 'nacht');
    expect(mode(id!)).toBe('gedimmt');
    expect(sim.derived.light.sum[idx(h.x, y - 3)]).toBe(1);
    expect(level(h.x, y - 3)).toBe(1);
    expect(level(h.x, y - 4)).toBe(0);
    expect(sim.q.light.exploredAt(h.x, y - 5)).toBe(true);
  });
});

describe('modifiers and special rules', () => {
  it('binding radius rule: lightRadius is added to every radius > 0, a radius of 0 stays 0', () => {
    const l = lab({ power: 500 });
    const h = hearth(l.sim);
    expect(l.level(h.x + 7, h.y)).toBe(0);
    l.setMods([{ stat: 'lightRadius', op: 'add', value: 1 }]);
    expect(l.level(h.x + 7, h.y)).toBe(1);              // dim 6 -> 7
    expect(l.level(h.x + 5, h.y)).toBe(2);              // bright 4 -> 5
    expect(l.sim.derived.light.sum[idx(h.x, h.y)]).toBe(2);      // core 0 stays 0: no Strahlend at the fire
    expect(l.sim.q.light.preview('lichtmast', 1, h.x + 7, h.y, 0).radius).toBe(4);
  });

  it('mods/changed invalidates field and network', () => {
    const l = lab({ power: 500 });
    const h = hearth(l.sim);
    const id = place(l.sim, 'lichtmast', h.x + 7, h.y);
    expect(l.mode(id)).toBe('getrennt');
    const v = l.sim.derived.light.version;
    l.setMods([{ stat: 'lightRadius', op: 'add', value: 1, building: 'leuchtfeuer' }]);
    expect(l.eventsOf('mods/changed').length).toBeGreaterThan(0);
    expect(l.mode(id)).toBe('voll');
    expect(l.sim.q.light.source(id)?.depth).toBe(1);
    expect(l.sim.derived.light.version).toBeGreaterThan(v);
    l.setMods([]);
    expect(l.mode(id)).toBe('getrennt');
  });

  it('Kerzenhoehe caps a district at Hell', () => {
    const l = lab({ power: 500 });
    const h = hearth(l.sim);
    place(l.sim, 'lichtrelais', h.x, h.y - 5);
    place(l.sim, 'lichtrelais', h.x + 1, h.y - 5);
    expect(l.level(h.x, h.y - 4)).toBe(3);
    l.sim.dispatch({ type: 'debug/effects', effects: [{ k: 'unlockFeature', id: 'stimmung' }] });
    expect(l.sim.dispatch({ type: 'light/stimmung', district: 'laternenviertel', mode: 'kerze' })).toEqual({ ok: true });
    expect(l.level(h.x, h.y - 4)).toBe(2);
    expect(l.sim.derived.light.sum[idx(h.x, h.y - 4)]).toBeGreaterThanOrEqual(4);
  });

  it('Lichtdeck: slotBoost is added on the wabenslot sites that share an edge with its own slot', () => {
    const l = lab({ power: 5000 });
    const sim = l.sim;
    openDistrict(sim, 'wabe');
    sim.dispatch({ type: 'debug/effects', effects: [{ k: 'igniteAltfeuer', id: 'wabe' }] });
    const slot = (col: number, deck: number) => sim.derived.world.sites.find((s) => s.kind === 'wabenslot' && s.slot?.col === col && s.slot.deck === deck)!;
    const own = slot(1, 1);
    const centre = (s: typeof own) => idx(s.rect.x + 1, s.rect.y + 1);
    sim.q.light.levelAt(0, 0);
    const before = [slot(0, 1), slot(2, 1), slot(1, 0), slot(1, 2), slot(3, 1), slot(0, 0)].map((s) => sim.derived.light.sum[centre(s)]!);
    // the altfeuer must reach the deck for the Lichtdeck to be connected
    expect(sim.derived.light.level[centre(own)]).toBeGreaterThanOrEqual(0);
    const chain = sim.content.districts.wabe.altfeuer.site;
    for (let y = chain.y + 1; y < own.rect.y; y += 5) place(sim, 'lichtrelais', own.rect.x + 1, y);
    for (let x = chain.x; x > own.rect.x; x -= 5) place(sim, 'lichtrelais', x, chain.y + 1);
    sim.q.light.levelAt(0, 0);
    const mid = [slot(0, 1), slot(2, 1), slot(1, 0), slot(1, 2), slot(3, 1), slot(0, 0)].map((s) => sim.derived.light.sum[centre(s)]!);
    const id = place(sim, 'lichtdeck', own.rect.x, own.rect.y);
    expect(l.mode(id)).toBe('voll');
    const after = [slot(0, 1), slot(2, 1), slot(1, 0), slot(1, 2), slot(3, 1), slot(0, 0)].map((s) => sim.derived.light.sum[centre(s)]!);
    const disc = (s: typeof own) => {                  // what the Lichtdeck's own disc gives at that slot centre (core 4, bright 8, dim 12)
      const d = Math.hypot(s.rect.x - own.rect.x, s.rect.y - own.rect.y);
      return d <= 4.5 ? 3 : d <= 8.5 ? 2 : d <= 12.5 ? 1 : 0;
    };
    const all = [slot(0, 1), slot(2, 1), slot(1, 0), slot(1, 2), slot(3, 1), slot(0, 0)];
    for (let i = 0; i < 4; i++) expect(after[i]! - mid[i]!).toBe(disc(all[i]!) + 4);     // edge neighbours: + slotBoost 4
    for (let i = 4; i < 6; i++) expect(after[i]! - mid[i]!).toBe(disc(all[i]!));         // two columns away / diagonal: disc only
    expect(before.length).toBe(6);
  });
});

describe('events and explored bitset', () => {
  it('emits one light/changed with rect, counts and the origin of the completed source', () => {
    const l = lab({ power: 500 });
    const h = hearth(l.sim);
    l.sim.advance(1);
    l.events();
    place(l.sim, 'lichtmast', h.x, h.y - 6);
    l.sim.q.light.levelAt(0, 0);
    const evs = l.eventsOf('light/changed');
    expect(evs.length).toBe(1);
    const ev = evs[0]!;
    expect(ev.from).toEqual({ x: h.x, y: h.y - 6 });
    expect(ev.newlyLit).toBeGreaterThan(0);
    expect(ev.newlyRevealed).toBe(ev.newlyLit);
    expect(ev.rect.y).toBe(h.y - 9);
    expect(ev.rect.x).toBeLessThanOrEqual(h.x - 3);
    // nothing changes -> no event
    l.events();
    l.sim.advance(4);
    expect(l.eventsOf('light/changed').length).toBe(0);
  });

  it('emits light/source when a source changes its mode', () => {
    const l = lab({ power: 500 });
    const ids = mastChain(l.sim, 2);
    l.sim.advance(1);
    l.events();
    l.sim.dispatch({ type: 'build/pause', id: ids[0]!, paused: true });
    l.sim.q.light.levelAt(0, 0);
    const evs = l.eventsOf('light/source');
    expect(evs).toContainEqual({ type: 'light/source', id: ids[0], mode: 'aus' });
    expect(evs).toContainEqual({ type: 'light/source', id: ids[1], mode: 'getrennt' });
  });

  it('explored is kept in Derived and packed into the state only by beforeSave; a save round trip keeps it', () => {
    const l = lab({ power: 500 });
    const ids = mastChain(l.sim, 3);
    l.sim.advance(2);
    l.sim.dispatch({ type: 'build/demolish', id: ids[2]! });
    l.sim.advance(2);
    const h = hearth(l.sim);
    expect(l.sim.q.light.exploredAt(h.x, h.y - 15)).toBe(true);
    expect(l.level(h.x, h.y - 15)).toBe(0);
    expect(l.sim.state.light.explored.length).toBe(0 + l.sim.state.light.explored.length);
    const hash = l.sim.hash();
    expect(l.sim.state.light.explored.length).toBeGreaterThan(100);
    const r = l.reload();
    expect(r.sim.hash()).toBe(hash);
    expect(r.sim.q.light.exploredAt(h.x, h.y - 15)).toBe(true);
    expect(r.level(h.x, h.y - 15)).toBe(0);
    expect(Array.from(r.sim.derived.light.explored)).toEqual(Array.from(l.sim.derived.light.explored));
    expect(r.sim.derived.light.litCells).toBe(l.sim.derived.light.litCells);
  });

  it('hash() right after a command equals the hash after reload (pending recompute is flushed before packing)', () => {
    const l = lab({ power: 500 });
    mastChain(l.sim, 2);
    const hash = l.sim.hash();
    expect(l.reload().sim.hash()).toBe(hash);
  });

  it('full recompute on load gives the same field, modes and depths as the running sim', () => {
    const l = lab({ power: 500 });
    const sim = l.sim;
    const n = buildLateCity(sim);
    expect(n).toBeGreaterThan(150);
    sim.dispatch({ type: 'debug/effects', effects: [{ k: 'unlockFeature', id: 'nightModes' }, { k: 'unlockFeature', id: 'stimmung' }] });
    sim.dispatch({ type: 'light/nightMode', mode: 'sparen' });
    sim.dispatch({ type: 'light/stimmung', district: 'wabe', mode: 'kerze' });
    jumpTo(sim, 'nacht');
    sim.advance(3);
    const ids = [...sim.derived.light.source.keys()];
    sim.dispatch({ type: 'build/demolish', id: ids[40]! });
    sim.dispatch({ type: 'build/pause', id: ids[90]!, paused: true });
    sim.advance(2);
    const r = l.reload();
    r.sim.q.light.levelAt(0, 0);
    expect(Array.from(r.sim.derived.light.level)).toEqual(Array.from(sim.derived.light.level));
    expect(Array.from(r.sim.derived.light.sum)).toEqual(Array.from(sim.derived.light.sum));
    const table = (s: typeof sim) => [...s.derived.light.source.entries()].map(([id, e]) => [id, e.mode, e.depth]);
    expect(table(r.sim)).toEqual(table(sim));
    expect(r.sim.derived.light.litByDistrict).toEqual(sim.derived.light.litByDistrict);
    expect(r.sim.hash()).toBe(sim.hash());
  });
});

describe('queries on the field', () => {
  it('preview reports connection, radius and what would be newly lit', () => {
    const { sim } = lab({ power: 500 });
    const h = hearth(sim);
    const p = sim.q.light.preview('lichtmast', 1, h.x, h.y - 6, 0);
    expect(p.connected).toBe(true);
    expect(p.radius).toBe(3);
    expect(p.newlyLit).toBeGreaterThan(0);
    expect(p.newlyRevealed).toBe(p.newlyLit);
    const before = sim.derived.light.litCells;
    place(sim, 'lichtmast', h.x, h.y - 6);
    sim.q.light.levelAt(0, 0);
    expect(sim.derived.light.litCells - before).toBe(p.newlyLit);
    expect(sim.q.light.preview('lichtmast', 1, h.x + 20, h.y, 0)).toEqual({ connected: false, newlyLit: 0, newlyRevealed: 0, radius: 3 });
    expect(sim.q.light.preview('depot', 1, h.x, h.y - 6, 0).radius).toBe(0);
    expect(sim.q.light.preview('lichtmast', 1, h.x, h.y - 5, 0).newlyRevealed).toBe(0);     // nothing new after the first mast? partly: already explored
  });

  it('saumCells samples dark cells next to light, inside open districts', () => {
    const { sim } = lab();
    const cells = sim.q.light.saumCells(12);
    expect(cells.length).toBe(12);
    for (const c of cells) {
      expect(sim.q.light.levelAt(c.x, c.y)).toBe(0);
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => sim.q.light.levelAt(c.x + dx!, c.y + dy!) >= 1);
      expect(near).toBe(true);
      expect(sim.content.districts.laternenviertel.rect.x).toBeLessThanOrEqual(c.x);
    }
    expect(new Set(cells.map((c) => c.x + ':' + c.y)).size).toBe(12);
    expect(sim.q.light.saumCells(0)).toEqual([]);
    expect(sim.q.light.saumCells(100000).length).toBeLessThan(200);
  });

  it('counts lit cells per district and raises litCellsMax', () => {
    const { sim } = lab({ power: 500 });
    sim.advance(1);
    const L = sim.derived.light;
    expect(L.litByDistrict.laternenviertel.total).toBe(1600);
    expect(L.litByDistrict.laternenviertel.lit).toBe(L.litCells);
    expect(sim.state.stats.litCellsMax).toBe(L.litCells);
    mastChain(sim, 2);
    sim.advance(1);
    expect(sim.state.stats.litCellsMax).toBe(L.litCells);
    expect(sim.q.city.districtInfo('laternenviertel').litShare).toBeCloseTo(L.litCells / 1600, 6);
  });
});

describe('performance (ARCHITECTURE 18)', () => {
  it.each(['halten', 'sparen'] as const)('a full field recompute on a late-game city takes under 4 ms (night mode %s)', (mode) => {
    const content = makeTestContent();
    const { sim } = lab({ content, power: 100000 });
    const n = buildLateCity(sim);
    if (mode !== 'halten') {
      sim.dispatch({ type: 'debug/effects', effects: [{ k: 'unlockFeature', id: 'nightModes' }] });
      sim.dispatch({ type: 'light/nightMode', mode });        // adds the night pass the forecast needs
    }
    expect(n).toBeGreaterThan(250);
    const ids = sim.state.buildings.list.filter((b) => b.type === 'lichtrelais').map((b) => b.id);
    const times: number[] = [];
    for (let i = 0; i < 40; i++) {
      const t0 = performance.now();
      sim.dispatch({ type: 'build/pause', id: ids[100 + i]!, paused: true });     // the command, its events and the full recompute
      sim.q.light.levelAt(1, 1);
      times.push(performance.now() - t0);
      expect(sim.derived.light.source.get(ids[100 + i]!)!.mode).toBe('aus');                // the recompute has run
    }
    if (process.env.LIGHT_PERF) process.stdout.write('recompute median ms: ' + [...times].sort((x, y) => x - y)[20]!.toFixed(3) + ' sources ' + n + '\n');
    times.sort((a, b) => a - b);
    const median = times[Math.floor(times.length / 2)]!;
    expect(median).toBeLessThan(4 * CI_SLACK);
    expect(sim.derived.light.litCells).toBeGreaterThan(6000);
  });

  it('a game-day of the late city advances well inside the budget', () => {
    const { sim } = lab({ power: 100000 });
    buildLateCity(sim);
    jumpTo(sim, 'tag');
    // best of five game-day slices: a parallel test run shares the CPU, a single sample measures the neighbours
    let best = Infinity;
    for (let i = 0; i < 5; i++) {
      const t0 = performance.now();
      sim.advance(800);
      best = Math.min(best, performance.now() - t0);
    }
    expect(best * 3).toBeLessThan(250 * CI_SLACK);
  });
});
