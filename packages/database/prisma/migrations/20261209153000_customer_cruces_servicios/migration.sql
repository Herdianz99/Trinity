-- Flag booleano en Customer para identificar clientes de "Cruces / Servicios"
ALTER TABLE "Customer" ADD COLUMN IF NOT EXISTS "isCrucesServicios" BOOLEAN NOT NULL DEFAULT false;
