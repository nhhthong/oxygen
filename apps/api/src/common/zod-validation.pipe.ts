import {BadRequestException, type PipeTransform} from '@nestjs/common';
import type {ApiErrorBody} from '@oxygen-pm/shared';
import type {z} from 'zod';

function containsNullByte(value: unknown): boolean {
  if (typeof value === 'string') return value.includes('\0');
  if (Array.isArray(value)) return value.some(containsNullByte);
  if (value !== null && typeof value === 'object') {
    return Object.values(value).some(containsNullByte);
  }
  return false;
}

export class ZodValidationPipe<T extends z.ZodType> implements PipeTransform {
  constructor(private readonly schema: T) {}

  transform(value: unknown): z.infer<T> {
    if (containsNullByte(value)) {
      throw new BadRequestException({code: 'invalid_request'} satisfies ApiErrorBody);
    }
    const parsed = this.schema.safeParse(value);
    if (!parsed.success) {
      throw new BadRequestException({code: 'invalid_request'} satisfies ApiErrorBody);
    }
    return parsed.data;
  }
}
