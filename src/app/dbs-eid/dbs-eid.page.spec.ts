import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';

import { testProviders } from '../../testing/test-providers';
import { DbsEidPageModule } from './dbs-eid.module';
import { DbsEidPage } from './dbs-eid.page';

describe('DbsEidPage', () => {
  let component: DbsEidPage;
  let fixture: ComponentFixture<DbsEidPage>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      imports: [DbsEidPageModule],
      providers: testProviders,
    }).compileComponents();

    fixture = TestBed.createComponent(DbsEidPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
