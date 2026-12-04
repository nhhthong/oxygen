import {Body, Controller, Get, HttpCode, Param, Post, Req, UseGuards} from '@nestjs/common';
import {CreateProjectRequest} from '@oxygen-pm/shared';
import {AuthGuard} from '../auth/auth.guard';
import {WorkspaceMemberGuard, type WorkspaceRequest} from '../common/workspace-member.guard';
import {ZodValidationPipe} from '../common/zod-validation.pipe';
import {ProjectsService} from './projects.service';

@Controller('api/workspaces/:slug/projects')
@UseGuards(AuthGuard, WorkspaceMemberGuard)
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Post()
  @HttpCode(201)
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
}
