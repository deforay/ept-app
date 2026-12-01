import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';

import { testProviders } from '../../testing/test-providers';
import { DTSHIVSerologyPageModule } from './dts-hiv-serology.module';
import { DTSHIVSerologyPage } from './dts-hiv-serology.page';

describe('DTSHIVSerologyPage', () => {
  let component: DTSHIVSerologyPage;
  let fixture: ComponentFixture<DTSHIVSerologyPage>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [DTSHIVSerologyPageModule],
      providers: testProviders,
    }).compileComponents();

    fixture = TestBed.createComponent(DTSHIVSerologyPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
