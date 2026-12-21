// Motor puro de calculo de rotura por pares (articulo bueno -> articulo partido/danado)
// para la seccion de rotura en /inventory/summary.

export type DamagePairStatus = 'OK' | 'WARNING' | 'ALERT' | 'NO_PURCHASES';

export interface DamagePairProductRef {
  id: string;
  code: string;
  name: string;
  costUsd: number;
}

export interface DamagePairInput {
  id: string;
  goodProduct: DamagePairProductRef;
  damagedProduct: DamagePairProductRef;
  maxDamagePct: number | null;
  purchasedQty: number;
  returnOutQty: number;
  movedToDamagedQty: number;
  mermaQty: number;
  damagedSoldQty: number;
  goodStock: number;
  damagedStock: number;
}

export interface DamagePairStats {
  id: string;
  goodProduct: DamagePairProductRef;
  damagedProduct: DamagePairProductRef;
  maxDamagePct: number | null;
  purchasedQty: number;
  movedToDamagedQty: number;
  mermaQty: number;
  totalDamagedQty: number;
  damagePct: number | null;
  status: DamagePairStatus;
  estimatedLossUsd: number;
  damagedSoldQty: number;
  goodStock: number;
  damagedStock: number;
}

export interface DamagePairsSummary {
  pairsCount: number;
  totalPurchased: number;
  totalMovedToDamaged: number;
  totalMerma: number;
  totalDamaged: number;
  globalDamagePct: number | null;
  totalEstimatedLossUsd: number;
  totalDamagedStock: number;
  totalDamagedSold: number;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export function computeDamagePairStats(input: DamagePairInput): DamagePairStats {
  const purchasedQty = r2(Math.max(0, (input.purchasedQty || 0) - (input.returnOutQty || 0)));
  const movedToDamagedQty = r2(Math.max(0, input.movedToDamagedQty || 0));
  const mermaQty = r2(Math.max(0, input.mermaQty || 0));
  const totalDamagedQty = r2(movedToDamagedQty + mermaQty);

  const damagePct =
    purchasedQty > 0 ? r2((totalDamagedQty / purchasedQty) * 100) : null;

  let status: DamagePairStatus = 'OK';
  if (damagePct === null) {
    status = 'NO_PURCHASES';
  } else if (input.maxDamagePct !== null && input.maxDamagePct > 0) {
    if (damagePct > input.maxDamagePct) status = 'ALERT';
    else if (damagePct >= input.maxDamagePct * 0.8) status = 'WARNING';
    else status = 'OK';
  } else if (damagePct > 5) {
    status = 'ALERT';
  } else if (damagePct >= 3) {
    status = 'WARNING';
  }

  const unitDegradation = Math.max(
    0,
    (input.goodProduct.costUsd || 0) - (input.damagedProduct.costUsd || 0),
  );
  const estimatedLossUsd = r2(
    mermaQty * (input.goodProduct.costUsd || 0) + movedToDamagedQty * unitDegradation,
  );

  return {
    id: input.id,
    goodProduct: input.goodProduct,
    damagedProduct: input.damagedProduct,
    maxDamagePct: input.maxDamagePct,
    purchasedQty,
    movedToDamagedQty,
    mermaQty,
    totalDamagedQty,
    damagePct,
    status,
    estimatedLossUsd,
    damagedSoldQty: r2(Math.max(0, input.damagedSoldQty || 0)),
    goodStock: r2(input.goodStock || 0),
    damagedStock: r2(input.damagedStock || 0),
  };
}

export function aggregateDamagePairs(inputs: DamagePairInput[]): {
  summary: DamagePairsSummary;
  items: DamagePairStats[];
} {
  const items = inputs
    .map(computeDamagePairStats)
    .sort((a, b) => {
      const pctA = a.damagePct ?? -1;
      const pctB = b.damagePct ?? -1;
      if (pctB !== pctA) return pctB - pctA;
      if (b.estimatedLossUsd !== a.estimatedLossUsd) {
        return b.estimatedLossUsd - a.estimatedLossUsd;
      }
      return b.totalDamagedQty - a.totalDamagedQty;
    });

  const totalPurchased = r2(items.reduce((s, i) => s + i.purchasedQty, 0));
  const totalMovedToDamaged = r2(items.reduce((s, i) => s + i.movedToDamagedQty, 0));
  const totalMerma = r2(items.reduce((s, i) => s + i.mermaQty, 0));
  const totalDamaged = r2(items.reduce((s, i) => s + i.totalDamagedQty, 0));
  const totalEstimatedLossUsd = r2(items.reduce((s, i) => s + i.estimatedLossUsd, 0));
  const totalDamagedStock = r2(items.reduce((s, i) => s + i.damagedStock, 0));
  const totalDamagedSold = r2(items.reduce((s, i) => s + i.damagedSoldQty, 0));

  return {
    summary: {
      pairsCount: items.length,
      totalPurchased,
      totalMovedToDamaged,
      totalMerma,
      totalDamaged,
      globalDamagePct: totalPurchased > 0 ? r2((totalDamaged / totalPurchased) * 100) : null,
      totalEstimatedLossUsd,
      totalDamagedStock,
      totalDamagedSold,
    },
    items,
  };
}
