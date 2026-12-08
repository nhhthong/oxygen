import {Controller, Get, HttpCode, Param, Patch, Post, Query, Req, UseGuards} from '@nestjs/common';
import {NotificationsQuery} from '@oxygen-pm/shared';
import {AuthGuard} from '../auth/auth.guard';
import {WorkspaceMemberGuard, type WorkspaceRequest} from '../common/workspace-member.guard';
import {ZodValidationPipe} from '../common/zod-validation.pipe';
import {NotificationsService} from './notifications.service';

@Controller('api/workspaces/:slug/notifications')
@UseGuards(AuthGuard, WorkspaceMemberGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  listNotifications(
    @Req() req: WorkspaceRequest,
    @Query(new ZodValidationPipe(NotificationsQuery)) query: NotificationsQuery,
  ) {
    return this.notificationsService.listNotifications(req.workspace.id, req.user.id, query);
  }

  @Patch(':id/read')
  markRead(@Req() req: WorkspaceRequest, @Param('id') id: string) {
    return this.notificationsService.markRead(req.workspace.id, req.user.id, id);
  }

  @Post('read-all')
  @HttpCode(200)
  markAllRead(@Req() req: WorkspaceRequest) {
    return this.notificationsService.markAllRead(req.workspace.id, req.user.id);
  }
}
