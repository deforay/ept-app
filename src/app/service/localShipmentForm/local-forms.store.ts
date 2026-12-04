import { Injectable } from '@angular/core';
import { Storage } from '@ionic/storage-angular';

/**
 * The one way to change 'localShipmentForm', the results saved on the phone and not yet
 * sent. Saving a form and syncing can now run at the same time, and each reads the list,
 * changes it and writes it back. Running those changes one at a time means neither write
 * undoes the other.
 */
@Injectable({ providedIn: 'root' })
export class LocalFormsStore {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private storage: Storage) { }

  /** Reads the list, applies `change`, and writes the result, after every earlier change. */
  update(change: (forms: any[]) => any[] | Promise<any[]>): Promise<void> {
    const run = this.queue.then(async () => {
      const forms = (await this.storage.get('localShipmentForm')) ?? [];
      await this.storage.set('localShipmentForm', await change(forms));
    });
    // A failed change must not block the ones after it.
    this.queue = run.catch(() => undefined);
    return run;
  }

  /** Removes the results for these mapIds of one login, whatever version is stored. */
  removeMapIds(loginId: unknown, mapIds: (string | number)[]): Promise<void> {
    const ids = new Set(mapIds.map(String));
    return this.update(forms => {
      const entry = forms.find((f: any) => f.loginID == loginId);
      if (entry) {
        entry.shipmentArray = (entry.shipmentArray ?? []).filter((f: any) => !ids.has(String(f.mapId)));
      }
      return forms;
    });
  }
}
