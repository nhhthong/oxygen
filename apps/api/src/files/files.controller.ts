import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  ForbiddenException,
  HttpCode,
  Logger,
  NotFoundException,
  Optional,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  type ApiErrorBody,
  canDeleteAttachment,
  ConfirmAttachmentRequest,
  MAX_ATTACHMENT_BYTES,
  PresignAttachmentRequest,
  type PresignAttachmentResponse,
  type TaskAttachment,
  WORKSPACE_WRITERS,
} from '@oxygen-pm/shared';
import {Prisma} from '@prisma/client';
import {randomUUID} from 'node:crypto';
import {AuthGuard} from '../auth/auth.guard';
import {RequireWorkspaceRoles, WorkspaceMemberGuard, type WorkspaceRequest} from '../common/workspace-member.guard';
import {ZodValidationPipe} from '../common/zod-validation.pipe';
import {PrismaService} from '../prisma/prisma.service';
import {accessibleProjectSql, accessibleProjectWhere} from '../projects/project-access';
import {RealtimeGateway} from '../realtime/realtime.gateway';
import {StorageService} from './storage';

@Controller('api/workspaces/:slug/tasks/:key/attachments')
@UseGuards(AuthGuard, WorkspaceMemberGuard)
export class FilesController {
  private readonly logger = new Logger(FilesController.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    @Optional() private readonly realtime?: RealtimeGateway,
  ) {}

  private async findTask(workspaceId: string, key: string, userId: string, role: WorkspaceRequest['workspaceRole']) {
    if (key.includes('\0')) {
      throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
    }
    const task = await this.prisma.task.findFirst({
      where: {key, project: accessibleProjectWhere(workspaceId, userId, role)},
      select: {id: true},
    });
    if (!task) {
      throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
    }
    return task;
  }

  @Post('presign')
  @HttpCode(200)
  @RequireWorkspaceRoles(...WORKSPACE_WRITERS)
  async presign(
    @Req() req: WorkspaceRequest,
    @Param('key') key: string,
    @Body(new ZodValidationPipe(PresignAttachmentRequest)) body: PresignAttachmentRequest,
  ): Promise<PresignAttachmentResponse> {
    const task = await this.findTask(req.workspace.id, key, req.user.id, req.workspaceRole);
    const safeName = body.filename.replace(/[^a-zA-Z0-9._-]/g, '_');
    const objectKey = `workspaces/${req.workspace.id}/tasks/${task.id}/${randomUUID()}-${safeName}`;
    const uploadUrl = await this.storage.uploadUrl(objectKey, body.contentType);
    return {objectKey, uploadUrl};
  }

  @Post()
  @HttpCode(201)
  @RequireWorkspaceRoles(...WORKSPACE_WRITERS)
  async confirm(
    @Req() req: WorkspaceRequest,
    @Param('key') key: string,
    @Body(new ZodValidationPipe(ConfirmAttachmentRequest)) body: ConfirmAttachmentRequest,
  ): Promise<TaskAttachment> {
    const task = await this.findTask(req.workspace.id, key, req.user.id, req.workspaceRole);
    const expectedPrefix = `workspaces/${req.workspace.id}/tasks/${task.id}/`;
    if (!body.objectKey.startsWith(expectedPrefix) || body.objectKey.split('/').includes('..')) {
      throw new BadRequestException({code: 'invalid_request'} satisfies ApiErrorBody);
    }

    const sizeBytes = await this.storage.size(body.objectKey);
    if (sizeBytes === null) {
      throw new BadRequestException({code: 'upload_not_found'} satisfies ApiErrorBody);
    }
    if (sizeBytes < 1 || sizeBytes > MAX_ATTACHMENT_BYTES) {
      await this.storage.delete(body.objectKey).catch(() => {});
      throw new BadRequestException({code: 'invalid_request'} satisfies ApiErrorBody);
    }

    try {
      const saved = await this.prisma.$transaction(async (tx) => {
        const locked = await tx.$queryRaw<{id: string}[]>`
          SELECT t.id
          FROM "Task" t
          JOIN "Project" p ON p.id = t."projectId"
          WHERE t.id = ${task.id} AND p."workspaceId" = ${req.workspace.id}
            AND ${accessibleProjectSql(req.user.id, req.workspaceRole, 'p')}
          FOR UPDATE OF t
        `;
        if (!locked[0]) {
          throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
        }
        return tx.taskAttachment.create({
          data: {
            taskId: task.id,
            objectKey: body.objectKey,
            filename: body.filename,
            contentType: body.contentType,
            sizeBytes,
            uploaderId: req.user.id,
          },
        });
      });
      const downloadUrl = await this.storage.downloadUrl(saved.objectKey);
      return {
        id: saved.id,
        taskId: saved.taskId,
        filename: saved.filename,
        contentType: saved.contentType,
        sizeBytes: saved.sizeBytes,
        uploaderId: saved.uploaderId,
        downloadUrl,
        createdAt: saved.createdAt.toISOString(),
      };
    } catch (err) {
      if (err instanceof NotFoundException) {
        await this.storage.delete(body.objectKey).catch(() => {});
        throw err;
      }
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new ConflictException({code: 'attachment_exists'} satisfies ApiErrorBody);
      }
      throw err;
    }
  }

  @Delete(':attachmentId')
  @HttpCode(204)
  @RequireWorkspaceRoles(...WORKSPACE_WRITERS)
  async deleteAttachment(
    @Req() req: WorkspaceRequest,
    @Param('key') key: string,
    @Param('attachmentId') attachmentId: string,
  ): Promise<void> {
    if (key.includes('\0')) {
      throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
    }
    if (attachmentId.includes('\0')) {
      throw new NotFoundException({code: 'attachment_not_found'} satisfies ApiErrorBody);
    }

    const {objectKey, projectId, visibility} = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<{id: string; projectId: string; visibility: string}[]>`
        SELECT t.id, p.id AS "projectId", p.visibility
        FROM "Task" t
        JOIN "Project" p ON p.id = t."projectId"
        WHERE t.key = ${key} AND p."workspaceId" = ${req.workspace.id}
          AND ${accessibleProjectSql(req.user.id, req.workspaceRole, 'p')}
        FOR UPDATE OF t
      `;
      const task = locked[0];
      if (!task) {
        throw new NotFoundException({code: 'task_not_found'} satisfies ApiErrorBody);
      }
      const attachment = await tx.taskAttachment.findFirst({
        where: {id: attachmentId, taskId: task.id},
      });
      if (!attachment) {
        throw new NotFoundException({code: 'attachment_not_found'} satisfies ApiErrorBody);
      }
      if (!canDeleteAttachment(req.workspaceRole, req.user.id, attachment.uploaderId)) {
        throw new ForbiddenException({code: 'forbidden'} satisfies ApiErrorBody);
      }
      await tx.taskAttachment.delete({where: {id: attachment.id}});
      return {
        objectKey: attachment.objectKey,
        projectId: task.projectId,
        visibility: task.visibility as 'workspace' | 'private',
      };
    });

    await this.realtime?.emitProjectScopedEvent(req.workspace.id, projectId, visibility, 'task:updated', {key});

    await this.storage.delete(objectKey).catch((err) => {
      this.logger.warn(`Failed to delete attachment ${objectKey}: ${err instanceof Error ? err.message : String(err)}`);
    });
  }
}
