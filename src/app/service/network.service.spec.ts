import { TestBed } from '@angular/core/testing';

import { testProviders } from '../../testing/test-providers';
import { NetworkService } from './network.service';

describe('NetworkService', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: testProviders }));

  it('should be created', () => {
    const service: NetworkService = TestBed.inject(NetworkService);
    expect(service).toBeTruthy();
  });
});
