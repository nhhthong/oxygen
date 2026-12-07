import {MAX_ATTACHMENT_BYTES} from '@oxygen-pm/shared';
import {createHmac, randomUUID, timingSafeEqual} from 'node:crypto';
import {createWriteStream} from 'node:fs';
import {link, mkdir, rm, stat} from 'node:fs/promises';
import {dirname, resolve, sep} from 'node:path';
import {Transform, type Readable} from 'node:stream';
import {pipeline} from 'node:stream/promises';
import {StorageService} from './storage';

type Method = 'GET' | 'PUT';

/** Files on the API's disk, reached through short-lived signed URLs served by LocalStorageController. */
export class LocalStorage extends StorageService {
  private readonly root = resolve(process.env.STORAGE_LOCAL_DIR || 'data/uploads');
  // auth.ts refuses to start in production without BETTER_AUTH_SECRET.
  private readonly secret = process.env.BETTER_AUTH_SECRET || 'oxygen-dev-storage-secret';

  private sign(method: Method, objectKey: string, expires: number): string {
    return createHmac('sha256', this.secret).update(`storage\n${method}\n${objectKey}\n${expires}`).digest('base64url');
  }

  private url(method: Method, objectKey: string, seconds: number): string {
    const expires = Math.floor(Date.now() / 1000) + seconds;
    const query = new URLSearchParams({key: objectKey, expires: String(expires), signature: this.sign(method, objectKey, expires)});
    // Relative: the browser reaches it on whatever origin it opened the app.
    return `/api/storage?${query}`;
  }

  verify(method: Method, objectKey: string, expires: number, signature: string): boolean {
    if (!(expires >= Date.now() / 1000)) return false;
    const expected = Buffer.from(this.sign(method, objectKey, expires));
    const given = Buffer.from(signature);
    return given.length === expected.length && timingSafeEqual(given, expected);
  }

  pathOf(objectKey: string): string {
    const path = resolve(this.root, objectKey);
    if (!path.startsWith(this.root + sep)) throw new Error('object key leaves the storage folder');
    return path;
  }

  async uploadUrl(objectKey: string): Promise<string> {
    return this.url('PUT', objectKey, 600);
  }

  async downloadUrl(objectKey: string): Promise<string> {
    return this.url('GET', objectKey, 900);
  }

  async size(objectKey: string): Promise<number | null> {
    return stat(this.pathOf(objectKey)).then(
      (s) => s.size,
      () => null,
    );
  }

  async delete(objectKey: string): Promise<void> {
    await rm(this.pathOf(objectKey), {force: true});
  }

  /** Stores a new object. Rejects a body over the attachment limit and never replaces an existing object. */
  async write(objectKey: string, body: Readable): Promise<void> {
    const path = this.pathOf(objectKey);
    await mkdir(dirname(path), {recursive: true});
    const part = `${path}.${randomUUID()}.part`;
    let received = 0;
    const limit = new Transform({
      transform(chunk: Buffer, _encoding, done) {
        received += chunk.length;
        done(received > MAX_ATTACHMENT_BYTES ? new RangeError('too large') : null, chunk);
      },
    });
    try {
      await pipeline(body, limit, createWriteStream(part));
      // link() fails when the target exists, so a still-valid upload URL cannot swap a confirmed file.
      await link(part, path);
    } finally {
      await rm(part, {force: true});
    }
  }
}
