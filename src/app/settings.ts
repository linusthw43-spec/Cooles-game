// Settings store (ARCHITECTURE 13.1): defaults, validation and persistence under 'afterlight/settings'.
import type { Platform, Settings } from '../core/ports';

export const SETTINGS_KEY = 'afterlight/settings';

export const DEFAULT_SETTINGS: Settings = {
  quality: 'auto', fps: 60, perfOverlay: false, music: 0.7, sfx: 0.8, haptics: true, textScale: 1,
  reducedMotion: false, highContrast: false, leftHanded: false, rotationLock: false, placementMode: 'fadenkreuz',
};

const oneOf = <T>(v: unknown, allowed: readonly T[], fallback: T): T => (allowed.includes(v as T) ? (v as T) : fallback);
const unit = (v: unknown, fallback: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(1, v)) : fallback);
const bool = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);

/** Returns a complete, valid Settings object whatever was stored. */
export function normalizeSettings(raw: unknown): Settings {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const d = DEFAULT_SETTINGS;
  return {
    quality: oneOf(r.quality, ['auto', 'low', 'medium', 'high'] as const, d.quality),
    fps: oneOf(r.fps, [30, 60] as const, d.fps),
    perfOverlay: bool(r.perfOverlay, d.perfOverlay),
    music: unit(r.music, d.music), sfx: unit(r.sfx, d.sfx),
    haptics: bool(r.haptics, d.haptics),
    textScale: oneOf(r.textScale, [0.9, 1, 1.15, 1.3] as const, d.textScale),
    reducedMotion: bool(r.reducedMotion, d.reducedMotion), highContrast: bool(r.highContrast, d.highContrast), leftHanded: bool(r.leftHanded, d.leftHanded),
    rotationLock: bool(r.rotationLock, d.rotationLock),
    placementMode: oneOf(r.placementMode, ['fadenkreuz', 'ziehen'] as const, d.placementMode),
  };
}

export function loadSettings(platform: Platform): Settings {
  const text = platform.storage.get(SETTINGS_KEY);
  if (!text) return { ...DEFAULT_SETTINGS };
  try { return normalizeSettings(JSON.parse(text)); } catch { return { ...DEFAULT_SETTINGS }; }
}

export function storeSettings(platform: Platform, settings: Settings): void {
  const text = JSON.stringify(settings);
  platform.storage.set(SETTINGS_KEY, text);
  platform.mirror?.set(SETTINGS_KEY, text).catch(() => { /* best effort */ });
}
