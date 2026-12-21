# Control de Recepción de Compras y Rendimiento SLA Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Implementar el flujo auditable de recepción física y certificación de facturas de compra (Almacén ↔ Compras) con relojes independientes en horas corridas (72h Almacén / 24h Compras configurables), seguimiento paralelo de reclamos, enlace directo a Facturas de Compra + IA, y tablero de rendimiento exportable a Excel/PDF.

**Architecture:** Nueva entidad `PurchaseReception` (`RCP-0001`) con fotos en DigitalOcean Spaces (`PurchaseReceptionPhoto`), desacoplada de `GoodsReceipt`, controlada por el flag opt-in `CompanyConfig.purchaseReceptionEnabled` y el permiso `'recepciones-compra'`. Un motor puro de reglas (`purchase-receptions.rules.ts`) concentra todo cálculo de SLA, semáforos y agregación de KPIs por usuario y proveedor; `PurchaseOrdersService` cierra la recepción atómicamente en `ENTERED` dentro de la misma transacción de `process()`.

**Tech Stack:** NestJS, Prisma (PostgreSQL 15), DigitalOcean Spaces (`@aws-sdk/client-s3`), `sharp`, `exceljs`, `pdfkit`, Next.js 14 App Router, Tailwind CSS, TypeScript.

**Spec de referencia:** `docs/superpowers/specs/2026-12-21-recepcion-compras-sla-design.md`

---

## Mapa de archivos

### Base de datos
- Modify: `packages/database/prisma/schema.prisma` — campos en `CompanyConfig`, enums y modelos `PurchaseReception` / `PurchaseReceptionPhoto`, relaciones en `User`, `Supplier`, `PurchaseOrder`.
- Create: `packages/database/prisma/migrations/20261221200000_purchase_receptions_sla/migration.sql` — migración idempotente (`IF NOT EXISTS`).
- Modify: `deploy/fix-schema.sql` — respaldo idempotente espejo al final del archivo.

### Backend (`apps/api`)
- Modify: `apps/api/src/modules/product-images/spaces.service.ts` — agregar `getBuffer(key: string)`.
- Modify: `apps/api/src/modules/company-config/dto/update-company-config.dto.ts` — `purchaseReceptionEnabled`, `warehouseCertSlaHours`, `purchaseEntrySlaHours`.
- Modify: `apps/api/src/modules/role-permissions/role-permissions.service.ts` — agregar `'recepciones-compra'` a `VALID_MODULES`.
- Modify: `apps/api/src/modules/auth/role-permissions.ts` — agregar `'recepciones-compra'` a `SUPERVISOR`, `WAREHOUSE`, `BUYER`, `AUDITOR`.
- Create: `apps/api/src/modules/purchase-receptions/purchase-receptions.rules.ts` — motor puro de SLA, semáforo y agregación de KPIs.
- Create: `apps/api/src/modules/purchase-receptions/purchase-receptions.rules.check.ts` — pruebas unitarias del motor puro.
- Create: `apps/api/src/modules/purchase-receptions/dto/purchase-reception.dto.ts` — DTOs validados con `class-validator`.
- Create: `apps/api/src/modules/purchase-receptions/purchase-receptions.service.ts` — lógica operativa, Spaces, IA y consultas de rendimiento.
- Create: `apps/api/src/modules/purchase-receptions/purchase-receptions-report.service.ts` — exportación Excel (3 hojas) y PDF ejecutivo.
- Create: `apps/api/src/modules/purchase-receptions/purchase-receptions.controller.ts` — endpoints `/purchase-receptions/*` con guards por rol y módulo.
- Create: `apps/api/src/modules/purchase-receptions/purchase-receptions.module.ts` — módulo NestJS.
- Modify: `apps/api/src/app.module.ts` — registrar `PurchaseReceptionsModule`.
- Modify: `apps/api/src/modules/purchase-orders/dto/create-purchase-order.dto.ts` — campo opcional `receptionId?: string`.
- Modify: `apps/api/src/modules/purchase-orders/purchase-orders.service.ts` — enlazar `receptionId` en `create()`, cerrar recepción en `process()`, liberar en `cancel()`/`remove()`, incluir `reception` en `findOne()`.

### Frontend (`apps/web`)
- Modify: `apps/web/src/lib/module-groups.ts` — permiso `'recepciones-compra'`.
- Modify: `apps/web/src/middleware.ts` — ruta `['/purchases/receptions', ['recepciones-compra']]` antes de `['/purchases', ['purchases']]`.
- Modify: `apps/web/src/components/sidebar.tsx` — flag `purchaseReceptionOn`, polling liviano `/purchase-receptions/summary-badges`, ítem `Recepción y SLA` con badge bajo `COMPRAS` e `INVENTARIO`.
- Modify: `apps/web/src/app/(dashboard)/config/page.tsx` — bloque de configuración opt-in + horas SLA Almacén y Compras.
- Create: `apps/web/src/app/(dashboard)/purchases/receptions/_components/types.ts` — tipos compartidos del módulo.
- Create: `apps/web/src/app/(dashboard)/purchases/receptions/_components/register-arrival-modal.tsx` — modal rápido < 30s (móvil/PC) con `SupplierCombobox` y cámara/PDF.
- Create: `apps/web/src/app/(dashboard)/purchases/receptions/_components/certify-issue-modal.tsx` — modal de certificación con novedad + fotos de evidencia.
- Create: `apps/web/src/app/(dashboard)/purchases/receptions/_components/reception-detail-modal.tsx` — bitácora auditable, galería lightbox, resolver reclamo, vincular FC, anular.
- Create: `apps/web/src/app/(dashboard)/purchases/receptions/_components/performance-tab.tsx` — tablero de KPIs, tablas por usuario/proveedor y descargas Excel/PDF.
- Create: `apps/web/src/app/(dashboard)/purchases/receptions/page.tsx` — bandeja principal con pestañas, semáforos y acciones en 1 clic.
- Modify: `apps/web/src/components/purchase-ai-import-modal.tsx` — prop opcional `receptionPhotoSource` para disparar extracción IA directo desde una foto de recepción.
- Modify: `apps/web/src/app/(dashboard)/purchases/new/page.tsx` — lectura de `?receptionId=...`, prellenado de proveedor/n° factura, franja con fotos + botón "Leer con IA", envío de `receptionId`.
- Modify: `apps/web/src/app/(dashboard)/purchases/[id]/page.tsx` — tarjeta de trazabilidad de la recepción vinculada y galería de fotos de llegada.

---

### Task 1: Schema Prisma, migración idempotente y respaldo en `fix-schema.sql`

**Files:**
- Modify: `packages/database/prisma/schema.prisma`
- Create: `packages/database/prisma/migrations/20261221200000_purchase_receptions_sla/migration.sql`
- Modify: `deploy/fix-schema.sql`

- [ ] **Step 1: Agregar campos en `CompanyConfig` y relaciones inversas en `User`, `Supplier` y `PurchaseOrder` en `schema.prisma`**

En `packages/database/prisma/schema.prisma`:
1. En `CompanyConfig` (después de `combosEnabled`):
```prisma
  // Opt-in por empresa: control de recepcion de compras y rendimiento SLA (Almacen <-> Compras).
  purchaseReceptionEnabled       Boolean  @default(false)
  warehouseCertSlaHours          Int      @default(72)
  purchaseEntrySlaHours          Int      @default(24)
```
2. En `User` (junto a `goodsReceiptsCreated`):
```prisma
  purchaseReceptionsReceived      PurchaseReception[]      @relation("PurchaseReceptionReceiver")
  purchaseReceptionsCertified     PurchaseReception[]      @relation("PurchaseReceptionCertifier")
  purchaseReceptionsEntered       PurchaseReception[]      @relation("PurchaseReceptionEnterer")
  purchaseReceptionsClaimResolved PurchaseReception[]      @relation("PurchaseReceptionClaimResolver")
  purchaseReceptionsCancelled     PurchaseReception[]      @relation("PurchaseReceptionCanceller")
  purchaseReceptionPhotos         PurchaseReceptionPhoto[] @relation("PurchaseReceptionPhotoUploader")
```
3. En `Supplier` (junto a `goodsReceipts`):
```prisma
  purchaseReceptions    PurchaseReception[]
```
4. En `PurchaseOrder` (junto a `attachments`):
```prisma
  reception                 PurchaseReception?
```
5. Al final del bloque de COMPRAS (después de `PurchaseAttachment`):
```prisma
enum PurchaseReceptionStatus {
  IN_REVIEW
  CERTIFIED_OK
  CERTIFIED_ISSUE
  ENTERED
  CANCELLED
}

enum PurchaseClaimStatus {
  NONE
  OPEN
  RESOLVED
}

enum PurchaseReceptionPhotoKind {
  INVOICE
  ISSUE
}

model PurchaseReception {
  id                    String                   @id @default(cuid())
  number                String                   @unique // RCP-0001
  status                PurchaseReceptionStatus  @default(IN_REVIEW)
  supplierId            String
  supplier              Supplier                 @relation(fields: [supplierId], references: [id])
  supplierInvoiceNumber String?
  packagesCount         Int?
  arrivalNotes          String?
  arrivedAt             DateTime                 @default(now())
  receivedById          String
  receivedBy            User                     @relation("PurchaseReceptionReceiver", fields: [receivedById], references: [id])
  certifiedAt           DateTime?
  certifiedById         String?
  certifiedBy           User?                    @relation("PurchaseReceptionCertifier", fields: [certifiedById], references: [id])
  issueTypes            String[]                 @default([])
  issueNotes            String?
  claimStatus           PurchaseClaimStatus      @default(NONE)
  claimResolvedAt       DateTime?
  claimResolvedById     String?
  claimResolvedBy       User?                    @relation("PurchaseReceptionClaimResolver", fields: [claimResolvedById], references: [id])
  claimResolutionNote   String?
  purchaseOrderId       String?                  @unique
  purchaseOrder         PurchaseOrder?           @relation(fields: [purchaseOrderId], references: [id], onDelete: SetNull)
  enteredAt             DateTime?
  enteredById           String?
  enteredBy             User?                    @relation("PurchaseReceptionEnterer", fields: [enteredById], references: [id])
  cancelledAt           DateTime?
  cancelledById         String?
  cancelledBy           User?                    @relation("PurchaseReceptionCanceller", fields: [cancelledById], references: [id])
  cancelReason          String?
  photos                PurchaseReceptionPhoto[]
  createdAt             DateTime                 @default(now())
  updatedAt             DateTime                 @updatedAt

  @@index([status, arrivedAt])
  @@index([supplierId, arrivedAt])
  @@index([claimStatus])
  @@index([certifiedAt])
  @@index([enteredAt])
}

model PurchaseReceptionPhoto {
  id           String                     @id @default(cuid())
  receptionId  String
  reception    PurchaseReception          @relation(fields: [receptionId], references: [id], onDelete: Cascade)
  kind         PurchaseReceptionPhotoKind @default(INVOICE)
  thumbKey     String
  fullKey      String
  mimeType     String                     @default("image/webp")
  bytes        Int                        @default(0)
  uploadedById String
  uploadedBy   User                       @relation("PurchaseReceptionPhotoUploader", fields: [uploadedById], references: [id])
  createdAt    DateTime                   @default(now())

  @@index([receptionId, kind])
}
```

- [ ] **Step 2: Crear migración SQL idempotente `20261221200000_purchase_receptions_sla/migration.sql`**

```sql
-- Control de recepcion de compras y rendimiento SLA (Almacen <-> Compras)
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "purchaseReceptionEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "warehouseCertSlaHours" INTEGER NOT NULL DEFAULT 72;
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "purchaseEntrySlaHours" INTEGER NOT NULL DEFAULT 24;

DO $$ BEGIN
    CREATE TYPE "PurchaseReceptionStatus" AS ENUM ('IN_REVIEW', 'CERTIFIED_OK', 'CERTIFIED_ISSUE', 'ENTERED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE "PurchaseClaimStatus" AS ENUM ('NONE', 'OPEN', 'RESOLVED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE "PurchaseReceptionPhotoKind" AS ENUM ('INVOICE', 'ISSUE');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "PurchaseReception" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "status" "PurchaseReceptionStatus" NOT NULL DEFAULT 'IN_REVIEW',
    "supplierId" TEXT NOT NULL,
    "supplierInvoiceNumber" TEXT,
    "packagesCount" INTEGER,
    "arrivalNotes" TEXT,
    "arrivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "receivedById" TEXT NOT NULL,
    "certifiedAt" TIMESTAMP(3),
    "certifiedById" TEXT,
    "issueTypes" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "issueNotes" TEXT,
    "claimStatus" "PurchaseClaimStatus" NOT NULL DEFAULT 'NONE',
    "claimResolvedAt" TIMESTAMP(3),
    "claimResolvedById" TEXT,
    "claimResolutionNote" TEXT,
    "purchaseOrderId" TEXT,
    "enteredAt" TIMESTAMP(3),
    "enteredById" TEXT,
    "cancelledAt" TIMESTAMP(3),
    "cancelledById" TEXT,
    "cancelReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PurchaseReception_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "PurchaseReceptionPhoto" (
    "id" TEXT NOT NULL,
    "receptionId" TEXT NOT NULL,
    "kind" "PurchaseReceptionPhotoKind" NOT NULL DEFAULT 'INVOICE',
    "thumbKey" TEXT NOT NULL,
    "fullKey" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL DEFAULT 'image/webp',
    "bytes" INTEGER NOT NULL DEFAULT 0,
    "uploadedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PurchaseReceptionPhoto_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "PurchaseReception_number_key" ON "PurchaseReception"("number");
CREATE UNIQUE INDEX IF NOT EXISTS "PurchaseReception_purchaseOrderId_key" ON "PurchaseReception"("purchaseOrderId");
CREATE INDEX IF NOT EXISTS "PurchaseReception_status_arrivedAt_idx" ON "PurchaseReception"("status", "arrivedAt");
CREATE INDEX IF NOT EXISTS "PurchaseReception_supplierId_arrivedAt_idx" ON "PurchaseReception"("supplierId", "arrivedAt");
CREATE INDEX IF NOT EXISTS "PurchaseReception_claimStatus_idx" ON "PurchaseReception"("claimStatus");
CREATE INDEX IF NOT EXISTS "PurchaseReception_certifiedAt_idx" ON "PurchaseReception"("certifiedAt");
CREATE INDEX IF NOT EXISTS "PurchaseReception_enteredAt_idx" ON "PurchaseReception"("enteredAt");
CREATE INDEX IF NOT EXISTS "PurchaseReceptionPhoto_receptionId_kind_idx" ON "PurchaseReceptionPhoto"("receptionId", "kind");

DO $$ BEGIN
    ALTER TABLE "PurchaseReception" ADD CONSTRAINT "PurchaseReception_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE "PurchaseReception" ADD CONSTRAINT "PurchaseReception_receivedById_fkey" FOREIGN KEY ("receivedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE "PurchaseReception" ADD CONSTRAINT "PurchaseReception_certifiedById_fkey" FOREIGN KEY ("certifiedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE "PurchaseReception" ADD CONSTRAINT "PurchaseReception_claimResolvedById_fkey" FOREIGN KEY ("claimResolvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE "PurchaseReception" ADD CONSTRAINT "PurchaseReception_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "PurchaseOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE "PurchaseReception" ADD CONSTRAINT "PurchaseReception_enteredById_fkey" FOREIGN KEY ("enteredById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE "PurchaseReception" ADD CONSTRAINT "PurchaseReception_cancelledById_fkey" FOREIGN KEY ("cancelledById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE "PurchaseReceptionPhoto" ADD CONSTRAINT "PurchaseReceptionPhoto_receptionId_fkey" FOREIGN KEY ("receptionId") REFERENCES "PurchaseReception"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE "PurchaseReceptionPhoto" ADD CONSTRAINT "PurchaseReceptionPhoto_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Habilitar el permiso 'recepciones-compra' por defecto en roles existentes (si tienen RolePermission)
UPDATE "RolePermission"
SET "modules" = array_append("modules", 'recepciones-compra')
WHERE "role" IN ('SUPERVISOR', 'WAREHOUSE', 'BUYER', 'AUDITOR')
  AND NOT ('recepciones-compra' = ANY("modules"));
```

- [ ] **Step 3: Espejar el SQL anterior al final de `deploy/fix-schema.sql`**

Agregar el bloque completo de la migración al final de `deploy/fix-schema.sql` para mantener la red de seguridad de deploy.

- [ ] **Step 4: Validar schema y regenerar cliente Prisma**

Run: `pnpm --filter @trinity/database exec prisma validate && pnpm --filter @trinity/database exec prisma generate`
Expected: `The schema at prisma/schema.prisma is valid` y Prisma Client generado sin errores.

---

### Task 2: Motor puro de cálculo SLA y rendimiento (TDD)

**Files:**
- Create: `apps/api/src/modules/purchase-receptions/purchase-receptions.rules.ts`
- Test: `apps/api/src/modules/purchase-receptions/purchase-receptions.rules.check.ts`

- [ ] **Step 1: Escribir las pruebas unitarias primero (`purchase-receptions.rules.check.ts`)**

```ts
import * as assert from 'assert';
import {
  diffHours,
  classifySlaStatus,
  computeReceptionMetrics,
  aggregatePerformance,
  SlaConfig,
  ReceptionMetricInput,
} from './purchase-receptions.rules';

const SLA: SlaConfig = { warehouseCertSlaHours: 72, purchaseEntrySlaHours: 24 };
const H = 3600 * 1000;
const BASE = new Date('2026-12-01T12:00:00.000Z');
const at = (hours: number) => new Date(BASE.getTime() + hours * H);

// 1. diffHours nunca es negativo y redondea a 1 decimal
assert.strictEqual(diffHours(BASE, at(10.26)), 10.3);
assert.strictEqual(diffHours(at(5), BASE), 0);

// 2. Semáforo SLA: <65% OK, 65-89% WARNING, 90-100% CRITICAL, >100% OVERDUE
assert.strictEqual(classifySlaStatus(40, 72), 'OK');
assert.strictEqual(classifySlaStatus(50, 72), 'WARNING');
assert.strictEqual(classifySlaStatus(66, 72), 'CRITICAL');
assert.strictEqual(classifySlaStatus(72, 72), 'CRITICAL');
assert.strictEqual(classifySlaStatus(72.1, 72), 'OVERDUE');

// 3. Recepción abierta IN_REVIEW con 80h -> vencida en vivo
const openOverdue: ReceptionMetricInput = {
  id: 'r1',
  status: 'IN_REVIEW',
  supplierId: 's1',
  supplierName: 'Prov A',
  arrivedAt: BASE,
  receivedById: 'u-w1',
  receivedByName: 'Juan',
  certifiedAt: null,
  certifiedById: null,
  certifiedByName: null,
  enteredAt: null,
  enteredById: null,
  enteredByName: null,
  issueTypes: [],
  claimStatus: 'NONE',
  claimResolvedAt: null,
};
const m1 = computeReceptionMetrics(openOverdue, SLA, at(80));
assert.strictEqual(m1.warehouseHours, 80);
assert.strictEqual(m1.warehouseSlaStatus, 'OVERDUE');
assert.strictEqual(m1.warehouseMetSla, false);
assert.strictEqual(m1.purchaseHours, null);
assert.strictEqual(m1.remainingHours, -8);

// 4. Recepción certificada con novedad (30h) y procesada por Compras en 12h (total 42h), reclamo resuelto en 20h
const fullCycle: ReceptionMetricInput = {
  id: 'r2',
  status: 'ENTERED',
  supplierId: 's1',
  supplierName: 'Prov A',
  arrivedAt: BASE,
  receivedById: 'u-w1',
  receivedByName: 'Juan',
  certifiedAt: at(30),
  certifiedById: 'u-w2',
  certifiedByName: 'Pedro',
  enteredAt: at(42),
  enteredById: 'u-b1',
  enteredByName: 'Maria',
  issueTypes: ['FALTANTE'],
  claimStatus: 'RESOLVED',
  claimResolvedAt: at(50),
};
const m2 = computeReceptionMetrics(fullCycle, SLA, at(60));
assert.strictEqual(m2.warehouseHours, 30);
assert.strictEqual(m2.warehouseMetSla, true);
assert.strictEqual(m2.purchaseHours, 12);
assert.strictEqual(m2.purchaseMetSla, true);
assert.strictEqual(m2.totalHours, 42);

// 5. Recepción certificada pero aún sin procesar (borrador PENDING): reloj de Compras sigue corriendo
const pendingBuyer: ReceptionMetricInput = {
  id: 'r3',
  status: 'CERTIFIED_OK',
  supplierId: 's2',
  supplierName: 'Prov B',
  arrivedAt: BASE,
  receivedById: 'u-w1',
  receivedByName: 'Juan',
  certifiedAt: at(20),
  certifiedById: 'u-w2',
  certifiedByName: 'Pedro',
  enteredAt: null,
  enteredById: null,
  enteredByName: null,
  issueTypes: [],
  claimStatus: 'NONE',
  claimResolvedAt: null,
};
const m3 = computeReceptionMetrics(pendingBuyer, SLA, at(50));
assert.strictEqual(m3.warehouseHours, 20);
assert.strictEqual(m3.warehouseMetSla, true);
assert.strictEqual(m3.purchaseHours, 30);
assert.strictEqual(m3.purchaseSlaStatus, 'OVERDUE');
assert.strictEqual(m3.purchaseMetSla, false);

// 6. Anulada debe excluirse de todos los KPIs
const cancelled: ReceptionMetricInput = {
  ...openOverdue,
  id: 'r4',
  status: 'CANCELLED',
};

// 7. Agregación global, por usuario y por proveedor (incluyendo lead time de /pedidos)
const perf = aggregatePerformance(
  [openOverdue, fullCycle, pendingBuyer, cancelled],
  new Map([['r2', 4.5]]),
  SLA,
  at(80),
);

assert.strictEqual(perf.kpis.totalReceptions, 3);
assert.strictEqual(perf.kpis.warehouse.certifiedCount, 2);
assert.strictEqual(perf.kpis.warehouse.avgHours, 25); // (30 + 20) / 2
assert.strictEqual(perf.kpis.warehouse.overdueCount, 1); // r1 abierta vencida >72h
assert.strictEqual(perf.kpis.warehouse.compliancePct, 66.7); // 2 a tiempo de 3 evaluables (2 cert + 1 abierta vencida)
assert.strictEqual(perf.kpis.purchase.enteredCount, 1);
assert.strictEqual(perf.kpis.purchase.avgHours, 12);
assert.strictEqual(perf.kpis.purchase.overdueCount, 1); // r3 abierta >24h
assert.strictEqual(perf.kpis.totalLeadTimeAvgHours, 42);
assert.strictEqual(perf.kpis.claims.withIssueCount, 1);
assert.strictEqual(perf.kpis.claims.resolvedCount, 1);
assert.strictEqual(perf.kpis.claims.avgResolutionHours, 20);
assert.strictEqual(perf.byWarehouseUser.length, 1);
assert.strictEqual(perf.byWarehouseUser[0].userName, 'Pedro');
assert.strictEqual(perf.byBuyerUser.length, 1);
assert.strictEqual(perf.byBuyerUser[0].userName, 'Maria');
assert.strictEqual(perf.bySupplier.length, 2);
const provA = perf.bySupplier.find((s) => s.supplierId === 's1')!;
assert.strictEqual(provA.avgSupplierLeadDays, 4.5);
assert.strictEqual(provA.issueRatePct, 50);

console.log('purchase-receptions.rules.check: ALL 7 ASSERTION GROUPS PASSED');
```

- [ ] **Step 2: Ejecutar prueba para verificar que falla antes de implementar**

Run: `npx ts-node apps/api/src/modules/purchase-receptions/purchase-receptions.rules.check.ts`
Expected: FAIL (`Cannot find module './purchase-receptions.rules'`).

- [ ] **Step 3: Implementar `purchase-receptions.rules.ts`**

Implementar las funciones puras con tipado estricto:
- `diffHours(from: Date, to: Date): number` → `Math.max(0, Math.round(((to.getTime() - from.getTime()) / 3600000) * 10) / 10)`.
- `classifySlaStatus(elapsedHours: number, slaHours: number): SlaStatus` (`'OK' | 'WARNING' | 'CRITICAL' | 'OVERDUE'`).
- `computeReceptionMetrics(rec, sla, now)`: calcula `warehouseHours`, `warehouseSlaStatus`, `warehouseMetSla`, `purchaseHours`, `purchaseSlaStatus`, `purchaseMetSla`, `totalHours`, `remainingHours` (para el reloj activo según el estado actual: en `IN_REVIEW` es `warehouseCertSlaHours - warehouseHours`; en `CERTIFIED_OK`/`CERTIFIED_ISSUE` es `purchaseEntrySlaHours - purchaseHours`; en `ENTERED`/`CANCELLED` es `null`).
- `aggregatePerformance(receptions, supplierLeadDaysByReceptionId, sla, now)`:
  - Filtra `status !== 'CANCELLED'`.
  - **Almacén:** `certifiedCount`, `inReviewCount`, `avgHours` (promedio sobre certificadas), `metSlaCount` (certificadas con `warehouseMetSla === true`), `overdueCount` (certificadas vencidas + `IN_REVIEW` ya vencidas `> sla.warehouseCertSlaHours`), `compliancePct` (`metSlaCount / (certifiedCount + openOverdueWarehouse) * 100`, 1 decimal).
  - **Compras:** `enteredCount`, `pendingEntryCount`, `avgHours` (promedio sobre ingresadas), `metSlaCount` (ingresadas con `purchaseMetSla === true`), `overdueCount` (ingresadas vencidas + certificadas abiertas ya vencidas `> sla.purchaseEntrySlaHours`), `compliancePct`.
  - **Lead Time total:** `totalLeadTimeAvgHours` (promedio de `totalHours` en `ENTERED`).
  - **Reclamos:** `withIssueCount`, `issueRatePct`, `openCount`, `resolvedCount`, `avgResolutionHours` (`claimResolvedAt - certifiedAt`).
  - **Por usuario Almacén** (`certifiedById`), **Por usuario Compras** (`enteredById`), **Por proveedor** (`supplierId`, incluyendo `avgSupplierLeadDays` desde `supplierLeadDaysByReceptionId`).

- [ ] **Step 4: Ejecutar pruebas unitarias y verificar PASS**

Run: `npx ts-node apps/api/src/modules/purchase-receptions/purchase-receptions.rules.check.ts`
Expected: `purchase-receptions.rules.check: ALL 7 ASSERTION GROUPS PASSED`.

---

### Task 3: Configuración opt-in, permisos y `SpacesService.getBuffer()`

**Files:**
- Modify: `apps/api/src/modules/product-images/spaces.service.ts`
- Modify: `apps/api/src/modules/company-config/dto/update-company-config.dto.ts`
- Modify: `apps/api/src/modules/role-permissions/role-permissions.service.ts`
- Modify: `apps/api/src/modules/auth/role-permissions.ts`
- Modify: `apps/web/src/lib/module-groups.ts`
- Modify: `apps/web/src/middleware.ts`

- [ ] **Step 1: Agregar `getBuffer(key: string)` en `SpacesService`**

En `apps/api/src/modules/product-images/spaces.service.ts`:
- Importar `GetObjectCommand` desde `@aws-sdk/client-s3`.
- Agregar método:
```ts
  /** Descarga un objeto privado/público desde Spaces como Buffer. */
  async getBuffer(key: string): Promise<Buffer> {
    const res = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
    if (!res.Body) throw new Error(`Objeto vacío en Spaces: ${key}`);
    const chunks: Uint8Array[] = [];
    for await (const chunk of res.Body as AsyncIterable<Uint8Array>) {
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  }
```

- [ ] **Step 2: Agregar los 3 campos en `UpdateCompanyConfigDto`**

En `apps/api/src/modules/company-config/dto/update-company-config.dto.ts`:
```ts
  // Opt-in por empresa: control de recepcion de compras y rendimiento SLA (Almacen <-> Compras).
  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  purchaseReceptionEnabled?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(720)
  warehouseCertSlaHours?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(720)
  purchaseEntrySlaHours?: number;
```

- [ ] **Step 3: Registrar permiso `'recepciones-compra'` en API y Web**

1. `apps/api/src/modules/role-permissions/role-permissions.service.ts`: agregar `'recepciones-compra'` a `VALID_MODULES`.
2. `apps/api/src/modules/auth/role-permissions.ts`: agregar `'recepciones-compra'` a los arrays de `SUPERVISOR`, `WAREHOUSE`, `BUYER` y `AUDITOR`.
3. `apps/web/src/lib/module-groups.ts`: agregar `{ key: 'recepciones-compra', label: 'Recepción de compras y SLA (Almacén ↔ Compras)' }` en `Acceso a Modulos`.
4. `apps/web/src/middleware.ts`: agregar `['/purchases/receptions', ['recepciones-compra']],` **inmediatamente antes** de `['/purchases', ['purchases']],`.

---

### Task 4: DTOs y `PurchaseReceptionsService`

**Files:**
- Create: `apps/api/src/modules/purchase-receptions/dto/purchase-reception.dto.ts`
- Create: `apps/api/src/modules/purchase-receptions/purchase-receptions.service.ts`

- [ ] **Step 1: Crear DTOs (`purchase-reception.dto.ts`)**

Definir y validar con `class-validator`:
- `ISSUE_TYPES = ['FALTANTE', 'DANADO', 'SOBRANTE', 'TROCADO', 'OTRO'] as const`.
- `CreatePurchaseReceptionDto`:
  - `supplierId: string` (`@IsString() @IsNotEmpty()`)
  - `photos: string[]` (`@IsArray() @ArrayMinSize(1) @ArrayMaxSize(10) @IsString({ each: true })`)
  - `supplierInvoiceNumber?: string` (`@IsOptional() @IsString() @MaxLength(80)`)
  - `packagesCount?: number` (`@IsOptional() @IsInt() @Min(1) @Max(99999)`)
  - `arrivalNotes?: string` (`@IsOptional() @IsString() @MaxLength(1000)`)
- `UpdatePurchaseReceptionDto`: `supplierInvoiceNumber?`, `packagesCount?`, `arrivalNotes?`.
- `AddReceptionPhotosDto`: `kind?: 'INVOICE' | 'ISSUE'`, `photos: string[]` (1..10).
- `CertifyReceptionDto`:
  - `hasIssue: boolean` (`@IsBoolean()`)
  - `issueTypes?: string[]` (`@IsOptional() @IsArray() @IsIn(ISSUE_TYPES, { each: true })`)
  - `issueNotes?: string` (`@IsOptional() @IsString() @MaxLength(2000)`)
  - `photos?: string[]` (`@IsOptional() @IsArray() @ArrayMaxSize(10) @IsString({ each: true })`)
- `ResolveClaimDto`: `resolutionNote: string` (`@IsString() @IsNotEmpty() @MaxLength(2000)`).
- `LinkPurchaseOrderDto`: `purchaseOrderId: string` (`@IsString() @IsNotEmpty()`).
- `CancelReceptionDto`: `reason: string` (`@IsString() @IsNotEmpty() @MaxLength(500)`).
- `ExtractReceptionPhotoAiDto`: `instructions?: string`, `preciseModel?: boolean`.
- `QueryReceptionsDto`: `tab?: 'in_review' | 'ready_for_entry' | 'open_claims' | 'entered' | 'cancelled' | 'all'`, `supplierId?`, `search?`, `from?`, `to?`, `page?`, `limit?`.
- `QueryPerformanceDto`: `from?`, `to?`, `supplierId?`.

- [ ] **Step 2: Implementar `PurchaseReceptionsService`**

Puntos clave del servicio:
1. **Correlativo seguro (`generateNumber(tx)`):** `SELECT MAX(CAST(SPLIT_PART("number", '-', 2) AS INTEGER)) as max FROM (SELECT "number" FROM "PurchaseReception" FOR UPDATE) sub` → `RCP-0001`.
2. **Subida de fotos/PDF (`uploadPhotos`):** reutilizar `parseDataUri` y `processDocumentImage` (de `../product-images/image-processing`) + `SpacesService.uploadPublic` bajo prefijo `purchase-receptions/${stamp}-${rand}...`; tope global de 10 archivos por recepción; compensación automática (`spaces.delete`) si falla la escritura en BD.
3. **`create(dto, userId)`:** valida proveedor, sube fotos `INVOICE`, crea `PurchaseReception` en `IN_REVIEW` con `arrivedAt = new Date()` y `receivedById = userId`.
4. **`findAll(query)`:**
   - Lee `warehouseCertSlaHours` y `purchaseEntrySlaHours` de `CompanyConfig`.
   - Rango de fecha sobre `arrivedAt` usando `caracasDayStart(from)` y `caracasDayEnd(to)` de `common/timezone.ts`.
   - Calcula `counts` por pestaña (`inReview`, `readyForEntry`, `openClaims`, `entered`, `cancelled`, `all`) y alertas (`urgentWarehouseCount`, `overdueWarehouseCount`, `overduePurchaseCount`).
   - Ordenamiento inteligente por pestaña: `in_review` por `arrivedAt ASC` (más urgentes primero), `ready_for_entry` por `certifiedAt ASC` (más antiguas primero), `open_claims` por `certifiedAt ASC`, `entered` por `enteredAt DESC`.
   - Enriquece cada fila con `metrics = computeReceptionMetrics(...)` y URLs CDN de `photos`.
5. **`getSummaryBadges()`:** si `!config.purchaseReceptionEnabled` devuelve `{ enabled: false, urgentWarehouse: 0, overdueWarehouse: 0, overduePurchase: 0, openClaims: 0, totalAlert: 0 }`. Si está activo, calcula conteos rápidos sobre `IN_REVIEW`, `CERTIFIED_*` y `claimStatus = OPEN`.
6. **`certify(id, dto, userId)`:** valida `status === 'IN_REVIEW'`; si `dto.hasIssue`, exige `issueTypes.length >= 1` e `issueNotes?.trim()`, sube fotos `ISSUE` opcionales, guarda `status: 'CERTIFIED_ISSUE'`, `claimStatus: 'OPEN'`; si no, `status: 'CERTIFIED_OK'`, `claimStatus: 'NONE'`. Sella `certifiedAt = new Date()`, `certifiedById = userId`.
7. **`resolveClaim(id, dto, userId)`:** valida `claimStatus === 'OPEN'`, actualiza a `RESOLVED`, sella `claimResolvedAt = new Date()`, `claimResolvedById = userId`, `claimResolutionNote`.
8. **`linkPurchaseOrder(id, purchaseOrderId, userId)`:** valida que la recepción esté `CERTIFIED_OK` o `CERTIFIED_ISSUE` sin `purchaseOrderId`, que la `PurchaseOrder` exista, sea del mismo `supplierId`, no esté `CANCELLED` ni ya vinculada a otra recepción. Si la FC ya es `PROCESSED`, actualiza la recepción a `ENTERED` con `enteredAt = po.processedAt ?? new Date()` y `enteredById = po.responsibleId ?? userId`.
9. **`extractPhotoWithAi(id, photoId, dto)`:** busca la foto en la recepción, obtiene el buffer vía `this.spaces.getBuffer(photo.fullKey)`, arma el data URI `data:${photo.mimeType};base64,${buf.toString('base64')}` y delega en `PurchaseAiService.extractAndMatch({ file: dataUri, supplierId: reception.supplierId, instructions: dto.instructions, preciseModel: dto.preciseModel })`.
10. **`cancel(id, dto, userId)`:** prohíbe anular si `status === 'ENTERED'` o `'CANCELLED'`; sella `status: 'CANCELLED'`, `cancelledAt`, `cancelledById`, `cancelReason`, `purchaseOrderId: null`.
11. **`getPerformance(query)`:**
    - Rango Caracas sobre `arrivedAt` (default últimos 30 días Caracas si no viene `from`/`to`).
    - Carga recepciones del período (incluyendo usuarios y proveedor).
    - Cruce automático con `/pedidos`: para las recepciones que tienen `purchaseOrderId != null`, consulta `SupplierOrderItem` con `receivedPurchaseOrderId IN (...)` y calcula el promedio de días `(arrivedAt - orderedAt)` por recepción (`Map<string, number>`).
    - Pasa todo a `aggregatePerformance(...)` y devuelve `{ period, slaConfig, kpis, byWarehouseUser, byBuyerUser, bySupplier, details }`.

---

### Task 5: Exportación Excel/PDF, Controller, Module y registro en `AppModule`

**Files:**
- Create: `apps/api/src/modules/purchase-receptions/purchase-receptions-report.service.ts`
- Create: `apps/api/src/modules/purchase-receptions/purchase-receptions.controller.ts`
- Create: `apps/api/src/modules/purchase-receptions/purchase-receptions.module.ts`
- Modify: `apps/api/src/app.module.ts`

- [ ] **Step 1: Implementar `PurchaseReceptionsReportService`**

- `buildPerformanceXlsx(report, companyName): Promise<Buffer>` usando `ExcelJS`:
  - Hoja 1 **`Resumen KPIs`**: período, metas SLA (`72h`/`24h`), métricas de Almacén, Compras, Lead Time total y Reclamos + tabla resumen por usuario (Almacén y Compras).
  - Hoja 2 **`Detalle Recepciones`**: autofiltro con columnas `Recepción`, `Estado`, `Proveedor`, `N° Factura Prov.`, `Llegada (Caracas)`, `Recibió`, `Certificación`, `Certificó`, `T. Almacén (h)`, `SLA Almacén`, `Novedad`, `Reclamo`, `Factura Trinity`, `Ingreso (Caracas)`, `Ingresó`, `T. Compras (h)`, `SLA Compras`, `T. Total (h)`.
  - Hoja 3 **`Por Proveedor`**: `Proveedor`, `Recepciones`, `Con novedad`, `% Novedad`, `Reclamos abiertos`, `Entrega prom. desde pedido (días)`.
- `buildPerformancePdf(report, companyName): Promise<Buffer>` usando `PDFKit` (carta horizontal o vertical, estilo ejecutivo `#0f172a` consistente con `ExhibitionReportService`): encabezado con empresa y rango, 4 bloques KPI, tabla por usuario y listado de recepciones vencidas / reclamos abiertos.

- [ ] **Step 2: Implementar `PurchaseReceptionsController`**

Importante: declarar las rutas estáticas **antes** de `:id` para evitar colisiones en NestJS:
- `@Controller('purchase-receptions')`
- `@UseGuards(AuthGuard('jwt'), ModuleGuard, RolesGuard)`
- `@RequireModule('recepciones-compra')`
- Rutas estáticas primero:
  - `GET summary-badges`
  - `GET performance` (`@Roles('ADMIN', 'SUPERVISOR', 'BUYER', 'AUDITOR')`)
  - `GET performance/xlsx` (`@Roles('ADMIN', 'SUPERVISOR', 'BUYER', 'AUDITOR')`)
  - `GET performance/pdf` (`@Roles('ADMIN', 'SUPERVISOR', 'BUYER', 'AUDITOR')`)
  - `GET /` (listado paginado)
  - `POST /` (`@Roles('ADMIN', 'SUPERVISOR', 'WAREHOUSE')`)
- Rutas con `:id`:
  - `GET :id`
  - `PATCH :id` (`@Roles('ADMIN', 'SUPERVISOR', 'WAREHOUSE')`)
  - `POST :id/photos` (`@Roles('ADMIN', 'SUPERVISOR', 'WAREHOUSE')`)
  - `POST :id/certify` (`@Roles('ADMIN', 'SUPERVISOR', 'WAREHOUSE')`)
  - `POST :id/resolve-claim` (`@Roles('ADMIN', 'SUPERVISOR', 'BUYER')`)
  - `POST :id/link-purchase` (`@Roles('ADMIN', 'SUPERVISOR', 'BUYER')`)
  - `POST :id/photos/:photoId/extract-ai` (`@Roles('ADMIN', 'SUPERVISOR', 'BUYER')`)
  - `POST :id/cancel` (`@Roles('ADMIN', 'SUPERVISOR')`)

- [ ] **Step 3: Crear `PurchaseReceptionsModule` y registrarlo en `AppModule`**

Importar `ProductImagesModule` (para `SpacesService`) y `PurchaseAiModule` (para `PurchaseAiService`) en `PurchaseReceptionsModule`; registrar `PurchaseReceptionsModule` en `apps/api/src/app.module.ts`.

- [ ] **Step 4: Verificar compilación del API**

Run: `pnpm --filter @trinity/api exec tsc --noEmit`
Expected: 0 errores.

---

### Task 6: Integración transaccional con `PurchaseOrdersService`

**Files:**
- Modify: `apps/api/src/modules/purchase-orders/dto/create-purchase-order.dto.ts`
- Modify: `apps/api/src/modules/purchase-orders/purchase-orders.service.ts`
- Modify: `apps/api/src/modules/purchase-orders/purchase-orders.module.ts` (si necesita `SpacesService` para URLs CDN de la recepción)

- [ ] **Step 1: Agregar `receptionId?: string` a `CreatePurchaseOrderDto`**

```ts
  @IsOptional()
  @IsString()
  receptionId?: string;
```

- [ ] **Step 2: Enlazar recepción en `PurchaseOrdersService.create()`**

Si `dto.receptionId` viene definido:
1. Dentro de la transacción de `create()`, verificar que `PurchaseReception` exista, esté en `CERTIFIED_OK` o `CERTIFIED_ISSUE`, tenga `purchaseOrderId === null` y `supplierId === dto.supplierId` (si no, lanzar `BadRequestException` descriptivo).
2. Tras crear `PurchaseOrder`, ejecutar `tx.purchaseReception.update({ where: { id: dto.receptionId }, data: { purchaseOrderId: created.id } })`.

- [ ] **Step 3: Cerrar recepción atómicamente en `PurchaseOrdersService.process()`**

Dentro del mismo `this.prisma.$transaction(...)` en `process()` (inmediatamente después de actualizar `PurchaseOrder` a `PROCESSED` con `processedAt`):
```ts
await tx.purchaseReception.updateMany({
  where: {
    purchaseOrderId: id,
    status: { in: ['CERTIFIED_OK', 'CERTIFIED_ISSUE'] },
  },
  data: {
    status: 'ENTERED',
    enteredAt: processedAt,
    enteredById: userId,
  },
});
```

- [ ] **Step 4: Liberar recepción en `cancel()` y `remove()` de borradores `PENDING`**

En `cancel(id)` y `remove(id)`, dentro de transacción, ejecutar:
```ts
await tx.purchaseReception.updateMany({
  where: { purchaseOrderId: id, status: { in: ['CERTIFIED_OK', 'CERTIFIED_ISSUE'] } },
  data: { purchaseOrderId: null },
});
```

- [ ] **Step 5: Incluir datos resumidos de `reception` (y URLs CDN de sus fotos) en `PurchaseOrdersService.findOne()`**

Incluir `reception` en `includeDetail` (id, number, status, arrivedAt, certifiedAt, enteredAt, issueTypes, issueNotes, claimStatus, claimResolutionNote, `receivedBy`, `certifiedBy`, `photos`) y mapear `thumbUrl`/`fullUrl` con `SpacesService.cdnUrl()` en `findOne()` para mostrarlo en `/purchases/[id]`.

- [ ] **Step 6: Verificar compilación del API**

Run: `pnpm --filter @trinity/api build`
Expected: build limpio con 0 errores.

---

### Task 7: Frontend — Configuración en `/config` y Sidebar con badge de alertas

**Files:**
- Modify: `apps/web/src/app/(dashboard)/config/page.tsx`
- Modify: `apps/web/src/components/sidebar.tsx`

- [ ] **Step 1: Agregar bloque opt-in en `/config`**

En la sección de Compras de `apps/web/src/app/(dashboard)/config/page.tsx`:
- Checkbox/toggle **`Control de recepción de compras y SLA (Almacén ↔ Compras)`** (`purchaseReceptionEnabled`).
- Cuando está activo, mostrar dos inputs numéricos en fila:
  - `Meta certificación Almacén (horas corridas)` (`warehouseCertSlaHours`, default `72`, min `1`, max `720`).
  - `Meta ingreso Compras (horas corridas)` (`purchaseEntrySlaHours`, default `24`, min `1`, max `720`).

- [ ] **Step 2: Agregar entrada y badge en `sidebar.tsx`**

En `apps/web/src/components/sidebar.tsx`:
1. Agregar `purchaseReceptionOnly?: boolean;` a `MenuItem`.
2. Cargar `setPurchaseReceptionOn(!!d?.purchaseReceptionEnabled)` desde `/api/proxy/config`.
3. Consultar `/api/proxy/purchase-receptions/summary-badges` (cada 60s, al cambiar de ruta y al disparar el evento custom `window.dispatchEvent(new Event('trinity-receptions-changed'))`) cuando `purchaseReceptionOn && hasPermission(permissions, 'recepciones-compra')`.
4. Agregar `{ label: 'Recepción y SLA', href: '/purchases/receptions', icon: <ClipboardCheck size={18} />, permission: 'recepciones-compra', purchaseReceptionOnly: true, strictPermission: true }` bajo **`COMPRAS`** y bajo **`INVENTARIO`** (para que `WAREHOUSE` acceda directo sin tener todo `purchases`), mostrando badge rojo/ámbar si `receptionsAlertCount > 0`.

---

### Task 8: Frontend — Bandeja operativa `/purchases/receptions` y modales

**Files:**
- Create: `apps/web/src/app/(dashboard)/purchases/receptions/_components/types.ts`
- Create: `apps/web/src/app/(dashboard)/purchases/receptions/_components/register-arrival-modal.tsx`
- Create: `apps/web/src/app/(dashboard)/purchases/receptions/_components/certify-issue-modal.tsx`
- Create: `apps/web/src/app/(dashboard)/purchases/receptions/_components/reception-detail-modal.tsx`
- Create: `apps/web/src/app/(dashboard)/purchases/receptions/page.tsx`

- [ ] **Step 1: Crear `types.ts` con tipos compartidos y helpers de formato Caracas / semáforo**

Incluir helpers `formatHours(h)`, `formatCaracasDateTime(iso)`, etiquetas/colores de estado (`IN_REVIEW`, `CERTIFIED_OK`, `CERTIFIED_ISSUE`, `ENTERED`, `CANCELLED`), tipos de novedad (`FALTANTE`, `DANADO`, `SOBRANTE`, `TROCADO`, `OTRO`) y clases de semáforo (`OK`, `WARNING`, `CRITICAL`, `OVERDUE`).

- [ ] **Step 2: Crear `register-arrival-modal.tsx` (< 30s móvil y PC)**

- Selector de proveedor reutilizando `SupplierCombobox` (por nombre o RIF).
- Botón grande de cámara/archivo (`accept="image/*,application/pdf"`, `multiple`) con compresión client-side de imágenes (lado máx 1800px JPEG 0.82) para subida veloz desde celular en depósito, con previsualización de miniaturas y opción de quitar fotos.
- Fila compacta de opcionales: `N° Factura / Nota`, `Bultos`, `Observación breve`.
- Al guardar (`POST /api/proxy/purchase-receptions`), dispara `window.dispatchEvent(new Event('trinity-receptions-changed'))` y recarga silenciosamente.

- [ ] **Step 3: Crear `certify-issue-modal.tsx`**

- Checkboxes grandes para tipos de novedad (`Faltante`, `Dañado`, `Sobrante`, `Trocado`, `Otro`) — al menos 1 requerido.
- Campo obligatorio de detalle de la novedad.
- Carga opcional de fotos de evidencia de la falla.
- Envía `POST /api/proxy/purchase-receptions/:id/certify` con `{ hasIssue: true, issueTypes, issueNotes, photos }`.

- [ ] **Step 4: Crear `reception-detail-modal.tsx`**

- Línea de tiempo visual inmutable con hora Caracas y responsables (`Llegada → Certificación → Ingreso FC`, más `Reclamo resuelto` o `Anulada` si aplica).
- Galería con lightbox ampliable para fotos `INVOICE` y fotos `ISSUE` (y botón para agregar páginas faltantes mientras esté `IN_REVIEW`).
- Acciones contextuales según rol y estado:
  - Resolver reclamo abierto (Compras/Supervisor/Admin).
  - Vincular factura existente en borrador o procesada del mismo proveedor (buscador rápido de FC del proveedor).
  - Anular con motivo obligatorio (solo Admin/Supervisor, si no está `ENTERED`).

- [ ] **Step 5: Crear `page.tsx` (`/purchases/receptions`)**

- `document.title = 'Recepción de Compras y SLA | Trinity ERP'`.
- Cabecera con título, subtítulo explicativo de las metas activas (`Almacén ≤ Xh · Compras ≤ Yh`) y botón primario **`+ Registrar llegada`** (visible para `WAREHOUSE`/`SUPERVISOR`/`ADMIN`).
- Tarjetas/pestañas con contadores en vivo:
  1. `En revisión` (Almacén) — botones directos `Certificar OK` (confirmación rápida) y `Con novedad`, con barra/pill de cuenta regresiva (`Quedan Xh` o `Vencida +Xh`).
  2. `Listas para ingresar` (Compras) — botón directo `Ingresar factura` (`/purchases/new?receptionId=...`) o `Ver borrador FC-XXXXX`, badge de novedad si aplica y reloj de Compras.
  3. `Reclamos abiertos` — detalle de falla y botón `Marcar resuelto`.
  4. `Ingresadas` — columnas `T. Almacén`, `T. Compras`, `Total` y enlace a `FC-XXXXX`.
  5. `Rendimiento` (visible para `ADMIN`, `SUPERVISOR`, `BUYER`, `AUDITOR`) — renderiza `<PerformanceTab />`.
- Filtros de búsqueda, proveedor y rango de fechas + diseño responsive (tabla en desktop, tarjetas táctiles en móvil).

---

### Task 9: Frontend — Pestaña `Rendimiento` (KPIs y exportaciones)

**Files:**
- Create: `apps/web/src/app/(dashboard)/purchases/receptions/_components/performance-tab.tsx`

- [ ] **Step 1: Implementar `performance-tab.tsx`**

- Barra de filtros: presets rápidos (*Últimos 30 días*, *Este mes*, *Mes pasado*), inputs `Desde`/`Hasta` (fechas locales Caracas), selector de Proveedor y botones **`Excel`** (`/api/proxy/purchase-receptions/performance/xlsx`) y **`PDF`** (`/api/proxy/purchase-receptions/performance/pdf`).
- **4 tarjetas KPI principales:**
  1. Almacén: promedio horas vs meta, `% dentro de 72h`, vencidas.
  2. Compras: promedio horas vs meta, `% dentro de meta`, atrasadas.
  3. Lead Time Total Interno: promedio horas/días (`arrivedAt → enteredAt`).
  4. Novedades y Reclamos: `% con novedad`, abiertos vs resueltos y tiempo promedio de resolución.
- **3 tablas ordenables:**
  1. Desempeño **Almacén por usuario** (`certificadas`, `prom. h`, `% a tiempo`, `vencidas`, `novedades`).
  2. Desempeño **Compras por usuario** (`ingresadas`, `prom. h`, `% a tiempo`, `atrasadas`).
  3. **Por Proveedor** (`recepciones`, `con novedad`, `% novedad`, `reclamos abiertos`, `entrega prom. desde pedido`).
- Click en cualquier fila del detalle abre el `ReceptionDetailModal` para auditoría inmediata.

---

### Task 10: Conexión con `/purchases/new`, `/purchases/[id]`, verificación integral y docs

**Files:**
- Modify: `apps/web/src/components/purchase-ai-import-modal.tsx`
- Modify: `apps/web/src/app/(dashboard)/purchases/new/page.tsx`
- Modify: `apps/web/src/app/(dashboard)/purchases/[id]/page.tsx`
- Modify: `PROGRESS.md`
- Modify: `PROJECT.md`

- [ ] **Step 1: Permitir extracción IA desde foto de recepción en `PurchaseAiImportModal`**

Agregar prop opcional `receptionPhotoSource?: { receptionId: string; photoId: string; label?: string } | null`:
- Cuando `open === true` y `receptionPhotoSource` está presente, el modal permite lanzar directamente `POST /api/proxy/purchase-receptions/${receptionId}/photos/${photoId}/extract-ai` (con las mismas opciones de instrucciones y modelo preciso) y pasar el resultado exacto al flujo existente de revisión y aplicación de ítems.

- [ ] **Step 2: Integrar `?receptionId=...` en `/purchases/new`**

1. Leer `searchParams.get('receptionId')` (`useSearchParams` envuelto correctamente en `Suspense` si aplica en la página).
2. Cargar `GET /api/proxy/purchase-receptions/${receptionId}`:
   - Prellenar `supplierId` y `supplierInvoiceNumber` (si vienen y el usuario aún no editó).
   - Mostrar banner colapsable superior **"Recepción RCP-XXXX"** con:
     - Quien recibió y certificó, tiempo transcurrido de Compras, alerta si hubo novedad (`issueTypes` + `issueNotes`).
     - Miniaturas ampliables de las fotos de factura tomadas por Almacén + botón **`Leer con IA`** en cada foto/PDF (abre `PurchaseAiImportModal` apuntando a esa foto).
3. Incluir `receptionId` en el body de `POST /api/proxy/purchases` y notificar `trinity-receptions-changed`.

- [ ] **Step 3: Mostrar trazabilidad de recepción en `/purchases/[id]`**

Si `bill.reception` existe en el detalle de la factura de compra:
- Mostrar tarjeta compacta **"Recepción física RCP-XXXX"** con tiempos de Almacén/Compras, estado del reclamo (si aplica) y acceso directo a las fotos subidas por Almacén (lightbox) + enlace a `/purchases/receptions`.

- [ ] **Step 4: Verificación técnica completa**

Run:
1. `npx ts-node apps/api/src/modules/purchase-receptions/purchase-receptions.rules.check.ts` → Expected: ALL PASSED.
2. `pnpm --filter @trinity/api exec tsc --noEmit` → Expected: 0 errores.
3. `pnpm --filter @trinity/web exec tsc --noEmit` → Expected: 0 errores.
4. `pnpm --filter @trinity/api build` → Expected: build exitoso.
5. `git status` → verificar que todos los archivos nuevos (migración, `fix-schema.sql`, módulo API, páginas Web) estén listos y sin archivos faltantes antes de commitear y pushear.

- [ ] **Step 5: Actualizar `PROGRESS.md` y `PROJECT.md` (Sesión 212)**

Documentar migración, motor puro, endpoints, permisos, configuración opt-in y pantallas nuevas en `PROGRESS.md` y `PROJECT.md` siguiendo el formato de la Sesión 211.
