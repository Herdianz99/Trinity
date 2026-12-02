-- Toma de pedidos (pre-facturas PENDING) configurable en el Totem Clover (Session 200)
-- Migracion 100% idempotente (IF NOT EXISTS / duplicate_object safe).
ALTER TABLE "TotemConfig" ADD COLUMN IF NOT EXISTS "allowOrdering" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "TotemConfig" ADD COLUMN IF NOT EXISTS "orderSellerId" TEXT;

DO $$ BEGIN
    ALTER TABLE "TotemConfig" ADD CONSTRAINT "TotemConfig_orderSellerId_fkey"
      FOREIGN KEY ("orderSellerId") REFERENCES "Seller"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
