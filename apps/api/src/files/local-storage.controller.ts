import {Controller, Get, NotFoundException, PayloadTooLargeException, ConflictException, Put, Query, Req, Res} from '@nestjs/common';
import type {ApiErrorBody} from '@oxygen-pm/shared';
import type {Request, Response} from 'express';
import {createReadStream} from 'node:fs';
import {basename} from 'node:path';
import {pipeline} from 'node:stream/promises';
import {LocalStorage} from './local.storage';
import {StorageService} from './storage';

const notFound = () => new NotFoundException({code: 'upload_not_found'} satisfies ApiErrorBody);

/** Serves the signed URLs of LocalStorage. The signature is the permission, so there is no session guard. */
@Controller('api/storage')
export class LocalStorageController {
  constructor(private readonly storage: StorageService) {}

  private check(method: 'GET' | 'PUT', query: Record<string, unknown>): {storage: LocalStorage; key: string} {
    const {key, expires, signature} = query;
    if (
      !(this.storage instanceof LocalStorage) ||
      typeof key !== 'string' ||
      typeof signature !== 'string' ||
      !this.storage.verify(method, key, Number(expires), signature)
    ) {
      throw notFound();
    }
    return {storage: this.storage, key};
  }

  @Put()
  async upload(@Query() query: Record<string, unknown>, @Req() req: Request) {
    const {storage, key} = this.check('PUT', query);
    try {
      await storage.write(key, req);
    } catch (err) {
      if (err instanceof RangeError) throw new PayloadTooLargeException({code: 'invalid_request'} satisfies ApiErrorBody);
      if ((err as NodeJS.ErrnoException).code === 'EEXIST') throw new ConflictException({code: 'attachment_exists'} satisfies ApiErrorBody);
      throw err;
    }
    return {};
  }

  @Get()
  async download(@Query() query: Record<string, unknown>, @Res() res: Response) {
    const {storage, key} = this.check('GET', query);
    const size = await storage.size(key);
    if (size === null) throw notFound();
    // User files share the app's origin: always a download, never rendered.
    res.attachment(basename(key).replace(/^[0-9a-f-]{36}-/, ''));
    res.set({'content-type': 'application/octet-stream', 'content-length': String(size), 'x-content-type-options': 'nosniff'});
    await pipeline(createReadStream(storage.pathOf(key)), res);
  }
}
