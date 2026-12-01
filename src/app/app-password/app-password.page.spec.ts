import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';

import { testProviders } from '../../testing/test-providers';
import { AppPasswordPageModule } from './app-password.module';
import { AppPasswordPage } from './app-password.page';

describe('AppPasswordPage', () => {
  let component: AppPasswordPage;
  let fixture: ComponentFixture<AppPasswordPage>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [AppPasswordPageModule],
      providers: testProviders,
    }).compileComponents();

    fixture = TestBed.createComponent(AppPasswordPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
