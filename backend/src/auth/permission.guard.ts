import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthenticatedRequest } from './auth.guard';

export const REQUIRED_PERMISSION_KEY = 'required_permission';
export const RequirePermission = (permission: string) =>
  SetMetadata(REQUIRED_PERMISSION_KEY, permission);

@Injectable()
export class PermissionGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string | undefined>(
      REQUIRED_PERMISSION_KEY,
      [context.getHandler(), context.getClass()]
    );
    if (!required) {
      return true;
    }

    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const perms = req.authSession?.user?.permissions ?? [];
    const allowed = perms.some((p) => p.code.toLowerCase() === required.toLowerCase());

    if (!allowed) {
      throw new ForbiddenException({
        code: 'FORBIDDEN',
        message: `Missing required permission: ${required}`,
      });
    }

    return true;
  }
}
