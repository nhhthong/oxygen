import {HttpResponse, http} from 'msw/http';
import {setupServer} from 'msw/node';
import {afterAll, afterEach, beforeAll, describe, expect, it} from 'vitest';
import {handlers} from '@/mocks/handlers';
import {requestPasswordReset} from './auth';
import {ApiError} from './client';

const server = setupServer(...handlers);
beforeAll(() => server.listen({onUnhandledFrame: 'error'}));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

describe('requestPasswordReset', () => {
  it('returns the parsed 202 body from the mock handler', async () => {
    await expect(requestPasswordReset({email: 'ada@oxygen.dev'})).resolves.toEqual({accepted: true});
  });

  it('throws ApiError with the server code on a 400', async () => {
    await expect(requestPasswordReset({email: 'nope'})).rejects.toMatchObject({status: 400, code: 'invalid_request'});
  });

  it('throws when the response breaks the shared schema', async () => {
    server.use(http.post('*/api/auth/forgot-password', () => HttpResponse.json({accepted: 'yes'}, {status: 202})));
    const result = requestPasswordReset({email: 'ada@oxygen.dev'});
    await expect(result).rejects.toThrow();
    await expect(result).rejects.not.toBeInstanceOf(ApiError);
  });
});
