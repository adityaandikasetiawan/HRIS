import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { SessionAuthGuard } from './auth.guard';
import { AuthService } from './auth.service';
import { PermissionGuard } from './permission.guard';

@Module({
  controllers: [AuthController],
  providers: [AuthService, SessionAuthGuard, PermissionGuard],
  exports: [AuthService, SessionAuthGuard, PermissionGuard],
})
export class AuthModule {}
