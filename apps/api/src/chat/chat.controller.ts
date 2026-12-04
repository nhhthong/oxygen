import {Body, Controller, Get, Param, Post, Req, UseGuards} from '@nestjs/common';
import {SendMessageRequest} from '@oxygen-pm/shared';
import {AuthGuard} from '../auth/auth.guard';
import {WorkspaceMemberGuard, type WorkspaceRequest} from '../common/workspace-member.guard';
import {ZodValidationPipe} from '../common/zod-validation.pipe';
import {ChatService} from './chat.service';

@Controller('api/workspaces/:slug/conversations')
@UseGuards(AuthGuard, WorkspaceMemberGuard)
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  @Get()
  listConversations(@Req() req: WorkspaceRequest) {
    return this.chatService.listConversations(req.workspace.id, req.user.id);
  }

  @Post()
  createConversation(
    @Req() req: WorkspaceRequest,
    @Body(new ZodValidationPipe(SendMessageRequest)) body: SendMessageRequest,
  ) {
    return this.chatService.createConversation(req.workspace.id, req.workspace.slug, req.user.id, body.text);
  }

  @Get(':id')
  getConversation(@Req() req: WorkspaceRequest, @Param('id') id: string) {
    return this.chatService.getConversation(req.workspace.id, req.user.id, id);
  }

  @Post(':id/messages')
  sendMessage(
    @Req() req: WorkspaceRequest,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(SendMessageRequest)) body: SendMessageRequest,
  ) {
    return this.chatService.sendMessage(req.workspace.id, req.workspace.slug, req.user.id, id, body.text);
  }
}
