-- Agregar ubicacion fisica del producto (en ficha del articulo)
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "location" TEXT;
