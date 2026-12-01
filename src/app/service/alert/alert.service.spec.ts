import { TestBed } from '@angular/core/testing';

import { testProviders } from '../../../testing/test-providers';
import { AlertService } from './alert.service';

describe('AlertService', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: testProviders }));

  it('should be created', () => {
    const service: AlertService = TestBed.inject(AlertService);
    expect(service).toBeTruthy();
  });
});
