import { Injectable, NgZone } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { Storage } from '@ionic/storage-angular';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { filter } from 'rxjs/operators';
import { Network } from '../native/native';
import { ToastService } from '../toast/toast.service';
import { AlertService } from '../alert/alert.service';
import { ResultSyncService } from './result-sync.service';

/** Pages where the app is locked: no sync until the lab has logged in or entered the PIN. */
const LOCKED_ROUTES = ['/', '/enter-app-password', '/login', '/app-password', '/forgot-password'];
/**
 * Result forms. A form saves to the same storage that a sync writes, so automatic sync waits
 * until the lab leaves the form.
 */
const FORM_ROUTES = ['/dts-hiv-serology', '/dts-hiv-viralload', '/dbs-eid', '/rapid-hiv-recency-testing', '/covid-19'];
/** The shortest gap between two automatic syncs that the app's return to the front starts. */
export const MIN_RESUME_GAP_MS = 60 * 1000;

function routeOf(url: string): string {
  return url.split('?')[0].split('#')[0];
}

export function isLocked(url: string): boolean {
  return LOCKED_ROUTES.includes(routeOf(url));
}

export function isForm(url: string): boolean {
  const route = routeOf(url);
  return FORM_ROUTES.some(f => route === f || route.startsWith(f + '/'));
}

/**
 * Sends results saved on the phone without a tap on Sync All. It tries when the lab unlocks
 * the app, when the app comes back to the front, when the connection returns, and when the
 * lab leaves a result form. The Sync page stays for results this cannot send.
 */
@Injectable({ providedIn: 'root' })
export class AutoSyncService {
  private started = false;
  private lastTry = 0;
  /** The server said the app is too old. Said once per session, since every retry would say it again. */
  private versionToldOnce = false;

  constructor(
    private storage: Storage,
    private router: Router,
    private network: Network,
    private zone: NgZone,
    private toast: ToastService,
    private resultSync: ResultSyncService,
    private alerts: AlertService,
  ) { }

  start(): void {
    if (this.started) {
      return;
    }
    this.started = true;

    let previous = this.router.url;
    this.router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe((e: NavigationEnd) => {
      const current = e.urlAfterRedirects;
      // Unlocking the app, or leaving a result form, is a moment to send.
      if ((isLocked(previous) || isForm(previous)) && !isLocked(current) && !isForm(current)) {
        this.trySync(true);
      }
      previous = current;
    });
    this.network.onConnect().subscribe(() => this.trySync(true));
    if (Capacitor.isNativePlatform()) {
      App.addListener('resume', () => this.zone.run(() => this.trySync(false)));
    }
  }

  /**
   * Sends unsent results if the app is unlocked, online and not on a result form.
   *
   * @param always false limits the attempt to one a minute, for frequent triggers.
   */
  async trySync(always: boolean): Promise<void> {
    const url = this.router.url;
    if (this.network.type === 'none' || isLocked(url) || isForm(url) || this.resultSync.isSyncing) {
      return;
    }
    if (!always && Date.now() - this.lastTry < MIN_RESUME_GAP_MS) {
      return;
    }
    if (!(await this.storage.get('appPin')) || (await this.resultSync.unsentForms()).length === 0) {
      return;
    }
    this.lastTry = Date.now();
    try {
      const outcome = await this.resultSync.syncAll(false);
      if (outcome?.sent) {
        this.toast.presentToastWithOptions(
          outcome.sent === 1 ? '1 saved result synced.' : `${outcome.sent} saved results synced.`);
      }
      const stopped = outcome?.stopped?.status;
      if (stopped === 'auth-fail') {
        // The login no longer works, so no sync can succeed. Log out, as Sync All does.
        this.alerts.presentAlert('Alert', outcome!.reason || 'Log in again to send your saved results.');
        await this.storage.set('isLogOut', true);
        this.router.navigate(['/login']);
      } else if (stopped === 'version-failed' && !this.versionToldOnce) {
        this.versionToldOnce = true;
        this.alerts.presentAlert('Alert', outcome!.reason || 'Update the app to send your saved results.');
      }
      // Other failures stay quiet: the results stay on the Sync page, and its reminder still shows.
    } catch (e) {
      console.error('Automatic sync failed', e);
    }
  }
}
