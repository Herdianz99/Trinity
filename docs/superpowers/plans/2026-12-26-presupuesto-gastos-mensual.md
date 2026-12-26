# Presupuesto Mensual de Gastos — Plan de Implementación

**Goal:** Implementar control de presupuesto mensual de gastos basado en Ventas netas y Ganancia del mes anterior (Caracas), con reserva de crecimiento configurable, porcentajes por categoría + bolsa Otros/Sin asignar, exclusiones (`Autoconsumo Grupo` por defecto), snapshot mensual fijable, alertas de doble techo y avisos preventivos en `/expenses/budget`, `/expenses`, `/expenses/categories`, `/config` y `/dashboard`.

**Architecture:** Motor de cálculo puro (`expense-budget.rules.ts`) probado con unit tests (`expense-budget.rules.check.ts`), reutilizando el mismo cálculo de ventas netas y ganancia que `DashboardService`. Persistencia opt-in en `CompanyConfig`, `ExpenseCategory`, `ExpenseMonthlyBudget` y `ExpenseMonthlyBudgetItem` mediante migración Prisma idempotente espejada en `deploy/fix-schema.sql`. UI dark-slate coherente con Trinity ERP usando `createPortal` para modales y `Promise.all` en cargas paralelas.

**Tech Stack:** NestJS + Prisma 5.22 + PostgreSQL + PDFKit + ExcelJS + Next.js 14 App Router + Tailwind CSS.

---

## Tareas

### Task 1: Schema Prisma + Migración idempotente + `deploy/fix-schema.sql`
- Actualizar `packages/database/prisma/schema.prisma`:
  - `CompanyConfig`: `expenseBudgetEnabled Boolean @default(false)`, `expenseBudgetGrowthPct Float @default(8)`.
  - `ExpenseCategory`: `excludeFromBudget Boolean @default(false)`, `defaultBudgetPct Float @default(0)`, relación `budgetItems ExpenseMonthlyBudgetItem[]`.
  - `User`: relación `lockedExpenseBudgets ExpenseMonthlyBudget[] @relation("ExpenseBudgetLockedBy")`.
  - Modelos nuevos: `ExpenseMonthlyBudget` y `ExpenseMonthlyBudgetItem`.
- Crear migración idempotente `packages/database/prisma/migrations/20261226163000_expense_monthly_budget/migration.sql` (con `IF NOT EXISTS` y backfill de `excludeFromBudget = true` para `Autoconsumo Grupo`).
- Espejar en `deploy/fix-schema.sql`.
- Ejecutar `npx prisma@5.22.0 generate --schema=packages/database/prisma/schema.prisma`.

### Task 2: Motor puro y pruebas unitarias (`expense-budget.rules.ts` + `.check.ts`)
- Crear `apps/api/src/modules/expenses/expense-budget.rules.ts`:
  - `previousYearMonth(yearMonth)`, `yearMonthBounds(yearMonth)` (Caracas), `validateBudgetAllocations(...)`.
  - `computeMonthlyExpenseBudget(...)` (fórmula crecimiento, presupuesto, techo ganancia, categorías asignadas, bolsa Otros/Sin asignar sin residuo de centavos, categorías excluidas, niveles `OK`/`NEAR_BUDGET`/`OVER_BUDGET`/`OVER_PROFIT`, remanente de crecimiento).
  - `simulateExpenseImpact(...)` (simulación preventiva para el modal Nuevo/Editar Gasto).
- Crear `apps/api/src/modules/expenses/expense-budget.rules.check.ts` y correrlo con `npx ts-node`.

### Task 3: Backend — `ExpenseBudgetService`, reportes PDF/Excel, `CompanyConfig`, `ExpensesController`, `DashboardService`
- Exponer en `DashboardService` (o helper compartido) métodos públicos `getPeriodNetSalesUsd(dateRange)` y `getPeriodProfitUsd(dateRange)` reutilizando exactamente `getNetInvoiceRows` y `getProfit` para garantizar cuadre 1:1 al centavo.
- Actualizar `CompanyConfig` DTO y service (`expenseBudgetEnabled`, `expenseBudgetGrowthPct`).
- Actualizar `CreateExpenseCategoryDto` / `ExpensesService` (`excludeFromBudget`, `defaultBudgetPct`, validación suma `<= 100%`).
- Crear `apps/api/src/modules/expenses/dto/expense-budget.dto.ts`.
- Crear `apps/api/src/modules/expenses/expense-budget.service.ts` (`getMonthBudget`, `updateTemplate`, `lockMonth`, `unlockMonth`, `getDashboardBudgetSummary`).
- Crear `apps/api/src/modules/expenses/expense-budget-report.service.ts` (PDFKit + ExcelJS).
- Conectar endpoints en `ExpensesController` y `ExpensesModule` (importando `forwardRef(() => DashboardModule)` o compartiendo `DashboardModule`), e inyectar `expenses.budget` en `DashboardService.getGerencial()`.

### Task 4: Frontend — `/expenses/budget`, `/expenses`, `/expenses/categories`, `/config`, `/dashboard`, `sidebar.tsx`, `metrics-help.ts`
- Agregar entrada `Presupuesto` en `apps/web/src/components/sidebar.tsx` bajo `GASTOS`.
- Crear `apps/web/src/app/(dashboard)/expenses/budget/page.tsx` + modales (`_components/budget-template-modal.tsx`, `_components/lock-month-modal.tsx`) con `document.title = 'Presupuesto de Gastos | Trinity ERP'`, barra de doble techo, banners Alerta 1 y Alerta 2, tabla expandible de categorías + Otros/Sin asignar + excluidos, PDF y Excel.
- Actualizar `apps/web/src/app/(dashboard)/expenses/page.tsx`: franja compacta del presupuesto del mes + aviso preventivo en vivo dentro del modal de Nuevo/Editar gasto.
- Actualizar `apps/web/src/app/(dashboard)/expenses/categories/page.tsx`: columna y controles de `Excluir de presupuesto` y `% plantilla`.
- Actualizar `apps/web/src/app/(dashboard)/config/page.tsx`: bloque opt-in `Presupuesto mensual de gastos` + `% crecimiento`.
- Actualizar `apps/web/src/app/(dashboard)/dashboard/gerencial-client.tsx` y `apps/web/src/lib/metrics-help.ts`: línea de presupuesto y badge de alertas en tarjeta `Gastos`.

### Task 5: Verificación completa y documentación
- Ejecutar pruebas `expense-budget.rules.check.ts`, `tsc --noEmit` en `apps/api` y `apps/web`, y `nest build`.
- Actualizar `PROGRESS.md` y `PROJECT.md` (incluyendo también las intervenciones previas de la Sesión 215 en `grande`).
