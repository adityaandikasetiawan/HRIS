import { Controller, Get, Header, Query, UseGuards } from '@nestjs/common';
import { SessionAuthGuard } from '../auth/auth.guard';
import { PermissionGuard, RequirePermission } from '../auth/permission.guard';
import { AuditService } from './audit.service';

@Controller('api/v1/audit-logs')
@UseGuards(SessionAuthGuard, PermissionGuard)
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  @RequirePermission('audit.read')
  list(
    @Query('page') page?: string,
    @Query('per_page') perPage?: string,
    @Query('search') search?: string,
    @Query('module') moduleFilter?: string,
    @Query('start_date') startDate?: string,
    @Query('end_date') endDate?: string
  ) {
    return this.auditService.listLogs({
      page: page ? Number(page) : undefined,
      per_page: perPage ? Number(perPage) : undefined,
      search,
      module: moduleFilter,
      start_date: startDate,
      end_date: endDate,
    });
  }

  @Get('export')
  @RequirePermission('audit.read')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="audit-logs.csv"')
  exportCsv(
    @Query('search') search?: string,
    @Query('module') moduleFilter?: string,
    @Query('start_date') startDate?: string,
    @Query('end_date') endDate?: string
  ) {
    return this.auditService.exportLogsCsv({
      search,
      module: moduleFilter,
      start_date: startDate,
      end_date: endDate,
    });
  }
}
