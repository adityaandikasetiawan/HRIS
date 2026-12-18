import {
  Body,
  Controller,
  Delete,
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
import {
  UpdateOrgStatusDto,
  UpsertBranchDto,
  UpsertDepartmentDto,
  UpsertDivisionDto,
  UpsertJobLevelDto,
  UpsertPositionDto,
} from './dto/organization.dto';
import { type OrgListQuery, OrganizationService } from './organization.service';

function extractActor(req: AuthenticatedRequest): AuditActor {
  return {
    userId: req.authSession?.user?.id ?? null,
    ipAddress: req.ip ?? req.socket?.remoteAddress ?? null,
    userAgent: req.header('user-agent') ?? null,
    requestId: req.header('x-request-id') ?? null,
  };
}

@Controller('api/v1/branches')
@UseGuards(SessionAuthGuard, PermissionGuard)
export class BranchesController {
  constructor(private readonly orgService: OrganizationService) {}

  @Get()
  @RequirePermission('organization.read')
  list(@Query() query: OrgListQuery) {
    return this.orgService.listBranches(query);
  }

  @Post()
  @RequirePermission('organization.create')
  create(@Body() dto: UpsertBranchDto, @Req() req: AuthenticatedRequest) {
    return this.orgService.createBranch(dto, extractActor(req));
  }

  @Put(':id')
  @RequirePermission('organization.update')
  update(
    @Param('id') id: string,
    @Body() dto: UpsertBranchDto,
    @Req() req: AuthenticatedRequest
  ) {
    return this.orgService.updateBranch(id, dto, extractActor(req));
  }

  @Patch(':id/status')
  @RequirePermission('organization.update')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateOrgStatusDto,
    @Req() req: AuthenticatedRequest
  ) {
    return this.orgService.updateBranchStatus(id, dto.is_active, extractActor(req));
  }

  @Delete(':id')
  @RequirePermission('organization.delete')
  remove(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.orgService.deleteBranch(id, extractActor(req));
  }
}

@Controller('api/v1/departments')
@UseGuards(SessionAuthGuard, PermissionGuard)
export class DepartmentsController {
  constructor(private readonly orgService: OrganizationService) {}

  @Get()
  @RequirePermission('organization.read')
  list(@Query() query: OrgListQuery) {
    return this.orgService.listDepartments(query);
  }

  @Post()
  @RequirePermission('organization.create')
  create(@Body() dto: UpsertDepartmentDto, @Req() req: AuthenticatedRequest) {
    return this.orgService.createDepartment(dto, extractActor(req));
  }

  @Put(':id')
  @RequirePermission('organization.update')
  update(
    @Param('id') id: string,
    @Body() dto: UpsertDepartmentDto,
    @Req() req: AuthenticatedRequest
  ) {
    return this.orgService.updateDepartment(id, dto, extractActor(req));
  }

  @Patch(':id/status')
  @RequirePermission('organization.update')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateOrgStatusDto,
    @Req() req: AuthenticatedRequest
  ) {
    return this.orgService.updateDepartmentStatus(id, dto.is_active, extractActor(req));
  }

  @Delete(':id')
  @RequirePermission('organization.delete')
  remove(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.orgService.deleteDepartment(id, extractActor(req));
  }
}

@Controller('api/v1/divisions')
@UseGuards(SessionAuthGuard, PermissionGuard)
export class DivisionsController {
  constructor(private readonly orgService: OrganizationService) {}

  @Get()
  @RequirePermission('organization.read')
  list(@Query() query: OrgListQuery) {
    return this.orgService.listDivisions(query);
  }

  @Post()
  @RequirePermission('organization.create')
  create(@Body() dto: UpsertDivisionDto, @Req() req: AuthenticatedRequest) {
    return this.orgService.createDivision(dto, extractActor(req));
  }

  @Put(':id')
  @RequirePermission('organization.update')
  update(
    @Param('id') id: string,
    @Body() dto: UpsertDivisionDto,
    @Req() req: AuthenticatedRequest
  ) {
    return this.orgService.updateDivision(id, dto, extractActor(req));
  }

  @Patch(':id/status')
  @RequirePermission('organization.update')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateOrgStatusDto,
    @Req() req: AuthenticatedRequest
  ) {
    return this.orgService.updateDivisionStatus(id, dto.is_active, extractActor(req));
  }

  @Delete(':id')
  @RequirePermission('organization.delete')
  remove(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.orgService.deleteDivision(id, extractActor(req));
  }
}

@Controller('api/v1/job-levels')
@UseGuards(SessionAuthGuard, PermissionGuard)
export class JobLevelsController {
  constructor(private readonly orgService: OrganizationService) {}

  @Get()
  @RequirePermission('organization.read')
  list(@Query() query: OrgListQuery) {
    return this.orgService.listJobLevels(query);
  }

  @Post()
  @RequirePermission('organization.create')
  create(@Body() dto: UpsertJobLevelDto, @Req() req: AuthenticatedRequest) {
    return this.orgService.createJobLevel(dto, extractActor(req));
  }

  @Put(':id')
  @RequirePermission('organization.update')
  update(
    @Param('id') id: string,
    @Body() dto: UpsertJobLevelDto,
    @Req() req: AuthenticatedRequest
  ) {
    return this.orgService.updateJobLevel(id, dto, extractActor(req));
  }

  @Patch(':id/status')
  @RequirePermission('organization.update')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateOrgStatusDto,
    @Req() req: AuthenticatedRequest
  ) {
    return this.orgService.updateJobLevelStatus(id, dto.is_active, extractActor(req));
  }

  @Delete(':id')
  @RequirePermission('organization.delete')
  remove(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.orgService.deleteJobLevel(id, extractActor(req));
  }
}

@Controller('api/v1/positions')
@UseGuards(SessionAuthGuard, PermissionGuard)
export class PositionsController {
  constructor(private readonly orgService: OrganizationService) {}

  @Get()
  @RequirePermission('organization.read')
  list(@Query() query: OrgListQuery) {
    return this.orgService.listPositions(query);
  }

  @Post()
  @RequirePermission('organization.create')
  create(@Body() dto: UpsertPositionDto, @Req() req: AuthenticatedRequest) {
    return this.orgService.createPosition(dto, extractActor(req));
  }

  @Put(':id')
  @RequirePermission('organization.update')
  update(
    @Param('id') id: string,
    @Body() dto: UpsertPositionDto,
    @Req() req: AuthenticatedRequest
  ) {
    return this.orgService.updatePosition(id, dto, extractActor(req));
  }

  @Patch(':id/status')
  @RequirePermission('organization.update')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateOrgStatusDto,
    @Req() req: AuthenticatedRequest
  ) {
    return this.orgService.updatePositionStatus(id, dto.is_active, extractActor(req));
  }

  @Delete(':id')
  @RequirePermission('organization.delete')
  remove(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.orgService.deletePosition(id, extractActor(req));
  }
}
