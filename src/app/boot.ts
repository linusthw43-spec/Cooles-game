// Boot sequence and host loop (ARCHITECTURE 13.1). Called by src/main.ts, the composition root.
import { setStrings, t } from '../core/strings';
import type { GamePort, RenderPort } from '../core/ports';
import type { OfflineSummary } from '../core/sim';
import { createAudio } from '../audio';
import { content } from '../content';
import { createPlatform } from '../platform';
import { createRenderer } from '../render';
import { createUi } from '../ui';
import type { UiPort } from '../ui';
import { registerHud } from '../ui/hud';
import { registerScreens } from '../ui/screens';
import { createGameHost } from './GameHost';
import { applyFixture, isFixture } from './fixtures';
import { registerServiceWorker } from './pwa';

export interface TestHook {
  ready: Promise<void>;
  game: GamePort; render: RenderPort; ui: UiPort;
  advance(ticks: number): void;
  hash(): string;
  offline(ms: number): OfflineSummary;
}
declare global {
  interface Window { __afterlight?: TestHook }
}

export interface BootElements { canvas: HTMLCanvasElement; ui: HTMLElement; boot: HTMLElement | null; message: HTMLElement | null }

function hasWebGL2(): boolean {
  try {
    const probe = document.createElement('canvas');
    return !!probe.getContext('webgl2');
  } catch {
    return false;
  }
}

export async function boot(el: BootElements): Promise<void> {
  const params = new URLSearchParams(location.search);
  const test = params.get('test') === '1';
  const num = (key: string): number | undefined => {
    const v = params.get(key);
    const n = v === null || v === '' ? NaN : Number(v);
    return Number.isFinite(n) ? n : undefined;
  };

  setStrings(content.strings);
  if (el.message) el.message.textContent = t('boot.loading');
  if (!hasWebGL2()) {
    if (el.message) el.message.textContent = t('boot.nowebgl');
    return;
  }

  const platform = await createPlatform();
  registerServiceWorker(platform, test);
  const seed = num('seed');
  const game = await createGameHost(platform, content, { test, ...(seed !== undefined ? { seed } : {}), ...(params.get('fixture') ? { fixture: params.get('fixture')! } : {}) });
  const quality = params.get('quality');
  if (test) game.setSettings({ quality: quality === 'low' || quality === 'medium' || quality === 'high' ? quality : 'medium' });

  const dpr = num('dpr');
  const tod = num('tod');
  const render = await createRenderer(el.canvas, game, { test, ...(dpr !== undefined ? { dpr } : {}), ...(tod !== undefined ? { timeOfDay: tod } : {}) });
  const audio = createAudio({ test });
  audio.setMix({ music: game.settings.music, sfx: game.settings.sfx });

  const ui = createUi(el.ui, { game, render, audio, platform });
  registerHud(ui);
  registerScreens(ui);
  if (params.get('ui') === '0') el.ui.style.display = 'none';

  // ---- fan-out
  game.events.onAny((ev) => audio.onSimEvent(ev));
  game.app.on('app/settings', (ev) => audio.setMix({ music: ev.settings.music, sfx: ev.settings.sfx }));
  game.app.on('app/pause', () => audio.suspend());
  game.app.on('app/resume', () => audio.resume());
  game.app.on('app/simReplaced', (ev) => audio.setScene(ev.mode === 'attract' ? 'title' : 'game'));
  const unlock = (): void => { audio.unlock(); window.removeEventListener('pointerdown', unlock, true); };
  window.addEventListener('pointerdown', unlock, true);          // the first user gesture unlocks audio

  const resize = (): void => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    render.resize(w, h);
    game.app.emit({ type: 'app/resize', w, h, landscape: w > h });
  };
  window.addEventListener('resize', resize);
  resize();

  // ---- loop
  let last = performance.now();
  let audioAcc = 0;
  let frameAcc = 0;
  const frame = (now: number): void => {
    const dt = Math.min(250, Math.max(0, now - last));
    last = now;
    const interval = game.settings.fps === 30 ? 1000 / 30 : 0;
    frameAcc += dt;
    if (frameAcc + 0.5 >= interval) {
      const alpha = game.step(frameAcc);
      render.frame(alpha, frameAcc);
      audioAcc += frameAcc;
      if (audioAcc >= 100) {
        audio.frame({ view: game.view, camera: render.camera.get(), litShareOnScreen: 0.5, dtMs: audioAcc });
        audioAcc = 0;
      }
      frameAcc = 0;
    }
    requestAnimationFrame(frame);
  };

  const fixture = params.get('fixture');
  if (test && isFixture(fixture)) applyFixture(game, fixture, seed);

  render.frame(0, 0);
  if (test || import.meta.env.DEV) {
    window.__afterlight = {
      ready: Promise.resolve(), game, render, ui,
      advance(ticks) { game.advance(ticks); render.frame(0, ticks * 250); },
      hash: () => game.hash(),
      offline: (ms) => game.offline(ms),
    };
  }
  requestAnimationFrame(frame);
  if (el.boot) {
    const overlay = el.boot;
    overlay.classList.add('is-done');
    if (test) overlay.hidden = true;                              // no fade in test mode: screenshots never catch it
    else setTimeout(() => { overlay.hidden = true; }, 400);
  }
}
