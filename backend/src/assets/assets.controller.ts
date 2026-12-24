import { Body, Controller, Get, Param, Post, Put, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import type { AuditActor } from '../audit/audit.service';
import { SessionAuthGuard, type AuthenticatedRequest } from '../auth/auth.guard';
import { PermissionGuard, RequirePermission } from '../auth/permission.guard';
import { AssetsService, type AssetListQuery } from './assets.service';
import { AssignAssetDto, CreateAssetDto, ReturnAssetDto, UpdateAssetDto } from './dto/asset.dto';

function extractActor(req: AuthenticatedRequest): AuditActor {
  return {
    userId: req.authSession?.user?.id ?? null,
    ipAddress: req.ip ?? req.socket?.remoteAddress ?? null,
    userAgent: req.header('user-agent') ?? null,
    requestId: req.header('x-request-id') ?? null,
  };
}

@Controller('api/v1/assets')
@UseGuards(SessionAuthGuard, PermissionGuard)
export class AssetsController {
  constructor(private readonly assetsService: AssetsService) {}

  @Get()
  @RequirePermission('asset.read')
  list(@Query() query: AssetListQuery, @Req() req: AuthenticatedRequest) {
    return this.assetsService.listAssets(query, req.authSession?.user);
  }

  @Get('export')
  @RequirePermission('asset.read')
  async exportExcel(
    @Query() query: AssetListQuery,
    @Req() req: AuthenticatedRequest,
    @Res() res: Response
  ) {
    const buffer = await this.assetsService.exportAssetsExcel(
      query,
      req.authSession?.user,
      extractActor(req)
    );
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', 'attachment; filename="assets.xlsx"');
    res.send(buffer);
  }

  @Get(':id/history')
  @RequirePermission('asset.read')
  getHistory(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.assetsService.getAssetHistory(id, req.authSession?.user);
  }

  @Post()
  @RequirePermission('asset.create')
  create(@Body() dto: CreateAssetDto, @Req() req: AuthenticatedRequest) {
    return this.assetsService.createAsset(dto, extractActor(req));
  }

  @Put(':id')
  @RequirePermission('asset.update')
  update(@Param('id') id: string, @Body() dto: UpdateAssetDto, @Req() req: AuthenticatedRequest) {
    return this.assetsService.updateAsset(id, dto, extractActor(req));
  }

  @Post(':id/assign')
  @RequirePermission('asset.update')
  assign(@Param('id') id: string, @Body() dto: AssignAssetDto, @Req() req: AuthenticatedRequest) {
    return this.assetsService.assignAsset(id, dto, extractActor(req));
  }

  @Post(':id/return')
  @RequirePermission('asset.update')
  returnAsset(
    @Param('id') id: string,
    @Body() dto: ReturnAssetDto,
    @Req() req: AuthenticatedRequest
  ) {
    return this.assetsService.returnAsset(id, dto, extractActor(req));
  }
}
