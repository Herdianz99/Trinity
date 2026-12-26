# Trinity ERP — Documento de Proyecto

## Visión General

Trinity es un ERP empresarial single-tenant para ferreterías venezolanas. Gestiona el ciclo completo del negocio: compras, inventario, ventas, cuentas por cobrar/pagar, despachos y reportes. Maneja precios en USD con visualización en Bs según tasa de cambio vigente, documentos fiscales venezolanos (IVA, retenciones) y flujos específicos del mercado local (Cashea, Crediagro, crédito a clientes).

**Empresa objetivo:** Ferretería mediana venezolana (~300 facturas/día, 15-20 usuarios simultáneos, 5.000-50.000 productos)

---

## Stack Tecnológico

| Componente | Tecnología | Puerto |
|------------|-----------|--------|
| Frontend ERP | Next.js 14 App Router | 3000 |
| API REST | NestJS | 4000 |
| Base de datos | PostgreSQL 15 (Docker) | 5432 |
| ORM | Prisma | — |
| Caché | Redis 7 (Docker) | 6379 |
| PDF facturas | @react-pdf/renderer | — |
| Búsqueda productos | PostgreSQL tsvector (full-text) | — |
| Escáner código barras | @zxing/browser | — |
| IA facturas compra | Anthropic Claude API (vision) | — |

**Monorepo pnpm con Turborepo:**
```
trinity/
├── apps/
│   └── web/          # Next.js 14 — ERP frontend
├── packages/
│   └── database/     # Prisma schema + migrations
├── docker-compose.yml
├── turbo.json
└── package.json
```

---

## Arquitectura de la Aplicación

### Single-Tenant
Trinity es single-tenant. No existe tenantId en las queries. Una instalación = una empresa. La configuración global se guarda en una tabla `CompanyConfig` (singleton con id = "singleton").

### Roles de Usuario
| Rol | Descripción |
|-----|-------------|
| `ADMIN` | Acceso total, configuración del sistema, puede sobreescribir precios |
| `SUPERVISOR` | Aprueba créditos, transferencias, ajustes de inventario |
| `CASHIER` | Cobra facturas, cierra caja |
| `SELLER` | Crea pre-facturas en piso de ventas (tablet) |
| `WAREHOUSE` | Gestiona inventario, recibe compras, despacha |
| `BUYER` | Gestiona compras y proveedores |
| `ACCOUNTANT` | CxC, CxP, reportes financieros |
| `AUDITOR` | Solo lectura: dashboard e inventario |

### Flujo Principal de Ventas
```
SELLER (tablet) → Pre-factura → CASHIER → Factura → Cobro → WAREHOUSE → Despacho
```

### Fórmula de Precios
```
Precio Detal USD  = Costo USD × (1 + Brecha%) × (1 + GananciaPct%) × (1 + IVA%)
Precio Mayor USD  = Costo USD × (1 + Brecha%) × (1 + GananciaMayorPct%) × (1 + IVA%)
Precio Detal Bs   = Precio Detal USD × Tasa BCV
Precio Mayor Bs   = Precio Mayor USD × Tasa BCV
```
- **Costo USD**: viene de la última orden de compra recibida (es el **costo aterrizado** = costo de factura + recargo repartido, ver abajo)
- **Recargo (compras)**: cargo extra de la factura de compra (flete/gastos/"recuperación de gastos"). **NO afecta el total ni los montos de la factura** (que debe ser idéntica a la del proveedor); se reparte (PROPORCIONAL o EQUITATIVO) entre los artículos no-servicio subiendo solo su **costo aterrizado** (`PurchaseOrderItem.landedCostUsd`), que al recibir pasa a `Product.costUsd` y por tanto al precio de venta. Las líneas de servicio aportan su monto al pool de reparto pero no reciben recargo. (Sesión 61) En los formularios "Recargo $" se auto-rellena con la suma de las líneas de servicio hasta que se edita a mano; en edición se considera manual solo si el recargo guardado difiere de esa suma (Sesión 170, FC-00720).
- **Brecha%**: porcentaje global en CompanyConfig, activable por producto (`bregaApplies`)
- **GananciaPct%**: porcentaje por producto para precio detal
- **GananciaMayorPct%**: porcentaje por producto para precio mayor
- **IVA**: por producto — Exento (0%), Reducido (8%), General (16%), Especial (31%)
- ADMIN o usuarios con permiso OVERRIDE_PRICE pueden sobreescribir el precio final en POS
- Precios se recalculan automáticamente al cambiar costo (nueva compra) o brecha global

---

## Módulos del Sistema

### FASE 1 — Fundación (Sesiones 1-5) ← ENTREGABLE INICIAL
Catálogo + Inventario + Compras + Ventas básicas.

### FASE 2 — Operaciones Completas (Sesiones 6-12)
Caja, CxC/CxP, Despachos, Documentos fiscales venezolanos.

### FASE 3 — Inteligencia de Negocio (Sesiones 13-18)
Reportes avanzados, análisis de rotación, dashboards.

### FASE 4 — Automatización IA (Sesiones 19-22)
Carga de facturas por foto, análisis de compras con IA.

### FASE 5 — Expansión (Sesiones 23+)
Tienda online, Chatbot WhatsApp, POS offline, CRM.

---

## Detalle por Fase

---

#### Sesión 215 (2026-12-26) — Presupuesto Mensual de Gastos (base mes anterior + alertas de doble techo)
- **Spec y plan:** `docs/superpowers/specs/2026-12-26-presupuesto-gastos-mensual-design.md` y `docs/superpowers/plans/2026-12-26-presupuesto-gastos-mensual.md`.
- **BD (migración idempotente `20261226163000_expense_monthly_budget` + `deploy/fix-schema.sql`):** opt-in `CompanyConfig.expenseBudgetEnabled` (default `false`) y `expenseBudgetGrowthPct` (default `8`); `ExpenseCategory.excludeFromBudget` (backfill `true` en `Autoconsumo Grupo`) y `defaultBudgetPct`; modelos `ExpenseMonthlyBudget` (snapshot mensual opcional por `yearMonth` con `manualBudgetUsd` y notas) y `ExpenseMonthlyBudgetItem`.
- **Motor puro y API (`expense-budget.rules.ts` + `expense-budget.rules.check.ts` 7/7 OK, `ExpenseBudgetService`, `ExpenseBudgetReportService`, `DashboardService.getPeriodSalesAndProfit`):** calcula `reservaCrecimiento = ventasNetas(mes ant.) × %`, `presupuesto = max(0, ganancia(mes ant.) − reservaCrecimiento)`, distribuye `%` por categoría (`<= 100%`) + bolsa `Otros / Sin asignar` sin residuo de centavos, excluye categorías marcadas y evalúa alertas (`OVER_BUDGET` = Alerta 1 con remanente de crecimiento, `OVER_PROFIT` = Alerta 2 sobre ganancia completa anterior). Endpoints `GET /expenses/budget`, `PUT /expenses/budget/template`, `PUT/DELETE /expenses/budget/:yearMonth/lock`, `/pdf` y `/xlsx`; `DashboardService.getGerencial()` adjunta `expenses.budget` cuando está activo.
- **Web (`/expenses/budget`, `/expenses`, `/expenses/categories`, `/config`, `/dashboard`, `sidebar.tsx`, `metrics-help.ts`):** nueva pantalla `GASTOS → Presupuesto` con selector de mes, barra de doble techo, banners Alerta 1 / Alerta 2, tabla expandible de categorías + `Otros` + excluidos, modales `Plantilla global` y `Fijar / Ajustar mes` (`createPortal`), PDF y Excel; franja resumen y aviso preventivo no bloqueante en el modal de nuevo/editar gasto en `/expenses`; controles de exclusión/`%` en `/expenses/categories`, opt-in en `/config` y badge de avance/alertas en `Gastos del Período` en `/dashboard`.

#### Sesión 214 (2026-12-24) — Exhibición ("No exhibible", Impacto y Auditoría) + Buzón Confidencial RRHH + Proveedores Financieros
- **Proveedores Financieros (`suppliers`, `payables`, `dashboard`, `reports`, migración `20261224174000_supplier_is_financial` + `deploy/fix-schema.sql`, spec `docs/superpowers/specs/2026-12-24-proveedores-financieros-fondo-diferencial-design.md`):** campo `Supplier.isFinancial` (checkbox + badge + filtro en `/catalog/suppliers` y `/payables?financial=true|false`); motor puro `applyFinancialPaymentsToFund()` en `common/brecha-fund.ts` (`brecha-fund.check.ts` 13/13 OK); desglose Comerciales vs. Financieras en tarjeta **Cuentas por Pagar** (saldo y pagado en el período, excluyendo cruces sin método `methodId !== null`) y contador `Fondo dif. · Pagado fin. · Restante fondo` junto a **Fondo diferencial** en `/dashboard`, `/reports/profit-margin` y su PDF.
- **Buzón Confidencial RRHH (`hr-inbox`, migración idempotente `20261224171500_hr_confidential_inbox` + `deploy/fix-schema.sql`, spec `docs/superpowers/specs/2026-12-24-buzon-confidencial-rrhh-design.md`):** línea segura 2 vías entre empleados (`/mi-perfil` → pestaña `Buzón RRHH`) y Recursos Humanos (`/rrhh/buzon`), bloqueada estrictamente para `SUPERVISOR` en los 3 niveles (`@Roles(ADMIN, RRHH)`, `middleware.ts` → `/403`, y `sidebar.tsx` `hrInboxOnly`). Modelos `HrInboxThread` (`BZN-0001`, categoría, estado `OPEN`/`IN_REVIEW`/`CLOSED`, contadores `employeeUnreadCount`/`hrUnreadCount`) y `HrInboxMessage`; motor puro `hr-inbox.rules.ts` (`hr-inbox.rules.check.ts` 5/5 OK); `MeService.getResumen()` suma `buzonPendientes` a la campanita roja del empleado y `sidebar.tsx` muestra badge de no leídos en `NOMINA → Buzón RRHH` solo a `ADMIN`/`RRHH`.
- **Exhibición — "No exhibible", Acciones en Recién llegados, Impacto y Auditoría (spec `docs/superpowers/specs/2026-12-24-exhibicion-no-exhibible-impacto-design.md`):**
- **BD (migración idempotente `20261224163000_exhibition_not_exhibitable` + `deploy/fix-schema.sql`):** `Product.notExhibitable` (indexada), `notExhibitableAt`, `notExhibitableById` (FK `User`) y nuevos valores `MARKED_NOT_EXHIBITABLE` / `UNMARKED_NOT_EXHIBITABLE` en `ExhibitionAction`.
- **Motor puro y API (`exhibition-impact.rules.ts` 5/5 OK, `recent-arrivals.rules.ts` 7/7 OK, `exhibition`, `inventory-analysis`):** `POST /exhibition/not-exhibitable` (1 clic transaccional, rechaza si está exhibido, trazable en `ExhibitionEntry`; `place()` revierte la marca); exclusión automática en `/exhibition/pendientes` (`everExhibited` filtrado a `PLACED`); nuevos endpoints `GET /exhibition/impact` (`/xlsx`, `/pdf`) midiendo ventas antes vs. después de exhibirse (`SOLD_OUT`/`TOOK_OFF`/`SOLD`/`NO_SALES` y tasa de reactivación) y `GET /exhibition/not-exhibitable` (`/xlsx`, `/pdf`) con auditoría agrupada `byUser` por exhibidor.
- **Web (`/exhibition`, `/exhibition/pendientes`, `/inventory/arrivals`, `/exhibition/reporte`):** botón compacto **`No exhibible`** (1 clic + `Deshacer` 5 s) y **`Habilitar`** en las 3 pantallas; en `/inventory/arrivals`, botones **`Exhibir`** (`PlaceExhibitionModal`) y **`No exhibible`** visibles únicamente para usuarios con permiso `'exhibicion'` (vendedores siguen en solo lectura); `/exhibition/reporte` ampliado a 3 pestañas (`Actividad`, `Impacto en ventas`, `No exhibibles`) con auditoría por exhibidor y exportaciones PDF/Excel.

#### Sesión 213 (2026-12-22) — Escáner de búsqueda en `/catalog/barcode-session` + Alertas "En tránsito" (+30d) y desglose de Quiebre
- **Web (`catalog/barcode-session/page.tsx`, sin migraciones):** agregado botón de escaneo con cámara (`ScanLine`, mismo motor híbrido `BarcodeDetector` + ZXing de `/catalog/photo-session`) junto al buscador inicial para leer etiquetas internas con el código del sistema (`code`, `barcode` o `supplierRef` único) y abrir el producto automáticamente para luego escanear y guardar su código de barras real; soporta también `Enter` para lectores físicos.
- **Alertas "En tránsito" y Quiebre de inventario (spec `docs/superpowers/specs/2026-12-22-alertas-en-transito-quiebre-design.md`, sin migraciones):** motor puro compartido `inventory-transit.rules.ts` (`inventory-transit.rules.check.ts` 4/4 OK) que cruza productos activos con pedidos `PENDING` de `/pedidos`, calcula días calendario Caracas en tránsito (`>= 30d` = atrasado) y desglosa `Quiebre de inventario` en `/dashboard` y `/dashboard/home` (`pct` total + `sinPedir`/`pctSinPedir` + `enTransito` + badge clicable `+30d`). En `/inventory/alerts`: `Agotados` muestra solo los sin pedir, nueva pestaña `En tránsito` con filtro por proveedor, toggle `Solo +30 días`, Excel/PDF específicos y acciones atómicas `POST /inventory-analysis/alerts/in-transit/:productId/resolve` (`Sacar de pedido` o `Sacar y desactivar` con motivo auditado).
- **Catálogo con fotos PDF — Opción "IVA + BRECHA" (sin migraciones):** nuevo parámetro `applyBrecha=true` en `GET /products/report/catalog-photos/pdf` (`QueryProductsDto`, `ProductsService.catalogReportList` con `computePriceWithForcedBrega()`, `ProductsCatalogPhotosReportService`) y tercera opción radio **`IVA + BRECHA`** en el modal de `/catalog/products` (usando la brecha de `/config` igual que el POS en caja fiscal, sin duplicar a productos que ya tienen brecha).

#### Sesión 212 (2026-12-21) — Control de Recepción de Compras y Rendimiento SLA (Almacén ↔ Compras)
- **Spec y plan:** `docs/superpowers/specs/2026-12-21-recepcion-compras-sla-design.md` y `docs/superpowers/plans/2026-12-21-recepcion-compras-sla.md`.
- **BD (migración idempotente `20261221200000_purchase_receptions_sla` + `deploy/fix-schema.sql`):** opt-in `CompanyConfig.purchaseReceptionEnabled` (default `false`), `warehouseCertSlaHours` (default `72`) y `purchaseEntrySlaHours` (default `24`); nuevos modelos `PurchaseReception` (`RCP-0001`, 1-a-1 con `PurchaseOrder`) y `PurchaseReceptionPhoto` (`INVOICE`/`ISSUE` en Spaces).
- **Motor puro y API (`modules/purchase-receptions/`, `PurchaseOrdersService`, `SpacesService.getBuffer()`):** relojes auditables independientes (`arrivedAt → certifiedAt` Almacén, `certifiedAt → enteredAt` Compras al procesar FC), reclamo paralelo (`OPEN → RESOLVED`), lectura IA directa desde fotos de recepción (`extract-ai`), permiso `'recepciones-compra'`, tablero `/performance` (por departamento, usuario y proveedor con cruce automático a `/pedidos`), exportación Excel (3 hojas) y PDF ejecutivo (`purchase-receptions.rules.check.ts` 7/7 OK).
- **Web (`/purchases/receptions`, `/config`, `sidebar.tsx`, `/purchases/new`, `/purchases/[id]`, `PurchaseAiImportModal`):** registro de llegada en < 30s (móvil/PC), semáforos de plazo, certificación 1-clic (`OK` / `Con novedad`), pestaña `Rendimiento`, prellenado + lector IA en `/purchases/new?receptionId=...` y tarjeta de recepción en `/purchases/[id]` (etiquetado en UI como **`Control de recepción`**).
- **Control de rotura por pares en `/inventory/summary` (migración `20261221210000_product_damage_pairs` + `deploy/fix-schema.sql`):** tabla `ProductDamagePair` (`goodProductId → damagedProductId`, `maxDamagePct`), motor puro `damage-pairs.rules.ts` (`damage-pairs.rules.check.ts` 5/5 OK), CRUD `/inventory-analysis/damage-pairs` y bloque `rotura` en `manager-summary` midiendo `% de daño` contra compras del período, pérdida estimada USD, ventas del dañado y stock actual; nueva sección y modal **"Configurar artículos"** + preset `Mes pasado` en `/inventory/summary`.

#### Sesión 211 (2026-12-21) — Reporte accionable "Pendientes por exhibir" (`/exhibition/pendientes`)
- **Spec y plan:** `docs/superpowers/specs/2026-12-21-exhibicion-pendientes-design.md` y `docs/superpowers/plans/2026-12-21-exhibicion-pendientes.md`.
- **Motor puro y pruebas (`apps/api/src/modules/exhibition/exhibition-pending.rules.ts` + `exhibition-pending.rules.check.ts` 8/8 OK):** resolución de zona de despacho (`PrintArea`) igual que las comandas, exclusión automática por defecto de zonas tipo `"Despacho Externo"` sin migraciones de BD, cálculo de días calendario Caracas desde la última compra (`PURCHASE`), urgencia (`+15d`/`+30d`), KPIs y ordenamientos (`priority`: 0 ventas + más antiguos primero, `oldest`, `least_sold`).
- **API y exportación (`exhibition.service.ts`, `exhibition.controller.ts`, `exhibition-report.service.ts`, `dto/query-pending.dto.ts`):** `GET /exhibition/pending`, `/xlsx` y `/pdf` bajo `@RequireModule('exhibicion')` con consultas SQL agregadas (sin N+1 ni exposición de `costUsd`), ventas netas desde la última compra o en `30d`/`60d`/`90d`, y PDF carta vertical con casilla `[ ]` y ubicación en almacén para trabajo en piso.
- **Web (`/exhibition/pendientes`, `place-exhibition-modal.tsx`, `sidebar.tsx`, `middleware.ts`):** nueva entrada `EXHIBICIÓN → Pendientes`, guarda `['/exhibition', ['exhibicion']]` en middleware, KPIs clickeables, chips interactivos de zonas de despacho persistidos en `localStorage`, acción directa **"Exhibir"** reutilizando el modal compartido con recarga silenciosa, y enlaces cruzados desde `/exhibition` y `/exhibition/reporte`.
- **Pedidos a proveedor (`/pedidos`, migración `20261221140000_supplier_order_item_supplier` + `deploy/fix-schema.sql`):** nueva relación `SupplierOrderItem.supplierId → Supplier` (sincronizando `supplierName`); filtro por proveedor en `/pedidos` con contadores de pestañas filtrados; selector buscable de proveedores reales (`SupplierCombobox`, por nombre o RIF) obligatorio al cargar Excel (`ConfirmUploadSupplierOrderDto`) y disponible en alta/edición manual; `markReceivedFromBill()` prioriza pedidos pendientes del mismo proveedor de la factura (con respaldo a pedidos legados).
- **Facturas (`/sales/invoices`) — Dropdown "Reportes" + Excel Ventas sin detalle:** nuevo endpoint `GET /invoices/report/summary-xlsx` (1 fila por factura sin artículos, respetando todos los filtros activos, neto de NCV `POSTED` y fila `TOTALES`) agrupado junto a *"Reporte por vendedor (PDF)"* en un menú desplegable **"Reportes"** en `/sales/invoices`.
- **Tótem Clover (`/totem`) — Escaneo físico de códigos de barras:** nuevo endpoint `GET /totem/scan?code=...` (`@TotemAllowed()`, lookup directo sin IA por `barcode`/`code`/`supplierRef`/`otherCode` con `freeStock` y tasa BCV) + escucha global `useTotemScanner` (activo incluso durante `AttractLoop`, inhibido en inputs de pedido) que abre la vista ampliada (`TotemProductModal`, compartida con `ProductCarousel`) con precio USD/Bs y opción de pedido condicional a `allowOrdering`, más auto-cierre a los 45 s de inactividad.

#### Sesión 210 (2026-12-19) — Fondo diferencial (acumulador de brecha y ajuste por pago en divisa en KPI de Ganancia)
- **Spec y plan:** `docs/superpowers/specs/2026-12-19-fondo-diferencial-brecha-design.md` y `docs/superpowers/plans/2026-12-19-fondo-diferencial-brecha.md`.
- **BD (migración idempotente `20261219180000_differential_fund_divisa_discount` + `deploy/fix-schema.sql`):** `CompanyConfig.divisaDiscountPct` (default `0`, opt-in por empresa) e `InvoiceItem.bregaPct` (snapshot de brecha efectiva al facturar).
- **Motor puro y pruebas (`common/brecha-fund.ts` + `brecha-fund.check.ts` 11/11 OK):** calcula brecha acumulada del período, fracción pagada en divisa (`divisaShare`, proporcional en mixtos y descontando vuelto) y descuento por pago en divisa absorbido hasta `min(discountPct, divisaDiscountPct)` (incluso en artículos sin brecha; el exceso como cashback o descuentos en Bs siguen en utilidad), neto de devoluciones (NCV `POSTED`).
- **API y Web (`company-config`, `invoices`, `dashboard`, `reports`, `reports-pdf`, `/config`, `/dashboard`, `/reports/profit-margin`, `metrics-help.ts`):** campo `Descuento por pago en divisa (%)` en `/config`; consulta optimizada de `Payment` solo para facturas con descuento; cuadre exacto entre Dashboard y Reporte de Margen (web + PDF); nueva línea discreta `Fondo diferencial: $X` (con tooltip de desglose) debajo de `Otros ingresos` en la tarjeta **Ganancia** cuando `divisaDiscountPct > 0`.
- **Fix POS (`sales/pos/page.tsx`):** estabilizado `lineKey` entre líneas normales y manuales (`::LINE::`) + `LineDiscountInput` para poder escribir múltiples dígitos y decimales en el descuento por línea del carrito sin perder el foco.
- **POS automático obligatorio ("Quitar IVA" / "Agregar brecha", spec `docs/superpowers/specs/2026-12-19-pos-auto-iva-brecha-admin-lock-design.md`, sin migraciones):** cuando `allowPosExcludeIva = true`, ambos modos arrancan activos automáticamente según el tipo de caja para todos los roles del POS (incluido `SELLER`), bloqueados con candado para empleados (`InvoicesService.assertMandatoryPosPriceMode` rechaza `403` si no es `ADMIN`); solo `ADMIN` puede desactivarlos en una factura puntual.
- **Edición de transferencias pendientes (`PATCH /transfers/:id`, `/inventory/transfers/[id]/edit`, sin migraciones):** `ADMIN` y `WAREHOUSE` pueden editar almacenes, notas y artículos/cantidades de transferencias en estado `PENDING` validando stock en origen y conservando su correlativo `TRF-XXXX`.

#### Sesión 209 (2026-12-18) — Nómina v2: Descanso promediado + Domingo/Feriado + Selector de versión v1/v2
- **BD (migración idempotente `20261218170000_payroll_calc_v2` + `deploy/fix-schema.sql`):** `PayrollParam.holidayFactor` (default `1.5`), `PayrollParam.calcVersion` (default `1`), `PayrollRun.calcVersion` (default `1`, congelado al cerrar para preservar corridas históricas) y `PayrollRunLine.sundayHolidayDays` / `sundayHolidayBs` / `restBs` (default `0`).
- **Motor puro y pruebas (`payroll-calc.ts` + `payroll-calc.check.ts`, `payroll-summary.ts` + `payroll-summary.check.ts`):** `v1` intacta; en `v2`, `sundayHolidayBs = days × diario × holidayFactor`, valor-hora sin circularidad sobre el salario base normal, y si hubo HE diurnas/nocturnas o domingo/feriado (`daysWorked > 0`) calcula `restBs = ((workedBs + sundayHolidayBs + otDayTotalBs + otNightTotalBs) / daysWorked) × daysRest` (`restAveraged = true`); bonificación excluida del promedio y ubicada al final.
- **API y PDFs (`payroll-runs.service.ts`, DTOs, `payroll-pdf.service.ts`):** selector de versión en parámetros, creación y borradores; recibo PDF `v2` con orden `Días trabajados → Domingo/Feriado → HE diurnas → HE nocturnas → Días de descanso [promediado] → Bonificación` (recibo *sin HE* mantiene `Domingo/Feriado` y el mismo descanso de la corrida, cuadrando con `Total neto` de la Relación PDF); columna `Dom./Fer.` en Relación PDF y Reporte consolidado PDF/Excel.
- **Web (`/payroll/parameters`, `/payroll/runs`, `/payroll/runs/[id]`, `period-summary-report.tsx`):** tarjetas selectoras `v1`/`v2` y `Factor domingo / feriado` en Parámetros; selector de versión en creación y borradores, columnas `Dom./Fer.` y `Dom./Fer. Bs`, indicador `desc. prom.`, y soporte completo en Reporte por fecha + Excel.

#### Sesión 208 (2026-12-16) — Opción "Agregar brecha" en el POS (cajas fiscales) + Fix timeout compras grandes + Conciliación Cashea
- **Spec y plan:** `docs/superpowers/specs/2026-12-16-pos-agregar-brecha-design.md` y `docs/superpowers/plans/2026-12-16-pos-agregar-brecha.md`.
- **BD (migración `20261216160000_pos_apply_brecha` + `deploy/fix-schema.sql`):** nueva columna `Invoice.applyBrecha` (`default false`), reutilizando el mismo opt-in `CompanyConfig.allowPosExcludeIva` para activar ambos interruptores del POS (**Quitar IVA** en cajas no fiscales y **Agregar brecha** en cajas fiscales).
- **Motor puro y API (`common/pricing.ts` + `pricing.check.ts` 14/14 OK, `invoices`, `quotations`, `combos`):** `computePriceWithForcedBrega()` calcula el precio con brecha (categoría raíz si `> 0` o `bregaGlobalPct`) únicamente a artículos sin brecha (`!bregaApplies`, `!isService`) sin duplicar brecha a los que ya la tienen. `InvoicesService.assertCanApplyBrecha()` exige `allowPosExcludeIva`, rol `CASHIER | SUPERVISOR | ADMIN`, caja fiscal (`serie.isFiscal === true`) y mutua exclusión con `excludeIva`; registra `InvoiceItem.costUsd` con la brecha efectiva para reportes de margen y enriquece `findOne()`/`retake()` y `CombosService.getActiveForPos()` con metadatos de brecha. `QuotationsService.create()` también soporta `applyBrecha`.
- **Web (`/config` + `/sales/pos` + `lib/pos-iva.ts`):** etiqueta actualizada en `/config` e interruptor contextual en el carrito del POS (escritorio y móvil) que muestra **"Agregar brecha"** / **"Brecha activa"** en cajas fiscales y **"Quitar IVA"** en cajas no fiscales, con auto-apagado al cambiar de caja, preview en vivo (precio tachado → precio con brecha + badge `Brecha +X%`), edición manual, retoma de pre-facturas, contado/crédito y cotizaciones.
- **Fix compras grandes (`purchase-orders.service.ts`):** timeout de Prisma `$transaction` ampliado a `120s` (`maxWait: 15s`) en `process()` y `applySuggestedPrices()` para facturas con cientos de ítems.
- **Conciliación Cashea (`scripts/conciliar-cashea.cjs`):** soporte para reportes de desembolso semanal con columna `Monto financiado` y flag `--fecha-fija YYYY-MM-DD` para consolidar en 1 solo recibo borrador.

#### Sesión 207 (2026-12-15) — Opción "Quitar IVA" en el POS (opt-in por empresa, solo cajas no fiscales)
- **Spec y plan:** `docs/superpowers/specs/2026-12-15-pos-quitar-iva-design.md` y `docs/superpowers/plans/2026-12-15-pos-quitar-iva.md`.
- **BD (migración `20261215120000_pos_exclude_iva` + `deploy/fix-schema.sql`):** `CompanyConfig.allowPosExcludeIva` (opt-in, default `false`) e `Invoice.excludeIva` (default `false`).
- **Motor puro y API (`common/pricing.ts` + `pricing.check.ts` 10/10 OK, `company-config`, `invoices`, `quotations`):** `stripIvaUnitPrice()` (`round2(price / (1 + rate))`, ej. `$9.40 → $8.10`) y `computeInvoiceLineTotals()`. `InvoicesService.assertCanExcludeIva()` en `create()`, `updateItems()` y `pay()` exige `allowPosExcludeIva`, rol `CASHIER | SUPERVISOR | ADMIN` y serie no fiscal (`!isFiscal`); `findOne()`/`retake()` incluyen `productIvaType` para restaurar/revertir al retomar pre-facturas; `QuotationsService.create()` también soporta `excludeIva`.
- **Web (`/config` + `/sales/pos` + `lib/pos-iva.ts`):** checkbox en `/config` (*Ventas*) e interruptor **"Quitar IVA"** / **"Sin IVA activo"** en el carrito del POS (escritorio y móvil), deshabilitado en cajas fiscales, con recálculo en vivo por línea (precio original tachado → precio neto + badge `Sin IVA`) y soporte para edición de precio, descuentos, combos, aparcar/retomar, cotizaciones, contado y crédito. Además, al expandir el panel de cobro del POS (`>= 480px`), las líneas del carrito muestran `Ref. proveedor - Nombre` (`supplierRef`) en lugar del código interno (`code` se conserva para la impresora fiscal).

#### Sesión 206 (2026-12-14) — Alerta de utilidad mínima + Mercancía recién llegada + Pre-selección de vendedor + Catálogo Sin IVA + Fixes
- **Mercancía recién llegada (`/inventory/arrivals` + `/dashboard/seller` + PDF, sin migraciones, spec `docs/superpowers/specs/2026-12-14-mercancia-recien-llegada-design.md`):** motor puro `recent-arrivals.rules.ts` (`recent-arrivals.rules.check.ts` 6/6 OK) + `GET /inventory-analysis/recent-arrivals` y `/pdf` (`RecentArrivalsPdfService`). Lista todas las entradas `PURCHASE` en rango Caracas (default 7 días), etiquetando cada artículo como `Nuevo`, `Volvió a haber` (venía agotado ≤ 0) o `Reposición`, mostrando `Exhibido (Sí/NO)` y `Precio Detal $` (sin costos ni ubicación). Accesible desde `/dashboard/seller` (con botón directo `PDF 7d`) y `INVENTARIO → Recién llegados` para Ventas, Almacén, Compras, Exhibición, Supervisión y Admin.
- **Alerta de utilidad mínima configurable (opt-in, spec `docs/superpowers/specs/2026-12-14-alerta-utilidad-minima-design.md`):** columna `CompanyConfig.minGananciaAlertPct` (migración `20261214200000_min_ganancia_alert` + `deploy/fix-schema.sql`, default `0` = apagada). Helper único `effectiveGananciaDetalPct()`/`isBelowMinGanancia()` en `common/pricing.ts` (`pricing.check.ts` 7/7 OK) para productos activos no-servicio con `costUsd > 0` (incluyendo cálculo implícito para `manualPrice: true`). Tarjeta clickeable **"Utilidad < X%"** en `/dashboard` (`inventory.lowMargin` + `metrics-help.ts`) enlazada a `/catalog/price-adjustment?lowMargin=1`; filtros `lowMarginOnly` + `inStockOnly` propagados a vista previa, ajuste masivo (pasa `manualPrice` a fórmula) y reportes **Excel/PDF** de utilidad.
- **Pre-selección de vendedor en Recibos de Cobro (`receipts/new`):** al elegir cliente o entrar desde CxC, pre-selecciona `Customer.sellerId` y limpia si el nuevo cliente no tiene vendedor asignado.
- **Catálogo con fotos Con IVA / Sin IVA:** parámetro `excludeIva=true` y selector en el modal de `/catalog/products` (`priceDetal / IVA_MULTIPLIERS[ivaType]`).
- **Fixes:** edición de clientes sin permiso `MANAGE_CUSTOMER_CREDIT` (`""` vs `null` en `creditAuthorizedBy`) y vencimiento de CxP desde compras usando `receivedDate` (date-only UTC).

#### Sesión 205 (2026-12-13) — Módulo de Combos y Promociones Emparejadas (`/sales/combos` + POS + NCV)
- **Spec y plan:** `docs/superpowers/specs/2026-12-13-modulo-combos-design.md` y `docs/superpowers/plans/2026-12-13-modulo-combos.md`.
- **BD (migración idempotente `20261213120000_combos_module` + `deploy/fix-schema.sql`):** enums `ComboBenefitType` (`FIXED_PRICE`, `DISCOUNT_PCT`), `ComboItemRole` (`TRIGGER`, `REWARD`) y `DynamicKeyPerm.OVERRIDE_COMBO_RETURN`; modelo `Combo` (detonante/beneficio por productos específicos o categoría/marca, cantidades configurables `triggerMinQty → rewardQty`, vigencia date-only Caracas, prioridad, topes por factura y globales `maxTotalUses`/`usedCount`, `cashOnly`, `excludeGroupCompanies`); `CompanyConfig.combosEnabled` (opt-in por empresa, default `false`); trazabilidad en `InvoiceItem` (`comboId`, `comboName`, `comboRole`, `comboApplications`, `comboOriginalPriceUsd`, `comboOriginalPriceBs`); `CreditDebitNoteItem.invoiceItemId` para devoluciones exactas en líneas divididas.
- **Permiso independiente:** `'combos'` (`VALID_MODULES`, `MODULE_GROUPS`, `middleware.ts` `['/sales/combos', ['combos']]`), asignable a cualquier rol o como módulo extra por usuario; toggle `combosEnabled` en `/config`; entrada condicional en sidebar bajo `VENTAS`.
- **Motor puro y API (`apps/api/src/modules/combos/`):** `combo-engine.ts` + `combo-engine.check.ts` (13/13 pruebas unitarias), `CombosService`/`CombosController` (`GET /combos/active` accesible con `sales`/`combos`, CRUD, toggle, métricas de uso/ahorro, semáforo y simulador `POST /combos/preview-margin` respetando brecha e IVA).
- **Facturas (`InvoicesService`) y NCV (`CreditDebitNotesService`):** re-evaluación server-side en `create()`/`updateItems()` con división automática de líneas cuando hay unidades extra; en `pay()`, validación `cashOnly` (excluye crédito y métodos `createsReceivable`), validación de stock agrupada por `productId` y consumo atómico de `usedCount` (1 vez por `comboId`). En NCV, control de devueltos por `invoiceItemId` (con fallback legado por `productId`) y bloqueo suave `COMBO_PARTIAL_RETURN` autorizable con clave dinámica `OVERRIDE_COMBO_RETURN`.
- **Web:** motor espejo `apps/web/src/lib/combo-engine.ts` integrado en `/sales/pos` (evaluación en vivo 0 ms, badges y precio original tachado, bloqueo de descuento/precio manual en líneas `REWARD`, franja de sugerencias con botón 1-clic o selector de opciones por categoría/marca, aviso `cashOnly` en cobro/crédito, y `código - nombre` en carrito cuando el panel de cobro se expande `>= 480px`), alertas y clave dinámica en `/credit-debit-notes/new`, y pantallas administrativas `/sales/combos` (filas clickeables), `/sales/combos/new` y `/sales/combos/[id]` con simulador de rentabilidad en vivo.

- **Comandas con ubicación (`print-area-grouping.ts` + `print-jobs.service.ts` + `print-monitor.tsx`):** cada ítem de comanda incluye `Product.location` (y `findPending` completa ubicación por código para reimpresiones de comandas previas); tanto el ticket térmico del agente (`buildTicketText`) como el fallback `window.print()` imprimen la línea `Ubicacion: <valor>` debajo de `Cod:` **solo si el artículo tiene ubicación cargada**.

#### Sesión 204 (2026-12-11) — Modo "Solo imagen" para banners de la tienda online
- **BD (migración `20261211170000_store_banner_image_only` + `deploy/fix-schema.sql`):** columna `StoreBanner.imageOnly BOOLEAN NOT NULL DEFAULT false` y default `''` en `StoreBanner.title`.
- **API (`store-customization` + `store-export`):** soporte de `imageOnly` en `CreateBannerDto`/`UpdateBannerDto`/`StoreCustomizationService` (título opcional cuando `imageOnly: true`) y exportación de `imageOnly` en `meta.json` (`ExportBanner`).
- **Web (`/store/personalizacion`):** checkbox **"Solo imagen (sin textos ni fondo oscuro)"** en cada banner; oculta textos/botón, convierte el título en **Nombre interno (opcional)** y permite un enlace clicable opcional sobre toda la imagen.
- **Tienda online (`trebol-shop`):** `HeroSection` y `PromoSection` muestran únicamente la imagen limpia (sin overlay oscuro, sin textos y sin botón fijo `"Ver catálogo completo →"`) cuando `imageOnly` está activo.

#### Sesión 203 (2026-12-09) — Clientes "Cruces / Servicios" en maestro de clientes, CxC y Recordatorios
- **BD (migración `20261209153000_customer_cruces_servicios` + `deploy/fix-schema.sql`):** columna `Customer.isCrucesServicios BOOLEAN NOT NULL DEFAULT false`.
- **API (`customers` + `receivables`):** `CreateCustomerDto`/`UpdateCustomerDto` aceptan `isCrucesServicios`; `QueryReceivablesDto` + `ReceivablesService.buildWhere()` agregan `crucesServiciosOnly` y excluyen `isCrucesServicios` de `realCustomers`; `overdueByCustomer()` expone `isCrucesServicios`; `ReceivablesPdfService` refleja los filtros de tipo de cliente en el encabezado del PDF.
- **Web:** checkbox **Cruces / Servicios** en `/sales/customers/new` y `/sales/customers/[id]`; filtro checkbox **Cruces / Servicios** en `/receivables` (propagado a PDF y Excel); nueva pestaña **Cruces / Servicios** en `/receivables/recordatorios` que separa estos clientes de la pestaña **Clientes**.

#### Sesión 202 (2026-12-08) — Ubicación en productos y reporte consolidado de nómina por fecha
- **Ubicación en productos:** columna `Product.location` (migración `20261208160000_product_location` + `deploy/fix-schema.sql`), soporte en `CreateProductDto`/`ProductsService`, badge de ubicación en cabecera y campo editable **Ubicación** en ficha del artículo (`/catalog/products/[code]`), creación (`/catalog/products/new`) y `ProductFormModal`.
- **Reporte consolidado de corridas de nómina (`/payroll/runs`):** motor puro `payroll-summary.ts` (+ `payroll-summary.check.ts`), endpoints `GET /payroll-runs/summary` y `GET /payroll-runs/summary/pdf` con los mismos cálculos de `/relation/pdf` (`Salario`, `Total HE`, `Total`) por corrida y acumulados por empleado/departamento; nueva pestaña **Reporte por fecha** en `/payroll/runs` (`period-summary-report.tsx`) con filtro por fecha, presets de mes, tabla matriz expandible, PDF y exportación Excel.

#### Sesión 201 (2026-12-07) — Marca blanca y selector de empresas escalable por grupo
- **Selector multi-grupo server-side (`companies-server.ts` + `GET /api/tenant-info`):** resuelve en runtime (sin rebuild ni fugas en el bundle cliente) las empresas del grupo por `Host` o variables `COMPANY_SWITCHER` / `COMPANY_SWITCHER_JSON` / `COMPANY_BRAND_NAME`. Las 7 empresas actuales de El Trébol siguen funcionando sin tocar sus `.env`; cualquier dominio no registrado o cliente externo con 1 sola empresa oculta `CompanySwitcher` en `/login` y `sidebar.tsx`, y al añadir 2+ empresas en `COMPANY_SWITCHER` muestra solo las suyas.
- **Limpieza white-label:** `layout.tsx`/`manifest.ts` (`Trinity ERP` / `NEXT_PUBLIC_APP_NAME`), `/mi-perfil` (reglamento interno condicional vía `COMPANY_RULES_PDF_URL`), `/sales/invoices/[id]` ("Reporte Zelle" condicional vía `ZELLE_REPORT_COMPANY_*`), `/totem` (`Clover · {brandName}`), `/chatbot/config` (placeholders neutros) y `products-catalog-photos-report.service.ts` (`CATALOG_SOCIAL_HANDLE` o nombre de la empresa). Sin migraciones.

- **Chatbot multi-proveedor (OpenRouter / Gemini / Anthropic):** `chatbot-llm.ts` + `chatbot-pricing.ts` + `chatbot.service.ts` soportan modelos vía OpenRouter (`OPENROUTER_API_KEY`: `anthropic/claude-haiku-5.5` por defecto, `anthropic/claude-sonnet-5.5`, `google/gemini-3.8-flash`, `google/gemini-3.5-flash-lite`, `google/gemini-3.1-flash-lite`, `google/gemini-2.5-flash-lite`), Gemini directo (`GEMINI_API_KEY`) y Anthropic (`ANTHROPIC_API_KEY`), manteniendo el formato canónico de `apiContent`, `price-guard`, `list-guard`, venta cruzada y tótem; `usage.cost` exacto de OpenRouter + selector agrupado en `/chatbot/config`. Migración `20261207180000_chatbot_default_openrouter` (espejada en `deploy/fix-schema.sql`) fija `'anthropic/claude-haiku-5.5'` por defecto y migra `'claude-haiku-5-5'`.

#### Sesión 200 (2026-12-02) — Control de Camiones: Material Hierro, detalle de viaje `/camiones/[id]` y PDF imprimible
- **BD (migración `20261202153000_fleet_cargo_material_hierro` + `deploy/fix-schema.sql`):** nuevo valor `MATERIAL_HIERRO` (`"Material Hierro"`) en enum `TruckCargoType`.
- **API (`modules/fleet/`):** nuevo `FleetTripPdfService` (`fleet-trip-pdf.service.ts`) y endpoint `GET /fleet/trips/:id/pdf` que genera la **Hoja de Ruta y Control de Viaje** (1 página carta vertical, hora Caracas) con bloque amplio rayado para observaciones a mano del chofer, campos de llegada imprimibles cuando está `IN_ROUTE` y 3 líneas de firma.
- **Web (`/camiones`, `/camiones/new`, `/camiones/[id]`, `/camiones/[id]/edit`):** pantallas dedicadas para crear, ver detalle y editar viajes (formulario compartido `trip-form.tsx`, `document.title` dinámico), botón **`Imprimir PDF`**, acciones rápidas (*Registrar llegada*, *Editar*, *Anular*) y caja de guardado directo para transcribir las observaciones de la hoja impresa al sistema; acceso rápido a PDF y enlaces desde cada fila de `/camiones`.
- **Compras (`/purchases/new` y `/purchases/[id]/edit`):** alerta visual ámbar no bloqueante cuando **Fecha recepción** es posterior a hoy (`todayStr()` local).
- **Clientes (`common/normalize-text.ts` + `customers.service.ts`):** normalización automática al guardar/editar (sin acentos, conserva `Ñ`, colapsa espacios y convierte a **MAYÚSCULAS**, ej. `"Diego Hernández"` → `"DIEGO HERNANDEZ"`) + búsqueda tolerante a acentos en `GET /customers`.

#### Sesión 199 (2026-11-29) — Módulo Control de Camiones (`fleet` / `/camiones`)
- **BD (migración `20261129140000_fleet_truck_control` + `deploy/fix-schema.sql`):** modelos `Driver`, `Truck` (placa única normalizada) y `TruckTrip` (`VJE-0001`, `reportDate` date-only, motivo de viaje, tipo de carga, salida/llegada y combustible salida/llegada).
- **API (`modules/fleet/`):** protegido con permiso `'camiones'` (`VALID_MODULES`, `module-groups.ts`, `middleware.ts`); CRUD choferes/camiones, viajes en 2 pasos (`IN_ROUTE` → `COMPLETED` vía `PATCH /fleet/trips/:id/arrive`, o viaje completo al crear, y anulación `CANCELLED`), filtro y resumen agregado por **motivo de viaje** (`byReason`) para cálculo de paga + pruebas unitarias `fleet.rules.check.ts`.
- **Web (sección sidebar `CAMIONES`):** `/camiones` (KPIs, conteo interactivo por motivo para paga, filtros, modales salida/llegada/detalle y exportación Excel de 2 hojas `Viajes` + `Resumen por chofer`), `/camiones/choferes` y `/camiones/camiones`. **Desplegado en `aceros` y `acerosmayor` (2026-11-29, `b86b3d83`).**

#### Sesión 198 (2026-11-27/28) — Chatbot horario de asesores + permiso `store` + Excel ABC Agotados
- **Chatbot — horario de asesores (`ChatbotConfig.advisorSchedule`, migración `20261127160000_chatbot_advisor_schedule`):** horario configurable por día (Caracas) en `/chatbot/config`; fuera de horario (excepto `KIOSK`), `escalar_a_asesor` y los escalados sin IA avisan cuándo vuelven los asesores sin decir *"en breve"* y marcan la nota de Chatwoot `(fuera de horario)` dejando el chat abierto.
- **Permiso `store` (Tienda online):** agregado en `module-groups.ts` para asignarlo en Permisos por rol y Módulos extra por usuario; `/store/personalizacion` restringido a `ADMIN` en sidebar y middleware.
- **Análisis de inventario (`/purchases/analysis`):** botón **`Excel`** junto a `Agotados / por agotarse (N)` en pestaña ABC con autofiltro, columnas `Clase`, `Urgencia`, `Código`, `Ref. proveedor` (`supplierRef` agregado a `getAbcClassification`), stock, mínimo, cobertura, ventas y margen teórico.
- **Deploy:** ✅ desplegado en las 7 empresas el 2026-11-28 (`96640598`).

#### Sesión 194 (2026-11-24) — Chatbot y Tótem: nuevo avatar oficial de Clover
- Reemplazado el avatar de Clover por el diseño oficial del video (gorra verde con trébol, polo verde `CLOVER` / `INVERSIONES EL TREBOL`, cinturón de herramientas) sobre el degradado azul marino del tótem: `apps/web/public/clover/clover-v2.webp` (1088×1456), `clover-avatar.webp` (512×512) y `clover.png` actualizado.
- Integrado en `/totem` (`clover-avatar.tsx`, `attract-loop.tsx`), `/chatbot` (`chatbot/page.tsx`) y `/chatbot/conversations` (`chatbot/conversations/page.tsx`). Puro frontend, sin migraciones.

#### Sesión 167 (2026-10-20) — Reporte de ventas por vendedor (movimientos de stock)
- `GET stock-movements/report/by-seller` (`detail=1` opcional): `StockMovementsService.getGroupedBySeller` (solo `SALE`, vendedor vía `sourceId` → `Invoice.seller`, luego categoría) + `StockMovementsPdfService.generateBySeller`. Botones en /inventory/movements → Reportes. El reporte por categoría no se tocó.

#### Sesión 166 (2026-10-19) — Ubicación GPS del cliente en el POS (opción por empresa)
- `CompanyConfig.customerLocationInPos` (opt-in, migración `20261019180000_customer_location_in_pos`): el modal de cliente del POS muestra `CustomerLocationField`; las coordenadas solo se envían con la opción activa.
- `StoreExportService.exportCatalog` no sube un catálogo vacío (la mayor, sin `STORE_SNAPSHOT_PREFIX`, pisaba `store/` de la grande con 0 productos).

#### Sesión 165 (2026-10-19) — Chatbot: control de precios + tienda con datos del bot + plan Fase 3
- `chatbot/price-guard.ts` (puro): todo monto en $ de la respuesta debe salir de una herramienta, de cantidad × precio o de la suma de montos validados; si no, `ChatbotService.reply()` pide una reescritura (`tool_choice: none`) y si vuelve a fallar escala `precio_no_verificado`. `getConfigView` ya no devuelve `crossSellAnalyzedAt` (rompía el PATCH de Configuración).
- `chatbot/list-guard.ts` (puro): mensaje con más de 30 renglones (`MAX_LIST_LINES`) → `reply()` no llama a la IA, escala "lista de materiales" y responde que un asesor prepara el presupuesto (con 56 renglones Haiku pedía 47 búsquedas en una vuelta y se cortaba con `stop_max_tokens`).
- `store-export`: excluye `saleBlocked`, stock de almacenes `countsForSale` menos apartado, `sold90` y `complements` (`store-complements.ts`, desde reglas ACTIVAS de venta cruzada + co-compra ≥2 facturas/180 d). Tienda `trebol-shop`: buscador con sinónimos y medidas habladas, orden por más vendidos, "También te puede servir".
- Plan de la Fase 3 (Chatwoot propio, tienda online → Instagram → WhatsApp por coexistencia): `docs/CHATBOT-FASE3-PLAN.md`.

#### Sesión 163 (2026-10-15) — Chatbot: no filtrar notas internas al cliente
- `chatbot.service.ts`: del texto de las vueltas con herramientas solo se conserva el de las que llaman a `enviar_foto`/`escalar_a_asesor` (`REPLY_TOOLS`); el de `buscar_productos`/`calcular_bolivares` es el modelo narrando y se descarta. Prompt: "no narres lo que vas a hacer, siempre en español".

#### Sesión 159 (2026-10-12) — Chatbot: venta cruzada
- Modelos `ChatbotCrossSellRule` (trigger, offerTerms[1-2], excludeTerms, status ACTIVE/PAUSED/SUGGESTED/DISMISSED, stats del análisis, timesOffered, `key` única normalizada) y `ChatbotCrossSellOffer` (conversación+regla única); `ChatbotConfig.crossSellAnalyzedAt`. Migración `20261012160000_chatbot_cross_sell`.
- `cross-sell-utils.ts` (puras: normalizeTerm, ruleKey, extractMeasures/sharesMeasure, firstSignificantWord, wasOffered, countPairs, selectSuggestions, VARIANT_RE) · `ChatbotCrossSellService` (suggestFor, testRule, CRUD con caché 60 s, recordOffered) · `ChatbotCrossSellAnalysisService` (cron lunes 3 AM). `buscar_productos` devuelve `ofrecer_tambien`; sección VENTA CRUZADA en el prompt.
- Endpoints (`chatbot-config`): `GET/POST /chatbot/cross-sell/rules`, `PATCH/DELETE /rules/:id` (activar/descartar = PATCH status), `POST /rules/test`, `POST /cross-sell/analyze`. Web `/chatbot/cross-sell`.

#### Sesión 158b (2026-10-12) — Cliente: pedido mínimo del portal + ubicación GPS; catálogo "Condiciones BCV"
- Migración `20261012120000_customer_min_order_location`: `Customer.minOrderUsd` (default 0), `latitude`, `longitude`, `locationAccuracyM`, `locationUpdatedAt`.
- `PortalService.assertMinOrder()` en crear/editar pedido (total a precio de lista ≥ mínimo); `GET /portal/me` devuelve `customer.minOrderUsd`. `CustomersService.locationData()` valida y sella la fecha de la ubicación. `client-orders` findOne trae lat/lng.
- Web: `components/customer-location-field.tsx` (GPS + Google Maps) en cliente nuevo/detalle; enlace al mapa en `/sales/pedidos-clientes`; barra "Mínimo $X · faltan $Y" en `/portal/pedido/[id]`.
- Catálogo con fotos: `conditions=usd|bcv` (`drawBackCover` con -10%/-5% o -6%/-3%); modal con radio Sin / Condiciones $ / Condiciones BCV (localStorage `catalogPhotos.withConditions` = usd|bcv|none).
- Catálogo con fotos en el teléfono (Sesión 176): si `navigator.share()` falla por tiempo (`NotAllowedError`, PDF grande), el modal guarda el `File` y muestra el botón "Compartir catálogo" para un segundo toque.

#### Sesión 158 (2026-10-12) — Chatbot: cantidad insuficiente
- `buscar_productos` con `cantidad` opcional → `alcanza` por producto (vendible − apartado ≥ cantidad; nunca el número). Si no alcanza, el bot lo dice sin cantidades y escala con `codigo`/`cantidad`; `ChatbotToolsService.stockNote()` agrega la existencia real al `escalationSummary` solo para el asesor.
- `ChatbotService.reply()` junta el texto de todas las vueltas (antes se perdía el texto escrito junto a una llamada a herramienta).

#### Sesión 157b (2026-10-11) — Chatbot de ventas (Fase 2: el bot dentro de Trinity)
- Spec `docs/superpowers/specs/2026-10-11-chatbot-bot-trinity-design.md`. Migraciones `20261011150000_chatbot` y `20261011170000_chatbot_rating` (aditivas; en `fix-schema.sql`). Dependencia `@anthropic-ai/sdk` (API). Clave en `ANTHROPIC_API_KEY` (.env del API, nunca en BD).
- **Modelos:** `ChatbotConfig` (fila única: `enabled` default false, modelo/esfuerzo, textos editables, `divisaDiscountPct`, excepciones por categoría/producto, `monthlyBudgetUsd`), `ChatbotConversation` (`channel` TEST/WHATSAPP/…, `status` BOT/ESCALATED/CLOSED, resumen de escalado, costo), `ChatbotMessage` (texto, fotos del cliente, `productImages`, `toolCalls` de diagnóstico, `apiContent` = turnos crudos para reconstruir el historial append-only, tokens, costo, `rating` 1/-1), `ChatbotSearchLog` (reporte de búsquedas sin resultado).
- **`modules/chatbot/`:** `ChatbotService.reply()` = bucle manual con Claude (máx. 6 vueltas) y herramientas de solo lectura `buscar_productos` / `enviar_foto` / `calcular_bolivares` (tasa guardada `caracasDateKey`) / `escalar_a_asesor`; un `escalar_a_asesor` en paralelo con otras herramientas se ignora (Haiku lo emitía basura). Tope de gasto mensual (mes Caracas) y error/refusal/max_tokens → mensaje "te paso con un asesor" + ESCALATED. `ChatbotToolsService.searchProducts` = motor del POS (`productSearchTsQuery` + sinónimos) sin relleno, orden: nombre que empieza por lo buscado → normal antes que (ROTO)/(SEGUNDA) → más vendido (nº facturas 90 días) → disponible (vendible − apartado) → `ts_rank`; bloqueados para la venta = no disponibles sin precio. `chatbot-prompt.ts` = reglas + textos de la config (cacheado). `GET /chatbot/image.png?url=` convierte fotos del CDN propio a PNG para el portapapeles.
- **Permisos:** `chatbot` (usar el bot, conversaciones, búsquedas sin resultado) y `chatbot-config` (PATCH de la configuración); ADMIN por `*`.
- **Web (menú CHATBOT):** `/chatbot` Probar bot (chat con fotos, Copiar / Copiar foto / 👍👎, panel de diagnóstico y buscador sin IA), `/chatbot/conversations` (historial + costo + % de acierto), `/chatbot/missed` (→ `/catalog/synonyms?nuevo=`), `/chatbot/config`.

#### Sesión 157 (2026-10-11) — Sinónimos de búsqueda de productos (Fase 1 del chatbot)
- Spec `docs/superpowers/specs/2026-10-11-sinonimos-busqueda-design.md`. Migración `20261011120000_search_synonyms` (aditiva; también en `fix-schema.sql`).
- **Modelo:** `SearchSynonym` (`terms[]` = lo que escribe el cliente, `matchTerms` = palabras EXACTAS que debe tener el nombre, `categoryIds[]` vacío = todas, `isActive`). `Product.searchKeywords` = palabras de las reglas activas que le tocan.
- **Mecanismo (opción A, en la BD):** el trigger `update_product_search_vector` recalcula `searchKeywords` solo en INSERT o si cambia `name`/`categoryId` (función `product_synonym_keywords`, config `simple` = palabra exacta: "pego" no toca "pega") y arma `searchVector` = nombre + códigos + keywords con `product_search_normalize`. Al crear/editar/activar/borrar reglas, `SearchSynonymsService.refreshKeywords` recalcula solo los productos afectados (vieja ∪ nueva definición). **Las búsquedas (POS, artículos, compras, ajustes, conteos, exhibición, portal) no cambiaron.**
- **Fracciones:** el índice guarda `3/8` como `3 8 3f8`; `productSearchTsQuery` convierte "3/8" → `3f8`. "1/2" ya no trae "2 X 1"/"12"; escribir "1 2" sigue igual. Verificado: 137 búsquedas antes/después en copia de la grande, 0 resultados perdidos salvo ruido de fracciones.
- **API** `/search-synonyms` (permiso `catalog`): GET (con `productCount`), POST `preview`, POST, PATCH, DELETE, POST `activate` (lote). **Pantalla** `/catalog/synonyms` (Catálogo → Sinónimos de búsqueda) con pestañas Pendientes/Activas/Todas, activar en lote y vista previa en vivo. Ficha de producto: "También se encuentra como".
- **Tienda:** el snapshot exporta `keywords` por producto (el buscador de la tienda aún no lo usa).
- **Carga inicial:** `deploy/synonyms/initial-synonyms.json` (106 reglas, entran PENDIENTES) + `build-synonyms-sql.js` (genera SQL idempotente; resuelve categorías por nombre y omite reglas cuyas categorías no existan).

#### Sesión 152 (2026-10-02) — Reporte "Margen de ganancia" alineado al KPI Ganancia del dashboard
- `reports.service.profitMargin()` ahora replica `dashboard.service.getProfit()`: ingreso **neto de IVA** siempre, **resta devoluciones** (NCV, costo histórico o efectivo con brecha) y **excluye empresas del grupo**. Antes sumaba el IVA y no restaba devoluciones ni grupo → no cuadraba con el dashboard. Corrige también el PDF. Verificado vs `getProfit` en datos reales: diff 0.
- **Regla de negocio reforzada:** el total del reporte profit-margin debe coincidir con el KPI "Ganancia" del dashboard para el mismo rango.
- Botón **"¿Cómo se calcula?"** en `/reports/profit-margin` (reutiliza `MetricsHelpButton`; sección "Reporte de margen de ganancia" en `metrics-help.ts`). **Sin migraciones. Pusheado (`58e213a`), sin desplegar.**

#### Sesión 121 (2026-09-06) — Módulo "Pedidos a proveedor" (lista compartida compras↔ventas)
- Módulo **nuevo e independiente** (`modules/purchase-requests/` + página `/pedidos`) para que ventas consulte lo que compras ya pidió al proveedor. **No** es la factura de compra: no mueve inventario, costos ni CxP.
- Tabla plana `SupplierOrderItem` (migración `20260906120000_supplier_order_items`, idempotente); carga desde Excel (formato `CODIGO/CANTIDAD/COSTO/DESCRIPCION`) con preview, registro manual, `observation` editable, buscador y tabs `Todos/En tránsito/Recibidos`.
- Al procesar una FC, hook **defensivo** marca recibido el pedido pendiente más antiguo (FIFO) que coincida por `supplierRef`→`code`, con la cantidad de la factura. Permiso nuevo `pedidos` (ver = compras+ventas; editar = compras/supervisión/admin), habilitado por la propia migración. **Sin desplegar.**

#### Sesión 2026-07-28 — Factura de compra: columna "Costo ant. $" junto a Precio USD
- Nueva columna **"Costo ant. $"** en la tabla de ítems de la factura de compra, a la derecha de "Precio USD", en crear (`purchases/new/page.tsx`) y editar (`purchases/[id]/edit/page.tsx`). Muestra el costo actual del producto en dólares (`product.costUsd`, el costo previo a esa compra), **siempre en USD** aunque la factura esté en Bs; solo lectura, `-` sin producto. Campo `previousCostUsd` en `FormItem` poblado al seleccionar/crear/editar producto; en editar se lee de `item.product.costUsd` del detalle (ya venía en `includeDetail`). **Sin backend ni migraciones.**
- **Deploy:** solo en `total` (commit `7383d48`, verificado). **PENDIENTE** en `inversiones` (grande), `eltrebol` (chica) y `totalturen`.

#### Sesión 69 (2026-07-11) — Agilizar facturación: F9 cobra, duplicar factura, devolución completa/parcial
Tres mejoras de flujo:
- **POS: tecla F9 abre el cobro** (`sales/pos/page.tsx`). Helper `openPayModal()` + listener global; no aplica a SELLER, carrito vacío ni con otro modal/proceso abierto. Los botones "Cobrar" (móvil + escritorio) lo reusan; el de escritorio muestra badge **F9**.
- **Duplicar factura**: `POST /invoices/:id/duplicate` (backend) reusa `create()` con ítems **sin `unitPrice`** → precio **actual** (`priceDetal`) y estado **PENDING** (seleccionable en POS), conserva cliente/vendedor, no copia descuento por línea. Opción "Duplicar factura" en el menú "Más acciones" del detalle → redirige a la nueva pre-factura.
- **Nota de crédito de venta/compra: toggle "Parcial / Completa"** (`credit-debit-notes/new`). "Completa" autorellena cada línea con la cantidad disponible y bloquea inputs (mismo patrón del IGTF, que sigue forzando completa). Puro frontend.
- **POS: divisor arrastrable entre productos y cobro** (`sales/pos/page.tsx`). El panel de cobro deja de ser fijo (`lg:w-[420px]`); se arrastra un divisor (pointer events, mouse+táctil), ancho persistido en `localStorage` por PC, doble clic resetea. Mín 360px / máx dejando sitio al panel de productos. Solo escritorio ≥1024px.
- **Fix raíz `/`** (`app/page.tsx`): redirigía siempre a `/login`, botando al usuario con sesión abierta. Ahora `redirect('/dashboard')` y el middleware decide (sin token → login, `mustChangePassword` → cambio de clave, con token → dashboard por rol).
- **CxC nueva: crear/editar clientes inline** (`receivables/new` + nuevo `components/customer-form-modal.tsx`). Modal reutilizable espejo de `supplier-form-modal` (documento V/E/J/G/C/P + SENIAT, teléfono/email/dirección, cupo/días de crédito, contribuyente especial, empresa del grupo, aviso de duplicado). Botones "Nuevo/Editar" junto al selector de Cliente; al guardar refresca la lista y selecciona. **Respeta el permiso de crédito** (`canEditCredit` = ADMIN o `MANAGE_CUSTOMER_CREDIT`): deshabilita Cupo/Días/Autorizado-por + aviso, valida cupo>0 → días y autorizado obligatorios (igual que el form original y el backend).
- **CxP nueva: crear/editar proveedores inline** (`payables/new`), reutilizando el `SupplierFormModal` de la compra. Botones "Nuevo/Editar" junto al selector de Proveedor; al guardar refresca y selecciona. (Los proveedores no tienen gateo de permiso de crédito.)
- **CxC nueva: retención de IVA sufrida** (`receivables/new` + `receivables.service`): opción "Crear retención IVA" (solo fiscal), simétrica a la CxP, con **% y N° de comprobante**. Crea una línea `isRetentionLine` negativa (`documentType 'RETENCION'`) en el libro de ventas con el N° del comprobante. Sin cambio de schema (usa `SalesBookEntry`). Caveat: solo declara al libro, no crea un `CustomerIvaRetention` neteable en el recibo (follow-up si se requiere).
- **CxC nueva: campo "Nro. Documento"** (número de factura manual): se guarda en `Receivable.documentNumber` (columna ya existente, sin migración) y se usa como número de factura en el libro de ventas (`invoiceNumber` + `affectedDocNumber` de la retención), con fallback al correlativo `CXC`.
#### Sesión 69b (2026-07-11) — Módulo "Por despachar" (comandas de retiro con despacho parcial)
Mercancía pagada que el cliente retira después, a veces por partes (bloques/cemento). Reemplaza el folder de tickets térmicos.
- **Schema:** `Dispatch` (1×factura, DSP-XXXX, status auto, `scheduledDate`, contacto/tel editable) · `DispatchItem` (producto + zona + cant. facturada/despachada acumulada) · `DispatchDelivery` (historial de cada retiro). Migración `20260711180000_dispatch_module` + `fix-schema.sql`. **No toca inventario** (stock ya salió al cobrar; es logístico).
- **Backend `DispatchModule`** (`@RequireModule('commands','inventory')`): crear por N° factura (valida pagada, sin servicios, zona por categoría→printArea), lista + búsqueda, vista por artículos de zona (`/dispatches/items`), despacho parcial (`/:id/deliver` acumula `quantityDelivered` + crea `DispatchDelivery`), cancelar.
- **Frontend `/dispatch`** (sidebar COMANDAS): crear (textbox factura), tabs Comandas / Todos / por zona, modal con edición de fecha/contacto, despacho parcial e historial de retiros.

- **Dashboard: KPIs contado vs crédito** (`dashboard.service` `getSalesByPaymentType` + `dashboard/page`): 2 KPIs con ventas de contado y a crédito (monto + N° facturas + Bs, vs período anterior), por `Invoice.paymentType`. Grilla de KPIs a 8 tarjetas (`lg:grid-cols-4`).
- **Dashboard gerencial: KPIs Cashea/Crediagro + línea de facturas** (`dashboard.service` + `dashboard/page`): 2 KPIs nuevos con el monto facturado por Cashea y Crediagro (backend `getFinancingSales` suma pagos por método, con vs período anterior; grilla 4→6). La gráfica de ventas por hora/día suma una 2da línea con la cantidad de facturas (`ComposedChart`, eje derecho; el backend ya devolvía `count`).
- **Dashboard gerencial: KPI "Clientes nuevos" + drill-down** (`dashboard.service` `getNewCustomers` + `gerencial-client`): tarjeta con clientes creados en el período (excluye empresas del grupo, respeta el rango día-Caracas por `createdAt`) con desglose "X compraron (%) · Y sin comprar" (comprado = ≥1 factura `PAID/PARTIAL_RETURN/RETURNED`, vía filtro de relación `some`/`none` — sin listas de IDs, escala sin romper el límite de bind-vars). Es **clickeable** → `/sales/customers` filtrado. La lista de clientes (`customers.service.findAll` + controller) acepta `createdFrom`/`createdTo` (anclados a Caracas) y `purchased=true|false`; en la UI se muestra un chip del rango + sub-filtro **Todos / Ya compraron / Sin comprar** para ver quiénes no han comprado.
- **Dashboard gerencial: botón "¿Cómo se calcula?"** (`gerencial-client` + `metrics-help-modal` + `lib/metrics-help.ts` `DASHBOARD_HELP`): glosario por secciones de cómo se calcula cada KPI (qué facturas/fechas toma, qué resta, advertencias). Mantenerlo sincronizado con `dashboard.service.ts`.
- **Dashboard gerencial: KPI Ganancia anclado a la factura** (`dashboard.service.getProfit`): mismo universo que Ventas (neto) — facturas PAID/PARTIAL_RETURN/RETURNED del período sin grupo, menos la ganancia de SUS NCV (sin importar la fecha de la NC). Margen = ganancia ÷ ventas sin IVA (sin grupo, netas de devoluciones).
- **Reporte "Costo de movimientos de stock": Total del grupo** (`stock-movements.service.getCostReport` → `totalGroupCost`, PDF): costo de los movimientos de facturas/NC de venta a clientes empresa del grupo.
- **Proveedores inactivos** (`suppliers.service.findAll` respeta `isActive`): solo activos para crear compras, gastos y CxP; al editar se muestra el ya asignado ("— inactivo"); listados y filtros muestran todos; el auto-match de la importación con IA solo usa activos.
- **Bitácora de costos y precios** (`ProductPriceLog` + trigger `product_price_log_trg` + `common/price-audit.ts` + módulo `price-log` + `/inventory/price-log` + pestaña "Historial de precios" en la ficha): todo cambio de costo/precios/% ganancia/precio manual queda registrado con usuario, origen (ficha, compra FC, ajuste masivo, brecha global/categoría, importación, integración, traslado, reemplazo, creación o "directo en BD") y antes/después. **Todo `product.create/update` que toque esos campos debe llevar `...priceAudit(userId, origen, ref)`**; si no, el cambio sale como "Directo en base de datos". Permiso `bitacora-precios`. (Sesión 162)
- **Compras: productos desactivados en el buscador** (`products.service.search(q, includeInactive)` + `?includeInactive=1` en `purchases/new` y `purchases/[id]/edit`): la búsqueda de artículos de la factura de compra lista también los inactivos, al final y en gris con la alerta "DESACTIVADO · existe en el sistema, actívalo para poder comprarlo"; no se pueden seleccionar (clic ni Enter) hasta activarlos en Catálogo. Evita crear duplicados de productos que ya existen. El resto de búsquedas (POS, bot, importación IA) sigue solo con activos. (Sesión 162)
- **Compras: estado de devolución** (`PurchaseOrder.returnStatus` NONE/PARTIAL/TOTAL + `credit-debit-notes.service.recalcPurchaseReturnStatus`): se recalcula al confirmar o eliminar una NCC de mercancía; listado y detalle de compras muestran Dev. Parcial / Devuelta en vez de Procesada y el filtro tiene esas opciones. Va aparte de `status` porque retenciones y validaciones exigen PROCESSED. (Sesión 179)
- **Incidencias por departamento** (`IncidentDepartment` + `User.incidentDepartmentId` + `departmentId` en `Incident`/`IncidentType`, `incidents.service.getScope`, `/incidents/departments` solo ADMIN): cada departamento tiene roles miembros, usuarios miembros y departamentos que también lo ven (solo lectura). Listado, resumen y reportes respetan ese alcance; se registra solo en un departamento propio con tipos de ese departamento; ADMIN ve todo. Lo existente quedó en Seguridad. (Sesión 179)
- **Crear producto: sugerencia de nombre (plantilla)** (`components/product-name-suggest.tsx` + `product-form-modal` + `catalog/products/new`): el campo Nombre autocompleta desde productos existentes (reusa `/products?search=`); al elegir copia nombre + categoría, IVA, ganancias, brecha y unidades como plantilla (editable). Estandariza nomenclatura y ayuda a la búsqueda. Solo en modo crear. Puro frontend.
- **Recibo de cobro: cruce a cero** (`receipts/new` + `receipts.service` + schema): cruzar una factura con su devolución (neto = 0) ya se puede procesar. `ReceivablePayment.methodId`/`PayablePayment.methodId` pasan a **nullable** (migración `DROP NOT NULL`); `post()` pasa `methodId || null`; el frontend, si el neto es cero, postea directo con `payments: []` (sin modal, no toca caja). El arqueo no se afecta (lee `receiptPayment`).

#### Sesión 69 (2026-07-11) — Libro mayor de caja (CashLedger): tabla madre del arqueo
Raíz del descuadre: el arqueo sumaba de **3 fuentes** con 2 mecanismos de atribución (ventas por `cashRegisterId`+ventana de tiempo; el resto por `cashSessionId`). Solución: una **tabla madre** donde cae cada línea que toca caja (como `StockMovement` para inventario).
- **Schema:** `CashLedgerEntry` (`cashSessionId`, `direction` IN/OUT, `amountUsd/Bs`, `currency`, `exchangeRate`, `methodId?`, `isCash`, `sourceType`, `sourceId?`, `reason?`, `createdById?`) + enum `CashDir`. Migración `20260711220000_cash_ledger` (+ `CashMovement.isCash`, `CashRegister.showInPos`, `CompanyConfig.useCashLedger`, `Receivable/PayablePayment.methodId` nullable), todo espejado en `fix-schema.sql`.
- **Helper** `common/cash-ledger.ts` `writeCashLedger(tx, input)`: escribe **una fila dentro del `$transaction`** del documento origen. Lo llaman los 7 flujos: ventas (`SALE_PAYMENT` + `CHANGE` vuelto), recibos (`RECEIPT_COLLECTION/PAYMENT` + `REINTEGRO`), gastos (`EXPENSE`), anticipos cliente/proveedor, y movimientos manuales (`MANUAL`).
- **Bugs de caja arreglados de paso:** gasto tomaba moneda de `dto.amountUsd` sin importar el método → ahora `currency`/`isCash` salen de `method.isDivisa`/`isCash`; anticipos electrónicos (Zelle/transfer) ya **no** golpean la gaveta física (`isCash` del método); caja **"Administración"** (`showInPos=false`) que no aparece en el POS para anticipos electrónicos.
- **Arqueo detrás de flag:** `getSessionSalesData` calcula el esperado viejo (`cashExpectedUsdOld/Bs`, 3 fuentes) **y** el del ledger (`ledgerCashExpectedUsd/Bs` = apertura + suma filas `isCash` con signo). Si `CompanyConfig.useCashLedger` está ON, el ledger **es** el arqueo oficial (lo congela `closeSession` en el snapshot y el sobrante/faltante sale de él). Reversible al instante. Default OFF.
- **Reconstrucción/validación:** `backfillLedger(sessionId)` (idempotente, borra+regenera desde ventas/movimientos/recibos, reproduce el arqueo viejo por construcción) + `backfillAllOpenLedger()`. Página admin **`/cash/ledger`** ("Reconstruir y comparar"): backfill, tabla Actual vs Ledger (Cuadra/No cuadra), toggle del flag (solo si todo cuadra). Validado contra la data real de la grande: **10/10 sesiones cuadran, 0 descuadres**.
- **`/cash/movements`**: se agregaron los **vueltos** (filas `CHANGE`) que faltaban (924 vs 908).
- **Libro mayor (UI)** `/cash/ledger/entries` (sidebar CAJA): lista las filas reales del `CashLedgerEntry` con filtros (caja, cajero, origen, moneda, fechas, métodos, solo-efectivo), 4 KPIs de totales, paginado. Backend `GET /cash/ledger-entries` (+ totales por `groupBy`).
- **Reporte PDF** `GET /cash/ledger-entries-report` (`generateLedgerReport`): **agrupado por método de pago** (junta ventas/vueltos/cobros/pagos/gastos/anticipos/manuales del mismo método), total neto por método = ingresos − egresos (para el cuadre). Los movimientos manuales (sin método) se **fusionan al efectivo de su moneda** (Bs→EFECTIVO, USD→DOLAR, buscando el método `isCash` dinámicamente). Columnas idénticas a `movements-report` (`G_PAY_COLS`: Fecha/Caja/Cajero/**Factura/Cliente/Ref.**/USD/Bs), enriqueciendo cada fila por lotes desde su documento origen.

### Campaña de WhatsApp (Ses.168) — Ventas → Campaña WhatsApp
- **Propósito:** reactivar clientes por WhatsApp con mensajes personalizados por rubro/estado, enviados a mano (WhatsApp Web o app, sin API paga), y medir el efecto. Reemplaza la página local `Desktop/campana-whatsapp`.
- **Acceso:** módulo `campana-whatsapp` (asignable por usuario, `strictPermission`) + opt-in por empresa `CompanyConfig.whatsappCampaignEnabled` (solo la grande).
- **Backend** `modules/whatsapp-campaign`: clasificación (`segmentation.ts`: rubro por categoría + palabras clave, oficio si compró el rubro en 2+ días; segmento VIP/Frecuente/Recurrente/Ocasional; estado Activo ≤30 d / Enfriándose 31-60 / Inactivo >60) cacheada 30 min en memoria; plantillas por defecto en `templates.ts`. Tablas `WhatsappCampaignSend` (con `snapshot` del cliente al enviar), `WhatsappCampaignContact`, `WhatsappCampaignTemplate`.
- **Resultados:** conversión por ventana de días + grupo control (no contactados, mismo estado ese día) → compras atribuibles; desglose por plantilla/estado/usuario/día y lista de compradores (ordenada por compra más reciente, con fecha/hora de cada factura; Ses.183). La compra se atribuye al día del mensaje si cae dentro de la ventana.
- **Cotizaciones sin comprar (Ses.169):** pestaña por defecto. Última cotización de hace 1-7 días (sin convertir ni rechazar) de clientes sin factura cobrada posterior, nuevos (estado `Nuevo`) o existentes; en vivo (`quoteLeads`, fuera del cache). Plantilla `COTIZACION` con `{fecha} {productos} {monto} {cotizacion}`. Mientras está pendiente el cliente sale de Activos/Enfriándose. En Resultados va como estado `Cotización` con control propio (`quoteControl`: cotización pendiente ese día y sin mensaje).

### Módulo de Bancos (Ses.126) — libro banco + conciliación
- **Propósito:** rastrear el dinero que NO está en caja física (cuentas bancarias Bs/USD/Zelle). Módulo NestJS `bancos` (espejo de `divisas`), independiente. Acceso por permiso de rol `'bancos'`; **opt-in por empresa** con `CompanyConfig.bancosEnabled` (default **false**) que gatea los enganches automáticos.
- **Schema:** `BankAccount` (currency VES/USD, `accountType`, `openingBalance`/`openingBalanceBs`/`openingBalanceUsd`+`openingDate`) y `BankMovement` (`direction` IN/OUT, `amount`+`amountBs`+`amountUsd`, `type`, `reference`, `sourceType`/`sourceId`, `transferGroupId`, `reconciled`/`reconciledAt`/`reconciledById`/`statementDate`). `PaymentMethod.bankAccountId` (método electrónico → 1 cuenta fija). Migración idempotente `20260911150000_bancos_module`. Saldo actual = `openingBalance + Σ(IN−OUT)` (el saldo inicial NO es un movimiento).
- **Helper central** `common/bank-ledger.ts`: `writeBankMovement(tx, e)` (idempotente por `sourceType+sourceId+cuenta+monto`; los MANUAL no se deduplican) y `recordPaymentToBank(tx, opts)` (no hace nada si `bancosEnabled=false` o el método no tiene cuenta). Se llama **junto a cada `writeCashLedger`** en `invoices.pay` (`SALE_PAYMENT`), `receipts.post` (`RECEIPT_COLLECTION/PAYMENT`, independiente de sesión de caja), `expenses` y `customer/supplier-advances`. `invoices.updatePaymentMethods` borra/recrea los movimientos NO conciliados de la factura al editar método.
- **UI:** `/bancos` (resumen + aviso de métodos electrónicos sin cuenta), `/bancos/cuentas` (CRUD), `/bancos/[id]` (libro banco, movimiento manual, traspaso, conciliación check-off), selector de cuenta en `/settings/payment-methods`.
- **Aprobación de traspasos (Ses.148):** `BankAccount.requiresTransferApproval` (checkbox en la ficha). Un traspaso hacia esa cuenta crea la pata IN con `BankMovement.approvalStatus=PENDING` (NONE/PENDING/APPROVED/REJECTED) que **no suma al saldo** (`computeBalance`/`reconciledBalance`/saldo corriente del libro excluyen PENDING y REJECTED). En `/bancos/[id]` botones **Aceptar/Rechazar** que piden **clave dinámica** con permiso `APPROVE_BANK_TRANSFER` (`POST /bancos/movements/:id/approve|reject`); se registra `approvedById`, `approvedAt`, `approvalKeyName` y `approvalNote`. Rechazar marca ambas patas REJECTED (el dinero vuelve al origen, queda el rastro). No se pueden borrar ni conciliar legs pendientes/rechazados. `transferGroupId` ahora lleva `Date.now()` para ser único. Migración `20260929170000_bank_transfer_approval`.
- **Fuera de alcance:** reversas por devolución, importación de estados de cuenta, recarga histórica.

#### Sesión 69b — Alertas de Inventario + botón "¿Cómo se calcula?"
Pantalla nueva `/inventory/alerts` con 4 reportes (Agotados, Bajo mínimo, Sin rotación, Exceso) filtrables y exportables a Excel/PDF. El "stock muerto" se reclasificó por **antigüedad de la última compra** (StockMovement PURCHASE, fallback createdAt): <10 días Recién ingresado, 10-28 Nuevo sin rotación, >28 Stock muerto; una compra reciente reinicia el reloj. Botón "¿Cómo se calcula?" (modal reusable con glosario de fórmulas) en Alertas y en Análisis ABC. Umbrales fijos en código.
- **Backend:** `getInventoryAlerts` + `GET /inventory-analysis/alerts` + `/alerts/pdf` (`inventory-alerts-pdf.service.ts`). PDF en carta vertical, sin columna proveedor (código + Ref. Proveedor), altura de fila dinámica y paginación "Página X de Y".
- **Frontend:** `inventory/alerts/page.tsx`, `components/metrics-help-modal.tsx`, `lib/metrics-help.ts`, entrada en sidebar, botón en `purchases/analysis`.
- **Ajuste de precios por selección** (`/catalog/price-adjustment`): checkbox por artículo (default desmarcados) para ajustar solo los elegidos, no todo el filtro. Layout rediseñado (filtros arriba + tabla a ancho completo, sin paginación). Backend acepta `productIds` en `POST /products/price-adjustment`. Columna + filtro de Brecha (Sí/No); columnas de mayor reemplazadas por "P. sin IVA".
- **Dashboard del vendedor solo en %** (`/dashboard/seller`): el vendedor no ve montos en $; todo como % de su **meta mensual** (campo `Seller.monthlyGoalUsd`, editable por el vendedor vía `PATCH /dashboard/vendedor/meta`). El backend `getVendedor` devuelve solo porcentajes (ventas % de meta prorrateada por días, devoluciones % de ventas, top productos % de participación). Oculta ticket/pendientes/CxC/neto.

---

### FASE 1 — Fundación

#### Sesión 1 — Setup, Auth y Configuración Base
**Backend:**
- Scaffold monorepo pnpm + Turborepo
- Docker Compose (PostgreSQL 15 + Redis 7)
- NestJS base: main.ts (CORS, ValidationPipe, Swagger), AppModule
- PrismaModule/Service global
- AuthModule: login, refresh token, JWT strategy, get profile
- UsersModule: CRUD con roles, isActive, lastLoginAt
- CompanyConfigModule: GET y PATCH /config (singleton)

**Frontend:**
- Next.js 14 App Router base
- Layout autenticado con sidebar colapsable
- Página de login
- Middleware de autenticación (cookies httpOnly)
- Página de configuración básica de empresa

**Schema Prisma completo Fase 1:**
```prisma
model CompanyConfig {
  id                 String   @id @default("singleton")
  companyName        String   @default("Trinity")
  rif                String?
  address            String?
  phone              String?
  email              String?
  bregaGlobalPct     Float    @default(0)
  defaultWarehouseId String?
  invoicePrefix      String   @default("FAC")
  creditAuthPassword String?
  updatedAt          DateTime @updatedAt
  // exchangeRate NO se guarda aquí — se obtiene de la tabla ExchangeRate del día
}

model ExchangeRate {
  id          String             @id @default(cuid())
  rate        Float
  date        DateTime           @unique  // una tasa por día (solo fecha, sin hora)
  source      ExchangeRateSource @default(MANUAL)
  createdById String?
  createdAt   DateTime           @default(now())
}

enum ExchangeRateSource {
  BCV     // obtenida por scraping de bcv.org.ve
  MANUAL  // ingresada manualmente por el usuario
}

model User {
  id             String    @id @default(cuid())
  name           String
  email          String    @unique
  password       String
  role           UserRole
  isActive       Boolean   @default(true)
  mustChangePassword Boolean @default(true)
  lastLoginAt    DateTime?
  permissions    UserPermission[]
  createdAt      DateTime  @default(now())
  updatedAt      DateTime  @updatedAt
}

enum UserRole {
  ADMIN SUPERVISOR CASHIER SELLER WAREHOUSE BUYER ACCOUNTANT AUDITOR
}

model UserPermission {
  id            String        @id @default(cuid())
  userId        String
  permissionKey PermissionKey
  user          User          @relation(fields: [userId], references: [id], onDelete: Cascade)
  createdAt     DateTime      @default(now())
  @@unique([userId, permissionKey])
}

enum PermissionKey {
  OVERRIDE_PRICE
  RETURN_INVOICE
  CREDIT_NOTE_SALE
  DEBIT_NOTE_SALE
  RETURN_PURCHASE
  CREDIT_NOTE_PURCHASE
  DEBIT_NOTE_PURCHASE
}

model PrintArea {
  id          String     @id @default(cuid())
  name        String     // "Despacho Interno", "Despacho Externo", etc.
  description String?
  isActive    Boolean    @default(true)
  categories  Category[]
  createdAt   DateTime   @default(now())
  updatedAt   DateTime   @updatedAt
}

model Seller {
  id        String    @id @default(cuid())
  code      String    @unique  // auto-generado: VEN-001, VEN-002...
  name      String
  phone     String?
  isActive  Boolean   @default(true)
  userId    String?   @unique  // vínculo 1:1 con User
  user      User?     @relation(fields: [userId], references: [id])
  invoices  Invoice[]
  createdAt DateTime  @default(now())
  updatedAt DateTime  @updatedAt
}

model Category {
  id                  String     @id @default(cuid())
  name                String
  code                String     @unique  // "HER", "PLO", "ELE" — 3 letras, configurable
  lastProductNumber   Int        @default(0)  // correlativo por categoría, SELECT FOR UPDATE al crear producto
  commissionPct       Float      @default(0)  // % de comisión para vendedores
  printAreaId         String?    // área de impresión asignada
  printArea           PrintArea? @relation(...)
  parentId            String?
  parent              Category?  @relation("SubCategories", fields: [parentId], references: [id])
  children            Category[] @relation("SubCategories")
  products            Product[]
  createdAt           DateTime   @default(now())
  updatedAt           DateTime   @updatedAt
}

model Brand {
  id        String    @id @default(cuid())
  name      String
  products  Product[]
  createdAt DateTime  @default(now())
}

model Supplier {
  id             String          @id @default(cuid())
  name           String
  rif            String?
  phone          String?
  email          String?
  address        String?
  contactName    String?
  isRetentionAgent Boolean      @default(false)
  isActive       Boolean         @default(true)
  products       Product[]
  purchaseOrders PurchaseOrder[]
  createdAt      DateTime        @default(now())
  updatedAt      DateTime        @updatedAt
}

model Product {
  id               String    @id @default(cuid())
  code             String    @unique  // auto-generado: {categoryCode}{correlativo5digits} ej: HER00001
  barcode          String?   @unique
  supplierRef      String?   // código del proveedor
  name             String
  description      String?
  categoryId       String?
  category         Category? @relation(...)
  brandId          String?
  brand            Brand?    @relation(...)
  supplierId       String?
  supplier         Supplier? @relation(...)  // proveedor principal
  purchaseUnit     String    @default("UNIT")
  saleUnit         String    @default("UNIT")
  conversionFactor Float     @default(1)  // cuántas saleUnit por purchaseUnit
  costUsd          Float     @default(0)
  bregaApplies     Boolean   @default(true)
  gananciaPct      Float     @default(0)  // para precio detal
  gananciaMayorPct Float     @default(0)  // para precio mayor
  ivaType          IvaType   @default(GENERAL)
  priceDetal       Float     @default(0)  // calculado y guardado
  priceMayor       Float     @default(0)  // calculado y guardado
  minStock         Float     @default(0)
  isActive         Boolean   @default(true)
  // searchVector se maneja via trigger PostgreSQL
  stock            Stock[]
  movements        StockMovement[]
  purchaseItems    PurchaseOrderItem[]
  createdAt        DateTime  @default(now())
  updatedAt        DateTime  @updatedAt
}

enum IvaType {
  EXEMPT    // 0%
  REDUCED   // 8%
  GENERAL   // 16%
  SPECIAL   // 31%
}

model Warehouse {
  id         String  @id @default(cuid())
  name       String
  location   String?
  isDefault  Boolean @default(false)
  isActive   Boolean @default(true)
  stock      Stock[]
  movements  StockMovement[]
  createdAt  DateTime @default(now())
}

model Stock {
  id          String    @id @default(cuid())
  productId   String
  product     Product   @relation(...)
  warehouseId String
  warehouse   Warehouse @relation(...)
  quantity    Float     @default(0)
  updatedAt   DateTime  @updatedAt
  @@unique([productId, warehouseId])
}

model StockMovement {
  id            String        @id @default(cuid())
  productId     String
  product       Product       @relation(...)
  warehouseId   String
  warehouse     Warehouse     @relation(...)
  type          MovementType
  quantity      Float         // positivo = entrada, negativo = salida
  costUsd       Float?
  reason        String?
  reference     String?       // numero del documento (texto): PO-001, FAC-001, etc.
  sourceType    String?       // SALE_INVOICE | PURCHASE_ORDER | INVENTORY_ADJUSTMENT | INVENTORY_COUNT | CREDIT_DEBIT_NOTE | TRANSFER | REPLACEMENT
  sourceId      String?       // ID real del documento origen → link de auditoria desde el movimiento (solo movimientos nuevos)
  createdById   String
  createdAt     DateTime      @default(now())
}

enum MovementType {
  PURCHASE SALE ADJUSTMENT_IN ADJUSTMENT_OUT TRANSFER_IN TRANSFER_OUT COUNT_ADJUST
}

model PurchaseOrder {
  id                    String              @id @default(cuid())
  purchaseNumber        Int                 // correlativo numérico
  number                String              @unique  // FC-XXXXX
  supplierId            String
  supplier              Supplier            @relation(...)
  status                PurchaseStatus      @default(PENDING)
  supplierSerialNumber  String?             // serial proveedor
  supplierInvoiceNumber String?             // N° factura proveedor
  supplierControlNumber String?             // N° control proveedor
  invoiceDate           DateTime?
  receivedDate          DateTime?
  currency              String              @default("USD")
  exchangeRate          Float               @default(1)
  isCredit              Boolean             @default(false)
  creditDays            Int                 @default(0)
  discountGlobalPct     Float               @default(0)
  discountGlobalUsd     Float               @default(0)
  discountGlobalBs      Float               @default(0)
  subtotalUsd           Float               @default(0)
  subtotalBs            Float               @default(0)
  exemptAmountUsd       Float               @default(0)
  exemptAmountBs        Float               @default(0)
  taxableBaseUsd        Float               @default(0)
  taxableBaseBs         Float               @default(0)
  totalIvaUsd           Float               @default(0)
  totalIvaBs            Float               @default(0)
  surchargeUsd          Float               @default(0)
  totalSurchargeUsd     Float               @default(0)
  totalSurchargeBs      Float               @default(0)
  totalUsd              Float               @default(0)
  totalBs               Float               @default(0)
  retentionVoucherNumber String?
  applyIslr             Boolean             @default(false)
  islrRetentionPct      Float               @default(0)
  notes                 String?
  responsibleId         String?
  responsible           User?               @relation("PurchaseBills", ...)
  warehouseId           String?
  warehouse             Warehouse?          @relation("PurchaseBills", ...)
  processedAt           DateTime?
  items                 PurchaseOrderItem[]
  payables              Payable[]
  createdById           String
  createdAt             DateTime            @default(now())
  updatedAt             DateTime            @updatedAt
}

enum PurchaseStatus {
  PENDING PROCESSED CANCELLED
}

model PurchaseOrderItem {
  id              String        @id @default(cuid())
  purchaseOrderId String
  purchaseOrder   PurchaseOrder @relation(...)
  productId       String
  product         Product       @relation(...)
  quantity        Float
  costUsd         Float
  totalUsd        Float
  discountPct     Float         @default(0)
  discountUsd     Float         @default(0)
  discountBs      Float         @default(0)
  netCostUsd      Float         @default(0)
  netCostBs       Float         @default(0)
  receivedQty     Float         @default(0)
}

model Customer {
  id           String    @id @default(cuid())
  name         String
  documentType String    @default("V")  // V, E, J, G, C, P
  rif          String?
  phone        String?
  email        String?
  address      String?
  creditLimit  Float     @default(0)   // cupo en USD
  creditDays   Int       @default(0)
  isActive     Boolean   @default(true)
  invoices     Invoice[]
  createdAt    DateTime  @default(now())
  updatedAt    DateTime  @updatedAt
}

model Serie {
  id              String            @id @default(cuid())
  name            String            @unique  // "Serie VTA", "Serie NE"
  prefix          String            // "VTA", "NE", "VF"
  isFiscal        Boolean           @default(false)
  isVatExempt     Boolean           @default(false)  // fuerza IVA 0% en todos los documentos
  lastNumber      Int               @default(0)      // correlativo de numeracion
  isActive        Boolean           @default(true)
  cashRegisterId  String?           @unique          // relacion 1:1 con caja
  cashRegister    CashRegister?     @relation(...)
  invoices        Invoice[]
  creditDebitNotes CreditDebitNote[]
  retentionVouchers RetentionVoucher[]
}

model CashRegister {
  id                   String        @id @default(cuid())
  code                 String        @unique  // "01", "02", etc.
  name                 String
  isShared             Boolean       @default(false)  // cajas compartidas visibles para todos
  isActive             Boolean       @default(true)
  comPort              String?       // puerto COM para maquina fiscal
  fiscalMachineSerial  String?       // serial de la maquina fiscal
  serie                Serie?        // serie vinculada (fiscal, correlativo, prefix)
  sessions             CashSession[]
  invoices             Invoice[]
  createdAt            DateTime      @default(now())
  updatedAt            DateTime      @updatedAt
}

model CashSession {
  id                String        @id @default(cuid())
  cashRegisterId    String
  cashRegister      CashRegister  @relation(...)
  openedById        String
  openedBy          User          @relation("SessionOpenedBy", ...)
  closedById        String?
  closedBy          User?         @relation("SessionClosedBy", ...)
  openingBalanceUsd Float         @default(0)
  openingBalanceBs  Float         @default(0)
  closingBalanceUsd Float?
  closingBalanceBs  Float?
  expectedUsd       Float?        // snapshot del efectivo esperado al cerrar (por moneda)
  expectedBs        Float?
  differenceUsd     Float?        // descuadre persistido (contado - esperado)
  differenceBs      Float?
  status            SessionStatus @default(OPEN)
  notes             String?
  openedAt          DateTime      @default(now())
  closedAt          DateTime?
}

enum SessionStatus { OPEN CLOSED }

model Invoice {
  id              String        @id @default(cuid())
  // Formato: FAC-01-26-00000001
  // prefijo-codigoCaja-año-correlativo8digitos
  number          String        @unique
  fiscalNumber    String?       // número de impresora fiscal (campo separado)
  controlNumber   String?       // número de control SENIAT
  cashRegisterId  String
  cashRegister    CashRegister  @relation(...)
  customerId      String?
  customer        Customer?     @relation(...)
  status          InvoiceStatus      @default(PENDING)
  paymentType     InvoicePaymentType @default(CASH)
  type            InvoiceType        @default(SALE)
  subtotalUsd     Float         @default(0)
  ivaUsd          Float         @default(0)
  totalUsd        Float         @default(0)
  totalBs         Float         @default(0)
  exchangeRate    Float         @default(0)
  isCredit        Boolean       @default(false)
  creditDays      Int           @default(0)
  dueDate         DateTime?
  paidAt          DateTime?
  notes           String?
  items           InvoiceItem[]
  payments        Payment[]
  createdById     String
  sellerId        String?       // Seller que atendió la venta
  seller          Seller?       @relation(fields: [sellerId], references: [id])
  cashierId       String?       // User que cobró la factura
  cashier         User?         @relation("InvoiceCashier", fields: [cashierId], references: [id])
  createdAt       DateTime      @default(now())
  updatedAt       DateTime      @updatedAt
}

enum InvoicePaymentType { CASH CREDIT }
enum InvoiceStatus { PENDING PAID PARTIAL_RETURN RETURNED CANCELLED }
enum InvoiceType   { SALE DEBIT_NOTE CREDIT_NOTE }

model InvoiceItem {
  id                    String  @id @default(cuid())
  invoiceId             String
  invoice               Invoice @relation(...)
  productId             String
  productName           String  // snapshot del nombre
  quantity              Float
  unitPrice             Float   // precio al momento de la venta en USD (con IVA)
  ivaType               IvaType
  ivaAmount             Float
  totalUsd              Float
  unitPriceWithoutIva   Float   @default(0)  // precio base sin IVA
  unitPriceWithoutIvaBs Float   @default(0)
  costUsd               Float   @default(0)  // costo con brega para comisiones
  costBs                Float   @default(0)
}

model PaymentMethod {
  id                 String            @id @default(cuid())
  name               String            @unique
  isDivisa           Boolean           @default(false)  // denominado en USD (no = efectivo)
  isCash             Boolean           @default(false)  // efectivo fisico de gaveta (Efectivo USD/Bs) — se arquea
  createsReceivable  Boolean           @default(false)
  isActive           Boolean           @default(true)
  sortOrder          Int               @default(0)
  fiscalCode         String?
  parentId           String?           // self-referencing for groups/variants
  parent             PaymentMethod?    @relation("SubMethods")
  children           PaymentMethod[]   @relation("SubMethods")
  payments           Payment[]
  receivablePayments ReceivablePayment[]
  payablePayments    PayablePayment[]
}

model Payment {
  id          String        @id @default(cuid())
  invoiceId   String
  invoice     Invoice       @relation(...)
  methodId    String
  method      PaymentMethod @relation(...)
  amountUsd   Float
  amountBs    Float
  exchangeRate Float
  reference   String?
  createdAt   DateTime      @default(now())
}
```

**Seed datos iniciales:**
- Usuario admin@trinity.com / Admin1234! (ADMIN, mustChangePassword: false)
- Usuario seller@trinity.com / Seller1234! (SELLER, mustChangePassword: false)
- Usuario cashier@trinity.com / Cashier1234! (CASHIER, mustChangePassword: false)
- CompanyConfig con bregaGlobalPct: 0 (sin exchangeRate — viene de tabla ExchangeRate)
- 2 cajas: Caja 1 (código "01"), Caja 2 (código "02")
- Almacén por defecto: "Almacén Principal"
- Métodos de pago: Efectivo USD, Efectivo Bs, Punto de Venta (con variantes Banesco/Mercantil/Provincial), Pago Movil (con variantes Banesco/Mercantil), Zelle, Transferencia, Cashea, Crediagro
- 5 categorías de prueba con subcategorías
- 3 marcas de prueba
- 2 proveedores de prueba
- 10 productos de prueba con precios calculados

#### Sesión 2 — Catálogo de Productos
**Backend:**
- CategoriesModule: CRUD con soporte árbol 2 niveles (parent/children)
- BrandsModule: CRUD simple
- SuppliersModule: CRUD completo con datos fiscales
- ProductsModule:
  - CRUD con todos los campos
  - Trigger PostgreSQL para searchVector al crear/actualizar
  - GET /products con filtros: categoryId, brandId, supplierId, search (full-text), lowStock, isActive
  - GET /products/search?q= — búsqueda rápida para POS (retorna top 20 resultados)
  - POST /products/import — importación masiva desde JSON
  - Recálculo automático de priceDetal y priceMayor al guardar

**Frontend:**
- Sección CATÁLOGO en sidebar: Productos, Categorías, Marcas, Proveedores
- Página /catalog/products: tabla con filtros, búsqueda, paginación
- Modal crear/editar producto con todos los campos
- Vista de precio calculado en tiempo real mientras se edita ganancia%
- Página /catalog/categories: árbol de categorías con subcategorías
- Página /catalog/brands y /catalog/suppliers

#### Sesión 3 — Inventario y Almacenes
**Backend:**
- WarehousesModule: CRUD
- StockModule:
  - GET /stock?warehouseId&productId — stock por almacén o global
  - GET /stock/low — productos bajo mínimo
  - POST /stock/adjust — ajuste manual (SUPERVISOR aprueba si es salida)
- TransfersModule:
  - Correlativo `number` TRF-0001. Pagina de detalle `/inventory/transfers/[id]` y creacion en pagina propia `/inventory/transfers/new`. Al aprobar, los movimientos llevan `sourceType:'TRANSFER'` + `sourceId` (clicables desde Movimientos).
  - POST /transfers — crear solicitud (WAREHOUSE)
  - GET /transfers/:id — detalle
  - GET /transfers/:id/pdf — PDF de los artículos transferidos (origen → destino, firmas entregado/recibido; sin costos). Botón "PDF" en el detalle (Session 182)
  - PATCH /transfers/:id/approve — aprobar (SUPERVISOR)
  - PATCH /transfers/:id/cancel
- InventoryCountModule:
  - POST /inventory-counts — crear sesión de conteo
  - PATCH /inventory-counts/:id/items — ingresar cantidades contadas
  - GET /inventory-counts/:id/differences — ver diferencias
  - PATCH /inventory-counts/:id/approve — aprobar y ajustar stock (SUPERVISOR)
- StockMovementsModule: GET /stock-movements con filtros
- LabelsModule (ruta `/labels`): `POST /labels/pdf` genera etiquetas internas (sin precio) con codigo de barras Code128 (pdfkit + bwip-js). Una etiqueta por copia, pagina = tamano de la etiqueta (57x40mm default). Contenido: nombre, codigo, ref. proveedor.
- **Permisos**: ademas del permiso de seccion `inventory`, existe `inventory-consult` (acceso fino: solo "Consultar articulos" + "Etiquetas", de solo lectura). El backend bloquea las modificaciones de inventario con la guarda reutilizable `ModuleGuard` + `@RequireModule('inventory')` (respeta "Permisos por rol"). El sidebar y el middleware soportan permiso por item/ruta. Rol WAREHOUSE = solo consulta; AUDITOR = modifica.
- InventoryReplacementsModule (ruta `/inventory-replacements`): canje de un artículo por otro (ej. 2 rollos → 200 metros). Documento con correlativo REP-XXXX, cada línea = 1 sale ↔ 1 entra. Al procesar resta stock del que sale y suma al que entra (movimientos `REPLACEMENT_OUT`/`REPLACEMENT_IN` linkeados al documento). El costo del que entra se DERIVA del valor del que sale (valor sale / cantidad entra) y recalcula su precio; así los productos que solo entran por canje (metros) tienen costo y utilidad reales. Reporte PDF 2 columnas (SALIDA | ENTRADA) que se declara a administración; validación anti-robo por cantidades.

**Frontend:**
- Sección INVENTARIO en sidebar: Stock, Ajustes, Reemplazos, Transferencias, Conteo, Movimientos
- Vista de stock con columnas por almacén y total global
- Modal de ajuste con motivo y tipo (entrada/salida/corrección)
- Flujo de transferencia con estados visuales
- Página de conteo físico paso a paso
- Reporte valorizado al pie de la página de stock

#### Sesión 4 — Compras (rediseñado en Sesión 40 como Facturas de Compra)
**Backend:**
- PurchaseOrdersModule (ruta `/purchases`):
  - CRUD facturas de compra con numeración FC-XXXXX (correlativo SELECT FOR UPDATE)
  - Estados simplificados: PENDING → PROCESSED → CANCELLED
  - POST /purchases — crear factura con descuentos por línea, descuento global, recargos, totales fiscales precalculados
  - POST /purchases/:id/process — procesar: actualiza inventario, costos, precios, crea CxP si crédito
  - PATCH /purchases/:id/cancel — cancelar (solo PENDING)
  - GET /purchases/reorder-suggestions — productos bajo mínimo con historial
  - Campos fiscales precalculados: subtotal, exemptAmount, taxableBase, totalIva, totalSurcharge (USD + Bs)
  - Retenciones IVA (75% para agentes) e ISLR configurables
  - Comprobante ISLR con varios conceptos por factura (Sesión 187): `POST /islr-retention-vouchers/:id/lines` {baseLineId, islrRetentionTypeId, taxableBaseBs} agrega un concepto adicional (`isExtraConcept`) sobre el MISMO documento (FC o CxP) con base manual en Bs; `DELETE /islr-retention-vouchers/:id/lines/:lineId` lo quita. Permitido si está PENDIENTE o EMITIDO y aún no está en ningún recibo. Recalcula el total del comprobante; si ya está emitido, ajusta la fila ISLR del libro de compras (una fila por factura = suma de sus conceptos). El PDF muestra la fila adicional sin datos de factura; el XML del SENIAT lleva una fila por concepto con el Nº de factura.

**Frontend:**
- Sección COMPRAS en sidebar: Facturas de compra, Sugerencias de reorden, Análisis ABC
- Lista de facturas con badges de estado y acciones
- Formulario nueva factura: grid 3×4 header, items con descuento por línea, footer fiscal, modal precios
- Detalle con 3 tabs: Información, CxP, Notas Cr/Db
- Libro de compras fiscal actualizado con campos precalculados

#### Sesión 45 — Página de Inicio Roles Secundarios
**Backend:**
- GET /dashboard/home — info rápida por rol: tasa BCV, cajas abiertas (CASHIER), low stock (WAREHOUSE/AUDITOR), CxP vencidas (BUYER), CxC/CxP totales (ACCOUNTANT)

**Frontend:**
- Página de inicio (/dashboard/home): saludo, badge de rol, tasa BCV, grid de 4 accesos directos por rol, info rápida por rol
- Redirección completa: ADMIN/SUPERVISOR → gerencial, SELLER → vendedor, resto → home

#### Sesión 44 — Dashboard del Vendedor
**Backend:**
- GET /dashboard/vendedor?from&to — datos exclusivos del vendedor actual (ventas, pendientes, devoluciones, top productos, timeline, CxC)
- Busca Seller vinculado al userId del JWT, retorna 404 si no tiene vendedor asignado

**Frontend:**
- Dashboard vendedor (/dashboard/seller): mobile-first, saludo personalizado, selector periodo, 4 tarjetas KPI, gráfico ventas, CxC, top 5 productos
- Redirección automática: SELLER → /dashboard/seller

#### Sesión 43 — Dashboard Gerencial
**Backend:**
- DashboardModule: Endpoint GET /dashboard/gerencial?from&to con datos agregados
  - Ventas, devoluciones, ventas por vendedor, top 5 productos, resumen de caja, gastos, CxC, CxP
  - Comparación automática vs período anterior (vsLastPeriod)
  - Timeline inteligente: por hora (día único) o por día (rango)
  - CxC/CxP siempre retorna datos actuales independiente del período
  - Índices `Customer(createdAt)` + `Invoice(customerId)` (Sesión 168): sin ellos el KPI "Clientes nuevos" tardaba 20-45 s con stats viejas

**Frontend:**
- Dashboard gerencial (/dashboard): selector de período, 4 KPIs con comparación, CxC/CxP tiempo real
- Gráficos recharts: AreaChart ventas, BarChart top productos, BarChart comparativo ingresos/gastos
- Tabla vendedores con barras de progreso, resumen de caja con desglose por método
- Skeleton loading, estado de error con reintento

#### Sesión 42 — Comprobantes de Retención IVA
**Backend:**
- RetentionVouchersModule: Gestión de comprobantes de retención IVA (modelo RetentionVoucher)
  - GET /retention-vouchers — lista con filtros status, supplierId, from, to, paginación
  - GET /retention-vouchers/:id — detalle con relaciones
  - PATCH /retention-vouchers/:id/issue — emitir comprobante (crea línea en libro de compras)
  - PATCH /retention-vouchers/:id/cancel — anular comprobante (elimina línea del libro)
  - GET /retention-vouchers/:id/pdf — datos para PDF
- PurchaseOrdersService.process(): crea RetentionVoucher PENDING para proveedores agentes de retención
- Libro de compras: líneas de retención (isRetentionLine) solo aparecen cuando el comprobante es ISSUED

**Frontend:**
- Página de retenciones IVA (/purchases/retentions): contadores, filtros, tabla, modales de emisión/detalle
- Detalle de compra: sección de retención con botones Emitir/Anular según estado
- Libro de compras: líneas de retención diferenciadas visualmente (fondo púrpura, sin datos repetidos)
- Sidebar: entrada "Retenciones IVA" bajo COMPRAS

#### Sesión 41 — Libro de Compras con entradas editables y filtro por rango de fechas
**Backend:**
- PurchaseBookModule: CRUD de entradas del libro de compras (modelo PurchaseBookEntry)
  - GET /purchase-book?from&to — lista entradas filtradas por rango de fechas
  - POST /purchase-book — crear entrada manual
  - PATCH /purchase-book/:id — editar entrada (no afecta factura original)
  - DELETE /purchase-book/:id — eliminar entrada (solo ADMIN)
  - GET /purchase-book/pdf?from&to — datos para PDF con resumen fiscal
- PurchaseOrdersService.process(): auto-crea PurchaseBookEntry al procesar factura fiscal
- FiscalService.libroCompras(): lee desde PurchaseBookEntry

**Frontend:**
- Libro de compras rediseñado: date pickers desde/hasta, botones rápidos (este mes, quincena 1/2, mes anterior)
- Tabla editable con badges AUTO/MANUAL, modal edición/creación, fila de totales
- PDF con tabla + segunda página de resumen fiscal del período

#### Sesión 49 — Libro de Ventas editable, ticket de devolución y correcciones fiscales
**Backend:**
- SalesBookModule: CRUD de entradas del libro de ventas (modelo SalesBookEntry)
  - GET /sales-book?from&to — lista entradas filtradas por rango de fechas
  - POST /sales-book — crear entrada manual
  - PATCH /sales-book/:id — editar entrada (no afecta factura original)
  - DELETE /sales-book/:id — eliminar entrada (solo ADMIN)
  - GET /sales-book/pdf?from&to — datos para PDF con resumen fiscal
- InvoicesService.pay(): auto-crea SalesBookEntry al pagar factura fiscal
- print-receipt.ts: buildReturnReceiptText() + printReturnReceipt() para devoluciones no fiscales

**Frontend:**
- Libro de ventas rediseñado: date pickers desde/hasta, botones rápidos (este mes, quincena 1/2, mes anterior)
- Tabla editable con badges AUTO/MANUAL, modal edición/creación, fila de totales, IGTF
- PDF con tabla + segunda página de resumen fiscal del período
- credit-debit-notes/[id]: ticket térmico para devoluciones no fiscales via Trinity Agent
- Botón "Imprimir Ticket" para reimpresión manual de devoluciones no fiscales

#### Sesión 50 — Retenciones de IVA en ventas (retenciones sufridas de clientes)
**Backend:**
- CustomerIvaRetentionsModule: retenciones de IVA que clientes contribuyentes especiales aplican a facturas de venta (modelo CustomerIvaRetention, correlativo RVC-XXXX)
  - POST /customer-iva-retentions — crear contra factura (valida serie fiscal, IVA > 0, tolerancia ±1 Bs vs % teórico, suma ≤ IVA de la factura); acepta comprobante inline para reintegros
  - GET /customer-iva-retentions?status&search&from&to — listado con filtros
  - GET /customer-iva-retentions/pending-count — contador para alertas
  - PATCH /:id/voucher — registra comprobante de 14 dígitos y crea la línea del libro de ventas (isRetentionLine, comprobante en notes)
  - PATCH /:id/cancel — anulación (solo ADMIN, solo no aplicadas; borra la línea del libro)
- Customer.isSpecialTaxpayer: marca clientes que retienen IVA
- InvoicesService.pay(): auto-crea la retención al facturar a crédito a cliente especial (serie fiscal, IVA > 0, % de CompanyConfig.ivaRetentionPct)
- ReceiptsService: retenciones de clientes como documento cruzable en recibos de cobro (sign -1, itemType SALES_IVA_RETENTION); al postear se marca appliedAt; recibo de cobro con total negativo + sesión de caja genera CashMovement EXPENSE (reintegro)
- SalesBookService: las líneas de retención no suman a los totales del libro (no son débito fiscal)

**Frontend:**
- POS: toggle "Contribuyente especial" junto al cliente (persistente, oculto para el cliente default)
- Recibos de cobro: retenciones cruzables (moradas, signo −), aviso de reintegro cuando el total es negativo
- Página /sales/customer-retentions: tabs por estado, alerta de comprobantes pendientes con días transcurridos (rojo > 7), registro de comprobante con tolerancia, creación manual para reintegros, anulación

**Flujos:** (1) crédito: retención auto-creada se cruza con la CxC en el recibo y se cobra el neto; (2) reintegro: cliente pagó completo, trae comprobante, se crea la retención y un recibo negativo saca el dinero de caja; (3) alerta para exigir comprobantes no entregados

#### Sesión 56 — TXT SENIAT de retenciones de IVA (compras) y detalle en Bs
**Backend (`retention-vouchers`):**
- `RetentionVouchersService.generateRetentionTxt(from, to)` — genera el TXT de la declaración quincenal de retenciones de IVA para el portal SENIAT. Una fila por factura (`RetentionVoucherLine`) de comprobantes **emitidos** (status ISSUED) con fecha de factura en el rango. TAB-separado, 16 columnas, montos en Bs con punto decimal, codificación Windows-1252, saltos CRLF. Formato matcheado byte-a-byte contra `docs/screenshots/Facturacion.txt` (WenSoft).
  - Columnas: RIF agente · período AAAAMM · fecha AAAA-MM-DD · `C` · tipo doc (01) · RIF proveedor · N° factura · N° control · total · base · IVA retenido (75% = base×12%) · nota afectada (0) · N° comprobante (14 díg) · exento (total−base−IVA) · alícuota (16) · 0.
  - Helper `normalizeRif` (letra + 9 dígitos, sin guiones).
  - Notas (02/03) preparadas en el formato pero hoy los comprobantes solo se arman desde facturas → todas salen 01.
- Endpoint `GET /retention-vouchers/txt?from=&to=` → descarga `.txt`.

**Frontend:**
- `/purchases/retentions`: botón **"Exportar TXT SENIAT"** (usa el rango Desde/Hasta como quincena; descarga vía blob, sin abrir pestaña).
- `/purchases/retentions/[id]`: la tabla de facturas y los totales ahora se muestran en **Bs** (era USD), por ser documento fiscal. El PDF del comprobante ya estaba en Bs.

#### Sesión 55 — Exportar comisiones a PDF y reporte de todos los vendedores
**Backend:**
- `ReportsPdfService.generateCommissionPdf` — PDF individual del reporte de comisiones (KPIs, resumen por categoría con IVA Notas y Comisión USD, lista de facturas con marca de grupo). Usa PDFKit y los helpers existentes.
- `ReportsPdfService.generateCommissionAllPdf` — PDF consolidado: un bloque por vendedor (tabla de categorías + subtotal + nota de grupo) y **TOTAL GENERAL** al final.
- `SellersService.getAllCommissionReports(from, to)` — recorre los vendedores, reutiliza `getCommissionReport`, **solo incluye los que tuvieron ventas** y calcula gran total (Comisión + Base + IVA Notas).
- Endpoints en `SellersController`: `GET /sellers/:id/commission-report/pdf`, `GET /sellers/commission-report-all` y `GET /sellers/commission-report-all/pdf` (las rutas `commission-report-all` se declaran antes de `:id` para no ser capturadas).
- `ReportsModule` exporta `ReportsPdfService`; `SellersModule` lo importa.

**Frontend (`/reports/commissions`):**
- Botón **"Exportar PDF"** (abre el PDF del servidor según el modo).
- Filtro de vendedor con opción **"— Todos los vendedores —"**: tarjetas de gran total + por cada vendedor su Resumen por categoría (tabla extraída a componente reutilizable `CategoryBreakdown`). El modo individual queda igual.

**Nota:** desfase conocido de 1 centavo entre subtotal por vendedor y suma de categorías (round-then-sum); decidido dejarlo así.

#### Sesión 54 — IVA de notas en comisiones y empresas del grupo
**Backend (reporte de comisiones — `SellersService.getCommissionReport`):**
- Columna **IVA Notas** por categoría: suma el IVA (`InvoiceItem.ivaAmount`) de los ítems cuya factura tiene **serie no fiscal** (`Serie.isFiscal = false`). En series fiscales el IVA Notas es 0.
- **Cálculo de comisión** actualizado: `Comisión USD = (Base sin IVA + IVA Notas) × % categoría`. En series no fiscales el IVA es parte de la ganancia, por eso se suma a la base antes de aplicar el %.
- **Empresas del grupo:** nuevo campo `Customer.isGroupCompany`. Las facturas a clientes del grupo se **excluyen** de comisión, IVA Notas, total vendido y conteo; se reportan aparte (`totalGroupSoldUsd`, `groupInvoiceCount`) y cada factura trae `isGroup`. La evaluación es por el estado actual del cliente (recalcula el histórico).
- `CreateCustomerDto` acepta `isGroupCompany` (fluye a create/update vía `data: dto`).

**Frontend:**
- `/reports/commissions`: columna **IVA Notas** en "Resumen por categoría", tarjeta **"Vendido al grupo"** (no comisiona) y **badge "Grupo"** en la lista de facturas cobradas.
- Formularios de cliente (nuevo y edición): toggle **"Empresa del grupo"**.

**Migración:** `20260615120000_customer_is_group_company` (ADD COLUMN IF NOT EXISTS) + entrada en `deploy/fix-schema.sql`.

#### Sesión 5 — Ventas y POS
**Backend:**
- CustomersModule: CRUD con crédito
- InvoicesModule:
  - POST /invoices — crear pre-factura (SELLER) o factura directa (CASHIER/ADMIN)
  - PATCH /invoices/:id/approve — CASHIER toma pre-factura y cobra
  - POST /invoices/:id/pay — registrar pago (usa methodId en vez de enum):
    - Si paymentMethod.createsReceivable → crea CxC a la plataforma
    - Si isCredit → requiere creditAuthPassword, crea CxC al cliente
    - Descuenta stock automáticamente
    - Crea StockMovements tipo SALE
  - GET /invoices/pending — pre-facturas esperando cobro
  - PDF generation endpoint

**Frontend:**
- Sección VENTAS: Pre-facturas, Facturas, POS
- POS page: búsqueda rápida de productos (full-text + barcode scanner)
- Lista de pre-facturas pendientes para el cajero
- Modal de cobro con múltiples métodos de pago
- Modal de crédito con campo de clave de autorización
- Generación e impresión de PDF

#### Sesión 5b — Importación masiva de productos y corrección de códigos
**Backend:**
- Migración: agregar modelo PrintArea, agregar campos code, lastProductNumber, printAreaId a Category
- CRUD de PrintArea: GET/POST/PATCH/DELETE /print-areas
- Actualizar ProductsModule para generar código con formato categoryCode+correlativo5digits usando SELECT FOR UPDATE
- Migrar productos existentes: reasignar códigos PROD-001 al nuevo formato según su categoría
- POST /products/import — importación masiva desde JSON con campos completos:
  code (opcional, si no viene se auto-genera), barcode, supplierRef, name, description,
  category (busca por nombre o crea), subcategory, brand, supplier, purchaseUnit, saleUnit,
  conversionFactor, costUsd, gananciaPct, gananciaMayorPct, ivaType, minStock, bregaApplies
- Endpoint POST /products/import/validate — valida sin insertar, retorna preview de creados/saltados/errores

**Frontend:**
- Página /settings/print-areas — CRUD de áreas de impresión con nombre y descripción
- En modal de categorías: agregar campos código (3 letras, validación única) y selector de área de impresión
- Página /import — importación masiva con zona drag&drop, textarea para pegar JSON, botón Validar y botón Importar
- Reporte de resultado: creados, saltados (ya existían), errores con detalle

#### Sesión 5c — Ajuste masivo de precios ✅
**Backend:**
- GET /products/price-adjustment?categoryId&subcategoryId&brandId&supplierId&costMin&costMax — lista productos con filtros combinables, retorna id, code, name, costUsd, gananciaPct, gananciaMayorPct, priceDetal, priceMayor
- POST /products/price-adjustment — aplicar cambio masivo:
  - Body: filters (mismos que GET) + adjustmentType (REPLACE o ADD_SUBTRACT) + gananciaPct? + gananciaMayorPct?
  - REPLACE: reemplaza el porcentaje con el valor nuevo
  - ADD_SUBTRACT: suma o resta al porcentaje existente (puede ser negativo)
  - Recalcula priceDetal y priceMayor de todos los productos afectados
  - Crea registro en PriceAdjustmentLog para auditoría
  - Todo en transacción Prisma

Agregar modelo al schema:
```prisma
model PriceAdjustmentLog {
  id                String   @id @default(cuid())
  filters           Json     // los filtros aplicados
  adjustmentType    String   // REPLACE o ADD_SUBTRACT
  gananciaPct       Float?
  gananciaMayorPct  Float?
  productsAffected  Int
  createdById       String
  createdAt         DateTime @default(now())
}
```

**Frontend:**
- Página /catalog/price-adjustment — herramienta de ajuste masivo:
  - Panel de filtros: categoría, subcategoría, marca, proveedor, rango de costo
  - Botón "Ver productos afectados" → tabla preview con productos que serán modificados
  - Panel de ajuste: toggle REPLACE o SUMAR/RESTAR, campos ganancia detal% y mayor%
  - Preview en tiempo real del nuevo precio calculado en la tabla
  - Botón "Aplicar cambio" con modal de confirmación: "Se modificarán X productos. ¿Confirmar?"
  - Historial de ajustes masivos anteriores

#### Sesión 6d — Estados de factura en español y eliminación de pendientes
**Backend:**
- Cancel solo PENDING/DRAFT; PAID retorna 400 con mensaje de nota de crédito
- DELETE /invoices/:id para hard-delete de PENDING/DRAFT
- TODO: facturas PAID se cancelarán via Notas de Crédito

**Frontend:**
- Labels en español: En Espera, Procesado, Crédito, Cancelado
- Colores: amarillo, verde, azul, rojo
- Botón eliminar para pendientes, sin botón cancelar para pagadas

#### Sesión 7 — Cotizaciones ✅
**Backend:**
- QuotationsModule: CRUD completo con numeración COT-XXXX
- Conversión cotización → factura (obtiene tasa del día, crea factura con items)
- QuotationPdfService: PDF con pdfkit (header, items, IVA, totales)
- QuotationsCronService: cron diario — expira cotizaciones vencidas, cancela facturas PENDING de días anteriores
- ScheduleModule (@nestjs/schedule) para cron jobs
- **Enviar por WhatsApp (Ses.177, solo frontend):** botón en el detalle `/quotations/[id]`. Abre el chat del teléfono del cliente (wa.me en móvil, web.whatsapp.com en PC) con saludo + ítems + totales + vigencia escritos, y baja el PDF (USD con IVA) para adjuntarlo a mano: un enlace de WhatsApp no puede llevar archivos. Si el cliente no tiene teléfono válido, un modal lo pide y lo guarda en la ficha (`PATCH /customers/:id`). Normaliza a +58.

**Schema:**
```prisma
enum QuotationStatus {
  DRAFT SENT APPROVED REJECTED EXPIRED
}

model Quotation {
  id                  String          @id @default(cuid())
  number              String          @unique  // COT-0001
  customerId          String?
  customer            Customer?       @relation(...)
  status              QuotationStatus @default(DRAFT)
  subtotalUsd         Float           @default(0)
  ivaUsd              Float           @default(0)
  totalUsd            Float           @default(0)
  notes               String?
  expiresAt           DateTime
  convertedToInvoiceId String?
  items               QuotationItem[]
  createdById         String
  createdAt           DateTime        @default(now())
  updatedAt           DateTime        @updatedAt
}

model QuotationItem {
  id            String    @id @default(cuid())
  quotationId   String
  quotation     Quotation @relation(..., onDelete: Cascade)
  productId     String
  productName   String
  productCode   String
  quantity      Float
  unitPriceUsd  Float
  ivaType       IvaType
  ivaAmount     Float     @default(0)
  totalUsd      Float
}
```

**Frontend:**
- Página /quotations: tabla con filtros, modal detalle, acciones por estado, conversión a factura, PDF
- POS: botón "Guardar cotización" (FileCheck) para todos los roles
- Config: campo quotationValidityDays (días de validez)
- Sidebar: sección COTIZACIONES

---

### FASE 2 — Operaciones Completas

#### Sesión 6 — Caja y Arqueo ✅
#### Sesión 7 — CxC (Cuentas por Cobrar) ✅
#### Sesión 8 — CxP (Cuentas por Pagar) ✅
#### Sesión 9 — Documentos Fiscales Venezolanos ✅
#### Sesión 10 — Despachos
#### Sesión 11 — Dashboard Directivos ✅ (Sesión 43)
#### Sesión 12 — Gestión de Usuarios y Menú Colapsable ✅
#### Sesión 12b — Permisos por Rol Configurables desde UI con Redis Cache ✅

*(Detalle completo se define antes de cada sesión)*

**Módulos extra por usuario (Sesión 164):** `User.extraModules` (text[]) se SUMA a los módulos del rol, sin cambiarlo (ej. dar `chatbot` a un solo vendedor). Fuente única: `RolePermissionsService.getModulesForUser(userId, role)` = rol ∪ extra (caché Redis `user-extra-modules:<id>` 5 min, se invalida al editar el usuario). La usan `ModuleGuard`, login/refresh (payload del JWT → middleware web), `/auth/me` (menú) y los chequeos de crédito de clientes y tasa de cambio. NO usar `getModulesForRole` para decidir acceso de un usuario. UI: Usuarios → Editar → "Módulos extra solo para este usuario" (solo ADMIN edita usuarios). Lista de módulos compartida en `apps/web/src/lib/module-groups.ts`.

---

### FASE 3 — Inteligencia de Negocio

#### Sesión 13 — Despliegue en DigitalOcean ✅
#### Sesión 14 — IGTF y Estandarización de Montos en Bs ✅
#### Sesión 15 — UX Correctiva: Paginas dedicadas con Tabs ✅
#### Sesión 16 — Lazy Loading Tabs + Montos Bs estandarizados ✅
#### Sesión 26 — Recibos de Cobro/Pago con Diferencial Cambiario ✅
#### Sesión 35 — Manejo de vuelto en pagos USD ✅
#### Sesión 108 — Reporte "Stock a la fecha" + exportar Análisis de Inventario a PDF/Excel ✅
- Reporte **Stock a la fecha** (`/reports/stock-at-date`): stock histórico reconstruido al cierre de una fecha (stock actual − movimientos posteriores), con exportación **CSV y PDF**.
- **Análisis de Inventario** (`/purchases/analysis`): botones **Exportar Excel** (libro de 5 hojas: Resumen, ABC, Rotación, Rentabilidad, Sugerencias) y **Exportar PDF** (reporte completo landscape). Endpoints `inventory-analysis/export/(excel|pdf)`.

---

### FASE 4 — Automatización IA

#### Sesión 19 — Carga de Facturas por Foto/PDF con Claude Vision
#### Sesiones 20-22 — Por definir

---

### FASE 5 — Expansión
- Tienda online
- Chatbot WhatsApp
- CRM

#### Sesión 46 — POS Mobile-first y vistas responsive ✅
- POS mobile con dos vistas (busqueda/carrito) en mismo URL, deteccion <768px
- Bottom navigation mobile con links por rol (SELLER/CASHIER/ADMIN/SUPERVISOR)
- Listas de facturas, cotizaciones y clientes con cards en mobile
- Modales full-screen en mobile, centrados en desktop
- Layout responsive con padding adaptativo
- Ses.150: mismo patrón (tabla `hidden md:table` + tarjetas `md:hidden`) en /rrhh/notificaciones, /bancos, /bancos/cuentas, /bancos/[id] y /settings/users
- Ses.154: en /rrhh/notificaciones, el modal "Nueva notificación" es full-screen en el teléfono (cabecera y botones fijos) y usa `EmployeePicker` en vez del `<select multiple>` nativo:
  - Buscador sin tildes por nombre o código.
  - Chips de departamento y "Marcar/Desmarcar los N visibles".
  - Filas tocables completas; los elegidos quedan arriba como etiquetas con ✕.
  - El botón dice "Enviar a N".
  - "A un empleado" usa el mismo selector con selección única.
  - `onChange` recibe un updater para que varios toques rápidos no se pisen.
- Ses.191: las notificaciones de RRHH aceptan **adjuntos (fotos y PDF)** en la tabla `NotificationAttachment`:
  - Son públicos en Spaces, bajo `notifications/<id>/`, como los adjuntos de compras. Sirven para invitaciones y afiches, no para documentos privados.
  - API: `NotificationAttachmentsService` con `POST/DELETE /notifications/:id/attachments`. Máximo 10 por notificación. Fotos → WebP; PDF tal cual, hasta 10 MB.
  - El detalle del emisor y `me/inbox` devuelven los adjuntos con `thumbUrl/fullUrl`.
  - Web: el formulario sube los archivos después de crear la notificación. En el detalle se pueden agregar y eliminar.
  - Mi Perfil los muestra con `NotificationAttachmentsView` (`components/notification-attachments.tsx`).

### FASE 6 — Integraciones de Hardware y POS Avanzado
- **POS Electron + Máquina Fiscal:** Migrar el POS a Electron para acceso nativo a puertos COM. El agente Electron se comunica con la máquina fiscal por puerto COM, recibe el número fiscal y lo guarda en Invoice.fiscalNumber. También habilita modo offline con sincronización posterior
- **Agente local COM (fase previa a Electron):** Pequeño programa instalado en cada PC de caja que actúa como puente WebSocket entre el navegador y el puerto COM de la máquina fiscal
- Las devoluciones siempre deben procesarse en la misma caja/máquina fiscal que emitió la factura original

---

## Decisiones Técnicas Importantes

**Precios:** Siempre en USD en la DB. Se muestran en USD y Bs. A partir de Sesion 14 se guardan montos en Bs en Invoice, InvoiceItem y Payment para precision historica (tasa del dia de la factura).

**Tasa de cambio BCV:**
- Se guarda en tabla `ExchangeRate` — una entrada por día con su fecha
- `CompanyConfig` NO tiene campo `exchangeRate` — siempre se consulta la tabla
- Al abrir el sistema, si no existe tasa para hoy → banner prominente bloqueante: "No hay tasa BCV registrada para hoy. Ingresa la tasa antes de facturar"
- Solo ADMIN puede registrar o editar tasas
- Fuente: scraping de bcv.org.ve o ingreso manual

**Reglas de uso de tasa en documentos:**
- **Facturas de venta:** tasa del día actual al momento de crear. No se puede cambiar fecha ni tasa. Se guarda en el campo `exchangeRate` de la factura y es inmutable
- **Órdenes de compra:** el usuario puede cambiar la fecha (para registrar facturas de días anteriores). Al cambiar la fecha el sistema busca automáticamente la tasa de ese día en `ExchangeRate`. Si no existe tasa para esa fecha → aviso: "No hay tasa registrada para el día seleccionado. Ingresa la tasa primero"
- **Reportes históricos:** cada documento usa su propia tasa guardada, nunca recalculan con tasa actual
- **Vista en tiempo real (precios, stock valorizado):** usa la tasa del día actual

**Búsqueda:** PostgreSQL tsvector con trigger automático. Búsqueda por nombre, código, barcode, referencia proveedor.

**Plataformas de financiamiento (Cashea/Crediagro):** Son métodos de pago con `createsReceivable: true` en la tabla PaymentMethod. Al cobrar con ellos se crea CxC automáticamente. Para agregar nuevas plataformas basta crear un nuevo método con ese flag activado desde /settings/payment-methods.
- **Análisis `/receivables/platforms`** (`platformAnalytics`): cada tarjeta muestra 4 KPIs que siguen el rango de fechas elegido.
  - **Base común:** Facturado, Financiado y Cuota inicial salen del MISMO conjunto, las CxC de la plataforma por `createdAt` con su factura en cualquier estado, INCLUIDAS las RETURNED (cambios de producto). Por eso **Facturado = Financiado + Cuota inicial** al centavo, y financiado% + inicial% = 100%, calculados sobre el facturado.
  - **Facturado total:** valor completo de esas facturas; una CxC sin factura cuenta su propio monto.
  - **Facturas con la plataforma / total de facturas de la empresa:** el total de la empresa usa PAID/PARTIAL_RETURN por `paidAt`, así que el % de peso puede diferir mínimamente por las devueltas.
  - **Financiado:** Σ CxC.
  - **Cuota inicial:** `initialUsd/Bs` = total de la factura − lo financiado en ella.
  - **Porcentajes:** se muestran en etiquetas de color (azul facturas, ámbar financiado, verde cuota inicial).
- **Devoluciones con plataforma:** si se devuelve una factura pagada con Cashea/Crediagro, la CxC de la plataforma **se deja abierta a propósito**. En la práctica es un cambio de producto: se re-factura usando el saldo a favor y la plataforma igual cobra al cliente. No es un bug; esas CxC cuentan como financiado y pendiente.

**Traslados entre empresas socias (`/catalog/partner-transfers`, `integration/partner-transfers.service`):**
- **Pares conectados:** total↔totalturen y aceros↔acerosmayor (env `PARTNER_API_URL`). El cambio debe desplegarse en AMBOS lados de cada par.
- **Snapshot de cada ítem:** `{code, name, quantity, unitCost, baseCost?}`.
  - `unitCost` es costo o costo + brecha, según `costBasis`; valora la CxC/CxP y los movimientos de inventario.
  - `baseCost` (Ses.154) es el `costUsd` puro del que envía, sin redondear. Viaja tanto al enviar como al aprobar una solicitud.
- **Tomar costos del socio al recibir:**
  - `GET transfers/:id/cost-preview` devuelve los productos cuyo `baseCost` difiere del costo local, con el precio detal/mayor recalculado (misma fórmula que procesar compra, mantiene el % de ganancia).
  - La pantalla muestra esa tabla con colores (rojo sube, verde baja) y las opciones "Sí, tomar costos y recibir" o "No, solo recibir".
  - Con `applyPartnerCosts: true`, `receive` actualiza costo y precios en la misma transacción (usando el mismo cálculo que la vista previa).
  - **Costo manual:** no se toca. **Precio manual:** cambia el costo pero conserva el precio.
  - Los traslados sin `baseCost` (viejos, o de un socio sin esta versión) se reciben como antes, sin la pantalla.

**Etiquetas (`/inventory/etiquetas`, módulo `labels`):** dos pestañas.
- **Productos:** etiqueta interna con código de barras (`POST labels/pdf`).
- **Cajas por cliente** (Ses.154, `POST labels/boxes/pdf`, componente `box-labels.tsx`): marca las cajas de las ventas al mayor que van juntas en un camión.
  - **Etiqueta:** "CAJA n/N" invertido arriba a la derecha y referencia + fecha a la izquierda. Debajo, el CLIENTE grande (auto-ajuste) y el RIF, una línea y el contenido. Al pie, la dirección opcional.
  - **Cliente:** se carga buscando por N° de factura o nombre del cliente (trae RIF con `documentType` y dirección), o se escribe a mano.
  - **Cajas:** filas de contenido × cantidad de cajas, numeradas en un solo correlativo.
  - **Fecha:** la arma el frontend en hora local.
  - **PDF:** texto libre, no toca la BD; tope de 500 cajas por lote.
  - **Vista previa EXACTA:** se pide el PDF real con `previewOnly: true` (solo la 1ra etiqueta, con la numeración real) y se dibuja con pdf.js (`pdfjs-dist`, import dinámico). La vista previa y "Generar PDF" usan el mismo `buildPayload`.
  - **Worker de pdf.js:** se sirve desde `public/pdfjs/pdf.worker-<version>.min.mjs`, porque empaquetarlo rompe `next build` en Next 14 (el minificador no lo parsea). Está excluido del `matcher` del middleware. **Al actualizar `pdfjs-dist`, copiar el worker nuevo con su versión.**
  - **Ajuste de letra (`fit`):** exige que entre a lo alto, en máx. N líneas (nombre 2, contenido 3; +1 si ni al mínimo cabe) Y que la palabra más larga quepa a lo ancho, para que pdfkit no parta palabras. La línea de factura/fecha se achica a una sola línea (en pdfkit, `lineBreak:false` con `width` igual salta de línea).

**Crédito a clientes:** Requiere `creditAuthPassword` (bcrypt). Al aprobar → crea CxC, descuenta cupo.

**Transferencias:** WAREHOUSE crea → SUPERVISOR aprueba → stock se mueve en transacción Prisma.

**Conteo físico:** Sesión de conteo con diferencias. SUPERVISOR aprueba → ajuste automático con StockMovement tipo COUNT_ADJUST.

**Fechas y timezone (Caracas vs UTC):** El servidor corre en UTC pero el negocio opera en Caracas (America/Caracas, UTC-4, sin horario de verano). **PROHIBIDO** calcular "hoy"/rangos con `new Date()` + `setUTCHours(0/23)`: a las 8 PM Caracas ya es medianoche UTC, así que lo de la noche cae en el día siguiente (bug del dashboard "ventas de hoy mezcladas con las de ayer" + lookups de "tasa de hoy" que fallan de noche; arreglado a nivel de toda la API en la Sesión 65). Usar SIEMPRE el helper `apps/api/src/common/timezone.ts`:
- `caracasDayStart(input?)` / `caracasDayEnd(input?)` → límites UTC de un día-calendario Caracas, para rangos sobre campos **TIMESTAMP** (`createdAt`, `paidAt`, `openedAt`, `postedAt`, `documentDate`)
- `caracasDateKey(input?)` → medianoche UTC de la fecha-Caracas, para lookups de **`ExchangeRate.date`** y comparaciones "hoy" contra campos date-only
- `caracasToday()` / `caracasParts(date)` → fecha de hoy en Caracas y agrupación de timelines por hora/día
- **NO anclar a Caracas** los rangos sobre campos **date-only** guardados a medianoche UTC (libros fiscales `date`, `invoiceDate`, `dueDate` en rangos, `reportDate`, `voucherDate`): son timezone-independientes y romperían los reportes contables. El único `@db.Date` real del schema es `ExchangeRate.date`.

**Numeración de documentos por Serie:** Formato `VTA-26-00000001`:
- `VTA` = prefijo de la Serie (configurable por serie: VTA, NE, VF, etc.)
- `26` = año de emisión (2 dígitos, solo informativo)
- `00000001` = correlativo de 8 dígitos en `Serie.lastNumber`, nunca reinicia, continuo de por vida de la serie
- El incremento usa `SELECT FOR UPDATE` en transacción Prisma para evitar duplicados en concurrencia
- Cada serie tiene su secuencia independiente
- Las notas de crédito/débito de venta heredan la serie de la factura padre
- Campo `fiscalNumber` separado en Invoice para el número de impresora fiscal

**Serie:** Centraliza la configuración de documentos fiscales:
- `isFiscal`: determina si los documentos se imprimen por la máquina fiscal y van al libro de ventas
- `isVatExempt`: si es true, fuerza IVA 0% en todos los items del documento independientemente de la configuración del producto
- `lastNumber`: correlativo compartido por todos los documentos de esa serie
- Relación 1:1 con CashRegister — una caja solo puede tener una serie
- Series actuales: Serie NE (no fiscal, Caja Notas), Serie VTA (fiscal, Fiscal 1), Serie VF (fiscal, Fiscal 2)

**PDF:** @react-pdf/renderer para facturas A4 y formato 80mm.

**Reglas de cajas (CashRegister):**
- Cualquier usuario puede abrir sesion en cualquier caja activa que no tenga sesion abierta
- Una caja solo puede tener UNA sesion OPEN a la vez
- Cajas con `isShared: true` aparecen disponibles para todos los usuarios en el POS
- Una caja debe tener una Serie vinculada para poder crear facturas
- La configuracion fiscal (isFiscal) se obtiene de la Serie, no de la caja directamente
- Cajas con `isShared: false` (exclusivas) solo aparecen para quien abrio la sesion
- En el POS: GET /cash-registers/available retorna cajas donde el usuario tiene sesion + cajas compartidas abiertas
- SELLER no ve selector de caja ni boton cobrar en POS, solo puede guardar pre-facturas
- El arqueo de cierre compara conteo fisico (USD/Bs) vs esperado (fondo apertura + ventas)
- Las devoluciones deben hacerse en la misma caja que emitio la factura original (preparacion para maquina fiscal)

**Códigos de productos por categoría:**
- Formato:  — ejemplo HER00001, HER00002, PLO00001
- El código de categoría son 3 letras configurables por el usuario al crear la categoría
- El correlativo es independiente por categoría — cada una empieza en 00001
- Se incrementa con  en transacción Prisma para evitar duplicados
- Al migrar los códigos PROD-001 existentes → reasignar según categoría del producto en Sesión 5b

**Áreas de impresión (PrintArea):**
- Modelo  configurable — el cliente puede crear las que necesite (actualmente 2: Despacho Interno y Despacho Externo)
- Cada categoría tiene asignada UNA sola área de impresión
- Al cobrar una factura → el sistema agrupa los items por área de impresión de su categoría → imprime automáticamente una orden por área
- Formato de la orden (ticket 80mm): código del producto, código del proveedor (supplierRef), descripción, cantidad
- Si una categoría no tiene área asignada → no imprime nada para esos items
- La impresión es automática al procesar el pago de la factura

**Códigos de productos por categoría:**
- Formato: categoryCode + correlativo de 5 dígitos — ejemplo HER00001, HER00002, PLO00001
- El código de categoría son 3 letras configurables por el usuario al crear la categoría
- El correlativo es independiente por categoría — cada una empieza en 00001
- Se incrementa con SELECT FOR UPDATE en transacción Prisma para evitar duplicados
- Al migrar los códigos PROD-001 existentes: reasignar según categoría del producto en Sesión 5b

**Áreas de impresión (PrintArea):**
- Modelo PrintArea configurable — el cliente puede crear las que necesite (actualmente 2: Despacho Interno y Despacho Externo)
- Cada categoría tiene asignada UNA sola área de impresión
- Al cobrar una factura: el sistema agrupa los items por área de impresión de su categoría e imprime automáticamente una orden por área
- Formato de la orden (ticket 80mm): código del producto, código del proveedor (supplierRef), descripción, cantidad
- Si una categoría no tiene área asignada: no imprime nada para esos items
- La impresión es automática al procesar el pago de la factura

**Máquinas fiscales — Integración directa por Web Serial:**
- Comunicación directa desde el navegador (Chrome/Edge) con la impresora fiscal via Web Serial API
- Protocolo: The Factory HKA, RS232 9600/8/even/1, flujo STX+DATA+ETX+LRC
- Al conectar: detecta modelo automáticamente (SV) e identifica familia A o B
- Antes de cada operación: polling con ENQ para verificar estado y detectar errores (sin papel, memoria llena, etc.)
- Después de imprimir factura o NC: lee S1 para obtener número fiscal, serial y RIF directamente del puerto
- Validación LRC en todas las tramas recibidas con reintento automático
- Modelos soportados: HKA80 (Z7C), HKA112 (Z7A), SRP-270/280/350/812, HSP7000, TALLY1125/1140, DT-230, P3100DL, PP9/PP9-PLUS
- Familia A: soporta facturas, notas de crédito y notas de débito
- Familia B: soporta facturas y notas de crédito (NO notas de débito)
- Trinity Agent (puerto 8765) ahora solo se usa para tickets térmicos 80mm, no para lectura fiscal
- Campo fiscalNumber en Invoice almacena el número devuelto por la máquina fiscal

---

**Claves Dinamicas de Autorizacion (DynamicKeysModule):**
- Modelos: DynamicKey (keyHash bcrypt, isActive), DynamicKeyPermission (enum DynamicKeyPerm), DynamicKeyLog (audit trail)
- Permisos configurables (enum DynamicKeyPerm): eliminar NC/ND venta/compra, eliminar recibo cobro/pago, eliminar CxC/CxP, eliminar anticipo cliente/proveedor, eliminar gasto, modificar precio, anular sesion caja, cambiar tasa, ajuste inventario, dar descuento, facturar a credito, movimiento manual caja, vender sin stock (negativo), autorizar credito con vencidos/sobre cupo, **activar/bloquear producto para la venta (TOGGLE_PRODUCT_SALE, Sesión 124)**, **aceptar/rechazar traspasos bancarios (APPROVE_BANK_TRANSFER, Sesión 148)**
- CRUD de claves solo ADMIN, validacion abierta a autenticados
- Validacion: itera claves activas, bcrypt.compare, verifica permiso, crea log con entityType/entityId/action
- Componente reutilizable DynamicKeyModal: campo password, llama POST /dynamic-keys/validate, ejecuta callback si autorizado
- Integrado en: anular notas credito/debito, cancelar recibos cobro/pago, eliminar gastos, movimientos manuales de caja, **activar/bloquear producto para la venta** en `/inventory/articulos` (endpoint dedicado `PATCH /products/:id/sale-block`; el toggle equivalente de `/catalog/products` se deja sin clave, es solo-ADMIN)
- Frontend: /settings/dynamic-keys (gestion), /settings/dynamic-keys/[id]/logs (historial)
- Sidebar: bajo CONFIGURACION

---

**Movimientos Manuales de Caja (CashMovementsModule):**
- Modelo: CashMovement (tipo INCOME/EXPENSE, montos duales USD/Bs, isManual, relacion opcional a Expense)
- Requiere clave dinamica con permiso MANUAL_CASH_MOVEMENT para crear movimientos manuales
- Valida sesion abierta y tasa de cambio del dia
- Se integra al resumen de sesion: ingresos/egresos manuales + egresos por gastos = balance neto
- Frontend: boton "Movimiento manual" en sesion de caja, modal con tipo/monto/razon/clave
- Badges en lista de movimientos: MANUAL (amarillo), GASTO (naranja)

---

**Control de Gastos (ExpensesModule):**
- Modelos: ExpenseCategory (10 predefinidas), Expense (con campos opcionales cashSessionId, methodId)
- CRUD de categorías (solo ADMIN)
- CRUD de gastos con conversión automática USD↔Bs usando tasa del día
- Gastos pueden vincularse a sesion de caja abierta: crea CashMovement de tipo EXPENSE automaticamente
- Resumen por período: totalUsd, totalBs, byCategory (name, totalUsd, count), byMonth
- Permiso granular: MANAGE_EXPENSES (ADMIN y SUPERVISOR por defecto)
- Frontend: /expenses (lista + grafico recharts + modal con tabs Info/Pago desde caja), /expenses/categories (admin)
- Sidebar: sección GASTOS entre CxP y FISCAL

---

**Programación de Pagos (PaymentSchedulesModule):**
- Modelos: PaymentSchedule (PSC-0001), PaymentScheduleItem
- Estados: DRAFT → APPROVED → EXECUTED | CANCELLED
- Presupuesto opcional en USD o Bs con conversión automática
- Items: CxP (PENDING/PARTIAL) y NDC (POSTED sin aplicar)
- Agrupación por proveedor con subtotales
- Validación: monto planificado ≤ saldo pendiente, presupuesto excedido
- PDF A4 con agrupación por proveedor, presupuesto vs total, gran total
- Solo ADMIN/SUPERVISOR pueden aprobar y ejecutar
- Frontend: /payment-schedules (lista), /payment-schedules/new (crear), /payment-schedules/[id] (detalle con panel agregar)
- Sidebar: bajo CxP
- **Exportar a Bancaribe (Ses.150):** botón en el detalle → modal para elegir las facturas que se pagan HOY → Excel para pegar en la celda C14 de la hoja Pagos de la plantilla oficial "Generador de TXT Bancaribe" (hojas Pagos / Afiliacion / Detalle). Bs = neto USD del ítem (con descuento) × tasa BCV de hoy; una fila por proveedor; referencia = número de programación. Solo ítems CxP no pagados de proveedores con datos bancarios válidos. Marca `PaymentScheduleItem.bankExportedAt/bankExportRate/bankExportAmountBs` (badge "Exportado", confirma al re-exportar; NO marca pagado). Datos bancarios en `Supplier.bankAccount` (20 dígitos, validado módulo 11) y `Supplier.bankDocType` (R/C/P). Reglas de la macro portadas en `common/bancaribe.ts`. Service `PaymentScheduleBankExportService`, endpoints `GET|POST /payment-schedules/:id/bank-export`.

---

**Manejo de Vuelto en Pagos USD:**
- Cuando el cliente paga con USD (métodos isDivisa=true) y el monto excede el total de la factura, el sistema calcula el vuelto en Bs automáticamente
- changeUsd = totalPaidDivisaUsd - totalFactura, changeBs = changeUsd × exchangeRate
- El cajero debe seleccionar un método de vuelto (solo métodos isDivisa=false: Efectivo Bs, Pago Móvil, etc.)
- Se guarda en Invoice: totalPaidUsd (total real recibido en USD) y changeBs (vuelto dado en Bs)
- Se guarda en Payment: changeAmountBs y changeMethodId en el primer pago en divisas
- El vuelto aparece en el arqueo de caja como egreso con descripción del número de factura
- No se crea un registro separado de movimiento de caja — se trackea directamente en Payment y se agrega al summary

---

#### Sesión 47 — Módulo completo de reportes de ventas con PDF

**ReportsModule (Backend):**
- 9 endpoints GET de reportes: sales-by-period, sales-by-seller, sales-by-customer, sales-by-product, comparison, profit-margin, top-customers, peak-hours, sales-by-cash-register
- 5 endpoints de PDF export (landscape A4, tablas formateadas, header con empresa)
- Agrupación temporal (hora/día/semana/mes), filtros por vendedor/cliente/categoría
- Comparativo entre 2 períodos con variación % y totales
- Cálculo de margen de ganancia por producto (ventas - costo)
- Horas pico con distribución 24h y top 3 horas destacadas
- Ventas por caja con desglose de métodos de pago

**Frontend (9 páginas):**
- /reports/sales-period — AreaChart + tabla + KPIs + PDF
- /reports/sales-seller — BarChart + dropdown vendedor + PDF
- /reports/sales-customer — Tabla ordenable + CxC + PDF
- /reports/sales-product — BarChart horizontal + margen coloreado + PDF
- /reports/comparison — 2 períodos + BarChart comparativo + variación %
- /reports/profit-margin — BarChart margen + celdas color-coded + PDF
- /reports/top-customers — Tabla rankeada + selector límite
- /reports/peak-hours — BarChart 24h + horas pico verdes
- /reports/sales-cash — BarChart por caja + badges métodos de pago
- Sidebar: 9 nuevos items bajo sección REPORTES
- Gráficos recharts con tema oscuro

---

## Formato de Commits
`tipo: Session X - descripción`

---

## Versionado — Rama y tags de versiones estables

El desarrollo del día a día ocurre **siempre en `main`**. Aparte, se mantiene un registro de **checkpoints de rescate**: versiones que ya fueron **probadas y funcionan correctamente en la nube**.

- **Rama `versiones-estables`** + **tags `estable-YYYY-MM-DD`**: apuntan al commit exacto que está corriendo y validado en producción. NO son ramas para trabajar encima — son solo para poder **recuperar una versión buena** ante una falla grave.
- La fuente de verdad de "qué versión es estable" es **lo que corre en la nube** (típicamente la empresa grande `inversiones`): se toma su `git rev-parse HEAD` desplegado y se le pone el tag.
- **Regla:** solo se etiqueta lo ya desplegado y validado en la nube. Código en `main` que aún no se ha desplegado **no** es estable todavía.
- **Cómo crear un checkpoint** (tras validar un deploy en la nube):
  1. `ssh root@<server> "cd /opt/Trinity && git rev-parse HEAD"` → obtener el commit desplegado.
  2. `git tag -a estable-YYYY-MM-DD <commit> -m "..."` y `git push origin estable-YYYY-MM-DD`.
  3. Opcional: mover la rama `versiones-estables` a ese commit (`git branch -f versiones-estables <commit> && git push -f origin versiones-estables`).
- **Cómo recuperar:** `git checkout estable-YYYY-MM-DD` (o el tag/rama que corresponda).
- Primer checkpoint: **`estable-2026-07-27`** = commit `3d82deb` (versión de la grande en la nube: retenciones IVA con exento + reporte PDF de recibos + POS cédula/RIF).

---

## Credenciales Iniciales
- Admin: admin@trinity.com / Admin1234!
- Vendedor: seller@trinity.com / Seller1234!
- Cajero: cashier@trinity.com / Cashier1234!

---

#### Sesión 58 — Control de Comandas (estado real + reimpresión) ✅
- **Página nueva** `/commands` (menú **COMANDAS**, permiso de sección `commands`) para supervisar el estado de las comandas y **reimprimir por factura**. No toca el POS; pensada para un encargado/admin con permiso.
- **Ciclo de vida real de impresión**: `claim` pasa la comanda de `PENDING`→`PRINTING` (sigue siendo `updateMany` atómico = anti-duplicados), y el `PrintMonitor` reporta el resultado real: `markPrinted` (`PRINTED`) si el agente confirma, o `markFailed` (`FAILED` + `failureReason`) si reporta error. Antes se marcaba `PRINTED` **antes** de imprimir, así que los fallos (papel, impresora, red) eran invisibles. El camino `window.print()` queda como `PRINTED` (el navegador no garantiza éxito).
- **Reimpresión** `POST /print-jobs/reprint/:invoiceId`: clona la comanda más reciente **de cada zona** de la factura como registro nuevo `PENDING` (`isReprint=true`, `reprintOfId`), en transacción. La PC de cada zona la imprime en su poll con el sello **"REIMPRESIÓN"**. Cubre facturas multi-zona (va a todas).
- **Listado** `GET /print-jobs` con filtros (fecha con `setUTCHours`, zona, estado, n° de factura). La pantalla ancla **fallidas/pendientes** arriba y auto-refresca cada 10s.
- **BD**: enum `PrintStatus` +`PRINTING`; `PrintJob` +`isReprint`/`reprintOfId`/`failureReason`/`updatedAt`. Migración `20260616000000_print_jobs_control` (idempotente) + `deploy/fix-schema.sql`.
- **Permisos**: módulo `commands` agregado al menú (`sidebar.tsx`), a *Permisos por rol*, al `ROUTE_PERMISSION_MAP` del middleware y al `VALID_MODULES` del backend. ADMIN tiene acceso vía `*`.
- Spec y plan en `docs/superpowers/specs/` y `docs/superpowers/plans/`.

## Backlog — Sesiones Futuras

### PDFs / Reportes Fiscales Pendientes
Los siguientes documentos fiscales necesitan PDF de reporte. Requieren aprobación del contador antes de implementar. Usar como referencia los documentos de Wensoft que el usuario proporcionará.

- [ ] **Nota de Crédito (Compras)** — PDF fiscal para notas de crédito de proveedores
- [ ] **Nota de Débito (Compras)** — PDF fiscal para notas de débito de proveedores
- [ ] **Nota de Crédito (Ventas)** — PDF fiscal para notas de crédito a clientes
- [ ] **Nota de Débito (Ventas)** — PDF fiscal para notas de débito a clientes
- [ ] **Retención ISLR** — Comprobante de retención de impuesto sobre la renta

### Libros Fiscales
- [ ] **Libro de Compras** — Reporte fiscal obligatorio con todas las compras del período
- [ ] **Libro de Ventas** — Reporte fiscal obligatorio con todas las ventas del período
  - Debe incluir **formato detallado** (desglose por factura)
  - Debe incluir **Reportes Z** (resumen de ventas por caja/día)
## Convención PDFs (pdfkit) — Sesión 153
- En pdfkit `lineBreak: false` **NO evita el salto de línea si se pasa `width`** (solo omite el ancho por defecto). Para campos de 1 línea con Y fija usar el helper `fitText()` de `purchase-orders-pdf.service.ts` (reduce fuente y recorta con "..."), o `height` + `ellipsis: true` para N líneas.

## CxP — filtro de fechas (Sesión 153)
- En `/payables` (lista, PDF y Excel) los parámetros `from`/`to` filtran **`Payable.dueDate`** por día UTC (como se muestra la columna "Vence"), no `createdAt`. Se combinan en `AND` con `overdue`/`dueWithinDays`.

## Ofertas vendidas (Sesión 155)
- `Product.isOnSale` es solo una marca (no cambia precio). Al facturar se guarda el **snapshot** en `InvoiceItem.wasOnSale` (en los 2 puntos de `invoices.service` que arman `itemsData`). El reporte `/reports/sales-product` tiene filtro **"Solo artículos en oferta"** (`onlyOnSale=true` en `GET reports/sales-by-product` y su `/pdf`), que filtra por ese snapshot — **solo cuenta ventas desde el deploy de la Sesión 155**; nunca usar la marca actual del producto para ventas pasadas.

## Nómina → gasto automático (Sesión 155) — ⏸️ APAGADO desde la Sesión 171
- **Desde la Sesión 171 está desactivado** con `PAYROLL_AUTO_EXPENSE = false` en `payroll-runs.service.ts` (API) y en `close-run-modal.tsx` (web). El cierre no crea gasto y la nómina se carga a mano en Gastos. Lo que sigue describe el comportamiento cuando está activado.
- Al **cerrar** una corrida (`POST payroll-runs/:id/close`, body `ClosePayrollRunDto`) se crea, en la MISMA transacción, un `Expense` en la categoría **"Nomina"** (se reutiliza por nombre; las empresas ya la tenían) por el **TOTAL BRUTO** (`totalGrossBs`, USD = bruto / tasa de la corrida). Las deducciones solo afectan lo que cobra el empleado. `Expense.payrollRunId` (único) enlaza el gasto con la corrida.
- De dónde sale el dinero se elige en el modal de cierre, con las mismas opciones que un gasto manual: caja abierta (+ método), a crédito (CxP a un proveedor) o sin caja. Reutiliza `ExpensesService.createInTx(tx, dto, userId, { payrollRunId })` (el `create()` normal es un envoltorio que abre la transacción). **Reemplaza la carga manual del gasto de nómina**: hay que avisar a las empresas que dejen de cargarlo a mano en Gastos.

## Tienda online — Pago Móvil del checkout (Sesión 184)
- `CompanyConfig.storePagoMovilBank/Rif/Phone` (opcionales). `GET/PATCH /store-settings/payment` (ADMIN). Se publican en `store/meta.json` como `payment.pagoMovil` solo si están los tres; la tienda cae a `DEFAULT_PAGO_MOVIL` (`trebol-shop/lib/payment.ts`) si no vienen.
- Checkout de trebol-shop: modo "Pagar ahora" (referencia + captura obligatorias) o "Confirmar primero" (pedido sin `paymentRef`/`paymentProof`).

## Tienda online — aviso de pedido nuevo y "Avisar al cliente" (Sesión 178)
- Estado **ENTREGADO** (`deliveredAt`, `deliveredById`): `PATCH /online-orders/:id/deliver` solo desde FACTURADO con la factura PAID/PARTIAL_RETURN. `GET /online-orders/:id` (`findDetail`) agrega `invoice` y `deliveredByName` (sin relaciones Prisma). ENTREGADO no se edita ni se cancela.
- `POST /public/orders`: `StoreThrottlerGuard` limita por `x-store-client-ip` cuando `x-store-key` = env `STORE_ORDERS_KEY` (si no, por `req.ip`). Valida `saleBlocked` y existencia libre (almacenes `countsForSale` − facturas PENDING); el 400 trae `outOfStock: [codes]` y nunca cantidades.
- `GET /online-orders/pending-count` devuelve `{ count, latest }` (los 10 "Por verificar" más recientes: id, number, customerName, totalUsd, createdAt).
- `components/online-orders-alert.tsx` (montado en el sidebar, módulo `store`): poll 30 s; avisa solo ids nuevos para el navegador (`localStorage` `trinity-online-orders-notified`; primera vez = sembrar sin avisar). Timbre Web Audio + `Notification` (si `granted`) + tarjeta en portal al body. Exporta `ONLINE_ORDERS_CHANGED` (`trinity-online-orders-changed`) para refrescar el contador.
- Detalle del pedido: modal "Avisar al cliente" con plantillas por estado; abre el WhatsApp del empleado, sin API de Meta. Helpers `lib/whatsapp.ts` (`waPhone` formato VE → 58…, `openWhatsAppChat` wa.me/WhatsApp Web) y `components/whatsapp-icon.tsx`, compartidos con la cotización.

## Estados de empleado + reportes (Sesión 177)
- `Employee.status` (texto, default `ACTIVE`) + `statusFrom` / `statusTo` (fechas-calendario a medianoche UTC, opcionales) + `statusNote`. Estados y regla en `apps/api/src/modules/payroll/employee-status.ts`: **Activo, Vacaciones, Reposo, Permiso especial** → `inPayroll` (siguen en la nómina); **Inactivo, Retiro voluntario, Despido justificado** → fuera de la nómina.
- **`isActive` se mantiene y se deriva del estado** (`statusInPayroll`), así que la nómina (`payroll-runs.service.ts`, `isActive: true`) y las notificaciones no cambiaron. Nunca escribir `isActive` sin `status`: `EmployeesService.statusData()` arma los dos (lo usan `setStatus`, `toggleActive` y `update` cuando llega `isActive`). En estado Activo se borran fechas y nota.
- **Vacaciones fuera de las corridas (Sesión 185):** `PAYROLL_RUN_EXCLUDED_STATUSES` (`['VACATION']`) se excluye al crear la corrida y al sincronizar empleados (`status notIn`), aunque `isActive` siga en true.
- API: `PATCH /employees/:id/status` (`SetEmployeeStatusDto`); `GET /employees?status=A,B` (`QueryEmployeesDto`, `buildWhere` compartido); `GET /employees/report/pdf` (carta horizontal, agrupado por estado con subtotal de sueldo/bono y total) y `/report/xlsx` (hoja Empleados + hoja Resumen por estado), con los mismos filtros. Servicio `employees-report.service.ts`.
- Web `/payroll/employees`: chips de filtro por estado con conteo (filtro en el navegador), badge de estado (clic = modal de cambio de estado con desde/hasta/observación y aviso de si entra o no en nómina), botones Excel y PDF que respetan búsqueda + estado.
- Migración `20261102200000_employee_status` (backfill `isActive=false` → `INACTIVE`) + columnas en `deploy/fix-schema.sql`.

## Producto "Aplica 5%" (Sesión 171)
- `Product.applies5Pct` (Boolean, default false). **Por ahora es solo una marca:** no afecta precios, márgenes ni facturación. Se edita con un toggle en crear y editar producto, y en el catálogo hay un badge y el filtro "Solo aplica 5%" (`applies5Pct=true` en `QueryProductsDto` / `buildListWhere`).

## Notas de crédito/débito — quién la hizo (Sesión 171)
- `CreditDebitNote.createdById` no tiene relación Prisma con `User`. `CreditDebitNotesService.withCreatedBy()` resuelve los nombres con una sola consulta y agrega `createdBy {id,name}` en `findAll` y `findOne`. El listado lo muestra debajo de la fecha y el detalle en "Hecha por".

## Catálogo con fotos — categorías (Sesión 155)
- El modal del catálogo con fotos lista todas las categorías tildadas (+ "Sin categoria") y manda las destildadas en `excludeCategoryIds` (ids separados por coma; `__none__` = sin categoría). En `catalogReportList`, el `notIn` se combina con `categoryId IS NULL` porque el `NOT IN` de SQL descarta los NULL. La selección se recuerda en el `localStorage` del navegador (`catalogPhotos.excludedCategories`). El catálogo en tabla (PDF/Excel) no cambia.
- Checkbox **"Condiciones"** (Sesión 156): la contraportada con las condiciones de pago solo sale si se manda `withConditions=true` (sin el param no sale). Se recuerda en `localStorage` (`catalogPhotos.withConditions`, tildado por defecto).
- En **móvil** el PDF se baja y se abre el menú nativo de compartir (`navigator.share`: WhatsApp, correo, etc.), igual que cotizaciones; en desktop abre pestaña nueva.

## Portal de pedidos para clientes (Sesión 156)
- **Rol `CLIENT`** + `User.customerId` (único). El acceso se crea/activa/reinicia desde la ficha del cliente (`/customers/:id/portal-access`, ADMIN/SUPERVISOR); los usuarios cliente NO se crean en Configuración → Usuarios.
- **Lista blanca:** `common/guards/client-portal.guard.ts` es APP_GUARD (corre antes del `AuthGuard('jwt')`, por eso verifica el JWT él mismo). Para rol CLIENT solo pasan rutas con `@PortalAllowed()` (`common/decorators/portal-allowed.decorator.ts`): todo `PortalController` y `AuthController`. Con `CompanyConfig.clientPortalEnabled=false` → 403 en todo y el login lo rechaza. Ningún otro rol se ve afectado. **Si se agrega un endpoint que el portal necesite, marcarlo con `@PortalAllowed()` y acotarlo con `PortalService.resolveCustomer`.**
- **API portal** (`modules/portal`): `GET /portal/me|products|orders|orders/:id|cuenta/cxc|cuenta/facturas|cuenta/facturas/:id/pdf`, `POST/PATCH/DELETE /portal/orders`. La búsqueda reutiliza `ProductsService.findAll` (misma del POS) y mapea a un DTO sin costos. Los pedidos reutilizan `InvoicesService.create/updateItems` (parámetros `extra` y `rejectIfLocked`), con precio de lista y descuento 0.
- **Pedido = factura PENDING** con `fromPortal`, `portalNote`, `clientUpdatedAt`, `staffSeenAt`; `sellerId` = `Customer.sellerId`. "Sin ver" = `staffSeenAt` nulo o `< clientUpdatedAt`. `retake` marca `staffSeenAt`. Helper `isLockActive()` exportado de `invoices.service.ts`.
- **API empresa** (`modules/client-orders`, módulo `pedidos-clientes`): lista (`mine`, `sellerId`), detalle, `PATCH :id/seen`, `unseen-count` (el SELLER cuenta solo los suyos).
- **Web:** grupo `app/(portal)` con layout propio (sin sidebar); el middleware encierra al CLIENT en `/portal` y saca al personal de ahí. `/sales/pedidos-clientes` + badge en el sidebar (evento `trinity-client-orders-changed`). POS: `?retake=<id>` retoma y bloquea; etiquetas Cliente/Modificado en el cajón.
- **`keepPendingInvoices`:** el cron de medianoche (`deleteOldPendingInvoices`) no borra y `findPending(today)` ignora el filtro de hoy.
- **Compartido:** `components/qty-input.tsx` (POS y portal; acepta coma). `common/temp-password.ts`. `MeService.customerCxc/customerFacturas/customerFacturaPdf` (por cliente).
- **Seguridad general:** `GET /config` oculta `creditAuthPassword`/`allowedIps` a no-ADMIN; login con límite 10 fallos/15 min por IP+correo (Redis `login-fail:*`); refresh conserva `restrictToOnSiteIp`.

## Mi Perfil — Reglamento interno (Sesión 156)
- Botón "Reglamento interno" en la tarjeta "Mis datos" de `/mi-perfil`: descarga el PDF estático `apps/web/public/docs/reglamento-interno-grupo-trebol.pdf` (mismo archivo en todas las instancias; requiere sesión por el middleware). Para actualizarlo se reemplaza el archivo y se redeploya.

## Ajustes de inventario — búsqueda y reportes agrupados (Sesión 173)
- `inventory-adjustments/adjustment-filters.ts` (`buildAdjustmentWhere`) es el único WHERE del listado, del PDF (`report/grouped`) y del Excel (`report/grouped-excel`). `search` busca en correlativo, cliente, proveedor y `description` (contains, insensitive). Si se agrega un filtro, ponerlo ahí para que el listado y los reportes sigan cuadrando.

## Métodos de pago — grupos (Sesión 174)
- Un grupo es un `PaymentMethod` con hijos (`parentId`, un solo nivel). Nunca debe recibir pagos: todo selector que registre un pago usa `GET /payment-methods/flat` (hojas activas) o aplana `children`. `GET /payment-methods` (árbol) es para el POS, que pinta los grupos, y para `/settings/payment-methods`.

## Movimientos de stock — Excel plano (Sesión 173)
- `GET /stock-movements/report/excel` (`StockMovementsExcelService` + `StockMovementsService.getExcelRows`): una fila por movimiento con los filtros de `buildWhere`. Cliente/Proveedor y Vendedor se resuelven desde el documento de origen (`sourceType`/`sourceId`). El costo unitario sale de `unitCostResolver()`, compartido con el PDF de costos. Para Excel grandes, usar `XLSX.write(..., { compression: true, bookSST: true })` y escribir las fechas como número de serie, no como `Date`.

## Productos — desactivación con motivo (Sesión 180)
- Pasar un producto de activo a inactivo por la API exige `deactivationReason` (PATCH) o `{reason}` (DELETE); se guardan `deactivatedAt`/`deactivatedById` y se limpian al reactivar. Todo código nuevo que desactive productos debe pasar por `ProductsService.deactivationChange()`. Los cambios directos por BD quedan sin motivo (permitido a propósito).
- Igual para el **bloqueo para la venta**: bloquear exige `saleBlockReason` (PATCH) o `reason` (`PATCH /products/:id/sale-block`, que además guarda en `saleBlockAuthorizedBy` el nombre de la clave dinámica); se guardan `saleBlockedAt`/`saleBlockedById` y se limpian al desbloquear. Pasar por `ProductsService.saleBlockChange()`.

## Chatbot — tótem de voz Clover (Sesión 181)
- Canal `ChatbotChannel.KIOSK`. `POST /chatbot/conversations` acepta `{channel: 'TEST'|'KIOSK'}` (sin body = TEST, la pantalla de prueba no cambia). `POST /chatbot/conversations/:id/call-seller` escala sin IA.
- En KIOSK, `buildChatbotSystemPrompt(cfg, company, channel)` pasa por `adaptPromptForKiosk` (`chatbot/kiosk.ts`): reemplaza LÍNEAS completas por prefijo (si se edita el texto de esas líneas en `chatbot-prompt.ts`, revisar `KIOSK_LINE_OVERRIDES`) y agrega `KIOSK_VOICE_RULES`. La respuesta de `reply()` trae `productCards` vía `pickKioskProducts` (Sesión 196: hasta 12 productos — primero los nombrados por voz y luego el resto de disponibles de esas mismas búsquedas; `buscar_productos` sube a 12 solo en KIOSK y las fotos se resuelven en lote con `productImageUrls`). En `/totem`, `product-carousel.tsx` los muestra en un carrusel horizontal continuo lento (`~34 px/s`, pausa al tocar) con modal ampliado (foto grande, código, nombre completo y precio BCV).
- Verificaciones sin jest: `node apps/api/src/modules/chatbot/kiosk.check.ts` y `node apps/web/src/lib/kiosk-speech.check.ts` (Node 24 quita los tipos; `*.check.ts` excluidos de los tsconfig).
- Web: `app/(kiosk)/layout.tsx` (sin menú, fuente Baloo 2, SessionKeeper) y `app/(kiosk)/totem/` (`page.tsx`, `clover-avatar.tsx`, `use-voice.ts`). Middleware: `/totem` → permiso `chatbot` o `totem` (ver Sesión 189). Requiere Chrome (webkitSpeechRecognition).
- iPhone/WebKit (Sesión 186): `use-voice.ts` crea un reconocedor NUEVO por pulsación (reusarlo cuelga el 2do intento), tiene respaldo por tiempo para `onend` (reconocedor y voz), y `unlockSpeech()` debe llamarse dentro del toque del usuario (iOS descarta `speak()` si el primero no vino de un toque).

## Tótem Clover — rol TOTEM y publicidad en espera (Sesión 189)
- **Rol `TOTEM`** (enum `UserRole`, permiso por defecto `['totem']`). Web `middleware.ts`: un TOTEM solo navega `/totem` (todo lo demás redirige ahí); login → `/totem`. API `TotemGuard` (APP_GUARD, como `ClientPortalGuard`): rol TOTEM → solo rutas con `@TotemAllowed()` (auth + `TotemController`), todo lo demás 403.
- **Sesión que no se cierra:** refresh token de 90 días para TOTEM (`auth.service.refreshExpiration`) y cookie igual (`lib/auth-cookies.ts`). Si `/totem` abre sin access token pero con refresh token, el middleware manda a `GET /api/auth/refresh?next=/totem` (renueva y vuelve).
- **API `modules/totem/`:** `GET /totem/playlist` y conversaciones KIOSK propias (`POST /totem/conversations`, `/:id/messages`, `/:id/call-seller`; solo canal KIOSK creadas por el mismo usuario), módulo `totem` o `chatbot`. Admin `/totem/admin/*` con `chatbot-config`: config, anuncios (CRUD, reorder), archivos (`media`, `media/delete`, `media/cleanup-expired`), subida por pedazos (`uploads`, `uploads/:id/chunk`, `uploads/:id/complete`).
- **Modelos:** `TotemConfig` (singleton `default`: `idleSeconds`, `showCallToAction`, `introMediaId`), `TotemMedia` (Spaces `totem/<id>.webp|.mp4` + `-thumb.webp`, estado PROCESSING/READY/FAILED), `TotemAd` (IMAGE/VIDEO/PRODUCT, `startDate`/`endDate` date-only comparadas con `caracasDateKey()`).
- **Subida:** pedazos de 5 MB en base64 (el proxy de Next reenvía el cuerpo como texto; JSON del API ≤15 MB) a `os.tmpdir()/trinity-totem-uploads/<uuid>`; se procesa en cola de 1. Imagen → sharp WebP ≤1080×1920. Video → `nice -n 19 ffmpeg -threads 2` H.264 **Main 4.0** CRF 22 con tope `-maxrate 5M`, cuadro clave cada 60 cuadros, ≤1080×1920, `-fpsmax 30`, AAC 128k 48 kHz, `+faststart` (Sesión 190: pensado para la placa Android del tótem); máx 2 min / 300 MB. **Requiere `ffmpeg`/`ffprobe` en el servidor** (o `FFMPEG_PATH`/`FFPROBE_PATH`); sin él el archivo queda FAILED con el motivo. Al arrancar el API, lo que quedó PROCESSING pasa a FAILED.
- **Borrado:** al borrar un anuncio o cambiar su archivo/presentación, el archivo que queda sin uso se borra de Spaces. Borrar un archivo borra los anuncios IMAGE/VIDEO que lo usan.
- **Playlist:** solo anuncios activos, dentro de fechas, con archivo READY; PRODUCT solo si está activo, sin bloqueo, con precio y existencia libre (stock vendible − apartado en facturas en espera). Precio `$X.XX` = `priceDetal` (BCV).
- **Web `/totem`:** `attract-loop.tsx` (presentación → anuncios; **un solo `<video>` para todo el bucle** que se suelta en imágenes, vigilancia que salta un video que no avanza en 10 s, caché HTTP precalentada con fetch no-cors — Sesión 190; fondo desenfocado solo en imágenes no verticales, tarjeta de producto vertical, mensaje "Toca la pantalla…"); arranca tras `idleSeconds` sin toques con Clover callado; cualquier toque la cierra. La playlist se refresca cada 3 min **sin recargar** (recargar quita el permiso de sonido de Chrome). Sonido: si Chrome lo bloquea, el video sigue sin sonido. Wake Lock para que el TV no apague la pantalla. Página escalada a 32" vertical.
- **Web `/chatbot/totem`** (menú Chatbot → Tótem, `chatbot-config`): pestañas Anuncios / Archivos (total, vencidas, sin usar, borrar) / Ajustes (segundos, mensaje, video de presentación).
- `/clover/` es ruta pública del middleware (el optimizador de next/image pide la imagen sin cookies; antes daba 400).
- **Llamados del tótem + Web Push (Sesión 193):** módulo global `modules/push/` (`web-push` + `VAPID_*` en `.env`, modelo `PushSubscription`, migración `20261120120000_push_totem_calls`) y `TotemCallsController/Service` (`/totem-calls/pending`, `/:id/attend` atómico con `attendedById/attendedAt`, `GET /totem/conversations/:id/status`). `sw.js` atiende `push` y `notificationclick` (`attend-totem`). Web: `/llamados`, `TotemCallsAlert`, `lib/push.ts`. `PublicService` también envía push de pedidos online a usuarios con módulo `store`.
- **Auto-reanudación de video + voz natural IA (Sesión 193):** `attract-loop.tsx` escucha `onPause` inesperado (reporta `unexpected_pause` y reanuda en 200 ms; 2do reintento con `muted=true`) y `visibilitychange`. `TotemTtsService` (`GET /totem/tts/voices`, `POST /totem/tts`, `GEMINI_API_KEY`, `gemini-3.8-flash-lite-tts` con `speechMetadata.style` y caché LRU) sirve audio WAV a través de `/api/proxy` (`audio/` binario); `use-voice.ts` usa `Orus` por defecto con respaldo local `speechSynthesis` y 6 voces masculinas elegibles en el selector oculto.
- **Toma de pedidos configurable a caja (Sesión 200):** `TotemConfig.allowOrdering` (`false` por defecto, inerte) y `TotemConfig.orderSellerId` (vendedor opcional; sin serie porque la elige el cajero en caja) — migración `20261202171000_totem_ordering` espejada en `deploy/fix-schema.sql`, configurable en `/chatbot/totem` → Ajustes. Endpoints `@TotemAllowed()` `GET /totem/customer` (solo nombre/documento por privacidad) y `POST /totem/order` (reutiliza `CustomersService.create()` con `normalizeCustomerName()` si el cliente es nuevo y `InvoicesService.create()` creando factura `PENDING` sin número ni serie que aparta stock y aparece en `/sales/pending`), más `GET /totem/admin/sellers`. En `/totem`: tarjetas con `$ BCV` + `Bs.`, selector táctil en `product-carousel.tsx`, barra flotante y modal de 3 pasos `order-sheet.tsx` (carrito → cédula/registro rápido → confirmación indicando pasar por caja con su nombre y apellido). `adaptPromptForKiosk(base, allowOrdering)` ajusta automáticamente las instrucciones de voz de Clover.

## Compras — Cargar con IA: crear artículos nuevos (Sesión 185)
- `purchase-ai-import-modal.tsx`: las líneas sin producto muestran "Crear producto nuevo" (mini-formulario prellenado: nombre = descripción, Ref. proveedor = código de la factura, costo USD = costo unitario neto del descuento de línea, convertido con la tasa de la factura o la de hoy si la factura es en Bs) y un botón "Crear los N sin producto" (categoría/marca/IVA comunes, crea en serie).
- Usa el `POST /products` normal (código desde la categoría, precios con la ganancia por defecto de `CompanyConfig`, `supplierId` = proveedor de la factura). Sin cambios en el backend. El producto creado queda asignado y marcado en la línea ("Creado").
- Match de líneas: solo el match exacto por código (Ref. proveedor/código) se asigna y marca solo; las coincidencias por nombre se muestran como opciones ("¿Es alguno de estos?"). El RIF extraído se descarta si es el de la propia empresa (`CompanyConfig.rif`, la IA a veces toma el del cliente). Los códigos `[ABC]` (facturas Odoo) se guardan sin corchetes.

## Chatbot Fase 3 — Conector Chatwoot (Sesiones 195–196)
- **Servidor Chatwoot CE (`v4.20.1`):** droplet DigitalOcean `159.203.109.57` (NYC3, 4 GB RAM, Docker Compose + `pgvector:pg16` + `redis:7` + `caddy:2` HTTPS automático) en **`https://chat.ferreteriaeltrebol.com`**. Backup diario en `/root/backups/chatwoot/` (14 días); registro público bloqueado (`ENABLE_ACCOUNT_SIGNUP=false`).
- **API `modules/chatbot/`:** `ChatwootWebhookController` (`POST /chatbot/chatwoot/webhook`, público, secreto en tiempo constante `CHATWOOT_WEBHOOK_SECRET`), `ChatwootService`, `chatwoot-helpers.ts`, `chatwoot-queue.ts` (cola antiráfagas `4.5 s` web / `8 s` redes, bloqueo serial por conversación y `epoch` de cancelación si interviene un asesor) y pruebas `node apps/api/src/modules/chatbot/chatwoot.check.ts`. Sin migraciones de BD (usa `ChatbotConversation.channel` y `externalId`).
- **Tarjetas interactivas en chat web (Sesión 196):** en `channel === 'WEB'`, `ChatwootService` combina `productImages` + `pickMentionedProducts(toolCalls, replyText)` (máx 4, \$0 extra de IA), valida en BD que estén publicados en la tienda (`isActive`, `showInStore`, `!saleBlocked`) y envía un mensaje `content_type: 'cards'` con foto, nombre, precio BCV (+ disponibilidad) y botón **"Ver en la tienda"** apuntando directo a `${STORE_URL}/productos/<slug>` (`buildStoreProductSlug` idéntico a `store-export.builder.ts`), sin duplicar la foto como adjunto aparte. Productos publicados sin foto (o si falla el envío de tarjetas) caen a enlace directo en texto.
- **Banners panorámicos por marca (Sesión 196):** `Brand.bannerKey` (migración `20261126120000_brand_banner_key`, espejada en `deploy/fix-schema.sql`), `POST/DELETE /brands/:id/banner` (`processBannerImage` WebP en Spaces), exportado como `banner` en `meta.json` (`store-export.service.ts` / `store-export.builder.ts`) y administrable en `/catalog/brands/[id]`. En `trebol-shop`, `/marcas/[slug]` lo muestra como fondo del hero (`object-left sm:object-right`, texto blanco automático) y `/ofertas` usa el banner estático `public/images/ofertas-banner.webp`.
- **Variables `.env` del API (empresa grande):** `CHATWOOT_URL`, `CHATWOOT_BOT_TOKEN`, `CHATWOOT_WEBHOOK_SECRET`, `STORE_URL` (`https://ferreteriaeltrebol.com`), opcionales `CHATWOOT_ENABLED_CHANNELS`, `CHATWOOT_DEBOUNCE_MS`, `CHATWOOT_WA_HUMAN_HOURS`.
- **Horario de asesores al escalar (Sesión 198):** columna `ChatbotConfig.advisorSchedule` (`Json?`, `{ enabled, days: { mon..sun: { enabled, start, end } }, outOfHoursMessage }`), evaluada en hora Caracas (`advisor-schedule.ts`, pruebas en `advisor-schedule.check.ts`). Si está fuera de horario (salvo `KIOSK`/tótem), el bot sigue cotizando 24/7, pero al escalar no dice "en breve": avisa cuándo vuelven los asesores, confirma que quedó registrada la consulta y marca la nota privada en Chatwoot como `(fuera de horario)` abriendo el chat en `open`. Configurable en `/chatbot/config`.
- **Permiso `store` asignable (Sesión 198):** `store` (*Tienda online — pedidos online*) listado en `apps/web/src/lib/module-groups.ts` (disponible en **Permisos por rol** y **Usuarios → Módulos extra**). `/store/personalizacion` queda restringido a `ADMIN` en `sidebar.tsx` y `middleware.ts`.
- **Análisis de inventario — Excel de Agotados/por agotarse (Sesión 198):** botón compacto `Excel` junto a `Agotados / por agotarse (N)` en `/purchases/analysis` (`purchases/analysis/page.tsx`, cliente vía `xlsx`) con autofiltro y columnas `Clase`, `Urgencia`, stock, cobertura y ventas para filtrar directo en Excel.

## Conciliación de Cashea — script unificado (Sesión 197)
- **Script:** `scripts/conciliar-cashea.cjs` (Node + `xlsx` de `apps/api`, conecta vía SSH + `PrismaClient` de cada empresa en `/opt/<empresa>/apps/api` o `--local`).
- **Modos:** (1) `--cashea` + `--banco` (cruza por `Referencia`, `Monto Bs` y `Fecha` exacta; toda diferencia va a incidencias) y (2) solo `--cashea` (archivo ya validado).
- **Reglas:** filtra por `Sucursal` (`Total Acarigua` → `total`, `Total Turen` → `totalturen`), consolida pagos de la misma `Orden` en el mismo día en 1 sola línea, usa la tasa del día guardada en `ExchangeRate` de Trinity, controla saldo acumulado entre múltiples fechas + borradores abiertos (`DRAFT`), crea 1 recibo de cobro `DRAFT` por fecha (solo con `--apply`, con `pg_advisory_xact_lock` y `createdAt` escalonado) y genera el Excel de reporte/incidencias en `reportes-cashea/` (ignorado en `.gitignore`) con 4 hojas (`Resumen`, `Incidencias`, `Cruzados OK`, `Solo en Banco`).


