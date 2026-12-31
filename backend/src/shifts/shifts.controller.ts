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
import { SessionAuthGuard, type AuthenticatedRequest } from '../auth/auth.guard';
import { PermissionGuard, RequirePermission } from '../auth/permission.guard';
import {
  AssignRosterDto,
  CreateHolidayDto,
  CreateShiftSwapDto,
  ProcessShiftSwapDecisionDto,
  UpdateShiftPolicyDto,
  UpdateWorkdayRulesDto,
  UpsertShiftDefinitionDto,
} from './dto/shift.dto';
import {
  ShiftsService,
  type HolidayQuery,
  type RosterQuery,
  type ShiftDefinitionQuery,
  type ShiftSwapQuery,
} from './shifts.service';

function extractActor(req: AuthenticatedRequest): AuditActor {
  return {
    userId: req.authSession?.user?.id ?? null,
    ipAddress: req.ip ?? req.socket?.remoteAddress ?? null,
    userAgent: req.header('user-agent') ?? null,
    requestId: req.header('x-request-id') ?? null,
  };
}

@Controller('api/v1/shifts')
@UseGuards(SessionAuthGuard, PermissionGuard)
export class ShiftsController {
  constructor(private readonly shiftsService: ShiftsService) {}

  @Get('definitions')
  @RequirePermission('attendance.read')
  listDefinitions(@Query() query: ShiftDefinitionQuery) {
    return this.shiftsService.listDefinitions(query);
  }

  @Post('definitions')
  @RequirePermission('attendance.update')
  createDefinition(@Body() dto: UpsertShiftDefinitionDto, @Req() req: AuthenticatedRequest) {
    return this.shiftsService.createDefinition(dto, req.authSession?.user, extractActor(req));
  }

  @Put('definitions/:id')
  @RequirePermission('attendance.update')
  updateDefinition(
    @Param('id') id: string,
    @Body() dto: UpsertShiftDefinitionDto,
    @Req() req: AuthenticatedRequest
  ) {
    return this.shiftsService.updateDefinition(id, dto, req.authSession?.user, extractActor(req));
  }

  @Delete('definitions/:id')
  @RequirePermission('attendance.update')
  deactivateDefinition(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.shiftsService.deactivateDefinition(id, req.authSession?.user, extractActor(req));
  }

  @Get('policy')
  @RequirePermission('attendance.read')
  getPolicy() {
    return this.shiftsService.getPolicy();
  }

  @Put('policy')
  @RequirePermission('attendance.update')
  updatePolicy(@Body() dto: UpdateShiftPolicyDto, @Req() req: AuthenticatedRequest) {
    return this.shiftsService.updatePolicy(dto, req.authSession?.user, extractActor(req));
  }

  @Get('roster')
  @RequirePermission('attendance.read')
  listRoster(@Query() query: RosterQuery, @Req() req: AuthenticatedRequest) {
    return this.shiftsService.listRoster(query, req.authSession?.user);
  }

  @Post('roster')
  @RequirePermission('attendance.update')
  assignRoster(@Body() dto: AssignRosterDto, @Req() req: AuthenticatedRequest) {
    return this.shiftsService.assignRoster(dto, req.authSession?.user, extractActor(req));
  }

  @Delete('roster/:id')
  @RequirePermission('attendance.update')
  deleteRoster(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.shiftsService.deleteRoster(id, req.authSession?.user, extractActor(req));
  }

  @Get('swaps')
  @RequirePermission('attendance.read')
  listSwaps(@Query() query: ShiftSwapQuery, @Req() req: AuthenticatedRequest) {
    return this.shiftsService.listSwaps(query, req.authSession?.user);
  }

  @Post('swaps')
  @RequirePermission('attendance.create')
  createSwap(@Body() dto: CreateShiftSwapDto, @Req() req: AuthenticatedRequest) {
    return this.shiftsService.createSwap(dto, extractActor(req));
  }

  @Patch('swaps/:id/decision')
  @RequirePermission('attendance.update')
  processSwapDecision(
    @Param('id') id: string,
    @Body() dto: ProcessShiftSwapDecisionDto,
    @Req() req: AuthenticatedRequest
  ) {
    return this.shiftsService.processSwapDecision(
      id,
      dto,
      req.authSession?.user,
      extractActor(req)
    );
  }

  @Get('holidays')
  @RequirePermission('attendance.read')
  listHolidays(@Query() query: HolidayQuery) {
    return this.shiftsService.listHolidays(query);
  }

  @Post('holidays')
  @RequirePermission('attendance.update')
  createHoliday(@Body() dto: CreateHolidayDto, @Req() req: AuthenticatedRequest) {
    return this.shiftsService.createHoliday(dto, req.authSession?.user, extractActor(req));
  }

  @Put('holidays/:id')
  @RequirePermission('attendance.update')
  updateHoliday(
    @Param('id') id: string,
    @Body() dto: CreateHolidayDto,
    @Req() req: AuthenticatedRequest
  ) {
    return this.shiftsService.updateHoliday(id, dto, req.authSession?.user, extractActor(req));
  }

  @Delete('holidays/:id')
  @RequirePermission('attendance.update')
  deleteHoliday(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.shiftsService.deleteHoliday(id, req.authSession?.user, extractActor(req));
  }

  @Get('workday-rules')
  @RequirePermission('attendance.read')
  getWorkdayRules() {
    return this.shiftsService.getWorkdayRules();
  }

  @Put('workday-rules')
  @RequirePermission('attendance.update')
  updateWorkdayRules(@Body() dto: UpdateWorkdayRulesDto, @Req() req: AuthenticatedRequest) {
    return this.shiftsService.updateWorkdayRules(dto, req.authSession?.user, extractActor(req));
  }

  @Get('locked-periods')
  @RequirePermission('attendance.read')
  listLockedPeriods() {
    return this.shiftsService.listLockedPeriods();
  }
}
