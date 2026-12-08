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
  CreateWorkspaceRequest,
  InviteMembersRequest,
  MEMBER_MANAGERS,
  UpdateMemberRoleRequest,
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
    return this.workspacesService.getWorkspaceHome(req.workspace);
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
}
