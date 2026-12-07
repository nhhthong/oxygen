/**
 * Where attachment bytes live. URLs are what the browser PUTs to and downloads from.
 * A new provider: extend this class and add one line to PROVIDERS in storage.factory.ts.
 */
export abstract class StorageService {
  abstract uploadUrl(objectKey: string, contentType: string): Promise<string>;
  abstract downloadUrl(objectKey: string): Promise<string>;
  /** Stored size in bytes, or null when nothing is stored under the key. */
  abstract size(objectKey: string): Promise<number | null>;
  abstract delete(objectKey: string): Promise<void>;
}
