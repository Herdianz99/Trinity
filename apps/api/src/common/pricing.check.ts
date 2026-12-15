// Verificacion sin jest: node apps/api/src/common/pricing.check.ts
import assert from 'node:assert/strict';
import {
  resolveBregaPct,
  computeSellingPrices,
  effectiveGananciaDetalPct,
  isBelowMinGanancia,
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

console.log(`ALL ${passed} PRICING CHECKS PASSED`);
