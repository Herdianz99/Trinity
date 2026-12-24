import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ClientPortalGuard } from './common/guards/client-portal.guard';
import { TotemGuard } from './common/guards/totem.guard';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';
import { PrismaModule } from './prisma/prisma.module';
import { MailModule } from './modules/mail/mail.module';
import { AuthModule } from './modules/auth/auth.module';
import { UsersModule } from './modules/users/users.module';
import { CompanyConfigModule } from './modules/company-config/company-config.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { BrandsModule } from './modules/brands/brands.module';
import { DepartmentsModule } from './modules/departments/departments.module';
import { PositionsModule } from './modules/positions/positions.module';
import { SuppliersModule } from './modules/suppliers/suppliers.module';
import { ProductsModule } from './modules/products/products.module';
import { WarehousesModule } from './modules/warehouses/warehouses.module';
import { StockModule } from './modules/stock/stock.module';
import { TransfersModule } from './modules/transfers/transfers.module';
import { InventoryCountsModule } from './modules/inventory-counts/inventory-counts.module';
import { InventoryAdjustmentsModule } from './modules/inventory-adjustments/inventory-adjustments.module';
import { InventoryReplacementsModule } from './modules/inventory-replacements/inventory-replacements.module';
import { LabelsModule } from './modules/labels/labels.module';
import { LostSalesModule } from './modules/lost-sales/lost-sales.module';
import { StockMovementsModule } from './modules/stock-movements/stock-movements.module';
import { PurchaseOrdersModule } from './modules/purchase-orders/purchase-orders.module';
import { PurchaseRequestsModule } from './modules/purchase-requests/purchase-requests.module';
import { PriceLogModule } from './modules/price-log/price-log.module';
import { WhatsappCampaignModule } from './modules/whatsapp-campaign/whatsapp-campaign.module';
import { ExchangeRateModule } from './modules/exchange-rate/exchange-rate.module';
import { CustomersModule } from './modules/customers/customers.module';
import { CashRegistersModule } from './modules/cash-registers/cash-registers.module';
import { InvoicesModule } from './modules/invoices/invoices.module';
import { PrintAreasModule } from './modules/print-areas/print-areas.module';
import { ImportModule } from './modules/import/import.module';
import { PrintJobsModule } from './modules/print-jobs/print-jobs.module';
import { QuotationsModule } from './modules/quotations/quotations.module';
import { ReceivablesModule } from './modules/receivables/receivables.module';
import { PayablesModule } from './modules/payables/payables.module';
import { FiscalModule } from './modules/fiscal/fiscal.module';
import { RedisModule } from './redis/redis.module';
import { RolePermissionsModule } from './modules/role-permissions/role-permissions.module';
import { SellersModule } from './modules/sellers/sellers.module';
import { PaymentMethodsModule } from './modules/payment-methods/payment-methods.module';
import { ReceiptsModule } from './modules/receipts/receipts.module';
import { CreditDebitNotesModule } from './modules/credit-debit-notes/credit-debit-notes.module';
import { ExpensesModule } from './modules/expenses/expenses.module';
import { PaymentSchedulesModule } from './modules/payment-schedules/payment-schedules.module';
import { DynamicKeysModule } from './modules/dynamic-keys/dynamic-keys.module';
import { CashMovementsModule } from './modules/cash-movements/cash-movements.module';
import { InventoryAnalysisModule } from './modules/inventory-analysis/inventory-analysis.module';
import { IvaRetentionModule } from './modules/iva-retention/iva-retention.module';
import { PurchaseBookModule } from './modules/purchase-book/purchase-book.module';
import { SalesBookModule } from './modules/sales-book/sales-book.module';
import { ZReportsModule } from './modules/z-reports/z-reports.module';
import { RetentionVouchersModule } from './modules/retention-vouchers/retention-vouchers.module';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { ReportsModule } from './modules/reports/reports.module';
import { HealthModule } from './modules/health/health.module';
import { SeriesModule } from './modules/series/series.module';
import { CustomerAdvancesModule } from './modules/customer-advances/customer-advances.module';
import { SupplierAdvancesModule } from './modules/supplier-advances/supplier-advances.module';
import { IslrRetentionTypesModule } from './modules/islr-retention-types/islr-retention-types.module';
import { IslrRetentionVouchersModule } from './modules/islr-retention-vouchers/islr-retention-vouchers.module';
import { CustomerIvaRetentionsModule } from './modules/customer-iva-retentions/customer-iva-retentions.module';
import { ProductImagesModule } from './modules/product-images/product-images.module';
import { StoreExportModule } from './modules/store-export/store-export.module';
import { StoreCustomizationModule } from './modules/store-customization/store-customization.module';
import { PublicModule } from './modules/public/public.module';
import { OnlineOrdersModule } from './modules/online-orders/online-orders.module';
import { DispatchModule } from './modules/dispatch/dispatch.module';
import { PayrollModule } from './modules/payroll/payroll.module';
import { PurchaseAiModule } from './modules/purchase-ai/purchase-ai.module';
import { IntegrationModule } from './modules/integration/integration.module';
import { IncidentsModule } from './modules/incidents/incidents.module';
import { DisciplinaryModule } from './modules/disciplinary/disciplinary.module';
import { DivisasModule } from './modules/divisas/divisas.module';
import { BancosModule } from './modules/bancos/bancos.module';
import { Audit5SModule } from './modules/audit-5s/audit-5s.module';
import { DamageReportsModule } from './modules/damage-reports/damage-reports.module';
import { GoodsReceiptsModule } from './modules/goods-receipts/goods-receipts.module';
import { ExhibitionModule } from './modules/exhibition/exhibition.module';
import { MeModule } from './modules/me/me.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { PushModule } from './modules/push/push.module';
import { PortalModule } from './modules/portal/portal.module';
import { ClientOrdersModule } from './modules/client-orders/client-orders.module';
import { SearchSynonymsModule } from './modules/search-synonyms/search-synonyms.module';
import { ChatbotModule } from './modules/chatbot/chatbot.module';
import { TotemModule } from './modules/totem/totem.module';
import { FleetModule } from './modules/fleet/fleet.module';
import { CombosModule } from './modules/combos/combos.module';
import { PurchaseReceptionsModule } from './modules/purchase-receptions/purchase-receptions.module';
import { HrInboxModule } from './modules/hr-inbox/hr-inbox.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ScheduleModule.forRoot(),
    RedisModule,
    PrismaModule,
    MailModule,
    HealthModule,
    AuthModule,
    UsersModule,
    CompanyConfigModule,
    CategoriesModule,
    BrandsModule,
    DepartmentsModule,
    PositionsModule,
    SuppliersModule,
    ProductsModule,
    WarehousesModule,
    StockModule,
    TransfersModule,
    InventoryCountsModule,
    InventoryAdjustmentsModule,
    InventoryReplacementsModule,
    LabelsModule,
    LostSalesModule,
    StockMovementsModule,
    PurchaseOrdersModule,
    PurchaseRequestsModule,
    PriceLogModule,
    WhatsappCampaignModule,
    ExchangeRateModule,
    CustomersModule,
    CashRegistersModule,
    InvoicesModule,
    PrintAreasModule,
    ImportModule,
    PrintJobsModule,
    QuotationsModule,
    ReceivablesModule,
    PayablesModule,
    FiscalModule,
    RolePermissionsModule,
    SellersModule,
    PaymentMethodsModule,
    ReceiptsModule,
    CreditDebitNotesModule,
    ExpensesModule,
    PaymentSchedulesModule,
    DynamicKeysModule,
    CashMovementsModule,
    InventoryAnalysisModule,
    IvaRetentionModule,
    PurchaseBookModule,
    SalesBookModule,
    ZReportsModule,
    RetentionVouchersModule,
    DashboardModule,
    ReportsModule,
    SeriesModule,
    CustomerAdvancesModule,
    SupplierAdvancesModule,
    IslrRetentionTypesModule,
    IslrRetentionVouchersModule,
    CustomerIvaRetentionsModule,
    ProductImagesModule,
    StoreExportModule,
    StoreCustomizationModule,
    PublicModule,
    OnlineOrdersModule,
    DispatchModule,
    PayrollModule,
    DisciplinaryModule,
    PurchaseAiModule,
    IntegrationModule,
    IncidentsModule,
    DivisasModule,
    BancosModule,
    Audit5SModule,
    DamageReportsModule,
    GoodsReceiptsModule,
    ExhibitionModule,
    MeModule,
    NotificationsModule,
    PushModule,
    PortalModule,
    ClientOrdersModule,
    SearchSynonymsModule,
    ChatbotModule,
    TotemModule,
    FleetModule,
    CombosModule,
    PurchaseReceptionsModule,
    HrInboxModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ClientPortalGuard },
    { provide: APP_GUARD, useClass: TotemGuard },
  ],
})
export class AppModule {}
