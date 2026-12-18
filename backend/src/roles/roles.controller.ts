import { Body, Controller, Get, Param, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import type { AuditActor } from '../audit/audit.service';
import { type AuthenticatedRequest, SessionAuthGuard } from '../auth/auth.guard';
import { PermissionGuard, RequirePermission } from '../auth/permission.guard';
import {
  AssignRolePermissionsDto,
  CreateRoleDto,
  UpdateRoleDto,
} from '../users/dto/user.dto';
import { UsersService } from '../users/users.service';

function extractActor(req: AuthenticatedRequest): AuditActor {
  return {
    userId: req.authSession?.user?.id ?? null,
    ipAddress: req.ip ?? req.socket?.remoteAddress ?? null,
    userAgent: req.header('user-agent') ?? null,
    requestId: req.header('x-request-id') ?? null,
  };
}

@Controller('api/v1/roles')
@UseGuards(SessionAuthGuard, PermissionGuard)
export class RolesController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @RequirePermission('role.read')
  async list(@Query('is_active') isActive?: string, @Query('search') search?: string) {
    const data = await this.usersService.listRoles({
      isActiveOnly: isActive === 'true',
      search,
    });
    return {
      success: true,
      data,
      meta: {
        page: 1,
        per_page: data.length || 10,
        total: data.length,
        total_pages: 1,
      },
    };
  }

  @Post()
  @RequirePermission('role.create')
  async create(@Body() dto: CreateRoleDto, @Req() req: AuthenticatedRequest) {
    const data = await this.usersService.createRole(dto, extractActor(req));
    return { success: true, data };
  }

  @Put(':id')
  @RequirePermission('role.update')
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateRoleDto,
    @Req() req: AuthenticatedRequest
  ) {
    const data = await this.usersService.updateRole(id, dto, extractActor(req));
    return { success: true, data };
  }

  @Put(':id/permissions')
  @RequirePermission('permission.assign')
  async assignPermissions(
    @Param('id') id: string,
    @Body() dto: AssignRolePermissionsDto,
    @Req() req: AuthenticatedRequest
  ) {
    const data = await this.usersService.assignRolePermissions(id, dto, extractActor(req));
    return { success: true, data };
  }
}

@Controller('api/v1/permissions')
@UseGuards(SessionAuthGuard, PermissionGuard)
export class PermissionsController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @RequirePermission('permission.read')
  async list() {
    const data = await this.usersService.listPermissions();
    return { success: true, data };
  }
}
