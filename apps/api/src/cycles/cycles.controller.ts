import {Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Req, UseGuards} from '@nestjs/common';
import {
  CompleteCycleRequest,
  CreateCycleRequest,
  UpdateCycleRequest,
  WORKSPACE_WRITERS,
} from '@oxygen-pm/shared';
import {AuthGuard} from '../auth/auth.guard';
import {RequireWorkspaceRoles, WorkspaceMemberGuard, type WorkspaceRequest} from '../common/workspace-member.guard';
import {ZodValidationPipe} from '../common/zod-validation.pipe';
import {CyclesService} from './cycles.service';

@Controller('api/workspaces/:slug/projects/:key/cycles')
@UseGuards(AuthGuard, WorkspaceMemberGuard)
export class CyclesController {
  constructor(private readonly cyclesService: CyclesService) {}

  @Get()
  listCycles(@Req() req: WorkspaceRequest, @Param('key') key: string) {
    return this.cyclesService.listCycles(req.workspace.id, key, req.user.id, req.workspaceRole);
  }

  @Get(':cycleId/analytics')
  getCycleAnalytics(
    @Req() req: WorkspaceRequest,
    @Param('key') key: string,
    @Param('cycleId') cycleId: string,
  ) {
    return this.cyclesService.getCycleAnalytics(req.workspace.id, key, cycleId, req.user.id, req.workspaceRole);
  }

  @Post()
  @HttpCode(201)
  @RequireWorkspaceRoles(...WORKSPACE_WRITERS)
  createCycle(
    @Req() req: WorkspaceRequest,
    @Param('key') key: string,
    @Body(new ZodValidationPipe(CreateCycleRequest)) body: CreateCycleRequest,
  ) {
    return this.cyclesService.createCycle(req.workspace.id, key, req.user.id, req.workspaceRole, body);
  }

  @Patch(':cycleId')
  @RequireWorkspaceRoles(...WORKSPACE_WRITERS)
  updateCycle(
    @Req() req: WorkspaceRequest,
    @Param('key') key: string,
    @Param('cycleId') cycleId: string,
    @Body(new ZodValidationPipe(UpdateCycleRequest)) body: UpdateCycleRequest,
  ) {
    return this.cyclesService.updateCycle(req.workspace.id, key, cycleId, req.user.id, req.workspaceRole, body);
  }

  @Delete(':cycleId')
  @HttpCode(204)
  @RequireWorkspaceRoles(...WORKSPACE_WRITERS)
  deleteCycle(@Req() req: WorkspaceRequest, @Param('key') key: string, @Param('cycleId') cycleId: string): Promise<void> {
    return this.cyclesService.deleteCycle(req.workspace.id, key, cycleId, req.user.id, req.workspaceRole);
  }

  @Post(':cycleId/complete')
  @HttpCode(200)
  @RequireWorkspaceRoles(...WORKSPACE_WRITERS)
  completeCycle(
    @Req() req: WorkspaceRequest,
    @Param('key') key: string,
    @Param('cycleId') cycleId: string,
    @Body(new ZodValidationPipe(CompleteCycleRequest)) body: CompleteCycleRequest,
  ) {
    return this.cyclesService.completeCycle(req.workspace.id, key, cycleId, req.user.id, req.workspaceRole, body);
  }
}
