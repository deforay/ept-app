import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';

import { testProviders } from '../../testing/test-providers';
import { AllPTSchemesPageModule } from './all-pt-schemes.module';
import { AllPTSchemesPage } from './all-pt-schemes.page';

describe('AllPTSchemesPage', () => {
  let component: AllPTSchemesPage;
  let fixture: ComponentFixture<AllPTSchemesPage>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [AllPTSchemesPageModule],
      providers: testProviders,
    }).compileComponents();

    fixture = TestBed.createComponent(AllPTSchemesPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
