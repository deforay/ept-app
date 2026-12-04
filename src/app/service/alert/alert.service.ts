import { App } from '@capacitor/app';

/**
 * Turns an alert message that may contain HTML into plain text. Messages from the app and from
 * the ePT server use <br> for line breaks and <b> for emphasis. Ionic shows message text as plain
 * text, so this turns <br> into a line break, drops every other tag, and decodes the common
 * character entities. No markup from the server reaches the page.
 */
export function alertText(message: unknown): string {
  return String(message ?? '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}
import {
  Injectable
} from '@angular/core';
import {
  AlertController
} from '@ionic/angular';
import {
  Router
} from '@angular/router';
import {
  Market
} from '../native/native';
import {
  Storage
} from '@ionic/storage-angular';
import { Events } from '../events/events.service';
import { ReminderService } from '../reminders/reminder.service';
@Injectable({
  providedIn: 'root'
})
export class AlertService {

  appVersionNumber: any;
  authToken: any;
  constructor(public alertController: AlertController, private router: Router, private market: Market, private storage: Storage,
    public eventCtrl: Events, private reminders: ReminderService) {}

  async presentAlertConfirm(headerMessage: string, subtitle: string, contentMessage: string, rightSideButtonText: string, leftSideButtonText: string, alertName ? : any) {
    const element = await this.alertController.getTop();
    if (element && element.dismiss) {
      element.dismiss();
    }
    const alert = await this.alertController.create({
      header: headerMessage,
      subHeader: subtitle,
      message: alertText(contentMessage),
      mode: "ios",
      buttons: [{
        text: rightSideButtonText,
        role: 'cancel',
        cssClass: 'secondary',
        handler: () => {
          if (alertName == 'isChangedTestTypeResultPanel') {
            this.eventCtrl.publish('isAcceptedTestResultData:false');
          }
        }
      }, {
        text: leftSideButtonText,
        cssClass: 'primary',
        handler: () => {
          if (alertName == 'playStoreAlert') {
            this.market.open('com.deforay.ept');
          }
          if (alertName == 'appExitAlert') {
            App.exitApp();
          }
          if (alertName == 'formExitAlert') {
            this.router.navigate(['/all-pt-schemes'], {
                        replaceUrl: true
                      }
                    );
          }
          if (alertName == 'invalidPIN') {
            this.storage.set("isLogOut", true);
            this.storage.remove('appPin');
            this.router.navigate(['/login'], {
              replaceUrl: true
            });
          }
          if (alertName == 'primaryEmailAlert') {
            this.eventCtrl.publish('isChangedPrimaryEmail:true');
          }
          if (alertName == 'isChangedTestTypeResultPanel') {
            this.eventCtrl.publish('isChangedTestTypeResultPanel:true');
          }
        }
      }],
      backdropDismiss: false
    });

    await alert.present();
  }

  async presentAlertMultipleButtons(headerMessage: string, subtitle: string, contentMessage: string, firstButtonText: string, secondButtonText: string, thirdButtonText: string, alertName ? : any) {
    const alert = await this.alertController.create({
      header: headerMessage,
      subHeader: subtitle,
      message: alertText(contentMessage),
      mode: "ios",
      buttons: [{
        text: firstButtonText,
        role: 'cancel',
        handler: () => { 
        }
      },
      {
        text: secondButtonText,
        cssClass: 'secondary',
        handler: () => {
          if (alertName == 'logoutAlert') {
            this.reminders.clear();
            this.router.navigate(['/login'], {replaceUrl: true});
            this.storage.set("isLogOut", false);
          }
        }
      },
      {
        text: thirdButtonText,
        cssClass: 'secondary',
        handler: () => {
          if (alertName == 'logoutAlert') {
            this.router.navigate(['/enter-app-password']);
            this.storage.set("isLogOut", false);
          }
        }
      },
    ]
    });

    await alert.present();
  }


  // The message kept in a form field's data-alert attribute. Falls back to a general message when
  // the field is not on the page (for example a Confirm Email field that is only shown after a change).
  fieldAlert(id: string): string {
    return document.getElementById(id)?.getAttribute('data-alert') || 'Fill in all required fields.';
  }

  async presentAlert(headerMessage: string, contentMessage: string, alertName ? : any) {
    const element = await this.alertController.getTop();
    if (element && element.dismiss) {
      element.dismiss();
    }
    const alert = await this.alertController.create({
      header: headerMessage,
      //  subHeader: 'Subtitle',
      message: alertText(contentMessage),
      mode: "ios",
      buttons: [{
        text: 'OK',
        handler: () => {
          if (alertName == 'syncProcessAlert') {
            this.router.navigate(['/all-pt-schemes']);
          }
          if (alertName == 'offlineSyncMsg') {
            this.router.navigate(['/all-pt-schemes']);
          }
          if (alertName == 'resendMailAlert') {
            this.eventCtrl.publish('resendMail:true');
          }
        }
      }],
      backdropDismiss: false
    });
    await alert.present();
  }
async confirmEmailAlert(){
  const alert = await this.alertController.create({
        header: 'Alert',
        mode: "ios",
        message: 'Do you want to change the Lab Director Email?',
        buttons: [{
        text: 'OK',
        handler: () => {
          return true
        }
      }, {
        text: 'Cancel',
        handler: () => {
          return false
        }
      }],
      backdropDismiss: false
      });

       alert.present();
}
}