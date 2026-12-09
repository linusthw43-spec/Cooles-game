// DOM helpers of the UI kit (ARCHITECTURE 15.1). Exported names are frozen.
import type { EventBus } from '../../core/bus';
import type { SfxId } from '../../core/ports';

export type Child = Node | string | number | null | undefined | false | Child[];

function append(parent: Node, child: Child): void {
  if (child === null || child === undefined || child === false) return;
  if (Array.isArray(child)) { for (const c of child) append(parent, c); return; }
  parent.appendChild(typeof child === 'string' || typeof child === 'number' ? document.createTextNode(String(child)) : child);
}

/** h('button.k-btn.k-btn--primary', { onclick, 'data-anchor': 'placement.confirm' }, 'Bauen') */
export function h<K extends keyof HTMLElementTagNameMap>(spec: K | `${K}.${string}`, props?: Record<string, unknown> | null, ...children: Child[]): HTMLElementTagNameMap[K] {
  const parts = spec.split('.');
  const el = document.createElement(parts[0] as K);
  if (parts.length > 1) el.className = parts.slice(1).join(' ');
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') el.className = (el.className ? el.className + ' ' : '') + String(v);
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
      else if (k.startsWith('data-') || k.startsWith('aria-') || k === 'role' || k === 'for' || k === 'viewBox') el.setAttribute(k, String(v));
      else (el as unknown as Record<string, unknown>)[k] = v;
    }
  }
  for (const c of children) append(el, c);
  return el;
}

interface Binding { select: () => unknown; apply: (v: never) => void; equal: (a: never, b: never) => boolean; last: unknown; primed: boolean }
const sameValue = (a: unknown, b: unknown): boolean => a === b;

/** Owns bindings, subscriptions and child scopes of one piece of UI. Root scopes are refreshed by Scope.refreshActive() (the UI root calls it at 10 Hz). */
export class Scope {
  private static roots = new Set<Scope>();
  private bindings: Binding[] = [];
  private disposers: (() => void)[] = [];
  private children = new Set<Scope>();
  private dead = false;

  constructor(private parent: Scope | null = null) {
    if (!parent) Scope.roots.add(this);
  }

  /** Re-evaluates the bindings of every live root scope and its children. */
  static refreshActive(): void {
    for (const s of Scope.roots) s.refresh();
  }

  bind<T>(select: () => T, apply: (v: T) => void, equal?: (a: T, b: T) => boolean): void {
    const b: Binding = { select, apply: apply as (v: never) => void, equal: (equal ?? sameValue) as (a: never, b: never) => boolean, last: undefined, primed: false };
    this.bindings.push(b);
    this.run(b);
  }

  on<E extends { type: string }, K extends E['type']>(bus: EventBus<E>, type: K, fn: (ev: Extract<E, { type: K }>) => void): void {
    this.disposers.push(bus.on(type, fn));
  }

  listen(el: EventTarget, type: string, fn: (ev: Event) => void, opts?: AddEventListenerOptions): void {
    el.addEventListener(type, fn, opts);
    this.disposers.push(() => el.removeEventListener(type, fn, opts));
  }

  add(dispose: () => void): void {
    if (this.dead) dispose(); else this.disposers.push(dispose);
  }

  child(): Scope {
    const c = new Scope(this);
    this.children.add(c);
    return c;
  }

  refresh(): void {
    if (this.dead) return;
    for (const b of this.bindings) this.run(b);
    for (const c of this.children) c.refresh();
  }

  dispose(): void {
    if (this.dead) return;
    this.dead = true;
    for (const c of this.children) c.dispose();   // deleting from a Set while iterating it is safe
    this.children.clear();
    for (let i = this.disposers.length - 1; i >= 0; i--) this.disposers[i]!();
    this.disposers = [];
    this.bindings = [];
    if (this.parent) this.parent.children.delete(this); else Scope.roots.delete(this);
  }

  private run(b: Binding): void {
    const v = b.select();
    if (b.primed && b.equal(v as never, b.last as never)) return;
    b.primed = true;
    b.last = v;
    b.apply(v as never);
  }
}

/** Keeps the children of `parent` in sync with `items()`; rows are created once per key and disposed when their key disappears. */
export function keyedList<T>(parent: HTMLElement, scope: Scope, items: () => readonly T[], key: (t: T) => string | number, render: (t: T, s: Scope) => HTMLElement): void {
  const rows = new Map<string | number, { el: HTMLElement; scope: Scope }>();
  scope.bind(() => items().map(key).join('\u0001'), () => {
    const list = items();
    const seen = new Set<string | number>();
    let before: ChildNode | null = parent.firstChild;
    for (const item of list) {
      const k = key(item);
      seen.add(k);
      let row = rows.get(k);
      if (!row) {
        const s = scope.child();
        row = { el: render(item, s), scope: s };
        rows.set(k, row);
      }
      if (row.el !== before) parent.insertBefore(row.el, before); else before = before.nextSibling;
    }
    for (const [k, row] of rows) if (!seen.has(k)) { row.scope.dispose(); row.el.remove(); rows.delete(k); }
  });
  scope.add(() => { for (const row of rows.values()) row.el.remove(); rows.clear(); });
}

let tapFeedback: (sfx: SfxId | null, haptic: boolean) => void = () => { /* set by the UI root */ };
/** The UI root installs the sound and haptics callback used by every onTap. */
export function setTapFeedback(fn: (sfx: SfxId | null, haptic: boolean) => void): void {
  tapFeedback = fn;
}

/** 48 px targets, no 300 ms delay (viewport meta + touch-action), plays ui.tap by default. */
export function onTap(el: HTMLElement, fn: (ev: PointerEvent) => void, opts?: { sfx?: SfxId | null; haptic?: boolean }): void {
  el.style.touchAction = 'manipulation';
  el.addEventListener('click', (ev) => {
    if ((el as HTMLButtonElement).disabled || el.getAttribute('aria-disabled') === 'true') return;
    tapFeedback(opts?.sfx === undefined ? 'ui.tap' : opts.sfx, opts?.haptic ?? false);
    fn(ev as PointerEvent);
  });
}
