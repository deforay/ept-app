import { Capacitor } from '@capacitor/core';
import { Storage } from '@ionic/storage-angular';
import { SecureStoragePlugin } from 'capacitor-secure-storage-plugin';

/** The storage keys that hold secrets: the app PIN, and the login data with the auth token. */
export const SECRET_KEYS: ReadonlySet<string> = new Set(['appPin', 'participantLogin']);

/** The part of the secure storage plugin that AppStorage uses. */
export interface SecretVault {
  get(options: { key: string }): Promise<{ value: string }>;
  set(options: { key: string; value: string }): Promise<unknown>;
  remove(options: { key: string }): Promise<unknown>;
  clear(): Promise<unknown>;
}

/**
 * Ionic Storage that keeps the keys in SECRET_KEYS encrypted.
 *
 * On Android, these keys go to the secure storage plugin. The plugin encrypts each
 * value with a key held in the Android Keystore. All other keys stay in IndexedDB.
 *
 * Versions up to 3.1.0 kept these keys in IndexedDB as plain text. create() moves
 * them to secure storage, so users stay logged in after the update.
 *
 * If secure storage fails, AppStorage keeps the value in IndexedDB. A failure must
 * not log the user out or lose the PIN.
 */
export class AppStorage extends Storage {
  constructor(
    config?: ConstructorParameters<typeof Storage>[0],
    private readonly vault: SecretVault | null = Capacitor.isNativePlatform() ? SecureStoragePlugin : null,
  ) {
    super(config);
  }

  override async create(): Promise<Storage> {
    await super.create();
    await this.moveSecretsToVault();
    return this;
  }

  override async get(key: string): Promise<any> {
    if (this.vault && SECRET_KEYS.has(key)) {
      try {
        const { value } = await this.vault.get({ key });
        return JSON.parse(value);
      } catch {
        // The vault has no value for this key, or cannot decrypt it. Use IndexedDB.
      }
    }
    return super.get(key);
  }

  override async set(key: string, value: any): Promise<any> {
    if (!this.vault || !SECRET_KEYS.has(key)) {
      return super.set(key, value);
    }
    if (value === null || value === undefined) {
      await this.remove(key);
      return value;
    }
    try {
      await this.vault.set({ key, value: JSON.stringify(value) });
    } catch (error) {
      console.warn(`Secure storage cannot save "${key}". Keeping it in IndexedDB.`, error);
      // Remove the old vault value, so that get() does not return it.
      await this.vault.remove({ key }).catch(() => undefined);
      return super.set(key, value);
    }
    await super.remove(key);
    return value;
  }

  override async remove(key: string): Promise<any> {
    if (this.vault && SECRET_KEYS.has(key)) {
      // The plugin rejects a key that it does not hold. That is not an error here.
      await this.vault.remove({ key }).catch(() => undefined);
    }
    return super.remove(key);
  }

  override async clear(): Promise<void> {
    if (this.vault) {
      await this.vault.clear().catch(() => undefined);
    }
    return super.clear();
  }

  /** Moves plain-text secrets from IndexedDB to the vault. */
  private async moveSecretsToVault(): Promise<void> {
    if (!this.vault) {
      return;
    }
    for (const key of SECRET_KEYS) {
      const value = await super.get(key);
      if (value !== null && value !== undefined) {
        await this.set(key, value);
      }
    }
  }
}
