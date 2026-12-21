# Reporte de Artículos Pendientes por Exhibir (`/exhibition/pendientes`) — Diseño

**Fecha:** 2026-12-21
**Sesión:** 211
**Estado:** Borrador para revisión

---

## 1. Objetivo y problema de negocio

Hoy `/exhibition` gestiona qué productos están exhibidos y `/exhibition/reporte` audita puestas y retiros, pero no existe una cola priorizada que muestre **qué artículos llegaron por compra, tienen existencia y todavía no se han exhibido** — especialmente aquellos que llevan semanas sin venderse por falta de exhibición.

La nueva pantalla **`/exhibition/pendientes`** resuelve este hueco:
- Prioriza arriba los artículos **no exhibidos** que llevan **más tiempo desde su última compra** y tienen **0 ventas** (o menor rotación).
- Permite **excluir zonas de despacho** que normalmente no se exhiben (como `"Despacho Externo"`: tubos, bloques, cemento, etc.) mediante un filtro en pantalla **sin migraciones de BD ni configuración adicional**.
- Es **accionable**: desde la misma lista el encargado puede pulsar **"Exhibir"** (reutilizando el flujo existente `POST /exhibition/place`), consultar su **Historial**, o exportar la hoja de trabajo en **PDF / Excel** con la ubicación en almacén.
- **Sin exposición de costos:** al igual que `/inventory/arrivals`, nunca expone `costUsd` (solo existencia, precio detal `$`, ubicación en almacén, fechas y unidades vendidas).

---

## 2. Reglas de negocio

### 2.1 Elegibilidad de artículos
Un producto aparece en la cola de pendientes si cumple **todas** estas condiciones:
1. `Product.isActive === true` y `Product.isService === false`.
2. `Product.isExhibited === false`.
3. **Existencia total > 0** (`SUM(Stock.quantity) > 0` sumando todos los depósitos).
4. **Última compra registrada:** se calcula tomando el último `StockMovement` del producto con `type = 'PURCHASE'` (`ORDER BY createdAt DESC LIMIT 1`, obteniendo `lastPurchaseAt = createdAt`, `lastPurchaseRef = reference` y `lastPurchaseQty = quantity`).
   - **Por defecto (`includeWithoutPurchase = false`):** se muestran únicamente artículos con al menos una compra registrada (`lastPurchaseAt != null`).
   - **Check opcional (`includeWithoutPurchase = true`):** incluye también artículos con stock que nunca tuvieron una compra en Trinity (ej. carga inicial de Wensoft); aparecen sin fecha de compra (`daysSincePurchase = null`) y se ubican al final en ordenamientos por antigüedad.

### 2.2 Resolución y exclusión de Zonas de Despacho (`PrintArea`)
- La zona de despacho efectiva de un producto se resuelve exactamente igual que en las comandas (`buildPrintAreaGroups`):
  `effectivePrintAreaId = product.category?.printAreaId ?? defaultPrintAreaId`,
  donde `defaultPrintAreaId` es el `PrintArea` con `isDefault = true` (o, si no hay ninguno, el primer `PrintArea` creado por `createdAt ASC`).
- El endpoint devuelve la lista de todas las zonas activas (`printAreas: { id, name, excludedByDefault }[]`) y el conteo por zona antes de aplicar la exclusión de zonas.
- **Exclusión por defecto (sin migración ni config en BD):** una zona se marca `excludedByDefault = true` cuando su nombre normalizado (minúsculas, sin acentos, espacios colapsados) contiene `"despacho externo"`.
- El cliente envía `excludePrintAreaIds` (lista separada por comas) en cada consulta/exportación; la UI inicializa la selección excluyendo las zonas con `excludedByDefault === true` y guarda las modificaciones del usuario en `localStorage` (`trinity.exhibition.pending.excludedAreas`). Si el usuario cambia los chips de zonas, las consultas, KPIs y exportaciones PDF/Excel reflejan exactamente las zonas activas.

### 2.3 Cálculo de días y ventana de ventas (Timezone Caracas)
- **Días desde la última compra (`daysSincePurchase`):** diferencia en días calendario Caracas entre `caracasToday()` y la fecha Caracas (`caracasParts(lastPurchaseAt).ymd`) de `lastPurchaseAt` (entero `>= 0`).
  - Semáforo visual: `>= 30` días → rojo crítico; `15..29` días → ámbar alerta; `< 15` días → neutro/slate.
- **Ventana de ventas (`salesWindow`):**
  - `since_purchase` *(por defecto)*: suma las unidades netas vendidas (`GREATEST(ii.quantity - ii.returnedQty, 0)`) en facturas válidas (`Invoice.status IN ('PAID', 'PARTIAL')`) con `Invoice.createdAt >= lastPurchaseAt`. Para artículos sin compra (cuando `includeWithoutPurchase = true`), se evalúan los últimos 30 días Caracas.
  - `30d` / `60d` / `90d`: suma las unidades netas vendidas en facturas válidas con `Invoice.createdAt >= caracasDayStart(hoy - N días)`.
- **Historial de exhibición (`everExhibited`):** booleano derivado de si existe al menos un registro en `ExhibitionEntry` para el producto (`Nunca exhibido` vs `Estuvo antes`), más `lastRemovedAt` si estuvo exhibido previamente.

### 2.4 Ordenamiento (`sort`)
1. `priority` *(por defecto — **0 ventas + más antiguos**)*:
   - Bucket 0: artículos con `unitsSold === 0` (primero los que tienen compra, ordenados por `daysSincePurchase DESC`, desempate `totalStock DESC`, `name ASC`).
   - Bucket 1: artículos con `unitsSold > 0` ordenados por `unitsSold ASC`, desempate `daysSincePurchase DESC`, `name ASC`.
   - Artículos sin fecha de compra (`daysSincePurchase === null`) siempre caen después de los que sí tienen compra dentro de su mismo grupo de ventas.
2. `oldest` (**Más días desde la compra**): `daysSincePurchase DESC` (`null` al final), desempate `unitsSold ASC`, `name ASC`.
3. `least_sold` (**Menos vendidos primero**): `unitsSold ASC`, desempate `daysSincePurchase DESC` (`null` al final), `name ASC`.

---

## 3. Arquitectura y diseño técnico

### 3.1 Backend (`apps/api/src/modules/exhibition/`)
Sin migraciones de Prisma. Se reutiliza el módulo `ExhibitionModule` bajo `@RequireModule('exhibicion')`.

1. **Motor puro (`exhibition-pending.rules.ts` + `exhibition-pending.rules.check.ts`):**
   - `isDefaultExcludedPrintAreaName(name: string): boolean` (normalización NFD sin acentos + detección de `"despacho externo"`).
   - `resolveProductPrintAreaId(categoryPrintAreaId, fallbackPrintAreaId)`.
   - `calendarDaysBetweenYmd(fromYmd, toYmd): number`.
   - `classifyPendingUrgency(daysSincePurchase): 'critical' | 'warning' | 'normal' | 'none'`.
   - `sortPendingItems(items, sortMode)` implementando exactamente `priority`, `oldest` y `least_sold`.
   - `summarizePendingItems(items)` calculando KPIs (`total`, `zeroSales`, `over15Days`, `over30Days`, `totalStockUnits`).
   - Pruebas unitarias ejecutables con `node apps/api/src/modules/exhibition/exhibition-pending.rules.check.ts` cubriendo todos los casos límite.

2. **DTO (`dto/query-pending.dto.ts`):**
   - `search?: string`
   - `categoryId?: string`
   - `brandId?: string`
   - `excludePrintAreaIds?: string` (IDs separados por coma; si viene omitido, no excluye nada a nivel API puro, y el parámetro `excludeDefaultAreas=true` —opcional— aplica la exclusión automática de `"despacho externo"` también en llamadas directas).
   - `salesWindow?: 'since_purchase' | '30d' | '60d' | '90d'` (default `'since_purchase'`)
   - `sort?: 'priority' | 'oldest' | 'least_sold'` (default `'priority'`)
   - `zeroSalesOnly?: 'true' | 'false'`
   - `minDays?: number` (`0`, `7`, `15`, `30`)
   - `includeWithoutPurchase?: 'true' | 'false'`
   - `page?: number` (default `1`), `limit?: number` (default `50`, máx `200`).

3. **Servicio (`ExhibitionService.findPending(query)`):**
   - Ejecuta consultas agregadas eficientes (sin N+1):
     - Query 1: `PrintArea` activas (`id`, `name`, `isDefault`, `createdAt`) para resolver fallback y devolver `printAreas`.
     - Query 2 (SQL agregado con `Prisma.sql`): productos elegibles (`isActive = true`, `isService = false`, `isExhibited = false`, `totalStock > 0`) junto con `lastPurchaseAt` / `lastPurchaseRef` / `lastPurchaseQty` (usando `DISTINCT ON ("productId")` sobre `StockMovement WHERE type = 'PURCHASE'`), `everExhibited` (`EXISTS` en `ExhibitionEntry`), categoría, marca, `location`, `priceDetal` y `category.printAreaId`.
     - Query 3 (SQL agregado para los `productId` candidatos tras filtrar por búsqueda/categoría/marca/zonas/compra): unidades netas vendidas según `salesWindow` (`since_purchase` cruza contra `lastPurchaseAt` por producto vía `JOIN`, mientras `30d/60d/90d` filtra por `Invoice.createdAt >= startDate` con `Invoice.status IN ('PAID', 'PARTIAL')`).
   - Pasa las filas por `exhibition-pending.rules.ts` para calcular días Caracas, urgencia y KPIs (`summary` calculado sobre la base filtrada por búsqueda/categoría/marca/zonas/compra, **antes** de los filtros rápidos `zeroSalesOnly` y `minDays`, para que las tarjetas clickeables no se pongan en `0` al alternar entre ellas), luego aplica `zeroSalesOnly`, `minDays` y ordenamiento (`sort`), devolviendo:
     - `data`: página solicitada (o lista completa cuando se invoca para PDF/Excel).
     - `summary`: `{ total, zeroSales, over15Days, over30Days, totalStockUnits }`.
     - `printAreas`: `{ id, name, isDefault, excludedByDefault, pendingCount }[]`.
     - `meta`: `{ total, page, limit, totalPages }`.

4. **Endpoints (`ExhibitionController`):**
   - `GET /exhibition/pending` → listado paginado + `summary` + `printAreas`.
   - `GET /exhibition/pending/xlsx` → descarga `pendientes-exhibicion.xlsx`.
   - `GET /exhibition/pending/pdf` → descarga/visualiza `pendientes-exhibicion.pdf`.

5. **Exportación (`ExhibitionReportService`):**
   - `buildPendingXlsx(rows, meta)`: hoja `'Pendientes por exhibir'` con autofiltro y columnas: `Código`, `Artículo`, `Categoría`, `Zona despacho`, `Ubicación almacén`, `Historial exhibición`, `Última compra`, `Ref. compra`, `Días sin exhibir`, `Ventas (ventana)`, `Existencia`, `Precio Detal ($)`.
   - `buildPendingPdf(rows, meta)`: PDFKit carta vertical (siguiendo el estilo oscuro `#0f172a` de `ExhibitionReportService`), encabezado con empresa + filtros activos + resumen de totales, y tabla lista para piso con columnas: `[ ]`, `Código`, `Artículo`, `Ubicación`, `Últ. compra`, `Días`, `Ventas`, `Stock`, `Precio $` (sin costos).

### 3.2 Frontend (`apps/web/`)
1. **Navegación y permisos:**
   - `apps/web/src/components/sidebar.tsx`: bajo la sección **`EXHIBICIÓN`** (`permission: 'exhibicion'`), agregar la entrada **`Pendientes`** → `/exhibition/pendientes` (entre `Exhibición` y `Reporte`).
   - `apps/web/src/middleware.ts`: agregar `['/exhibition', ['exhibicion']]` para proteger todo el prefijo `/exhibition/*` de forma consistente con el backend.
   - En `/exhibition/reporte`, agregar un botón discreto en cabecera hacia `/exhibition/pendientes` para facilitar la navegación.

2. **Componente reutilizable (`apps/web/src/app/(dashboard)/exhibition/_components/place-exhibition-modal.tsx`):**
   - Extrae el modal **"Poner en exhibición"** (cantidad, ubicación en vitrina, tope por existencia y confirmación `POST /exhibition/place`) para usarlo tanto en `/exhibition` como en `/exhibition/pendientes` sin duplicar lógica.

3. **Nueva página (`apps/web/src/app/(dashboard)/exhibition/pendientes/page.tsx`):**
   - `document.title = 'Pendientes por exhibir | Trinity ERP'`.
   - **Cabecera:** título, subtítulo descriptivo y botones **PDF** y **Excel** (respetan todos los filtros y orden activos).
   - **KPIs clickeables (5 tarjetas):**
     - `Pendientes` (limpia filtros rápidos `zeroSalesOnly` y `minDays`)
     - `Con 0 ventas` (activa/desactiva `zeroSalesOnly`)
     - `+15 días` (setea `minDays = 15`)
     - `+30 días` (setea `minDays = 30`)
     - `Uds. en almacén` (informativo)
   - **Barra de filtros:**
     - Buscador (nombre, código, barras, ref. proveedor)
     - Selector de orden: `Prioridad (0 ventas + más viejos)` | `Más días desde compra` | `Menos vendidos`
     - Selector de ventana de ventas: `Desde últ. compra` | `Últimos 30 días` | `Últimos 60 días` | `Últimos 90 días`
     - Selector de categoría y antigüedad mínima (`Todos`, `+7d`, `+15d`, `+30d`)
     - Toggle **"Solo 0 ventas"** y check **"Incluir sin compras"**
     - **Franja de Zonas de despacho (`PrintArea`):** chips interactivos mostrando cada zona y cuántos pendientes tiene; las zonas que coincidan con *"Despacho Externo"* arrancan tachadas/excluidas por defecto (guardado en `localStorage`) y se pueden reactivar o excluir otras en 1 clic.
   - **Tabla desktop + tarjetas móvil:**
     - Columnas: `Código`, `Artículo` (con badge `Nunca exhibido` / `Estuvo antes` + nombre de categoría/zona), `Ubicación` (`Product.location`), `Últ. compra` (fecha + `FC-XXXXX` + pill de días con semáforo), `Ventas` (`0` destacado en rojo suave), `Stock`, `Precio $`, y acciones **`Exhibir`** + **`Historial`**.
     - Al confirmar **"Exhibir"**, recarga la cola en modo silencioso (`silent = true`) para sacar el artículo al instante sin perder el scroll ni los filtros.
     - Paginación estándar (`50` por página).

---

## 4. Casos borde y manejo de errores

- **Empresa sin `PrintArea` configuradas:** la franja de zonas simplemente no se muestra y ningún producto se excluye por zona.
- **Categorías sin `printAreaId`:** caen a la zona default (`isDefault = true`), exactamente igual que al imprimir comandas.
- **Facturas anuladas o devueltas:** solo cuentan facturas `PAID` o `PARTIAL` y se descuenta `returnedQty` para no inflar falsamente las ventas de un artículo.
- **Producto con múltiples compras:** siempre se usa la última compra (`PURCHASE`) procesada (`createdAt DESC`).
- **Errores de red o permisos:** manejo con banner de error claro sin romper el estado de filtros.

---

## 5. Verificación prevista

1. Pruebas unitarias del motor puro (`node apps/api/src/modules/exhibition/exhibition-pending.rules.check.ts`).
2. `npx tsc --noEmit` en `apps/api` y `apps/web` + `pnpm --filter @trinity/api build` con 0 errores.
3. Prueba de contrato de los 3 endpoints (`/exhibition/pending`, `/xlsx`, `/pdf`) y validación de que no se expone `costUsd` en ninguna respuesta ni exportación.
