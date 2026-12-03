import { Injectable, NgZone } from '@angular/core';
import { Observable, Subject } from 'rxjs';
import { App } from '@capacitor/app';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';
import { Network as CapNetwork } from '@capacitor/network';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { FileTransfer } from '@capacitor/file-transfer';
import { FileOpener } from '@capacitor-community/file-opener';
import { AppUpdate } from '@capawesome/capacitor-app-update';
import { NativeBiometric } from '@capgo/capacitor-native-biometric';

// Thin wrappers over the Capacitor plugins. They keep the names and calls the pages used with
// the Cordova plugins (network.type, appVersion.getVersionNumber(), faio.show() ...), so moving
// off Cordova did not mean rewriting each page.

/** Status bar and splash screen. Both reject in a browser, where neither exists. */
@Injectable({ providedIn: 'root' })
export class AppShell {
  // Dark icons on the light status bar, as 3.0.2 shows them on current Android (its
  // styleLightContent() call had no visible effect there).
  styleStatusBar(): Promise<void> {
    return StatusBar.setStyle({ style: Style.Light }).catch(() => { });
  }

  hideSplash(): Promise<void> {
    return SplashScreen.hide().catch(() => { });
  }
}

/** Connection state, as cordova-plugin-network-information reported it. */
@Injectable({ providedIn: 'root' })
export class Network {
  // 'none' when offline. The pages only ever compare it with 'none'.
  type = 'unknown';
  // Resolves once the first reading is in.
  readonly ready: Promise<void>;

  private connect$ = new Subject<void>();
  private disconnect$ = new Subject<void>();

  constructor(zone: NgZone) {
    // Android reports a network that is still connecting as e.g. {connected: false,
    // connectionType: 'cellular'}, so go by `connected`, not by the type.
    const typeOf = (s: { connected: boolean; connectionType: string }) => (s.connected ? s.connectionType : 'none');
    this.ready = CapNetwork.getStatus()
      .then(s => { this.type = typeOf(s); })
      .catch(() => { });
    CapNetwork.addListener('networkStatusChange', s => zone.run(() => {
      const wasOffline = this.type === 'none';
      this.type = typeOf(s);
      if (s.connected && wasOffline) {
        this.connect$.next();
      } else if (!s.connected && !wasOffline) {
        this.disconnect$.next();
      }
    }));
  }

  onConnect(): Observable<void> { return this.connect$.asObservable(); }
  onDisconnect(): Observable<void> { return this.disconnect$.asObservable(); }
}

@Injectable({ providedIn: 'root' })
export class AppVersion {
  // Rejects outside the Android app; callers fall back to the stored copy.
  async getVersionNumber(): Promise<string> {
    return (await App.getInfo()).version;
  }
}

/** Opens the app's Play Store listing. */
@Injectable({ providedIn: 'root' })
export class Market {
  open(packageName: string): Promise<void> {
    return AppUpdate.openAppStore({ androidPackageName: packageName });
  }
}

export interface BiometricPromptOptions {
  title?: string;
  subtitle?: string;
  description?: string;
  cancelButtonTitle?: string;
  fallbackButtonTitle?: string;
  // False lets the user fall back to the device PIN, as with cordova-plugin-fingerprint-aio.
  disableBackup?: boolean;
}

/** Fingerprint prompt, keeping the cordova-plugin-fingerprint-aio calls. */
@Injectable({ providedIn: 'root' })
export class FingerprintAIO {
  // Resolves with the biometry type, or rejects when the device has none enrolled.
  async isAvailable(_options?: { requireStrongBiometrics?: boolean }): Promise<string> {
    const result = await NativeBiometric.isAvailable({ useFallback: false });
    if (!result.isAvailable) {
      throw new Error('Biometrics not available');
    }
    return String(result.biometryType);
  }

  // Resolves when the user is verified; rejects when they cancel or fail.
  show(options: BiometricPromptOptions): Promise<void> {
    const text = (s?: string) => (s && s.trim() ? s : undefined);
    return NativeBiometric.verifyIdentity({
      title: text(options.title),
      subtitle: text(options.subtitle),
      description: text(options.description),
      negativeButtonText: text(options.cancelButtonTitle) || 'Cancel',
      useFallback: !options.disableBackup,
    });
  }
}

/**
 * Report PDFs, kept in app-specific external storage (Android/data/com.deforay.ept/files), the
 * same folder cordova-plugin-file called externalDataDirectory.
 */
@Injectable({ providedIn: 'root' })
export class ReportFiles {
  async createDirectory(path: string): Promise<void> {
    try {
      await Filesystem.mkdir({ path, directory: Directory.External, recursive: true });
    } catch (e) {
      // Already there.
    }
  }

  // Downloads url into folder/fileName and opens it in the device's PDF viewer.
  async downloadAndOpen(url: string, folder: string, fileName: string): Promise<void> {
    // The name comes from the server: keep only its last segment and plain characters, so a
    // name with ../ cannot write outside the reports folder.
    const base = String(fileName).split(/[\\/]/).pop()?.replace(/[^\w.\- ]/g, '_') || '';
    const safeName = base.replace(/^\.+/, '') || `report-${Date.now()}.pdf`;
    const path = `${folder}/${safeName}`;
    await this.createDirectory(folder);
    const { uri } = await Filesystem.getUri({ path, directory: Directory.External });
    await FileTransfer.downloadFile({ url, path: uri });
    await FileOpener.open({ filePath: uri, contentType: 'application/pdf' });
  }
}
