import {Module} from '@nestjs/common';
import {AuthModule} from './auth/auth.module';
import {ChatModule} from './chat/chat.module';
import {CyclesModule} from './cycles/cycles.module';
import {DashboardModule} from './dashboard/dashboard.module';
import {FilesModule} from './files/files.module';
import {HealthController} from './health.controller';
import {LlmModule} from './llm/llm.module';
import {MailModule} from './mail/mail.module';
import {McpModule} from './mcp/mcp.module';
import {NotificationsModule} from './notifications/notifications.module';
import {ProjectsModule} from './projects/projects.module';
import {RealtimeModule} from './realtime/realtime.module';
import {TasksModule} from './tasks/tasks.module';
import {TokensModule} from './tokens/tokens.module';
import {WorkspacesModule} from './workspaces/workspaces.module';

@Module({
  imports: [
    MailModule,
    AuthModule,
    WorkspacesModule,
    ProjectsModule,
    CyclesModule,
    NotificationsModule,
    TasksModule,
    DashboardModule,
    FilesModule,
    RealtimeModule,
    TokensModule,
    McpModule,
    LlmModule,
    ChatModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
