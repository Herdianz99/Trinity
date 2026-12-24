# Proveedores Financieros — Desglose CxP y Consumo de Fondo Diferencial — Plan de Implementación

> **For agentic workers:** Ejecutar tarea por tarea verificando migración Prisma idempotente, `brecha-fund.check.ts`, `tsc --noEmit` en API y Web, `nest build` y reinicio limpio del API local.

**Goal:** Agregar `Supplier.isFinancial`, desglosar CxP Comerciales vs. Financieras en el Dashboard y `/payables`, y acumular los pagos reales a CxP financieras junto al `Fondo diferencial` (Generado · Pagado fin. · Restante) en el Dashboard y `/reports/profit-margin`.

**Architecture:** Campo `Supplier.isFinancial` indexado; helper puro `applyFinancialPaymentsToFund()` en `common/brecha-fund.ts`; desglose en `DashboardService.getPayables()` y `getPaymentsInPeriod()` excluyendo cruces sin método (`methodId !== null`); paridad 1:1 con `ReportsService.profitMargin()` y `ReportsPdfService`.

**Tech Stack:** Prisma 5.22 + PostgreSQL, NestJS, Next.js 14 App Router + Tailwind + Lucide.

---

### Task 1: Schema Prisma, migración idempotente y espejo `deploy/fix-schema.sql`
- [ ] Agregar `isFinancial Boolean @default(false)` e índice `@@index([isFinancial])` en `Supplier` (`packages/database/prisma/schema.prisma`).
- [ ] Crear migración idempotente `packages/database/prisma/migrations/20261224174000_supplier_is_financial/migration.sql` y espejar en `deploy/fix-schema.sql`.
- [ ] Aplicar migración local (`prisma migrate deploy`) y regenerar cliente (`prisma generate`).

### Task 2: Motor puro `brecha-fund.ts` + pruebas `brecha-fund.check.ts`
- [ ] Extender `DifferentialFundSummary` con `financialPaidUsd`, `financialPaidCount`, `remainingAfterFinancialUsd` y agregar `applyFinancialPaymentsToFund()`.
- [ ] Agregar pruebas en `apps/api/src/common/brecha-fund.check.ts` y correr `node apps/api/src/common/brecha-fund.check.ts`.

### Task 3: API (`suppliers`, `payables`, `dashboard`, `reports`, `reports-pdf`)
- [ ] `suppliers`: aceptar `isFinancial` en `CreateSupplierDto` y filtro `isFinancial` en `SuppliersController`/`SuppliersService.findAll()`.
- [ ] `payables`: aceptar `financial` en `QueryPayablesDto` y `PayablesService.buildWhere()`, incluir `supplier.isFinancial` en `findAll()` y `findAllForReport()`.
- [ ] `dashboard`: desglosar `getPayables()` (comerciales vs. financieras + `hasFinancialSuppliers`) y `getPaymentsInPeriod()` (pagos reales a proveedores financieros con `methodId !== null`), e inyectar `applyFinancialPaymentsToFund()` en `profit.differentialFund`.
- [ ] `reports` / `reports-pdf`: calcular los mismos pagos financieros del período en `profitMargin()` y mostrar `Pagado CxP fin.` y `Restante` en el PDF cuando aplique.

### Task 4: Web — Proveedores (`/catalog/suppliers*`) y Cuentas por Pagar (`/payables`)
- [ ] Checkbox `Proveedor financiero` en creación y edición de proveedores + badge y filtro en listado `/catalog/suppliers`.
- [ ] Leer `?financial=true|false` en `/payables`, agregar selector de filtro `Todos / Financieros / Comerciales` (propagado a PDF y Excel) y badge `Financiero` en la tabla.

### Task 5: Web — Dashboard (`gerencial-client.tsx`), `/reports/profit-margin` y `metrics-help.ts`
- [ ] En tarjeta `Ganancia`: mostrar `Fondo dif. · Pagado fin. · Restante` cuando haya proveedores financieros o pagos financieros, con tooltip completo.
- [ ] En tarjeta `Cuentas por Pagar`: conservar Total general arriba y agregar desglose Comerciales vs. Financieras (link a `/payables?financial=true`) y subtítulo de pagos financieros del período.
- [ ] Actualizar `/reports/profit-margin/page.tsx` y `apps/web/src/lib/metrics-help.ts`.

### Task 6: Verificación, reinicio API local, docs y push
- [ ] Correr `brecha-fund.check.ts`, `tsc --noEmit` en API y Web, `nest build` (limpiando tsbuildinfo si aplica) y reiniciar API local `:4000`.
- [ ] Actualizar `PROGRESS.md` y `PROJECT.md`, hacer commit (`Session 214`) y `git push origin main`.
