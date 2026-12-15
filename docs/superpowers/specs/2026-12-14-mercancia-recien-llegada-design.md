# Mercancía recién llegada (vista + PDF para vendedores)

**Fecha:** 2026-12-14
**Estado:** Aprobado

## Objetivo
Dar a vendedores, almacén, compras, supervisión y gerencia una vista y un PDF compacto de todos los artículos que ingresaron por compra en un rango de fechas (por defecto últimos 7 días), diferenciando códigos **Nuevos**, artículos que **Volvieron a haber** (estaban agotados) y **Reposiciones**, junto con su estado **Exhibido / Sin exhibir** y su **Precio Detal USD** (sin costos ni ubicación).

## Diseño
1. **Sin migraciones de BD:** usa `StockMovement` (`type = 'PURCHASE'`), `Product` (`isActive = true`, `isService = false`, `isExhibited`, `priceDetal`) y `Stock`.
2. **Clasificación pura (`recent-arrivals.rules.ts` + `recent-arrivals.rules.check.ts`):**
   - Rango de fechas anclado a `America/Caracas` (`caracasDayStart` / `caracasDayEnd`).
   - Agrupa múltiples entradas del mismo producto dentro del rango (conservando primera entrada para evaluar stock previo y última entrada como fecha de llegada).
   - `NEW` ("Nuevo"): `product.createdAt >= periodStart` o sin compras previas antes del período.
   - `RESTOCKED_OUT` ("Volvió a haber"): existía antes pero en la primera entrada del rango tenía `stockAfter - quantity <= 0`.
   - `RESTOCK` ("Reposición"): existía antes y tenía `stockAfter - quantity > 0`.
   - Nunca expone `costUsd`.
3. **API (`inventory-analysis`):**
   - `GET /inventory-analysis/recent-arrivals` (`from`, `to`, `type`, `exhibited`, `categoryId`, `search`).
   - `GET /inventory-analysis/recent-arrivals/pdf` — PDFKit carta vertical agrupado por categoría con columnas: `Código`, `Producto`, `Tipo`, `Fecha`, `Stock`, `Precio $`, `Exhibido (Sí / NO)`.
4. **Web:**
   - Nueva pantalla `/inventory/arrivals` con presets (*Hoy / 7d / 15d / 30d*), selector *Desde / Hasta*, KPIs clickeables, filtros por tipo/exhibición/categoría/búsqueda y botón **Descargar PDF**.
   - Tarjeta de acceso directo **"Mercancía recién llegada"** en `/dashboard/seller` (abrir lista o descargar PDF de los últimos 7 días en 1 clic).
   - Entrada **"Recién llegados"** bajo `INVENTARIO` en `sidebar.tsx` + ruta habilitada en `middleware.ts` para `sales`, `inventory`, `inventory-consult`, `purchases`, `exhibition` y `almacen`.
