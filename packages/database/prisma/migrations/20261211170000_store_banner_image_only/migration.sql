-- Modo "solo imagen" en banners de tienda online (sin textos, botones ni overlay oscuro)
ALTER TABLE "StoreBanner" ADD COLUMN IF NOT EXISTS "imageOnly" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "StoreBanner" ALTER COLUMN "title" SET DEFAULT '';
