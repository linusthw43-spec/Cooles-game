// Renderer core (ARCHITECTURE 13.2, 14.3): one WebGLRenderer, the shared uniforms and both data textures, sky, ground,
// water, the Daemmer, camera and input, quality selection with the degradation ladder, context restore, cinematics.
// The buildings and life layers are injected by src/render/index.ts.
import * as THREE from 'three';
import { DAY_TICKS, MAP_H, MAP_W } from '../../core/constants';
import { clamp, footprintRect, forEachCellInRadius } from '../../core/grid';
import { DISTRICTS } from '../../core/ids';
import type { DistrictId } from '../../core/ids';
import { localRng } from '../../core/rng';
import type { EdictLook } from '../../core/content';
import type { CameraState, GamePort, OverlayMode, RenderPort, RenderStats } from '../../core/ports';
import { QUALITY, createSharedUniforms } from '../shared';
import type { BuildingsLayer, FrameInfo, RenderContext, RenderLayer } from '../shared';
import { CellData } from './cells';
import { neutralFx, shotOf } from './cinematics';
import type { CineFx, Shot } from './cinematics';
import { createControls } from './controls';
import { LightField } from './lightField';
import { selectLod0, selectVisibleFrustum } from './lod';
import { createFog, createGround, createOverlayBatch, createPost, createSky, createWater } from './parts';
import type { Post } from './parts';
import { classifyBenchmark, createLadder, effectiveQuality, median, stepLadder } from './quality';
import type { Preset } from './quality';
import { ATTRACT_TICK, LAMP_TICK, applyEpilogue, dimTarget, emptyLook, lookAt, mixLook, pressureTarget, sunDirection, windowDayTick } from './rig';
import type { Mood } from './rig';
import { makeDetailTexture, makeMapTexture, makeNoiseTexture } from './textures';

export { selectLod0, selectVisible, selectVisibleFrustum, snapCell, worldDrawCalls } from './lod';

const N = MAP_W * MAP_H;
const MAX_BUILDING_HEIGHT = 24;
const OVERLAY_INDEX: Record<OverlayMode, number> = { none: 0, licht: 1, energie: 2, zuversicht: 3, druck: 4 };
const NIGHT_LOOK_TICK = 1900;
const BENCHMARK_MS = 2000;

export async function createRendererCore(
  canvas: HTMLCanvasElement, game: GamePort, opts: { test: boolean; dpr?: number; timeOfDay?: number },
  layers: { buildings: (rc: RenderContext) => BuildingsLayer; life: (rc: RenderContext) => RenderLayer },
): Promise<RenderPort> {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance', preserveDrawingBuffer: opts.test });
  if (!gl) throw new Error('nowebgl');
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: false, alpha: false, stencil: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;      // al_output() encodes
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.info.autoReset = false;                             // a frame may consist of several passes
  renderer.setClearColor(0x05070d, 1);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 1200);
  const uniforms = createSharedUniforms();
  const groups = { world: new THREE.Group(), buildings: new THREE.Group(), life: new THREE.Group(), fx: new THREE.Group(), overlay: new THREE.Group() };
  scene.add(groups.world, groups.buildings, groups.life, groups.fx, groups.overlay);

  // ---- state
  let cssW = Math.max(1, canvas.clientWidth || 1);
  let cssH = Math.max(1, canvas.clientHeight || 1);
  let requested = game.settings.quality;
  let ladder = createLadder(requested === 'auto' ? 'medium' : requested, requested === 'auto');
  let paused = false;
  let disposed = false;
  let contextLost = false;
  let overlayMode: OverlayMode = 'none';
  let overlayAt = -1e9;
  const visible: number[] = [];
  let lod0: number[] = [];
  const lodKey = { n: -1, tx: 0, tz: 0, far: -1 };
  const lodVisible = new Int16Array(64);                          // the visible set lod0 was computed for
  let lightVersion = -1;
  let waveOrigin: { x: number; y: number } | null = null;
  let cellsDirty = true;
  let cellsAge = 1e9;                                            // frames since the cells were packed after a change
  let lastWorld: unknown = null;
  let timeSec = 0;
  let clockMs = 0;                                              // monotonic, advanced by frame dt (and wall time between frames for input)
  let frameMs = 16.7;
  let busyMs = 4;
  let skipAcc = 0;
  const stat = { calls: 0, triangles: 0 };
  let edictLooks: ReadonlySet<EdictLook> = new Set();
  let edictsDirty = true;
  let mood: Mood = { flood: false, storm: false, shortage: false, dunkelstunde: false, gedaempft: false };
  let moodAt = -1e9;
  let starsUnlocked = false;
  let nightWindow = 0;                                          // eased 0..1: inside the window night of an ending
  let daemmerK = 1;
  let firstLook = true;
  let bench: { samples: number[]; until: number; done: (p: Preset) => void } | null = null;
  const fx: CineFx = neutralFx({ exposure: 1, spark: 0, sparkRadius: 1, stars: 0, gold: 0, dim: 0, wave: 0, waveK: 0 });
  const camSnap: CameraState = { tx: 0, tz: 0, distance: 0, yaw: 0 };
  const frameInfo: FrameInfo = { dtMs: 0, alpha: 0, timeSec: 0, dayPhase01: 0, night01: 0 };
  let cine: { shot: Shot; t: number; done: () => void; cam: CameraState; ignited: boolean; beacon: { x: number; z: number } } | null = null;

  const rc: RenderContext = {
    renderer, scene, camera, game, uniforms, test: opts.test,
    quality: effectiveQuality(ladder),
    groups,
    cameraState: () => Object.assign(camSnap, controls.rig.cur),   // a snapshot object reused every call: no per-frame allocation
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
      if (edictsDirty) {
        const view = game.view;
        const out = new Set<EdictLook>();
        for (const id of view.state.edicts.active) {
          const def = id ? view.content.edicts.find((e) => e.id === id) : undefined;
          if (def) out.add(def.look);
        }
        edictLooks = out;
        edictsDirty = false;
      }
      return edictLooks;
    },
    epilogue() {
      const view = game.view;
      const ending = view.state.story.ending;
      return ending ? view.content.endings[ending]?.epilogue ?? null : null;
    },
    rng: (salt: string) => localRng(game.view.state.seed, 'render:' + salt),
  };

  // ---- data and parts
  const lightField = new LightField(uniforms.uLightTex.value.image.data as Uint8Array);
  const cells = new CellData(uniforms.uCellTex.value.image.data as Uint8Array);
  const auxTex = makeMapTexture(cells.aux, MAP_W, false);
  const softTex = makeMapTexture(cells.soft, MAP_W, true);
  const noiseTex = makeNoiseTexture();
  const detailTex = makeDetailTexture();
  const sky = createSky(uniforms, noiseTex);
  const ground = createGround(uniforms, auxTex, softTex, detailTex);
  const water = createWater(uniforms, noiseTex, auxTex);
  const fog = createFog(uniforms, noiseTex, softTex);
  const overlay = createOverlayBatch();
  groups.world.add(sky.mesh, ground.mesh, water.mesh, ...fog.meshes);
  groups.overlay.add(overlay.mesh);
  for (const g of Object.values(groups)) g.matrixAutoUpdate = false;
  let post: Post | null = null;

  const buildings = layers.buildings(rc);
  const life = layers.life(rc);
  const all: RenderLayer[] = [buildings, life];

  const controls = createControls({
    canvas, camera, game, test: opts.test, buildings, ground: ground.uniforms, overlay, camPos: uniforms.uCamPos.value,
    onUserInput() { if (cine && cine.t > 1) endCinematic(); },
  });

  // ---- data textures
  const depth = new Uint8Array(N);
  function writeDepth(): void {
    const view = game.view;
    depth.fill(255);
    for (const [id, src] of view.derived.light.source) {
      if (src.mode === 'aus' || src.mode === 'getrennt') continue;
      const b = view.derived.buildingIndex.get(id);
      const def = b ? view.content.buildings[b.type] : undefined;
      if (!b || !def) continue;
      const r = footprintRect(def.size, b.x, b.y, b.rot);
      const radius = Math.max(src.spec.dim, src.spec.bright, src.spec.core);
      const v = Math.min(254, Math.round((src.depth / 32) * 255));
      forEachCellInRadius(r.x + r.w / 2, r.y + r.h / 2, radius, (_x, _y, i) => { if (v < depth[i]!) depth[i] = v; });
    }
    lightField.setDepth(depth);
  }
  function syncLight(instant: boolean): void {
    const light = game.view.derived.light;
    lightField.sync(light.level, light.explored, waveOrigin, instant);
    waveOrigin = null;
    writeDepth();
    lightVersion = light.version;
    if (instant) uploadLight();
  }
  function uploadLight(): void {
    uniforms.uLightTex.value.needsUpdate = true;
    cells.setSoftLight(lightField.soft);
    softTex.needsUpdate = true;
    fog.setChunks(lightField.darkPerChunk);
  }
  const rubble = new Uint8Array(N);
  const blass = new Uint8Array(N);
  const height = new Float32Array(N);
  const glow = new Uint8Array(N);
  const kerze: boolean[] = [];
  const sources: { x: number; y: number; radius: number; strength: number }[] = [];
  function packCells(): void {
    const view = game.view;
    const world = view.derived.world;
    const q = view.q.city;
    for (let i = 0; i < N; i++) {
      rubble[i] = world.rubble[i] ? (q.rubbleAt(i % MAP_W, Math.floor(i / MAP_W)) ? 1 : 0) : 0;
      height[i] = buildings.topHeightAt(i % MAP_W, Math.floor(i / MAP_W));
    }
    blass.fill(0);
    for (const i of view.state.light.blass) if (i >= 0 && i < N) blass[i] = 1;
    kerze.length = 0;
    kerze.push(false);
    for (const d of DISTRICTS) kerze.push(view.state.light.stimmung[d]?.mode === 'kerze');
    glow.fill(0);
    const level = view.derived.light.level;
    for (const b of view.state.buildings.list) {
      if (b.level < 1 || (b.state !== 'active' && b.state !== 'upgrading')) continue;
      const def = view.content.buildings[b.type];
      if (!def) continue;
      const r = footprintRect(def.size, b.x, b.y, b.rot);
      const cx = clamp(Math.floor(r.x + r.w / 2), 0, MAP_W - 1), cy = clamp(Math.floor(r.y + r.h / 2), 0, MAP_H - 1);
      if (level[cy * MAP_W + cx]! < 1) continue;
      const family = def.visual.family;
      const v = family === 'light' ? 255 : family === 'habitat' || family === 'civic' ? 170 : family === 'deco' || family === 'green' ? 70 : 115;
      for (let y = Math.max(0, r.y); y < Math.min(MAP_H, r.y + r.h); y++) for (let x = Math.max(0, r.x); x < Math.min(MAP_W, r.x + r.w); x++) glow[y * MAP_W + x] = v;
    }
    sources.length = 0;
    for (const [id, src] of view.derived.light.source) {
      if (src.mode !== 'voll' && src.mode !== 'gedimmt') continue;
      const b = view.derived.buildingIndex.get(id);
      const def = b ? view.content.buildings[b.type] : undefined;
      if (!b || !def) continue;
      const r = footprintRect(def.size, b.x, b.y, b.rot);
      sources.push({ x: r.x + r.w / 2, y: r.y + r.h / 2, radius: Math.max(1, src.spec.bright, src.spec.core * 2), strength: src.mode === 'voll' ? 1 : 0.45 });
    }
    cells.pack({ terrain: world.terrain, district: world.district, rubble, blass, kerzeDistricts: kerze, height, glow, sources });
    uniforms.uCellTex.value.needsUpdate = true;
    auxTex.needsUpdate = true;
    softTex.needsUpdate = true;
    if (lastWorld !== world.terrain) { lastWorld = world.terrain; water.setCells(world.terrain); }
    cellsDirty = false;
  }
  function applyDistricts(): void {
    const defs = game.view.content.districts;
    const c = new THREE.Color();
    DISTRICTS.forEach((id, i) => {
      const def = defs[id];
      if (!def) return;
      // CONTRACT-GAP: DistrictDef.palette.ground has no defined relation to the terrain albedos; used as a half-strength hue hint only
      c.setHex(def.palette.ground);
      const luma = Math.max(1e-4, c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722);
      const k = 0.4167 / luma;
      // half the hue of the hint at neutral brightness: a district is a mood, not a paint job
      const half = (v: number): number => Math.min(0.8, 0.4167 + (v * k - 0.4167) * 0.5);
      ground.uniforms.uDistrictTint.value[i + 1]!.setRGB(half(c.r), half(c.g), half(c.b));
      ground.uniforms.uDistrictElev.value[i + 1] = def.elevation;
    });
  }
  const overlayValues = new Uint8Array(N);
  function writeOverlay(): void {
    const view = game.view;
    if (overlayMode === 'none' || overlayMode === 'licht') { cells.setOverlay(null); softTex.needsUpdate = true; return; }
    overlayValues.fill(0);
    const world = view.derived.world;
    if (overlayMode === 'energie') {
      const rank = { getrennt: 40, aus: 100, gedimmt: 180, voll: 255 } as const;
      for (const [id, src] of view.derived.light.source) {
        const b = view.derived.buildingIndex.get(id);
        const def = b ? view.content.buildings[b.type] : undefined;
        if (!b || !def) continue;
        const r = footprintRect(def.size, b.x, b.y, b.rot);
        const v = rank[src.mode];
        const radius = Math.max(1.5, src.spec.dim, src.spec.bright);
        // a healthy neighbour never hides a source in trouble: the lower state wins where discs overlap
        forEachCellInRadius(r.x + r.w / 2, r.y + r.h / 2, radius, (_x, _y, i) => { const cur = overlayValues[i]!; if (cur === 0 || v < cur) overlayValues[i] = v; });
      }
    } else if (overlayMode === 'zuversicht') {
      const { gruen, kultur, rauch } = view.derived.aura;
      const explored = view.derived.light.explored;
      for (let i = 0; i < N; i++) {
        if (!explored[i] || !world.district[i]) continue;
        overlayValues[i] = clamp(Math.round(128 + (gruen[i]! + kultur[i]! - rauch[i]! * 1.5) * 14), 8, 255);
      }
    } else {
      const byDistrict: number[] = [0];
      for (const d of DISTRICTS) byDistrict.push(view.state.districts[d]?.state === 'open' ? clamp(Math.round(((view.q.light.pressure(d) - 0.4) / 1.6) * 255), 8, 255) : 0);
      const level = view.derived.light.level;
      for (let i = 0; i < N; i++) {
        const p = byDistrict[world.district[i]!] ?? 0;
        if (p > 0) overlayValues[i] = clamp(Math.round(p * (level[i]! > 0 ? 0.62 : 1)), 8, 255);   // the pressure sits in what is still dark
      }
    }
    cells.setOverlay(overlayValues);
    softTex.needsUpdate = true;
  }

  // ---- lighting rig
  const look = emptyLook();
  const target = emptyLook();
  const lookB = emptyLook();
  const sunDir = { x: 0, y: 1, z: 0 };
  function pollMood(): void {
    const view = game.view;
    const flood = view.q.light.flood();
    mood = {
      flood: flood.active && flood.kind === 'flut',
      storm: view.state.light.weather.today === 'sturm',
      shortage: view.derived.energy.shortage,
      dunkelstunde: view.q.light.dunkelstunde().active,
      gedaempft: rc.edictLooks().has('gedaempft'),
    };
    starsUnlocked = view.state.unlocks.features.includes('stars');
  }
  function applyRig(alpha: number, dtSec: number): FrameInfo {
    const view = game.view;
    const clock = view.clock;
    const epilogue = rc.epilogue();
    const attract = game.mode === 'attract';
    let tick: number;
    if (opts.timeOfDay !== undefined) tick = clamp(opts.timeOfDay, 0, 1) * DAY_TICKS;
    else if (attract) tick = ATTRACT_TICK;
    else tick = clock.tickInDay + (view.state.time.hold || view.state.time.paused ? 0 : clamp(alpha, 0, 1));
    const snap = opts.test || firstLook;
    const ease = (rate: number): number => (snap ? 1 : 1 - Math.exp(-dtSec * rate));
    if (epilogue?.night === 'window' && opts.timeOfDay === undefined && !attract) {
      nightWindow += ((clock.phase === 'nacht' ? 1 : 0) - nightWindow) * ease(0.9);
      lookAt(windowDayTick(tick), target);
      if (nightWindow > 0.001) mixLook(target, lookAt(NIGHT_LOOK_TICK, lookB), nightWindow, target);
      sunDirection(nightWindow > 0.5 ? NIGHT_LOOK_TICK : windowDayTick(tick), sunDir);
    } else {
      nightWindow = 0;
      lookAt(tick, target);
      sunDirection(tick, sunDir);
    }
    const goldByFx = fx.gold > 0.001;
    if (epilogue || goldByFx) {
      const dunkel = mood.dunkelstunde ? 1 : nightWindow;
      if (goldByFx && epilogue?.sky !== 'gold') {
        applyEpilogue(mixLook(target, target, 0, lookB), 'gold', epilogue ? epilogue.daemmer : true, starsUnlocked, dunkel);
        if (epilogue) applyEpilogue(target, epilogue.sky, epilogue.daemmer, starsUnlocked, dunkel);
        mixLook(target, lookB, fx.gold, target);
      } else applyEpilogue(target, epilogue ? epilogue.sky : 'normal', epilogue ? epilogue.daemmer : true, starsUnlocked, dunkel);
    } else applyEpilogue(target, 'normal', true, starsUnlocked, 0);
    mixLook(look, target, ease(2.5), look);
    firstLook = false;

    const u = uniforms;
    u.uNight.value = look.night;
    u.uSunColor.value.setRGB(look.sun[0], look.sun[1], look.sun[2]);
    u.uSkyColor.value.setRGB(look.sky[0], look.sky[1], look.sky[2]);
    u.uGroundColor.value.setRGB(look.ground[0], look.ground[1], look.ground[2]);
    u.uFogColor.value.setRGB(look.fog[0], look.fog[1], look.fog[2]);
    const k = ease(2.5);
    u.uSunDir.value.set(u.uSunDir.value.x + (sunDir.x - u.uSunDir.value.x) * k, u.uSunDir.value.y + (sunDir.y - u.uSunDir.value.y) * k, u.uSunDir.value.z + (sunDir.z - u.uSunDir.value.z) * k).normalize();
    u.uPressure.value += (pressureTarget(look.night, mood) - u.uPressure.value) * ease(0.8);
    u.uDim.value += (clamp(dimTarget(look.night, mood) + fx.dim, 0, 1) - u.uDim.value) * ease(0.7);
    daemmerK += ((epilogue && !epilogue.daemmer ? 0 : 1) - daemmerK) * ease(0.35);
    if (Math.abs(daemmerK - Math.round(daemmerK)) < 0.004) daemmerK = Math.round(daemmerK);
    u.uDaemmer.value = daemmerK;
    u.uDesat.value = look.desat;
    u.uExposure.value = look.exposure * fx.exposure;
    u.uEmissiveBoost.value = look.emissive;
    u.uFogParams.value.set(0.38, 0.34, 0.62, look.haze);
    u.uAccent.value.setHex(rc.accentColor(null));
    sky.uniforms.uZenith.value.setRGB(look.zenith[0], look.zenith[1], look.zenith[2]);
    sky.uniforms.uHorizon.value.setRGB(look.horizon[0], look.horizon[1], look.horizon[2]);
    water.uniforms.uZenith.value.copy(sky.uniforms.uZenith.value);
    water.uniforms.uHorizon.value.copy(sky.uniforms.uHorizon.value);
    // the lamp in the east: a few blinks around 03:12, every night
    const lampWindow = 1 - clamp(Math.abs(tick - LAMP_TICK) / 26, 0, 1);
    const blink = lampWindow > 0 ? (((timeSec * 0.9) % 1) < 0.32 ? 1 : 0) * Math.min(1, lampWindow * 4) : 0;
    const ceiling = starsUnlocked || epilogue?.sky === 'stars' ? 0.3 : 1;
    sky.uniforms.uSkyFx.value.set((look.stars + fx.stars) * (mood.gedaempft ? 1.35 : 1), ceiling, 0.07 + 0.1 * look.night + 0.25 * fx.gold, blink * look.night);
    const fi = frameInfo;                                            // reused: layers read it during update() only
    fi.dtMs = dtSec * 1000; fi.alpha = alpha; fi.timeSec = timeSec;
    fi.dayPhase01 = (((tick % DAY_TICKS) + DAY_TICKS) % DAY_TICKS) / DAY_TICKS; fi.night01 = look.night;
    return fi;
  }

  // ---- quality
  function pixelRatio(): number {
    const device = opts.dpr ?? (typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
    return Math.max(0.5, Math.min(device, QUALITY[ladder.preset].pixelRatioCap) * ladder.scale);
  }
  function applySize(): void {
    renderer.setPixelRatio(pixelRatio());
    renderer.setSize(cssW, cssH, false);
    controls.resize(cssW, cssH);
    if (post) post.setSize(canvas.width, canvas.height);
  }
  function applyQuality(presetChanged: boolean): void {
    rc.quality = effectiveQuality(ladder);
    ground.uniforms.uShadowTaps.value = rc.quality.shadowTaps;
    if (rc.quality.bloom && !post) { post = createPost(); post.compile(renderer); }
    if (!rc.quality.bloom && post) { post.dispose(); post = null; }
    applySize();
    lodKey.n = -1;
    if (presetChanged) for (const l of all) l.setQuality(rc.quality);
  }
  function runBenchmark(): Promise<Preset> {
    return new Promise<Preset>((resolve) => {
      const before = ladder;
      ladder = createLadder('medium', false);
      applyQuality(before.preset !== 'medium');
      bench = { samples: [], until: performance.now() + BENCHMARK_MS, done: resolve };
    });
  }
  const px = new Uint8Array(4);
  function finishBenchmark(): void {
    const b = bench;
    if (!b) return;
    bench = null;
    b.done(b.samples.length >= 5 ? classifyBenchmark(median(b.samples.slice(2))) : 'medium');
  }
  function benchSample(t0: number): void {
    const b = bench;
    if (!b) return;
    gl!.readPixels(0, 0, 1, 1, gl!.RGBA, gl!.UNSIGNED_BYTE, px);        // forces the GPU to finish the frame
    const t1 = performance.now();
    b.samples.push(t1 - t0);
    if (t1 >= b.until) finishBenchmark();
  }
  const benchRunning = (): boolean => bench !== null;
  const isDisposed = (): boolean => disposed;
  async function resolveAuto(driveFrames: boolean): Promise<void> {
    const pending = runBenchmark();
    if (driveFrames) {
      // behind the boot screen nobody calls frame(): drive it here (timer fallback for hidden tabs, where rAF sleeps)
      const giveUp = performance.now() + BENCHMARK_MS + 1500;
      let last = performance.now();
      while (benchRunning() && performance.now() < giveUp) {
        if (isDisposed()) break;
        await new Promise<void>((r) => {
          let fired = false;
          const go = (): void => { if (!fired) { fired = true; r(); } };
          requestAnimationFrame(go);
          setTimeout(go, 50);
        });
        const t = performance.now();
        port.frame(0, t - last);
        last = t;
      }
      finishBenchmark();
    }
    const preset = await pending;
    if (requested !== 'auto' || disposed) return;
    const changed = preset !== ladder.preset;
    ladder = createLadder(preset, true);
    applyQuality(changed);
  }

  // ---- cinematics
  function beaconCentre(): { x: number; z: number } {
    const view = game.view;
    const b = view.state.buildings.list.find((q) => q.type === 'leuchtfeuer');
    const def = b ? view.content.buildings[b.type] : undefined;
    if (b && def) { const r = footprintRect(def.size, b.x, b.y, b.rot); return { x: r.x + r.w / 2, z: r.y + r.h / 2 }; }
    return { x: controls.rig.cur.tx, z: controls.rig.cur.tz };
  }
  function endCinematic(): void {
    const c = cine;
    if (!c) return;
    cine = null;
    c.shot.frame(c.shot.duration, c.cam, fx);
    controls.rig.set(c.cam);
    neutralFx(fx);
    ground.uniforms.uSpark.value.z = 0;
    ground.uniforms.uWave.value.w = 0;
    controls.setPitch(null, opts.test);
    controls.locked.value = false;
    if (lightField.busy && !c.ignited) syncLight(true);
    c.done();
  }
  function stepCinematic(dtSec: number): void {
    const c = cine;
    if (!c) return;
    c.t += dtSec;
    if (c.shot.ignite && !c.ignited && c.t >= c.shot.ignite.at) {
      c.ignited = true;
      lightField.replay({ x: c.beacon.x, y: c.beacon.z }, c.shot.ignite.speed);
      uploadLight();
    }
    if (c.t >= c.shot.duration) { endCinematic(); return; }
    const pitch = c.shot.frame(c.t, c.cam, fx);
    controls.rig.set(c.cam);
    controls.setPitch(pitch, true);
    ground.uniforms.uSpark.value.set(c.beacon.x, c.beacon.z, fx.spark, fx.sparkRadius);
    ground.uniforms.uWave.value.set(c.beacon.x, c.beacon.z, fx.wave, fx.waveK);
  }

  // ---- lifecycle
  function rebuildAll(): void {
    edictsDirty = true;
    firstLook = true;
    daemmerK = rc.epilogue() && !rc.epilogue()!.daemmer ? 0 : 1;
    for (const l of all) l.rebuild();
    waveOrigin = null;
    lastWorld = null;
    syncLight(true);
    applyDistricts();
    packCells();
    pollMood();
    writeOverlay();
    controls.setAttract(game.mode === 'attract');
    controls.focusStart();
  }
  const offEvents = game.events.onAny((ev) => {
    for (const l of all) l.onEvent(ev);
    const t = ev.type;
    if (t === 'light/changed') { if (ev.from) waveOrigin = { x: ev.from.x + 0.5, y: ev.from.y + 0.5 }; }
    else if (t === 'edict/changed') { edictsDirty = true; moodAt = -1e9; }
    else if (t === 'district/opened') { controls.refreshBounds(); cellsDirty = true; }
    if (t.startsWith('building/') || t.startsWith('rubble/') || t.startsWith('ruin/') || t.startsWith('landmark/') || t.startsWith('megaproject/') || t === 'light/stimmung' || t === 'light/source' || t === 'game/loaded' || t === 'game/started') cellsDirty = true;
    if (t.startsWith('light/') || t.startsWith('flood/') || t.startsWith('weather/') || t === 'story/ending') moodAt = -1e9;
  });
  const offApp = game.app.onAny((ev) => {
    if (ev.type === 'app/simReplaced') {
      if (cine) endCinematic();
      controls.reset();
      rebuildAll();
    } else if (ev.type === 'app/settings') {
      if (ev.settings.quality !== requested) port.setQuality(ev.settings.quality);
    }
  });
  function onContextLost(ev: Event): void { ev.preventDefault(); contextLost = true; }
  function onContextRestored(): void {
    contextLost = false;
    for (const tex of [uniforms.uLightTex.value, uniforms.uCellTex.value, auxTex, softTex, noiseTex, detailTex]) tex.needsUpdate = true;
    applyQuality(false);                                         // three re-creates the GL objects of the post targets on use
    for (const l of all) l.rebuild();
    syncLight(true);
    cellsDirty = true;
    lastWorld = null;
  }
  canvas.addEventListener('webglcontextlost', onContextLost);
  canvas.addEventListener('webglcontextrestored', onContextRestored);

  const vp = new THREE.Matrix4();
  function drawFrame(alpha: number, dtMs: number): void {
    const t0 = performance.now();
    const dtSec = dtMs / 1000;
    timeSec += dtSec;
    clockMs = t0;
    uniforms.uTime.value = timeSec % 3600;

    stepCinematic(dtSec);
    controls.update(dtSec, clockMs);
    sky.setCamera(camera);
    if (clockMs - moodAt > 500) { moodAt = clockMs; pollMood(); }
    const info = applyRig(alpha, dtSec);

    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    selectVisibleFrustum(vp.elements, MAX_BUILDING_HEIGHT, visible);
    const cur = controls.rig.cur;
    // recompute only when the visible set (compared in full: a turn of the camera can swap chunks at equal count) or the target cell block changed
    const k = lodKey;
    const ktx = Math.floor(cur.tx / 4), ktz = Math.floor(cur.tz / 4), far = cur.distance > rc.quality.lod0Distance ? 1 : 0;
    let same = k.n === visible.length && k.tx === ktx && k.tz === ktz && k.far === far;
    for (let i = 0; same && i < visible.length; i++) same = lodVisible[i] === visible[i];
    if (!same) {
      k.n = visible.length; k.tx = ktx; k.tz = ktz; k.far = far;
      for (let i = 0; i < visible.length; i++) lodVisible[i] = visible[i]!;
      lod0 = selectLod0(visible, cur, rc.quality);
    }

    for (const l of all) l.update(info);

    if (game.view.derived.light.version !== lightVersion) syncLight(false);
    if (lightField.step(dtSec)) uploadLight();
    // the buildings layer batches incrementally (one chunk per frame): pick up its heights a few frames later as well
    if (cellsDirty) { packCells(); cellsAge = 0; }
    else if (cellsAge < 200) { cellsAge++; if (cellsAge === 2 || cellsAge === 24 || cellsAge === 96 || cellsAge === 200) packCells(); }
    if (overlayMode !== 'none' && overlayMode !== 'licht' && clockMs - overlayAt > 500) { overlayAt = clockMs; writeOverlay(); }
    // CONTRACT-GAP: half-resolution fog on low would need a depth texture and a composite pass; low draws one cheaper full-resolution sheet
    fog.setSheets(rc.quality.fogSheets, daemmerK > 0.004);

    renderer.info.reset();
    if (post) { post.setNight(info.night01); post.render(renderer, scene, camera); }
    else { renderer.setRenderTarget(null); renderer.render(scene, camera); }
    stat.calls = renderer.info.render.calls; stat.triangles = renderer.info.render.triangles;
    if (bench) benchSample(t0);
    busyMs += (performance.now() - t0 - busyMs) * 0.1;
  }

  const port: RenderPort = {
    frame(alpha, dtMs) {
      if (disposed || paused || contextLost) return;
      const realtime = !opts.test && !bench;
      if (realtime && dtMs > 0) {
        frameMs += (Math.min(dtMs, 250) - frameMs) * 0.08;
        // step 5 of the ladder: the renderer caps itself to 30 fps (Settings.fps = 30 is applied by the host loop)
        // CONTRACT-GAP: the host loop only knows Settings.fps; the ladder 30 fps cap is enforced here by skipping frames
        if (ladder.fpsCap === 30 && game.settings.fps === 60) {
          skipAcc += dtMs;
          if (skipAcc < 1000 / 30 - 2) return;
          dtMs = skipAcc;
          skipAcc = 0;
        }
        if (stepLadder(ladder, { frameMs: ladder.fpsCap === 30 && game.settings.fps === 60 ? Math.max(frameMs, dtMs) : frameMs, busyMs, dtSec: Math.min(dtMs, 250) / 1000, userFps: game.settings.fps })) {
          const before = rc.quality.preset;
          applyQuality(ladder.preset !== before);
        }
      }
      drawFrame(alpha, dtMs);
      if (opts.test) frameMs = busyMs;
    },
    resize(w, h) { cssW = Math.max(1, Math.round(w)); cssH = Math.max(1, Math.round(h)); applySize(); },
    setPaused(p) { paused = p; },
    camera: controls.cameraApi,
    onTap: controls.onTap,
    onLongPress: controls.onLongPress,
    onCameraGesture: controls.onCameraGesture,
    pick: controls.pick,
    project: controls.project,
    placement: controls.placementApi,
    sweep: controls.sweepApi,
    select: controls.select,
    setOverlay(mode) { overlayMode = mode; ground.uniforms.uOverlay.value = OVERLAY_INDEX[mode] ?? 0; overlayAt = clockMs; writeOverlay(); },
    setRange: controls.setRange,
    thumbnail: (req) => buildings.thumbnail(req),
    capturePhoto() {
      if (!disposed && !contextLost) drawFrame(0, 0);
      return new Promise<Uint8Array>((resolve, reject) => {
        canvas.toBlob((blob) => {
          if (!blob) { reject(new Error('capture failed')); return; }
          blob.arrayBuffer().then((buf) => resolve(new Uint8Array(buf)), reject);
        }, 'image/png');
      });
    },
    cinematic(id) {
      if (cine) endCinematic();
      const beacon = beaconCentre();
      const shot = shotOf(id, { ...controls.rig.cur }, beacon);
      const cam = { ...controls.rig.cur };
      if (opts.test) {                                             // test mode: cut to the end of the shot
        shot.frame(shot.duration, cam, fx);
        neutralFx(fx);
        controls.rig.set(cam);
        controls.applyCamera();
        return Promise.resolve();
      }
      if (game.settings.reducedMotion) {
        // reduced motion: a cross-fade and a camera cut instead of the flight
        const end = { ...cam };
        shot.frame(shot.duration, end, fx);
        neutralFx(fx);
        const fade: Shot = {
          duration: 1.3,
          frame(t, c, f) { if (t >= 0.65) Object.assign(c, end); f.exposure = Math.abs(t - 0.65) / 0.65; return null; },
        };
        return new Promise<void>((resolve) => { controls.locked.value = true; cine = { shot: fade, t: 0, done: resolve, cam, ignited: true, beacon }; });
      }
      return new Promise<void>((resolve) => {
        controls.locked.value = true;
        if (shot.ignite) { lightField.replay({ x: beacon.x, y: beacon.z }, 1e-4); uploadLight(); }   // dark until the ignition
        cine = { shot, t: 0, done: resolve, cam, ignited: !shot.ignite, beacon };
      });
    },
    setQuality(preset) {
      requested = preset;
      if (preset === 'auto') {
        if (opts.test) { const changed = ladder.preset !== 'medium'; ladder = createLadder('medium', true); applyQuality(changed); }
        else void resolveAuto(false);
        return;
      }
      const changed = ladder.preset !== preset;
      ladder = createLadder(preset, false);
      applyQuality(changed);
    },
    stats(): RenderStats {
      const info = renderer.info;
      return {
        preset: ladder.preset, fpsCap: game.settings.fps === 30 || ladder.fpsCap === 30 ? 30 : 60,
        drawCalls: stat.calls, triangles: stat.triangles, programs: info.programs?.length ?? 0,
        textures: info.memory.textures, geometries: info.memory.geometries, frameMs, scale: ladder.scale,
      };
    },
    dispose() {
      if (disposed) return;
      if (cine) endCinematic();
      disposed = true;
      offEvents(); offApp();
      canvas.removeEventListener('webglcontextlost', onContextLost);
      canvas.removeEventListener('webglcontextrestored', onContextRestored);
      controls.dispose();
      for (const l of all) l.dispose();
      sky.dispose(); ground.dispose(); water.dispose(); fog.dispose(); overlay.dispose(); post?.dispose();
      auxTex.dispose(); softTex.dispose(); noiseTex.dispose(); detailTex.dispose();
      uniforms.uLightTex.value.dispose(); uniforms.uCellTex.value.dispose();
      renderer.dispose();
    },
  };

  // ---- boot: layers, shaders behind the boot screen, first state, benchmark
  applyQuality(false);
  for (const l of all) await l.init();
  rebuildAll();
  const hidden: THREE.Object3D[] = [];
  scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });   // compile every program now, not at first use
  try {
    if (renderer.extensions.has('KHR_parallel_shader_compile')) await renderer.compileAsync(scene, camera);
    else renderer.compile(scene, camera);
  } finally { for (const o of hidden) o.visible = false; }
  if (requested === 'auto' && !opts.test) await resolveAuto(true);
  return port;
}
