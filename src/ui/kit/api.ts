// UI contracts (ARCHITECTURE 13.5). Exported names are frozen.
import type { Scope } from './dom';
import type { FocusTarget, UiAnchorId, UiScreenId } from '../../core/ids';
import type { AudioPort, GamePort, Platform, RenderPort } from '../../core/ports';
export interface UiDeps { game: GamePort; render: RenderPort; audio: AudioPort; platform: Platform }
export interface ScreenDef {
  id: UiScreenId;
  layer: 'hud' | 'sheet' | 'full' | 'modal';        // sheet: bottom sheet (portrait) / side sheet (landscape); full pauses 3D
  create(ui: UiPort, params: unknown): { el: HTMLElement; scope: Scope; onBack?(): boolean };
}
export interface UiPort {
  readonly deps: UiDeps;
  register(def: ScreenDef): void;
  open(id: UiScreenId, params?: unknown): void;     // opening a sheet replaces the current sheet; full/modal push on the stack. Opening an unregistered id is a no-op with a dev warning. Opening an id that is already open re-creates it
  close(id?: UiScreenId): void;
  back(): boolean;                                  // Android back; false if nothing to close
  isOpen(id: UiScreenId): boolean;
  toast(text: string, opts?: { kind?: 'info' | 'good' | 'warn'; icon?: string; focus?: FocusTarget }): void;
  focus(target: FocusTarget): void;                 // "Zeig mir": opens the screen or flies the camera
  anchor(id: UiAnchorId): HTMLElement | null;
  setHudVisible(v: boolean): void;
}

export type { FocusTarget, UiAnchorId, UiScreenId } from '../../core/ids';
