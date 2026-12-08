const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const ORIGIN = 'http://localhost';

/**
 * Validates a `?next=` redirect target: allows only relative same-origin paths starting with `/`,
 * rejecting protocol-relative (`//`), backslash (`/\`), external origins, and control characters.
 */
export function safeNextPath(raw: string | null): string | null {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\') || CONTROL_CHARS.test(raw)) {
    return null;
  }
  try {
    return new URL(raw, ORIGIN).origin === ORIGIN ? raw : null;
  } catch {
    return null;
  }
}
