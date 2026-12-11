// A small DOM for the kit and router tests (vitest runs in node). Covers what the kit uses: elements, text nodes, classes, dataset,
// style, attributes, events, simple compound selectors ([attr], [attr="v"], .class, tag) and layout stubs.

type Listener = (ev: FakeEvent) => void;

export class FakeEvent {
  defaultPrevented = false;
  target: FakeNode | null = null;
  currentTarget: FakeNode | null = null;
  pointerId = 1;
  clientX = 0;
  clientY = 0;
  constructor(public type: string, init?: Partial<{ clientX: number; clientY: number; pointerId: number }>) { Object.assign(this, init); }
  preventDefault(): void { this.defaultPrevented = true; }
  stopPropagation(): void { /* single-target dispatch plus bubbling below */ }
}

export class FakeNode {
  parentNode: FakeElement | null = null;
  childNodes: FakeNode[] = [];
  private listeners = new Map<string, Listener[]>();
  get nextSibling(): FakeNode | null { const p = this.parentNode; if (!p) return null; return p.childNodes[p.childNodes.indexOf(this) + 1] ?? null; }
  get firstChild(): FakeNode | null { return this.childNodes[0] ?? null; }
  get textContent(): string { return this.childNodes.map((c) => c.textContent).join(''); }
  set textContent(v: string) { for (const c of this.childNodes) c.parentNode = null; this.childNodes = v === '' ? [] : [new FakeText(String(v))]; for (const c of this.childNodes) c.parentNode = this as unknown as FakeElement; }
  addEventListener(type: string, fn: Listener): void { const l = this.listeners.get(type) ?? []; l.push(fn); this.listeners.set(type, l); }
  removeEventListener(type: string, fn: Listener): void { const l = this.listeners.get(type); if (l) this.listeners.set(type, l.filter((x) => x !== fn)); }
  dispatchEvent(ev: FakeEvent): boolean {
    ev.target ??= this;
    this.fire(ev);
    return !ev.defaultPrevented;
  }
  private fire(ev: FakeEvent): void {
    ev.currentTarget = this;
    for (const fn of (this.listeners.get(ev.type) ?? []).slice()) fn(ev);   // a copy: listeners may unhook themselves
    this.parentNode?.fire(ev);
  }
  remove(): void { const p = this.parentNode; if (!p) return; p.childNodes.splice(p.childNodes.indexOf(this), 1); this.parentNode = null; }
}

export class FakeText extends FakeNode {
  constructor(public data: string) { super(); }
  override get textContent(): string { return this.data; }
  override set textContent(v: string) { this.data = v; }
}

class ClassList {
  constructor(private el: FakeElement) {}
  private get list(): string[] { return this.el.className.split(/\s+/).filter(Boolean); }
  contains(c: string): boolean { return this.list.includes(c); }
  add(...cs: string[]): void { const l = this.list; for (const c of cs) if (!l.includes(c)) l.push(c); this.el.className = l.join(' '); }
  remove(...cs: string[]): void { this.el.className = this.list.filter((x) => !cs.includes(x)).join(' '); }
  toggle(c: string, force?: boolean): boolean { const on = force ?? !this.contains(c); if (on) this.add(c); else this.remove(c); return on; }
}

class Style {
  [k: string]: unknown;
  private props = new Map<string, string>();
  setProperty(k: string, v: string): void { this.props.set(k, v); }
  removeProperty(k: string): void { this.props.delete(k); }
  getPropertyValue(k: string): string { return this.props.get(k) ?? ''; }
}

const camel = (s: string): string => s.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
const kebab = (s: string): string => s.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());

export class FakeElement extends FakeNode {
  attrs = new Map<string, string>();
  className = '';
  style = new Style();
  classList = new ClassList(this);
  disabled = false;
  hidden = false;
  value = '';
  innerHTML = '';
  type = '';
  dataset: Record<string, string>;
  constructor(public tagName: string, public namespaceURI: string | null = null) {
    super();
    const attrs = this.attrs;
    this.dataset = new Proxy({} as Record<string, string>, {
      get: (_, k: string) => attrs.get('data-' + kebab(k)),
      set: (_, k: string, v: unknown) => { attrs.set('data-' + kebab(k), String(v)); return true; },
      deleteProperty: (_, k: string) => { attrs.delete('data-' + kebab(k)); return true; },
      has: (_, k: string) => attrs.has('data-' + kebab(k)),
      ownKeys: () => [...attrs.keys()].filter((a) => a.startsWith('data-')).map((a) => camel(a.slice(5))),
      getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }),
    });
  }
  setAttribute(k: string, v: string): void { if (k === 'class') this.className = String(v); else this.attrs.set(k, String(v)); }
  getAttribute(k: string): string | null { return k === 'class' ? this.className : this.attrs.get(k) ?? null; }
  hasAttribute(k: string): boolean { return this.attrs.has(k); }
  removeAttribute(k: string): void { this.attrs.delete(k); }
  get children(): FakeElement[] { return this.childNodes.filter((c): c is FakeElement => c instanceof FakeElement); }
  get childElementCount(): number { return this.children.length; }
  get firstElementChild(): FakeElement | null { return this.children[0] ?? null; }
  get lastElementChild(): FakeElement | null { return this.children[this.children.length - 1] ?? null; }
  appendChild<T extends FakeNode>(c: T): T { return this.insertBefore(c, null); }
  append(...cs: (FakeNode | string)[]): void { for (const c of cs) this.appendChild(typeof c === 'string' ? new FakeText(c) : c); }
  prepend(...cs: (FakeNode | string)[]): void { const first = this.childNodes[0] ?? null; for (const c of cs) this.insertBefore(typeof c === 'string' ? new FakeText(c) : c, first); }
  insertBefore<T extends FakeNode>(c: T, ref: FakeNode | null): T {
    c.remove();
    const i = ref ? this.childNodes.indexOf(ref) : -1;
    if (i < 0) this.childNodes.push(c); else this.childNodes.splice(i, 0, c);
    c.parentNode = this;
    return c;
  }
  replaceChildren(...cs: (FakeNode | string)[]): void { while (this.childNodes.length > 0) this.childNodes[0]!.remove(); this.append(...cs); }
  click(): void { this.dispatchEvent(new FakeEvent('click')); }
  focus(): void { (globalThis as unknown as { document: FakeDocument }).document.activeElement = this; }
  blur(): void { const d = (globalThis as unknown as { document: FakeDocument }).document; if (d.activeElement === this) d.activeElement = null; }
  getBoundingClientRect(): { left: number; top: number; right: number; bottom: number; width: number; height: number; x: number; y: number } {
    return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 };
  }
  matches(sel: string): boolean { return sel.split(',').some((s) => matchCompound(this, s.trim())); }
  closest(sel: string): FakeElement | null { return this.matches(sel) ? this : (this.parentNode?.closest(sel) ?? null); }
  querySelectorAll(sel: string): FakeElement[] {
    const out: FakeElement[] = [];
    const walk = (n: FakeElement): void => { for (const c of n.children) { if (c.matches(sel)) out.push(c); walk(c); } };
    walk(this);
    return out;
  }
  querySelector(sel: string): FakeElement | null { return this.querySelectorAll(sel)[0] ?? null; }
}

function matchCompound(el: FakeElement, sel: string): boolean {
  const re = /([a-zA-Z][\w-]*)|\.([\w-]+)|\[([\w-]+)(?:="([^"]*)")?\]/g;
  let m: RegExpExecArray | null;
  let consumed = 0;
  while ((m = re.exec(sel))) {
    consumed += m[0].length;
    if (m[1] && el.tagName.toLowerCase() !== m[1].toLowerCase()) return false;
    if (m[2] && !el.classList.contains(m[2])) return false;
    if (m[3]) { const v = el.getAttribute(m[3]); if (v === null) return false; if (m[4] !== undefined && v !== m[4]) return false; }
  }
  if (consumed !== sel.length) throw new Error('fake DOM: unsupported selector ' + sel);
  return true;
}

export class FakeDocument {
  activeElement: FakeElement | null = null;
  body = new FakeElement('BODY');
  createElement(tag: string): FakeElement { return new FakeElement(tag.toUpperCase()); }
  createElementNS(ns: string, tag: string): FakeElement { return new FakeElement(tag, ns); }
  createTextNode(s: string): FakeText { return new FakeText(s); }
}

export interface FakeWindow { innerWidth: number; innerHeight: number }

/** Installs document/window globals; returns a restore function. */
export function installFakeDom(size: { w: number; h: number } = { w: 412, h: 915 }): { doc: FakeDocument; win: FakeWindow; restore: () => void } {
  const g = globalThis as unknown as Record<string, unknown>;
  const prev = { document: g.document, window: g.window };
  const doc = new FakeDocument();
  const win: FakeWindow = { innerWidth: size.w, innerHeight: size.h };
  g.document = doc;
  g.window = win;
  return { doc, win, restore: () => { g.document = prev.document; g.window = prev.window; } };
}

/** Text of an element as the player would read it (whitespace collapsed). */
export function text(el: unknown): string {
  return (el as FakeNode).textContent.replace(/\s+/g, ' ').trim();
}
