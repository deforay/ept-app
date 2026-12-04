import {
  HttpClient,
  HttpHeaders
} from '@angular/common/http';
import {
  Injectable
} from '@angular/core';
import {
  LoadingController
} from '@ionic/angular';
import {
  Storage
} from '@ionic/storage-angular';
import {
  Network
} from '../native/native';
import {
  AlertService
} from '../../../app/service/providers';
import {
  stripcolor
} from '../../service/constant';
import { ReminderService } from '../reminders/reminder.service';
import { LocalFormsStore } from '../localShipmentForm/local-forms.store';

///import 'rxjs/add/operator/map';

@Injectable()
export class CrudServiceService {
  // loading;
  server_url: any;
  /** Read on each call: a value read once at start-up stays 'none' after the connection returns. */
  get networkType(): string {
    return this.network.type;
  }

  constructor(public http: HttpClient,
    private storage: Storage,
    public loadingCtrl: LoadingController,
    public alertService: AlertService,
    public network: Network,
    private reminders: ReminderService,
    private localForms: LocalFormsStore,
  ) {
  }

  /** The mapIds of the results that a save-form response says the server accepted. */
  static acceptedMapIds(request, response): (string | number)[] {
    if (!response || !request) {
      return [];
    }
    if (request.syncType === 'single') {
      return response.status === 'success' && request.data ? [request.data.mapId] : [];
    }
    // A group save answers 'failure' when any one result fails, and lists each result.
    return Array.isArray(response.data)
      ? response.data.filter(r => r?.status === 'success').map(r => r.data?.mapId)
      : [];
  }


  /**
   * After a save the server accepted: records it for the reminders. An online save of one
   * result also removes any older copy of it saved on the phone, so a later sync cannot send
   * that copy over the newer result.
   */
  private afterSave(request, response): void {
    const accepted = CrudServiceService.acceptedMapIds(request, response);
    this.reminders.markSent(accepted);
    if (request?.syncType === 'single' && accepted.length > 0) {
      this.storage.get('participantLogin')
        .then(login => login?.id ? this.localForms.removeMapIds(login.id, accepted) : undefined)
        .catch(e => console.error('Saved copy not removed', e));
    }
  }

  //post service call
  async postData(URL, credentials) {

    if (this.networkType != 'none') {
      const headers = new HttpHeaders().set('Content-Type', 'application/json');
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
      return new Promise((resolve, reject) => {

        this.storage.get('apiUrl').then((url) => {
          if (url) {
            var apiurl = url;
            this.http.post(apiurl + URL, JSON.stringify(credentials), {
                headers: headers
              })
              .subscribe(res => {
                if (loading) {
                  loading.dismiss();
                }
                if (URL === '/api/shipments/save-form') {
                  this.afterSave(credentials, res);
                }
                resolve(res);
              }, (err) => {
                if (loading) {
                  loading.dismiss();
                }
                reject(err);
              });
          } else {
            // Without a server address there is nothing to send to. Settle the promise, so
            // the caller and its loader do not wait forever.
            if (loading) {
              loading.dismiss();
            }
            reject(new Error('No server address is stored.'));
          }
        })
      });
    }
  }

  async postDataWithoutLoader(URL, credentials) {
    if (this.networkType != 'none') {
      const headers = new HttpHeaders().set('Content-Type', 'application/json');
      return new Promise((resolve, reject) => {
        this.storage.get('apiUrl').then((url) => {
          if (url) {
            var apiurl = url;
            this.http.post(apiurl + URL, JSON.stringify(credentials), {
                headers: headers
              })
              .subscribe(res => {
                if (URL === '/api/shipments/save-form') {
                  this.afterSave(credentials, res);
                }
                resolve(res);
              }, (err) => {
                reject(err);
              });
          } else {
            reject(new Error('No server address is stored.'));
          }
        })
      });
    }
  }

  getData(URL) {
    if (this.networkType != 'none') {
      return new Promise((resolve, reject) => {
        this.storage.get('apiUrl').then((url) => {
          if (url) {
            var apiurl = url;
            this.http.get(apiurl + URL)
              .subscribe(res => {
                resolve(res);
              }, (err) => {
                reject(err);
              });
          } else {
            return false;
          }
        })
      });
    }
  }

  getById(URL, id) {
    if (this.networkType != 'none') {
      return new Promise((resolve, reject) => {
        this.storage.get('apiUrl').then((url) => {
          if (url) {
            var apiurl = url;
            this.http.get(apiurl + URL + id)
              .subscribe(res => {

                resolve(res);

              }, (err) => {

                reject(err);
              });
          } else {
            return false;
          }
        })
      });
    }
  }

  getColorPalette(totLen: number, colorLen: number, bindingArr: Array < any > ) {
    let borderColorArr = [];
    if (totLen > colorLen) {
      let calcLoop = Math.floor(totLen / colorLen);
      let remainingLen = totLen % colorLen;
      if (remainingLen > 0) {
        calcLoop = calcLoop + 1;
      }
      for (let i = 0; i < calcLoop; i++) {
        stripcolor.forEach((element, index) => {
          borderColorArr.push(element);
        });
      }
      return borderColorArr;
    } else if (totLen < colorLen) {
      bindingArr.forEach((element, index) => {
        borderColorArr.push(stripcolor[index]);
      });
      return borderColorArr;
    } else {
      borderColorArr = [];
      return borderColorArr;
    }
  }
}