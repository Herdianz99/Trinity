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

/** Roles autorizados para usar "Quitar IVA" en el POS cuando la empresa lo habilita. */
export function canRoleExcludeIva(role: string): boolean {
  return role === 'ADMIN' || role === 'SUPERVISOR' || role === 'CASHIER';
}
