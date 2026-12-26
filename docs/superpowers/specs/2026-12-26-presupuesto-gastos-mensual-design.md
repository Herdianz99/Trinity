# Presupuesto Mensual de Gastos (basado en mes anterior + alertas de doble techo)

- **Fecha:** 2026-12-26 (Sesión 215)
- **Alcance:** Opt-in por empresa (`CompanyConfig.expenseBudgetEnabled`), integrado al módulo de Gastos (`/expenses/budget`, `/expenses`, `/expenses/categories`), `/config` y `/dashboard`.

---

## 1. Objetivo de negocio

Controlar el gasto mensual de la empresa partiendo de los resultados reales del **mes anterior** (zona horaria Caracas):

1. Reservar un porcentaje configurable de las **Ventas netas del mes anterior** para **crecimiento** (por defecto `8%`).
2. Destinar el resto de la **Ganancia del mes anterior** como **presupuesto disponible para gastos** del mes en curso.
3. Distribuir ese presupuesto por **porcentaje en categorías específicas** (ej. Nómina `35%`, suma `≤ 100%`), dejando el `%` restante en la bolsa **`Otros / Sin asignar`**.
4. Permitir **excluir categorías** del presupuesto (con `Autoconsumo Grupo` excluido por defecto y cualquier categoría extraordinaria/inversión excluible a demanda).
5. Disparar **alertas visuales** (sin bloquear el registro de gastos):
   - **Alerta de categoría:** categoría asignada (o bolsa *Otros*) excede `100%` de su tope.
   - **Alerta 1 (`OVER_BUDGET`):** gastos computables del mes superan el **presupuesto asignado** (`Ganancia mes ant. − Crecimiento`).
   - **Alerta 2 (`OVER_PROFIT`):** gastos computables del mes superan la **ganancia total del mes anterior**.

### Ejemplo de referencia verificado (La Grande — Noviembre → Diciembre 2026)
- Ventas (neto) noviembre: `\$659.116,37`
- Reserva de crecimiento (`8%`): `\$52.729,31`
- Ganancia operativa noviembre: `\$129.364,41` → **Techo Alerta 2**
- Presupuesto de gastos diciembre: `\$129.364,41 − \$52.729,31 = \$76.635,10` → **Techo Alerta 1**

---

## 2. Reglas de cálculo (motor puro `expense-budget.rules.ts`)

Todo cálculo financiero y evaluación de alertas vive en `apps/api/src/modules/expenses/expense-budget.rules.ts` (funciones puras con pruebas en `expense-budget.rules.check.ts`).

### 2.1 Ventanas temporales (Caracas)
- Para `yearMonth` (`YYYY-MM`, ej. `2026-12`):
  - Mes actual: `[caracasDayStart('2026-12-01'), caracasDayEnd('2026-12-31')]`.
  - Mes anterior (`prevYearMonth`, ej. `2026-11`): `[caracasDayStart('2026-11-01'), caracasDayEnd('2026-11-30')]`.
- `prevNetSalesUsd`: reutiliza exactamente `DashboardService.getPeriodNetSalesUsd(prevRange)` (misma lógica de `getNetInvoiceRows`: facturas `PAID`/`PARTIAL_RETURN`/`RETURNED` menos sus `NCV POSTED`).
- `prevProfitUsd`: reutiliza exactamente `DashboardService.getPeriodProfitUsd(prevRange)` (misma lógica de `getProfit`: ganancia operativa neta de devoluciones, excluyendo grupo, con ajuste de Fondo diferencial si está activo).

### 2.2 Cálculo de techos
- `growthReserveUsd = round2(Math.max(0, prevNetSalesUsd) * (growthPct / 100))`
- `calculatedBudgetUsd = round2(Math.max(0, prevProfitUsd - growthReserveUsd))`
- `budgetUsd = manualBudgetUsd !== null && manualBudgetUsd !== undefined ? round2(Math.max(0, manualBudgetUsd)) : calculatedBudgetUsd`
- `profitCeilingUsd = round2(Math.max(0, prevProfitUsd))`
- `insufficientProfit = prevProfitUsd <= growthReserveUsd` (flag informativo para UI si la ganancia anterior no cubrió el crecimiento).

### 2.3 Categorías, asignaciones y bolsa "Otros / Sin asignar"
- Regla de validación: `0 <= growthPct <= 100`, cada `pct >= 0`, y `sum(pct de categorías no excluidas) <= 100.0001`.
- Categoría con `excludeFromBudget = true`:
  - Sus gastos del mes NO entran en `spentUsd`.
  - Se acumulan en `excludedSpentUsd` y se devuelven en `excludedCategories` para visibilidad.
- Categoría no excluida con `pct > 0`:
  - `allocatedUsd = round2(budgetUsd * (pct / 100))`
  - `remainingUsd = round2(allocatedUsd - spentUsd)`
  - `usedPct = allocatedUsd > 0 ? round2((spentUsd / allocatedUsd) * 100) : (spentUsd > 0 ? 100 : 0)`
  - `status`: `'EXCEEDED'` si `spentUsd > allocatedUsd + 0.005`; `'WARNING'` si `usedPct >= 80`; `'OK'` en otro caso.
- Bolsa **`Otros / Sin asignar`**:
  - `unassignedPct = round2(Math.max(0, 100 - sumAssignedPct))`
  - `unassignedBudgetUsd = round2(Math.max(0, budgetUsd - sumAllocatedUsd))` (cierra al centavo sin residuos de redondeo).
  - `unassignedSpentUsd` = suma de gastos del mes de todas las categorías no excluidas con `pct === 0` (con `breakdown[]` por categoría).
  - Mismas reglas de `remainingUsd`, `usedPct` y `status`.

### 2.4 Niveles de alerta global
Sobre `spentUsd = sum(gastos no excluidos del mes)`:
- `OVER_PROFIT` (Alerta 2 — rojo crítico): `spentUsd > profitCeilingUsd + 0.005` (solo si `profitCeilingUsd > 0` o si `spentUsd > 0 && budgetUsd === 0 && profitCeilingUsd === 0` → `OVER_BUDGET` si no hubo ganancia previa registrada; específicamente: `OVER_PROFIT` cuando `profitCeilingUsd > 0 && spentUsd > profitCeilingUsd + 0.005`).
- `OVER_BUDGET` (Alerta 1 — naranja/rojo): no es `OVER_PROFIT` y `spentUsd > budgetUsd + 0.005`.
  - `overBudgetUsd = round2(Math.max(0, spentUsd - budgetUsd))`
  - `growthRemainingUsd = round2(Math.max(0, profitCeilingUsd - spentUsd))` (cuánto queda aún de la reserva de crecimiento antes de tocar Alerta 2).
- `NEAR_BUDGET` (advertencia ámbar): `budgetUsd > 0 && (spentUsd / budgetUsd) * 100 >= 80`.
- `OK` (verde): `< 80%`.

### 2.5 Simulación preventiva en tiempo real (modal Nuevo / Editar Gasto)
Dado un gasto candidato `(categoryId, amountUsd, previousAmountUsdEnMismoMes)`:
- Calcula el impacto proyectado en la categoría (o en *Otros*) y en el total del mes (`projectedSpentUsd = spentUsd - prevAmount + amountUsd`).
- Devuelve advertencias claras (`categoryExceeded`, `overBudget`, `overProfit`) sin bloquear nunca el guardado.

---

## 3. Modelo de datos (migración idempotente + `deploy/fix-schema.sql`)

Migración `20261226163000_expense_monthly_budget`:
- En `CompanyConfig`:
  - `expenseBudgetEnabled BOOLEAN NOT NULL DEFAULT false`
  - `expenseBudgetGrowthPct DOUBLE PRECISION NOT NULL DEFAULT 8`
- En `ExpenseCategory`:
  - `excludeFromBudget BOOLEAN NOT NULL DEFAULT false`
  - `defaultBudgetPct DOUBLE PRECISION NOT NULL DEFAULT 0`
  - Backfill idempotente en la migración: marcar `excludeFromBudget = true` en categorías cuyo nombre normalizado sea `'autoconsumo grupo'` (cuando `excludeFromBudget = false` y `defaultBudgetPct = 0`).
- Nuevas tablas:
  - `ExpenseMonthlyBudget`:
    - `id String @id @default(cuid())`
    - `yearMonth String @unique` (`'YYYY-MM'`, ej. `'2026-12'`)
    - `prevYearMonth String` (`'2026-11'`)
    - `prevNetSalesUsd Float`
    - `prevProfitUsd Float`
    - `growthPct Float`
    - `growthReserveUsd Float`
    - `calculatedBudgetUsd Float`
    - `manualBudgetUsd Float?`
    - `notes String?`
    - `lockedById String?` (FK `User`)
    - `lockedAt DateTime @default(now())`
    - `updatedAt DateTime @updatedAt`
    - `items ExpenseMonthlyBudgetItem[]`
  - `ExpenseMonthlyBudgetItem`:
    - `id String @id @default(cuid())`
    - `budgetId String` (FK `ExpenseMonthlyBudget` `onDelete: Cascade`)
    - `categoryId String` (FK `ExpenseCategory` `onDelete: Cascade`)
    - `pct Float @default(0)`
    - `excludeFromBudget Boolean @default(false)`
    - `@@unique([budgetId, categoryId])`

---

## 4. API REST (`expenses` + `company-config` + `dashboard`)

### 4.1 Endpoints de Presupuesto (en `ExpensesController` / `ExpenseBudgetService`, bajo `@RequireModule('expenses')`)
- `GET /expenses/budget?month=YYYY-MM` (default mes actual Caracas):
  - Devuelve configuración (`enabled`, `defaultGrowthPct`), estado del mes (`isLocked`, `lockedAt`, `lockedByName`, `notes`), cálculo completo (base mes anterior, crecimiento, presupuesto, techo ganancia, gastado computable, excluidos, alertas, desglose por categoría, bolsa `unassigned`, y resumen `categoriesTemplate`).
- `PUT /expenses/budget/template` (`@Roles(UserRole.ADMIN)`):
  - Actualiza `CompanyConfig.expenseBudgetEnabled`, `expenseBudgetGrowthPct` y los `defaultBudgetPct` / `excludeFromBudget` de categorías en una sola `$transaction` (validando suma `<= 100%`).
- `PUT /expenses/budget/:yearMonth/lock` (`@Roles(UserRole.ADMIN)`):
  - Fija/ajusta el mes `YYYY-MM`: crea o actualiza `ExpenseMonthlyBudget` + sus `ExpenseMonthlyBudgetItem` en `$transaction` (permite refrescar base del mes anterior o conservar snapshot, cambiar `growthPct`, `manualBudgetUsd` opcional, `notes` y los `%`/exclusiones de ese mes).
- `DELETE /expenses/budget/:yearMonth/lock` (`@Roles(UserRole.ADMIN)`):
  - Desbloquea el mes (elimina el snapshot `ExpenseMonthlyBudget`), volviendo a cálculo automático en vivo con la plantilla global.
- `GET /expenses/budget/pdf?month=YYYY-MM` y `GET /expenses/budget/xlsx?month=YYYY-MM`:
  - Exportación PDF ejecutivo (carta vertical) y Excel (2 hojas: `Resumen Presupuesto` y `Por Categoría`) del mes consultado.

### 4.2 Extensiones a endpoints existentes
- `PATCH /company-config`: acepta `expenseBudgetEnabled` y `expenseBudgetGrowthPct` (`0..100`).
- `POST/PATCH /expense-categories`: acepta `excludeFromBudget` y `defaultBudgetPct` (`0..100`, validando suma global `<= 100%` en categorías activas no excluidas).
- `GET /dashboard/gerencial`: cuando `expenseBudgetEnabled = true`, adjunta `expenses.budget` para el mes del `to` seleccionado (con `yearMonth`, `budgetUsd`, `profitCeilingUsd`, `spentUsd`, `usedPct`, `alertLevel`, `overBudgetUsd`, `exceededCategoriesCount`) sin costo extra cuando está apagado (`null`).

---

## 5. Interfaz Web

1. **Navegación (`sidebar.tsx`, `middleware.ts`):**
   - Bajo `GASTOS`: `Gastos` (`/expenses`), **`Presupuesto`** (`/expenses/budget`, visible cuando `expenseBudgetEnabled` o para `ADMIN` para poder activarlo), `Categorías` (`/expenses/categories`).
   - `/expenses/budget` protegido bajo el permiso existente `'expenses'`.
2. **Nueva página `/expenses/budget` (`document.title = 'Presupuesto de Gastos | Trinity ERP'`):**
   - Si `expenseBudgetEnabled === false`: pantalla limpia de bienvenida/activación (para `ADMIN`: botón para activar con `%` de crecimiento inicial; para otros roles: aviso de que no está activado).
   - Cabecera con selector de mes (`< Diciembre 2026 >`), badge `Automático` / `Fijado`, botones `Plantilla global` (`ADMIN`), `Fijar / Ajustar mes` (`ADMIN`), `PDF` y `Excel`.
   - Banners prominentes de **Alerta 1** (`OVER_BUDGET`) y **Alerta 2** (`OVER_PROFIT`) cuando aplican.
   - 4 tarjetas de fórmula: `Ventas netas (mes ant.)`, `Crecimiento (X%)`, `Ganancia (mes ant.)` y `Presupuesto gastos`.
   - **Barra visual de doble techo:** muestra el gasto acumulado frente al marcador del **Presupuesto (Techo 1)** y el marcador de la **Ganancia mes anterior (Techo 2)**, más cifra de gastos excluidos aparte.
   - **Tabla por categoría:** categorías con `%` asignado (ordenables por `% usado`, gastado o nombre) con barra de progreso y semáforo, fila expandible **`Otros / Sin asignar`** (despliega las categorías no excluidas sin `%` que tuvieron gasto), y bloque colapsable **Categorías excluidas del presupuesto**.
   - Modales:
     - **Plantilla global (`BudgetTemplateModal`):** toggle activar/desactivar, `% de crecimiento`, tabla rápida de categorías activas con `%` y switch `Excluir`, contador en vivo `Asignado: X% · Otros: Y%` (bloquea guardar si `> 100%`).
     - **Fijar / Ajustar mes (`LockMonthBudgetModal`):** congela snapshot del mes, permite ajustar `% crecimiento`, monto manual opcional, notas y `%`/exclusión por categoría solo para ese mes, o botón `Volver a automático`.
3. **Integración en `/expenses`:**
   - Cuando `expenseBudgetEnabled === true`, franja compacta superior con el estado del mes del filtro (barra de avance, restante/excedido, alertas y enlace a `/expenses/budget`).
   - Dentro del modal **Nuevo / Editar Gasto**: evaluación preventiva en tiempo real al elegir categoría + monto USD (muestra banner ámbar/rojo si excede el tope de la categoría, el presupuesto mensual o la ganancia del mes anterior, sin impedir guardar).
4. **Integración en `/expenses/categories`:**
   - Columna/badge **`Presupuesto`** (`Excluida` / `X%` / `Otros`) y checkbox **`Excluir del presupuesto`** + input opcional **`% de presupuesto`** en el modal de categoría.
5. **Integración en `/config`:**
   - Toggle `Presupuesto mensual de gastos` + input `% crecimiento sobre ventas netas` en la sección correspondiente.
6. **Integración en `/dashboard` (`gerencial-client.tsx` + `metrics-help.ts`):**
   - En la tarjeta **`Gastos`**, cuando `data.expenses.budget` existe, agrega línea compacta con `Presup. mes: X% ($spent / $budget)` y badge de alerta (`Excedió presupuesto` / `Superó ganancia ant.`) clickeable hacia `/expenses/budget`.

---

## 6. Verificación y pruebas
- Pruebas unitarias en `apps/api/src/modules/expenses/expense-budget.rules.check.ts` cubriendo:
  1. Caso real La Grande Nov → Dic (`659.116,37` × `8%` = `52.729,31`; `129.364,41 − 52.729,31 = 76.635,10`).
  2. Distribución por categoría + bolsa *Otros / Sin asignar* sin residuos de centavos + categorías excluidas (`Autoconsumo Grupo`).
  3. Transiciones de alertas: `OK` → `NEAR_BUDGET` (`>= 80%`) → `OVER_BUDGET` (Alerta 1, mostrando remanente de crecimiento) → `OVER_PROFIT` (Alerta 2).
  4. Caso borde `prevProfitUsd <= growthReserveUsd` (`budgetUsd = 0`) y override con `manualBudgetUsd`.
  5. Simulación preventiva de nuevo/editar gasto y validación `sum(pct) <= 100%`.
- `prisma generate` (v5.22.0), `tsc --noEmit` en `apps/api` y `apps/web`, y `nest build`.
