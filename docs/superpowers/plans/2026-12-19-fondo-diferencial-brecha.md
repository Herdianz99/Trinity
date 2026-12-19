# Fondo Diferencial (Acumulador de Brecha y Ajuste por Divisa) — Plan de Implementación

> **Spec:** `docs/superpowers/specs/2026-12-19-fondo-diferencial-brecha-design.md`

**Goal:** Agregar un **Fondo diferencial** opt-in por empresa (`CompanyConfig.divisaDiscountPct`, default `0`) que acumula la brecha de ventas (neto de devoluciones), descuenta de ese fondo los descuentos por pago en divisa hasta el `%` configurado (proporcional al pago en divisa, incluso en artículos sin brecha) devolviéndolos a la **Ganancia**, y deja cualquier exceso (ej. cashback) o descuento en Bs rebajando la Ganancia.

**Architecture:** Snapshot `InvoiceItem.bregaPct` en facturación + motor puro `apps/api/src/common/brecha-fund.ts` con pruebas unitarias `brecha-fund.check.ts`, consumido tanto por `DashboardService.getProfit()` como por `ReportsService.profitMargin()` (y PDF) con consulta optimizada de `Payment` solo para facturas con descuento.

**Tech Stack:** Prisma 5 + PostgreSQL, NestJS (TypeScript), Next.js 14 App Router + Tailwind CSS.

---

### Task 1: Base de datos (Schema, Migración idempotente y `fix-schema.sql`)
- [ ] Agregar `divisaDiscountPct Float @default(0)` en `CompanyConfig` y `bregaPct Float?` en `InvoiceItem` en `packages/database/prisma/schema.prisma`.
- [ ] Crear migración idempotente `packages/database/prisma/migrations/20261219180000_differential_fund_divisa_discount/migration.sql`.
- [ ] Espejar ambas sentencias `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` en `deploy/fix-schema.sql`.
- [ ] Ejecutar `npx prisma@5.22.0 validate` y `npx prisma@5.22.0 generate` en `packages/database`.

### Task 2: Motor puro `brecha-fund.ts` y pruebas unitarias `brecha-fund.check.ts`
- [ ] Crear `apps/api/src/common/brecha-fund.ts` con:
  - `computeInvoiceDivisaShare`
  - `computeLineBrechaUsd`
  - `computeLineDivisaDiscountAbsorbedUsd`
  - `computePeriodDifferentialFund` (o helper de acumulación ventas + devoluciones con cuadre exacto)
- [ ] Crear `apps/api/src/common/brecha-fund.check.ts` cubriendo todos los casos del spec (Bs sin desc., divisa 10%, divisa 13% con 3% cashback, Bs 10%, mixto 60/40, vuelto en billete mayor, artículo sin brecha, descuento < tope, devolución parcial y total, feature apagada `0%`).
- [ ] Correr `node apps/api/src/common/brecha-fund.check.ts` y verificar 100% PASS.

### Task 3: Backend (`company-config`, `invoices`, `dashboard`, `reports`, `reports-pdf`)
- [ ] `apps/api/src/modules/company-config/dto/update-company-config.dto.ts`: agregar `divisaDiscountPct` (`@IsOptional() @IsNumber() @Min(0) @Max(90)`).
- [ ] `apps/api/src/modules/invoices/invoices.service.ts`: guardar `bregaPct` en `InvoiceItem` dentro de `create()` y `updateItems()`.
- [ ] `apps/api/src/modules/dashboard/dashboard.service.ts`: actualizar `getProfit()` con el motor `brecha-fund.ts`, cargando `payments` solo para facturas con descuento y fallback de `Product` solo para `bregaPct === null`; exponer `profit.differentialFund` (`null` si `divisaDiscountPct <= 0`).
- [ ] `apps/api/src/modules/reports/reports.service.ts`: actualizar `profitMargin()` con el mismo motor para garantizar cuadre exacto al centavo con el Dashboard, exponiendo `differentialFund` (`null` si `divisaDiscountPct <= 0`).
- [ ] `apps/api/src/modules/reports/reports-pdf.service.ts`: incluir línea de `Fondo Diferencial` en el encabezado del PDF de Margen de Ganancia cuando `data.differentialFund` esté presente.

### Task 4: Frontend (`/config`, `/dashboard`, `/reports/profit-margin`, `metrics-help.ts`)
- [ ] `apps/web/src/app/(dashboard)/config/page.tsx`: agregar campo `Descuento por pago en divisa (%)` junto a `Brecha global (%)`.
- [ ] `apps/web/src/app/(dashboard)/dashboard/gerencial-client.tsx`: mostrar línea `Fondo diferencial: $X` debajo de `Otros ingresos` en la tarjeta `Ganancia` (solo cuando `data.profit.differentialFund` no es `null`), con tooltip de desglose (`Generado` y `Desc. divisa`).
- [ ] `apps/web/src/app/(dashboard)/reports/profit-margin/page.tsx`: mostrar resumen de `Fondo diferencial` cuando esté activo.
- [ ] `apps/web/src/lib/metrics-help.ts`: actualizar ayuda de `dashGanancia` y `PROFIT_MARGIN_HELP`.

### Task 5: Verificación completa y documentación
- [ ] Correr `node apps/api/src/common/brecha-fund.check.ts`.
- [ ] Correr `tsc --noEmit` en `apps/api` y `apps/web`, y `nest build` en `apps/api`.
- [ ] Actualizar `PROGRESS.md` y `PROJECT.md` (Sesión 210).
- [ ] Verificar `git status` (pre-deploy checklist), commitear y pushear a GitHub.
