import {Module} from '@nestjs/common';
import {AuthModule} from './auth/auth.module';
import {HealthController} from './health.controller';
import {WorkspacesModule} from './workspaces/workspaces.module';

@Module({
  imports: [AuthModule, WorkspacesModule],
  controllers: [HealthController],
})
export class AppModule {}
