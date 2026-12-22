/**
 * Motor puro para cruce de artículos en tránsito (SupplierOrderItem PENDING)
 * y desglose del KPI "Quiebre de inventario".
 *
 * Compartido entre InventoryAnalysisService (/inventory/alerts) y DashboardService
 * (/dashboard, /dashboard/home) para garantizar paridad exacta 1:1.
 */

export const IN_TRANSIT_OVERDUE_DAYS = 30;
const CARACAS_TZ = 'America/Caracas';
const MS_PER_DAY = 86_400_000;

export interface PendingOrderLite {
  id: string;
  productId: string | null;
  supplierRef: string | null;
  quantityOrdered: number;
  orderedAt: Date | string;
  supplierId: string | null;
  supplierName: string | null;
  supplier?: { id: string; name: string } | null;
  observation: string | null;
}

export interface ProductTransitCandidate {
  id: string;
  code: string;
  supplierRef?: string | null;
  supplierId?: string | null;
  supplierName?: string | null;
}

export interface InTransitSummary {
  orderIds: string[];
  orderCount: number;
  totalQtyOrdered: number;
  oldestOrderedAt: string; // ISO
  daysInTransit: number;
  isOverdue: boolean; // daysInTransit >= 30
  supplierId: string | null;
  supplierName: string;
  observation: string | null;
}

export interface StockoutBreakdown {
  total: number;
  agotados: number;
  pct: number;
  sinPedir: number;
  pctSinPedir: number;
  enTransito: number;
  enTransitoVencidos: number;
}

export function normalizeMatchCode(value: string | null | undefined): string {
  return (value || '').trim().toUpperCase();
}

function toCaracasYmd(d: Date | string): string {
  if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
  const date = d instanceof Date ? d : new Date(d);
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: CARACAS_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

/**
 * Diferencia en días calendario Caracas entre `from` y `to` (nunca negativo).
 */
export function caracasCalendarDaysBetween(from: Date | string, to: Date | string = new Date()): number {
  const fromUtc = Date.parse(`${toCaracasYmd(from)}T00:00:00Z`);
  const toUtc = Date.parse(`${toCaracasYmd(to)}T00:00:00Z`);
  if (!Number.isFinite(fromUtc) || !Number.isFinite(toUtc)) return 0;
  return Math.max(0, Math.round((toUtc - fromUtc) / MS_PER_DAY));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Determina si un pedido PENDING corresponde a un producto dado,
 * usando la misma prioridad que PurchaseRequestsService.markReceivedFromBill():
 * 1) productId enlazado
 * 2) si no tiene productId, supplierRef del pedido == supplierRef o code del producto.
 */
export function orderMatchesProduct(order: PendingOrderLite, product: ProductTransitCandidate): boolean {
  if (order.productId) return order.productId === product.id;
  const orderRef = normalizeMatchCode(order.supplierRef);
  if (!orderRef) return false;
  const prodRef = normalizeMatchCode(product.supplierRef);
  if (prodRef && prodRef === orderRef) return true;
  const prodCode = normalizeMatchCode(product.code);
  return !!prodCode && prodCode === orderRef;
}

/**
 * Cruza eficientemente (O(P + O)) todos los pedidos PENDING contra los productos
 * activos no-servicio y devuelve un Map<productId, InTransitSummary>.
 */
export function matchPendingOrdersToProducts(
  products: ProductTransitCandidate[],
  pendingOrders: PendingOrderLite[],
  now: Date = new Date(),
  overdueDays: number = IN_TRANSIT_OVERDUE_DAYS,
): Map<string, InTransitSummary> {
  const result = new Map<string, InTransitSummary>();
  if (products.length === 0 || pendingOrders.length === 0) return result;

  // Índices para cruce O(1)
  const byId = new Map<string, ProductTransitCandidate>();
  const bySupplierRef = new Map<string, ProductTransitCandidate[]>();
  const byCode = new Map<string, ProductTransitCandidate>();

  for (const p of products) {
    byId.set(p.id, p);
    const code = normalizeMatchCode(p.code);
    if (code) byCode.set(code, p);
    const ref = normalizeMatchCode(p.supplierRef);
    if (ref) {
      const arr = bySupplierRef.get(ref);
      if (arr) arr.push(p);
      else bySupplierRef.set(ref, [p]);
    }
  }

  // Agrupar pedidos por producto encontrado
  const grouped = new Map<string, PendingOrderLite[]>();
  const pushOrder = (productId: string, order: PendingOrderLite) => {
    const arr = grouped.get(productId);
    if (arr) arr.push(order);
    else grouped.set(productId, [order]);
  };

  for (const order of pendingOrders) {
    if (order.productId) {
      if (byId.has(order.productId)) pushOrder(order.productId, order);
      continue;
    }
    const ref = normalizeMatchCode(order.supplierRef);
    if (!ref) continue;
    const refMatches = bySupplierRef.get(ref);
    if (refMatches && refMatches.length > 0) {
      for (const p of refMatches) pushOrder(p.id, order);
      continue;
    }
    const codeMatch = byCode.get(ref);
    if (codeMatch) pushOrder(codeMatch.id, order);
  }

  for (const [productId, orders] of grouped.entries()) {
    const product = byId.get(productId)!;
    // Ordenar del más antiguo al más reciente para tomar fecha base del atraso
    const sorted = [...orders].sort(
      (a, b) => new Date(a.orderedAt).getTime() - new Date(b.orderedAt).getTime(),
    );
    const oldest = sorted[0];
    const oldestDate = oldest.orderedAt instanceof Date ? oldest.orderedAt : new Date(oldest.orderedAt);
    const daysInTransit = caracasCalendarDaysBetween(oldestDate, now);

    const totalQtyOrdered = round2(
      sorted.reduce((sum, o) => sum + (Number.isFinite(o.quantityOrdered) ? o.quantityOrdered : 0), 0),
    );

    // Proveedor: preferir el del pedido más antiguo (real -> texto legado -> proveedor del producto)
    let supplierId: string | null = null;
    let supplierName: string | null = null;
    for (const o of sorted) {
      const name = o.supplier?.name?.trim() || o.supplierName?.trim() || null;
      if (name) {
        supplierId = o.supplier?.id || o.supplierId || null;
        supplierName = name;
        break;
      }
    }
    if (!supplierName) {
      supplierId = product.supplierId || null;
      supplierName = product.supplierName?.trim() || 'Sin proveedor';
    }

    // Observación: las observaciones únicas no vacías, más reciente primero
    const obsSet = new Set<string>();
    for (let i = sorted.length - 1; i >= 0; i--) {
      const obs = sorted[i].observation?.trim();
      if (obs) obsSet.add(obs);
    }
    const observation = obsSet.size > 0 ? Array.from(obsSet).join(' · ') : null;

    result.set(productId, {
      orderIds: sorted.map((o) => o.id),
      orderCount: sorted.length,
      totalQtyOrdered,
      oldestOrderedAt: oldestDate.toISOString(),
      daysInTransit,
      isOverdue: daysInTransit >= overdueDays,
      supplierId,
      supplierName,
      observation,
    });
  }

  return result;
}

/**
 * Calcula el desglose de quiebre de inventario manteniendo el % total principal
 * (agotados / total * 100) y separando sinPedir vs enTransito (y vencidos >= 30d).
 */
export function computeStockoutBreakdown(
  items: Array<{ currentStock: number; inTransit: InTransitSummary | null }>,
): StockoutBreakdown {
  const total = items.length;
  let agotados = 0;
  let sinPedir = 0;
  let enTransito = 0;
  let enTransitoVencidos = 0;

  for (const it of items) {
    if (it.currentStock <= 0) {
      agotados++;
      if (it.inTransit) {
        enTransito++;
        if (it.inTransit.isOverdue) enTransitoVencidos++;
      } else {
        sinPedir++;
      }
    }
  }

  return {
    total,
    agotados,
    pct: total > 0 ? Math.round((agotados / total) * 100) : 0,
    sinPedir,
    pctSinPedir: total > 0 ? Math.round((sinPedir / total) * 100) : 0,
    enTransito,
    enTransitoVencidos,
  };
}
