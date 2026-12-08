import {afterEach, describe, expect, it} from 'vitest';
import {db} from '../db';
import {resetPassword, updateProfile} from './auth';

const ada = db.users.find((u) => u.id === 'u_ada')!;
const seedName = ada.name;
const seedPassword = ada.password;

afterEach(() => {
  ada.name = seedName;
  ada.password = seedPassword;
  db.resetTokens.set('valid-reset-token', 'u_ada');
});

describe('updateProfile', () => {
  it('trims the new name and returns it in the session', () => {
    expect(updateProfile('u_ada', {name: '  Ada King '}).user).toEqual({id: 'u_ada', name: 'Ada King', email: ada.email});
  });

  it('rejects a blank name and keeps the old one', () => {
    expect(() => updateProfile('u_ada', {name: '   '})).toThrow();
    expect(ada.name).toBe(seedName);
  });
});

describe('resetPassword', () => {
  it('updates password for a valid token and invalidates token reuse', () => {
    expect(resetPassword({token: 'valid-reset-token', password: 'new-password-123'})).toEqual({ok: true});
    expect(ada.password).toBe('new-password-123');
    expect(resetPassword({token: 'valid-reset-token', password: 'another-password'})).toBeNull();
  });

  it('rejects an unknown token without changing the password', () => {
    expect(resetPassword({token: 'bogus-token', password: 'new-password-123'})).toBeNull();
    expect(ada.password).toBe(seedPassword);
  });
});
