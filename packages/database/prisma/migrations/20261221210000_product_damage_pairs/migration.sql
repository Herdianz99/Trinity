-- Enlace entre articulo bueno y su equivalente partido/danado para control de rotura en /inventory/summary
CREATE TABLE IF NOT EXISTS "ProductDamagePair" (
    "id" TEXT NOT NULL,
    "goodProductId" TEXT NOT NULL,
    "damagedProductId" TEXT NOT NULL,
    "maxDamagePct" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ProductDamagePair_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ProductDamagePair_goodProductId_damagedProductId_key" ON "ProductDamagePair"("goodProductId", "damagedProductId");
CREATE INDEX IF NOT EXISTS "ProductDamagePair_goodProductId_idx" ON "ProductDamagePair"("goodProductId");
CREATE INDEX IF NOT EXISTS "ProductDamagePair_damagedProductId_idx" ON "ProductDamagePair"("damagedProductId");

DO $$ BEGIN
    ALTER TABLE "ProductDamagePair" ADD CONSTRAINT "ProductDamagePair_goodProductId_fkey" FOREIGN KEY ("goodProductId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE "ProductDamagePair" ADD CONSTRAINT "ProductDamagePair_damagedProductId_fkey" FOREIGN KEY ("damagedProductId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
