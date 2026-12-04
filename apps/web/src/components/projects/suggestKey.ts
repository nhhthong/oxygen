import {ProjectKey} from '@oxygen-pm/shared';

/** A project key from a name: initials of up to 4 words, or the first 3 characters of one word; '' if none is valid. */
export function suggestKey(name: string): string {
  const words = name
    .toUpperCase()
    .split(/\s+/)
    .map((w) => w.replace(/[^A-Z0-9]/g, ''))
    .filter(Boolean);
  const key = words.length > 1 ? words.slice(0, 4).map((w) => w[0]).join('') : (words[0] ?? '').slice(0, 3);
  return ProjectKey.safeParse(key).success ? key : '';
}
