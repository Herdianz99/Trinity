// Verificacion sin jest: node apps/api/src/common/brecha-fund.check.ts
import assert from 'node:assert/strict';
import {
  computeInvoiceDivisaShare,
  computeLineBrechaUsd,
  computeLineDivisaDiscountAbsorbedUsd,
  buildDifferentialFundSummary,
  applyFinancialPaymentsToFund,
} from './brecha-fund.ts';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`✓ ${name}`);
}

function near(actual: number, expected: number, eps = 1e-4) {
  assert.ok(
    Math.abs(actual - expected) <= eps,
    `esperado ${expected}, recibido ${actual}`,
  );
}

// Ejemplo canonico: Costo base $100, Brecha 20% -> costUsd = $120, Ganancia 40% -> lista sin IVA = $168.00
// Configuracion: divisaDiscountPct = 10%

test('caso 1: pago en Bs sin descuento -> fondo $20, ganancia $48, cuadre exacto $168', () => {
  const share = computeInvoiceDivisaShare({
    totalUsd: 168,
    payments: [{ amountUsd: 168, isDivisa: false }],
  });
  assert.strictEqual(share, 0);

  const brecha = computeLineBrechaUsd({ costUsd: 120, quantity: 1, bregaPct: 20 });
  const absorbed = computeLineDivisaDiscountAbsorbedUsd({
    revenueNet: 168,
    discountPct: 0,
    divisaDiscountPct: 10,
    divisaShare: share,
  });
  const baseProfit = 168 - 120;
  const adjustedProfit = baseProfit + absorbed;
  const fund = buildDifferentialFundSummary({
    salesBrechaUsd: brecha,
    returnsBrechaUsd: 0,
    salesDivisaDiscountUsd: absorbed,
    returnsDivisaDiscountUsd: 0,
  });

  near(fund.generatedUsd, 20);
  near(fund.divisaDiscountUsd, 0);
  near(fund.netUsd, 20);
  near(adjustedProfit, 48);
  near(100 + fund.netUsd + adjustedProfit, 168);
});

test('caso 2: pago 100% divisa con 10% desc -> fondo $3.20, ganancia $48.00, cuadre $151.20', () => {
  const revNet = 168 * 0.9; // 151.20
  const share = computeInvoiceDivisaShare({
    totalUsd: revNet,
    payments: [{ amountUsd: revNet, isDivisa: true }],
  });
  assert.strictEqual(share, 1);

  const brecha = computeLineBrechaUsd({ costUsd: 120, quantity: 1, bregaPct: 20 });
  const absorbed = computeLineDivisaDiscountAbsorbedUsd({
    revenueNet: revNet,
    discountPct: 10,
    divisaDiscountPct: 10,
    divisaShare: share,
  });
  const adjustedProfit = revNet - 120 + absorbed;
  const fund = buildDifferentialFundSummary({
    salesBrechaUsd: brecha,
    returnsBrechaUsd: 0,
    salesDivisaDiscountUsd: absorbed,
    returnsDivisaDiscountUsd: 0,
  });

  near(fund.generatedUsd, 20);
  near(fund.divisaDiscountUsd, 16.8);
  near(fund.netUsd, 3.2);
  near(adjustedProfit, 48);
  near(100 + fund.netUsd + adjustedProfit, revNet);
});

test('caso 3: pago 100% divisa con 13% (10% divisa + 3% cashback) -> 10% del fondo, 3% de ganancia', () => {
  const revNet = 168 * 0.87; // 146.16
  const share = computeInvoiceDivisaShare({
    totalUsd: revNet,
    payments: [{ amountUsd: revNet, isDivisa: true }],
  });
  const brecha = computeLineBrechaUsd({ costUsd: 120, quantity: 1, bregaPct: 20 });
  const absorbed = computeLineDivisaDiscountAbsorbedUsd({
    revenueNet: revNet,
    discountPct: 13,
    divisaDiscountPct: 10,
    divisaShare: share,
  });
  const adjustedProfit = revNet - 120 + absorbed;
  const fund = buildDifferentialFundSummary({
    salesBrechaUsd: brecha,
    returnsBrechaUsd: 0,
    salesDivisaDiscountUsd: absorbed,
    returnsDivisaDiscountUsd: 0,
  });

  near(fund.generatedUsd, 20);
  near(fund.divisaDiscountUsd, 16.8);
  near(fund.netUsd, 3.2);
  // 48.00 - 3% de 168 (5.04) = 42.96
  near(adjustedProfit, 42.96);
  near(100 + fund.netUsd + adjustedProfit, revNet);
});

test('caso 4: pago en Bs con 10% desc -> no toca el fondo, todo el descuento sale de ganancia', () => {
  const revNet = 168 * 0.9; // 151.20
  const share = computeInvoiceDivisaShare({
    totalUsd: revNet,
    payments: [{ amountUsd: revNet, isDivisa: false }],
  });
  const brecha = computeLineBrechaUsd({ costUsd: 120, quantity: 1, bregaPct: 20 });
  const absorbed = computeLineDivisaDiscountAbsorbedUsd({
    revenueNet: revNet,
    discountPct: 10,
    divisaDiscountPct: 10,
    divisaShare: share,
  });

  assert.strictEqual(absorbed, 0);
  near(brecha, 20);
  near(revNet - 120 + absorbed, 31.2);
});

test('caso 5: pago mixto 60% divisa / 40% Bs con 10% desc -> absorbe exactamente 60%', () => {
  const revNet = 151.2;
  const share = computeInvoiceDivisaShare({
    totalUsd: revNet,
    payments: [
      { amountUsd: revNet * 0.6, isDivisa: true },
      { amountUsd: revNet * 0.4, isDivisa: false },
    ],
  });
  near(share, 0.6);

  const absorbed = computeLineDivisaDiscountAbsorbedUsd({
    revenueNet: revNet,
    discountPct: 10,
    divisaDiscountPct: 10,
    divisaShare: share,
  });
  // 16.80 * 0.60 = 10.08
  near(absorbed, 10.08);
});

test('caso 6: pago en divisa con vuelto (billete de $200 para factura de $151.20 + IGTF) -> share = 1.0', () => {
  const share = computeInvoiceDivisaShare({
    totalUsd: 155.74, // 151.20 + 4.54 IGTF
    igtfUsd: 4.54,
    payments: [{ amountUsd: 200, isDivisa: true }],
  });
  assert.strictEqual(share, 1);
});

test('caso 7: articulo sin brecha (bregaPct = 0) pagado en divisa con 10% -> brecha 0, absorbe del fondo global', () => {
  const brecha = computeLineBrechaUsd({ costUsd: 50, quantity: 2, bregaPct: 0 });
  assert.strictEqual(brecha, 0);

  // Lista $140, cobrado $126 (-10%)
  const absorbed = computeLineDivisaDiscountAbsorbedUsd({
    revenueNet: 126,
    discountPct: 10,
    divisaDiscountPct: 10,
    divisaShare: 1,
  });
  near(absorbed, 14);
});

test('caso 8: descuento menor al tope (5% con tope 10%) -> absorbe solo 5%', () => {
  // Lista $100, cobrado $95 (-5%)
  const absorbed = computeLineDivisaDiscountAbsorbedUsd({
    revenueNet: 95,
    discountPct: 5,
    divisaDiscountPct: 10,
    divisaShare: 1,
  });
  near(absorbed, 5);
});

test('caso 9: devolucion total (100%) cancela exactamente ganancia y fondo a $0.00', () => {
  const revNet = 151.2;
  const salesBrecha = computeLineBrechaUsd({ costUsd: 120, quantity: 2, bregaPct: 20 });
  const salesAbs = computeLineDivisaDiscountAbsorbedUsd({
    revenueNet: revNet * 2,
    discountPct: 10,
    divisaDiscountPct: 10,
    divisaShare: 1,
  });

  const retBrecha = computeLineBrechaUsd({ costUsd: 120, quantity: 2, bregaPct: 20 });
  const retAbs = computeLineDivisaDiscountAbsorbedUsd({
    revenueNet: revNet * 2,
    discountPct: 10,
    divisaDiscountPct: 10,
    divisaShare: 1,
  });

  const fund = buildDifferentialFundSummary({
    salesBrechaUsd: salesBrecha,
    returnsBrechaUsd: retBrecha,
    salesDivisaDiscountUsd: salesAbs,
    returnsDivisaDiscountUsd: retAbs,
  });

  assert.strictEqual(fund.generatedUsd, 0);
  assert.strictEqual(fund.divisaDiscountUsd, 0);
  assert.strictEqual(fund.netUsd, 0);
});

test('caso 10: devolucion parcial (1 de 2 unidades) deja exactamente la mitad en ganancia y fondo', () => {
  const revNetUnit = 151.2;
  const salesBrecha = computeLineBrechaUsd({ costUsd: 120, quantity: 2, bregaPct: 20 });
  const salesAbs = computeLineDivisaDiscountAbsorbedUsd({
    revenueNet: revNetUnit * 2,
    discountPct: 10,
    divisaDiscountPct: 10,
    divisaShare: 1,
  });

  const retBrecha = computeLineBrechaUsd({ costUsd: 120, quantity: 1, bregaPct: 20 });
  const retAbs = computeLineDivisaDiscountAbsorbedUsd({
    revenueNet: revNetUnit * 1,
    discountPct: 10,
    divisaDiscountPct: 10,
    divisaShare: 1,
  });

  const fund = buildDifferentialFundSummary({
    salesBrechaUsd: salesBrecha,
    returnsBrechaUsd: retBrecha,
    salesDivisaDiscountUsd: salesAbs,
    returnsDivisaDiscountUsd: retAbs,
  });

  near(fund.generatedUsd, 20);
  near(fund.divisaDiscountUsd, 16.8);
  near(fund.netUsd, 3.2);
});

test('caso 11: opt-in apagado (divisaDiscountPct = 0) -> absorcion siempre 0', () => {
  const absorbed = computeLineDivisaDiscountAbsorbedUsd({
    revenueNet: 151.2,
    discountPct: 10,
    divisaDiscountPct: 0,
    divisaShare: 1,
  });
  assert.strictEqual(absorbed, 0);
});

test('caso 12: applyFinancialPaymentsToFund descuenta pagos CxP financieras y deja saldo positivo', () => {
  const base = buildDifferentialFundSummary({
    salesBrechaUsd: 1500,
    returnsBrechaUsd: 0,
    salesDivisaDiscountUsd: 300,
    returnsDivisaDiscountUsd: 0,
  });
  const res = applyFinancialPaymentsToFund(base, 850.25, 3);
  assert.strictEqual(res.netUsd, 1200);
  assert.strictEqual(res.financialPaidUsd, 850.25);
  assert.strictEqual(res.financialPaidCount, 3);
  assert.strictEqual(res.remainingAfterFinancialUsd, 349.75);
});

test('caso 13: applyFinancialPaymentsToFund permite saldo negativo si pagos superan lo generado', () => {
  const base = buildDifferentialFundSummary({
    salesBrechaUsd: 500,
    returnsBrechaUsd: 100,
    salesDivisaDiscountUsd: 50,
    returnsDivisaDiscountUsd: 0,
  });
  const res = applyFinancialPaymentsToFund(base, 600, 2);
  assert.strictEqual(res.netUsd, 350);
  assert.strictEqual(res.remainingAfterFinancialUsd, -250);
});

console.log(`\nTodas las pruebas pasaron (${passed}/${passed}).`);
