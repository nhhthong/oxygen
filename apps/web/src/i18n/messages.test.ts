import {describe, expect, it} from 'vitest';
import en from '../../messages/en.json' with {type: 'json'};
import vi from '../../messages/vi.json' with {type: 'json'};

function keys(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix];
  return Object.entries(value).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k));
}

describe('messages', () => {
  it('has the same keys in every language', () => {
    expect(keys(vi).sort()).toEqual(keys(en).sort());
  });
});
