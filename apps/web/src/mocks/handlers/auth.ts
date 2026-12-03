import {ForgotPasswordRequest, type ApiErrorBody, type ForgotPasswordResponse} from '@oxygen-pm/shared';
import {HttpResponse, http} from 'msw/http';
import {db} from '../db';

export const authHandlers = [
  http.post('*/api/auth/forgot-password', async ({request}) => {
    const parsed = ForgotPasswordRequest.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return HttpResponse.json({code: 'invalid_request'} satisfies ApiErrorBody, {status: 400});
    }
    db.passwordResets.push(parsed.data.email);
    return HttpResponse.json({accepted: true} satisfies ForgotPasswordResponse, {status: 202});
  }),
];
