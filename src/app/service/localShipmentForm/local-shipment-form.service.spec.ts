import { TestBed } from '@angular/core/testing';

import { testProviders } from '../../../testing/test-providers';
import { LocalShipmentFormService } from './local-shipment-form.service';

describe('LocalShipmentFormService', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: testProviders }));

  it('should be created', () => {
    const service: LocalShipmentFormService = TestBed.inject(LocalShipmentFormService);
    expect(service).toBeTruthy();
  });
});
