-- =============================================================================
-- IDEMPOTENT SCHEMA FIX SCRIPT
-- Safe to run multiple times. Creates all missing schema elements.
-- Generated for Trinity project.
-- =============================================================================

-- =============================================================================
-- SECTION 1: CREATE ENUM TYPES (with exception handling for duplicates)
-- =============================================================================

DO $$ BEGIN CREATE TYPE "UserRole" AS ENUM (); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "IvaType" AS ENUM (); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "MovementType" AS ENUM (); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "NoteType" AS ENUM (); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "NoteOrigin" AS ENUM (); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "NoteStatus" AS ENUM (); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "TransferStatus" AS ENUM (); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "CountStatus" AS ENUM (); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "ReplacementStatus" AS ENUM (); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "LostSaleReason" AS ENUM (); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "PurchaseStatus" AS ENUM (); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "PermissionKey" AS ENUM (); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "SessionStatus" AS ENUM (); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "InvoicePaymentType" AS ENUM (); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "InvoiceStatus" AS ENUM (); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "InvoiceType" AS ENUM (); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "ReceivableType" AS ENUM (); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "ReceivableStatus" AS ENUM (); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "PayableStatus" AS ENUM (); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "PaymentScheduleStatus" AS ENUM (); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "ReceiptType" AS ENUM (); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "ReceiptStatus" AS ENUM (); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "ReceiptItemType" AS ENUM (); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "DynamicKeyPerm" AS ENUM (); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "ExchangeRateSource" AS ENUM (); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "QuotationStatus" AS ENUM (); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "PrintStatus" AS ENUM (); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "SupplierType" AS ENUM ('JURIDICA', 'NATURAL_RESIDENTE', 'NATURAL_NO_RESIDENTE'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- =============================================================================
-- SECTION 2: ADD ENUM VALUES (IF NOT EXISTS)
-- =============================================================================

-- UserRole
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'ADMIN';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'SUPERVISOR';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'CASHIER';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'SELLER';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'WAREHOUSE';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'BUYER';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'ACCOUNTANT';
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'AUDITOR';

-- IvaType
ALTER TYPE "IvaType" ADD VALUE IF NOT EXISTS 'EXEMPT';
ALTER TYPE "IvaType" ADD VALUE IF NOT EXISTS 'REDUCED';
ALTER TYPE "IvaType" ADD VALUE IF NOT EXISTS 'GENERAL';
ALTER TYPE "IvaType" ADD VALUE IF NOT EXISTS 'SPECIAL';

-- MovementType
ALTER TYPE "MovementType" ADD VALUE IF NOT EXISTS 'PURCHASE';
ALTER TYPE "MovementType" ADD VALUE IF NOT EXISTS 'SALE';
ALTER TYPE "MovementType" ADD VALUE IF NOT EXISTS 'ADJUSTMENT_IN';
ALTER TYPE "MovementType" ADD VALUE IF NOT EXISTS 'ADJUSTMENT_OUT';
ALTER TYPE "MovementType" ADD VALUE IF NOT EXISTS 'TRANSFER_IN';
ALTER TYPE "MovementType" ADD VALUE IF NOT EXISTS 'TRANSFER_OUT';
ALTER TYPE "MovementType" ADD VALUE IF NOT EXISTS 'COUNT_ADJUST';
ALTER TYPE "MovementType" ADD VALUE IF NOT EXISTS 'RETURN_IN';
ALTER TYPE "MovementType" ADD VALUE IF NOT EXISTS 'RETURN_OUT';
ALTER TYPE "MovementType" ADD VALUE IF NOT EXISTS 'REPLACEMENT_IN';
ALTER TYPE "MovementType" ADD VALUE IF NOT EXISTS 'REPLACEMENT_OUT';

-- NoteType
ALTER TYPE "NoteType" ADD VALUE IF NOT EXISTS 'NCV';
ALTER TYPE "NoteType" ADD VALUE IF NOT EXISTS 'NDV';
ALTER TYPE "NoteType" ADD VALUE IF NOT EXISTS 'NCC';
ALTER TYPE "NoteType" ADD VALUE IF NOT EXISTS 'NDC';

-- NoteOrigin
ALTER TYPE "NoteOrigin" ADD VALUE IF NOT EXISTS 'MERCHANDISE';
ALTER TYPE "NoteOrigin" ADD VALUE IF NOT EXISTS 'MANUAL';

-- NoteStatus
ALTER TYPE "NoteStatus" ADD VALUE IF NOT EXISTS 'DRAFT';
ALTER TYPE "NoteStatus" ADD VALUE IF NOT EXISTS 'POSTED';
ALTER TYPE "NoteStatus" ADD VALUE IF NOT EXISTS 'CANCELLED';

-- TransferStatus
ALTER TYPE "TransferStatus" ADD VALUE IF NOT EXISTS 'PENDING';
ALTER TYPE "TransferStatus" ADD VALUE IF NOT EXISTS 'APPROVED';
ALTER TYPE "TransferStatus" ADD VALUE IF NOT EXISTS 'CANCELLED';

-- CountStatus
ALTER TYPE "CountStatus" ADD VALUE IF NOT EXISTS 'DRAFT';
ALTER TYPE "CountStatus" ADD VALUE IF NOT EXISTS 'IN_PROGRESS';
ALTER TYPE "CountStatus" ADD VALUE IF NOT EXISTS 'APPROVED';
ALTER TYPE "CountStatus" ADD VALUE IF NOT EXISTS 'CANCELLED';

-- ReplacementStatus
ALTER TYPE "ReplacementStatus" ADD VALUE IF NOT EXISTS 'DRAFT';
ALTER TYPE "ReplacementStatus" ADD VALUE IF NOT EXISTS 'PROCESSED';
ALTER TYPE "ReplacementStatus" ADD VALUE IF NOT EXISTS 'CANCELLED';

-- LostSaleReason
ALTER TYPE "LostSaleReason" ADD VALUE IF NOT EXISTS 'SIN_STOCK';
ALTER TYPE "LostSaleReason" ADD VALUE IF NOT EXISTS 'PRECIO_ALTO';
ALTER TYPE "LostSaleReason" ADD VALUE IF NOT EXISTS 'DESCONTINUADO';
ALTER TYPE "LostSaleReason" ADD VALUE IF NOT EXISTS 'PEDIDO_NO_RECIBIDO';

-- PurchaseStatus
ALTER TYPE "PurchaseStatus" ADD VALUE IF NOT EXISTS 'DRAFT';
ALTER TYPE "PurchaseStatus" ADD VALUE IF NOT EXISTS 'SENT';
ALTER TYPE "PurchaseStatus" ADD VALUE IF NOT EXISTS 'PARTIAL';
ALTER TYPE "PurchaseStatus" ADD VALUE IF NOT EXISTS 'RECEIVED';
ALTER TYPE "PurchaseStatus" ADD VALUE IF NOT EXISTS 'CANCELLED';

-- PermissionKey
ALTER TYPE "PermissionKey" ADD VALUE IF NOT EXISTS 'OVERRIDE_PRICE';
ALTER TYPE "PermissionKey" ADD VALUE IF NOT EXISTS 'RETURN_INVOICE';
ALTER TYPE "PermissionKey" ADD VALUE IF NOT EXISTS 'CREDIT_NOTE_SALE';
ALTER TYPE "PermissionKey" ADD VALUE IF NOT EXISTS 'DEBIT_NOTE_SALE';
ALTER TYPE "PermissionKey" ADD VALUE IF NOT EXISTS 'RETURN_PURCHASE';
ALTER TYPE "PermissionKey" ADD VALUE IF NOT EXISTS 'CREDIT_NOTE_PURCHASE';
ALTER TYPE "PermissionKey" ADD VALUE IF NOT EXISTS 'DEBIT_NOTE_PURCHASE';
ALTER TYPE "PermissionKey" ADD VALUE IF NOT EXISTS 'MANAGE_EXPENSES';

-- SessionStatus
ALTER TYPE "SessionStatus" ADD VALUE IF NOT EXISTS 'OPEN';
ALTER TYPE "SessionStatus" ADD VALUE IF NOT EXISTS 'CLOSED';

-- InvoicePaymentType
ALTER TYPE "InvoicePaymentType" ADD VALUE IF NOT EXISTS 'CASH';
ALTER TYPE "InvoicePaymentType" ADD VALUE IF NOT EXISTS 'CREDIT';

-- InvoiceStatus
ALTER TYPE "InvoiceStatus" ADD VALUE IF NOT EXISTS 'PENDING';
ALTER TYPE "InvoiceStatus" ADD VALUE IF NOT EXISTS 'PAID';
ALTER TYPE "InvoiceStatus" ADD VALUE IF NOT EXISTS 'PARTIAL_RETURN';
ALTER TYPE "InvoiceStatus" ADD VALUE IF NOT EXISTS 'RETURNED';
ALTER TYPE "InvoiceStatus" ADD VALUE IF NOT EXISTS 'CANCELLED';

-- InvoiceType
ALTER TYPE "InvoiceType" ADD VALUE IF NOT EXISTS 'SALE';
ALTER TYPE "InvoiceType" ADD VALUE IF NOT EXISTS 'DEBIT_NOTE';
ALTER TYPE "InvoiceType" ADD VALUE IF NOT EXISTS 'CREDIT_NOTE';

-- ReceivableType
ALTER TYPE "ReceivableType" ADD VALUE IF NOT EXISTS 'CUSTOMER_CREDIT';
ALTER TYPE "ReceivableType" ADD VALUE IF NOT EXISTS 'FINANCING_PLATFORM';
ALTER TYPE "ReceivableType" ADD VALUE IF NOT EXISTS 'MANUAL';

-- CustomerAdvanceStatus
DO $$ BEGIN CREATE TYPE "CustomerAdvanceStatus" AS ENUM (); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "SupplierAdvanceStatus" AS ENUM (); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
ALTER TYPE "CustomerAdvanceStatus" ADD VALUE IF NOT EXISTS 'AVAILABLE';
ALTER TYPE "CustomerAdvanceStatus" ADD VALUE IF NOT EXISTS 'PARTIAL';
ALTER TYPE "CustomerAdvanceStatus" ADD VALUE IF NOT EXISTS 'CONSUMED';

-- SupplierAdvanceStatus
ALTER TYPE "SupplierAdvanceStatus" ADD VALUE IF NOT EXISTS 'AVAILABLE';
ALTER TYPE "SupplierAdvanceStatus" ADD VALUE IF NOT EXISTS 'PARTIAL';
ALTER TYPE "SupplierAdvanceStatus" ADD VALUE IF NOT EXISTS 'CONSUMED';

-- ReceivableStatus
ALTER TYPE "ReceivableStatus" ADD VALUE IF NOT EXISTS 'PENDING';
ALTER TYPE "ReceivableStatus" ADD VALUE IF NOT EXISTS 'PARTIAL';
ALTER TYPE "ReceivableStatus" ADD VALUE IF NOT EXISTS 'PAID';
ALTER TYPE "ReceivableStatus" ADD VALUE IF NOT EXISTS 'OVERDUE';

-- PayableStatus
ALTER TYPE "PayableStatus" ADD VALUE IF NOT EXISTS 'PENDING';
ALTER TYPE "PayableStatus" ADD VALUE IF NOT EXISTS 'PARTIAL';
ALTER TYPE "PayableStatus" ADD VALUE IF NOT EXISTS 'PAID';
ALTER TYPE "PayableStatus" ADD VALUE IF NOT EXISTS 'OVERDUE';

-- PaymentScheduleStatus
ALTER TYPE "PaymentScheduleStatus" ADD VALUE IF NOT EXISTS 'DRAFT';
ALTER TYPE "PaymentScheduleStatus" ADD VALUE IF NOT EXISTS 'APPROVED';
ALTER TYPE "PaymentScheduleStatus" ADD VALUE IF NOT EXISTS 'EXECUTED';
ALTER TYPE "PaymentScheduleStatus" ADD VALUE IF NOT EXISTS 'CANCELLED';

-- ReceiptType
ALTER TYPE "ReceiptType" ADD VALUE IF NOT EXISTS 'COLLECTION';
ALTER TYPE "ReceiptType" ADD VALUE IF NOT EXISTS 'PAYMENT';

-- ReceiptStatus
ALTER TYPE "ReceiptStatus" ADD VALUE IF NOT EXISTS 'DRAFT';
ALTER TYPE "ReceiptStatus" ADD VALUE IF NOT EXISTS 'POSTED';
ALTER TYPE "ReceiptStatus" ADD VALUE IF NOT EXISTS 'CANCELLED';

-- ReceiptItemType
ALTER TYPE "ReceiptItemType" ADD VALUE IF NOT EXISTS 'RECEIVABLE';
ALTER TYPE "ReceiptItemType" ADD VALUE IF NOT EXISTS 'PAYABLE';
ALTER TYPE "ReceiptItemType" ADD VALUE IF NOT EXISTS 'DIFFERENTIAL';
ALTER TYPE "ReceiptItemType" ADD VALUE IF NOT EXISTS 'CREDIT_NOTE';
ALTER TYPE "ReceiptItemType" ADD VALUE IF NOT EXISTS 'DEBIT_NOTE';

-- DynamicKeyPerm
ALTER TYPE "DynamicKeyPerm" ADD VALUE IF NOT EXISTS 'DELETE_CREDIT_NOTE_SALE';
ALTER TYPE "DynamicKeyPerm" ADD VALUE IF NOT EXISTS 'DELETE_DEBIT_NOTE_SALE';
ALTER TYPE "DynamicKeyPerm" ADD VALUE IF NOT EXISTS 'DELETE_CREDIT_NOTE_PURCHASE';
ALTER TYPE "DynamicKeyPerm" ADD VALUE IF NOT EXISTS 'DELETE_DEBIT_NOTE_PURCHASE';
ALTER TYPE "DynamicKeyPerm" ADD VALUE IF NOT EXISTS 'DELETE_RECEIPT_COLLECTION';
ALTER TYPE "DynamicKeyPerm" ADD VALUE IF NOT EXISTS 'DELETE_RECEIPT_PAYMENT';
ALTER TYPE "DynamicKeyPerm" ADD VALUE IF NOT EXISTS 'DELETE_RECEIVABLE';
ALTER TYPE "DynamicKeyPerm" ADD VALUE IF NOT EXISTS 'DELETE_PAYABLE';
ALTER TYPE "DynamicKeyPerm" ADD VALUE IF NOT EXISTS 'DELETE_EXPENSE';
ALTER TYPE "DynamicKeyPerm" ADD VALUE IF NOT EXISTS 'MODIFY_PRODUCT_PRICE';
ALTER TYPE "DynamicKeyPerm" ADD VALUE IF NOT EXISTS 'CANCEL_CASH_SESSION';
ALTER TYPE "DynamicKeyPerm" ADD VALUE IF NOT EXISTS 'CHANGE_EXCHANGE_RATE';
ALTER TYPE "DynamicKeyPerm" ADD VALUE IF NOT EXISTS 'MANUAL_STOCK_ADJUSTMENT';
ALTER TYPE "DynamicKeyPerm" ADD VALUE IF NOT EXISTS 'GIVE_DISCOUNT';
ALTER TYPE "DynamicKeyPerm" ADD VALUE IF NOT EXISTS 'ALLOW_CREDIT_INVOICE';
ALTER TYPE "DynamicKeyPerm" ADD VALUE IF NOT EXISTS 'MANUAL_CASH_MOVEMENT';
ALTER TYPE "DynamicKeyPerm" ADD VALUE IF NOT EXISTS 'SELL_NEGATIVE_STOCK';

-- ExchangeRateSource
ALTER TYPE "ExchangeRateSource" ADD VALUE IF NOT EXISTS 'BCV';
ALTER TYPE "ExchangeRateSource" ADD VALUE IF NOT EXISTS 'MANUAL';

-- QuotationStatus
ALTER TYPE "QuotationStatus" ADD VALUE IF NOT EXISTS 'DRAFT';
ALTER TYPE "QuotationStatus" ADD VALUE IF NOT EXISTS 'SENT';
ALTER TYPE "QuotationStatus" ADD VALUE IF NOT EXISTS 'APPROVED';
ALTER TYPE "QuotationStatus" ADD VALUE IF NOT EXISTS 'REJECTED';
ALTER TYPE "QuotationStatus" ADD VALUE IF NOT EXISTS 'EXPIRED';

-- PrintStatus
ALTER TYPE "PrintStatus" ADD VALUE IF NOT EXISTS 'PENDING';
ALTER TYPE "PrintStatus" ADD VALUE IF NOT EXISTS 'PRINTED';
ALTER TYPE "PrintStatus" ADD VALUE IF NOT EXISTS 'FAILED';

-- =============================================================================
-- SECTION 3: CREATE TABLES IF NOT EXISTS
-- =============================================================================

CREATE TABLE IF NOT EXISTS "CompanyConfig" (
    "id" TEXT NOT NULL DEFAULT 'singleton',
    "companyName" TEXT NOT NULL DEFAULT 'Trinity',
    "rif" TEXT,
    "address" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "bregaGlobalPct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "defaultGananciaPct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "defaultGananciaMayorPct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "defaultWarehouseId" TEXT,
    "invoicePrefix" TEXT NOT NULL DEFAULT 'FAC',
    "creditAuthPassword" TEXT,
    "quotationValidityDays" INTEGER NOT NULL DEFAULT 30,
    "overdueWarningDays" INTEGER NOT NULL DEFAULT 3,
    "ivaRetentionPct" DOUBLE PRECISION NOT NULL DEFAULT 75,
    "islrRetentionPct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "isIGTFContributor" BOOLEAN NOT NULL DEFAULT false,
    "igtfPct" DOUBLE PRECISION NOT NULL DEFAULT 3,
    "fiscalCreditCode" TEXT NOT NULL DEFAULT '10',
    "allowNegativeStock" BOOLEAN NOT NULL DEFAULT true,
    "defaultCustomerId" TEXT,
    "logo" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CompanyConfig_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ExchangeRate" (
    "id" TEXT NOT NULL,
    "rate" DOUBLE PRECISION NOT NULL,
    "date" DATE NOT NULL,
    "source" "ExchangeRateSource" NOT NULL DEFAULT 'MANUAL',
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ExchangeRate_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "User" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "mustChangePassword" BOOLEAN NOT NULL DEFAULT true,
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "UserPermission" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "permissionKey" "PermissionKey" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "UserPermission_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "RolePermission" (
    "id" TEXT NOT NULL,
    "role" "UserRole" NOT NULL,
    "modules" TEXT[] NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "RolePermission_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "DynamicKey" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "keyHash" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DynamicKey_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "DynamicKeyPermission" (
    "id" TEXT NOT NULL,
    "dynamicKeyId" TEXT NOT NULL,
    "permission" "DynamicKeyPerm" NOT NULL,
    CONSTRAINT "DynamicKeyPermission_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "DynamicKeyLog" (
    "id" TEXT NOT NULL,
    "dynamicKeyId" TEXT NOT NULL,
    "permission" "DynamicKeyPerm" NOT NULL,
    "action" TEXT NOT NULL,
    "entityType" TEXT,
    "entityId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DynamicKeyLog_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Seller" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "userId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Seller_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "PrintArea" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PrintArea_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Category" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT,
    "lastProductNumber" INTEGER NOT NULL DEFAULT 0,
    "commissionPct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "printAreaId" TEXT,
    "parentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Brand" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Brand_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Supplier" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "rif" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "contactName" TEXT,
    "isRetentionAgent" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Supplier_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Product" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "barcode" TEXT,
    "supplierRef" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "categoryId" TEXT,
    "brandId" TEXT,
    "supplierId" TEXT,
    "purchaseUnit" TEXT NOT NULL DEFAULT 'UNIT',
    "saleUnit" TEXT NOT NULL DEFAULT 'UNIT',
    "conversionFactor" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "costUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "bregaApplies" BOOLEAN NOT NULL DEFAULT true,
    "gananciaPct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "gananciaMayorPct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ivaType" "IvaType" NOT NULL DEFAULT 'GENERAL',
    "priceDetal" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "priceMayor" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "weight" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "minStock" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "searchVector" tsvector,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Warehouse" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "location" TEXT,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "countsForSale" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Warehouse_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Stock" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Stock_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "StockMovement" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "type" "MovementType" NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL,
    "costUsd" DOUBLE PRECISION,
    "reason" TEXT,
    "reference" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StockMovement_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Transfer" (
    "id" TEXT NOT NULL,
    "fromWarehouseId" TEXT NOT NULL,
    "toWarehouseId" TEXT NOT NULL,
    "status" "TransferStatus" NOT NULL DEFAULT 'PENDING',
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "approvedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Transfer_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "TransferItem" (
    "id" TEXT NOT NULL,
    "transferId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL,
    CONSTRAINT "TransferItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "InventoryCount" (
    "id" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "status" "CountStatus" NOT NULL DEFAULT 'DRAFT',
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "approvedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "InventoryCount_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "InventoryCountItem" (
    "id" TEXT NOT NULL,
    "inventoryCountId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "systemQuantity" DOUBLE PRECISION NOT NULL,
    "countedQuantity" DOUBLE PRECISION,
    "difference" DOUBLE PRECISION,
    CONSTRAINT "InventoryCountItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "InventoryReplacement" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "warehouseId" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "notes" TEXT,
    "status" "ReplacementStatus" NOT NULL DEFAULT 'DRAFT',
    "createdById" TEXT NOT NULL,
    "processedById" TEXT,
    "processedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "InventoryReplacement_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "InventoryReplacement_number_key" ON "InventoryReplacement"("number");

CREATE TABLE IF NOT EXISTS "InventoryReplacementItem" (
    "id" TEXT NOT NULL,
    "replacementId" TEXT NOT NULL,
    "outProductId" TEXT NOT NULL,
    "outQuantity" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "outCostUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "inProductId" TEXT NOT NULL,
    "inQuantity" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "inCostUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    CONSTRAINT "InventoryReplacementItem_pkey" PRIMARY KEY ("id")
);

DO $$ BEGIN
  ALTER TABLE "InventoryReplacement" ADD CONSTRAINT "InventoryReplacement_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "InventoryReplacementItem" ADD CONSTRAINT "InventoryReplacementItem_replacementId_fkey" FOREIGN KEY ("replacementId") REFERENCES "InventoryReplacement"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "InventoryReplacementItem" ADD CONSTRAINT "InventoryReplacementItem_outProductId_fkey" FOREIGN KEY ("outProductId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "InventoryReplacementItem" ADD CONSTRAINT "InventoryReplacementItem_inProductId_fkey" FOREIGN KEY ("inProductId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "LostSale" (
    "id" TEXT NOT NULL,
    "productId" TEXT,
    "productName" TEXT NOT NULL,
    "productCode" TEXT,
    "quantity" DOUBLE PRECISION NOT NULL DEFAULT 1,
    "reason" "LostSaleReason" NOT NULL DEFAULT 'SIN_STOCK',
    "unitPriceUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "unitPriceBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "estimatedUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "estimatedBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "stockAtMoment" DOUBLE PRECISION,
    "customerId" TEXT,
    "notes" TEXT,
    "createdById" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "LostSale_pkey" PRIMARY KEY ("id")
);

DO $$ BEGIN
  ALTER TABLE "LostSale" ADD CONSTRAINT "LostSale_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "LostSale" ADD CONSTRAINT "LostSale_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "LostSale" ADD CONSTRAINT "LostSale_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "PurchaseOrder" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "status" "PurchaseStatus" NOT NULL DEFAULT 'DRAFT',
    "totalUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "exchangeRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "isCredit" BOOLEAN NOT NULL DEFAULT false,
    "creditDays" INTEGER NOT NULL DEFAULT 0,
    "supplierControlNumber" TEXT,
    "islrRetentionPct" DOUBLE PRECISION,
    "islrRetentionUsd" DOUBLE PRECISION,
    "islrRetentionBs" DOUBLE PRECISION,
    "notes" TEXT,
    "receivedAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PurchaseOrder_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "PurchaseOrderItem" (
    "id" TEXT NOT NULL,
    "purchaseOrderId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL,
    "costUsd" DOUBLE PRECISION NOT NULL,
    "costBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalUsd" DOUBLE PRECISION NOT NULL,
    "totalBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "receivedQty" DOUBLE PRECISION NOT NULL DEFAULT 0,
    CONSTRAINT "PurchaseOrderItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Customer" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "documentType" TEXT NOT NULL DEFAULT 'V',
    "rif" TEXT,
    "phone" TEXT,
    "email" TEXT,
    "address" TEXT,
    "creditLimit" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "creditDays" INTEGER NOT NULL DEFAULT 0,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Customer_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "PaymentMethod" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isDivisa" BOOLEAN NOT NULL DEFAULT false,
    "createsReceivable" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "fiscalCode" TEXT,
    "parentId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PaymentMethod_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "CashRegister" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isFiscal" BOOLEAN NOT NULL DEFAULT false,
    "isShared" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "lastInvoiceNumber" INTEGER NOT NULL DEFAULT 0,
    "comPort" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CashRegister_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "CashSession" (
    "id" TEXT NOT NULL,
    "cashRegisterId" TEXT NOT NULL,
    "openedById" TEXT NOT NULL,
    "closedById" TEXT,
    "openingBalanceUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "openingBalanceBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "closingBalanceUsd" DOUBLE PRECISION,
    "closingBalanceBs" DOUBLE PRECISION,
    "status" "SessionStatus" NOT NULL DEFAULT 'OPEN',
    "notes" TEXT,
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedAt" TIMESTAMP(3),
    CONSTRAINT "CashSession_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Invoice" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "fiscalNumber" TEXT,
    "controlNumber" TEXT,
    "fiscalMachineSerial" TEXT,
    "cashRegisterId" TEXT NOT NULL,
    "customerId" TEXT,
    "status" "InvoiceStatus" NOT NULL DEFAULT 'PENDING',
    "paymentType" "InvoicePaymentType" NOT NULL DEFAULT 'CASH',
    "type" "InvoiceType" NOT NULL DEFAULT 'SALE',
    "subtotalUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ivaUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "exchangeRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "igtfUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "igtfBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "subtotalBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ivaBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "isCredit" BOOLEAN NOT NULL DEFAULT false,
    "creditDays" INTEGER NOT NULL DEFAULT 0,
    "dueDate" TIMESTAMP(3),
    "paidAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "sellerId" TEXT,
    "cashierId" TEXT,
    "lockedById" TEXT,
    "lockedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "InvoiceItem" (
    "id" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL,
    "unitPrice" DOUBLE PRECISION NOT NULL,
    "ivaType" "IvaType" NOT NULL,
    "ivaAmount" DOUBLE PRECISION NOT NULL,
    "totalUsd" DOUBLE PRECISION NOT NULL,
    "unitPriceBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ivaAmountBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "unitPriceWithoutIva" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "unitPriceWithoutIvaBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "discountPct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "costUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "costBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "priceOverridden" BOOLEAN NOT NULL DEFAULT false,
    "returnedQty" DOUBLE PRECISION NOT NULL DEFAULT 0,
    CONSTRAINT "InvoiceItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Payment" (
    "id" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "methodId" TEXT NOT NULL,
    "amountUsd" DOUBLE PRECISION NOT NULL,
    "amountBs" DOUBLE PRECISION NOT NULL,
    "exchangeRate" DOUBLE PRECISION NOT NULL,
    "reference" TEXT,
    "igtfUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "igtfBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Payment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Receivable" (
    "id" TEXT NOT NULL,
    "type" "ReceivableType" NOT NULL,
    "customerId" TEXT,
    "platformName" TEXT,
    "reference" TEXT,
    "invoiceId" TEXT NOT NULL,
    "amountUsd" DOUBLE PRECISION NOT NULL,
    "amountBs" DOUBLE PRECISION NOT NULL,
    "exchangeRate" DOUBLE PRECISION NOT NULL,
    "dueDate" TIMESTAMP(3),
    "status" "ReceivableStatus" NOT NULL DEFAULT 'PENDING',
    "paidAmountUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "paidAmountBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "paidAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Receivable_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ReceivablePayment" (
    "id" TEXT NOT NULL,
    "receivableId" TEXT NOT NULL,
    "amountUsd" DOUBLE PRECISION NOT NULL,
    "amountBs" DOUBLE PRECISION NOT NULL,
    "exchangeRate" DOUBLE PRECISION NOT NULL,
    "methodId" TEXT NOT NULL,
    "reference" TEXT,
    "cashSessionId" TEXT,
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ReceivablePayment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Payable" (
    "id" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "purchaseOrderId" TEXT,
    "amountUsd" DOUBLE PRECISION NOT NULL,
    "amountBs" DOUBLE PRECISION NOT NULL,
    "exchangeRate" DOUBLE PRECISION NOT NULL,
    "retentionUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "retentionBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "netPayableUsd" DOUBLE PRECISION NOT NULL,
    "netPayableBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "dueDate" TIMESTAMP(3),
    "status" "PayableStatus" NOT NULL DEFAULT 'PENDING',
    "paidAmountUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "paidAmountBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "paidAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Payable_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "PayablePayment" (
    "id" TEXT NOT NULL,
    "payableId" TEXT NOT NULL,
    "amountUsd" DOUBLE PRECISION NOT NULL,
    "amountBs" DOUBLE PRECISION NOT NULL,
    "exchangeRate" DOUBLE PRECISION NOT NULL,
    "methodId" TEXT NOT NULL,
    "reference" TEXT,
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PayablePayment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Receipt" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "type" "ReceiptType" NOT NULL,
    "customerId" TEXT,
    "supplierId" TEXT,
    "status" "ReceiptStatus" NOT NULL DEFAULT 'DRAFT',
    "totalUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalBsHistoric" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalBsToday" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "exchangeRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "differentialBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "hasDifferential" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "cashSessionId" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Receipt_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ReceiptItem" (
    "id" TEXT NOT NULL,
    "receiptId" TEXT NOT NULL,
    "itemType" "ReceiptItemType" NOT NULL,
    "receivableId" TEXT,
    "payableId" TEXT,
    "creditDebitNoteId" TEXT,
    "description" TEXT NOT NULL,
    "amountUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "amountBsHistoric" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "amountBsToday" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "differentialBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "sign" INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT "ReceiptItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ReceiptPayment" (
    "id" TEXT NOT NULL,
    "receiptId" TEXT NOT NULL,
    "methodId" TEXT NOT NULL,
    "amountUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "amountBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "exchangeRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "reference" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ReceiptPayment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "PriceAdjustmentLog" (
    "id" TEXT NOT NULL,
    "filters" JSONB NOT NULL,
    "adjustmentType" TEXT NOT NULL,
    "gananciaPct" DOUBLE PRECISION,
    "gananciaMayorPct" DOUBLE PRECISION,
    "productsAffected" INTEGER NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PriceAdjustmentLog_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "PrintJob" (
    "id" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "printAreaId" TEXT NOT NULL,
    "status" "PrintStatus" NOT NULL DEFAULT 'PENDING',
    "items" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PrintJob_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Quotation" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "customerId" TEXT,
    "status" "QuotationStatus" NOT NULL DEFAULT 'DRAFT',
    "subtotalUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "subtotalBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ivaUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ivaBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "exchangeRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "notes" TEXT,
    "expiresAt" TIMESTAMP(3),
    "convertedToInvoiceId" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Quotation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "QuotationItem" (
    "id" TEXT NOT NULL,
    "quotationId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "productName" TEXT NOT NULL,
    "productCode" TEXT NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL,
    "unitPriceUsd" DOUBLE PRECISION NOT NULL,
    "unitPriceBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ivaType" "IvaType" NOT NULL,
    "ivaAmount" DOUBLE PRECISION NOT NULL,
    "ivaAmountBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalUsd" DOUBLE PRECISION NOT NULL,
    "totalBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    CONSTRAINT "QuotationItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "CreditDebitNote" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "type" "NoteType" NOT NULL,
    "origin" "NoteOrigin" NOT NULL,
    "status" "NoteStatus" NOT NULL DEFAULT 'DRAFT',
    "invoiceId" TEXT,
    "cashRegisterId" TEXT,
    "fiscalNumber" TEXT,
    "machineSerial" TEXT,
    "fiscalPrinted" BOOLEAN NOT NULL DEFAULT false,
    "purchaseOrderId" TEXT,
    "subtotalUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ivaUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "igtfUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "igtfBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "subtotalBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ivaBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "exchangeRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "manualAmountUsd" DOUBLE PRECISION,
    "manualPct" DOUBLE PRECISION,
    "notes" TEXT,
    "paidAmountUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "appliedAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CreditDebitNote_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "CreditDebitNoteItem" (
    "id" TEXT NOT NULL,
    "noteId" TEXT NOT NULL,
    "productId" TEXT,
    "productName" TEXT NOT NULL,
    "productCode" TEXT NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL,
    "unitPriceUsd" DOUBLE PRECISION NOT NULL,
    "unitPriceBs" DOUBLE PRECISION NOT NULL,
    "ivaType" "IvaType" NOT NULL,
    "ivaAmount" DOUBLE PRECISION NOT NULL,
    "ivaAmountBs" DOUBLE PRECISION NOT NULL,
    "totalUsd" DOUBLE PRECISION NOT NULL,
    "totalBs" DOUBLE PRECISION NOT NULL,
    CONSTRAINT "CreditDebitNoteItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "PaymentSchedule" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" "PaymentScheduleStatus" NOT NULL DEFAULT 'DRAFT',
    "budgetUsd" DOUBLE PRECISION,
    "budgetBs" DOUBLE PRECISION,
    "budgetCurrency" TEXT,
    "totalUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "exchangeRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "PaymentSchedule_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "PaymentScheduleItem" (
    "id" TEXT NOT NULL,
    "scheduleId" TEXT NOT NULL,
    "payableId" TEXT,
    "creditDebitNoteId" TEXT,
    "supplierName" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "totalAmountUsd" DOUBLE PRECISION NOT NULL,
    "totalAmountBs" DOUBLE PRECISION NOT NULL,
    "plannedAmountUsd" DOUBLE PRECISION NOT NULL,
    "plannedAmountBs" DOUBLE PRECISION NOT NULL,
    "isPaid" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PaymentScheduleItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ExpenseCategory" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ExpenseCategory_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "Expense" (
    "id" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "reference" TEXT,
    "amountUsd" DOUBLE PRECISION NOT NULL,
    "amountBs" DOUBLE PRECISION NOT NULL,
    "exchangeRate" DOUBLE PRECISION NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Expense_pkey" PRIMARY KEY ("id")
);

-- =============================================================================
-- SECTION 4: ALTER TABLE ADD COLUMN IF NOT EXISTS (for existing tables missing newer columns)
-- =============================================================================

-- CompanyConfig
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "companyName" TEXT NOT NULL DEFAULT 'Trinity';
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "rif" TEXT;
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "address" TEXT;
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "phone" TEXT;
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "email" TEXT;
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "bregaGlobalPct" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "defaultGananciaPct" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "defaultGananciaMayorPct" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "defaultWarehouseId" TEXT;
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "invoicePrefix" TEXT NOT NULL DEFAULT 'FAC';
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "creditAuthPassword" TEXT;
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "quotationValidityDays" INTEGER NOT NULL DEFAULT 30;
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "overdueWarningDays" INTEGER NOT NULL DEFAULT 3;
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "ivaRetentionPct" DOUBLE PRECISION NOT NULL DEFAULT 75;
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "islrRetentionPct" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "isIGTFContributor" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "igtfPct" DOUBLE PRECISION NOT NULL DEFAULT 3;
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "fiscalCreditCode" TEXT NOT NULL DEFAULT '10';
UPDATE "CompanyConfig" SET "fiscalCreditCode" = '10' WHERE "fiscalCreditCode" = '01';
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "allowNegativeStock" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "defaultCustomerId" TEXT;
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "logo" TEXT;
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- ExchangeRate
ALTER TABLE "ExchangeRate" ADD COLUMN IF NOT EXISTS "rate" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "ExchangeRate" ADD COLUMN IF NOT EXISTS "date" DATE NOT NULL DEFAULT CURRENT_DATE;
ALTER TABLE "ExchangeRate" ADD COLUMN IF NOT EXISTS "source" "ExchangeRateSource" NOT NULL DEFAULT 'MANUAL';
ALTER TABLE "ExchangeRate" ADD COLUMN IF NOT EXISTS "createdById" TEXT;
ALTER TABLE "ExchangeRate" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- User
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "name" TEXT NOT NULL DEFAULT '';
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "email" TEXT NOT NULL DEFAULT '';
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "password" TEXT NOT NULL DEFAULT '';
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "role" "UserRole" NOT NULL DEFAULT 'SELLER';
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "mustChangePassword" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "lastLoginAt" TIMESTAMP(3);
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- UserPermission
ALTER TABLE "UserPermission" ADD COLUMN IF NOT EXISTS "userId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "UserPermission" ADD COLUMN IF NOT EXISTS "permissionKey" "PermissionKey" NOT NULL DEFAULT 'OVERRIDE_PRICE';
ALTER TABLE "UserPermission" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- RolePermission
ALTER TABLE "RolePermission" ADD COLUMN IF NOT EXISTS "role" "UserRole" NOT NULL DEFAULT 'SELLER';
ALTER TABLE "RolePermission" ADD COLUMN IF NOT EXISTS "modules" TEXT[] NOT NULL DEFAULT '{}';
ALTER TABLE "RolePermission" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- DynamicKey
ALTER TABLE "DynamicKey" ADD COLUMN IF NOT EXISTS "name" TEXT NOT NULL DEFAULT '';
ALTER TABLE "DynamicKey" ADD COLUMN IF NOT EXISTS "keyHash" TEXT NOT NULL DEFAULT '';
ALTER TABLE "DynamicKey" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "DynamicKey" ADD COLUMN IF NOT EXISTS "createdById" TEXT NOT NULL DEFAULT '';
ALTER TABLE "DynamicKey" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "DynamicKey" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- DynamicKeyPermission
ALTER TABLE "DynamicKeyPermission" ADD COLUMN IF NOT EXISTS "dynamicKeyId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "DynamicKeyPermission" ADD COLUMN IF NOT EXISTS "permission" "DynamicKeyPerm" NOT NULL DEFAULT 'DELETE_CREDIT_NOTE_SALE';

-- DynamicKeyLog
ALTER TABLE "DynamicKeyLog" ADD COLUMN IF NOT EXISTS "dynamicKeyId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "DynamicKeyLog" ADD COLUMN IF NOT EXISTS "permission" "DynamicKeyPerm" NOT NULL DEFAULT 'DELETE_CREDIT_NOTE_SALE';
ALTER TABLE "DynamicKeyLog" ADD COLUMN IF NOT EXISTS "action" TEXT NOT NULL DEFAULT '';
ALTER TABLE "DynamicKeyLog" ADD COLUMN IF NOT EXISTS "entityType" TEXT;
ALTER TABLE "DynamicKeyLog" ADD COLUMN IF NOT EXISTS "entityId" TEXT;
ALTER TABLE "DynamicKeyLog" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Seller
ALTER TABLE "Seller" ADD COLUMN IF NOT EXISTS "code" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Seller" ADD COLUMN IF NOT EXISTS "name" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Seller" ADD COLUMN IF NOT EXISTS "phone" TEXT;
ALTER TABLE "Seller" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Seller" ADD COLUMN IF NOT EXISTS "userId" TEXT;
ALTER TABLE "Seller" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Seller" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- PrintArea
ALTER TABLE "PrintArea" ADD COLUMN IF NOT EXISTS "name" TEXT NOT NULL DEFAULT '';
ALTER TABLE "PrintArea" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "PrintArea" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "PrintArea" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "PrintArea" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Category
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "name" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "code" TEXT;
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "lastProductNumber" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "commissionPct" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "bregaPct" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "printAreaId" TEXT;
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "parentId" TEXT;
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Brand
ALTER TABLE "Brand" ADD COLUMN IF NOT EXISTS "name" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Brand" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Supplier
ALTER TABLE "Supplier" ADD COLUMN IF NOT EXISTS "name" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Supplier" ADD COLUMN IF NOT EXISTS "rif" TEXT;
ALTER TABLE "Supplier" ADD COLUMN IF NOT EXISTS "phone" TEXT;
ALTER TABLE "Supplier" ADD COLUMN IF NOT EXISTS "email" TEXT;
ALTER TABLE "Supplier" ADD COLUMN IF NOT EXISTS "address" TEXT;
ALTER TABLE "Supplier" ADD COLUMN IF NOT EXISTS "contactName" TEXT;
ALTER TABLE "Supplier" ADD COLUMN IF NOT EXISTS "isRetentionAgent" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Supplier" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Supplier" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Supplier" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Product
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "code" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "barcode" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "supplierRef" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "otherCode" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "saleBlocked" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "name" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "categoryId" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "brandId" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "supplierId" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "purchaseUnit" TEXT NOT NULL DEFAULT 'UNIT';
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "saleUnit" TEXT NOT NULL DEFAULT 'UNIT';
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "conversionFactor" DOUBLE PRECISION NOT NULL DEFAULT 1;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "costUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "manualCost" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "bregaApplies" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "gananciaPct" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "gananciaMayorPct" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "ivaType" "IvaType" NOT NULL DEFAULT 'GENERAL';
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "priceDetal" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "priceMayor" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "weight" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "minStock" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "searchVector" tsvector;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Warehouse
ALTER TABLE "Warehouse" ADD COLUMN IF NOT EXISTS "name" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Warehouse" ADD COLUMN IF NOT EXISTS "location" TEXT;
ALTER TABLE "Warehouse" ADD COLUMN IF NOT EXISTS "isDefault" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Warehouse" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Warehouse" ADD COLUMN IF NOT EXISTS "countsForSale" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Warehouse" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Stock
ALTER TABLE "Stock" ADD COLUMN IF NOT EXISTS "productId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Stock" ADD COLUMN IF NOT EXISTS "warehouseId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Stock" ADD COLUMN IF NOT EXISTS "quantity" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Stock" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- StockMovement
ALTER TABLE "StockMovement" ADD COLUMN IF NOT EXISTS "productId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "StockMovement" ADD COLUMN IF NOT EXISTS "warehouseId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "StockMovement" ADD COLUMN IF NOT EXISTS "type" "MovementType" NOT NULL DEFAULT 'ADJUSTMENT_IN';
ALTER TABLE "StockMovement" ADD COLUMN IF NOT EXISTS "quantity" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "StockMovement" ADD COLUMN IF NOT EXISTS "costUsd" DOUBLE PRECISION;
ALTER TABLE "StockMovement" ADD COLUMN IF NOT EXISTS "reason" TEXT;
ALTER TABLE "StockMovement" ADD COLUMN IF NOT EXISTS "reference" TEXT;
ALTER TABLE "StockMovement" ADD COLUMN IF NOT EXISTS "sourceType" TEXT;
ALTER TABLE "StockMovement" ADD COLUMN IF NOT EXISTS "sourceId" TEXT;
ALTER TABLE "StockMovement" ADD COLUMN IF NOT EXISTS "createdById" TEXT NOT NULL DEFAULT '';
ALTER TABLE "StockMovement" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Transfer
ALTER TABLE "Transfer" ADD COLUMN IF NOT EXISTS "number" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "Transfer_number_key" ON "Transfer"("number");
ALTER TABLE "Transfer" ADD COLUMN IF NOT EXISTS "fromWarehouseId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Transfer" ADD COLUMN IF NOT EXISTS "toWarehouseId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Transfer" ADD COLUMN IF NOT EXISTS "status" "TransferStatus" NOT NULL DEFAULT 'PENDING';
ALTER TABLE "Transfer" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "Transfer" ADD COLUMN IF NOT EXISTS "createdById" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Transfer" ADD COLUMN IF NOT EXISTS "approvedById" TEXT;
ALTER TABLE "Transfer" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Transfer" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- TransferItem
ALTER TABLE "TransferItem" ADD COLUMN IF NOT EXISTS "transferId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "TransferItem" ADD COLUMN IF NOT EXISTS "productId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "TransferItem" ADD COLUMN IF NOT EXISTS "quantity" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- InventoryCount
ALTER TABLE "InventoryCount" ADD COLUMN IF NOT EXISTS "warehouseId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "InventoryCount" ADD COLUMN IF NOT EXISTS "status" "CountStatus" NOT NULL DEFAULT 'DRAFT';
ALTER TABLE "InventoryCount" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "InventoryCount" ADD COLUMN IF NOT EXISTS "createdById" TEXT NOT NULL DEFAULT '';
ALTER TABLE "InventoryCount" ADD COLUMN IF NOT EXISTS "approvedById" TEXT;
ALTER TABLE "InventoryCount" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "InventoryCount" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- InventoryCountItem
ALTER TABLE "InventoryCountItem" ADD COLUMN IF NOT EXISTS "inventoryCountId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "InventoryCountItem" ADD COLUMN IF NOT EXISTS "productId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "InventoryCountItem" ADD COLUMN IF NOT EXISTS "systemQuantity" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "InventoryCountItem" ADD COLUMN IF NOT EXISTS "countedQuantity" DOUBLE PRECISION;
ALTER TABLE "InventoryCountItem" ADD COLUMN IF NOT EXISTS "difference" DOUBLE PRECISION;

-- PurchaseOrder
ALTER TABLE "PurchaseOrder" ADD COLUMN IF NOT EXISTS "number" TEXT NOT NULL DEFAULT '';
ALTER TABLE "PurchaseOrder" ADD COLUMN IF NOT EXISTS "supplierId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "PurchaseOrder" ADD COLUMN IF NOT EXISTS "status" "PurchaseStatus" NOT NULL DEFAULT 'DRAFT';
ALTER TABLE "PurchaseOrder" ADD COLUMN IF NOT EXISTS "totalUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "PurchaseOrder" ADD COLUMN IF NOT EXISTS "totalBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "PurchaseOrder" ADD COLUMN IF NOT EXISTS "exchangeRate" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "PurchaseOrder" ADD COLUMN IF NOT EXISTS "isCredit" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "PurchaseOrder" ADD COLUMN IF NOT EXISTS "creditDays" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "PurchaseOrder" ADD COLUMN IF NOT EXISTS "supplierControlNumber" TEXT;
ALTER TABLE "PurchaseOrder" ADD COLUMN IF NOT EXISTS "islrRetentionPct" DOUBLE PRECISION;
ALTER TABLE "PurchaseOrder" ADD COLUMN IF NOT EXISTS "islrRetentionUsd" DOUBLE PRECISION;
ALTER TABLE "PurchaseOrder" ADD COLUMN IF NOT EXISTS "islrRetentionBs" DOUBLE PRECISION;
ALTER TABLE "PurchaseOrder" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "PurchaseOrder" ADD COLUMN IF NOT EXISTS "receivedAt" TIMESTAMP(3);
ALTER TABLE "PurchaseOrder" ADD COLUMN IF NOT EXISTS "createdById" TEXT NOT NULL DEFAULT '';
ALTER TABLE "PurchaseOrder" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "PurchaseOrder" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- PurchaseOrderItem
ALTER TABLE "PurchaseOrderItem" ADD COLUMN IF NOT EXISTS "purchaseOrderId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "PurchaseOrderItem" ADD COLUMN IF NOT EXISTS "productId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "PurchaseOrderItem" ADD COLUMN IF NOT EXISTS "quantity" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "PurchaseOrderItem" ADD COLUMN IF NOT EXISTS "costUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "PurchaseOrderItem" ADD COLUMN IF NOT EXISTS "costBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "PurchaseOrderItem" ADD COLUMN IF NOT EXISTS "totalUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "PurchaseOrderItem" ADD COLUMN IF NOT EXISTS "totalBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "PurchaseOrderItem" ADD COLUMN IF NOT EXISTS "receivedQty" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- Customer
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "name" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "documentType" TEXT NOT NULL DEFAULT 'V';
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "rif" TEXT;
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "phone" TEXT;
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "email" TEXT;
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "address" TEXT;
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "creditLimit" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "creditDays" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "isDefault" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- PaymentMethod
ALTER TABLE "PaymentMethod" ADD COLUMN IF NOT EXISTS "name" TEXT NOT NULL DEFAULT '';
ALTER TABLE "PaymentMethod" ADD COLUMN IF NOT EXISTS "isDivisa" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "PaymentMethod" ADD COLUMN IF NOT EXISTS "createsReceivable" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "PaymentMethod" ADD COLUMN IF NOT EXISTS "checkDuplicateRef" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "PaymentMethod" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "PaymentMethod" ADD COLUMN IF NOT EXISTS "sortOrder" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "PaymentMethod" ADD COLUMN IF NOT EXISTS "fiscalCode" TEXT;
ALTER TABLE "PaymentMethod" ADD COLUMN IF NOT EXISTS "parentId" TEXT;
ALTER TABLE "PaymentMethod" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "PaymentMethod" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CashRegister
ALTER TABLE "CashRegister" ADD COLUMN IF NOT EXISTS "code" TEXT NOT NULL DEFAULT '';
ALTER TABLE "CashRegister" ADD COLUMN IF NOT EXISTS "name" TEXT NOT NULL DEFAULT '';
ALTER TABLE "CashRegister" ADD COLUMN IF NOT EXISTS "isFiscal" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "CashRegister" ADD COLUMN IF NOT EXISTS "isShared" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "CashRegister" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "CashRegister" ADD COLUMN IF NOT EXISTS "lastInvoiceNumber" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "CashRegister" ADD COLUMN IF NOT EXISTS "comPort" TEXT;
ALTER TABLE "CashRegister" ADD COLUMN IF NOT EXISTS "fiscalMachineSerial" TEXT;
ALTER TABLE "CashRegister" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "CashRegister" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CashSession
ALTER TABLE "CashSession" ADD COLUMN IF NOT EXISTS "cashRegisterId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "CashSession" ADD COLUMN IF NOT EXISTS "openedById" TEXT NOT NULL DEFAULT '';
ALTER TABLE "CashSession" ADD COLUMN IF NOT EXISTS "closedById" TEXT;
ALTER TABLE "CashSession" ADD COLUMN IF NOT EXISTS "openingBalanceUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "CashSession" ADD COLUMN IF NOT EXISTS "openingBalanceBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "CashSession" ADD COLUMN IF NOT EXISTS "closingBalanceUsd" DOUBLE PRECISION;
ALTER TABLE "CashSession" ADD COLUMN IF NOT EXISTS "closingBalanceBs" DOUBLE PRECISION;
ALTER TABLE "CashSession" ADD COLUMN IF NOT EXISTS "status" "SessionStatus" NOT NULL DEFAULT 'OPEN';
ALTER TABLE "CashSession" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "CashSession" ADD COLUMN IF NOT EXISTS "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "CashSession" ADD COLUMN IF NOT EXISTS "closedAt" TIMESTAMP(3);

-- Invoice
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "number" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "fiscalNumber" TEXT;
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "controlNumber" TEXT;
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "fiscalMachineSerial" TEXT;
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "cashRegisterId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "customerId" TEXT;
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "status" "InvoiceStatus" NOT NULL DEFAULT 'PENDING';
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "paymentType" "InvoicePaymentType" NOT NULL DEFAULT 'CASH';
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "type" "InvoiceType" NOT NULL DEFAULT 'SALE';
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "subtotalUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "ivaUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "totalUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "totalBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "exchangeRate" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "igtfUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "igtfBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "subtotalBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "ivaBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "isCredit" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "creditDays" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "dueDate" TIMESTAMP(3);
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "paidAt" TIMESTAMP(3);
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "createdById" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "sellerId" TEXT;
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "cashierId" TEXT;
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "lockedById" TEXT;
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "lockedAt" TIMESTAMP(3);
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- InvoiceItem
ALTER TABLE "InvoiceItem" ADD COLUMN IF NOT EXISTS "invoiceId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "InvoiceItem" ADD COLUMN IF NOT EXISTS "productId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "InvoiceItem" ADD COLUMN IF NOT EXISTS "productName" TEXT NOT NULL DEFAULT '';
ALTER TABLE "InvoiceItem" ADD COLUMN IF NOT EXISTS "quantity" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "InvoiceItem" ADD COLUMN IF NOT EXISTS "unitPrice" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "InvoiceItem" ADD COLUMN IF NOT EXISTS "ivaType" "IvaType" NOT NULL DEFAULT 'GENERAL';
ALTER TABLE "InvoiceItem" ADD COLUMN IF NOT EXISTS "ivaAmount" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "InvoiceItem" ADD COLUMN IF NOT EXISTS "totalUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "InvoiceItem" ADD COLUMN IF NOT EXISTS "unitPriceBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "InvoiceItem" ADD COLUMN IF NOT EXISTS "ivaAmountBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "InvoiceItem" ADD COLUMN IF NOT EXISTS "totalBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "InvoiceItem" ADD COLUMN IF NOT EXISTS "unitPriceWithoutIva" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "InvoiceItem" ADD COLUMN IF NOT EXISTS "unitPriceWithoutIvaBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "InvoiceItem" ADD COLUMN IF NOT EXISTS "discountPct" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "InvoiceItem" ADD COLUMN IF NOT EXISTS "costUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "InvoiceItem" ADD COLUMN IF NOT EXISTS "costBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "InvoiceItem" ADD COLUMN IF NOT EXISTS "priceOverridden" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "InvoiceItem" ADD COLUMN IF NOT EXISTS "returnedQty" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- Payment
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "invoiceId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "methodId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "amountUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "amountBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "exchangeRate" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "reference" TEXT;
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "igtfUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "igtfBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Payment" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Receivable
ALTER TABLE "Receivable" ADD COLUMN IF NOT EXISTS "type" "ReceivableType" NOT NULL DEFAULT 'CUSTOMER_CREDIT';
ALTER TABLE "Receivable" ADD COLUMN IF NOT EXISTS "customerId" TEXT;
ALTER TABLE "Receivable" ADD COLUMN IF NOT EXISTS "platformName" TEXT;
ALTER TABLE "Receivable" ADD COLUMN IF NOT EXISTS "reference" TEXT;
ALTER TABLE "Receivable" ADD COLUMN IF NOT EXISTS "invoiceId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Receivable" ADD COLUMN IF NOT EXISTS "amountUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Receivable" ADD COLUMN IF NOT EXISTS "amountBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Receivable" ADD COLUMN IF NOT EXISTS "exchangeRate" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Receivable" ADD COLUMN IF NOT EXISTS "dueDate" TIMESTAMP(3);
ALTER TABLE "Receivable" ADD COLUMN IF NOT EXISTS "status" "ReceivableStatus" NOT NULL DEFAULT 'PENDING';
ALTER TABLE "Receivable" ADD COLUMN IF NOT EXISTS "paidAmountUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Receivable" ADD COLUMN IF NOT EXISTS "paidAmountBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Receivable" ADD COLUMN IF NOT EXISTS "paidAt" TIMESTAMP(3);
ALTER TABLE "Receivable" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "Receivable" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Receivable" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- ReceivablePayment
ALTER TABLE "ReceivablePayment" ADD COLUMN IF NOT EXISTS "receivableId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ReceivablePayment" ADD COLUMN IF NOT EXISTS "amountUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "ReceivablePayment" ADD COLUMN IF NOT EXISTS "amountBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "ReceivablePayment" ADD COLUMN IF NOT EXISTS "exchangeRate" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "ReceivablePayment" ADD COLUMN IF NOT EXISTS "methodId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ReceivablePayment" ADD COLUMN IF NOT EXISTS "reference" TEXT;
ALTER TABLE "ReceivablePayment" ADD COLUMN IF NOT EXISTS "cashSessionId" TEXT;
ALTER TABLE "ReceivablePayment" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "ReceivablePayment" ADD COLUMN IF NOT EXISTS "createdById" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ReceivablePayment" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Payable
ALTER TABLE "Payable" ADD COLUMN IF NOT EXISTS "supplierId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Payable" ADD COLUMN IF NOT EXISTS "purchaseOrderId" TEXT;
ALTER TABLE "Payable" ADD COLUMN IF NOT EXISTS "amountUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Payable" ADD COLUMN IF NOT EXISTS "amountBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Payable" ADD COLUMN IF NOT EXISTS "exchangeRate" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Payable" ADD COLUMN IF NOT EXISTS "retentionUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Payable" ADD COLUMN IF NOT EXISTS "retentionBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Payable" ADD COLUMN IF NOT EXISTS "netPayableUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Payable" ADD COLUMN IF NOT EXISTS "netPayableBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Payable" ADD COLUMN IF NOT EXISTS "dueDate" TIMESTAMP(3);
ALTER TABLE "Payable" ADD COLUMN IF NOT EXISTS "status" "PayableStatus" NOT NULL DEFAULT 'PENDING';
ALTER TABLE "Payable" ADD COLUMN IF NOT EXISTS "paidAmountUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Payable" ADD COLUMN IF NOT EXISTS "paidAmountBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Payable" ADD COLUMN IF NOT EXISTS "paidAt" TIMESTAMP(3);
ALTER TABLE "Payable" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "Payable" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Payable" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- PayablePayment
ALTER TABLE "PayablePayment" ADD COLUMN IF NOT EXISTS "payableId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "PayablePayment" ADD COLUMN IF NOT EXISTS "amountUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "PayablePayment" ADD COLUMN IF NOT EXISTS "amountBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "PayablePayment" ADD COLUMN IF NOT EXISTS "exchangeRate" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "PayablePayment" ADD COLUMN IF NOT EXISTS "methodId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "PayablePayment" ADD COLUMN IF NOT EXISTS "reference" TEXT;
ALTER TABLE "PayablePayment" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "PayablePayment" ADD COLUMN IF NOT EXISTS "createdById" TEXT NOT NULL DEFAULT '';
ALTER TABLE "PayablePayment" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Receipt
ALTER TABLE "Receipt" ADD COLUMN IF NOT EXISTS "number" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Receipt" ADD COLUMN IF NOT EXISTS "type" "ReceiptType" NOT NULL DEFAULT 'COLLECTION';
ALTER TABLE "Receipt" ADD COLUMN IF NOT EXISTS "customerId" TEXT;
ALTER TABLE "Receipt" ADD COLUMN IF NOT EXISTS "supplierId" TEXT;
ALTER TABLE "Receipt" ADD COLUMN IF NOT EXISTS "status" "ReceiptStatus" NOT NULL DEFAULT 'DRAFT';
ALTER TABLE "Receipt" ADD COLUMN IF NOT EXISTS "totalUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Receipt" ADD COLUMN IF NOT EXISTS "totalBsHistoric" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Receipt" ADD COLUMN IF NOT EXISTS "totalBsToday" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Receipt" ADD COLUMN IF NOT EXISTS "exchangeRate" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Receipt" ADD COLUMN IF NOT EXISTS "differentialBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Receipt" ADD COLUMN IF NOT EXISTS "hasDifferential" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Receipt" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "Receipt" ADD COLUMN IF NOT EXISTS "cashSessionId" TEXT;
ALTER TABLE "Receipt" ADD COLUMN IF NOT EXISTS "createdById" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Receipt" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Receipt" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- ReceiptItem
ALTER TABLE "ReceiptItem" ADD COLUMN IF NOT EXISTS "receiptId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ReceiptItem" ADD COLUMN IF NOT EXISTS "itemType" "ReceiptItemType" NOT NULL DEFAULT 'RECEIVABLE';
ALTER TABLE "ReceiptItem" ADD COLUMN IF NOT EXISTS "receivableId" TEXT;
ALTER TABLE "ReceiptItem" ADD COLUMN IF NOT EXISTS "payableId" TEXT;
ALTER TABLE "ReceiptItem" ADD COLUMN IF NOT EXISTS "creditDebitNoteId" TEXT;
ALTER TABLE "ReceiptItem" ADD COLUMN IF NOT EXISTS "description" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ReceiptItem" ADD COLUMN IF NOT EXISTS "amountUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "ReceiptItem" ADD COLUMN IF NOT EXISTS "amountBsHistoric" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "ReceiptItem" ADD COLUMN IF NOT EXISTS "amountBsToday" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "ReceiptItem" ADD COLUMN IF NOT EXISTS "differentialBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "ReceiptItem" ADD COLUMN IF NOT EXISTS "sign" INTEGER NOT NULL DEFAULT 1;

-- ReceiptPayment
ALTER TABLE "ReceiptPayment" ADD COLUMN IF NOT EXISTS "receiptId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ReceiptPayment" ADD COLUMN IF NOT EXISTS "methodId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ReceiptPayment" ADD COLUMN IF NOT EXISTS "amountUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "ReceiptPayment" ADD COLUMN IF NOT EXISTS "amountBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "ReceiptPayment" ADD COLUMN IF NOT EXISTS "exchangeRate" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "ReceiptPayment" ADD COLUMN IF NOT EXISTS "reference" TEXT;
ALTER TABLE "ReceiptPayment" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- PriceAdjustmentLog
ALTER TABLE "PriceAdjustmentLog" ADD COLUMN IF NOT EXISTS "filters" JSONB NOT NULL DEFAULT '{}';
ALTER TABLE "PriceAdjustmentLog" ADD COLUMN IF NOT EXISTS "adjustmentType" TEXT NOT NULL DEFAULT '';
ALTER TABLE "PriceAdjustmentLog" ADD COLUMN IF NOT EXISTS "gananciaPct" DOUBLE PRECISION;
ALTER TABLE "PriceAdjustmentLog" ADD COLUMN IF NOT EXISTS "gananciaMayorPct" DOUBLE PRECISION;
ALTER TABLE "PriceAdjustmentLog" ADD COLUMN IF NOT EXISTS "productsAffected" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "PriceAdjustmentLog" ADD COLUMN IF NOT EXISTS "createdById" TEXT NOT NULL DEFAULT '';
ALTER TABLE "PriceAdjustmentLog" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- PrintJob
ALTER TABLE "PrintJob" ADD COLUMN IF NOT EXISTS "invoiceId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "PrintJob" ADD COLUMN IF NOT EXISTS "printAreaId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "PrintJob" ADD COLUMN IF NOT EXISTS "status" "PrintStatus" NOT NULL DEFAULT 'PENDING';
ALTER TABLE "PrintJob" ADD COLUMN IF NOT EXISTS "items" JSONB NOT NULL DEFAULT '[]';
ALTER TABLE "PrintJob" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Quotation
ALTER TABLE "Quotation" ADD COLUMN IF NOT EXISTS "number" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Quotation" ADD COLUMN IF NOT EXISTS "customerId" TEXT;
ALTER TABLE "Quotation" ADD COLUMN IF NOT EXISTS "status" "QuotationStatus" NOT NULL DEFAULT 'DRAFT';
ALTER TABLE "Quotation" ADD COLUMN IF NOT EXISTS "subtotalUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Quotation" ADD COLUMN IF NOT EXISTS "subtotalBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Quotation" ADD COLUMN IF NOT EXISTS "ivaUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Quotation" ADD COLUMN IF NOT EXISTS "ivaBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Quotation" ADD COLUMN IF NOT EXISTS "totalUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Quotation" ADD COLUMN IF NOT EXISTS "totalBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Quotation" ADD COLUMN IF NOT EXISTS "exchangeRate" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Quotation" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "Quotation" ADD COLUMN IF NOT EXISTS "expiresAt" TIMESTAMP(3);
ALTER TABLE "Quotation" ADD COLUMN IF NOT EXISTS "convertedToInvoiceId" TEXT;
ALTER TABLE "Quotation" ADD COLUMN IF NOT EXISTS "createdById" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Quotation" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Quotation" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- QuotationItem
ALTER TABLE "QuotationItem" ADD COLUMN IF NOT EXISTS "quotationId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "QuotationItem" ADD COLUMN IF NOT EXISTS "productId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "QuotationItem" ADD COLUMN IF NOT EXISTS "productName" TEXT NOT NULL DEFAULT '';
ALTER TABLE "QuotationItem" ADD COLUMN IF NOT EXISTS "productCode" TEXT NOT NULL DEFAULT '';
ALTER TABLE "QuotationItem" ADD COLUMN IF NOT EXISTS "quantity" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "QuotationItem" ADD COLUMN IF NOT EXISTS "unitPriceUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "QuotationItem" ADD COLUMN IF NOT EXISTS "unitPriceBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "QuotationItem" ADD COLUMN IF NOT EXISTS "ivaType" "IvaType" NOT NULL DEFAULT 'GENERAL';
ALTER TABLE "QuotationItem" ADD COLUMN IF NOT EXISTS "ivaAmount" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "QuotationItem" ADD COLUMN IF NOT EXISTS "ivaAmountBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "QuotationItem" ADD COLUMN IF NOT EXISTS "totalUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "QuotationItem" ADD COLUMN IF NOT EXISTS "totalBs" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- CreditDebitNote
DO $$ BEGIN CREATE TYPE "SalesReturnReason" AS ENUM ('ASESORIA', 'CLIENTE', 'FALTANTE_ALMACEN', 'PRODUCTO_DEFECTUOSO'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "motivo" "SalesReturnReason";
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "number" TEXT NOT NULL DEFAULT '';
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "type" "NoteType" NOT NULL DEFAULT 'NCV';
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "origin" "NoteOrigin" NOT NULL DEFAULT 'MANUAL';
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "status" "NoteStatus" NOT NULL DEFAULT 'DRAFT';
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "invoiceId" TEXT;
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "cashRegisterId" TEXT;
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "fiscalNumber" TEXT;
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "machineSerial" TEXT;
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "fiscalPrinted" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "purchaseOrderId" TEXT;
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "subtotalUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "ivaUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "igtfUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "igtfBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "totalUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "subtotalBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "ivaBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "totalBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "exchangeRate" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "manualAmountUsd" DOUBLE PRECISION;
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "manualPct" DOUBLE PRECISION;
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "paidAmountUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "appliedAt" TIMESTAMP(3);
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "documentDate" TIMESTAMP(3);
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "supplierDocNumber" TEXT;
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "createdById" TEXT NOT NULL DEFAULT '';

-- Serie: contadores de correlativo independientes por tipo de documento
ALTER TABLE "Serie" ADD COLUMN IF NOT EXISTS "lastInvoiceNumber" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Serie" ADD COLUMN IF NOT EXISTS "lastCreditNoteNumber" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Serie" ADD COLUMN IF NOT EXISTS "lastDebitNoteNumber" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Serie" ADD COLUMN IF NOT EXISTS "lastReceivableNumber" INTEGER NOT NULL DEFAULT 0;
UPDATE "Serie" SET "lastInvoiceNumber" = "lastNumber" WHERE "lastInvoiceNumber" = 0 AND "lastNumber" > 0;

-- Serie alfanumerica de la factura del proveedor (libro de compras + CxP)
ALTER TABLE "PurchaseBookEntry" ADD COLUMN IF NOT EXISTS "supplierSerie" TEXT;
ALTER TABLE "Payable" ADD COLUMN IF NOT EXISTS "serieProveedor" TEXT;
ALTER TABLE "PurchaseBookEntry" ADD COLUMN IF NOT EXISTS "creditDebitNoteId" TEXT;
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- CreditDebitNoteItem
ALTER TABLE "CreditDebitNoteItem" ADD COLUMN IF NOT EXISTS "noteId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "CreditDebitNoteItem" ADD COLUMN IF NOT EXISTS "productId" TEXT;
ALTER TABLE "CreditDebitNoteItem" ADD COLUMN IF NOT EXISTS "productName" TEXT NOT NULL DEFAULT '';
ALTER TABLE "CreditDebitNoteItem" ADD COLUMN IF NOT EXISTS "productCode" TEXT NOT NULL DEFAULT '';
ALTER TABLE "CreditDebitNoteItem" ADD COLUMN IF NOT EXISTS "quantity" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "CreditDebitNoteItem" ADD COLUMN IF NOT EXISTS "unitPriceUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "CreditDebitNoteItem" ADD COLUMN IF NOT EXISTS "unitPriceBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "CreditDebitNoteItem" ADD COLUMN IF NOT EXISTS "ivaType" "IvaType" NOT NULL DEFAULT 'GENERAL';
ALTER TABLE "CreditDebitNoteItem" ADD COLUMN IF NOT EXISTS "ivaAmount" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "CreditDebitNoteItem" ADD COLUMN IF NOT EXISTS "ivaAmountBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "CreditDebitNoteItem" ADD COLUMN IF NOT EXISTS "totalUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "CreditDebitNoteItem" ADD COLUMN IF NOT EXISTS "totalBs" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- PaymentSchedule
ALTER TABLE "PaymentSchedule" ADD COLUMN IF NOT EXISTS "number" TEXT NOT NULL DEFAULT '';
ALTER TABLE "PaymentSchedule" ADD COLUMN IF NOT EXISTS "title" TEXT NOT NULL DEFAULT '';
ALTER TABLE "PaymentSchedule" ADD COLUMN IF NOT EXISTS "status" "PaymentScheduleStatus" NOT NULL DEFAULT 'DRAFT';
ALTER TABLE "PaymentSchedule" ADD COLUMN IF NOT EXISTS "budgetUsd" DOUBLE PRECISION;
ALTER TABLE "PaymentSchedule" ADD COLUMN IF NOT EXISTS "budgetBs" DOUBLE PRECISION;
ALTER TABLE "PaymentSchedule" ADD COLUMN IF NOT EXISTS "budgetCurrency" TEXT;
ALTER TABLE "PaymentSchedule" ADD COLUMN IF NOT EXISTS "totalUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "PaymentSchedule" ADD COLUMN IF NOT EXISTS "totalBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "PaymentSchedule" ADD COLUMN IF NOT EXISTS "exchangeRate" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "PaymentSchedule" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "PaymentSchedule" ADD COLUMN IF NOT EXISTS "createdById" TEXT NOT NULL DEFAULT '';
ALTER TABLE "PaymentSchedule" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "PaymentSchedule" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- PaymentScheduleItem
ALTER TABLE "PaymentScheduleItem" ADD COLUMN IF NOT EXISTS "scheduleId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "PaymentScheduleItem" ADD COLUMN IF NOT EXISTS "payableId" TEXT;
ALTER TABLE "PaymentScheduleItem" ADD COLUMN IF NOT EXISTS "creditDebitNoteId" TEXT;
ALTER TABLE "PaymentScheduleItem" ADD COLUMN IF NOT EXISTS "supplierName" TEXT NOT NULL DEFAULT '';
ALTER TABLE "PaymentScheduleItem" ADD COLUMN IF NOT EXISTS "description" TEXT NOT NULL DEFAULT '';
ALTER TABLE "PaymentScheduleItem" ADD COLUMN IF NOT EXISTS "totalAmountUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "PaymentScheduleItem" ADD COLUMN IF NOT EXISTS "totalAmountBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "PaymentScheduleItem" ADD COLUMN IF NOT EXISTS "plannedAmountUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "PaymentScheduleItem" ADD COLUMN IF NOT EXISTS "plannedAmountBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "PaymentScheduleItem" ADD COLUMN IF NOT EXISTS "isPaid" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "PaymentScheduleItem" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- ExpenseCategory
ALTER TABLE "ExpenseCategory" ADD COLUMN IF NOT EXISTS "name" TEXT NOT NULL DEFAULT '';
ALTER TABLE "ExpenseCategory" ADD COLUMN IF NOT EXISTS "description" TEXT;
ALTER TABLE "ExpenseCategory" ADD COLUMN IF NOT EXISTS "isActive" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "ExpenseCategory" ADD COLUMN IF NOT EXISTS "isDefault" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ExpenseCategory" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "ExpenseCategory" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Expense
ALTER TABLE "Expense" ADD COLUMN IF NOT EXISTS "categoryId" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Expense" ADD COLUMN IF NOT EXISTS "description" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Expense" ADD COLUMN IF NOT EXISTS "reference" TEXT;
ALTER TABLE "Expense" ADD COLUMN IF NOT EXISTS "amountUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Expense" ADD COLUMN IF NOT EXISTS "amountBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Expense" ADD COLUMN IF NOT EXISTS "exchangeRate" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Expense" ADD COLUMN IF NOT EXISTS "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Expense" ADD COLUMN IF NOT EXISTS "notes" TEXT;
ALTER TABLE "Expense" ADD COLUMN IF NOT EXISTS "createdById" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Expense" ADD COLUMN IF NOT EXISTS "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Expense" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
-- Gastos a credito (proveedor + CxP)
ALTER TABLE "Expense" ADD COLUMN IF NOT EXISTS "isCredit" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Expense" ADD COLUMN IF NOT EXISTS "creditDays" INTEGER;
ALTER TABLE "Expense" ADD COLUMN IF NOT EXISTS "supplierId" TEXT;
ALTER TABLE "Payable" ADD COLUMN IF NOT EXISTS "expenseId" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "Payable_expenseId_key" ON "Payable"("expenseId");
DO $$ BEGIN
  ALTER TABLE "Expense" ADD CONSTRAINT "Expense_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "Payable" ADD CONSTRAINT "Payable_expenseId_fkey" FOREIGN KEY ("expenseId") REFERENCES "Expense"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- =============================================================================
-- SECTION 5: CREATE UNIQUE INDEXES IF NOT EXISTS
-- =============================================================================

-- ExchangeRate unique on date
CREATE UNIQUE INDEX IF NOT EXISTS "ExchangeRate_date_key" ON "ExchangeRate"("date");

-- User unique on email
CREATE UNIQUE INDEX IF NOT EXISTS "User_email_key" ON "User"("email");

-- UserPermission composite unique
CREATE UNIQUE INDEX IF NOT EXISTS "UserPermission_userId_permissionKey_key" ON "UserPermission"("userId", "permissionKey");

-- RolePermission unique on role
CREATE UNIQUE INDEX IF NOT EXISTS "RolePermission_role_key" ON "RolePermission"("role");

-- DynamicKeyPermission composite unique
CREATE UNIQUE INDEX IF NOT EXISTS "DynamicKeyPermission_dynamicKeyId_permission_key" ON "DynamicKeyPermission"("dynamicKeyId", "permission");

-- Seller unique on code
CREATE UNIQUE INDEX IF NOT EXISTS "Seller_code_key" ON "Seller"("code");

-- Seller unique on userId
CREATE UNIQUE INDEX IF NOT EXISTS "Seller_userId_key" ON "Seller"("userId");

-- Category unique on code
CREATE UNIQUE INDEX IF NOT EXISTS "Category_code_key" ON "Category"("code");

-- Product unique on code
CREATE UNIQUE INDEX IF NOT EXISTS "Product_code_key" ON "Product"("code");

-- Product unique on barcode
CREATE UNIQUE INDEX IF NOT EXISTS "Product_barcode_key" ON "Product"("barcode");

-- Stock composite unique
CREATE UNIQUE INDEX IF NOT EXISTS "Stock_productId_warehouseId_key" ON "Stock"("productId", "warehouseId");

-- PurchaseOrder unique on number
CREATE UNIQUE INDEX IF NOT EXISTS "PurchaseOrder_number_key" ON "PurchaseOrder"("number");

-- PaymentMethod unique on name
CREATE UNIQUE INDEX IF NOT EXISTS "PaymentMethod_name_key" ON "PaymentMethod"("name");

-- CashRegister unique on code
CREATE UNIQUE INDEX IF NOT EXISTS "CashRegister_code_key" ON "CashRegister"("code");

-- Invoice unique on number
CREATE UNIQUE INDEX IF NOT EXISTS "Invoice_number_key" ON "Invoice"("number");

-- Receipt unique on number
CREATE UNIQUE INDEX IF NOT EXISTS "Receipt_number_key" ON "Receipt"("number");

-- Quotation unique on number
CREATE UNIQUE INDEX IF NOT EXISTS "Quotation_number_key" ON "Quotation"("number");

-- CreditDebitNote unique on number
CREATE UNIQUE INDEX IF NOT EXISTS "CreditDebitNote_number_key" ON "CreditDebitNote"("number");

-- PaymentSchedule unique on number
CREATE UNIQUE INDEX IF NOT EXISTS "PaymentSchedule_number_key" ON "PaymentSchedule"("number");

-- ExpenseCategory unique on name
CREATE UNIQUE INDEX IF NOT EXISTS "ExpenseCategory_name_key" ON "ExpenseCategory"("name");

-- =============================================================================
-- IvaRetention (2026-05-23)
-- =============================================================================

-- Enum value
ALTER TYPE "ReceiptItemType" ADD VALUE IF NOT EXISTS 'IVA_RETENTION';

-- CompanyConfig: retentionNextNumber
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "retentionNextNumber" INTEGER NOT NULL DEFAULT 1;

-- IvaRetention table
CREATE TABLE IF NOT EXISTS "IvaRetention" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "purchaseOrderId" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "ivaBaseUsd" DOUBLE PRECISION NOT NULL,
    "ivaBaseBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "retentionPct" DOUBLE PRECISION NOT NULL,
    "retentionUsd" DOUBLE PRECISION NOT NULL,
    "retentionBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "exchangeRate" DOUBLE PRECISION NOT NULL,
    "appliedAt" TIMESTAMP(3),
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "IvaRetention_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "IvaRetention_number_key" ON "IvaRetention"("number");

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'IvaRetention_purchaseOrderId_fkey') THEN
    ALTER TABLE "IvaRetention" ADD CONSTRAINT "IvaRetention_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "PurchaseOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'IvaRetention_supplierId_fkey') THEN
    ALTER TABLE "IvaRetention" ADD CONSTRAINT "IvaRetention_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- ReceiptItem: ivaRetentionId
ALTER TABLE "ReceiptItem" ADD COLUMN IF NOT EXISTS "ivaRetentionId" TEXT;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'ReceiptItem_ivaRetentionId_fkey') THEN
    ALTER TABLE "ReceiptItem" ADD CONSTRAINT "ReceiptItem_ivaRetentionId_fkey" FOREIGN KEY ("ivaRetentionId") REFERENCES "IvaRetention"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- Receivable: make invoiceId nullable, add documentNumber and description
ALTER TABLE "Receivable" ALTER COLUMN "invoiceId" DROP NOT NULL;
DO $$ BEGIN ALTER TABLE "Receivable" ADD COLUMN "documentNumber" TEXT; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Receivable" ADD COLUMN "description" TEXT; EXCEPTION WHEN duplicate_column THEN NULL; END $$;

-- Payable: add documentNumber and description
DO $$ BEGIN ALTER TABLE "Payable" ADD COLUMN "documentNumber" TEXT; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Payable" ADD COLUMN "description" TEXT; EXCEPTION WHEN duplicate_column THEN NULL; END $$;

-- CustomerAdvance table
CREATE TABLE IF NOT EXISTS "CustomerAdvance" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "amountUsd" DOUBLE PRECISION NOT NULL,
    "amountBs" DOUBLE PRECISION NOT NULL,
    "exchangeRate" DOUBLE PRECISION NOT NULL,
    "paidAmountUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "paidAmountBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" "CustomerAdvanceStatus" NOT NULL DEFAULT 'AVAILABLE',
    "reference" TEXT,
    "notes" TEXT,
    "methodId" TEXT NOT NULL,
    "cashSessionId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CustomerAdvance_pkey" PRIMARY KEY ("id")
);
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CustomerAdvance_customerId_fkey') THEN
    ALTER TABLE "CustomerAdvance" ADD CONSTRAINT "CustomerAdvance_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CustomerAdvance_methodId_fkey') THEN
    ALTER TABLE "CustomerAdvance" ADD CONSTRAINT "CustomerAdvance_methodId_fkey" FOREIGN KEY ("methodId") REFERENCES "PaymentMethod"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'CustomerAdvance_createdById_fkey') THEN
    ALTER TABLE "CustomerAdvance" ADD CONSTRAINT "CustomerAdvance_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- SupplierAdvance table
CREATE TABLE IF NOT EXISTS "SupplierAdvance" (
    "id" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "amountUsd" DOUBLE PRECISION NOT NULL,
    "amountBs" DOUBLE PRECISION NOT NULL,
    "exchangeRate" DOUBLE PRECISION NOT NULL,
    "paidAmountUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "paidAmountBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "status" "SupplierAdvanceStatus" NOT NULL DEFAULT 'AVAILABLE',
    "reference" TEXT,
    "notes" TEXT,
    "methodId" TEXT NOT NULL,
    "cashSessionId" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SupplierAdvance_pkey" PRIMARY KEY ("id")
);
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SupplierAdvance_supplierId_fkey') THEN
    ALTER TABLE "SupplierAdvance" ADD CONSTRAINT "SupplierAdvance_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SupplierAdvance_methodId_fkey') THEN
    ALTER TABLE "SupplierAdvance" ADD CONSTRAINT "SupplierAdvance_methodId_fkey" FOREIGN KEY ("methodId") REFERENCES "PaymentMethod"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SupplierAdvance_createdById_fkey') THEN
    ALTER TABLE "SupplierAdvance" ADD CONSTRAINT "SupplierAdvance_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;

-- =============================================================================
-- SECTION: Fiscal fields for Receivable & Payable (2026-06-02)
-- =============================================================================

-- Receivable fiscal fields
DO $$ BEGIN ALTER TABLE "Receivable" ADD COLUMN "number" TEXT; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Receivable" ADD COLUMN "isFiscal" BOOLEAN NOT NULL DEFAULT false; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Receivable" ADD COLUMN "controlFiscal" TEXT; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Receivable" ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'USD'; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Receivable" ADD COLUMN "originalDate" TIMESTAMP(3); EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Receivable" ADD COLUMN "receptionDate" TIMESTAMP(3); EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Receivable" ADD COLUMN "paymentTerms" TEXT; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Receivable" ADD COLUMN "exemptBaseUsd" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Receivable" ADD COLUMN "exemptBaseBs" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Receivable" ADD COLUMN "taxableBase8Usd" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Receivable" ADD COLUMN "taxableBase8Bs" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Receivable" ADD COLUMN "taxableBase16Usd" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Receivable" ADD COLUMN "taxableBase16Bs" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Receivable" ADD COLUMN "taxableBase31Usd" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Receivable" ADD COLUMN "taxableBase31Bs" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Receivable" ADD COLUMN "iva8Usd" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Receivable" ADD COLUMN "iva8Bs" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Receivable" ADD COLUMN "iva16Usd" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Receivable" ADD COLUMN "iva16Bs" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Receivable" ADD COLUMN "iva31Usd" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Receivable" ADD COLUMN "iva31Bs" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Receivable" ADD COLUMN "totalIvaUsd" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Receivable" ADD COLUMN "totalIvaBs" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Receivable" ADD COLUMN "igtfPct" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Receivable" ADD COLUMN "igtfUsd" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Receivable" ADD COLUMN "igtfBs" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Receivable" ADD COLUMN "createdById" TEXT; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
CREATE UNIQUE INDEX IF NOT EXISTS "Receivable_number_key" ON "Receivable"("number");
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Receivable_createdById_fkey') THEN
    ALTER TABLE "Receivable" ADD CONSTRAINT "Receivable_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- Payable fiscal fields
DO $$ BEGIN ALTER TABLE "Payable" ADD COLUMN "number" TEXT; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Payable" ADD COLUMN "isFiscal" BOOLEAN NOT NULL DEFAULT false; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Payable" ADD COLUMN "controlFiscal" TEXT; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Payable" ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'USD'; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Payable" ADD COLUMN "originalDate" TIMESTAMP(3); EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Payable" ADD COLUMN "receptionDate" TIMESTAMP(3); EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Payable" ADD COLUMN "paymentTerms" TEXT; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Payable" ADD COLUMN "exemptBaseUsd" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Payable" ADD COLUMN "exemptBaseBs" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Payable" ADD COLUMN "taxableBase8Usd" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Payable" ADD COLUMN "taxableBase8Bs" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Payable" ADD COLUMN "taxableBase16Usd" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Payable" ADD COLUMN "taxableBase16Bs" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Payable" ADD COLUMN "taxableBase31Usd" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Payable" ADD COLUMN "taxableBase31Bs" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Payable" ADD COLUMN "iva8Usd" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Payable" ADD COLUMN "iva8Bs" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Payable" ADD COLUMN "iva16Usd" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Payable" ADD COLUMN "iva16Bs" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Payable" ADD COLUMN "iva31Usd" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Payable" ADD COLUMN "iva31Bs" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Payable" ADD COLUMN "totalIvaUsd" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Payable" ADD COLUMN "totalIvaBs" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Payable" ADD COLUMN "igtfPct" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Payable" ADD COLUMN "igtfUsd" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Payable" ADD COLUMN "igtfBs" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Payable" ADD COLUMN "createdById" TEXT; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
CREATE UNIQUE INDEX IF NOT EXISTS "Payable_number_key" ON "Payable"("number");
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Payable_createdById_fkey') THEN
    ALTER TABLE "Payable" ADD CONSTRAINT "Payable_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- SalesBookEntry.receivableId FK
DO $$ BEGIN ALTER TABLE "SalesBookEntry" ADD COLUMN "receivableId" TEXT; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SalesBookEntry_receivableId_fkey') THEN
    ALTER TABLE "SalesBookEntry" ADD CONSTRAINT "SalesBookEntry_receivableId_fkey" FOREIGN KEY ("receivableId") REFERENCES "Receivable"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- PurchaseBookEntry.payableId FK
DO $$ BEGIN ALTER TABLE "PurchaseBookEntry" ADD COLUMN "payableId" TEXT; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'PurchaseBookEntry_payableId_fkey') THEN
    ALTER TABLE "PurchaseBookEntry" ADD CONSTRAINT "PurchaseBookEntry_payableId_fkey" FOREIGN KEY ("payableId") REFERENCES "Payable"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- Correlative counters in CompanyConfig
DO $$ BEGIN ALTER TABLE "CompanyConfig" ADD COLUMN "receivableNextNumber" INTEGER NOT NULL DEFAULT 1; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "CompanyConfig" ADD COLUMN "payableNextNumber" INTEGER NOT NULL DEFAULT 1; EXCEPTION WHEN duplicate_column THEN NULL; END $$;

-- =============================================================================
-- SECTION: Serie-based fiscal for CxC/CxP (Session 31)
-- =============================================================================

-- Add serieId to Receivable
DO $$ BEGIN ALTER TABLE "Receivable" ADD COLUMN "serieId" TEXT; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Receivable_serieId_fkey') THEN
    ALTER TABLE "Receivable" ADD CONSTRAINT "Receivable_serieId_fkey" FOREIGN KEY ("serieId") REFERENCES "Serie"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- Add serieId to Payable
DO $$ BEGIN ALTER TABLE "Payable" ADD COLUMN "serieId" TEXT; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Payable_serieId_fkey') THEN
    ALTER TABLE "Payable" ADD CONSTRAINT "Payable_serieId_fkey" FOREIGN KEY ("serieId") REFERENCES "Serie"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- Add payableId to RetentionVoucherLine
DO $$ BEGIN ALTER TABLE "RetentionVoucherLine" ADD COLUMN "payableId" TEXT; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'RetentionVoucherLine_payableId_fkey') THEN
    ALTER TABLE "RetentionVoucherLine" ADD CONSTRAINT "RetentionVoucherLine_payableId_fkey" FOREIGN KEY ("payableId") REFERENCES "Payable"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- Make purchaseOrderId nullable in RetentionVoucherLine
ALTER TABLE "RetentionVoucherLine" ALTER COLUMN "purchaseOrderId" DROP NOT NULL;

-- Drop obsolete columns
ALTER TABLE "Receivable" DROP COLUMN IF EXISTS "isFiscal";
ALTER TABLE "Receivable" DROP COLUMN IF EXISTS "controlFiscal";
ALTER TABLE "Payable" DROP COLUMN IF EXISTS "isFiscal";

-- =============================================================================
-- SECTION: ISLR RETENTION MODULE
-- =============================================================================

-- SupplierType on Supplier
DO $$ BEGIN ALTER TABLE "Supplier" ADD COLUMN "supplierType" "SupplierType"; EXCEPTION WHEN duplicate_column THEN NULL; END $$;

-- CompanyConfig ISLR fields
DO $$ BEGIN ALTER TABLE "CompanyConfig" ADD COLUMN "islrRetentionNextNumber" INTEGER NOT NULL DEFAULT 1; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "CompanyConfig" ADD COLUMN "unidadTributaria" DOUBLE PRECISION NOT NULL DEFAULT 43; EXCEPTION WHEN duplicate_column THEN NULL; END $$;

-- IslrRetentionType table
CREATE TABLE IF NOT EXISTS "IslrRetentionType" (
    "id" TEXT NOT NULL,
    "codigo" INTEGER NOT NULL,
    "descripcion" TEXT NOT NULL,
    "baseImponiblePct" DOUBLE PRECISION NOT NULL DEFAULT 100,
    "retentionPct" DOUBLE PRECISION NOT NULL,
    "sustraendoUt" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "forPersonaJuridica" BOOLEAN NOT NULL DEFAULT false,
    "forPersonaResidente" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "IslrRetentionType_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "IslrRetentionType_codigo_key" ON "IslrRetentionType"("codigo");

-- IslrRetentionVoucher table
CREATE TABLE IF NOT EXISTS "IslrRetentionVoucher" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "supplierId" TEXT NOT NULL,
    "serieId" TEXT,
    "status" "RetentionStatus" NOT NULL DEFAULT 'PENDING',
    "issueDate" TIMESTAMP(3),
    "retentionAmountUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "retentionAmountBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "exchangeRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "unidadTributaria" DOUBLE PRECISION NOT NULL DEFAULT 43,
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "IslrRetentionVoucher_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "IslrRetentionVoucher_number_key" ON "IslrRetentionVoucher"("number");

-- IslrRetentionVoucherLine table
CREATE TABLE IF NOT EXISTS "IslrRetentionVoucherLine" (
    "id" TEXT NOT NULL,
    "islrRetentionVoucherId" TEXT NOT NULL,
    "purchaseOrderId" TEXT,
    "islrRetentionTypeId" TEXT NOT NULL,
    "supplierInvoiceNumber" TEXT,
    "supplierControlNumber" TEXT,
    "invoiceDate" TIMESTAMP(3),
    "invoiceTotalUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "invoiceTotalBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "taxableBaseUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "taxableBaseBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "baseImponiblePct" DOUBLE PRECISION NOT NULL DEFAULT 100,
    "retentionPct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "sustraendoUt" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "sustraendoBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "retentionAmountUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "retentionAmountBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "exchangeRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "isManual" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "IslrRetentionVoucherLine_pkey" PRIMARY KEY ("id")
);

-- ISLR fields on PurchaseBookEntry
DO $$ BEGIN ALTER TABLE "PurchaseBookEntry" ADD COLUMN "isIslrRetentionLine" BOOLEAN NOT NULL DEFAULT false; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "PurchaseBookEntry" ADD COLUMN "islrRetentionAmountBs" DOUBLE PRECISION NOT NULL DEFAULT 0; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "PurchaseBookEntry" ADD COLUMN "islrRetentionVoucherId" TEXT; EXCEPTION WHEN duplicate_column THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "PurchaseBookEntry" ADD COLUMN "islrRetentionVoucherNumber" TEXT; EXCEPTION WHEN duplicate_column THEN NULL; END $$;

-- Foreign keys for ISLR tables
DO $$ BEGIN ALTER TABLE "IslrRetentionVoucher" ADD CONSTRAINT "IslrRetentionVoucher_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "IslrRetentionVoucher" ADD CONSTRAINT "IslrRetentionVoucher_serieId_fkey" FOREIGN KEY ("serieId") REFERENCES "Serie"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "IslrRetentionVoucher" ADD CONSTRAINT "IslrRetentionVoucher_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "IslrRetentionVoucherLine" ADD CONSTRAINT "IslrRetentionVoucherLine_islrRetentionVoucherId_fkey" FOREIGN KEY ("islrRetentionVoucherId") REFERENCES "IslrRetentionVoucher"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "IslrRetentionVoucherLine" ADD CONSTRAINT "IslrRetentionVoucherLine_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES "PurchaseOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "IslrRetentionVoucherLine" ADD CONSTRAINT "IslrRetentionVoucherLine_islrRetentionTypeId_fkey" FOREIGN KEY ("islrRetentionTypeId") REFERENCES "IslrRetentionType"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "PurchaseBookEntry" ADD CONSTRAINT "PurchaseBookEntry_islrRetentionVoucherId_fkey" FOREIGN KEY ("islrRetentionVoucherId") REFERENCES "IslrRetentionVoucher"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Supplier.islrConceptId (default ISLR concept)
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'Supplier' AND column_name = 'islrConceptId') THEN ALTER TABLE "Supplier" ADD COLUMN "islrConceptId" TEXT; END IF; END $$;
DO $$ BEGIN ALTER TABLE "Supplier" ADD CONSTRAINT "Supplier_islrConceptId_fkey" FOREIGN KEY ("islrConceptId") REFERENCES "IslrRetentionType"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- =============================================================================
-- DONE
-- =============================================================================

-- =============================================================================
-- CUSTOMER IVA RETENTIONS (retenciones de IVA sufridas - ventas)
-- =============================================================================

ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "isSpecialTaxpayer" BOOLEAN NOT NULL DEFAULT false;

ALTER TYPE "ReceiptItemType" ADD VALUE IF NOT EXISTS 'SALES_IVA_RETENTION';

CREATE TABLE IF NOT EXISTS "CustomerIvaRetention" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "invoiceId" TEXT,
    "receivableId" TEXT,
    "customerId" TEXT NOT NULL,
    "taxableBaseUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "taxableBaseBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ivaAmountUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "ivaAmountBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "retentionPct" DOUBLE PRECISION NOT NULL DEFAULT 75,
    "retentionUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "retentionBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "exchangeRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "voucherNumber" TEXT,
    "voucherDate" TIMESTAMP(3),
    "voucherReceivedAt" TIMESTAMP(3),
    "appliedAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "notes" TEXT,
    "salesBookEntryId" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "CustomerIvaRetention_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "CustomerIvaRetention_number_key" ON "CustomerIvaRetention"("number");
CREATE UNIQUE INDEX IF NOT EXISTS "CustomerIvaRetention_salesBookEntryId_key" ON "CustomerIvaRetention"("salesBookEntryId");

-- Origen desde una CxC (Receivable): invoiceId opcional + columna receivableId
ALTER TABLE "CustomerIvaRetention" ALTER COLUMN "invoiceId" DROP NOT NULL;
ALTER TABLE "CustomerIvaRetention" ADD COLUMN IF NOT EXISTS "receivableId" TEXT;
DO $$ BEGIN ALTER TABLE "CustomerIvaRetention" ADD CONSTRAINT "CustomerIvaRetention_receivableId_fkey" FOREIGN KEY ("receivableId") REFERENCES "Receivable"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE "ReceiptItem" ADD COLUMN IF NOT EXISTS "customerIvaRetentionId" TEXT;

DO $$ BEGIN ALTER TABLE "CustomerIvaRetention" ADD CONSTRAINT "CustomerIvaRetention_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "CustomerIvaRetention" ADD CONSTRAINT "CustomerIvaRetention_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "CustomerIvaRetention" ADD CONSTRAINT "CustomerIvaRetention_salesBookEntryId_fkey" FOREIGN KEY ("salesBookEntryId") REFERENCES "SalesBookEntry"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "CustomerIvaRetention" ADD CONSTRAINT "CustomerIvaRetention_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "ReceiptItem" ADD CONSTRAINT "ReceiptItem_customerIvaRetentionId_fkey" FOREIGN KEY ("customerIvaRetentionId") REFERENCES "CustomerIvaRetention"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- =============================================================================
-- BOOK DOCUMENT TYPES (tipo de documento y columnas de retencion en libros)
-- =============================================================================

ALTER TABLE "SalesBookEntry" ADD COLUMN IF NOT EXISTS "documentType" TEXT NOT NULL DEFAULT 'FACTURA';
ALTER TABLE "SalesBookEntry" ADD COLUMN IF NOT EXISTS "affectedDocNumber" TEXT;
ALTER TABLE "SalesBookEntry" ADD COLUMN IF NOT EXISTS "retentionAmountBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "SalesBookEntry" ADD COLUMN IF NOT EXISTS "retentionVoucherNumber" TEXT;
ALTER TABLE "PurchaseBookEntry" ADD COLUMN IF NOT EXISTS "documentType" TEXT NOT NULL DEFAULT 'FACTURA';
ALTER TABLE "PurchaseBookEntry" ADD COLUMN IF NOT EXISTS "affectedDocNumber" TEXT;
ALTER TABLE "PurchaseBookEntry" ADD COLUMN IF NOT EXISTS "documentDate" TIMESTAMP(3);

-- =============================================================================
-- CUSTOMER: empresa del grupo (sus facturas no comisionan)
-- =============================================================================

ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "isGroupCompany" BOOLEAN NOT NULL DEFAULT false;

-- =============================================================================
-- CONTROL DE COMANDAS (Session 58): estado PRINTING + campos de reimpresion
-- =============================================================================

ALTER TYPE "PrintStatus" ADD VALUE IF NOT EXISTS 'PRINTING';
ALTER TABLE "PrintJob" ADD COLUMN IF NOT EXISTS "isReprint" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "PrintJob" ADD COLUMN IF NOT EXISTS "reprintOfId" TEXT;
ALTER TABLE "PrintJob" ADD COLUMN IF NOT EXISTS "failureReason" TEXT;
ALTER TABLE "PrintJob" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3);
UPDATE "PrintJob" SET "updatedAt" = "createdAt" WHERE "updatedAt" IS NULL;

-- =============================================================================
-- ARQUEO DE CAJA POR MONEDA (Session 60): efectivo vs electronico + descuadre
-- =============================================================================

ALTER TABLE "PaymentMethod" ADD COLUMN IF NOT EXISTS "isCash" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "CashSession" ADD COLUMN IF NOT EXISTS "expectedUsd"   DOUBLE PRECISION;
ALTER TABLE "CashSession" ADD COLUMN IF NOT EXISTS "expectedBs"    DOUBLE PRECISION;
ALTER TABLE "CashSession" ADD COLUMN IF NOT EXISTS "differenceUsd" DOUBLE PRECISION;
ALTER TABLE "CashSession" ADD COLUMN IF NOT EXISTS "differenceBs"  DOUBLE PRECISION;
UPDATE "PaymentMethod" SET "isCash" = true
 WHERE id IN ('pm_cash_usd', 'pm_cash_bs') OR name IN ('Efectivo USD', 'Efectivo Bs');

-- =============================================================================
-- META MENSUAL DEL VENDEDOR (Session 69)
-- =============================================================================
ALTER TABLE "Seller" ADD COLUMN IF NOT EXISTS "monthlyGoalUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- =============================================================================
-- METODO DE PAGO "SALDO A FAVOR" (Session 80)
-- El sistema usa el id fijo 'pm_saldo_favor' al cruzar anticipos/notas de credito
-- (invoices.service.pay). Payment.methodId es FK a PaymentMethod, asi que la fila
-- DEBE existir o el cobro revienta con "Metodo de pago ... no encontrado".
-- BDs sembradas antes de que el seed lo incluyera no lo tienen -> esto lo auto-repara.
-- =============================================================================
INSERT INTO "PaymentMethod" (id, name, "isDivisa", "isCash", "createsReceivable", "isActive", "sortOrder", "createdAt", "updatedAt")
VALUES ('pm_saldo_favor', 'Saldo a Favor', false, false, false, true, 99, NOW(), NOW())
ON CONFLICT (id) DO NOTHING;

-- =============================================================================
-- INDICES PARA "DISPONIBLE" / FACTURAS EN ESPERA (Session 81)
-- Aceleran encontrar facturas PENDING y sus items sin escanear todo el historial.
-- =============================================================================
CREATE INDEX IF NOT EXISTS "Invoice_status_idx" ON "Invoice"("status");
CREATE INDEX IF NOT EXISTS "InvoiceItem_invoiceId_idx" ON "InvoiceItem"("invoiceId");

-- =============================================================================
-- INDICE GIN DE BUSQUEDA DE PRODUCTOS (Session 81 follow-up)
-- La migracion 20260510000000 lo crea, pero en prod se habia perdido (la columna y
-- el trigger estaban, el indice GIN no) -> la busqueda hacia seq scan. Esto lo
-- re-crea y evita que vuelva a faltar. Acelera Product.searchVector @@ tsquery.
-- =============================================================================
CREATE INDEX IF NOT EXISTS "Product_searchVector_idx" ON "Product" USING GIN ("searchVector");

-- Funcion/trigger de busqueda NORMALIZADA (separadores P/ . - -> espacio, unaccent, +otherCode).
-- Idempotente; mantiene la version buena aunque migre. NO hace backfill (eso va en la migracion
-- 20260710170000). Sin esto, "asiento poceta" no encuentra "ASIENTO P/POCETA".
CREATE EXTENSION IF NOT EXISTS unaccent;
CREATE OR REPLACE FUNCTION update_product_search_vector()
RETURNS TRIGGER AS $$
BEGIN
  NEW."searchVector" := to_tsvector('spanish',
    regexp_replace(
      unaccent(lower(
        COALESCE(NEW.name, '') || ' ' ||
        COALESCE(NEW.code, '') || ' ' ||
        COALESCE(NEW.barcode, '') || ' ' ||
        COALESCE(NEW."supplierRef", '') || ' ' ||
        COALESCE(NEW."otherCode", '')
      )),
      '[^a-z0-9 ]+', ' ', 'g'
    )
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS product_search_vector_trigger ON "Product";
CREATE TRIGGER product_search_vector_trigger
  BEFORE INSERT OR UPDATE ON "Product"
  FOR EACH ROW EXECUTE FUNCTION update_product_search_vector();

-- =============================================================================
-- MODO DE COSTO DEL AJUSTE DE INVENTARIO (Session 101)
-- Elige si el REPORTE del ajuste usa costo puro ('COST') o costo + brecha ('BREGA').
-- 'BREGA' por defecto.
-- =============================================================================
ALTER TABLE "InventoryAdjustment" ADD COLUMN IF NOT EXISTS "costMode" TEXT NOT NULL DEFAULT 'BREGA';

-- =============================================================================
-- COMANDAS DE DEVOLUCION (Session 104)
-- PrintJob puede colgar de una nota (creditDebitNoteId); invoiceId opcional.
-- CreditDebitNote registra cuando se procesaron sus comandas (bloquea borrado).
-- PrintArea puede marcarse como "por defecto" (fallback de ruteo).
-- =============================================================================
ALTER TABLE "PrintJob" ALTER COLUMN "invoiceId" DROP NOT NULL;
ALTER TABLE "PrintJob" ADD COLUMN IF NOT EXISTS "creditDebitNoteId" TEXT;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'PrintJob_creditDebitNoteId_fkey'
  ) THEN
    ALTER TABLE "PrintJob"
      ADD CONSTRAINT "PrintJob_creditDebitNoteId_fkey"
      FOREIGN KEY ("creditDebitNoteId") REFERENCES "CreditDebitNote"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "comandasProcessedAt" TIMESTAMP(3);
ALTER TABLE "CreditDebitNote" ADD COLUMN IF NOT EXISTS "comandasProcessedById" TEXT;
ALTER TABLE "PrintArea" ADD COLUMN IF NOT EXISTS "isDefault" BOOLEAN NOT NULL DEFAULT false;

-- =============================================================================
-- RETENCIONES SOBRE CUENTAS POR PAGAR (Session 106)
-- Comprobantes de retencion (IVA/ISLR) seleccionables en el recibo de pago.
-- NOTA: el UPDATE de "marcar aplicados los viejos" va SOLO en la migracion, NO aqui.
-- =============================================================================
ALTER TABLE "ReceiptItem" ADD COLUMN IF NOT EXISTS "retentionVoucherId" TEXT;
ALTER TABLE "ReceiptItem" ADD COLUMN IF NOT EXISTS "islrRetentionVoucherId" TEXT;
ALTER TABLE "IslrRetentionVoucherLine" ADD COLUMN IF NOT EXISTS "payableId" TEXT;
ALTER TABLE "RetentionVoucher" ADD COLUMN IF NOT EXISTS "appliedAt" TIMESTAMP(3);
ALTER TABLE "IslrRetentionVoucher" ADD COLUMN IF NOT EXISTS "appliedAt" TIMESTAMP(3);
ALTER TYPE "ReceiptItemType" ADD VALUE IF NOT EXISTS 'PURCHASE_IVA_RETENTION';
ALTER TYPE "ReceiptItemType" ADD VALUE IF NOT EXISTS 'PURCHASE_ISLR_RETENTION';
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_name = 'ReceiptItem_retentionVoucherId_fkey') THEN
    ALTER TABLE "ReceiptItem" ADD CONSTRAINT "ReceiptItem_retentionVoucherId_fkey"
      FOREIGN KEY ("retentionVoucherId") REFERENCES "RetentionVoucher"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_name = 'ReceiptItem_islrRetentionVoucherId_fkey') THEN
    ALTER TABLE "ReceiptItem" ADD CONSTRAINT "ReceiptItem_islrRetentionVoucherId_fkey"
      FOREIGN KEY ("islrRetentionVoucherId") REFERENCES "IslrRetentionVoucher"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.table_constraints WHERE constraint_name = 'IslrRetentionVoucherLine_payableId_fkey') THEN
    ALTER TABLE "IslrRetentionVoucherLine" ADD CONSTRAINT "IslrRetentionVoucherLine_payableId_fkey"
      FOREIGN KEY ("payableId") REFERENCES "Payable"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

-- =============================================================================
-- Credito pre-aprobado y blindado (2026-07-05)
-- =============================================================================
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "isEmployee" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "creditAuthorizedBy" TEXT;
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "creditReviewedAt" TIMESTAMP(3);
ALTER TYPE "PermissionKey" ADD VALUE IF NOT EXISTS 'MANAGE_CUSTOMER_CREDIT';
ALTER TYPE "DynamicKeyPerm" ADD VALUE IF NOT EXISTS 'OVERRIDE_CREDIT_BLOCK';

-- =============================================================================
-- Dias de credito por defecto del proveedor (2026-07-06)
-- =============================================================================
ALTER TABLE "Supplier" ADD COLUMN IF NOT EXISTS "creditDays" INTEGER NOT NULL DEFAULT 0;

-- =============================================================================
-- Correlativo visible para ajustes de inventario ADJ-0001 (2026-07-06)
-- =============================================================================
ALTER TABLE "InventoryAdjustment" ADD COLUMN IF NOT EXISTS "number" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "InventoryAdjustment_number_key" ON "InventoryAdjustment"("number");

-- =============================================================================
-- Fotos de productos (Fase 1)
-- =============================================================================
CREATE TABLE IF NOT EXISTS "ProductImage" (
  "id" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "thumbKey" TEXT NOT NULL,
  "mediumKey" TEXT NOT NULL,
  "isPrimary" BOOLEAN NOT NULL DEFAULT false,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "bytes" INTEGER,
  "width" INTEGER,
  "height" INTEGER,
  "createdById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProductImage_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "ProductImage_productId_idx" ON "ProductImage"("productId");
DO $$ BEGIN
  ALTER TABLE "ProductImage" ADD CONSTRAINT "ProductImage_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "primaryImageThumbUrl" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "primaryImageMediumUrl" TEXT;
-- Tienda online: flags de publicacion (Parte A)
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "showInStore" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "storeFeatured" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "isOnSale" BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS "Product_showInStore_idx" ON "Product" ("showInStore");

-- Tienda online: pedidos (Parte C)
DO $$ BEGIN
  CREATE TYPE "OnlineOrderStatus" AS ENUM ('POR_VERIFICAR','CONFIRMADO','FACTURADO','CANCELADO');
EXCEPTION WHEN duplicate_object THEN null; END $$;
CREATE TABLE IF NOT EXISTS "OnlineOrder" (
  "id" TEXT PRIMARY KEY,
  "number" TEXT NOT NULL UNIQUE,
  "customerName" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "cedula" TEXT,
  "deliveryMethod" TEXT NOT NULL DEFAULT 'PICKUP',
  "address" TEXT,
  "paymentRef" TEXT,
  "notes" TEXT,
  "email" TEXT,
  "totalUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "totalBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "exchangeRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "status" "OnlineOrderStatus" NOT NULL DEFAULT 'POR_VERIFICAR',
  "verifiedById" TEXT,
  "verifiedAt" TIMESTAMP(3),
  "invoiceId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS "OnlineOrderItem" (
  "id" TEXT PRIMARY KEY,
  "orderId" TEXT NOT NULL REFERENCES "OnlineOrder"("id") ON DELETE CASCADE,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "quantity" DOUBLE PRECISION NOT NULL,
  "priceUsd" DOUBLE PRECISION NOT NULL,
  "priceBs" DOUBLE PRECISION NOT NULL
);
CREATE INDEX IF NOT EXISTS "OnlineOrderItem_orderId_idx" ON "OnlineOrderItem" ("orderId");
ALTER TABLE "OnlineOrder" ADD COLUMN IF NOT EXISTS "paymentProofUrl" TEXT;

-- Busqueda rapida de clientes en el POS: indices trigram (ILIKE '%...%' con muchos miles de clientes).
-- Sin esto, buscar por cedula/RIF hace seq scan (~150ms con 48k); con trgm baja a <2ms.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX IF NOT EXISTS "idx_customer_name_trgm" ON "Customer" USING gin ("name" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "idx_customer_rif_trgm" ON "Customer" USING gin ("rif" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "idx_customer_phone_trgm" ON "Customer" USING gin ("phone" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "idx_customer_email_trgm" ON "Customer" USING gin ("email" gin_trgm_ops);

-- Costo editable por item del ajuste de inventario (reporte + CxC/CxP).
ALTER TABLE "InventoryAdjustmentItem" ADD COLUMN IF NOT EXISTS "unitCostUsd" DOUBLE PRECISION;

-- Metodo de pago nullable en pagos de CxC/CxP: un cruce a cero (factura <-> su nota) no tiene metodo.
ALTER TABLE "ReceivablePayment" ALTER COLUMN "methodId" DROP NOT NULL;
ALTER TABLE "PayablePayment" ALTER COLUMN "methodId" DROP NOT NULL;

-- Despachos / comandas por retirar (mercancia pagada, retiro posterior/parcial). No toca stock.
DO $$ BEGIN CREATE TYPE "DispatchStatus" AS ENUM ('PENDIENTE','PARCIAL','COMPLETADO','CANCELADO'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE TABLE IF NOT EXISTS "Dispatch" (
  "id" TEXT NOT NULL, "number" TEXT NOT NULL, "invoiceId" TEXT NOT NULL,
  "status" "DispatchStatus" NOT NULL DEFAULT 'PENDIENTE', "scheduledDate" TIMESTAMP(3),
  "contactName" TEXT, "contactPhone" TEXT, "notes" TEXT, "createdById" TEXT NOT NULL,
  "completedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "Dispatch_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX IF NOT EXISTS "Dispatch_number_key" ON "Dispatch"("number");
CREATE UNIQUE INDEX IF NOT EXISTS "Dispatch_invoiceId_key" ON "Dispatch"("invoiceId");
CREATE INDEX IF NOT EXISTS "Dispatch_status_idx" ON "Dispatch"("status");
CREATE TABLE IF NOT EXISTS "DispatchItem" (
  "id" TEXT NOT NULL, "dispatchId" TEXT NOT NULL, "productId" TEXT NOT NULL,
  "productName" TEXT NOT NULL, "productCode" TEXT, "printAreaId" TEXT, "printAreaName" TEXT,
  "quantityInvoiced" DOUBLE PRECISION NOT NULL, "quantityDelivered" DOUBLE PRECISION NOT NULL DEFAULT 0,
  CONSTRAINT "DispatchItem_pkey" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "DispatchItem_dispatchId_idx" ON "DispatchItem"("dispatchId");
CREATE INDEX IF NOT EXISTS "DispatchItem_printAreaId_idx" ON "DispatchItem"("printAreaId");
CREATE TABLE IF NOT EXISTS "DispatchDelivery" (
  "id" TEXT NOT NULL, "dispatchId" TEXT NOT NULL, "deliveredById" TEXT NOT NULL,
  "note" TEXT, "lines" JSONB NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DispatchDelivery_pkey" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "DispatchDelivery_dispatchId_idx" ON "DispatchDelivery"("dispatchId");
DO $$ BEGIN ALTER TABLE "Dispatch" ADD CONSTRAINT "Dispatch_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Dispatch" ADD CONSTRAINT "Dispatch_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "DispatchItem" ADD CONSTRAINT "DispatchItem_dispatchId_fkey" FOREIGN KEY ("dispatchId") REFERENCES "Dispatch"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "DispatchDelivery" ADD CONSTRAINT "DispatchDelivery_dispatchId_fkey" FOREIGN KEY ("dispatchId") REFERENCES "Dispatch"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "DispatchDelivery" ADD CONSTRAINT "DispatchDelivery_deliveredById_fkey" FOREIGN KEY ("deliveredById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- CashMovement.isCash: ¿afecta la gaveta física? (efectivo sí; electrónico no). Se deriva del método.
ALTER TABLE "CashMovement" ADD COLUMN IF NOT EXISTS "isCash" BOOLEAN NOT NULL DEFAULT true;

-- Caja de administración: showInPos=false NO aparece en el POS.
ALTER TABLE "CashRegister" ADD COLUMN IF NOT EXISTS "showInPos" BOOLEAN NOT NULL DEFAULT true;

-- Libro mayor de caja (tabla madre del arqueo) + flag de interruptor.
DO $$ BEGIN CREATE TYPE "CashDir" AS ENUM ('IN','OUT'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE TABLE IF NOT EXISTS "CashLedgerEntry" (
  "id" TEXT NOT NULL, "cashSessionId" TEXT NOT NULL, "direction" "CashDir" NOT NULL,
  "amountUsd" DOUBLE PRECISION NOT NULL DEFAULT 0, "amountBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "currency" TEXT NOT NULL, "exchangeRate" DOUBLE PRECISION NOT NULL DEFAULT 0, "methodId" TEXT,
  "isCash" BOOLEAN NOT NULL DEFAULT true, "sourceType" TEXT NOT NULL, "sourceId" TEXT, "reason" TEXT,
  "createdById" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CashLedgerEntry_pkey" PRIMARY KEY ("id"));
CREATE INDEX IF NOT EXISTS "CashLedgerEntry_cashSessionId_idx" ON "CashLedgerEntry"("cashSessionId");
CREATE INDEX IF NOT EXISTS "CashLedgerEntry_sourceType_sourceId_idx" ON "CashLedgerEntry"("sourceType","sourceId");
DO $$ BEGIN ALTER TABLE "CashLedgerEntry" ADD CONSTRAINT "CashLedgerEntry_cashSessionId_fkey" FOREIGN KEY ("cashSessionId") REFERENCES "CashSession"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "CashLedgerEntry" ADD CONSTRAINT "CashLedgerEntry_methodId_fkey" FOREIGN KEY ("methodId") REFERENCES "PaymentMethod"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "useCashLedger" BOOLEAN NOT NULL DEFAULT false;

-- NC como copia de la factura: guardar el descuento de la línea para el fiscal (p-) y el PDF.
ALTER TABLE "CreditDebitNoteItem" ADD COLUMN IF NOT EXISTS "discountPct" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- Método de pago previsto por el vendedor (Cashea/Crediagro): aviso al cajero al retomar la pre-factura.
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "intendedPaymentMethodId" TEXT;
DO $$ BEGIN ALTER TABLE "Invoice" ADD CONSTRAINT "Invoice_intendedPaymentMethodId_fkey" FOREIGN KEY ("intendedPaymentMethodId") REFERENCES "PaymentMethod"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Módulo de nómina básica (Fase 0). Tablas nuevas, aditivo — no afecta instalaciones existentes.
CREATE TABLE IF NOT EXISTS "Employee" (
  "id" TEXT NOT NULL, "code" TEXT, "customerId" TEXT NOT NULL, "department" TEXT NOT NULL,
  "cargo" TEXT, "bank" TEXT, "salaryBaseUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "frequency" TEXT NOT NULL DEFAULT 'WEEKLY', "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Employee_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX IF NOT EXISTS "Employee_customerId_key" ON "Employee"("customerId");
CREATE UNIQUE INDEX IF NOT EXISTS "Employee_code_key" ON "Employee"("code");
DO $$ BEGIN ALTER TABLE "Employee" ADD CONSTRAINT "Employee_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "PayrollParam" (
  "id" TEXT NOT NULL DEFAULT 'singleton', "ivssBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "faovBs" DOUBLE PRECISION NOT NULL DEFAULT 0, "incesBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "otDayFactor" DOUBLE PRECISION NOT NULL DEFAULT 1.5, "otNightFactor" DOUBLE PRECISION NOT NULL DEFAULT 1.3,
  "monthDays" INTEGER NOT NULL DEFAULT 30, "weeklyHours" INTEGER NOT NULL DEFAULT 40,
  "updatedAt" TIMESTAMP(3) NOT NULL, CONSTRAINT "PayrollParam_pkey" PRIMARY KEY ("id"));
ALTER TABLE "PayrollParam" ADD COLUMN IF NOT EXISTS "holidayFactor" DOUBLE PRECISION NOT NULL DEFAULT 1.5;
ALTER TABLE "PayrollParam" ADD COLUMN IF NOT EXISTS "calcVersion" INTEGER NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS "PayrollRun" (
  "id" TEXT NOT NULL, "number" TEXT, "type" TEXT NOT NULL, "periodFrom" TIMESTAMP(3) NOT NULL,
  "periodTo" TIMESTAMP(3) NOT NULL, "exchangeRate" DOUBLE PRECISION NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'DRAFT', "totalGrossBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "totalDeductionsBs" DOUBLE PRECISION NOT NULL DEFAULT 0, "totalNetBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "createdById" TEXT NOT NULL, "closedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PayrollRun_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX IF NOT EXISTS "PayrollRun_number_key" ON "PayrollRun"("number");
ALTER TABLE "PayrollRun" ADD COLUMN IF NOT EXISTS "rateDate" TIMESTAMP(3);
ALTER TABLE "PayrollRun" ADD COLUMN IF NOT EXISTS "calcVersion" INTEGER NOT NULL DEFAULT 1;

CREATE TABLE IF NOT EXISTS "PayrollRunLine" (
  "id" TEXT NOT NULL, "payrollRunId" TEXT NOT NULL, "employeeId" TEXT NOT NULL,
  "salaryBaseUsd" DOUBLE PRECISION NOT NULL, "daysWorked" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "daysRest" DOUBLE PRECISION NOT NULL DEFAULT 0, "overtimeDayHours" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "overtimeNightHours" DOUBLE PRECISION NOT NULL DEFAULT 0, "manualDeductionUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "creditDeductionBs" DOUBLE PRECISION NOT NULL DEFAULT 0, "salaryBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "overtimeBs" DOUBLE PRECISION NOT NULL DEFAULT 0, "grossBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "ivssBs" DOUBLE PRECISION NOT NULL DEFAULT 0, "faovBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "totalDeductionsBs" DOUBLE PRECISION NOT NULL DEFAULT 0, "netBs" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "netUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
  CONSTRAINT "PayrollRunLine_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX IF NOT EXISTS "PayrollRunLine_payrollRunId_employeeId_key" ON "PayrollRunLine"("payrollRunId","employeeId");
DO $$ BEGIN ALTER TABLE "PayrollRunLine" ADD CONSTRAINT "PayrollRunLine_payrollRunId_fkey" FOREIGN KEY ("payrollRunId") REFERENCES "PayrollRun"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "PayrollRunLine" ADD CONSTRAINT "PayrollRunLine_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
ALTER TABLE "PayrollRunLine" ADD COLUMN IF NOT EXISTS "bonusUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "PayrollRunLine" ADD COLUMN IF NOT EXISTS "bonusBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "PayrollRunLine" ADD COLUMN IF NOT EXISTS "receiptSentAt" TIMESTAMP(3);
ALTER TABLE "PayrollRunLine" ADD COLUMN IF NOT EXISTS "sundayHolidayDays" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "PayrollRunLine" ADD COLUMN IF NOT EXISTS "sundayHolidayBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "PayrollRunLine" ADD COLUMN IF NOT EXISTS "restBs" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- =============================================================================
-- SECTION: PAYROLL MASTERS (Department, Position) + Employee bonus/FK columns
-- Aditivo; el backfill/drop de columnas viejas lo hace la migración correspondiente.
-- =============================================================================
CREATE TABLE IF NOT EXISTS "Department" (
  "id" TEXT NOT NULL, "name" TEXT NOT NULL, "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Department_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX IF NOT EXISTS "Department_name_key" ON "Department"("name");
CREATE TABLE IF NOT EXISTS "Position" (
  "id" TEXT NOT NULL, "name" TEXT NOT NULL,
  "defaultSalaryUsd" DOUBLE PRECISION NOT NULL DEFAULT 0, "defaultBonusUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Position_pkey" PRIMARY KEY ("id"));
CREATE UNIQUE INDEX IF NOT EXISTS "Position_name_key" ON "Position"("name");
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "departmentId" TEXT;
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "positionId" TEXT;
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "bonusUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
DO $$ BEGIN ALTER TABLE "Employee" ADD CONSTRAINT "Employee_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "Employee" ADD CONSTRAINT "Employee_positionId_fkey" FOREIGN KEY ("positionId") REFERENCES "Position"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- =============================================================================
-- SECTION: nuevo rol RRHH (Recursos Humanos)
-- =============================================================================
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'RRHH';

-- =============================================================================
-- SECTION: nuevo rol SEGURIDAD (por defecto solo el modulo de incidencias)
-- =============================================================================
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'SEGURIDAD';

-- =============================================================================
-- SECTION: vendedor en cotizaciones (Quotation.sellerId)
-- =============================================================================
ALTER TABLE "Quotation" ADD COLUMN IF NOT EXISTS "sellerId" TEXT;
CREATE INDEX IF NOT EXISTS "Quotation_sellerId_idx" ON "Quotation"("sellerId");
DO $$ BEGIN ALTER TABLE "Quotation" ADD CONSTRAINT "Quotation_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "Seller"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- =============================================================================
-- SECTION: fecha del recibo (Receipt.documentDate)
-- =============================================================================
ALTER TABLE "Receipt" ADD COLUMN IF NOT EXISTS "documentDate" TIMESTAMP(3);
UPDATE "Receipt" SET "documentDate" = ((("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE 'America/Caracas')::date)::timestamp WHERE "documentDate" IS NULL;

-- =============================================================================
-- SECTION: traslados entre empresas socias (PartnerTransfer) - integracion
-- =============================================================================
CREATE TABLE IF NOT EXISTS "PartnerTransfer" (
  "id"              TEXT NOT NULL,
  "number"          TEXT NOT NULL,
  "kind"            TEXT NOT NULL,
  "direction"       TEXT NOT NULL,
  "status"          TEXT NOT NULL,
  "partnerName"     TEXT NOT NULL,
  "notes"           TEXT,
  "items"           JSONB NOT NULL,
  "fromWarehouseId" TEXT,
  "toWarehouseId"   TEXT,
  "notified"        BOOLEAN NOT NULL DEFAULT false,
  "createdById"     TEXT,
  "createdAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"       TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PartnerTransfer_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "PartnerTransfer_number_key" ON "PartnerTransfer"("number");

-- Flag opt-in: exigir direccion del cliente (aviso en POS). Ses. aceros/acerosmayor.
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "requireCustomerAddress" BOOLEAN NOT NULL DEFAULT false;

-- Clasificacion de categorias de gasto: FIXED (fijo) | EXTRAORDINARY (extraordinario). Ses. 2026-08-06.
ALTER TABLE "ExpenseCategory" ADD COLUMN IF NOT EXISTS "expenseType" TEXT NOT NULL DEFAULT 'EXTRAORDINARY';

-- Fecha del anticipo (documentDate) en anticipos de cliente y proveedor. Ses. 2026-08-06.
ALTER TABLE "CustomerAdvance" ADD COLUMN IF NOT EXISTS "documentDate" TIMESTAMP(3);
ALTER TABLE "SupplierAdvance" ADD COLUMN IF NOT EXISTS "documentDate" TIMESTAMP(3);
-- Modulo de INCIDENCIAS (seguridad). Aditivo e idempotente.

CREATE TABLE IF NOT EXISTS "IncidentType" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "IncidentType_pkey" PRIMARY KEY ("id")
);
-- (Session 179) El nombre del tipo ya NO es unico global: es unico por departamento
-- ("IncidentType_departmentId_name_key", migracion 20261104150000_incident_departments).

CREATE TABLE IF NOT EXISTS "Incident" (
  "id" TEXT NOT NULL,
  "number" TEXT NOT NULL,
  "typeId" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "involvedName" TEXT,
  "severity" TEXT NOT NULL DEFAULT 'MEDIUM',
  "occurredAt" TIMESTAMP(3) NOT NULL,
  "createdById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Incident_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Incident_number_key" ON "Incident"("number");
CREATE INDEX IF NOT EXISTS "Incident_typeId_idx" ON "Incident"("typeId");
CREATE INDEX IF NOT EXISTS "Incident_occurredAt_idx" ON "Incident"("occurredAt");
ALTER TABLE "Incident" ADD COLUMN IF NOT EXISTS "photoThumbKey" TEXT;
ALTER TABLE "Incident" ADD COLUMN IF NOT EXISTS "photoMediumKey" TEXT;

DO $$ BEGIN
  ALTER TABLE "Incident" ADD CONSTRAINT "Incident_typeId_fkey"
    FOREIGN KEY ("typeId") REFERENCES "IncidentType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "Incident" ADD CONSTRAINT "Incident_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Tipos de incidencia por defecto, en el departamento Seguridad (Session 179: cada tipo
-- pertenece a un departamento). Solo si existe el departamento creado por la migracion.
INSERT INTO "IncidentType" ("id","name","isActive","createdAt","updatedAt","departmentId")
SELECT v.id, v.name, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, d.id
FROM (VALUES
  ('inctype_empleado','Empleado'),
  ('inctype_robo','Robo/Hurto'),
  ('inctype_cliente','Cliente'),
  ('inctype_proveedor','Proveedor'),
  ('inctype_accidente','Accidente'),
  ('inctype_dano','Daño a propiedad'),
  ('inctype_otro','Otro')
) AS v(id, name)
JOIN "IncidentDepartment" d ON d.id = 'incdept_seguridad'
ON CONFLICT DO NOTHING;

-- Habilitar el modulo 'incidents' a los roles ADMIN y SUPERVISOR existentes (idempotente).
UPDATE "RolePermission" SET modules = array_append(modules,'incidents')
WHERE role IN ('ADMIN','SUPERVISOR') AND NOT ('incidents' = ANY(modules));


-- Vendedor opcional en el recibo (solo cobro). Ses. 2026-08-06.
ALTER TABLE "Receipt" ADD COLUMN IF NOT EXISTS "sellerId" TEXT;
CREATE INDEX IF NOT EXISTS "Receipt_sellerId_idx" ON "Receipt"("sellerId");
DO $$ BEGIN
  ALTER TABLE "Receipt" ADD CONSTRAINT "Receipt_sellerId_fkey"
    FOREIGN KEY ("sellerId") REFERENCES "Seller"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Opt-in despacho verificado por escaneo (/dispatch/scan). Ses. 2026-08-07.
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "useScanDispatch" BOOLEAN NOT NULL DEFAULT false;

-- Nota del que envía en traslados entre socios. Ses. 2026-08-07.
ALTER TABLE "PartnerTransfer" ADD COLUMN IF NOT EXISTS "sendNote" TEXT;

-- Metodo de pago en movimientos manuales de caja. Ses. 2026-08-07.
ALTER TABLE "CashMovement" ADD COLUMN IF NOT EXISTS "methodId" TEXT;
CREATE INDEX IF NOT EXISTS "CashMovement_methodId_idx" ON "CashMovement"("methodId");
DO $$ BEGIN
  ALTER TABLE "CashMovement" ADD CONSTRAINT "CashMovement_methodId_fkey"
    FOREIGN KEY ("methodId") REFERENCES "PaymentMethod"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Estado CANCELLED en CxC/CxP para la anulacion de ajustes de inventario. Ses. 2026-08-10.
ALTER TYPE "ReceivableStatus" ADD VALUE IF NOT EXISTS 'CANCELLED';
ALTER TYPE "PayableStatus" ADD VALUE IF NOT EXISTS 'CANCELLED';

-- Backfill idempotente: en el reporte/recibo, los items de CxC/CxP manuales sin factura ni
-- "N° de documento" mostraban el id corto ("CxC-xxxxxx") en vez del correlativo propio de la
-- CxC/CxP (el codigo de creacion se saltaba receivable.number/payable.number; ya corregido).
-- Se reescribe la descripcion guardada al numero real. Solo toca filas con el fallback, asi que
-- tras corregirlas no vuelve a afectar nada. Ses. 2026-08-13.
UPDATE "ReceiptItem" ri SET description = rec."number"
FROM "Receivable" rec
WHERE ri."receivableId" = rec.id AND ri."itemType" = 'RECEIVABLE'
  AND ri.description LIKE 'CxC-%' AND rec."number" IS NOT NULL;
UPDATE "ReceiptItem" ri SET description = pay."number"
FROM "Payable" pay
WHERE ri."payableId" = pay.id AND ri."itemType" = 'PAYABLE'
  AND ri.description LIKE 'CxP-%' AND pay."number" IS NOT NULL;

-- =============================================================================
-- Modulo de ALMACEN (Auditoria 5S + Reporte de daños). Ses. 2026-08-22.
-- Aislado, permiso 'almacen', opt-in useAlmacenOps. Aditivo e idempotente.
-- =============================================================================
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "useAlmacenOps" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS "Audit5S" (
  "id" TEXT NOT NULL,
  "number" TEXT NOT NULL,
  "date" TIMESTAMP(3) NOT NULL,
  "zone" TEXT NOT NULL,
  "scoreCleanliness" INTEGER NOT NULL,
  "scoreOrder" INTEGER NOT NULL,
  "scoreSafety" INTEGER NOT NULL,
  "observations" TEXT,
  "createdById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Audit5S_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Audit5S_number_key" ON "Audit5S"("number");
CREATE INDEX IF NOT EXISTS "Audit5S_date_idx" ON "Audit5S"("date");
DO $$ BEGIN
  ALTER TABLE "Audit5S" ADD CONSTRAINT "Audit5S_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "DamageReport" (
  "id" TEXT NOT NULL,
  "number" TEXT NOT NULL,
  "date" TIMESTAMP(3) NOT NULL,
  "zone" TEXT NOT NULL,
  "warehouseId" TEXT NOT NULL,
  "notes" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PENDIENTE',
  "resolution" TEXT,
  "replacementId" TEXT,
  "createdById" TEXT NOT NULL,
  "processedById" TEXT,
  "processedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DamageReport_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "DamageReport_number_key" ON "DamageReport"("number");
CREATE UNIQUE INDEX IF NOT EXISTS "DamageReport_replacementId_key" ON "DamageReport"("replacementId");
CREATE INDEX IF NOT EXISTS "DamageReport_status_idx" ON "DamageReport"("status");
CREATE INDEX IF NOT EXISTS "DamageReport_date_idx" ON "DamageReport"("date");

CREATE TABLE IF NOT EXISTS "DamageReportItem" (
  "id" TEXT NOT NULL,
  "reportId" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "productName" TEXT NOT NULL,
  "productCode" TEXT,
  "quantity" DOUBLE PRECISION NOT NULL,
  "note" TEXT,
  CONSTRAINT "DamageReportItem_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "DamageReportItem_reportId_idx" ON "DamageReportItem"("reportId");

CREATE TABLE IF NOT EXISTS "DamageReportPhoto" (
  "id" TEXT NOT NULL,
  "itemId" TEXT NOT NULL,
  "thumbKey" TEXT NOT NULL,
  "mediumKey" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DamageReportPhoto_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "DamageReportPhoto_itemId_idx" ON "DamageReportPhoto"("itemId");

DO $$ BEGIN
  ALTER TABLE "DamageReport" ADD CONSTRAINT "DamageReport_warehouseId_fkey"
    FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "DamageReport" ADD CONSTRAINT "DamageReport_replacementId_fkey"
    FOREIGN KEY ("replacementId") REFERENCES "InventoryReplacement"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "DamageReport" ADD CONSTRAINT "DamageReport_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "DamageReport" ADD CONSTRAINT "DamageReport_processedById_fkey"
    FOREIGN KEY ("processedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "DamageReportItem" ADD CONSTRAINT "DamageReportItem_reportId_fkey"
    FOREIGN KEY ("reportId") REFERENCES "DamageReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "DamageReportItem" ADD CONSTRAINT "DamageReportItem_productId_fkey"
    FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "DamageReportPhoto" ADD CONSTRAINT "DamageReportPhoto_itemId_fkey"
    FOREIGN KEY ("itemId") REFERENCES "DamageReportItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

UPDATE "RolePermission" SET modules = array_append(modules,'almacen')
WHERE role IN ('WAREHOUSE','AUDITOR') AND NOT ('almacen' = ANY(modules));

-- Metodo de pago del proveedor (texto libre)
ALTER TABLE "Supplier" ADD COLUMN IF NOT EXISTS "paymentMethod" TEXT;

-- Divisas: Bs (cargas por empresa + Bs por movimiento) y maestro de banco de origen
CREATE TABLE IF NOT EXISTS "TreasuryOriginBank" (
  "id" TEXT NOT NULL, "name" TEXT NOT NULL, "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TreasuryOriginBank_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "TreasuryOriginBank_name_key" ON "TreasuryOriginBank"("name");
CREATE TABLE IF NOT EXISTS "TreasuryBsLoad" (
  "id" TEXT NOT NULL, "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "companyId" TEXT NOT NULL,
  "amountBs" DOUBLE PRECISION NOT NULL, "note" TEXT, "createdById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "TreasuryBsLoad_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "TreasuryBsLoad_companyId_date_idx" ON "TreasuryBsLoad"("companyId", "date");
DO $$ BEGIN
  ALTER TABLE "TreasuryBsLoad" ADD CONSTRAINT "TreasuryBsLoad_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "TreasuryCompany"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
ALTER TABLE "TreasuryMovement" ADD COLUMN IF NOT EXISTS "amountBs" DOUBLE PRECISION;
ALTER TABLE "TreasuryMovement" ADD COLUMN IF NOT EXISTS "originBankId" TEXT;
DO $$ BEGIN
  ALTER TABLE "TreasuryMovement" ADD CONSTRAINT "TreasuryMovement_originBankId_fkey"
    FOREIGN KEY ("originBankId") REFERENCES "TreasuryOriginBank"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- =============================================================================
-- SECTION: Stock.quantity redondeo a 2 decimales (evita ruido de punto flotante)
-- Trigger BEFORE INSERT/UPDATE — cubre todos los caminos de escritura. Idempotente.
-- =============================================================================
CREATE OR REPLACE FUNCTION trg_round_stock_quantity()
RETURNS trigger AS $BODY$
BEGIN
  IF NEW.quantity IS NOT NULL THEN
    NEW.quantity := round(NEW.quantity::numeric, 2)::double precision;
  END IF;
  RETURN NEW;
END;
$BODY$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS stock_round_quantity ON "Stock";
CREATE TRIGGER stock_round_quantity
  BEFORE INSERT OR UPDATE OF quantity ON "Stock"
  FOR EACH ROW
  EXECUTE FUNCTION trg_round_stock_quantity();

-- =============================================================================
-- SECTION: Nomina — Amonestaciones (FaultType, DisciplinaryAction, DisciplinaryAttachment)
-- Red de seguridad idempotente (por si la migracion no corrio). Ver
-- migrations/20260826160000_disciplinary_module.
-- =============================================================================
CREATE TABLE IF NOT EXISTS "FaultType" (
  "id" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT true,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "FaultType_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "FaultType_name_key" ON "FaultType"("name");

CREATE TABLE IF NOT EXISTS "DisciplinaryAction" (
  "id" TEXT NOT NULL,
  "number" TEXT NOT NULL,
  "employeeId" TEXT NOT NULL,
  "faultTypeId" TEXT NOT NULL,
  "sequence" INTEGER NOT NULL,
  "level" TEXT NOT NULL,
  "occurredAt" TIMESTAMP(3) NOT NULL,
  "reason" TEXT NOT NULL,
  "createdById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DisciplinaryAction_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "DisciplinaryAction_number_key" ON "DisciplinaryAction"("number");
CREATE INDEX IF NOT EXISTS "DisciplinaryAction_employeeId_faultTypeId_idx" ON "DisciplinaryAction"("employeeId", "faultTypeId");
CREATE INDEX IF NOT EXISTS "DisciplinaryAction_occurredAt_idx" ON "DisciplinaryAction"("occurredAt");

CREATE TABLE IF NOT EXISTS "DisciplinaryAttachment" (
  "id" TEXT NOT NULL,
  "actionId" TEXT NOT NULL,
  "thumbKey" TEXT NOT NULL,
  "mediumKey" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DisciplinaryAttachment_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "DisciplinaryAttachment_actionId_idx" ON "DisciplinaryAttachment"("actionId");

DO $$ BEGIN
  ALTER TABLE "DisciplinaryAction" ADD CONSTRAINT "DisciplinaryAction_employeeId_fkey"
    FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "DisciplinaryAction" ADD CONSTRAINT "DisciplinaryAction_faultTypeId_fkey"
    FOREIGN KEY ("faultTypeId") REFERENCES "FaultType"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "DisciplinaryAction" ADD CONSTRAINT "DisciplinaryAction_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "DisciplinaryAttachment" ADD CONSTRAINT "DisciplinaryAttachment_actionId_fkey"
    FOREIGN KEY ("actionId") REFERENCES "DisciplinaryAction"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Codigo de cliente (Session 115): columnas aditivas; el backfill vive en la migracion 20260904230000_customer_code
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "code" TEXT;
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "lastCustomerNumber" INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS "Customer_code_key" ON "Customer"("code");

-- Observaciones de conteo fisico (Session 118): columna aditiva
ALTER TABLE "InventoryCount" ADD COLUMN IF NOT EXISTS "observations" TEXT;

-- Permiso de clave dinamica: activar/bloquear producto para la venta (Session 124)
ALTER TYPE "DynamicKeyPerm" ADD VALUE IF NOT EXISTS 'TOGGLE_PRODUCT_SALE';

-- Motivo de devolucion de ventas: cambio de nota a fiscal (Session 127)
ALTER TYPE "SalesReturnReason" ADD VALUE IF NOT EXISTS 'CAMBIO_NOTA_A_FISCAL';

-- Descuento % por documento (override) en programacion de pagos (Session 127)
ALTER TABLE "PaymentScheduleItem" ADD COLUMN IF NOT EXISTS "discountPct" DOUBLE PRECISION;

-- Recordatorios de cobro por WhatsApp: ultimo mensaje + observacion por cliente (Session 127)
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "lastReminderAt" TIMESTAMP(3);
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "reminderNote" TEXT;

-- Recepcion de mercancia (modulo Almacen, Session 128): ficha documental, NO mueve stock
CREATE TABLE IF NOT EXISTS "GoodsReceipt" (
  "id" TEXT NOT NULL,
  "number" TEXT NOT NULL,
  "date" TIMESTAMP(3) NOT NULL,
  "warehouseId" TEXT,
  "supplierId" TEXT,
  "supplierName" TEXT NOT NULL,
  "driverName" TEXT,
  "truckPlate" TEXT,
  "notes" TEXT,
  "status" TEXT NOT NULL DEFAULT 'REGISTRADO',
  "createdById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GoodsReceipt_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "GoodsReceipt_number_key" ON "GoodsReceipt"("number");
CREATE INDEX IF NOT EXISTS "GoodsReceipt_status_idx" ON "GoodsReceipt"("status");
CREATE INDEX IF NOT EXISTS "GoodsReceipt_date_idx" ON "GoodsReceipt"("date");

CREATE TABLE IF NOT EXISTS "GoodsReceiptItem" (
  "id" TEXT NOT NULL,
  "receiptId" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "productName" TEXT NOT NULL,
  "productCode" TEXT,
  "qtyReceived" DOUBLE PRECISION NOT NULL,
  "qtyReturned" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "returnReason" TEXT,
  "note" TEXT,
  CONSTRAINT "GoodsReceiptItem_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "GoodsReceiptItem_receiptId_idx" ON "GoodsReceiptItem"("receiptId");

CREATE TABLE IF NOT EXISTS "GoodsReceiptPhoto" (
  "id" TEXT NOT NULL,
  "receiptId" TEXT,
  "itemId" TEXT,
  "thumbKey" TEXT NOT NULL,
  "mediumKey" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GoodsReceiptPhoto_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "GoodsReceiptPhoto_receiptId_idx" ON "GoodsReceiptPhoto"("receiptId");
CREATE INDEX IF NOT EXISTS "GoodsReceiptPhoto_itemId_idx" ON "GoodsReceiptPhoto"("itemId");

DO $$ BEGIN
  ALTER TABLE "GoodsReceipt" ADD CONSTRAINT "GoodsReceipt_warehouseId_fkey"
    FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "GoodsReceipt" ADD CONSTRAINT "GoodsReceipt_supplierId_fkey"
    FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "GoodsReceipt" ADD CONSTRAINT "GoodsReceipt_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "GoodsReceiptItem" ADD CONSTRAINT "GoodsReceiptItem_receiptId_fkey"
    FOREIGN KEY ("receiptId") REFERENCES "GoodsReceipt"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "GoodsReceiptItem" ADD CONSTRAINT "GoodsReceiptItem_productId_fkey"
    FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "GoodsReceiptPhoto" ADD CONSTRAINT "GoodsReceiptPhoto_receiptId_fkey"
    FOREIGN KEY ("receiptId") REFERENCES "GoodsReceipt"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "GoodsReceiptPhoto" ADD CONSTRAINT "GoodsReceiptPhoto_itemId_fkey"
    FOREIGN KEY ("itemId") REFERENCES "GoodsReceiptItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Customer: quien registro el cliente (rastreo de creacion)
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "createdById" TEXT;
DO $$ BEGIN
  ALTER TABLE "Customer" ADD CONSTRAINT "Customer_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- StockMovement: serie del documento origen (filtrar por fiscal vs nota de entrega)
ALTER TABLE "StockMovement" ADD COLUMN IF NOT EXISTS "serieId" TEXT;
DO $$ BEGIN
  ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_serieId_fkey"
    FOREIGN KEY ("serieId") REFERENCES "Serie"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE INDEX IF NOT EXISTS "StockMovement_serieId_idx" ON "StockMovement"("serieId");

-- Orden manual de familias en el catalogo con fotos (Sesion 141)
ALTER TABLE "Category" ADD COLUMN IF NOT EXISTS "sortOrder" INTEGER NOT NULL DEFAULT 0;

-- Portal del empleado (Mi Perfil) + Notificaciones (Sesion 141)
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'EMPLOYEE';

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "employeeId" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "User_employeeId_key" ON "User"("employeeId");
DO $$ BEGIN
  ALTER TABLE "User" ADD CONSTRAINT "User_employeeId_fkey"
    FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN CREATE TYPE "NotificationType" AS ENUM ('INFORMATIVA','REUNION','AMONESTACION'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "NotificationAckState" AS ENUM ('PENDIENTE','RECIBIDO','RECHAZADO'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "Notification" (
  "id" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "body" TEXT NOT NULL,
  "type" "NotificationType" NOT NULL DEFAULT 'INFORMATIVA',
  "disciplinaryActionId" TEXT,
  "createdById" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "Notification_disciplinaryActionId_key" ON "Notification"("disciplinaryActionId");
CREATE INDEX IF NOT EXISTS "Notification_type_idx" ON "Notification"("type");
CREATE INDEX IF NOT EXISTS "Notification_createdAt_idx" ON "Notification"("createdAt");
DO $$ BEGIN
  ALTER TABLE "Notification" ADD CONSTRAINT "Notification_disciplinaryActionId_fkey"
    FOREIGN KEY ("disciplinaryActionId") REFERENCES "DisciplinaryAction"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "Notification" ADD CONSTRAINT "Notification_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "NotificationRecipient" (
  "id" TEXT NOT NULL,
  "notificationId" TEXT NOT NULL,
  "employeeId" TEXT NOT NULL,
  "ackState" "NotificationAckState" NOT NULL DEFAULT 'PENDIENTE',
  "comment" TEXT,
  "ackAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "NotificationRecipient_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "NotificationRecipient_notificationId_employeeId_key" ON "NotificationRecipient"("notificationId","employeeId");
CREATE INDEX IF NOT EXISTS "NotificationRecipient_employeeId_ackState_idx" ON "NotificationRecipient"("employeeId","ackState");
DO $$ BEGIN
  ALTER TABLE "NotificationRecipient" ADD CONSTRAINT "NotificationRecipient_notificationId_fkey"
    FOREIGN KEY ("notificationId") REFERENCES "Notification"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "NotificationRecipient" ADD CONSTRAINT "NotificationRecipient_employeeId_fkey"
    FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Session 148: motivo NCV ERROR_DESPACHO + aprobacion de traspasos bancarios
ALTER TYPE "SalesReturnReason" ADD VALUE IF NOT EXISTS 'ERROR_DESPACHO';
ALTER TYPE "DynamicKeyPerm" ADD VALUE IF NOT EXISTS 'APPROVE_BANK_TRANSFER';
ALTER TABLE "BankAccount" ADD COLUMN IF NOT EXISTS "requiresTransferApproval" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "BankMovement" ADD COLUMN IF NOT EXISTS "approvalStatus" TEXT NOT NULL DEFAULT 'NONE';
ALTER TABLE "BankMovement" ADD COLUMN IF NOT EXISTS "approvedAt" TIMESTAMP(3);
ALTER TABLE "BankMovement" ADD COLUMN IF NOT EXISTS "approvedById" TEXT;
ALTER TABLE "BankMovement" ADD COLUMN IF NOT EXISTS "approvalKeyName" TEXT;
ALTER TABLE "BankMovement" ADD COLUMN IF NOT EXISTS "approvalNote" TEXT;
DO $$ BEGIN
  ALTER TABLE "BankMovement" ADD CONSTRAINT "BankMovement_approvedById_fkey"
    FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Session 150: exportacion Bancaribe
ALTER TABLE "Supplier" ADD COLUMN IF NOT EXISTS "bankAccount" TEXT;
ALTER TABLE "Supplier" ADD COLUMN IF NOT EXISTS "bankDocType" TEXT;
ALTER TABLE "PaymentScheduleItem" ADD COLUMN IF NOT EXISTS "bankExportedAt" TIMESTAMP(3);
ALTER TABLE "PaymentScheduleItem" ADD COLUMN IF NOT EXISTS "bankExportRate" DOUBLE PRECISION;
ALTER TABLE "PaymentScheduleItem" ADD COLUMN IF NOT EXISTS "bankExportAmountBs" DOUBLE PRECISION;

-- Session 155: ofertas vendidas + gasto de nomina
ALTER TABLE "InvoiceItem" ADD COLUMN IF NOT EXISTS "wasOnSale" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Expense" ADD COLUMN IF NOT EXISTS "payrollRunId" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "Expense_payrollRunId_key" ON "Expense"("payrollRunId");
DO $$ BEGIN
  ALTER TABLE "Expense" ADD CONSTRAINT "Expense_payrollRunId_fkey"
    FOREIGN KEY ("payrollRunId") REFERENCES "PayrollRun"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Session 156: portal de pedidos para clientes
-- Portal de pedidos para clientes (mayorista). Aditivo e idempotente.

-- 1) Rol CLIENT
ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'CLIENT';

-- 2) User -> Customer (usuario del portal)
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "customerId" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "User_customerId_key" ON "User"("customerId");
DO $$ BEGIN
  ALTER TABLE "User" ADD CONSTRAINT "User_customerId_fkey"
    FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 3) Vendedor asignado al cliente
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "sellerId" TEXT;
CREATE INDEX IF NOT EXISTS "Customer_sellerId_idx" ON "Customer"("sellerId");
DO $$ BEGIN
  ALTER TABLE "Customer" ADD CONSTRAINT "Customer_sellerId_fkey"
    FOREIGN KEY ("sellerId") REFERENCES "Seller"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- 4) Marcas del pedido del portal en la factura en espera
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "fromPortal" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "portalNote" TEXT;
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "clientUpdatedAt" TIMESTAMP(3);
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "staffSeenAt" TIMESTAMP(3);
CREATE INDEX IF NOT EXISTS "Invoice_fromPortal_status_idx" ON "Invoice"("fromPortal", "status");

-- 5) Flags de empresa
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "clientPortalEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "keepPendingInvoices" BOOLEAN NOT NULL DEFAULT false;

-- 6) Modulo 'pedidos-clientes' a los roles existentes (ADMIN puede tener lista explicita, no '*')
UPDATE "RolePermission" SET modules = array_append(modules, 'pedidos-clientes')
WHERE role IN ('ADMIN','SUPERVISOR','CASHIER','SELLER') AND NOT ('pedidos-clientes' = ANY(modules));

-- ===== Sinonimos de busqueda (20261011120000_search_synonyms) =====
-- Sinonimos de busqueda de productos (Fase 1 del chatbot). Aditivo e idempotente.
-- Cada regla activa agrega palabras ("cabilla, 3/8") al indice de los productos cuyo NOMBRE
-- contiene sus matchTerms ("barra resalte") dentro de sus categorias (vacio = todas).
-- Las busquedas no cambian: siguen usando "searchVector" @@ to_tsquery(...).

CREATE TABLE IF NOT EXISTS "SearchSynonym" (
  "id"          TEXT NOT NULL,
  "terms"       TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "matchTerms"  TEXT NOT NULL,
  "categoryIds" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "isActive"    BOOLEAN NOT NULL DEFAULT false,
  "notes"       TEXT,
  "createdById" TEXT,
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SearchSynonym_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "SearchSynonym_isActive_idx" ON "SearchSynonym"("isActive");
DO $$ BEGIN
  ALTER TABLE "SearchSynonym" ADD CONSTRAINT "SearchSynonym_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "searchKeywords" TEXT NOT NULL DEFAULT '';

CREATE EXTENSION IF NOT EXISTS unaccent;

-- Normaliza texto para el indice: sin acentos, minusculas, separadores -> espacio.
-- Cada fraccion N/M se conserva como "N M NfM": "3/8" sigue encontrandose con "3 8" (como antes)
-- y ademas con el token exacto "3f8" que arma productSearchTsQuery al escribir "3/8".
CREATE OR REPLACE FUNCTION product_search_normalize(input TEXT)
RETURNS TEXT AS $$
  SELECT regexp_replace(
    regexp_replace(unaccent(lower(COALESCE(input, ''))), '([0-9]+)/([0-9]+)', '\1 \2 \1f\2', 'g'),
    '[^a-z0-9 ]+', ' ', 'g'
  );
$$ LANGUAGE sql STABLE;

-- Palabras clave de un producto segun las reglas ACTIVAS (separadas por ", ").
-- matchTerms se compara como palabras EXACTAS (config 'simple': sin raices ni prefijos): "pego" no toca "pega", "12mm" no toca "120mm".
CREATE OR REPLACE FUNCTION product_synonym_keywords(p_name TEXT, p_category_id TEXT)
RETURNS TEXT AS $$
  WITH v AS MATERIALIZED (SELECT to_tsvector('simple', product_search_normalize(p_name)) AS v)
  SELECT COALESCE(string_agg(array_to_string(s."terms", ', '), ', ' ORDER BY s."createdAt", s."id"), '')
  FROM "SearchSynonym" s, v
  WHERE s."isActive"
    AND (cardinality(s."categoryIds") = 0 OR p_category_id = ANY(s."categoryIds"))
    AND numnode(plainto_tsquery('simple', product_search_normalize(s."matchTerms"))) > 0
    AND v.v @@ plainto_tsquery('simple', product_search_normalize(s."matchTerms"));
$$ LANGUAGE sql STABLE;

CREATE OR REPLACE FUNCTION update_product_search_vector()
RETURNS TRIGGER AS $$
BEGIN
  -- Las palabras clave solo dependen del nombre y la categoria: un cambio de precio/stock no las recalcula.
  -- Al cambiar las reglas, el API hace UPDATE de "searchKeywords" y aqui solo se rearma el vector.
  IF TG_OP = 'INSERT'
     OR NEW.name IS DISTINCT FROM OLD.name
     OR NEW."categoryId" IS DISTINCT FROM OLD."categoryId" THEN
    NEW."searchKeywords" := product_synonym_keywords(NEW.name, NEW."categoryId");
  END IF;
  NEW."searchVector" := to_tsvector('spanish', product_search_normalize(
    COALESCE(NEW.name, '') || ' ' ||
    COALESCE(NEW.code, '') || ' ' ||
    COALESCE(NEW.barcode, '') || ' ' ||
    COALESCE(NEW."supplierRef", '') || ' ' ||
    COALESCE(NEW."otherCode", '') || ' ' ||
    COALESCE(NEW."searchKeywords", '')
  ));
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- (El backfill completo del searchVector lo hace solo la migracion; aqui, en cada deploy, no se reescriben los productos.)

-- ===== Chatbot Fase 2 (20261011150000_chatbot) =====
-- Chatbot de ventas, Fase 2 (bot dentro de Trinity). Aditivo e idempotente. Arranca APAGADO (enabled=false).
-- Spec: docs/superpowers/specs/2026-10-11-chatbot-bot-trinity-design.md

DO $$ BEGIN CREATE TYPE "ChatbotChannel" AS ENUM ('TEST', 'WHATSAPP', 'INSTAGRAM', 'FACEBOOK', 'WEB');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "ChatbotConversationStatus" AS ENUM ('BOT', 'ESCALATED', 'CLOSED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "ChatbotMessageRole" AS ENUM ('USER', 'BOT', 'SYSTEM');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "ChatbotConfig" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "model" TEXT NOT NULL DEFAULT 'anthropic/claude-haiku-5.5',
    "effort" TEXT NOT NULL DEFAULT 'low',
    "botName" TEXT NOT NULL DEFAULT 'Asistente virtual',
    "greeting" TEXT,
    "addressText" TEXT,
    "hoursText" TEXT,
    "deliveryText" TEXT,
    "paymentText" TEXT,
    "partnersText" TEXT,
    "extraInfo" TEXT,
    "divisaDiscountPct" DOUBLE PRECISION NOT NULL DEFAULT 10,
    "divisaExceptionCategoryIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "divisaExceptionProductIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "monthlyBudgetUsd" DOUBLE PRECISION NOT NULL DEFAULT 20,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ChatbotConfig_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ChatbotConversation" (
    "id" TEXT NOT NULL,
    "channel" "ChatbotChannel" NOT NULL DEFAULT 'TEST',
    "externalId" TEXT,
    "contactName" TEXT,
    "contactPhone" TEXT,
    "status" "ChatbotConversationStatus" NOT NULL DEFAULT 'BOT',
    "escalationReason" TEXT,
    "escalationSummary" TEXT,
    "escalatedAt" TIMESTAMP(3),
    "costUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "inputTokens" INTEGER NOT NULL DEFAULT 0,
    "outputTokens" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ChatbotConversation_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ChatbotMessage" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "role" "ChatbotMessageRole" NOT NULL,
    "text" TEXT NOT NULL DEFAULT '',
    "imageUrls" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "productImages" JSONB,
    "toolCalls" JSONB,
    "apiContent" JSONB,
    "inputTokens" INTEGER NOT NULL DEFAULT 0,
    "outputTokens" INTEGER NOT NULL DEFAULT 0,
    "cacheReadTokens" INTEGER NOT NULL DEFAULT 0,
    "costUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ChatbotMessage_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ChatbotSearchLog" (
    "id" TEXT NOT NULL,
    "conversationId" TEXT NOT NULL,
    "query" TEXT NOT NULL,
    "resultCount" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ChatbotSearchLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ChatbotConversation_status_updatedAt_idx" ON "ChatbotConversation"("status", "updatedAt");
CREATE INDEX IF NOT EXISTS "ChatbotConversation_channel_externalId_idx" ON "ChatbotConversation"("channel", "externalId");
CREATE INDEX IF NOT EXISTS "ChatbotMessage_conversationId_createdAt_idx" ON "ChatbotMessage"("conversationId", "createdAt");
CREATE INDEX IF NOT EXISTS "ChatbotSearchLog_createdAt_idx" ON "ChatbotSearchLog"("createdAt");

DO $$ BEGIN
  ALTER TABLE "ChatbotConversation" ADD CONSTRAINT "ChatbotConversation_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "ChatbotMessage" ADD CONSTRAINT "ChatbotMessage_conversationId_fkey"
    FOREIGN KEY ("conversationId") REFERENCES "ChatbotConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "ChatbotSearchLog" ADD CONSTRAINT "ChatbotSearchLog_conversationId_fkey"
    FOREIGN KEY ("conversationId") REFERENCES "ChatbotConversation"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Modulo de permiso 'chatbot' al ADMIN (puede tener lista explicita en vez de '*').
UPDATE "RolePermission" SET modules = array_append(modules, 'chatbot')
WHERE role = 'ADMIN' AND NOT ('chatbot' = ANY(modules)) AND NOT ('*' = ANY(modules));

-- ===== Chatbot: calificacion de respuestas (20261011170000_chatbot_rating) =====
-- Piloto del chatbot: quien atiende el WhatsApp califica cada respuesta del bot (1 = la uso tal cual,
-- -1 = tuvo que corregirla). Aditivo e idempotente.
ALTER TABLE "ChatbotMessage" ADD COLUMN IF NOT EXISTS "rating" INTEGER;
ALTER TABLE "ChatbotMessage" ADD COLUMN IF NOT EXISTS "ratedAt" TIMESTAMP(3);

-- Permiso aparte para la configuracion del bot (precios, textos, tope): solo ADMIN por defecto.
UPDATE "RolePermission" SET modules = array_append(modules, 'chatbot-config')
WHERE role = 'ADMIN' AND NOT ('chatbot-config' = ANY(modules)) AND NOT ('*' = ANY(modules));

-- ===== Cliente: pedido minimo + ubicacion GPS (20261012120000_customer_min_order_location) =====
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "minOrderUsd" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "latitude" DOUBLE PRECISION;
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "longitude" DOUBLE PRECISION;
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "locationAccuracyM" DOUBLE PRECISION;
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "locationUpdatedAt" TIMESTAMP(3);

-- ===== Chatbot: venta cruzada (20261012160000_chatbot_cross_sell) =====
-- Venta cruzada del chatbot (aditivo e idempotente).
DO $$ BEGIN
  CREATE TYPE "CrossSellRuleStatus" AS ENUM ('ACTIVE', 'PAUSED', 'SUGGESTED', 'DISMISSED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "ChatbotCrossSellRule" (
  "id" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "trigger" TEXT NOT NULL,
  "offerTerms" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "excludeTerms" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "useMeasure" BOOLEAN NOT NULL DEFAULT true,
  "status" "CrossSellRuleStatus" NOT NULL DEFAULT 'PAUSED',
  "statsBaseCount" INTEGER,
  "statsPairPct" DOUBLE PRECISION,
  "statsLift" DOUBLE PRECISION,
  "statsAt" TIMESTAMP(3),
  "timesOffered" INTEGER NOT NULL DEFAULT 0,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ChatbotCrossSellRule_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "ChatbotCrossSellRule_key_key" ON "ChatbotCrossSellRule"("key");
CREATE INDEX IF NOT EXISTS "ChatbotCrossSellRule_status_idx" ON "ChatbotCrossSellRule"("status");
ALTER TABLE "ChatbotCrossSellRule" ADD COLUMN IF NOT EXISTS "useMeasure" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS "ChatbotCrossSellOffer" (
  "id" TEXT NOT NULL,
  "conversationId" TEXT NOT NULL,
  "ruleId" TEXT NOT NULL,
  "term" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ChatbotCrossSellOffer_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "ChatbotCrossSellOffer_conversationId_ruleId_key"
  ON "ChatbotCrossSellOffer"("conversationId", "ruleId");

ALTER TABLE "ChatbotConfig" ADD COLUMN IF NOT EXISTS "crossSellAnalyzedAt" TIMESTAMP(3);

-- Reglas iniciales APAGADAS (el usuario las prueba y activa).
INSERT INTO "ChatbotCrossSellRule" ("id", "key", "trigger", "offerTerms", "excludeTerms", "useMeasure", "status", "updatedAt") VALUES
  (gen_random_uuid()::text, 'esmeril|disco de corte|disco de desbaste', 'esmeril', ARRAY['disco de corte', 'disco de desbaste'], ARRAY[]::TEXT[], true, 'PAUSED', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'taladro|mecha', 'taladro', ARRAY['mecha'], ARRAY[]::TEXT[], false, 'PAUSED', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'pintura|brocha|rodillo', 'pintura', ARRAY['brocha', 'rodillo'], ARRAY['brocha', 'rodillo', 'thinner'], true, 'PAUSED', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'cabilla|alambre', 'cabilla', ARRAY['alambre'], ARRAY[]::TEXT[], true, 'PAUSED', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'poceta|lavamanos', 'poceta', ARRAY['lavamanos'], ARRAY[]::TEXT[], true, 'PAUSED', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;

-- ===== Buscador: medidas 2x1 (20261012200000_search_dimensions) =====
-- (solo la funcion; el reindexado lo hace la migracion)
CREATE OR REPLACE FUNCTION product_search_normalize(input TEXT)
RETURNS TEXT AS $$
  SELECT regexp_replace(
    regexp_replace(
      regexp_replace(unaccent(lower(COALESCE(input, ''))), '([0-9]+)/([0-9]+)', '\1 \2 \1f\2', 'g'),
      '\m([0-9]+) *x *([0-9]+)\M', '\1 \2 \1x\2', 'g'
    ),
    '[^a-z0-9 ]+', ' ', 'g'
  );
$$ LANGUAGE sql STABLE;

-- Modulos extra por usuario, ademas de los de su rol (Session 164)
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "extraModules" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- Ubicacion GPS del cliente en el formulario del POS, opt-in por empresa (Session 166)
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "customerLocationInPos" BOOLEAN NOT NULL DEFAULT false;

-- "Aplica 5%" en productos, solo marca + filtro (Session 171)
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "applies5Pct" BOOLEAN NOT NULL DEFAULT false;

-- Estados de empleado (Session 177). El backfill de inactivos lo hace la migracion 20261102200000_employee_status.
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "status" TEXT NOT NULL DEFAULT 'ACTIVE';
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "statusFrom" TIMESTAMP(3);
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "statusTo" TIMESTAMP(3);
ALTER TABLE "Employee" ADD COLUMN IF NOT EXISTS "statusNote" TEXT;

-- Pedidos online: estado ENTREGADO (Session 178, migracion 20261103120000_online_order_delivered).
ALTER TYPE "OnlineOrderStatus" ADD VALUE IF NOT EXISTS 'ENTREGADO';
ALTER TABLE "OnlineOrder" ADD COLUMN IF NOT EXISTS "deliveredAt" TIMESTAMP(3);
ALTER TABLE "OnlineOrder" ADD COLUMN IF NOT EXISTS "deliveredById" TEXT;

-- Estado de devolucion de compras (Session 179). El backfill lo hace la migracion 20261104120000_purchase_return_status.
ALTER TABLE "PurchaseOrder" ADD COLUMN IF NOT EXISTS "returnStatus" TEXT NOT NULL DEFAULT 'NONE';

-- Departamentos de incidencias (Session 179). Migracion 20261104150000_incident_departments (crea "Seguridad" y hace el backfill).
CREATE TABLE IF NOT EXISTS "IncidentDepartment" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "roles" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "viewerDepartmentIds" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "IncidentDepartment_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "incidentDepartmentId" TEXT;
-- El nombre del tipo es unico POR departamento: quitar el indice unico global viejo si quedo.
DROP INDEX IF EXISTS "IncidentType_name_key";

-- ===== Totem Clover (20261106120000_chatbot_kiosk_channel) =====
ALTER TYPE "ChatbotChannel" ADD VALUE IF NOT EXISTS 'KIOSK';

-- ===== Pago Movil de la tienda online (20261110120000_store_pago_movil) =====
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "storePagoMovilBank" TEXT;
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "storePagoMovilRif" TEXT;
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "storePagoMovilPhone" TEXT;

-- ===== Conceptos adicionales ISLR (20261113120000_islr_extra_concept) =====
ALTER TABLE "IslrRetentionVoucherLine" ADD COLUMN IF NOT EXISTS "isExtraConcept" BOOLEAN NOT NULL DEFAULT false;

-- ===== Avisos del totem: push + "Voy yo" (20261120120000_push_totem_calls) =====
CREATE TABLE IF NOT EXISTS "PushSubscription" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" TIMESTAMP(3),
    CONSTRAINT "PushSubscription_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "PushSubscription_endpoint_key" ON "PushSubscription"("endpoint");
CREATE INDEX IF NOT EXISTS "PushSubscription_userId_idx" ON "PushSubscription"("userId");
ALTER TABLE "ChatbotConversation" ADD COLUMN IF NOT EXISTS "attendedById" TEXT;
ALTER TABLE "ChatbotConversation" ADD COLUMN IF NOT EXISTS "attendedAt" TIMESTAMP(3);

-- ===== Banner de marca en la tienda online (20261126120000_brand_banner_key) =====
ALTER TABLE "Brand" ADD COLUMN IF NOT EXISTS "bannerKey" TEXT;

-- ===== Horario de asesores del chatbot (20261127160000_chatbot_advisor_schedule) =====
ALTER TABLE "ChatbotConfig" ADD COLUMN IF NOT EXISTS "advisorSchedule" JSONB;

-- ===== Control de camiones / Flota (20261129140000_fleet_truck_control) =====
DO $$ BEGIN
    CREATE TYPE "TruckTripReason" AS ENUM ('VENTA_MAYOR', 'BUSQUEDA_MATERIALES', 'CASA_JALIL', 'DESPACHO_SAN_RAFAEL');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
    CREATE TYPE "TruckCargoType" AS ENUM ('ESCOMBROS', 'CEMENTO', 'MATERIAL_HIERRO', 'OTROS', 'VACIO');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
ALTER TYPE "TruckCargoType" ADD VALUE IF NOT EXISTS 'MATERIAL_HIERRO';
DO $$ BEGIN
    CREATE TYPE "TruckTripStatus" AS ENUM ('IN_ROUTE', 'COMPLETED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
    CREATE TYPE "TruckFuelType" AS ENUM ('GASOLINA', 'GASOIL');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
CREATE TABLE IF NOT EXISTS "Driver" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "document" TEXT,
    "phone" TEXT,
    "notes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Driver_pkey" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "Truck" (
    "id" TEXT NOT NULL,
    "plate" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "brand" TEXT,
    "model" TEXT,
    "fuelType" "TruckFuelType",
    "notes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Truck_pkey" PRIMARY KEY ("id")
);
CREATE TABLE IF NOT EXISTS "TruckTrip" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "reportDate" TIMESTAMP(3) NOT NULL,
    "driverId" TEXT NOT NULL,
    "truckId" TEXT NOT NULL,
    "destination" TEXT NOT NULL,
    "reason" "TruckTripReason" NOT NULL,
    "cargoType" "TruckCargoType" NOT NULL,
    "description" TEXT,
    "fueledAtDeparture" BOOLEAN NOT NULL DEFAULT false,
    "departureFuelLiters" DOUBLE PRECISION,
    "departureAt" TIMESTAMP(3) NOT NULL,
    "arrivalAt" TIMESTAMP(3),
    "fueledAtArrival" BOOLEAN NOT NULL DEFAULT false,
    "arrivalFuelLiters" DOUBLE PRECISION,
    "arrivalNotes" TEXT,
    "status" "TruckTripStatus" NOT NULL DEFAULT 'IN_ROUTE',
    "createdById" TEXT,
    "closedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "TruckTrip_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "Driver_isActive_name_idx" ON "Driver"("isActive", "name");
CREATE UNIQUE INDEX IF NOT EXISTS "Truck_plate_key" ON "Truck"("plate");
CREATE INDEX IF NOT EXISTS "Truck_isActive_plate_idx" ON "Truck"("isActive", "plate");
CREATE UNIQUE INDEX IF NOT EXISTS "TruckTrip_number_key" ON "TruckTrip"("number");
CREATE INDEX IF NOT EXISTS "TruckTrip_reportDate_idx" ON "TruckTrip"("reportDate");
CREATE INDEX IF NOT EXISTS "TruckTrip_driverId_reportDate_idx" ON "TruckTrip"("driverId", "reportDate");
CREATE INDEX IF NOT EXISTS "TruckTrip_truckId_reportDate_idx" ON "TruckTrip"("truckId", "reportDate");
CREATE INDEX IF NOT EXISTS "TruckTrip_reason_reportDate_idx" ON "TruckTrip"("reason", "reportDate");
CREATE INDEX IF NOT EXISTS "TruckTrip_status_idx" ON "TruckTrip"("status");
DO $$ BEGIN
    ALTER TABLE "TruckTrip" ADD CONSTRAINT "TruckTrip_driverId_fkey" FOREIGN KEY ("driverId") REFERENCES "Driver"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
    ALTER TABLE "TruckTrip" ADD CONSTRAINT "TruckTrip_truckId_fkey" FOREIGN KEY ("truckId") REFERENCES "Truck"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
    ALTER TABLE "TruckTrip" ADD CONSTRAINT "TruckTrip_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
    ALTER TABLE "TruckTrip" ADD CONSTRAINT "TruckTrip_closedById_fkey" FOREIGN KEY ("closedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ===== Toma de pedidos en el Totem Clover (20261202171000_totem_ordering) =====
ALTER TABLE "TotemConfig" ADD COLUMN IF NOT EXISTS "allowOrdering" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "TotemConfig" ADD COLUMN IF NOT EXISTS "orderSellerId" TEXT;
DO $$ BEGIN
    ALTER TABLE "TotemConfig" ADD CONSTRAINT "TotemConfig_orderSellerId_fkey" FOREIGN KEY ("orderSellerId") REFERENCES "Seller"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ===== Chatbot: modelo por defecto OpenRouter Claude Haiku 5.5 (20261207180000_chatbot_default_openrouter) =====
ALTER TABLE "ChatbotConfig" ALTER COLUMN "model" SET DEFAULT 'anthropic/claude-haiku-5.5';

-- ===== Ubicacion fisica del producto (20261208160000_product_location) =====
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "location" TEXT;

-- ===== Cliente Cruces / Servicios (20261209153000_customer_cruces_servicios) =====
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "isCrucesServicios" BOOLEAN NOT NULL DEFAULT false;

-- ===== Banner solo imagen en tienda online (20261211170000_store_banner_image_only) =====
ALTER TABLE "StoreBanner" ADD COLUMN IF NOT EXISTS "imageOnly" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "StoreBanner" ALTER COLUMN "title" SET DEFAULT '';

-- ===== Modulo de Combos y Promociones Emparejadas (20261213120000_combos_module) =====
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

-- Alerta de utilidad minima por articulo (opt-in por empresa; 0 = desactivada)
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "minGananciaAlertPct" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- Opcion "Quitar IVA" en el POS (opt-in por empresa, solo cajas no fiscales)
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "allowPosExcludeIva" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "excludeIva" BOOLEAN NOT NULL DEFAULT false;

-- Opcion "Agregar brecha" en el POS (mismo opt-in allowPosExcludeIva, solo cajas fiscales)
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "applyBrecha" BOOLEAN NOT NULL DEFAULT false;

-- Fondo diferencial (acumulador de brecha y descuento por pago en divisa; opt-in con divisaDiscountPct = 0)
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "divisaDiscountPct" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "InvoiceItem" ADD COLUMN IF NOT EXISTS "bregaPct" DOUBLE PRECISION;

-- Enlace opcional de SupplierOrderItem con Supplier (proveedor real del sistema)
ALTER TABLE "SupplierOrderItem" ADD COLUMN IF NOT EXISTS "supplierId" TEXT;
CREATE INDEX IF NOT EXISTS "SupplierOrderItem_supplierId_idx" ON "SupplierOrderItem"("supplierId");
DO $$ BEGIN
    ALTER TABLE "SupplierOrderItem"
      ADD CONSTRAINT "SupplierOrderItem_supplierId_fkey"
      FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;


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

UPDATE "RolePermission"
SET "modules" = array_append("modules", 'recepciones-compra')
WHERE "role" IN ('SUPERVISOR', 'WAREHOUSE', 'BUYER', 'AUDITOR')
  AND NOT ('recepciones-compra' = ANY("modules"));


-- Enlace entre articulo bueno y su equivalente partido/danado para control de rotura en /inventory/summary
CREATE TABLE IF NOT EXISTS "ProductDamagePair" (
    "id" TEXT NOT NULL,
    "goodProductId" TEXT NOT NULL,
    "damagedProductId" TEXT NOT NULL,
    "maxDamagePct" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProductDamagePair_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ProductDamagePair_goodProductId_damagedProductId_key" ON "ProductDamagePair"("goodProductId", "damagedProductId");
CREATE INDEX IF NOT EXISTS "ProductDamagePair_goodProductId_idx" ON "ProductDamagePair"("goodProductId");
CREATE INDEX IF NOT EXISTS "ProductDamagePair_damagedProductId_idx" ON "ProductDamagePair"("damagedProductId");

DO $$ BEGIN
    ALTER TABLE "ProductDamagePair" ADD CONSTRAINT "ProductDamagePair_goodProductId_fkey" FOREIGN KEY ("goodProductId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE "ProductDamagePair" ADD CONSTRAINT "ProductDamagePair_damagedProductId_fkey" FOREIGN KEY ("damagedProductId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;


-- Marcado "No exhibible" en Exhibicion con trazabilidad por usuario
ALTER TYPE "ExhibitionAction" ADD VALUE IF NOT EXISTS 'MARKED_NOT_EXHIBITABLE';
ALTER TYPE "ExhibitionAction" ADD VALUE IF NOT EXISTS 'UNMARKED_NOT_EXHIBITABLE';

ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "notExhibitable" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "notExhibitableAt" TIMESTAMP(3);
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "notExhibitableById" TEXT;

CREATE INDEX IF NOT EXISTS "Product_notExhibitable_idx" ON "Product"("notExhibitable");

DO $$ BEGIN
    ALTER TABLE "Product" ADD CONSTRAINT "Product_notExhibitableById_fkey" FOREIGN KEY ("notExhibitableById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;


-- Buzon confidencial RRHH (linea segura 2 vias Empleado <-> RRHH/ADMIN)
DO $$ BEGIN
    CREATE TYPE "HrInboxCategory" AS ENUM ('SUGERENCIA', 'CONSULTA', 'REPORTE', 'OTRO');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE "HrInboxStatus" AS ENUM ('OPEN', 'IN_REVIEW', 'CLOSED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE "HrInboxSenderType" AS ENUM ('EMPLOYEE', 'HR');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "HrInboxThread" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "category" "HrInboxCategory" NOT NULL DEFAULT 'SUGERENCIA',
    "subject" TEXT NOT NULL,
    "status" "HrInboxStatus" NOT NULL DEFAULT 'OPEN',
    "lastMessageAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "employeeUnreadCount" INTEGER NOT NULL DEFAULT 0,
    "hrUnreadCount" INTEGER NOT NULL DEFAULT 0,
    "closedAt" TIMESTAMP(3),
    "closedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "HrInboxThread_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "HrInboxMessage" (
    "id" TEXT NOT NULL,
    "threadId" TEXT NOT NULL,
    "senderType" "HrInboxSenderType" NOT NULL,
    "senderUserId" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "HrInboxMessage_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "HrInboxThread_code_key" ON "HrInboxThread"("code");
CREATE INDEX IF NOT EXISTS "HrInboxThread_employeeId_lastMessageAt_idx" ON "HrInboxThread"("employeeId", "lastMessageAt");
CREATE INDEX IF NOT EXISTS "HrInboxThread_status_lastMessageAt_idx" ON "HrInboxThread"("status", "lastMessageAt");
CREATE INDEX IF NOT EXISTS "HrInboxThread_hrUnreadCount_idx" ON "HrInboxThread"("hrUnreadCount");
CREATE INDEX IF NOT EXISTS "HrInboxMessage_threadId_createdAt_idx" ON "HrInboxMessage"("threadId", "createdAt");

DO $$ BEGIN
    ALTER TABLE "HrInboxThread" ADD CONSTRAINT "HrInboxThread_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "Employee"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE "HrInboxThread" ADD CONSTRAINT "HrInboxThread_closedById_fkey" FOREIGN KEY ("closedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE "HrInboxMessage" ADD CONSTRAINT "HrInboxMessage_threadId_fkey" FOREIGN KEY ("threadId") REFERENCES "HrInboxThread"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE "HrInboxMessage" ADD CONSTRAINT "HrInboxMessage_senderUserId_fkey" FOREIGN KEY ("senderUserId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;


-- Proveedor financiero (desglose CxP y consumo Fondo diferencial)
ALTER TABLE "Supplier" ADD COLUMN IF NOT EXISTS "isFinancial" BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS "Supplier_isFinancial_idx" ON "Supplier"("isFinancial");


-- Presupuesto mensual de gastos (opt-in por empresa, basado en ventas netas y ganancia del mes anterior)
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "expenseBudgetEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "expenseBudgetGrowthPct" DOUBLE PRECISION NOT NULL DEFAULT 8;

ALTER TABLE "ExpenseCategory" ADD COLUMN IF NOT EXISTS "excludeFromBudget" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ExpenseCategory" ADD COLUMN IF NOT EXISTS "defaultBudgetPct" DOUBLE PRECISION NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS "ExpenseMonthlyBudget" (
    "id" TEXT NOT NULL,
    "yearMonth" TEXT NOT NULL,
    "prevYearMonth" TEXT NOT NULL,
    "prevNetSalesUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "prevProfitUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "growthPct" DOUBLE PRECISION NOT NULL DEFAULT 8,
    "growthReserveUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "calculatedBudgetUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "manualBudgetUsd" DOUBLE PRECISION,
    "notes" TEXT,
    "lockedById" TEXT,
    "lockedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ExpenseMonthlyBudget_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ExpenseMonthlyBudgetItem" (
    "id" TEXT NOT NULL,
    "budgetId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "pct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "excludeFromBudget" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "ExpenseMonthlyBudgetItem_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ExpenseMonthlyBudget_yearMonth_key" ON "ExpenseMonthlyBudget"("yearMonth");
CREATE INDEX IF NOT EXISTS "ExpenseMonthlyBudget_yearMonth_idx" ON "ExpenseMonthlyBudget"("yearMonth");
CREATE UNIQUE INDEX IF NOT EXISTS "ExpenseMonthlyBudgetItem_budgetId_categoryId_key" ON "ExpenseMonthlyBudgetItem"("budgetId", "categoryId");
CREATE INDEX IF NOT EXISTS "ExpenseMonthlyBudgetItem_budgetId_idx" ON "ExpenseMonthlyBudgetItem"("budgetId");

DO $$ BEGIN
    ALTER TABLE "ExpenseMonthlyBudget" ADD CONSTRAINT "ExpenseMonthlyBudget_lockedById_fkey" FOREIGN KEY ("lockedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE "ExpenseMonthlyBudgetItem" ADD CONSTRAINT "ExpenseMonthlyBudgetItem_budgetId_fkey" FOREIGN KEY ("budgetId") REFERENCES "ExpenseMonthlyBudget"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE "ExpenseMonthlyBudgetItem" ADD CONSTRAINT "ExpenseMonthlyBudgetItem_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ExpenseCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
