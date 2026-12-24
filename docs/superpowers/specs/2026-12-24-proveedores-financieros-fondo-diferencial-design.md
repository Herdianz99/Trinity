# Diseño: Proveedores Financieros — Desglose en CxP y Consumo del Fondo Diferencial

**Fecha:** 2026-12-24  
**Sesión:** 214  
**Módulos:** `suppliers`, `payables`, `dashboard`, `reports`, `database`  
**Decisiones aprobadas:** Opción A + Opción A (desglose Comerciales vs. Financieras bajo el Total general en la tarjeta `Cuentas por Pagar`, y contador `Fondo dif. · Pagado fin. · Restante` en la tarjeta `Ganancia` y en `/reports/profit-margin`).

---

## 1. Objetivo

Permitir marcar proveedores como **`Financiero`** (`Supplier.isFinancial`) para:
1. Separar visualmente sus Cuentas por Pagar (**Comerciales** vs. **Financieras**) en el KPI **Cuentas por Pagar** del Dashboard (tanto saldo pendiente en tiempo real como monto pagado en el período) y permitir filtrarlas en `/payables` (`/payables?financial=true`).
2. Acumular automáticamente los pagos reales realizados en el período a proveedores financieros y mostrarlos **junto al Fondo diferencial** en la tarjeta **Ganancia** del Dashboard (y en `/reports/profit-margin`), indicando cuánto generó el fondo diferencial, cuánto se pagó de CxP financieras y cuál es el saldo restante del fondo en el período.

---

## 2. Base de Datos

Migración idempotente `packages/database/prisma/migrations/20261224174000_supplier_is_financial/migration.sql`, espejada en `deploy/fix-schema.sql`.

- En `model Supplier`:
  - `isFinancial Boolean @default(false)`
  - Índice `@@index([isFinancial])`
- SQL idempotente:
  - `ALTER TABLE "Supplier" ADD COLUMN IF NOT EXISTS "isFinancial" BOOLEAN NOT NULL DEFAULT false;`
  - `CREATE INDEX IF NOT EXISTS "Supplier_isFinancial_idx" ON "Supplier"("isFinancial");`

---

## 3. Reglas de Negocio y Motor Puro

### 3.1 Extensión de `apps/api/src/common/brecha-fund.ts` (+ pruebas en `brecha-fund.check.ts`)
- Extender `DifferentialFundSummary` (retrocompatible) con:
  - `financialPaidUsd?: number` — pagos reales a CxP de proveedores con `isFinancial = true` en el período (USD).
  - `financialPaidCount?: number` — cantidad de recibos/pagos aplicados a proveedores financieros en el período.
  - `remainingAfterFinancialUsd?: number` — `round2(netUsd - financialPaidUsd)` (saldo del fondo tras descontar los pagos financieros del período).
- Agregar helper puro `applyFinancialPaymentsToFund(fund: DifferentialFundSummary, financialPaidUsd: number, financialPaidCount?: number)` y pruebas unitarias en `brecha-fund.check.ts`.
- **No altera `profit.totalUsd` ni el margen de ganancia:** el consumo del fondo diferencial es informativo y de flujo/control de brecha; la utilidad operativa de ventas no se distorsiona.

### 3.2 Cálculo de pagos a proveedores financieros en el período
- Fuente: `PayablePayment` asociados a `Receipt` contabilizados (`receipt.type = 'PAYMENT'`, `receipt.status = 'POSTED'`) con `receipt.documentDate` dentro del rango `[caracasDateKey(fromYmd), caracasDateKey(toYmd)]`, cuyo proveedor tenga `payable.supplier.isFinancial = true` y **excluyendo cruces a cero sin pago real** (`methodId !== null`).
- Mismo criterio de fecha (`receipt.documentDate` con `caracasDateKey`) que ya usa `DashboardService.getPaymentsInPeriod()` para garantizar cuadre exacto entre la tarjeta `Cuentas por Pagar` (*Pagado en el período → Financieras*) y el contador *Pagado fin.* al lado de `Fondo diferencial`.
- **Nota para empresas sin `divisaDiscountPct > 0`:** si una empresa tiene pagos financieros o CxP financieras pero `divisaDiscountPct === 0`, el desglose de CxP en la tarjeta `Cuentas por Pagar` funciona independientemente; en la tarjeta `Ganancia`, el bloque de `Fondo diferencial` sigue apareciendo cuando `divisaDiscountPct > 0` (o también muestra el pago financiero si existe `differentialFund`).

### 3.3 Desglose en `DashboardService.getPayables()` y `getPaymentsInPeriod()`
- **`getPayables()`** (tiempo real, ignora período):
  - Conserva `totalPendingUsd`, `totalOverdueUsd`, `count`, `overdueCount` exactamente como hoy (Total general).
  - Agrega:
    - `commercialPendingUsd`, `commercialCount`
    - `financialPendingUsd`, `financialOverdueUsd`, `financialCount`, `financialOverdueCount`
    - `hasFinancialSuppliers: boolean` (`true` si existe al menos 1 proveedor activo con `isFinancial = true`, o si `financialCount > 0`)
- **`getPaymentsInPeriod(fromYmd, toYmd)`:**
  - Conserva `paidUsd`, `paidBs`, `paidCount` (Total general).
  - Agrega `financialPaidUsd`, `financialPaidBs`, `financialPaidCount` (pagos reales de recibos `POSTED` a proveedores financieros con `methodId !== null`).

---

## 4. API (`suppliers`, `payables`, `dashboard`, `reports`)

1. **`suppliers`:**
   - `CreateSupplierDto` (y `UpdateSupplierDto` vía `PartialType`): campo opcional `isFinancial?: boolean`.
   - `SuppliersController` / `SuppliersService.findAll()`: acepta filtro opcional `isFinancial?: 'true' | 'false'`.
2. **`payables`:**
   - `QueryPayablesDto` + `PayablesService.buildWhere()`: acepta `financial?: 'true' | 'false'` filtrando `supplier: { isFinancial: true | false }`.
   - `PayablesService.findAll()` y `findAllForReport()` incluyen `supplier.isFinancial`.
   - Propagado automáticamente a `/payables/report/pdf` y `/payables/report/xlsx`.
3. **`dashboard`:**
   - `DashboardService.getManagerDashboard()` inyecta `payments.financialPaidUsd` / `payments.financialPaidCount` en `profit.differentialFund` (vía `applyFinancialPaymentsToFund`) y expone el desglose financiero en `payables`.
4. **`reports` (`ReportsService.profitMargin` + `ReportsPdfService`):**
   - Calcula los mismos pagos financieros del período y aplica `applyFinancialPaymentsToFund()` sobre `differentialFund` para mantener paridad 1:1 con el Dashboard (tanto en web `/reports/profit-margin` como en PDF).

---

## 5. Interfaz Web (`apps/web`)

1. **Proveedores (`/catalog/suppliers`, `/catalog/suppliers/new`, `/catalog/suppliers/[id]`):**
   - Checkbox **"Proveedor financiero"** (con texto explicativo: *"Sus CxP se desglosan en el Dashboard y sus pagos se descuentan del Fondo diferencial"*) en creación y edición.
   - En el listado `/catalog/suppliers`: badge **`Financiero`** (tono cyan/violeta) y filtro **`Financieros`** (`Todos` / `Financieros` / `Comerciales`).
2. **Cuentas por Pagar (`/payables`):**
   - Lee `?financial=true|false` desde la URL al cargar.
   - Selector de tipo de proveedor (`Todos` / `Financieros` / `Comerciales`), propagado a listado, PDF y Excel; badge discreto `Financiero` junto al proveedor en la tabla.
3. **Dashboard Gerencial (`apps/web/src/app/(dashboard)/dashboard/gerencial-client.tsx`):**
   - **Tarjeta `Ganancia` → línea `Fondo diferencial`:**
     - Cuando hay proveedores financieros (`hasFinancialSuppliers` o `financialPaidUsd > 0`):
       - `Fondo dif.: $X · Pagado fin.: -$Y`
       - Segunda micro-línea (o inline compacto): `Restante fondo: $Z` (cyan/emerald si `>= 0`, rojo si `< 0`), con tooltip detallado (`Brecha generada · Desc. divisa · Fondo neto · Pagado CxP fin. · Restante`).
     - Si la empresa no usa proveedores financieros: se mantiene exactamente igual que hoy (`Fondo diferencial: $X`).
   - **Tarjeta `Cuentas por Pagar`:**
     - Mantiene el **Total general** arriba intacto (`$totalPendingUsd`, `count documentos`, vencidas).
     - Si `hasFinancialSuppliers` (o `financialCount > 0` o `financialPaidUsd > 0`), muestra franja limpia de desglose:
       - En saldo pendiente: `Comerciales: $A (n)` · `Financieras: $B (m)` (link clickeable a `/payables?financial=true`, indicando vencidas financieras si hay).
       - En *Pagado en el período*: si `financialPaidUsd > 0`, muestra `Incluye $Y en CxP financieras (k pago(s))`.
   - Actualizar `apps/web/src/lib/metrics-help.ts` con la explicación de `Fondo diferencial` + `Pagado CxP financieras` y `Cuentas por Pagar`.
4. **Reporte de Margen (`/reports/profit-margin`):**
   - En la barra resumen de **Fondo diferencial**, muestra también `Pagado CxP fin.` y `Restante` cuando aplique para cuadrar 1:1 con el Dashboard.

---

## 6. Verificación

1. Pruebas unitarias puras: `node apps/api/src/common/brecha-fund.check.ts` (ampliado con pruebas de `applyFinancialPaymentsToFund` y escenarios de saldo positivo/negativo/cero).
2. Migración local aplicada (`prisma migrate deploy` + `prisma generate` v5.22.0) y espejada en `deploy/fix-schema.sql`.
3. `tsc --noEmit` en `apps/api` y `apps/web` + `nest build` (0 errores).
4. Reinicio del API local para probar en vivo en `http://localhost:3000`.
