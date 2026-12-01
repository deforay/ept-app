import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';

import { testProviders } from '../../testing/test-providers';
import { EnterAppPasswordPageModule } from './enter-app-password.module';
import { EnterAppPasswordPage } from './enter-app-password.page';

describe('EnterAppPasswordPage', () => {
  let component: EnterAppPasswordPage;
  let fixture: ComponentFixture<EnterAppPasswordPage>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [EnterAppPasswordPageModule],
      providers: testProviders,
    }).compileComponents();

    fixture = TestBed.createComponent(EnterAppPasswordPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
