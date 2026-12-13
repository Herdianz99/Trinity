// Verificación sin jest: node apps/api/src/modules/combos/combo-engine.check.ts
import assert from 'node:assert/strict';
import {
  evaluateCombos,
  validateComboPartialReturn,
  computeComboMargin,
  type ComboRule,
  type ComboCartInput,
} from './combo-engine.ts';

const today = new Date('2026-12-13T00:00:00.000Z');

function makeCombo(overrides: Partial<ComboRule> = {}): ComboRule {
  return {
    id: 'c1',
    name: 'Pintura + Brocha $1',
    promoText: 'Ofrece la brocha a $1',
    isActive: true,
    triggerProductIds: ['p-pintura'],
    triggerCategoryId: null,
    triggerBrandId: null,
    triggerMinQty: 1,
    rewardProductIds: ['p-brocha'],
    rewardCategoryId: null,
    rewardBrandId: null,
    rewardQty: 1,
    benefitType: 'FIXED_PRICE',
    benefitValue: 1,
    startsAt: null,
    endsAt: null,
    priority: 10,
    maxApplicationsPerInvoice: null,
    maxTotalUses: null,
    usedCount: 0,
    cashOnly: false,
    excludeGroupCompanies: true,
    createdAt: new Date('2026-12-01T00:00:00.000Z'),
    ...overrides,
  };
}

// 1. Combo 1:1 exacto (FIXED_PRICE)
{
  const items: ComboCartInput[] = [
    { productId: 'p-pintura', categoryId: 'cat-pint', brandId: 'b1', priceDetal: 9.99, quantity: 1, discountPct: 0, priceOverridden: false },
    { productId: 'p-brocha', categoryId: 'cat-acc', brandId: 'b2', priceDetal: 3.0, quantity: 1, discountPct: 0, priceOverridden: false },
  ];
  const res = evaluateCombos(items, [makeCombo()], { todayKey: today, isGroupCompany: false });
  assert.equal(res.appliedCombos.length, 1);
  assert.equal(res.appliedCombos[0].applications, 1);
  assert.equal(res.appliedCombos[0].totalSavingsUsd, 2);
  const brocha = res.resolvedItems.find((i) => i.productId === 'p-brocha')!;
  assert.equal(brocha.unitPrice, 1);
  assert.equal(brocha.comboRole, 'REWARD');
  assert.equal(brocha.comboOriginalPriceUsd, 3);
  const pintura = res.resolvedItems.find((i) => i.productId === 'p-pintura')!;
  assert.equal(pintura.unitPrice, 9.99);
  assert.equal(pintura.comboRole, 'TRIGGER');
}

// 2. Combo 1:3 con exceso -> divide en 2 líneas (3 promo a $1 + 2 normales a $3)
{
  const combo = makeCombo({
    id: 'c-taladro',
    name: 'Taladro + 3 Mechas',
    triggerProductIds: ['p-taladro'],
    triggerMinQty: 1,
    rewardProductIds: ['p-mecha'],
    rewardQty: 3,
    benefitType: 'FIXED_PRICE',
    benefitValue: 1,
  });
  const items: ComboCartInput[] = [
    { productId: 'p-taladro', categoryId: 'cat-herr', brandId: null, priceDetal: 50, quantity: 1, discountPct: 0, priceOverridden: false },
    { productId: 'p-mecha', categoryId: 'cat-acc', brandId: null, priceDetal: 3, quantity: 5, discountPct: 0, priceOverridden: false },
  ];
  const res = evaluateCombos(items, [combo], { todayKey: today, isGroupCompany: false });
  const mechaLines = res.resolvedItems.filter((i) => i.productId === 'p-mecha');
  assert.equal(mechaLines.length, 2);
  const promo = mechaLines.find((l) => l.comboRole === 'REWARD')!;
  const normal = mechaLines.find((l) => l.comboRole === null)!;
  assert.equal(promo.quantity, 3);
  assert.equal(promo.unitPrice, 1);
  assert.equal(normal.quantity, 2);
  assert.equal(normal.unitPrice, 3);
  assert.equal(res.appliedCombos[0].totalSavingsUsd, 6);
}

// 3. Quitar detonante -> revierte a precio normal y sin combos aplicados
{
  const items: ComboCartInput[] = [
    { productId: 'p-brocha', categoryId: 'cat-acc', brandId: 'b2', priceDetal: 3.0, quantity: 2, discountPct: 0, priceOverridden: false },
  ];
  const res = evaluateCombos(items, [makeCombo()], { todayKey: today, isGroupCompany: false });
  assert.equal(res.appliedCombos.length, 0);
  assert.equal(res.resolvedItems.length, 1);
  assert.equal(res.resolvedItems[0].unitPrice, 3);
  assert.equal(res.resolvedItems[0].comboId, null);
}

// 4. Categoría padre + subcategoría hija + marca, elige el beneficio más barato primero
{
  const catParentMap = new Map<string, string | null>([
    ['cat-pint', null],
    ['cat-pint-caucho', 'cat-pint'],
    ['cat-acc', null],
  ]);
  const combo = makeCombo({
    triggerProductIds: [],
    triggerCategoryId: 'cat-pint',
    triggerBrandId: 'b-sherwin',
    rewardProductIds: [],
    rewardCategoryId: 'cat-acc',
    rewardBrandId: null,
    rewardQty: 1,
    benefitType: 'DISCOUNT_PCT',
    benefitValue: 50,
  });
  const items: ComboCartInput[] = [
    { productId: 'p1', categoryId: 'cat-pint-caucho', brandId: 'b-sherwin', priceDetal: 12, quantity: 1, discountPct: 0, priceOverridden: false },
    { productId: 'b-cara', categoryId: 'cat-acc', brandId: null, priceDetal: 6, quantity: 1, discountPct: 0, priceOverridden: false },
    { productId: 'b-barata', categoryId: 'cat-acc', brandId: null, priceDetal: 2, quantity: 1, discountPct: 0, priceOverridden: false },
  ];
  const res = evaluateCombos(items, [combo], { todayKey: today, isGroupCompany: false, categoryParentMap: catParentMap });
  const barata = res.resolvedItems.find((i) => i.productId === 'b-barata')!;
  const cara = res.resolvedItems.find((i) => i.productId === 'b-cara')!;
  assert.equal(barata.comboRole, 'REWARD');
  assert.equal(barata.unitPrice, 1);
  assert.equal(cara.comboRole, null);
  assert.equal(cara.unitPrice, 6);
}

// 5. Auto-emparejamiento ("lleva 1, 2da a $1"): 1 unidad no aplica; 2 unidades -> 1 normal + 1 promo; 4 unidades -> 2 + 2
{
  const selfCombo = makeCombo({
    triggerProductIds: ['p-cinta'],
    rewardProductIds: ['p-cinta'],
    triggerMinQty: 1,
    rewardQty: 1,
    benefitValue: 1,
  });
  const one = evaluateCombos(
    [{ productId: 'p-cinta', categoryId: null, brandId: null, priceDetal: 3, quantity: 1, discountPct: 0, priceOverridden: false }],
    [selfCombo],
    { todayKey: today, isGroupCompany: false },
  );
  assert.equal(one.appliedCombos.length, 0);
  assert.equal(one.suggestions.length, 1);

  const two = evaluateCombos(
    [{ productId: 'p-cinta', categoryId: null, brandId: null, priceDetal: 3, quantity: 2, discountPct: 0, priceOverridden: false }],
    [selfCombo],
    { todayKey: today, isGroupCompany: false },
  );
  assert.equal(two.appliedCombos.length, 1);
  assert.equal(two.resolvedItems.find((i) => i.comboRole === 'TRIGGER')?.quantity, 1);
  assert.equal(two.resolvedItems.find((i) => i.comboRole === 'REWARD')?.quantity, 1);
  assert.equal(two.resolvedItems.find((i) => i.comboRole === 'REWARD')?.unitPrice, 1);

  const four = evaluateCombos(
    [{ productId: 'p-cinta', categoryId: null, brandId: null, priceDetal: 3, quantity: 4, discountPct: 0, priceOverridden: false }],
    [selfCombo],
    { todayKey: today, isGroupCompany: false },
  );
  assert.equal(four.appliedCombos.length, 1);
  assert.equal(four.appliedCombos[0].applications, 2);
  assert.equal(four.resolvedItems.find((i) => i.comboRole === 'TRIGGER')?.quantity, 2);
  assert.equal(four.resolvedItems.find((i) => i.comboRole === 'REWARD')?.quantity, 2);
}

// 6. Prioridad sin bloquear si el combo de mayor prioridad no tiene beneficio en el carrito
{
  const cHigh = makeCombo({ id: 'high', priority: 20, rewardProductIds: ['p-rodillo'] });
  const cLow = makeCombo({ id: 'low', priority: 10, rewardProductIds: ['p-brocha'] });
  const items: ComboCartInput[] = [
    { productId: 'p-pintura', categoryId: null, brandId: null, priceDetal: 10, quantity: 1, discountPct: 0, priceOverridden: false },
    { productId: 'p-brocha', categoryId: null, brandId: null, priceDetal: 3, quantity: 1, discountPct: 0, priceOverridden: false },
  ];
  const res = evaluateCombos(items, [cHigh, cLow], { todayKey: today, isGroupCompany: false });
  assert.equal(res.appliedCombos.length, 1);
  assert.equal(res.appliedCombos[0].comboId, 'low');
}

// 7. No acumulación con discountPct > 0 o priceOverridden
{
  const items: ComboCartInput[] = [
    { productId: 'p-pintura', categoryId: null, brandId: null, priceDetal: 10, quantity: 1, discountPct: 0, priceOverridden: false },
    { productId: 'p-brocha', categoryId: null, brandId: null, priceDetal: 3, quantity: 1, discountPct: 10, priceOverridden: false },
  ];
  const res = evaluateCombos(items, [makeCombo()], { todayKey: today, isGroupCompany: false });
  assert.equal(res.appliedCombos.length, 0);
  assert.equal(res.resolvedItems.find((i) => i.productId === 'p-brocha')?.discountPct, 10);

  const overriddenRes = evaluateCombos(
    [
      { productId: 'p-pintura', categoryId: null, brandId: null, priceDetal: 10, quantity: 1, discountPct: 0, priceOverridden: false },
      { productId: 'p-brocha', categoryId: null, brandId: null, priceDetal: 3, unitPrice: 2.5, quantity: 1, discountPct: 0, priceOverridden: true },
    ],
    [makeCombo()],
    { todayKey: today, isGroupCompany: false },
  );
  assert.equal(overriddenRes.appliedCombos.length, 0);
  assert.equal(overriddenRes.resolvedItems.find((i) => i.productId === 'p-brocha')?.unitPrice, 2.5);
  assert.equal(overriddenRes.resolvedItems.find((i) => i.productId === 'p-brocha')?.priceOverridden, true);
}

// 8. Vigencia, cupo, empresa del grupo y protección fiscal (nunca encarece ni < 0.01)
{
  const items: ComboCartInput[] = [
    { productId: 'p-pintura', categoryId: null, brandId: null, priceDetal: 10, quantity: 5, discountPct: 0, priceOverridden: false },
    { productId: 'p-brocha', categoryId: null, brandId: null, priceDetal: 3, quantity: 5, discountPct: 0, priceOverridden: false },
  ];
  const groupRes = evaluateCombos(items, [makeCombo({ excludeGroupCompanies: true })], { todayKey: today, isGroupCompany: true });
  assert.equal(groupRes.appliedCombos.length, 0);

  const expired = evaluateCombos(items, [makeCombo({ endsAt: new Date('2026-12-12T00:00:00.000Z') })], { todayKey: today, isGroupCompany: false });
  assert.equal(expired.appliedCombos.length, 0);

  const capped = evaluateCombos(items, [makeCombo({ maxApplicationsPerInvoice: 2, maxTotalUses: 10, usedCount: 9 })], { todayKey: today, isGroupCompany: false });
  assert.equal(capped.appliedCombos[0].applications, 1);

  const expensive = evaluateCombos(items, [makeCombo({ benefitValue: 5 })], { todayKey: today, isGroupCompany: false });
  assert.equal(expensive.appliedCombos.length, 0);

  const floorRes = evaluateCombos(
    [
      { productId: 'p-pintura', categoryId: null, brandId: null, priceDetal: 10, quantity: 1, discountPct: 0, priceOverridden: false },
      { productId: 'p-brocha', categoryId: null, brandId: null, priceDetal: 0.05, quantity: 1, discountPct: 0, priceOverridden: false },
    ],
    [makeCombo({ benefitType: 'DISCOUNT_PCT', benefitValue: 90 })],
    { todayKey: today, isGroupCompany: false },
  );
  assert.equal(floorRes.appliedCombos.length, 1);
  assert.equal(floorRes.resolvedItems.find((i) => i.comboRole === 'REWARD')?.unitPrice, 0.01);
}

// 9. Sugerencias cuando detonante está y falta beneficio
{
  const items: ComboCartInput[] = [
    { productId: 'p-pintura', categoryId: null, brandId: null, priceDetal: 10, quantity: 1, discountPct: 0, priceOverridden: false },
  ];
  const res = evaluateCombos(items, [makeCombo({ rewardQty: 3 })], { todayKey: today, isGroupCompany: false });
  assert.equal(res.suggestions.length, 1);
  assert.equal(res.suggestions[0].remainingRewardQty, 3);
}

// 10. Validación de devolución parcial NCV (1:1)
{
  const invoiceItems = [
    { id: 'ii-1', productName: 'Pintura', quantity: 1, unitPriceWithIva: 9.99, comboId: 'c1', comboName: 'Pintura + Brocha', comboRole: 'TRIGGER' as const, comboOriginalPriceUsd: null },
    { id: 'ii-2', productName: 'Brocha', quantity: 1, unitPriceWithIva: 1.0, comboId: 'c1', comboName: 'Pintura + Brocha', comboRole: 'REWARD' as const, comboOriginalPriceUsd: 3.0 },
  ];
  const comboMeta = new Map([['c1', { triggerMinQty: 1, rewardQty: 1 }]]);

  // Devolver solo pintura -> bloquea y reporta $2 de ahorro injustificado
  const blocked = validateComboPartialReturn({
    invoiceItems,
    alreadyReturnedByItemId: new Map(),
    returningByItemId: new Map([['ii-1', 1]]),
    comboMeta,
  });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.violations.length, 1);
  assert.equal(blocked.violations[0].unjustifiedSavingsUsd, 2);

  // Devolver ambos -> ok
  const full = validateComboPartialReturn({
    invoiceItems,
    alreadyReturnedByItemId: new Map(),
    returningByItemId: new Map([['ii-1', 1], ['ii-2', 1]]),
    comboMeta,
  });
  assert.equal(full.ok, true);
}

// 11. Semáforo de margen combinado (fiscal vs no fiscal, con brecha)
{
  const m = computeComboMargin({
    triggerPriceWithIva: 9.99,
    triggerIvaRate: 0.16,
    triggerEffectiveCostUsd: 5.5,
    triggerMinQty: 1,
    rewardOriginalPriceWithIva: 3.0,
    rewardPromoPriceWithIva: 1.0,
    rewardIvaRate: 0.16,
    rewardEffectiveCostUsd: 1.5,
    rewardQty: 1,
  });
  assert.equal(m.status, 'OK');
  assert.ok(m.fiscalProfitUsd > 0);
  assert.ok(m.nonFiscalProfitUsd > m.fiscalProfitUsd);

  const loss = computeComboMargin({
    triggerPriceWithIva: 5.0,
    triggerIvaRate: 0.16,
    triggerEffectiveCostUsd: 4.5,
    triggerMinQty: 1,
    rewardOriginalPriceWithIva: 3.0,
    rewardPromoPriceWithIva: 0.5,
    rewardIvaRate: 0.16,
    rewardEffectiveCostUsd: 2.0,
    rewardQty: 1,
  });
  assert.equal(loss.status, 'LOSS');
}

// 12. Devolución parcial NCV con combo 1:3: devolver solo el taladro deja 3 mechas promo sin respaldo y reporta diferencia exacta ($6)
{
  const invoiceItems = [
    { id: 'ii-taladro', productName: 'Taladro 1/2"', quantity: 1, unitPriceWithIva: 50.0, comboId: 'c-taladro', comboName: 'Taladro + 3 Mechas', comboRole: 'TRIGGER' as const, comboOriginalPriceUsd: null },
    { id: 'ii-mecha-promo', productName: 'Mecha 3/8"', quantity: 3, unitPriceWithIva: 1.0, comboId: 'c-taladro', comboName: 'Taladro + 3 Mechas', comboRole: 'REWARD' as const, comboOriginalPriceUsd: 3.0 },
    { id: 'ii-mecha-normal', productName: 'Mecha 3/8"', quantity: 2, unitPriceWithIva: 3.0, comboId: null, comboName: null, comboRole: null, comboOriginalPriceUsd: null },
  ];
  const comboMeta = new Map([['c-taladro', { triggerMinQty: 1, rewardQty: 3 }]]);

  const blocked = validateComboPartialReturn({
    invoiceItems,
    alreadyReturnedByItemId: new Map(),
    returningByItemId: new Map([['ii-taladro', 1]]),
    comboMeta,
  });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.violations.length, 1);
  assert.equal(blocked.violations[0].comboId, 'c-taladro');
  assert.equal(blocked.violations[0].comboName, 'Taladro + 3 Mechas');
  assert.equal(blocked.violations[0].excessRewardQty, 3);
  assert.equal(blocked.violations[0].unjustifiedSavingsUsd, 6);
  assert.deepEqual(blocked.violations[0].rewardItemIds, ['ii-mecha-promo']);
}

// 13. Devolución NCV solo de las 2 unidades normales (no combo) -> pasa sin bloqueo
{
  const invoiceItems = [
    { id: 'ii-taladro', productName: 'Taladro 1/2"', quantity: 1, unitPriceWithIva: 50.0, comboId: 'c-taladro', comboName: 'Taladro + 3 Mechas', comboRole: 'TRIGGER' as const, comboOriginalPriceUsd: null },
    { id: 'ii-mecha-promo', productName: 'Mecha 3/8"', quantity: 3, unitPriceWithIva: 1.0, comboId: 'c-taladro', comboName: 'Taladro + 3 Mechas', comboRole: 'REWARD' as const, comboOriginalPriceUsd: 3.0 },
    { id: 'ii-mecha-normal', productName: 'Mecha 3/8"', quantity: 2, unitPriceWithIva: 3.0, comboId: null, comboName: null, comboRole: null, comboOriginalPriceUsd: null },
  ];
  const comboMeta = new Map([['c-taladro', { triggerMinQty: 1, rewardQty: 3 }]]);

  const normalOnly = validateComboPartialReturn({
    invoiceItems,
    alreadyReturnedByItemId: new Map(),
    returningByItemId: new Map([['ii-mecha-normal', 2]]),
    comboMeta,
  });
  assert.equal(normalOnly.ok, true);
  assert.equal(normalOnly.violations.length, 0);
}

console.log('combo-engine.check.ts: ALL 13 TESTS PASSED');
