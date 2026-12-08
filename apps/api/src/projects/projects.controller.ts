import {Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Req, UseGuards} from '@nestjs/common';
import {CreateProjectRequest, MEMBER_MANAGERS, UpdateProjectRequest, WORKSPACE_WRITERS} from '@oxygen-pm/shared';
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
    return this.projectsService.listProjects(req.workspace.id);
  }

  @Get(':key')
  getProjectDetail(@Req() req: WorkspaceRequest, @Param('key') key: string) {
    return this.projectsService.getProjectDetail(req.workspace.id, key);
  }

  @Patch(':key')
  @RequireWorkspaceRoles(...MEMBER_MANAGERS)
  updateProject(
    @Req() req: WorkspaceRequest,
    @Param('key') key: string,
    @Body(new ZodValidationPipe(UpdateProjectRequest)) body: UpdateProjectRequest,
  ) {
    return this.projectsService.updateProject(req.workspace.id, key, body);
  }

  @Delete(':key')
  @HttpCode(204)
  @RequireWorkspaceRoles(...MEMBER_MANAGERS)
  deleteProject(@Req() req: WorkspaceRequest, @Param('key') key: string): Promise<void> {
    return this.projectsService.deleteProject(req.workspace.id, key);
  }
}
