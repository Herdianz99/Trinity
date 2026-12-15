# Alerta de utilidad mínima por artículo

**Fecha:** 2026-12-14
**Estado:** Aprobado

## Objetivo
Permitir configurar por empresa en `/config` un porcentaje mínimo de ganancia detal (`minGananciaAlertPct`, default `0` = desactivada). Cuando esté activo (`> 0`), el sistema identifica todos los artículos activos (no servicio, con `costUsd > 0`) cuya ganancia detal efectiva esté por debajo de ese umbral, muestra una tarjeta de alerta clickeable en el Dashboard gerencial y permite filtrarlos, exportarlos (Excel/PDF) y ajustarlos directamente en `/catalog/price-adjustment`.

## Decisiones de diseño
1. **Opt-in por empresa:** `CompanyConfig.minGananciaAlertPct Float @default(0)`. Con `0` (valor por defecto), la tarjeta no aparece en el Dashboard y ninguna otra empresa cambia su comportamiento.
2. **Fuente única de cálculo (`apps/api/src/common/pricing.ts`):**
   - Helper puro `effectiveGananciaDetalPct({ costUsd, priceDetal, gananciaPct, manualPrice, ivaMultiplier, bregaPct })`:
     - Si `manualPrice === false`: devuelve `gananciaPct`.
     - Si `manualPrice === true` y `costUsd > 0`: calcula `((priceDetal / ivaMultiplier) / (costUsd * (1 + bregaPct / 100)) - 1) * 100`.
     - Si `costUsd <= 0`: devuelve `null` (excluido del cálculo de alerta).
   - Universo evaluado: `isActive = true`, `isService = false`, `costUsd > 0`.
   - En alerta cuando `effectiveGananciaDetalPct < minGananciaAlertPct`.
3. **Dashboard gerencial (`/dashboard`):**
   - `DashboardService.getLowMarginAlert()` retorna `null` si `minGananciaAlertPct <= 0`, o `{ thresholdPct, total, withStock, totalEvaluated }`.
   - Se expone en `inventory.lowMargin` (y en `DASHBOARD_HELP` en `metrics-help.ts`).
   - Tarjeta clickeable en `gerencial-client.tsx` que enlaza a `/catalog/price-adjustment?lowMargin=1`.
4. **Ajuste de precios (`/catalog/price-adjustment`) y reportes Excel/PDF:**
   - Nuevos parámetros opcionales en `PriceAdjustmentQueryDto`: `lowMarginOnly` (`'true'`) e `inStockOnly` (`'true'`).
   - `findForPriceAdjustment` y `utilidadReportList` comparten la misma evaluación de ganancia efectiva y existencia (`stock`).
   - `findForPriceAdjustment` devuelve además `stock`, `manualPrice`, `effectiveGananciaPct` y `bregaPct`.
   - Al entrar con `?lowMargin=1`, la pantalla activa el filtro **Bajo utilidad mínima (< X%)** y carga automáticamente la tabla.
   - Si en `applyPriceAdjustment` se modifica un producto con `manualPrice = true`, pasa a `manualPrice = false` para que el nuevo `%` rija su precio (con aviso en el modal de confirmación).
