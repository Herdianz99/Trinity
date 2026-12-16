-- Opcion "Agregar brecha" en el POS (opt-in via CompanyConfig.allowPosExcludeIva, solo cajas fiscales)
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "applyBrecha" BOOLEAN NOT NULL DEFAULT false;
