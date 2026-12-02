-- Agregar tipo de carga MATERIAL_HIERRO al modulo Control de camiones (Session 200)
-- ALTER TYPE ... ADD VALUE IF NOT EXISTS es idempotente y valido en PostgreSQL 12+.
ALTER TYPE "TruckCargoType" ADD VALUE IF NOT EXISTS 'MATERIAL_HIERRO';
