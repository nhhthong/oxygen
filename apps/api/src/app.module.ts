import {Module} from '@nestjs/common';
import {AuthModule} from './auth/auth.module';
import {DashboardModule} from './dashboard/dashboard.module';
import {FilesModule} from './files/files.module';
import {HealthController} from './health.controller';
import {ProjectsModule} from './projects/projects.module';
import {RealtimeModule} from './realtime/realtime.module';
import {TasksModule} from './tasks/tasks.module';
import {WorkspacesModule} from './workspaces/workspaces.module';

@Module({
  imports: [AuthModule, WorkspacesModule, ProjectsModule, TasksModule, DashboardModule, FilesModule, RealtimeModule],
  controllers: [HealthController],
})
export class AppModule {}
