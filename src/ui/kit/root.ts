// UiRoot / router: layers, screen stack, back handling, toasts, focus, anchors, accessibility classes (ARCHITECTURE 13.5, 15.2).
import { rectCenter } from '../../core/grid';
import { EPS } from '../../core/constants';
import type { FocusTarget, UiAnchorId, UiScreenId } from '../../core/ids';
import { t } from '../../core/strings';
import type { ScreenDef, UiDeps, UiPort } from './api';
import { setAffordCheck, setWorldLabelHost, Icon } from './components';
import { Scope, h, setTapFeedback } from './dom';

/** Full-layer screens that show the live city and therefore do not pause 3D rendering (13.5). */
export const LIVE_FULL: readonly UiScreenId[] = ['title', 'photo'];
/** Layer order of 15.2: canvas -> world labels -> HUD -> sheets -> full screens -> modals -> toasts -> coach marks. */
export const LAYERS = ['labels', 'hud', 'sheet', 'full', 'modal', 'toast', 'coach'] as const;
export type LayerName = (typeof LAYERS)[number];

const TOAST_MAX = 3;
const TOAST_ARM_MS = 450;
const TOAST_MS = 3800;

interface Open { id: UiScreenId; def: ScreenDef; el: HTMLElement; scope: Scope; onBack?: () => boolean }

let currentLayers: Record<LayerName, HTMLElement> | null = null;
/** The live layer element of the current UI root (the HUD module draws coach marks into 'coach'). */
export function uiLayer(name: LayerName): HTMLElement | null {
  return currentLayers ? currentLayers[name] : null;
}

/** Screen-space rectangle a sheet covers, as camera insets (portrait: bottom sheet, landscape: side sheet). */
export function sheetInsets(r: { width: number; height: number } | null, landscape: boolean, leftHanded: boolean): { top: number; right: number; bottom: number; left: number } {
  if (!r) return { top: 0, right: 0, bottom: 0, left: 0 };
  if (!landscape) return { top: 0, right: 0, bottom: Math.round(r.height), left: 0 };
  return { top: 0, right: leftHanded ? 0 : Math.round(r.width), bottom: 0, left: leftHanded ? Math.round(r.width) : 0 };
}

export function createUiRoot(root: HTMLElement, deps: UiDeps): UiPort {
  const { game, render, audio, platform } = deps;
  const layers = {} as Record<LayerName, HTMLElement>;
  for (const name of LAYERS) layers[name] = h('div.k-layer', { class: 'k-layer--' + name, 'data-layer': name });
  const el = h('div.k-root', null, LAYERS.map((n) => layers[n]));
  root.appendChild(el);
  currentLayers = layers;

  const defs = new Map<UiScreenId, ScreenDef>();
  const open: Open[] = [];
  const rootScope = new Scope();

  setTapFeedback((sfx, haptic) => {
    if (sfx) audio.play(sfx);
    if (haptic && game.settings.haptics) platform.haptics.tap();
  });
  setAffordCheck((id, amount) => game.view.state.res[id] + EPS >= amount);
  setWorldLabelHost(layers.labels, (x, y, z) => render.project(x, y, z));

  const isLandscape = (): boolean => window.innerWidth > window.innerHeight;
  function applySettings(): void {
    const s = game.settings;
    el.style.setProperty('--text-scale', String(s.textScale));
    el.classList.toggle('is-reduced', s.reducedMotion);
    el.classList.toggle('is-contrast', s.highContrast);
    el.classList.toggle('is-left', s.leftHanded);
    el.classList.toggle('is-landscape', isLandscape());
    el.classList.toggle('is-narrow', window.innerWidth < 400 || (s.textScale > 1.1 && window.innerWidth < 480));
    const sa = platform.safeArea();
    // native insets win over env() (Capacitor immersive mode reports them through the platform)
    for (const side of ['top', 'right', 'bottom', 'left'] as const) {
      if (sa[side] > 0) el.style.setProperty('--sa-' + side, sa[side] + 'px'); else el.style.removeProperty('--sa-' + side);
    }
  }
  applySettings();

  const timer = setInterval(() => Scope.refreshActive(), 100);      // bindings at 10 Hz
  rootScope.add(() => clearInterval(timer));

  let insetKey = '';
  function syncRender(): void {
    render.setPaused(open.some((o) => o.def.layer === 'full' && !LIVE_FULL.includes(o.id)));
    const sheet = open.find((o) => o.def.layer === 'sheet');
    const panel = sheet ? (sheet.el.matches('.k-sheet') ? sheet.el : sheet.el.querySelector<HTMLElement>('.k-sheet') ?? sheet.el) : null;
    const r = panel ? panel.getBoundingClientRect() : null;
    const ins = sheetInsets(r && r.width > 0 ? r : null, isLandscape(), game.settings.leftHanded);
    // HUD bands (top rows, navigation rail or bar) mark themselves with data-inset="top|bottom|left|right"
    if (!layers.hud.classList.contains('is-hidden')) {
      for (const band of layers.hud.querySelectorAll<HTMLElement>('[data-inset]')) {
        const b = band.getBoundingClientRect();
        if (b.width <= 0 || b.height <= 0) continue;
        const side = band.dataset.inset as 'top' | 'bottom' | 'left' | 'right';
        if (side === 'top') ins.top = Math.max(ins.top, Math.round(b.bottom));
        else if (side === 'bottom') ins.bottom = Math.max(ins.bottom, Math.round(window.innerHeight - b.top));
        else if (side === 'left') ins.left = Math.max(ins.left, Math.round(b.right));
        else if (side === 'right') ins.right = Math.max(ins.right, Math.round(window.innerWidth - b.left));
      }
    }
    const key = `${ins.top},${ins.right},${ins.bottom},${ins.left}`;
    if (key !== insetKey) { insetKey = key; render.camera.setInsets(ins); }
  }
  rootScope.on(game.app, 'app/settings', () => { applySettings(); syncRender(); });
  rootScope.on(game.app, 'app/resize', () => { applySettings(); syncRender(); });
  // sheets animate in and the HUD grows with the game: re-measure the covered area a few times per second
  rootScope.bind(() => (Date.now() / 500) | 0, () => syncRender());

  function remove(entry: Open): void {
    const i = open.indexOf(entry);
    if (i < 0) return;
    open.splice(i, 1);
    entry.scope.dispose();
    entry.el.remove();
  }

  function focusTarget(target: FocusTarget): void {
    const view = game.view;
    switch (target.k) {
      case 'screen': ui.open(target.id); return;
      case 'cell': void render.camera.focusCell(target.x, target.y); return;
      case 'building': {
        const list = view.state.buildings.list.filter((x) => x.type === target.id);
        const b = list[list.length - 1];
        if (b) {
          const def = view.content.buildings[b.type];
          void render.camera.focusCell(b.x + Math.floor(def.size[0] / 2), b.y + Math.floor(def.size[1] / 2));
          render.select({ k: 'building', id: b.id });
        } else ui.open('build', { focus: target.id });
        return;
      }
      case 'district': {
        const c = rectCenter(view.content.districts[target.id].rect);
        void render.camera.focusCell(Math.floor(c.cx), Math.floor(c.cy), 70);
        return;
      }
      case 'megaproject': {
        const site = view.derived.world.sites.find((s) => s.kind !== 'wabenslot' && s.ref === target.id) ?? view.derived.world.sites.find((s) => s.id === target.id);
        if (site) { const c = rectCenter(site.rect); void render.camera.focusCell(Math.floor(c.cx), Math.floor(c.cy)); }
        ui.open('megaproject', { id: target.id });
        return;
      }
      case 'node': ui.open('expeditions'); return;
      case 'research': ui.open('research', { focus: target.id }); return;
    }
  }

  const ui: UiPort = {
    deps,
    register(def) { defs.set(def.id, def); },
    open(id, params) {
      const def = defs.get(id);
      if (!def) { if (import.meta.env?.DEV) console.warn('[ui] screen not registered:', id); return; }
      const same = open.find((o) => o.id === id);
      if (same) remove(same);
      if (def.layer === 'sheet') for (const o of open.filter((x) => x.def.layer === 'sheet')) remove(o);
      const made = def.create(ui, params);
      made.el.dataset.screen = id;
      const entry: Open = { id, def, el: made.el, scope: made.scope, ...(made.onBack ? { onBack: made.onBack } : {}) };
      open.push(entry);
      layers[def.layer].appendChild(made.el);
      if (def.layer !== 'hud') audio.play('ui.open');
      syncRender();
    },
    close(id) {
      const entry = id ? open.find((o) => o.id === id) : [...open].reverse().find((o) => o.def.layer !== 'hud');
      if (!entry) return;
      remove(entry);
      syncRender();
    },
    back() {
      // topmost first: modals, then full screens, then sheets (stack order inside a layer)
      const order: ScreenDef['layer'][] = ['modal', 'full', 'sheet'];
      for (const layer of order) {
        for (let i = open.length - 1; i >= 0; i--) {
          const o = open[i]!;
          if (o.def.layer !== layer) continue;
          if (o.onBack?.()) return true;
          remove(o);
          audio.play('ui.close');
          syncRender();
          return true;
        }
      }
      return false;
    },
    isOpen: (id) => open.some((o) => o.id === id),
    toast(text, opts) {
      for (const n of layers.toast.children) if ((n as HTMLElement).dataset.text === text) n.remove();   // the same text never stacks
      const focus = opts?.focus;
      const node = h('div.k-toast', { 'data-kind': opts?.kind ?? 'info', 'data-text': text, role: 'status' },
        Icon(opts?.icon ?? (opts?.kind === 'warn' ? 'alert' : opts?.kind === 'good' ? 'check' : 'spark'), 18),
        h('span.k-toast__text', null, text),
        focus ? h('span.k-toast__go', { 'aria-label': t('btn.show') }, Icon('chevron', 16)) : null);
      if (focus) {
        node.classList.add('is-action');
        // a toast raised by a tap appears under the finger before that tap's click fires: it only takes taps after a moment
        setTimeout(() => node.classList.add('is-live'), TOAST_ARM_MS);
        node.addEventListener('click', () => { if (!node.classList.contains('is-live')) return; node.remove(); ui.focus(focus); });
      }
      layers.toast.appendChild(node);
      while (layers.toast.childElementCount > TOAST_MAX) layers.toast.firstElementChild?.remove();
      setTimeout(() => node.remove(), focus ? TOAST_MS + 1500 : TOAST_MS);
    },
    focus: focusTarget,
    anchor(id: UiAnchorId) {
      return el.querySelector<HTMLElement>(`[data-anchor="${id.replace(/"/g, '')}"]`);
    },
    setHudVisible(v) {
      layers.hud.classList.toggle('is-hidden', !v);
      layers.labels.classList.toggle('is-hidden', !v);
      syncRender();
    },
  };

  layers.modal.addEventListener('click', (ev) => {
    if (ev.target !== layers.modal) return;
    const top = [...open].reverse().find((o) => o.def.layer === 'modal');
    if (top && (top.el.dataset.dismissable === '1' || top.el.querySelector('[data-dismissable="1"]'))) ui.back();
  });
  platform.lifecycle.onBack(() => ui.back());
  return ui;
}
