import type { CapacitorConfig } from '@capacitor/cli';

// appId, androidScheme and hostname never change after the first APK is shared (ARCHITECTURE 17.1).
const config: CapacitorConfig = {
  appId: 'app.afterlight.game',
  appName: 'AFTERLIGHT',
  webDir: 'dist',
  android: { backgroundColor: '#080C16' },
  server: { androidScheme: 'https' },
};

export default config;
