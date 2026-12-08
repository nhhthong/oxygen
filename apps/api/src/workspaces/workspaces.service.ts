import {
  ConflictException,
  ForbiddenException,
  GoneException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import {
  type AcceptInviteResponse,
  type ApiErrorBody,
  type CreateLabelRequest,
  type CreateSavedViewRequest,
  type CreateWorkspaceRequest,
  DEFAULT_TASK_STATUSES,
  type InviteList,
  type InviteMembersRequest,
  type InviteMembersResponse,
  type InvitePreviewResponse,
  type LabelColor,
  type LabelList,
  MEMBER_MANAGERS,
  type MemberList,
  type ProjectColor,
  type ProjectStatus,
  type ProjectVisibility,
  type SavedView,
  SavedViewFilters,
  type SavedViewList,
  type SessionUser,
  type UpdateLabelRequest,
  type Workspace,
  type WorkspaceHome,
  type WorkspaceLabel,
  type WorkspaceRole,
} from '@oxygen-pm/shared';
import {Prisma} from '@prisma/client';
import {createHash, randomBytes} from 'node:crypto';
import {MailService} from '../mail/mail.service';
import {PrismaService} from '../prisma/prisma.service';
import {accessibleProjectWhere} from '../projects/project-access';
import {RealtimeGateway} from '../realtime/realtime.gateway';

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

function hashInviteToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function getWebBaseUrl(): string {
  return (process.env.WEB_URL || process.env.BETTER_AUTH_URL || 'http://localhost:3000').replace(/\/+$/, '');
}

@Injectable()
export class WorkspacesService {
  private readonly logger = new Logger(WorkspacesService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly realtime?: RealtimeGateway,
    @Optional() private readonly mail?: MailService,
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

  async getWorkspaceHome(workspace: Workspace, userId: string, role: WorkspaceRole): Promise<WorkspaceHome> {
    const projects = await this.prisma.project.findMany({
      where: accessibleProjectWhere(workspace.id, userId, role),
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
        visibility: (p.visibility as ProjectVisibility) ?? 'workspace',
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
      await tx.taskWatcher.deleteMany({
        where: {userId: targetUserId, task: {project: {workspaceId}}},
      });
    });
    await this.realtime?.evictUserFromWorkspace(workspaceId, targetUserId);
  }

  async inviteMembers(
    workspace: Workspace,
    actorUserId: string,
    body: InviteMembersRequest,
  ): Promise<InviteMembersResponse> {
    const emails = [...new Set(body.emails.map((e) => e.toLowerCase()))];
    const expiresAt = new Date(Date.now() + INVITE_TTL_MS);
    const entries = emails.map((email) => {
      const token = randomBytes(32).toString('base64url');
      return {email, token, tokenHash: hashInviteToken(token)};
    });

    await this.prisma.$transaction(async (tx) => {
      // Serialize invite rotation against acceptInvite (both lock Workspace FOR UPDATE) to prevent stale-token races and deadlocks.
      await tx.$queryRaw`SELECT id FROM "Workspace" WHERE id = ${workspace.id} FOR UPDATE`;
      for (const {email, tokenHash} of entries) {
        await tx.workspaceInvite.upsert({
          where: {workspaceId_email: {workspaceId: workspace.id, email}},
          create: {workspaceId: workspace.id, email, tokenHash, expiresAt, invitedById: actorUserId},
          update: {tokenHash, expiresAt, invitedById: actorUserId},
        });
      }
    });

    if (this.mail) {
      const baseUrl = getWebBaseUrl();
      for (const {email, token} of entries) {
        const inviteUrl = `${baseUrl}/invite/${token}`;
        try {
          await this.mail.send({
            to: email,
            subject: `You're invited to join ${workspace.name} on Oxygen`,
            text: `You have been invited to join ${workspace.name} on Oxygen. Open this link to accept: ${inviteUrl}`,
          });
        } catch (err) {
          this.logger.warn(
            `Failed to send workspace invite email to ${email}: ${err instanceof Error ? err.message : String(err)}`,
          );
        }
      }
    }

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

  async previewInvite(token: string): Promise<InvitePreviewResponse> {
    if (!token || token.includes('\0')) {
      throw new NotFoundException({code: 'invite_not_found'} satisfies ApiErrorBody);
    }
    const invite = await this.prisma.workspaceInvite.findUnique({
      where: {tokenHash: hashInviteToken(token)},
      include: {workspace: {select: {name: true, slug: true}}},
    });
    if (!invite) {
      throw new NotFoundException({code: 'invite_not_found'} satisfies ApiErrorBody);
    }
    if (!invite.expiresAt || invite.expiresAt.getTime() <= Date.now()) {
      throw new GoneException({code: 'invite_expired'} satisfies ApiErrorBody);
    }
    return {
      workspaceName: invite.workspace.name,
      workspaceSlug: invite.workspace.slug,
      email: invite.email,
      expiresAt: invite.expiresAt.toISOString(),
    };
  }

  async acceptInvite(token: string, user: SessionUser): Promise<AcceptInviteResponse> {
    if (!token || token.includes('\0')) {
      throw new NotFoundException({code: 'invite_not_found'} satisfies ApiErrorBody);
    }
    const tokenHash = hashInviteToken(token);
    return this.prisma.$transaction(async (tx) => {
      const initial = await tx.workspaceInvite.findUnique({
        where: {tokenHash},
        select: {workspaceId: true},
      });
      if (!initial) {
        throw new NotFoundException({code: 'invite_not_found'} satisfies ApiErrorBody);
      }
      // Lock the Workspace row first (global lock hierarchy) before re-reading and mutating membership/invite.
      await tx.$queryRaw`SELECT id FROM "Workspace" WHERE id = ${initial.workspaceId} FOR UPDATE`;
      const invite = await tx.workspaceInvite.findUnique({
        where: {tokenHash},
        include: {workspace: {select: {id: true, slug: true, name: true}}},
      });
      if (!invite) {
        throw new NotFoundException({code: 'invite_not_found'} satisfies ApiErrorBody);
      }
      if (!invite.expiresAt || invite.expiresAt.getTime() <= Date.now()) {
        throw new GoneException({code: 'invite_expired'} satisfies ApiErrorBody);
      }
      if (user.email.toLowerCase() !== invite.email.toLowerCase()) {
        throw new ForbiddenException({code: 'email_mismatch'} satisfies ApiErrorBody);
      }
      await tx.workspaceMember.upsert({
        where: {workspaceId_userId: {workspaceId: invite.workspaceId, userId: user.id}},
        create: {workspaceId: invite.workspaceId, userId: user.id, role: 'member'},
        update: {},
      });
      await tx.workspaceInvite.delete({where: {id: invite.id}});
      return {workspace: invite.workspace};
    });
  }

  private toWorkspaceLabel(row: {id: string; name: string; color: string; createdAt: Date}): WorkspaceLabel {
    return {
      id: row.id,
      name: row.name,
      color: row.color as LabelColor,
      createdAt: row.createdAt.toISOString(),
    };
  }

  private toSavedView(row: {
    id: string;
    name: string;
    userId: string;
    filters: Prisma.JsonValue;
    createdAt: Date;
  }): SavedView {
    const parsed = SavedViewFilters.safeParse(row.filters);
    return {
      id: row.id,
      name: row.name,
      userId: row.userId,
      filters: parsed.success ? parsed.data : {},
      createdAt: row.createdAt.toISOString(),
    };
  }

  async listLabels(workspaceId: string): Promise<LabelList> {
    const rows = await this.prisma.workspaceLabel.findMany({
      where: {workspaceId},
      orderBy: [{name: 'asc'}, {id: 'asc'}],
    });
    return {labels: rows.map((row) => this.toWorkspaceLabel(row))};
  }

  async createLabel(workspaceId: string, body: CreateLabelRequest): Promise<WorkspaceLabel> {
    try {
      const row = await this.prisma.workspaceLabel.create({
        data: {
          workspaceId,
          name: body.name,
          color: body.color ?? 'neutral',
        },
      });
      return this.toWorkspaceLabel(row);
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException({code: 'label_taken'} satisfies ApiErrorBody);
      }
      throw err;
    }
  }

  async updateLabel(workspaceId: string, labelId: string, body: UpdateLabelRequest): Promise<WorkspaceLabel> {
    if (!labelId || labelId.includes('\0')) {
      throw new NotFoundException({code: 'label_not_found'} satisfies ApiErrorBody);
    }
    const existing = await this.prisma.workspaceLabel.findFirst({
      where: {id: labelId, workspaceId},
      select: {id: true},
    });
    if (!existing) {
      throw new NotFoundException({code: 'label_not_found'} satisfies ApiErrorBody);
    }
    try {
      const updated = await this.prisma.workspaceLabel.update({
        where: {id: existing.id},
        data: {
          ...(body.name !== undefined ? {name: body.name} : {}),
          ...(body.color !== undefined ? {color: body.color} : {}),
        },
      });
      return this.toWorkspaceLabel(updated);
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException({code: 'label_taken'} satisfies ApiErrorBody);
      }
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025') {
        throw new NotFoundException({code: 'label_not_found'} satisfies ApiErrorBody);
      }
      throw err;
    }
  }

  async deleteLabel(workspaceId: string, labelId: string): Promise<void> {
    if (!labelId || labelId.includes('\0')) {
      throw new NotFoundException({code: 'label_not_found'} satisfies ApiErrorBody);
    }
    const result = await this.prisma.workspaceLabel.deleteMany({
      where: {id: labelId, workspaceId},
    });
    if (result.count === 0) {
      throw new NotFoundException({code: 'label_not_found'} satisfies ApiErrorBody);
    }
  }

  async listSavedViews(workspaceId: string): Promise<SavedViewList> {
    const rows = await this.prisma.savedView.findMany({
      where: {workspaceId},
      orderBy: [{createdAt: 'asc'}, {id: 'asc'}],
    });
    return {views: rows.map((row) => this.toSavedView(row))};
  }

  async createSavedView(workspaceId: string, userId: string, body: CreateSavedViewRequest): Promise<SavedView> {
    const row = await this.prisma.savedView.create({
      data: {
        workspaceId,
        userId,
        name: body.name,
        filters: body.filters as Prisma.InputJsonValue,
      },
    });
    return this.toSavedView(row);
  }

  async deleteSavedView(
    workspaceId: string,
    viewId: string,
    actorUserId: string,
    actorRole: WorkspaceRole,
  ): Promise<void> {
    if (!viewId || viewId.includes('\0')) {
      throw new NotFoundException({code: 'view_not_found'} satisfies ApiErrorBody);
    }
    const existing = await this.prisma.savedView.findFirst({
      where: {id: viewId, workspaceId},
      select: {id: true, userId: true},
    });
    if (!existing) {
      throw new NotFoundException({code: 'view_not_found'} satisfies ApiErrorBody);
    }
    if (existing.userId !== actorUserId && !(MEMBER_MANAGERS as readonly string[]).includes(actorRole)) {
      throw new ForbiddenException({code: 'forbidden'} satisfies ApiErrorBody);
    }
    const result = await this.prisma.savedView.deleteMany({
      where: {id: existing.id, workspaceId},
    });
    if (result.count === 0) {
      throw new NotFoundException({code: 'view_not_found'} satisfies ApiErrorBody);
    }
  }
}
