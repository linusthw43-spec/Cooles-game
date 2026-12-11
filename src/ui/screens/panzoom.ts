// Pan/zoom surface with a focusable view: the expedition map and the research tree open centred on what matters
// (the kit's PanZoomSurface cannot be positioned from outside; see docs/contract-gaps/ui-screens.md).
// One finger pans, two fingers pinch, the wheel zooms; transform only. `--inv` on the content is 1/scale for counter-scaled markers.
import { Scope, h } from '../kit';

export interface PanZoom {
  el: HTMLElement;
  /** Centres the view on a content point; `k` defaults to the current scale. */
  focus(x: number, y: number, k?: number, animate?: boolean): void;
  /** Fits the whole content (or a content rectangle) into the view. */
  fit(rect?: { x: number; y: number; w: number; h: number }, maxK?: number): void;
  scale(): number;
  /** True while (and just after) the finger moved: a tap at the end of a drag is not a tap. */
  dragged(): boolean;
}

// CONTRACT-GAP: kit PanZoomSurface cannot be centred on a point or read back, so screens keep their own pan/zoom surface.
export function panZoom(s: Scope, content: HTMLElement, o: { width: number; height: number; minScale: number; maxScale: number; cls?: string }): PanZoom {
  const el = h('div.scr-pz', { class: o.cls ?? '' }, content);
  content.classList.add('scr-pz__content');
  content.style.width = o.width + 'px';
  content.style.height = o.height + 'px';
  const view = { x: 0, y: 0, k: 1 };
  const pts = new Map<number, { x: number; y: number }>();
  let pinch = 0;
  let moved = 0;
  let lastMove = 0;
  const size = (): { w: number; h: number } => ({ w: el.clientWidth || 360, h: el.clientHeight || 360 });
  const apply = (): void => {
    view.k = Math.max(o.minScale, Math.min(o.maxScale, view.k));
    const { w, h: hh } = size();
    // content larger than the view keeps its edges inside a small margin; smaller content is centred
    const clamp = (pos: number, view_: number, size_: number): number => {
      const m = 24;
      if (size_ + 2 * m <= view_) return (view_ - size_) / 2;
      return Math.min(m, Math.max(view_ - size_ - m, pos));
    };
    view.x = clamp(view.x, w, o.width * view.k);
    view.y = clamp(view.y, hh, o.height * view.k);
    content.style.transform = `translate(${view.x.toFixed(1)}px, ${view.y.toFixed(1)}px) scale(${view.k.toFixed(4)})`;
    content.style.setProperty('--inv', (1 / view.k).toFixed(4));
  };
  const zoomAt = (cx: number, cy: number, factor: number): void => {
    const r = el.getBoundingClientRect();
    const px = cx - r.left;
    const py = cy - r.top;
    const k = Math.max(o.minScale, Math.min(o.maxScale, view.k * factor));
    view.x = px - ((px - view.x) / view.k) * k;
    view.y = py - ((py - view.y) / view.k) * k;
    view.k = k;
    apply();
  };
  s.listen(el, 'pointerdown', (e) => {
    const ev = e as PointerEvent;
    pts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    pinch = 0;
    moved = 0;
    content.classList.remove('is-gliding');
  });
  s.listen(el, 'pointermove', (e) => {
    const ev = e as PointerEvent;
    const p = pts.get(ev.pointerId);
    if (!p) return;
    const dx = ev.clientX - p.x;
    const dy = ev.clientY - p.y;
    if (pts.size === 1) {
      moved += Math.abs(dx) + Math.abs(dy);
      if (moved > 8) { view.x += dx; view.y += dy; apply(); lastMove = Date.now(); }
    }
    p.x = ev.clientX;
    p.y = ev.clientY;
    if (pts.size === 2) {
      const [a, b] = [...pts.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch > 0 && d > 0) zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, d / pinch);
      pinch = d;
      moved = 99;
      lastMove = Date.now();
    }
  });
  const up = (e: Event): void => { pts.delete((e as PointerEvent).pointerId); pinch = 0; };
  s.listen(el, 'pointerup', up);
  s.listen(el, 'pointercancel', up);
  s.listen(el, 'wheel', (e) => { const ev = e as WheelEvent; ev.preventDefault(); zoomAt(ev.clientX, ev.clientY, Math.exp(-ev.deltaY * 0.0015)); }, { passive: false });
  // a tap after a drag must not select what is under the finger
  s.listen(el, 'click', (e) => { if (Date.now() - lastMove < 250 && moved > 8) { e.stopPropagation(); e.preventDefault(); } }, { capture: true });
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => apply()) : null;
  ro?.observe(el);
  s.add(() => ro?.disconnect());

  const pz: PanZoom = {
    el,
    focus(x, y, k, animate) {
      if (k !== undefined) view.k = Math.max(o.minScale, Math.min(o.maxScale, k));
      const { w, h: hh } = size();
      view.x = w / 2 - x * view.k;
      view.y = hh / 2 - y * view.k;
      content.classList.toggle('is-gliding', !!animate);
      apply();
    },
    fit(rect, maxK = o.maxScale) {
      const r = rect ?? { x: 0, y: 0, w: o.width, h: o.height };
      const { w, h: hh } = size();
      const k = Math.min(maxK, Math.max(o.minScale, Math.min(w / r.w, hh / r.h)));
      pz.focus(r.x + r.w / 2, r.y + r.h / 2, k);
    },
    scale: () => view.k,
    dragged: () => Date.now() - lastMove < 250 && moved > 8,
  };
  apply();
  return pz;
}
