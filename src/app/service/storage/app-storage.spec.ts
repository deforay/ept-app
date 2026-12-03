import { Storage } from '@ionic/storage-angular';
import { AppStorage, SecretVault } from './app-storage';

/** An in-memory vault. Set failSet to make set() reject. */
class FakeVault implements SecretVault {
  data = new Map<string, string>();
  failSet = false;
  async get({ key }: { key: string }) {
    if (!this.data.has(key)) { throw new Error('Item with given key does not exist'); }
    return { value: this.data.get(key)! };
  }
  async set({ key, value }: { key: string; value: string }) {
    if (this.failSet) { throw new Error('Keystore error'); }
    this.data.set(key, value);
    return { value: true };
  }
  async remove({ key }: { key: string }) {
    if (!this.data.delete(key)) { throw new Error('Item with given key does not exist'); }
    return { value: true };
  }
  async clear() { this.data.clear(); return { value: true }; }
}

describe('AppStorage', () => {
  let dbCount = 0;
  let config: { name: string };
  let vault: FakeVault;

  beforeEach(() => {
    config = { name: `app-storage-spec-${Date.now()}-${dbCount++}` };
    vault = new FakeVault();
  });

  /** Opens the IndexedDB store directly, as version 3.1.0 does. */
  async function plainStorage(): Promise<Storage> {
    return new Storage(config).create();
  }

  it('moves a plain-text PIN and login data to the vault on create', async () => {
    const plain = await plainStorage();
    await plain.set('appPin', '1234');
    await plain.set('participantLogin', { authToken: 'token-1', name: 'Lab A' });
    await plain.set('apiUrl', 'https://ept.example.org');

    const storage = await new AppStorage(config, vault).create();

    expect(await storage.get('appPin')).toBe('1234');
    expect(await storage.get('participantLogin')).toEqual({ authToken: 'token-1', name: 'Lab A' });
    expect(await plain.get('appPin')).toBeNull();
    expect(await plain.get('participantLogin')).toBeNull();
    expect(vault.data.get('appPin')).toBe('"1234"');
    expect(await storage.get('apiUrl')).toBe('https://ept.example.org');
    expect(vault.data.has('apiUrl')).toBeFalse();
  });

  it('saves a new secret only in the vault', async () => {
    const storage = await new AppStorage(config, vault).create();
    await storage.set('participantLogin', { authToken: 'token-2' });

    expect(await storage.get('participantLogin')).toEqual({ authToken: 'token-2' });
    expect(await (await plainStorage()).get('participantLogin')).toBeNull();
  });

  it('keeps a secret in IndexedDB when the vault cannot save it', async () => {
    const storage = await new AppStorage(config, vault).create();
    await storage.set('appPin', '1111');
    vault.failSet = true;
    await storage.set('appPin', '2222');

    expect(await storage.get('appPin')).toBe('2222');
    expect(vault.data.has('appPin')).toBeFalse();
  });

  it('keeps the plain-text value when the vault fails during the move', async () => {
    const plain = await plainStorage();
    await plain.set('appPin', '1234');
    vault.failSet = true;

    const storage = await new AppStorage(config, vault).create();

    expect(await storage.get('appPin')).toBe('1234');
  });

  it('removes a secret from the vault and from IndexedDB', async () => {
    const storage = await new AppStorage(config, vault).create();
    await storage.set('appPin', '1234');
    await storage.remove('appPin');
    await storage.remove('appPin');

    expect(await storage.get('appPin')).toBeNull();
  });

  it('uses IndexedDB for every key when there is no vault', async () => {
    const storage = await new AppStorage(config, null).create();
    await storage.set('appPin', '1234');

    expect(await (await plainStorage()).get('appPin')).toBe('1234');
  });
});
