import { Provider, EnvironmentProviders, provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { NgForm } from '@angular/forms';
import { provideIonicAngular } from '@ionic/angular';
import { Storage } from '@ionic/storage-angular';
import { EMPTY } from 'rxjs';

import { AppVersion } from '@awesome-cordova-plugins/app-version/ngx';
import { Market } from '@awesome-cordova-plugins/market/ngx';
import { AndroidPermissions } from '@awesome-cordova-plugins/android-permissions/ngx';
import { Network } from '@awesome-cordova-plugins/network/ngx';
import { File } from '@awesome-cordova-plugins/file/ngx';
import { FileTransfer } from '@awesome-cordova-plugins/file-transfer/ngx';
import { FileOpener } from '@awesome-cordova-plugins/file-opener/ngx';
import { InAppBrowser } from '@awesome-cordova-plugins/in-app-browser/ngx';
import { FingerprintAIO } from '@awesome-cordova-plugins/fingerprint-aio/ngx';
import { StatusBar } from '@awesome-cordova-plugins/status-bar/ngx';
import { SplashScreen } from '@awesome-cordova-plugins/splash-screen/ngx';

import { CrudServiceService } from '../app/service/crud/crud-service.service';
import { NetworkService } from '../app/service/network.service';
import { LocalShipmentFormService } from '../app/service/localShipmentForm/local-shipment-form.service';
import { ToastService, LoaderService, AlertService, CommonService } from '../app/service/providers';
import { AppUpdateService } from '../app/service/app-update/app-update.service';

/**
 * Stand-ins for the Cordova plugins. Karma runs in a plain browser where the
 * native side does not exist, so each stub covers only the members the app
 * touches and answers with an empty result.
 */
const resolved = () => Promise.resolve(undefined);

const nativeStubs: Provider[] = [
  { provide: AppVersion, useValue: { getVersionNumber: () => Promise.resolve('0.0.0') } },
  { provide: Market, useValue: { open: resolved } },
  { provide: AndroidPermissions, useValue: { checkPermission: resolved, requestPermission: resolved, PERMISSION: {} } },
  { provide: Network, useValue: { type: 'wifi', onConnect: () => EMPTY, onDisconnect: () => EMPTY } },
  { provide: File, useValue: { externalDataDirectory: '', checkDir: resolved, createDir: resolved } },
  { provide: FileTransfer, useValue: { create: () => ({ download: resolved }) } },
  { provide: FileOpener, useValue: { open: resolved } },
  { provide: InAppBrowser, useValue: { create: () => ({ on: () => EMPTY, close: () => {} }) } },
  { provide: FingerprintAIO, useValue: { isAvailable: resolved, show: resolved } },
  { provide: StatusBar, useValue: { styleDefault: () => {}, styleLightContent: () => {} } },
  { provide: SplashScreen, useValue: { hide: () => {} } },
  { provide: Storage, useFactory: storageStub },
];

/**
 * In-memory Storage, seeded with a signed-in participant because every page
 * after login reads 'participantLogin' on construction. A fresh instance per
 * TestBed keeps writes from leaking between specs.
 */
function storageStub() {
  const data = new Map<string, unknown>([
    ['participantLogin', { id: '1', name: 'Test Participant', authToken: 'test-token' }],
  ]);
  return {
    create: resolved,
    get: (key: string) => Promise.resolve(data.has(key) ? data.get(key) : null),
    set: (key: string, value: unknown) => Promise.resolve(void data.set(key, value)),
    remove: (key: string) => Promise.resolve(void data.delete(key)),
  };
}

/**
 * Reports no update, so pages that show the update notice never reach for the network. The
 * update service's own spec swaps the real class back in.
 */
const appUpdateStub: Provider = {
  provide: AppUpdateService,
  useFactory: () => ({
    dismissed: false,
    installedVersion: () => Promise.resolve('0.0.0'),
    newerPublishedVersion: () => Promise.resolve(null),
  }),
};

/** Everything AppModule provides, with native plugins and HTTP replaced by test doubles. */
export const testProviders: (Provider | EnvironmentProviders)[] = [
  // The app bootstraps with zone-based change detection (main.ts); test the same way rather
  // than under TestBed's zoneless default.
  provideZoneChangeDetection(),
  provideIonicAngular(),
  provideHttpClient(),
  provideHttpClientTesting(),
  provideRouter([]),
  provideNoopAnimations(),
  ...nativeStubs,
  CrudServiceService,
  NetworkService,
  LocalShipmentFormService,
  ToastService,
  LoaderService,
  AlertService,
  CommonService,
  NgForm,
  appUpdateStub,
];
