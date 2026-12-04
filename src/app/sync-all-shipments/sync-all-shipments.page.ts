import {
  Component,
  OnInit,
  ChangeDetectionStrategy
} from '@angular/core';
import {
  syncDataLimit
} from '../service/constant';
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
    public LoaderService: LoaderService, public CrudServiceService: CrudServiceService, public alertService: AlertService, public loadingCtrl: LoadingController) {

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

  ngOnInit() {}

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

  /**
   * Sends the unsent results in batches of syncDataLimit, one batch at a time. The server
   * answers each batch with one status per result, and 'failure' when any one failed, so
   * every result it accepted leaves the phone even when others in its batch did not.
   */
  async syncShipments() {
    const batches = _.chunk(Array.from(this.localStorageUnSyncedArray), syncDataLimit);
    const total = this.localStorageUnSyncedArray.length;
    const sent = new Set<string>();
    let stopped: any = null;

    for (const batch of batches) {
      let result: any;
      try {
        result = await this.CrudServiceService.postData('/api/shipments/save-form', {
          authToken: this.authToken,
          appVersion: this.appVersionNumber,
          syncType: 'group',
          data: batch,
        });
      } catch {
        stopped = { status: 'error' };
        break;
      }
      if ((result?.status == 'success' || result?.status == 'failure') && Array.isArray(result.data)) {
        result.data.filter(r => r?.status == 'success').forEach(r => sent.add(String(r.data?.mapId)));
      } else {
        // auth-fail, version-failed, offline or an unreadable answer: later batches would fail the same way.
        stopped = result ?? { status: 'error' };
        break;
      }
    }

    if (sent.size > 0) {
      this.localStorageUnSyncedArray = this.localStorageUnSyncedArray.filter(f => !sent.has(String(f.mapId)));
      this.localShipmentArray[this.existingLabIndex].shipmentArray = this.localStorageUnSyncedArray;
      await this.storage.set('localShipmentForm', this.localShipmentArray);
    }

    if (stopped?.status == 'auth-fail') {
      this.alertService.presentAlert('Alert', stopped.message);
      this.storage.set('isLogOut', true);
      this.router.navigate(['/login']);
      return;
    }

    const notSent = total - sent.size;
    const results = (n: number) => (n == 1 ? '1 result' : n + ' results');
    if (notSent == 0) {
      this.alertService.presentAlert('Success', results(sent.size) + ' synced.', 'syncProcessAlert');
    } else if (stopped && sent.size == 0) {
      this.alertService.presentAlert('Alert', stopped.message || 'Something went wrong. Try again later.');
    } else if (sent.size > 0) {
      this.alertService.presentAlert('Alert', results(sent.size) + ' synced. ' + results(notSent) + ' not synced. Try again later.', 'syncProcessAlert');
    } else {
      this.alertService.presentAlert('Alert', results(notSent) + ' not synced. Try again later.');
    }
  }
}
