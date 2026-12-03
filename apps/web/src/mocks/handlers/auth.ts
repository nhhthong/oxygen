import {
  ForgotPasswordRequest,
  LoginRequest,
  type ApiErrorBody,
  type ForgotPasswordResponse,
  type Session,
} from '@oxygen-pm/shared';
import {HttpResponse, http} from 'msw/http';
import {db, sessionFor} from '../db';

const invalidRequest = () => HttpResponse.json({code: 'invalid_request'} satisfies ApiErrorBody, {status: 400});

export const authHandlers = [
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
  http.post('*/api/auth/forgot-password', async ({request}) => {
    const parsed = ForgotPasswordRequest.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return invalidRequest();
    db.passwordResets.push(parsed.data.email);
    return HttpResponse.json({accepted: true} satisfies ForgotPasswordResponse, {status: 202});
  }),
];
