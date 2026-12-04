import {Module} from '@nestjs/common';
import {LlmModule} from '../llm/llm.module';
import {McpModule} from '../mcp/mcp.module';
import {AssistantService} from './assistant.service';
import {ChatController} from './chat.controller';
import {ChatService} from './chat.service';

@Module({
  imports: [LlmModule, McpModule],
  controllers: [ChatController],
  providers: [ChatService, AssistantService],
})
export class ChatModule {}
