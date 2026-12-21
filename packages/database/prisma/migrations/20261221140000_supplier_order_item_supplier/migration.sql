-- Enlace opcional de SupplierOrderItem con Supplier (proveedor real del sistema)
ALTER TABLE "SupplierOrderItem" ADD COLUMN IF NOT EXISTS "supplierId" TEXT;
CREATE INDEX IF NOT EXISTS "SupplierOrderItem_supplierId_idx" ON "SupplierOrderItem"("supplierId");
DO $$ BEGIN
    ALTER TABLE "SupplierOrderItem"
      ADD CONSTRAINT "SupplierOrderItem_supplierId_fkey"
      FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id")
      ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
