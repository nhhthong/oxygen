import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  HttpCode,
  Patch,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
  UsePipes,
} from '@nestjs/common';
import {
  type ApiErrorBody,
  ForgotPasswordRequest,
  type ForgotPasswordResponse,
  LoginRequest,
  ResendVerificationRequest,
  ResetPasswordRequest,
  type ResetPasswordResponse,
  SignupRequest,
  UpdateProfileRequest,
} from '@oxygen-pm/shared';
import type {Request, Response} from 'express';
import {ZodValidationPipe} from '../common/zod-validation.pipe';
import {PrismaService} from '../prisma/prisma.service';
import {type AuthenticatedRequest, AuthGuard} from './auth.guard';
import {AuthService, toWebHeaders} from './auth.service';

function copySetCookies(from: globalThis.Response, to: Response) {
  const cookies = from.headers.getSetCookie();
  if (cookies.length > 0) {
    to.setHeader('set-cookie', cookies);
  }
}

@Controller('api/auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('session')
  @UseGuards(AuthGuard)
  async getSession(@Req() req: AuthenticatedRequest) {
    return this.authService.buildSession(req.user.id);
  }

  @Patch('me')
  @UseGuards(AuthGuard)
  async updateMe(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(UpdateProfileRequest)) body: UpdateProfileRequest,
  ) {
    await this.prisma.user.update({
      where: {id: req.user.id},
      data: {name: body.name},
    });
    return this.authService.buildSession(req.user.id);
  }

  @Post('signup')
  @HttpCode(201)
  @UsePipes(new ZodValidationPipe(SignupRequest))
  async signup(@Body() body: SignupRequest, @Res({passthrough: true}) res: Response) {
    const email = body.email.toLowerCase();
    const existing = await this.prisma.user.findUnique({where: {email}, select: {id: true}});
    if (existing) {
      throw new ConflictException({code: 'email_taken'} satisfies ApiErrorBody);
    }

    const authRes = await this.authService.auth.api.signUpEmail({
      body: {name: body.name, email, password: body.password},
      asResponse: true,
    });
    if (!authRes.ok) {
      if (authRes.status === 422) {
        throw new ConflictException({code: 'email_taken'} satisfies ApiErrorBody);
      }
      throw new BadRequestException({code: 'invalid_request'} satisfies ApiErrorBody);
    }

    copySetCookies(authRes, res);
    const data = (await authRes.json()) as {user: {id: string}};
    return this.authService.buildSession(data.user.id);
  }

  @Post('login')
  @HttpCode(200)
  @UsePipes(new ZodValidationPipe(LoginRequest))
  async login(@Body() body: LoginRequest, @Res({passthrough: true}) res: Response) {
    const email = body.email.toLowerCase();
    const authRes = await this.authService.auth.api.signInEmail({
      body: {email, password: body.password},
      asResponse: true,
    });
    if (!authRes.ok) {
      throw new UnauthorizedException({code: 'invalid_credentials'} satisfies ApiErrorBody);
    }

    copySetCookies(authRes, res);
    const data = (await authRes.json()) as {user: {id: string}};
    return this.authService.buildSession(data.user.id);
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({passthrough: true}) res: Response) {
    const authRes = await this.authService.auth.api.signOut({
      headers: toWebHeaders(req.headers),
      asResponse: true,
    });
    copySetCookies(authRes, res);
  }

  @Post('forgot-password')
  @HttpCode(202)
  @UsePipes(new ZodValidationPipe(ForgotPasswordRequest))
  async forgotPassword(@Body() body: ForgotPasswordRequest): Promise<ForgotPasswordResponse> {
    await this.authService.auth.api.requestPasswordReset({
      body: {email: body.email.toLowerCase()},
    });
    return {accepted: true};
  }

  @Post('reset-password')
  @HttpCode(200)
  @UsePipes(new ZodValidationPipe(ResetPasswordRequest))
  async resetPassword(@Body() body: ResetPasswordRequest): Promise<ResetPasswordResponse> {
    const authRes = await this.authService.auth.api.resetPassword({
      body: {token: body.token, newPassword: body.password},
      asResponse: true,
    });
    if (!authRes.ok) {
      throw new BadRequestException({code: 'invalid_token'} satisfies ApiErrorBody);
    }
    return {ok: true};
  }

  @Post('resend-verification')
  @HttpCode(202)
  @UsePipes(new ZodValidationPipe(ResendVerificationRequest))
  resendVerification(@Body() _body: ResendVerificationRequest): ForgotPasswordResponse {
    return {accepted: true};
  }
}
