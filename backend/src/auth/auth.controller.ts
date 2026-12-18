import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import {
  AuthenticatedRequest,
  CSRF_COOKIE_NAME,
  SESSION_COOKIE_NAME,
  SessionAuthGuard,
} from './auth.guard';
import { AuthService } from './auth.service';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';

@Controller('api/v1/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  private isSecureCookie(): boolean {
    return process.env.COOKIE_SECURE === 'true';
  }

  private getSessionMaxAgeMs(): number {
    const hours = Number(process.env.SESSION_TTL_HOURS ?? 24);
    return (Number.isFinite(hours) && hours > 0 ? hours : 24) * 60 * 60 * 1000;
  }

  private setAuthCookies(res: Response, sessionId: string, csrfToken: string): void {
    const maxAge = this.getSessionMaxAgeMs();
    const secure = this.isSecureCookie();

    res.cookie(SESSION_COOKIE_NAME, sessionId, {
      httpOnly: true,
      sameSite: 'lax',
      secure,
      path: '/',
      maxAge,
    });

    res.cookie(CSRF_COOKIE_NAME, csrfToken, {
      httpOnly: false,
      sameSite: 'lax',
      secure,
      path: '/',
      maxAge,
    });
  }

  private clearAuthCookies(res: Response): void {
    const secure = this.isSecureCookie();
    res.clearCookie(SESSION_COOKIE_NAME, { path: '/', sameSite: 'lax', secure });
    res.clearCookie(CSRF_COOKIE_NAME, { path: '/', sameSite: 'lax', secure });
  }

  private extractActor(req: AuthenticatedRequest) {
    return {
      userId: req.authSession.user.id,
      ipAddress: req.ip ?? req.socket?.remoteAddress ?? null,
      userAgent: req.header('user-agent') ?? null,
      requestId: req.header('x-request-id') ?? null,
    };
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(
    @Body() dto: LoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response
  ) {
    const ipAddress = req.ip ?? req.socket?.remoteAddress ?? null;
    const userAgent = req.header('user-agent') ?? null;

    const { session, payload } = await this.authService.login(
      dto.email,
      dto.password,
      ipAddress,
      userAgent
    );

    this.setAuthCookies(res, session.id, session.csrf_token);
    return { success: true, data: payload };
  }

  @Post('logout')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SessionAuthGuard)
  async logout(@Req() req: AuthenticatedRequest, @Res({ passthrough: true }) res: Response) {
    await this.authService.logout(req.authSession.session.id, this.extractActor(req));
    this.clearAuthCookies(res);
    return { success: true, data: { message: 'Signed out successfully' } };
  }

  @Get('me')
  @UseGuards(SessionAuthGuard)
  me(@Req() req: AuthenticatedRequest) {
    const payload = this.authService.getMe(req.authSession.session, req.authSession.user);
    return { success: true, data: payload };
  }

  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  @UseGuards(SessionAuthGuard)
  async changePassword(@Body() dto: ChangePasswordDto, @Req() req: AuthenticatedRequest) {
    await this.authService.changePassword(
      req.authSession.user,
      req.authSession.session.id,
      dto.current_password,
      dto.new_password,
      this.extractActor(req)
    );
    return { success: true, data: { message: 'Password updated successfully' } };
  }

  @Get('sessions')
  @UseGuards(SessionAuthGuard)
  async listSessions(@Req() req: AuthenticatedRequest) {
    const data = await this.authService.listSessions(
      req.authSession.user.id,
      req.authSession.session.id
    );
    return { success: true, data };
  }

  @Delete('sessions/:id')
  @UseGuards(SessionAuthGuard)
  async revokeSession(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    await this.authService.revokeSession(
      req.authSession.user.id,
      id,
      this.extractActor(req)
    );
    return { success: true, data: { message: 'Session revoked' } };
  }
}
