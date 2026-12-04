import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
  SetMetadata,
} from '@nestjs/common';
import {Reflector} from '@nestjs/core';
import type {ApiErrorBody, Workspace, WorkspaceRole} from '@oxygen-pm/shared';
import type {AuthenticatedRequest} from '../auth/auth.guard';
import {PrismaService} from '../prisma/prisma.service';

export const WORKSPACE_ROLES_KEY = 'workspace_roles';
export const RequireWorkspaceRoles = (...roles: WorkspaceRole[]) => SetMetadata(WORKSPACE_ROLES_KEY, roles);

export type WorkspaceRequest = AuthenticatedRequest & {
  workspace: Workspace;
  workspaceRole: WorkspaceRole;
};

@Injectable()
export class WorkspaceMemberGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const slug = typeof req.params.slug === 'string' ? req.params.slug : '';
    if (!slug || slug.includes('\0')) {
      throw new NotFoundException({code: 'workspace_not_found'} satisfies ApiErrorBody);
    }

    const workspace = await this.prisma.workspace.findUnique({
      where: {slug},
      select: {id: true, slug: true, name: true},
    });
    const membership = workspace
      ? await this.prisma.workspaceMember.findUnique({
          where: {workspaceId_userId: {workspaceId: workspace.id, userId: req.user.id}},
          select: {role: true},
        })
      : null;

    if (!workspace || !membership) {
      throw new NotFoundException({code: 'workspace_not_found'} satisfies ApiErrorBody);
    }

    const role = membership.role as WorkspaceRole;
    const allowedRoles = this.reflector.getAllAndOverride<WorkspaceRole[] | undefined>(WORKSPACE_ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (allowedRoles && !allowedRoles.includes(role)) {
      throw new ForbiddenException({code: 'forbidden'} satisfies ApiErrorBody);
    }

    (req as WorkspaceRequest).workspace = workspace;
    (req as WorkspaceRequest).workspaceRole = role;
    return true;
  }
}
