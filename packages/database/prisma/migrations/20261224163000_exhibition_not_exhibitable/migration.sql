-- Marcado "No exhibible" con trazabilidad por usuario y eventos en historial de exhibicion

ALTER TYPE "ExhibitionAction" ADD VALUE IF NOT EXISTS 'MARKED_NOT_EXHIBITABLE';
ALTER TYPE "ExhibitionAction" ADD VALUE IF NOT EXISTS 'UNMARKED_NOT_EXHIBITABLE';

ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "notExhibitable" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "notExhibitableAt" TIMESTAMP(3);
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "notExhibitableById" TEXT;

CREATE INDEX IF NOT EXISTS "Product_notExhibitable_idx" ON "Product"("notExhibitable");

DO $$ BEGIN
    ALTER TABLE "Product" ADD CONSTRAINT "Product_notExhibitableById_fkey" FOREIGN KEY ("notExhibitableById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
