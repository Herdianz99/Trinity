import { Controller, Get, Post, Body, Param, Query, Res, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { Response } from 'express';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ModuleGuard } from '../../common/guards/module.guard';
import { RequireModule } from '../../common/decorators/require-module.decorator';
import { ExhibitionService } from './exhibition.service';
import { ExhibitionReportService } from './exhibition-report.service';
import { PlaceItemDto } from './dto/place-item.dto';
import { RemoveItemDto } from './dto/remove-item.dto';
import { SetNotExhibitableDto } from './dto/set-not-exhibitable.dto';
import { QueryProductsDto } from './dto/query-products.dto';
import { QueryActivityDto } from './dto/query-activity.dto';
import { QueryPendingDto } from './dto/query-pending.dto';
import { QueryImpactDto } from './dto/query-impact.dto';
import { QueryNotExhibitableDto } from './dto/query-not-exhibitable.dto';

@ApiTags('exhibition')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'), ModuleGuard)
@RequireModule('exhibicion')
@Controller('exhibition')
export class ExhibitionController {
  constructor(
    private readonly service: ExhibitionService,
    private readonly report: ExhibitionReportService,
  ) {}

  @Get('products')
  findProducts(@Query() query: QueryProductsDto) {
    return this.service.findProducts(query);
  }

  @Post('place')
  place(@Body() dto: PlaceItemDto, @CurrentUser() user: { id: string }) {
    return this.service.place(dto, user.id);
  }

  @Post('remove')
  remove(@Body() dto: RemoveItemDto, @CurrentUser() user: { id: string }) {
    return this.service.remove(dto, user.id);
  }

  @Post('not-exhibitable')
  setNotExhibitable(@Body() dto: SetNotExhibitableDto, @CurrentUser() user: { id: string }) {
    return this.service.setNotExhibitable(dto, user.id);
  }

  @Get('activity')
  activity(@Query() query: QueryActivityDto) {
    return this.service.activity(query);
  }

  @Get('summary')
  summary(@Query() query: QueryActivityDto) {
    return this.service.summary(query);
  }

  @Get('products/:id/history')
  history(@Param('id') id: string) {
    return this.service.history(id);
  }

  @Get('activity/xlsx')
  async xlsx(@Query() query: QueryActivityDto, @Res() res: Response) {
    const rows = await this.service.activity(query);
    const buffer = this.report.buildXlsx(rows as any);
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="exhibicion.xlsx"',
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('activity/pdf')
  async pdf(@Query() query: QueryActivityDto, @Res() res: Response) {
    const rows = await this.service.activity(query);
    const buffer = await this.report.buildPdf(rows as any, query);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'inline; filename="exhibicion.pdf"',
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('pending')
  findPending(@Query() query: QueryPendingDto) {
    return this.service.findPending(query);
  }

  @Get('pending/xlsx')
  async pendingXlsx(@Query() query: QueryPendingDto, @Res() res: Response) {
    const result = await this.service.findPending(query, { paginate: false });
    const excludedIds = new Set(
      (query.excludePrintAreaIds || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    );
    const excludedAreaNames = result.printAreas
      .filter((a) => excludedIds.has(a.id) || (query.excludeDefaultAreas === 'true' && a.excludedByDefault))
      .map((a) => a.name);
    const buffer = this.report.buildPendingXlsx(result.data, {
      salesWindow: result.salesWindow,
      sort: result.sort,
      excludedAreaNames,
      zeroSalesOnly: query.zeroSalesOnly === 'true',
      minDays: Number(query.minDays) || 0,
      includeWithoutPurchase: query.includeWithoutPurchase === 'true',
      search: query.search?.trim() || undefined,
    });
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="pendientes-exhibicion.xlsx"',
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('pending/pdf')
  async pendingPdf(@Query() query: QueryPendingDto, @Res() res: Response) {
    const result = await this.service.findPending(query, { paginate: false });
    const excludedIds = new Set(
      (query.excludePrintAreaIds || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    );
    const excludedAreaNames = result.printAreas
      .filter((a) => excludedIds.has(a.id) || (query.excludeDefaultAreas === 'true' && a.excludedByDefault))
      .map((a) => a.name);
    const buffer = await this.report.buildPendingPdf(result.data, {
      salesWindow: result.salesWindow,
      sort: result.sort,
      excludedAreaNames,
      zeroSalesOnly: query.zeroSalesOnly === 'true',
      minDays: Number(query.minDays) || 0,
      includeWithoutPurchase: query.includeWithoutPurchase === 'true',
      search: query.search?.trim() || undefined,
    });
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'inline; filename="pendientes-exhibicion.pdf"',
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('impact')
  findImpact(@Query() query: QueryImpactDto) {
    return this.service.findImpact(query);
  }

  @Get('impact/xlsx')
  async impactXlsx(@Query() query: QueryImpactDto, @Res() res: Response) {
    const result = await this.service.findImpact(query);
    const buffer = this.report.buildImpactXlsx(result.data);
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="impacto-exhibicion.xlsx"',
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('impact/pdf')
  async impactPdf(@Query() query: QueryImpactDto, @Res() res: Response) {
    const result = await this.service.findImpact(query);
    const placedByName = query.placedById
      ? result.users.find((u) => u.id === query.placedById)?.name
      : undefined;
    const buffer = await this.report.buildImpactPdf(result.data, {
      from: result.from,
      to: result.to,
      summary: result.filteredSummary,
      zeroSalesBeforeOnly: query.zeroSalesBeforeOnly === 'true',
      minDaysBefore: Number(query.minDaysBefore) || 0,
      outcome: query.outcome,
      placedByName,
      search: query.search?.trim() || undefined,
    });
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'inline; filename="impacto-exhibicion.pdf"',
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('not-exhibitable')
  findNotExhibitable(@Query() query: QueryNotExhibitableDto) {
    return this.service.findNotExhibitable(query);
  }

  @Get('not-exhibitable/xlsx')
  async notExhibitableXlsx(@Query() query: QueryNotExhibitableDto, @Res() res: Response) {
    const result = await this.service.findNotExhibitable(query, { paginate: false });
    const buffer = this.report.buildNotExhibitableXlsx(result.data, result.byUser);
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="no-exhibibles.xlsx"',
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('not-exhibitable/pdf')
  async notExhibitablePdf(@Query() query: QueryNotExhibitableDto, @Res() res: Response) {
    const result = await this.service.findNotExhibitable(query, { paginate: false });
    const markedByName = query.markedById
      ? result.byUser.find((u) => u.userId === query.markedById)?.userName
      : undefined;
    const buffer = await this.report.buildNotExhibitablePdf(result.data, {
      byUser: result.byUser,
      markedByName,
      inStockOnly: query.inStockOnly === 'true',
      search: query.search?.trim() || undefined,
    });
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': 'inline; filename="no-exhibibles.pdf"',
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }
}
