# Opción "Quitar IVA" en POS (opt-in por empresa) — Plan de Implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Agregar una opción opt-in por empresa (`CompanyConfig.allowPosExcludeIva`) que permita a cajeros, supervisores y administradores quitar el IVA a todo el carrito en el POS en cajas no fiscales (Notas de Entrega), actualizando los precios en vivo (ej. `$9.40 → $8.10`) y registrando la factura exenta de IVA.

**Architecture:** Dos columnas booleanas aditivas (`CompanyConfig.allowPosExcludeIva`, `Invoice.excludeIva`) con migración Prisma idempotente espejada en `deploy/fix-schema.sql`; helper puro de cálculo `stripIvaUnitPrice` / `computeInvoiceLineTotals` probado en `pricing.check.ts`; validaciones server-side de empresa, rol y caja no fiscal en `InvoicesService` (`create`, `updateItems`, `pay`) y `QuotationsService`; y UI reactiva en `/config` y `/sales/pos` (escritorio + móvil).

**Tech Stack:** Prisma 5.22 + PostgreSQL, NestJS (TypeScript), Next.js 14 App Router (React + Tailwind CSS).

---

### Task 1: Schema Prisma, migración idempotente y `deploy/fix-schema.sql`

**Files:**
- Modify: `packages/database/prisma/schema.prisma` (`CompanyConfig` e `Invoice`)
- Create: `packages/database/prisma/migrations/20261215120000_pos_exclude_iva/migration.sql`
- Modify: `deploy/fix-schema.sql`

- [ ] **Step 1:** Agregar `allowPosExcludeIva Boolean @default(false)` a `model CompanyConfig` y `excludeIva Boolean @default(false)` a `model Invoice` en `packages/database/prisma/schema.prisma`.
- [ ] **Step 2:** Crear migración idempotente `packages/database/prisma/migrations/20261215120000_pos_exclude_iva/migration.sql`:
  ```sql
  ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "allowPosExcludeIva" BOOLEAN NOT NULL DEFAULT false;
  ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "excludeIva" BOOLEAN NOT NULL DEFAULT false;
  ```
- [ ] **Step 3:** Espejar las mismas dos sentencias `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` al final de `deploy/fix-schema.sql`.
- [ ] **Step 4:** Validar y regenerar cliente Prisma:
  - `npx prisma@5.22.0 validate --schema=packages/database/prisma/schema.prisma`
  - `npx prisma@5.22.0 generate --schema=packages/database/prisma/schema.prisma`

---

### Task 2: Motor puro de cálculo Sin IVA y pruebas unitarias (TDD)

**Files:**
- Modify: `apps/api/src/common/pricing.ts`
- Modify: `apps/api/src/common/pricing.check.ts`
- Create: `apps/web/src/lib/pos-iva.ts`

- [ ] **Step 1:** Escribir las pruebas en `apps/api/src/common/pricing.check.ts` para `stripIvaUnitPrice` y `computeInvoiceLineTotals` (caso `GEN00003`: `$9.40` con IVA 16% → `$8.10`, 10 unidades = `$81.00`, descuentos, exento 0%, reducido 8%, especial 31%, y modo normal con IVA).
- [ ] **Step 2:** Ejecutar `node apps/api/src/common/pricing.check.ts` y verificar que falla antes de implementar.
- [ ] **Step 3:** Implementar `IVA_RATE_BY_TYPE`, `stripIvaUnitPrice` y `computeInvoiceLineTotals` en `apps/api/src/common/pricing.ts` y el helper espejo en `apps/web/src/lib/pos-iva.ts`.
- [ ] **Step 4:** Re-ejecutar `node apps/api/src/common/pricing.check.ts` y verificar que todas las pruebas pasen.

---

### Task 3: Backend — Configuración, Facturas y Cotizaciones

**Files:**
- Modify: `apps/api/src/modules/company-config/dto/update-company-config.dto.ts`
- Modify: `apps/api/src/modules/invoices/dto/create-invoice.dto.ts`
- Modify: `apps/api/src/modules/invoices/invoices.service.ts`
- Modify: `apps/api/src/modules/quotations/dto/create-quotation.dto.ts`
- Modify: `apps/api/src/modules/quotations/quotations.service.ts`

- [ ] **Step 1:** Agregar `allowPosExcludeIva?: boolean` a `UpdateCompanyConfigDto`.
- [ ] **Step 2:** Agregar `excludeIva?: boolean` a `CreateInvoiceDto` y `CreateQuotationDto`.
- [ ] **Step 3:** En `InvoicesService`:
  - Agregar helper `assertCanExcludeIva(excludeIva, config, user, serie)` que valida `config.allowPosExcludeIva`, rol `ADMIN | SUPERVISOR | CASHIER`, y `!serie?.isFiscal`.
  - En `create()` y `updateItems()`: consultar la serie de la caja (`dto.cashRegisterId || invoice.cashRegisterId` en `updateItems()`), validar `excludeIva`, usar `computeInvoiceLineTotals` para los montos USD/Bs de cada línea, guardar `excludeIva` en `Invoice` (y `cashRegisterId` actualizado si cambió en `updateItems()`).
  - En `pay()`: si `invoice.excludeIva === true`, validar que `config?.allowPosExcludeIva === true` y que `!paymentSerie.isFiscal` (bloquear con mensaje claro si la caja es fiscal).
  - En `findOne()` y `retake()`: incluir `productIvaType` (de `Product.ivaType`) en cada ítem devuelto para permitir restaurar/revertir el toggle en el POS.
- [ ] **Step 4:** En `QuotationsService.create()`: validar y soportar `dto.excludeIva` con `stripIvaUnitPrice` y `ivaType: 'EXEMPT'`.

---

### Task 4: Frontend — Configuración (`/config`) y POS (`/sales/pos`)

**Files:**
- Modify: `apps/web/src/app/(dashboard)/config/page.tsx`
- Modify: `apps/web/src/app/(dashboard)/sales/pos/page.tsx`

- [ ] **Step 1:** En `/config`: agregar `allowPosExcludeIva: false` al estado `CompanyConfig`, carga inicial, payload de `PATCH /api/proxy/config` y checkbox en la tarjeta *Ventas* ("Permitir quitar IVA en el POS (solo cajas no fiscales)").
- [ ] **Step 2:** En `/sales/pos`:
  - Leer `allowPosExcludeIva` en `companyConfig`.
  - Agregar estado `excludeIva` (`false` por defecto) y derivado `canToggleExcludeIva = !!companyConfig?.allowPosExcludeIva && !isSeller && !serieIsVatExempt`.
  - Si `selectedCashRegister?.serie?.isFiscal` cambia a `true` mientras `excludeIva` está activo, apagar `excludeIva` y avisar al usuario.
  - Renderizar el interruptor **"Quitar IVA"** / **"Sin IVA activo"** en la cabecera del carrito (escritorio y móvil), deshabilitado si la caja seleccionada es fiscal.
  - Mostrar precios unitarios y totales de línea en vivo usando `stripIvaUnitPrice(item.unitPrice, item.ivaType)` cuando `excludeIva` está activo (con el precio con IVA tachado y badge `Sin IVA`).
  - Ajustar `confirmPriceOverride`, cálculo de totales del carrito, retomar/cargar pre-factura (`excludeIva` + `productIvaType`), `doSaveInvoice`, `syncExistingInvoiceItems`, `handleConfirmPayment`, `handleConfirmCredit` y `handleSaveQuotation`.
  - Resetear `excludeIva` a `false` al limpiar el carrito tras cobrar o aparcar.

---

### Task 5: Verificación integral, documentación y commit

- [ ] **Step 1:** Ejecutar `node apps/api/src/common/pricing.check.ts`.
- [ ] **Step 2:** Ejecutar `tsc --noEmit` en `apps/api` y `apps/web`.
- [ ] **Step 3:** Ejecutar build de API (`pnpm --filter api build`) y verificar 0 errores.
- [ ] **Step 4:** Actualizar `PROGRESS.md` y `PROJECT.md` (Sesión 207), revisar `git status` según pre-deploy checklist, hacer commit y push a GitHub.
