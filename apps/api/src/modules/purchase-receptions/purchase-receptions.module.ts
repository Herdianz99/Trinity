import { Module } from '@nestjs/common';
import { PrismaModule } from '../../prisma/prisma.module';
import { ProductImagesModule } from '../product-images/product-images.module';
import { PurchaseAiModule } from '../purchase-ai/purchase-ai.module';
import { PurchaseReceptionsController } from './purchase-receptions.controller';
import { PurchaseReceptionsService } from './purchase-receptions.service';
import { PurchaseReceptionsReportService } from './purchase-receptions-report.service';

@Module({
  imports: [PrismaModule, ProductImagesModule, PurchaseAiModule],
  controllers: [PurchaseReceptionsController],
  providers: [PurchaseReceptionsService, PurchaseReceptionsReportService],
  exports: [PurchaseReceptionsService],
})
export class PurchaseReceptionsModule {}
