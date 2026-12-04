import type {Workspace, WorkspaceRole} from '@oxygen-pm/shared';
import {db} from '../db';

export type AccessError = {code: string; status: number};

/**
 * Checks the signed-in user against a workspace: any member passes, or only `roles` when given.
 * A non-member gets the same answer as for a workspace that does not exist, so slugs do not leak.
 */
export function workspaceAccess(
  userId: string | null,
  slug: unknown,
  roles?: readonly WorkspaceRole[],
): {workspace: Workspace; role: WorkspaceRole} | AccessError {
  if (!userId) return {code: 'unauthenticated', status: 401};
  const workspace = db.workspaces.find((w) => w.slug === slug);
  const membership = workspace && db.memberships.find((m) => m.workspaceId === workspace.id && m.userId === userId);
  if (!workspace || !membership) return {code: 'workspace_not_found', status: 404};
  if (roles && !roles.includes(membership.role)) return {code: 'forbidden', status: 403};
  return {workspace, role: membership.role};
}
