// Verificacion sin jest: node apps/api/src/common/pricing.check.ts
import assert from 'node:assert/strict';
import {
  resolveBregaPct,
  computeSellingPrices,
  effectiveGananciaDetalPct,
  isBelowMinGanancia,
  stripIvaUnitPrice,
  computeInvoiceLineTotals,
  computePriceWithForcedBrega,
} from './pricing.ts';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`✓ ${name}`);
}

test('producto de formula devuelve su gananciaPct exacta', () => {
  const pct = effectiveGananciaDetalPct({
    costUsd: 10,
    priceDetal: 18.79,
    gananciaPct: 35,
    manualPrice: false,
    ivaMultiplier: 1.16,
    bregaPct: 20,
  });
  assert.strictEqual(pct, 35);
  assert.strictEqual(isBelowMinGanancia(pct, 40), true);
  assert.strictEqual(isBelowMinGanancia(pct, 35), false);
  assert.strictEqual(isBelowMinGanancia(pct, 30), false);
});

test('producto manual calcula ganancia implicita contra costo con brecha sin IVA', () => {
  // Costo $10, brecha 20% => costo efectivo $12.
  // Precio detal $18.096 con IVA 16% => sin IVA $15.60 => ganancia (15.60 / 12 - 1) * 100 = 30%.
  const pct = effectiveGananciaDetalPct({
    costUsd: 10,
    priceDetal: 18.096,
    gananciaPct: 0,
    manualPrice: true,
    ivaMultiplier: 1.16,
    bregaPct: 20,
  });
  assert.ok(pct !== null && Math.abs(pct - 30) < 0.01, `esperado ~30, recibido ${pct}`);
  assert.strictEqual(isBelowMinGanancia(pct, 40), true);
  assert.strictEqual(isBelowMinGanancia(pct, 30), false);
});

test('producto manual vendiendo a perdida da ganancia negativa y dispara alerta', () => {
  // Costo $10, brecha 20% => costo efectivo $12. Precio detal $11.60 (IVA 16%) => sin IVA $10 => -16.67%
  const pct = effectiveGananciaDetalPct({
    costUsd: 10,
    priceDetal: 11.6,
    gananciaPct: 50, // ignorado porque es manualPrice
    manualPrice: true,
    ivaMultiplier: 1.16,
    bregaPct: 20,
  });
  assert.ok(pct !== null && pct < -16 && pct > -17, `esperado ~-16.67, recibido ${pct}`);
  assert.strictEqual(isBelowMinGanancia(pct, 40), true);
});

test('producto con costo 0 retorna null y no dispara alerta', () => {
  const pct = effectiveGananciaDetalPct({
    costUsd: 0,
    priceDetal: 10,
    gananciaPct: 0,
    manualPrice: false,
    ivaMultiplier: 1.16,
    bregaPct: 20,
  });
  assert.strictEqual(pct, null);
  assert.strictEqual(isBelowMinGanancia(pct, 40), false);
});

test('umbral 0 o negativo desactiva la alerta siempre', () => {
  assert.strictEqual(isBelowMinGanancia(5, 0), false);
  assert.strictEqual(isBelowMinGanancia(-10, 0), false);
  assert.strictEqual(isBelowMinGanancia(5, -5), false);
});

test('tolerancia evita falso positivo cuando ganancia es 40.0000% exacto con ruido float', () => {
  assert.strictEqual(isBelowMinGanancia(39.99995, 40), false);
  assert.strictEqual(isBelowMinGanancia(39.99, 40), true);
});

test('consistencia entre computeSellingPrices y effectiveGananciaDetalPct para manualPrice', () => {
  const bregaPct = resolveBregaPct({ bregaApplies: true, categoryBregaPct: 0, bregaGlobalPct: 20 });
  const { priceDetal } = computeSellingPrices({
    costUsd: 25,
    gananciaPct: 40,
    gananciaMayorPct: 20,
    ivaMultiplier: 1.16,
    bregaPct,
  });
  const pct = effectiveGananciaDetalPct({
    costUsd: 25,
    priceDetal,
    gananciaPct: 0,
    manualPrice: true,
    ivaMultiplier: 1.16,
    bregaPct,
  });
  assert.ok(pct !== null && Math.abs(pct - 40) < 0.05, `esperado ~40, recibido ${pct}`);
});

test('stripIvaUnitPrice quita IVA 16% al caso real GEN00003: $9.40 -> $8.10', () => {
  assert.strictEqual(stripIvaUnitPrice(9.4, 'GENERAL'), 8.1);
  assert.strictEqual(stripIvaUnitPrice(11.6, 'GENERAL'), 10);
  assert.strictEqual(stripIvaUnitPrice(10.8, 'REDUCED'), 10);
  assert.strictEqual(stripIvaUnitPrice(13.1, 'SPECIAL'), 10);
  assert.strictEqual(stripIvaUnitPrice(9.4, 'EXEMPT'), 9.4);
});

test('computeInvoiceLineTotals con excludeIva=true calcula exactamente sin IVA', () => {
  // 1 unidad de GEN00003 ($9.40 con IVA 16%) -> Base $8.10 + IVA $0.00 = Total $8.10
  const one = computeInvoiceLineTotals({
    priceWithIva: 9.4,
    productIvaType: 'GENERAL',
    quantity: 1,
    discountPct: 0,
    exchangeRate: 100,
    excludeIva: true,
    serieIsVatExempt: false,
  });
  assert.strictEqual(one.effectiveIvaType, 'EXEMPT');
  assert.strictEqual(one.baseUnitPrice, 8.1);
  assert.strictEqual(one.ivaAmount, 0);
  assert.strictEqual(one.lineIvaBs, 0);
  assert.strictEqual(one.totalUsd, 8.1);
  assert.strictEqual(one.lineTotalBs, 810);

  // 10 unidades -> 10 * $8.10 = $81.00 exactos (sin residuo de centavos)
  const ten = computeInvoiceLineTotals({
    priceWithIva: 9.4,
    productIvaType: 'GENERAL',
    quantity: 10,
    discountPct: 0,
    exchangeRate: 100,
    excludeIva: true,
    serieIsVatExempt: false,
  });
  assert.strictEqual(ten.totalUsd, 81);
  assert.strictEqual(ten.lineTotalBs, 8100);

  // Con 10% descuento sobre 1 unidad sin IVA -> $8.10 * 0.9 = $7.29
  const disc = computeInvoiceLineTotals({
    priceWithIva: 9.4,
    productIvaType: 'GENERAL',
    quantity: 1,
    discountPct: 10,
    exchangeRate: 100,
    excludeIva: true,
    serieIsVatExempt: false,
  });
  assert.strictEqual(Math.round(disc.totalUsd * 100) / 100, 7.29);
  assert.strictEqual(disc.ivaAmount, 0);
});

test('computeInvoiceLineTotals con excludeIva=false mantiene el IVA normal del producto', () => {
  const normal = computeInvoiceLineTotals({
    priceWithIva: 9.4,
    productIvaType: 'GENERAL',
    quantity: 1,
    discountPct: 0,
    exchangeRate: 100,
    excludeIva: false,
    serieIsVatExempt: false,
  });
  assert.strictEqual(normal.effectiveIvaType, 'GENERAL');
  assert.ok(Math.abs(normal.totalUsd - 9.4) < 0.001);
  assert.ok(normal.ivaAmount > 1.29 && normal.ivaAmount < 1.3);
});

test('computePriceWithForcedBrega aplica brecha global a producto sin brecha (formula Detal y Mayor)', () => {
  // Costo $5, ganancia Detal 40%, Mayor 20%, IVA 16%, brecha global 15%
  // Sin brecha Detal: 5 * 1.40 * 1.16 = $8.12; con brecha 15%: 5 * 1.15 * 1.40 * 1.16 = $9.34
  const detal = computePriceWithForcedBrega({
    basePrice: 8.12,
    costUsd: 5,
    gananciaPct: 40,
    gananciaMayorPct: 20,
    priceType: 'DETAL',
    ivaType: 'GENERAL',
    manualPrice: false,
    isService: false,
    bregaApplies: false,
    categoryBregaPct: 0,
    bregaGlobalPct: 15,
  });
  assert.strictEqual(detal.priceWithBrega, 9.34);
  assert.strictEqual(detal.appliedExtraBregaPct, 15);
  assert.strictEqual(detal.effectiveBregaPct, 15);

  // Mayor: 5 * 1.15 * 1.20 * 1.16 = $8.004 -> $8.00
  const mayor = computePriceWithForcedBrega({
    basePrice: 6.96,
    costUsd: 5,
    gananciaPct: 40,
    gananciaMayorPct: 20,
    priceType: 'MAYOR',
    ivaType: 'GENERAL',
    manualPrice: false,
    isService: false,
    bregaApplies: false,
    categoryBregaPct: 0,
    bregaGlobalPct: 15,
  });
  assert.strictEqual(mayor.priceWithBrega, 8);
  assert.strictEqual(mayor.appliedExtraBregaPct, 15);
  assert.strictEqual(mayor.effectiveBregaPct, 15);
});

test('computePriceWithForcedBrega prioriza brecha de categoria raiz sobre la global', () => {
  // Costo $10, ganancia 30%, IVA 16%, categoria raiz 25% (global 15%) -> 10 * 1.25 * 1.30 * 1.16 = $18.85
  const res = computePriceWithForcedBrega({
    basePrice: 15.08,
    costUsd: 10,
    gananciaPct: 30,
    gananciaMayorPct: 20,
    priceType: 'DETAL',
    ivaType: 'GENERAL',
    manualPrice: false,
    isService: false,
    bregaApplies: false,
    categoryBregaPct: 25,
    bregaGlobalPct: 15,
  });
  assert.strictEqual(res.priceWithBrega, 18.85);
  assert.strictEqual(res.appliedExtraBregaPct, 25);
  assert.strictEqual(res.effectiveBregaPct, 25);
});

test('computePriceWithForcedBrega NO duplica brecha si el producto ya tiene bregaApplies=true', () => {
  const res = computePriceWithForcedBrega({
    basePrice: 9.34,
    costUsd: 5,
    gananciaPct: 40,
    gananciaMayorPct: 20,
    priceType: 'DETAL',
    ivaType: 'GENERAL',
    manualPrice: false,
    isService: false,
    bregaApplies: true,
    categoryBregaPct: 0,
    bregaGlobalPct: 15,
  });
  assert.strictEqual(res.priceWithBrega, 9.34);
  assert.strictEqual(res.appliedExtraBregaPct, 0);
  assert.strictEqual(res.effectiveBregaPct, 15);
});

test('computePriceWithForcedBrega escala precio manual y respeta servicios y brecha 0%', () => {
  const manual = computePriceWithForcedBrega({
    basePrice: 10,
    costUsd: 5,
    gananciaPct: 40,
    gananciaMayorPct: 20,
    priceType: 'DETAL',
    ivaType: 'GENERAL',
    manualPrice: true,
    isService: false,
    bregaApplies: false,
    categoryBregaPct: 0,
    bregaGlobalPct: 20,
  });
  assert.strictEqual(manual.priceWithBrega, 12);
  assert.strictEqual(manual.appliedExtraBregaPct, 20);

  const service = computePriceWithForcedBrega({
    basePrice: 25,
    costUsd: 0,
    gananciaPct: 0,
    gananciaMayorPct: 0,
    priceType: 'DETAL',
    ivaType: 'EXEMPT',
    manualPrice: true,
    isService: true,
    bregaApplies: false,
    categoryBregaPct: 0,
    bregaGlobalPct: 20,
  });
  assert.strictEqual(service.priceWithBrega, 25);
  assert.strictEqual(service.appliedExtraBregaPct, 0);

  const zeroBrecha = computePriceWithForcedBrega({
    basePrice: 8.12,
    costUsd: 5,
    gananciaPct: 40,
    gananciaMayorPct: 20,
    priceType: 'DETAL',
    ivaType: 'GENERAL',
    manualPrice: false,
    isService: false,
    bregaApplies: false,
    categoryBregaPct: 0,
    bregaGlobalPct: 0,
  });
  assert.strictEqual(zeroBrecha.priceWithBrega, 8.12);
  assert.strictEqual(zeroBrecha.appliedExtraBregaPct, 0);
});

console.log(`ALL ${passed} PRICING CHECKS PASSED`);
