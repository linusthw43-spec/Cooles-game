// PWA service worker registration (ARCHITECTURE 20): browser builds only, never inside the Android app, never in test or dev mode.
import type { Platform } from '../core/ports';

export function registerServiceWorker(platform: Platform, test: boolean): void {
  if (platform.kind !== 'web' || test || import.meta.env.DEV) return;
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  const register = (): void => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => { /* offline play is a bonus, the game runs without it */ });
  };
  if (document.readyState === 'complete') register();
  else window.addEventListener('load', register, { once: true });
}
