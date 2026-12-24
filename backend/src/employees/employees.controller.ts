import {
  BadRequestException,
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
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import type { AuditActor } from '../audit/audit.service';
import { type AuthenticatedRequest, SessionAuthGuard } from '../auth/auth.guard';
import { PermissionGuard, RequirePermission } from '../auth/permission.guard';
import {
  BulkImportEmployeesDto,
  RejectChangeRequestDto,
  UpdateEmployeePlacementDto,
  UpdateEmployeeStatusDto,
  UpsertEmployeeDto,
} from './dto/employee.dto';
import {
  type EmployeeListQuery,
  EmployeesService,
  type UploadedFilePayload,
} from './employees.service';

function extractActor(req: AuthenticatedRequest): AuditActor {
  return {
    userId: req.authSession?.user?.id ?? null,
    ipAddress: req.ip ?? req.socket?.remoteAddress ?? null,
    userAgent: req.header('user-agent') ?? null,
    requestId: req.header('x-request-id') ?? null,
  };
}

@Controller('api/v1/employees')
@UseGuards(SessionAuthGuard, PermissionGuard)
export class EmployeesController {
  constructor(private readonly employeesService: EmployeesService) {}

  @Get()
  @RequirePermission('employee.read')
  list(@Query() query: EmployeeListQuery, @Req() req: AuthenticatedRequest) {
    return this.employeesService.listEmployees(query, req.authSession?.user);
  }

  @Get('expiring-contracts')
  @RequirePermission('employee.read')
  getExpiringContracts(
    @Query('days') days: string | undefined,
    @Req() req: AuthenticatedRequest
  ) {
    return this.employeesService.getExpiringContracts(
      req.authSession?.user,
      days ? Number(days) : 30
    );
  }

  @Get('export')
  @RequirePermission('employee.export')
  async exportExcel(
    @Query() query: EmployeeListQuery,
    @Req() req: AuthenticatedRequest,
    @Res() res: Response
  ) {
    const buffer = await this.employeesService.exportEmployeesExcel(
      query,
      req.authSession?.user,
      extractActor(req)
    );
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', 'attachment; filename="employees.xlsx"');
    res.send(buffer);
  }

  @Get('import/template')
  @RequirePermission('employee.create')
  async downloadImportTemplate(@Res() res: Response) {
    const buffer = await this.employeesService.getImportTemplateExcel();
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', 'attachment; filename="employees-import-template.xlsx"');
    res.send(buffer);
  }

  @Post('import')
  @RequirePermission('employee.create')
  importEmployees(@Body() dto: BulkImportEmployeesDto, @Req() req: AuthenticatedRequest) {
    return this.employeesService.importEmployeesSpreadsheet(
      { csv_content: dto.csv_content, file_base64: dto.file_base64 },
      Boolean(dto.apply_valid_only),
      extractActor(req)
    );
  }

  @Post('check-uniqueness')
  @RequirePermission('employee.read')
  checkUniqueness(
    @Body()
    body: {
      employee_number?: string | null;
      nik?: string | null;
      npwp?: string | null;
      phone_number?: string | null;
      exclude_id?: string | null;
    }
  ) {
    return this.employeesService.checkUniqueness(body);
  }

  @Get('change-requests')
  @RequirePermission('employee.read')
  listChangeRequests(@Req() req: AuthenticatedRequest) {
    return this.employeesService.listChangeRequests(req.authSession?.user);
  }

  @Post('change-requests/:reqId/approve')
  @RequirePermission('employee.update')
  approveChangeRequest(@Param('reqId') reqId: string, @Req() req: AuthenticatedRequest) {
    return this.employeesService.approveChangeRequest(
      reqId,
      req.authSession?.user,
      extractActor(req)
    );
  }

  @Post('change-requests/:reqId/reject')
  @RequirePermission('employee.update')
  rejectChangeRequest(
    @Param('reqId') reqId: string,
    @Body() dto: RejectChangeRequestDto,
    @Req() req: AuthenticatedRequest
  ) {
    return this.employeesService.rejectChangeRequest(
      reqId,
      dto.rejection_reason,
      req.authSession?.user,
      extractActor(req)
    );
  }

  @Post('change-requests/run-scheduled')
  @RequirePermission('employee.update')
  runScheduledChanges() {
    return this.employeesService.applyScheduledChangeRequests();
  }

  @Get(':id')
  @RequirePermission('employee.read')
  getById(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.employeesService.getEmployeeById(id, req.authSession?.user);
  }

  @Post()
  @RequirePermission('employee.create')
  create(@Body() dto: UpsertEmployeeDto, @Req() req: AuthenticatedRequest) {
    return this.employeesService.createEmployee(dto, extractActor(req));
  }

  @Put(':id')
  @RequirePermission('employee.update')
  update(
    @Param('id') id: string,
    @Body() dto: UpsertEmployeeDto,
    @Req() req: AuthenticatedRequest
  ) {
    return this.employeesService.updateEmployee(
      id,
      dto,
      req.authSession?.user,
      extractActor(req)
    );
  }

  @Patch(':id/status')
  @RequirePermission('employee.status')
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateEmployeeStatusDto,
    @Req() req: AuthenticatedRequest
  ) {
    return this.employeesService.updateStatus(id, dto.is_active, extractActor(req));
  }

  @Patch(':id/placement')
  @RequirePermission('employee.update')
  updatePlacement(
    @Param('id') id: string,
    @Body() dto: UpdateEmployeePlacementDto,
    @Req() req: AuthenticatedRequest
  ) {
    return this.employeesService.updatePlacement(id, dto, extractActor(req));
  }

  @Get(':id/history')
  @RequirePermission('employee.read')
  getHistory(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.employeesService.getHistory(id, req.authSession?.user);
  }

  @Get(':id/documents')
  @RequirePermission('employee_document.read')
  listDocuments(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.employeesService.listDocuments(id, req.authSession?.user);
  }

  @Post(':id/documents')
  @RequirePermission('employee_document.create')
  @UseInterceptors(FileInterceptor('file'))
  uploadDocument(
    @Param('id') id: string,
    @UploadedFile() file: UploadedFilePayload | undefined,
    @Body() body: { document_type?: string; title?: string; notes?: string },
    @Req() req: AuthenticatedRequest
  ) {
    if (!file) {
      throw new BadRequestException({ code: 'FILE_REQUIRED', message: 'Document file is required' });
    }
    return this.employeesService.uploadDocument(
      id,
      file,
      body,
      req.authSession?.user,
      extractActor(req)
    );
  }

  @Get(':id/documents/:docId/download')
  @RequirePermission('employee_document.read')
  async downloadDocument(
    @Param('id') id: string,
    @Param('docId') docId: string,
    @Req() req: AuthenticatedRequest,
    @Res() res: Response
  ) {
    const doc = await this.employeesService.downloadDocument(id, docId, req.authSession?.user);
    res.setHeader('Content-Type', doc.mime_type || 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${encodeURIComponent(doc.file_name)}"`
    );
    res.send(doc.file_data ?? Buffer.alloc(0));
  }

  @Delete(':id/documents/:docId')
  @RequirePermission('employee_document.delete')
  deleteDocument(
    @Param('id') id: string,
    @Param('docId') docId: string,
    @Req() req: AuthenticatedRequest
  ) {
    return this.employeesService.deleteDocument(
      id,
      docId,
      req.authSession?.user,
      extractActor(req)
    );
  }

  @Post(':id/photo')
  @RequirePermission('employee.update')
  @UseInterceptors(FileInterceptor('file'))
  uploadPhoto(
    @Param('id') id: string,
    @UploadedFile() file: UploadedFilePayload | undefined,
    @Req() req: AuthenticatedRequest
  ) {
    if (!file) {
      throw new BadRequestException({ code: 'FILE_REQUIRED', message: 'Photo file is required' });
    }
    return this.employeesService.uploadPhoto(id, file, req.authSession?.user, extractActor(req));
  }

  @Get(':id/photo')
  @RequirePermission('employee.read')
  async getPhoto(@Param('id') id: string, @Res() res: Response) {
    const photo = await this.employeesService.getPhoto(id);
    res.setHeader('Content-Type', photo.photo_mime || 'image/jpeg');
    res.send(photo.photo_data);
  }
}
