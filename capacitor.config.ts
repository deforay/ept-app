import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.deforay.ept',
  appName: 'e-PT',
  webDir: 'www',
  server: {
    // The Cordova builds (3.0.2 and earlier) served the app from http://localhost through
    // cordova-plugin-ionic-webview. Ionic Storage keeps the login, PIN and unsynced shipment
    // forms in that origin's IndexedDB, so the origin must not change: with Capacitor's
    // default of https, an upgraded install would start empty.
    androidScheme: 'http',
    hostname: 'localhost',
  },
  plugins: {
    SplashScreen: {
      // AppComponent hides it once the platform is ready.
      launchAutoHide: false,
      backgroundColor: '#FFFFFF',
    },
  },
};

export default config;
