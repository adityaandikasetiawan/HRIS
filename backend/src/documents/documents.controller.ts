import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import type { AuditActor } from '../audit/audit.service';
import { SessionAuthGuard, type AuthenticatedRequest } from '../auth/auth.guard';
import { PermissionGuard, RequirePermission } from '../auth/permission.guard';
import {
  DocumentsService,
  type DocumentListQuery,
  type ExpiringQuery,
  type LetterListQuery,
  type TemplateListQuery,
} from './documents.service';
import {
  CreateDocumentCategoryDto,
  CreateLetterTemplateDto,
  GenerateLetterDto,
  UpdateDocumentCategoryDto,
  UpdateLetterTemplateDto,
  UploadManagedDocumentDto,
} from './dto/document.dto';

function extractActor(req: AuthenticatedRequest): AuditActor {
  return {
    userId: req.authSession?.user?.id ?? null,
    ipAddress: req.ip ?? req.socket?.remoteAddress ?? null,
    userAgent: req.header('user-agent') ?? null,
    requestId: req.header('x-request-id') ?? null,
  };
}

@Controller('api/v1/documents')
@UseGuards(SessionAuthGuard, PermissionGuard)
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  @Get('categories')
  @RequirePermission('employee_document.read')
  listCategories() {
    return this.documentsService.listCategories();
  }

  @Post('categories')
  @RequirePermission('employee_document.create')
  createCategory(@Body() dto: CreateDocumentCategoryDto, @Req() req: AuthenticatedRequest) {
    return this.documentsService.createCategory(dto, extractActor(req));
  }

  @Put('categories/:id')
  @RequirePermission('employee_document.create')
  updateCategory(
    @Param('id') id: string,
    @Body() dto: UpdateDocumentCategoryDto,
    @Req() req: AuthenticatedRequest
  ) {
    return this.documentsService.updateCategory(id, dto, extractActor(req));
  }

  @Get('templates')
  @RequirePermission('employee_document.read')
  listTemplates(@Query() query: TemplateListQuery) {
    return this.documentsService.listTemplates(query);
  }

  @Post('templates')
  @RequirePermission('employee_document.create')
  createTemplate(@Body() dto: CreateLetterTemplateDto, @Req() req: AuthenticatedRequest) {
    return this.documentsService.createTemplate(dto, req.authSession?.user, extractActor(req));
  }

  @Put('templates/:id')
  @RequirePermission('employee_document.create')
  updateTemplate(
    @Param('id') id: string,
    @Body() dto: UpdateLetterTemplateDto,
    @Req() req: AuthenticatedRequest
  ) {
    return this.documentsService.updateTemplate(id, dto, req.authSession?.user, extractActor(req));
  }

  @Get('letters')
  @RequirePermission('employee_document.read')
  listLetters(@Query() query: LetterListQuery) {
    return this.documentsService.listLetters(query);
  }

  @Post('letters')
  @RequirePermission('employee_document.create')
  generateLetter(@Body() dto: GenerateLetterDto, @Req() req: AuthenticatedRequest) {
    return this.documentsService.generateLetter(dto, req.authSession?.user, extractActor(req));
  }

  @Get('expiring')
  @RequirePermission('employee_document.read')
  getExpiring(@Query() query: ExpiringQuery, @Req() req: AuthenticatedRequest) {
    return this.documentsService.getExpiringDocuments(query, req.authSession?.user);
  }

  @Get()
  @RequirePermission('employee_document.read')
  list(@Query() query: DocumentListQuery, @Req() req: AuthenticatedRequest) {
    return this.documentsService.listDocuments(query, req.authSession?.user);
  }

  @Post()
  @RequirePermission('employee_document.create')
  upload(@Body() dto: UploadManagedDocumentDto, @Req() req: AuthenticatedRequest) {
    return this.documentsService.uploadDocument(dto, req.authSession?.user, extractActor(req));
  }

  @Get(':id/open')
  @RequirePermission('employee_document.read')
  open(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.documentsService.openDocument(id, req.authSession?.user, extractActor(req));
  }

  @Get(':id/download')
  @RequirePermission('employee_document.read')
  async download(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Res() res: Response
  ) {
    const { fileName, buffer } = await this.documentsService.downloadDocument(
      id,
      req.authSession?.user,
      extractActor(req)
    );
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName.replace(/"/g, '')}"`);
    res.send(buffer);
  }

  @Post(':id/remind')
  @RequirePermission('employee_document.create')
  remind(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.documentsService.remindDocument(id, req.authSession?.user, extractActor(req));
  }

  @Post(':id/restore')
  @RequirePermission('employee_document.delete')
  restore(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.documentsService.restoreDocument(id, req.authSession?.user, extractActor(req));
  }

  @Delete(':id')
  @RequirePermission('employee_document.delete')
  softDelete(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.documentsService.softDeleteDocument(id, req.authSession?.user, extractActor(req));
  }
}
