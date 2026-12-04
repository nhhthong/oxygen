import {Global, Module} from '@nestjs/common';
import {PrismaService} from '../prisma/prisma.service';
import {AuthController} from './auth.controller';
import {AuthGuard} from './auth.guard';
import {AuthService} from './auth.service';

@Global()
@Module({
  controllers: [AuthController],
  providers: [PrismaService, AuthService, AuthGuard],
  exports: [PrismaService, AuthService, AuthGuard],
})
export class AuthModule {}
