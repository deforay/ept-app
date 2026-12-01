import { waitForAsync, ComponentFixture, TestBed } from '@angular/core/testing';
import { FormsModule } from '@angular/forms';
import { IonButton, IonCard, IonCol, IonFooter, IonGrid, IonRow, IonToolbar } from '@ionic/angular';

import { testProviders } from '../../testing/test-providers';
import { MaterialModule } from '../material.module';
import { ShipmentFilterComponent } from './shipment-filter.component';

describe('ShipmentFilterComponent', () => {
  let component: ShipmentFilterComponent;
  let fixture: ComponentFixture<ShipmentFilterComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [ShipmentFilterComponent],
      imports: [FormsModule, MaterialModule, IonButton, IonCard, IonCol, IonFooter, IonGrid, IonRow, IonToolbar],
      providers: testProviders,
    }).compileComponents();

    fixture = TestBed.createComponent(ShipmentFilterComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }));

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
