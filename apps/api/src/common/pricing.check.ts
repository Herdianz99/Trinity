// Verificacion sin jest: node apps/api/src/common/pricing.check.ts
import assert from 'node:assert/strict';
import {
  resolveBregaPct,
  computeSellingPrices,
  effectiveGananciaDetalPct,
  isBelowMinGanancia,
  stripIvaUnitPrice,
  computeInvoiceLineTotals,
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

console.log(`ALL ${passed} PRICING CHECKS PASSED`);
