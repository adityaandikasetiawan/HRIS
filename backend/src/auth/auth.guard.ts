import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { AuthService } from './auth.service';
import type { StoredSession, StoredUser } from './auth.types';

export const SESSION_COOKIE_NAME = 'hris_session';
export const CSRF_COOKIE_NAME = 'hris_csrf';

export interface AuthenticatedRequest extends Request {
  authSession: {
    session: StoredSession;
    user: StoredUser;
  };
}

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(private readonly authService: AuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<Request>();
    const sessionId = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
    const validated = await this.authService.validateSession(sessionId);

    if (!validated) {
      throw new UnauthorizedException({
        code: 'UNAUTHENTICATED',
        message: 'Authentication required. Please sign in again.',
      });
    }

    const method = req.method.toUpperCase();
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      const csrfHeader = req.header('x-csrf-token');
      if (!csrfHeader || csrfHeader !== validated.session.csrf_token) {
        throw new ForbiddenException({
          code: 'CSRF_INVALID',
          message: 'Invalid or missing CSRF token',
        });
      }
    }

    (req as AuthenticatedRequest).authSession = validated;
    return true;
  }
}
