import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';

import { testProviders } from '../../../testing/test-providers';
import { AppUpdateService, isVersionBelow } from './app-update.service';

describe('isVersionBelow', () => {
  it('compares each part as a number', () => {
    expect(isVersionBelow('3.0.2', '3.0.10')).toBeTrue();
    expect(isVersionBelow('3.0.10', '3.0.2')).toBeFalse();
    expect(isVersionBelow('2.9.9', '3.0.0')).toBeTrue();
  });

  it('treats missing parts as zero and equal versions as not below', () => {
    expect(isVersionBelow('3.0', '3.0.0')).toBeFalse();
    expect(isVersionBelow('3.0.1', '3.0.1')).toBeFalse();
    expect(isVersionBelow('3.0', '3.0.1')).toBeTrue();
  });

  it('ignores a leading v', () => {
    expect(isVersionBelow('v3.0.1', '3.0.2')).toBeTrue();
  });
});

describe('AppUpdateService', () => {
  let service: AppUpdateService;
  let http: HttpTestingController;
  const versionFile = (req) => req.url === 'https://deforay.github.io/ept-app/version.json';

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [...testProviders, AppUpdateService] });
    service = TestBed.inject(AppUpdateService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reports the published version when it is newer than the installed one', async () => {
    const result = service.newerPublishedVersion('3.0.1');
    await Promise.resolve();
    http.expectOne(versionFile).flush({ latest: '3.0.2' });
    expect(await result).toBe('3.0.2');
  });

  it('reports nothing when the installed version is current', async () => {
    const result = service.newerPublishedVersion('3.0.2');
    await Promise.resolve();
    http.expectOne(versionFile).flush({ latest: '3.0.2' });
    expect(await result).toBeNull();
  });

  it('reports nothing when the version file cannot be read', async () => {
    const result = service.newerPublishedVersion('3.0.1');
    await Promise.resolve();
    http.expectOne(versionFile).flush('offline', { status: 0, statusText: 'Unknown Error' });
    expect(await result).toBeNull();
  });

  it('does not ask when the installed version is unknown', async () => {
    expect(await service.newerPublishedVersion(null)).toBeNull();
    http.expectNone(versionFile);
  });
});
