-- Nómina v2: versión de cálculo configurable (v1 clásica / v2 descanso promediado + domingo/feriado)
-- Migración aditiva e idempotente: las corridas existentes quedan en calcVersion = 1 (sin cambios).

ALTER TABLE "PayrollParam" ADD COLUMN IF NOT EXISTS "holidayFactor" DOUBLE PRECISION NOT NULL DEFAULT 1.5;
ALTER TABLE "PayrollParam" ADD COLUMN IF NOT EXISTS "calcVersion" INTEGER NOT NULL DEFAULT 1;

ALTER TABLE "PayrollRun" ADD COLUMN IF NOT EXISTS "calcVersion" INTEGER NOT NULL DEFAULT 1;

ALTER TABLE "PayrollRunLine" ADD COLUMN IF NOT EXISTS "sundayHolidayDays" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "PayrollRunLine" ADD COLUMN IF NOT EXISTS "sundayHolidayBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "PayrollRunLine" ADD COLUMN IF NOT EXISTS "restBs" DOUBLE PRECISION NOT NULL DEFAULT 0;
