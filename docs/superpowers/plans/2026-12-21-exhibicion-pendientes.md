# Reporte de Artículos Pendientes por Exhibir (`/exhibition/pendientes`) — Plan de Implementación

> **For agentic workers:** Seguir las tareas en orden, validando pruebas unitarias, TypeScript y build antes de cerrar.

**Goal:** Construir la pantalla `/exhibition/pendientes` y sus endpoints `/exhibition/pending` (`/xlsx`, `/pdf`) para listar y priorizar artículos no exhibidos con stock que llevan más tiempo desde su última compra y tienen menos ventas, excluyendo por defecto "Despacho Externo" mediante un filtro de zonas sin migraciones de BD.

**Architecture:** Motor puro sin dependencias (`exhibition-pending.rules.ts`) para clasificación de zonas, cálculo de días calendario Caracas, resumen de KPIs y ordenamiento (`priority` / `oldest` / `least_sold`); consultas SQL agregadas eficientes en `ExhibitionService.findPending()` (sin N+1 ni exposición de `costUsd`); exportación Excel y PDF de hoja de trabajo en `ExhibitionReportService`; modal compartido `PlaceExhibitionModal` reutilizado entre `/exhibition` y `/exhibition/pendientes`, con entrada propia en el sidebar bajo `EXHIBICIÓN` y guarda en `middleware.ts`.

**Tech Stack:** NestJS + Prisma (`$queryRaw`), PDFKit, XLSX, Next.js 14 App Router, Tailwind CSS, Lucide Icons, Node native test runner (`assert/strict`).

---

## Mapa de archivos

- **Crear:** `apps/api/src/modules/exhibition/exhibition-pending.rules.ts` — lógica pura (detección de "Despacho Externo", resolución de zona con fallback, cálculo de días Caracas, urgencia, ordenamientos y KPIs).
- **Crear:** `apps/api/src/modules/exhibition/exhibition-pending.rules.check.ts` — pruebas unitarias del motor puro.
- **Crear:** `apps/api/src/modules/exhibition/dto/query-pending.dto.ts` — DTO validado para `/exhibition/pending` y exportaciones.
- **Modificar:** `apps/api/src/modules/exhibition/exhibition.service.ts` — método `findPending(query, opts?)` con consultas agregadas eficientes.
- **Modificar:** `apps/api/src/modules/exhibition/exhibition-report.service.ts` — `buildPendingXlsx()` y `buildPendingPdf()`.
- **Modificar:** `apps/api/src/modules/exhibition/exhibition.controller.ts` — rutas `GET pending`, `GET pending/xlsx`, `GET pending/pdf`.
- **Crear:** `apps/web/src/app/(dashboard)/exhibition/_components/place-exhibition-modal.tsx` — modal reutilizable "Exhibir / Añadir a exhibición" + modal "Historial".
- **Modificar:** `apps/web/src/app/(dashboard)/exhibition/page.tsx` — reutilizar `PlaceExhibitionModal`.
- **Crear:** `apps/web/src/app/(dashboard)/exhibition/pendientes/page.tsx` — nueva pantalla `/exhibition/pendientes`.
- **Modificar:** `apps/web/src/app/(dashboard)/exhibition/reporte/page.tsx` — acceso rápido a `/exhibition/pendientes`.
- **Modificar:** `apps/web/src/components/sidebar.tsx` — entrada `Pendientes` bajo `EXHIBICIÓN`.
- **Modificar:** `apps/web/src/middleware.ts` — regla `['/exhibition', ['exhibicion']]`.

---

### Task 1: Motor puro y pruebas unitarias (`exhibition-pending.rules.ts`)

- [ ] Crear `exhibition-pending.rules.ts` con tipos exportados (`PendingSalesWindow`, `PendingSortMode`, `PendingUrgency`, `PendingProductRaw`, `PendingExhibitionItem`, `PendingExhibitionSummary`, `PrintAreaSummary`) y funciones puras:
  - `normalizeAreaName(name: string): string`
  - `isDefaultExcludedPrintAreaName(name: string): boolean`
  - `resolveProductPrintAreaId(categoryPrintAreaId, fallbackPrintAreaId)`
  - `calendarDaysBetweenYmd(fromYmd, toYmd): number`
  - `classifyPendingUrgency(daysSincePurchase): PendingUrgency`
  - `sortPendingItems(items, sortMode)`
  - `summarizePendingItems(items)`
- [ ] Crear `exhibition-pending.rules.check.ts` con casos unitarios cubriendo:
  1. Detección de `"Despacho Externo"` con/sin acentos, mayúsculas y espacios extra.
  2. Resolución de área con categoría asignada vs fallback default vs sin áreas.
  3. Cálculo de días calendario Caracas (incluyendo frontera 8 PM Caracas = medianoche UTC).
  4. Urgencia (`>= 30` critical, `15..29` warning, `< 15` normal, `null` none).
  5. Ordenamiento `priority` (0 ventas + más días primero, luego >0 ventas de menos a más, y sin compras al final de su bucket), `oldest` y `least_sold`.
  6. Resumen de KPIs (`total`, `zeroSales`, `over15Days`, `over30Days`, `totalStockUnits`).
- [ ] Ejecutar `node apps/api/src/modules/exhibition/exhibition-pending.rules.check.ts` y verificar 100% PASS.

---

### Task 2: DTO + Servicio + Reportes PDF/Excel + Controller (Backend)

- [ ] Crear `apps/api/src/modules/exhibition/dto/query-pending.dto.ts` usando strings `'true' | 'false'` para booleanos en query params.
- [ ] Implementar `ExhibitionService.findPending(query, { paginate?: boolean })`:
  - Cargar `PrintArea` activas (`isActive: true`) y resolver `fallbackPrintAreaId` (`isDefault = true` o primera por `createdAt ASC`).
  - Aplicar búsqueda full-text (`productSearchTsQuery` + `ILIKE` código/barras/ref/otherCode) si viene `search`.
  - Consulta SQL agregada sobre `"Product"` (`isActive = true`, `isService = false`, `isExhibited = false`) con `INNER JOIN` de stock total `> 0`, `LEFT JOIN` a `DISTINCT ON ("productId")` de `"StockMovement"` (`type = 'PURCHASE'`), `EXISTS` sobre `"ExhibitionEntry"`, categoría (`name`, `printAreaId`), marca (`name`), `location`, `priceDetal` (sin `costUsd`).
  - Calcular `printAreas` con `pendingCount` por área (antes de excluir zonas) y `excludedByDefault`.
  - Aplicar filtro `excludePrintAreaIds` (y si `excludeDefaultAreas === 'true'`, excluir también áreas marcadas `excludedByDefault`).
  - Consulta SQL agregada de ventas netas (`GREATEST(ii.quantity - ii."returnedQty", 0)`) sobre `"InvoiceItem"` + `"Invoice"` (`status IN ('PAID', 'PARTIAL')`) para los `productId` candidatos:
    - Si `salesWindow === 'since_purchase'`: cruza `i."createdAt" >= lp."lastPurchaseAt"` (o últimos 30 días Caracas si no tiene compra).
    - Si `30d` / `60d` / `90d`: filtra `i."createdAt" >= caracasDayStart(hoy - N días)`.
  - Mapear a `PendingExhibitionItem` (calculando `daysSincePurchase` con `caracasParts` y `caracasToday()`), calcular `summary` sobre el conjunto base (antes de `zeroSalesOnly`/`minDays`), luego aplicar `zeroSalesOnly` y `minDays`, ordenar con `sortPendingItems()`, y paginar si `paginate !== false`.
- [ ] Agregar en `ExhibitionReportService`:
  - `buildPendingXlsx(items, meta)` con autofiltro y columnas claras (sin costos).
  - `buildPendingPdf(items, meta)` en PDFKit carta vertical con encabezado, filtros activos, KPIs resumen y casilla `[ ]` para trabajo en piso.
- [ ] Agregar en `ExhibitionController`:
  - `GET /exhibition/pending`
  - `GET /exhibition/pending/xlsx`
  - `GET /exhibition/pending/pdf`

---

### Task 3: Frontend (`/exhibition/pendientes`, modal compartido, sidebar y middleware)

- [ ] Extraer `PlaceExhibitionModal` a `apps/web/src/app/(dashboard)/exhibition/_components/place-exhibition-modal.tsx` y usarlo en `/exhibition/page.tsx`.
- [ ] Crear `apps/web/src/app/(dashboard)/exhibition/pendientes/page.tsx`:
  - `document.title = 'Pendientes por exhibir | Trinity ERP'`.
  - Cabecera con botones **PDF** y **Excel**.
  - 5 KPIs clickeables (`Pendientes`, `Con 0 ventas`, `+15 días`, `+30 días`, `Uds. en almacén`).
  - Franja interactiva de **Zonas de despacho** con exclusión automática por defecto de *"Despacho Externo"* y persistencia en `localStorage` (`trinity.exhibition.pending.excludedAreas`).
  - Filtros de búsqueda, categoría, orden (`Prioridad: 0 ventas + más viejos` / `Más días desde compra` / `Menos vendidos`), ventana de ventas (`Desde últ. compra` / `30d` / `60d` / `90d`), antigüedad mínima (`Todos` / `+7d` / `+15d` / `+30d`), chip `Solo 0 ventas` y check `Incluir sin compras`.
  - Tabla desktop + tarjetas móvil con semáforo de días, badge `Nunca exhibido` / `Estuvo antes`, ubicación en almacén, botón **`Exhibir`** (recarga silenciosa tras confirmar) y botón **`Historial`**.
- [ ] Agregar entrada **`Pendientes`** bajo `EXHIBICIÓN` en `apps/web/src/components/sidebar.tsx`.
- [ ] Agregar `['/exhibition', ['exhibicion']]` en `apps/web/src/middleware.ts`.
- [ ] Agregar enlace discreto a `/exhibition/pendientes` en `/exhibition/reporte/page.tsx`.

---

### Task 4: Verificación completa

- [ ] Ejecutar `node apps/api/src/modules/exhibition/exhibition-pending.rules.check.ts`.
- [ ] Ejecutar `npx tsc --noEmit` en `apps/api` y `apps/web`.
- [ ] Ejecutar `pnpm --filter @trinity/api build`.
- [ ] Verificar que ningún endpoint o exportación incluye `costUsd`.
