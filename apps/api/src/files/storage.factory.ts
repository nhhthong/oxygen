import {LocalStorage} from './local.storage';
import {S3Storage} from './s3.storage';
import type {StorageService} from './storage';

const PROVIDERS: Record<string, () => StorageService> = {
  local: () => new LocalStorage(),
  s3: () => new S3Storage(),
};

/** `STORAGE_DRIVER` picks the provider; unset means the local disk. Leftover `S3_*` values alone change nothing. */
export function createStorage(): StorageService {
  const name = process.env.STORAGE_DRIVER || 'local';
  const provider = PROVIDERS[name];
  if (!provider) throw new Error(`Unknown STORAGE_DRIVER "${name}": use ${Object.keys(PROVIDERS).join(' or ')}`);
  return provider();
}
