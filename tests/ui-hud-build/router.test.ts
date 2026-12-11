// UiRoot / router on a fake DOM: layers, sheet replacement, stack order of back(), onBack, anchors, toasts, render pause and settings classes.
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { EventBus, setStrings } from '../../src/core';
import type { AppEvent, AudioPort, GamePort, Platform, RenderPort, Settings } from '../../src/core';
import { LAYERS, Scope, h, sheetInsets, uiLayer } from '../../src/ui/kit';
import type { ScreenDef, UiPort, UiScreenId } from '../../src/ui/kit';
import { createUi } from '../../src/ui';
import { installFakeDom, text } from './fakedom';
import type { FakeElement } from './fakedom';

let restore: () => void;
beforeAll(() => { restore = installFakeDom().restore; setStrings({ 'btn.show': 'Zeig mir', 'btn.close': 'Schließen' }); });
afterAll(() => restore());
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

interface Harness { ui: UiPort; root: FakeElement; paused: boolean[]; sounds: string[]; back: () => boolean; settings: Settings; app: EventBus<AppEvent>; insets: unknown[] }

function harness(settings: Partial<Settings> = {}, safe = { top: 0, right: 0, bottom: 0, left: 0 }): Harness {
  const paused: boolean[] = [];
  const sounds: string[] = [];
  const insets: unknown[] = [];
  let back: () => boolean = () => false;
  const app = new EventBus<AppEvent>();
  const s = { textScale: 1, reducedMotion: false, highContrast: false, leftHanded: false, haptics: true, ...settings } as Settings;
  const game = { view: { state: { res: { schrott: 10 } } }, app, settings: s } as unknown as GamePort;
  const render = { setPaused: (v: boolean) => paused.push(v), camera: { setInsets: (i: unknown) => insets.push(i), focusCell: () => Promise.resolve() }, project: () => ({ x: 0, y: 0, visible: false }), select: () => undefined } as unknown as RenderPort;
  const audio = { play: (id: string) => sounds.push(id) } as unknown as AudioPort;
  const platform = { haptics: { tap: () => undefined }, safeArea: () => safe, lifecycle: { onBack: (f: () => boolean) => { back = f; }, onPause: () => undefined, onResume: () => undefined } } as unknown as Platform;
  const root = h('div') as unknown as FakeElement;
  const ui = createUi(root as unknown as HTMLElement, { game, render, audio, platform });
  return { ui, root, paused, sounds, back: () => back(), settings: s, app, insets };
}

function screen(id: UiScreenId, layer: ScreenDef['layer'], extra?: { onBack?: () => boolean; disposed?: string[] }): ScreenDef {
  return {
    id, layer,
    create: () => {
      const scope = new Scope();
      if (extra?.disposed) scope.add(() => extra.disposed!.push(id));
      const el = h('div', { 'data-anchor': 'test.' + id }, id);
      return { el, scope, ...(extra?.onBack ? { onBack: extra.onBack } : {}) };
    },
  };
}

const layer = (hs: Harness, name: string): FakeElement => hs.root.querySelector(`[data-layer="${name}"]`)!;

describe('createUiRoot', () => {
  it('creates every layer in the order of 15.2 and exposes them', () => {
    const hs = harness();
    const k = hs.root.firstElementChild!;
    expect(k.classList.contains('k-root')).toBe(true);
    expect(k.children.map((c) => c.dataset.layer)).toEqual([...LAYERS]);
    expect(uiLayer('coach')).toBe(layer(hs, 'coach'));
  });

  it('a sheet replaces the open sheet; full and modal screens stack', () => {
    const hs = harness();
    const disposed: string[] = [];
    for (const d of [screen('build', 'sheet', { disposed }), screen('goals', 'sheet', { disposed }), screen('stadt', 'full', { disposed }), screen('dialogue', 'modal', { disposed })]) hs.ui.register(d);
    hs.ui.open('build');
    hs.ui.open('goals');
    expect(hs.ui.isOpen('build')).toBe(false);
    expect(hs.ui.isOpen('goals')).toBe(true);
    expect(disposed).toEqual(['build']);
    expect(layer(hs, 'sheet').childElementCount).toBe(1);
    hs.ui.open('stadt');
    hs.ui.open('dialogue');
    expect(hs.ui.isOpen('goals') && hs.ui.isOpen('stadt') && hs.ui.isOpen('dialogue')).toBe(true);
    expect(layer(hs, 'full').firstElementChild!.dataset.screen).toBe('stadt');
  });

  it('back() closes modal, then full screen, then sheet, and returns false when nothing is open', () => {
    const hs = harness();
    for (const d of [screen('build', 'sheet'), screen('stadt', 'full'), screen('dialogue', 'modal'), screen('hud', 'hud')]) hs.ui.register(d);
    hs.ui.open('hud'); hs.ui.open('build'); hs.ui.open('stadt'); hs.ui.open('dialogue');
    expect(hs.back()).toBe(true);
    expect(hs.ui.isOpen('dialogue')).toBe(false);
    expect(hs.ui.back()).toBe(true);
    expect(hs.ui.isOpen('stadt')).toBe(false);
    expect(hs.ui.back()).toBe(true);
    expect(hs.ui.isOpen('build')).toBe(false);
    expect(hs.ui.back()).toBe(false);
    expect(hs.ui.isOpen('hud')).toBe(true);
  });

  it('onBack can consume the back press', () => {
    const hs = harness();
    let consume = true;
    hs.ui.register(screen('dialogue', 'modal', { onBack: () => consume }));
    hs.ui.open('dialogue');
    expect(hs.ui.back()).toBe(true);
    expect(hs.ui.isOpen('dialogue')).toBe(true);
    consume = false;
    expect(hs.ui.back()).toBe(true);
    expect(hs.ui.isOpen('dialogue')).toBe(false);
  });

  it('opening an unregistered id is a no-op; opening an open id re-creates it', () => {
    const hs = harness();
    hs.ui.open('research');
    expect(hs.ui.isOpen('research')).toBe(false);
    const disposed: string[] = [];
    hs.ui.register(screen('goals', 'sheet', { disposed }));
    hs.ui.open('goals'); hs.ui.open('goals');
    expect(disposed).toEqual(['goals']);
    expect(layer(hs, 'sheet').childElementCount).toBe(1);
  });

  it('close() without id closes the topmost non-HUD screen', () => {
    const hs = harness();
    for (const d of [screen('hud', 'hud'), screen('build', 'sheet'), screen('dialogue', 'modal')]) hs.ui.register(d);
    hs.ui.open('hud'); hs.ui.open('build'); hs.ui.open('dialogue');
    hs.ui.close();
    expect(hs.ui.isOpen('dialogue')).toBe(false);
    hs.ui.close();
    expect(hs.ui.isOpen('build')).toBe(false);
    hs.ui.close();
    expect(hs.ui.isOpen('hud')).toBe(true);
  });

  it('pauses rendering only for full screens that hide the city', () => {
    const hs = harness();
    for (const d of [screen('stadt', 'full'), screen('title', 'full'), screen('build', 'sheet')]) hs.ui.register(d);
    hs.ui.open('build');
    expect(hs.paused.at(-1)).toBe(false);
    hs.ui.open('title');
    expect(hs.paused.at(-1)).toBe(false);
    hs.ui.open('stadt');
    expect(hs.paused.at(-1)).toBe(true);
    hs.ui.close('stadt');
    expect(hs.paused.at(-1)).toBe(false);
  });

  it('anchor() finds tagged elements in every layer', () => {
    const hs = harness();
    hs.ui.register(screen('build', 'sheet'));
    hs.ui.open('build');
    expect(text(hs.ui.anchor('test.build'))).toBe('build');
    expect(hs.ui.anchor('nav.build')).toBe(null);
  });

  it('toasts never stack the same text, keep at most three and expire', () => {
    const hs = harness();
    const toasts = layer(hs, 'toast');
    hs.ui.toast('Eins'); hs.ui.toast('Eins');
    expect(toasts.childElementCount).toBe(1);
    hs.ui.toast('Zwei'); hs.ui.toast('Drei'); hs.ui.toast('Vier');
    expect(toasts.children.map((c) => c.dataset.text)).toEqual(['Zwei', 'Drei', 'Vier']);
    vi.advanceTimersByTime(4000);
    expect(toasts.childElementCount).toBe(0);
  });

  it('a toast with a focus target is tappable and opens the screen (after it armed: the raising tap never opens it)', () => {
    vi.useFakeTimers();
    try {
      const hs = harness();
      hs.ui.register(screen('energy', 'sheet'));
      hs.ui.toast('Strom knapp', { kind: 'warn', focus: { k: 'screen', id: 'energy' } });
      const node = layer(hs, 'toast').firstElementChild!;
      expect(node.classList.contains('is-action')).toBe(true);
      node.click();                                     // the click of the tap that raised the toast
      expect(hs.ui.isOpen('energy')).toBe(false);
      vi.advanceTimersByTime(500);
      expect(node.classList.contains('is-live')).toBe(true);
      node.click();
      expect(hs.ui.isOpen('energy')).toBe(true);
      expect(layer(hs, 'toast').childElementCount).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });

  it('setHudVisible hides the HUD and the world labels', () => {
    const hs = harness();
    hs.ui.setHudVisible(false);
    expect(layer(hs, 'hud').classList.contains('is-hidden')).toBe(true);
    expect(layer(hs, 'labels').classList.contains('is-hidden')).toBe(true);
    hs.ui.setHudVisible(true);
    expect(layer(hs, 'hud').classList.contains('is-hidden')).toBe(false);
  });

  it('applies text scale, accessibility classes and native safe areas, and follows settings events', () => {
    const hs = harness({ textScale: 1.3, reducedMotion: true, highContrast: true, leftHanded: true }, { top: 24, right: 0, bottom: 16, left: 0 });
    const k = hs.root.firstElementChild!;
    expect(k.style.getPropertyValue('--text-scale')).toBe('1.3');
    for (const c of ['is-reduced', 'is-contrast', 'is-left', 'is-narrow']) expect(k.classList.contains(c), c).toBe(true);
    expect(k.classList.contains('is-landscape')).toBe(false);
    expect(k.style.getPropertyValue('--sa-top')).toBe('24px');
    expect(k.style.getPropertyValue('--sa-right')).toBe('');
    hs.settings.leftHanded = false;
    hs.app.emit({ type: 'app/settings' } as AppEvent);
    expect(k.classList.contains('is-left')).toBe(false);
  });

  it('a backdrop tap closes dismissable modals only', () => {
    const hs = harness();
    hs.ui.register({ id: 'dialogue', layer: 'modal', create: () => ({ el: h('div', { 'data-dismissable': '1' }), scope: new Scope() }) });
    hs.ui.register({ id: 'chapter', layer: 'modal', create: () => ({ el: h('div'), scope: new Scope() }) });
    hs.ui.open('dialogue');
    layer(hs, 'modal').click();
    expect(hs.ui.isOpen('dialogue')).toBe(false);
    hs.ui.open('chapter');
    layer(hs, 'modal').click();
    expect(hs.ui.isOpen('chapter')).toBe(true);
  });

  it('refreshes bindings at 10 Hz', () => {
    const hs = harness();
    let v = 0;
    const seen: number[] = [];
    hs.ui.register({ id: 'goals', layer: 'sheet', create: () => { const s = new Scope(); s.bind(() => v, (x) => seen.push(x)); return { el: h('div'), scope: s }; } });
    hs.ui.open('goals');
    v = 1;
    vi.advanceTimersByTime(100);
    expect(seen).toEqual([0, 1]);
    hs.ui.close('goals');
  });
});

describe('sheetInsets', () => {
  it('is a bottom band in portrait and a side band in landscape', () => {
    expect(sheetInsets(null, false, false)).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
    expect(sheetInsets({ width: 412, height: 380.4 }, false, false)).toEqual({ top: 0, right: 0, bottom: 380, left: 0 });
    expect(sheetInsets({ width: 352, height: 412 }, true, false)).toEqual({ top: 0, right: 352, bottom: 0, left: 0 });
    expect(sheetInsets({ width: 352, height: 412 }, true, true)).toEqual({ top: 0, right: 0, bottom: 0, left: 352 });
  });
});
