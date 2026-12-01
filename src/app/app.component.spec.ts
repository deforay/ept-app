import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { TestBed, waitForAsync } from '@angular/core/testing';
import { Platform } from '@ionic/angular';
import { SplashScreen } from '@awesome-cordova-plugins/splash-screen/ngx';
import { StatusBar } from '@awesome-cordova-plugins/status-bar/ngx';

import { testProviders } from '../testing/test-providers';
import { AppComponent } from './app.component';

describe('AppComponent', () => {
  let statusBarSpy: jasmine.SpyObj<StatusBar>;
  let splashScreenSpy: jasmine.SpyObj<SplashScreen>;

  beforeEach(waitForAsync(() => {
    statusBarSpy = jasmine.createSpyObj('StatusBar', ['styleDefault', 'styleLightContent']);
    splashScreenSpy = jasmine.createSpyObj('SplashScreen', ['hide']);

    TestBed.configureTestingModule({
      declarations: [AppComponent],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
      providers: [
        ...testProviders,
        { provide: StatusBar, useValue: statusBarSpy },
        { provide: SplashScreen, useValue: splashScreenSpy },
      ],
    }).compileComponents();
  }));

  it('should create the app', () => {
    const fixture = TestBed.createComponent(AppComponent);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('should style the status bar and hide the splash screen once the platform is ready', async () => {
    TestBed.createComponent(AppComponent);
    await TestBed.inject(Platform).ready();
    expect(statusBarSpy.styleLightContent).toHaveBeenCalled();
    expect(splashScreenSpy.hide).toHaveBeenCalled();
  });

  it('should list every menu page, ending with Logout', () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const labels = Array.from<Element>(fixture.nativeElement.querySelectorAll('ion-label'))
      .map((label) => label.textContent.trim());
    expect(labels).toEqual([
      'All Shipments',
      'Individual Reports',
      'Summary Reports',
      'Change Password',
      'My Profile',
      'Notification',
      'Logout',
    ]);
  });
});
