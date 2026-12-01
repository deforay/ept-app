import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';

import { testProviders } from '../../testing/test-providers';
import { covid19PageModule } from './covid-19.module';
import { covid19Page } from './covid-19.page';

describe('covid19Page', () => {
  let component: covid19Page;
  let fixture: ComponentFixture<covid19Page>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [covid19PageModule],
      providers: testProviders,
    }).compileComponents();

    fixture = TestBed.createComponent(covid19Page);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
