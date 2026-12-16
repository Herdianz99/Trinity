// Helpers PUROS de cálculo de precios/brecha. Sin dependencias de Nest ni Prisma.
// Centralizan la fórmula que antes estaba duplicada en ~13 servicios.

export function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export const IVA_RATE_BY_TYPE: Record<string, number> = {
  EXEMPT: 0,
  REDUCED: 0.08,
  GENERAL: 0.16,
  SPECIAL: 0.31,
};

/**
 * Quita el IVA de un precio que ya incluye IVA y lo redondea a 2 decimales.
 * Ej: GEN00003 a $9.40 con IVA GENERAL (16%) -> round2(9.40 / 1.16) = $8.10.
 * Para artículos EXEMPT (0%) devuelve el mismo precio redondeado a 2 decimales.
 */
export function stripIvaUnitPrice(priceWithIva: number, ivaType: string): number {
  const rate = IVA_RATE_BY_TYPE[ivaType] || 0;
  if (rate <= 0) return round2(priceWithIva);
  return round2(priceWithIva / (1 + rate));
}

export interface InvoiceLineCalcInput {
  priceWithIva: number;
  productIvaType: string;
  quantity: number;
  discountPct: number;
  exchangeRate: number;
  excludeIva: boolean;
  serieIsVatExempt: boolean;
}

export interface InvoiceLineCalcResult {
  effectiveIvaType: string;
  baseUnitPrice: number;
  unitPriceBs: number;
  unitPriceWithoutIva: number;
  unitPriceWithoutIvaBs: number;
  lineSubtotal: number;
  ivaAmount: number;
  totalUsd: number;
  lineSubtotalBs: number;
  lineIvaBs: number;
  lineTotalBs: number;
}

/**
 * Calcula los montos USD/Bs de una línea de factura.
 * - Cuando `excludeIva === true`, el precio unitario neto se redondea a 2 decimales
 *   (`stripIvaUnitPrice`) para que `precioUnitario × cantidad` cuadre exacto al centavo
 *   con lo mostrado en el POS, y la línea queda `EXEMPT` con IVA = 0.
 * - Cuando `excludeIva === false`, conserva exactamente la fórmula histórica de Trinity.
 */
export function computeInvoiceLineTotals(args: InvoiceLineCalcInput): InvoiceLineCalcResult {
  const originalIvaRate = IVA_RATE_BY_TYPE[args.productIvaType] || 0;
  const ivaMultiplier = 1 + originalIvaRate;
  const effectiveIvaType =
    args.excludeIva || args.serieIsVatExempt ? 'EXEMPT' : args.productIvaType;
  const ivaRate = IVA_RATE_BY_TYPE[effectiveIvaType] || 0;

  const baseUnitPrice = args.excludeIva
    ? stripIvaUnitPrice(args.priceWithIva, args.productIvaType)
    : args.priceWithIva / ivaMultiplier;

  const discountMultiplier = 1 - (args.discountPct || 0) / 100;
  const discountedBasePrice = baseUnitPrice * discountMultiplier;
  const lineSubtotal = discountedBasePrice * args.quantity;
  const ivaAmount = lineSubtotal * ivaRate;

  // Bs driven: calcular desde subtotal Bs redondeado para cuadrar con impresora fiscal
  const lineSubtotalBs = round2(lineSubtotal * args.exchangeRate);
  const lineIvaBs = round2(lineSubtotalBs * ivaRate);
  const lineTotalBs = round2(lineSubtotalBs + lineIvaBs);
  const unitPriceBs = round2(baseUnitPrice * args.exchangeRate);

  return {
    effectiveIvaType,
    baseUnitPrice,
    unitPriceBs,
    unitPriceWithoutIva: baseUnitPrice,
    unitPriceWithoutIvaBs: unitPriceBs,
    lineSubtotal,
    ivaAmount,
    totalUsd: lineSubtotal + ivaAmount,
    lineSubtotalBs,
    lineIvaBs,
    lineTotalBs,
  };
}

/**
 * Brecha efectiva a aplicar a un producto.
 * Regla: si el producto no lleva brecha -> 0; si la categoría raíz tiene brecha>0 -> esa; si no -> la global.
 */
export function resolveBregaPct(args: {
  bregaApplies: boolean;
  categoryBregaPct: number; // brecha de la categoría RAÍZ del producto (0 si no tiene / no aplica)
  bregaGlobalPct: number;
}): number {
  if (!args.bregaApplies) return 0;
  return args.categoryBregaPct > 0 ? args.categoryBregaPct : (args.bregaGlobalPct || 0);
}

/** Costo efectivo = costo + brecha (para márgenes y reportes). NO incluye ganancia ni IVA. */
export function effectiveCost(costUsd: number, bregaPct: number): number {
  return costUsd * (1 + bregaPct / 100);
}

/** Precios de venta detal/mayor a partir del costo, brecha, ganancias y el multiplicador de IVA ya resuelto. */
export function computeSellingPrices(args: {
  costUsd: number;
  gananciaPct: number;
  gananciaMayorPct: number;
  ivaMultiplier: number;
  bregaPct: number;
}): { priceDetal: number; priceMayor: number } {
  const base = args.costUsd * (1 + args.bregaPct / 100);
  return {
    priceDetal: round2(base * (1 + args.gananciaPct / 100) * args.ivaMultiplier),
    priceMayor: round2(base * (1 + args.gananciaMayorPct / 100) * args.ivaMultiplier),
  };
}

export interface ForcedBregaPriceInput {
  basePrice: number; // precio actual con IVA (ej. priceDetal o priceMayor del catálogo)
  costUsd: number;
  gananciaPct: number;
  gananciaMayorPct: number;
  priceType?: 'DETAL' | 'MAYOR';
  ivaType: string;
  manualPrice: boolean;
  isService: boolean;
  bregaApplies: boolean;
  categoryBregaPct: number; // brecha de la categoría RAÍZ del producto (0 si no tiene)
  bregaGlobalPct: number;
}

export interface ForcedBregaPriceResult {
  priceWithBrega: number;
  appliedExtraBregaPct: number; // > 0 solo cuando el producto NO tenía brecha y se le forzó ahora
  effectiveBregaPct: number; // brecha efectiva total del producto (su brecha real o la forzada)
}

/**
 * Calcula el precio con brecha forzada en el POS (opción "Agregar brecha" en cajas fiscales).
 * - Si el producto YA tiene brecha (`bregaApplies === true`): NO duplica brecha; devuelve `basePrice` intacto.
 * - Si es un servicio (`isService === true`): NO aplica brecha; devuelve `basePrice` intacto.
 * - Si NO tiene brecha: resuelve la brecha de su categoría raíz (si > 0) o la global de la empresa:
 *   - Producto por fórmula (`!manualPrice && costUsd > 0`): recalcula con `computeSellingPrices` (Detal o Mayor).
 *   - Producto con precio manual (`manualPrice` o `costUsd <= 0`): `round2(basePrice * (1 + bregaPct / 100))`.
 */
export function computePriceWithForcedBrega(
  args: ForcedBregaPriceInput,
): ForcedBregaPriceResult {
  const originalBregaPct = resolveBregaPct({
    bregaApplies: args.bregaApplies,
    categoryBregaPct: args.categoryBregaPct,
    bregaGlobalPct: args.bregaGlobalPct,
  });

  if (args.isService || args.bregaApplies) {
    return {
      priceWithBrega: round2(args.basePrice),
      appliedExtraBregaPct: 0,
      effectiveBregaPct: originalBregaPct,
    };
  }

  const forcedBregaPct = resolveBregaPct({
    bregaApplies: true,
    categoryBregaPct: args.categoryBregaPct,
    bregaGlobalPct: args.bregaGlobalPct,
  });

  if (forcedBregaPct <= 0) {
    return {
      priceWithBrega: round2(args.basePrice),
      appliedExtraBregaPct: 0,
      effectiveBregaPct: 0,
    };
  }

  let priceWithBrega: number;
  if (!args.manualPrice && args.costUsd > 0) {
    const ivaMultiplier = 1 + (IVA_RATE_BY_TYPE[args.ivaType] || 0);
    const prices = computeSellingPrices({
      costUsd: args.costUsd,
      gananciaPct: args.gananciaPct,
      gananciaMayorPct: args.gananciaMayorPct,
      ivaMultiplier,
      bregaPct: forcedBregaPct,
    });
    priceWithBrega = args.priceType === 'MAYOR' ? prices.priceMayor : prices.priceDetal;
  } else {
    priceWithBrega = round2(args.basePrice * (1 + forcedBregaPct / 100));
  }

  return {
    priceWithBrega,
    appliedExtraBregaPct: forcedBregaPct,
    effectiveBregaPct: forcedBregaPct,
  };
}

/**
 * % de ganancia detal efectivo sobre el costo con brecha (fuente única de verdad para la alerta
 * de utilidad mínima en Dashboard, Ajuste de Precios y reportes de utilidad).
 *
 * - Si `costUsd <= 0`: retorna `null` (no evaluable).
 * - Si `manualPrice === false`: retorna `gananciaPct` configurado.
 * - Si `manualPrice === true`: deriva el % real implícito a partir de `(priceDetal / IVA) / costoEfectivo - 1`.
 */
export function effectiveGananciaDetalPct(args: {
  costUsd: number;
  priceDetal: number;
  gananciaPct: number;
  manualPrice: boolean;
  ivaMultiplier: number;
  bregaPct: number;
}): number | null {
  if (args.costUsd <= 0) return null;
  if (!args.manualPrice) return args.gananciaPct;
  const effCost = effectiveCost(args.costUsd, args.bregaPct);
  if (effCost <= 0) return null;
  const iva = args.ivaMultiplier > 0 ? args.ivaMultiplier : 1;
  const priceNoIva = args.priceDetal / iva;
  return ((priceNoIva / effCost) - 1) * 100;
}

/**
 * Determina si un producto cae bajo el umbral configurado de utilidad mínima.
 * Con `thresholdPct <= 0` la alerta está desactivada (siempre false).
 */
export function isBelowMinGanancia(
  effectivePct: number | null,
  thresholdPct: number,
): boolean {
  if (thresholdPct <= 0 || effectivePct === null) return false;
  // Tolerancia mínima de redondeo (1e-4) para no disparar falsos positivos en 40.00% exacto.
  return effectivePct < thresholdPct - 1e-4;
}
