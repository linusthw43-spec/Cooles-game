// UiRoot / router: layers, screen stack, toasts, focus, anchors (ARCHITECTURE 13.5, 15.2).
import { EPS } from '../../core/constants';
import { rectCenter } from '../../core/grid';
import type { FocusTarget, UiAnchorId, UiScreenId } from '../../core/ids';
import type { ScreenDef, UiDeps, UiPort } from './api';
import { setAffordCheck, setWorldLabelHost, Icon } from './components';
import { Scope, h, setTapFeedback } from './dom';

/** Full-layer screens that show the live city and therefore do not pause 3D rendering (13.5). */
const LIVE_FULL: readonly UiScreenId[] = ['title', 'photo'];

interface Open { id: UiScreenId; def: ScreenDef; el: HTMLElement; scope: Scope; onBack?: () => boolean }

export function createUiRoot(root: HTMLElement, deps: UiDeps): UiPort {
  const { game, render, audio, platform } = deps;
  const layer = (name: string): HTMLElement => h('div.k-layer', { class: 'k-layer--' + name, 'data-layer': name });
  const layers = { labels: layer('labels'), hud: layer('hud'), sheet: layer('sheet'), full: layer('full'), modal: layer('modal'), toast: layer('toast') };
  const el = h('div.k-root', null, layers.labels, layers.hud, layers.sheet, layers.full, layers.modal, layers.toast);
  root.appendChild(el);

  const defs = new Map<UiScreenId, ScreenDef>();
  const open: Open[] = [];
  const rootScope = new Scope();

  setTapFeedback((sfx, haptic) => {
    if (sfx) audio.play(sfx);
    if (haptic && game.settings.haptics) platform.haptics.tap();
  });
  setAffordCheck((id, amount) => game.view.state.res[id] + EPS >= amount);
  setWorldLabelHost(layers.labels, (x, y, z) => render.project(x, y, z));

  function applySettings(): void {
    const s = game.settings;
    el.style.setProperty('--text-scale', String(s.textScale));
    el.classList.toggle('is-reduced', s.reducedMotion);
    el.classList.toggle('is-contrast', s.highContrast);
    el.classList.toggle('is-left', s.leftHanded);
  }
  applySettings();
  rootScope.on(game.app, 'app/settings', applySettings);

  const timer = setInterval(() => Scope.refreshActive(), 100);      // bindings at 10 Hz
  rootScope.add(() => clearInterval(timer));

  function syncRender(): void {
    render.setPaused(open.some((o) => o.def.layer === 'full' && !LIVE_FULL.includes(o.id)));
    const sheet = open.find((o) => o.def.layer === 'sheet');
    const landscape = window.innerWidth > window.innerHeight;
    const r = sheet ? sheet.el.getBoundingClientRect() : null;
    render.camera.setInsets({
      top: 0, left: r && landscape && game.settings.leftHanded ? r.width : 0,
      right: r && landscape && !game.settings.leftHanded ? r.width : 0, bottom: r && !landscape ? r.height : 0,
    });
  }
  function remove(entry: Open): void {
    const i = open.indexOf(entry);
    if (i < 0) return;
    open.splice(i, 1);
    entry.scope.dispose();
    entry.el.remove();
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
      for (let i = open.length - 1; i >= 0; i--) {
        const o = open[i]!;
        if (o.def.layer === 'hud') continue;
        if (o.onBack?.()) return true;
        remove(o);
        audio.play('ui.close');
        syncRender();
        return true;
      }
      return false;
    },
    isOpen: (id) => open.some((o) => o.id === id),
    toast(text, opts) {
      const node = h('div.k-toast', { 'data-kind': opts?.kind ?? 'info', role: 'status' }, opts?.icon ? Icon(opts.icon, 18) : null, text);
      const focus = opts?.focus;
      if (focus) node.addEventListener('click', () => ui.focus(focus));
      layers.toast.appendChild(node);
      while (layers.toast.childElementCount > 3) layers.toast.firstElementChild?.remove();
      setTimeout(() => node.remove(), 3800);
    },
    focus(target: FocusTarget) {
      const view = game.view;
      if (target.k === 'screen') { ui.open(target.id); return; }
      if (target.k === 'cell') { void render.camera.focusCell(target.x, target.y); return; }
      if (target.k === 'building') {
        const b = view.state.buildings.list.find((x) => x.type === target.id);
        if (b) void render.camera.focusCell(b.x, b.y); else ui.open('build');
        return;
      }
      if (target.k === 'district') {
        const c = rectCenter(view.content.districts[target.id].rect);
        void render.camera.focusCell(Math.floor(c.cx), Math.floor(c.cy), 70);
        return;
      }
      if (target.k === 'megaproject') {
        const site = view.derived.world.sites.find((s) => s.kind === 'megaproject' && s.ref === target.id);
        if (site) { const c = rectCenter(site.rect); void render.camera.focusCell(Math.floor(c.cx), Math.floor(c.cy)); }
        ui.open('megaproject', { id: target.id });
        return;
      }
      if (target.k === 'node') { ui.open('expeditions'); return; }
      ui.open('research', { focus: target.id });
    },
    anchor(id: UiAnchorId) {
      return el.querySelector<HTMLElement>(`[data-anchor="${id.replace(/"/g, '')}"]`);
    },
    setHudVisible(v) { layers.hud.classList.toggle('is-hidden', !v); },
  };

  layers.modal.addEventListener('click', (ev) => {
    if (ev.target !== layers.modal) return;
    const top = [...open].reverse().find((o) => o.def.layer === 'modal');
    if (top && top.el.dataset.dismissable === '1') ui.back();
  });
  platform.lifecycle.onBack(() => ui.back());
  return ui;
}
