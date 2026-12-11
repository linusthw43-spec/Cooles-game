// Inspector selection on a fake DOM: tapping from one world object to the next keeps the new one selected
// (the replaced inspector's dispose must not clear the selection of its successor).
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EventBus } from '../../src/core';
import type { AppEvent, AudioPort, GamePort, PickResult, Platform, RenderPort, Settings } from '../../src/core';
import { h } from '../../src/ui/kit';
import { createUi } from '../../src/ui';
import { registerInspector } from '../../src/ui/hud/inspector';
import type { Hud } from '../../src/ui/hud/shared';
import { installFakeDom } from './fakedom';

let restore: () => void;
beforeAll(() => { restore = installFakeDom().restore; });
afterAll(() => restore());

describe('inspector', () => {
  it('keeps the newly inspected object selected when it replaces another inspector', () => {
    const selected: (PickResult | null)[] = [];
    const settings = { textScale: 1, reducedMotion: false, highContrast: false, leftHanded: false, haptics: false } as Settings;
    const game = { mode: 'game', app: new EventBus<AppEvent>(), settings, view: { state: { res: {} }, q: { light: { quellen: () => [] } } } } as unknown as GamePort;
    const render = {
      setPaused: () => undefined, camera: { setInsets: () => undefined }, project: () => ({ x: 0, y: 0, visible: false }),
      select: (x: PickResult | null) => { selected.push(x); },
    } as unknown as RenderPort;
    const audio = { play: () => undefined } as unknown as AudioPort;
    const platform = { haptics: { tap: () => undefined }, safeArea: () => ({ top: 0, right: 0, bottom: 0, left: 0 }), lifecycle: { onBack: () => undefined } } as unknown as Platform;
    const ui = createUi(h('div') as unknown as HTMLElement, { game, render, audio, platform });
    const hud = { ui, game, render, audio, platform, place: null, sweep: { active: false, cleared: 0 }, inspect: () => undefined } as unknown as Hud;
    registerInspector(hud);

    hud.inspect({ k: 'quelle', id: 'q1' });
    expect(selected.at(-1)).toEqual({ k: 'quelle', id: 'q1' });
    hud.inspect({ k: 'quelle', id: 'q2' });
    expect(ui.isOpen('inspector')).toBe(true);
    expect(selected.at(-1)).toEqual({ k: 'quelle', id: 'q2' });
    ui.close('inspector');
    expect(selected.at(-1)).toBeNull();
  });
});
