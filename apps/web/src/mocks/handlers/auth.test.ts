import {afterEach, describe, expect, it} from 'vitest';
import {db} from '../db';
import {updateProfile} from './auth';

const ada = db.users.find((u) => u.id === 'u_ada')!;
const seedName = ada.name;

afterEach(() => {
  ada.name = seedName;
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
