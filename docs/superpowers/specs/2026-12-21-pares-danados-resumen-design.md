# Control de Rotura por Pares de Artículos (`/inventory/summary`) — Diseño

**Fecha:** 2026-12-21
**Sesión:** 212 (Parte 2)
**Estado:** Aprobado

---

## 1. Objetivo
Enlazar explícitamente un artículo en buen estado con su equivalente dañado/partido (ej. `CON01014` Bloque de 10 → `CON03096` Bloque de 10 partido) para medir de forma automática en **`/inventory/summary`** las unidades dañadas, el porcentaje de rotura contra lo comprado en el período, la pérdida económica estimada y el stock acumulado de artículos dañados en patio.

---

## 2. Reglas de negocio
- **Entidad `ProductDamagePair`:** `goodProductId`, `damagedProductId` (distintos entre sí, par único `@@unique([goodProductId, damagedProductId])`), `maxDamagePct` opcional (umbral aceptable de rotura en `%` para semáforo).
- **Cálculo en el rango de fechas Caracas `[from, to]` sobre `StockMovement`:**
  - `purchasedQty`: suma de `PURCHASE` del `goodProductId` menos `RETURN_OUT` (mínimo `0`).
  - `movedToDamagedQty`: suma de entradas `REPLACEMENT_IN` + `ADJUSTMENT_IN` del `damagedProductId` (captura tanto reemplazos nacidos de reportes de daño como reemplazos/ajustes manuales).
  - `mermaQty`: suma de `ABS(quantity)` en `ADJUSTMENT_OUT` del `goodProductId` con `sourceType = 'DAMAGE_REPORT'` (pérdida total que no pasó a partido).
  - `totalDamagedQty = movedToDamagedQty + mermaQty`.
  - `damagePct = purchasedQty > 0 ? round2((totalDamagedQty / purchasedQty) * 100) : null`.
  - `estimatedLossUsd = round2(mermaQty * good.costUsd + movedToDamagedQty * Math.max(0, good.costUsd - damaged.costUsd))`.
  - Contexto adicional: `damagedSoldQty` (`SALE` netas de `RETURN_IN` del `damagedProductId` en el período), `goodStock` y `damagedStock` (existencia actual total).
  - Semáforo (cuando `maxDamagePct != null` y `damagePct != null`): `OK` (`< 80%` del tope), `WARNING` (`80%..100%`), `ALERT` (`> maxDamagePct`). Sin compras → `NO_PURCHASES`.
- **Gestión:** modal **"Configurar artículos"** dentro de `/inventory/summary` (roles `ADMIN`, `SUPERVISOR`, `AUDITOR`, `WAREHOUSE`) y botón de preset adicional **`Mes pasado`** para comparar mes a mes.
