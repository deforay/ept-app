import { TestBed } from '@angular/core/testing';
import { Storage } from '@ionic/storage-angular';

import { testProviders } from '../../../testing/test-providers';
import { CrudServiceService } from '../crud/crud-service.service';
import { Events } from '../events/events.service';
import { BATCH_TIMEOUT_MS, ResultSyncService, RESULTS_SYNCED } from './result-sync.service';
import { LocalFormsStore } from '../localShipmentForm/local-forms.store';
import { isForm, isLocked } from './auto-sync.service';

describe('ResultSyncService', () => {
  let service: ResultSyncService;
  let storage: Storage;
  let posts: any[];
  let answers: any[];

  /** Answers a group save for the given mapIds, failing the ones in `fail`. */
  const groupAnswer = (mapIds: string[], fail: string[] = []) => ({
    status: fail.length ? 'failure' : 'success',
    data: mapIds.map(mapId => ({ status: fail.includes(mapId) ? 'fail' : 'success', data: { mapId } })),
  });
  const acceptAll = (b: any) => groupAnswer(b.data.map((f: any) => f.mapId));

  async function setUnsent(mapIds: string[]) {
    await storage.set('localShipmentForm', [{ loginID: '1', shipmentArray: mapIds.map(mapId => ({ mapId })) }]);
  }
  const stored = async () => (await storage.get('localShipmentForm'))[0].shipmentArray;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: testProviders });
    service = TestBed.inject(ResultSyncService);
    storage = TestBed.inject(Storage);
    posts = [];
    answers = [];
    const fake = async (_url: string, body: any) => {
      posts.push(body);
      const answer = answers.shift();
      if (answer instanceof Error) {
        throw answer;
      }
      return typeof answer === 'function' ? answer(body) : answer;
    };
    const crud = TestBed.inject(CrudServiceService);
    spyOn(crud, 'postData').and.callFake(fake);
    spyOn(crud, 'postDataWithoutLoader').and.callFake(fake);
  });

  it('sends 9 results in 2 batches and publishes the count', async () => {
    await setUnsent(['1', '2', '3', '4', '5', '6', '7', '8', '9']);
    answers = [acceptAll, acceptAll];
    let published: number | undefined;
    TestBed.inject(Events).subscribe(RESULTS_SYNCED, (n: number) => { published = n; });
    const outcome = await service.syncAll(true);
    expect(posts.map(p => p.data.length)).toEqual([5, 4]);
    expect(posts[0].authToken).toBe('test-token');
    expect(outcome).toEqual({ total: 9, sent: 9, stopped: null, reason: '' });
    expect(await stored()).toEqual([]);
    expect(published).toBe(9);
  });

  it('keeps only the rejected results when the server answers failure', async () => {
    await setUnsent(['1', '2', '3']);
    answers = [{ ...groupAnswer(['1', '2', '3'], ['2']), message: 'Shipment closed' }];
    const outcome = await service.syncAll(false);
    expect(await stored()).toEqual([{ mapId: '2' }]);
    expect(outcome!.sent).toBe(2);
    expect(outcome!.reason).toBe('Shipment closed');
  });

  it('saves accepted results before the next batch, and keeps the batch that failed', async () => {
    await setUnsent(['1', '2', '3', '4', '5', '6']);
    let storedDuringBatch2: any;
    answers = [acceptAll, async () => { storedDuringBatch2 = await stored(); throw new Error('offline'); }];
    const outcome = await service.syncAll(true);
    expect(storedDuringBatch2).toEqual([{ mapId: '6' }]);
    expect(await stored()).toEqual([{ mapId: '6' }]);
    expect(outcome!.stopped).toEqual({ status: 'error' });
  });

  it('keeps a result the lab saved again during the sync', async () => {
    await setUnsent(['1', '2']);
    answers = [async (b: any) => {
      // The lab edits result 1 while the batch is on its way.
      await storage.set('localShipmentForm', [{ loginID: '1', shipmentArray: [{ mapId: '1', edited: true }, { mapId: '2' }] }]);
      return acceptAll(b);
    }];
    await service.syncAll(false);
    expect(await stored()).toEqual([{ mapId: '1', edited: true }]);
  });

  it('counts only results that were in the batch', async () => {
    await setUnsent(['1', '2', '3']);
    answers = [{ status: 'success', data: [
      { status: 'success', data: { mapId: '1' } },
      { status: 'success', data: { mapId: '99' } },
      { status: 'success', data: {} },
    ] }];
    const outcome = await service.syncAll(true);
    expect(outcome!.sent).toBe(1);
    expect(await stored()).toEqual([{ mapId: '2' }, { mapId: '3' }]);
  });

  it('counts a result once when the answer lists it twice', async () => {
    await setUnsent(['1', '2', '3']);
    answers = [{ status: 'success', data: [
      { status: 'success', data: { mapId: '1' } },
      { status: 'success', data: { mapId: '1' } },
      { status: 'success', data: { mapId: '2' } },
      { status: 'success', data: { mapId: '3' } },
    ] }];
    expect((await service.syncAll(true))!.sent).toBe(3);
  });

  it('gives up on a batch that never answers, and keeps its results', async () => {
    jasmine.clock().install();
    try {
      await setUnsent(['1']);
      answers = [() => new Promise(() => undefined)];
      const run = service.syncAll(false);
      await new Promise(r => queueMicrotask(() => r(null)));
      for (let i = 0; i < 20 && posts.length === 0; i++) {
        await Promise.resolve();
      }
      jasmine.clock().tick(BATCH_TIMEOUT_MS + 1);
      const outcome = await run;
      expect(outcome!.stopped).toEqual({ status: 'error' });
      expect(service.isSyncing).toBeFalse();
      expect((await stored()).length).toBe(1);
    } finally {
      jasmine.clock().uninstall();
    }
  });

  it('keeps a result saved while a batch is removed', async () => {
    await setUnsent(['1']);
    const store = TestBed.inject(LocalFormsStore);
    answers = [(b: any) => {
      // A save that starts while the sync is about to write.
      store.update(forms => { forms[0].shipmentArray.push({ mapId: '7' }); return forms; });
      return acceptAll(b);
    }];
    await service.syncAll(false);
    expect(await stored()).toEqual([{ mapId: '7' }]);
  });

  it('stops at auth-fail', async () => {
    await setUnsent(['1', '2', '3', '4', '5', '6']);
    answers = [{ status: 'auth-fail', message: 'Log in again' }];
    const outcome = await service.syncAll(true);
    expect(posts.length).toBe(1);
    expect(outcome!.stopped.status).toBe('auth-fail');
    expect(outcome!.reason).toBe('Log in again');
    expect((await stored()).length).toBe(6);
  });

  it('runs one sync at a time and does nothing when no result is unsent', async () => {
    expect(await service.syncAll(true)).toBeNull();
    await setUnsent(['1']);
    let release!: () => void;
    answers = [() => new Promise(r => { release = () => r(groupAnswer(['1'])); })];
    const first = service.syncAll(false);
    await new Promise(r => setTimeout(r));
    expect(service.isSyncing).toBeTrue();
    expect(await service.syncAll(true)).toBeNull();
    release();
    expect((await first)!.sent).toBe(1);
    expect(service.isSyncing).toBeFalse();
    expect(posts.length).toBe(1);
  });
});

describe('automatic sync routes', () => {
  it('waits while the app is locked or a result form is open', () => {
    expect(isLocked('/')).toBeTrue();
    expect(isLocked('/enter-app-password')).toBeTrue();
    expect(isLocked('/all-pt-schemes')).toBeFalse();
    expect(isForm('/dts-hiv-serology')).toBeTrue();
    expect(isForm('/dbs-eid?x=1')).toBeTrue();
    expect(isForm('/sync-all-shipments')).toBeFalse();
  });
});
