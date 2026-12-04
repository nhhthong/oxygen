import {describe, expect, it} from 'vitest';
import {ProjectKey} from '@oxygen-pm/shared';
import {suggestKey} from './suggestKey';

describe('suggestKey', () => {
  it('takes initials of several words and the first three letters of one', () => {
    expect(suggestKey('Mobile App')).toBe('MA');
    expect(suggestKey('Design')).toBe('DES');
    expect(suggestKey('the new web site redesign')).toBe('TNWS');
  });
  it('drops what a key cannot hold and gives nothing it cannot make valid', () => {
    expect(suggestKey('Đà Nẵng 2027')).toBe('N2');
    expect(suggestKey('42')).toBe('');
    expect(suggestKey('')).toBe('');
  });
  it('only suggests valid keys', () => {
    for (const name of ['Mobile App', 'Design', 'x y']) expect(ProjectKey.safeParse(suggestKey(name)).success).toBe(true);
  });
});
