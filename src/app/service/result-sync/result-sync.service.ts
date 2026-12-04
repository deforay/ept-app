import { Injectable } from '@angular/core';
import { Storage } from '@ionic/storage-angular';
import * as _ from 'lodash';
import { syncDataLimit } from '../constant';
import { CrudServiceService } from '../crud/crud-service.service';
import { Events } from '../events/events.service';
import { ReminderService } from '../reminders/reminder.service';

/** Published with the number of results sent, after a sync sends at least one. */
export const RESULTS_SYNCED = 'results:synced';

export interface SyncOutcome {
  /** Unsent results on the phone when the sync started. */
  total: number;
  /** Results the server accepted. */
  sent: number;
  /** The answer that stopped the sync early: auth-fail, version-failed, offline or an error. */
  stopped: any | null;
  /** The server's message, if it gave one. */
  reason: string;
}

/**
 * Sends the results saved on the phone to the ePT server. The Sync page and automatic sync
 * both use it, and only one sync runs at a time.
 */
@Injectable({ providedIn: 'root' })
export class ResultSyncService {
  private running: Promise<SyncOutcome | null> | null = null;

  constructor(
    private storage: Storage,
    private crud: CrudServiceService,
    private events: Events,
    private reminders: ReminderService,
  ) { }

  get isSyncing(): boolean {
    return this.running !== null;
  }

  /** The results saved on the phone for the logged-in account and not yet sent. */
  async unsentForms(): Promise<any[]> {
    const [login, localForms] = await Promise.all([
      this.storage.get('participantLogin'),
      this.storage.get('localShipmentForm'),
    ]);
    if (!login?.id) {
      return [];
    }
    return (localForms ?? []).find((f: any) => f.loginID == login.id)?.shipmentArray ?? [];
  }

  /**
   * Sends every unsent result, in batches of syncDataLimit, one batch at a time. Returns
   * null when a sync is already running or nothing is unsent.
   *
   * @param showLoader show "Please wait" during each request, as Sync All does.
   */
  syncAll(showLoader: boolean): Promise<SyncOutcome | null> {
    if (this.running) {
      return Promise.resolve(null);
    }
    this.running = this.send(showLoader).finally(() => { this.running = null; });
    return this.running;
  }

  private async send(showLoader: boolean): Promise<SyncOutcome | null> {
    const [login, appVersion] = await Promise.all([
      this.storage.get('participantLogin'),
      this.storage.get('appVersionNumber'),
    ]);
    const forms = await this.unsentForms();
    if (!login?.authToken || forms.length === 0) {
      return null;
    }

    const outcome: SyncOutcome = { total: forms.length, sent: 0, stopped: null, reason: '' };
    for (const batch of _.chunk(forms, syncDataLimit)) {
      const body = { authToken: login.authToken, appVersion, syncType: 'group', data: batch };
      let result: any;
      try {
        result = showLoader
          ? await this.crud.postData('/api/shipments/save-form', body)
          : await this.crud.postDataWithoutLoader('/api/shipments/save-form', body);
      } catch {
        outcome.stopped = { status: 'error' };
        break;
      }
      if ((result?.status == 'success' || result?.status == 'failure') && Array.isArray(result.data)) {
        if (result.message) {
          outcome.reason = result.message;
        }
        // Count only results from this batch, so an odd answer cannot inflate the count.
        const inBatch = new Map(batch.map((f: any) => [String(f.mapId), f]));
        const accepted = result.data
          .filter((r: any) => r?.status == 'success' && r.data?.mapId != null && inBatch.has(String(r.data.mapId)))
          .map((r: any) => inBatch.get(String(r.data.mapId)));
        outcome.sent += await this.removeSent(login.id, accepted);
      } else {
        // auth-fail, version-failed, offline or an unreadable answer: later batches would fail the same way.
        outcome.stopped = result ?? { status: 'error' };
        if (result?.message) {
          outcome.reason = result.message;
        }
        break;
      }
    }

    if (outcome.sent > 0) {
      this.reminders.refresh();
      this.events.publish(RESULTS_SYNCED, outcome.sent);
    }
    return outcome;
  }

  /**
   * Removes sent results from the phone, after each batch, so a later batch that hangs or
   * fails cannot make them count as unsent again. Reads storage fresh, and removes a result
   * only if it is still the version that was sent: a result the lab saved again during the
   * sync stays, to be sent next time. Returns how many results the server accepted.
   */
  private async removeSent(loginId: unknown, accepted: any[]): Promise<number> {
    if (accepted.length === 0) {
      return 0;
    }
    const sentVersions = new Map(accepted.map(f => [String(f.mapId), JSON.stringify(f)]));
    const localForms = (await this.storage.get('localShipmentForm')) ?? [];
    const entry = localForms.find((f: any) => f.loginID == loginId);
    if (entry) {
      entry.shipmentArray = (entry.shipmentArray ?? []).filter(
        (f: any) => sentVersions.get(String(f.mapId)) !== JSON.stringify(f));
      await this.storage.set('localShipmentForm', localForms);
    }
    return accepted.length;
  }
}
