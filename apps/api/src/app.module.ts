import {Module} from '@nestjs/common';
import {AuthModule} from './auth/auth.module';
import {HealthController} from './health.controller';
import {ProjectsModule} from './projects/projects.module';
import {WorkspacesModule} from './workspaces/workspaces.module';

@Module({
  imports: [AuthModule, WorkspacesModule, ProjectsModule],
  controllers: [HealthController],
})
export class AppModule {}
