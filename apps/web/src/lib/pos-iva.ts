// Helpers puros para la opción "Quitar IVA" en el POS (espejo de apps/api/src/common/pricing.ts).

export const POS_IVA_RATES: Record<string, number> = {
  EXEMPT: 0,
  REDUCED: 0.08,
  GENERAL: 0.16,
  SPECIAL: 0.31,
};

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Quita el IVA de un precio con IVA incluido y lo redondea a 2 decimales.
 * Ej: $9.40 con IVA 16% -> $8.10.
 */
export function stripIvaUnitPrice(priceWithIva: number, ivaType: string): number {
  const rate = POS_IVA_RATES[ivaType] || 0;
  if (rate <= 0) return round2(priceWithIva);
  return round2(priceWithIva / (1 + rate));
}

/**
 * Convierte un precio neto sin IVA (ingresado manualmente mientras "Quitar IVA" está activo)
 * a su representación interna con IVA (6 decimales) para que:
 * - stripIvaUnitPrice(stored, ivaType) devuelva el monto neto exacto al centavo, y
 * - si el usuario desmarca "Quitar IVA", vea el precio equivalente con IVA.
 */
export function netToInternalPriceWithIva(netPrice: number, ivaType: string): number {
  const rate = POS_IVA_RATES[ivaType] || 0;
  if (rate <= 0) return round2(netPrice);
  return Number((netPrice * (1 + rate)).toFixed(6));
}

/** Roles en los que aplica el modo automático "Quitar IVA" / "Agregar brecha" cuando la empresa lo habilita. */
export function canRoleExcludeIva(role: string): boolean {
  return role === 'ADMIN' || role === 'SUPERVISOR' || role === 'CASHIER' || role === 'SELLER';
}

/** Únicamente ADMIN puede desactivar manualmente "Quitar IVA" o "Agregar brecha" en una factura puntual. */
export function canRoleTogglePosPriceMode(role: string): boolean {
  return role === 'ADMIN';
}

export interface CategoryBregaNode {
  id: string;
  parentId?: string | null;
  bregaPct?: number | null;
}

/**
 * Construye un mapa categoryId -> bregaPct de la categoría RAÍZ (espejo de buildCategoryBregaMap en backend).
 */
export function buildCategoryBregaLookup(categories: CategoryBregaNode[]): Map<string, number> {
  const byId = new Map<string, CategoryBregaNode>();
  for (const c of categories) byId.set(c.id, c);

  const map = new Map<string, number>();
  for (const c of categories) {
    let cur: CategoryBregaNode | undefined = c;
    const seen = new Set<string>();
    while (cur && cur.parentId && !seen.has(cur.id)) {
      seen.add(cur.id);
      cur = byId.get(cur.parentId);
    }
    map.set(c.id, Number(cur?.bregaPct || 0));
  }
  return map;
}

export interface PosForcedBregaInput {
  basePrice: number;
  costUsd?: number;
  gananciaPct?: number;
  gananciaMayorPct?: number;
  priceType?: 'DETAL' | 'MAYOR';
  ivaType: string;
  manualPrice?: boolean;
  isService?: boolean;
  bregaApplies?: boolean;
  categoryBregaPct?: number;
  bregaGlobalPct: number;
}

/**
 * Calcula el precio con brecha forzada en el POS (espejo exacto de computePriceWithForcedBrega en pricing.ts).
 * - Si ya tiene brecha (`bregaApplies !== false`) o es servicio (`isService === true`): devuelve `basePrice` intacto.
 * - Si no tiene brecha (`bregaApplies === false`): aplica la brecha de categoría raíz (> 0) o la global.
 */
export function computePosForcedBregaPrice(args: PosForcedBregaInput): {
  priceWithBrega: number;
  appliedExtraBregaPct: number;
} {
  if (args.isService || args.bregaApplies !== false) {
    return { priceWithBrega: round2(args.basePrice), appliedExtraBregaPct: 0 };
  }

  const forcedBregaPct =
    (args.categoryBregaPct || 0) > 0 ? Number(args.categoryBregaPct) : Number(args.bregaGlobalPct || 0);
  if (forcedBregaPct <= 0) {
    return { priceWithBrega: round2(args.basePrice), appliedExtraBregaPct: 0 };
  }

  const costUsd = Number(args.costUsd || 0);
  if (!args.manualPrice && costUsd > 0) {
    const ivaMult = 1 + (POS_IVA_RATES[args.ivaType] || 0);
    const gainPct = args.priceType === 'MAYOR' ? Number(args.gananciaMayorPct || 0) : Number(args.gananciaPct || 0);
    const priceWithBrega = round2(costUsd * (1 + forcedBregaPct / 100) * (1 + gainPct / 100) * ivaMult);
    return { priceWithBrega, appliedExtraBregaPct: forcedBregaPct };
  }

  return {
    priceWithBrega: round2(args.basePrice * (1 + forcedBregaPct / 100)),
    appliedExtraBregaPct: forcedBregaPct,
  };
}
