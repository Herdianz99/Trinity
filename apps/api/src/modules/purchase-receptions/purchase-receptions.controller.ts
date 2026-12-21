import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import { AuthGuard } from '@nestjs/passport';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequireModule } from '../../common/decorators/require-module.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ModuleGuard } from '../../common/guards/module.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PurchaseReceptionsService } from './purchase-receptions.service';
import { PurchaseReceptionsReportService } from './purchase-receptions-report.service';
import {
  CreatePurchaseReceptionDto,
  UpdatePurchaseReceptionDto,
  AddReceptionPhotosDto,
  CertifyReceptionDto,
  ResolveClaimDto,
  LinkPurchaseOrderDto,
  CancelReceptionDto,
  ExtractReceptionPhotoAiDto,
  QueryReceptionsDto,
  QueryPerformanceDto,
} from './dto/purchase-reception.dto';

@ApiTags('purchase-receptions')
@ApiBearerAuth()
@UseGuards(AuthGuard('jwt'), ModuleGuard, RolesGuard)
@RequireModule('recepciones-compra')
@Controller('purchase-receptions')
export class PurchaseReceptionsController {
  constructor(
    private readonly service: PurchaseReceptionsService,
    private readonly reports: PurchaseReceptionsReportService,
  ) {}

  // --- Rutas estáticas ANTES de :id ---

  @Get('summary-badges')
  getSummaryBadges() {
    return this.service.getSummaryBadges();
  }

  @Get('performance')
  @Roles('ADMIN', 'SUPERVISOR', 'BUYER', 'AUDITOR')
  getPerformance(@Query() query: QueryPerformanceDto) {
    return this.service.getPerformance(query);
  }

  @Get('performance/xlsx')
  @Roles('ADMIN', 'SUPERVISOR', 'BUYER', 'AUDITOR')
  async getPerformanceXlsx(@Query() query: QueryPerformanceDto, @Res() res: Response) {
    const report = await this.service.getPerformance(query);
    const buf = this.reports.buildPerformanceXlsx(report);
    res.set({
      'Content-Type':
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="rendimiento-recepciones-${report.period.from}_${report.period.to}.xlsx"`,
      'Content-Length': buf.length,
    });
    res.end(buf);
  }

  @Get('performance/pdf')
  @Roles('ADMIN', 'SUPERVISOR', 'BUYER', 'AUDITOR')
  async getPerformancePdf(@Query() query: QueryPerformanceDto, @Res() res: Response) {
    const report = await this.service.getPerformance(query);
    const buf = await this.reports.buildPerformancePdf(report);
    res.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="rendimiento-recepciones-${report.period.from}_${report.period.to}.pdf"`,
      'Content-Length': buf.length,
    });
    res.end(buf);
  }

  @Get()
  findAll(@Query() query: QueryReceptionsDto) {
    return this.service.findAll(query);
  }

  @Post()
  @Roles('ADMIN', 'SUPERVISOR', 'WAREHOUSE')
  create(@Body() dto: CreatePurchaseReceptionDto, @CurrentUser('id') userId: string) {
    return this.service.create(dto, userId);
  }

  // --- Rutas parametrizadas ---

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Patch(':id')
  @Roles('ADMIN', 'SUPERVISOR', 'WAREHOUSE')
  update(@Param('id') id: string, @Body() dto: UpdatePurchaseReceptionDto) {
    return this.service.updateOptionalFields(id, dto);
  }

  @Post(':id/photos')
  @Roles('ADMIN', 'SUPERVISOR', 'WAREHOUSE')
  addPhotos(
    @Param('id') id: string,
    @Body() dto: AddReceptionPhotosDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.service.addPhotos(id, dto, userId);
  }

  @Post(':id/certify')
  @Roles('ADMIN', 'SUPERVISOR', 'WAREHOUSE')
  certify(
    @Param('id') id: string,
    @Body() dto: CertifyReceptionDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.service.certify(id, dto, userId);
  }

  @Post(':id/resolve-claim')
  @Roles('ADMIN', 'SUPERVISOR', 'BUYER')
  resolveClaim(
    @Param('id') id: string,
    @Body() dto: ResolveClaimDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.service.resolveClaim(id, dto, userId);
  }

  @Post(':id/link-purchase')
  @Roles('ADMIN', 'SUPERVISOR', 'BUYER')
  linkPurchase(
    @Param('id') id: string,
    @Body() dto: LinkPurchaseOrderDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.service.linkPurchaseOrder(id, dto, userId);
  }

  @Post(':id/photos/:photoId/extract-ai')
  @Roles('ADMIN', 'SUPERVISOR', 'BUYER')
  extractPhotoAi(
    @Param('id') id: string,
    @Param('photoId') photoId: string,
    @Body() dto: ExtractReceptionPhotoAiDto,
  ) {
    return this.service.extractPhotoWithAi(id, photoId, dto);
  }

  @Post(':id/cancel')
  @Roles('ADMIN', 'SUPERVISOR')
  cancel(
    @Param('id') id: string,
    @Body() dto: CancelReceptionDto,
    @CurrentUser('id') userId: string,
  ) {
    return this.service.cancel(id, dto, userId);
  }
}
