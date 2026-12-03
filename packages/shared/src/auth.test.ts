import {describe, expect, it} from 'vitest';
import {ForgotPasswordRequest, ForgotPasswordResponse} from './auth';

describe('ForgotPasswordRequest', () => {
  it('accepts an email address', () => {
    expect(ForgotPasswordRequest.safeParse({email: 'ada@oxygen.dev'}).success).toBe(true);
  });

  it.each(['not-an-email', '', 'ada@', '@oxygen.dev'])('rejects %j', (email) => {
    expect(ForgotPasswordRequest.safeParse({email}).success).toBe(false);
  });
});

describe('ForgotPasswordResponse', () => {
  it('requires accepted: true', () => {
    expect(ForgotPasswordResponse.safeParse({accepted: true}).success).toBe(true);
    expect(ForgotPasswordResponse.safeParse({accepted: false}).success).toBe(false);
  });
});
