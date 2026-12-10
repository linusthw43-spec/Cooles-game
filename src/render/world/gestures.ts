// Gesture recogniser (ARCHITECTURE 14.3): a pure state machine fed with pointer samples. No DOM, no clock of its own.
//   one finger          drag (the consumer decides: pan, sweep or ghost handle), tap < 250 ms and < 10 px, long-press 450 ms
//   two fingers         pinch; twist is recognised separately and starts only after 15 degrees since touch-down
//   double-tap-and-drag one-handed zoom; a plain double-tap is reported as such
//   mouse               left drag = drag, right / middle drag = rotate

export const TAP_MS = 250;
export const TAP_SLOP = 10;
export const LONG_PRESS_MS = 450;
export const DOUBLE_TAP_MS = 300;
export const DOUBLE_TAP_SLOP = 40;
export const TWIST_DEAD_ZONE = (15 * Math.PI) / 180;
const ZOOM_DRAG_RATE = 0.009;             // per CSS pixel
const MOUSE_ROTATE_RATE = 0.006;          // radians per CSS pixel

export type GestureKind = 'pan' | 'zoom' | 'rotate';
export type GestureAction =
  | { k: 'dragStart'; x: number; y: number }
  | { k: 'drag'; x: number; y: number; px: number; py: number }
  | { k: 'dragEnd'; x: number; y: number; vx: number; vy: number }          // velocity in CSS px / s
  | { k: 'pinch'; factor: number; cx: number; cy: number; pcx: number; pcy: number }   // factor multiplies the camera distance; the midpoint moved from (pcx, pcy) to (cx, cy)
  | { k: 'twist'; angle: number; cx: number; cy: number }                   // radians since the last sample, positive = fingers turn clockwise on screen
  | { k: 'zoomDrag'; factor: number; x: number; y: number }                 // (x, y) = where the second tap went down
  | { k: 'tap'; x: number; y: number }
  | { k: 'doubleTap'; x: number; y: number }
  | { k: 'longPress'; x: number; y: number }
  | { k: 'gesture'; kind: GestureKind };                                    // one per kind that actually happened, when the last finger lifts

interface Ptr { id: number; x: number; y: number }
type Mode = 'idle' | 'one' | 'second' | 'two';

function wrap(a: number): number {
  if (a > Math.PI) return a - Math.PI * 2;
  if (a < -Math.PI) return a + Math.PI * 2;
  return a;
}

export class GestureRecognizer {
  rotationLock = false;
  private mode: Mode = 'idle';
  private readonly ptrs: Ptr[] = [];
  private startX = 0; private startY = 0; private startT = 0;
  private dragging = false; private canTap = false; private longFired = false;
  private mouseButton = -1;
  private lastTap: { x: number; y: number; t: number } | null = null;
  private zoomDragging = false;
  private pinchDist = 0; private pinchAngle = 0; private pinchCx = 0; private pinchCy = 0;
  private dist0 = 1; private cx0 = 0; private cy0 = 0;
  private twistTotal = 0; private rotating = false;
  private did = { pan: false, zoom: false, rotate: false };
  private readonly track: { x: number; y: number; t: number }[] = [];

  /** True while at least one pointer is down. */
  get active(): boolean { return this.ptrs.length > 0; }
  get pointerCount(): number { return this.ptrs.length; }
  /** True once the current two-finger gesture has left the twist dead zone. */
  get isRotating(): boolean { return this.rotating; }

  down(id: number, x: number, y: number, t: number, o?: { mouse?: boolean; button?: number }): GestureAction[] {
    const out: GestureAction[] = [];
    if (this.ptrs.some((p) => p.id === id)) return out;
    this.ptrs.push({ id, x, y });
    if (this.ptrs.length === 1) {
      this.did = { pan: false, zoom: false, rotate: false };
      this.startX = x; this.startY = y; this.startT = t;
      this.dragging = false; this.longFired = false; this.zoomDragging = false; this.canTap = true;
      this.mouseButton = o?.mouse ? (o.button ?? 0) : -1;
      this.track.length = 0;
      const lt = this.lastTap;
      if (!o?.mouse && lt && t - lt.t <= DOUBLE_TAP_MS && Math.hypot(x - lt.x, y - lt.y) <= DOUBLE_TAP_SLOP) this.mode = 'second';
      else this.mode = 'one';
      this.lastTap = null;
    } else if (this.ptrs.length === 2) {
      if (this.mode === 'one' && this.dragging) out.push({ k: 'dragEnd', x: this.ptrs[0]!.x, y: this.ptrs[0]!.y, vx: 0, vy: 0 });
      this.mode = 'two';
      this.dragging = false; this.canTap = false; this.zoomDragging = false;
      this.beginPinch();
    }
    return out;
  }

  move(id: number, x: number, y: number, t: number): GestureAction[] {
    const out: GestureAction[] = [];
    const p = this.ptrs.find((q) => q.id === id);
    if (!p) return out;
    const px = p.x, py = p.y;
    p.x = x; p.y = y;
    if (this.mode === 'one' && this.ptrs[0] === p) {
      if (!this.dragging) {
        if (Math.hypot(x - this.startX, y - this.startY) < TAP_SLOP) return out;
        this.dragging = true; this.canTap = false;
        if (this.mouseButton <= 0) out.push({ k: 'dragStart', x: this.startX, y: this.startY });
      }
      if (this.mouseButton > 0) {
        if (!this.rotationLock && x !== px) { out.push({ k: 'twist', angle: (x - px) * MOUSE_ROTATE_RATE, cx: this.startX, cy: this.startY }); this.did.rotate = true; }
      } else {
        this.sample(x, y, t);
        out.push({ k: 'drag', x, y, px, py });
        this.did.pan = true;
      }
    } else if (this.mode === 'second' && this.ptrs[0] === p) {
      if (!this.zoomDragging) {
        if (Math.hypot(x - this.startX, y - this.startY) < TAP_SLOP) return out;
        this.zoomDragging = true; this.canTap = false;
      }
      if (y !== py) { out.push({ k: 'zoomDrag', factor: Math.exp(-(y - py) * ZOOM_DRAG_RATE), x: this.startX, y: this.startY }); this.did.zoom = true; }
    } else if (this.mode === 'two' && (this.ptrs[0] === p || this.ptrs[1] === p)) {
      const a = this.ptrs[0]!, b = this.ptrs[1]!;
      const dist = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
      out.push({ k: 'pinch', factor: this.pinchDist / dist, cx, cy, pcx: this.pinchCx, pcy: this.pinchCy });
      if (Math.abs(Math.log(dist / this.dist0)) > 0.04) this.did.zoom = true;
      if (Math.hypot(cx - this.cx0, cy - this.cy0) > TAP_SLOP) this.did.pan = true;
      const da = wrap(angle - this.pinchAngle);
      this.twistTotal += da;
      if (!this.rotationLock) {
        if (this.rotating) out.push({ k: 'twist', angle: da, cx, cy });
        else if (Math.abs(this.twistTotal) >= TWIST_DEAD_ZONE) { this.rotating = true; this.did.rotate = true; }
      }
      this.pinchDist = dist; this.pinchAngle = angle; this.pinchCx = cx; this.pinchCy = cy;
    }
    return out;
  }

  up(id: number, x: number, y: number, t: number): GestureAction[] { return this.release(id, x, y, t, false); }
  cancel(id: number, t: number): GestureAction[] {
    const p = this.ptrs.find((q) => q.id === id);
    return p ? this.release(id, p.x, p.y, t, true) : [];
  }

  /** Call regularly (every frame or from a timer): fires the long-press. */
  poll(t: number): GestureAction[] {
    if (this.mode === 'one' && this.canTap && !this.longFired && this.mouseButton <= 0 && t - this.startT >= LONG_PRESS_MS) {
      this.longFired = true; this.canTap = false;
      return [{ k: 'longPress', x: this.startX, y: this.startY }];
    }
    return [];
  }

  reset(): void {
    this.ptrs.length = 0;
    this.mode = 'idle';
    this.dragging = false; this.zoomDragging = false; this.rotating = false; this.lastTap = null;
  }

  private beginPinch(): void {
    const a = this.ptrs[0]!, b = this.ptrs[1]!;
    this.pinchDist = this.dist0 = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
    this.pinchAngle = Math.atan2(b.y - a.y, b.x - a.x);
    this.pinchCx = this.cx0 = (a.x + b.x) / 2;
    this.pinchCy = this.cy0 = (a.y + b.y) / 2;
    this.twistTotal = 0;
    this.rotating = false;
  }

  private sample(x: number, y: number, t: number): void {
    this.track.push({ x, y, t });
    while (this.track.length > 2 && t - this.track[0]!.t > 120) this.track.shift();
  }

  private velocity(t: number): { vx: number; vy: number } {
    const n = this.track.length;
    if (n < 2) return { vx: 0, vy: 0 };
    const first = this.track[0]!, last = this.track[n - 1]!;
    const dt = (last.t - first.t) / 1000;
    if (dt <= 0.001 || t - last.t > 90) return { vx: 0, vy: 0 };      // the finger rested before lifting: no fling
    return { vx: (last.x - first.x) / dt, vy: (last.y - first.y) / dt };
  }

  private release(id: number, x: number, y: number, t: number, cancelled: boolean): GestureAction[] {
    const out: GestureAction[] = [];
    const i = this.ptrs.findIndex((q) => q.id === id);
    if (i < 0) return out;
    const wasTracked = i < 2;
    this.ptrs.splice(i, 1);
    if (this.mode === 'one' && this.ptrs.length === 0) {
      if (this.dragging && this.mouseButton <= 0) {
        const v = cancelled ? { vx: 0, vy: 0 } : this.velocity(t);
        out.push({ k: 'dragEnd', x, y, vx: v.vx, vy: v.vy });
      } else if (!cancelled && this.canTap && t - this.startT <= TAP_MS) {
        out.push({ k: 'tap', x: this.startX, y: this.startY });
        if (this.mouseButton < 0) this.lastTap = { x: this.startX, y: this.startY, t };
      }
    } else if (this.mode === 'second' && this.ptrs.length === 0) {
      if (!cancelled && !this.zoomDragging && this.canTap && t - this.startT <= TAP_MS) { out.push({ k: 'doubleTap', x: this.startX, y: this.startY }); this.did.zoom = true; }
    } else if (this.mode === 'two' && wasTracked) {
      this.rotating = false;
      if (this.ptrs.length >= 2) this.beginPinch();                 // a third finger takes over
      else if (this.ptrs.length === 1) {
        // the remaining finger keeps panning, but can no longer tap
        const r = this.ptrs[0]!;
        this.mode = 'one'; this.dragging = true; this.canTap = false; this.mouseButton = -1;
        this.startX = r.x; this.startY = r.y; this.startT = t; this.track.length = 0;
        out.push({ k: 'dragStart', x: r.x, y: r.y });
      }
    }
    if (this.ptrs.length === 0) {
      this.mode = 'idle';
      this.dragging = false; this.zoomDragging = false; this.rotating = false;
      if (this.did.pan) out.push({ k: 'gesture', kind: 'pan' });
      if (this.did.zoom) out.push({ k: 'gesture', kind: 'zoom' });
      if (this.did.rotate) out.push({ k: 'gesture', kind: 'rotate' });
      this.did = { pan: false, zoom: false, rotate: false };
    }
    return out;
  }
}
