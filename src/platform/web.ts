// Web / PWA platform: localStorage with an in-memory fallback, Web Share where available.
import type { Platform, SyncStore } from '../core/ports';

/** localStorage wrapped so that a blocked or full storage never throws; falls back to memory for the session. */
export function createSyncStore(): SyncStore {
  const memory = new Map<string, string>();
  let ls: Storage | null = null;
  try {
    const probe = '__afterlight_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    ls = window.localStorage;
  } catch {
    ls = null;
  }
  return {
    get(k) {
      if (ls) {
        try { const v = ls.getItem(k); if (v !== null) return v; } catch { /* fall through to memory */ }
      }
      return memory.get(k) ?? null;
    },
    set(k, v) {
      if (ls) {
        try { ls.setItem(k, v); memory.delete(k); return true; } catch { /* quota: keep it in memory for this session */ }
      }
      memory.set(k, v);
      return false;
    },
    remove(k) {
      memory.delete(k);
      if (ls) { try { ls.removeItem(k); } catch { /* ignore */ } }
    },
  };
}

/** Safe-area inset of one side: env(safe-area-inset-*) or, inside the Android app with SystemBars insetsHandling 'css'
 *  on an older WebView, the --safe-area-inset-* variable Capacitor injects (whichever is larger). */
function cssInset(side: 'top' | 'right' | 'bottom' | 'left'): number {
  const probe = document.createElement('div');
  probe.style.cssText = `position:fixed;visibility:hidden;pointer-events:none;padding-${side}:env(safe-area-inset-${side},0px);margin-${side}:var(--safe-area-inset-${side},0px)`;
  document.body.appendChild(probe);
  const cs = getComputedStyle(probe);
  const v = Math.max(parseFloat(cs.getPropertyValue(`padding-${side}`)) || 0, parseFloat(cs.getPropertyValue(`margin-${side}`)) || 0);
  probe.remove();
  return v;
}

export function readSafeArea(): { top: number; right: number; bottom: number; left: number } {
  return { top: cssInset('top'), right: cssInset('right'), bottom: cssInset('bottom'), left: cssInset('left') };
}

export function vibrate(pattern: number | number[]): void {
  try { navigator.vibrate?.(pattern); } catch { /* not supported */ }
}

export function createWebPlatform(): Platform {
  const pause: (() => void)[] = [];
  const resume: (() => void)[] = [];
  let hidden = document.visibilityState === 'hidden';
  const setHidden = (h: boolean): void => {
    if (h === hidden) return;
    hidden = h;
    for (const f of h ? pause : resume) f();
  };
  document.addEventListener('visibilitychange', () => setHidden(document.visibilityState === 'hidden'));
  window.addEventListener('pagehide', () => setHidden(true));
  window.addEventListener('pageshow', () => setHidden(document.visibilityState === 'hidden'));

  const canShare = typeof navigator.share === 'function';
  return {
    kind: 'web',
    now: () => Date.now(),
    storage: createSyncStore(),
    mirror: null,
    haptics: { tap: () => vibrate(8), impact: (level) => vibrate(10 + level * 8), success: () => vibrate([12, 40, 18]) },
    lifecycle: {
      onPause: (f) => { pause.push(f); },
      onResume: (f) => { resume.push(f); },
      onBack: () => { /* the browser back button is not intercepted */ },
    },
    share: canShare ? {
      async file(bytes, mime, name) {
        const file = new File([bytes as BlobPart], name, { type: mime });
        if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; }
        const url = URL.createObjectURL(file);
        const a = document.createElement('a');
        a.href = url; a.download = name; a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      },
      async text(s) { await navigator.share({ text: s }); },
    } : null,
    safeArea: readSafeArea,
  };
}
