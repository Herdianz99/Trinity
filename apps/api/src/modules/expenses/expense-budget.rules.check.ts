import * as assert from 'assert';
import {
  computeMonthlyExpenseBudget,
  previousYearMonth,
  simulateExpenseImpact,
  validateBudgetAllocations,
  yearMonthBounds,
} from './expense-budget.rules';

function run() {
  // 1. Ventanas de mes y cambio de ano (Caracas UTC-4)
  assert.strictEqual(previousYearMonth('2026-12'), '2026-11');
  assert.strictEqual(previousYearMonth('2026-01'), '2025-12');
  const nov = yearMonthBounds('2026-11');
  assert.strictEqual(nov.fromYmd, '2026-11-01');
  assert.strictEqual(nov.toYmd, '2026-11-30');
  assert.strictEqual(nov.gte.toISOString(), '2026-11-01T04:00:00.000Z');
  assert.strictEqual(nov.lte.toISOString(), '2026-12-01T03:59:59.999Z');

  // 2. Caso real La Grande Noviembre -> Diciembre 2026
  const grande = computeMonthlyExpenseBudget({
    yearMonth: '2026-12',
    prevNetSalesUsd: 659116.37,
    prevProfitUsd: 129364.41,
    growthPct: 8,
    categories: [
      { categoryId: 'nomina', categoryName: 'Nomina', expenseType: 'FIXED', pct: 35, excludeFromBudget: false, spentUsd: 21820.67, expenseCount: 4 },
      { categoryId: 'alquiler', categoryName: 'Alquiler', expenseType: 'FIXED', pct: 15, excludeFromBudget: false, spentUsd: 9225.22, expenseCount: 1 },
      { categoryId: 'auto', categoryName: 'Autoconsumo Grupo', expenseType: 'EXTRAORDINARY', pct: 0, excludeFromBudget: true, spentUsd: 30024.53, expenseCount: 12 },
      { categoryId: 'marketing', categoryName: 'Marketing', expenseType: 'EXTRAORDINARY', pct: 0, excludeFromBudget: false, spentUsd: 1015, expenseCount: 3 },
      { categoryId: 'varios', categoryName: 'Varios', expenseType: 'EXTRAORDINARY', pct: 0, excludeFromBudget: false, spentUsd: 4240.59, expenseCount: 8 },
    ],
  });

  assert.strictEqual(grande.prevYearMonth, '2026-11');
  assert.strictEqual(grande.growthReserveUsd, 52729.31);
  assert.strictEqual(grande.calculatedBudgetUsd, 76635.1);
  assert.strictEqual(grande.budgetUsd, 76635.1);
  assert.strictEqual(grande.profitCeilingUsd, 129364.41);
  assert.strictEqual(grande.insufficientProfit, false);
  // Autoconsumo NO cuenta en spentUsd
  assert.strictEqual(grande.spentUsd, 36301.48);
  assert.strictEqual(grande.excludedSpentUsd, 30024.53);
  assert.strictEqual(grande.alertLevel, 'OK');
  // 35% de 76635.10 = 26822.29; 15% = 11495.27; Otros (50%) = 76635.10 - 38317.56 = 38317.54 (sin residuo)
  const nominaRow = grande.assignedCategories.find((c) => c.categoryId === 'nomina')!;
  const alquilerRow = grande.assignedCategories.find((c) => c.categoryId === 'alquiler')!;
  assert.strictEqual(nominaRow.allocatedUsd, 26822.29);
  assert.strictEqual(nominaRow.status, 'WARNING'); // 21820.67 / 26822.29 = 81.35%
  assert.strictEqual(alquilerRow.allocatedUsd, 11495.27);
  assert.strictEqual(alquilerRow.status, 'WARNING'); // 80.25%
  assert.strictEqual(grande.unassignedPool.pct, 50);
  assert.strictEqual(
    Number((nominaRow.allocatedUsd + alquilerRow.allocatedUsd + grande.unassignedPool.allocatedUsd).toFixed(2)),
    76635.1,
  );
  assert.strictEqual(grande.unassignedPool.spentUsd, 5255.59);
  assert.strictEqual(grande.unassignedPool.breakdown.length, 2);

  // 3. Alerta 1 (OVER_BUDGET): supera 76.635,10 pero no 129.364,41
  const alert1 = computeMonthlyExpenseBudget({
    yearMonth: '2026-12',
    prevNetSalesUsd: 659116.37,
    prevProfitUsd: 129364.41,
    growthPct: 8,
    categories: [
      { categoryId: 'nomina', categoryName: 'Nomina', expenseType: 'FIXED', pct: 35, excludeFromBudget: false, spentUsd: 80000, expenseCount: 5 },
    ],
  });
  assert.strictEqual(alert1.alertLevel, 'OVER_BUDGET');
  assert.strictEqual(alert1.overBudgetUsd, 3364.9);
  assert.strictEqual(alert1.growthRemainingUsd, 49364.41);
  assert.strictEqual(alert1.overProfitUsd, 0);
  assert.strictEqual(alert1.exceededCategoriesCount, 1);

  // 4. Alerta 2 (OVER_PROFIT): supera toda la ganancia del mes anterior (129.364,41)
  const alert2 = computeMonthlyExpenseBudget({
    yearMonth: '2026-12',
    prevNetSalesUsd: 659116.37,
    prevProfitUsd: 129364.41,
    growthPct: 8,
    categories: [
      { categoryId: 'nomina', categoryName: 'Nomina', expenseType: 'FIXED', pct: 35, excludeFromBudget: false, spentUsd: 135000, expenseCount: 5 },
    ],
  });
  assert.strictEqual(alert2.alertLevel, 'OVER_PROFIT');
  assert.strictEqual(alert2.overProfitUsd, 5635.59);
  assert.strictEqual(alert2.growthRemainingUsd, 0);

  // 5. Caso borde: ganancia <= crecimiento (budget calculado = 0) y override manual
  const tight = computeMonthlyExpenseBudget({
    yearMonth: '2026-12',
    prevNetSalesUsd: 100000,
    prevProfitUsd: 5000,
    growthPct: 8, // crecimiento = 8000 > 5000
    categories: [],
  });
  assert.strictEqual(tight.calculatedBudgetUsd, 0);
  assert.strictEqual(tight.budgetUsd, 0);
  assert.strictEqual(tight.insufficientProfit, true);

  const manual = computeMonthlyExpenseBudget({
    yearMonth: '2026-12',
    prevNetSalesUsd: 100000,
    prevProfitUsd: 5000,
    growthPct: 8,
    manualBudgetUsd: 12000,
    categories: [
      { categoryId: 'nomina', categoryName: 'Nomina', expenseType: 'FIXED', pct: 50, excludeFromBudget: false, spentUsd: 4000, expenseCount: 1 },
    ],
  });
  assert.strictEqual(manual.budgetUsd, 12000);
  assert.strictEqual(manual.assignedCategories[0].allocatedUsd, 6000);
  assert.strictEqual(manual.alertLevel, 'OK');

  // 6. Validaciones de porcentajes (> 100% falla, excluidas no suman)
  const bad = validateBudgetAllocations(8, [{ pct: 60 }, { pct: 45 }]);
  assert.strictEqual(bad.ok, false);
  const okWithExcluded = validateBudgetAllocations(8, [
    { pct: 60, excludeFromBudget: false },
    { pct: 40, excludeFromBudget: false },
    { pct: 50, excludeFromBudget: true },
  ]);
  assert.strictEqual(okWithExcluded.ok, true);

  // 7. Simulacion preventiva en modal de Nuevo Gasto
  const simNomina = simulateExpenseImpact(grande, { categoryId: 'nomina', amountUsd: 6000 });
  assert.strictEqual(simNomina.excluded, false);
  assert.strictEqual(simNomina.categoryExceeded, true); // 21820.67 + 6000 = 27820.67 > 26822.29
  assert.strictEqual(simNomina.exceedsBudget, false); // 36301.48 + 6000 = 42301.48 < 76635.10

  const simOverProfit = simulateExpenseImpact(grande, { categoryId: 'marketing', amountUsd: 95000 });
  assert.strictEqual(simOverProfit.isUnassignedPool, true);
  assert.strictEqual(simOverProfit.exceedsProfit, true);
  assert.strictEqual(simOverProfit.projectedAlertLevel, 'OVER_PROFIT');

  const simExcluded = simulateExpenseImpact(grande, { categoryId: 'auto', amountUsd: 200000 });
  assert.strictEqual(simExcluded.excluded, true);
  assert.strictEqual(simExcluded.exceedsBudget, false);
  assert.strictEqual(simExcluded.exceedsProfit, false);

  console.log('expense-budget.rules.check.ts: 7/7 OK');
}

run();
