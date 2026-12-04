import {z} from 'zod';

/** A personal API token as listed: the secret itself is never listed, only its first characters. */
export const ApiToken = z.object({
  id: z.string(),
  name: z.string(),
  /** The secret's first characters, to tell tokens apart (`oxy_a1b2`). */
  prefix: z.string(),
  createdAt: z.iso.datetime(),
  lastUsedAt: z.iso.datetime().nullable(),
});
export type ApiToken = z.infer<typeof ApiToken>;

/** `GET /api/tokens`: the signed-in user's tokens, newest first. */
export const ApiTokenList = z.object({tokens: z.array(ApiToken)});
export type ApiTokenList = z.infer<typeof ApiTokenList>;

/** Body of `POST /api/tokens`. */
export const CreateApiTokenRequest = z.object({name: z.string().trim().min(1).max(64)});
export type CreateApiTokenRequest = z.input<typeof CreateApiTokenRequest>;

/** `POST /api/tokens`: the only response that carries the full secret. */
export const CreateApiTokenResponse = z.object({token: ApiToken, secret: z.string().startsWith('oxy_')});
export type CreateApiTokenResponse = z.infer<typeof CreateApiTokenResponse>;
