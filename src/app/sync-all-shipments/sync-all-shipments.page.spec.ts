import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { Storage } from '@ionic/storage-angular';

import { testProviders } from '../../testing/test-providers';
import { CrudServiceService } from '../service/crud/crud-service.service';
import { AlertService } from '../service/providers';
import { SyncAllShipmentsPageModule } from './sync-all-shipments.module';
import { SyncAllShipmentsPage } from './sync-all-shipments.page';

describe('SyncAllShipmentsPage', () => {
  let component: SyncAllShipmentsPage;
  let fixture: ComponentFixture<SyncAllShipmentsPage>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [SyncAllShipmentsPageModule],
      providers: testProviders,
    }).compileComponents();

    fixture = TestBed.createComponent(SyncAllShipmentsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('syncShipments', () => {
    let posts: any[];
    let answers: any[];
    let alerts: any[][];
    let storage: Storage;

    /** Answers a group save for the given mapIds, failing the ones in `fail`. */
    const groupAnswer = (mapIds: string[], fail: string[] = []) => ({
      status: fail.length ? 'failure' : 'success',
      data: mapIds.map(mapId => ({ status: fail.includes(mapId) ? 'fail' : 'success', data: { mapId } })),
    });

    function setUnsent(mapIds: string[]) {
      component.localStorageUnSyncedArray = mapIds.map(mapId => ({ mapId }));
      component.localShipmentArray = [{ loginID: '1', shipmentArray: component.localStorageUnSyncedArray }];
      component.existingLabIndex = 0;
    }

    beforeEach(() => {
      posts = [];
      answers = [];
      alerts = [];
      storage = TestBed.inject(Storage);
      const crud = TestBed.inject(CrudServiceService);
      spyOn(crud, 'postData').and.callFake(async (_url: string, body: any) => {
        posts.push(body);
        const answer = answers.shift();
        if (answer instanceof Error) {
          throw answer;
        }
        return typeof answer === 'function' ? answer(body) : answer;
      });
      spyOn(TestBed.inject(AlertService), 'presentAlert').and.callFake(async (...args: any[]) => { alerts.push(args); });
    });

    it('sends 9 results in 2 batches', async () => {
      const ids = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
      setUnsent(ids);
      answers = [(b: any) => groupAnswer(b.data.map((f: any) => f.mapId)), (b: any) => groupAnswer(b.data.map((f: any) => f.mapId))];
      await component.syncShipments();
      expect(posts.map(p => p.data.length)).toEqual([5, 4]);
      expect(component.localStorageUnSyncedArray).toEqual([]);
      expect(alerts[0][0]).toBe('Success');
      expect(alerts[0][1]).toBe('9 results synced.');
    });

    it('keeps only the rejected results when the server answers failure', async () => {
      setUnsent(['1', '2', '3']);
      answers = [groupAnswer(['1', '2', '3'], ['2'])];
      await component.syncShipments();
      expect(component.localStorageUnSyncedArray).toEqual([{ mapId: '2' }]);
      expect((await storage.get('localShipmentForm'))[0].shipmentArray).toEqual([{ mapId: '2' }]);
      expect(alerts[0][1]).toBe('2 results synced. 1 result not synced. Try again later.');
    });

    it('keeps the results of a batch that could not be sent', async () => {
      setUnsent(['1', '2', '3', '4', '5', '6']);
      answers = [(b: any) => groupAnswer(b.data.map((f: any) => f.mapId)), new Error('offline')];
      await component.syncShipments();
      expect(component.localStorageUnSyncedArray).toEqual([{ mapId: '6' }]);
      expect(alerts[0][1]).toBe('5 results synced. 1 result not synced. Try again later.');
    });

    it('stops and logs out on auth-fail', async () => {
      setUnsent(['1', '2', '3', '4', '5', '6']);
      answers = [{ status: 'auth-fail', message: 'Log in again' }];
      await component.syncShipments();
      expect(posts.length).toBe(1);
      expect(component.localStorageUnSyncedArray.length).toBe(6);
      expect(alerts[0]).toEqual(['Alert', 'Log in again']);
      expect(await storage.get('isLogOut')).toBeTrue();
    });

    it('shows the server message when nothing is sent', async () => {
      setUnsent(['1']);
      answers = [{ status: 'version-failed', message: 'Update the app' }];
      await component.syncShipments();
      expect(alerts[0]).toEqual(['Alert', 'Update the app']);
    });
  });
});
