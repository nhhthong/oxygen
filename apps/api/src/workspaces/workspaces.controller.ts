import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  type ApiErrorBody,
  CreateLabelRequest,
  CreateSavedViewRequest,
  CreateWorkspaceRequest,
  InviteMembersRequest,
  MEMBER_MANAGERS,
  UpdateLabelRequest,
  UpdateMemberRoleRequest,
  WORKSPACE_WRITERS,
} from '@oxygen-pm/shared';
import {type AuthenticatedRequest, AuthGuard} from '../auth/auth.guard';
import {
  RequireWorkspaceRoles,
  WorkspaceMemberGuard,
  type WorkspaceRequest,
} from '../common/workspace-member.guard';
import {ZodValidationPipe} from '../common/zod-validation.pipe';
import {WorkspacesService} from './workspaces.service';

@Controller('api/workspaces')
@UseGuards(AuthGuard)
export class WorkspacesController {
  constructor(private readonly workspacesService: WorkspacesService) {}

  @Post()
  @HttpCode(201)
  createWorkspace(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(CreateWorkspaceRequest)) body: CreateWorkspaceRequest,
  ) {
    return this.workspacesService.createWorkspace(req.user.id, body);
  }

  @Get(':slug')
  @UseGuards(WorkspaceMemberGuard)
  getWorkspaceHome(@Req() req: WorkspaceRequest) {
    return this.workspacesService.getWorkspaceHome(req.workspace, req.user.id, req.workspaceRole);
  }

  @Get(':slug/members')
  @UseGuards(WorkspaceMemberGuard)
  listMembers(@Req() req: WorkspaceRequest) {
    return this.workspacesService.listMembers(req.workspace.id);
  }

  @Patch(':slug/members/:userId')
  @HttpCode(204)
  @UseGuards(WorkspaceMemberGuard)
  @RequireWorkspaceRoles(...MEMBER_MANAGERS)
  async changeMemberRole(
    @Req() req: WorkspaceRequest,
    @Param('userId') userId: string,
    @Body(new ZodValidationPipe(UpdateMemberRoleRequest)) body: UpdateMemberRoleRequest,
  ) {
    await this.workspacesService.changeMemberRole(req.workspace.id, req.user.id, userId, body.role);
  }

  @Delete(':slug/members/:userId')
  @HttpCode(204)
  @UseGuards(WorkspaceMemberGuard)
  async removeMember(@Req() req: WorkspaceRequest, @Param('userId') userId: string) {
    if (userId !== req.user.id && !(MEMBER_MANAGERS as readonly string[]).includes(req.workspaceRole)) {
      throw new ForbiddenException({code: 'forbidden'} satisfies ApiErrorBody);
    }
    await this.workspacesService.removeMember(req.workspace.id, req.user.id, userId);
  }

  @Post(':slug/invites')
  @HttpCode(201)
  @UseGuards(WorkspaceMemberGuard)
  @RequireWorkspaceRoles(...MEMBER_MANAGERS)
  inviteMembers(
    @Req() req: WorkspaceRequest,
    @Body(new ZodValidationPipe(InviteMembersRequest)) body: InviteMembersRequest,
  ) {
    return this.workspacesService.inviteMembers(req.workspace, req.user.id, body);
  }

  @Get(':slug/invites')
  @UseGuards(WorkspaceMemberGuard)
  @RequireWorkspaceRoles(...MEMBER_MANAGERS)
  listInvites(@Req() req: WorkspaceRequest) {
    return this.workspacesService.listInvites(req.workspace.id);
  }

  @Get(':slug/labels')
  @UseGuards(WorkspaceMemberGuard)
  listLabels(@Req() req: WorkspaceRequest) {
    return this.workspacesService.listLabels(req.workspace.id);
  }

  @Post(':slug/labels')
  @HttpCode(201)
  @UseGuards(WorkspaceMemberGuard)
  @RequireWorkspaceRoles(...MEMBER_MANAGERS)
  createLabel(
    @Req() req: WorkspaceRequest,
    @Body(new ZodValidationPipe(CreateLabelRequest)) body: CreateLabelRequest,
  ) {
    return this.workspacesService.createLabel(req.workspace.id, body);
  }

  @Patch(':slug/labels/:labelId')
  @UseGuards(WorkspaceMemberGuard)
  @RequireWorkspaceRoles(...MEMBER_MANAGERS)
  updateLabel(
    @Req() req: WorkspaceRequest,
    @Param('labelId') labelId: string,
    @Body(new ZodValidationPipe(UpdateLabelRequest)) body: UpdateLabelRequest,
  ) {
    return this.workspacesService.updateLabel(req.workspace.id, labelId, body);
  }

  @Delete(':slug/labels/:labelId')
  @HttpCode(204)
  @UseGuards(WorkspaceMemberGuard)
  @RequireWorkspaceRoles(...MEMBER_MANAGERS)
  async deleteLabel(@Req() req: WorkspaceRequest, @Param('labelId') labelId: string) {
    await this.workspacesService.deleteLabel(req.workspace.id, labelId);
  }

  @Get(':slug/views')
  @UseGuards(WorkspaceMemberGuard)
  listSavedViews(@Req() req: WorkspaceRequest) {
    return this.workspacesService.listSavedViews(req.workspace.id);
  }

  @Post(':slug/views')
  @HttpCode(201)
  @UseGuards(WorkspaceMemberGuard)
  @RequireWorkspaceRoles(...WORKSPACE_WRITERS)
  createSavedView(
    @Req() req: WorkspaceRequest,
    @Body(new ZodValidationPipe(CreateSavedViewRequest)) body: CreateSavedViewRequest,
  ) {
    return this.workspacesService.createSavedView(req.workspace.id, req.user.id, body);
  }

  @Delete(':slug/views/:viewId')
  @HttpCode(204)
  @UseGuards(WorkspaceMemberGuard)
  @RequireWorkspaceRoles(...WORKSPACE_WRITERS)
  async deleteSavedView(@Req() req: WorkspaceRequest, @Param('viewId') viewId: string) {
    await this.workspacesService.deleteSavedView(req.workspace.id, viewId, req.user.id, req.workspaceRole);
  }
}
