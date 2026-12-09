// Android platform (Capacitor 8): localStorage stays the synchronous primary store, Preferences mirrors it (13.4).
import { App } from '@capacitor/app';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Preferences } from '@capacitor/preferences';
import type { AsyncStore, Platform } from '../core/ports';
import { createSyncStore, readSafeArea } from './web';

const quiet = (p: Promise<unknown>): void => { p.catch(() => { /* best effort */ }); };

export function createCapacitorPlatform(): Platform {
  const pause: (() => void)[] = [];
  const resume: (() => void)[] = [];
  const back: (() => boolean)[] = [];
  let hidden = false;
  const setHidden = (h: boolean): void => {
    if (h === hidden) return;
    hidden = h;
    for (const f of h ? pause : resume) f();
  };
  quiet(App.addListener('pause', () => setHidden(true)));
  quiet(App.addListener('resume', () => setHidden(false)));
  document.addEventListener('visibilitychange', () => setHidden(document.visibilityState === 'hidden'));
  quiet(App.addListener('backButton', () => {
    for (let i = back.length - 1; i >= 0; i--) if (back[i]!()) return;
    quiet(App.minimizeApp());
  }));

  const mirror: AsyncStore = {
    async get(k) { return (await Preferences.get({ key: k })).value; },
    async set(k, v) { await Preferences.set({ key: k, value: v }); },
    async remove(k) { await Preferences.remove({ key: k }); },
  };
  const styles = [ImpactStyle.Light, ImpactStyle.Medium, ImpactStyle.Heavy] as const;
  return {
    kind: 'android',
    now: () => Date.now(),
    storage: createSyncStore(),
    mirror,
    haptics: {
      tap: () => quiet(Haptics.impact({ style: ImpactStyle.Light })),
      impact: (level) => quiet(Haptics.impact({ style: styles[level - 1] ?? ImpactStyle.Medium })),
      success: () => quiet(Haptics.notification({ type: NotificationType.Success })),
    },
    lifecycle: {
      onPause: (f) => { pause.push(f); },
      onResume: (f) => { resume.push(f); },
      onBack: (f) => { back.push(f); },
    },
    share: typeof navigator.share === 'function' ? {
      async file(bytes, mime, name) {
        const file = new File([bytes as BlobPart], name, { type: mime });
        await navigator.share({ files: [file] });
      },
      async text(s) { await navigator.share({ text: s }); },
    } : null,
    safeArea: readSafeArea,
  };
}
