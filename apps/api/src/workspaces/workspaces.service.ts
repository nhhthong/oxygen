import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import {
  type ApiErrorBody,
  type CreateWorkspaceRequest,
  DEFAULT_TASK_STATUSES,
  type InviteList,
  type InviteMembersRequest,
  type InviteMembersResponse,
  type MemberList,
  type ProjectColor,
  type ProjectStatus,
  type Workspace,
  type WorkspaceHome,
  type WorkspaceRole,
} from '@oxygen-pm/shared';
import {Prisma} from '@prisma/client';
import {PrismaService} from '../prisma/prisma.service';
import {RealtimeGateway} from '../realtime/realtime.gateway';

@Injectable()
export class WorkspacesService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly realtime?: RealtimeGateway,
  ) {}

  async createWorkspace(userId: string, body: CreateWorkspaceRequest): Promise<Workspace> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const workspace = await tx.workspace.create({
          data: {slug: body.slug, name: body.name},
          select: {id: true, slug: true, name: true},
        });
        await tx.workspaceMember.create({
          data: {workspaceId: workspace.id, userId, role: 'owner'},
        });
        const project = await tx.project.create({
          data: {
            workspaceId: workspace.id,
            key: 'GS',
            name: 'Getting started',
            status: 'active',
            color: 'green',
            description: '',
            leadId: userId,
          },
          select: {id: true},
        });
        await tx.projectMember.create({
          data: {projectId: project.id, userId},
        });
        await tx.taskStatus.createMany({
          data: DEFAULT_TASK_STATUSES.map((s, idx) => ({
            projectId: project.id,
            slug: s.id,
            name: s.name,
            category: s.category,
            position: idx,
          })),
        });
        return workspace;
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException({code: 'slug_taken'} satisfies ApiErrorBody);
      }
      throw err;
    }
  }

  async getWorkspaceHome(workspace: Workspace): Promise<WorkspaceHome> {
    const projects = await this.prisma.project.findMany({
      where: {workspaceId: workspace.id},
      include: {members: {select: {userId: true}}},
      orderBy: {createdAt: 'asc'},
    });

    return {
      workspace,
      projects: projects.map((p) => ({
        id: p.id,
        key: p.key,
        name: p.name,
        status: p.status as ProjectStatus,
        color: p.color as ProjectColor,
        description: p.description,
        leadId: p.leadId,
        memberIds: p.members.map((m) => m.userId),
        startDate: p.startDate,
        endDate: p.endDate,
      })),
    };
  }

  async listMembers(workspaceId: string): Promise<MemberList> {
    const rows = await this.prisma.workspaceMember.findMany({
      where: {workspaceId},
      include: {user: {select: {id: true, name: true, email: true}}},
      orderBy: {createdAt: 'asc'},
    });
    return {
      members: rows.map((r) => ({
        id: r.user.id,
        name: r.user.name,
        email: r.user.email,
        role: r.role as WorkspaceRole,
      })),
    };
  }

  private async withLockedMembershipMutation(
    workspaceId: string,
    actorUserId: string,
    targetUserId: string,
    fn: (
      tx: Prisma.TransactionClient,
      actorRole: WorkspaceRole,
      target: {id: string; role: WorkspaceRole},
    ) => Promise<void>,
  ) {
    await this.prisma.$transaction(async (tx) => {
      // Serialize member role/removal mutations per workspace to prevent TOCTOU on last_owner and actorRole.
      await tx.$queryRaw`SELECT id FROM "Workspace" WHERE id = ${workspaceId} FOR UPDATE`;
      const actor = await tx.workspaceMember.findUnique({
        where: {workspaceId_userId: {workspaceId, userId: actorUserId}},
        select: {role: true},
      });
      if (!actor) {
        throw new NotFoundException({code: 'workspace_not_found'} satisfies ApiErrorBody);
      }
      const target = await tx.workspaceMember.findUnique({
        where: {workspaceId_userId: {workspaceId, userId: targetUserId}},
        select: {id: true, role: true},
      });
      if (!target) {
        throw new NotFoundException({code: 'member_not_found'} satisfies ApiErrorBody);
      }
      await fn(tx, actor.role as WorkspaceRole, {id: target.id, role: target.role as WorkspaceRole});
    });
  }

  async changeMemberRole(workspaceId: string, actorUserId: string, targetUserId: string, newRole: WorkspaceRole) {
    await this.withLockedMembershipMutation(workspaceId, actorUserId, targetUserId, async (tx, actorRole, target) => {
      if (actorRole !== 'owner' && (target.role === 'owner' || newRole === 'owner')) {
        throw new ForbiddenException({code: 'forbidden'} satisfies ApiErrorBody);
      }
      if (target.role === 'owner' && newRole !== 'owner') {
        const owners = await tx.workspaceMember.count({where: {workspaceId, role: 'owner'}});
        if (owners <= 1) {
          throw new ConflictException({code: 'last_owner'} satisfies ApiErrorBody);
        }
      }
      await tx.workspaceMember.update({
        where: {id: target.id},
        data: {role: newRole},
      });
    });
  }

  async removeMember(workspaceId: string, actorUserId: string, targetUserId: string) {
    await this.withLockedMembershipMutation(workspaceId, actorUserId, targetUserId, async (tx, actorRole, target) => {
      if (actorRole !== 'owner' && target.role === 'owner') {
        throw new ForbiddenException({code: 'forbidden'} satisfies ApiErrorBody);
      }
      if (target.role === 'owner') {
        const owners = await tx.workspaceMember.count({where: {workspaceId, role: 'owner'}});
        if (owners <= 1) {
          throw new ConflictException({code: 'last_owner'} satisfies ApiErrorBody);
        }
      }
      await tx.workspaceMember.delete({where: {id: target.id}});
      await tx.projectMember.deleteMany({
        where: {userId: targetUserId, project: {workspaceId}},
      });
      await tx.project.updateMany({
        where: {workspaceId, leadId: targetUserId},
        data: {leadId: null},
      });
      await tx.task.updateMany({
        where: {assigneeId: targetUserId, project: {workspaceId}},
        data: {assigneeId: null},
      });
    });
    await this.realtime?.evictUserFromWorkspace(workspaceId, targetUserId);
  }

  async inviteMembers(workspaceId: string, body: InviteMembersRequest): Promise<InviteMembersResponse> {
    const emails = [...new Set(body.emails.map((e) => e.toLowerCase()))];
    await this.prisma.$transaction(
      emails.map((email) =>
        this.prisma.workspaceInvite.upsert({
          where: {workspaceId_email: {workspaceId, email}},
          create: {workspaceId, email},
          update: {},
        }),
      ),
    );
    return {invited: emails.length};
  }

  async listInvites(workspaceId: string): Promise<InviteList> {
    const rows = await this.prisma.workspaceInvite.findMany({
      where: {workspaceId},
      select: {email: true},
      orderBy: {createdAt: 'asc'},
    });
    return {invites: rows};
  }
}
