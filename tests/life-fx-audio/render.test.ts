// Life layer: pool sizes and draw calls per preset, street paths only on lit cells, and the layer itself driven
// headless against a test sim (meshes counted, no allocation-heavy surprises, events handled).
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { MAP_W } from '../../src/core/constants';
import { Terrain } from '../../src/core/derived';
import { localRng } from '../../src/core/rng';
import type { EdictLook } from '../../src/core/content';
import { QUALITY, createSharedUniforms } from '../../src/render/shared';
import type { RenderContext } from '../../src/render/shared';
import { createLifeLayer } from '../../src/render/life';
import { LIFE_DRAW_CALLS, SPRITE_CHANNELS, lifePlan, planDrawCalls } from '../../src/render/life/budget';
import { DEST_HOME, DEST_PLAZA, DEST_SAUM, MARK_HOME, N_CELLS, StreetNet, UNREACHABLE } from '../../src/render/life/streets';
import { Crowd, ROLE_CHILD, ROLE_COUNT, ROLE_WALKER, destWeights } from '../../src/render/life/crowd';
import { makeTestSim } from '../fixtures';

const PRESETS = ['low', 'medium', 'high'] as const;

describe('life budget per preset', () => {
  it('stays inside the life-fx column of 14.2 (8 / 12 / 16)', () => {
    expect(LIFE_DRAW_CALLS).toEqual({ low: 8, medium: 12, high: 16 });
    for (const p of PRESETS) {
      const plan = lifePlan(QUALITY[p]);
      expect(planDrawCalls(plan), p).toBeLessThanOrEqual(LIFE_DRAW_CALLS[p]);
      expect(plan.drawCallCeiling).toBe(LIFE_DRAW_CALLS[p]);
    }
  });

  it('sizes pools from the preset (citizens, drones, particles, glow sprites)', () => {
    for (const p of PRESETS) {
      const q = QUALITY[p], plan = lifePlan(q);
      expect(plan.agents.citizens).toBe(q.citizens);
      expect(plan.agents.drones).toBe(q.drones);
      expect(plan.channelCap.sparks + plan.channelCap.atmos).toBe(q.particles);
      expect(plan.channelCap.ending).toBeLessThanOrEqual(q.glowSprites);
      // every channel lives in exactly one sprite mesh, and a mesh holds all of its channels
      const seen = new Set<string>();
      for (const m of plan.sprites) {
        expect(m.cap).toBe(m.channels.reduce((s, c) => s + plan.channelCap[c], 0));
        for (const c of m.channels) { expect(seen.has(c)).toBe(false); seen.add(c); }
      }
      for (const c of SPRITE_CHANNELS) if (plan.channelCap[c] > 0) expect(seen.has(c), `${p}:${c}`).toBe(true);
    }
    expect(lifePlan(QUALITY.low).channelCap.fireflies).toBe(0);
    expect(lifePlan(QUALITY.low).sprites.length).toBe(2);
    expect(lifePlan(QUALITY.medium).sprites.length).toBe(6);
    expect(lifePlan(QUALITY.high).sprites.length).toBe(7);
  });
});

/** A plus-shaped street cross, lit only on the west arm and the centre; a plaza at the east end (unlit). */
function testStreets(): { terrain: Uint8Array; level: Uint8Array; explored: Uint8Array; marks: Uint8Array } {
  const terrain = new Uint8Array(N_CELLS), level = new Uint8Array(N_CELLS), explored = new Uint8Array(N_CELLS), marks = new Uint8Array(N_CELLS);
  const at = (x: number, y: number): number => y * MAP_W + x;
  for (let x = 20; x <= 60; x++) terrain[at(x, 40)] = Terrain.Street;
  for (let y = 20; y <= 60; y++) terrain[at(40, y)] = Terrain.Street;
  terrain[at(61, 40)] = Terrain.Plaza;
  explored.fill(1);
  for (let x = 10; x <= 44; x++) for (let y = 16; y <= 64; y++) level[at(x, y)] = 2;
  marks[at(20, 40)] = MARK_HOME;
  return { terrain, level, explored, marks };
}

describe('street net and crowd', () => {
  it('walks only on lit, explored street and plaza cells', () => {
    const s = testStreets();
    const net = new StreetNet();
    net.build(s.terrain, s.level, s.explored, s.marks);
    for (let k = 0; k < net.count; k++) {
      const i = net.cells[k];
      expect(s.level[i]).toBeGreaterThan(0);
      expect(s.terrain[i] === Terrain.Street || s.terrain[i] === Terrain.Plaza).toBe(true);
    }
    expect(net.walk[40 * MAP_W + 50]).toBe(0);                 // unlit east arm
    expect(net.dist(40 * MAP_W + 30, DEST_HOME)).toBe(10);
    expect(net.dist(40 * MAP_W + 30, DEST_PLAZA)).toBe(UNREACHABLE);   // the plaza is dark
    expect(net.dist(40 * MAP_W + 44, DEST_SAUM)).toBe(0);      // last lit cell before the dark
    // path selection: following next() towards home always descends to the destination and never leaves the net
    const r = localRng(3, 'path');
    let cell = 20 * MAP_W + 40, prev = -1, steps = 0;
    while (net.dist(cell, DEST_HOME) > 0 && steps < 400) {
      const n = net.next(cell, prev, DEST_HOME, r.next());
      expect(n).toBeGreaterThanOrEqual(0);
      expect(net.walk[n]).toBe(1);
      prev = cell; cell = n; steps++;
    }
    expect(net.dist(cell, DEST_HOME)).toBe(0);
  });

  it('keeps every agent on lit cells, fades out agents whose street went dark, and is deterministic', () => {
    const run = (): number[] => {
      const s = testStreets();
      const net = new StreetNet();
      net.build(s.terrain, s.level, s.explored, s.marks);
      const crowd = new Crowd(64);
      const targets = new Int32Array(ROLE_COUNT);
      targets[ROLE_WALKER] = 30; targets[ROLE_CHILD] = 6;
      const rng = localRng(9, 'crowd');
      const rnd = (): number => rng.next();
      const lamp = (_c: number, out: Float32Array, o: number): void => { out[o] = 1; out[o + 1] = 0.7; out[o + 2] = 0.3; };
      crowd.populate(net, targets, 0.3, rnd, lamp);
      expect(crowd.live[ROLE_WALKER] + crowd.live[ROLE_CHILD]).toBe(36);
      for (let f = 0; f < 600; f++) {
        crowd.update(1 / 30, net, targets, 0.3, rnd, lamp);
        for (let i = 0; i < crowd.cap; i++) if (crowd.active[i] && !crowd.dying[i]) {
          expect(net.walk[crowd.cell[i]]).toBe(1);
          if (crowd.next[i] >= 0) expect(net.walk[crowd.next[i]]).toBe(1);
        }
      }
      // the light shrinks: the north arm goes dark, its walkers fade out instead of walking in the dark
      for (let y = 16; y < 40; y++) for (let x = 10; x <= 44; x++) s.level[y * MAP_W + x] = 0;
      net.build(s.terrain, s.level, s.explored, s.marks);
      for (let f = 0; f < 120; f++) crowd.update(1 / 30, net, targets, 0.3, rnd, lamp);
      const out: number[] = [];
      for (let i = 0; i < crowd.cap; i++) if (crowd.active[i]) {
        expect(net.walk[crowd.cell[i]] === 1 || crowd.dying[i] === 1).toBe(true);
        out.push(crowd.cell[i], Math.round(crowd.x[i] * 1000));
      }
      return out;
    };
    expect(run()).toEqual(run());
  });

  it('destination weights follow the day and do not allocate', () => {
    const out = new Float32Array(4);
    expect(destWeights(0.2, out)).toBe(out);
    const morning = Array.from(destWeights(0.15, out));
    const evening = Array.from(destWeights(0.7, out));
    expect(morning).not.toEqual(evening);
    for (const w of evening) expect(w).toBeGreaterThanOrEqual(0);
  });
});

// ---------------------------------------------------------------------------------------------------------------------
// The whole layer against a test sim

function fakeContext(preset: 'low' | 'medium' | 'high', looks: EdictLook[] = []): RenderContext & { life: THREE.Group; fx: THREE.Group } {
  const sim = makeTestSim({ seed: 11 });
  // the test world has no streets: lay a lit grid of them over the starting light, so the crowd really walks
  const terrain = sim.derived.world.terrain, level = sim.derived.light.level, explored = sim.derived.light.explored;
  for (let i = 0; i < terrain.length; i++) {
    if (level[i] >= 1 && explored[i] === 1 && ((i % MAP_W) % 4 === 0 || Math.floor(i / MAP_W) % 4 === 0)) terrain[i] = Terrain.Street;
  }
  const camera = new THREE.PerspectiveCamera(40, 412 / 915, 0.5, 600);
  camera.position.set(64, 60, 110); camera.lookAt(64, 0, 64); camera.updateMatrixWorld();
  const groups = { world: new THREE.Group(), buildings: new THREE.Group(), life: new THREE.Group(), fx: new THREE.Group(), overlay: new THREE.Group() };
  for (const g of Object.values(groups)) g.matrixAutoUpdate = false;
  const renderer = { getDrawingBufferSize: (v: THREE.Vector2) => v.set(412, 915) } as unknown as THREE.WebGLRenderer;
  const chunks = Array.from({ length: 64 }, (_, i) => i);
  const lookSet = new Set(looks);
  const rc = {
    renderer, scene: new THREE.Scene(), camera, game: { view: sim } as unknown as RenderContext['game'],
    uniforms: createSharedUniforms(), test: true, quality: QUALITY[preset], groups,
    cameraState: () => ({ tx: 64, tz: 64, distance: 60, yaw: 0 }),
    visibleChunks: () => chunks, lod0Chunks: () => chunks,
    accentColor: () => 0xffb347, styleOf: () => 0 as const, edictLooks: () => lookSet, epilogue: () => null,
    rng: (salt: string) => localRng(5, salt),
  } as RenderContext;
  return Object.assign(rc, { life: groups.life, fx: groups.fx });
}

function visibleMeshes(g: THREE.Object3D): number {
  let n = 0;
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.visible) n++; });
  return n;
}
function allMeshes(g: THREE.Object3D): number {
  let n = 0;
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) n++; });
  return n;
}

describe('life layer', () => {
  for (const preset of PRESETS) {
    it(`${preset}: builds at most the life-fx column of meshes and runs day and night`, async () => {
      const rc = fakeContext(preset, ['wimpel', 'fackelspalier', 'laternenlauf', 'konzert', 'ausgabe', 'dunkelstunde']);
      (rc.game.view.state.pop as { residents: number }).residents = 900;   // a full city: the crowd hits the preset cap
      const layer = createLifeLayer(rc);
      await layer.init();
      layer.rebuild();
      const meshes = allMeshes(rc.life) + allMeshes(rc.fx);
      expect(meshes).toBeLessThanOrEqual(LIFE_DRAW_CALLS[preset]);
      let t = 0;
      for (const p01 of [0.3, 0.57, 0.62, 0.8]) {
        rc.uniforms.uNight.value = p01 > 0.55 && p01 < 0.95 ? 1 : 0;
        for (let f = 0; f < 90; f++) {
          t += 1 / 30;
          layer.update({ dtMs: 1000 / 30, alpha: 0, timeSec: t, dayPhase01: p01, night01: rc.uniforms.uNight.value });
          expect(visibleMeshes(rc.life) + visibleMeshes(rc.fx)).toBeLessThanOrEqual(LIFE_DRAW_CALLS[preset]);
        }
      }
      for (const ev of [{ type: 'light/changed' }, { type: 'pickup/collected' }] as never[]) layer.onEvent(ev);
      expect((rc.life.children[0] as THREE.Mesh<THREE.InstancedBufferGeometry>).geometry.instanceCount).toBeGreaterThan(0);
      layer.setQuality(QUALITY[preset === 'low' ? 'high' : 'low']);
      expect(allMeshes(rc.life) + allMeshes(rc.fx)).toBeLessThanOrEqual(LIFE_DRAW_CALLS[preset === 'low' ? 'high' : 'low']);
      layer.update({ dtMs: 33, alpha: 0, timeSec: t + 1, dayPhase01: 0.3, night01: 0 });
      layer.dispose();
      expect(allMeshes(rc.life) + allMeshes(rc.fx)).toBe(0);
    });
  }
});

describe('life layer: regressions', () => {
  it('dispose removes only its own meshes from the shared groups', async () => {
    const rc = fakeContext('medium');
    const foreign = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial());
    rc.fx.add(foreign);                                   // e.g. the glow sprites of render-buildings
    const layer = createLifeLayer(rc);
    await layer.init();
    layer.rebuild();
    layer.update({ dtMs: 33, alpha: 0, timeSec: 0.033, dayPhase01: 0.3, night01: 0 });
    layer.dispose();
    expect(rc.fx.children).toEqual([foreign]);
    expect(allMeshes(rc.life)).toBe(0);
  });

  it('the Echos walk as light on the night of the Abend ending, read from the chronicle after a reload', async () => {
    const lights = async (chronikDay: number, today: number): Promise<number> => {
      const rc = fakeContext('medium');
      const sim = rc.game.view;
      const st = sim.state as unknown as { story: { ending: string | null; echos: unknown[]; chronik: { day: number; key: string }[] } };
      st.story.ending = 'abend';
      st.story.echos = Array.from({ length: 8 }, (_, i) => ({ k: 'echo', id: `e${i}` }));
      st.story.chronik = [{ day: chronikDay, key: 'ende_abend' }];
      const clock = { tick: today * 2400 + 1800, day: today, phase: 'nacht', tickInDay: 1800 };
      (rc.game as { view: unknown }).view = new Proxy(sim, { get: (t, k) => (k === 'clock' ? clock : Reflect.get(t, k)) });
      const layer = createLifeLayer(rc);
      await layer.init();
      layer.rebuild();
      rc.uniforms.uNight.value = 1;
      for (let f = 0; f < 120; f++) layer.update({ dtMs: 50, alpha: 0, timeSec: f * 0.05, dayPhase01: 0.75, night01: 1 });
      const mesh = rc.life.children[0] as THREE.Mesh<THREE.InstancedBufferGeometry>;
      const iC = mesh.geometry.getAttribute('iC') as THREE.InstancedBufferAttribute;
      let n = 0;
      for (let i = 0; i < mesh.geometry.instanceCount; i++) if ((iC.getW(i) & 1) === 1) n++;
      layer.dispose();
      return n;
    };
    expect(await lights(4, 4)).toBeGreaterThan(0);        // the night of the choice (also after a reload)
    expect(await lights(4, 9)).toBe(0);                   // a later night: no second walk after loading the save
  });
});
