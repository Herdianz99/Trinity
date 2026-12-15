-- Opt-in por empresa: permitir quitar IVA a los articulos en el POS (solo cajas no fiscales)
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "allowPosExcludeIva" BOOLEAN NOT NULL DEFAULT false;

-- Marca explicita en la factura cuando se quito el IVA desde el POS
ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "excludeIva" BOOLEAN NOT NULL DEFAULT false;
