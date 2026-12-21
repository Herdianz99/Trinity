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

-- Habilitar permiso 'recepciones-compra' por defecto en roles existentes
UPDATE "RolePermission"
SET "modules" = array_append("modules", 'recepciones-compra')
WHERE "role" IN ('SUPERVISOR', 'WAREHOUSE', 'BUYER', 'AUDITOR')
  AND NOT ('recepciones-compra' = ANY("modules"));
