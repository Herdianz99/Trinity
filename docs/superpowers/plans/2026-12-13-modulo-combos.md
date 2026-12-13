# Módulo de Combos y Promociones Emparejadas — Plan de Implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementar en Trinity ERP el módulo completo de Combos y Promociones Emparejadas (reglas detonante → beneficio por producto, categoría o marca, cantidades configurables `triggerMinQty → rewardQty`, evaluación en vivo en POS con sugerencias, validación server-side con división de líneas en facturas, blindaje fiscal/contado/stock y bloqueo suave con clave dinámica en devoluciones NCV).

**Architecture:** Un motor puro determinista (`combo-engine.ts`) evalúa las reglas de combo y valida devoluciones parciales sin dependencias de BD, con pruebas unitarias ejecutables directo con Node (`combo-engine.check.ts`) y un espejo en frontend (`apps/web/src/lib/combo-engine.ts`) para respuesta instantánea en el POS. El módulo NestJS `combos` gestiona el CRUD, rentabilidad combinada (con brecha e IVA) y consulta de combos activos; `InvoicesService` re-evalúa siempre del lado servidor al crear/editar y consume cupos atómicamente al cobrar; `CreditDebitNotesService` rastrea líneas exactas vía `invoiceItemId` y aplica el bloqueo suave `OVERRIDE_COMBO_RETURN`. Todo queda detrás del flag opt-in `CompanyConfig.combosEnabled` y del permiso asignable `'combos'`.

**Tech Stack:** NestJS, Prisma 5, PostgreSQL 15, Next.js 14 App Router, TypeScript, Tailwind CSS, Lucide Icons, `node:assert/strict`.

---

## Mapa de archivos

### Archivos nuevos
- `packages/database/prisma/migrations/20261213120000_combos_module/migration.sql` — migración idempotente (enums, tabla `Combo`, columnas en `CompanyConfig`, `InvoiceItem`, `CreditDebitNoteItem`).
- `apps/api/src/modules/combos/combo-engine.ts` — motor puro de evaluación de combos, sugerencias, margen combinado y validación NCV.
- `apps/api/src/modules/combos/combo-engine.check.ts` — suite unitaria ejecutable con `node`.
- `apps/api/src/modules/combos/dto/create-combo.dto.ts` — DTO creación + validación.
- `apps/api/src/modules/combos/dto/update-combo.dto.ts` — DTO actualización (`PartialType`).
- `apps/api/src/modules/combos/dto/query-combos.dto.ts` — DTO filtros listado + DTO `PreviewComboMarginDto`.
- `apps/api/src/modules/combos/combos.service.ts` — lógica CRUD, métricas agregadas, semáforo de margen, `getActiveForPos()` y `evaluateForInvoice()`.
- `apps/api/src/modules/combos/combos.controller.ts` — endpoints REST (`/combos`, `/combos/active`, `/combos/preview-margin`, `/combos/:id`, `/combos/:id/toggle`).
- `apps/api/src/modules/combos/combos.module.ts` — módulo NestJS (exporta `CombosService`).
- `apps/web/src/lib/combo-engine.ts` — espejo puro frontend para evaluación 0 ms en el POS.
- `apps/web/src/app/(dashboard)/sales/combos/page.tsx` — listado de combos, KPIs, tabs de estado y semáforo de rentabilidad.
- `apps/web/src/app/(dashboard)/sales/combos/combo-form.tsx` — formulario compartido (3 bloques + simulador de rentabilidad en vivo).
- `apps/web/src/app/(dashboard)/sales/combos/new/page.tsx` — crear combo.
- `apps/web/src/app/(dashboard)/sales/combos/[id]/page.tsx` — editar combo + estadísticas.

### Archivos modificados
- `packages/database/prisma/schema.prisma` — enums, modelo `Combo`, columnas en `CompanyConfig`, `InvoiceItem`, `CreditDebitNoteItem` y relaciones en `Category`, `Brand`, `User`.
- `deploy/fix-schema.sql` — espejo SQL idempotente de la migración.
- `apps/api/src/app.module.ts` — importar `CombosModule`.
- `apps/api/src/modules/role-permissions/role-permissions.service.ts` — agregar `'combos'` a `VALID_MODULES`.
- `apps/api/src/modules/company-config/dto/update-company-config.dto.ts` — agregar `combosEnabled?: boolean`.
- `apps/api/src/modules/invoices/invoices.module.ts` — importar `CombosModule`.
- `apps/api/src/modules/invoices/invoices.service.ts` — evaluación server-side en `create()`/`updateItems()`, `cashOnly` + stock agrupado por `productId` + `usedCount` atómico en `pay()`.
- `apps/api/src/modules/credit-debit-notes/dto/create-note.dto.ts` — agregar `comboReturnAuthorized?: boolean`.
- `apps/api/src/modules/credit-debit-notes/credit-debit-notes.service.ts` — persistir/consultar `invoiceItemId` y validar devolución parcial de combo con `COMBO_PARTIAL_RETURN`.
- `apps/web/src/lib/module-groups.ts` — agregar `{ key: 'combos', label: 'Combos y promociones emparejadas' }`.
- `apps/web/src/middleware.ts` — agregar `['/sales/combos', ['combos']]` antes de `['/sales', ['sales']]`.
- `apps/web/src/components/sidebar.tsx` — agregar ítem `Combos` bajo `VENTAS` (`combosOnly: true`, `permission: 'combos'`, `strictPermission: true`).
- `apps/web/src/app/(dashboard)/settings/page.tsx` — toggle `combosEnabled`.
- `apps/web/src/app/(dashboard)/settings/dynamic-keys/page.tsx` — etiqueta `OVERRIDE_COMBO_RETURN`.
- `apps/web/src/app/(dashboard)/sales/pos/page.tsx` — carga de combos activos, evaluación en vivo, badges/bloqueos en carrito, sugerencias rápidas y aviso `cashOnly`.
- `apps/web/src/app/(dashboard)/credit-debit-notes/new/page.tsx` — badges de combo, alerta preventiva, botón *"Incluir artículos del combo"* y `DynamicKeyModal` (`OVERRIDE_COMBO_RETURN`).
- `PROJECT.md` y `PROGRESS.md` — documentación de la sesión.

---

### Task 1: Base de datos — Schema Prisma, migración idempotente y `deploy/fix-schema.sql`

**Files:**
- Modify: `packages/database/prisma/schema.prisma`
- Create: `packages/database/prisma/migrations/20261213120000_combos_module/migration.sql`
- Modify: `deploy/fix-schema.sql`

- [ ] **Step 1: Actualizar `packages/database/prisma/schema.prisma`**

Agregar los enums `ComboBenefitType`, `ComboItemRole`, el valor `OVERRIDE_COMBO_RETURN` en `DynamicKeyPerm`, el campo `combosEnabled` en `CompanyConfig`, las relaciones en `User`, `Category`, `Brand`, el modelo `Combo`, los campos de combo en `InvoiceItem` y `invoiceItemId` en `CreditDebitNoteItem`:

```prisma
// En enum DynamicKeyPerm:
  APPROVE_BANK_TRANSFER
  OVERRIDE_COMBO_RETURN

// Nuevos enums (junto a InvoiceType):
enum ComboBenefitType {
  FIXED_PRICE
  DISCOUNT_PCT
}

enum ComboItemRole {
  TRIGGER
  REWARD
}

// En model CompanyConfig:
  // Opt-in por empresa: habilita el modulo de Combos y promociones emparejadas en el POS.
  combosEnabled                  Boolean  @default(false)

// En model User:
  combosCreated           Combo[]                @relation("ComboCreator")

// En model Category:
  triggerCombos     Combo[]    @relation("ComboTriggerCategory")
  rewardCombos      Combo[]    @relation("ComboRewardCategory")

// En model Brand:
  triggerCombos Combo[]   @relation("ComboTriggerBrand")
  rewardCombos  Combo[]   @relation("ComboRewardBrand")

// Nuevo modelo Combo:
model Combo {
  id                        String           @id @default(cuid())
  name                      String
  promoText                 String?
  isActive                  Boolean          @default(true)
  triggerProductIds         String[]         @default([])
  triggerCategoryId         String?
  triggerCategory           Category?        @relation("ComboTriggerCategory", fields: [triggerCategoryId], references: [id], onDelete: SetNull)
  triggerBrandId            String?
  triggerBrand              Brand?           @relation("ComboTriggerBrand", fields: [triggerBrandId], references: [id], onDelete: SetNull)
  triggerMinQty             Float            @default(1)
  rewardProductIds          String[]         @default([])
  rewardCategoryId          String?
  rewardCategory            Category?        @relation("ComboRewardCategory", fields: [rewardCategoryId], references: [id], onDelete: SetNull)
  rewardBrandId             String?
  rewardBrand               Brand?           @relation("ComboRewardBrand", fields: [rewardBrandId], references: [id], onDelete: SetNull)
  rewardQty                 Float            @default(1)
  benefitType               ComboBenefitType @default(FIXED_PRICE)
  benefitValue              Float
  startsAt                  DateTime?
  endsAt                    DateTime?
  priority                  Int              @default(0)
  maxApplicationsPerInvoice Int?
  maxTotalUses              Int?
  usedCount                 Int              @default(0)
  cashOnly                  Boolean          @default(false)
  excludeGroupCompanies     Boolean          @default(true)
  invoiceItems              InvoiceItem[]
  createdById               String
  createdBy                 User             @relation("ComboCreator", fields: [createdById], references: [id])
  createdAt                 DateTime         @default(now())
  updatedAt                 DateTime         @updatedAt

  @@index([isActive, priority])
}

// En model InvoiceItem:
  comboId               String?
  combo                 Combo?         @relation(fields: [comboId], references: [id], onDelete: SetNull)
  comboName             String?
  comboRole             ComboItemRole?
  comboApplications     Int?
  comboOriginalPriceUsd Float?
  comboOriginalPriceBs  Float?

  @@index([comboId])

// En model CreditDebitNoteItem:
  invoiceItemId String?

  @@index([invoiceItemId])
```

- [ ] **Step 2: Crear migración idempotente `packages/database/prisma/migrations/20261213120000_combos_module/migration.sql`**

```sql
-- Modulo de Combos y Promociones Emparejadas (idempotente)

DO $$ BEGIN
    CREATE TYPE "ComboBenefitType" AS ENUM ('FIXED_PRICE', 'DISCOUNT_PCT');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE "ComboItemRole" AS ENUM ('TRIGGER', 'REWARD');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TYPE "DynamicKeyPerm" ADD VALUE IF NOT EXISTS 'OVERRIDE_COMBO_RETURN';

ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "combosEnabled" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS "Combo" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "promoText" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "triggerProductIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "triggerCategoryId" TEXT,
    "triggerBrandId" TEXT,
    "triggerMinQty" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "rewardProductIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "rewardCategoryId" TEXT,
    "rewardBrandId" TEXT,
    "rewardQty" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "benefitType" "ComboBenefitType" NOT NULL DEFAULT 'FIXED_PRICE',
    "benefitValue" DOUBLE PRECISION NOT NULL,
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "priority" INTEGER NOT NULL DEFAULT 0,
    "maxApplicationsPerInvoice" INTEGER,
    "maxTotalUses" INTEGER,
    "usedCount" INTEGER NOT NULL DEFAULT 0,
    "cashOnly" BOOLEAN NOT NULL DEFAULT false,
    "excludeGroupCompanies" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Combo_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "Combo_isActive_priority_idx" ON "Combo"("isActive", "priority");

DO $$ BEGIN
    ALTER TABLE "Combo" ADD CONSTRAINT "Combo_triggerCategoryId_fkey" FOREIGN KEY ("triggerCategoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE "Combo" ADD CONSTRAINT "Combo_triggerBrandId_fkey" FOREIGN KEY ("triggerBrandId") REFERENCES "Brand"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE "Combo" ADD CONSTRAINT "Combo_rewardCategoryId_fkey" FOREIGN KEY ("rewardCategoryId") REFERENCES "Category"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE "Combo" ADD CONSTRAINT "Combo_rewardBrandId_fkey" FOREIGN KEY ("rewardBrandId") REFERENCES "Brand"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE "Combo" ADD CONSTRAINT "Combo_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE "InvoiceItem" ADD COLUMN IF NOT EXISTS "comboId" TEXT;
ALTER TABLE "InvoiceItem" ADD COLUMN IF NOT EXISTS "comboName" TEXT;
ALTER TABLE "InvoiceItem" ADD COLUMN IF NOT EXISTS "comboRole" "ComboItemRole";
ALTER TABLE "InvoiceItem" ADD COLUMN IF NOT EXISTS "comboApplications" INTEGER;
ALTER TABLE "InvoiceItem" ADD COLUMN IF NOT EXISTS "comboOriginalPriceUsd" DOUBLE PRECISION;
ALTER TABLE "InvoiceItem" ADD COLUMN IF NOT EXISTS "comboOriginalPriceBs" DOUBLE PRECISION;

CREATE INDEX IF NOT EXISTS "InvoiceItem_comboId_idx" ON "InvoiceItem"("comboId");

DO $$ BEGIN
    ALTER TABLE "InvoiceItem" ADD CONSTRAINT "InvoiceItem_comboId_fkey" FOREIGN KEY ("comboId") REFERENCES "Combo"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE "CreditDebitNoteItem" ADD COLUMN IF NOT EXISTS "invoiceItemId" TEXT;
CREATE INDEX IF NOT EXISTS "CreditDebitNoteItem_invoiceItemId_idx" ON "CreditDebitNoteItem"("invoiceItemId");
```

- [ ] **Step 3: Espejar el SQL idempotente al final de `deploy/fix-schema.sql`**

Agregar una sección `-- ===== Modulo de Combos y Promociones Emparejadas (20261213120000_combos_module) =====` con exactamente el mismo SQL de Step 2.

- [ ] **Step 4: Validar schema y regenerar Prisma Client**

Run: `npx prisma validate --schema=packages/database/prisma/schema.prisma && npx prisma generate --schema=packages/database/prisma/schema.prisma`
Expected: `The schema at packages/database/prisma/schema.prisma is valid` y Prisma Client generado sin errores.

- [ ] **Step 5: Commit**

```bash
git add packages/database/prisma/schema.prisma packages/database/prisma/migrations/20261213120000_combos_module/migration.sql deploy/fix-schema.sql
git commit -m "feat: Session 205 - schema Prisma y migracion idempotente para combos"
```

---

### Task 2: Motor puro de combos (`combo-engine.ts`) y pruebas unitarias (`combo-engine.check.ts`)

**Files:**
- Create: `apps/api/src/modules/combos/combo-engine.check.ts`
- Create: `apps/api/src/modules/combos/combo-engine.ts`

- [ ] **Step 1: Escribir las pruebas unitarias primero (`apps/api/src/modules/combos/combo-engine.check.ts`)**

```ts
// Verificación sin jest: node apps/api/src/modules/combos/combo-engine.check.ts
import assert from 'node:assert/strict';
import {
  evaluateCombos,
  validateComboPartialReturn,
  computeComboMargin,
  type ComboRule,
  type ComboCartInput,
} from './combo-engine.ts';

const today = new Date('2026-12-13T00:00:00.000Z');

function makeCombo(overrides: Partial<ComboRule> = {}): ComboRule {
  return {
    id: 'c1',
    name: 'Pintura + Brocha $1',
    promoText: 'Ofrece la brocha a $1',
    isActive: true,
    triggerProductIds: ['p-pintura'],
    triggerCategoryId: null,
    triggerBrandId: null,
    triggerMinQty: 1,
    rewardProductIds: ['p-brocha'],
    rewardCategoryId: null,
    rewardBrandId: null,
    rewardQty: 1,
    benefitType: 'FIXED_PRICE',
    benefitValue: 1,
    startsAt: null,
    endsAt: null,
    priority: 10,
    maxApplicationsPerInvoice: null,
    maxTotalUses: null,
    usedCount: 0,
    cashOnly: false,
    excludeGroupCompanies: true,
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
    ...overrides,
  };
}

// 1. Combo 1:1 exacto (FIXED_PRICE)
{
  const items: ComboCartInput[] = [
    { productId: 'p-pintura', categoryId: 'cat-pint', brandId: 'b1', priceDetal: 9.99, quantity: 1, discountPct: 0, priceOverridden: false },
    { productId: 'p-brocha', categoryId: 'cat-acc', brandId: 'b2', priceDetal: 3.0, quantity: 1, discountPct: 0, priceOverridden: false },
  ];
  const res = evaluateCombos(items, [makeCombo()], { todayKey: today, isGroupCompany: false });
  assert.equal(res.appliedCombos.length, 1);
  assert.equal(res.appliedCombos[0].applications, 1);
  assert.equal(res.appliedCombos[0].totalSavingsUsd, 2);
  const brocha = res.resolvedItems.find((i) => i.productId === 'p-brocha')!;
  assert.equal(brocha.unitPrice, 1);
  assert.equal(brocha.comboRole, 'REWARD');
  assert.equal(brocha.comboOriginalPriceUsd, 3);
  const pintura = res.resolvedItems.find((i) => i.productId === 'p-pintura')!;
  assert.equal(pintura.unitPrice, 9.99);
  assert.equal(pintura.comboRole, 'TRIGGER');
}

// 2. Combo 1:3 con exceso -> divide en 2 líneas (3 promo a $1 + 2 normales a $3)
{
  const combo = makeCombo({
    id: 'c-taladro',
    name: 'Taladro + 3 Mechas',
    triggerProductIds: ['p-taladro'],
    triggerMinQty: 1,
    rewardProductIds: ['p-mecha'],
    rewardQty: 3,
    benefitType: 'FIXED_PRICE',
    benefitValue: 1,
  });
  const items: ComboCartInput[] = [
    { productId: 'p-taladro', categoryId: 'cat-herr', brandId: null, priceDetal: 50, quantity: 1, discountPct: 0, priceOverridden: false },
    { productId: 'p-mecha', categoryId: 'cat-acc', brandId: null, priceDetal: 3, quantity: 5, discountPct: 0, priceOverridden: false },
  ];
  const res = evaluateCombos(items, [combo], { todayKey: today, isGroupCompany: false });
  const mechaLines = res.resolvedItems.filter((i) => i.productId === 'p-mecha');
  assert.equal(mechaLines.length, 2);
  const promo = mechaLines.find((l) => l.comboRole === 'REWARD')!;
  const normal = mechaLines.find((l) => l.comboRole === null)!;
  assert.equal(promo.quantity, 3);
  assert.equal(promo.unitPrice, 1);
  assert.equal(normal.quantity, 2);
  assert.equal(normal.unitPrice, 3);
  assert.equal(res.appliedCombos[0].totalSavingsUsd, 6);
}

// 3. Quitar detonante -> revierte a precio normal y sin combos aplicados
{
  const items: ComboCartInput[] = [
    { productId: 'p-brocha', categoryId: 'cat-acc', brandId: 'b2', priceDetal: 3.0, quantity: 2, discountPct: 0, priceOverridden: false },
  ];
  const res = evaluateCombos(items, [makeCombo()], { todayKey: today, isGroupCompany: false });
  assert.equal(res.appliedCombos.length, 0);
  assert.equal(res.resolvedItems.length, 1);
  assert.equal(res.resolvedItems[0].unitPrice, 3);
  assert.equal(res.resolvedItems[0].comboId, null);
}

// 4. Categoría padre + subcategoría hija + marca, elige el beneficio más barato primero
{
  const catParentMap = new Map<string, string | null>([
    ['cat-pint', null],
    ['cat-pint-caucho', 'cat-pint'],
    ['cat-acc', null],
  ]);
  const combo = makeCombo({
    triggerProductIds: [],
    triggerCategoryId: 'cat-pint',
    triggerBrandId: 'b-sherwin',
    rewardProductIds: [],
    rewardCategoryId: 'cat-acc',
    rewardBrandId: null,
    rewardQty: 1,
    benefitType: 'DISCOUNT_PCT',
    benefitValue: 50,
  });
  const items: ComboCartInput[] = [
    { productId: 'p1', categoryId: 'cat-pint-caucho', brandId: 'b-sherwin', priceDetal: 12, quantity: 1, discountPct: 0, priceOverridden: false },
    { productId: 'b-cara', categoryId: 'cat-acc', brandId: null, priceDetal: 6, quantity: 1, discountPct: 0, priceOverridden: false },
    { productId: 'b-barata', categoryId: 'cat-acc', brandId: null, priceDetal: 2, quantity: 1, discountPct: 0, priceOverridden: false },
  ];
  const res = evaluateCombos(items, [combo], { todayKey: today, isGroupCompany: false, categoryParentMap: catParentMap });
  const barata = res.resolvedItems.find((i) => i.productId === 'b-barata')!;
  const cara = res.resolvedItems.find((i) => i.productId === 'b-cara')!;
  assert.equal(barata.comboRole, 'REWARD');
  assert.equal(barata.unitPrice, 1);
  assert.equal(cara.comboRole, null);
  assert.equal(cara.unitPrice, 6);
}

// 5. Auto-emparejamiento ("lleva 1, 2da a $1"): 1 unidad no aplica; 2 unidades -> 1 normal + 1 promo
{
  const selfCombo = makeCombo({
    triggerProductIds: ['p-cinta'],
    rewardProductIds: ['p-cinta'],
    triggerMinQty: 1,
    rewardQty: 1,
    benefitValue: 1,
  });
  const one = evaluateCombos(
    [{ productId: 'p-cinta', categoryId: null, brandId: null, priceDetal: 3, quantity: 1, discountPct: 0, priceOverridden: false }],
    [selfCombo],
    { todayKey: today, isGroupCompany: false },
  );
  assert.equal(one.appliedCombos.length, 0);
  assert.equal(one.suggestions.length, 1);

  const two = evaluateCombos(
    [{ productId: 'p-cinta', categoryId: null, brandId: null, priceDetal: 3, quantity: 2, discountPct: 0, priceOverridden: false }],
    [selfCombo],
    { todayKey: today, isGroupCompany: false },
  );
  assert.equal(two.appliedCombos.length, 1);
  assert.equal(two.resolvedItems.find((i) => i.comboRole === 'TRIGGER')?.quantity, 1);
  assert.equal(two.resolvedItems.find((i) => i.comboRole === 'REWARD')?.quantity, 1);
  assert.equal(two.resolvedItems.find((i) => i.comboRole === 'REWARD')?.unitPrice, 1);
}

// 6. Prioridad sin bloquear si el combo de mayor prioridad no tiene beneficio en el carrito
{
  const cHigh = makeCombo({ id: 'high', priority: 20, rewardProductIds: ['p-rodillo'] });
  const cLow = makeCombo({ id: 'low', priority: 10, rewardProductIds: ['p-brocha'] });
  const items: ComboCartInput[] = [
    { productId: 'p-pintura', categoryId: null, brandId: null, priceDetal: 10, quantity: 1, discountPct: 0, priceOverridden: false },
    { productId: 'p-brocha', categoryId: null, brandId: null, priceDetal: 3, quantity: 1, discountPct: 0, priceOverridden: false },
  ];
  const res = evaluateCombos(items, [cHigh, cLow], { todayKey: today, isGroupCompany: false });
  assert.equal(res.appliedCombos.length, 1);
  assert.equal(res.appliedCombos[0].comboId, 'low');
}

// 7. No acumulación con discountPct > 0 o priceOverridden
{
  const items: ComboCartInput[] = [
    { productId: 'p-pintura', categoryId: null, brandId: null, priceDetal: 10, quantity: 1, discountPct: 0, priceOverridden: false },
    { productId: 'p-brocha', categoryId: null, brandId: null, priceDetal: 3, quantity: 1, discountPct: 10, priceOverridden: false },
  ];
  const res = evaluateCombos(items, [makeCombo()], { todayKey: today, isGroupCompany: false });
  assert.equal(res.appliedCombos.length, 0);
  assert.equal(res.resolvedItems.find((i) => i.productId === 'p-brocha')?.discountPct, 10);
}

// 8. Vigencia, cupo, empresa del grupo y protección fiscal (nunca encarece ni < 0.01)
{
  const items: ComboCartInput[] = [
    { productId: 'p-pintura', categoryId: null, brandId: null, priceDetal: 10, quantity: 5, discountPct: 0, priceOverridden: false },
    { productId: 'p-brocha', categoryId: null, brandId: null, priceDetal: 3, quantity: 5, discountPct: 0, priceOverridden: false },
  ];
  const groupRes = evaluateCombos(items, [makeCombo({ excludeGroupCompanies: true })], { todayKey: today, isGroupCompany: true });
  assert.equal(groupRes.appliedCombos.length, 0);

  const expired = evaluateCombos(items, [makeCombo({ endsAt: new Date('2026-12-12T00:00:00.000Z') })], { todayKey: today, isGroupCompany: false });
  assert.equal(expired.appliedCombos.length, 0);

  const capped = evaluateCombos(items, [makeCombo({ maxApplicationsPerInvoice: 2, maxTotalUses: 10, usedCount: 9 })], { todayKey: today, isGroupCompany: false });
  assert.equal(capped.appliedCombos[0].applications, 1);

  const expensive = evaluateCombos(items, [makeCombo({ benefitValue: 5 })], { todayKey: today, isGroupCompany: false });
  assert.equal(expensive.appliedCombos.length, 0);
}

// 9. Sugerencias cuando detonante está y falta beneficio
{
  const items: ComboCartInput[] = [
    { productId: 'p-pintura', categoryId: null, brandId: null, priceDetal: 10, quantity: 1, discountPct: 0, priceOverridden: false },
  ];
  const res = evaluateCombos(items, [makeCombo({ rewardQty: 3 })], { todayKey: today, isGroupCompany: false });
  assert.equal(res.suggestions.length, 1);
  assert.equal(res.suggestions[0].remainingRewardQty, 3);
}

// 10. Validación de devolución parcial NCV
{
  const invoiceItems = [
    { id: 'ii-1', productName: 'Pintura', quantity: 1, unitPriceWithIva: 9.99, comboId: 'c1', comboName: 'Pintura + Brocha', comboRole: 'TRIGGER' as const, comboOriginalPriceUsd: null },
    { id: 'ii-2', productName: 'Brocha', quantity: 1, unitPriceWithIva: 1.0, comboId: 'c1', comboName: 'Pintura + Brocha', comboRole: 'REWARD' as const, comboOriginalPriceUsd: 3.0 },
  ];
  const comboMeta = new Map([['c1', { triggerMinQty: 1, rewardQty: 1 }]]);

  // Devolver solo pintura -> bloquea y reporta $2 de ahorro injustificado
  const blocked = validateComboPartialReturn({
    invoiceItems,
    alreadyReturnedByItemId: new Map(),
    returningByItemId: new Map([['ii-1', 1]]),
    comboMeta,
  });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.violations.length, 1);
  assert.equal(blocked.violations[0].unjustifiedSavingsUsd, 2);

  // Devolver ambos -> ok
  const full = validateComboPartialReturn({
    invoiceItems,
    alreadyReturnedByItemId: new Map(),
    returningByItemId: new Map([['ii-1', 1], ['ii-2', 1]]),
    comboMeta,
  });
  assert.equal(full.ok, true);
}

// 11. Semáforo de margen combinado (fiscal vs no fiscal, con brecha)
{
  const m = computeComboMargin({
    triggerPriceWithIva: 9.99,
    triggerIvaRate: 0.16,
    triggerEffectiveCostUsd: 5.5,
    triggerMinQty: 1,
    rewardOriginalPriceWithIva: 3.0,
    rewardPromoPriceWithIva: 1.0,
    rewardIvaRate: 0.16,
    rewardEffectiveCostUsd: 1.5,
    rewardQty: 1,
  });
  assert.equal(m.status, 'OK');
  assert.ok(m.fiscalProfitUsd > 0);
  assert.ok(m.nonFiscalProfitUsd > m.fiscalProfitUsd);

  const loss = computeComboMargin({
    triggerPriceWithIva: 5.0,
    triggerIvaRate: 0.16,
    triggerEffectiveCostUsd: 4.5,
    triggerMinQty: 1,
    rewardOriginalPriceWithIva: 3.0,
    rewardPromoPriceWithIva: 0.5,
    rewardIvaRate: 0.16,
    rewardEffectiveCostUsd: 2.0,
    rewardQty: 1,
  });
  assert.equal(loss.status, 'LOSS');
}

console.log('combo-engine.check.ts: ALL 11 TESTS PASSED');
```

- [ ] **Step 2: Correr la prueba para verificar que falla**

Run: `node apps/api/src/modules/combos/combo-engine.check.ts`
Expected: FAIL (`Cannot find module './combo-engine.ts'`).

- [ ] **Step 3: Implementar `apps/api/src/modules/combos/combo-engine.ts`**

```ts
export type ComboBenefitTypeValue = 'FIXED_PRICE' | 'DISCOUNT_PCT';
export type ComboItemRoleValue = 'TRIGGER' | 'REWARD';

export interface ComboRule {
  id: string;
  name: string;
  promoText: string | null;
  isActive: boolean;
  triggerProductIds: string[];
  triggerCategoryId: string | null;
  triggerBrandId: string | null;
  triggerMinQty: number;
  rewardProductIds: string[];
  rewardCategoryId: string | null;
  rewardBrandId: string | null;
  rewardQty: number;
  benefitType: ComboBenefitTypeValue;
  benefitValue: number;
  startsAt: Date | string | null;
  endsAt: Date | string | null;
  priority: number;
  maxApplicationsPerInvoice: number | null;
  maxTotalUses: number | null;
  usedCount: number;
  cashOnly: boolean;
  excludeGroupCompanies: boolean;
  createdAt: Date | string;
}

export interface ComboCartInput {
  productId: string;
  categoryId: string | null;
  brandId: string | null;
  priceDetal: number;
  quantity: number;
  unitPrice?: number;
  discountPct: number;
  priceOverridden: boolean;
}

export interface ComboResolvedItem {
  productId: string;
  quantity: number;
  unitPrice: number; // precio unitario CON IVA en USD
  discountPct: number;
  priceOverridden: boolean;
  comboId: string | null;
  comboName: string | null;
  comboRole: ComboItemRoleValue | null;
  comboApplications: number | null;
  comboOriginalPriceUsd: number | null;
}

export interface AppliedComboSummary {
  comboId: string;
  comboName: string;
  applications: number;
  totalSavingsUsd: number;
  cashOnly: boolean;
}

export interface ComboSuggestion {
  comboId: string;
  comboName: string;
  promoText: string | null;
  remainingRewardQty: number;
  benefitType: ComboBenefitTypeValue;
  benefitValue: number;
  rewardProductIds: string[];
  rewardCategoryId: string | null;
  rewardBrandId: string | null;
  cashOnly: boolean;
}

export interface EvaluateCombosContext {
  todayKey: Date;
  isGroupCompany: boolean;
  categoryParentMap?: Map<string, string | null>;
}

export interface EvaluateCombosResult {
  resolvedItems: ComboResolvedItem[];
  appliedCombos: AppliedComboSummary[];
  suggestions: ComboSuggestion[];
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function toDayMs(d: Date | string | null): number | null {
  if (!d) return null;
  const date = typeof d === 'string' ? new Date(d) : d;
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

function categoryMatches(
  itemCategoryId: string | null,
  targetCategoryId: string,
  parentMap?: Map<string, string | null>,
): boolean {
  if (!itemCategoryId) return false;
  let cur: string | null | undefined = itemCategoryId;
  const seen = new Set<string>();
  while (cur && !seen.has(cur)) {
    if (cur === targetCategoryId) return true;
    seen.add(cur);
    cur = parentMap?.get(cur) ?? null;
  }
  return false;
}

function matchesCriteria(
  item: { productId: string; categoryId: string | null; brandId: string | null },
  productIds: string[],
  categoryId: string | null,
  brandId: string | null,
  parentMap?: Map<string, string | null>,
): boolean {
  if (productIds.length > 0) {
    return productIds.includes(item.productId);
  }
  if (!categoryId && !brandId) return false;
  if (categoryId && !categoryMatches(item.categoryId, categoryId, parentMap)) return false;
  if (brandId && item.brandId !== brandId) return false;
  return true;
}

function computePromoPrice(priceDetal: number, combo: ComboRule): number | null {
  let promo: number;
  if (combo.benefitType === 'FIXED_PRICE') {
    promo = round2(combo.benefitValue);
  } else {
    promo = round2(priceDetal * (1 - combo.benefitValue / 100));
  }
  promo = Math.max(0.01, promo);
  if (promo >= priceDetal - 0.001) return null;
  return promo;
}

interface PoolEntry {
  productId: string;
  categoryId: string | null;
  brandId: string | null;
  priceDetal: number;
  remainingQty: number;
}

export function evaluateCombos(
  items: ComboCartInput[],
  combos: ComboRule[],
  ctx: EvaluateCombosContext,
): EvaluateCombosResult {
  const todayMs = toDayMs(ctx.todayKey)!;
  const resolvedItems: ComboResolvedItem[] = [];
  const appliedCombos: AppliedComboSummary[] = [];
  const suggestions: ComboSuggestion[] = [];

  // 1. Separar líneas manuales (intactas, no participan en combos) y consolidar líneas normales por productId
  const poolMap = new Map<string, PoolEntry>();
  const poolOrder: string[] = [];

  for (const item of items) {
    if (item.quantity <= 0) continue;
    const isManual = item.priceOverridden || (item.discountPct || 0) > 0;
    if (isManual) {
      resolvedItems.push({
        productId: item.productId,
        quantity: item.quantity,
        unitPrice: item.unitPrice ?? item.priceDetal,
        discountPct: item.discountPct || 0,
        priceOverridden: item.priceOverridden,
        comboId: null,
        comboName: null,
        comboRole: null,
        comboApplications: null,
        comboOriginalPriceUsd: null,
      });
      continue;
    }
    const existing = poolMap.get(item.productId);
    if (existing) {
      existing.remainingQty = round2(existing.remainingQty + item.quantity);
    } else {
      poolMap.set(item.productId, {
        productId: item.productId,
        categoryId: item.categoryId,
        brandId: item.brandId,
        priceDetal: item.priceDetal,
        remainingQty: item.quantity,
      });
      poolOrder.push(item.productId);
    }
  }

  const pool = poolOrder.map((id) => poolMap.get(id)!);

  // 2. Filtrar y ordenar combos elegibles
  const eligibleCombos = combos
    .filter((c) => {
      if (!c.isActive) return false;
      if (c.triggerMinQty <= 0 || c.rewardQty <= 0) return false;
      if (ctx.isGroupCompany && c.excludeGroupCompanies) return false;
      const startMs = toDayMs(c.startsAt);
      const endMs = toDayMs(c.endsAt);
      if (startMs !== null && todayMs < startMs) return false;
      if (endMs !== null && todayMs > endMs) return false;
      if (c.maxTotalUses !== null && c.usedCount >= c.maxTotalUses) return false;
      return true;
    })
    .sort((a, b) => {
      if (b.priority !== a.priority) return b.priority - a.priority;
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });

  // Track de aplicaciones ya logradas por combo para sugerencias parciales
  const appliedMap = new Map<string, { apps: number; assignedRewardQty: number; maxPossibleRewardQty: number }>();

  // 3. Aplicar combos en orden de prioridad
  for (const combo of eligibleCombos) {
    const triggerEntries: PoolEntry[] = [];
    const rewardOnlyEntries: PoolEntry[] = [];
    const sharedEntries: PoolEntry[] = [];

    for (const entry of pool) {
      if (entry.remainingQty <= 0) continue;
      const isTrig = matchesCriteria(entry, combo.triggerProductIds, combo.triggerCategoryId, combo.triggerBrandId, ctx.categoryParentMap);
      const promoPrice = computePromoPrice(entry.priceDetal, combo);
      const isRew = promoPrice !== null && matchesCriteria(entry, combo.rewardProductIds, combo.rewardCategoryId, combo.rewardBrandId, ctx.categoryParentMap);

      if (isTrig && isRew) sharedEntries.push(entry);
      else if (isTrig) triggerEntries.push(entry);
      else if (isRew) rewardOnlyEntries.push(entry);
    }

    const trigOnlyQty = triggerEntries.reduce((s, e) => s + e.remainingQty, 0);
    const sharedQty = sharedEntries.reduce((s, e) => s + e.remainingQty, 0);
    const rewOnlyQty = rewardOnlyEntries.reduce((s, e) => s + e.remainingQty, 0);

    // Máximo teórico de aplicaciones según detonantes disponibles (para saber si aplica o sugiere)
    let capApps = Infinity;
    if (combo.maxApplicationsPerInvoice !== null) {
      capApps = Math.min(capApps, combo.maxApplicationsPerInvoice);
    }
    if (combo.maxTotalUses !== null) {
      capApps = Math.min(capApps, Math.max(0, combo.maxTotalUses - combo.usedCount));
    }
    if (capApps <= 0) continue;

    // Sin beneficio en el carrito: no consumir detonante (se evalúa luego para sugerencias)
    if (rewOnlyQty + sharedQty <= 0) continue;

    // Calcular cuántas aplicaciones reales con al menos 1 unidad de beneficio se pueden concretar
    let maxAppsByTrigger = Math.floor((trigOnlyQty + sharedQty) / combo.triggerMinQty);
    maxAppsByTrigger = Math.min(maxAppsByTrigger, capApps);
    if (maxAppsByTrigger <= 0) continue;

    // Si los únicos beneficios están en sharedEntries, verificar que sobre al menos algo después de reservar triggerMinQty
    let effectiveApps = 0;
    let maxRewardBudget = 0;
    for (let apps = maxAppsByTrigger; apps >= 1; apps--) {
      const trigNeeded = apps * combo.triggerMinQty;
      const sharedUsedForTrig = Math.max(0, trigNeeded - trigOnlyQty);
      const availRewardQty = rewOnlyQty + Math.max(0, sharedQty - sharedUsedForTrig);
      if (availRewardQty > 0) {
        // Ajustar apps a las necesarias para cubrir availRewardQty
        const neededApps = Math.min(apps, Math.ceil(availRewardQty / combo.rewardQty));
        const trigForNeeded = neededApps * combo.triggerMinQty;
        const sharedForTrigNeeded = Math.max(0, trigForNeeded - trigOnlyQty);
        const finalAvailReward = rewOnlyQty + Math.max(0, sharedQty - sharedForTrigNeeded);
        if (finalAvailReward > 0) {
          effectiveApps = neededApps;
          maxRewardBudget = Math.min(finalAvailReward, neededApps * combo.rewardQty);
          break;
        }
      }
    }

    if (effectiveApps <= 0 || maxRewardBudget <= 0) continue;

    // Consumir detonantes: primero triggerEntries exclusivos, luego sharedEntries (más caros primero como trigger para dejar los baratos como reward)
    let trigToConsume = effectiveApps * combo.triggerMinQty;
    const sortedSharedForTrig = [...sharedEntries].sort((a, b) => b.priceDetal - a.priceDetal);
    for (const entry of [...triggerEntries, ...sortedSharedForTrig]) {
      if (trigToConsume <= 0) break;
      const take = Math.min(entry.remainingQty, trigToConsume);
      if (take <= 0) continue;
      entry.remainingQty = round2(entry.remainingQty - take);
      trigToConsume = round2(trigToConsume - take);
      resolvedItems.push({
        productId: entry.productId,
        quantity: take,
        unitPrice: entry.priceDetal,
        discountPct: 0,
        priceOverridden: false,
        comboId: combo.id,
        comboName: combo.name,
        comboRole: 'TRIGGER',
        comboApplications: effectiveApps,
        comboOriginalPriceUsd: null,
      });
    }

    // Consumir beneficios: ordenar por menor priceDetal primero
    const rewardCandidates = [...rewardOnlyEntries, ...sharedEntries]
      .filter((e) => e.remainingQty > 0)
      .sort((a, b) => a.priceDetal - b.priceDetal);

    let rewToAssign = maxRewardBudget;
    let totalSavings = 0;
    let assignedRewardQty = 0;

    for (const entry of rewardCandidates) {
      if (rewToAssign <= 0) break;
      const promoPrice = computePromoPrice(entry.priceDetal, combo);
      if (promoPrice === null) continue;
      const take = Math.min(entry.remainingQty, rewToAssign);
      if (take <= 0) continue;
      entry.remainingQty = round2(entry.remainingQty - take);
      rewToAssign = round2(rewToAssign - take);
      assignedRewardQty = round2(assignedRewardQty + take);
      totalSavings += (entry.priceDetal - promoPrice) * take;

      resolvedItems.push({
        productId: entry.productId,
        quantity: take,
        unitPrice: promoPrice,
        discountPct: 0,
        priceOverridden: false,
        comboId: combo.id,
        comboName: combo.name,
        comboRole: 'REWARD',
        comboApplications: effectiveApps,
        comboOriginalPriceUsd: entry.priceDetal,
      });
    }

    if (assignedRewardQty > 0) {
      appliedCombos.push({
        comboId: combo.id,
        comboName: combo.name,
        applications: effectiveApps,
        totalSavingsUsd: round2(totalSavings),
        cashOnly: combo.cashOnly,
      });
      appliedMap.set(combo.id, {
        apps: effectiveApps,
        assignedRewardQty,
        maxPossibleRewardQty: effectiveApps * combo.rewardQty,
      });
    }
  }

  // 4. Emitir sugerencias para combos con detonante presente (ya aplicado con cupo reward sobrante, o detonante libre aún sin consumir)
  for (const combo of eligibleCombos) {
    const partial = appliedMap.get(combo.id);
    if (partial && partial.assignedRewardQty < partial.maxPossibleRewardQty) {
      suggestions.push({
        comboId: combo.id,
        comboName: combo.name,
        promoText: combo.promoText,
        remainingRewardQty: round2(partial.maxPossibleRewardQty - partial.assignedRewardQty),
        benefitType: combo.benefitType,
        benefitValue: combo.benefitValue,
        rewardProductIds: combo.rewardProductIds,
        rewardCategoryId: combo.rewardCategoryId,
        rewardBrandId: combo.rewardBrandId,
        cashOnly: combo.cashOnly,
      });
      continue;
    }

    if (partial) continue;

    // Verificar si quedan unidades libres en el pool que satisfacen el detonante
    const freeTrigQty = pool
      .filter((e) => e.remainingQty > 0 && matchesCriteria(e, combo.triggerProductIds, combo.triggerCategoryId, combo.triggerBrandId, ctx.categoryParentMap))
      .reduce((s, e) => s + e.remainingQty, 0);

    let possibleApps = Math.floor(freeTrigQty / combo.triggerMinQty);
    if (combo.maxApplicationsPerInvoice !== null) {
      possibleApps = Math.min(possibleApps, combo.maxApplicationsPerInvoice);
    }
    if (combo.maxTotalUses !== null) {
      possibleApps = Math.min(possibleApps, Math.max(0, combo.maxTotalUses - combo.usedCount));
    }
    if (possibleApps > 0) {
      suggestions.push({
        comboId: combo.id,
        comboName: combo.name,
        promoText: combo.promoText,
        remainingRewardQty: round2(possibleApps * combo.rewardQty),
        benefitType: combo.benefitType,
        benefitValue: combo.benefitValue,
        rewardProductIds: combo.rewardProductIds,
        rewardCategoryId: combo.rewardCategoryId,
        rewardBrandId: combo.rewardBrandId,
        cashOnly: combo.cashOnly,
      });
    }
  }

  // 5. Emitir unidades sobrantes del pool a precio normal
  for (const entry of pool) {
    if (entry.remainingQty <= 0) continue;
    resolvedItems.push({
      productId: entry.productId,
      quantity: entry.remainingQty,
      unitPrice: entry.priceDetal,
      discountPct: 0,
      priceOverridden: false,
      comboId: null,
      comboName: null,
      comboRole: null,
      comboApplications: null,
      comboOriginalPriceUsd: null,
    });
  }

  return { resolvedItems, appliedCombos, suggestions };
}

// ============================================
// VALIDACION DE DEVOLUCION PARCIAL DE COMBO (NCV)
// ============================================

export interface ComboReturnInvoiceItem {
  id: string;
  productName: string;
  quantity: number;
  unitPriceWithIva: number;
  comboId: string | null;
  comboName: string | null;
  comboRole: ComboItemRoleValue | null;
  comboOriginalPriceUsd: number | null;
}

export interface ComboReturnViolation {
  comboId: string;
  comboName: string;
  excessRewardQty: number;
  unjustifiedSavingsUsd: number;
  rewardItemIds: string[];
}

export function validateComboPartialReturn(input: {
  invoiceItems: ComboReturnInvoiceItem[];
  alreadyReturnedByItemId: Map<string, number>;
  returningByItemId: Map<string, number>;
  comboMeta: Map<string, { triggerMinQty: number; rewardQty: number }>;
}): { ok: boolean; violations: ComboReturnViolation[] } {
  const byCombo = new Map<string, ComboReturnInvoiceItem[]>();
  for (const item of input.invoiceItems) {
    if (!item.comboId || !item.comboRole) continue;
    const list = byCombo.get(item.comboId) ?? [];
    list.push(item);
    byCombo.set(item.comboId, list);
  }

  const violations: ComboReturnViolation[] = [];

  for (const [comboId, group] of byCombo.entries()) {
    const meta = input.comboMeta.get(comboId) ?? { triggerMinQty: 1, rewardQty: 1 };
    let remainingTriggerQty = 0;
    let remainingRewardQty = 0;
    const activeRewards: { item: ComboReturnInvoiceItem; remQty: number; unitSavings: number }[] = [];

    for (const item of group) {
      const prev = input.alreadyReturnedByItemId.get(item.id) ?? 0;
      const curr = input.returningByItemId.get(item.id) ?? 0;
      const rem = Math.max(0, round2(item.quantity - prev - curr));
      if (item.comboRole === 'TRIGGER') {
        remainingTriggerQty = round2(remainingTriggerQty + rem);
      } else if (item.comboRole === 'REWARD') {
        remainingRewardQty = round2(remainingRewardQty + rem);
        if (rem > 0) {
          const orig = item.comboOriginalPriceUsd ?? item.unitPriceWithIva;
          activeRewards.push({
            item,
            remQty: rem,
            unitSavings: Math.max(0, round2(orig - item.unitPriceWithIva)),
          });
        }
      }
    }

    const maxAllowedReward = Math.floor(remainingTriggerQty / meta.triggerMinQty) * meta.rewardQty;
    if (remainingRewardQty > maxAllowedReward + 0.0001) {
      let excess = round2(remainingRewardQty - maxAllowedReward);
      let savings = 0;
      const rewardItemIds: string[] = [];
      for (const r of activeRewards) {
        if (excess <= 0) break;
        const take = Math.min(r.remQty, excess);
        savings += take * r.unitSavings;
        excess = round2(excess - take);
        rewardItemIds.push(r.item.id);
      }
      violations.push({
        comboId,
        comboName: group[0].comboName || 'Combo',
        excessRewardQty: round2(remainingRewardQty - maxAllowedReward),
        unjustifiedSavingsUsd: round2(savings),
        rewardItemIds,
      });
    }
  }

  return { ok: violations.length === 0, violations };
}

// ============================================
// SIMULADOR / SEMAFORO DE RENTABILIDAD COMBINADA
// ============================================

export type ComboMarginStatus = 'OK' | 'LOW' | 'LOSS';

export interface ComboMarginResult {
  regularTotalUsd: number;
  comboTotalUsd: number;
  customerSavingsUsd: number;
  totalEffectiveCostUsd: number;
  fiscalRevenueUsd: number;
  fiscalProfitUsd: number;
  fiscalMarginPct: number;
  nonFiscalProfitUsd: number;
  nonFiscalMarginPct: number;
  status: ComboMarginStatus;
}

export function computeComboMargin(input: {
  triggerPriceWithIva: number;
  triggerIvaRate: number;
  triggerEffectiveCostUsd: number;
  triggerMinQty: number;
  rewardOriginalPriceWithIva: number;
  rewardPromoPriceWithIva: number;
  rewardIvaRate: number;
  rewardEffectiveCostUsd: number;
  rewardQty: number;
}): ComboMarginResult {
  const regularTotalUsd = round2(
    input.triggerPriceWithIva * input.triggerMinQty + input.rewardOriginalPriceWithIva * input.rewardQty,
  );
  const comboTotalUsd = round2(
    input.triggerPriceWithIva * input.triggerMinQty + input.rewardPromoPriceWithIva * input.rewardQty,
  );
  const customerSavingsUsd = round2(Math.max(0, regularTotalUsd - comboTotalUsd));
  const totalEffectiveCostUsd = round2(
    input.triggerEffectiveCostUsd * input.triggerMinQty + input.rewardEffectiveCostUsd * input.rewardQty,
  );

  const trigNet = (input.triggerPriceWithIva / (1 + input.triggerIvaRate)) * input.triggerMinQty;
  const rewNet = (input.rewardPromoPriceWithIva / (1 + input.rewardIvaRate)) * input.rewardQty;
  const fiscalRevenueUsd = round2(trigNet + rewNet);
  const fiscalProfitUsd = round2(fiscalRevenueUsd - totalEffectiveCostUsd);
  const fiscalMarginPct = fiscalRevenueUsd > 0 ? round2((fiscalProfitUsd / fiscalRevenueUsd) * 100) : 0;

  const nonFiscalProfitUsd = round2(comboTotalUsd - totalEffectiveCostUsd);
  const nonFiscalMarginPct = comboTotalUsd > 0 ? round2((nonFiscalProfitUsd / comboTotalUsd) * 100) : 0;

  const status: ComboMarginStatus =
    fiscalProfitUsd < 0 ? 'LOSS' : fiscalMarginPct < 10 ? 'LOW' : 'OK';

  return {
    regularTotalUsd,
    comboTotalUsd,
    customerSavingsUsd,
    totalEffectiveCostUsd,
    fiscalRevenueUsd,
    fiscalProfitUsd,
    fiscalMarginPct,
    nonFiscalProfitUsd,
    nonFiscalMarginPct,
    status,
  };
}
```

- [ ] **Step 4: Correr las pruebas unitarias y verificar que pasen**

Run: `node apps/api/src/modules/combos/combo-engine.check.ts`
Expected: `combo-engine.check.ts: ALL 11 TESTS PASSED`

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/modules/combos/combo-engine.ts apps/api/src/modules/combos/combo-engine.check.ts
git commit -m "feat: Session 205 - motor puro de combos y pruebas unitarias"
```

---

### Task 3: Permiso `'combos'`, opt-in `combosEnabled`, sidebar y clave dinámica

**Files:**
- Modify: `apps/api/src/modules/role-permissions/role-permissions.service.ts:7-16`
- Modify: `apps/api/src/modules/company-config/dto/update-company-config.dto.ts`
- Modify: `apps/web/src/lib/module-groups.ts:6-36`
- Modify: `apps/web/src/middleware.ts:22-26`
- Modify: `apps/web/src/app/(dashboard)/settings/dynamic-keys/page.tsx:29-53`
- Modify: `apps/web/src/components/sidebar.tsx`
- Modify: `apps/web/src/app/(dashboard)/settings/page.tsx`

- [ ] **Step 1: Agregar `'combos'` a `VALID_MODULES` y `combosEnabled` a `UpdateCompanyConfigDto`**

En `apps/api/src/modules/role-permissions/role-permissions.service.ts`: agregar `'combos'` dentro del array `VALID_MODULES`.

En `apps/api/src/modules/company-config/dto/update-company-config.dto.ts`:
```ts
  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  combosEnabled?: boolean;
```

- [ ] **Step 2: Registrar permiso y ruta en frontend (`module-groups.ts`, `middleware.ts`, `dynamic-keys/page.tsx`)**

En `apps/web/src/lib/module-groups.ts`, dentro de `Acceso a Modulos`:
```ts
      { key: 'combos', label: 'Combos y promociones emparejadas' },
```

En `apps/web/src/middleware.ts`, justo antes de `['/sales', ['sales']]`:
```ts
  ['/sales/combos', ['combos']],
```

En `apps/web/src/app/(dashboard)/settings/dynamic-keys/page.tsx`, en `PERM_LABELS`:
```ts
  OVERRIDE_COMBO_RETURN: 'Autorizar devolución parcial de combo',
```

- [ ] **Step 3: Agregar ítem `Combos` al sidebar y toggle `combosEnabled` en `/settings`**

En `apps/web/src/components/sidebar.tsx`:
- Agregar `combosOnly?: boolean;` en `interface MenuItem`.
- Agregar en la sección `sales`:
```tsx
      { label: 'Combos', href: '/sales/combos', icon: <Tags size={18} />, permission: 'combos', combosOnly: true, strictPermission: true },
```
- Leer `combosEnabled` del `company-config` (junto a `whatsappCampaignEnabled`, `clientPortalEnabled`, etc.) y filtrar `if (item.combosOnly && !combosEnabled) return false;`.

En `apps/web/src/app/(dashboard)/settings/page.tsx`:
- Agregar `combosEnabled: false` al estado del formulario, poblarlo desde `GET /company-config`, enviarlo en el `PATCH /company-config`, y renderizar el checkbox **"Combos y promociones emparejadas"** con descripción *"Permite configurar reglas de venta cruzada en /sales/combos y aplicarlas automáticamente en el POS"*.

- [ ] **Step 4: Commit**

```bash
git add apps/api/src/modules/role-permissions/role-permissions.service.ts apps/api/src/modules/company-config/dto/update-company-config.dto.ts apps/web/src/lib/module-groups.ts apps/web/src/middleware.ts apps/web/src/app/(dashboard)/settings/dynamic-keys/page.tsx apps/web/src/components/sidebar.tsx apps/web/src/app/(dashboard)/settings/page.tsx
git commit -m "feat: Session 205 - permiso combos, opt-in empresa, sidebar y clave dinamica"
```

---

### Task 4: Módulo NestJS `combos` (DTOs, `CombosService`, `CombosController`, `AppModule`)

**Files:**
- Create: `apps/api/src/modules/combos/dto/create-combo.dto.ts`
- Create: `apps/api/src/modules/combos/dto/update-combo.dto.ts`
- Create: `apps/api/src/modules/combos/dto/query-combos.dto.ts`
- Create: `apps/api/src/modules/combos/combos.service.ts`
- Create: `apps/api/src/modules/combos/combos.controller.ts`
- Create: `apps/api/src/modules/combos/combos.module.ts`
- Modify: `apps/api/src/app.module.ts`

- [ ] **Step 1: Crear DTOs (`create-combo.dto.ts`, `update-combo.dto.ts`, `query-combos.dto.ts`)**

`create-combo.dto.ts`:
```ts
import {
  IsString,
  IsOptional,
  IsBoolean,
  IsArray,
  IsNumber,
  IsInt,
  IsEnum,
  Min,
  Max,
  MinLength,
} from 'class-validator';
import { ComboBenefitType } from '@prisma/client';

export class CreateComboDto {
  @IsString()
  @MinLength(2)
  name: string;

  @IsOptional()
  @IsString()
  promoText?: string | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  triggerProductIds?: string[];

  @IsOptional()
  @IsString()
  triggerCategoryId?: string | null;

  @IsOptional()
  @IsString()
  triggerBrandId?: string | null;

  @IsNumber()
  @Min(0.01)
  triggerMinQty: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  rewardProductIds?: string[];

  @IsOptional()
  @IsString()
  rewardCategoryId?: string | null;

  @IsOptional()
  @IsString()
  rewardBrandId?: string | null;

  @IsNumber()
  @Min(0.01)
  rewardQty: number;

  @IsEnum(ComboBenefitType)
  benefitType: ComboBenefitType;

  @IsNumber()
  @Min(0.01)
  benefitValue: number;

  @IsOptional()
  @IsString()
  startsAt?: string | null; // YYYY-MM-DD

  @IsOptional()
  @IsString()
  endsAt?: string | null; // YYYY-MM-DD

  @IsOptional()
  @IsInt()
  priority?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxApplicationsPerInvoice?: number | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  maxTotalUses?: number | null;

  @IsOptional()
  @IsBoolean()
  cashOnly?: boolean;

  @IsOptional()
  @IsBoolean()
  excludeGroupCompanies?: boolean;
}
```

`update-combo.dto.ts`:
```ts
import { PartialType } from '@nestjs/mapped-types';
import { CreateComboDto } from './create-combo.dto';

export class UpdateComboDto extends PartialType(CreateComboDto) {}
```

`query-combos.dto.ts`:
```ts
import { IsOptional, IsString, IsIn, IsArray, IsNumber, IsEnum, Min } from 'class-validator';
import { ComboBenefitType } from '@prisma/client';

export class QueryCombosDto {
  @IsOptional()
  @IsIn(['ALL', 'ACTIVE', 'SCHEDULED', 'EXPIRED', 'PAUSED'])
  status?: 'ALL' | 'ACTIVE' | 'SCHEDULED' | 'EXPIRED' | 'PAUSED';

  @IsOptional()
  @IsString()
  search?: string;
}

export class PreviewComboMarginDto {
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  triggerProductIds?: string[];

  @IsOptional()
  @IsString()
  triggerCategoryId?: string | null;

  @IsOptional()
  @IsString()
  triggerBrandId?: string | null;

  @IsNumber()
  @Min(0.01)
  triggerMinQty: number;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  rewardProductIds?: string[];

  @IsOptional()
  @IsString()
  rewardCategoryId?: string | null;

  @IsOptional()
  @IsString()
  rewardBrandId?: string | null;

  @IsNumber()
  @Min(0.01)
  rewardQty: number;

  @IsEnum(ComboBenefitType)
  benefitType: ComboBenefitType;

  @IsNumber()
  @Min(0.01)
  benefitValue: number;
}
```

- [ ] **Step 2: Implementar `apps/api/src/modules/combos/combos.service.ts`**

Responsabilidades concretas:
- `parseDateOnly(ymd)`: convierte `'YYYY-MM-DD'` a `new Date(`${ymd}T00:00:00.000Z`)` (date-only timezone-independiente, comparado con `caracasDateKey()`).
- `validateComboData(data)`: verifica criterios detonante/beneficio, limpia `CategoryId`/`BrandId` si `ProductIds.length > 0`, valida `benefitValue` (`>= 0.01` para `FIXED_PRICE`; `> 0 && <= 90` para `DISCOUNT_PCT`), y `endsAt >= startsAt`.
- `getCategoryParentMap()`: consulta `Category` (`id, parentId`) y arma `Map<string, string | null>` + descendientes por categoría.
- `resolveSampleProduct(criteria, mode: 'worst_margin' | 'cheapest')`: dado un criterio (lista de IDs o categoría+marca), busca los productos activos correspondientes (incluyendo subcategorías hijas) y retorna el producto de peor caso para el semáforo de margen combinado (usando `buildCategoryBregaMap`, `resolveBregaPct`, `effectiveCost` e `IVA_RATES`).
- `getActiveForPos()`: si `!config.combosEnabled` devuelve `{ enabled: false, combos: [], categoryParents: {}, rewardProducts: {} }`. Si está activo, devuelve los combos vigentes hoy (`caracasDateKey()`), mapa `categoryParents` (`Record<string, string | null>`) y catálogo ligero de `rewardProducts` para los `rewardProductIds` (id, code, name, priceDetal, ivaType, stock vendible, categoryId, brandId) para que el POS pueda agregarlos en 1 clic desde la sugerencia.
- `findAll(query)`: lista combos con estado calculado (`ACTIVE | SCHEDULED | EXPIRED | PAUSED`), estadísticas agregadas desde `InvoiceItem` de facturas `PAID/PARTIAL_RETURN` (`invoicesCount`, `totalSavingsUsd`, `totalRewardRevenueUsd`) y semáforo de margen (`marginStatus`, `fiscalMarginPct`).
- `findOne(id)`: combo completo con productos detonante/beneficio resueltos (id, code, name, priceDetal, costUsd) + preview de rentabilidad.
- `previewMargin(dto)`: calcula `computeComboMargin` sobre el peor par activo que coincide con detonante y beneficio y devuelve los productos usados como referencia.
- `create()`, `update()`, `toggle()`, `remove()` (impide eliminar si `invoiceItem.count({ where: { comboId: id } }) > 0`).

- [ ] **Step 3: Implementar `combos.controller.ts`, `combos.module.ts` y registrar en `app.module.ts`**

`combos.controller.ts`:
- `@UseGuards(AuthGuard('jwt'), ModuleGuard)`
- `@Get('active')` con `@RequireModule('sales', 'combos')`
- `@Get()`, `@Get(':id')`, `@Post('preview-margin')`, `@Post()`, `@Patch(':id')`, `@Patch(':id/toggle')`, `@Delete(':id')` con `@RequireModule('combos')`.

Registrar `CombosModule` en `apps/api/src/app.module.ts`.

- [ ] **Step 4: Verificar compilación del API**

Run: `pnpm --filter api build`
Expected: compilación exitosa sin errores de TypeScript.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/modules/combos apps/api/src/app.module.ts
git commit -m "feat: Session 205 - modulo API combos con CRUD, activos POS y rentabilidad"
```

---

### Task 5: Integración de combos en `InvoicesService` (`create`, `updateItems`, `pay`)

**Files:**
- Modify: `apps/api/src/modules/invoices/invoices.module.ts`
- Modify: `apps/api/src/modules/invoices/invoices.service.ts`

- [ ] **Step 1: Inyectar `CombosService` en `InvoicesModule` e `InvoicesService`**

Importar `CombosModule` en `apps/api/src/modules/invoices/invoices.module.ts` y agregar `private readonly combosService: CombosService` en el constructor de `InvoicesService`.

- [ ] **Step 2: Evaluar combos server-side en `create()` y `updateItems()`**

Crear un helper privado `resolveInvoiceItemsWithCombos(dtoItems, productMap, config, customerId)` en `InvoicesService`:
- Si `!config?.combosEnabled`, retorna `dtoItems` tal cual con campos combo en `null`.
- Si `config.combosEnabled`:
  - Consulta `isGroupCompany` del cliente (`customerId`).
  - Obtiene `{ combos, categoryParentMap }` desde `combosService.getActiveRulesForEvaluation()`.
  - Ejecuta `evaluateCombos(inputs, combos, { todayKey: caracasDateKey(), isGroupCompany, categoryParentMap })`.
  - Retorna las líneas resueltas listas para el bucle de cálculos de IVA/Bs/costo, rellenando en cada `itemsData`:
    - `comboId`, `comboName`, `comboRole`, `comboApplications`
    - `comboOriginalPriceUsd`: valor en USD (null si no es `REWARD`)
    - `comboOriginalPriceBs`: `comboOriginalPriceUsd != null ? Math.round(comboOriginalPriceUsd * rate.rate * 100) / 100 : null`
    - `priceOverridden`: `resolved.priceOverridden` (`false` en líneas `REWARD`).

- [ ] **Step 3: Blindar `pay()` (contado `cashOnly`, stock agrupado por `productId` y cupo `usedCount`)**

En `InvoicesService.pay()`:
1. **Validación `cashOnly`:**
   - Buscar los `comboId` únicos presentes en `invoice.items` con `comboRole === 'REWARD'`.
   - Si hay combos, consultar `{ id, name, cashOnly, maxTotalUses, usedCount }`.
   - Si alguno tiene `cashOnly === true` y (`dto.isCredit` o algún pago en `dto.payments` usa un método con `createsReceivable === true`):
     - Lanzar `BadRequestException(\`El combo "${c.name}" aplica solo para ventas de contado (no crédito ni Cashea/Crediagro).\`)`.
2. **Validación de stock agrupada por `productId`:**
   - Reemplazar el chequeo por línea individual por un mapa `qtyByProductId`:
     ```ts
     const qtyByProduct = new Map<string, { qty: number; name: string }>();
     for (const item of invoice.items) {
       if (serviceIds.has(item.productId)) continue;
       const prev = qtyByProduct.get(item.productId);
       qtyByProduct.set(item.productId, {
         qty: (prev?.qty || 0) + item.quantity,
         name: prev?.name || item.productName,
       });
     }
     for (const [productId, req] of qtyByProduct.entries()) {
       const stockRecord = stockMap.get(productId);
       const available = stockRecord?.quantity ?? 0;
       if (available < req.qty) {
         const name = stockRecord?.product?.name || req.name;
         const unit = stockRecord?.product?.saleUnit || 'und';
         insufficientItems.push(`Stock insuficiente para '${name}'. Stock disponible: ${available} ${unit}`);
       }
     }
     ```
3. **Consumo atómico de cupo (`usedCount`) dentro del `$transaction`:**
   - Agrupar por `comboId` único de las líneas `REWARD` tomando `apps = item.comboApplications || 1` **una sola vez por `comboId`**:
     ```ts
     const comboAppsById = new Map<string, number>();
     for (const item of invoice.items) {
       if (item.comboId && item.comboRole === 'REWARD' && !comboAppsById.has(item.comboId)) {
         comboAppsById.set(item.comboId, item.comboApplications || 1);
       }
     }
     for (const [comboId, apps] of comboAppsById.entries()) {
       const updated = await tx.$executeRaw`
         UPDATE "Combo"
         SET "usedCount" = "usedCount" + ${apps}, "updatedAt" = NOW()
         WHERE id = ${comboId}
           AND ("maxTotalUses" IS NULL OR "usedCount" + ${apps} <= "maxTotalUses")
       `;
       if (updated === 0) {
         throw new BadRequestException(
           'Uno de los combos de esta pre-factura alcanzó su cupo máximo. Edita la pre-factura para recalcular precios.',
         );
       }
     }
     ```

- [ ] **Step 4: Verificar compilación del API**

Run: `pnpm --filter api build`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/modules/invoices/invoices.module.ts apps/api/src/modules/invoices/invoices.service.ts
git commit -m "feat: Session 205 - integracion de combos en create, updateItems y pay de facturas"
```

---

### Task 6: Devoluciones parciales (NCV) — `invoiceItemId` y bloqueo suave con clave dinámica

**Files:**
- Modify: `apps/api/src/modules/credit-debit-notes/dto/create-note.dto.ts`
- Modify: `apps/api/src/modules/credit-debit-notes/credit-debit-notes.service.ts`
- Modify: `apps/web/src/app/(dashboard)/credit-debit-notes/new/page.tsx`

- [ ] **Step 1: Agregar `comboReturnAuthorized` a `CreateNoteDto`**

En `apps/api/src/modules/credit-debit-notes/dto/create-note.dto.ts`:
```ts
  @IsOptional()
  @IsBoolean()
  comboReturnAuthorized?: boolean;
```

- [ ] **Step 2: Actualizar `CreditDebitNotesService` (`alreadyReturned`, `getReturnSummary` y `validateComboPartialReturn`)**

En `apps/api/src/modules/credit-debit-notes/credit-debit-notes.service.ts`:
1. Al guardar `noteItems` en NCV/NDV, incluir `invoiceItemId: invItem.id`.
2. Para calcular `alreadyReturned` de cada `invItem`:
   - Consultar los `creditDebitNoteItem` de notas `POSTED` `NCV` `MERCHANDISE` de `dto.invoiceId` (`select: { invoiceItemId: true, productId: true, quantity: true }`).
   - Si una fila tiene `invoiceItemId`, atribuirla exactamente a ese `invoiceItemId`. Si es histórica (`invoiceItemId === null`), asignar el fallback por `productId` de forma proporcional/secuencial sin exceder `invItem.quantity`.
   - Aplicar la misma lógica en `getReturnSummary()` para que la pantalla de nueva NCV muestre el disponible exacto por línea aunque haya 2 líneas del mismo producto (combo + normal).
3. Antes de crear la NCV (`dto.type === 'NCV' && dto.origin === 'MERCHANDISE'`):
   - Si `invoice.items` tiene líneas con `comboId`, consultar `triggerMinQty` y `rewardQty` de esos `Combo` en BD.
   - Ejecutar `validateComboPartialReturn({ invoiceItems, alreadyReturnedByItemId, returningByItemId, comboMeta })`.
   - Si `!check.ok && !dto.comboReturnAuthorized`:
     ```ts
     const v = check.violations[0];
     throw new BadRequestException({
       code: 'COMBO_PARTIAL_RETURN',
       message: `Esta devolución rompe el combo "${v.comboName}": deja ${v.excessRewardQty} und. promocional(es) sin devolver (diferencia $${v.unjustifiedSavingsUsd.toFixed(2)}). Incluye los artículos del combo o autoriza con clave dinámica.`,
       violations: check.violations,
     });
     ```
   - Si `!check.ok && dto.comboReturnAuthorized`: anexar nota `[Autorizada devolución parcial de combo]` a `notes`.

- [ ] **Step 3: Actualizar UI de nueva NCV (`apps/web/src/app/(dashboard)/credit-debit-notes/new/page.tsx`)**

- Mostrar badge compacto en cada línea de factura que tenga `comboId`:
  - `comboRole === 'TRIGGER'`: badge azul `Detonante: {comboName}`
  - `comboRole === 'REWARD'`: badge verde `Combo: {comboName}` + precio original tachado `\$X`
- Calcular en cliente el aviso preventivo si el usuario selecciona devolver un `TRIGGER` sin seleccionar el `REWARD` correspondiente:
  - Banner rojo claro explicando la diferencia en USD + botón **"Incluir artículos del combo"** (autorellena la cantidad correspondiente de las líneas `REWARD` disponibles).
- Integrar `DynamicKeyModal` con `permission="OVERRIDE_COMBO_RETURN"`: si el submit responde `code === 'COMBO_PARTIAL_RETURN'`, abrir el modal de clave dinámica y, al autorizar, reintentar `POST /credit-debit-notes` con `comboReturnAuthorized: true`.

- [ ] **Step 4: Verificar compilación API y Web**

Run: `pnpm --filter api build && pnpm --filter web build`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/modules/credit-debit-notes apps/web/src/app/(dashboard)/credit-debit-notes/new/page.tsx
git commit -m "feat: Session 205 - blindaje NCV para lineas divididas y devolucion parcial de combos"
```

---

### Task 7: Motor espejo frontend y flujo en POS (`/sales/pos`)

**Files:**
- Create: `apps/web/src/lib/combo-engine.ts`
- Modify: `apps/web/src/app/(dashboard)/sales/pos/page.tsx`

- [ ] **Step 1: Crear `apps/web/src/lib/combo-engine.ts`**

Copiar la lógica pura de `evaluateCombos` desde `apps/api/src/modules/combos/combo-engine.ts` (tipos + `evaluateCombos`, sin dependencias de Node/NestJS) para evaluar el carrito del POS en tiempo real (0 ms) con idéntica semántica que el backend.

- [ ] **Step 2: Integrar combos en `apps/web/src/app/(dashboard)/sales/pos/page.tsx`**

1. **Estado y carga inicial:**
   - Al cargar `company-config`, si `combosEnabled === true`, llamar a `GET /api/proxy/combos/active` y guardar `activeCombos`, `comboCategoryParents`, `comboRewardProducts`.
2. **Evaluación reactiva del carrito:**
   - Extender `CartItem` con `categoryId?: string | null`, `brandId?: string | null`, `comboId?: string | null`, `comboName?: string | null`, `comboRole?: 'TRIGGER' | 'REWARD' | null`, `comboOriginalPriceUsd?: number | null`.
   - Crear helper `applyCartCombos(rawCart, customerIsGroup)` que corre `evaluateCombos()` sobre el carrito manteniendo nombres/códigos/stock/ivaType de cada producto y devuelve `{ items, appliedCombos, suggestions }`.
   - Llamarlo siempre que cambie el carrito (agregar, cambiar cantidad, eliminar, aplicar descuento manual, retomar pre-factura, cambiar cliente).
   - Al enviar `POST /invoices` o `PATCH /invoices/:id/items`: enviar los ítems consolidados sin marcar `priceOverridden: true` en líneas `REWARD` (y sin `unitPrice` manual en ellas), de modo que el backend calcule y guarde el snapshot oficial.
3. **Visualización en el carrito:**
   - Línea `REWARD`: badge verde `Combo: {comboName}`, precio tachado `\$orig` → `\$promo`, deshabilitar edición manual de precio y botón `%` de descuento en esa línea (evita confusión de doble descuento).
   - Línea `TRIGGER`: etiqueta discreta `Activa combo`.
4. **Franja de sugerencias de combo (vendedor/cajero):**
   - Cuando `comboSuggestions.length > 0`, mostrar una tarjeta compacta color esmeralda/ámbar encima o al pie del carrito:
     - Texto comercial (`promoText` o `name`), cantidad elegible (`hasta N und.`) y precio/descuento.
     - Si `rewardProductIds.length === 1` y el producto está en `comboRewardProducts`: botón **`+ Agregar a \$X`** que lo agrega al carrito en 1 clic.
     - Si tiene varios productos o es por categoría/marca: botón **`Ver opciones`** que abre un mini-popover/modal buscando productos activos con stock de esos IDs / categoría / marca para agregar en 1 clic.
5. **Aviso `cashOnly` en modal de cobro:**
   - Si `appliedCombos.some(c => c.cashOnly)`: mostrar badge informativo *"Esta venta incluye combos solo de contado"* y advertir si selecciona Crédito o un método con `createsReceivable`.

- [ ] **Step 3: Verificar compilación del Web**

Run: `pnpm --filter web build`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/lib/combo-engine.ts apps/web/src/app/(dashboard)/sales/pos/page.tsx
git commit -m "feat: Session 205 - combos en tiempo real y sugerencias de venta cruzada en POS"
```

---

### Task 8: Pantallas de administración `/sales/combos`

**Files:**
- Create: `apps/web/src/app/(dashboard)/sales/combos/page.tsx`
- Create: `apps/web/src/app/(dashboard)/sales/combos/combo-form.tsx`
- Create: `apps/web/src/app/(dashboard)/sales/combos/new/page.tsx`
- Create: `apps/web/src/app/(dashboard)/sales/combos/[id]/page.tsx`

- [ ] **Step 1: Crear el listado `/sales/combos/page.tsx`**

- `useEffect(() => { document.title = 'Combos | Trinity ERP'; }, []);`
- 4 tarjetas KPI superiores: **Combos activos**, **Aplicaciones vendidas**, **Ahorro otorgado (USD)**, **Alertas de margen** (conteo de combos en estado `LOSS` o `LOW`).
- Tabs de filtro (`Todos`, `Activos`, `Programados`, `Vencidos`, `Pausados`) + buscador por nombre + botón **`+ Nuevo combo`** (`/sales/combos/new`).
- Tabla limpia con columnas: **Combo** (nombre + texto comercial), **Regla** (resumen detonante → beneficio, ej. `1 × Pintura → 3 × Brocha a \$1,00`), **Vigencia**, **Usos** (`usedCount / maxTotalUses`), **Ahorro**, **Rentabilidad** (semáforo Verde / Ámbar / Rojo con % fiscal), **Estado** (toggle rápido activar/pausar) y **Acciones** (Editar / Eliminar si `usedCount === 0`).

- [ ] **Step 2: Crear el formulario compartido `combo-form.tsx` y páginas `new/page.tsx` y `[id]/page.tsx`**

- Layout en 2 columnas (`lg:grid-cols-3`, 2 columnas formulario + 1 columna sticky **Simulador de rentabilidad en vivo**):
  - **Bloque 1 — Identidad:** Nombre, Texto comercial para el vendedor en POS, Prioridad.
  - **Bloque 2 — Detonante (lo que compra el cliente):** Selector modo (`Productos específicos` vs `Categoría / Marca`), buscador multi-producto reutilizando `/api/proxy/products?search=...` o selectores de Categoría y Marca, campo `Cantidad mínima` (`triggerMinQty`).
  - **Bloque 3 — Beneficio (lo que se lleva en promoción):** Mismo selector de alcance (`Productos específicos` vs `Categoría / Marca`), campo `Cantidad máxima por combo` (`rewardQty`, ej. `3`), tipo de beneficio (`Precio fijo USD con IVA` vs `% de descuento`), valor del beneficio.
  - **Bloque 4 — Vigencia y restricciones:** Fecha inicio (`startsAt`), Fecha fin (`endsAt`), Máx. veces por factura (`maxApplicationsPerInvoice`), Cupo total global (`maxTotalUses`), checkboxes `Solo contado (excluye crédito y Cashea)` y `Excluir empresas del grupo`.
  - **Panel lateral — Simulador de rentabilidad en vivo:** cada vez que cambian detonante/beneficio/cantidades/valor (con debounce 350 ms), llama a `POST /api/proxy/combos/preview-margin` y muestra:
    - Par de referencia evaluado (peor margen si es por categoría/marca).
    - Precio normal conjunto vs Precio en combo + Ahorro del cliente.
    - Costo efectivo combinado (con brecha).
    - Ganancia y Margen % en **Serie Fiscal** (sin IVA) y **Serie No Fiscal** (con IVA), con alerta roja clara si está a pérdida (`LOSS`) o ámbar si es `< 10%` (`LOW`).
- `new/page.tsx`: `document.title = 'Nuevo Combo | Trinity ERP'`, llama a `POST /api/proxy/combos`.
- `[id]/page.tsx`: `document.title = `${combo.name} | Trinity ERP``, carga `GET /api/proxy/combos/:id` y guarda con `PATCH /api/proxy/combos/:id`.

- [ ] **Step 3: Verificar compilación del Web**

Run: `pnpm --filter web build`
Expected: PASS sin warnings bloqueantes ni errores de tipos.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/app/(dashboard)/sales/combos
git commit -m "feat: Session 205 - pantallas de administracion de combos y simulador de rentabilidad"
```

---

### Task 9: Verificación integral, documentación (`PROJECT.md` / `PROGRESS.md`) y pre-deploy checklist

**Files:**
- Modify: `PROJECT.md`
- Modify: `PROGRESS.md`

- [ ] **Step 1: Correr pruebas unitarias y builds completos**

Run:
```bash
node apps/api/src/modules/combos/combo-engine.check.ts
pnpm --filter api build
pnpm --filter web build
```
Expected: 11/11 tests PASSED, ambos builds exitosos (código 0).

- [ ] **Step 2: Actualizar `PROJECT.md` y `PROGRESS.md`**

Registrar la **Sesión 205 — Módulo de Combos y Promociones Emparejadas**: migración `20261213120000_combos_module` + `deploy/fix-schema.sql`, permiso `'combos'`, opt-in `CompanyConfig.combosEnabled`, clave dinámica `OVERRIDE_COMBO_RETURN`, motor puro `combo-engine.ts`, POS en vivo con sugerencias, blindaje en `pay()` y NCV, y pantallas `/sales/combos`.

- [ ] **Step 3: Verificar pre-deploy checklist de `CLAUDE.md`**

Run: `git status -sb`
Confirmar que todos los archivos nuevos/modificados del backend, frontend, schema y migraciones estén staged y commiteados (sin archivos olvidados).

- [ ] **Step 4: Commit final y push**

```bash
git add PROJECT.md PROGRESS.md
git commit -m "docs: Session 205 - documentar modulo de combos y promociones emparejadas"
git push origin main
```
