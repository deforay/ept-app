import {
  Component,
  OnInit,
  ChangeDetectionStrategy
} from '@angular/core';
import * as _ from 'lodash';
import {
  Storage
} from '@ionic/storage-angular';
import {
  Router
} from '@angular/router';
import {
  ModalController
} from '@ionic/angular';
import { Events } from '../service/events/events.service';
import {
  LoaderService,
  AlertService
} from '../../app/service/providers';
import {
  CrudServiceService
} from '../../app/service/crud/crud-service.service';
import {
  LoadingController
} from '@ionic/angular';
import { Network } from '../service/native/native';
import { ResultSyncService, RESULTS_SYNCED } from '../service/result-sync/result-sync.service';

@Component({
  standalone: false,
  selector: 'app-sync-all-shipments',
  templateUrl: './sync-all-shipments.page.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./sync-all-shipments.page.scss'],
})
export class SyncAllShipmentsPage implements OnInit {

  localStorageShipmentArray: any = [];
  localStorageUnSyncedArray: any = [];
  localShipmentArray: any = [];
  existingLabIndex: any;
  loginID: any;
  shippingsUnsyncedArray: any = [];
  authToken: any;
  appVersionNumber: any;
  TestFormArray: any;
  localStorageSelectedFormArray: any = [];
  isViewOnlyAccess: boolean;
  shipmentArray:any=[];
networkType: string;
  constructor(private storage: Storage,public events:Events, public network: Network,
private router: Router, public modalController: ModalController,
    public LoaderService: LoaderService, public CrudServiceService: CrudServiceService, public alertService: AlertService, public loadingCtrl: LoadingController,
    private resultSync: ResultSyncService) {

    this.storage.get('participantLogin').then((partiLoginResult) => {
      if (partiLoginResult.id) {
        this.loginID = partiLoginResult.id;
      }
      if (partiLoginResult.authToken) {
        this.authToken = partiLoginResult.authToken;
      }
      this.isViewOnlyAccess = partiLoginResult.viewOnlyAccess;
    })
    this.storage.get('appVersionNumber').then((appVersionNumber) => {
      if (appVersionNumber) {
        this.appVersionNumber = appVersionNumber;
      }
    })
  }

  /** Reloads the list when automatic sync sends results while this page is open. */
  private onSynced = () => { this.loadUnsynced(); };

  ngOnInit() {
    this.events.subscribe(RESULTS_SYNCED, this.onSynced);
  }

  ngOnDestroy() {
    this.events.unsubscribe(RESULTS_SYNCED, this.onSynced);
  }

  /** True while a sync runs, so Sync All is disabled. */
  get isSyncing(): boolean {
    return this.resultSync.isSyncing;
  }

  ionViewWillEnter() {
    this.networkType = this.network.type;
     // Offline event
    this.events.subscribe("network:offline", (data) => {
      this.networkType = this.network.type;
    });

    // Online event
    this.events.subscribe("network:online", () => {
      this.networkType = this.network.type;
    });
    this.loadUnsynced();
  }

  /** Lists the results saved on the phone and not yet sent. */
  loadUnsynced() {
    // Read the login first: when a reminder opens this page directly, the constructor's
    // read of it may not have finished.
    Promise.all([this.storage.get('participantLogin'), this.storage.get('shipmentArray')]).then(([partiLoginResult, shipmentArray]) => {
      if (partiLoginResult?.id) {
        this.loginID = partiLoginResult.id;
      }
      if (shipmentArray?.length) {
        this.shipmentArray = shipmentArray;
      }
      this.storage.get('localShipmentForm').then((localShipmentForm) => {

        this.localStorageUnSyncedArray = [];
        this.shippingsUnsyncedArray = [];
  
        if (localShipmentForm?.length) {
          this.localShipmentArray = localShipmentForm;
  
          this.existingLabIndex = _.findIndex(localShipmentForm, {
            loginID: this.loginID
          });
  
          if (this.existingLabIndex != -1) {
            this.localStorageUnSyncedArray = localShipmentForm[this.existingLabIndex].shipmentArray;
  
            localShipmentForm[this.existingLabIndex].shipmentArray.forEach((localShipment, index) => {
              this.shipmentArray.forEach((shipmentAPI, index) => {
                if (shipmentAPI.mapId == localShipment.mapId) {
                  shipmentAPI.isSynced = "false";
                }
              })
            })
            console.log(this.localStorageUnSyncedArray);
            this.shippingsUnsyncedArray=[];
            this.shippingsUnsyncedArray = this.shipmentArray.filter(
              item => item.isSynced == 'false');
          } else {}
        }
      })
    })
  }

  goBack() {
    this.router.navigate(['/all-pt-schemes']);
  }


  async goToTestForm(item, isView) {

    const element = await this.loadingCtrl.getTop();

    if (element && element.dismiss) {
      element.dismiss();
    }

    const loading = await this.loadingCtrl.create({
      spinner: 'dots',
      mode: 'ios',
      message: 'Please wait',
    });

    await loading.present();


    if (isView == undefined) {
      isView = "false"
    }
    this.storage.get('shipmentFormArray').then((shipmentFormArray) => {
      if (shipmentFormArray) {

        this.TestFormArray = shipmentFormArray.filter(i => i.schemeType == item.schemeType && i.shipmentId == item.shipmentId && i.evaluationStatus == item.evaluationStatus && i.participantId == item.participantId && i.mapId == item.mapId);
        this.TestFormArray[0].isSynced = item.isSynced;


        if (this.localStorageUnSyncedArray.length != 0) {
          this.localStorageSelectedFormArray = this.localStorageUnSyncedArray.filter(i => i.schemeType == item.schemeType && i.shipmentId == item.shipmentId && i.evaluationStatus == item.evaluationStatus && i.participantId == item.participantId && i.mapId == item.mapId);
        }


        if (this.TestFormArray) {
        
          this.TestFormArray[0].isView = isView;
          this.storage.set('selectedTestFormArray', this.TestFormArray);
          this.storage.set('isFromSyncAll', true);
          if (this.TestFormArray[0].isSynced == "false") {
            this.localStorageSelectedFormArray[0].isView = isView;
            this.storage.set('localStorageSelectedFormArray', this.localStorageSelectedFormArray);
          }


          if (this.TestFormArray[0].schemeType == 'dts') {
            if (isView == 'true') {
              this.router.navigate(['/dts-hiv-serology']);
            } else {
              if (this.TestFormArray[0].dtsData.access.status == 'success') {
                this.router.navigate(['/dts-hiv-serology']);
              } else {
                this.alertService.presentAlert('Alert', this.TestFormArray[0].dtsData.access.message);
              }
            }
          }


          if (this.TestFormArray[0].schemeType == 'vl') {
            if (isView == 'true') {
              this.router.navigate(['/dts-hiv-viralload']);
            } else {
              if (this.TestFormArray[0].vlData.access.status == 'success') {
                this.router.navigate(['/dts-hiv-viralload']);
              } else {
                this.alertService.presentAlert('Alert', this.TestFormArray[0].vlData.access.message)
              }
            }
          }


          if (this.TestFormArray[0].schemeType == 'eid') {
            if (isView == 'true') {
              this.router.navigate(['/dbs-eid']);
            } else {
              if (this.TestFormArray[0].eidData.access.status == 'success') {
                this.router.navigate(['/dbs-eid']);
              } else {
                this.alertService.presentAlert('Alert', this.TestFormArray[0].eidData.access.message)
              }
            }
          }

          if (this.TestFormArray[0].schemeType == 'recency') {
            if (isView == 'true') {
              this.router.navigate(['/rapid-hiv-recency-testing']);
            } else {
              if (this.TestFormArray[0].recencyData.access.status == 'success') {
                this.router.navigate(['/rapid-hiv-recency-testing']);
              } else {
                this.alertService.presentAlert('Alert', this.TestFormArray[0].recencyData.access.message)
              }
            }
          }

          if (this.TestFormArray[0].schemeType == 'covid19') {
            if (isView == 'true') {
              this.router.navigate(['/covid-19']);
            } else {
              if (this.TestFormArray[0].covid19Data.access.status == 'success') {
                this.router.navigate(['/covid-19']);
              } else {
                this.alertService.presentAlert('Alert', this.TestFormArray[0].covid19Data.access.message)
              }
            }
          }
          
        }
      }
    })

    loading.dismiss();
  }

  /** Sends every unsent result, then tells the lab how many went. */
  async syncShipments() {
    let outcome;
    try {
      outcome = await this.resultSync.syncAll(true);
    } catch (e) {
      console.error('Sync failed', e);
      this.loadUnsynced();
      this.alertService.presentAlert('Alert', 'Something went wrong. Try again later.');
      return;
    }
    if (!outcome) {
      return;
    }
    this.loadUnsynced();

    if (outcome.stopped?.status == 'auth-fail') {
      this.alertService.presentAlert('Alert', outcome.reason);
      this.storage.set('isLogOut', true);
      this.router.navigate(['/login']);
      return;
    }

    const notSent = outcome.total - outcome.sent;
    const results = (n: number) => (n == 1 ? '1 result' : n + ' results');
    if (notSent == 0) {
      this.alertService.presentAlert('Success', results(outcome.sent) + ' synced.', 'syncProcessAlert');
    } else if (outcome.sent > 0) {
      this.alertService.presentAlert('Alert', results(outcome.sent) + ' synced. ' + results(notSent) + ' not synced. '
        + (outcome.reason || 'Try again later.'), 'syncProcessAlert');
    } else {
      this.alertService.presentAlert('Alert', outcome.reason
        || (outcome.stopped ? 'Something went wrong. Try again later.' : results(notSent) + ' not synced. Try again later.'));
    }
  }
}
