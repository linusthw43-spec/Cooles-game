// Reads the places the life layer needs from the sim view (pure). Runs on rebuild and after relevant events (throttled),
// never per frame: homes, workplaces and plazas for the street graph; hubs and work sites for drones; depots for
// queues; the scout post and its exit route for convoys; beacons, Altfeuer and Zehrlampen for beams; houseboats, water,
// green cells, roofs and windows for the set pieces.
import { MAP_H, MAP_W } from '../../core/constants';
import { Terrain } from '../../core/derived';
import { footprintRect } from '../../core/grid';
import type { DistrictId } from '../../core/ids';
import { DISTRICTS } from '../../core/ids';
import type { SimView } from '../../core/sim';
import type { CellRect } from '../../core/types';
import { MARK_HOME, MARK_PLAZA, MARK_WORK, N_CELLS } from './streets';

export interface Site { x: number; z: number; w: number; d: number; h: number; district: DistrictId | null }
export interface Route { pts: Float32Array; n: number; length: number; cum: Float32Array }

export interface CityScan {
  marks: Uint8Array;
  hubs: Site[];            // drone hubs, depots, Bergungshoefe
  work: Site[];            // construction, upgrades, salvage and preservation in progress
  building: Site[];        // under construction / upgrading (sparks)
  salvage: Site[];         // ruins being salvaged (dust)
  depots: { x: number; z: number; dx: number; dz: number }[];   // a street cell in front of each depot and the queue direction
  post: Site | null;       // the Kundschafterposten (or the Leuchtfeuer)
  exit: Route | null;      // from the post through the district edge into the fog
  beacon: Site | null;
  altfeuer: Site[];
  zehr: Site[];
  boats: { x: number; z: number }[];          // moorings next to houseboats
  water: Int32Array; waterCount: number;      // lit water cells
  green: Int32Array; greenCount: number;      // lit cells with greenery (fireflies)
  plazas: Site[];          // Laternen- and Marktplaetze (musicians)
  lanternPlazas: Site[];   // Laternenplaetze only (the fox)
  roofs: Site[];           // homes (people on the roofs in the Dunkelstunde)
  windows: Site[];         // lit buildings (ending set pieces)
  maglev: Route[];
  residents: number;
}

const WORK_FAMILIES = new Set(['industry', 'science', 'energy', 'transit', 'harbour', 'civic']);

export function emptyScan(): CityScan {
  return {
    marks: new Uint8Array(N_CELLS), hubs: [], work: [], building: [], salvage: [], depots: [], post: null, exit: null, beacon: null, altfeuer: [], zehr: [], boats: [],
    water: new Int32Array(N_CELLS), waterCount: 0, green: new Int32Array(N_CELLS), greenCount: 0, plazas: [], lanternPlazas: [], roofs: [], windows: [], maglev: [], residents: 0,
  };
}

function site(r: CellRect, h: number, district: DistrictId | null): Site {
  return { x: r.x + r.w / 2, z: r.y + r.h / 2, w: r.w, d: r.h, h, district };
}

export function route(points: { x: number; z: number }[]): Route {
  const n = points.length;
  const pts = new Float32Array(n * 2);
  const cum = new Float32Array(n);
  let len = 0;
  for (let i = 0; i < n; i++) {
    pts[i * 2] = points[i].x; pts[i * 2 + 1] = points[i].z;
    if (i > 0) len += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
    cum[i] = len;
  }
  return { pts, n, length: len, cum };
}

/** Position and heading at arc length s (clamped). Writes x, z, heading into out[o..o+2]. */
export function along(r: Route, s: number, out: Float32Array, o: number): void {
  const n = r.n;
  if (n === 0) return;
  if (n === 1 || s <= 0) { out[o] = r.pts[0]; out[o + 1] = r.pts[1]; out[o + 2] = n > 1 ? Math.atan2(r.pts[2] - r.pts[0], r.pts[3] - r.pts[1]) : 0; return; }
  let i = 1;
  while (i < n - 1 && r.cum[i] < s) i++;
  const s0 = r.cum[i - 1], s1 = r.cum[i];
  const t = s1 > s0 ? Math.min(1, Math.max(0, (s - s0) / (s1 - s0))) : 1;
  const ax = r.pts[(i - 1) * 2], az = r.pts[(i - 1) * 2 + 1], bx = r.pts[i * 2], bz = r.pts[i * 2 + 1];
  out[o] = ax + (bx - ax) * t;
  out[o + 1] = az + (bz - az) * t;
  out[o + 2] = Math.atan2(bx - ax, bz - az);
}

export function scanCity(view: SimView, out: CityScan): CityScan {
  const st = view.state, content = view.content, world = view.derived.world;
  const level = view.derived.light.level;
  const terrain = world.terrain;
  const marks = out.marks;
  marks.fill(0);
  out.hubs = []; out.work = []; out.building = []; out.salvage = []; out.depots = []; out.altfeuer = []; out.zehr = []; out.boats = [];
  out.plazas = []; out.lanternPlazas = []; out.roofs = []; out.windows = []; out.post = null; out.exit = null; out.beacon = null;
  out.residents = st.pop.residents;
  const districtAt = (x: number, y: number): DistrictId | null => {
    const d = x >= 0 && y >= 0 && x < MAP_W && y < MAP_H ? world.district[y * MAP_W + x] : 0;
    return d ? DISTRICTS[d - 1] : null;
  };
  const markAround = (r: CellRect, bit: number): void => {
    for (let y = r.y - 1; y <= r.y + r.h; y++) for (let x = r.x - 1; x <= r.x + r.w; x++) {
      if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) continue;
      if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) continue;
      marks[y * MAP_W + x] |= bit;
    }
  };
  let post: Site | null = null;
  for (const b of st.buildings.list) {
    const def = content.buildings[b.type];
    if (!def) continue;
    const r = footprintRect(def.size, b.x, b.y, b.rot);
    const lv = Math.max(1, b.level);
    const h = def.visual.height[Math.min(def.visual.height.length - 1, lv - 1)] ?? 1;
    const s = site(r, h, districtAt(Math.floor(r.x + r.w / 2), Math.floor(r.y + r.h / 2)));
    if (b.state === 'constructing' || b.state === 'upgrading') { out.building.push(s); out.work.push(s); }
    if (b.state !== 'active' && b.state !== 'upgrading') continue;
    const lit = level[Math.min(MAP_H - 1, Math.floor(s.z)) * MAP_W + Math.min(MAP_W - 1, Math.floor(s.x))] >= 1;
    const fam = def.visual.family;
    if (fam === 'habitat') { markAround(r, MARK_HOME); out.roofs.push(s); }
    else if (def.jobClass !== 'none' && WORK_FAMILIES.has(fam)) markAround(r, MARK_WORK);
    if (lit && fam !== 'deco' && fam !== 'green' && fam !== 'light') out.windows.push(s);
    switch (b.type) {
      case 'laternenplatz': markAround(r, MARK_PLAZA); out.plazas.push(s); out.lanternPlazas.push(s); break;
      case 'marktplatz': markAround(r, MARK_PLAZA); out.plazas.push(s); break;
      case 'drohnenhub': case 'bergungshof': out.hubs.push(s); break;
      case 'depot': out.hubs.push(s); out.depots.push(...queueSpot(r, terrain, level)); break;
      case 'kundschafterposten': if (!post) post = s; break;
      case 'leuchtfeuer': out.beacon = s; break;
      case 'altfeuer': out.altfeuer.push(s); break;
      case 'zehrlampe': out.zehr.push(s); break;
      case 'hausboot': out.boats.push(...moorings(r, terrain)); break;
      default: break;
    }
  }
  for (const key of Object.keys(st.ruins)) {
    const id = Number(key);
    const rs = st.ruins[id];
    if (!rs || (rs.s !== 'salvaging' && rs.s !== 'preserving')) continue;
    const ruin = world.ruins.find((q) => q.id === id);
    if (!ruin) continue;
    const s = site(ruin.rect, ruin.height, ruin.district);
    out.work.push(s);
    if (rs.s === 'salvaging') out.salvage.push(s);
  }
  out.post = post ?? out.beacon;
  out.exit = out.post ? exitRoute(view, out.post) : null;
  // water and greenery
  let wc = 0, gc = 0;
  const gruen = view.derived.aura.gruen;
  for (let i = 0; i < N_CELLS; i++) {
    if (level[i] < 1) continue;
    if (terrain[i] === Terrain.Water) out.water[wc++] = i;
    else if (gruen[i] > 0) out.green[gc++] = i;
  }
  out.waterCount = wc;
  out.greenCount = gc;
  // the Schleife
  out.maglev = world.maglev.filter((l) => l.length >= 2).map((l) => route(l.map((c) => ({ x: c.x + 0.5, z: c.y + 0.5 }))));
  return out;
}

/** A street cell in front of a depot and the direction the queue grows into (along the street, away from the door). */
function queueSpot(r: CellRect, terrain: Uint8Array, level: Uint8Array): { x: number; z: number; dx: number; dz: number }[] {
  const cand: [number, number, number, number][] = [];
  for (let x = r.x; x < r.x + r.w; x++) { cand.push([x, r.y + r.h, 1, 0], [x, r.y - 1, 1, 0]); }
  for (let y = r.y; y < r.y + r.h; y++) { cand.push([r.x + r.w, y, 0, 1], [r.x - 1, y, 0, 1]); }
  for (const [x, y, dx, dz] of cand) {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) continue;
    const i = y * MAP_W + x;
    if ((terrain[i] === Terrain.Street || terrain[i] === Terrain.Plaza) && level[i] >= 1) return [{ x: x + 0.5, z: y + 0.5, dx, dz }];
  }
  return [];
}

function moorings(r: CellRect, terrain: Uint8Array): { x: number; z: number }[] {
  const out: { x: number; z: number }[] = [];
  for (let y = r.y - 1; y <= r.y + r.h && out.length < 2; y++) for (let x = r.x - 1; x <= r.x + r.w && out.length < 2; x++) {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) continue;
    if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) continue;
    if (terrain[y * MAP_W + x] === Terrain.Water) out.push({ x: x + 0.5, z: y + 0.5 });
  }
  if (out.length === 0) out.push({ x: r.x + r.w / 2 + 0.2, z: r.y + r.h / 2 + 0.3 });
  return out;
}

/** From the post along the shorter axis to the nearest edge of its district, then 14 units on into the fog. */
function exitRoute(view: SimView, post: Site): Route {
  const d = post.district ? view.content.districts[post.district] : undefined;
  const r = d?.rect ?? { x: 0, y: 0, w: MAP_W, h: MAP_H };
  const cands = [
    { dist: post.x - r.x, x: r.x - 14, z: post.z },
    { dist: r.x + r.w - post.x, x: r.x + r.w + 14, z: post.z },
    { dist: post.z - r.y, x: post.x, z: r.y - 14 },
    { dist: r.y + r.h - post.z, x: post.x, z: r.y + r.h + 14 },
  ];
  let best = cands[0];
  for (const c of cands) if (c.dist < best.dist) best = c;
  const start = { x: post.x, z: post.z + post.d / 2 + 0.6 };
  const mid = best.x === post.x ? { x: post.x + 0.6, z: start.z } : { x: start.x, z: post.z + 0.6 };
  const end = best.x === post.x ? { x: post.x + 0.6, z: best.z } : { x: best.x, z: post.z + 0.6 };
  return route([start, mid, end]);
}
