import {Controller, Get, Query, Req, UseGuards} from '@nestjs/common';
import {DashboardQuery} from '@oxygen-pm/shared';
import {AuthGuard} from '../auth/auth.guard';
import {WorkspaceMemberGuard, type WorkspaceRequest} from '../common/workspace-member.guard';
import {ZodValidationPipe} from '../common/zod-validation.pipe';
import {DashboardService} from './dashboard.service';

@Controller('api/workspaces/:slug/dashboard')
@UseGuards(AuthGuard, WorkspaceMemberGuard)
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get()
  getSummary(
    @Req() req: WorkspaceRequest,
    @Query(new ZodValidationPipe(DashboardQuery)) query: DashboardQuery,
  ) {
    return this.dashboardService.getSummary(req.workspace.id, req.user.id, req.workspaceRole, query.range ?? '7');
  }
}
