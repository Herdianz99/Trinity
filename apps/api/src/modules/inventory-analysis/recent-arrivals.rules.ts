// Motor puro de clasificacion y agregacion para "Mercancia recien llegada".
// Sin dependencias de Nest ni Prisma — testeable directamente con node.

export type ArrivalType = 'NEW' | 'RESTOCKED_OUT' | 'RESTOCK';

export interface ArrivalMovementInput {
  productId: string;
  quantity: number;
  stockAfter: number;
  createdAt: Date;
}

export interface ArrivalProductInput {
  id: string;
  code: string;
  name: string;
  createdAt: Date;
  priceDetal: number;
  isExhibited: boolean;
  exhibitedQuantity: number;
  notExhibitable?: boolean;
  categoryId: string | null;
  categoryName: string;
  brandName: string | null;
  currentStock: number;
}

export interface RecentArrivalItem {
  productId: string;
  code: string;
  name: string;
  categoryId: string | null;
  categoryName: string;
  brandName: string | null;
  arrivalType: ArrivalType;
  lastEntryAt: string; // ISO
  qtyEntered: number;
  currentStock: number;
  priceDetal: number;
  isExhibited: boolean;
  exhibitedQuantity: number;
  notExhibitable: boolean;
}

export interface RecentArrivalsSummary {
  total: number;
  nuevos: number;
  volvieron: number;
  reposiciones: number;
  exhibidos: number;
  sinExhibir: number;
  noExhibibles: number;
}

export interface RecentArrivalsFilter {
  type?: 'ALL' | ArrivalType;
  exhibited?: 'all' | 'true' | 'false' | 'not_exhibitable';
  categoryId?: string;
  search?: string;
}

export const ARRIVAL_TYPE_PRIORITY: Record<ArrivalType, number> = {
  NEW: 0,
  RESTOCKED_OUT: 1,
  RESTOCK: 2,
};

export function classifyArrival(args: {
  productCreatedAt: Date;
  periodStart: Date;
  hasPriorPurchase: boolean;
  firstPurchaseStockBefore: number;
}): ArrivalType {
  if (!args.hasPriorPurchase || args.productCreatedAt.getTime() >= args.periodStart.getTime()) {
    return 'NEW';
  }
  if (args.firstPurchaseStockBefore <= 0) {
    return 'RESTOCKED_OUT';
  }
  return 'RESTOCK';
}

function roundQty(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

export function aggregateRecentArrivals(args: {
  movements: ArrivalMovementInput[];
  products: Map<string, ArrivalProductInput>;
  priorPurchaseProductIds: Set<string>;
  periodStart: Date;
  filter?: RecentArrivalsFilter;
}): {
  summary: RecentArrivalsSummary;
  filteredSummary: RecentArrivalsSummary;
  categories: { id: string; name: string; count: number }[];
  items: RecentArrivalItem[];
} {
  // Agrupar movimientos por producto (ordenados cronologicamente para evaluar stock previo en la 1ra entrada)
  const grouped = new Map<
    string,
    { firstAt: Date; lastAt: Date; firstStockBefore: number; qtyEntered: number }
  >();

  const sortedMovs = [...args.movements].sort(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime(),
  );

  for (const m of sortedMovs) {
    if (!args.products.has(m.productId)) continue;
    const stockBefore = m.stockAfter - m.quantity;
    const prev = grouped.get(m.productId);
    if (!prev) {
      grouped.set(m.productId, {
        firstAt: m.createdAt,
        lastAt: m.createdAt,
        firstStockBefore: stockBefore,
        qtyEntered: m.quantity,
      });
    } else {
      if (m.createdAt.getTime() > prev.lastAt.getTime()) prev.lastAt = m.createdAt;
      prev.qtyEntered += m.quantity;
    }
  }

  const allItems: RecentArrivalItem[] = [];
  const catCounts = new Map<string, { id: string; name: string; count: number }>();

  for (const [productId, agg] of grouped.entries()) {
    const p = args.products.get(productId);
    if (!p) continue;

    const arrivalType = classifyArrival({
      productCreatedAt: p.createdAt,
      periodStart: args.periodStart,
      hasPriorPurchase: args.priorPurchaseProductIds.has(productId),
      firstPurchaseStockBefore: agg.firstStockBefore,
    });

    allItems.push({
      productId: p.id,
      code: p.code,
      name: p.name,
      categoryId: p.categoryId,
      categoryName: p.categoryName || 'SIN CATEGORIA',
      brandName: p.brandName,
      arrivalType,
      lastEntryAt: agg.lastAt.toISOString(),
      qtyEntered: roundQty(agg.qtyEntered),
      currentStock: roundQty(p.currentStock),
      priceDetal: round2(p.priceDetal),
      isExhibited: p.isExhibited,
      exhibitedQuantity: p.exhibitedQuantity,
      notExhibitable: Boolean(p.notExhibitable && !p.isExhibited),
    });

    const catKey = p.categoryId || '__none__';
    const cur = catCounts.get(catKey);
    if (cur) cur.count++;
    else catCounts.set(catKey, { id: p.categoryId || '', name: p.categoryName || 'SIN CATEGORIA', count: 1 });
  }

  const summarize = (list: RecentArrivalItem[]): RecentArrivalsSummary => {
    let nuevos = 0;
    let volvieron = 0;
    let reposiciones = 0;
    let exhibidos = 0;
    let noExhibibles = 0;
    for (const it of list) {
      if (it.arrivalType === 'NEW') nuevos++;
      else if (it.arrivalType === 'RESTOCKED_OUT') volvieron++;
      else reposiciones++;
      if (it.isExhibited) exhibidos++;
      else if (it.notExhibitable) noExhibibles++;
    }
    return {
      total: list.length,
      nuevos,
      volvieron,
      reposiciones,
      exhibidos,
      sinExhibir: list.length - exhibidos - noExhibibles,
      noExhibibles,
    };
  };

  const summary = summarize(allItems);

  const f = args.filter || {};
  const q = (f.search || '').trim().toLowerCase();

  let items = allItems.filter((it) => {
    if (f.type && f.type !== 'ALL' && it.arrivalType !== f.type) return false;
    if (f.exhibited === 'true' && !it.isExhibited) return false;
    if (f.exhibited === 'false' && (it.isExhibited || it.notExhibitable)) return false;
    if (f.exhibited === 'not_exhibitable' && !it.notExhibitable) return false;
    if (f.categoryId && it.categoryId !== f.categoryId) return false;
    if (q) {
      const hay = `${it.code} ${it.name} ${it.categoryName} ${it.brandName || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  // Orden: Categoria A-Z -> Prioridad (Nuevo, Volvio, Reposicion) -> Mas reciente primero -> Nombre A-Z
  items.sort((a, b) =>
    a.categoryName.localeCompare(b.categoryName, 'es') ||
    ARRIVAL_TYPE_PRIORITY[a.arrivalType] - ARRIVAL_TYPE_PRIORITY[b.arrivalType] ||
    b.lastEntryAt.localeCompare(a.lastEntryAt) ||
    a.name.localeCompare(b.name, 'es'),
  );

  const categories = [...catCounts.values()]
    .filter((c) => c.id)
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));

  return {
    summary,
    filteredSummary: summarize(items),
    categories,
    items,
  };
}
