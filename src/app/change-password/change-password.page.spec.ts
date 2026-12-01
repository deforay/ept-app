import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';

import { testProviders } from '../../testing/test-providers';
import { ChangePasswordPageModule } from './change-password.module';
import { ChangePasswordPage } from './change-password.page';

describe('ChangePasswordPage', () => {
  let component: ChangePasswordPage;
  let fixture: ComponentFixture<ChangePasswordPage>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [ChangePasswordPageModule],
      providers: testProviders,
    }).compileComponents();

    fixture = TestBed.createComponent(ChangePasswordPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
