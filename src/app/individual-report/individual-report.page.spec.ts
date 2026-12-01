import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';

import { testProviders } from '../../testing/test-providers';
import { IndividualReportPageModule } from './individual-report.module';
import { IndividualReportPage } from './individual-report.page';

describe('IndividualReportPage', () => {
  let component: IndividualReportPage;
  let fixture: ComponentFixture<IndividualReportPage>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [IndividualReportPageModule],
      providers: testProviders,
    }).compileComponents();

    fixture = TestBed.createComponent(IndividualReportPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
