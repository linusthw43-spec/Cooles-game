// GPU side of the life layer: one instanced mesh per batch, instance data in preallocated typed arrays, uploaded as a
// partial range every frame. A batch with no instances is hidden, so it costs no draw call.
import * as THREE from 'three';
import { RENDER_ORDER } from '../shared';
import type { SharedUniforms } from '../shared';
import { AGENT_FRAG, AGENT_VERT, BEAM_FRAG, BEAM_VERT, SPRITE_FRAG, SPRITE_VERT } from './shaders';
import type { ShapeData } from './shapes';
import { beamShape, quadShape } from './shapes';

type U = Record<string, THREE.IUniform>;
export interface LifeUniforms { shared: SharedUniforms; uPxK: { value: number } }

function premultiplied(m: THREE.RawShaderMaterial): THREE.RawShaderMaterial {
  m.transparent = true;
  m.depthWrite = false;
  m.blending = THREE.CustomBlending;
  m.blendEquation = THREE.AddEquation;
  m.blendSrc = THREE.OneFactor;
  m.blendDst = THREE.OneMinusSrcAlphaFactor;
  m.blendSrcAlpha = THREE.ZeroFactor;
  m.blendDstAlpha = THREE.OneFactor;
  return m;
}

export function createMaterials(u: LifeUniforms): { agent: THREE.RawShaderMaterial; sprite: THREE.RawShaderMaterial; beam: THREE.RawShaderMaterial } {
  const uniforms = { ...(u.shared as unknown as U), uPxK: u.uPxK };
  const agent = premultiplied(new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: AGENT_VERT, fragmentShader: AGENT_FRAG, uniforms }));
  const sprite = premultiplied(new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: SPRITE_VERT, fragmentShader: SPRITE_FRAG, uniforms }));
  const beam = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, uniforms,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  return { agent, sprite, beam };
}

abstract class Batch {
  readonly mesh: THREE.Mesh;
  readonly cap: number;
  count = 0;
  protected readonly geo: THREE.InstancedBufferGeometry;
  protected readonly attrs: THREE.InstancedBufferAttribute[] = [];
  protected readonly data: Float32Array[] = [];

  protected constructor(geo: THREE.InstancedBufferGeometry, mat: THREE.Material, cap: number, names: string[], order: number) {
    this.cap = cap;
    this.geo = geo;
    for (const name of names) {
      const arr = new Float32Array(Math.max(1, cap) * 4);
      const attr = new THREE.InstancedBufferAttribute(arr, 4);
      attr.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute(name, attr);
      this.attrs.push(attr);
      this.data.push(arr);
    }
    geo.instanceCount = 0;
    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = order;
    this.mesh.visible = false;
  }
  begin(): void { this.count = 0; }
  get full(): boolean { return this.count >= this.cap; }
  commit(): void {
    const n = this.count;
    this.geo.instanceCount = n;
    this.mesh.visible = n > 0;
    if (n === 0) return;
    for (const a of this.attrs) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * 4);
      a.needsUpdate = true;
    }
  }
  dispose(): void {
    this.mesh.removeFromParent();
    this.geo.dispose();
  }
}

/** Agents: iA x, y, z, heading · iB scale, shape, lamp, seed · iC lamp rgb, flags · iD body rgb, anim. */
export class AgentBatch extends Batch {
  constructor(shape: ShapeData, mat: THREE.Material, cap: number) {
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(shape.position, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(shape.normal, 3));
    geo.setAttribute('aPart', new THREE.BufferAttribute(shape.part, 4));
    super(geo, mat, cap, ['iA', 'iB', 'iC', 'iD'], RENDER_ORDER.agents);
  }
  push(x: number, y: number, z: number, heading: number, scale: number, shape: number, lamp: number, seed: number,
    lr: number, lg: number, lb: number, flags: number, br: number, bg: number, bb: number, anim: number): void {
    if (this.count >= this.cap) return;
    const o = this.count * 4;
    const [a, b, c, d] = this.data;
    a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = heading;
    b[o] = scale; b[o + 1] = shape; b[o + 2] = lamp; b[o + 3] = seed;
    c[o] = lr; c[o + 1] = lg; c[o + 2] = lb; c[o + 3] = flags;
    d[o] = br; d[o + 1] = bg; d[o + 2] = bb; d[o + 3] = anim;
    this.count++;
  }
}

/** Sprites: iA x, y, z, size · iB rgb, alpha · iC kind, phase, param, minimum pixels. */
export class SpriteBatch extends Batch {
  constructor(mat: THREE.Material, cap: number, order: number) {
    const q = quadShape();
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(q.position, 3));
    geo.setIndex(new THREE.BufferAttribute(q.index, 1));
    super(geo, mat, cap, ['iA', 'iB', 'iC'], order);
  }
  push(x: number, y: number, z: number, size: number, r: number, g: number, b: number, alpha: number, kind: number, phase: number, param: number, minPx: number): void {
    if (this.count >= this.cap) return;
    const o = this.count * 4;
    const [a, c, k] = this.data;
    a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = size;
    c[o] = r; c[o + 1] = g; c[o + 2] = b; c[o + 3] = alpha;
    k[o] = kind; k[o + 1] = phase; k[o + 2] = param; k[o + 3] = minPx;
    this.count++;
  }
}

/** Beams: iA base x, y, z, length · iB yaw, tilt, r0, r1 · iC rgb, intensity. */
export class BeamBatch extends Batch {
  constructor(mat: THREE.Material, cap: number) {
    const s = beamShape(12);
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(s.position, 3));
    geo.setIndex(new THREE.BufferAttribute(s.index, 1));
    super(geo, mat, cap, ['iA', 'iB', 'iC'], RENDER_ORDER.beams);
  }
  push(x: number, y: number, z: number, length: number, yaw: number, tilt: number, r0: number, r1: number, r: number, g: number, b: number, intensity: number): void {
    if (this.count >= this.cap) return;
    const o = this.count * 4;
    const [a, c, k] = this.data;
    a[o] = x; a[o + 1] = y; a[o + 2] = z; a[o + 3] = length;
    c[o] = yaw; c[o + 1] = tilt; c[o + 2] = r0; c[o + 3] = r1;
    k[o] = r; k[o + 1] = g; k[o + 2] = b; k[o + 3] = intensity;
    this.count++;
  }
}
