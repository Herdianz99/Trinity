# Diseño: Exhibición — "No exhibible", Acciones en Recién Llegados, Impacto Post-Exhibición y Auditoría

**Fecha:** 2026-12-24  
**Sesión:** 214  
**Módulos:** `exhibition`, `inventory-analysis`, `database`  
**Enfoque elegido:** Enfoque A — Acciones compactas en `/exhibition`, `/exhibition/pendientes` y `/inventory/arrivals` + centro de control gerencial de 3 pestañas en `/exhibition/reporte` (`Actividad` · `Impacto en ventas` · `No exhibibles`).

---

## 1. Objetivo y problemas que resuelve

1. **Artículos que físicamente no se pueden exhibir** (ej. muy pesados, a granel, despacho externo puntual o embalajes especiales) ensucian `/exhibition/pendientes` y `/inventory/arrivals`. Se requiere un botón corto (**`No exhibible`**) de **1 clic** para excluirlos rápidamente, pero **con trazabilidad de quién lo marcó y cuándo** para evitar que los exhibidores descarten artículos que sí deberían exhibirse.
2. **En `/inventory/arrivals` ("Mercancía recién llegada")**, el personal de exhibición ve lo que llegó sin exhibir pero no puede actuar ahí mismo; al mismo tiempo, los vendedores (`SELLER`) usan esa misma pantalla en solo lectura. Se habilitarán las acciones **`Exhibir`** y **`No exhibible`** únicamente para usuarios con permiso `'exhibicion'` (o `ADMIN`), manteniendo intacta la vista de solo lectura para vendedores.
3. **Medición de resultados post-exhibición:** El módulo necesita un reporte de **Impacto en ventas** que muestre automáticamente cómo les fue en ventas a los artículos luego de exhibirlos (especialmente los que llevaban tiempo comprados con 0 ventas antes de exhibirse), con exportación a **PDF y Excel**.
4. **Auditoría de exhibidores:** Una sección dedicada de **No exhibibles** en `/exhibition/reporte` que agrupe cuántos artículos marcó cada usuario, permita inspeccionarlos, exportarlos a **PDF/Excel** y revertirlos en 1 clic (**`Habilitar`** o **`Exhibir`**).

---

## 2. Cambios en Base de Datos

Migración idempotente `packages/database/prisma/migrations/20261224163000_exhibition_not_exhibitable/migration.sql`, espejada en `deploy/fix-schema.sql`.

### 2.1 Modelo `Product`
Agregar campos de estado y trazabilidad:
- `notExhibitable Boolean @default(false)`
- `notExhibitableAt DateTime?`
- `notExhibitableById String?`
- `notExhibitableBy User? @relation("ProductNotExhibitableBy", fields: [notExhibitableById], references: [id], onDelete: SetNull)`
- Índice: `@@index([notExhibitable])`

En `User`:
- `notExhibitableProducts Product[] @relation("ProductNotExhibitableBy")`

### 2.2 Enum `ExhibitionAction`
Extender el enum para preservar historial auditable de marcados y desmarcados:
- `PLACED` *(existente)*
- `REMOVED` *(existente)*
- `MARKED_NOT_EXHIBITABLE` *(nuevo)*
- `UNMARKED_NOT_EXHIBITABLE` *(nuevo)*

### 2.3 SQL idempotente
- `ALTER TYPE "ExhibitionAction" ADD VALUE IF NOT EXISTS 'MARKED_NOT_EXHIBITABLE';`
- `ALTER TYPE "ExhibitionAction" ADD VALUE IF NOT EXISTS 'UNMARKED_NOT_EXHIBITABLE';`
- `ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "notExhibitable" BOOLEAN NOT NULL DEFAULT false;`
- `ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "notExhibitableAt" TIMESTAMP(3);`
- `ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "notExhibitableById" TEXT;`
- FK `Product_notExhibitableById_fkey` creada dentro de bloque `DO $$ ... IF NOT EXISTS (SELECT 1 FROM pg_constraint ...) ... END $$;`
- `CREATE INDEX IF NOT EXISTS "Product_notExhibitable_idx" ON "Product"("notExhibitable");`

---

## 3. Reglas de Negocio y API

Todos los endpoints del módulo `exhibition` conservan `@UseGuards(AuthGuard('jwt'), ModuleGuard)` y `@RequireModule('exhibicion')`. **Ningún endpoint ni exportación expone `costUsd`.** Todas las fechas y rangos usan `apps/api/src/common/timezone.ts` (`caracasDayStart`, `caracasDayEnd`, `caracasToday`, `caracasParts`).

### 3.1 Marcar / desmarcar "No exhibible"
- **Endpoint:** `POST /exhibition/not-exhibitable`
- **DTO (`SetNotExhibitableDto`):**
  - `productId: string` (obligatorio)
  - `notExhibitable: boolean` (obligatorio)
  - `note?: string` (opcional; la UI opera en 1 clic sin modal)
- **Reglas en `$transaction`:**
  1. Si el producto no existe → `404 NotFoundException`.
  2. Si `dto.notExhibitable === true` y `product.isExhibited === true` → `400 BadRequestException('Primero retira el artículo de exhibición antes de marcarlo como no exhibible')`.
  3. Idempotencia: si `product.notExhibitable === dto.notExhibitable`, retorna el estado actual sin duplicar entrada en `ExhibitionEntry`.
  4. Al marcar `true`: actualiza `notExhibitable = true`, `notExhibitableAt = new Date()`, `notExhibitableById = userId` y registra `ExhibitionEntry` con `action: 'MARKED_NOT_EXHIBITABLE'`, `quantity: 0`, `createdById: userId`.
  5. Al marcar `false`: limpia `notExhibitable = false`, `notExhibitableAt = null`, `notExhibitableById = null` y registra `ExhibitionEntry` con `action: 'UNMARKED_NOT_EXHIBITABLE'`, `quantity: 0`, `createdById: userId`.
- **Interacción con `ExhibitionService.place()`:** Al exhibir un producto que estaba marcado como `notExhibitable = true`, `place()` limpia automáticamente `notExhibitable = false`, `notExhibitableAt = null`, `notExhibitableById = null` dentro de la misma transacción.

### 3.2 Ajustes en endpoints existentes
1. **`GET /exhibition/products` (`/exhibition`):**
   - `QueryProductsDto.exhibited`: acepta `'true' | 'false' | 'not_exhibitable'`.
     - `'true'` → `isExhibited: true`
     - `'false'` → `isExhibited: false, notExhibitable: false`
     - `'not_exhibitable'` → `notExhibitable: true`
     - sin valor → todos los activos
   - Cada fila incluye `notExhibitable`, `notExhibitableAt`, `notExhibitableBy: { id, name } | null`.
2. **`GET /exhibition/pending`, `/pending/xlsx`, `/pending/pdf` (`/exhibition/pendientes`):**
   - Agrega `AND p."notExhibitable" = false` en el `WHERE` principal (los no exhibibles salen inmediatamente de la cola y de los KPIs).
   - Corrige el subselect de `everExhibited` a `EXISTS (SELECT 1 FROM "ExhibitionEntry" ee WHERE ee."productId" = p.id AND ee.action = 'PLACED')` para que eventos `MARKED_NOT_EXHIBITABLE`/`UNMARKED_NOT_EXHIBITABLE` no etiqueten un artículo como *"Estuvo antes"*.
3. **`GET /exhibition/activity` y `/summary` (`/exhibition/reporte` pestaña Actividad):**
   - `QueryActivityDto.action` acepta `'PLACED' | 'REMOVED' | 'MARKED_NOT_EXHIBITABLE' | 'UNMARKED_NOT_EXHIBITABLE'`.
   - `summary()` agrega `notExhibitableCount` (total de productos activos actualmente con `notExhibitable = true`).
4. **`GET /inventory-analysis/recent-arrivals` y `/pdf` (`/inventory/arrivals`):**
   - `ArrivalProductInput` y `RecentArrivalItem` incluyen `notExhibitable: boolean`.
   - `RecentArrivalsSummary` agrega `noExhibibles: number`; `sinExhibir` cuenta únicamente `!isExhibited && !notExhibitable`.
   - El filtro `exhibited` acepta `'all' | 'true' | 'false' | 'not_exhibitable'` (`'false'` = `!isExhibited && !notExhibitable`; `'not_exhibitable'` = `notExhibitable`).
   - El PDF (`RecentArrivalsPdfService`) muestra `NO EXH.` en la columna de exhibición cuando `notExhibitable` es `true`.

### 3.3 Nuevo motor puro y endpoints: Impacto en ventas post-exhibición
- **Motor puro:** `apps/api/src/modules/exhibition/exhibition-impact.rules.ts` + pruebas unitarias `exhibition-impact.rules.check.ts` (ejecutable directamente con Node, sin Nest ni Prisma).
- **Definición de cálculo (automática sobre historial real):**
  - Selecciona productos activos no-servicio que tuvieron al menos un evento `ExhibitionEntry` con `action = 'PLACED'` dentro del rango `from..to` (Caracas; default: últimos 30 días).
  - Para cada producto, toma el **primer evento `PLACED` del período** (`placedAt`, `placedBy`, `location`) como punto de corte del ciclo evaluado.
  - **Ventana ANTES de exhibir:**
    - Busca la última compra `StockMovement` (`type = 'PURCHASE'`) con `createdAt <= placedAt`.
    - `daysBeforeExhibition`: días calendario Caracas entre `lastPurchaseBeforePlaced` y `placedAt` (`null` si nunca tuvo compra previa).
    - `unitsSoldBefore`: unidades vendidas netas (`Invoice.status IN ('PAID', 'PARTIAL_RETURN')`, `type = 'SALE'`, `quantity - COALESCE(returnedQty, 0)`) en el intervalo `[windowBeforeStart, placedAt)`, donde `windowBeforeStart` es `lastPurchaseBeforePlaced` (o 30 días antes de `placedAt` si no había compra previa).
  - **Ventana DESPUÉS de exhibir:**
    - `daysAfterExhibition`: días calendario Caracas desde `placedAt` hasta hoy (`caracasToday()`).
    - `unitsSoldAfter`: unidades vendidas netas con `invoice.createdAt >= placedAt`.
    - `salesUsdAfter`: monto vendido neto en USD (`SUM(item.totalUsd * netQty / item.quantity)`) con `invoice.createdAt >= placedAt`.
    - `currentStock`: existencia actual total en todos los almacenes + `isExhibited` actual.
  - **Clasificación del resultado (`ExhibitionImpactOutcome`):**
    - `SOLD_OUT`: `unitsSoldAfter > 0 && currentStock <= 0` (*Se agotó*)
    - `TOOK_OFF`: `unitsSoldBefore <= 0 && unitsSoldAfter > 0 && currentStock > 0` (*Despegó*)
    - `SOLD`: `unitsSoldBefore > 0 && unitsSoldAfter > 0 && currentStock > 0` (*Vendió*)
    - `NO_SALES`: `unitsSoldAfter <= 0` (*Sin ventas aún*; incluye flag `isRecent = daysAfterExhibition < 7`)
  - **KPIs (`summarizeImpactItems`):** `total`, `soldOut`, `tookOff`, `sold`, `noSales`, `zeroBeforeTotal`, `zeroBeforeReactivated`, `reactivationRatePct`, `totalUnitsSoldAfter`, `totalSalesUsdAfter`.
- **Endpoints:**
  - `GET /exhibition/impact` (`from`, `to`, `zeroSalesBeforeOnly`, `minDaysBefore`, `outcome`, `categoryId`, `placedById`, `search`, `sort`: `impact` | `sales_desc` | `placed_desc` | `days_before_desc`)
  - `GET /exhibition/impact/xlsx`
  - `GET /exhibition/impact/pdf`

### 3.4 Nuevos endpoints: Auditoría de "No exhibibles"
- **Endpoints:**
  - `GET /exhibition/not-exhibitable` (`markedById`, `categoryId`, `inStockOnly`, `search`, `page`, `limit`):
    - Lista productos activos con `notExhibitable = true`, ordenados por `notExhibitableAt DESC NULLS LAST, name ASC`.
    - Incluye `code`, `name`, `supplierRef`, `warehouseLocation`, `categoryName`, `brandName`, `totalStock`, `priceDetal`, `notExhibitableAt`, `notExhibitableBy: { id, name } | null`.
    - Devuelve `summary: { total, inStock, outOfStock }` y `byUser: { userId, userName, count, inStockCount }[]` (conteo por usuario sobre la base completa de no exhibibles para evaluar a los exhibidores), más `categories`.
  - `GET /exhibition/not-exhibitable/xlsx`
  - `GET /exhibition/not-exhibitable/pdf`

---

## 4. Interfaz Web (`apps/web`)

### 4.1 `/exhibition`
- En filas no exhibidas (desktop y móvil): junto a **`Exhibir`**, agregar botón compacto **`No exhibible`** (ícono `Ban`, 1 clic directo, recarga silenciosa + toast con acción **`Deshacer`** por 5 s).
- En filas marcadas como no exhibibles: estado/badge **`No exhibible`** (tono ámbar/rojo suave) + botón **`Habilitar`** (1 clic) y **`Exhibir`**.
- Selector de estado: `Todos` / `Exhibidos` / `No exhibidos` / `No exhibibles`.
- `ExhibitionHistoryModal`: etiquetas legibles para `MARKED_NOT_EXHIBITABLE` (*"Marcado no exhibible"*) y `UNMARKED_NOT_EXHIBITABLE` (*"Habilitado"*).

### 4.2 `/exhibition/pendientes`
- En cada fila (desktop y móvil): junto a **`Exhibir`**, botón compacto **`No exhibible`** (1 clic).
- Al pulsar: el producto sale inmediatamente de la lista y actualiza KPIs mediante recarga silenciosa, mostrando toast con botón **`Deshacer`** por 5 s para corregir clics accidentales.

### 4.3 `/inventory/arrivals`
- Al montar consulta `GET /api/proxy/auth/me` y calcula `canManageExhibition = permissions.includes('*') || permissions.includes('exhibicion')`.
- **Para usuarios sin `'exhibicion'` (ej. `SELLER`):** sin botones de acción (solo lectura intacta); la columna *Exhibido* muestra el badge **`No exhibible`** cuando aplique, el KPI *Sin exhibir* excluye no exhibibles y el filtro de exhibición añade la opción `No exhibibles`.
- **Para usuarios con `'exhibicion'` / `ADMIN`:** en filas no exhibidas agrega botones compactos **`Exhibir`** (abre `PlaceExhibitionModal` compartido) y **`No exhibible`** (1 clic + toast con *Deshacer*), y en filas marcadas como no exhibibles agrega **`Habilitar`** y **`Exhibir`**, con recarga silenciosa sin saltar el scroll.

### 4.4 `/exhibition/reporte` (3 pestañas integradas)
- Barra de pestañas persistida en URL (`?tab=actividad|impacto|no-exhibibles`):
  1. **`Actividad`** (existente): agrega filtro opcional para `No exhibible` / `Habilitado` y etiquetas de acción correspondientes en tabla y tarjetas.
  2. **`Impacto en ventas`** (`_components/impact-tab.tsx`):
     - Selector de rango en que se exhibieron (`7d`, `30d`, `60d`, `90d`, `Personalizado`; default `30d`).
     - 5 tarjetas KPI (incluyendo **Reactivados `0 → vendió`** con `%` de éxito y **Ventas USD después**).
     - Filtros rápidos: botón toggle **"Solo 0 ventas antes"**, chips de antigüedad previa (`Todos` / `+15d` / `+30d`), filtro por resultado (`Todos` / `Reactivados` / `Se agotó` / `Despegó` / `Vendió` / `Sin ventas`), categoría, usuario que exhibió, orden y buscador.
     - Tabla desktop + tarjetas móvil mostrando claramente: Artículo, Exhibido el (fecha + usuario), **Antes** (días guardado + ventas antes), **Después** (días exhibido + unid. vendidas + USD + stock actual) y badge de **Resultado**.
     - Botones **PDF** y **Excel** respetando todos los filtros activos.
  3. **`No exhibibles`** (`_components/not-exhibitable-tab.tsx`):
     - KPIs: Total no exhibibles · Con existencia (`> 0`) · Sin existencia.
     - Franja de **Auditoría por exhibidor** (chips clicables con nombre del usuario + cantidad marcada + cuántos tienen stock) para detectar en 1 vistazo quién marca más artículos y filtrar por ese usuario.
     - Filtros: categoría, buscador y toggle *"Solo con existencia > 0"*.
     - Tabla desktop + tarjetas móvil con: Código, Artículo, Categoría, Ubicación almacén, Existencia, Precio Detal, **Marcado por**, Fecha Caracas y acciones directas **`Habilitar`** (1 clic) y **`Exhibir`** (modal compartido).
     - Botones **PDF** y **Excel**.

---

## 5. Estrategia de Verificación

1. **Pruebas unitarias puras (Node):**
   - `exhibition-impact.rules.check.ts`: clasificación (`SOLD_OUT`, `TOOK_OFF`, `SOLD`, `NO_SALES`, `isRecent`), KPIs (`reactivationRatePct`), filtros rápidos (`zeroSalesBeforeOnly`, `minDaysBefore`, `outcome`) y ordenamientos.
   - `exhibition-pending.rules.check.ts` y `recent-arrivals.rules.check.ts`: actualizar/ampliar pruebas para `notExhibitable` y `noExhibibles`.
2. **Migración y generación Prisma:**
   - Aplicar migración local idempotente en BD local, verificar `deploy/fix-schema.sql` espejo, y correr `npx prisma@5.22.0 generate`.
3. **Compilación y tipado:**
   - `tsc --noEmit` en `apps/api` y `apps/web` (0 errores).
   - `nest build` en `apps/api` (0 errores).
4. **Verificación end-to-end:**
   - Probar en local los endpoints (`/exhibition/not-exhibitable`, `/exhibition/impact`, `/exhibition/pending`, `/inventory-analysis/recent-arrivals` y exportaciones PDF/XLSX) y validar la UI en las 4 vistas (`/exhibition`, `/exhibition/pendientes`, `/inventory/arrivals` y `/exhibition/reporte`).
