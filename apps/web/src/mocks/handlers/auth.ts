import {
  ForgotPasswordRequest,
  LoginRequest,
  ResendVerificationRequest,
  SignupRequest,
  UpdateProfileRequest,
  type ApiErrorBody,
  type ForgotPasswordResponse,
  type Session,
} from '@oxygen-pm/shared';
import {HttpResponse, http} from 'msw/http';
import {db, sessionFor} from '../db';

const invalidRequest = () => HttpResponse.json({code: 'invalid_request'} satisfies ApiErrorBody, {status: 400});

/** Renames the user; the session carries the new name. */
export function updateProfile(userId: string, request: UpdateProfileRequest): Session {
  const user = db.users.find((u) => u.id === userId);
  if (!user) throw new Error(`mock user ${userId} missing`);
  user.name = UpdateProfileRequest.parse(request).name;
  return sessionFor(userId);
}

export const authHandlers = [
  http.get('*/api/auth/session', () => {
    if (!db.sessionUserId) {
      return HttpResponse.json({code: 'unauthenticated'} satisfies ApiErrorBody, {status: 401});
    }
    return HttpResponse.json(sessionFor(db.sessionUserId) satisfies Session);
  }),
  http.patch('*/api/auth/me', async ({request}) => {
    if (!db.sessionUserId) return HttpResponse.json({code: 'unauthenticated'} satisfies ApiErrorBody, {status: 401});
    const parsed = UpdateProfileRequest.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return invalidRequest();
    return HttpResponse.json(updateProfile(db.sessionUserId, parsed.data));
  }),
  http.post('*/api/auth/signup', async ({request}) => {
    const parsed = SignupRequest.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return invalidRequest();
    const email = parsed.data.email.toLowerCase();
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      return HttpResponse.json({code: 'email_taken'} satisfies ApiErrorBody, {status: 409});
    }
    const user = {id: `u_${db.users.length + 1}`, name: parsed.data.name, email, password: parsed.data.password};
    db.users.push(user);
    db.sessionUserId = user.id;
    return HttpResponse.json(sessionFor(user.id) satisfies Session, {status: 201});
  }),
  http.post('*/api/auth/resend-verification', async ({request}) => {
    const parsed = ResendVerificationRequest.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return invalidRequest();
    return HttpResponse.json({accepted: true} satisfies ForgotPasswordResponse, {status: 202});
  }),
  http.post('*/api/auth/login', async ({request}) => {
    const parsed = LoginRequest.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return invalidRequest();
    const email = parsed.data.email.toLowerCase();
    const user = db.users.find((u) => u.email.toLowerCase() === email && u.password === parsed.data.password);
    if (!user) {
      return HttpResponse.json({code: 'invalid_credentials'} satisfies ApiErrorBody, {status: 401});
    }
    db.sessionUserId = user.id;
    return HttpResponse.json(sessionFor(user.id) satisfies Session);
  }),
  // The mock server has no OAuth credentials, as a real server without them.
  http.post('*/api/auth/sign-in/social', () => HttpResponse.json({code: 'PROVIDER_NOT_FOUND'} satisfies ApiErrorBody, {status: 404})),
  http.post('*/api/auth/logout', () => {
    db.sessionUserId = null;
    return new HttpResponse(null, {status: 204});
  }),
  http.post('*/api/auth/forgot-password', async ({request}) => {
    const parsed = ForgotPasswordRequest.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return invalidRequest();
    db.passwordResets.push(parsed.data.email);
    return HttpResponse.json({accepted: true} satisfies ForgotPasswordResponse, {status: 202});
  }),
];
