import {z} from 'zod';

export const Email = z.email().max(254);
export const Password = z.string().min(8).max(128);

export const ForgotPasswordRequest = z.object({
  email: Email,
});
export type ForgotPasswordRequest = z.infer<typeof ForgotPasswordRequest>;

/** Always accepted, whether or not the address has an account, so the endpoint does not reveal accounts. */
export const ForgotPasswordResponse = z.object({
  accepted: z.literal(true),
});
export type ForgotPasswordResponse = z.infer<typeof ForgotPasswordResponse>;

export const ResetPasswordRequest = z.object({
  token: z.string().min(1),
  password: Password,
});
export type ResetPasswordRequest = z.infer<typeof ResetPasswordRequest>;

export const ResetPasswordResponse = z.object({
  ok: z.literal(true),
});
export type ResetPasswordResponse = z.infer<typeof ResetPasswordResponse>;

export const LoginRequest = z.object({
  email: Email,
  password: z.string().min(1),
});
export type LoginRequest = z.infer<typeof LoginRequest>;

export const SessionUser = z.object({
  id: z.string(),
  name: z.string(),
  email: Email,
});
export type SessionUser = z.infer<typeof SessionUser>;

export const SignupRequest = z.object({
  name: z.string().trim().min(1).max(80),
  email: Email,
  password: Password,
});
export type SignupRequest = z.infer<typeof SignupRequest>;

/** Body of `PATCH /api/auth/me`: the display name, as at signup. The email does not change here. */
export const UpdateProfileRequest = z.object({name: SignupRequest.shape.name});
export type UpdateProfileRequest = z.input<typeof UpdateProfileRequest>;

export const ResendVerificationRequest = z.object({
  email: Email,
});
export type ResendVerificationRequest = z.infer<typeof ResendVerificationRequest>;

export const OAuthProvider = z.enum(['github', 'google']);
export type OAuthProvider = z.infer<typeof OAuthProvider>;

/** Body of `POST /api/auth/sign-in/social` (Better Auth). A provider without server credentials answers 404. */
export const SocialSignInRequest = z.object({
  provider: OAuthProvider,
  callbackURL: z.string(),
  errorCallbackURL: z.string(),
});
export type SocialSignInRequest = z.infer<typeof SocialSignInRequest>;

/** The provider's consent page, where the browser goes next. */
export const SocialSignInResponse = z.object({url: z.url()});
export type SocialSignInResponse = z.infer<typeof SocialSignInResponse>;
