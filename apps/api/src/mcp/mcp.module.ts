import {Module} from '@nestjs/common';
import {ProjectsModule} from '../projects/projects.module';
import {TasksModule} from '../tasks/tasks.module';
import {TokensModule} from '../tokens/tokens.module';
import {McpController} from './mcp.controller';
import {WorkspaceToolsService} from './workspace-tools.service';

@Module({
  imports: [TokensModule, ProjectsModule, TasksModule],
  controllers: [McpController],
  providers: [WorkspaceToolsService],
  exports: [WorkspaceToolsService],
})
export class McpModule {}
