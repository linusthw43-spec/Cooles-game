// Input wiring of the controls (ARCHITECTURE 13.2, 14.3) against a fake canvas: the wipe tool and the drag handle.
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { MAP_W } from '../../src/core/constants';
import { createControls } from '../../src/render/world/controls';
import type { Controls } from '../../src/render/world/controls';
import type { GroundUniforms, OverlayBatch } from '../../src/render/world/parts';
import type { BuildingsLayer } from '../../src/render/shared';
import type { GamePort } from '../../src/core/ports';

type Listener = (ev: unknown) => void;

beforeAll(() => {
  const g = globalThis as unknown as { window?: unknown };
  if (!g.window) g.window = { addEventListener() {}, removeEventListener() {}, devicePixelRatio: 1 };
});

function fakeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; fire(type: string, ev: Record<string, unknown>): void } {
  const listeners = new Map<string, Listener[]>();
  const canvas = {
    style: {} as Record<string, string>,
    addEventListener(type: string, fn: Listener) { listeners.set(type, [...(listeners.get(type) ?? []), fn]); },
    removeEventListener(type: string, fn: Listener) { listeners.set(type, (listeners.get(type) ?? []).filter((f) => f !== fn)); },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: w, height: h }),
    setPointerCapture() {},
  } as unknown as HTMLCanvasElement;
  return { canvas, fire(type, ev) { for (const fn of listeners.get(type) ?? []) fn({ preventDefault() {}, pointerType: 'touch', button: 0, ...ev }); } };
}

function vecUniforms(): GroundUniforms {
  const v4 = () => ({ value: new THREE.Vector4() });
  return {
    uAuxTex: { value: new THREE.Texture() }, uSoftTex: { value: new THREE.Texture() }, uDetail: { value: new THREE.Texture() },
    uTerrainColor: { value: [] }, uDistrictTint: { value: [] }, uDistrictElev: { value: [] },
    uRingA: v4(), uRingB: v4(), uSelRect: v4(), uSel: { value: 0 }, uFootRect: v4(), uFoot: { value: new THREE.Vector3() },
    uGrid: { value: new THREE.Vector2() }, uOverlay: { value: 0 }, uShadowTaps: { value: 0 }, uSpark: v4(), uWave: v4(),
  };
}

const overlay: OverlayBatch = { mesh: new THREE.Mesh(), begin() {}, dot() {}, handle() {}, line() {}, end() {}, dispose() {} };
const buildings = {
  topHeightAt: () => 0, setSelection() {}, ghost: { begin() {}, set() {}, end() {} },
} as unknown as BuildingsLayer;
const game = {
  mode: 'game',
  settings: { rotationLock: false, reducedMotion: false, placementMode: 'fadenkreuz' },
  view: { content: { districts: {}, buildings: {} }, state: { districts: {}, buildings: { list: [] } } },
} as unknown as GamePort;

let controls: Controls | null = null;
afterEach(() => { controls?.dispose(); controls = null; });

function setup(): { c: Controls; fire(type: string, ev: Record<string, unknown>): void } {
  const { canvas, fire } = fakeCanvas(360, 640);
  const camera = new THREE.PerspectiveCamera(30, 360 / 640, 0.5, 1200);
  const c = createControls({ canvas, camera, game, test: true, buildings, ground: vecUniforms(), overlay, camPos: new THREE.Vector3(), onUserInput() {} });
  controls = c;
  c.resize(360, 640);
  c.rig.set({ tx: 64, tz: 64, distance: 30, yaw: 0 });
  c.applyCamera();
  return { c, fire };
}

describe('wipe tool', () => {
  it('a tap clears the cell under the finger, like a swipe over it (antippen oder wischen)', () => {
    const { c, fire } = setup();
    const batches: number[][] = [];
    c.sweepApi.begin((cells) => batches.push(cells));
    fire('pointerdown', { pointerId: 1, clientX: 180, clientY: 320, timeStamp: 1000 });
    fire('pointerup', { pointerId: 1, clientX: 180, clientY: 320, timeStamp: 1080 });
    expect(batches).toHaveLength(1);
    expect(batches[0]).toHaveLength(1);
    const cell = batches[0]![0]!;
    // the screen centre looks at the camera target
    expect(Math.abs((cell % MAP_W) - 64)).toBeLessThanOrEqual(1);
    expect(Math.abs(Math.floor(cell / MAP_W) - 64)).toBeLessThanOrEqual(1);
    // the same cell can be tapped again (a second tap is a new stroke)
    fire('pointerdown', { pointerId: 2, clientX: 180, clientY: 320, timeStamp: 2000 });
    fire('pointerup', { pointerId: 2, clientX: 180, clientY: 320, timeStamp: 2060 });
    expect(batches).toHaveLength(2);
  });

  it('a tap without the wipe tool reports a pick instead of clearing', () => {
    const { c, fire } = setup();
    const taps: unknown[] = [];
    c.onTap((hit) => taps.push(hit));
    const view = game.view as unknown as Record<string, unknown>;
    view.q = { light: { quellen: () => [] }, city: { buildingAt: () => null, ruinAt: () => null } };
    (view.state as Record<string, unknown>).pickups = { list: [] };
    view.derived = { world: { sites: [] } };
    fire('pointerdown', { pointerId: 1, clientX: 180, clientY: 320, timeStamp: 1000 });
    fire('pointerup', { pointerId: 1, clientX: 180, clientY: 320, timeStamp: 1080 });
    expect(taps).toHaveLength(1);
    expect(taps[0]).toMatchObject({ k: 'cell' });
  });
});

describe('wipe tool, quick taps', () => {
  it('two quick taps on neighbouring cells clear both instead of zooming', () => {
    const { c, fire } = setup();
    const batches: number[][] = [];
    c.sweepApi.begin((cells) => batches.push(cells));
    const before = c.rig.cur.distance;
    fire('pointerdown', { pointerId: 1, clientX: 180, clientY: 320, timeStamp: 1000 });
    fire('pointerup', { pointerId: 1, clientX: 180, clientY: 320, timeStamp: 1060 });
    fire('pointerdown', { pointerId: 2, clientX: 180, clientY: 284, timeStamp: 1150 });
    fire('pointerup', { pointerId: 2, clientX: 180, clientY: 284, timeStamp: 1210 });
    expect(batches).toHaveLength(2);
    expect(batches[1]![0]).not.toBe(batches[0]![0]);
    expect(c.rig.cur.distance).toBe(before);
  });
});
