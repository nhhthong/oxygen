import {describe, expect, it} from 'vitest';
import {safeNextPath} from './safeNext';

describe('safeNextPath', () => {
  it('accepts relative same-origin paths', () => {
    expect(safeNextPath('/invite/demo-invite-token')).toBe('/invite/demo-invite-token');
    expect(safeNextPath('/acme/home?tab=tasks#top')).toBe('/acme/home?tab=tasks#top');
    expect(safeNextPath('/')).toBe('/');
  });

  it('rejects null, empty, and non-relative inputs', () => {
    expect(safeNextPath(null)).toBeNull();
    expect(safeNextPath('')).toBeNull();
    expect(safeNextPath('invite/abc')).toBeNull();
    expect(safeNextPath(' https://evil.com')).toBeNull();
  });

  it('rejects external URLs, protocol-relative URLs, backslash bypasses, and schemes', () => {
    expect(safeNextPath('https://evil.com')).toBeNull();
    expect(safeNextPath('http://evil.com/invite/abc')).toBeNull();
    expect(safeNextPath('//evil.com')).toBeNull();
    expect(safeNextPath('//evil.com/invite/abc')).toBeNull();
    expect(safeNextPath('/\\evil.com')).toBeNull();
    expect(safeNextPath('javascript:alert(1)')).toBeNull();
  });

  it('rejects paths containing control characters or CR/LF', () => {
    expect(safeNextPath('/invite/abc\r\nSet-Cookie: x=1')).toBeNull();
    expect(safeNextPath('/invite/abc\n')).toBeNull();
    expect(safeNextPath('/\t/evil.com')).toBeNull();
    expect(safeNextPath('/invite/\u0000abc')).toBeNull();
  });
});
