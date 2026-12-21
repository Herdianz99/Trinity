// Motor puro para "Articulos pendientes por exhibir" (/exhibition/pendientes).
// Sin dependencias de Nest ni Prisma — testeable directamente con node.

export type PendingSalesWindow = 'since_purchase' | '30d' | '60d' | '90d';
export type PendingSortMode = 'priority' | 'oldest' | 'least_sold';
export type PendingUrgency = 'critical' | 'warning' | 'normal' | 'none';

export interface PendingExhibitionItem {
  id: string;
  code: string;
  name: string;
  barcode: string | null;
  supplierRef: string | null;
  warehouseLocation: string | null;
  totalStock: number;
  priceDetal: number;
  categoryId: string | null;
  categoryName: string | null;
  brandId: string | null;
  brandName: string | null;
  printAreaId: string | null;
  printAreaName: string | null;
  lastPurchaseAt: string | null; // ISO
  lastPurchaseYmd: string | null; // YYYY-MM-DD (Caracas)
  lastPurchaseRef: string | null;
  lastPurchaseQty: number | null;
  daysSincePurchase: number | null;
  urgency: PendingUrgency;
  unitsSold: number;
  everExhibited: boolean;
}

export interface PendingExhibitionSummary {
  total: number;
  zeroSales: number;
  over15Days: number;
  over30Days: number;
  totalStockUnits: number;
}

export interface PrintAreaOption {
  id: string;
  name: string;
  isDefault: boolean;
  excludedByDefault: boolean;
  pendingCount: number;
}

/**
 * Normaliza un nombre de zona/área: minúsculas, sin acentos ni signos raros, espacios colapsados.
 */
export function normalizeAreaName(name: string): string {
  return String(name ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Detecta zonas que normalmente no se exhiben por defecto (ej. "Despacho Externo").
 */
export function isDefaultExcludedPrintAreaName(name: string): boolean {
  const norm = normalizeAreaName(name);
  return norm.includes('despacho externo');
}

/**
 * Resuelve el área de impresión efectiva igual que `buildPrintAreaGroups` en comandas:
 * usa el área de la categoría si existe; si no, cae al área por defecto.
 */
export function resolveProductPrintAreaId(
  categoryPrintAreaId: string | null | undefined,
  fallbackPrintAreaId: string | null | undefined,
): string | null {
  return categoryPrintAreaId || fallbackPrintAreaId || null;
}

/**
 * Diferencia en días calendario entre dos fechas YYYY-MM-DD (Caracas).
 * Nunca devuelve negativo (si `fromYmd > toYmd`, devuelve 0).
 */
export function calendarDaysBetweenYmd(fromYmd: string, toYmd: string): number {
  const [fy, fm, fd] = fromYmd.split('-').map(Number);
  const [ty, tm, td] = toYmd.split('-').map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  const diff = Math.floor((toUtc - fromUtc) / 86400000);
  return diff > 0 ? diff : 0;
}

/**
 * Semáforo visual de antigüedad sin exhibir:
 * - >= 30 días: critical (rojo)
 * - 15..29 días: warning (ámbar)
 * - 0..14 días: normal
 * - null (sin compra registrada): none
 */
export function classifyPendingUrgency(daysSincePurchase: number | null): PendingUrgency {
  if (daysSincePurchase === null) return 'none';
  if (daysSincePurchase >= 30) return 'critical';
  if (daysSincePurchase >= 15) return 'warning';
  return 'normal';
}

function compareDaysDescNullLast(a: number | null, b: number | null): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return b - a;
}

/**
 * Ordena los artículos pendientes según el criterio elegido:
 * - `priority` (default): primero 0 ventas ordenados por más días desde compra (null al final),
 *   desempate mayor existencia; luego >0 ventas de menor a mayor venta y más días.
 * - `oldest`: más días desde compra (null al final), desempate menos ventas.
 * - `least_sold`: menos ventas primero, desempate más días desde compra (null al final).
 */
export function sortPendingItems<
  T extends Pick<PendingExhibitionItem, 'unitsSold' | 'daysSincePurchase' | 'totalStock' | 'name'>,
>(items: T[], sortMode: PendingSortMode): T[] {
  return [...items].sort((a, b) => {
    if (sortMode === 'oldest') {
      const d = compareDaysDescNullLast(a.daysSincePurchase, b.daysSincePurchase);
      if (d !== 0) return d;
      if (a.unitsSold !== b.unitsSold) return a.unitsSold - b.unitsSold;
      if (b.totalStock !== a.totalStock) return b.totalStock - a.totalStock;
      return a.name.localeCompare(b.name, 'es');
    }

    if (sortMode === 'least_sold') {
      if (a.unitsSold !== b.unitsSold) return a.unitsSold - b.unitsSold;
      const d = compareDaysDescNullLast(a.daysSincePurchase, b.daysSincePurchase);
      if (d !== 0) return d;
      if (b.totalStock !== a.totalStock) return b.totalStock - a.totalStock;
      return a.name.localeCompare(b.name, 'es');
    }

    // 'priority': 0 ventas + más antiguos arriba; luego >0 ventas de menor a mayor
    const aZero = a.unitsSold <= 0 ? 0 : 1;
    const bZero = b.unitsSold <= 0 ? 0 : 1;
    if (aZero !== bZero) return aZero - bZero;

    if (aZero === 0) {
      // Ambos con 0 ventas: más días sin exhibir primero (con compra antes que sin compra)
      const d = compareDaysDescNullLast(a.daysSincePurchase, b.daysSincePurchase);
      if (d !== 0) return d;
      if (b.totalStock !== a.totalStock) return b.totalStock - a.totalStock;
      return a.name.localeCompare(b.name, 'es');
    }

    // Ambos con ventas > 0: menos vendidos primero, luego más antiguos
    if (a.unitsSold !== b.unitsSold) return a.unitsSold - b.unitsSold;
    const d = compareDaysDescNullLast(a.daysSincePurchase, b.daysSincePurchase);
    if (d !== 0) return d;
    if (b.totalStock !== a.totalStock) return b.totalStock - a.totalStock;
    return a.name.localeCompare(b.name, 'es');
  });
}

/**
 * Calcula KPIs sobre la base filtrada (antes de aplicar los filtros rápidos de las tarjetas).
 */
export function summarizePendingItems(
  items: Pick<PendingExhibitionItem, 'unitsSold' | 'daysSincePurchase' | 'totalStock'>[],
): PendingExhibitionSummary {
  let zeroSales = 0;
  let over15Days = 0;
  let over30Days = 0;
  let totalStockUnits = 0;

  for (const item of items) {
    if (item.unitsSold <= 0) zeroSales++;
    if (item.daysSincePurchase !== null) {
      if (item.daysSincePurchase >= 15) over15Days++;
      if (item.daysSincePurchase >= 30) over30Days++;
    }
    totalStockUnits += item.totalStock;
  }

  return {
    total: items.length,
    zeroSales,
    over15Days,
    over30Days,
    totalStockUnits: Math.round(totalStockUnits * 100) / 100,
  };
}

/**
 * Aplica filtros rápidos (`zeroSalesOnly`, `minDays`) sin mutar el arreglo original.
 */
export function filterPendingQuick<
  T extends Pick<PendingExhibitionItem, 'unitsSold' | 'daysSincePurchase'>,
>(
  items: T[],
  opts: { zeroSalesOnly?: boolean; minDays?: number },
): T[] {
  return items.filter((item) => {
    if (opts.zeroSalesOnly && item.unitsSold > 0) return false;
    if (opts.minDays && opts.minDays > 0) {
      if (item.daysSincePurchase === null || item.daysSincePurchase < opts.minDays) {
        return false;
      }
    }
    return true;
  });
}
