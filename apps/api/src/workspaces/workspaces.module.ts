import {Module} from '@nestjs/common';
import {InvitesController} from './invites.controller';
import {WorkspacesController} from './workspaces.controller';
import {WorkspacesService} from './workspaces.service';

@Module({
  controllers: [WorkspacesController, InvitesController],
  providers: [WorkspacesService],
  exports: [WorkspacesService],
})
export class WorkspacesModule {}
