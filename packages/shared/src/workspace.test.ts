import {describe, expect, it} from 'vitest';
import {RESERVED_SLUGS, WorkspaceSlug} from './workspace';

describe('WorkspaceSlug', () => {
  it.each(['acme', 'acme-labs', 'moon-labs-2', 'a1b'])('accepts %j', (slug) => {
    expect(WorkspaceSlug.safeParse(slug).success).toBe(true);
  });

  it.each(['A', 'a', 'ab', 'Acme', 'acme_labs', 'acme--labs', '-acme', 'acme-', 'x'.repeat(33)])('rejects %j', (slug) => {
    expect(WorkspaceSlug.safeParse(slug).success).toBe(false);
  });

  it.each([...RESERVED_SLUGS].filter((s) => s.length >= 3))('rejects the reserved route %j', (slug) => {
    expect(WorkspaceSlug.safeParse(slug).success).toBe(false);
  });
});
