import {Body, Controller, Delete, Get, HttpCode, Param, Post, Req, UseGuards} from '@nestjs/common';
import {CreateApiTokenRequest} from '@oxygen-pm/shared';
import {type AuthenticatedRequest, AuthGuard} from '../auth/auth.guard';
import {ZodValidationPipe} from '../common/zod-validation.pipe';
import {TokensService} from './tokens.service';

@Controller('api/tokens')
@UseGuards(AuthGuard)
export class TokensController {
  constructor(private readonly tokensService: TokensService) {}

  @Get()
  listTokens(@Req() req: AuthenticatedRequest) {
    return this.tokensService.listTokens(req.user.id);
  }

  @Post()
  @HttpCode(201)
  createToken(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(CreateApiTokenRequest)) body: CreateApiTokenRequest,
  ) {
    return this.tokensService.createToken(req.user.id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  async revokeToken(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    await this.tokensService.revokeToken(req.user.id, id);
  }
}
