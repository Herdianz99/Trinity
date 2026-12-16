# Opción "Agregar brecha" en el POS (cajas fiscales) — Implementation Plan

**Goal:** Agregar en el POS un interruptor **"Agregar brecha"** para cajas fiscales (`serie.isFiscal === true`), gobernado por la misma configuración de empresa `CompanyConfig.allowPosExcludeIva` y roles (`ADMIN | SUPERVISOR | CASHIER`), que calcula el precio de los artículos sin brecha como si sí tuvieran brecha (categoría raíz o brecha global) sin duplicar brecha a los que ya la tienen.

**Architecture:** Reutiliza `CompanyConfig.allowPosExcludeIva` y agrega `Invoice.applyBrecha Boolean @default(false)`. Centraliza el cálculo puro en `apps/api/src/common/pricing.ts` (`computePriceWithForcedBrega`) con espejo liviano en `apps/web/src/lib/pos-iva.ts`. El backend valida y recalcula server-side en `InvoicesService` (`create`, `updateItems`, `pay`, `findOne`, `retake`) y `QuotationsService` (`create`). El POS muestra el interruptor contextual ("Quitar IVA" en cajas no fiscales, "Agregar brecha" en cajas fiscales) con preview en vivo y reset automático al cambiar de caja.

**Tech Stack:** Prisma 5.22 + PostgreSQL, NestJS (TypeScript), Next.js 14 App Router (React + Tailwind).

---

### Task 1: Base de datos y migración idempotente
- Modify `packages/database/prisma/schema.prisma`: agregar `Invoice.applyBrecha Boolean @default(false)` y actualizar comentario de `CompanyConfig.allowPosExcludeIva`.
- Create `packages/database/prisma/migrations/20261216160000_pos_apply_brecha/migration.sql` con `ADD COLUMN IF NOT EXISTS`.
- Modify `deploy/fix-schema.sql`: agregar espejo idempotente al final.
- Verify: `npx prisma@5.22.0 validate` y `npx prisma@5.22.0 generate`.

### Task 2: Motor puro de brecha forzada y pruebas unitarias (TDD)
- Modify `apps/api/src/common/pricing.ts`: agregar `computePriceWithForcedBrega(args)`.
- Modify `apps/api/src/common/pricing.check.ts`: agregar casos de prueba (fórmula Detal/Mayor con brecha global y de categoría raíz, `bregaApplies: true` sin duplicar, `manualPrice: true`, `isService: true`, brecha 0%).
- Modify `apps/web/src/lib/pos-iva.ts`: agregar `computePosForcedBregaPrice` y `buildCategoryBregaLookup`.
- Verify: `node apps/api/src/common/pricing.check.ts`.

### Task 3: Backend API (`invoices` y `quotations`)
- Modify `apps/api/src/modules/invoices/dto/create-invoice.dto.ts`: agregar `applyBrecha?: boolean`.
- Modify `apps/api/src/modules/invoices/invoices.service.ts`:
  - Helper `assertCanApplyBrecha(config, user, serie, excludeIva)`.
  - Aplicar `computePriceWithForcedBrega` en `create()` y `updateItems()` (respetando `priceOverridden` y combos `FIXED_PRICE`), usar `effectiveBregaPct` en `effectiveCost()` para `InvoiceItem.costUsd`, persistir `applyBrecha`.
  - Validar `invoice.applyBrecha` en `pay()`.
  - Enriquecer ítems en `findOne()` y `retake()` con metadatos de brecha/precio de catálogo para restaurar/revertir en el POS.
- Modify `apps/api/src/modules/quotations/dto/create-quotation.dto.ts` y `quotations.service.ts`: soportar y validar `applyBrecha?: boolean` (mutuamente excluyente con `excludeIva`, `priceOverridden?: boolean` en ítem).

### Task 4: Frontend (`/config` y `/sales/pos`)
- Modify `apps/web/src/app/(dashboard)/config/page.tsx`: actualizar texto del checkbox `allowPosExcludeIva`.
- Modify `apps/web/src/app/(dashboard)/sales/pos/page.tsx`:
  - Leer `bregaGlobalPct` en `companyConfig` y cargar mapa de brecha de categorías raíz cuando `allowPosExcludeIva` esté activo.
  - Guardar metadatos de brecha en `CartItem` (`bregaApplies`, `costUsd`, `gananciaPct`, `gananciaMayorPct`, `manualPrice`).
  - Estado `applyBrecha` con reset automático al cambiar a caja no fiscal, cobrar o aparcar.
  - Interruptor contextual en cabecera del carrito (escritorio y móvil): "Quitar IVA" en cajas no fiscales vs "Agregar brecha" / "Brecha activa" en cajas fiscales.
  - Preview en vivo (precio tachado → precio con brecha + badge `Brecha +X%`) y envío de `applyBrecha` en `POST /invoices`, `PUT /invoices/:id/items`, cobro y `POST /quotations`.

### Task 5: Verificación final, documentación y push
- Run `node apps/api/src/common/pricing.check.ts`, `tsc --noEmit` (API + Web), `nest build` (API) y `next build` (Web).
- Actualizar `PROGRESS.md` y `PROJECT.md`, revisar `git status`, commitear y subir a GitHub.
