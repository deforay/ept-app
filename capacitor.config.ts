import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.deforay.ept',
  appName: 'ePT',
  webDir: 'www',
  server: {
    // The Cordova builds (3.0.2 and earlier) served the app from https://localhost (cordova-android's
    // own asset loader; checked on an emulator). Ionic Storage keeps the login, PIN and unsynced
    // shipment forms in that origin's IndexedDB, so the origin must stay exactly the same: with
    // http, an upgraded install opens on the login screen with every unsynced form gone.
    androidScheme: 'https',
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
