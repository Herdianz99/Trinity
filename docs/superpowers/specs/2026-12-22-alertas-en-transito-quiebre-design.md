# Separación de Artículos "En tránsito" en `/inventory/alerts` y Desglose del KPI Quiebre de Inventario

**Fecha:** 2026-12-22  
**Sesión:** 213  
**Migraciones de BD:** Ninguna (reutiliza `SupplierOrderItem` con `status = 'PENDING'` y `Product.isActive` / `deactivationReason` / `deactivatedAt` / `deactivatedById`).

---

## 1. Objetivo de negocio

1. **Diferenciar en el quiebre de inventario** qué parte de los artículos agotados ya fue pedida al proveedor (`En tránsito` en `/pedidos`) y cuál falta realmente por gestionar (`Sin pedir`), manteniendo el `% de quiebre total` como métrica principal en el Dashboard y mostrando el desglose explícito (`sin pedir` + `en tránsito` + alerta `+30d`).
2. **Dar seguimiento accionable a los pedidos atrasados (+30 días):** permitir ver todos los artículos agotados que llevan pedido pendiente, filtrarlos por proveedor y por antigüedad `>= 30 días` para reclamar al proveedor, y cuando el proveedor confirme que no llega más, **sacarlos de pedido** (y opcionalmente **desactivar el artículo** con motivo auditado) en una sola operación atómica.

---

## 2. Reglas de negocio (Motor puro: `inventory-transit.rules.ts`)

- **Umbral de atraso:** `IN_TRANSIT_OVERDUE_DAYS = 30` días calendario (Caracas).
- **Fuente única de "En tránsito":** registros de `SupplierOrderItem` con `status = 'PENDING'`.
- **Cruce `Product ↔ SupplierOrderItem (PENDING)`** (misma prioridad que `PurchaseRequestsService.markReceivedFromBill()`):
  1. `order.productId === product.id`
  2. Si `order.productId` es `null`: `normalizeCode(order.supplierRef)` coincide con `normalizeCode(product.supplierRef)` o `normalizeCode(product.code)`.
- **Consolidación por producto:** si un mismo producto tiene múltiples pedidos `PENDING`, se agregan en un único resumen `InTransitSummary`:
  - `orderIds`: lista de todos los IDs de `SupplierOrderItem` pendientes de ese producto.
  - `orderCount`: cantidad de pedidos pendientes.
  - `totalQtyOrdered`: suma de `quantityOrdered`.
  - `oldestOrderedAt`: fecha ISO del pedido más antiguo (`min(orderedAt)`).
  - `daysInTransit`: días calendario Caracas entre `oldestOrderedAt` y `now` (`>= 0`).
  - `isOverdue`: `daysInTransit >= 30`.
  - `supplierId` / `supplierName`: proveedor del pedido más antiguo (priorizando `order.supplier.name`, luego `order.supplierName`, luego respaldo del proveedor del producto).
  - `observation`: observación no vacía más reciente (o concatenada si existen varias distintas).
- **Clasificación de alertas por producto:**
  - `agotado = currentStock <= 0`
  - `enTransito = agotado && transit != null` (artículo agotado que cuenta con pedido pendiente en `/pedidos`).
  - `agotadoSinPedir = agotado && transit == null` (artículo agotado pendiente por pedir).
  - `negativo = currentStock < 0` (se mantiene independiente: un negativo siempre aparece en la pestaña `Negativos`, mostrando badge `En tránsito` si aplica).
- **Resumen de quiebre (`StockoutBreakdown`):**
  - `total`: total de productos activos no-servicio.
  - `agotados`: total con `stock <= 0`.
  - `pct`: `total > 0 ? Math.round((agotados / total) * 100) : 0` (porcentaje principal sin cambios).
  - `sinPedir`: agotados sin pedido pendiente.
  - `pctSinPedir`: `total > 0 ? Math.round((sinPedir / total) * 100) : 0`.
  - `enTransito`: agotados con pedido pendiente (`agotados - sinPedir`).
  - `enTransitoVencidos`: agotados en tránsito con `daysInTransit >= 30`.
- **Paridad 1:1:** tanto `DashboardService.getStockoutRate()` como `InventoryAnalysisService.getInventoryAlerts()` usan el mismo helper puro (`matchPendingOrdersToProducts` + `computeStockoutBreakdown`) sobre los mismos productos activos no-servicio y pedidos `PENDING`.

---

## 3. API (`apps/api`)

1. **`apps/api/src/modules/inventory-analysis/inventory-transit.rules.ts`** (+ **`inventory-transit.rules.check.ts`**):
   - Funciones puras: `normalizeMatchCode`, `caracasCalendarDaysBetween`, `matchPendingOrdersToProducts`, `computeStockoutBreakdown`.
2. **`InventoryAnalysisService.getInventoryAlerts(from, to)`:**
   - Consulta `supplierOrderItem.findMany({ where: { status: 'PENDING' }, include: { supplier: { select: { id: true, name: true } } } })`.
   - Expone en cada `item`:
     - `alerts.enTransito: boolean`
     - `alerts.agotadoSinPedir: boolean` (mantiene `alerts.agotado: boolean` para compatibilidad)
     - `inTransit: InTransitSummary | null`
   - Devuelve `stockout: StockoutBreakdown` junto con `{ items, periodDays, stockout }`.
3. **Endpoint atómico de resolución:**
   - `POST /inventory-analysis/alerts/in-transit/:productId/resolve`
   - Roles permitidos: `@UseGuards(RolesGuard)` + `@Roles('ADMIN', 'SUPERVISOR', 'BUYER')`.
   - DTO (`ResolveInTransitDto`):
     - `action`: `'REMOVE_ORDER' | 'REMOVE_ORDER_AND_DEACTIVATE'`
     - `orderIds?: string[]` (opcional; si se omite o está vacío, resuelve automáticamente todos los `PENDING` del producto)
     - `reason?: string` (motivo de desactivación; default `"Desactivado desde alertas en tránsito"` si `action === 'REMOVE_ORDER_AND_DEACTIVATE'` y viene vacío).
   - Ejecuta en `this.prisma.$transaction`:
     1. Verifica que el producto exista y valida qué pedidos `PENDING` le pertenecen realmente (por `productId` o respaldo `supplierRef`/`code`, filtrados por `orderIds` si fueron enviados) para impedir borrar pedidos ajenos.
     2. Elimina esos `SupplierOrderItem` (`deleteMany`).
     3. Si `action === 'REMOVE_ORDER_AND_DEACTIVATE'` y el producto está activo, actualiza `Product` con `isActive: false`, `deactivatedAt: new Date()`, `deactivatedById: userId`, `deactivationReason`.
   - Retorna `{ ok: true, removedOrders: number, deactivated: boolean }`.
4. **`DashboardService.getStockoutRate()`:**
   - Reutiliza `matchPendingOrdersToProducts` y `computeStockoutBreakdown` para devolver `{ agotados, total, pct, sinPedir, pctSinPedir, enTransito, enTransitoVencidos }`.
5. **Exportación PDF (`GET /inventory-analysis/alerts/pdf` + `InventoryAlertsPdfService`):**
   - `report=agotados`: filtra agotados sin pedido (`agotado && !enTransito`).
   - `report=en-transito`: filtra `alerts.enTransito`, acepta filtros opcionales `supplier` y `overdueOnly=1`, ordena por `daysInTransit` descendente e imprime columnas específicas de seguimiento (`Código / Ref.`, `Producto`, `Proveedor`, `Stock`, `Ped.`, `Fecha ped.`, `Días`, `Observación`).

---

## 4. Frontend (`apps/web`)

1. **Dashboard (`/dashboard` en `gerencial-client.tsx` y `/dashboard/home` en `home/page.tsx`):**
   - Mantiene el porcentaje principal (`stockout.pct%`) sin cambios.
   - Muestra debajo el desglose: `{agotados} agotados de {total} artículos` y `{sinPedir} sin pedir ({pctSinPedir}%) · {enTransito} en tránsito`.
   - Si `enTransitoVencidos > 0`, muestra un badge clicable `{enTransitoVencidos} con +30d` que abre `/inventory/alerts?report=en-transito&overdue=1`.
   - Actualiza `dashQuiebre` en `apps/web/src/lib/metrics-help.ts`.
2. **Alertas de Inventario (`/inventory/alerts`):**
   - Lee query params iniciales `?report=...` y `?overdue=1` para navegación directa desde el Dashboard.
   - Pestañas con contador en vivo: `Agotados`, **`En tránsito`**, `Negativos`, `Bajo mínimo`, `Sin rotación`, `Exceso`, `Todos`.
   - Franja resumen de quiebre (en `Agotados` y `En tránsito`): Quiebre total %, Sin pedir %, En tránsito y botón rápido `+30 días (N)`.
   - En pestaña `En tránsito`:
     - Selector de **Proveedor** (de los pedidos en tránsito) + botón toggle **`Solo +30 días (N)`**.
     - Orden por defecto: más días en tránsito primero (`daysInTransit` desc).
     - Columnas dedicadas de pedido con semáforo (`< 15d`, `15–29d`, `>= 30d` rojo con badge `+30d`).
     - Acciones por fila (visibles solo para `ADMIN`, `SUPERVISOR`, `BUYER` consultando `/api/auth/me`):
       - **Sacar de pedido** (confirmación limpia en modal; vuelve el artículo a `Agotados`).
       - **Desactivar** (modal con campo de motivo sugerido que saca de pedido y desactiva el artículo en un solo paso).
   - Exportación Excel y PDF adaptadas a `en-transito` respetando proveedor y `Solo +30 días`.

---

## 5. Verificación

- `node apps/api/src/modules/inventory-analysis/inventory-transit.rules.check.ts` (pruebas unitarias puras).
- `tsc --noEmit` en `apps/api` y `apps/web`.
- `nest build` en `apps/api`.
- Verificación funcional contra el servidor local ya levantado en `:4000` y `:3000`.
