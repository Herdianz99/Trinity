// Motor puro para "Impacto en ventas post-exhibicion" (/exhibition/reporte?tab=impacto).
// Sin dependencias de Nest ni Prisma — testeable directamente con node.

export type ExhibitionImpactOutcome = 'SOLD_OUT' | 'TOOK_OFF' | 'SOLD' | 'NO_SALES';
export type ExhibitionImpactFilterOutcome =
  | 'ALL'
  | 'REACTIVATED'
  | ExhibitionImpactOutcome;
export type ExhibitionImpactSortMode =
  | 'impact'
  | 'sales_desc'
  | 'placed_desc'
  | 'days_before_desc';

export interface ExhibitionImpactItem {
  id: string;
  code: string;
  name: string;
  supplierRef: string | null;
  categoryId: string | null;
  categoryName: string | null;
  brandName: string | null;
  priceDetal: number;
  currentStock: number;
  isExhibited: boolean;
  exhibitionLocation: string | null;
  placedAt: string; // ISO
  placedYmd: string; // YYYY-MM-DD Caracas
  placedById: string | null;
  placedByName: string | null;
  lastPurchaseBeforeYmd: string | null;
  daysBeforeExhibition: number | null;
  unitsSoldBefore: number;
  daysAfterExhibition: number;
  unitsSoldAfter: number;
  salesUsdAfter: number;
  outcome: ExhibitionImpactOutcome;
  isRecent: boolean; // < 7 dias exhibido
}

export interface ExhibitionImpactSummary {
  total: number;
  soldOut: number;
  tookOff: number;
  sold: number;
  noSales: number;
  zeroBeforeTotal: number;
  zeroBeforeReactivated: number;
  reactivationRatePct: number;
  totalUnitsSoldAfter: number;
  totalSalesUsdAfter: number;
}

export interface ExhibitionImpactQuickFilter {
  zeroSalesBeforeOnly?: boolean;
  minDaysBefore?: number;
  outcome?: ExhibitionImpactFilterOutcome;
  categoryId?: string;
  placedById?: string;
  search?: string;
}

export const RECENT_EXHIBITION_DAYS = 7;

export function classifyImpactOutcome(args: {
  unitsSoldBefore: number;
  unitsSoldAfter: number;
  currentStock: number;
}): ExhibitionImpactOutcome {
  if (args.unitsSoldAfter <= 0) return 'NO_SALES';
  if (args.currentStock <= 0) return 'SOLD_OUT';
  if (args.unitsSoldBefore <= 0) return 'TOOK_OFF';
  return 'SOLD';
}

export function isRecentExhibition(daysAfterExhibition: number): boolean {
  return daysAfterExhibition < RECENT_EXHIBITION_DAYS;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function summarizeImpactItems(
  items: Pick<
    ExhibitionImpactItem,
    'outcome' | 'unitsSoldBefore' | 'unitsSoldAfter' | 'salesUsdAfter'
  >[],
): ExhibitionImpactSummary {
  let soldOut = 0;
  let tookOff = 0;
  let sold = 0;
  let noSales = 0;
  let zeroBeforeTotal = 0;
  let zeroBeforeReactivated = 0;
  let totalUnitsSoldAfter = 0;
  let totalSalesUsdAfter = 0;

  for (const it of items) {
    if (it.outcome === 'SOLD_OUT') soldOut++;
    else if (it.outcome === 'TOOK_OFF') tookOff++;
    else if (it.outcome === 'SOLD') sold++;
    else noSales++;

    if (it.unitsSoldBefore <= 0) {
      zeroBeforeTotal++;
      if (it.unitsSoldAfter > 0) zeroBeforeReactivated++;
    }

    totalUnitsSoldAfter += it.unitsSoldAfter;
    totalSalesUsdAfter += it.salesUsdAfter;
  }

  const reactivationRatePct =
    zeroBeforeTotal > 0 ? round2((zeroBeforeReactivated / zeroBeforeTotal) * 100) : 0;

  return {
    total: items.length,
    soldOut,
    tookOff,
    sold,
    noSales,
    zeroBeforeTotal,
    zeroBeforeReactivated,
    reactivationRatePct,
    totalUnitsSoldAfter: round2(totalUnitsSoldAfter),
    totalSalesUsdAfter: round2(totalSalesUsdAfter),
  };
}

export function filterImpactItems<
  T extends Pick<
    ExhibitionImpactItem,
    | 'code'
    | 'name'
    | 'supplierRef'
    | 'categoryId'
    | 'categoryName'
    | 'brandName'
    | 'placedById'
    | 'unitsSoldBefore'
    | 'unitsSoldAfter'
    | 'daysBeforeExhibition'
    | 'outcome'
  >,
>(items: T[], opts: ExhibitionImpactQuickFilter): T[] {
  const q = (opts.search || '').trim().toLowerCase();
  const minDays = opts.minDaysBefore && opts.minDaysBefore > 0 ? opts.minDaysBefore : 0;
  const outcome = opts.outcome || 'ALL';

  return items.filter((it) => {
    if (opts.zeroSalesBeforeOnly && it.unitsSoldBefore > 0) return false;
    if (minDays > 0) {
      if (it.daysBeforeExhibition === null || it.daysBeforeExhibition < minDays) return false;
    }
    if (outcome !== 'ALL') {
      if (outcome === 'REACTIVATED') {
        // Venian con 0 ventas y vendieron despues (TOOK_OFF o SOLD_OUT que venia en 0)
        if (!(it.unitsSoldBefore <= 0 && it.unitsSoldAfter > 0)) return false;
      } else if (it.outcome !== outcome) {
        return false;
      }
    }
    if (opts.categoryId && it.categoryId !== opts.categoryId) return false;
    if (opts.placedById && it.placedById !== opts.placedById) return false;
    if (q) {
      const hay = `${it.code} ${it.name} ${it.supplierRef || ''} ${it.categoryName || ''} ${it.brandName || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

const OUTCOME_PRIORITY: Record<ExhibitionImpactOutcome, number> = {
  SOLD_OUT: 0,
  TOOK_OFF: 1,
  SOLD: 2,
  NO_SALES: 3,
};

function compareDaysDescNullLast(a: number | null, b: number | null): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return b - a;
}

export function sortImpactItems<
  T extends Pick<
    ExhibitionImpactItem,
    | 'outcome'
    | 'unitsSoldAfter'
    | 'salesUsdAfter'
    | 'placedAt'
    | 'daysBeforeExhibition'
    | 'name'
  >,
>(items: T[], sortMode: ExhibitionImpactSortMode = 'impact'): T[] {
  return [...items].sort((a, b) => {
    if (sortMode === 'sales_desc') {
      if (b.unitsSoldAfter !== a.unitsSoldAfter) return b.unitsSoldAfter - a.unitsSoldAfter;
      if (b.salesUsdAfter !== a.salesUsdAfter) return b.salesUsdAfter - a.salesUsdAfter;
      return a.name.localeCompare(b.name, 'es');
    }

    if (sortMode === 'placed_desc') {
      const p = b.placedAt.localeCompare(a.placedAt);
      if (p !== 0) return p;
      return a.name.localeCompare(b.name, 'es');
    }

    if (sortMode === 'days_before_desc') {
      const d = compareDaysDescNullLast(a.daysBeforeExhibition, b.daysBeforeExhibition);
      if (d !== 0) return d;
      if (b.unitsSoldAfter !== a.unitsSoldAfter) return b.unitsSoldAfter - a.unitsSoldAfter;
      return a.name.localeCompare(b.name, 'es');
    }

    // 'impact' (default): SOLD_OUT -> TOOK_OFF -> SOLD -> NO_SALES, luego mas ventas despues
    const pDiff = OUTCOME_PRIORITY[a.outcome] - OUTCOME_PRIORITY[b.outcome];
    if (pDiff !== 0) return pDiff;
    if (b.unitsSoldAfter !== a.unitsSoldAfter) return b.unitsSoldAfter - a.unitsSoldAfter;
    if (b.salesUsdAfter !== a.salesUsdAfter) return b.salesUsdAfter - a.salesUsdAfter;
    const d = compareDaysDescNullLast(a.daysBeforeExhibition, b.daysBeforeExhibition);
    if (d !== 0) return d;
    return a.name.localeCompare(b.name, 'es');
  });
}
