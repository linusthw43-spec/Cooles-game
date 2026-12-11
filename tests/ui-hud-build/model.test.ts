// Pure HUD view models: chip numbers, the day arc, alert aggregation, overlays, build menu cards and lock reasons, prompts.
import { describe, expect, it } from 'vitest';
import { DAY_TICKS, PHASE_START } from '../../src/core';
import type { BuildingId } from '../../src/core';
import { ALERTS_MAX, ALERT_ORDER, arcModel, arcPath, availableOverlays, buildCards, buildTabs, bundleRows, computeAlerts, fmtChip, lockReason, repeatStep, ringCells, suggestAccents, suggestName } from '../../src/ui/hud/model';
import type { AlertInput, BuildEntry } from '../../src/ui/hud/model';
import { makeTestContent } from '../fixtures';

describe('fmtChip', () => {
  it('keeps chips short', () => {
    expect(fmtChip(0, false)).toBe('0');
    expect(fmtChip(-4, false)).toBe('0');
    expect(fmtChip(12.9, false)).toBe('12');
    expect(fmtChip(9999, false)).toBe('9.999');
    expect(fmtChip(12345, false)).toBe('12,3k');
    expect(fmtChip(999, true)).toBe('999');
    expect(fmtChip(1250, true)).toBe('1,2k');
    expect(fmtChip(123456, true)).toBe('123k');
    expect(fmtChip(2_345_678, true)).toBe('2,3M');
    for (const n of [0, 7, 999, 1000, 54321, 99999, 999999, 5e6, 12e7]) expect(fmtChip(n, true).length, String(n)).toBeLessThanOrEqual(5);
  });
});

describe('day arc', () => {
  it('maps the clock, the night span and the battery', () => {
    const m = arcModel({ tickInDay: DAY_TICKS / 2, phase: 'tag', stored: 30, capacity: 120, forecast: { ok: false }, held: false });
    expect(m.day).toBeCloseTo(0.5);
    expect(m.night[0]).toBeCloseTo(PHASE_START.daemmerung / DAY_TICKS);
    expect(m.battery).toBeCloseTo(0.25);
    expect(m.forecastOk).toBe(false);
    const empty = arcModel({ tickInDay: DAY_TICKS * 2, phase: 'nacht', stored: 5, capacity: 0, forecast: null, held: true });
    expect(empty.day).toBe(1);
    expect(empty.battery).toBe(0);
    expect(empty.forecastOk).toBe(null);
  });

  it('draws arcs from the top, clockwise, with the large-arc flag past half a turn', () => {
    expect(arcPath(24, 24, 20, 0, 0.25)).toBe('M 24.00 4.00 A 20 20 0 0 1 44.00 24.00');
    expect(arcPath(24, 24, 20, 0, 0.75)).toContain(' 0 1 1 ');
    expect(arcPath(24, 24, 20, 0.5, 0.2)).toBe('M 24.00 44.00 A 20 20 0 0 1 24.00 44.00');
  });
});

const calm: AlertInput = { radio: [], reports: [], energy: { shortage: false, forecastOk: true, emptyInSec: null }, supply: [], storage: [], idle: { workers: 0 } };

describe('computeAlerts', () => {
  it('is empty when nothing needs attention', () => {
    expect(computeAlerts(calm)).toEqual([]);
  });

  it('aggregates one alert per class, in priority order, at most three', () => {
    const a = computeAlerts({
      radio: [{ expedition: 4 }, { expedition: 5 }], reports: [{ expedition: 2 }],
      energy: { shortage: true, forecastOk: false, emptyInSec: 30 },
      supply: [{ res: 'wasser', amount: 0, net: -1, etaSec: 0 }],
      storage: [{ res: 'schrott', amount: 100, cap: 100, net: 1 }],
      idle: { workers: 9 },
    });
    expect(a.length).toBe(ALERTS_MAX);
    expect(a.map((x) => x.cls)).toEqual(['radio', 'report', 'energy']);
    expect(a[0]).toMatchObject({ key: 'hud.alert.radio.n', params: { n: 2 }, open: { id: 'event', params: { expedition: 4 } } });
    expect(a[1]).toMatchObject({ key: 'hud.alert.report', open: { id: 'report', params: { expedition: 2 } } });
    expect(a[2]).toMatchObject({ key: 'hud.alert.energy.shortage', tone: 'danger' });
    expect(ALERT_ORDER.length).toBe(6);
  });

  it('warns about the night forecast only without an active shortage', () => {
    expect(computeAlerts({ ...calm, energy: { shortage: false, forecastOk: false, emptyInSec: 100 } })[0]).toMatchObject({ key: 'hud.alert.energy.forecast', tone: 'warn', open: { id: 'energy' } });
    expect(computeAlerts({ ...calm, energy: { shortage: false, forecastOk: null, emptyInSec: null } })).toEqual([]);
  });

  it('picks the supply that runs out first and opens its resource sheet', () => {
    const a = computeAlerts({ ...calm, supply: [{ res: 'nahrung', amount: 40, net: -0.5, etaSec: 80 }, { res: 'wasser', amount: 20, net: -1, etaSec: 20 }, { res: 'nahrung', amount: 999, net: 1, etaSec: null }] });
    expect(a).toHaveLength(1);
    expect(a[0]).toMatchObject({ cls: 'supply', key: 'hud.alert.supply.low', tone: 'warn', params: { res: 'wasser', sec: 20 }, open: { id: 'resource', params: { id: 'wasser' } }, count: 2 });
    const empty = computeAlerts({ ...calm, supply: [{ res: 'nahrung', amount: 0, net: -2, etaSec: 0 }] });
    expect(empty[0]).toMatchObject({ key: 'hud.alert.supply.empty', tone: 'danger' });
    expect(computeAlerts({ ...calm, supply: [{ res: 'wasser', amount: 500, net: -1, etaSec: 500 }] })).toEqual([]);
  });

  it('reports full storage only while it still fills, and idle workers from three on', () => {
    expect(computeAlerts({ ...calm, storage: [{ res: 'schrott', amount: 100, cap: 100, net: 0 }] })).toEqual([]);
    const one = computeAlerts({ ...calm, storage: [{ res: 'schrott', amount: 100, cap: 100, net: 1 }] });
    expect(one[0]).toMatchObject({ key: 'hud.alert.storage', open: { id: 'resource', params: { id: 'schrott' } } });
    const two = computeAlerts({ ...calm, storage: [{ res: 'schrott', amount: 100, cap: 100, net: 1 }, { res: 'bauteile', amount: 50, cap: 50, net: 0.2 }] });
    // »Schrott und 1 weitere«: n counts the others, count all of them
    expect(two[0]).toMatchObject({ key: 'hud.alert.storage.n', params: { res: 'schrott', n: 1 }, count: 2, open: { id: 'storage' } });
    expect(computeAlerts({ ...calm, idle: { workers: 2 } })).toEqual([]);
    expect(computeAlerts({ ...calm, idle: { workers: 3 } })[0]).toMatchObject({ key: 'hud.alert.idle', open: { id: 'build' } });
  });
});

describe('overlays', () => {
  it('offers the pressure overlay only with its feature', () => {
    expect(availableOverlays([])).toEqual(['none', 'licht', 'energie', 'zuversicht']);
    expect(availableOverlays(['pressureOverlay'])).toContain('druck');
  });
});

describe('build menu', () => {
  const content = makeTestContent();
  const entry = (id: string, unlocked: boolean): BuildEntry => ({ id: id as BuildingId, unlocked, affordable: true, cost: {}, count: 0 });

  it('shows the first tab always and other tabs once something in them is unlocked', () => {
    const list = [entry('lichtmast', true), entry('solarsegel', false), entry('werkstatt', true)];
    expect(buildTabs(list, content)).toEqual(['licht', 'produktion']);
    expect(buildTabs([entry('werkstatt', true)], content)[0]).toBe('licht');
  });

  it('lists unlocked cards first, then at most two locked ones, never fixed buildings', () => {
    const list = [entry('leuchtfeuer', true), entry('lichtrelais', false), entry('lichtmast', true), entry('lichtbogenturm', false), entry('zehrlampe', false)];
    expect(buildCards(list, content, 'licht').map((e) => e.id)).toEqual(['lichtmast', 'lichtrelais', 'lichtbogenturm']);
    expect(buildCards(list, content, 'licht', 0).map((e) => e.id)).toEqual(['lichtmast']);
  });

  it('explains every lock: blueprint, research, chapter or story', () => {
    expect(lockReason(content, 'lichtrelais' as BuildingId)).toEqual({ key: 'hud.build.lock.blueprint', params: { research: 'research.li2.name' } });
    expect(lockReason(content, 'brennkammer' as BuildingId)).toEqual({ key: 'hud.build.lock.research', params: { research: 'research.en1.name' } });
    expect(lockReason(content, 'schwellenhaus' as BuildingId)).toEqual({ key: 'hud.build.lock.chapter', params: { chapter: '7' } });
    expect(lockReason(content, 'kundschafterposten' as BuildingId)).toEqual({ key: 'hud.build.lock.chapter', params: { chapter: '1' } });
    expect(lockReason(content, 'brunnen' as BuildingId)).toEqual({ key: 'hud.build.lock.story', params: {} });
  });

  it('searches placement spots nearest first and stays on the map', () => {
    const cells = ringCells(5, 5, 2, 128);
    expect(cells[0]).toEqual({ x: 5, y: 5 });
    expect(cells.slice(1, 5)).toEqual([{ x: 5, y: 4 }, { x: 4, y: 5 }, { x: 6, y: 5 }, { x: 5, y: 6 }]);
    expect(cells.length).toBe(25);
    expect(new Set(cells.map((c) => c.x + ',' + c.y)).size).toBe(25);
    const corner = ringCells(0, 0, 3, 128);
    expect(corner.length).toBe(16);
    expect(corner.every((c) => c.x >= 0 && c.y >= 0)).toBe(true);
  });

  it('repeat-place steps one footprint along the long side of the rotation', () => {
    expect(repeatStep([2, 3], 0)).toEqual({ dx: 2, dy: 0 });
    expect(repeatStep([2, 3], 1)).toEqual({ dx: 3, dy: 0 });
    expect(repeatStep([2, 3], 2)).toEqual({ dx: 2, dy: 0 });
  });
});

describe('prompts and rows', () => {
  it('suggests names deterministically and never twice in a row', () => {
    const names = Array.from({ length: 16 }, (_, i) => 'N' + i);
    expect(suggestName(names, 7, 0)).toBe(suggestName(names, 7, 0));
    const seen = new Set(Array.from({ length: 16 }, (_, a) => suggestName(names, 7, a)));
    expect(seen.size).toBe(16);
    expect(suggestName([], 1, 0)).toBe('');
  });

  it('suggests up to three distinct accents', () => {
    expect(suggestAccents(9)).toEqual([0, 3, 6]);
    expect(suggestAccents(2)).toEqual([0, 1]);
    expect(suggestAccents(1)).toEqual([0]);
    expect(suggestAccents(0)).toEqual([]);
  });

  it('lists bundle rows in order without zeros', () => {
    expect(bundleRows({ wasser: 2, schrott: 0, nahrung: -1 }, ['schrott', 'wasser', 'nahrung'])).toEqual([{ id: 'wasser', n: 2 }, { id: 'nahrung', n: -1 }]);
  });
});
