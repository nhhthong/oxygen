import {describe, expect, it} from 'vitest';
import {InviteMembersRequest, MAX_INVITES_PER_REQUEST, parseEmailList} from './invite';

describe('parseEmailList', () => {
  it('splits on commas, spaces and newlines', () => {
    expect(parseEmailList('bo@example.com, cy@example.com\n dee@example.com;')).toEqual([
      'bo@example.com',
      'cy@example.com',
      'dee@example.com',
    ]);
  });
});

describe('InviteMembersRequest', () => {
  it('accepts two addresses', () => {
    expect(InviteMembersRequest.safeParse({emails: ['bo@example.com', 'cy@example.com']}).success).toBe(true);
  });

  it('rejects an empty list', () => {
    expect(InviteMembersRequest.safeParse({emails: []}).success).toBe(false);
  });

  it('rejects a duplicate, ignoring case', () => {
    expect(InviteMembersRequest.safeParse({emails: ['bo@example.com', 'BO@example.com']}).success).toBe(false);
  });

  it('rejects an invalid address', () => {
    expect(InviteMembersRequest.safeParse({emails: ['bo@']}).success).toBe(false);
  });

  it(`rejects more than ${MAX_INVITES_PER_REQUEST}`, () => {
    const emails = Array.from({length: MAX_INVITES_PER_REQUEST + 1}, (_, i) => `u${i}@example.com`);
    expect(InviteMembersRequest.safeParse({emails}).success).toBe(false);
  });
});
