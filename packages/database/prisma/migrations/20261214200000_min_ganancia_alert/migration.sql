-- Alerta de utilidad minima por articulo (opt-in por empresa; 0 = desactivada)
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "minGananciaAlertPct" DOUBLE PRECISION NOT NULL DEFAULT 0;
