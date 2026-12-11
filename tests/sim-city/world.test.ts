// World generation (ARCHITECTURE 12.1): every invariant, for 50 seeds.
import { describe, expect, it } from 'vitest';
import { DISTRICTS, MAP_H, MAP_W, Terrain, idx } from '../../src/core';
import type { CellRect, ContentDB, DistrictId, WorldGen } from '../../src/core';
import { generateWorld } from '../../src/sim/city';
import { makeTestContent } from '../fixtures';

// Wall-clock budgets are measured on a developer machine; shared CI runners are slower and noisier.
const CI_SLACK = process.env.CI ? 3 : 1;

const content: ContentDB = makeTestContent();
const SEEDS = Array.from({ length: 50 }, (_, i) => 1 + i * 7919);
const worlds = new Map<number, WorldGen>();
const world = (seed: number): WorldGen => {
  let w = worlds.get(seed);
  if (!w) worlds.set(seed, (w = generateWorld(content, seed)));
  return w;
};

const cellsOf = (r: CellRect): number[] => {
  const out: number[] = [];
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) out.push(idx(x, y));
  return out;
};
const inside = (r: CellRect, outer: CellRect): boolean => r.x >= outer.x && r.y >= outer.y && r.x + r.w <= outer.x + outer.w && r.y + r.h <= outer.y + outer.h;
const site = (w: WorldGen, id: string): CellRect => {
  const s = w.sites.find((x) => x.id === id);
  if (!s) throw new Error('no site ' + id);
  return s.rect;
};
const beaconCentre = (w: WorldGen): { x: number; y: number } => {
  const r = site(w, 'leuchtfeuer');
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
};
/** Distance from the Leuchtfeuer centre to the centre of a cell. */
const dist = (w: WorldGen, x: number, y: number): number => {
  const c = beaconCentre(w);
  return Math.hypot(x + 0.5 - c.x, y + 0.5 - c.y);
};
const rectDist = (w: WorldGen, r: CellRect): number => Math.min(...cellsOf(r).map((i) => dist(w, i % MAP_W, Math.floor(i / MAP_W))));

describe('generateWorld', () => {
  it('is deterministic for a seed and differs between seeds', () => {
    for (const seed of SEEDS.slice(0, 8)) {
      const a = generateWorld(content, seed);
      const b = world(seed);
      expect(Array.from(a.terrain)).toEqual(Array.from(b.terrain));
      expect(Array.from(a.rubble)).toEqual(Array.from(b.rubble));
      expect(a.ruins).toEqual(b.ruins);
      expect(a.deposits).toEqual(b.deposits);
      expect(a.quellen).toEqual(b.quellen);
      expect(a.sites).toEqual(b.sites);
      expect(a.echoSites).toEqual(b.echoSites);
      expect(a.maglev).toEqual(b.maglev);
    }
    const key = (w: WorldGen): string => JSON.stringify([w.ruins.map((r) => r.rect), w.deposits.map((d) => d.rect)]);
    const keys = new Set(SEEDS.map((s) => key(world(s))));
    expect(keys.size).toBe(SEEDS.length);
  });

  it('is fast enough (< 50 ms on average)', () => {
    generateWorld(content, 99);
    const hr = process.hrtime.bigint();
    for (let i = 0; i < 10; i++) generateWorld(content, 1000 + i);
    const ms = Number(process.hrtime.bigint() - hr) / 1e6 / 10;
    expect(ms).toBeLessThan(50 * CI_SLACK);
  });

  it('lays out districts: void outside, district index inside', () => {
    const w = world(SEEDS[0]!);
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        const i = idx(x, y);
        const d = DISTRICTS.findIndex((id) => { const r = content.districts[id].rect; return x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h; });
        expect(w.district[i]).toBe(d + 1);
        if (d < 0) expect(w.terrain[i]).toBe(Terrain.Void);
        else expect(w.terrain[i]).not.toBe(Terrain.Void);
      }
    }
  });

  it.each(SEEDS)('seed %i: no overlaps, everything inside its district', (seed) => {
    const w = world(seed);
    const owner = new Map<number, string>();
    const claim = (cells: number[], who: string): void => {
      for (const i of cells) {
        expect(owner.get(i), who + ' overlaps ' + owner.get(i) + ' at ' + (i % MAP_W) + ',' + Math.floor(i / MAP_W)).toBeUndefined();
        owner.set(i, who);
      }
    };
    for (const s of w.sites) {
      expect(inside(s.rect, content.districts[s.district].rect), 'site ' + s.id).toBe(true);
      claim(cellsOf(s.rect), 'site ' + s.id);
    }
    const ids = new Set<number>();
    for (const r of w.ruins) {
      expect(ids.has(r.id)).toBe(false);
      ids.add(r.id);
      expect(inside(r.rect, content.districts[r.district].rect), 'ruin ' + r.id).toBe(true);
      claim(cellsOf(r.rect), 'ruin ' + r.id);
      for (const i of cellsOf(r.rect)) expect(w.terrain[i]).toBe(Terrain.Lot);
    }
    for (const d of w.deposits) {
      expect(inside(d.rect, content.districts[d.district].rect), 'deposit ' + d.id).toBe(true);
      claim(cellsOf(d.rect), 'deposit ' + d.id);
      for (const i of cellsOf(d.rect)) expect(w.terrain[i]).toBe(Terrain.Lot);
    }
    for (const q of w.quellen) {
      expect(inside({ x: q.x, y: q.y, w: 1, h: 1 }, content.districts[q.district].rect)).toBe(true);
      claim([idx(q.x, q.y)], 'quelle ' + q.id);
    }
    for (let i = 0; i < w.rubble.length; i++) {
      if (w.rubble[i] !== 1) continue;
      expect(w.terrain[i]).toBe(Terrain.Lot);
      claim([i], 'rubble');
    }
    for (const e of w.echoSites) expect(w.district[idx(e.x, e.y)]).toBeGreaterThan(0);
  });

  it.each(SEEDS)('seed %i: counts, sites and landmarks per contract', (seed) => {
    const w = world(seed);
    const kinds = (k: string): number => w.sites.filter((s) => s.kind === k).length;
    expect(kinds('leuchtfeuer')).toBe(1);
    expect(kinds('unterschlupf')).toBe(1);
    expect(kinds('altfeuer')).toBe(DISTRICTS.length - 1);
    expect(kinds('megaproject') + kinds('wunder')).toBe(Object.keys(content.megaprojects).length);
    expect(kinds('kranzempfaenger')).toBe(1);
    expect(w.sites.filter((s) => s.kind === 'bahnstation').map((s) => s.district).sort()).toEqual(['athenaeum', 'glashafen', 'laternenviertel', 'sohle']);
    const slots = w.sites.filter((s) => s.kind === 'wabenslot');
    expect(slots.length).toBe(12);
    const seen = new Set<string>();
    for (const s of slots) {
      expect(s.district).toBe('wabe');
      expect(s.rect.w).toBe(3);
      expect(s.rect.h).toBe(3);
      expect(s.unlock).toEqual({ megaproject: 'mp_wabenkern', stage: 4 + s.slot!.deck });
      seen.add(s.slot!.col + '/' + s.slot!.deck);
    }
    expect(seen.size).toBe(12);
    // neighbours in the slot grid share an edge on the map
    for (const a of slots) {
      for (const b of slots) {
        const grid = Math.abs(a.slot!.col - b.slot!.col) + Math.abs(a.slot!.deck - b.slot!.deck) === 1;
        const touch = (Math.abs(a.rect.x - b.rect.x) === 3 && a.rect.y === b.rect.y) || (Math.abs(a.rect.y - b.rect.y) === 3 && a.rect.x === b.rect.x);
        expect(touch).toBe(grid);
      }
    }
    for (const id of Object.keys(content.megaprojects)) {
      const s = w.sites.find((x) => x.id === id)!;
      const def = content.megaprojects[id as keyof typeof content.megaprojects];
      expect(s.kind).toBe(def.kind === 'wunder' ? 'wunder' : 'megaproject');
      expect(s.district).toBe(def.district);
      expect([s.rect.w, s.rect.h]).toEqual(def.size);
    }
    for (const d of DISTRICTS) {
      const def = content.districts[d];
      const mine = w.ruins.filter((r) => r.district === d);
      expect(mine.filter((r) => r.landmark).map((r) => r.landmark).sort()).toEqual([...def.landmarks].sort());
      expect(mine.filter((r) => !r.landmark).length, d + ' ruins').toBe(def.counts.ruins);
      for (const r of mine) {
        if (r.landmark) expect([r.rect.w, r.rect.h]).toEqual(content.landmarks[r.landmark].size);
        else expect(r.protected).toBe(def.ruinsProtected === true);
      }
      expect(w.deposits.filter((x) => x.district === d && x.kind === 'schrotthalde').length).toBe(def.counts.schrotthalden);
      for (const [kind, n] of Object.entries(def.counts.special)) expect(w.deposits.filter((x) => x.district === d && x.kind === kind).length).toBe(n);
      expect(w.quellen.filter((q) => q.district === d).length).toBe(def.counts.quellen);
      let rubble = 0;
      let water = 0;
      for (const i of cellsOf(def.rect)) {
        rubble += w.rubble[i]!;
        if (w.terrain[i] === Terrain.Water) water++;
      }
      expect(rubble, d + ' rubble').toBe(def.counts.rubble);
      if (def.waterRows) {
        expect(water).toBeGreaterThan(def.waterRows * def.rect.w);
        for (let x = def.rect.x; x < def.rect.x + def.rect.w; x++) {
          for (let k = 0; k < def.waterRows; k++) expect(w.terrain[idx(x, def.rect.y + def.rect.h - 1 - k)]).toBe(Terrain.Water);
        }
      } else {
        expect(water).toBe(0);
      }
    }
    const echos = content.echos.filter((e) => e.citySite !== undefined);
    expect(w.echoSites.map((e) => e.echo).sort()).toEqual(echos.map((e) => e.id).sort());
    expect(w.maglev.length).toBeGreaterThan(0);
    for (const line of w.maglev) expect(line.length).toBeGreaterThan(1);
  });

  it.each(SEEDS)('seed %i: streets connected, enough buildable ground', (seed) => {
    const w = world(seed);
    for (const d of DISTRICTS) {
      const def = content.districts[d];
      const r = def.rect;
      // ring street: every border cell of the rect is a street (or water at the harbour's southern edge)
      for (let x = r.x; x < r.x + r.w; x++) {
        expect(w.terrain[idx(x, r.y)]).toBe(Terrain.Street);
        expect([Terrain.Street, Terrain.Water]).toContain(w.terrain[idx(x, r.y + r.h - 1)]);
      }
      // connectivity over streets and plazas
      const walk = (i: number): boolean => w.terrain[i] === Terrain.Street || w.terrain[i] === Terrain.Plaza;
      const all = cellsOf(r).filter(walk);
      const seen = new Set<number>([all.find((i) => w.terrain[i] === Terrain.Street)!]);
      const todo = [...seen];
      while (todo.length) {
        const i = todo.pop()!;
        const x = i % MAP_W;
        const y = Math.floor(i / MAP_W);
        for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
          if (nx < r.x || ny < r.y || nx >= r.x + r.w || ny >= r.y + r.h) continue;
          const n = idx(nx, ny);
          if (walk(n) && !seen.has(n)) {
            seen.add(n);
            todo.push(n);
          }
        }
      }
      for (const i of all) if (w.terrain[i] === Terrain.Street) expect(seen.has(i), d + ' street ' + (i % MAP_W) + ',' + Math.floor(i / MAP_W)).toBe(true);
      // buildable share once every removable ruin and all rubble are gone
      const blocked = new Set<number>();
      for (const s of w.sites) if (s.district === d && s.kind !== 'wabenslot') for (const i of cellsOf(s.rect)) blocked.add(i);
      for (const x of w.deposits) if (x.district === d) for (const i of cellsOf(x.rect)) blocked.add(i);
      for (const x of w.ruins) if (x.district === d && x.landmark) for (const i of cellsOf(x.rect)) blocked.add(i);
      for (const q of w.quellen) blocked.add(idx(q.x, q.y));
      let buildable = 0;
      for (const i of cellsOf(r)) {
        const t = w.terrain[i];
        if ((t === Terrain.Lot || t === Terrain.Plaza || t === Terrain.Water) && !blocked.has(i)) buildable++;
      }
      expect(buildable / (r.w * r.h), d).toBeGreaterThanOrEqual(def.minBuildable);
    }
  });

  it.each(SEEDS)('seed %i: start guarantees around the Leuchtfeuer', (seed) => {
    const w = world(seed);
    const home = content.districts.laternenviertel.rect;
    expect(site(w, 'leuchtfeuer')).toMatchObject({ w: 3, h: 3 });
    expect(site(w, 'unterschlupf')).toMatchObject({ w: 3, h: 3 });
    expect(inside(site(w, 'leuchtfeuer'), home)).toBe(true);
    const near = w.deposits.filter((d) => rectDist(w, d.rect) <= 6);
    expect(near.filter((d) => d.kind === 'schrotthalde').length).toBe(1);
    const taken = new Set<number>();
    for (const s of w.sites) for (const i of cellsOf(s.rect)) taken.add(i);
    for (const r of w.ruins) for (const i of cellsOf(r.rect)) taken.add(i);
    for (const d of w.deposits) for (const i of cellsOf(d.rect)) taken.add(i);
    let freeLot = 0;
    let rubble = 0;
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        if (dist(w, x, y) > 6) continue;
        const i = idx(x, y);
        if (w.rubble[i] === 1) rubble++;
        else if (w.terrain[i] === Terrain.Lot && !taken.has(i)) freeLot++;
      }
    }
    expect(freeLot).toBeGreaterThanOrEqual(30);
    expect(rubble).toBeGreaterThanOrEqual(6);
    for (const q of w.quellen) expect(dist(w, q.x, q.y)).toBeGreaterThan(12);
    // the blinking window: a 2x2 ruin with the start echo between radius 7 and 9
    const start = content.echos.find((e) => e.citySite === 'start')!;
    const es = w.echoSites.find((e) => e.echo === start.id)!;
    const ruin = w.ruins.find((r) => es.x >= r.rect.x && es.y >= r.rect.y && es.x < r.rect.x + r.rect.w && es.y < r.rect.y + r.rect.h)!;
    expect(ruin).toBeDefined();
    expect([ruin.rect.w, ruin.rect.h]).toEqual([2, 2]);
    expect(ruin.landmark).toBeUndefined();
    const c = beaconCentre(w);
    const rd = Math.hypot(ruin.rect.x + 1 - c.x, ruin.rect.y + 1 - c.y);
    expect(rd).toBeGreaterThanOrEqual(7);
    expect(rd).toBeLessThanOrEqual(9);
    // a rubble cluster beside it
    let cluster = 0;
    for (let y = ruin.rect.y - 2; y < ruin.rect.y + 4; y++) for (let x = ruin.rect.x - 2; x < ruin.rect.x + 4; x++) cluster += w.rubble[idx(x, y)]!;
    expect(cluster).toBeGreaterThanOrEqual(2);
  });

  it.each(SEEDS)('seed %i: the harbour basin has a quay of plain ground for coast buildings', (seed) => {
    const w = world(seed);
    const r = content.districts.glashafen.rect;
    const taken = new Set<number>();
    for (const s of w.sites) for (const i of cellsOf(s.rect)) taken.add(i);
    for (const x of w.ruins) for (const i of cellsOf(x.rect)) taken.add(i);
    for (const x of w.deposits) for (const i of cellsOf(x.rect)) taken.add(i);
    let quay = 0;
    for (let y = r.y; y < r.y + r.h; y++) {
      for (let x = r.x; x < r.x + r.w; x++) {
        const i = idx(x, y);
        if (w.terrain[i] !== Terrain.Lot || taken.has(i)) continue;
        if ([idx(x + 1, y), idx(x - 1, y), idx(x, y + 1), idx(x, y - 1)].some((n) => w.terrain[n] === Terrain.Water)) quay++;
      }
    }
    expect(quay).toBeGreaterThanOrEqual(6);
  });

  it('echo sites of a district lie in that district', () => {
    const w = world(SEEDS[1]!);
    for (const e of content.echos) {
      if (e.citySite === undefined || e.citySite === 'start') continue;
      const s = w.echoSites.find((x) => x.echo === e.id)!;
      expect(DISTRICTS[w.district[idx(s.x, s.y)]! - 1]).toBe(e.citySite as DistrictId);
    }
  });
});
