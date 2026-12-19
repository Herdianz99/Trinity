-- Fondo diferencial: porcentaje de descuento por pago en divisa (opt-in; 0 = desactivado)
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "divisaDiscountPct" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- Snapshot de la brecha efectiva (%) aplicada en cada linea de factura
ALTER TABLE "InvoiceItem" ADD COLUMN IF NOT EXISTS "bregaPct" DOUBLE PRECISION;
