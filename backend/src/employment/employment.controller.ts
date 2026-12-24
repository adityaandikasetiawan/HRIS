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
import { SessionAuthGuard, type AuthenticatedRequest } from '../auth/auth.guard';
import { PermissionGuard, RequirePermission } from '../auth/permission.guard';
import {
  CreateContractDto,
  CreateContractPolicyDto,
  CreateEmploymentTransactionDto,
  IssueDecisionLetterDto,
  ProcessTransactionDecisionDto,
  RemindContractDto,
  RenewContractDto,
  UpdateDecisionLetterFormatDto,
  UpdateReminderConfigDto,
} from './dto/employment.dto';
import {
  EmploymentService,
  type ContractListQuery,
  type DecisionLetterListQuery,
  type ExpiringContractQuery,
  type TransactionListQuery,
} from './employment.service';

function extractActor(req: AuthenticatedRequest): AuditActor {
  return {
    userId: req.authSession?.user?.id ?? null,
    ipAddress: req.ip ?? req.socket?.remoteAddress ?? null,
    userAgent: req.header('user-agent') ?? null,
    requestId: req.header('x-request-id') ?? null,
  };
}

@Controller('api/v1/employment')
@UseGuards(SessionAuthGuard, PermissionGuard)
export class EmploymentController {
  constructor(private readonly employmentService: EmploymentService) {}

  @Get('policies')
  @RequirePermission('employee.read')
  listPolicies() {
    return this.employmentService.listPolicies();
  }

  @Post('policies')
  createPolicy(@Body() dto: CreateContractPolicyDto, @Req() req: AuthenticatedRequest) {
    return this.employmentService.createPolicy(dto, req.authSession?.user, extractActor(req));
  }

  @Get('contracts/expiring')
  @RequirePermission('employee.read')
  listExpiring(@Query() query: ExpiringContractQuery) {
    return this.employmentService.listExpiringContracts(query);
  }

  @Get('contracts')
  @RequirePermission('employee.read')
  listContracts(@Query() query: ContractListQuery) {
    return this.employmentService.listContracts(query);
  }

  @Get('contracts/:id')
  @RequirePermission('employee.read')
  getContract(@Param('id') id: string) {
    return this.employmentService.getContract(id);
  }

  @Post('contracts')
  createContract(@Body() dto: CreateContractDto, @Req() req: AuthenticatedRequest) {
    return this.employmentService.createContract(dto, req.authSession?.user, extractActor(req));
  }

  @Post('contracts/:id/renew')
  renewContract(
    @Param('id') id: string,
    @Body() dto: RenewContractDto,
    @Req() req: AuthenticatedRequest
  ) {
    return this.employmentService.renewContract(id, dto, req.authSession?.user, extractActor(req));
  }

  @Post('contracts/:id/remind')
  remindContract(
    @Param('id') id: string,
    @Body() dto: RemindContractDto,
    @Req() req: AuthenticatedRequest
  ) {
    return this.employmentService.remindContract(id, dto, req.authSession?.user, extractActor(req));
  }

  @Get('reminder-config')
  @RequirePermission('employee.read')
  getReminderConfig() {
    return this.employmentService.getReminderConfig();
  }

  @Put('reminder-config')
  updateReminderConfig(@Body() dto: UpdateReminderConfigDto, @Req() req: AuthenticatedRequest) {
    return this.employmentService.updateReminderConfig(
      dto,
      req.authSession?.user,
      extractActor(req)
    );
  }

  @Get('transactions')
  @RequirePermission('employee.read')
  listTransactions(@Query() query: TransactionListQuery) {
    return this.employmentService.listTransactions(query);
  }

  @Post('transactions')
  createTransaction(@Body() dto: CreateEmploymentTransactionDto, @Req() req: AuthenticatedRequest) {
    return this.employmentService.createTransaction(dto, req.authSession?.user, extractActor(req));
  }

  @Patch('transactions/:id/decision')
  processDecision(
    @Param('id') id: string,
    @Body() dto: ProcessTransactionDecisionDto,
    @Req() req: AuthenticatedRequest
  ) {
    return this.employmentService.processTransactionDecision(
      id,
      dto,
      req.authSession?.user,
      extractActor(req)
    );
  }

  @Get('decision-letters/format')
  @RequirePermission('employee.read')
  getDecisionLetterFormat() {
    return this.employmentService.getDecisionLetterFormat();
  }

  @Put('decision-letters/format')
  updateDecisionLetterFormat(
    @Body() dto: UpdateDecisionLetterFormatDto,
    @Req() req: AuthenticatedRequest
  ) {
    return this.employmentService.updateDecisionLetterFormat(
      dto,
      req.authSession?.user,
      extractActor(req)
    );
  }

  @Get('decision-letters')
  @RequirePermission('employee.read')
  listDecisionLetters(@Query() query: DecisionLetterListQuery) {
    return this.employmentService.listDecisionLetters(query);
  }

  @Post('decision-letters')
  issueDecisionLetter(@Body() dto: IssueDecisionLetterDto, @Req() req: AuthenticatedRequest) {
    return this.employmentService.issueDecisionLetter(
      dto,
      req.authSession?.user,
      extractActor(req)
    );
  }
}
