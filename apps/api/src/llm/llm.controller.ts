import {Body, Controller, Delete, Get, HttpCode, Put, Req, UseGuards} from '@nestjs/common';
import {LLM_KEY_MANAGERS, SaveLlmKeyRequest} from '@oxygen-pm/shared';
import {AuthGuard} from '../auth/auth.guard';
import {
  RequireWorkspaceRoles,
  WorkspaceMemberGuard,
  type WorkspaceRequest,
} from '../common/workspace-member.guard';
import {ZodValidationPipe} from '../common/zod-validation.pipe';
import {LlmService} from './llm.service';

@Controller('api/workspaces/:slug/llm-key')
@UseGuards(AuthGuard, WorkspaceMemberGuard)
export class LlmController {
  constructor(private readonly llmService: LlmService) {}

  @Get()
  getKeySettings(@Req() req: WorkspaceRequest) {
    return this.llmService.getKeySettings(req.workspace.id);
  }

  @Put()
  @RequireWorkspaceRoles(...LLM_KEY_MANAGERS)
  saveKey(
    @Req() req: WorkspaceRequest,
    @Body(new ZodValidationPipe(SaveLlmKeyRequest)) body: SaveLlmKeyRequest,
  ) {
    return this.llmService.saveKey(req.workspace.id, body);
  }

  @Delete()
  @HttpCode(204)
  @RequireWorkspaceRoles(...LLM_KEY_MANAGERS)
  async deleteKey(@Req() req: WorkspaceRequest) {
    await this.llmService.deleteKey(req.workspace.id);
  }
}
