import { TestBed } from '@angular/core/testing';

import { testProviders } from '../../../testing/test-providers';
import { ToastService } from './toast.service';

describe('ToastService', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: testProviders }));

  it('should be created', () => {
    const service: ToastService = TestBed.inject(ToastService);
    expect(service).toBeTruthy();
  });
});
