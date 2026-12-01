import { ComponentFixture, TestBed } from '@angular/core/testing';

import { testProviders } from '../../../testing/test-providers';
import { AppUpdateService } from '../../service/app-update/app-update.service';
import { UpdateNoticeComponent } from './update-notice.component';

describe('UpdateNoticeComponent', () => {
  let fixture: ComponentFixture<UpdateNoticeComponent>;
  let component: UpdateNoticeComponent;
  let appUpdate: AppUpdateService;
  const text = () => (fixture.nativeElement.textContent || '').replace(/\s+/g, ' ').trim();

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [UpdateNoticeComponent], providers: testProviders });
    appUpdate = TestBed.inject(AppUpdateService);
    appUpdate.dismissed = false;
    // No device or network in Karma: every check finds nothing until a test says otherwise.
    spyOn(appUpdate, 'installedVersion').and.resolveTo('3.0.1');
    spyOn(appUpdate, 'newerPublishedVersion').and.resolveTo(null);
    fixture = TestBed.createComponent(UpdateNoticeComponent);
    component = fixture.componentInstance;
  });

  it('shows nothing when no newer version is published', async () => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text()).toBe('');
  });

  it('announces a newer published version with Update and Later', async () => {
    (appUpdate.newerPublishedVersion as jasmine.Spy).and.resolveTo('3.0.2');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(text()).toContain('A new version (3.0.2) is available');
    expect(text()).toContain('Update');
    expect(text()).toContain('Later');
  });

  it('stays hidden for the rest of the session once Later is tapped', async () => {
    (appUpdate.newerPublishedVersion as jasmine.Spy).and.resolveTo('3.0.2');
    fixture.detectChanges();
    await fixture.whenStable();
    component.dismiss();
    fixture.detectChanges();
    expect(text()).toBe('');

    await component.check();
    fixture.detectChanges();
    expect(text()).toBe('');
  });

  it('keeps showing download progress and the restart prompt even after Later', () => {
    component.dismiss();
    component.playUpdate = 'downloading';
    component.playProgress = 40;
    fixture.detectChanges();
    expect(text()).toContain('Downloading the update (40%)');
    expect(text()).not.toContain('Later');

    component.playUpdate = 'ready';
    fixture.detectChanges();
    expect(text()).toContain('The update is ready');
    expect(text()).toContain('Restart');
  });
});
