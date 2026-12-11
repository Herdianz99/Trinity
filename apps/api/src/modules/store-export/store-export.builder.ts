// Lógica PURA del snapshot de la tienda: sin NestJS, sin Prisma, sin Spaces.
// Testeable en aislamiento (ver _verify-store-export.ts).
import { pickComplements, type ComplementRule } from './store-complements';

const LOW_STOCK_THRESHOLD = 5; // "pocas unidades" si stock libre <= este valor

export type StockStatus = 'disponible' | 'pocas' | 'agotado';

export interface StoreProduct {
  slug: string;
  code: string;
  name: string;
  description: string;
  priceUsd: number;
  priceBs: number;
  stockStatus: StockStatus;
  image: string | null; // foto principal (compatibilidad + tarjeta)
  thumb: string | null;
  images: string[]; // galería completa (principal primero); [] si no tiene fotos
  categorySlug: string | null;
  brandSlug: string | null;
  featured: boolean;
  offer: boolean; // isOnSale en Trinity: producto marcado "en oferta"
  keywords: string; // sinonimos de busqueda activos ("cabilla, 3/8"); el buscador de la tienda puede usarlos
  sold90: number; // facturas de los ultimos 90 dias (la tienda ordena por "mas vendidos")
  complements?: string[]; // codigos para "Tambien te puede servir" (reglas de venta cruzada); solo si hay
}

/** Forma cruda de producto que espera el builder (subset del select de Prisma). */
export interface RawProduct {
  code: string;
  name: string;
  description: string | null;
  searchKeywords: string;
  priceDetal: number;
  storeFeatured: boolean;
  isOnSale: boolean;
  primaryImageThumbUrl: string | null;
  primaryImageMediumUrl: string | null;
  images: string[]; // URLs medium de todas las fotos (principal primero), ya resueltas a CDN
  category: { name: string } | null;
  brand: { name: string } | null;
  stock: { quantity: number }[]; // solo almacenes que cuentan para la venta
  reservedQty: number; // apartado en facturas en espera (no se puede vender por la tienda)
  sold90: number;
}

/** Banner de tienda ya listo para el snapshot (imageKey resuelto a URL de CDN). */
export interface ExportBanner {
  id: string;
  placement: string; // 'HERO' | 'PROMO'
  title: string;
  subtitle: string | null;
  tag: string | null;
  imageUrl: string | null;
  imageOnly?: boolean;
  linkUrl: string | null;
  linkLabel: string | null;
  order: number;
}

export interface StorePayment {
  pagoMovil: { bank: string; rif: string; phone: string } | null;
}

export interface SnapshotBuild {
  catalog: { generatedAt: string; rate: number; products: StoreProduct[] };
  meta: {
    generatedAt: string;
    rate: number;
    categories: { slug: string; name: string; productCount: number; icon: string | null }[];
    brands: { slug: string; name: string; productCount: number; logo: string | null; banner: string | null }[];
    banners: ExportBanner[];
    // Datos de Pago Movil para el checkout (null = la tienda usa los suyos por defecto).
    payment?: StorePayment | null;
  };
  summary: { products: number; categories: number; brands: number; banners: number; generatedAt: string };
}

/** Convierte texto a slug: minúsculas, sin acentos, no-alfanumérico → guion. */
export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // quita acentos (combining diacritics)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

/**
 * Construye los payloads del snapshot (catalog.json + meta.json) a partir de los
 * productos ya consultados. Función PURA (sin BD ni Spaces) → testeable en aislamiento.
 */
export function buildSnapshotData(
  products: RawProduct[],
  rate: number,
  generatedAt: string,
  banners: ExportBanner[] = [],
  catIcons: Record<string, string | null> = {}, // nombre de categoría → emoji
  brandLogos: Record<string, string | null> = {}, // nombre de marca → URL de CDN
  complementRules: ComplementRule[] = [], // reglas ACTIVAS de venta cruzada ya resueltas a codigos
  brandBanners: Record<string, string | null> = {}, // nombre de marca → URL de CDN del banner
): SnapshotBuild {
  // Slugs de categoría/marca con dedupe determinista.
  const catSlugs = new Map<string, string>(); // name -> slug
  const brandSlugs = new Map<string, string>();
  const used = new Set<string>();
  const uniqueSlug = (base: string): string => {
    let s = base || 'x';
    let n = 2;
    while (used.has(s)) s = `${base}-${n++}`;
    used.add(s);
    return s;
  };
  const catCount = new Map<string, number>();
  const brandCount = new Map<string, number>();

  const storeProducts: StoreProduct[] = products.map((p) => {
    // Mismo criterio que el chatbot: existencia en almacenes de venta menos lo apartado en facturas en espera.
    const free = p.stock.reduce((sum, s) => sum + s.quantity, 0) - (p.reservedQty || 0);
    const stockStatus: StockStatus =
      free <= 0 ? 'agotado' : free <= LOW_STOCK_THRESHOLD ? 'pocas' : 'disponible';

    let categorySlug: string | null = null;
    if (p.category?.name) {
      if (!catSlugs.has(p.category.name)) {
        catSlugs.set(p.category.name, uniqueSlug(slugify(p.category.name)));
      }
      categorySlug = catSlugs.get(p.category.name)!;
      catCount.set(categorySlug, (catCount.get(categorySlug) || 0) + 1);
    }
    let brandSlug: string | null = null;
    if (p.brand?.name) {
      if (!brandSlugs.has(p.brand.name)) {
        brandSlugs.set(p.brand.name, uniqueSlug(slugify(p.brand.name)));
      }
      brandSlug = brandSlugs.get(p.brand.name)!;
      brandCount.set(brandSlug, (brandCount.get(brandSlug) || 0) + 1);
    }

    return {
      slug: `${slugify(p.name)}-${p.code.toLowerCase()}`,
      code: p.code,
      name: p.name,
      description: p.description ?? '',
      priceUsd: p.priceDetal,
      priceBs: Math.round(p.priceDetal * rate * 100) / 100,
      stockStatus,
      image: p.primaryImageMediumUrl ?? p.images[0] ?? null,
      thumb: p.primaryImageThumbUrl ?? null,
      images: p.images,
      categorySlug,
      brandSlug,
      featured: p.storeFeatured,
      offer: p.isOnSale,
      keywords: p.searchKeywords,
      sold90: p.sold90 || 0,
    };
  });

  const complements = pickComplements(
    storeProducts.map((p) => ({ code: p.code, name: p.name, available: p.stockStatus !== 'agotado', sold90: p.sold90 })),
    complementRules,
  );
  for (const p of storeProducts) {
    const c = complements.get(p.code);
    if (c) p.complements = c;
  }

  const categories = Array.from(catSlugs.entries()).map(([name, slug]) => ({
    slug,
    name,
    productCount: catCount.get(slug) || 0,
    icon: catIcons[name] ?? null,
  }));
  const brands = Array.from(brandSlugs.entries()).map(([name, slug]) => ({
    slug,
    name,
    productCount: brandCount.get(slug) || 0,
    logo: brandLogos[name] ?? null,
    banner: brandBanners[name] ?? null,
  }));

  return {
    catalog: { generatedAt, rate, products: storeProducts },
    meta: { generatedAt, rate, categories, brands, banners },
    summary: {
      products: storeProducts.length,
      categories: categories.length,
      brands: brands.length,
      banners: banners.length,
      generatedAt,
    },
  };
}
