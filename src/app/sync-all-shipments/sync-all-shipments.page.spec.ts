import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { Storage } from '@ionic/storage-angular';

import { testProviders } from '../../testing/test-providers';
import { ResultSyncService } from '../service/result-sync/result-sync.service';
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
    let alerts: any[][];
    let outcome: any;

    beforeEach(() => {
      alerts = [];
      spyOn(TestBed.inject(ResultSyncService), 'syncAll').and.callFake(async () => outcome);
      spyOn(TestBed.inject(AlertService), 'presentAlert').and.callFake(async (...args: any[]) => { alerts.push(args); });
    });

    it('reports a full sync', async () => {
      outcome = { total: 9, sent: 9, stopped: null, reason: '' };
      await component.syncShipments();
      expect(alerts[0]).toEqual(['Success', '9 results synced.', 'syncProcessAlert']);
    });

    it('reports a partial sync with the server reason', async () => {
      outcome = { total: 3, sent: 2, stopped: null, reason: 'Shipment closed' };
      await component.syncShipments();
      expect(alerts[0][1]).toBe('2 results synced. 1 result not synced. Shipment closed');
      outcome = { total: 6, sent: 5, stopped: { status: 'error' }, reason: '' };
      await component.syncShipments();
      expect(alerts[1][1]).toBe('5 results synced. 1 result not synced. Try again later.');
    });

    it('logs out on auth-fail', async () => {
      outcome = { total: 1, sent: 0, stopped: { status: 'auth-fail' }, reason: 'Log in again' };
      await component.syncShipments();
      expect(alerts[0]).toEqual(['Alert', 'Log in again']);
      expect(await TestBed.inject(Storage).get('isLogOut')).toBeTrue();
    });

    it('shows nothing when no sync ran', async () => {
      outcome = null;
      await component.syncShipments();
      expect(alerts.length).toBe(0);
    });
  });
});
