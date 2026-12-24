// Helpers PUROS del Fondo diferencial (acumulador de brecha y ajuste por pago en divisa).
// Sin dependencias de NestJS ni Prisma; fuente unica de verdad para DashboardService.getProfit()
// y ReportsService.profitMargin() para garantizar cuadre exacto al centavo.

export interface DifferentialFundSummary {
  /** Brecha acumulada en las ventas del periodo, neta de devoluciones (USD). */
  generatedUsd: number;
  /** Descuento por pago en divisa absorbido por el fondo, neto de devoluciones (USD). */
  divisaDiscountUsd: number;
  /** Saldo neto del Fondo diferencial antes de pagos financieros: generatedUsd - divisaDiscountUsd (USD). */
  netUsd: number;
  /** Pagos reales a CxP de proveedores financieros en el periodo (USD, excluye cruces sin metodo). */
  financialPaidUsd?: number;
  /** Cantidad de pagos aplicados a CxP de proveedores financieros en el periodo. */
  financialPaidCount?: number;
  /** Saldo restante del Fondo diferencial tras descontar los pagos financieros (netUsd - financialPaidUsd). */
  remainingAfterFinancialUsd?: number;
}

export interface InvoicePaymentSlice {
  amountUsd: number;
  isDivisa: boolean;
}

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Calcula la fraccion (0..1) del total efectivo de la factura que se cobro en divisa.
 * Replica la formula oficial de base IGTF en InvoicesService.pay():
 *   divisaApplied = max(0, min(divisaRaw, effectiveTotal - nonDivisaRaw))
 * lo cual descuenta automaticamente cualquier vuelto entregado cuando el cliente paga con
 * un billete mayor al total de la factura.
 */
export function computeInvoiceDivisaShare(args: {
  totalUsd: number;
  igtfUsd?: number;
  payments: InvoicePaymentSlice[];
}): number {
  const effectiveTotal = Math.max(0, (args.totalUsd || 0) - (args.igtfUsd || 0));
  if (effectiveTotal <= 0.01 || !args.payments || args.payments.length === 0) {
    return 0;
  }

  let divisaRaw = 0;
  let nonDivisaRaw = 0;
  for (const p of args.payments) {
    const amt = p.amountUsd || 0;
    if (amt <= 0) continue;
    if (p.isDivisa) divisaRaw += amt;
    else nonDivisaRaw += amt;
  }

  if (divisaRaw <= 0) return 0;

  const divisaApplied = Math.max(0, Math.min(divisaRaw, effectiveTotal - nonDivisaRaw));
  const share = divisaApplied / effectiveTotal;
  if (share <= 0) return 0;
  if (share >= 1) return 1;
  return share;
}

/**
 * Calcula los USD de brecha contenidos en el costo efectivo guardado de una linea de factura
 * (o de devolucion NCV).
 *
 * Dado que `costUsd` ya incluye brecha (`costBase * (1 + bregaPct / 100)`):
 *   baseCostUnit = costUsd / (1 + bregaPct / 100)
 *   brechaUsd    = (costUsd - baseCostUnit) * quantity
 */
export function computeLineBrechaUsd(args: {
  costUsd: number;
  quantity: number;
  bregaPct: number;
}): number {
  const cost = args.costUsd || 0;
  const qty = args.quantity || 0;
  const pct = args.bregaPct || 0;
  if (cost <= 0 || qty <= 0 || pct <= 0) return 0;

  const baseCostUnit = cost / (1 + pct / 100);
  return Math.max(0, (cost - baseCostUnit) * qty);
}

/**
 * Calcula los USD (netos de IVA) del descuento de una linea que absorbe el Fondo diferencial.
 *
 * Reglas:
 * - Solo aplica si la empresa configuro `divisaDiscountPct > 0` (opt-in).
 * - Solo aplica si la linea tuvo `discountPct > 0` y la factura tuvo pago en divisa (`divisaShare > 0`).
 * - Aplica incluso a articulos sin brecha: el Fondo diferencial es una bolsa comun del periodo.
 * - Si el descuento supera el tope configurado (ej. 13% = 10% divisa + 3% cashback), solo
 *   absorbe `min(discountPct, divisaDiscountPct)` (10%); el exceso (3%) sigue saliendo de utilidad.
 * - En pagos mixtos (divisa + Bs), absorbe proporcionalmente a `divisaShare`.
 */
export function computeLineDivisaDiscountAbsorbedUsd(args: {
  revenueNet: number;
  discountPct: number;
  divisaDiscountPct: number;
  divisaShare: number;
}): number {
  const revNet = args.revenueNet || 0;
  const discPct = args.discountPct || 0;
  const capPct = args.divisaDiscountPct || 0;
  const share = args.divisaShare || 0;

  if (revNet <= 0 || discPct <= 0 || discPct >= 100 || capPct <= 0 || share <= 0) {
    return 0;
  }

  const clampedShare = Math.min(1, Math.max(0, share));
  const revenueBeforeDisc = revNet / (1 - discPct / 100);
  const absorbedPct = Math.min(discPct, capPct);
  return revenueBeforeDisc * (absorbedPct / 100) * clampedShare;
}

/**
 * Construye el resumen redondeado del Fondo diferencial a partir de los acumulados crudos
 * de ventas y devoluciones del periodo.
 */
export function buildDifferentialFundSummary(args: {
  salesBrechaUsd: number;
  returnsBrechaUsd: number;
  salesDivisaDiscountUsd: number;
  returnsDivisaDiscountUsd: number;
}): DifferentialFundSummary {
  const generatedRaw = (args.salesBrechaUsd || 0) - (args.returnsBrechaUsd || 0);
  const divisaDiscountRaw =
    (args.salesDivisaDiscountUsd || 0) - (args.returnsDivisaDiscountUsd || 0);
  const netRaw = generatedRaw - divisaDiscountRaw;

  return {
    generatedUsd: round2(generatedRaw),
    divisaDiscountUsd: round2(divisaDiscountRaw),
    netUsd: round2(netRaw),
  };
}

/**
 * Incorpora los pagos reales a CxP de proveedores financieros al resumen del Fondo diferencial
 * para mostrar cuanto genero el fondo, cuanto se pago de CxP financieras y cuanto queda disponible.
 */
export function applyFinancialPaymentsToFund(
  fund: DifferentialFundSummary,
  financialPaidUsd: number,
  financialPaidCount = 0,
): DifferentialFundSummary {
  const paid = round2(Math.max(0, financialPaidUsd || 0));
  const count = Math.max(0, Math.floor(financialPaidCount || 0));
  return {
    ...fund,
    financialPaidUsd: paid,
    financialPaidCount: count,
    remainingAfterFinancialUsd: round2(fund.netUsd - paid),
  };
}
