import { TestBed } from '@angular/core/testing';
import { Storage } from '@ionic/storage-angular';

import { testProviders } from '../../../testing/test-providers';
import { LocalFormsStore } from './local-forms.store';

describe('LocalFormsStore', () => {
  let store: LocalFormsStore;
  let storage: Storage;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: testProviders });
    store = TestBed.inject(LocalFormsStore);
    storage = TestBed.inject(Storage);
  });

  it('applies changes one at a time, so none is lost', async () => {
    await storage.set('localShipmentForm', [{ loginID: '1', shipmentArray: [] }]);
    const slowAdd = (mapId: string) => store.update(async forms => {
      await new Promise(r => setTimeout(r, 5));
      forms[0].shipmentArray.push({ mapId });
      return forms;
    });
    await Promise.all([slowAdd('a'), slowAdd('b'), slowAdd('c')]);
    expect((await storage.get('localShipmentForm'))[0].shipmentArray.map((f: any) => f.mapId)).toEqual(['a', 'b', 'c']);
  });

  it('keeps going after a change fails', async () => {
    await expectAsync(store.update(() => { throw new Error('bad'); })).toBeRejected();
    await store.update(() => [{ loginID: '1', shipmentArray: [{ mapId: 'x' }] }]);
    expect((await storage.get('localShipmentForm'))[0].shipmentArray.length).toBe(1);
  });

  it('removes one login\'s copies of the given mapIds', async () => {
    await storage.set('localShipmentForm', [
      { loginID: '1', shipmentArray: [{ mapId: '5' }, { mapId: '6' }] },
      { loginID: '2', shipmentArray: [{ mapId: '5' }] },
    ]);
    await store.removeMapIds('1', [5]);
    const forms = await storage.get('localShipmentForm');
    expect(forms[0].shipmentArray).toEqual([{ mapId: '6' }]);
    expect(forms[1].shipmentArray).toEqual([{ mapId: '5' }]);
  });
});
