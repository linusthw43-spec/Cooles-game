// Buildings layer (ARCHITECTURE 14.4): every built thing of the city as procedural geometry, batched per chunk.
//   LOD0   one or two meshes per 16 x 16 chunk (buildings / ruins + landmarks + props), built on demand for rc.lod0Chunks()
//   LOD1   one mesh per 2 x 2 super-chunk; the index ranges of chunks that are shown at LOD0 are cut out
//   megastructures and Wunder in at most four quadrant meshes, the backdrop skyline, the district borders, the greenery,
//   one instanced draw for all glow sprites, the placement ghost (two draws) and offscreen thumbnails.
// Per-object state (construction clip, lit windows, power, selection, accent) lives in a small texture, so nothing is
// re-batched when a timer runs, a window share changes or the selection moves.
import * as THREE from 'three';
import { CHUNK, MAP_H, MAP_W } from '../../core/constants';
import { footprintRect, idx, inMap } from '../../core/grid';
import type { BuildingId } from '../../core/ids';
import type { PickResult } from '../../core/ports';
import type { PlacementCheck } from '../../core/queries';
import type { Rot } from '../../core/types';
import { RENDER_ORDER } from '../shared';
import type { BuildingsLayer, FrameInfo, QualityConfig, RenderContext } from '../shared';
import { BatchBuffer, GLOW_STRIDE, SlotMap, collectGlow, mergeInto } from './batch';
import type { BatchItem } from './batch';
import { BUILDING_BLUEPRINTS } from './blueprints/buildings';
import { LANDMARK_BLUEPRINTS, landmarkLevel } from './blueprints/landmarks';
import { PROP_BLUEPRINTS } from './blueprints/props';
import { Growth, buildBackdrop, buildBorder, buildGreenery } from './environment';
import type { Placed } from './environment';
import { OBJ_FLAG, chunkOfObject, collect, quadrantOf, superChunkOf } from './layout';
import type { SceneObject } from './layout';
import { clearTemplateCache, designDims, template } from './procgen/compile';
import type { MeshTemplate } from './procgen/mesh';
import { BUILDING_FRAG, BUILDING_VERT, GLOW_FRAG, GLOW_VERT, HOLO_FRAG, HOLO_VERT, OBJ_SLOTS, OBJ_TEX_H, OBJ_TEX_W } from './shaders';

const NC = MAP_W / CHUNK;                 // chunks per side
const NS = NC / 2;                        // super-chunks per side
const MAX_GLOW = 1600;
/** Residents and building efficiency change without an event: the lit-window share and power are re-read this often. */
const REFRESH_SEC = 4;
/** The four chunks of each super-chunk, in range order. */
const SUPER_CHUNKS: readonly (readonly number[])[] = Array.from({ length: NS * NS }, (_, s) => {
  const sx = (s % NS) * 2, sy = Math.floor(s / NS) * 2;
  return [sy * NC + sx, sy * NC + sx + 1, (sy + 1) * NC + sx, (sy + 1) * NC + sx + 1];
});

type Uniforms = Record<string, THREE.IUniform>;

/** A BatchBuffer with its GPU geometry and mesh. GPU buffers are re-created only when the buffer grew. */
class GpuBatch {
  readonly buf = new BatchBuffer();
  readonly mesh: THREE.Mesh;
  private geo: THREE.BufferGeometry | null = null;
  private gen = -1;
  triangles = 0;
  constructor(material: THREE.Material, order: number, parent: THREE.Object3D) {
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = order; this.mesh.visible = false;
    parent.add(this.mesh);
  }
  merge(items: readonly BatchItem[]): void { this.triangles = mergeInto(this.buf, items); this.upload(); }
  /** Pushes the buffer to the GPU. */
  upload(): void {
    const b = this.buf;
    if (this.gen !== b.generation) {
      this.geo?.dispose(); this.mesh.geometry.dispose();
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(b.position, 3));
      g.setAttribute('normal', new THREE.BufferAttribute(b.normal, 4, true));
      g.setAttribute('uv', new THREE.BufferAttribute(b.uv, 2));
      g.setAttribute('color', new THREE.BufferAttribute(b.color, 4, true));
      g.setAttribute('mat', new THREE.BufferAttribute(b.mat, 4));
      g.setAttribute('aObj', new THREE.BufferAttribute(b.obj, 2));
      g.setIndex(new THREE.BufferAttribute(b.index, 1));
      for (const n of ['position', 'normal', 'uv', 'color', 'mat', 'aObj']) (g.getAttribute(n) as THREE.BufferAttribute).setUsage(THREE.DynamicDrawUsage);
      this.geo = g; this.mesh.geometry = g; this.gen = b.generation;
    } else if (this.geo) {
      for (const n of ['position', 'normal', 'uv', 'color', 'mat', 'aObj']) {
        const a = this.geo.getAttribute(n) as THREE.BufferAttribute;
        a.clearUpdateRanges(); a.addUpdateRange(0, b.vertexCount * a.itemSize); a.needsUpdate = true;
      }
      this.indexChanged(b.indexCount);
    }
    this.geo!.setDrawRange(0, b.indexCount);
  }
  indexChanged(count: number): void {
    const i = this.geo?.index;
    if (!i) return;
    i.clearUpdateRanges(); i.addUpdateRange(0, Math.max(3, count)); i.needsUpdate = true;
    this.geo!.setDrawRange(0, count);
  }
  get empty(): boolean { return this.buf.indexCount === 0; }
  dispose(): void { this.mesh.parent?.remove(this.mesh); this.geo?.dispose(); this.mesh.geometry.dispose(); this.geo = null; }
}

interface Lod0Chunk { a: GpuBatch; b: GpuBatch | null; stale: boolean; lastUsed: number }
interface SuperChunk { batch: GpuBatch; full: Uint32Array; ranges: { chunk: number; start: number; count: number }[]; hidden: number; stale: boolean }

export function createBuildingsLayer(rc: RenderContext): BuildingsLayer {
  let quality: QualityConfig = rc.quality;
  const heights = new Float32Array(MAP_W * MAP_H);

  // ---- object state texture
  const stateData = new Uint8Array(OBJ_TEX_W * OBJ_TEX_H * 4);
  const objTex = new THREE.DataTexture(stateData, OBJ_TEX_W, OBJ_TEX_H, THREE.RGBAFormat, THREE.UnsignedByteType);
  objTex.magFilter = objTex.minFilter = THREE.NearestFilter; objTex.generateMipmaps = false; objTex.colorSpace = THREE.NoColorSpace;
  const slots = new SlotMap(OBJ_SLOTS);
  const writeState = (slot: number, clip: number, lit: number, power: number, flags: number, accent: number, charge: number): void => {
    const o = slot * 8;
    stateData[o] = Math.round(Math.max(0, Math.min(1, clip)) * 255); stateData[o + 1] = Math.round(Math.max(0, Math.min(1, lit)) * 255);
    stateData[o + 2] = Math.round(Math.max(0, Math.min(1, power)) * 255); stateData[o + 3] = flags & 255;
    stateData[o + 4] = (accent >> 16) & 255; stateData[o + 5] = (accent >> 8) & 255; stateData[o + 6] = accent & 255; stateData[o + 7] = Math.round(Math.max(0, Math.min(1, charge)) * 255);
  };

  // ---- materials (three programs)
  const uLampScale = { value: 1 }, uLook = { value: new THREE.Vector4() }, uWinTime = { value: 1 };
  const buildingMat = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: BUILDING_VERT, fragmentShader: BUILDING_FRAG,
    uniforms: { ...(rc.uniforms as unknown as Uniforms), uObjTex: { value: objTex }, uLampScale, uLook, uWinTime },
  });
  const glowMat = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: GLOW_VERT, fragmentShader: GLOW_FRAG, uniforms: { ...(rc.uniforms as unknown as Uniforms), uLampScale },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const holo = (kind: number, opts: THREE.ShaderMaterialParameters): THREE.RawShaderMaterial & { uniforms: Uniforms } => new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: HOLO_VERT, fragmentShader: HOLO_FRAG,
    uniforms: { ...(rc.uniforms as unknown as Uniforms), uKind: { value: kind }, uTint: { value: new THREE.Color(0x45e0e8) }, uThumbAccent: { value: new THREE.Color(1, 0.7, 0.28) } }, ...opts,
  });
  const ghostMat = holo(0, { transparent: true, depthWrite: false });
  const cellsMat = holo(2, { transparent: true, depthWrite: false, depthTest: false });
  const thumbMat = holo(1, {});

  // ---- scene content
  let objects: SceneObject[] = [];
  const byChunk: SceneObject[][] = Array.from({ length: NC * NC }, () => []);
  const byQuad: SceneObject[][] = [[], [], [], []];
  const chunkSig: string[] = Array.from({ length: NC * NC }, () => '');
  const quadSig: string[] = ['', '', '', ''];
  const chunkContent = new Uint8Array(NC * NC);
  const lod0 = new Map<number, Lod0Chunk>();
  const supers: SuperChunk[] = [];
  const chunkGlow1 = new Map<number, number[]>();
  for (let s = 0; s < NS * NS; s++) supers.push({ batch: new GpuBatch(buildingMat, RENDER_ORDER.buildings, rc.groups.buildings), full: new Uint32Array(0), ranges: [], hidden: 0, stale: true });
  const megas = [0, 1, 2, 3].map(() => ({ near: new GpuBatch(buildingMat, RENDER_ORDER.megastructures, rc.groups.buildings), far: new GpuBatch(buildingMat, RENDER_ORDER.megastructures, rc.groups.buildings), stale: true, cx: 0, cz: 0, n: 0 }));
  const border = new GpuBatch(buildingMat, RENDER_ORDER.ruins, rc.groups.world);
  const backdrop = new GpuBatch(buildingMat, RENDER_ORDER.ruins, rc.groups.world);
  const greenLow = new GpuBatch(buildingMat, RENDER_ORDER.ruins, rc.groups.buildings);
  const greenTrees = new GpuBatch(buildingMat, RENDER_ORDER.ruins, rc.groups.buildings);
  const growth = new Growth();

  // ---- glow sprites: one instanced draw
  const glowGeo = new THREE.InstancedBufferGeometry();
  glowGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3));
  glowGeo.setIndex([0, 1, 2, 0, 2, 3]);
  const glowPos = new THREE.InstancedBufferAttribute(new Float32Array(MAX_GLOW * 4), 4), glowCol = new THREE.InstancedBufferAttribute(new Float32Array(MAX_GLOW * 4), 4);
  glowPos.setUsage(THREE.DynamicDrawUsage); glowCol.setUsage(THREE.DynamicDrawUsage);
  glowGeo.setAttribute('aPos', glowPos); glowGeo.setAttribute('aCol', glowCol);
  glowGeo.instanceCount = 0;
  const glowMesh = new THREE.Mesh(glowGeo, glowMat);
  glowMesh.frustumCulled = false; glowMesh.matrixAutoUpdate = false; glowMesh.renderOrder = RENDER_ORDER.glow; glowMesh.visible = false;
  rc.groups.fx.add(glowMesh);
  let glowDirty = true;

  // ---- ghost
  const ghost = new GpuBatch(ghostMat, RENDER_ORDER.overlay, rc.groups.overlay);
  const cellsGeo = new THREE.BufferGeometry();
  const cellsPos = new THREE.BufferAttribute(new Float32Array(64 * 4 * 3), 3), cellsColor = new THREE.BufferAttribute(new Uint8Array(64 * 4 * 4), 4, true);
  cellsGeo.setAttribute('position', cellsPos); cellsGeo.setAttribute('color', cellsColor);
  { const ix: number[] = []; for (let i = 0; i < 64; i++) ix.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4, i * 4 + 3, i * 4 + 2); cellsGeo.setIndex(ix); }
  cellsGeo.setDrawRange(0, 0);
  const cellsMesh = new THREE.Mesh(cellsGeo, cellsMat);
  cellsMesh.frustumCulled = false; cellsMesh.matrixAutoUpdate = false; cellsMesh.renderOrder = RENDER_ORDER.overlay; cellsMesh.visible = false;
  rc.groups.overlay.add(cellsMesh);
  let ghostSpec: { building: BuildingId; level: number } | null = null;

  // ---- bookkeeping
  let layoutDirty = true, lastCollect = -1e9, lightVersion = -1, frameNo = 0, timeSec = 0, greenDirty = true, lastGreen = -1e9, stateDirty = true;
  let selectedKey = '';
  let lod0Key = 0;
  const shown = new Uint8Array(NC * NC);
  const anims = new Map<string, { t0: number; from: number; to: number; dur: number }>();
  const fading: { obj: SceneObject; until: number }[] = [];
  const timerStart = new Map<string, number>();
  const thumbs = new Map<string, string>();
  let thumbTarget: THREE.WebGLRenderTarget | null = null;

  const env = (): Parameters<typeof collect>[1] => ({ styleOf: (d) => rc.styleOf(d), accentColor: (d) => rc.accentColor(d), looks: rc.edictLooks() });
  const tplOf = (o: SceneObject, lod: 0 | 1): MeshTemplate => template(o.bp, o.level, o.seed, lod, o.style, o.dims);
  const itemOf = (o: SceneObject, lod: 0 | 1): BatchItem => ({
    tpl: tplOf(o, lod), x: o.cx, y: o.y, z: o.cz, rot: o.rot, slot: slots.get(o.key), height: Math.max(0.2, o.dims.h), accent: o.accent,
    glow: !(o.flags & OBJ_FLAG.buildLine) && o.power > 0.2, ...(o.lamp ? { lamp: true } : {}),
  });
  const placedItem = (p: Placed): BatchItem => ({ tpl: p.tpl, x: p.x, y: 0, z: p.z, rot: p.rot, slot: 0, height: 64, accent: 0xffb347, glow: false });

  function recollect(): void {
    layoutDirty = false; lastCollect = timeSec;
    const view = rc.game.view;
    lightVersion = view.derived.light.version;
    objects = collect(view, env());
    for (const f of fading) objects.push(f.obj);
    for (const l of byChunk) l.length = 0;
    for (const l of byQuad) l.length = 0;
    heights.fill(0);
    const alive = new Set<string>();
    for (const o of objects) {
      alive.add(o.key);
      if (o.layer === 2) byQuad[quadrantOf(o)]!.push(o); else byChunk[chunkOfObject(o)]!.push(o);
      if (o.rect && o.topH > 0) {
        const r = o.rect;
        for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (inMap(x, y) && heights[idx(x, y)]! < o.topH) heights[idx(x, y)] = o.topH;
      }
      if (o.timer && !timerStart.has(o.key)) timerStart.set(o.key, view.state.time.tick);
    }
    for (const k of timerStart.keys()) if (!alive.has(k)) timerStart.delete(k);
    slots.sweep(alive);
    for (let c = 0; c < NC * NC; c++) {
      const list = byChunk[c]!;
      let sig = '', content = 0;
      for (const o of list) { sig += o.key + ':' + o.sig + ';'; content |= o.layer === 0 ? 1 : 2; }
      chunkContent[c] = content;
      if (sig !== chunkSig[c]) {
        chunkSig[c] = sig;
        const l = lod0.get(c); if (l) l.stale = true;
        supers[superChunkOf(c)]!.stale = true;
      }
    }
    for (let q = 0; q < 4; q++) {
      let sig = '';
      for (const o of byQuad[q]!) sig += o.key + ':' + o.sig + ';';
      if (sig !== quadSig[q]) { quadSig[q] = sig; megas[q]!.stale = true; }
    }
    greenDirty = true; stateDirty = true;
  }

  function buildSuper(s: number): void {
    const sc = supers[s]!, items: BatchItem[] = [];
    sc.ranges = [];
    let start = 0;
    for (const c of SUPER_CHUNKS[s]!) {
      let count = 0;
      const own: BatchItem[] = [];
      for (const o of byChunk[c]!) if (o.far) { const it = itemOf(o, 1); own.push(it); count += it.tpl.indexCount; }
      for (const it of own) items.push(it);
      chunkGlow1.set(c, collectGlow(own)[1]);                // per chunk, so that a chunk shown at LOD0 does not glow twice
      sc.ranges.push({ chunk: c, start, count });
      start += count;
    }
    sc.batch.merge(items);
    sc.full = sc.batch.buf.index.slice(0, sc.batch.buf.indexCount);
    sc.hidden = -1; sc.stale = false; glowDirty = true;
  }

  /** Cuts the chunks that are drawn at LOD0 out of a super-chunk's index buffer. */
  function applyHidden(sc: SuperChunk, mask: number): void {
    if (sc.hidden === mask) return;
    sc.hidden = mask;
    const dst = sc.batch.buf.index;
    let n = 0;
    sc.ranges.forEach((r, i) => { if (!(mask & (1 << i)) && r.count > 0) { dst.set(sc.full.subarray(r.start, r.start + r.count), n); n += r.count; } });
    sc.batch.indexChanged(n);
    sc.batch.triangles = n / 3;
    sc.batch.mesh.visible = n > 0;
  }

  function buildLod0(c: number): void {
    let l = lod0.get(c);
    const two = quality.meshesPerChunk === 2;
    if (!l) { l = { a: new GpuBatch(buildingMat, RENDER_ORDER.buildings, rc.groups.buildings), b: null, stale: true, lastUsed: frameNo }; lod0.set(c, l); }
    if (two && !l.b) l.b = new GpuBatch(buildingMat, RENDER_ORDER.ruins, rc.groups.buildings);
    if (!two && l.b) { l.b.dispose(); l.b = null; }
    const a: BatchItem[] = [], b: BatchItem[] = [];
    for (const o of byChunk[c]!) (two && o.layer !== 0 ? b : a).push(itemOf(o, 0));
    l.a.merge(a); l.b?.merge(b);
    l.stale = false; glowDirty = true;
  }

  function buildMega(q: number): void {
    const m = megas[q]!, list = byQuad[q]!;
    m.near.merge(list.map((o) => itemOf(o, 0))); m.far.merge(list.map((o) => itemOf(o, 1)));
    m.n = list.length; m.cx = 0; m.cz = 0;
    for (const o of list) { m.cx += o.cx / list.length; m.cz += o.cz / list.length; }
    m.stale = false; glowDirty = true;
  }

  function buildStatic(): void {
    const view = rc.game.view;
    border.merge([{ tpl: buildBorder(view), x: 0, y: 0, z: 0, rot: 0, slot: 0, height: 64, accent: 0, glow: false }]);
    border.mesh.visible = !border.empty;
    backdrop.merge(buildBackdrop(view.state.seed).map(placedItem));
    backdrop.mesh.visible = !backdrop.empty;
  }

  function buildGreen(): void {
    greenDirty = false; lastGreen = timeSec;
    const cell = rc.uniforms.uCellTex.value.image.data as Uint8Array | null;
    const [low, trees] = buildGreenery(rc.game.view, growth, (i) => !!cell && (cell[i * 4 + 3]! & 2) !== 0, quality.preset === 'low' ? 500 : quality.preset === 'medium' ? 1100 : 1800);
    if (quality.preset === 'low') { greenLow.merge(low.map(placedItem)); greenTrees.merge([]); }
    else { greenLow.merge(low.map(placedItem)); greenTrees.merge(trees.map(placedItem)); }
    greenLow.mesh.visible = !greenLow.empty; greenTrees.mesh.visible = !greenTrees.empty;
  }

  function composeGlow(lod0Now: readonly number[]): void {
    glowDirty = false;
    const cap = Math.min(MAX_GLOW, quality.glowSprites), P = glowPos.array as Float32Array, C = glowCol.array as Float32Array;
    let n = 0;
    const add = (g: readonly number[]): void => {
      for (let i = 0; i + GLOW_STRIDE <= g.length && n < cap; i += GLOW_STRIDE, n++) {
        P[n * 4] = g[i]!; P[n * 4 + 1] = g[i + 1]!; P[n * 4 + 2] = g[i + 2]!; P[n * 4 + 3] = g[i + 3]!;
        C[n * 4] = g[i + 4]!; C[n * 4 + 1] = g[i + 5]!; C[n * 4 + 2] = g[i + 6]!; C[n * 4 + 3] = g[i + 7]!;
      }
    };
    for (const m of megas) { add(m.near.buf.glow[1]); add(m.near.buf.glow[0]); }
    const near = new Set<number>();
    for (const c of lod0Now) { const l = lod0.get(c); if (l && !l.stale) { near.add(c); add(l.a.buf.glow[1]); if (l.b) add(l.b.buf.glow[1]); } }
    for (const [c, g] of chunkGlow1) if (!near.has(c)) add(g);
    for (const c of lod0Now) { const l = lod0.get(c); if (l && near.has(c)) { add(l.a.buf.glow[0]); if (l.b) add(l.b.buf.glow[0]); } }
    glowPos.clearUpdateRanges(); glowPos.addUpdateRange(0, n * 4); glowPos.needsUpdate = true;
    glowCol.clearUpdateRanges(); glowCol.addUpdateRange(0, n * 4); glowCol.needsUpdate = true;
    glowGeo.instanceCount = n;
    glowMesh.visible = n > 0;
  }

  /** Writes the dynamic state of every object (cheap: a few thousand texels). */
  function refreshState(): void {
    stateDirty = false;
    const view = rc.game.view, tick = view.state.time.tick;
    writeState(0, 1, 0, 1, 0, 0xffb347, 1);
    const charge = view.derived.energy.capacity > 0 ? Math.max(0, Math.min(1, view.state.light.battery / view.derived.energy.capacity)) : 1;
    for (const o of objects) {
      const slot = slots.peek(o.key);
      if (!slot) continue;
      let clip = 1, flags = o.flags;
      if (o.timer) {
        let p = 0;
        if (o.timer.of === 'building') {
          const t = view.q.city.timer(o.timer.id as number);
          p = t && t.totalSec > 0 ? 1 - t.remainingSec / t.totalSec : 0;
        } else {
          // CONTRACT-GAP: RuinState carries timerEnd but neither the start nor the duration of a salvage; the progress is measured from the tick the layer first saw the timer
          const end = view.state.ruins[o.timer.id as number]?.timerEnd, t0 = timerStart.get(o.key) ?? tick;
          p = end !== undefined && end > t0 ? (tick - t0) / (end - t0) : 0;
        }
        p = Math.max(0, Math.min(1, p));
        clip = o.timer.kind === 'rise' ? 0.06 + 0.94 * p : 1 - 0.9 * p;
      }
      const an = anims.get(o.key);
      if (an) {
        const k = Math.min(1, (timeSec - an.t0) / an.dur), e = k * k * (3 - 2 * k);
        clip = an.from + (an.to - an.from) * e; flags |= OBJ_FLAG.buildLine;
        if (k >= 1 && an.to >= 1) anims.delete(o.key);
      }
      if (o.key === selectedKey) flags |= OBJ_FLAG.selected;
      writeState(slot, clip, o.lit, o.power, flags, o.accent, charge);
    }
    objTex.needsUpdate = true;
  }

  function fullRebuild(): void {
    clearTemplateCache();
    for (const l of lod0.values()) { l.a.dispose(); l.b?.dispose(); }
    lod0.clear(); chunkSig.fill(''); quadSig.fill(''); chunkGlow1.clear(); anims.clear(); fading.length = 0; timerStart.clear(); slots.clear(); thumbs.clear();
    growth.seed(rc.game.view);
    recollect();
    for (let s = 0; s < supers.length; s++) buildSuper(s);
    for (let q = 0; q < 4; q++) buildMega(q);
    buildStatic(); buildGreen(); refreshState();
    lod0Key = 0x7fffffff; glowDirty = true;
  }

  function keyOf(t: PickResult | null): string {
    if (!t) return '';
    return t.k === 'building' ? `b${t.id}` : t.k === 'ruin' ? `r${t.ruin}` : t.k === 'landmark' ? `l${t.id}` : t.k === 'megaproject' ? `m${t.id}` : '';
  }

  // ---- thumbnails: the blueprint rendered once into a small target, cached as a data URL
  function renderThumb(tpl: MeshTemplate, size: number, accent: number): string {
    if (typeof document === 'undefined') return '';
    const px = Math.max(32, Math.min(512, Math.round(size)));
    if (!thumbTarget || thumbTarget.width !== px) { thumbTarget?.dispose(); thumbTarget = new THREE.WebGLRenderTarget(px, px, { depthBuffer: true }); }
    const batch = new GpuBatch(thumbMat, 0, new THREE.Group());
    batch.merge([{ tpl, x: 0, y: 0, z: 0, rot: 0, slot: 0, height: 1, accent, glow: false }]);
    batch.mesh.visible = true;
    const scene = new THREE.Scene(); scene.add(batch.mesh);
    const ext = Math.max(tpl.max[0] - tpl.min[0], tpl.max[2] - tpl.min[2], 1), h = Math.max(tpl.max[1], 0.5), half = Math.max(ext * 0.74, h * 0.45 + ext * 0.4) * 1.04;
    const cam = new THREE.OrthographicCamera(-half, half, half, -half, 0.1, 400);
    cam.position.set(60, 52 + h * 0.42, 60); cam.lookAt(0, h * 0.42, 0); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    (thumbMat.uniforms.uThumbAccent!.value as THREE.Color).setHex(accent);
    const r = rc.renderer, prevTarget = r.getRenderTarget(), prevColor = new THREE.Color(), prevAlpha = r.getClearAlpha();
    r.getClearColor(prevColor);
    r.setRenderTarget(thumbTarget); r.setClearColor(0x000000, 0); r.clear(true, true, true);
    r.render(scene, cam);
    const pixels = new Uint8Array(px * px * 4);
    r.readRenderTargetPixels(thumbTarget, 0, 0, px, px, pixels);
    r.setRenderTarget(prevTarget); r.setClearColor(prevColor, prevAlpha);
    batch.dispose();
    const canvas = document.createElement('canvas'); canvas.width = px; canvas.height = px;
    const ctx = canvas.getContext('2d');
    if (!ctx) return '';
    const img = ctx.createImageData(px, px);
    for (let y = 0; y < px; y++) img.data.set(pixels.subarray((px - 1 - y) * px * 4, (px - y) * px * 4), y * px * 4);
    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL('image/png');
  }

  const layer: BuildingsLayer = {
    init() { fullRebuild(); },
    rebuild() { fullRebuild(); },
    onEvent(ev) {
      const t = ev.type;
      if (t === 'game/loaded' || t === 'game/started') { fullRebuild(); return; }
      if (t === 'building/removed') {
        const o = objects.find((q) => q.key === `b${ev.id}`);
        if (o && o.layer === 0) {                               // the building sinks, a heap stays for a moment
          const key = `x${ev.id}_${frameNo}`;
          fading.push({ obj: { ...o, key, sig: o.sig + key, far: false }, until: timeSec + 0.7 });
          anims.set(key, { t0: timeSec, from: 1, to: 0.02, dur: 0.7 });
          const r = ev.rect;
          fading.push({ obj: { ...o, key: key + 'h', bp: PROP_BLUEPRINTS.heap, level: 0, seed: 0, style: 0, dims: { w: r.w, d: r.h, h: 1 }, rot: 0, layer: 1, far: false, flags: 0, lit: 0, sig: 'heap' + key, topH: 0 }, until: timeSec + 2.2 });
          delete fading[fading.length - 1]!.obj.timer; delete fading[fading.length - 2]!.obj.timer;
        }
        layoutDirty = true;
      } else if (t === 'building/completed') { anims.set(`b${ev.id}`, { t0: timeSec, from: 0.72, to: 1, dur: 0.8 }); layoutDirty = true; }
      else if (t.startsWith('building/') || t.startsWith('ruin/') || t.startsWith('landmark/') || t.startsWith('megaproject/') || t.startsWith('district/') || t.startsWith('job/')
        || t === 'rubble/cleared' || t === 'style/changed' || t === 'edict/changed' || t === 'codex/added' || t === 'echo/found' || t === 'pickup/collected'
        || t === 'specialist/assigned' || t === 'light/stimmung') layoutDirty = true;
      else if (t === 'light/source' || t === 'light/shortage') stateDirty = true;
    },
    update(frame: FrameInfo) {
      frameNo++; timeSec = frame.timeSec;
      const view = rc.game.view, looks = rc.edictLooks(), dt = Math.min(0.1, frame.dtMs / 1000);
      // looks that are pure uniforms
      uLampScale.value += ((looks.has('halbflamme') ? 0.5 : 1) - uLampScale.value) * Math.min(1, dt * 3);
      const fest = looks.has('fensterfest') && view.clock.day % 20 === 0 ? 1 : 0;
      uLook.value.set(looks.has('werkslicht') ? 1 : 0, looks.has('zyanlicht') ? 1 : 0, fest, looks.has('pflanzkuebel') ? 1 : 0);
      // share of lit windows over the day: evening full, deep night thinned out, a few by day
      const ph = frame.dayPhase01, late = Math.max(0, 1 - Math.abs(ph - 0.92) * 9);
      uWinTime.value = 0.22 + 0.78 * frame.night01 * (1 - 0.5 * late);

      for (let i = fading.length - 1; i >= 0; i--) if (fading[i]!.until <= timeSec) { anims.delete(fading[i]!.obj.key); fading.splice(i, 1); layoutDirty = true; }
      if (!layoutDirty && (view.derived.light.version !== lightVersion ? timeSec - lastCollect > 1.5 : timeSec - lastCollect > REFRESH_SEC)) layoutDirty = true;
      if (layoutDirty && (timeSec - lastCollect > 0.12 || frameNo < 4)) recollect();

      // one batch per frame, nearest first
      const all0 = rc.lod0Chunks(), lod0Now = all0.length > quality.lod0MaxChunks ? all0.slice(0, quality.lod0MaxChunks) : all0;
      let budget = 1;
      for (const c of lod0Now) {
        const l = lod0.get(c);
        if (l) l.lastUsed = frameNo;
        if (budget > 0 && (!l || l.stale) && chunkContent[c]) { buildLod0(c); budget--; }
      }
      if (budget > 0) for (let s = 0; s < supers.length && budget > 0; s++) if (supers[s]!.stale) { buildSuper(s); budget--; }
      for (let q = 0; q < 4; q++) if (megas[q]!.stale) buildMega(q);
      if (growth.step(view)) greenDirty = true;
      if (greenDirty && timeSec - lastGreen > 3 && budget > 0) buildGreen();

      // visibility
      let key = 0;
      shown.fill(0);
      for (const c of lod0Now) { key = (Math.imul(key, 31) + c + 1) | 0; const l = lod0.get(c); if (l && (!l.a.empty || (l.b && !l.b.empty)) && chunkContent[c]) shown[c] = 1; }
      key = (Math.imul(key, 31) + lod0Now.length) | 0;
      for (const [c, l] of lod0) { const v = shown[c] === 1; l.a.mesh.visible = v && !l.a.empty; if (l.b) l.b.mesh.visible = v && !l.b.empty; }
      for (let s = 0; s < supers.length; s++) {
        const cs = SUPER_CHUNKS[s]!;
        let mask = 0;
        for (let i = 0; i < 4; i++) if (shown[cs[i]!]) mask |= 1 << i;
        applyHidden(supers[s]!, mask);
      }
      const cam = rc.cameraState();
      for (const m of megas) {
        const near = cam.distance <= quality.lod0Distance && Math.hypot(m.cx - cam.tx, m.cz - cam.tz) < 56;
        m.near.mesh.visible = m.n > 0 && near; m.far.mesh.visible = m.n > 0 && !near;
      }
      if (key !== lod0Key) { lod0Key = key; glowDirty = true; }
      // free LOD0 chunks the camera left behind
      if (lod0.size > quality.lod0MaxChunks + 6) for (const [c, l] of lod0) if (frameNo - l.lastUsed > 240) { l.a.dispose(); l.b?.dispose(); lod0.delete(c); }
      if (glowDirty) composeGlow(lod0Now);
      if (stateDirty || anims.size > 0 || frameNo % 6 === 0) refreshState();
    },
    setQuality(q) {
      const mesh = q.meshesPerChunk !== quality.meshesPerChunk;
      quality = q;
      if (mesh) for (const l of lod0.values()) l.stale = true;
      greenDirty = true; glowDirty = true; lastGreen = -1e9;
    },
    dispose() {
      for (const l of lod0.values()) { l.a.dispose(); l.b?.dispose(); }
      lod0.clear();
      for (const s of supers) s.batch.dispose();
      for (const m of megas) { m.near.dispose(); m.far.dispose(); }
      border.dispose(); backdrop.dispose(); greenLow.dispose(); greenTrees.dispose(); ghost.dispose();
      rc.groups.fx.remove(glowMesh); rc.groups.overlay.remove(cellsMesh);
      glowGeo.dispose(); cellsGeo.dispose(); objTex.dispose(); thumbTarget?.dispose();
      buildingMat.dispose(); glowMat.dispose(); ghostMat.dispose(); cellsMat.dispose(); thumbMat.dispose();
      clearTemplateCache();
    },
    async thumbnail(req) {
      const view = rc.game.view, style = req.style ?? 0, accent = rc.accentColor(null);
      const key = `${req.building ?? ''}|${req.landmark ?? ''}|${req.purpose ?? ''}|${req.level ?? 0}|${style}|${accent}|${req.size}`;
      let url = thumbs.get(key);
      if (url === undefined) {
        let tpl: MeshTemplate | null = null;
        if (req.landmark && LANDMARK_BLUEPRINTS[req.landmark]) {
          const bp = LANDMARK_BLUEPRINTS[req.landmark], def = view.content.landmarks[req.landmark];
          const level = req.purpose ? landmarkLevel(3, req.purpose) : Math.max(0, Math.min(2, req.level ?? 0));
          tpl = template(bp, level, 0, 0, 0, { w: bp.size[0], d: bp.size[1], h: def?.height ?? bp.heights[0]! });
        } else if (req.building && BUILDING_BLUEPRINTS[req.building]) {
          const bp = BUILDING_BLUEPRINTS[req.building], level = Math.max(1, Math.min(bp.levels, req.level ?? 1));
          tpl = template(bp, level, 0, 0, style, designDims(bp, level));
        }
        url = tpl ? renderThumb(tpl, req.size, accent) : '';
        if (thumbs.size > 160) thumbs.clear();
        thumbs.set(key, url);
      }
      return url;
    },
    ghost: {
      begin(spec) {
        ghostSpec = spec;
        const bp = BUILDING_BLUEPRINTS[spec.building];
        if (!bp) return;
        const level = Math.max(1, Math.min(bp.levels, spec.level));
        ghost.merge([{ tpl: template(bp, level, 0, 0, 0, designDims(bp, level)), x: 0, y: 0, z: 0, rot: 0, slot: 0, height: 1, accent: 0, glow: false }]);
        ghost.mesh.visible = false;
      },
      set(x: number, y: number, rot: Rot, valid: boolean, cells: PlacementCheck['cells']) {
        if (!ghostSpec) return;
        const def = rc.game.view.content.buildings[ghostSpec.building];
        if (!def) return;
        const rect = footprintRect(def.size, x, y, rot);
        ghost.mesh.matrix.makeRotationY(-rot * Math.PI / 2).setPosition(rect.x + rect.w / 2, 0.03, rect.y + rect.h / 2);
        ghost.mesh.matrixWorldNeedsUpdate = true;
        ghost.mesh.visible = !ghost.empty;
        (ghostMat.uniforms.uTint!.value as THREE.Color).setHex(valid ? 0x45e0e8 : 0xff5a4a);
        const P = cellsPos.array as Float32Array, C = cellsColor.array as Uint8Array, n = Math.min(64, cells.length);
        for (let i = 0; i < n; i++) {
          const c = cells[i]!, o = i * 12, e = 0.06;
          P.set([c.x + e, 0.05, c.y + e, c.x + 1 - e, 0.05, c.y + e, c.x + 1 - e, 0.05, c.y + 1 - e, c.x + e, 0.05, c.y + 1 - e], o);
          for (let v = 0; v < 4; v++) C.set(c.ok ? [40, 200, 210, 255] : [255, 60, 44, 255], i * 16 + v * 4);
        }
        cellsPos.needsUpdate = true; cellsColor.needsUpdate = true;
        cellsGeo.setDrawRange(0, n * 6);
        cellsMesh.visible = n > 0;
      },
      end() { ghostSpec = null; ghost.mesh.visible = false; cellsMesh.visible = false; },
    },
    setSelection(target) { selectedKey = keyOf(target); stateDirty = true; },
    topHeightAt(x, y) { return inMap(x, y) ? heights[idx(x, y)]! : 0; },
  };
  return layer;
}
