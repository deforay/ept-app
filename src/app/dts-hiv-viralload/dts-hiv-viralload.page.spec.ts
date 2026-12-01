import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';

import { testProviders } from '../../testing/test-providers';
import { DtsHivViralloadPageModule } from './dts-hiv-viralload.module';
import { DtsHivViralloadPage } from './dts-hiv-viralload.page';

describe('DtsHivViralloadPage', () => {
  let component: DtsHivViralloadPage;
  let fixture: ComponentFixture<DtsHivViralloadPage>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [DtsHivViralloadPageModule],
      providers: testProviders,
    }).compileComponents();

    fixture = TestBed.createComponent(DtsHivViralloadPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
