// Composition root (ARCHITECTURE 13.1): the one place that wires platform, content, host, renderer, audio and UI.
import { has, setStrings, t } from './core/strings';
import { stringsDe } from './content/strings';
import { boot } from './app/boot';

const message = document.getElementById('boot-msg');

function fail(err: unknown): void {
  console.error(err);
  setStrings(stringsDe);
  const noWebgl = err instanceof Error && err.message === 'nowebgl';
  const key = noWebgl ? 'boot.nowebgl' : 'boot.error';
  if (message) message.textContent = has(key) ? t(key) : 'AFTERLIGHT';
}

const canvas = document.getElementById('scene');
const ui = document.getElementById('ui');
if (canvas instanceof HTMLCanvasElement && ui) {
  boot({ canvas, ui, boot: document.getElementById('boot'), message }).catch(fail);
} else {
  fail(new Error('missing #scene or #ui'));
}
