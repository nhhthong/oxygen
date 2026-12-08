import {Controller, Get, HttpCode, Param, Post, Req, UseGuards} from '@nestjs/common';
import {type AuthenticatedRequest, AuthGuard} from '../auth/auth.guard';
import {WorkspacesService} from './workspaces.service';

@Controller('api/invites')
export class InvitesController {
  constructor(private readonly workspacesService: WorkspacesService) {}

  @Get(':token')
  previewInvite(@Param('token') token: string) {
    return this.workspacesService.previewInvite(token);
  }

  @Post(':token/accept')
  @HttpCode(200)
  @UseGuards(AuthGuard)
  acceptInvite(@Param('token') token: string, @Req() req: AuthenticatedRequest) {
    return this.workspacesService.acceptInvite(token, req.user);
  }
}
