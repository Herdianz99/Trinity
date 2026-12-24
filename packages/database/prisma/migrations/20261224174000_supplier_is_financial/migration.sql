-- Proveedor financiero: desglose en CxP del Dashboard y consumo del Fondo diferencial

ALTER TABLE "Supplier" ADD COLUMN IF NOT EXISTS "isFinancial" BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS "Supplier_isFinancial_idx" ON "Supplier"("isFinancial");
