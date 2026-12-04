import {describe, expect, it} from 'vitest';
import {CreateApiTokenRequest} from './token';

describe('CreateApiTokenRequest', () => {
  it('trims the name and rejects a blank or over-long one', () => {
    expect(CreateApiTokenRequest.parse({name: '  CI bot '})).toEqual({name: 'CI bot'});
    expect(CreateApiTokenRequest.safeParse({name: '   '}).success).toBe(false);
    expect(CreateApiTokenRequest.safeParse({name: 'x'.repeat(65)}).success).toBe(false);
  });
});
