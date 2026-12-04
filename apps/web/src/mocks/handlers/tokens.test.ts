import {afterEach, describe, expect, it} from 'vitest';
import {db} from '../db';
import {issueToken, listTokens, revokeToken} from './tokens';

afterEach(() => {
  db.apiTokens.length = 0;
});

describe('API tokens', () => {
  it('returns the secret once and lists only its prefix, newest first', () => {
    const first = issueToken('u_ada', 'CI bot', new Date('2026-12-01T00:00:00.000Z'));
    const second = issueToken('u_ada', 'Laptop', new Date('2026-12-02T00:00:00.000Z'));
    issueToken('u_other', 'Not mine', new Date('2026-12-03T00:00:00.000Z'));

    expect(first.secret).toMatch(/^oxy_[a-z2-7]{32}$/);
    expect(first.token.prefix).toBe(first.secret.slice(0, 8));
    const {tokens} = listTokens('u_ada');
    expect(tokens.map((t) => t.name)).toEqual(['Laptop', 'CI bot']);
    expect(JSON.stringify(tokens)).not.toContain(first.secret);
    expect(JSON.stringify(tokens)).not.toContain(second.secret);
  });

  it('revokes only the owner’s token', () => {
    const {token} = issueToken('u_ada', 'CI bot', new Date());
    expect(revokeToken('u_other', token.id)).toBe(false);
    expect(revokeToken('u_ada', token.id)).toBe(true);
    expect(listTokens('u_ada').tokens).toEqual([]);
    expect(revokeToken('u_ada', token.id)).toBe(false);
  });
});
