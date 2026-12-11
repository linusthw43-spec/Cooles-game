// sim-city: seeded world generation (ARCHITECTURE 12.1). Pure and deterministic: the same content and seed give the same WorldGen.
import { DISTRICTS, LANDMARK_IDS, MAP_H, MAP_W, MEGAPROJECT_IDS, Terrain, emptyWorld, localRng } from '../../core';
import type { Cell, CellRect, ContentDB, DepositKind, DistrictDef, DistrictId, FixedSite, Rng, RuinArchetypeDef, WorldGen } from '../../core';

const N = MAP_W * MAP_H;
/** Districts that carry a station of the Schleife. */
const STATION_DISTRICTS: readonly DistrictId[] = ['laternenviertel', 'glashafen', 'athenaeum', 'sohle'];
const START_RADIUS = 6;
const START_RUBBLE_MIN = 6;
const MAST_REACH = 2.5;   // cells from a Lichtmast that its first light surely reveals (radius 3)
const QUELLE_FREE_RADIUS = 12;

interface Gen {
  content: ContentDB;
  w: WorldGen;
  taken: Uint8Array;        // 1 = something generated stands here (site, plaza, ruin, deposit, rubble, quelle)
  clear: Uint8Array;        // 1 = kept free of ruins, deposits, quellen and sites (building spot next to a deposit)
  noRubble: Uint8Array;     // 1 = no rubble either (the first Bergungshof spot)
  quay: Uint8Array;         // 1 = ground around the harbour basin: no streets, ruins, deposits or rubble
  beacon: { x: number; y: number };   // centre of the Leuchtfeuer in cell-centre coordinates
}

interface Local {
  g: Gen; id: DistrictId; di: number; def: DistrictDef; rng: Rng;
  land: CellRect;           // the district rect without its water rows
  start: boolean;           // the district of the Leuchtfeuer
}

const at = (x: number, y: number): number => y * MAP_W + x;
const inside = (r: CellRect, x: number, y: number): boolean => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
const grow = (r: CellRect, m: number): CellRect => ({ x: r.x - m, y: r.y - m, w: r.w + 2 * m, h: r.h + 2 * m });

function clipRect(r: CellRect): CellRect {
  const x0 = Math.max(0, r.x);
  const y0 = Math.max(0, r.y);
  const x1 = Math.min(MAP_W, r.x + r.w);
  const y1 = Math.min(MAP_H, r.y + r.h);
  return { x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) };
}

function eachCell(r: CellRect, fn: (x: number, y: number, i: number) => void): void {
  const c = clipRect(r);
  for (let y = c.y; y < c.y + c.h; y++) for (let x = c.x; x < c.x + c.w; x++) fn(x, y, at(x, y));
}

/** Distance from the Leuchtfeuer centre to the centre of a cell. */
function beaconDist(g: Gen, x: number, y: number): number {
  return Math.hypot(x + 0.5 - g.beacon.x, y + 0.5 - g.beacon.y);
}

/** Smallest distance from the Leuchtfeuer centre to any cell centre of the rect. */
function beaconDistRect(g: Gen, r: CellRect): number {
  const nx = Math.min(Math.max(g.beacon.x, r.x + 0.5), r.x + r.w - 0.5);
  const ny = Math.min(Math.max(g.beacon.y, r.y + 0.5), r.y + r.h - 0.5);
  return Math.hypot(nx - g.beacon.x, ny - g.beacon.y);
}

const inDisc = (g: Gen, x: number, y: number, radius: number): boolean => beaconDist(g, x, y) <= radius + 0.5;

/** Every cell of the rect belongs to the district, is plain Lot and free. */
function lotFree(l: Local, r: CellRect, respectClear = true): boolean {
  const { g, land } = l;
  if (r.x < land.x || r.y < land.y || r.x + r.w > land.x + land.w || r.y + r.h > land.y + land.h) return false;
  for (let y = r.y; y < r.y + r.h; y++) {
    for (let x = r.x; x < r.x + r.w; x++) {
      const i = at(x, y);
      if (g.w.district[i] !== l.di + 1 || g.w.terrain[i] !== Terrain.Lot || g.taken[i] === 1) return false;
      if (respectClear && g.clear[i] === 1) return false;
    }
  }
  return true;
}

/** No generated thing within `gap` cells of the rect (used before the streets exist, so that obstacles never touch). */
function apart(l: Local, r: CellRect, gap: number): boolean {
  const e = grow(r, gap);
  for (let y = e.y; y < e.y + e.h; y++) {
    for (let x = e.x; x < e.x + e.w; x++) {
      if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) continue;
      const i = at(x, y);
      if (l.g.taken[i] === 1 || l.g.w.terrain[i] === Terrain.Water) return false;
    }
  }
  return true;
}

function touchesStreet(l: Local, r: CellRect): boolean {
  const t = l.g.w.terrain;
  for (let x = r.x; x < r.x + r.w; x++) {
    if (r.y > 0 && t[at(x, r.y - 1)] === Terrain.Street) return true;
    if (r.y + r.h < MAP_H && t[at(x, r.y + r.h)] === Terrain.Street) return true;
  }
  for (let y = r.y; y < r.y + r.h; y++) {
    if (r.x > 0 && t[at(r.x - 1, y)] === Terrain.Street) return true;
    if (r.x + r.w < MAP_W && t[at(r.x + r.w, y)] === Terrain.Street) return true;
  }
  return false;
}

/** Random tries first, then a full scan from a random offset; null when nothing fits. */
function findSpot(l: Local, w: number, h: number, inset: number, tries: number, ok: (r: CellRect) => boolean): CellRect | null {
  const { land, rng } = l;
  const spanX = land.w - 2 * inset - w + 1;
  const spanY = land.h - 2 * inset - h + 1;
  if (spanX <= 0 || spanY <= 0) return null;
  for (let n = 0; n < tries; n++) {
    const r = { x: land.x + inset + rng.int(spanX), y: land.y + inset + rng.int(spanY), w, h };
    if (ok(r)) return r;
  }
  const ox = rng.int(spanX);
  const oy = rng.int(spanY);
  for (let dy = 0; dy < spanY; dy++) {
    for (let dx = 0; dx < spanX; dx++) {
      const r = { x: land.x + inset + ((ox + dx) % spanX), y: land.y + inset + ((oy + dy) % spanY), w, h };
      if (ok(r)) return r;
    }
  }
  return null;
}

function take(g: Gen, r: CellRect): void {
  eachCell(r, (_x, _y, i) => { g.taken[i] = 1; });
}

function pave(g: Gen, r: CellRect): void {
  eachCell(r, (_x, _y, i) => { if (g.w.terrain[i] === Terrain.Lot || g.w.terrain[i] === Terrain.Street) g.w.terrain[i] = Terrain.Plaza; });
}

/** Reserves a site together with a plaza of `margin` cells around it. */
function addSite(l: Local, site: FixedSite, margin: number): void {
  const plaza = clipToLand(l, grow(site.rect, margin));
  pave(l.g, plaza);
  take(l.g, plaza);
  l.g.w.sites.push(site);
}

function clipToLand(l: Local, r: CellRect): CellRect {
  const x0 = Math.max(l.land.x, r.x);
  const y0 = Math.max(l.land.y, r.y);
  const x1 = Math.min(l.land.x + l.land.w, r.x + r.w);
  const y1 = Math.min(l.land.y + l.land.h, r.y + r.h);
  return { x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) };
}

// ------------------------------------------------------------------------------------------------ obstacles placed before the streets

/** A spot for a big reserved rect (site plus plaza margin, or a landmark): away from the border, from other obstacles and from the start area. */
function obstacleSpot(l: Local, w: number, h: number): CellRect | null {
  const startGap = (r: CellRect): boolean => !l.start || beaconDistRect(l.g, r) > 10.5;
  for (const [inset, gap] of [[3, 2], [2, 1], [1, 1], [1, 0]] as const) {
    const r = findSpot(l, w, h, inset, 160, (c) => lotFree(l, c) && apart(l, c, gap) && startGap(c));
    if (r) return r;
  }
  return findSpot(l, w, h, 0, 0, (c) => lotFree(l, c));
}

function placeAltfeuer(l: Local): void {
  const { def, id } = l;
  const rect = { x: def.altfeuer.site.x, y: def.altfeuer.site.y, w: 3, h: 3 };
  if (l.start) {
    addSite(l, { id: 'leuchtfeuer', kind: 'leuchtfeuer', rect, district: id }, 2);
    // the Unterschlupf leans against the plaza, on a seeded side
    const sides: CellRect[] = [
      { x: rect.x + 5, y: rect.y, w: 3, h: 3 }, { x: rect.x - 5, y: rect.y, w: 3, h: 3 },
      { x: rect.x, y: rect.y + 5, w: 3, h: 3 }, { x: rect.x, y: rect.y - 5, w: 3, h: 3 },
    ];
    const fitting = sides.filter((s) => lotFree(l, s));
    const home = fitting.length > 0 ? l.rng.pick(fitting) : sides[0]!;
    addSite(l, { id: 'unterschlupf', kind: 'unterschlupf', rect: home, district: id }, 0);
  } else {
    addSite(l, { id: 'altfeuer_' + id, kind: 'altfeuer', rect, district: id }, 2);
  }
}

function placeBasin(l: Local): CellRect | null {
  if ((l.def.waterRows ?? 0) <= 0) return null;
  const { land, rng, g } = l;
  const bw = 6 + rng.int(5);
  const bh = 3 + rng.int(3);
  const y = land.y + land.h - bh;
  const span = land.w - bw - 8;
  if (span <= 0 || bh + 4 > land.h) return null;
  for (let n = 0; n < 60; n++) {
    const r = { x: land.x + 4 + rng.int(span), y, w: bw, h: bh };
    let free = true;
    eachCell(grow(r, 2), (_x, _y, i) => { if (g.taken[i] === 1) free = false; });
    if (!free) continue;
    eachCell(r, (_x, _y, i) => { g.w.terrain[i] = Terrain.Water; });
    // the quay: two cells of ground around the basin stay free of ruins, deposits and rubble (coast buildings stand here)
    eachCell(clipToLand(l, grow(r, 2)), (_x, _y, i) => {
      g.clear[i] = 1;
      g.noRubble[i] = 1;
      g.quay[i] = 1;
    });
    return r;
  }
  return null;
}

function placeMegaSites(l: Local): void {
  const { g, id } = l;
  for (const mpId of MEGAPROJECT_IDS) {
    const mp = g.content.megaprojects[mpId];
    if (!mp || mp.district !== id) continue;
    const [w, h] = mp.size;
    const outer = obstacleSpot(l, w + 2, h + 2);
    const rect = outer ? { x: outer.x + 1, y: outer.y + 1, w, h } : obstacleSpot(l, w, h);
    if (!rect) continue;
    addSite(l, { id: mpId, kind: mp.kind === 'wunder' ? 'wunder' : 'megaproject', rect, district: id, ref: mpId }, 1);
  }
}

function placeSlots(l: Local): void {
  if (l.id !== 'wabe') return;
  const outer = obstacleSpot(l, 14, 11) ?? obstacleSpot(l, 12, 9);
  if (!outer) return;
  const ox = outer.w === 14 ? outer.x + 1 : outer.x;
  const oy = outer.h === 11 ? outer.y + 1 : outer.y;
  for (let deck = 0; deck < 3; deck++) {
    for (let col = 0; col < 4; col++) {
      l.g.w.sites.push({
        id: 'slot_' + col + '_' + deck, kind: 'wabenslot', district: l.id, slot: { col, deck },
        rect: { x: ox + col * 3, y: oy + (2 - deck) * 3, w: 3, h: 3 },
        unlock: { megaproject: 'mp_wabenkern', stage: 4 + deck },
      });
    }
  }
  const block = clipToLand(l, grow({ x: ox, y: oy, w: 12, h: 9 }, 1));
  pave(l.g, block);
  take(l.g, block);
}

function placeKranz(l: Local): void {
  if (l.id !== 'anker') return;
  const outer = obstacleSpot(l, 6, 6);
  const rect = outer ? { x: outer.x + 1, y: outer.y + 1, w: 4, h: 4 } : obstacleSpot(l, 4, 4);
  if (rect) addSite(l, { id: 'kranzempfaenger', kind: 'kranzempfaenger', rect, district: l.id }, 1);
}

/** The three landmark ruins; returns their rects (they get a street around them). */
function placeLandmarks(l: Local): CellRect[] {
  const out: CellRect[] = [];
  for (const lmId of l.def.landmarks) {
    const lm = l.g.content.landmarks[lmId];
    if (!lm || !LANDMARK_IDS.includes(lmId)) continue;
    const turn = l.rng.chance(0.5);
    const w = turn ? lm.size[1] : lm.size[0];
    const h = turn ? lm.size[0] : lm.size[1];
    const rect = obstacleSpot(l, w, h) ?? obstacleSpot(l, h, w);
    if (!rect) continue;
    take(l.g, rect);
    l.g.w.ruins.push({
      id: l.g.w.ruins.length, archetype: 'landmark', rect, height: lm.height, district: l.id, landmark: lmId, protected: true,
      note: l.rng.int(Math.max(1, l.g.content.ambient.ruinNotes)), variant: l.rng.int(4),
    });
    out.push(rect);
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ streets

/** Line positions between the two ring streets, grown outwards from the Altfeuer plaza so that a street leads to it. */
function gridLines(rng: Rng, lo: number, hi: number, centre: number): number[] {
  const out: number[] = [];
  let c0 = centre + rng.int(3) - 1;
  if (c0 - lo < 5 || hi - c0 < 5) c0 = lo + 6 + rng.int(4);
  if (c0 - lo < 4 || hi - c0 < 4) return out;
  out.push(c0);
  for (const dir of [1, -1]) {
    let p = c0;
    let first = true;
    for (;;) {
      const d = dir > 0 ? hi - p : p - lo;
      if (d <= 9) break;
      let gap = first ? 7 + rng.int(3) : 6 + rng.int(4);
      if (d - gap < 5) gap = d - 5;
      if (gap < 6) break;
      p += dir * gap;
      out.push(p);
      first = false;
    }
  }
  return out.sort((a, b) => a - b);
}

function layStreets(l: Local, ringed: CellRect[]): void {
  const { g, land, rng } = l;
  const t = g.w.terrain;
  const x0 = land.x;
  const y0 = land.y;
  const x1 = land.x + land.w - 1;
  const y1 = land.y + land.h - 1;
  if (land.w < 3 || land.h < 3) return;
  const street = (x: number, y: number): void => {
    if (!inside(land, x, y)) return;
    const i = at(x, y);
    if (g.w.district[i] === l.di + 1 && t[i] === Terrain.Lot && g.taken[i] === 0 && g.quay[i] === 0) t[i] = Terrain.Street;
  };
  const centre = l.def.altfeuer.site;
  const xs = gridLines(rng, x0, x1, centre.x + 1);
  const ys = gridLines(rng, y0, y1, centre.y + 1);
  const allX = [x0, ...xs, x1];
  const allY = [y0, ...ys, y1];
  // interior lines, segment by segment; a few segments are left out so that blocks merge
  for (const x of xs) {
    for (let s = 0; s + 1 < allY.length; s++) {
      const skip = rng.chance(0.12);
      for (let y = allY[s]!; y <= allY[s + 1]!; y++) if (!skip || y === allY[s] || y === allY[s + 1]) street(x, y);
    }
  }
  for (const y of ys) {
    for (let s = 0; s + 1 < allX.length; s++) {
      const skip = rng.chance(0.12);
      for (let x = allX[s]!; x <= allX[s + 1]!; x++) if (!skip || x === allX[s] || x === allX[s + 1]) street(x, y);
    }
  }
  // the ring street along the border, and a street around every landmark
  for (let x = x0; x <= x1; x++) { street(x, y0); street(x, y1); }
  for (let y = y0; y <= y1; y++) { street(x0, y); street(x1, y); }
  for (const r of ringed) {
    const e = grow(r, 1);
    for (let x = e.x; x < e.x + e.w; x++) { street(x, e.y); street(x, e.y + e.h - 1); }
    for (let y = e.y; y < e.y + e.h; y++) { street(e.x, y); street(e.x + e.w - 1, y); }
  }
  pruneStreets(l);
}

/** Keeps only the street cells reachable from the ring street over streets and plazas. */
function pruneStreets(l: Local): void {
  const { g, land } = l;
  const t = g.w.terrain;
  const seen = new Uint8Array(N);
  const walk = (i: number): boolean => g.w.district[i] === l.di + 1 && (t[i] === Terrain.Street || t[i] === Terrain.Plaza);
  const stack: number[] = [];
  for (let x = land.x; x < land.x + land.w && stack.length === 0; x++) if (t[at(x, land.y)] === Terrain.Street) stack.push(at(x, land.y));
  for (const i of stack) seen[i] = 1;
  while (stack.length > 0) {
    const i = stack.pop()!;
    const x = i % MAP_W;
    const y = (i - x) / MAP_W;
    const next = [x > 0 ? i - 1 : -1, x < MAP_W - 1 ? i + 1 : -1, y > 0 ? i - MAP_W : -1, y < MAP_H - 1 ? i + MAP_W : -1];
    for (const j of next) {
      if (j < 0 || seen[j] === 1 || !walk(j)) continue;
      seen[j] = 1;
      stack.push(j);
    }
  }
  eachCell(land, (_x, _y, i) => { if (g.w.district[i] === l.di + 1 && t[i] === Terrain.Street && seen[i] === 0) t[i] = Terrain.Lot; });
}

// ------------------------------------------------------------------------------------------------ things placed into the blocks

function placeStation(l: Local): void {
  if (!STATION_DISTRICTS.includes(l.id)) return;
  const far = (r: CellRect): boolean => !l.start || beaconDistRect(l.g, r) > 10.5;
  const rect = findSpot(l, 3, 3, 1, 200, (r) => lotFree(l, r) && touchesStreet(l, r) && far(r))
    ?? findSpot(l, 3, 3, 1, 0, (r) => lotFree(l, r) && far(r));
  if (!rect) return;
  addSite(l, { id: 'bahnstation_' + l.id, kind: 'bahnstation', rect, district: l.id }, 0);
}

/** 3x3 rects that share an edge with the 2x2 deposit rect. */
function spotsBeside(r: CellRect, size: number): CellRect[] {
  const out: CellRect[] = [];
  for (let o = -(size - 1); o < r.h; o++) {
    out.push({ x: r.x - size, y: r.y + o, w: size, h: size });
    out.push({ x: r.x + r.w, y: r.y + o, w: size, h: size });
  }
  for (let o = -(size - 1); o < r.w; o++) {
    out.push({ x: r.x + o, y: r.y - size, w: size, h: size });
    out.push({ x: r.x + o, y: r.y + r.h, w: size, h: size });
  }
  return out;
}

function addDeposit(l: Local, kind: DepositKind, rect: CellRect, spot: CellRect | null, richness: number): void {
  const { g } = l;
  take(g, rect);
  g.w.deposits.push({ id: g.w.deposits.length, kind, rect, richness, district: l.id });
  if (spot) eachCell(spot, (_x, _y, i) => { g.clear[i] = 1; });
}

/** The start guarantees of 12.1: one Schrotthalde with a lit building spot, six rubble cells, and the echo ruin just outside the first light. */
function placeStart(l: Local): void {
  const { g, rng } = l;
  const bx = Math.floor(g.beacon.x);
  const by = Math.floor(g.beacon.y);
  // Schrotthalde inside radius 6 with a 3x3 spot beside it whose centre is lit by the Leuchtfeuer
  const options: { rect: CellRect; spot: CellRect }[] = [];
  const loose: CellRect[] = [];
  for (let y = by - 8; y <= by + 8; y++) {
    for (let x = bx - 8; x <= bx + 8; x++) {
      const rect = { x, y, w: 2, h: 2 };
      if (!lotFree(l, rect)) continue;
      let all = true;
      eachCell(rect, (cx, cy) => { if (!inDisc(g, cx, cy, START_RADIUS)) all = false; });
      if (!all) continue;
      loose.push(rect);
      for (const spot of spotsBeside(rect, 3)) {
        if (lotFree(l, spot) && inDisc(g, spot.x + 1, spot.y + 1, START_RADIUS - 1)) options.push({ rect, spot });
      }
    }
  }
  if (options.length > 0) {
    const o = rng.pick(options);
    addDeposit(l, 'schrotthalde', o.rect, o.spot, 1);
    eachCell(o.spot, (_x, _y, i) => { g.noRubble[i] = 1; });
  } else if (loose.length > 0) {
    addDeposit(l, 'schrotthalde', rng.pick(loose), null, 1);
  }
  // the 2x2 echo ruin between radius 7 and 9; its echo cell (the top-left cell) must be in reach of ONE Lichtmast set
  // in the first light (tutorial step `mast`), so a lot cell within MAST_REACH of it lies inside the first light
  const arch = g.content.ruinArchetypes.find((a) => a.sizes.some((s) => s[0] === 2 && s[1] === 2)) ?? g.content.ruinArchetypes[0];
  let startRuin: CellRect | null = null;
  const mastCell = (r: CellRect): number => {
    let best = -1;
    let bd = Infinity;
    eachCell(grow({ x: r.x, y: r.y, w: 1, h: 1 }, 3), (x, y, i) => {
      const d = Math.hypot(x - r.x, y - r.y);
      if (d > MAST_REACH || inside(r, x, y) || !inDisc(g, x, y, START_RADIUS - 1) || !freeLotCell(l, i) || d >= bd) return;
      best = i;
      bd = d;
    });
    return best;
  };
  if (arch) {
    for (const [outer, reach] of [[9, true], [11, true], [14, true], [14, false]] as const) {
      const cands: CellRect[] = [];
      for (let y = by - outer - 1; y <= by + outer; y++) {
        for (let x = bx - outer - 1; x <= bx + outer; x++) {
          const rect = { x, y, w: 2, h: 2 };
          if (!lotFree(l, rect)) continue;
          let ok = true;
          eachCell(rect, (cx, cy) => {
            const d = beaconDist(g, cx, cy);
            if (d <= START_RADIUS + 0.5 || d > outer + 0.5) ok = false;
          });
          if (ok && (!reach || mastCell(rect) >= 0)) cands.push(rect);
        }
      }
      if (cands.length > 0) {
        startRuin = rng.pick(cands);
        const m = mastCell(startRuin);
        if (m >= 0) g.noRubble[m] = 1;
        break;
      }
    }
    if (startRuin) {
      addRuin(l, arch, startRuin);
      const echo = g.content.echos.find((e) => e.citySite === 'start');
      if (echo) g.w.echoSites.push({ x: startRuin.x, y: startRuin.y, echo: echo.id });
    }
  }
  // six to eight rubble cells in the first light
  const near: number[] = [];
  eachCell({ x: bx - 7, y: by - 7, w: 15, h: 15 }, (x, y, i) => {
    if (beaconDist(g, x, y) <= START_RADIUS && freeLotCell(l, i) && g.noRubble[i] === 0) near.push(i);
  });
  const want = Math.min(near.length, START_RUBBLE_MIN + rng.int(3));
  for (let n = 0; n < want; n++) {
    const k = rng.int(near.length);
    setRubble(g, near[k]!);
    near.splice(k, 1);
  }
  // a second rubble cluster at the echo ruin, outside the first light
  if (startRuin) {
    const around: number[] = [];
    eachCell(grow(startRuin, 2), (x, y, i) => {
      if (!inDisc(g, x, y, START_RADIUS) && freeLotCell(l, i)) around.push(i);
    });
    const count = Math.min(around.length, 4 + rng.int(3));
    for (let n = 0; n < count; n++) {
      const k = rng.int(around.length);
      setRubble(g, around[k]!);
      around.splice(k, 1);
    }
  }
}

function freeLotCell(l: Local, i: number): boolean {
  return l.g.w.district[i] === l.di + 1 && l.g.w.terrain[i] === Terrain.Lot && l.g.taken[i] === 0;
}

function setRubble(g: Gen, i: number): void {
  g.w.rubble[i] = 1;
  g.taken[i] = 1;
}

function rubbleCount(l: Local): number {
  let n = 0;
  eachCell(l.land, (_x, _y, i) => { if (l.g.w.district[i] === l.di + 1 && l.g.w.rubble[i] === 1) n++; });
  return n;
}

function placeDeposits(l: Local): void {
  const { g, def, rng } = l;
  const far = (r: CellRect): boolean => !l.start || beaconDistRect(g, r) > START_RADIUS + 1.5;
  const one = (kind: DepositKind, richness: number): void => {
    let spot: CellRect | null = null;
    const withSpot = (r: CellRect): boolean => {
      if (!lotFree(l, r) || !far(r)) return false;
      spot = spotsBeside(r, 3).find((s) => lotFree(l, s, false)) ?? null;
      return spot !== null;
    };
    const rect = findSpot(l, 2, 2, 1, 120, withSpot) ?? findSpot(l, 2, 2, 1, 0, (r) => { spot = null; return lotFree(l, r) && far(r); });
    if (rect) addDeposit(l, kind, rect, spot, richness);
  };
  const have = g.w.deposits.filter((d) => d.district === l.id && d.kind === 'schrotthalde').length;
  for (let n = have; n < def.counts.schrotthalden; n++) one('schrotthalde', Math.round((1 + rng.next() * 0.5) * 20) / 20);
  for (const kind of ['waermeschacht', 'alte_zisterne', 'fruchthof'] as const) {
    for (let n = 0; n < (def.counts.special[kind] ?? 0); n++) one(kind, 1);
  }
}

function placeQuellen(l: Local): void {
  const { g, def, rng } = l;
  const ax = def.altfeuer.site.x + 1.5;
  const ay = def.altfeuer.site.y + 1.5;
  const strengths: (1 | 2 | 3)[] = [1, 2, 3];
  for (let k = strengths.length - 1; k > 0; k--) {
    const j = rng.int(k + 1);
    const tmp = strengths[k]!;
    strengths[k] = strengths[j]!;
    strengths[j] = tmp;
  }
  for (let n = 0; n < def.counts.quellen; n++) {
    for (const spacing of [9, 6, 3]) {
      const ok = (r: CellRect): boolean => {
        if (!lotFree(l, r)) return false;
        if (beaconDist(g, r.x, r.y) <= QUELLE_FREE_RADIUS + 1) return false;
        if (Math.hypot(r.x + 0.5 - ax, r.y + 0.5 - ay) < 7) return false;
        return !g.w.quellen.some((q) => Math.hypot(q.x - r.x, q.y - r.y) < spacing);
      };
      const cell = findSpot(l, 1, 1, 2, 80, ok);
      if (!cell) continue;
      g.taken[at(cell.x, cell.y)] = 1;
      g.w.quellen.push({ id: 'q_' + l.id + '_' + n, x: cell.x, y: cell.y, strength: strengths[n % 3]!, district: l.id });
      break;
    }
  }
}

function addRuin(l: Local, arch: RuinArchetypeDef, rect: CellRect): void {
  const { g, rng } = l;
  take(g, rect);
  const lo = Math.min(arch.height[0], arch.height[1]);
  const hi = Math.max(arch.height[0], arch.height[1]);
  g.w.ruins.push({
    id: g.w.ruins.length, archetype: arch.id, rect, height: lo + rng.int(Math.floor(hi - lo) + 1), district: l.id,
    protected: l.def.ruinsProtected === true, note: rng.int(Math.max(1, g.content.ambient.ruinNotes)), variant: rng.int(4),
  });
}

function placeRuins(l: Local): void {
  const { g, def, rng } = l;
  const archs = g.content.ruinArchetypes.filter((a) => (def.ruinWeights[a.id] ?? 0) > 0 && a.sizes.length > 0);
  if (archs.length === 0) return;
  const far = (r: CellRect): boolean => !l.start || beaconDistRect(g, r) > START_RADIUS + 0.5;
  const have = g.w.ruins.filter((r) => r.district === l.id && r.landmark === undefined).length;
  const spotFor = (w: number, h: number): CellRect | null =>
    findSpot(l, w, h, 1, 90, (r) => lotFree(l, r) && far(r) && touchesStreet(l, r)) ?? findSpot(l, w, h, 1, 0, (r) => lotFree(l, r) && far(r));
  for (let n = have; n < def.counts.ruins; n++) {
    const arch = rng.weighted(archs, (a) => def.ruinWeights[a.id] ?? 0);
    const size = rng.pick(arch.sizes);
    const turn = rng.chance(0.5);
    const w = turn ? size[1] : size[0];
    const h = turn ? size[0] : size[1];
    const rect = spotFor(w, h) ?? spotFor(h, w);
    if (rect) {
      addRuin(l, arch, rect);
      continue;
    }
    // a crowded district: the count is binding, so fall back to the smallest footprint any weighted archetype allows
    const fallback = archs
      .flatMap((a) => a.sizes.map((s) => ({ a, s })))
      .sort((p, q) => p.s[0] * p.s[1] - q.s[0] * q.s[1] || (p.a.id < q.a.id ? -1 : p.a.id > q.a.id ? 1 : 0));
    for (const { a, s } of fallback) {
      const r = spotFor(s[0], s[1]) ?? spotFor(s[1], s[0]);
      if (r) {
        addRuin(l, a, r);
        break;
      }
    }
  }
}

function placeEchoSites(l: Local): void {
  const { g, rng } = l;
  const pool = g.w.ruins.filter((r) => r.district === l.id && r.landmark === undefined && !g.w.echoSites.some((e) => e.x === r.rect.x && e.y === r.rect.y));
  for (const echo of g.content.echos) {
    if (echo.citySite !== l.id) continue;
    if (pool.length > 0) {
      const k = rng.int(pool.length);
      const ruin = pool[k]!;
      pool.splice(k, 1);
      g.w.echoSites.push({ x: ruin.rect.x, y: ruin.rect.y, echo: echo.id });
    } else {
      const cell = findSpot(l, 1, 1, 1, 60, (r) => lotFree(l, r));
      if (cell) g.w.echoSites.push({ x: cell.x, y: cell.y, echo: echo.id });
    }
  }
}

function placeRubble(l: Local): void {
  const { g, def, rng } = l;
  let left = def.counts.rubble - rubbleCount(l);
  const usable = (i: number, x: number, y: number): boolean =>
    freeLotCell(l, i) && g.noRubble[i] === 0 && (!l.start || !inDisc(g, x, y, START_RADIUS));
  for (let guard = 0; left > 0 && guard < 400; guard++) {
    const seed = findSpot(l, 1, 1, 0, 30, (r) => usable(at(r.x, r.y), r.x, r.y));
    if (!seed) break;
    let x = seed.x;
    let y = seed.y;
    const size = Math.min(left, 3 + rng.int(5));
    for (let n = 0, step = 0; n < size && step < size * 6; step++) {
      const i = at(x, y);
      if (inside(l.land, x, y) && usable(i, x, y)) {
        setRubble(g, i);
        n++;
        left--;
      }
      const dir = rng.int(4);
      const nx = x + (dir === 0 ? 1 : dir === 1 ? -1 : 0);
      const ny = y + (dir === 2 ? 1 : dir === 3 ? -1 : 0);
      if (inside(l.land, nx, ny)) { x = nx; y = ny; }
    }
  }
}

// ------------------------------------------------------------------------------------------------ the Schleife

function streetBeside(w: WorldGen, r: CellRect): number {
  for (const s of spotsBeside({ x: r.x, y: r.y, w: r.w, h: r.h }, 1)) {
    if (s.x < 0 || s.y < 0 || s.x >= MAP_W || s.y >= MAP_H) continue;
    if (w.terrain[at(s.x, s.y)] === Terrain.Street) return at(s.x, s.y);
  }
  return -1;
}

/** Shortest street path between two cells as a polyline of its corner cells; null when the streets do not connect them. */
function streetPath(w: WorldGen, from: number, to: number): Cell[] | null {
  const prev = new Int32Array(N).fill(-2);
  const queue = new Int32Array(N);
  let head = 0;
  let tail = 0;
  queue[tail++] = from;
  prev[from] = -1;
  while (head < tail && prev[to] === -2) {
    const i = queue[head++]!;
    const x = i % MAP_W;
    const y = (i - x) / MAP_W;
    const next = [x > 0 ? i - 1 : -1, x < MAP_W - 1 ? i + 1 : -1, y > 0 ? i - MAP_W : -1, y < MAP_H - 1 ? i + MAP_W : -1];
    for (const j of next) {
      if (j < 0 || prev[j] !== -2 || w.terrain[j] !== Terrain.Street) continue;
      prev[j] = i;
      queue[tail++] = j;
    }
  }
  if (prev[to] === -2) return null;
  const cells: number[] = [];
  for (let i = to; i !== -1; i = prev[i]!) cells.push(i);
  cells.reverse();
  const out: Cell[] = [];
  for (let k = 0; k < cells.length; k++) {
    const i = cells[k]!;
    const a = cells[k - 1];
    const b = cells[k + 1];
    if (a === undefined || b === undefined || i - a !== b - i) out.push({ x: i % MAP_W, y: Math.floor(i / MAP_W) });
  }
  return out;
}

function layMaglev(w: WorldGen): void {
  const stations = w.sites.filter((s) => s.kind === 'bahnstation');
  if (stations.length < 2) return;
  const mid = (s: FixedSite): Cell => ({ x: s.rect.x + 1, y: s.rect.y + 1 });
  let cx = 0;
  let cy = 0;
  for (const s of stations) { cx += mid(s).x; cy += mid(s).y; }
  cx /= stations.length;
  cy /= stations.length;
  const loop = stations.slice().sort((a, b) => Math.atan2(mid(a).y - cy, mid(a).x - cx) - Math.atan2(mid(b).y - cy, mid(b).x - cx));
  for (let k = 0; k < loop.length; k++) {
    const a = loop[k]!;
    const b = loop[(k + 1) % loop.length]!;
    if (loop.length === 2 && k === 1) break;
    const from = streetBeside(w, a.rect);
    const to = streetBeside(w, b.rect);
    const path = from >= 0 && to >= 0 ? streetPath(w, from, to) : null;
    w.maglev.push(path ? [mid(a), ...path, mid(b)] : [mid(a), { x: mid(b).x, y: mid(a).y }, mid(b)]);
  }
}

// ------------------------------------------------------------------------------------------------ entry

function genDistrict(g: Gen, id: DistrictId, di: number, seed: number): void {
  const def = g.content.districts[id];
  if (!def) return;
  const rect = clipRect(def.rect);
  if (rect.w <= 0 || rect.h <= 0) return;
  const waterRows = Math.min(Math.max(0, def.waterRows ?? 0), Math.max(0, rect.h - 6));
  const land: CellRect = { x: rect.x, y: rect.y, w: rect.w, h: rect.h - waterRows };
  eachCell(rect, (_x, y, i) => {
    if (g.w.district[i] !== 0) return;
    g.w.district[i] = di + 1;
    g.w.terrain[i] = y >= land.y + land.h ? Terrain.Water : Terrain.Lot;
  });
  const l: Local = { g, id, di, def, rng: localRng(seed, 'world/' + id), land, start: id === 'laternenviertel' };
  placeAltfeuer(l);
  placeBasin(l);   // its quay stays plain Lot: the ground for coast buildings
  placeMegaSites(l);
  placeSlots(l);
  placeKranz(l);
  const ringed = placeLandmarks(l);
  layStreets(l, ringed);
  placeStation(l);
  if (l.start) placeStart(l);
  placeDeposits(l);
  placeQuellen(l);
  placeRuins(l);
  placeEchoSites(l);
  placeRubble(l);
}

export function generateWorld(content: ContentDB, seed: number): WorldGen {
  const w = emptyWorld();
  const home = content.districts.laternenviertel?.altfeuer.site ?? { x: MAP_W / 2, y: MAP_H / 2 };
  const g: Gen = { content, w, taken: new Uint8Array(N), clear: new Uint8Array(N), noRubble: new Uint8Array(N), quay: new Uint8Array(N), beacon: { x: home.x + 1.5, y: home.y + 1.5 } };
  DISTRICTS.forEach((id, di) => genDistrict(g, id, di, seed));
  layMaglev(w);
  return w;
}
