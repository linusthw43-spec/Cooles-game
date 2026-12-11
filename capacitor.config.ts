import type { CapacitorConfig } from '@capacitor/cli';

// appId, androidScheme and hostname never change after the first APK is shared (ARCHITECTURE 17.1).
const config: CapacitorConfig = {
  appId: 'app.afterlight.game',
  appName: 'AFTERLIGHT',
  webDir: 'dist',
  android: { backgroundColor: '#080C16' },
  server: { androidScheme: 'https' },
  plugins: {
    // Immersive: the system bars are hidden and the page handles the remaining insets in CSS (ARCHITECTURE 20).
    // The web layer reads env(safe-area-inset-*) and the --safe-area-inset-* variables this mode injects (src/platform/web.ts).
    SystemBars: { insetsHandling: 'css', hidden: true, style: 'DARK', initialViewportFitValueHint: 'cover' },
  },
};

export default config;
