# Exhibición — "No exhibible", Acciones en Recién Llegados, Impacto Post-Exhibición y Auditoría — Plan de Implementación

> **For agentic workers:** Ejecutar tarea por tarea verificando migración Prisma, pruebas unitarias puras (`*.check.ts`), `tsc --noEmit` en API y Web, y `nest build`.

**Goal:** Agregar marcado 1-clic "No exhibible" con trazabilidad en `/exhibition`, `/exhibition/pendientes` y `/inventory/arrivals`, habilitar acciones de exhibición por permiso en `/inventory/arrivals`, e incorporar pestañas `Impacto en ventas` y `No exhibibles` (con PDF/Excel) en `/exhibition/reporte`.

**Architecture:** Campo `Product.notExhibitable` + timestamp/usuario + eventos en `ExhibitionAction`; motor puro testeable `exhibition-impact.rules.ts` para evaluar ventas antes vs. después de exhibirse; endpoints en `ExhibitionController` protegidos por `@RequireModule('exhibicion')`; reutilización de `PlaceExhibitionModal` y componentes modulares `impact-tab.tsx` y `not-exhibitable-tab.tsx`.

**Tech Stack:** Prisma 5.22 + PostgreSQL, NestJS + PDFKit + XLSX, Next.js 14 App Router + Tailwind + Lucide.

---

### Task 1: Schema Prisma, migración idempotente y espejo `deploy/fix-schema.sql`
**Files:**
- Modify: `packages/database/prisma/schema.prisma` (modelo `User`, modelo `Product`, enum `ExhibitionAction`)
- Create: `packages/database/prisma/migrations/20261224163000_exhibition_not_exhibitable/migration.sql`
- Modify: `deploy/fix-schema.sql`

- [ ] Agregar `notExhibitable`, `notExhibitableAt`, `notExhibitableById`, relación `notExhibitableBy` e índice `@@index([notExhibitable])` en `Product`, relación inversa `notExhibitableProducts` en `User`, y valores `MARKED_NOT_EXHIBITABLE` / `UNMARKED_NOT_EXHIBITABLE` en `ExhibitionAction`.
- [ ] Crear migración SQL 100% idempotente (`ADD VALUE IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, FK con `EXCEPTION WHEN duplicate_object`, `CREATE INDEX IF NOT EXISTS`) y espejar al final de `deploy/fix-schema.sql`.
- [ ] Aplicar migración en BD local (`npx prisma@5.22.0 migrate deploy`) y regenerar cliente (`npx prisma@5.22.0 generate`).

### Task 2: Motor puro de Impacto Post-Exhibición + pruebas unitarias
**Files:**
- Create: `apps/api/src/modules/exhibition/exhibition-impact.rules.ts`
- Create: `apps/api/src/modules/exhibition/exhibition-impact.rules.check.ts`
- Modify: `apps/api/src/modules/inventory-analysis/recent-arrivals.rules.ts`
- Modify: `apps/api/src/modules/inventory-analysis/recent-arrivals.rules.check.ts`

- [ ] Escribir pruebas puras `exhibition-impact.rules.check.ts` cubriendo clasificación (`SOLD_OUT`, `TOOK_OFF`, `SOLD`, `NO_SALES`, `isRecent`), cálculo de KPIs (`reactivationRatePct`, totales), filtros rápidos (`zeroSalesBeforeOnly`, `minDaysBefore`, `outcome`) y ordenamientos.
- [ ] Implementar `exhibition-impact.rules.ts` y ejecutar `node` / `ts-node` para verificar todos los grupos OK.
- [ ] Extender `recent-arrivals.rules.ts` con `notExhibitable`, `noExhibibles` en `summary`, exclusión de `noExhibibles` de `sinExhibir`, y filtro `'not_exhibitable'`; ampliar `recent-arrivals.rules.check.ts` y ejecutar pruebas.

### Task 3: Backend API (`exhibition` e `inventory-analysis`)
**Files:**
- Create: `apps/api/src/modules/exhibition/dto/set-not-exhibitable.dto.ts`
- Create: `apps/api/src/modules/exhibition/dto/query-impact.dto.ts`
- Create: `apps/api/src/modules/exhibition/dto/query-not-exhibitable.dto.ts`
- Modify: `apps/api/src/modules/exhibition/dto/query-products.dto.ts`
- Modify: `apps/api/src/modules/exhibition/dto/query-activity.dto.ts`
- Modify: `apps/api/src/modules/exhibition/exhibition.service.ts`
- Modify: `apps/api/src/modules/exhibition/exhibition.controller.ts`
- Modify: `apps/api/src/modules/inventory-analysis/inventory-analysis.service.ts`

- [ ] Implementar `setNotExhibitable()` (transaccional, rechaza si `isExhibited === true`, idempotente, registra `ExhibitionEntry`).
- [ ] Actualizar `place()` para limpiar `notExhibitable*` al exhibir; actualizar `findProducts()`, `findPending()` (`AND p."notExhibitable" = false` + `everExhibited` filtrado a `action = 'PLACED'`), `activity()` y `summary()`.
- [ ] Implementar `findImpact()` (consultas SQL agregadas en ventana Caracas sin N+1 y sin `costUsd`) y `findNotExhibitable()` (listado + resumen `byUser` + categorías).
- [ ] Actualizar `InventoryAnalysisService.getRecentArrivals()` para seleccionar y propagar `notExhibitable` y aceptar `exhibited = 'not_exhibitable'`.

### Task 4: Exportaciones PDF y Excel (`ExhibitionReportService` y `RecentArrivalsPdfService`)
**Files:**
- Modify: `apps/api/src/modules/exhibition/exhibition-report.service.ts`
- Modify: `apps/api/src/modules/exhibition/exhibition.controller.ts`
- Modify: `apps/api/src/modules/inventory-analysis/recent-arrivals-pdf.service.ts`

- [ ] Actualizar `ACTION_LABEL` en `exhibition-report.service.ts` para `MARKED_NOT_EXHIBITABLE` y `UNMARKED_NOT_EXHIBITABLE`.
- [ ] Agregar `buildImpactXlsx`, `buildImpactPdf`, `buildNotExhibitableXlsx` y `buildNotExhibitablePdf` en `ExhibitionReportService` y conectar sus rutas en `ExhibitionController`.
- [ ] Actualizar `RecentArrivalsPdfService` para reflejar `NO EXH.` y filtro `not_exhibitable`.

### Task 5: Frontend — `/exhibition`, `/exhibition/pendientes`, `/inventory/arrivals` y modal historial
**Files:**
- Modify: `apps/web/src/app/(dashboard)/exhibition/_components/place-exhibition-modal.tsx`
- Modify: `apps/web/src/app/(dashboard)/exhibition/page.tsx`
- Modify: `apps/web/src/app/(dashboard)/exhibition/pendientes/page.tsx`
- Modify: `apps/web/src/app/(dashboard)/inventory/arrivals/page.tsx`

- [ ] Agregar soporte de `MARKED_NOT_EXHIBITABLE` / `UNMARKED_NOT_EXHIBITABLE` en `ExhibitionHistoryModal`.
- [ ] Agregar botón compacto `No exhibible` (1 clic + toast con `Deshacer` 5 s) y `Habilitar` + filtro `No exhibibles` en `/exhibition`.
- [ ] Agregar botón compacto `No exhibible` (1 clic + toast con `Deshacer` 5 s) junto a `Exhibir` en `/exhibition/pendientes`.
- [ ] Detectar permiso `'exhibicion'` (o `'*'`) en `/inventory/arrivals` vía `/api/proxy/auth/me`: mostrar botones `Exhibir` (`PlaceExhibitionModal`), `No exhibible` y `Habilitar` solo a usuarios autorizados; vendedores mantienen solo lectura con badge `No exhibible` y nuevo filtro.

### Task 6: Frontend — `/exhibition/reporte` (3 pestañas integradas)
**Files:**
- Create: `apps/web/src/app/(dashboard)/exhibition/reporte/_components/impact-tab.tsx`
- Create: `apps/web/src/app/(dashboard)/exhibition/reporte/_components/not-exhibitable-tab.tsx`
- Modify: `apps/web/src/app/(dashboard)/exhibition/reporte/page.tsx`

- [ ] Refactorizar `/exhibition/reporte/page.tsx` con selector de 3 pestañas sincronizado con `?tab=actividad|impacto|no-exhibibles`, manteniendo `Actividad` intacta (con nuevas etiquetas de acción).
- [ ] Construir `impact-tab.tsx` con presets de fecha, 5 KPIs, toggle *"Solo 0 ventas antes"*, chips `+15d`/`+30d`, filtros de resultado/categoría/usuario/orden/búsqueda, tabla desktop + tarjetas móvil y botones PDF/Excel.
- [ ] Construir `not-exhibitable-tab.tsx` con KPIs, chips de auditoría **por exhibidor** clicables, filtros de categoría/búsqueda/`Solo con stock`, acciones `Habilitar` (1 clic) y `Exhibir` (`PlaceExhibitionModal`), y botones PDF/Excel.

### Task 7: Verificación, commits y actualización de docs
- [ ] Correr pruebas unitarias puras (`exhibition-impact.rules.check.ts`, `exhibition-pending.rules.check.ts`, `recent-arrivals.rules.check.ts`).
- [ ] Correr `tsc --noEmit` en `apps/api` y `apps/web` y `nest build` en `apps/api`.
- [ ] Revisar `git status`, actualizar `PROGRESS.md` y `PROJECT.md`, hacer commit con formato `Session 214` y `git push origin main`.
