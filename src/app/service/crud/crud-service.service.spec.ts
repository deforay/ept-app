import { TestBed } from '@angular/core/testing';

import { testProviders } from '../../../testing/test-providers';
import { CrudServiceService } from './crud-service.service';

describe('CrudServiceService', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: testProviders }));

  it('should be created', () => {
    const service: CrudServiceService = TestBed.inject(CrudServiceService);
    expect(service).toBeTruthy();
  });
});
