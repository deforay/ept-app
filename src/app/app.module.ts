import { NgModule, inject, provideAppInitializer } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';
import { RouteReuseStrategy } from '@angular/router';
import { IonicRouteStrategy, Platform, provideIonicAngular, IonApp, IonButton, IonCard, IonCol, IonContent, IonFooter, IonGrid, IonHeader, IonItem, IonLabel, IonList, IonMenu, IonMenuToggle, IonRouterLink, IonRouterLinkWithHref, IonRouterOutlet, IonRow, IonSplitPane, IonTitle, IonToolbar } from '@ionic/angular';
import { AppComponent } from './app.component';
import { AppRoutingModule } from './app-routing.module';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { MaterialModule } from './material.module';
//providers
import { ToastService, LoaderService, AlertService } from '../app/service/providers';
import { provideHttpClient, withXhr } from '@angular/common/http';
import { IonicStorageModule, Storage, StorageConfigToken } from '@ionic/storage-angular';
import { AppStorage } from '../app/service/storage/app-storage';
import { NetworkService } from '../app/service/network.service';
import { CrudServiceService } from '../app/service/crud/crud-service.service';
import { LocalShipmentFormService } from '../app/service/localShipmentForm/local-shipment-form.service';
import { NgForm } from '@angular/forms';
import { ShipmentFilterComponent } from '../app/shipment-filter/shipment-filter.component';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
@NgModule({
  declarations: [
    AppComponent,
    ShipmentFilterComponent,
  ],
  imports: [
    BrowserModule,
    IonApp, IonButton, IonCard, IonCol, IonContent, IonFooter, IonGrid, IonHeader, IonItem, IonLabel, IonList, IonMenu, IonMenuToggle, IonRouterLink, IonRouterLinkWithHref, IonRouterOutlet, IonRow, IonSplitPane, IonTitle, IonToolbar,
    AppRoutingModule,
    MaterialModule,
    BrowserAnimationsModule,
    FormsModule,
    ReactiveFormsModule,
    IonicStorageModule.forRoot(),
  ],
  providers: [
    provideIonicAngular(),
    provideHttpClient(withXhr()),
    // AppStorage keeps the PIN and the login data in encrypted storage.
    { provide: Storage, useFactory: () => new AppStorage(inject(StorageConfigToken)) },
    // @ionic/storage 3+ opens its backing store lazily; open it before any
    // component or service issues a get/set.
    provideAppInitializer(() => inject(Storage).create()),
    CrudServiceService,
    ToastService,
    LoaderService,
    AlertService,
    NetworkService,
    LocalShipmentFormService,
    Platform,
    NgForm,
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy }
  ],
  bootstrap: [AppComponent]
})
export class AppModule {}
