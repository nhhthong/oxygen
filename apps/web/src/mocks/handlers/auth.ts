import {
  ForgotPasswordRequest,
  LoginRequest,
  ResendVerificationRequest,
  SignupRequest,
  type ApiErrorBody,
  type ForgotPasswordResponse,
  type Session,
} from '@oxygen-pm/shared';
import {HttpResponse, http} from 'msw/http';
import {db, sessionFor} from '../db';

const invalidRequest = () => HttpResponse.json({code: 'invalid_request'} satisfies ApiErrorBody, {status: 400});

export const authHandlers = [
  http.get('*/api/auth/session', () => {
    if (!db.sessionUserId) {
      return HttpResponse.json({code: 'unauthenticated'} satisfies ApiErrorBody, {status: 401});
    }
    return HttpResponse.json(sessionFor(db.sessionUserId) satisfies Session);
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
