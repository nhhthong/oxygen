import {canAccessProject, type ProjectVisibility, type WorkspaceRole} from '@oxygen-pm/shared';
import {Prisma} from '@prisma/client';

/**
 * Prisma `ProjectWhereInput` filter for projects accessible to `(userId, role)` in `workspaceId` (D-13).
 * Workspace Owners see all projects; Admins, Members, and Guests see `workspace` projects plus `private`
 * projects where they have an explicit `ProjectMember` row.
 */
export function accessibleProjectWhere(
  workspaceId: string,
  userId: string,
  role: WorkspaceRole,
): Prisma.ProjectWhereInput {
  if (role === 'owner') {
    return {workspaceId};
  }
  return {
    workspaceId,
    OR: [{visibility: 'workspace'}, {members: {some: {userId}}}],
  };
}

/**
 * Raw SQL predicate fragment for a `Project` table alias enforcing D-13 visibility rules.
 * Evaluates to `TRUE` for Workspace Owners; otherwise requires `visibility <> 'private'`
 * or an explicit `ProjectMember` row for `(projectId, userId)`.
 */
export function accessibleProjectSql(userId: string, role: WorkspaceRole, alias = 'p'): Prisma.Sql {
  if (role === 'owner') {
    return Prisma.sql`TRUE`;
  }
  const col = (name: string) => Prisma.raw(`${alias}."${name}"`);
  return Prisma.sql`(${col('visibility')} <> 'private' OR EXISTS (SELECT 1 FROM "ProjectMember" pm WHERE pm."projectId" = ${col('id')} AND pm."userId" = ${userId}))`;
}

export function hasProjectAccess(visibility: string, workspaceRole: WorkspaceRole, isProjectMember: boolean): boolean {
  return canAccessProject(visibility as ProjectVisibility, workspaceRole, isProjectMember);
}
