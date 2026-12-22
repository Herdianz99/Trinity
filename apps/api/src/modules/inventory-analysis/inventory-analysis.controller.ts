import { Controller, Get, Post, Patch, Delete, Body, Param, Query, Res, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { Response } from 'express';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RolesGuard } from '../../common/guards/roles.guard';
import { InventoryAnalysisService } from './inventory-analysis.service';
import { InventoryAlertsPdfService } from './inventory-alerts-pdf.service';
import { InventoryAnalysisExportExcelService } from './inventory-analysis-export-excel.service';
import { InventoryAnalysisExportPdfService } from './inventory-analysis-export-pdf.service';
import { RecentArrivalsPdfService } from './recent-arrivals-pdf.service';
import { CreateDamagePairDto, UpdateDamagePairDto } from './dto/damage-pair.dto';
import { ResolveInTransitDto } from './dto/resolve-in-transit.dto';

@ApiTags('Inventory Analysis')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'))
@Controller('inventory-analysis')
export class InventoryAnalysisController {
  constructor(
    private readonly service: InventoryAnalysisService,
    private readonly alertsPdf: InventoryAlertsPdfService,
    private readonly exportExcel: InventoryAnalysisExportExcelService,
    private readonly exportPdf: InventoryAnalysisExportPdfService,
    private readonly recentArrivalsPdf: RecentArrivalsPdfService,
  ) {}

  // Junta las 5 secciones del analisis (mismas fuentes que la pantalla).
  private async gatherAnalysis(from: string, to: string) {
    // El ABC se calcula una vez y se reusa en rotacion y sugerencias (clase de cada producto).
    const abc = await this.service.getAbcClassification(from, to);
    const [summary, rotation, profitability, suggestions] = await Promise.all([
      this.service.getSummary(from, to),
      this.service.getRotation(from, to, abc),
      this.service.getProfitability(from, to),
      this.service.getPurchaseSuggestions(from, to, abc),
    ]);
    return { summary, abc, rotation, profitability, suggestions };
  }

  @Get('export/excel')
  @ApiQuery({ name: 'from', required: true })
  @ApiQuery({ name: 'to', required: true })
  async exportExcelFile(
    @Query('from') from: string,
    @Query('to') to: string,
    @Res() res: Response,
  ) {
    const data = await this.gatherAnalysis(from, to);
    const buffer = await this.exportExcel.generate(from, to, data);
    res.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="analisis-inventario-${from}_${to}.xlsx"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('export/pdf')
  @ApiQuery({ name: 'from', required: true })
  @ApiQuery({ name: 'to', required: true })
  async exportPdfFile(
    @Query('from') from: string,
    @Query('to') to: string,
    @Res() res: Response,
  ) {
    const data = await this.gatherAnalysis(from, to);
    const buffer = await this.exportPdf.generate(from, to, data);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="analisis-inventario-${from}_${to}.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('abc')
  @ApiQuery({ name: 'from', required: true, description: 'Start date YYYY-MM-DD' })
  @ApiQuery({ name: 'to', required: true, description: 'End date YYYY-MM-DD' })
  getAbc(@Query('from') from: string, @Query('to') to: string) {
    return this.service.getAbcClassification(from, to);
  }

  @Get('rotation')
  @ApiQuery({ name: 'from', required: true })
  @ApiQuery({ name: 'to', required: true })
  getRotation(@Query('from') from: string, @Query('to') to: string) {
    return this.service.getRotation(from, to);
  }

  @Get('profitability')
  @ApiQuery({ name: 'from', required: true })
  @ApiQuery({ name: 'to', required: true })
  getProfitability(@Query('from') from: string, @Query('to') to: string) {
    return this.service.getProfitability(from, to);
  }

  @Get('summary')
  @ApiQuery({ name: 'from', required: true })
  @ApiQuery({ name: 'to', required: true })
  getSummary(@Query('from') from: string, @Query('to') to: string) {
    return this.service.getSummary(from, to);
  }

  @Get('manager-summary')
  @ApiQuery({ name: 'from', required: true })
  @ApiQuery({ name: 'to', required: true })
  getManagerSummary(@Query('from') from: string, @Query('to') to: string) {
    return this.service.getManagerSummary(from, to);
  }

  @Get('damage-pairs')
  listDamagePairs() {
    return this.service.listDamagePairs();
  }

  @Post('damage-pairs')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'SUPERVISOR', 'AUDITOR', 'WAREHOUSE')
  createDamagePair(@Body() dto: CreateDamagePairDto) {
    return this.service.createDamagePair(dto);
  }

  @Patch('damage-pairs/:id')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'SUPERVISOR', 'AUDITOR', 'WAREHOUSE')
  updateDamagePair(@Param('id') id: string, @Body() dto: UpdateDamagePairDto) {
    return this.service.updateDamagePair(id, dto);
  }

  @Delete('damage-pairs/:id')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'SUPERVISOR', 'AUDITOR', 'WAREHOUSE')
  deleteDamagePair(@Param('id') id: string) {
    return this.service.deleteDamagePair(id);
  }

  @Get('purchase-suggestions')
  @ApiQuery({ name: 'from', required: true })
  @ApiQuery({ name: 'to', required: true })
  getPurchaseSuggestions(@Query('from') from: string, @Query('to') to: string) {
    return this.service.getPurchaseSuggestions(from, to);
  }

  @Get('alerts')
  @ApiQuery({ name: 'from', required: true })
  @ApiQuery({ name: 'to', required: true })
  getAlerts(@Query('from') from: string, @Query('to') to: string) {
    return this.service.getInventoryAlerts(from, to);
  }

  @Post('alerts/in-transit/:productId/resolve')
  @UseGuards(RolesGuard)
  @Roles('ADMIN', 'SUPERVISOR', 'BUYER')
  resolveInTransitAlert(
    @Param('productId') productId: string,
    @Body() dto: ResolveInTransitDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.service.resolveInTransitAlert(productId, dto, userId);
  }

  @Get('alerts/pdf')
  @ApiQuery({ name: 'from', required: true })
  @ApiQuery({ name: 'to', required: true })
  @ApiQuery({ name: 'report', required: true, description: 'agotados | en-transito | negativos | bajo-minimo | sin-rotacion | exceso | todos' })
  @ApiQuery({ name: 'supplier', required: false })
  @ApiQuery({ name: 'overdueOnly', required: false })
  async getAlertsPdf(
    @Query('from') from: string,
    @Query('to') to: string,
    @Query('report') report: string,
    @Query('supplier') supplier: string | undefined,
    @Query('overdueOnly') overdueOnly: string | undefined,
    @Res() res: Response,
  ) {
    const { items } = await this.service.getInventoryAlerts(from, to);
    let filtered = this.filterByReport(items, report);
    if (report === 'en-transito') {
      if (supplier?.trim()) {
        const wanted = supplier.trim().toLowerCase();
        filtered = filtered.filter((i) => (i.inTransit?.supplierName || '').toLowerCase() === wanted);
      }
      if (overdueOnly === '1' || overdueOnly === 'true') {
        filtered = filtered.filter((i) => !!i.inTransit?.isOverdue);
      }
      filtered = [...filtered].sort((a, b) => (b.inTransit?.daysInTransit || 0) - (a.inTransit?.daysInTransit || 0));
    }
    const subtitle =
      report === 'en-transito'
        ? [supplier?.trim() ? `Proveedor: ${supplier.trim()}` : null, overdueOnly === '1' || overdueOnly === 'true' ? 'Solo +30 dias' : null]
            .filter(Boolean)
            .join('  |  ')
        : `${from} a ${to}`;
    const buffer = await this.alertsPdf.generate(report, filtered as any, subtitle);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="alertas-${report}.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  @Get('recent-arrivals')
  @ApiQuery({ name: 'from', required: false, description: 'YYYY-MM-DD (default: 7 dias atras)' })
  @ApiQuery({ name: 'to', required: false, description: 'YYYY-MM-DD (default: hoy Caracas)' })
  @ApiQuery({ name: 'type', required: false, description: 'ALL | NEW | RESTOCKED_OUT | RESTOCK' })
  @ApiQuery({ name: 'exhibited', required: false, description: 'all | true | false' })
  @ApiQuery({ name: 'categoryId', required: false })
  @ApiQuery({ name: 'search', required: false })
  getRecentArrivals(
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('type') type?: string,
    @Query('exhibited') exhibited?: string,
    @Query('categoryId') categoryId?: string,
    @Query('search') search?: string,
  ) {
    return this.service.getRecentArrivals({ from, to, type, exhibited, categoryId, search });
  }

  @Get('recent-arrivals/pdf')
  @ApiQuery({ name: 'from', required: false })
  @ApiQuery({ name: 'to', required: false })
  @ApiQuery({ name: 'type', required: false })
  @ApiQuery({ name: 'exhibited', required: false })
  @ApiQuery({ name: 'categoryId', required: false })
  @ApiQuery({ name: 'search', required: false })
  async getRecentArrivalsPdf(
    @Query('from') from: string | undefined,
    @Query('to') to: string | undefined,
    @Query('type') type: string | undefined,
    @Query('exhibited') exhibited: string | undefined,
    @Query('categoryId') categoryId: string | undefined,
    @Query('search') search: string | undefined,
    @Res() res: Response,
  ) {
    const data = await this.service.getRecentArrivals({ from, to, type, exhibited, categoryId, search });
    const categoryName = categoryId
      ? data.categories.find((c) => c.id === categoryId)?.name
      : undefined;
    const buffer = await this.recentArrivalsPdf.generate({
      from: data.from,
      to: data.to,
      filter: data.filter,
      summary: data.filteredSummary,
      items: data.items,
      categoryName,
    });
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="recien-llegados-${data.from}_${data.to}.pdf"`,
      'Content-Length': buffer.length,
    });
    res.end(buffer);
  }

  private filterByReport(items: any[], report: string): any[] {
    switch (report) {
      case 'agotados':
        return items.filter((i) => i.alerts.agotado && !i.alerts.enTransito);
      case 'en-transito':
        return items.filter((i) => i.alerts.enTransito);
      case 'negativos':
        return items.filter((i) => i.alerts.negativo);
      case 'bajo-minimo':
        return items.filter((i) => i.alerts.bajoMinimo);
      case 'sin-rotacion':
        return items.filter((i) => i.alerts.sinRotacion);
      case 'exceso':
        return items.filter((i) => i.alerts.exceso);
      default:
        return items.filter((i) => i.alerts.agotado || i.alerts.bajoMinimo || i.alerts.sinRotacion || i.alerts.exceso);
    }
  }
}
