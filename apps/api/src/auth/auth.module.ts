import {Global, Module} from '@nestjs/common';
import {WorkspaceMemberGuard} from '../common/workspace-member.guard';
import {PrismaService} from '../prisma/prisma.service';
import {AuthController} from './auth.controller';
import {AuthGuard} from './auth.guard';
import {AuthService} from './auth.service';

@Global()
@Module({
  controllers: [AuthController],
  providers: [PrismaService, AuthService, AuthGuard, WorkspaceMemberGuard],
  exports: [PrismaService, AuthService, AuthGuard, WorkspaceMemberGuard],
})
export class AuthModule {}
