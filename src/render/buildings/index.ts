// Buildings layer entry (ARCHITECTURE 14.4). Foundation stub: one instanced box per building, lit by the shared chunk.
// Owner: render-buildings replaces this with the procedural kit, the chunk batcher, ruins, landmarks and megastructures.
import * as THREE from 'three';
import { MAP_H, MAP_W } from '../../core/constants';
import { footprintRect, idx, inMap } from '../../core/grid';
import type { BuildingId } from '../../core/ids';
import type { Rot } from '../../core/types';
import type { PickResult } from '../../core/ports';
import type { PlacementCheck } from '../../core/queries';
import { GLSL_COMMON_FRAG, GLSL_COMMON_VERT, PALETTE, RENDER_ORDER } from '../shared';
import type { BuildingsLayer, QualityConfig, RenderContext } from '../shared';

const MAX_INSTANCES = 4096;

const VERT = GLSL_COMMON_VERT + /* glsl */ `
in vec3 position;
in vec3 normal;
in vec4 aBox;      // x, z (min corner), width, depth
in vec4 aLook;     // height, emissive strength, tint r/g packed, selected
in vec3 aTint;
out vec3 vWorld;
out vec3 vNormal;
out vec3 vTint;
out vec3 vLook;
out vec3 vLocal;
void main() {
  vec3 p = vec3(aBox.x + position.x * aBox.z, position.y * aLook.x, aBox.y + position.z * aBox.w);
  vWorld = p;
  vNormal = normal;
  vTint = aTint;
  vLook = vec3(aLook.y, aLook.w, aLook.x);
  vLocal = vec3(position.x * aBox.z, position.y * aLook.x, position.z * aBox.w);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;

const FRAG = GLSL_COMMON_FRAG + /* glsl */ `
in vec3 vWorld;
in vec3 vNormal;
in vec3 vTint;
in vec3 vLook;      // emissive strength, selected, height
in vec3 vLocal;
out vec4 outColor;
void main() {
  vec4 lf = al_lightField(vWorld.xz);
  vec3 c = al_shade(vTint, normalize(vNormal), vWorld, lf);
  // a few lit windows on the walls so the stub city already reads as inhabited at night
  vec2 cell = floor(vec2(vLocal.x + vLocal.z, vLocal.y) * vec2(3.0, 2.5));
  float wall = 1.0 - abs(vNormal.y);
  float crown = smoothstep(vLook.z - 0.55, vLook.z - 0.35, vLocal.y);   // light sources glow at the top only
  float lit = (1.0 - crown * step(0.01, vLook.x)) * step(0.68, al_hash(cell + floor(vWorld.xz))) * wall * step(0.15, fract(vLocal.y * 2.5)) * step(0.2, fract((vLocal.x + vLocal.z) * 3.0));
  c += al_emissive(vec3(1.0, 0.74, 0.42), lit * (0.25 + 0.75 * uNight) * 1.6, lf);
  c += al_emissive(uAccent, vLook.x * crown * (0.5 + 0.9 * uNight), vec4(1.0));
  c += vec3(0.2, 0.9, 1.0) * vLook.y * (0.25 + 0.2 * sin(uTime * 6.0));
  c = al_daemmer(c, vWorld, lf);
  outColor = vec4(al_output(c, gl_FragCoord.xy), 1.0);
}`;

const FAMILY_TINT: Record<string, number> = {
  light: 0x6a5a3c, energy: 0x3c5560, habitat: 0x56504a, industry: 0x4c4640, science: 0x3e5262, civic: 0x5a5648,
  green: 0x35523a, transit: 0x474c58, harbour: 0x3a4c58, deco: 0x4f5a4c, mega: 0x5c5870,
};

function unitBox(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(1, 1, 1);
  g.translate(0.5, 0.5, 0.5);
  g.deleteAttribute('uv');
  return g;
}

export function createBuildingsLayer(rc: RenderContext): BuildingsLayer {
  const heights = new Float32Array(MAP_W * MAP_H);
  const base = unitBox();
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index;
  geo.setAttribute('position', base.getAttribute('position'));
  geo.setAttribute('normal', base.getAttribute('normal'));
  const aBox = new THREE.InstancedBufferAttribute(new Float32Array(MAX_INSTANCES * 4), 4);
  const aLook = new THREE.InstancedBufferAttribute(new Float32Array(MAX_INSTANCES * 4), 4);
  const aTint = new THREE.InstancedBufferAttribute(new Float32Array(MAX_INSTANCES * 3), 3);
  geo.setAttribute('aBox', aBox);
  geo.setAttribute('aLook', aLook);
  geo.setAttribute('aTint', aTint);
  geo.instanceCount = 0;
  const material = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, uniforms: rc.uniforms as unknown as Record<string, THREE.IUniform> });
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = RENDER_ORDER.buildings;
  rc.groups.buildings.add(mesh);

  const ghostMat = new THREE.MeshBasicMaterial({ color: PALETTE.cyan400, transparent: true, opacity: 0.45, depthWrite: false });
  const ghostMesh = new THREE.Mesh(unitBox(), ghostMat);
  ghostMesh.visible = false;
  ghostMesh.matrixAutoUpdate = false;
  ghostMesh.frustumCulled = false;
  ghostMesh.renderOrder = RENDER_ORDER.overlay;
  rc.groups.overlay.add(ghostMesh);
  let ghostSpec: { building: BuildingId; level: number } | null = null;

  let dirty = true;
  let selection: PickResult | null = null;
  let quality: QualityConfig = rc.quality;
  const color = new THREE.Color();

  function heightOf(type: BuildingId, level: number): number {
    const def = rc.game.view.content.buildings[type];
    const hs = def?.visual.height ?? [1];
    return hs[Math.max(0, Math.min(hs.length - 1, level - 1))] ?? 1;
  }

  function rebuildNow(): void {
    dirty = false;
    heights.fill(0);
    const view = rc.game.view;
    let n = 0;
    const put = (x: number, z: number, w: number, d: number, h: number, tint: number, emissive: number, selected: boolean): void => {
      if (n >= MAX_INSTANCES) return;
      const inset = Math.min(0.12, w * 0.1);
      aBox.setXYZW(n, x + inset, z + inset, w - inset * 2, d - inset * 2);
      aLook.setXYZW(n, h, emissive, 0, selected ? 1 : 0);
      color.setHex(tint);
      aTint.setXYZ(n, color.r, color.g, color.b);
      n += 1;
    };
    for (const b of view.state.buildings.list) {
      const def = view.content.buildings[b.type];
      if (!def) continue;
      const rect = footprintRect(def.size, b.x, b.y, b.rot);
      const building = b.state === 'queued' || b.state === 'constructing';
      const h = Math.max(0.2, heightOf(b.type, Math.max(1, b.level)) * (building ? 0.35 : 1));
      const isLight = def.visual.family === 'light';
      const selected = selection?.k === 'building' && selection.id === b.id;
      put(rect.x, rect.y, rect.w, rect.h, h, FAMILY_TINT[def.visual.family] ?? 0x505050, isLight && !building ? 1.4 : 0, selected);
      for (let y = rect.y; y < rect.y + rect.h; y++) for (let x = rect.x; x < rect.x + rect.w; x++) if (inMap(x, y)) heights[idx(x, y)] = h;
    }
    for (const r of view.derived.world.ruins) {
      if (view.state.ruins[r.id]?.s === 'gone') continue;
      if (view.derived.occupancy[idx(r.rect.x, r.rect.y)] !== -2 - r.id) continue;
      put(r.rect.x, r.rect.y, r.rect.w, r.rect.h, r.height, 0x2a2c30, 0, selection?.k === 'ruin' && selection.ruin === r.id);
      for (let y = r.rect.y; y < r.rect.y + r.rect.h; y++) for (let x = r.rect.x; x < r.rect.x + r.rect.w; x++) if (inMap(x, y)) heights[idx(x, y)] = r.height;
    }
    geo.instanceCount = n;
    aBox.needsUpdate = true;
    aLook.needsUpdate = true;
    aTint.needsUpdate = true;
  }

  return {
    init() { rebuildNow(); },
    rebuild() { rebuildNow(); },
    onEvent(ev) {
      if (ev.type.startsWith('building/') || ev.type.startsWith('ruin/') || ev.type === 'game/loaded' || ev.type === 'game/started') dirty = true;
    },
    update() { if (dirty) rebuildNow(); },
    setQuality(q) { quality = q; void quality; },
    dispose() {
      rc.groups.buildings.remove(mesh);
      rc.groups.overlay.remove(ghostMesh);
      geo.dispose(); base.dispose(); material.dispose(); ghostMesh.geometry.dispose(); ghostMat.dispose();
    },
    async thumbnail(req) {
      // Stub thumbnail: a flat SVG block in the family colour. The real layer renders the blueprint offscreen.
      const def = req.building ? rc.game.view.content.buildings[req.building] : undefined;
      const tint = (FAMILY_TINT[def?.visual.family ?? 'civic'] ?? 0x505050).toString(16).padStart(6, '0');
      const s = req.size;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 24 24"><rect width="24" height="24" fill="#0C1322"/><path d="M5 19V9l7-4 7 4v10z" fill="#${tint}" stroke="#FFC266" stroke-width="1"/></svg>`;
      return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
    },
    ghost: {
      begin(spec) { ghostSpec = spec; ghostMesh.visible = true; },
      set(x: number, y: number, rot: Rot, valid: boolean, _cells: PlacementCheck['cells']) {
        if (!ghostSpec) return;
        const def = rc.game.view.content.buildings[ghostSpec.building];
        if (!def) return;
        const rect = footprintRect(def.size, x, y, rot);
        const h = heightOf(ghostSpec.building, ghostSpec.level);
        ghostMesh.matrix.makeScale(rect.w, h, rect.h).setPosition(rect.x, 0.02, rect.y);
        ghostMat.color.setHex(valid ? PALETTE.cyan400 : PALETTE.danger);
      },
      end() { ghostSpec = null; ghostMesh.visible = false; },
    },
    setSelection(target) { selection = target; dirty = true; },
    topHeightAt(x, y) { return inMap(x, y) ? heights[idx(x, y)]! : 0; },
  };
}
