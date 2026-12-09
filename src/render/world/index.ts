// Renderer core (ARCHITECTURE 13.2, 14.3). Foundation stub with the final signature: one WebGLRenderer, the shared
// uniforms and data textures, a flat ground, a simple day/night rig, a pan/zoom/rotate camera, analytic picking,
// reticle placement and the two injected layers. Owner: render-world replaces the internals (sky, water, Dämmer sheets,
// gesture state machine, quality benchmark, cinematics, overlays).
import * as THREE from 'three';
import { DAY_TICKS, MAP_H, MAP_W, PHASE_START } from '../../core/constants';
import { clamp, footprintRect, idx, inMap, phaseAt } from '../../core/grid';
import type { DistrictId } from '../../core/ids';
import { localRng } from '../../core/rng';
import type { Rot } from '../../core/types';
import type { EdictLook } from '../../core/content';
import type { CameraState, GamePort, OverlayMode, PickResult, PlacementSpec, RenderPort, RenderStats } from '../../core/ports';
import type { PlacementCheck } from '../../core/queries';
import { GLSL_COMMON_FRAG, GLSL_COMMON_VERT, QUALITY, RENDER_ORDER, createSharedUniforms } from '../shared';
import type { BuildingsLayer, FrameInfo, QualityConfig, RenderContext, RenderLayer } from '../shared';
import { selectLod0, selectVisible, snapCell } from './lod';

export { selectLod0, selectVisible, snapCell } from './lod';

const GROUND_VERT = GLSL_COMMON_VERT + /* glsl */ `
in vec3 position;
out vec3 vWorld;
void main() {
  vWorld = position;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}`;

const GROUND_FRAG = GLSL_COMMON_FRAG + /* glsl */ `
uniform vec4 uRing;      // x, z, radius, strength
uniform float uGrid;
in vec3 vWorld;
out vec4 outColor;
vec3 terrainColor(int t) {
  if (t == 1) return vec3(0.115, 0.135, 0.165);
  if (t == 2) return vec3(0.07, 0.08, 0.10);
  if (t == 3) return vec3(0.03, 0.09, 0.12);
  if (t == 4) return vec3(0.17, 0.18, 0.21);
  return vec3(0.03, 0.035, 0.05);
}
void main() {
  vec2 xz = vWorld.xz;
  vec2 inside = step(vec2(0.0), xz) * step(xz, vec2(128.0));
  vec4 cell = texture(uCellTex, (floor(xz) + 0.5) * uInvMap) * inside.x * inside.y;
  int packed = int(cell.r * 255.0 + 0.5);
  int flags = int(cell.a * 255.0 + 0.5);
  vec4 lf = al_lightField(xz) * inside.x * inside.y;
  vec3 albedo = terrainColor(packed & 7);
  albedo *= 0.9 + 0.2 * al_hash(floor(xz));
  if ((flags & 4) != 0) albedo = mix(albedo, vec3(0.16, 0.14, 0.12), 0.7 * step(0.35, al_hash(floor(xz * 3.0))));
  vec2 g = abs(fract(xz) - 0.5);
  float line = smoothstep(0.47, 0.5, max(g.x, g.y));
  albedo += vec3(0.05, 0.09, 0.11) * line * (0.25 + uGrid) * lf.g;
  vec3 c = al_shade(albedo, vec3(0.0, 1.0, 0.0), vWorld, lf);
  c *= 0.25 + 0.75 * lf.g;
  float ringD = abs(length(xz - uRing.xy) - uRing.z);
  c += uAccent * uRing.w * (1.0 - smoothstep(0.0, 0.18, ringD));
  c = al_daemmer(c, vWorld, lf);
  outColor = vec4(al_output(c, gl_FragCoord.xy), 1.0);
}`;

const MIN_DIST = 12;
const MAX_DIST = 140;
const PITCH_NEAR = (30 * Math.PI) / 180;
const PITCH_FAR = (68 * Math.PI) / 180;

interface Pointer { id: number; x: number; y: number; startX: number; startY: number; startMs: number }

export async function createRendererCore(
  canvas: HTMLCanvasElement, game: GamePort, opts: { test: boolean; dpr?: number; timeOfDay?: number },
  layers: { buildings: (rc: RenderContext) => BuildingsLayer; life: (rc: RenderContext) => RenderLayer },
): Promise<RenderPort> {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: opts.test });
  if (!gl) throw new Error('nowebgl');
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;      // al_output() encodes
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 600);
  camera.matrixAutoUpdate = true;
  const uniforms = createSharedUniforms();
  const groups = { world: new THREE.Group(), buildings: new THREE.Group(), life: new THREE.Group(), fx: new THREE.Group(), overlay: new THREE.Group() };
  scene.add(groups.world, groups.buildings, groups.life, groups.fx, groups.overlay);

  let cssW = canvas.clientWidth || 1;
  let cssH = canvas.clientHeight || 1;
  let requested: 'auto' | 'low' | 'medium' | 'high' = game.settings.quality;
  let paused = false;
  let disposed = false;
  let overlay: OverlayMode = 'none';
  let visible: number[] = [];
  let lod0: number[] = [];
  let lightVersion = -1;
  let cellsDirty = true;
  let timeSec = 0;
  let frameMs = 0;
  const insets = { top: 0, right: 0, bottom: 0, left: 0 };

  const cam: CameraState = { tx: MAP_W / 2, tz: MAP_H / 2, distance: 46, yaw: 0 };
  let fly: { from: CameraState; to: CameraState; t: number; ms: number; done: () => void } | null = null;

  const presetOf = (p: 'auto' | 'low' | 'medium' | 'high'): QualityConfig => QUALITY[p === 'auto' ? 'medium' : p];   // the boot benchmark arrives with render-world

  const rc: RenderContext = {
    renderer, scene, camera, game, uniforms, test: opts.test,
    quality: presetOf(requested),
    groups,
    cameraState: () => ({ ...cam }),
    visibleChunks: () => visible,
    lod0Chunks: () => lod0,
    accentColor(district: DistrictId | null) {
      const view = game.view;
      const own = district ? view.state.districts[district]?.accent : null;
      const index = own ?? view.state.style.accent;
      return view.content.accents[index]?.color ?? view.content.accents[0]?.color ?? 0xffb347;
    },
    styleOf(district: DistrictId) {
      const view = game.view;
      const st = view.state.districts[district];
      if (!st) return 0;
      if (st.gewand) return 4;
      const def = st.praegung ? view.content.praegungen.find((p) => p.id === st.praegung) : undefined;
      return def ? def.style : 0;
    },
    edictLooks() {
      const view = game.view;
      const out = new Set<EdictLook>();
      for (const id of view.state.edicts.active) {
        const def = id ? view.content.edicts.find((e) => e.id === id) : undefined;
        if (def) out.add(def.look);
      }
      return out;
    },
    epilogue() {
      const view = game.view;
      const ending = view.state.story.ending;
      return ending ? view.content.endings[ending]?.epilogue ?? null : null;
    },
    rng: (salt: string) => localRng(game.view.state.seed, 'render:' + salt),
  };

  // ---- ground
  const groundGeo = new THREE.BufferGeometry();
  const M = 400;
  groundGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-M, 0, -M, MAP_W + M, 0, -M, MAP_W + M, 0, MAP_H + M, -M, 0, MAP_H + M]), 3));
  groundGeo.setIndex([0, 2, 1, 0, 3, 2]);
  const groundUniforms = { ...uniforms, uRing: { value: new THREE.Vector4(0, 0, 0, 0) }, uGrid: { value: 0 } };
  const groundMat = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: GROUND_VERT, fragmentShader: GROUND_FRAG, uniforms: groundUniforms as unknown as Record<string, THREE.IUniform> });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.frustumCulled = false;
  ground.matrixAutoUpdate = false;
  ground.renderOrder = RENDER_ORDER.ground;
  groups.world.add(ground);

  const buildings = layers.buildings(rc);
  const life = layers.life(rc);
  const all: RenderLayer[] = [buildings, life];

  // ---- data textures
  function writeLight(): void {
    const light = game.view.derived.light;
    const data = uniforms.uLightTex.value.image.data as Uint8Array;
    for (let i = 0, n = MAP_W * MAP_H; i < n; i++) {
      data[i * 4] = light.level[i]! * 85;
      data[i * 4 + 1] = light.explored[i]! ? 255 : 0;
      data[i * 4 + 2] = 0;
      data[i * 4 + 3] = 0;
    }
    uniforms.uLightTex.value.needsUpdate = true;
    lightVersion = light.version;
  }
  function writeCells(): void {
    const view = game.view;
    const world = view.derived.world;
    const data = uniforms.uCellTex.value.image.data as Uint8Array;
    for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) {
      const i = idx(x, y);
      const terrain = world.terrain[i]!;
      data[i * 4] = (terrain & 7) | ((world.district[i]! & 15) << 3);
      data[i * 4 + 1] = Math.min(255, Math.round((buildings.topHeightAt(x, y) / 16) * 255));
      data[i * 4 + 2] = 0;
      data[i * 4 + 3] = (terrain === 2 ? 1 : 0) | (view.q.city.rubbleAt(x, y) ? 4 : 0);
    }
    uniforms.uCellTex.value.needsUpdate = true;
    cellsDirty = false;
  }

  // ---- camera
  const pitchOf = (d: number): number => PITCH_NEAR + (PITCH_FAR - PITCH_NEAR) * clamp((d - MIN_DIST) / (MAX_DIST - MIN_DIST), 0, 1);
  function applyCamera(): void {
    cam.distance = clamp(cam.distance, MIN_DIST, MAX_DIST);
    cam.tx = clamp(cam.tx, -8, MAP_W + 8);
    cam.tz = clamp(cam.tz, -8, MAP_H + 8);
    const pitch = pitchOf(cam.distance);
    const horizontal = Math.cos(pitch) * cam.distance;
    camera.position.set(cam.tx + Math.sin(cam.yaw) * horizontal, Math.sin(pitch) * cam.distance, cam.tz + Math.cos(cam.yaw) * horizontal);
    camera.lookAt(cam.tx, 0, cam.tz);
    camera.updateMatrixWorld();
    uniforms.uCamPos.value.copy(camera.position);
  }
  const ndc = new THREE.Vector3();
  const dir = new THREE.Vector3();
  function groundAt(clientX: number, clientY: number): { x: number; z: number } | null {
    const rect = canvas.getBoundingClientRect();
    ndc.set(((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1, -(((clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1), 0.5).unproject(camera);
    dir.copy(ndc).sub(camera.position);
    if (dir.y >= -1e-6) return null;
    const k = -camera.position.y / dir.y;
    return { x: camera.position.x + dir.x * k, z: camera.position.z + dir.z * k };
  }
  function focusOnStart(): void {
    const view = game.view;
    const beacon = view.state.buildings.list.find((b) => b.type === 'leuchtfeuer');
    cam.tx = beacon ? beacon.x + 1.5 : MAP_W / 2;
    cam.tz = beacon ? beacon.y + 1.5 : MAP_H / 2;
    cam.distance = game.mode === 'attract' ? 58 : 44;
    cam.yaw = game.mode === 'attract' ? 0.5 : 0;
    fly = null;
  }
  function flyTo(s: Partial<CameraState>, ms = 600): Promise<void> {
    if (fly) fly.done();
    if (opts.test || game.settings.reducedMotion || ms <= 0) { Object.assign(cam, s); fly = null; applyCamera(); return Promise.resolve(); }
    return new Promise<void>((resolve) => { fly = { from: { ...cam }, to: { ...cam, ...s }, t: 0, ms, done: resolve }; });
  }

  // ---- picking
  function pick(clientX: number, clientY: number): PickResult | null {
    const p = groundAt(clientX, clientY);
    if (!p) return null;
    const x = Math.floor(p.x);
    const y = Math.floor(p.z);
    if (!inMap(x, y)) return null;
    const q = game.view.q.city;
    const pickup = q.pickupAt(x, y);
    if (pickup) return { k: 'pickup', id: pickup.id };
    const b = q.buildingAt(x, y);
    if (b) return { k: 'building', id: b.id };
    const ruin = q.ruinAt(x, y);
    if (ruin) return ruin.landmark ? { k: 'landmark', id: ruin.landmark } : { k: 'ruin', ruin: ruin.id };
    return { k: 'cell', x, y };
  }

  // ---- placement (reticle mode; drag mode arrives with render-world)
  const tapFns = new Set<(hit: PickResult, x: number, y: number) => void>();
  const longFns = new Set<(hit: PickResult) => void>();
  const gestureFns = new Set<(kind: 'pan' | 'zoom' | 'rotate') => void>();
  const placeFns = new Set<(c: { x: number; y: number; rot: Rot; check: PlacementCheck }) => void>();
  let placing: { spec: PlacementSpec; validate: (x: number, y: number, rot: Rot) => PlacementCheck; x: number; y: number; rot: Rot; check: PlacementCheck; key: string } | null = null;
  let sweep: { onCells: (cells: number[]) => void; seen: Set<number> } | null = null;

  function reticlePoint(): { x: number; y: number } {
    const rect = canvas.getBoundingClientRect();
    const w = rect.width - insets.left - insets.right;
    const h = rect.height - insets.top - insets.bottom;
    return { x: rect.left + insets.left + w / 2, y: rect.top + insets.top + h / 3 };
  }
  function updatePlacement(force: boolean): void {
    const p = placing;
    if (!p) return;
    const def = game.view.content.buildings[p.spec.building];
    if (!def) return;
    const r = reticlePoint();
    const g = groundAt(r.x, r.y);
    if (!g) return;
    const size = footprintRect(def.size, 0, 0, p.rot);
    const snapped = snapCell(Math.round(g.x - size.w / 2), Math.round(g.z - size.h / 2), (x, y) => p.validate(x, y, p.rot));
    const key = `${snapped.x},${snapped.y},${p.rot},${snapped.check.ok ? 1 : 0},${snapped.check.reason ?? ''}`;
    if (!force && key === p.key) return;
    p.x = snapped.x; p.y = snapped.y; p.check = snapped.check; p.key = key;
    buildings.ghost.set(p.x, p.y, p.rot, p.check.ok, p.check.cells);
    for (const fn of placeFns) fn({ x: p.x, y: p.y, rot: p.rot, check: p.check });
  }
  function bringUnderReticle(wx: number, wz: number): void {
    const r = reticlePoint();
    const g = groundAt(r.x, r.y);
    if (!g) return;
    cam.tx += wx - g.x;
    cam.tz += wz - g.z;
    applyCamera();
  }

  // ---- input
  const pointers = new Map<number, Pointer>();
  let moved = false;
  let gesture: 'pan' | 'zoom' | 'rotate' | null = null;
  let pinch: { dist: number; angle: number } | null = null;
  let longTimer: ReturnType<typeof setTimeout> | null = null;
  const clearLong = (): void => { if (longTimer !== null) { clearTimeout(longTimer); longTimer = null; } };
  const pinchOf = (): { dist: number; angle: number } => {
    const [a, b] = [...pointers.values()] as [Pointer, Pointer];
    return { dist: Math.hypot(b.x - a.x, b.y - a.y), angle: Math.atan2(b.y - a.y, b.x - a.x) };
  };
  function onDown(ev: PointerEvent): void {
    canvas.setPointerCapture?.(ev.pointerId);
    pointers.set(ev.pointerId, { id: ev.pointerId, x: ev.clientX, y: ev.clientY, startX: ev.clientX, startY: ev.clientY, startMs: performance.now() });
    fly?.done();
    fly = null;
    if (pointers.size === 1) {
      moved = false;
      gesture = null;
      clearLong();
      const { clientX, clientY } = ev;
      longTimer = setTimeout(() => {
        longTimer = null;
        if (moved || pointers.size !== 1 || placing || sweep) return;
        const hit = pick(clientX, clientY);
        moved = true;                                           // the release must not also count as a tap
        if (hit) for (const fn of longFns) fn(hit);
      }, 450);
    } else if (pointers.size === 2) {
      clearLong();
      moved = true;
      pinch = pinchOf();
    }
  }
  function onMove(ev: PointerEvent): void {
    const p = pointers.get(ev.pointerId);
    if (!p) return;
    const prevX = p.x;
    const prevY = p.y;
    p.x = ev.clientX;
    p.y = ev.clientY;
    if (pointers.size === 1) {
      if (!moved && Math.hypot(p.x - p.startX, p.y - p.startY) < 10) return;
      moved = true;
      clearLong();
      if (sweep) {
        const g = groundAt(p.x, p.y);
        if (g && inMap(Math.floor(g.x), Math.floor(g.z))) {
          const cell = idx(Math.floor(g.x), Math.floor(g.z));
          if (!sweep.seen.has(cell)) { sweep.seen.add(cell); sweep.onCells([cell]); }
        }
        return;
      }
      if ((ev.buttons & 6) !== 0) {                              // right / middle mouse drag rotates
        if (!game.settings.rotationLock) { cam.yaw -= (p.x - prevX) * 0.006; gesture = 'rotate'; }
      } else {
        const a = groundAt(prevX, prevY);
        const b = groundAt(p.x, p.y);
        if (a && b) { cam.tx += a.x - b.x; cam.tz += a.z - b.z; gesture = gesture ?? 'pan'; }
      }
      applyCamera();
    } else if (pointers.size === 2 && pinch) {
      const now = pinchOf();
      if (now.dist > 1 && pinch.dist > 1) cam.distance *= pinch.dist / now.dist;
      let da = now.angle - pinch.angle;
      if (da > Math.PI) da -= Math.PI * 2;
      if (da < -Math.PI) da += Math.PI * 2;
      if (!game.settings.rotationLock && Math.abs(da) > 0.02) { cam.yaw -= da; gesture = 'rotate'; } else gesture = gesture ?? 'zoom';
      pinch = now;
      applyCamera();
    }
  }
  function onUp(ev: PointerEvent): void {
    const p = pointers.get(ev.pointerId);
    pointers.delete(ev.pointerId);
    if (!p) return;
    clearLong();
    if (pointers.size < 2) pinch = null;
    if (pointers.size > 0) return;
    if (sweep) sweep.seen.clear();
    if (!moved && performance.now() - p.startMs < 250 && ev.type === 'pointerup') {
      if (placing) {
        const g = groundAt(ev.clientX, ev.clientY);
        if (g) bringUnderReticle(g.x, g.z);
        updatePlacement(false);
      } else {
        const hit = pick(ev.clientX, ev.clientY);
        if (hit) for (const fn of tapFns) fn(hit, ev.clientX, ev.clientY);
      }
    } else if (gesture) {
      const done = gesture;
      for (const fn of gestureFns) fn(done);
    }
    gesture = null;
  }
  function onWheel(ev: WheelEvent): void {
    ev.preventDefault();
    const before = groundAt(ev.clientX, ev.clientY);
    cam.distance *= Math.exp(clamp(ev.deltaY, -240, 240) * 0.0012);
    applyCamera();
    const after = groundAt(ev.clientX, ev.clientY);
    if (before && after) { cam.tx += before.x - after.x; cam.tz += before.z - after.z; applyCamera(); }
    for (const fn of gestureFns) fn('zoom');
  }
  const noMenu = (ev: Event): void => ev.preventDefault();
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('contextmenu', noMenu);

  // ---- lighting rig (simple curve over the day clock)
  const dayCol = { sun: new THREE.Color(1.0, 0.94, 0.82), sky: new THREE.Color(0.34, 0.42, 0.54), ground: new THREE.Color(0.14, 0.15, 0.17), fog: new THREE.Color(0x4b4273), clear: new THREE.Color(0x26375a) };
  const nightCol = { sun: new THREE.Color(0.05, 0.07, 0.13), sky: new THREE.Color(0.05, 0.07, 0.12), ground: new THREE.Color(0.02, 0.025, 0.04), fog: new THREE.Color(0x120f26), clear: new THREE.Color(0x05070d) };
  const clearColor = new THREE.Color();
  function night01(): { night: number; day01: number } {
    if (opts.timeOfDay !== undefined) {
      const t = clamp(opts.timeOfDay, 0, 1) * DAY_TICKS;
      return { night: nightAt(t % DAY_TICKS, phaseAt(Math.floor(t) % DAY_TICKS) === 'nacht'), day01: clamp(opts.timeOfDay, 0, 1) };
    }
    const clock = game.view.clock;
    if (game.mode === 'attract') return { night: 0.86, day01: 0.75 };
    return { night: nightAt(clock.tickInDay, clock.phase === 'nacht'), day01: clock.tickInDay / DAY_TICKS };
  }
  function nightAt(t: number, isNight: boolean): number {
    if (isNight) return 1;
    if (t >= PHASE_START.morgengrauen) return 1 - (t - PHASE_START.morgengrauen) / (DAY_TICKS - PHASE_START.morgengrauen);
    if (t >= PHASE_START.daemmerung && t < PHASE_START.nacht) return (t - PHASE_START.daemmerung) / (PHASE_START.nacht - PHASE_START.daemmerung);
    return 0;
  }
  function applyRig(n: number, day01: number): void {
    uniforms.uNight.value = n;
    uniforms.uSunColor.value.copy(dayCol.sun).lerp(nightCol.sun, n);
    uniforms.uSkyColor.value.copy(dayCol.sky).lerp(nightCol.sky, n);
    uniforms.uGroundColor.value.copy(dayCol.ground).lerp(nightCol.ground, n);
    uniforms.uFogColor.value.copy(dayCol.fog).lerp(nightCol.fog, n);
    const a = day01 * Math.PI * 2;
    uniforms.uSunDir.value.set(Math.cos(a) * 0.6, 0.55 + 0.35 * (1 - n), 0.45).normalize();
    uniforms.uPressure.value = n;
    uniforms.uExposure.value = 1.15 + 0.5 * n;
    uniforms.uEmissiveBoost.value = 1 + 0.8 * n;
    const epilogue = rc.epilogue();
    uniforms.uDaemmer.value = epilogue && !epilogue.daemmer ? 0 : 1;
    uniforms.uAccent.value.setHex(rc.accentColor(null));
    clearColor.copy(dayCol.clear).lerp(nightCol.clear, n);
    renderer.setClearColor(clearColor, 1);
  }

  // ---- lifecycle
  function applySize(): void {
    const cap = rc.quality.pixelRatioCap;
    const dpr = Math.min(opts.dpr ?? (window.devicePixelRatio || 1), cap);
    renderer.setPixelRatio(dpr);
    renderer.setSize(cssW, cssH, false);
    camera.aspect = cssW / Math.max(1, cssH);
    camera.updateProjectionMatrix();
  }
  function rebuildAll(): void {
    for (const l of all) l.rebuild();
    writeLight();
    writeCells();
    focusOnStart();
    applyCamera();
  }
  const offEvents = game.events.onAny((ev) => {
    for (const l of all) l.onEvent(ev);
    if (ev.type.startsWith('building/') || ev.type.startsWith('rubble/') || ev.type.startsWith('ruin/') || ev.type.startsWith('district/')) cellsDirty = true;
  });
  const offApp = game.app.onAny((ev) => {
    if (ev.type === 'app/simReplaced') { placing = null; buildings.ghost.end(); sweep = null; rebuildAll(); }
    else if (ev.type === 'app/settings') { if (ev.settings.quality !== requested) port.setQuality(ev.settings.quality); }
  });

  const port: RenderPort = {
    frame(alpha, dtMs) {
      if (disposed || paused) return;
      const t0 = performance.now();
      timeSec += dtMs / 1000;
      uniforms.uTime.value = timeSec;
      if (fly) {
        fly.t = Math.min(1, fly.t + dtMs / fly.ms);
        const e = fly.t * fly.t * (3 - 2 * fly.t);
        cam.tx = fly.from.tx + (fly.to.tx - fly.from.tx) * e;
        cam.tz = fly.from.tz + (fly.to.tz - fly.from.tz) * e;
        cam.distance = fly.from.distance + (fly.to.distance - fly.from.distance) * e;
        cam.yaw = fly.from.yaw + (fly.to.yaw - fly.from.yaw) * e;
        if (fly.t >= 1) { const done = fly.done; fly = null; done(); }
      } else if (game.mode === 'attract' && !opts.test) cam.yaw += dtMs * 0.00002;
      applyCamera();
      const { night, day01 } = night01();
      applyRig(night, day01);
      visible = selectVisible(cam);
      lod0 = selectLod0(visible, cam, rc.quality);
      const info: FrameInfo = { dtMs, alpha, timeSec, dayPhase01: day01, night01: night };
      for (const l of all) l.update(info);
      if (game.view.derived.light.version !== lightVersion) writeLight();
      if (cellsDirty) writeCells();
      groundUniforms.uGrid.value = placing ? 1 : 0;
      updatePlacement(false);
      renderer.render(scene, camera);
      frameMs = frameMs * 0.9 + (performance.now() - t0) * 0.1;
    },
    resize(w, h) { cssW = Math.max(1, w); cssH = Math.max(1, h); applySize(); },
    setPaused(p) { paused = p; },
    camera: {
      get: () => ({ ...cam }),
      set(s) { Object.assign(cam, s); fly = null; applyCamera(); },
      flyTo,
      focusCell: (x, y, distance) => flyTo({ tx: x + 0.5, tz: y + 0.5, ...(distance !== undefined ? { distance } : {}) }),
      compass(to) {
        const quarter = Math.PI / 2;
        const target = to === 'north' ? Math.round(cam.yaw / (Math.PI * 2)) * Math.PI * 2 : (Math.floor(cam.yaw / quarter + 1e-6) + 1) * quarter;
        return flyTo({ yaw: target }, 350);
      },
      setInsets(px) { Object.assign(insets, px); },
    },
    onTap(fn) { tapFns.add(fn); return () => { tapFns.delete(fn); }; },
    onLongPress(fn) { longFns.add(fn); return () => { longFns.delete(fn); }; },
    onCameraGesture(fn) { gestureFns.add(fn); return () => { gestureFns.delete(fn); }; },
    pick,
    project(wx, wy, wz) {
      ndc.set(wx, wy, wz).project(camera);
      const rect = canvas.getBoundingClientRect();
      return { x: rect.left + (ndc.x * 0.5 + 0.5) * rect.width, y: rect.top + (-ndc.y * 0.5 + 0.5) * rect.height, visible: ndc.z > -1 && ndc.z < 1 && Math.abs(ndc.x) <= 1 && Math.abs(ndc.y) <= 1 };
    },
    placement: {
      begin(spec, validate) {
        const rot = spec.rot;
        placing = { spec, validate, x: spec.at?.x ?? 0, y: spec.at?.y ?? 0, rot, check: validate(spec.at?.x ?? 0, spec.at?.y ?? 0, rot), key: '' };
        buildings.ghost.begin({ building: spec.building, level: spec.level });
        if (spec.at) {
          const def = game.view.content.buildings[spec.building];
          const r = footprintRect(def?.size ?? [1, 1], spec.at.x, spec.at.y, rot);
          bringUnderReticle(r.x + r.w / 2, r.y + r.h / 2);
        }
        updatePlacement(true);
      },
      cell() {
        if (!placing) return { x: 0, y: 0, rot: 0, check: { ok: false, reason: 'invalid', rect: { x: 0, y: 0, w: 0, h: 0 }, cells: [] } };
        return { x: placing.x, y: placing.y, rot: placing.rot, check: placing.check };
      },
      rotate() { if (placing) { placing.rot = ((placing.rot + 1) % 4) as Rot; updatePlacement(true); } },
      moveTo(x, y) {
        if (!placing) return;
        const def = game.view.content.buildings[placing.spec.building];
        const r = footprintRect(def?.size ?? [1, 1], x, y, placing.rot);
        bringUnderReticle(r.x + r.w / 2, r.y + r.h / 2);
        updatePlacement(true);
      },
      onChange(fn) { placeFns.add(fn); return () => { placeFns.delete(fn); }; },
      setLightPreview(light) {
        const p = placing;
        const def = p ? game.view.content.buildings[p.spec.building] : undefined;
        if (!light || !p || !def) { groundUniforms.uRing.value.set(0, 0, 0, 0); return; }
        const r = footprintRect(def.size, p.x, p.y, p.rot);
        groundUniforms.uRing.value.set(r.x + r.w / 2, r.y + r.h / 2, light.radius, light.connected ? 0.5 : 0.2);
      },
      end() { placing = null; buildings.ghost.end(); groundUniforms.uRing.value.set(0, 0, 0, 0); },
    },
    sweep: {
      begin(onCells) { sweep = { onCells, seen: new Set() }; },
      end() { sweep = null; },
    },
    select(target) { buildings.setSelection(target); },
    setOverlay(mode) { overlay = mode; void overlay; },
    setRange(preview) {
      if (preview) groundUniforms.uRing.value.set(preview.x + 0.5, preview.y + 0.5, preview.radius, 0.5);
      else groundUniforms.uRing.value.set(0, 0, 0, 0);
    },
    thumbnail: (req) => buildings.thumbnail(req),
    capturePhoto() {
      renderer.render(scene, camera);
      return new Promise<Uint8Array>((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (!blob) { reject(new Error('capture failed')); return; }
          blob.arrayBuffer().then((buf) => resolve(new Uint8Array(buf)), reject);
        }, 'image/png');
      });
    },
    cinematic() { return Promise.resolve(); },                    // camera paths arrive with render-world
    setQuality(preset) {
      requested = preset;
      rc.quality = presetOf(preset);
      for (const l of all) l.setQuality(rc.quality);
      applySize();
    },
    stats(): RenderStats {
      const info = renderer.info;
      return {
        preset: rc.quality.preset, fpsCap: game.settings.fps, drawCalls: info.render.calls, triangles: info.render.triangles,
        programs: info.programs?.length ?? 0, textures: info.memory.textures, geometries: info.memory.geometries, frameMs, scale: 1,
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      offEvents(); offApp(); clearLong();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onUp);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', noMenu);
      for (const l of all) l.dispose();
      groundGeo.dispose(); groundMat.dispose();
      uniforms.uLightTex.value.dispose(); uniforms.uCellTex.value.dispose();
      renderer.dispose();
    },
  };

  applySize();
  for (const l of all) await l.init();
  rebuildAll();
  return port;
}
