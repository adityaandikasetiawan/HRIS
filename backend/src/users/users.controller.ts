import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { AuditActor } from '../audit/audit.service';
import { type AuthenticatedRequest, SessionAuthGuard } from '../auth/auth.guard';
import { PermissionGuard, RequirePermission } from '../auth/permission.guard';
import { CreateUserDto, UpdateUserDto, UpdateUserStatusDto } from './dto/user.dto';
import { UsersService } from './users.service';

function extractActor(req: AuthenticatedRequest): AuditActor {
  return {
    userId: req.authSession?.user?.id ?? null,
    ipAddress: req.ip ?? req.socket?.remoteAddress ?? null,
    userAgent: req.header('user-agent') ?? null,
    requestId: req.header('x-request-id') ?? null,
  };
}

@Controller('api/v1/users')
@UseGuards(SessionAuthGuard, PermissionGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  @RequirePermission('user.read')
  list(
    @Query('page') page?: string,
    @Query('per_page') perPage?: string,
    @Query('search') search?: string,
    @Query('sort_by') sortBy?: string,
    @Query('sort_dir') sortDir?: string,
    @Query('is_active') isActive?: string
  ) {
    return this.usersService.listUsers({
      page: page ? Number(page) : undefined,
      per_page: perPage ? Number(perPage) : undefined,
      search,
      sort_by: sortBy,
      sort_dir: sortDir,
      is_active: isActive,
    });
  }

  @Get(':id')
  @RequirePermission('user.read')
  async getById(@Param('id') id: string) {
    const data = await this.usersService.getUserById(id);
    return { success: true, data };
  }

  @Post()
  @RequirePermission('user.create')
  async create(@Body() dto: CreateUserDto, @Req() req: AuthenticatedRequest) {
    const data = await this.usersService.createUser(dto, extractActor(req));
    return { success: true, data };
  }

  @Put(':id')
  @RequirePermission('user.update')
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateUserDto,
    @Req() req: AuthenticatedRequest
  ) {
    const data = await this.usersService.updateUser(id, dto, extractActor(req));
    return { success: true, data };
  }

  @Patch(':id/status')
  @RequirePermission('user.update')
  async updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateUserStatusDto,
    @Req() req: AuthenticatedRequest
  ) {
    const data = await this.usersService.updateStatus(
      id,
      dto.is_active,
      req.authSession.user.id,
      extractActor(req)
    );
    return { success: true, data };
  }
}
