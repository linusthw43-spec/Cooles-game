// Scene layout, pure (ARCHITECTURE 14.4): turns a SimView into the list of things the buildings layer draws and counts
// the draw calls of a frame. No three.js: runs in node tests.
import { CHUNK, MAP_H, MAP_W } from '../../core/constants';
import { OCC_BLOCKED, Terrain } from '../../core/derived';
import { footprintRect, idx } from '../../core/grid';
import { DISTRICTS } from '../../core/ids';
import type { DistrictId, LandmarkId, MegaprojectId } from '../../core/ids';
import type { EdictLook } from '../../core/content';
import type { SimView } from '../../core/sim';
import type { CellRect } from '../../core/types';
import type { QualityConfig } from '../shared/api';
import { BUILDING_BLUEPRINTS } from './blueprints/buildings';
import { LANDMARK_BLUEPRINTS, landmarkLevel } from './blueprints/landmarks';
import { MEGA_BLUEPRINTS } from './blueprints/megas';
import { ANDENKEN_PROPS, PROP_BLUEPRINTS } from './blueprints/props';
import type { AndenkenProp } from './blueprints/props';
import { RUIN_BLUEPRINTS, RUIN_STATE, ruinFamily } from './blueprints/ruins';
import type { Blueprint, CompileDims } from './procgen/compile';

/** Which batch an object goes into: 0 buildings (chunk mesh A) · 1 ruins, landmarks, props (chunk mesh B) · 2 megastructures (quadrant mesh). */
export type Layer = 0 | 1 | 2;
/**
 * Bits of the per-object state. keepOne: one window per house stays lit all night (homes, from the chapter-6 finale on:
 * the Halle der Bleibenden at its last stage). echo: a ruin that still holds an uncollected echo shows one blinking cyan window.
 */
export const OBJ_FLAG = { selected: 1, cyan: 4, buildLine: 8, production: 16, echo: 32, keepOne: 64 } as const;

/** Steles in the Garten der Namen: one per collected echo (story and Alltag) plus one per fulfilled Fensterbitte (14.4). */
export function gardenSteles(view: Pick<SimView, 'state'>): number {
  return view.state.story.echos.length + (view.state.stats['pickups.bitte'] ?? 0);
}
/** From the chapter-6 finale on (the Halle der Bleibenden at its last stage) one window per house stays lit all night. */
export function keepOneWindow(view: Pick<SimView, 'state' | 'content'>): boolean {
  const def = view.content.megaprojects.mp_halle;
  return !!def && (view.state.megaprojects.progress.mp_halle?.stage ?? 0) >= def.stages.length;
}

export interface SceneObject {
  key: string;
  bp: Blueprint; level: number; seed: number; style: number; dims: CompileDims;
  cx: number; cz: number; y: number; rot: number;
  layer: Layer;
  /** Also drawn at LOD1 (props are not). */
  far: boolean;
  accent: number;                        // 0xRRGGBB display colour
  flags: number;
  lit: number;                           // 0..1 share of the possible windows
  power: number;                         // 0..1 emissive power
  /** Clip animation driven by a sim timer: 'rise' grows with the progress, 'sink' shrinks. */
  timer?: { kind: 'rise' | 'sink'; of: 'building' | 'ruin' | 'landmark'; id: number | LandmarkId };
  topH: number;                          // what topHeightAt reports for its cells
  rect?: CellRect;
  pick?: { k: 'building'; id: number } | { k: 'ruin'; ruin: number } | { k: 'landmark'; id: LandmarkId } | { k: 'megaproject'; id: MegaprojectId };
  lamp?: boolean;
  sig: string;
}

export interface LayoutEnv {
  styleOf(d: DistrictId): number;
  accentColor(d: DistrictId | null): number;
  looks: ReadonlySet<EdictLook>;
}

const q2 = (v: number): number => Math.round(v * 2) / 2;
const chunkOf = (x: number, z: number): number => Math.max(0, Math.min(MAP_H / CHUNK - 1, Math.floor(z / CHUNK))) * (MAP_W / CHUNK) + Math.max(0, Math.min(MAP_W / CHUNK - 1, Math.floor(x / CHUNK)));
export function chunkOfObject(o: { cx: number; cz: number }): number { return chunkOf(o.cx, o.cz); }
export function quadrantOf(o: { cx: number; cz: number }): number { return (o.cz >= MAP_H / 2 ? 2 : 0) + (o.cx >= MAP_W / 2 ? 1 : 0); }
export function superChunkOf(chunk: number): number { const n = MAP_W / CHUNK; return (Math.floor(chunk / n) >> 1) * (n / 2) + ((chunk % n) >> 1); }

/** Everything the layer draws for this view, in a stable order. */
export function collect(view: SimView, env: LayoutEnv): SceneObject[] {
  const out: SceneObject[] = [];
  const { state, derived, content } = view, world = derived.world, occ = derived.occupancy;
  const districtAt = (x: number, y: number): DistrictId | null => {
    const v = x >= 0 && y >= 0 && x < MAP_W && y < MAP_H ? world.district[idx(x, y)]! : 0;
    return v > 0 ? DISTRICTS[v - 1] ?? null : null;
  };
  const push = (o: Omit<SceneObject, 'sig'>): void => {
    const d = o.dims;
    out.push({ ...o, sig: `${o.bp.id}|${o.level}|${o.seed}|${o.style}|${d.w},${d.d},${d.h},${d.count ?? 0},${d.heroOnly ? 1 : 0},${d.tint ?? 0}|${o.cx},${o.cz},${o.y},${o.rot}|${o.accent}|${o.flags}|${o.timer ? o.timer.kind : ''}|${o.far ? 1 : 0}` });
  };
  const prop = (key: string, id: keyof typeof PROP_BLUEPRINTS, x: number, z: number, o: Partial<SceneObject> & { dims?: CompileDims } = {}): void => {
    const d = districtAt(Math.floor(x), Math.floor(z));
    push({ key, bp: PROP_BLUEPRINTS[id], level: 0, seed: 0, style: 0, dims: { w: 1, d: 1, h: 1 }, cx: x, cz: z, y: 0, rot: 0, layer: 1, far: false, accent: env.accentColor(d), flags: 0, lit: 0, power: 1, topH: 0, ...o });
  };
  const fill = state.pop.residents / Math.max(1, derived.econ.housing.capacity);
  const housingLit = Math.max(0.15, Math.min(1, fill));
  const keepOne = keepOneWindow(view) ? OBJ_FLAG.keepOne : 0, steles = gardenSteles(view);

  // ---- buildings
  const tenantOf = new Map<number, number>();
  for (const b of state.buildings.list) {
    const def = content.buildings[b.type];
    if (!def) continue;
    const rect = footprintRect(def.size, b.x, b.y, b.rot), cx = rect.x + rect.w / 2, cz = rect.y + rect.h / 2;
    const district = districtAt(b.x, b.y);
    const accent = b.accent !== undefined ? content.accents[b.accent]?.color ?? env.accentColor(district) : env.accentColor(district);
    const pick = { k: 'building' as const, id: b.id };
    if (b.shell !== undefined) tenantOf.set(b.shell, b.id);
    if (b.type === 'wunder') {
      const site = world.sites.find((s) => s.id === b.site), bp = site?.ref ? MEGA_BLUEPRINTS[site.ref as MegaprojectId] : undefined;
      if (bp) {
        const md = content.megaprojects[site!.ref as MegaprojectId], level = Math.max(0, Math.min(bp.levels - 1, b.level));
        push({ key: `b${b.id}`, bp, level, seed: 0, style: 0, dims: { w: bp.size[0], d: bp.size[1], h: bp.heights[level]! }, cx, cz, y: 0, rot: 0, layer: 2, far: true, accent, flags: 0, lit: 1, power: 1, topH: Math.min(md?.height ?? 18, bp.heights[level]!) * (level === 0 ? 0.1 : (level + 1) / bp.levels), rect, pick });
        continue;
      }
    }
    const bp = BUILDING_BLUEPRINTS[b.type];
    if (!bp) continue;
    if (b.state === 'queued') { prop(`b${b.id}`, 'stakes', cx, cz, { dims: { w: rect.w, d: rect.h, h: 1 }, topH: 0.5, rect, pick }); continue; }
    const level = Math.max(1, Math.min(bp.levels, b.level)), h = def.visual.height[level - 1] ?? bp.heights[level - 1]!;
    const restyle = def.restyle ?? (def.placement !== 'slot' && def.placement !== 'fixed');
    const style = restyle && district ? env.styleOf(district) : 0;
    const info = derived.econ.building.get(b.id);
    const building = b.state === 'constructing';
    const power = building ? 0 : b.state === 'paused' ? 0.12 : Math.max(0.25, info?.eff ?? 1);
    const flags = (def.category === 'produktion' ? OBJ_FLAG.production : 0) | (def.category === 'wissen' ? OBJ_FLAG.cyan : 0) | (building ? OBJ_FLAG.buildLine : 0) | (def.category === 'wohnen' ? keepOne : 0);
    const dims: CompileDims = { w: def.size[0], d: def.size[1], h, count: b.type === 'garten_der_namen' ? steles : b.accent ?? b.variant, ...(b.shell !== undefined ? { heroOnly: true } : {}) };
    push({
      key: `b${b.id}`, bp, level, seed: b.variant & 3, style, dims, cx, cz, y: 0, rot: b.rot, layer: 0, far: true, accent, flags,
      lit: def.category === 'wohnen' ? housingLit : Math.max(0.2, Math.min(1, info?.eff ?? 0.7)), power, topH: h, rect, pick,
      ...(building ? { timer: { kind: 'rise' as const, of: 'building' as const, id: b.id } } : {}),
    });
    if (building || b.state === 'upgrading') {
      const next = Math.min(bp.levels, level + (b.state === 'upgrading' ? 1 : 0));
      prop(`b${b.id}s`, 'scaffold', cx, cz, { dims: { w: rect.w, d: rect.h, h: q2((def.visual.height[next - 1] ?? h) + 0.3) }, lit: 0 });
    }
  }

  // ---- ruins and landmarks
  const found = new Set<string>();
  for (const e of state.story.echos) if (e.k === 'echo') found.add(e.id);
  const hint = (r: CellRect): boolean => world.echoSites.some((e) => !found.has(e.echo) && e.x >= r.x && e.y >= r.y && e.x < r.x + r.w && e.y < r.y + r.h);
  for (const r of world.ruins) {
    const st = state.ruins[r.id];
    if (st?.s === 'gone') continue;
    const cx = r.rect.x + r.rect.w / 2, cz = r.rect.y + r.rect.h / 2;
    if (r.landmark) {
      const def = content.landmarks[r.landmark], bp = LANDMARK_BLUEPRINTS[r.landmark], lm = state.landmarks[r.landmark];
      if (!def || !bp) continue;
      const level = landmarkLevel(lm?.stage ?? 0, lm?.purpose), rot = r.rect.w === def.size[0] && r.rect.h === def.size[1] ? 0 : 1;
      push({ key: `l${r.landmark}`, bp, level, seed: 0, style: 0, dims: { w: def.size[0], d: def.size[1], h: def.height }, cx, cz, y: 0, rot, layer: 1, far: true, accent: env.accentColor(r.district), flags: 0, lit: level >= 3 ? 0.8 : 0.15, power: level >= 3 ? 1 : 0.4, topH: def.height * [0.45, 0.6, 0.75, 1, 1][level]!, rect: r.rect, pick: { k: 'landmark', id: r.landmark } });
      if (lm?.working) prop(`l${r.landmark}s`, 'scaffold', cx, cz, { dims: { w: r.rect.w, d: r.rect.h, h: q2(def.height * 0.8) } });
      continue;
    }
    if (occ[idx(r.rect.x, r.rect.y)] !== -2 - r.id) continue;
    const fam = ruinFamily(r.archetype, r.rect.w, r.rect.h, r.height), bp = RUIN_BLUEPRINTS[fam];
    const tenant = st?.tenant ?? tenantOf.get(r.id);
    const level = st?.s === 'preserved' ? (tenant !== undefined ? RUIN_STATE.shell : RUIN_STATE.preserved) : RUIN_STATE.ruin;
    const h = q2(r.height);
    push({
      key: `r${r.id}`, bp, level, seed: r.variant & 3, style: 0, dims: { w: r.rect.w, d: r.rect.h, h, tint: content.districts[r.district]?.palette.ruin ?? 0 }, cx, cz, y: 0, rot: 0, layer: 1, far: true,
      accent: env.accentColor(r.district), flags: (st?.s === 'salvaging' ? OBJ_FLAG.buildLine : 0) | (hint(r.rect) ? OBJ_FLAG.echo : 0), lit: level === RUIN_STATE.ruin ? 0 : 0.5, power: 1, topH: h, rect: r.rect, pick: { k: 'ruin', ruin: r.id },
      ...(st?.s === 'salvaging' ? { timer: { kind: 'sink' as const, of: 'ruin' as const, id: r.id } } : {}),
    });
    if (st?.s === 'salvaging' || st?.s === 'preserving') prop(`r${r.id}s`, 'scaffold', cx, cz, { dims: { w: r.rect.w, d: r.rect.h, h: q2(h * 0.8 + 0.4) } });
    else if (st?.s === 'queued') prop(`r${r.id}s`, 'stakes', cx, cz, { dims: { w: r.rect.w, d: r.rect.h, h: 1 } });
  }

  // ---- fixed sites: megaprojects, Wunder sites, free Wabenslots
  const stageOf = (id: MegaprojectId): number => state.megaprojects.progress[id]?.stage ?? 0;
  for (const s of world.sites) {
    const cx = s.rect.x + s.rect.w / 2, cz = s.rect.y + s.rect.h / 2;
    if ((s.kind === 'megaproject' || s.kind === 'wunder') && s.ref) {
      const id = s.ref as MegaprojectId, bp = MEGA_BLUEPRINTS[id], def = content.megaprojects[id];
      if (!bp || !def) continue;
      const o = occ[idx(s.rect.x, s.rect.y)]!;
      if (o >= 0) continue;                                 // a Wunder building stands here and draws itself
      const level = Math.max(0, Math.min(bp.levels - 1, stageOf(id))), rot = s.rect.w === bp.size[0] && s.rect.h === bp.size[1] ? 0 : 1;
      const frac = level / Math.max(1, bp.levels - 1);
      push({ key: `m${id}`, bp, level, seed: 0, style: 0, dims: { w: bp.size[0], d: bp.size[1], h: bp.heights[level]! }, cx, cz, y: 0, rot, layer: 2, far: true, accent: env.accentColor(s.district), flags: 0, lit: frac, power: 1, topH: Math.max(0.4, def.height * frac), rect: s.rect, pick: { k: 'megaproject', id } });
    } else if (s.kind === 'wabenslot') {
      if (s.unlock && stageOf(s.unlock.megaproject) < s.unlock.stage) continue;
      if (occ[idx(s.rect.x, s.rect.y)]! >= 0) continue;
      prop(`s${s.id}`, 'slot', cx, cz, { dims: { w: s.rect.w, d: s.rect.h, h: 1 }, topH: 0.2, rect: s.rect });
    }
  }
  const DEPOSIT = { schrotthalde: 0, waermeschacht: 1, alte_zisterne: 2, fruchthof: 3 } as const;
  for (const d of world.deposits) prop(`d${d.id}`, 'deposit', d.rect.x + d.rect.w / 2, d.rect.y + d.rect.h / 2, { dims: { w: d.rect.w, d: d.rect.h, h: 1, count: DEPOSIT[d.kind] ?? 0 }, topH: 0.5, rect: d.rect });

  // ---- the Schleife viaduct: a pier every fourth cell, never on a buildable cell
  const loop = stageOf('mp_schleife') >= 3 ? 1 : 0;
  world.maglev.forEach((line, li) => {
    for (let i = 0; i + 1 < line.length; i += 4) {
      const a = line[i]!, b = line[Math.min(line.length - 1, i + 4)]!;
      const t = world.terrain[idx(a.x, a.y)];
      if (t === Terrain.Lot || t === Terrain.Plaza) continue;
      const along = Math.abs(b.x - a.x) >= Math.abs(b.y - a.y);
      prop(`v${li}_${i}`, 'viaduct', a.x + 0.5, a.y + 0.5, { level: loop, seed: (a.x * 7 + a.y * 13) & 3, dims: { w: 4, d: 1, h: 2.6 }, rot: along ? (b.x >= a.x ? 0 : 2) : (b.y >= a.y ? 1 : 3), far: loop === 1, accent: env.accentColor('glashafen') });
    }
  });

  // ---- street furniture and edict looks: only where the light network reaches
  const light = derived.light.level, girl = env.looks.has('girlanden'), planter = env.looks.has('pflanzkuebel') ? 1 : 0;
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
    const i = y * MAP_W + x, t = world.terrain[i];
    if (t === Terrain.Street) {
      if (light[i]! < 1) continue;
      const m = (x + 2 * y) % 5;
      if (m === 0) { const d = districtAt(x, y); prop(`pl${i}`, 'lamp', x + 0.14, y + 0.14, { level: planter, style: d ? env.styleOf(d) : 0, lamp: true }); }
      else if (girl && m === 2 && (x + y) % 2 === 0) {
        const alongX = x > 0 && x < MAP_W - 1 && world.terrain[i - 1] === Terrain.Street && world.terrain[i + 1] === Terrain.Street;
        prop(`pg${i}`, 'garland', x + 0.5, y + 0.5, { rot: alongX ? 1 : 0 });
      }
    } else if (t === Terrain.Plaza) {
      if (girl && light[i]! >= 1 && occ[i] === -1 && (x * 3 + y) % 7 === 0) prop(`pf${i}`, 'feuerschale', x + 0.5, y + 0.5);
    } else if (world.rubble[i] === 1 && occ[i] === OCC_BLOCKED && (x * 5 + y * 3) % 4 === 0) {
      prop(`pw${i}`, 'wreck', x + 0.5, y + 0.5, { dims: { w: 1, d: 1, h: 1, count: (x + y) % 3 }, seed: (x ^ y) & 3 });
    }
  }
  if (env.looks.has('torfeuer')) {
    for (const id of DISTRICTS) {
      if (state.districts[id]?.state !== 'open') continue;
      const r = content.districts[id]?.rect;
      if (!r) continue;
      const gates: number[] = [];
      for (let x = r.x; x < r.x + r.w; x++) for (const y of [r.y, r.y + r.h - 1]) if (world.terrain[idx(x, y)] === Terrain.Street) gates.push(idx(x, y));
      for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (const x of [r.x, r.x + r.w - 1]) if (world.terrain[idx(x, y)] === Terrain.Street) gates.push(idx(x, y));
      const step = Math.max(1, Math.floor(gates.length / 4));
      for (let g = 0; g < gates.length && g < step * 4; g += step) { const i = gates[g]!; prop(`pt${i}`, 'torfeuer', (i % MAP_W) + 0.82, Math.floor(i / MAP_W) + 0.82, { accent: env.accentColor(id) }); }
    }
  }

  // ---- Andenken at their anchors (14.6)
  const owned = new Set(state.codex.andenken ?? []);
  if (owned.size > 0) {
    const first = (...types: string[]): { x: number; z: number; h: number } | null => {
      for (const b of state.buildings.list) if (types.includes(b.type) && b.level > 0) {
        const def = content.buildings[b.type]!, r = footprintRect(def.size, b.x, b.y, b.rot);
        return { x: r.x, z: r.y, h: def.visual.height[Math.max(0, b.level - 1)] ?? 1 };
      }
      return null;
    };
    const home = first('unterschlupf'), plaza = first('marktplatz', 'laternenplatz'), beacon = first('leuchtfeuer'), wabe = first('wabensegment'), quay = first('hausboot', 'kai', 'gezeitenturbine');
    const star = world.sites.find((s) => s.ref === 'mp_sternwarte');
    const at = state.specialists.odile?.at, lead = at?.k === 'building' ? derived.buildingIndex.get(at.id) : undefined;
    const odile = lead ? { x: lead.x - 0.02, z: lead.y + 0.5, h: 0 } : null;
    const ANCHOR: Record<AndenkenProp, { x: number; z: number; h: number } | null | undefined> = {
      zettelwand: home && { x: home.x + 0.5, z: home.z - 0.02, h: 0 }, tasse: home && { x: home.x + 2.4, z: home.z - 0.02, h: 0 }, teleskop: home && { x: home.x + 1.5, z: home.z + 1.5, h: home.h },
      leselampe: odile ?? (home && { x: home.x - 0.02, z: home.z + 1.5, h: 0 }), glockenspiel: beacon && { x: beacon.x - 0.02, z: beacon.z + 0.5, h: 0 },
      apfelbaum: plaza && { x: plaza.x - 0.3, z: plaza.z + 0.5, h: 0 }, feuerkorb: plaza && { x: plaza.x + 0.5, z: plaza.z - 0.3, h: 0 }, spiegel: plaza && { x: plaza.x + 1.5, z: plaza.z - 0.3, h: 0 },
      wellenzaehler: quay && { x: quay.x - 0.1, z: quay.z + 0.5, h: 0 }, mooskissen: wabe && { x: wabe.x + 0.5, z: wabe.z - 0.1, h: 0 },
      okular: star && { x: star.rect.x - 0.2, z: star.rect.y + 0.5, h: 0 },
    };
    for (const id of ANDENKEN_PROPS) { const a = ANCHOR[id]; if (owned.has(id) && a) prop(`a${id}`, `andenken_${id}`, a.x, a.z, { y: a.h }); }
  }
  return out;
}

// ------------------------------------------------------------------------------------------------ draw calls
export const DRAW_CALL_BUDGET: Readonly<Record<QualityConfig['preset'], number>> = { low: 44, medium: 86, high: 110 };

export interface DrawCallInput {
  quality: Pick<QualityConfig, 'preset' | 'meshesPerChunk' | 'lod0MaxChunks'>;
  /** Chunks at LOD0 this frame (rc.lod0Chunks()). */
  lod0: readonly number[];
  /** Which batches of a chunk have geometry: bit 1 = buildings, bit 2 = ruins / landmarks / props. */
  chunkContent(chunk: number): number;
  megaQuadrants: number; backdrop: boolean; border: boolean; greenery: boolean; glow: boolean; ghost: 0 | 1 | 2;
}
/** Draw calls the layer issues in a frame with this layout (the layer follows exactly this rule). */
export function countDrawCalls(inp: DrawCallInput): number {
  let n = 0;
  const lod0 = inp.lod0.slice(0, inp.quality.lod0MaxChunks), inLod0 = new Set(lod0);
  for (const c of lod0) {
    const content = inp.chunkContent(c);
    n += inp.quality.meshesPerChunk === 1 ? (content ? 1 : 0) : (content & 1 ? 1 : 0) + (content & 2 ? 1 : 0);
  }
  const N = MAP_W / CHUNK;
  for (let s = 0; s < (N / 2) * (N / 2); s++) {
    const sx = (s % (N / 2)) * 2, sy = Math.floor(s / (N / 2)) * 2;
    let far = false;
    for (const c of [sy * N + sx, sy * N + sx + 1, (sy + 1) * N + sx, (sy + 1) * N + sx + 1]) if (!inLod0.has(c) && inp.chunkContent(c) !== 0) far = true;
    if (far) n++;
  }
  n += Math.min(4, inp.megaQuadrants) + (inp.backdrop ? 1 : 0) + (inp.border ? 1 : 0) + (inp.greenery ? (inp.quality.preset === 'low' ? 1 : 2) : 0) + (inp.glow ? 1 : 0) + inp.ghost;
  return n;
}
