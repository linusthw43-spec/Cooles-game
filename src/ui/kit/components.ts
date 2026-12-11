// Kit components (ARCHITECTURE 15.1). Every function returns an HTMLElement; dynamic values are functions bound through the scope.
// Exported names and signatures are frozen; ui-hud-build owns the internals.
import { RESOURCES } from '../../core/ids';
import type { ResourceId, UiAnchorId } from '../../core/ids';
import { fmtNum, t } from '../../core/strings';
import type { Bundle } from '../../core/types';
import type { SpeakerId } from '../../core/content';
import { Scope, h, onTap } from './dom';
import { BASE_ICONS } from './icons';

const registry: Record<string, string> = { ...BASE_ICONS };
const SVG_NS = 'http://www.w3.org/2000/svg';

export function registerIcons(icons: Record<string, string>): void {
  Object.assign(registry, icons);
}

export function Icon(id: string, size = 24): HTMLElement {
  const el = h('span.k-icon', { 'data-icon': id, 'aria-hidden': 'true' });
  el.style.width = size + 'px';
  el.style.height = size + 'px';
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.innerHTML = registry[id] ?? '<circle cx="12" cy="12" r="7"/>';
  el.appendChild(svg);
  return el;
}

export function ResIcon(id: ResourceId): HTMLElement {
  return Icon('res.' + id, 18);
}

export function Button(s: Scope, o: { label?: string | (() => string); icon?: string; kind?: 'primary' | 'ghost' | 'danger'; disabled?: () => boolean; anchor?: UiAnchorId; onTap: () => void }): HTMLButtonElement {
  const label = h('span.k-btn__label');
  const el = h('button.k-btn', { type: 'button', class: o.kind ? 'k-btn--' + o.kind : '', 'data-anchor': o.anchor }, o.icon ? Icon(o.icon, 20) : null, o.label !== undefined ? label : null);
  if (typeof o.label === 'function') s.bind(o.label, (v) => { label.textContent = v; });
  else if (o.label !== undefined) label.textContent = o.label;
  if (o.disabled) s.bind(o.disabled, (v) => { el.disabled = v; });
  onTap(el, () => o.onTap(), { sfx: o.kind === 'primary' ? 'ui.confirm' : 'ui.tap' });
  return el;
}

let affordable: (id: ResourceId, amount: number) => boolean = () => true;
/** The UI root tells CostRow how to check the stock (reads GamePort.view). */
export function setAffordCheck(fn: (id: ResourceId, amount: number) => boolean): void {
  affordable = fn;
}

export function CostRow(s: Scope, bundle: () => Bundle, opts?: { showMissing?: boolean }): HTMLElement {
  const el = h('span.k-cost');
  const signature = (): string => {
    const b = bundle();
    return RESOURCES.map((id) => (b[id] ? `${id}:${b[id]}:${opts?.showMissing === false || affordable(id, b[id]!) ? 1 : 0}` : '')).join('|');
  };
  s.bind(signature, () => {
    const b = bundle();
    el.replaceChildren();
    for (const id of RESOURCES) {
      const n = b[id];
      if (!n) continue;
      const missing = opts?.showMissing !== false && !affordable(id, n);
      el.appendChild(h('span.k-cost__item', { class: missing ? 'is-missing' : '', title: t('res.' + id + '.name') }, ResIcon(id), fmtNum(n)));
    }
  });
  return el;
}

export function Chip(s: Scope, o: { icon?: string; text: () => string; tone?: () => 'normal' | 'good' | 'warn' | 'bad'; onTap?: () => void }): HTMLElement {
  const text = h('span.k-chip__text');
  const el = h(o.onTap ? 'button.k-chip' : 'span.k-chip', o.onTap ? { type: 'button' } : null, o.icon ? Icon(o.icon, 18) : null, text);
  s.bind(o.text, (v) => { text.textContent = v; });
  if (o.tone) s.bind(o.tone, (v) => { el.dataset.tone = v; });
  if (o.onTap) { const fn = o.onTap; onTap(el, () => fn()); }
  return el;
}

export function Meter(s: Scope, o: { value: () => number; max?: () => number; tone?: () => 'amber' | 'cyan' | 'violet' | 'danger' }): HTMLElement {
  const fill = h('span.k-meter__fill');
  const el = h('span.k-meter', { role: 'progressbar' }, fill);
  s.bind(() => {
    const max = o.max ? o.max() : 1;
    return max > 0 ? Math.max(0, Math.min(1, o.value() / max)) : 0;
  }, (v) => { fill.style.transform = `scaleX(${v.toFixed(3)})`; el.setAttribute('aria-valuenow', String(Math.round(v * 100))); });
  if (o.tone) s.bind(o.tone, (v) => { el.dataset.tone = v; });
  return el;
}

export function Tabs(s: Scope, o: { tabs: { id: string; label: string; icon?: string }[]; active: () => string; onSelect: (id: string) => void }): HTMLElement {
  const buttons = o.tabs.map((tab) => {
    const b = h('button.k-tab', { type: 'button', role: 'tab', 'data-tab': tab.id }, tab.icon ? Icon(tab.icon, 18) : null, tab.label);
    onTap(b, () => o.onSelect(tab.id), { sfx: 'ui.tab' });
    return b;
  });
  s.bind(o.active, (id) => {
    for (const b of buttons) { const on = b.dataset.tab === id; b.classList.toggle('is-active', on); b.setAttribute('aria-selected', String(on)); }
  });
  return h('div.k-tabs', { role: 'tablist' }, buttons);
}

function closeButton(onClose: () => void): HTMLElement {
  const b = h('button.k-btn.k-btn--ghost', { type: 'button', 'aria-label': t('btn.close') }, Icon('close', 20));
  onTap(b, () => onClose(), { sfx: 'ui.close' });
  return b;
}

export function Sheet(o: { title?: string; detent?: 'peek' | 'half' | 'full'; onClose?: () => void }, body: HTMLElement): HTMLElement {
  const head = h('header.k-sheet__head', null, h('span.k-sheet__grip', { 'aria-hidden': 'true' }), h('span.k-sheet__title', null, o.title ?? ''), o.onClose ? closeButton(o.onClose) : null);
  const el = h('section.k-sheet', { 'data-detent': o.detent ?? 'half', role: 'dialog', 'aria-label': o.title ?? '' }, head, h('div.k-sheet__body', null, body));
  const close = o.onClose;
  if (close) {
    // swipe the header down (portrait) or sideways towards the edge (landscape) to close; transform only
    let start: { id: number; x: number; y: number } | null = null;
    let shift = 0;
    const axis = (): 'y' | 'x' => (window.innerWidth > window.innerHeight ? 'x' : 'y');
    head.addEventListener('pointerdown', (ev) => {
      if ((ev.target as Element).closest('button')) return;
      start = { id: ev.pointerId, x: ev.clientX, y: ev.clientY };
      shift = 0;
      // keep the drag when the pointer leaves the header (mouse; touch is captured implicitly)
      try { head.setPointerCapture(ev.pointerId); } catch { /* pointer already gone */ }
    });
    head.addEventListener('pointermove', (ev) => {
      if (!start || ev.pointerId !== start.id) return;
      const left = el.closest('.is-left') !== null;
      shift = axis() === 'y' ? Math.max(0, ev.clientY - start.y) : Math.max(0, (ev.clientX - start.x) * (left ? -1 : 1));
      el.style.transform = axis() === 'y' ? `translateY(${shift}px)` : `translateX(${left ? -shift : shift}px)`;
    });
    const end = (ev: PointerEvent): void => {
      if (!start || ev.pointerId !== start.id) return;
      start = null;
      el.style.transform = '';
      if (shift > 72) close();
    };
    head.addEventListener('pointerup', end);
    head.addEventListener('pointercancel', end);
  }
  return el;
}

export function Modal(o: { title?: string; dismissable?: boolean; onClose?: () => void }, body: HTMLElement, actions?: HTMLElement[]): HTMLElement {
  const el = h('section.k-modal', { role: 'dialog', 'aria-modal': 'true' },
    o.title ? h('header.k-modal__title', null, o.title) : null,
    h('div.k-modal__body', null, body),
    actions && actions.length ? h('footer.k-modal__actions', null, actions) : null);
  if (o.dismissable && o.onClose) el.dataset.dismissable = '1';
  return el;
}

export function Stepper(s: Scope, o: { value: () => number; min: number; max: () => number; onChange: (v: number) => void }): HTMLElement {
  const value = h('span.k-stepper__value');
  const minus = h('button.k-btn', { type: 'button' }, Icon('minus', 20));
  const plus = h('button.k-btn', { type: 'button' }, Icon('plus', 20));
  onTap(minus, () => o.onChange(Math.max(o.min, o.value() - 1)));
  onTap(plus, () => o.onChange(Math.min(o.max(), o.value() + 1)));
  s.bind(() => `${o.value()}|${o.max()}`, () => {
    const v = o.value();
    value.textContent = fmtNum(v);
    minus.disabled = v <= o.min;
    plus.disabled = v >= o.max();
  });
  return h('span.k-stepper', null, minus, value, plus);
}

export function Slider(s: Scope, o: { value: () => number; min: number; max: number; step?: number; onChange: (v: number) => void }): HTMLElement {
  const el = h('input.k-slider', { type: 'range', min: String(o.min), max: String(o.max), step: String(o.step ?? 1) });
  s.bind(o.value, (v) => { if (document.activeElement !== el) el.value = String(v); });
  s.listen(el, 'input', () => o.onChange(Number(el.value)));
  return el;
}

export function Toggle(s: Scope, o: { value: () => boolean; onChange: (v: boolean) => void; label: string }): HTMLElement {
  const el = h('button.k-toggle', { type: 'button', role: 'switch' }, h('span', null, o.label), h('span.k-toggle__knob'));
  s.bind(o.value, (v) => { el.setAttribute('aria-checked', String(v)); });
  onTap(el, () => o.onChange(!o.value()));
  return el;
}

export function TextField(s: Scope, o: { value: () => string; maxLength: number; placeholder?: string; onChange: (v: string) => void }): HTMLInputElement {
  const el = h('input.k-field', { type: 'text', maxLength: o.maxLength, placeholder: o.placeholder ?? '', autocomplete: 'off', spellcheck: false });
  // while the field has focus the player's typing wins; the bound value is applied again after blur
  s.bind(() => (document.activeElement === el ? null : o.value()), (v) => { if (v !== null) el.value = v; });
  s.listen(el, 'input', () => o.onChange(el.value));
  return el;
}

export function Swatches(s: Scope, o: { colors: () => { id: number; color: number; locked?: boolean }[]; active: () => number | null; onSelect: (id: number) => void }): HTMLElement {
  const el = h('div.k-swatches', { role: 'radiogroup' });
  s.bind(() => o.colors().map((c) => `${c.id}:${c.color}:${c.locked ? 1 : 0}`).join('|') + '#' + String(o.active()), () => {
    el.replaceChildren();
    const active = o.active();
    for (const c of o.colors()) {
      const b = h('button.k-swatch', { type: 'button', role: 'radio', 'aria-checked': String(c.id === active), class: (c.id === active ? 'is-active ' : '') + (c.locked ? 'is-locked' : '') }, c.locked ? Icon('lock', 18) : null);
      b.style.setProperty('--swatch', '#' + c.color.toString(16).padStart(6, '0'));
      b.disabled = !!c.locked;
      onTap(b, () => o.onSelect(c.id));
      el.appendChild(b);
    }
  });
  return el;
}

export function Typewriter(s: Scope, text: string, opts?: { cps?: number; onDone?: () => void; blip?: boolean }): HTMLElement {
  const el = h('p.k-type');
  const cps = opts?.cps ?? 45;
  let shown = 0;
  let done = false;
  const finish = (): void => {
    if (done) return;
    done = true;
    el.textContent = text;
    clearInterval(timer);
    opts?.onDone?.();
  };
  const timer = setInterval(() => {
    shown = Math.min(text.length, shown + Math.max(1, Math.round(cps / 20)));
    el.textContent = text.slice(0, shown);
    if (shown >= text.length) finish();
  }, 50);
  s.listen(el, 'click', finish);                               // tap completes
  s.add(() => clearInterval(timer));
  // reduced motion: the whole line at once
  if (typeof document !== 'undefined' && document.querySelector?.('.k-root.is-reduced')) finish();
  return el;
}

export function PanZoomSurface(s: Scope, content: HTMLElement, opts: { width: number; height: number; minScale?: number; maxScale?: number }): HTMLElement {
  const el = h('div.k-panzoom', null, content);
  content.classList.add('k-panzoom__content');
  content.style.width = opts.width + 'px';
  content.style.height = opts.height + 'px';
  const minScale = opts.minScale ?? 0.5;
  const maxScale = opts.maxScale ?? 2.5;
  const view = { x: 0, y: 0, k: 1 };
  const pts = new Map<number, { x: number; y: number }>();
  let pinch = 0;
  const apply = (): void => {
    view.k = Math.max(minScale, Math.min(maxScale, view.k));
    const w = el.clientWidth;
    const hgt = el.clientHeight;
    view.x = Math.min(w * 0.5, Math.max(w * 0.5 - opts.width * view.k, view.x));
    view.y = Math.min(hgt * 0.5, Math.max(hgt * 0.5 - opts.height * view.k, view.y));
    content.style.transform = `translate(${view.x.toFixed(1)}px, ${view.y.toFixed(1)}px) scale(${view.k.toFixed(3)})`;
  };
  const zoomAt = (cx: number, cy: number, factor: number): void => {
    const rect = el.getBoundingClientRect();
    const px = cx - rect.left;
    const py = cy - rect.top;
    const k = Math.max(minScale, Math.min(maxScale, view.k * factor));
    view.x = px - ((px - view.x) / view.k) * k;
    view.y = py - ((py - view.y) / view.k) * k;
    view.k = k;
    apply();
  };
  s.listen(el, 'pointerdown', (e) => { const ev = e as PointerEvent; pts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY }); pinch = 0; });
  s.listen(el, 'pointermove', (e) => {
    const ev = e as PointerEvent;
    const p = pts.get(ev.pointerId);
    if (!p) return;
    if (pts.size === 1) { view.x += ev.clientX - p.x; view.y += ev.clientY - p.y; apply(); }
    p.x = ev.clientX; p.y = ev.clientY;
    if (pts.size === 2) {
      const [a, b] = [...pts.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch > 0 && d > 0) zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, d / pinch);
      pinch = d;
    }
  });
  const up = (e: Event): void => { pts.delete((e as PointerEvent).pointerId); pinch = 0; };
  s.listen(el, 'pointerup', up);
  s.listen(el, 'pointercancel', up);
  s.listen(el, 'wheel', (e) => { const ev = e as WheelEvent; ev.preventDefault(); zoomAt(ev.clientX, ev.clientY, Math.exp(-ev.deltaY * 0.0015)); }, { passive: false });
  apply();
  return el;
}

let project: (x: number, y: number, z: number) => { x: number; y: number; visible: boolean } = () => ({ x: 0, y: 0, visible: false });
let labelHost: HTMLElement | null = null;
let labelCount = 0;
const MAX_LABELS = 24;
/** The UI root provides the label layer and the world → screen projection (RenderPort.project). */
export function setWorldLabelHost(host: HTMLElement, fn: (x: number, y: number, z: number) => { x: number; y: number; visible: boolean }): void {
  labelHost = host;
  project = fn;
}

export function WorldLabel(s: Scope, o: { world: () => { x: number; y: number; z: number } | null; el: HTMLElement }): void {
  if (!labelHost) return;
  o.el.classList.add('k-worldlabel');
  let shown = false;
  const show = (v: boolean): void => {
    if (v === shown) return;
    if (v && labelCount >= MAX_LABELS) return;
    shown = v;
    labelCount += v ? 1 : -1;
    o.el.style.display = v ? '' : 'none';
  };
  o.el.style.display = 'none';
  labelHost.appendChild(o.el);
  s.bind(() => {
    const w = o.world();
    if (!w) return '';
    const p = project(w.x, w.y, w.z);
    return p.visible ? `${Math.round(p.x)},${Math.round(p.y)}` : '';
  }, (key) => {
    show(key !== '');
    if (key !== '') { const [x, y] = key.split(','); o.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`; }
  });
  s.add(() => { show(false); o.el.remove(); });
}

let portraitFn: ((id: SpeakerId, size: number) => HTMLElement) | null = null;
export function registerPortraits(fn: (id: SpeakerId, size: number) => HTMLElement): void {
  portraitFn = fn;
}

export function Portrait(id: SpeakerId, size: number): HTMLElement {
  if (portraitFn) return portraitFn(id, size);
  const el = h('span.k-portrait', { 'data-speaker': id }, id.slice(0, 1).toUpperCase());
  el.style.width = size + 'px';
  el.style.height = size + 'px';
  el.style.fontSize = Math.round(size * 0.45) + 'px';
  return el;
}
