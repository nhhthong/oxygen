import {describe, expect, it} from 'vitest';
import {CreateWorkspaceRequest, RESERVED_SLUGS, UpdateMemberRoleRequest, WorkspaceSlug, slugify} from './workspace';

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

describe('slugify', () => {
  it.each([
    ['Công ty Mặt Trời', 'cong-ty-mat-troi'],
    ['Moon Labs', 'moon-labs'],
    ['Đội Đặc nhiệm', 'doi-dac-nhiem'],
    ['  Acme  & Co. ', 'acme-co'],
  ])('%j -> %j', (name, slug) => {
    expect(slugify(name)).toBe(slug);
  });

  it('caps at 32 characters without a trailing hyphen', () => {
    const slug = slugify('a'.repeat(31) + ' bcd');
    expect(slug.length).toBeLessThanOrEqual(32);
    expect(slug.endsWith('-')).toBe(false);
  });
});

describe('CreateWorkspaceRequest', () => {
  it('rejects a reserved slug', () => {
    expect(CreateWorkspaceRequest.safeParse({name: 'Login', slug: 'login'}).success).toBe(false);
  });

  it('accepts name and slug', () => {
    expect(CreateWorkspaceRequest.safeParse({name: 'Moon Labs', slug: 'moon-labs'}).success).toBe(true);
  });
});

describe('UpdateMemberRoleRequest', () => {
  it('accepts the four roles and nothing else', () => {
    for (const role of ['owner', 'admin', 'member', 'guest']) expect(UpdateMemberRoleRequest.safeParse({role}).success).toBe(true);
    expect(UpdateMemberRoleRequest.safeParse({role: 'root'}).success).toBe(false);
  });
});
