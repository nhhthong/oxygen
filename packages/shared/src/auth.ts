import {z} from 'zod';

export const Email = z.email().max(254);

export const ForgotPasswordRequest = z.object({
  email: Email,
});
export type ForgotPasswordRequest = z.infer<typeof ForgotPasswordRequest>;

/** Always accepted, whether or not the address has an account, so the endpoint does not reveal accounts. */
export const ForgotPasswordResponse = z.object({
  accepted: z.literal(true),
});
export type ForgotPasswordResponse = z.infer<typeof ForgotPasswordResponse>;
