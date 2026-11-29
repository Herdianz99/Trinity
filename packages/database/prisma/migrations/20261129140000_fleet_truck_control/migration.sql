-- Control de camiones / Flota (Session 199)
-- Migracion 100% idempotente (IF NOT EXISTS / duplicate_object safe).

DO $$ BEGIN
    CREATE TYPE "TruckTripReason" AS ENUM ('VENTA_MAYOR', 'BUSQUEDA_MATERIALES', 'CASA_JALIL', 'DESPACHO_SAN_RAFAEL');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE "TruckCargoType" AS ENUM ('ESCOMBROS', 'CEMENTO', 'OTROS', 'VACIO');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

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
