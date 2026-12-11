// Camera, input, picking, placement and sweep (ARCHITECTURE 13.2, 14.3). Wires the pure pieces (CameraRig,
// GestureRecognizer, picker, snapCell) to the canvas and to the game.
import * as THREE from 'three';
import { MAP_H, MAP_W } from '../../core/constants';
import { clamp, footprintRect } from '../../core/grid';
import type { CameraState, GamePort, PickResult, PlacementSpec, RenderPort } from '../../core/ports';
import type { PlacementCheck } from '../../core/queries';
import type { MegaprojectId } from '../../core/ids';
import type { CellRect, Rot } from '../../core/types';
import { PALETTE } from '../shared';
import type { BuildingsLayer } from '../shared';
import { CameraRig, FOV_DEG, MAX_DISTANCE, MIN_DISTANCE, boundsOf, cameraPosition, compassTarget, pitchOf } from './camera';
import { footprintMask } from './cells';
import { GestureRecognizer } from './gestures';
import type { GestureAction, GestureKind } from './gestures';
import { snapCell } from './lod';
import type { GroundUniforms, OverlayBatch } from './parts';
import { cellsOnSegment, pickCell, pickPoint } from './picker';
import type { Ray } from './picker';

/** The ghost floats 1.5 cm above the finger: 0.59 in x 96 CSS px. */
export const LIFT_PX = 0.59 * 96;
export const HANDLE_RADIUS = 34;                    // CSS px: a 68 px handle (at least 64)
const HANDLE_SLOP = 10;
const SWEEP_FLUSH_MS = 100;
/** Attract view: a low eye, so that the fog sea, the horizon and the sky share the picture (a third of a portrait screen is sky). */
const attractPitch = (aspect: number): number => ((aspect < 1 ? 9 : 7) * Math.PI) / 180;

type PlaceCell = { x: number; y: number; rot: Rot; check: PlacementCheck };
interface Placing {
  spec: PlacementSpec; validate: (x: number, y: number, rot: Rot) => PlacementCheck;
  mode: 'fadenkreuz' | 'ziehen';
  rot: Rot; x: number; y: number; check: PlacementCheck; key: string;
  rawX: number; rawY: number; checkedAt: number;
  gx: number; gz: number;                           // ziehen: where the footprint centre hangs (world)
  lock: boolean;                                    // the cell was set explicitly (moveTo, tap): keep it until the camera has settled
  preview: { connected: boolean; newlyLit: number; radius: number } | null;
}
interface Sweep { onCells: (cells: number[]) => void; seen: Set<number>; pending: number[]; flushedAt: number; last: { x: number; z: number } | null }

export interface ControlsEnv {
  canvas: HTMLCanvasElement; camera: THREE.PerspectiveCamera; game: GamePort; test: boolean;
  buildings: BuildingsLayer; ground: GroundUniforms; overlay: OverlayBatch;
  camPos: THREE.Vector3;                            // shared uCamPos
  onUserInput(): void;                              // any touch: interrupts cinematics
}

export interface Controls {
  readonly rig: CameraRig;
  readonly cameraApi: RenderPort['camera'];
  readonly placementApi: RenderPort['placement'];
  readonly sweepApi: RenderPort['sweep'];
  onTap: RenderPort['onTap']; onLongPress: RenderPort['onLongPress']; onCameraGesture: RenderPort['onCameraGesture'];
  pick(clientX: number, clientY: number): PickResult | null;
  project(wx: number, wy: number, wz: number): { x: number; y: number; visible: boolean };
  select(target: PickResult | null): void;
  setRange(preview: { x: number; y: number; radius: number } | null): void;
  resize(cssW: number, cssH: number): void;
  /** Camera pose override for cinematics and the attract view (null = zoom-coupled pitch). */
  setPitch(pitch: number | null, instant: boolean): void;
  setAttract(on: boolean): void;
  refreshBounds(): void;
  focusStart(): void;
  reset(): void;                                    // ends placement, sweep and selection (sim replaced)
  update(dtSec: number, nowMs: number): void;       // camera + placement + decals; leaves the three camera up to date
  applyCamera(): void;
  readonly locked: { value: boolean };              // cinematic running: gestures do not move the camera
  readonly interacting: boolean;
  dispose(): void;
}

export function createControls(env: ControlsEnv): Controls {
  const { canvas, camera, game, buildings, ground, overlay } = env;
  const rig = new CameraRig();
  const rec = new GestureRecognizer();
  rec.rotationLock = game.settings.rotationLock;
  const insets = { top: 0, right: 0, bottom: 0, left: 0 };
  let rect = { left: 0, top: 0, width: 1, height: 1 };
  let pitchGoal: number | null = null;
  let pitchBlend = 0;                                // 0 = zoom-coupled, 1 = override
  let pitchValue = attractPitch(1);
  let attract = false;
  const locked = { value: false };
  let fly: { from: CameraState; to: CameraState; t: number; ms: number; done: () => void } | null = null;

  const tapFns = new Set<(hit: PickResult, x: number, y: number) => void>();
  const longFns = new Set<(hit: PickResult) => void>();
  const gestureFns = new Set<(kind: GestureKind) => void>();
  const placeFns = new Set<(c: PlaceCell) => void>();
  let placing: Placing | null = null;
  let sweep: Sweep | null = null;
  let dragKind: 'pan' | 'sweep' | 'handle' | null = null;
  let grab: { x: number; z: number } | null = null;
  let finger = { x: 0, y: 0 };
  const trail: { x: number; y: number; t: number }[] = [];
  let selection: { rect: CellRect; at: number } | null = null;
  let range: { x: number; y: number; radius: number } | null = null;
  let gridK = 0;
  let now = 0;
  let wheelAt = -1e9;
  const keys = new Set<string>();

  // ---- camera pose
  const pos = { x: 0, y: 0, z: 0 };
  function currentPitch(): number {
    const natural = pitchOf(rig.cur.distance);
    return pitchBlend <= 0 ? natural : natural + (pitchValue - natural) * (pitchBlend * pitchBlend * (3 - 2 * pitchBlend));
  }
  function applyCamera(): void {
    cameraPosition(rig.cur, pos, currentPitch());
    camera.position.set(pos.x, pos.y, pos.z);
    camera.lookAt(rig.cur.tx, 0, rig.cur.tz);
    camera.updateMatrixWorld();
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    env.camPos.copy(camera.position);
  }
  const v3 = new THREE.Vector3();
  const ray: Ray = { ox: 0, oy: 0, oz: 0, dx: 0, dy: 0, dz: 0 };
  function rayAt(clientX: number, clientY: number): Ray {
    v3.set(((clientX - rect.left) / rect.width) * 2 - 1, -(((clientY - rect.top) / rect.height) * 2 - 1), 0.5).unproject(camera);
    ray.ox = camera.position.x; ray.oy = camera.position.y; ray.oz = camera.position.z;
    ray.dx = v3.x - ray.ox; ray.dy = v3.y - ray.oy; ray.dz = v3.z - ray.oz;
    return ray;
  }
  const hit = { x: 0, z: 0 };
  /** Ground point under a screen point (reused object); null above the horizon or absurdly far away. */
  function groundAt(clientX: number, clientY: number): { x: number; z: number } | null {
    const r = rayAt(clientX, clientY);
    if (r.dy >= -1e-6) return null;
    const k = -r.oy / r.dy;
    hit.x = r.ox + r.dx * k; hit.z = r.oz + r.dz * k;
    if (Math.abs(hit.x - rig.cur.tx) > 600 || Math.abs(hit.z - rig.cur.tz) > 600) return null;
    return hit;
  }
  function project(wx: number, wy: number, wz: number): { x: number; y: number; visible: boolean } {
    v3.set(wx, wy, wz).applyMatrix4(camera.matrixWorldInverse);
    const behind = v3.z > -camera.near;
    v3.applyMatrix4(camera.projectionMatrix);
    return { x: rect.left + (v3.x * 0.5 + 0.5) * rect.width, y: rect.top + (-v3.y * 0.5 + 0.5) * rect.height, visible: !behind && Math.abs(v3.x) <= 1 && Math.abs(v3.y) <= 1 };
  }
  function freeCentre(yShare: number): { x: number; y: number } {
    const w = rect.width - insets.left - insets.right, h = rect.height - insets.top - insets.bottom;
    return { x: rect.left + insets.left + w / 2, y: rect.top + insets.top + h * yShare };
  }
  /** Moves the target so that the ground point (wx, wz) appears at the given screen point. Exact: a target shift shifts the whole view. */
  function targetFor(wx: number, wz: number, sx: number, sy: number): { tx: number; tz: number } | null {
    const g = groundAt(sx, sy);
    if (!g) return null;
    return { tx: rig.cur.tx + wx - g.x, tz: rig.cur.tz + wz - g.z };
  }
  function finishFly(): void {
    if (!fly) return;
    const done = fly.done;
    fly = null;
    done();
  }
  const instant = (): boolean => env.test || game.settings.reducedMotion;
  function flyTo(s: Partial<CameraState>, ms = 600): Promise<void> {
    finishFly();
    if (instant() || ms <= 0) { rig.set(s); applyCamera(); return Promise.resolve(); }
    rig.stop();
    return new Promise<void>((resolve) => { fly = { from: { ...rig.cur }, to: { ...rig.cur, ...s }, t: 0, ms, done: resolve }; });
  }
  /** Flies so that a ground point lands on a screen point once the flight (with its final distance and yaw) is over. */
  function flyToPoint(wx: number, wz: number, sx: number, sy: number, extra: Partial<CameraState>, ms: number): Promise<void> {
    const keep = { ...rig.cur };
    Object.assign(rig.cur, extra);
    rig.cur.distance = clamp(rig.cur.distance, MIN_DISTANCE, MAX_DISTANCE);
    applyCamera();
    const t = targetFor(wx, wz, sx, sy) ?? { tx: wx, tz: wz };
    Object.assign(rig.cur, keep);
    applyCamera();
    return flyTo({ ...extra, tx: t.tx, tz: t.tz }, ms);
  }

  // ---- picking
  function rectOf(target: PickResult): CellRect | null {
    const view = game.view;
    switch (target.k) {
      case 'building': {
        const b = view.derived.buildingIndex.get(target.id) ?? view.state.buildings.list.find((q) => q.id === target.id);
        const def = b ? view.content.buildings[b.type] : undefined;
        return b && def ? footprintRect(def.size, b.x, b.y, b.rot) : null;
      }
      case 'ruin': return view.derived.world.ruins.find((r) => r.id === target.ruin)?.rect ?? null;
      case 'landmark': return view.derived.world.ruins.find((r) => r.landmark === target.id)?.rect ?? null;
      case 'megaproject': return view.derived.world.sites.find((s) => s.ref === target.id && (s.kind === 'megaproject' || s.kind === 'wunder'))?.rect ?? null;
      case 'pickup': { const p = view.state.pickups.list.find((q) => q.id === target.id); return p ? { x: p.x, y: p.y, w: 1, h: 1 } : null; }
      case 'quelle': { const q = view.derived.world.quellen.find((s) => s.id === target.id); return q ? { x: q.x, y: q.y, w: 1, h: 1 } : null; }
      case 'cell': return { x: target.x, y: target.y, w: 1, h: 1 };
    }
  }
  function pick(clientX: number, clientY: number): PickResult | null {
    const view = game.view;
    const pickups = view.state.pickups.list;
    const pts: { x: number; y: number; visible: boolean }[] = [];
    for (const p of pickups) pts.push(project(p.x + 0.5, 0.5, p.y + 0.5));
    const pi = pickPoint(pts, clientX, clientY);
    if (pi >= 0) return { k: 'pickup', id: pickups[pi]!.id };
    const quellen = view.q.light.quellen();
    pts.length = 0;
    for (const q of quellen) { const s = project(q.x + 0.5, 0.5, q.y + 0.5); s.visible = s.visible && q.visible; pts.push(s); }
    const qi = pickPoint(pts, clientX, clientY);
    if (qi >= 0) return { k: 'quelle', id: quellen[qi]!.id };
    const c = pickCell(rayAt(clientX, clientY), buildings.topHeightAt);
    if (!c) return null;
    const { x, y } = c;
    // CONTRACT-GAP: megaproject and wonder sites are picked through derived.world.sites (no dedicated site index in the view)
    for (const s of view.derived.world.sites) {
      if ((s.kind !== 'megaproject' && s.kind !== 'wunder') || !s.ref) continue;
      if (x >= s.rect.x && y >= s.rect.y && x < s.rect.x + s.rect.w && y < s.rect.y + s.rect.h) return { k: 'megaproject', id: s.ref as MegaprojectId };
    }
    const b = view.q.city.buildingAt(x, y);
    if (b) return { k: 'building', id: b.id };
    const ruin = view.q.city.ruinAt(x, y);
    if (ruin) return ruin.landmark ? { k: 'landmark', id: ruin.landmark } : { k: 'ruin', ruin: ruin.id };
    return { k: 'cell', x, y };
  }

  // ---- placement
  const NO_CELL: PlaceCell = { x: 0, y: 0, rot: 0, check: { ok: false, reason: 'invalid', rect: { x: 0, y: 0, w: 0, h: 0 }, cells: [] } };
  function sizeOf(p: Placing): CellRect {
    const def = game.view.content.buildings[p.spec.building];
    return footprintRect(def?.size ?? [1, 1], 0, 0, p.rot);
  }
  function reticlePoint(): { x: number; y: number } { return freeCentre(1 / 3); }
  function setPlacementCell(p: Placing, rawX: number, rawY: number, force: boolean): void {
    if (!force && rawX === p.rawX && rawY === p.rawY && now - p.checkedAt < 250) return;
    p.rawX = rawX; p.rawY = rawY; p.checkedAt = now;
    const snapped = snapCell(rawX, rawY, (x, y) => p.validate(x, y, p.rot));
    const key = `${snapped.x},${snapped.y},${p.rot},${snapped.check.ok ? 1 : 0},${snapped.check.reason ?? ''}`;
    if (!force && key === p.key) return;
    p.x = snapped.x; p.y = snapped.y; p.check = snapped.check; p.key = key;
    buildings.ghost.set(p.x, p.y, p.rot, p.check.ok, p.check.cells);
    for (const fn of placeFns) fn({ x: p.x, y: p.y, rot: p.rot, check: p.check });
  }
  function updatePlacement(force: boolean): void {
    const p = placing;
    if (!p) return;
    const size = sizeOf(p);
    if (p.lock) {
      if (rig.moving || fly) { if (force) setPlacementCell(p, p.rawX, p.rawY, true); return; }
      p.lock = false;
    }
    if (p.mode === 'fadenkreuz') {
      const r = reticlePoint();
      const g = groundAt(r.x, r.y);
      if (!g) return;
      p.gx = g.x; p.gz = g.z;
    }
    setPlacementCell(p, Math.round(p.gx - size.w / 2), Math.round(p.gz - size.h / 2), force);
  }
  /** Puts the footprint's min corner on a cell: fadenkreuz moves the map under the reticle, ziehen moves the ghost. */
  function placeAt(p: Placing, x: number, y: number, animate: boolean): void {
    const size = sizeOf(p);
    const cx = x + size.w / 2, cz = y + size.h / 2;
    p.gx = cx; p.gz = cz;
    if (p.mode === 'fadenkreuz') {
      const r = reticlePoint();
      const t = targetFor(cx, cz, r.x, r.y);
      if (t) {
        if (animate && !instant()) { finishFly(); rig.goal.tx = t.tx; rig.goal.tz = t.tz; } else { rig.set(t); applyCamera(); }
      }
    } else {
      const s = project(cx, 0, cz);
      if (!s.visible) void flyTo({ tx: cx, tz: cz }, 300);
    }
    p.lock = true;
    setPlacementCell(p, x, y, true);
  }
  function handlePoint(p: Placing): { x: number; y: number } {
    if (dragKind === 'handle') return finger;
    const size = sizeOf(p);
    const s = project(p.x + size.w / 2, 0, p.y + size.h / 2);
    return { x: s.x, y: s.y + LIFT_PX };
  }

  // ---- sweep
  function flushSweep(): void {
    const s = sweep;
    if (!s || s.pending.length === 0) return;
    const cells = s.pending;
    s.pending = [];
    s.flushedAt = now;
    s.onCells(cells);
  }
  const segment: number[] = [];
  function sweepTo(x: number, y: number): void {
    const s = sweep;
    if (!s) return;
    const g = groundAt(x, y);
    if (!g) return;
    segment.length = 0;
    cellsOnSegment(s.last ? s.last.x : g.x, s.last ? s.last.z : g.z, g.x, g.z, segment);
    s.last = { x: g.x, z: g.z };
    for (const c of segment) if (!s.seen.has(c)) { s.seen.add(c); s.pending.push(c); }
    trail.push({ x, y, t: now });
    if (trail.length > 14) trail.shift();
    if (now - s.flushedAt >= SWEEP_FLUSH_MS) flushSweep();
  }

  /** The wipe tool: a tap clears the cell under the finger just like a swipe over it (GAME_DESIGN 8: antippen oder wischen). */
  function sweepTap(x: number, y: number): void {
    const s = sweep;
    const g = s ? groundAt(x, y) : null;
    if (!s || !g) return;
    const cx = Math.floor(g.x), cz = Math.floor(g.z);
    if (cx < 0 || cz < 0 || cx >= MAP_W || cz >= MAP_H) return;
    const c = cz * MAP_W + cx;
    if (!s.seen.has(c)) s.pending.push(c);
    flushSweep();
    s.seen.clear();
  }

  // ---- gestures -> camera
  function zoomAbout(factor: number, sx: number, sy: number): void {
    const before = groundAt(sx, sy);
    const bx = before ? before.x : 0, bz = before ? before.z : 0;
    rig.direct(rig.cur.distance * factor, rig.cur.yaw);
    applyCamera();
    const after = before ? groundAt(sx, sy) : null;
    if (after) { rig.nudge(bx - after.x, bz - after.z); applyCamera(); }
  }
  function emitGesture(kind: GestureKind): void { for (const fn of gestureFns) fn(kind); }
  function handle(actions: GestureAction[]): void {
    for (const a of actions) {
      switch (a.k) {
        case 'dragStart': {
          finger = { x: a.x, y: a.y };
          const p = placing;
          if (p && p.mode === 'ziehen') {
            const h = handlePoint(p);
            if (Math.hypot(a.x - h.x, a.y - h.y) <= HANDLE_RADIUS + HANDLE_SLOP) { dragKind = 'handle'; p.lock = false; break; }
          }
          if (sweep) { dragKind = 'sweep'; sweep.last = null; sweepTo(a.x, a.y); break; }
          dragKind = locked.value ? null : 'pan';
          const g = groundAt(a.x, a.y);
          grab = g ? { x: g.x, z: g.z } : null;
          if (placing) placing.lock = false;
          break;
        }
        case 'drag': {
          finger = { x: a.x, y: a.y };
          if (dragKind === 'handle' && placing) {
            const g = groundAt(a.x, a.y - LIFT_PX);
            if (g) { placing.gx = g.x; placing.gz = g.z; updatePlacement(false); }
          } else if (dragKind === 'sweep') sweepTo(a.x, a.y);
          else if (dragKind === 'pan' && grab) {
            const g = groundAt(a.x, a.y);
            if (g) { rig.nudge(grab.x - g.x, grab.z - g.z); applyCamera(); }
          }
          break;
        }
        case 'dragEnd': {
          if (dragKind === 'sweep') { flushSweep(); if (sweep) { sweep.seen.clear(); sweep.last = null; } }
          else if (dragKind === 'pan' && !instant() && (a.vx !== 0 || a.vy !== 0)) {
            const g0 = groundAt(a.x, a.y);
            const x0 = g0 ? g0.x : 0, z0 = g0 ? g0.z : 0;
            const g1 = g0 ? groundAt(a.x - a.vx * 0.02, a.y - a.vy * 0.02) : null;
            if (g1) rig.fling(clamp((g1.x - x0) / 0.02, -400, 400), clamp((g1.z - z0) / 0.02, -400, 400));
          }
          break;
        }
        case 'pinch': {
          if (locked.value) break;
          const before = groundAt(a.pcx, a.pcy);
          const bx = before ? before.x : 0, bz = before ? before.z : 0;
          rig.direct(rig.cur.distance * a.factor, rig.cur.yaw);
          applyCamera();
          const after = before ? groundAt(a.cx, a.cy) : null;
          if (after) { rig.nudge(bx - after.x, bz - after.z); applyCamera(); }
          if (placing) placing.lock = false;
          break;
        }
        case 'twist': {
          if (locked.value) break;
          const before = groundAt(a.cx, a.cy);
          const bx = before ? before.x : 0, bz = before ? before.z : 0;
          rig.direct(rig.cur.distance, rig.cur.yaw + a.angle);
          applyCamera();
          const after = before ? groundAt(a.cx, a.cy) : null;
          if (after) { rig.nudge(bx - after.x, bz - after.z); applyCamera(); }
          break;
        }
        case 'zoomDrag': if (!locked.value) zoomAbout(a.factor, a.x, a.y); break;
        case 'doubleTap': {
          if (locked.value) break;
          if (sweep) { sweepTap(a.x, a.y); break; }                  // quick taps on neighbouring rubble clear, they do not zoom
          const g = groundAt(a.x, a.y);
          if (g) void flyToPoint(g.x, g.z, a.x, a.y, { distance: Math.max(MIN_DISTANCE, rig.cur.distance * 0.6) }, 240);
          break;
        }
        case 'tap': {
          if (locked.value) break;
          const p = placing;
          if (p) {
            const g = groundAt(a.x, a.y);
            if (g) { const size = sizeOf(p); placeAt(p, Math.round(g.x - size.w / 2), Math.round(g.z - size.h / 2), true); }
          } else if (sweep) sweepTap(a.x, a.y);
          else {
            const h = pick(a.x, a.y);
            if (h) for (const fn of tapFns) fn(h, a.x, a.y);
          }
          break;
        }
        case 'longPress': {
          if (locked.value || placing || sweep) break;
          const h = pick(a.x, a.y);
          if (h) for (const fn of longFns) fn(h);
          break;
        }
        case 'gesture': {
          if (a.kind === 'pan' && dragKind !== 'pan' && dragKind !== null) break;   // a sweep or a handle drag is not a camera gesture
          if (!locked.value) emitGesture(a.kind);
          break;
        }
      }
    }
    if (!rec.active) dragKind = null;
  }

  // ---- DOM events
  const readRect = (): void => {
    const r = canvas.getBoundingClientRect();
    rect = { left: r.left, top: r.top, width: Math.max(1, r.width), height: Math.max(1, r.height) };
  };
  // the time the input happened, not the time the handler ran: a busy main thread must not turn a tap into a long-press
  // CONTRACT-GAP: gesture timing uses event.timeStamp, not arrival time, so taps survive main-thread jank
  const stamp = (ev: Event): number => (ev.timeStamp > 0 ? ev.timeStamp : performance.now());
  function onDown(ev: PointerEvent): void {
    try { canvas.setPointerCapture(ev.pointerId); } catch { /* synthetic pointers cannot be captured */ }
    readRect();
    finishFly();
    rig.stop();
    env.onUserInput();
    if (ev.pointerType === 'mouse' && ev.button !== 0) ev.preventDefault();
    handle(rec.down(ev.pointerId, ev.clientX, ev.clientY, stamp(ev), { mouse: ev.pointerType === 'mouse', button: ev.button }));
  }
  function onMove(ev: PointerEvent): void { if (rec.active) handle(rec.move(ev.pointerId, ev.clientX, ev.clientY, stamp(ev))); }
  function onUp(ev: PointerEvent): void { handle(rec.up(ev.pointerId, ev.clientX, ev.clientY, stamp(ev))); }
  function onCancel(ev: PointerEvent): void { handle(rec.cancel(ev.pointerId, stamp(ev))); }
  function onWheel(ev: WheelEvent): void {
    ev.preventDefault();
    if (locked.value) return;
    readRect();
    finishFly();
    zoomAbout(Math.exp(clamp(ev.deltaY, -240, 240) * 0.0012), ev.clientX, ev.clientY);
    if (placing) placing.lock = false;
    if (performance.now() - wheelAt > 250) emitGesture('zoom');
    wheelAt = performance.now();
  }
  const noMenu = (ev: Event): void => ev.preventDefault();
  const KEYS = new Set(['w', 'a', 's', 'd', 'q', 'e', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright']);
  function typing(ev: KeyboardEvent): boolean {
    const t = ev.target as HTMLElement | null;
    return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
  }
  function onKeyDown(ev: KeyboardEvent): void {
    const k = ev.key.toLowerCase();
    if (!KEYS.has(k) || ev.ctrlKey || ev.metaKey || ev.altKey || typing(ev)) return;
    keys.add(k);
  }
  function onKeyUp(ev: KeyboardEvent): void {
    const k = ev.key.toLowerCase();
    if (!keys.delete(k)) return;
    emitGesture(k === 'q' || k === 'e' ? 'rotate' : 'pan');
  }
  const onBlur = (): void => { keys.clear(); };
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onCancel);
  canvas.addEventListener('wheel', onWheel, { passive: false });
  canvas.addEventListener('contextmenu', noMenu);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  // the long-press must fire even while no frame is drawn
  const pollTimer = setInterval(() => { if (rec.active) handle(rec.poll(performance.now())); }, 60);

  function refreshBounds(): void {
    const view = game.view;
    const rects: CellRect[] = [];
    if (game.mode === 'game') for (const d of Object.values(view.content.districts)) if (view.state.districts[d.id]?.state === 'open') rects.push(d.rect);
    rig.bounds = boundsOf(rects);
  }
  function beaconCentre(): { x: number; z: number } {
    const view = game.view;
    const b = view.state.buildings.list.find((q) => q.type === 'leuchtfeuer');
    const def = b ? view.content.buildings[b.type] : undefined;
    if (b && def) { const r = footprintRect(def.size, b.x, b.y, b.rot); return { x: r.x + r.w / 2, z: r.y + r.h / 2 }; }
    return { x: MAP_W / 2, z: MAP_H / 2 };
  }

  const api: Controls = {
    rig, locked,
    get interacting() { return rec.active; },
    cameraApi: {
      get: () => ({ ...rig.cur }),
      set(s) { finishFly(); rig.set(s); applyCamera(); },
      flyTo,
      focusCell(x, y, distance) {
        const c = freeCentre(0.5);
        return flyToPoint(x + 0.5, y + 0.5, c.x, c.y, distance !== undefined ? { distance } : {}, 600);
      },
      compass: (to) => flyTo({ yaw: compassTarget(rig.cur.yaw, to) }, 380),
      setInsets(px) { Object.assign(insets, px); },
    },
    placementApi: {
      begin(spec, validate) {
        if (placing) buildings.ghost.end();
        readRect();
        applyCamera();
        const p: Placing = {
          spec, validate, mode: game.settings.placementMode, rot: spec.rot, x: 0, y: 0, check: NO_CELL.check, key: '',
          rawX: NaN, rawY: NaN, checkedAt: -1e9, gx: rig.cur.tx, gz: rig.cur.tz, lock: false, preview: null,
        };
        placing = p;
        buildings.ghost.begin({ building: spec.building, level: spec.level });
        if (spec.at) placeAt(p, spec.at.x, spec.at.y, false);
        else {
          const r = reticlePoint();
          const g = groundAt(r.x, r.y);
          if (g) { p.gx = g.x; p.gz = g.z; }
          updatePlacement(true);
        }
      },
      cell: () => (placing ? { x: placing.x, y: placing.y, rot: placing.rot, check: placing.check } : NO_CELL),
      rotate() {
        const p = placing;
        if (!p) return;
        p.rot = ((p.rot + 1) % 4) as Rot;
        const size = sizeOf(p);
        setPlacementCell(p, Math.round(p.gx - size.w / 2), Math.round(p.gz - size.h / 2), true);
      },
      moveTo(x, y) { if (placing) placeAt(placing, x, y, true); },
      onChange(fn) { placeFns.add(fn); return () => { placeFns.delete(fn); }; },
      setLightPreview(light) { if (placing) placing.preview = light; },
      end() {
        if (!placing) return;
        placing = null;
        if (dragKind === 'handle') dragKind = null;
        buildings.ghost.end();
      },
    },
    sweepApi: {
      begin(onCells) { sweep = { onCells, seen: new Set(), pending: [], flushedAt: now, last: null }; },
      end() { flushSweep(); sweep = null; trail.length = 0; if (dragKind === 'sweep') dragKind = null; },
    },
    onTap(fn) { tapFns.add(fn); return () => { tapFns.delete(fn); }; },
    onLongPress(fn) { longFns.add(fn); return () => { longFns.delete(fn); }; },
    onCameraGesture(fn) { gestureFns.add(fn); return () => { gestureFns.delete(fn); }; },
    pick(x, y) { readRect(); return pick(x, y); },
    project,
    select(target) {
      const r = target ? rectOf(target) : null;
      selection = r ? { rect: r, at: now } : null;
      buildings.setSelection(target);
    },
    setRange(preview) { range = preview; },
    resize(cssW, cssH) {
      const aspect = cssW / Math.max(1, cssH);
      camera.aspect = aspect;
      // 30 degrees across the shorter side of the screen; a portrait phone would otherwise see a 13 degree sliver
      // CONTRACT-GAP: 30 degree FOV is applied across the shorter side (up to 50 degrees vertical in portrait)
      camera.fov = aspect >= 1 ? FOV_DEG : Math.min(50, (2 * Math.atan(Math.tan((FOV_DEG * Math.PI) / 360) / aspect) * 180) / Math.PI);
      camera.updateProjectionMatrix();
      readRect();
      if (rect.width <= 1) rect = { left: 0, top: 0, width: cssW, height: cssH };
    },
    setPitch(pitch, jump) {
      pitchGoal = pitch;
      if (pitch !== null) pitchValue = pitch;
      if (jump) pitchBlend = pitch === null ? 0 : 1;
    },
    setAttract(on) { attract = on; },
    refreshBounds,
    focusStart() {
      finishFly();
      refreshBounds();
      const c = beaconCentre();
      if (game.mode === 'attract') { rig.set({ tx: c.x, tz: c.z + 3, distance: 40, yaw: 0.6 }); api.setPitch(attractPitch(camera.aspect), true); }
      else { rig.set({ tx: c.x, tz: c.z, distance: 34, yaw: 0 }); api.setPitch(null, true); }
      applyCamera();
    },
    reset() {
      if (placing) { placing = null; buildings.ghost.end(); }
      sweep = null; trail.length = 0; selection = null; range = null; dragKind = null;
      rec.reset();
      buildings.setSelection(null);
    },
    update(dtSec, nowMs) {
      now = nowMs;
      rec.rotationLock = game.settings.rotationLock;
      if (placing && placing.mode !== game.settings.placementMode) { placing.mode = game.settings.placementMode; placing.lock = false; }
      if (attract && pitchGoal !== null && !locked.value) pitchValue = attractPitch(camera.aspect);
      // pitch override blend
      const goal = pitchGoal === null ? 0 : 1;
      if (pitchBlend !== goal) pitchBlend = env.test ? goal : clamp(pitchBlend + Math.sign(goal - pitchBlend) * dtSec * 0.8, 0, 1);
      if (fly) {
        fly.t = Math.min(1, fly.t + (dtSec * 1000) / fly.ms);
        const e = fly.t * fly.t * (3 - 2 * fly.t);
        const f = fly.from, t = fly.to;
        rig.set({ tx: f.tx + (t.tx - f.tx) * e, tz: f.tz + (t.tz - f.tz) * e, distance: f.distance + (t.distance - f.distance) * e, yaw: f.yaw + (t.yaw - f.yaw) * e });
        if (fly.t >= 1) finishFly();
      } else if (!locked.value) {
        if (keys.size > 0) {
          const f = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0);
          const r = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
          const speed = rig.cur.distance * 0.9 * dtSec;
          const sy = Math.sin(rig.cur.yaw), cy = Math.cos(rig.cur.yaw);
          rig.goal.tx += (-sy * f + cy * r) * speed;
          rig.goal.tz += (-cy * f - sy * r) * speed;
          rig.goal.yaw += ((keys.has('e') ? 1 : 0) - (keys.has('q') ? 1 : 0)) * 1.6 * dtSec;
        }
        if (attract && !env.test && !rec.active && !game.settings.reducedMotion) { rig.goal.yaw += dtSec * 0.018; rig.cur.yaw += dtSec * 0.018; }
        // ziehen: holding the handle at the edge of the screen pans the map along
        if (dragKind === 'handle' && placing && rec.pointerCount === 1) {          // not while a second finger pinches
          const m = 44;
          const ex = finger.x < rect.left + m ? -1 : finger.x > rect.left + rect.width - m ? 1 : 0;
          const ey = finger.y - LIFT_PX < rect.top + m ? -1 : finger.y > rect.top + rect.height - m ? 1 : 0;
          if (ex !== 0 || ey !== 0) {
            const speed = rig.cur.distance * 0.5 * dtSec;
            const sy = Math.sin(rig.cur.yaw), cy = Math.cos(rig.cur.yaw);
            rig.nudge((cy * ex + sy * ey) * speed, (-sy * ex + cy * ey) * speed);
            applyCamera();
            const g = groundAt(finger.x, finger.y - LIFT_PX);
            if (g) { placing.gx = g.x; placing.gz = g.z; }
          }
        }
        if (env.test) rig.set(rig.goal); else rig.step(dtSec);
      }
      applyCamera();
      updatePlacement(false);
      if (sweep && sweep.pending.length > 0 && now - sweep.flushedAt >= SWEEP_FLUSH_MS) flushSweep();

      // ---- decals
      const p = placing;
      const wantGrid = p || sweep ? 1 : 0;
      gridK = env.test ? wantGrid : clamp(gridK + Math.sign(wantGrid - gridK) * dtSec * 5, 0, 1);
      ground.uGrid.value.set(gridK, p && p.mode === 'fadenkreuz' ? 1 : 0);
      if (p) {
        const r = p.check.rect.w > 0 ? p.check.rect : { ...sizeOf(p), x: p.x, y: p.y };
        ground.uFootRect.value.set(p.x, p.y, r.w, r.h);
        ground.uFoot.value.set(1, p.check.ok ? 1 : 0, footprintMask({ x: p.x, y: p.y, w: r.w, h: r.h }, p.check.cells));
        if (p.preview && p.preview.radius > 0) ground.uRingA.value.set(p.x + r.w / 2, p.y + r.h / 2, p.preview.radius, p.preview.connected ? 1 : 2);
        else ground.uRingA.value.set(0, 0, 0, 0);
      } else {
        ground.uFoot.value.set(0, 0, 0);
        ground.uRingA.value.set(0, 0, 0, 0);
        if (sweep) { const c = rig.cur; ground.uFootRect.value.set(c.tx, c.tz, 0, 0); }
      }
      if (range) ground.uRingB.value.set(range.x + 0.5, range.y + 0.5, range.radius, 1); else ground.uRingB.value.set(0, 0, 0, 0);
      if (selection) {
        const r = selection.rect;
        ground.uSelRect.value.set(r.x, r.y, r.w, r.h);
        ground.uSel.value = Math.max(0.001, (now - selection.at) / 1000);
      } else ground.uSel.value = 0;

      // ---- screen-space overlay: drag handle with its tether, sweep trail
      overlay.begin(rect.width, rect.height);
      if (p && p.mode === 'ziehen') {
        const h = handlePoint(p);
        const size = sizeOf(p);
        const s = project(p.x + size.w / 2, 0, p.y + size.h / 2);
        const active = dragKind === 'handle';
        const col = p.check.ok ? PALETTE.cyan400 : PALETTE.danger;
        overlay.line(s.x - rect.left, s.y - rect.top, h.x - rect.left, h.y - rect.top - HANDLE_RADIUS * 0.86, 1.6, col, 0.7, 9);
        overlay.handle(h.x - rect.left, h.y - rect.top, HANDLE_RADIUS, active ? PALETTE.paper : col, active ? 0.95 : 0.85, active);
      }
      while (trail.length > 0 && now - trail[0]!.t > 380) trail.shift();
      for (let i = 0; i < trail.length; i++) {
        const t = trail[i]!;
        const k = 1 - (now - t.t) / 380;
        overlay.dot(t.x - rect.left, t.y - rect.top, 5 + 13 * k, PALETTE.amber300, 0.55 * k);
      }
      overlay.end();
    },
    applyCamera,
    dispose() {
      clearInterval(pollTimer);
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', onUp);
      canvas.removeEventListener('pointercancel', onCancel);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', noMenu);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      finishFly();
    },
  };
  return api;
}
