import {Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Put, Query, Req, UseGuards} from '@nestjs/common';
import {
  AddProjectMemberRequest,
  CreateProjectRequest,
  CreateProjectStatusRequest,
  DeleteProjectStatusQuery,
  MEMBER_MANAGERS,
  ReorderProjectStatusesRequest,
  UpdateProjectRequest,
  UpdateProjectStatusRequest,
  WORKSPACE_WRITERS,
} from '@oxygen-pm/shared';
import {AuthGuard} from '../auth/auth.guard';
import {RequireWorkspaceRoles, WorkspaceMemberGuard, type WorkspaceRequest} from '../common/workspace-member.guard';
import {ZodValidationPipe} from '../common/zod-validation.pipe';
import {ProjectsService} from './projects.service';

@Controller('api/workspaces/:slug/projects')
@UseGuards(AuthGuard, WorkspaceMemberGuard)
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Post()
  @HttpCode(201)
  @RequireWorkspaceRoles(...WORKSPACE_WRITERS)
  createProject(
    @Req() req: WorkspaceRequest,
    @Body(new ZodValidationPipe(CreateProjectRequest)) body: CreateProjectRequest,
  ) {
    return this.projectsService.createProject(req.workspace.id, req.user.id, body);
  }

  @Get()
  listProjects(@Req() req: WorkspaceRequest) {
    return this.projectsService.listProjects(req.workspace.id, req.user.id, req.workspaceRole);
  }

  @Get(':key')
  getProjectDetail(@Req() req: WorkspaceRequest, @Param('key') key: string) {
    return this.projectsService.getProjectDetail(req.workspace.id, key, req.user.id, req.workspaceRole);
  }

  @Patch(':key')
  @RequireWorkspaceRoles(...MEMBER_MANAGERS)
  updateProject(
    @Req() req: WorkspaceRequest,
    @Param('key') key: string,
    @Body(new ZodValidationPipe(UpdateProjectRequest)) body: UpdateProjectRequest,
  ) {
    return this.projectsService.updateProject(req.workspace.id, key, req.user.id, req.workspaceRole, body);
  }

  @Delete(':key')
  @HttpCode(204)
  @RequireWorkspaceRoles(...MEMBER_MANAGERS)
  deleteProject(@Req() req: WorkspaceRequest, @Param('key') key: string): Promise<void> {
    return this.projectsService.deleteProject(req.workspace.id, key, req.user.id, req.workspaceRole);
  }

  @Get(':key/members')
  listMembers(@Req() req: WorkspaceRequest, @Param('key') key: string) {
    return this.projectsService.listProjectMembers(req.workspace.id, key, req.user.id, req.workspaceRole);
  }

  @Post(':key/members')
  @HttpCode(201)
  @RequireWorkspaceRoles(...MEMBER_MANAGERS)
  addMember(
    @Req() req: WorkspaceRequest,
    @Param('key') key: string,
    @Body(new ZodValidationPipe(AddProjectMemberRequest)) body: AddProjectMemberRequest,
  ) {
    return this.projectsService.addProjectMember(req.workspace.id, key, req.user.id, req.workspaceRole, body.userId);
  }

  @Delete(':key/members/:userId')
  @HttpCode(204)
  @RequireWorkspaceRoles(...MEMBER_MANAGERS)
  removeMember(
    @Req() req: WorkspaceRequest,
    @Param('key') key: string,
    @Param('userId') userId: string,
  ): Promise<void> {
    return this.projectsService.removeProjectMember(req.workspace.id, key, req.user.id, req.workspaceRole, userId);
  }

  @Post(':key/statuses')
  @HttpCode(201)
  @RequireWorkspaceRoles(...MEMBER_MANAGERS)
  createStatus(
    @Req() req: WorkspaceRequest,
    @Param('key') key: string,
    @Body(new ZodValidationPipe(CreateProjectStatusRequest)) body: CreateProjectStatusRequest,
  ) {
    return this.projectsService.createStatus(req.workspace.id, key, req.user.id, req.workspaceRole, body);
  }

  @Put(':key/statuses/reorder')
  @RequireWorkspaceRoles(...MEMBER_MANAGERS)
  reorderStatuses(
    @Req() req: WorkspaceRequest,
    @Param('key') key: string,
    @Body(new ZodValidationPipe(ReorderProjectStatusesRequest)) body: ReorderProjectStatusesRequest,
  ) {
    return this.projectsService.reorderStatuses(req.workspace.id, key, req.user.id, req.workspaceRole, body);
  }

  @Patch(':key/statuses/:statusId')
  @RequireWorkspaceRoles(...MEMBER_MANAGERS)
  updateStatus(
    @Req() req: WorkspaceRequest,
    @Param('key') key: string,
    @Param('statusId') statusId: string,
    @Body(new ZodValidationPipe(UpdateProjectStatusRequest)) body: UpdateProjectStatusRequest,
  ) {
    return this.projectsService.updateStatus(req.workspace.id, key, statusId, req.user.id, req.workspaceRole, body);
  }

  @Delete(':key/statuses/:statusId')
  @RequireWorkspaceRoles(...MEMBER_MANAGERS)
  deleteStatus(
    @Req() req: WorkspaceRequest,
    @Param('key') key: string,
    @Param('statusId') statusId: string,
    @Query(new ZodValidationPipe(DeleteProjectStatusQuery)) query: DeleteProjectStatusQuery,
  ) {
    return this.projectsService.deleteStatus(
      req.workspace.id,
      key,
      statusId,
      req.user.id,
      req.workspaceRole,
      query.replacementStatusId,
    );
  }
}
