// The drawable parts of the world layer (ARCHITECTURE 14.3): sky, ground, water, Daemmer sheets, the screen-space
// overlay batch and the post chain. Each part owns its geometry and material; the facade owns the frame.
import * as THREE from 'three';
import { CHUNK, MAP_H, MAP_W } from '../../core/constants';
import { ALBEDO, RENDER_ORDER } from '../shared';
import type { SharedUniforms } from '../shared';
import { FOG_FRAG, FOG_VERT, GROUND_FRAG, GROUND_VERT, OVERLAY_FRAG, OVERLAY_VERT, POST_FRAG, POST_VERT, SKY_FRAG, SKY_VERT, WATER_FRAG, WATER_VERT } from './world.glsl';

type U = Record<string, THREE.IUniform>;
const FAR = 420;                                   // how far ground and fog reach beyond the map

function raw(vertexShader: string, fragmentShader: string, uniforms: object, extra?: THREE.ShaderMaterialParameters): THREE.RawShaderMaterial {
  return new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms: uniforms as U, ...extra });
}
function still<T extends THREE.Object3D>(o: T, order: number): T {
  o.frustumCulled = false;
  o.matrixAutoUpdate = false;
  o.renderOrder = order;
  return o;
}
function fullscreenTriangle(): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  return g;
}

// ------------------------------------------------------------------------------------------------ sky
export interface Sky {
  mesh: THREE.Mesh;
  uniforms: { uCamRight: { value: THREE.Vector3 }; uCamUp: { value: THREE.Vector3 }; uCamFwd: { value: THREE.Vector3 }; uTanHalf: { value: THREE.Vector2 }; uZenith: { value: THREE.Color }; uHorizon: { value: THREE.Color }; uSkyFx: { value: THREE.Vector4 } };
  setCamera(camera: THREE.PerspectiveCamera): void;
  dispose(): void;
}
export function createSky(shared: SharedUniforms, noise: THREE.Texture): Sky {
  const uniforms = {
    ...shared,
    uCamRight: { value: new THREE.Vector3(1, 0, 0) }, uCamUp: { value: new THREE.Vector3(0, 1, 0) }, uCamFwd: { value: new THREE.Vector3(0, 0, -1) },
    uTanHalf: { value: new THREE.Vector2(1, 1) }, uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() },
    uSkyFx: { value: new THREE.Vector4(0, 1, 0.12, 0) }, uNoise: { value: noise },
  };
  const geo = fullscreenTriangle();
  const mat = raw(SKY_VERT, SKY_FRAG, uniforms, { depthTest: false, depthWrite: false });
  const mesh = still(new THREE.Mesh(geo, mat), RENDER_ORDER.sky);
  return {
    mesh, uniforms,
    setCamera(camera) {
      const e = camera.matrixWorld.elements;
      uniforms.uCamRight.value.set(e[0]!, e[1]!, e[2]!);
      uniforms.uCamUp.value.set(e[4]!, e[5]!, e[6]!);
      uniforms.uCamFwd.value.set(-e[8]!, -e[9]!, -e[10]!);
      const t = Math.tan((camera.fov * Math.PI) / 360);
      uniforms.uTanHalf.value.set(t * camera.aspect, t);
    },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}

// ------------------------------------------------------------------------------------------------ ground
export interface GroundUniforms {
  uAuxTex: { value: THREE.Texture }; uSoftTex: { value: THREE.Texture }; uDetail: { value: THREE.Texture };
  uTerrainColor: { value: THREE.Color[] }; uDistrictTint: { value: THREE.Color[] }; uDistrictElev: { value: number[] };
  uRingA: { value: THREE.Vector4 }; uRingB: { value: THREE.Vector4 }; uSelRect: { value: THREE.Vector4 }; uSel: { value: number };
  uFootRect: { value: THREE.Vector4 }; uFoot: { value: THREE.Vector3 }; uGrid: { value: THREE.Vector2 };
  uOverlay: { value: number }; uShadowTaps: { value: number }; uSpark: { value: THREE.Vector4 }; uWave: { value: THREE.Vector4 };
}
export interface Ground { mesh: THREE.Mesh; uniforms: GroundUniforms; dispose(): void }
export function createGround(shared: SharedUniforms, aux: THREE.Texture, soft: THREE.Texture, detail: THREE.Texture): Ground {
  const own: GroundUniforms = {
    uAuxTex: { value: aux }, uSoftTex: { value: soft }, uDetail: { value: detail },
    uTerrainColor: { value: [ALBEDO.voidGround, ALBEDO.lot, ALBEDO.street, ALBEDO.water, ALBEDO.plaza, ALBEDO.rubble].map((h) => new THREE.Color().setHex(h, THREE.LinearSRGBColorSpace)) },   // ALBEDO values are linear
    uDistrictTint: { value: Array.from({ length: 8 }, () => new THREE.Color(0.416, 0.416, 0.416)) },
    uDistrictElev: { value: [0, 0, 0, 0, 0, 0, 0, 0] },
    uRingA: { value: new THREE.Vector4(0, 0, 0, 0) }, uRingB: { value: new THREE.Vector4(0, 0, 0, 0) }, uSelRect: { value: new THREE.Vector4(0, 0, 0, 0) }, uSel: { value: 0 },
    uFootRect: { value: new THREE.Vector4(0, 0, 0, 0) }, uFoot: { value: new THREE.Vector3() }, uGrid: { value: new THREE.Vector2() },
    uOverlay: { value: 0 }, uShadowTaps: { value: 0 }, uSpark: { value: new THREE.Vector4(0, 0, 0, 1) }, uWave: { value: new THREE.Vector4(0, 0, 0, 0) },   // mind the default w = 1 of Vector4
  };
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-FAR, 0, -FAR, MAP_W + FAR, 0, -FAR, MAP_W + FAR, 0, MAP_H + FAR, -FAR, 0, MAP_H + FAR]), 3));
  geo.setIndex([0, 2, 1, 0, 3, 2]);
  const mat = raw(GROUND_VERT, GROUND_FRAG, { ...shared, ...own });
  const mesh = still(new THREE.Mesh(geo, mat), RENDER_ORDER.ground);
  return { mesh, uniforms: own, dispose() { geo.dispose(); mat.dispose(); } };
}

// ------------------------------------------------------------------------------------------------ water
export interface Water { mesh: THREE.Mesh; uniforms: { uZenith: { value: THREE.Color }; uHorizon: { value: THREE.Color } }; setCells(terrain: Uint8Array): void; dispose(): void }
export function createWater(shared: SharedUniforms, noise: THREE.Texture, aux: THREE.Texture): Water {
  const uniforms = { ...shared, uNoise: { value: noise }, uAuxTex: { value: aux }, uZenith: { value: new THREE.Color() }, uHorizon: { value: new THREE.Color() }, uWaterColor: { value: new THREE.Color().setHex(ALBEDO.water, THREE.LinearSRGBColorSpace) } };
  const geo = new THREE.BufferGeometry();
  const pos = new THREE.BufferAttribute(new Float32Array(12), 3);
  pos.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', pos);
  geo.setIndex([0, 2, 1, 0, 3, 2]);
  const mat = raw(WATER_VERT, WATER_FRAG, uniforms, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const mesh = still(new THREE.Mesh(geo, mat), RENDER_ORDER.water);
  mesh.visible = false;
  return {
    mesh, uniforms,
    /** Fits the quad to the water cells; where water touches the map border the sea continues outwards. */
    setCells(terrain) {
      let x0 = MAP_W, z0 = MAP_H, x1 = -1, z1 = -1;
      for (let i = 0; i < terrain.length; i++) {
        if (terrain[i] !== 3) continue;
        const x = i % MAP_W, z = (i - x) / MAP_W;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z;
      }
      mesh.visible = x1 >= 0;
      if (x1 < 0) return;
      const ax0 = x0 === 0 ? -FAR : x0, az0 = z0 === 0 ? -FAR : z0;
      const ax1 = x1 === MAP_W - 1 ? MAP_W + FAR : x1 + 1, az1 = z1 === MAP_H - 1 ? MAP_H + FAR : z1 + 1;
      pos.setXYZ(0, ax0, 0, az0); pos.setXYZ(1, ax1, 0, az0); pos.setXYZ(2, ax1, 0, az1); pos.setXYZ(3, ax0, 0, az1);
      pos.needsUpdate = true;
    },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}

// ------------------------------------------------------------------------------------------------ Daemmer sheets
const CX = MAP_W / CHUNK, CY = MAP_H / CHUNK;
const SHEETS: readonly [number, number, number, number][] = [   // height, pattern scale, drift speed, opacity
  [0.55, 1.0, 1.0, 0.78], [1.7, 0.72, 0.7, 0.5], [3.3, 0.5, 0.45, 0.38],
];
export interface Fog { meshes: THREE.Mesh[]; setSheets(n: number, visible: boolean): void; setChunks(darkPerChunk: Uint16Array): void; dispose(): void }
export function createFog(shared: SharedUniforms, noise: THREE.Texture, soft: THREE.Texture): Fog {
  const verts: number[] = [];
  for (let y = 0; y <= CY; y++) for (let x = 0; x <= CX; x++) verts.push(x * CHUNK, y * CHUNK);
  const skirtBase = verts.length / 2;
  const skirt: [number, number, number, number][] = [[-FAR, -FAR, 0, MAP_H + FAR], [MAP_W, -FAR, MAP_W + FAR, MAP_H + FAR], [0, -FAR, MAP_W, 0], [0, MAP_H, MAP_W, MAP_H + FAR]];
  for (const [x0, z0, x1, z1] of skirt) verts.push(x0, z0, x1, z0, x1, z1, x0, z1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(verts), 2));
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(MAP_W / 2, 0, MAP_H / 2), FAR * 2);   // 2D positions: three must not derive bounds from them
  const index = new THREE.BufferAttribute(new Uint16Array((CX * CY + 4) * 6), 1);
  index.setUsage(THREE.DynamicDrawUsage);
  geo.setIndex(index);
  const mats: THREE.RawShaderMaterial[] = [];
  const meshes = SHEETS.map((s, i) => {
    const mat = raw(FOG_VERT, FOG_FRAG, { ...shared, uNoise: { value: noise }, uSoftTex: { value: soft }, uSheet: { value: new THREE.Vector4(s[0], s[1], s[2], s[3]) } }, { transparent: true, depthWrite: false });
    mats.push(mat);
    return still(new THREE.Mesh(geo, mat), RENDER_ORDER.fog0 + i);
  });
  const signature = new Uint8Array(CX * CY);                       // covered chunks of the current index buffer
  let signed = false;
  return {
    meshes,
    setSheets(n, visible) {
      for (let i = 0; i < meshes.length; i++) meshes[i]!.visible = visible && i < n;
      // a single sheet has to carry the whole effect
      (mats[0]!.uniforms.uSheet!.value as THREE.Vector4).set(n === 1 ? 0.9 : SHEETS[0]![0], SHEETS[0]![1], SHEETS[0]![2], n === 1 ? 0.86 : SHEETS[0]![3]);
    },
    /** Index buffer over the chunks that still hold unlit cells (plus their neighbours, because the pattern is warped) and the skirt around the map. */
    setChunks(dark) {
      let changed = !signed;
      const arr = index.array as Uint16Array;
      let n = 0;
      for (let cy = 0; cy < CY; cy++) for (let cx = 0; cx < CX; cx++) {
        let any = false;
        for (let dy = -1; dy <= 1 && !any; dy++) for (let dx = -1; dx <= 1 && !any; dx++) {
          const nx = cx + dx, ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= CX || ny >= CY) any = true;        // the map border always faces the dark
          else if (dark[ny * CX + nx]! > 0) any = true;
        }
        const ci = cy * CX + cx, v = any ? 1 : 0;
        if (signature[ci] !== v) { signature[ci] = v; changed = true; }
        if (!any) continue;
        const a = cy * (CX + 1) + cx, b = a + 1, c = a + CX + 1, d = c + 1;
        arr[n++] = a; arr[n++] = c; arr[n++] = b; arr[n++] = b; arr[n++] = c; arr[n++] = d;
      }
      if (!changed) return;
      signed = true;
      for (let q = 0; q < 4; q++) {
        const a = skirtBase + q * 4;
        arr[n++] = a; arr[n++] = a + 3; arr[n++] = a + 1; arr[n++] = a + 1; arr[n++] = a + 3; arr[n++] = a + 2;
      }
      index.needsUpdate = true;
      geo.setDrawRange(0, n);
    },
    dispose() { geo.dispose(); for (const m of mats) m.dispose(); },
  };
}

// ------------------------------------------------------------------------------------------------ overlay batch
const MAX_QUADS = 40;
export interface OverlayBatch {
  mesh: THREE.Mesh;
  begin(cssW: number, cssH: number): void;
  dot(x: number, y: number, radius: number, color: number, alpha: number): void;
  handle(x: number, y: number, radius: number, color: number, alpha: number, active: boolean): void;
  line(x0: number, y0: number, x1: number, y1: number, width: number, color: number, alpha: number, dashEvery: number): void;
  end(): void;
  dispose(): void;
}
export function createOverlayBatch(): OverlayBatch {
  const geo = new THREE.BufferGeometry();
  const pos = new THREE.BufferAttribute(new Float32Array(MAX_QUADS * 6 * 2), 2);
  const uv = new THREE.BufferAttribute(new Float32Array(MAX_QUADS * 6 * 2), 2);
  const style = new THREE.BufferAttribute(new Float32Array(MAX_QUADS * 6 * 4), 4);
  const color = new THREE.BufferAttribute(new Float32Array(MAX_QUADS * 6 * 3), 3);
  for (const a of [pos, uv, style, color]) a.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', pos); geo.setAttribute('uv', uv); geo.setAttribute('aStyle', style); geo.setAttribute('aColor', color);
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2);
  const mat = raw(OVERLAY_VERT, OVERLAY_FRAG, {}, { transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
  const mesh = still(new THREE.Mesh(geo, mat), RENDER_ORDER.overlay + 1);
  mesh.visible = false;
  let n = 0, w = 1, h = 1;
  const col = new THREE.Color();
  const CORNERS: readonly [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
  // a quad from its centre, two half-axis vectors (CSS px) and the uv range along the first axis
  function quad(cx: number, cy: number, ax: number, ay: number, bx: number, by: number, kind: number, alpha: number, p1: number, uScale: number, hex: number): void {
    if (n >= MAX_QUADS) return;
    col.setHex(hex, THREE.SRGBColorSpace);
    col.convertLinearToSRGB();                                    // the overlay writes display colours directly
    for (let k = 0; k < 6; k++) {
      const [u, v] = CORNERS[k]!;
      const i = n * 6 + k;
      const x = cx + ax * u + bx * v, y = cy + ay * u + by * v;
      pos.setXY(i, (x / w) * 2 - 1, 1 - (y / h) * 2);
      uv.setXY(i, u * uScale, v);
      style.setXYZW(i, kind, alpha, p1, 0);
      color.setXYZ(i, col.r, col.g, col.b);
    }
    n++;
  }
  return {
    mesh,
    begin(cssW, cssH) { n = 0; w = Math.max(1, cssW); h = Math.max(1, cssH); },
    dot(x, y, radius, c, alpha) { quad(x, y, radius, 0, 0, radius, 0, alpha, 0, 1, c); },
    handle(x, y, radius, c, alpha, active) { quad(x, y, radius, 0, 0, radius, 1, alpha, active ? 1 : 0, 1, c); },
    line(x0, y0, x1, y1, width, c, alpha, dashEvery) {
      const dx = x1 - x0, dy = y1 - y0;
      const len = Math.hypot(dx, dy);
      if (len < 0.5) return;
      const hx = dx / 2, hy = dy / 2;
      quad((x0 + x1) / 2, (y0 + y1) / 2, hx, hy, (-dy / len) * width, (dx / len) * width, 2, alpha, dashEvery > 0 ? 1 : 0, dashEvery > 0 ? len / dashEvery / 2 : 1, c);
    },
    end() {
      mesh.visible = n > 0;
      if (n === 0) return;
      geo.setDrawRange(0, n * 6);
      pos.needsUpdate = uv.needsUpdate = style.needsUpdate = color.needsUpdate = true;
    },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}

// ------------------------------------------------------------------------------------------------ post (high preset)
export interface Post { /** Bloom follows the night: by day only real light sources may bleed. */ setNight(night: number): void; render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): void; setSize(w: number, h: number): void; compile(renderer: THREE.WebGLRenderer): void; dispose(): void }
export function createPost(): Post {
  const opts = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, type: THREE.UnsignedByteType, colorSpace: THREE.NoColorSpace, generateMipmaps: false, stencilBuffer: false } as const;
  const sceneRt = new THREE.WebGLRenderTarget(2, 2, { ...opts, depthBuffer: true });
  const halfA = new THREE.WebGLRenderTarget(1, 1, { ...opts, depthBuffer: false });
  const halfB = new THREE.WebGLRenderTarget(1, 1, { ...opts, depthBuffer: false });
  const uniforms = {
    uTex: { value: sceneRt.texture as THREE.Texture }, uBloom: { value: halfA.texture as THREE.Texture }, uTexel: { value: new THREE.Vector2() },
    uDir: { value: new THREE.Vector2(1, 0) }, uMode: { value: 0 }, uStrength: { value: 0.85 }, uThreshold: { value: 0.6 },
  };
  const geo = fullscreenTriangle();
  const mat = raw(POST_VERT, POST_FRAG, uniforms, { depthTest: false, depthWrite: false });
  const quad = still(new THREE.Mesh(geo, mat), 0);
  const scene = new THREE.Scene();
  scene.add(quad);
  scene.matrixAutoUpdate = false;
  const cam = new THREE.Camera();
  function pass(renderer: THREE.WebGLRenderer, mode: number, src: THREE.WebGLRenderTarget, dst: THREE.WebGLRenderTarget | null, dx: number, dy: number): void {
    uniforms.uMode.value = mode;
    uniforms.uTex.value = src.texture;
    if (mode !== 2) uniforms.uBloom.value = src.texture;          // never leave the target of this pass bound as an input
    uniforms.uTexel.value.set(1 / src.width, 1 / src.height);
    uniforms.uDir.value.set(dx, dy);
    if (mode === 2) uniforms.uBloom.value = halfA.texture;
    renderer.setRenderTarget(dst);
    renderer.render(scene, cam);
  }
  return {
    // CONTRACT-GAP: no shared emissive mask in alpha; bloom uses a luminance threshold that follows night01
    setNight(night) { uniforms.uStrength.value = 0.3 + 0.55 * night; uniforms.uThreshold.value = 0.8 - 0.2 * night; },
    render(renderer, world, camera) {
      renderer.setRenderTarget(sceneRt);
      renderer.render(world, camera);
      pass(renderer, 0, sceneRt, halfA, 0, 0);
      pass(renderer, 1, halfA, halfB, 1, 0);
      pass(renderer, 1, halfB, halfA, 0, 1);
      pass(renderer, 2, sceneRt, null, 0, 0);
    },
    setSize(w, h) {
      sceneRt.setSize(Math.max(2, w), Math.max(2, h));
      halfA.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1));
      halfB.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1));
    },
    compile(renderer) { renderer.compile(scene, cam); },
    dispose() { sceneRt.dispose(); halfA.dispose(); halfB.dispose(); geo.dispose(); mat.dispose(); },
  };
}
