export type ComboBenefitTypeValue = 'FIXED_PRICE' | 'DISCOUNT_PCT';
export type ComboItemRoleValue = 'TRIGGER' | 'REWARD';

export interface ComboRule {
  id: string;
  name: string;
  promoText: string | null;
  isActive: boolean;
  triggerProductIds: string[];
  triggerCategoryId: string | null;
  triggerBrandId: string | null;
  triggerMinQty: number;
  rewardProductIds: string[];
  rewardCategoryId: string | null;
  rewardBrandId: string | null;
  rewardQty: number;
  benefitType: ComboBenefitTypeValue;
  benefitValue: number;
  startsAt: Date | string | null;
  endsAt: Date | string | null;
  priority: number;
  maxApplicationsPerInvoice: number | null;
  maxTotalUses: number | null;
  usedCount: number;
  cashOnly: boolean;
  excludeGroupCompanies: boolean;
  createdAt: Date | string;
}

export interface ComboCartInput {
  productId: string;
  categoryId: string | null;
  brandId: string | null;
  priceDetal: number;
  quantity: number;
  unitPrice?: number;
  discountPct: number;
  priceOverridden: boolean;
}

export interface ComboResolvedItem {
  productId: string;
  quantity: number;
  unitPrice: number; // precio unitario CON IVA en USD
  discountPct: number;
  priceOverridden: boolean;
  comboId: string | null;
  comboName: string | null;
  comboRole: ComboItemRoleValue | null;
  comboApplications: number | null;
  comboOriginalPriceUsd: number | null;
}

export interface AppliedComboSummary {
  comboId: string;
  comboName: string;
  applications: number;
  totalSavingsUsd: number;
  cashOnly: boolean;
}

export interface ComboSuggestion {
  comboId: string;
  comboName: string;
  promoText: string | null;
  remainingRewardQty: number;
  benefitType: ComboBenefitTypeValue;
  benefitValue: number;
  rewardProductIds: string[];
  rewardCategoryId: string | null;
  rewardBrandId: string | null;
  cashOnly: boolean;
}

export interface EvaluateCombosContext {
  todayKey: Date;
  isGroupCompany: boolean;
  categoryParentMap?: Map<string, string | null>;
}

export interface EvaluateCombosResult {
  resolvedItems: ComboResolvedItem[];
  appliedCombos: AppliedComboSummary[];
  suggestions: ComboSuggestion[];
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function toDayMs(d: Date | string): number {
  const date = typeof d === 'string' ? new Date(d) : d;
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

function toNullableDayMs(d: Date | string | null): number | null {
  if (!d) return null;
  return toDayMs(d);
}

function categoryMatches(
  itemCategoryId: string | null,
  targetCategoryId: string,
  parentMap?: Map<string, string | null>,
): boolean {
  if (!itemCategoryId) return false;
  let cur: string | null | undefined = itemCategoryId;
  const seen = new Set<string>();
  while (cur && !seen.has(cur)) {
    if (cur === targetCategoryId) return true;
    seen.add(cur);
    cur = parentMap?.get(cur) ?? null;
  }
  return false;
}

function matchesCriteria(
  item: { productId: string; categoryId: string | null; brandId: string | null },
  productIds: string[],
  categoryId: string | null,
  brandId: string | null,
  parentMap?: Map<string, string | null>,
): boolean {
  if (productIds.length > 0) {
    return productIds.includes(item.productId);
  }
  if (!categoryId && !brandId) return false;
  if (categoryId && !categoryMatches(item.categoryId, categoryId, parentMap)) return false;
  if (brandId && item.brandId !== brandId) return false;
  return true;
}

function computePromoPrice(priceDetal: number, combo: ComboRule): number | null {
  let promo: number;
  if (combo.benefitType === 'FIXED_PRICE') {
    promo = round2(combo.benefitValue);
  } else {
    promo = round2(priceDetal * (1 - combo.benefitValue / 100));
  }
  promo = Math.max(0.01, promo);
  if (promo >= priceDetal - 0.001) return null;
  return promo;
}

interface PoolEntry {
  productId: string;
  categoryId: string | null;
  brandId: string | null;
  priceDetal: number;
  remainingQty: number;
}

export function evaluateCombos(
  items: ComboCartInput[],
  combos: ComboRule[],
  ctx: EvaluateCombosContext,
): EvaluateCombosResult {
  const todayMs = toDayMs(ctx.todayKey);
  const resolvedItems: ComboResolvedItem[] = [];
  const appliedCombos: AppliedComboSummary[] = [];
  const suggestions: ComboSuggestion[] = [];

  // 1. Separar líneas manuales (intactas, no participan en combos) y consolidar líneas normales por productId
  const poolMap = new Map<string, PoolEntry>();
  const poolOrder: string[] = [];

  for (const item of items) {
    if (item.quantity <= 0) continue;
    const isManual = item.priceOverridden || (item.discountPct || 0) > 0;
    if (isManual) {
      resolvedItems.push({
        productId: item.productId,
        quantity: item.quantity,
        unitPrice: item.unitPrice ?? item.priceDetal,
        discountPct: item.discountPct || 0,
        priceOverridden: item.priceOverridden,
        comboId: null,
        comboName: null,
        comboRole: null,
        comboApplications: null,
        comboOriginalPriceUsd: null,
      });
      continue;
    }
    const existing = poolMap.get(item.productId);
    if (existing) {
      existing.remainingQty = round2(existing.remainingQty + item.quantity);
    } else {
      poolMap.set(item.productId, {
        productId: item.productId,
        categoryId: item.categoryId,
        brandId: item.brandId,
        priceDetal: item.priceDetal,
        remainingQty: item.quantity,
      });
      poolOrder.push(item.productId);
    }
  }

  const pool = poolOrder.map((id) => poolMap.get(id)!);

  // 2. Filtrar y ordenar combos elegibles
  const eligibleCombos = combos
    .filter((c) => {
      if (!c.isActive) return false;
      if (c.triggerMinQty <= 0 || c.rewardQty <= 0) return false;
      if (ctx.isGroupCompany && c.excludeGroupCompanies) return false;
      const startMs = toNullableDayMs(c.startsAt);
      const endMs = toNullableDayMs(c.endsAt);
      if (startMs !== null && todayMs < startMs) return false;
      if (endMs !== null && todayMs > endMs) return false;
      if (c.maxTotalUses !== null && c.usedCount >= c.maxTotalUses) return false;
      return true;
    })
    .sort((a, b) => {
      if (b.priority !== a.priority) return b.priority - a.priority;
      return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
    });

  // Track de aplicaciones ya logradas por combo para sugerencias parciales
  const appliedMap = new Map<string, { apps: number; assignedRewardQty: number; maxPossibleRewardQty: number }>();

  // 3. Aplicar combos en orden de prioridad
  for (const combo of eligibleCombos) {
    const triggerEntries: PoolEntry[] = [];
    const rewardOnlyEntries: PoolEntry[] = [];
    const sharedEntries: PoolEntry[] = [];

    for (const entry of pool) {
      if (entry.remainingQty <= 0) continue;
      const isTrig = matchesCriteria(entry, combo.triggerProductIds, combo.triggerCategoryId, combo.triggerBrandId, ctx.categoryParentMap);
      const promoPrice = computePromoPrice(entry.priceDetal, combo);
      const isRew = promoPrice !== null && matchesCriteria(entry, combo.rewardProductIds, combo.rewardCategoryId, combo.rewardBrandId, ctx.categoryParentMap);

      if (isTrig && isRew) sharedEntries.push(entry);
      else if (isTrig) triggerEntries.push(entry);
      else if (isRew) rewardOnlyEntries.push(entry);
    }

    const trigOnlyQty = triggerEntries.reduce((s, e) => s + e.remainingQty, 0);
    const sharedQty = sharedEntries.reduce((s, e) => s + e.remainingQty, 0);
    const rewOnlyQty = rewardOnlyEntries.reduce((s, e) => s + e.remainingQty, 0);

    // Máximo teórico de aplicaciones según cupos
    let capApps = Infinity;
    if (combo.maxApplicationsPerInvoice !== null) {
      capApps = Math.min(capApps, combo.maxApplicationsPerInvoice);
    }
    if (combo.maxTotalUses !== null) {
      capApps = Math.min(capApps, Math.max(0, combo.maxTotalUses - combo.usedCount));
    }
    if (capApps <= 0) continue;

    // Sin beneficio en el carrito: no consumir detonante (se evalúa luego para sugerencias)
    if (rewOnlyQty + sharedQty <= 0) continue;

    // Calcular aplicaciones reales que maximizan las unidades de beneficio usando el mínimo de detonantes
    let maxAppsByTrigger = Math.floor((trigOnlyQty + sharedQty) / combo.triggerMinQty + 1e-9);
    maxAppsByTrigger = Math.min(maxAppsByTrigger, capApps);
    if (maxAppsByTrigger <= 0) continue;

    const maxUsefulApps = Math.min(
      maxAppsByTrigger,
      Math.ceil((rewOnlyQty + sharedQty) / combo.rewardQty),
    );
    let effectiveApps = 0;
    let maxRewardBudget = 0;
    for (let apps = 1; apps <= maxUsefulApps; apps++) {
      const trigNeeded = round2(apps * combo.triggerMinQty);
      const sharedUsedForTrig = Math.max(0, round2(trigNeeded - trigOnlyQty));
      if (sharedUsedForTrig > sharedQty + 1e-9) break;
      const availRewardQty = round2(rewOnlyQty + Math.max(0, round2(sharedQty - sharedUsedForTrig)));
      const budget = Math.min(availRewardQty, round2(apps * combo.rewardQty));
      if (budget > maxRewardBudget + 1e-9) {
        effectiveApps = apps;
        maxRewardBudget = budget;
      }
    }

    if (effectiveApps <= 0 || maxRewardBudget <= 0) continue;

    // Consumir detonantes: primero triggerEntries exclusivos, luego sharedEntries (más caros primero como trigger para dejar los baratos como reward)
    let trigToConsume = round2(effectiveApps * combo.triggerMinQty);
    const sortedSharedForTrig = [...sharedEntries].sort((a, b) => b.priceDetal - a.priceDetal);
    for (const entry of [...triggerEntries, ...sortedSharedForTrig]) {
      if (trigToConsume <= 0) break;
      const take = Math.min(entry.remainingQty, trigToConsume);
      if (take <= 0) continue;
      entry.remainingQty = round2(entry.remainingQty - take);
      trigToConsume = round2(trigToConsume - take);
      resolvedItems.push({
        productId: entry.productId,
        quantity: take,
        unitPrice: entry.priceDetal,
        discountPct: 0,
        priceOverridden: false,
        comboId: combo.id,
        comboName: combo.name,
        comboRole: 'TRIGGER',
        comboApplications: effectiveApps,
        comboOriginalPriceUsd: null,
      });
    }

    // Consumir beneficios: ordenar por menor priceDetal primero
    const rewardCandidates = [...rewardOnlyEntries, ...sharedEntries]
      .filter((e) => e.remainingQty > 0)
      .sort((a, b) => a.priceDetal - b.priceDetal);

    let rewToAssign = maxRewardBudget;
    let totalSavings = 0;
    let assignedRewardQty = 0;

    for (const entry of rewardCandidates) {
      if (rewToAssign <= 0) break;
      const promoPrice = computePromoPrice(entry.priceDetal, combo);
      if (promoPrice === null) continue;
      const take = Math.min(entry.remainingQty, rewToAssign);
      if (take <= 0) continue;
      entry.remainingQty = round2(entry.remainingQty - take);
      rewToAssign = round2(rewToAssign - take);
      assignedRewardQty = round2(assignedRewardQty + take);
      totalSavings += (entry.priceDetal - promoPrice) * take;

      resolvedItems.push({
        productId: entry.productId,
        quantity: take,
        unitPrice: promoPrice,
        discountPct: 0,
        priceOverridden: false,
        comboId: combo.id,
        comboName: combo.name,
        comboRole: 'REWARD',
        comboApplications: effectiveApps,
        comboOriginalPriceUsd: entry.priceDetal,
      });
    }

    if (assignedRewardQty > 0) {
      appliedCombos.push({
        comboId: combo.id,
        comboName: combo.name,
        applications: effectiveApps,
        totalSavingsUsd: round2(totalSavings),
        cashOnly: combo.cashOnly,
      });
      appliedMap.set(combo.id, {
        apps: effectiveApps,
        assignedRewardQty,
        maxPossibleRewardQty: round2(effectiveApps * combo.rewardQty),
      });
    }
  }

  // 4. Emitir sugerencias para combos con detonante presente (ya aplicado con cupo reward sobrante, o detonante libre aún sin consumir)
  for (const combo of eligibleCombos) {
    const partial = appliedMap.get(combo.id);
    if (partial && partial.assignedRewardQty < partial.maxPossibleRewardQty) {
      suggestions.push({
        comboId: combo.id,
        comboName: combo.name,
        promoText: combo.promoText,
        remainingRewardQty: round2(partial.maxPossibleRewardQty - partial.assignedRewardQty),
        benefitType: combo.benefitType,
        benefitValue: combo.benefitValue,
        rewardProductIds: combo.rewardProductIds,
        rewardCategoryId: combo.rewardCategoryId,
        rewardBrandId: combo.rewardBrandId,
        cashOnly: combo.cashOnly,
      });
      continue;
    }

    if (partial) continue;

    // Verificar si quedan unidades libres en el pool que satisfacen el detonante
    const freeTrigQty = pool
      .filter((e) => e.remainingQty > 0 && matchesCriteria(e, combo.triggerProductIds, combo.triggerCategoryId, combo.triggerBrandId, ctx.categoryParentMap))
      .reduce((s, e) => s + e.remainingQty, 0);

    let possibleApps = Math.floor(freeTrigQty / combo.triggerMinQty + 1e-9);
    if (combo.maxApplicationsPerInvoice !== null) {
      possibleApps = Math.min(possibleApps, combo.maxApplicationsPerInvoice);
    }
    if (combo.maxTotalUses !== null) {
      possibleApps = Math.min(possibleApps, Math.max(0, combo.maxTotalUses - combo.usedCount));
    }
    if (possibleApps > 0) {
      suggestions.push({
        comboId: combo.id,
        comboName: combo.name,
        promoText: combo.promoText,
        remainingRewardQty: round2(possibleApps * combo.rewardQty),
        benefitType: combo.benefitType,
        benefitValue: combo.benefitValue,
        rewardProductIds: combo.rewardProductIds,
        rewardCategoryId: combo.rewardCategoryId,
        rewardBrandId: combo.rewardBrandId,
        cashOnly: combo.cashOnly,
      });
    }
  }

  // 5. Emitir unidades sobrantes del pool a precio normal
  for (const entry of pool) {
    if (entry.remainingQty <= 0) continue;
    resolvedItems.push({
      productId: entry.productId,
      quantity: entry.remainingQty,
      unitPrice: entry.priceDetal,
      discountPct: 0,
      priceOverridden: false,
      comboId: null,
      comboName: null,
      comboRole: null,
      comboApplications: null,
      comboOriginalPriceUsd: null,
    });
  }

  return { resolvedItems, appliedCombos, suggestions };
}

// ============================================
// VALIDACION DE DEVOLUCION PARCIAL DE COMBO (NCV)
// ============================================

export interface ComboReturnInvoiceItem {
  id: string;
  productName: string;
  quantity: number;
  unitPriceWithIva: number;
  comboId: string | null;
  comboName: string | null;
  comboRole: ComboItemRoleValue | null;
  comboOriginalPriceUsd: number | null;
}

export interface ComboReturnViolation {
  comboId: string;
  comboName: string;
  excessRewardQty: number;
  unjustifiedSavingsUsd: number;
  rewardItemIds: string[];
}

export function validateComboPartialReturn(input: {
  invoiceItems: ComboReturnInvoiceItem[];
  alreadyReturnedByItemId: Map<string, number>;
  returningByItemId: Map<string, number>;
  comboMeta: Map<string, { triggerMinQty: number; rewardQty: number }>;
}): { ok: boolean; violations: ComboReturnViolation[] } {
  const byCombo = new Map<string, ComboReturnInvoiceItem[]>();
  for (const item of input.invoiceItems) {
    if (!item.comboId || !item.comboRole) continue;
    const list = byCombo.get(item.comboId) ?? [];
    list.push(item);
    byCombo.set(item.comboId, list);
  }

  const violations: ComboReturnViolation[] = [];

  for (const [comboId, group] of byCombo.entries()) {
    const meta = input.comboMeta.get(comboId) ?? { triggerMinQty: 1, rewardQty: 1 };
    const trigMin = meta.triggerMinQty > 0 ? meta.triggerMinQty : 1;
    let remainingTriggerQty = 0;
    let remainingRewardQty = 0;
    const activeRewards: { item: ComboReturnInvoiceItem; remQty: number; unitSavings: number }[] = [];

    for (const item of group) {
      const prev = input.alreadyReturnedByItemId.get(item.id) ?? 0;
      const curr = input.returningByItemId.get(item.id) ?? 0;
      const rem = Math.max(0, round2(item.quantity - prev - curr));
      if (item.comboRole === 'TRIGGER') {
        remainingTriggerQty = round2(remainingTriggerQty + rem);
      } else if (item.comboRole === 'REWARD') {
        remainingRewardQty = round2(remainingRewardQty + rem);
        if (rem > 0) {
          const orig = item.comboOriginalPriceUsd ?? item.unitPriceWithIva;
          activeRewards.push({
            item,
            remQty: rem,
            unitSavings: Math.max(0, round2(orig - item.unitPriceWithIva)),
          });
        }
      }
    }

    const maxAllowedReward = round2(Math.floor(remainingTriggerQty / trigMin + 1e-9) * meta.rewardQty);
    if (remainingRewardQty > maxAllowedReward + 0.0001) {
      const totalExcess = round2(remainingRewardQty - maxAllowedReward);
      let excess = totalExcess;
      let savings = 0;
      const rewardItemIds: string[] = [];
      for (const r of activeRewards) {
        if (excess <= 0) break;
        const take = Math.min(r.remQty, excess);
        savings += take * r.unitSavings;
        excess = round2(excess - take);
        rewardItemIds.push(r.item.id);
      }
      violations.push({
        comboId,
        comboName: group[0].comboName || 'Combo',
        excessRewardQty: totalExcess,
        unjustifiedSavingsUsd: round2(savings),
        rewardItemIds,
      });
    }
  }

  return { ok: violations.length === 0, violations };
}

// ============================================
// SIMULADOR / SEMAFORO DE RENTABILIDAD COMBINADA
// ============================================

export type ComboMarginStatus = 'OK' | 'LOW' | 'LOSS';

export interface ComboMarginResult {
  regularTotalUsd: number;
  comboTotalUsd: number;
  customerSavingsUsd: number;
  totalEffectiveCostUsd: number;
  fiscalRevenueUsd: number;
  fiscalProfitUsd: number;
  fiscalMarginPct: number;
  nonFiscalProfitUsd: number;
  nonFiscalMarginPct: number;
  status: ComboMarginStatus;
}

export function computeComboMargin(input: {
  triggerPriceWithIva: number;
  triggerIvaRate: number;
  triggerEffectiveCostUsd: number;
  triggerMinQty: number;
  rewardOriginalPriceWithIva: number;
  rewardPromoPriceWithIva: number;
  rewardIvaRate: number;
  rewardEffectiveCostUsd: number;
  rewardQty: number;
}): ComboMarginResult {
  const regularTotalUsd = round2(
    input.triggerPriceWithIva * input.triggerMinQty + input.rewardOriginalPriceWithIva * input.rewardQty,
  );
  const comboTotalUsd = round2(
    input.triggerPriceWithIva * input.triggerMinQty + input.rewardPromoPriceWithIva * input.rewardQty,
  );
  const customerSavingsUsd = round2(Math.max(0, regularTotalUsd - comboTotalUsd));
  const totalEffectiveCostUsd = round2(
    input.triggerEffectiveCostUsd * input.triggerMinQty + input.rewardEffectiveCostUsd * input.rewardQty,
  );

  const trigNet = (input.triggerPriceWithIva / (1 + input.triggerIvaRate)) * input.triggerMinQty;
  const rewNet = (input.rewardPromoPriceWithIva / (1 + input.rewardIvaRate)) * input.rewardQty;
  const fiscalRevenueUsd = round2(trigNet + rewNet);
  const fiscalProfitUsd = round2(fiscalRevenueUsd - totalEffectiveCostUsd);
  const fiscalMarginPct = fiscalRevenueUsd > 0 ? round2((fiscalProfitUsd / fiscalRevenueUsd) * 100) : 0;

  const nonFiscalProfitUsd = round2(comboTotalUsd - totalEffectiveCostUsd);
  const nonFiscalMarginPct = comboTotalUsd > 0 ? round2((nonFiscalProfitUsd / comboTotalUsd) * 100) : 0;

  const status: ComboMarginStatus =
    fiscalProfitUsd < 0 ? 'LOSS' : fiscalMarginPct < 10 ? 'LOW' : 'OK';

  return {
    regularTotalUsd,
    comboTotalUsd,
    customerSavingsUsd,
    totalEffectiveCostUsd,
    fiscalRevenueUsd,
    fiscalProfitUsd,
    fiscalMarginPct,
    nonFiscalProfitUsd,
    nonFiscalMarginPct,
    status,
  };
}
