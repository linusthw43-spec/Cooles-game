// Ports between host, render, audio, UI and platform (ARCHITECTURE 13). No DOM types, no factories. Frozen contract.
import type { BuildingId, DifficultyId, LandmarkId, MegaprojectId } from './ids';
import type { Cell, Rot } from './types';
import type { EventBus } from './bus';
import type { Command } from './commands';
import type { SimEvent } from './events';
import type { CommandResult, OfflineSummary, SimView } from './sim';
import type { PlacementCheck } from './queries';
export interface Settings {
  quality: 'auto' | 'low' | 'medium' | 'high'; fps: 30 | 60; perfOverlay: boolean;
  music: number; sfx: number;                       // 0..1
  haptics: boolean; textScale: 0.9 | 1 | 1.15 | 1.3; reducedMotion: boolean; highContrast: boolean; leftHanded: boolean;
  rotationLock: boolean;                            // two-finger twist never rotates the camera
  placementMode: 'fadenkreuz' | 'ziehen';           // default 'fadenkreuz' (13.2)
}
export type AppEvent =
  | { type: 'app/simReplaced'; mode: 'attract' | 'game' }   // new game, load, bookmark, legacy restart: everyone rebuilds from state
  | { type: 'app/settings'; settings: Settings }
  | { type: 'app/resize'; w: number; h: number; landscape: boolean }
  | { type: 'app/pause' } | { type: 'app/resume' }
  | { type: 'app/offline'; summary: OfflineSummary }
  | { type: 'app/saved' };
export type BookmarkId = 'kapitel' | 'vorabend';    // end of the last finished chapter · eve of the Versammlung

export interface GamePort {
  readonly view: SimView;                           // getter: ALWAYS a sim. Before a game is started or loaded it is the attract sim
  readonly mode: 'attract' | 'game';
  readonly slot: 'main' | 'branch';                 // branch = a city continued from a bookmark; the main city is untouched
  can(cmd: Command): CommandResult;
  dispatch(cmd: Command): CommandResult;            // rejected with 'locked' in attract mode
  readonly events: EventBus<SimEvent>;              // delivered after every host step and after every dispatch
  readonly app: EventBus<AppEvent>;
  readonly settings: Settings; setSettings(patch: Partial<Settings>): void;
  hasSave(slot?: 'main' | 'branch'): boolean;       // answered from memory, never from storage
  continueGame(slot?: 'main' | 'branch'): boolean;
  newGame(opts: { title: 'lichtwart' | 'lichtwartin'; difficulty: DifficultyId; seed?: number }): void;   // the host adds nowMs and a seed
  startLegacy(perks: string[], eide: string[]): void;
  bookmarks(): { id: BookmarkId; chapter: number; savedAtMs: number }[];
  loadBookmark(id: BookmarkId): boolean;            // saves the running city first, then continues the bookmark in the branch slot
  exportSave(): string; importSave(text: string): { ok: boolean; error?: string }; resetAll(): void;
  saveNow(): void;                                  // synchronous
}

export interface CameraState { tx: number; tz: number; distance: number; yaw: number }   // target on the ground plane Y = 0, world units; yaw radians
export type PickResult =
  | { k: 'building'; id: number } | { k: 'ruin'; ruin: number } | { k: 'landmark'; id: LandmarkId } | { k: 'megaproject'; id: MegaprojectId }
  | { k: 'pickup'; id: number } | { k: 'quelle'; id: string } | { k: 'cell'; x: number; y: number };
export type OverlayMode = 'none' | 'licht' | 'energie' | 'zuversicht' | 'druck';
export interface RenderStats { preset: 'low' | 'medium' | 'high'; fpsCap: 30 | 60; drawCalls: number; triangles: number; programs: number; textures: number; geometries: number; frameMs: number; scale: number }
export interface PlacementSpec { building: BuildingId; level: number; rot: Rot; movingId?: number; at?: Cell }

export interface RenderPort {
  frame(alpha: number, dtMs: number): void;
  resize(cssW: number, cssH: number): void;
  setPaused(paused: boolean): void;                 // full-screen UI screens pause 3D rendering
  readonly camera: {
    get(): CameraState; set(s: Partial<CameraState>): void;
    flyTo(s: Partial<CameraState>, ms?: number): Promise<void>;        // interruptible by touch
    focusCell(x: number, y: number, distance?: number): Promise<void>;
    compass(to: 'next' | 'north'): Promise<void>;                      // rotate to the next 90° step / back to north
    setInsets(px: { top: number; right: number; bottom: number; left: number }): void;   // area covered by sheets; the focus point and the reticle are centred in the rest
  };
  /** Input: the renderer owns pointer handling on the canvas (pan/zoom/rotate). Taps and long-presses are reported here. */
  onTap(fn: (hit: PickResult, clientX: number, clientY: number) => void): () => void;
  onLongPress(fn: (hit: PickResult) => void): () => void;
  onCameraGesture(fn: (kind: 'pan' | 'zoom' | 'rotate') => void): () => void;   // fired once per completed gesture (onboarding: the UI dispatches 'ui/note')
  pick(clientX: number, clientY: number): PickResult | null;
  project(wx: number, wy: number, wz: number): { x: number; y: number; visible: boolean };   // CSS pixels
  readonly placement: {
    /** Starts placement in the mode of Settings.placementMode. `validate` is called by the renderer for candidate cells; it must be cheap and pure (the UI passes q.city.canPlace). */
    begin(spec: PlacementSpec, validate: (x: number, y: number, rot: Rot) => PlacementCheck): void;
    cell(): { x: number; y: number; rot: Rot; check: PlacementCheck };
    rotate(): void;
    moveTo(x: number, y: number): void;             // e.g. repeat-place: jump one footprint further
    onChange(fn: (c: { x: number; y: number; rot: Rot; check: PlacementCheck }) => void): () => void;
    setLightPreview(light: { connected: boolean; newlyLit: number; radius: number } | null): void;   // range ring + "newly lit" for light sources
    end(): void;
  };
  readonly sweep: {                                 // rubble wipe tool: while active, a one-finger drag reports cells instead of panning (two fingers still pan/zoom)
    begin(onCells: (cells: number[]) => void): void;   // cell indices under the finger, deduplicated, batched at ≤ 10 Hz
    end(): void;
  };
  select(target: PickResult | null): void;          // footprint ring + pulse
  setOverlay(mode: OverlayMode): void;
  setRange(preview: { x: number; y: number; radius: number } | null): void;
  thumbnail(req: { building?: BuildingId; landmark?: LandmarkId; purpose?: 'a' | 'b'; level?: number; style?: number; size: number }): Promise<string>;   // data URL, cached
  capturePhoto(): Promise<Uint8Array>;              // PNG bytes
  cinematic(id: 'prolog' | 'chapter' | 'ending_morgen' | 'ending_abend' | 'ending_zwielicht' | 'ending_waechter'): Promise<void>;
  setQuality(preset: 'auto' | 'low' | 'medium' | 'high'): void;   // 'auto' is resolved by render-world (18); the result is in stats().preset
  stats(): RenderStats;
  dispose(): void;
}

export type SfxId =
  | 'ui.tap' | 'ui.confirm' | 'ui.deny' | 'ui.open' | 'ui.close' | 'ui.tab'
  | 'build.place' | 'build.queue' | 'build.complete' | 'build.upgrade' | 'build.demolish' | 'rubble.clear' | 'ruin.salvage' | 'ruin.preserve' | 'landmark.restore'
  | 'light.ignite' | 'light.fail' | 'light.pulse' | 'night.warning' | 'flood.start' | 'storm.start' | 'quelle.sealed' | 'quelle.bedded' | 'pickup'
  | 'expedition.depart' | 'expedition.funk' | 'expedition.return' | 'expedition.choice' | 'check.ok' | 'check.fail'
  | 'research.done' | 'echo.found' | 'echo.open' | 'ki.blip' | 'rank.up' | 'achievement' | 'chapter' | 'funken';
export const SFX_IDS: readonly SfxId[] = ['ui.tap', 'ui.confirm', 'ui.deny', 'ui.open', 'ui.close', 'ui.tab', 'build.place', 'build.queue', 'build.complete', 'build.upgrade', 'build.demolish', 'rubble.clear', 'ruin.salvage', 'ruin.preserve', 'landmark.restore', 'light.ignite', 'light.fail', 'light.pulse', 'night.warning', 'flood.start', 'storm.start', 'quelle.sealed', 'quelle.bedded', 'pickup', 'expedition.depart', 'expedition.funk', 'expedition.return', 'expedition.choice', 'check.ok', 'check.fail', 'research.done', 'echo.found', 'echo.open', 'ki.blip', 'rank.up', 'achievement', 'chapter', 'funken'];
export interface AudioPort {
  unlock(): void;                                   // call from the first user gesture
  play(id: SfxId, opts?: { pan?: number; pitch?: number; gain?: number }): void;
  onSimEvent(ev: SimEvent): void;                   // host forwards every sim event
  frame(info: { view: SimView; camera: CameraState; litShareOnScreen: number; dtMs: number }): void;   // drives adaptive music, ≤ 10 Hz is enough
  setMix(mix: { music: number; sfx: number }): void;
  setScene(scene: 'title' | 'game' | 'dialogue' | 'ending'): void;
  suspend(): void; resume(): void;
}

export interface SyncStore { get(k: string): string | null; set(k: string, v: string): boolean; remove(k: string): void }   // set returns false when the write failed (quota)
export interface AsyncStore { get(k: string): Promise<string | null>; set(k: string, v: string): Promise<void>; remove(k: string): Promise<void> }
export interface Platform {
  kind: 'web' | 'android';
  now(): number;                                    // ms epoch
  storage: SyncStore;                               // PRIMARY: localStorage (in-memory fallback when unavailable). Every save is written here synchronously
  mirror: AsyncStore | null;                        // Android: Capacitor Preferences, best effort. null on the web
  haptics: { tap(): void; impact(level: 1 | 2 | 3): void; success(): void };
  lifecycle: { onPause(f: () => void): void; onResume(f: () => void): void; onBack(f: () => boolean): void };
  share: null | { file(bytes: Uint8Array, mime: string, name: string): Promise<void>; text(s: string): Promise<void> };
  safeArea(): { top: number; right: number; bottom: number; left: number };
}
