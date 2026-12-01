import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';

import { testProviders } from '../../testing/test-providers';
import { RapidHIVRecencyTestingPageModule } from './rapid-hiv-recency-testing.module';
import { RapidHIVRecencyTestingPage } from './rapid-hiv-recency-testing.page';

describe('RapidHIVRecencyTestingPage', () => {
  let component: RapidHIVRecencyTestingPage;
  let fixture: ComponentFixture<RapidHIVRecencyTestingPage>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [RapidHIVRecencyTestingPageModule],
      providers: testProviders,
    }).compileComponents();

    fixture = TestBed.createComponent(RapidHIVRecencyTestingPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
