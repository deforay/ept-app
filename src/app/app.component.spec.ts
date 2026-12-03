import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { TestBed, waitForAsync } from '@angular/core/testing';
import { Platform } from '@ionic/angular';
import { AppShell } from './service/native/native';

import { testProviders } from '../testing/test-providers';
import { AppComponent } from './app.component';

describe('AppComponent', () => {
  let shellSpy: jasmine.SpyObj<AppShell>;

  beforeEach(waitForAsync(() => {
    shellSpy = jasmine.createSpyObj('AppShell', { styleStatusBar: Promise.resolve(), hideSplash: Promise.resolve() });

    TestBed.configureTestingModule({
      declarations: [AppComponent],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
      providers: [
        ...testProviders,
        { provide: AppShell, useValue: shellSpy },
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
    expect(shellSpy.styleStatusBar).toHaveBeenCalled();
    expect(shellSpy.hideSplash).toHaveBeenCalled();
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
