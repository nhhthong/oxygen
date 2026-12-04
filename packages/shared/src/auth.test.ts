import {describe, expect, it} from 'vitest';
import {ForgotPasswordRequest, ForgotPasswordResponse, LoginRequest, SignupRequest, UpdateProfileRequest} from './auth';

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

describe('LoginRequest', () => {
  it('rejects an empty password', () => {
    expect(LoginRequest.safeParse({email: 'ada@oxygen.dev', password: ''}).success).toBe(false);
  });

  it('accepts email and password', () => {
    expect(LoginRequest.safeParse({email: 'ada@oxygen.dev', password: 'x'}).success).toBe(true);
  });
});

describe('SignupRequest', () => {
  const valid = {name: 'Grace Hopper', email: 'grace@example.com', password: '12345678'};

  it('accepts name, email and an 8-character password', () => {
    expect(SignupRequest.safeParse(valid).success).toBe(true);
  });

  it.each([
    ['an empty name', {...valid, name: '  '}],
    ['an invalid email', {...valid, email: 'grace@'}],
    ['a 7-character password', {...valid, password: '1234567'}],
  ])('rejects %s', (_case, body) => {
    expect(SignupRequest.safeParse(body).success).toBe(false);
  });
});

describe('UpdateProfileRequest', () => {
  it('trims the name and rejects a blank one', () => {
    expect(UpdateProfileRequest.parse({name: '  Ada King '})).toEqual({name: 'Ada King'});
    expect(UpdateProfileRequest.safeParse({name: '  '}).success).toBe(false);
  });
});
