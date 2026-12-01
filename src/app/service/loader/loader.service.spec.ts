import { TestBed } from '@angular/core/testing';

import { testProviders } from '../../../testing/test-providers';
import { LoaderService } from './loader.service';

describe('LoaderService', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: testProviders }));

  it('should be created', () => {
    const service: LoaderService = TestBed.inject(LoaderService);
    expect(service).toBeTruthy();
  });
});
