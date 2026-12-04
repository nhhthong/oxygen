import {type CanActivate, type ExecutionContext, Injectable, UnauthorizedException} from '@nestjs/common';
import type {ApiErrorBody, SessionUser} from '@oxygen-pm/shared';
import type {Request} from 'express';
import {AuthService} from './auth.service';

export type AuthenticatedRequest = Request & {user: SessionUser};

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    const user = await this.authService.getSessionUser(req.headers);
    if (!user) {
      throw new UnauthorizedException({code: 'unauthenticated'} satisfies ApiErrorBody);
    }
    (req as AuthenticatedRequest).user = user;
    return true;
  }
}
