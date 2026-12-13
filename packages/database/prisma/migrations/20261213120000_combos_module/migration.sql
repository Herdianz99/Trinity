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
