// UI entry (ARCHITECTURE 13.5). src/main.ts calls createUi, then registerHud(ui) and registerScreens(ui).
import { createUiRoot } from './kit';
import type { UiDeps, UiPort } from './kit';

export type { ScreenDef, UiDeps, UiPort } from './kit';

export function createUi(root: HTMLElement, deps: UiDeps): UiPort {
  return createUiRoot(root, deps);
}
