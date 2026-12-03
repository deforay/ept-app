import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { lastValueFrom, timeout } from 'rxjs';
import { AppVersion } from '../native/native';
import { Storage } from '@ionic/storage-angular';
import { Capacitor, PluginListenerHandle } from '@capacitor/core';
import {
  AppUpdate,
  AppUpdateAvailability,
  AppUpdateResultCode,
  FlexibleUpdateInstallStatus,
} from '@capawesome/capacitor-app-update';

// The version published on Google Play, kept in docs/version.json on main and served by the
// repository's GitHub Pages site. Raise it by hand once a release is live on Play, so the app
// never points users at a build they cannot install yet.
const PUBLISHED_VERSION_URL = 'https://deforay.github.io/ept-app/version.json';
export const PLAY_STORE_PACKAGE = 'com.deforay.ept';
export const PLAY_STORE_URL = `https://play.google.com/store/apps/details?id=${PLAY_STORE_PACKAGE}`;

@Injectable({ providedIn: 'root' })
export class AppUpdateService {
  // Dismissing the notice hides it until the app is started again.
  dismissed = false;

  constructor(private http: HttpClient, private appVersion: AppVersion, private storage: Storage) { }

  // Asked of the device each time: the stored copy is written after start-up, so right after
  // an update it can still hold the previous version.
  async installedVersion(): Promise<string | null> {
    try {
      return await this.appVersion.getVersionNumber();
    } catch (e) {
      return await this.storage.get('appVersionNumber');
    }
  }

  // The published version when it is newer than the one installed; null otherwise, and
  // whenever the file cannot be read, so being offline shows nothing.
  async newerPublishedVersion(installed: string | null): Promise<string | null> {
    if (!installed) {
      return null;
    }
    try {
      const published: any = await lastValueFrom(
        this.http.get(PUBLISHED_VERSION_URL, { params: { t: String(Date.now()) } }).pipe(timeout(8000))
      );
      const latest = published && typeof published.latest === 'string' ? published.latest : null;
      return latest && isVersionBelow(installed, latest) ? latest : null;
    } catch (e) {
      return null;
    }
  }
}

export interface PlayUpdateEvent { status: string; bytes: number; total: number; }

// Google Play in-app updates, through @capawesome/capacitor-app-update. Only a Play install
// gets an answer; anywhere else these fail and the caller uses the published version.
const INSTALL_STATUS: Record<number, string> = {
  [FlexibleUpdateInstallStatus.PENDING]: 'pending',
  [FlexibleUpdateInstallStatus.DOWNLOADING]: 'downloading',
  [FlexibleUpdateInstallStatus.DOWNLOADED]: 'downloaded',
  [FlexibleUpdateInstallStatus.INSTALLING]: 'installing',
  [FlexibleUpdateInstallStatus.INSTALLED]: 'installed',
  [FlexibleUpdateInstallStatus.FAILED]: 'failed',
  [FlexibleUpdateInstallStatus.CANCELED]: 'canceled',
};

let progressListener: PluginListenerHandle | undefined;

export const playUpdates = {
  // 'ready' when an update was already downloaded, 'downloading' while one is still coming
  // down, 'available' when Play offers one to download in the background, null otherwise.
  async state(): Promise<'available' | 'downloading' | 'ready' | null> {
    if (Capacitor.getPlatform() !== 'android') {
      return null;
    }
    try {
      const info = await AppUpdate.getAppUpdateInfo();
      if (info.installStatus === FlexibleUpdateInstallStatus.DOWNLOADED) {
        return 'ready';
      }
      // A download started before the app was restarted is still running.
      if ([FlexibleUpdateInstallStatus.PENDING, FlexibleUpdateInstallStatus.DOWNLOADING,
        FlexibleUpdateInstallStatus.INSTALLING].includes(info.installStatus as FlexibleUpdateInstallStatus)) {
        return 'downloading';
      }
      return info.updateAvailability === AppUpdateAvailability.UPDATE_AVAILABLE && info.flexibleUpdateAllowed
        ? 'available' : null;
    } catch (e) {
      return null;
    }
  },

  // Asks Play to download the update in the background; progress arrives through onEvent.
  start(onEvent: (e: PlayUpdateEvent) => void, onError: (e: any) => void) {
    this.listen(onEvent, onError)
      .then(() => AppUpdate.startFlexibleUpdate())
      .then(result => {
        // The user turned down Play's prompt, or Play could not start the download.
        if (result.code !== AppUpdateResultCode.OK) {
          onEvent({ status: 'canceled', bytes: 0, total: 0 });
        }
      })
      .catch(onError);
  },

  // Follows a download already under way. Only one listener is kept.
  async listen(onEvent: (e: PlayUpdateEvent) => void, onError: (e: any) => void): Promise<void> {
    try {
      await progressListener?.remove();
      progressListener = await AppUpdate.addListener('onFlexibleUpdateStateChange', state => onEvent({
        status: INSTALL_STATUS[state.installStatus] || 'unknown',
        bytes: state.bytesDownloaded || 0,
        total: state.totalBytesToDownload || 0,
      }));
    } catch (e) {
      onError(e);
    }
  },

  complete(): Promise<void> {
    return AppUpdate.completeFlexibleUpdate();
  },
};

export function isVersionBelow(current: string, other: string): boolean {
  const parse = (v: string) => String(v || '').replace(/^v/i, '').split('.').map(p => parseInt(p, 10) || 0);
  const a = parse(current), b = parse(other);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] || 0, y = b[i] || 0;
    if (x !== y) { return x < y; }
  }
  return false;
}
