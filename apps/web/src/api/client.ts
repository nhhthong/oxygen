import {ApiErrorBody} from '@oxygen-pm/shared';
import type {z} from 'zod';
import {whenApiReady} from './ready';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
  ) {
    super(`API ${status}: ${code}`);
    this.name = 'ApiError';
  }
}

type Options<S extends z.ZodType> = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  response: S;
};

function apiOrigin() {
  return typeof window === 'undefined' ? 'http://localhost' : window.location.origin;
}

/** Calls `/api{path}` and returns the body parsed by the shared `response` schema. */
export async function apiRequest<S extends z.ZodType>(
  path: string,
  {method = 'GET', body, response}: Options<S>,
): Promise<z.infer<S>> {
  await whenApiReady();
  const res = await fetch(new URL(`/api${path}`, apiOrigin()), {
    method,
    headers: body === undefined ? undefined : {'content-type': 'application/json'},
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data: unknown = res.status === 204 ? undefined : await res.json().catch(() => undefined);
  if (!res.ok) {
    const error = ApiErrorBody.safeParse(data);
    throw new ApiError(res.status, error.success ? error.data.code : 'unknown');
  }
  return response.parse(data);
}
