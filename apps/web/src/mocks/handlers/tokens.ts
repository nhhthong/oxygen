import {CreateApiTokenRequest, type ApiErrorBody, type ApiToken, type ApiTokenList, type CreateApiTokenResponse} from '@oxygen-pm/shared';
import {HttpResponse, http} from 'msw/http';
import {db} from '../db';

const error = (code: string, status: number) => HttpResponse.json({code} satisfies ApiErrorBody, {status});
/** 32 symbols: 256 is a multiple of 32, so `byte % 32` picks each one equally often. */
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz234567';

/** Makes a token for the user; the secret is `oxy_` and 32 random base32 characters (160 bits). */
export function issueToken(userId: string, name: string, now: Date): CreateApiTokenResponse {
  const random = crypto.getRandomValues(new Uint8Array(32));
  const secret = `oxy_${Array.from(random, (byte) => ALPHABET[byte % ALPHABET.length]).join('')}`;
  const token: ApiToken = {id: `tok_${crypto.randomUUID()}`, name, prefix: secret.slice(0, 8), createdAt: now.toISOString(), lastUsedAt: null};
  db.apiTokens.push({...token, userId, secret});
  return {token, secret};
}

/** The user's tokens, newest first, without their secrets. */
export function listTokens(userId: string): ApiTokenList {
  const tokens = db.apiTokens
    .filter((t) => t.userId === userId)
    .map(({userId: _, secret: __, ...token}) => token)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  return {tokens};
}

/** Deletes the user's token; false when the user has no token with that id. */
export function revokeToken(userId: string, id: string): boolean {
  const index = db.apiTokens.findIndex((t) => t.userId === userId && t.id === id);
  if (index < 0) return false;
  db.apiTokens.splice(index, 1);
  return true;
}

export const tokenHandlers = [
  http.get('*/api/tokens', () => {
    const userId = db.sessionUserId;
    if (!userId) return error('unauthenticated', 401);
    return HttpResponse.json(listTokens(userId));
  }),
  http.post('*/api/tokens', async ({request}) => {
    const userId = db.sessionUserId;
    if (!userId) return error('unauthenticated', 401);
    const parsed = CreateApiTokenRequest.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return error('invalid_request', 400);
    return HttpResponse.json(issueToken(userId, parsed.data.name, new Date()), {status: 201});
  }),
  http.delete('*/api/tokens/:id', ({params}) => {
    const userId = db.sessionUserId;
    if (!userId) return error('unauthenticated', 401);
    if (!revokeToken(userId, String(params.id))) return error('token_not_found', 404);
    return new HttpResponse(null, {status: 204});
  }),
];
