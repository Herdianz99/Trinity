// Verificacion sin jest: node apps/api/src/modules/exhibition/exhibition-pending.rules.check.ts
import assert from 'node:assert/strict';
import {
  isDefaultExcludedPrintAreaName,
  resolveProductPrintAreaId,
  calendarDaysBetweenYmd,
  classifyPendingUrgency,
  sortPendingItems,
  summarizePendingItems,
  filterPendingQuick,
} from './exhibition-pending.rules.ts';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`✓ ${name}`);
}

test('detecta Despacho Externo con mayusculas, acentos o espacios extra', () => {
  assert.strictEqual(isDefaultExcludedPrintAreaName('Despacho Externo'), true);
  assert.strictEqual(isDefaultExcludedPrintAreaName('  DESPACHO   EXTERNO '), true);
  assert.strictEqual(isDefaultExcludedPrintAreaName('Despachó Externo Patio'), true);
  assert.strictEqual(isDefaultExcludedPrintAreaName('Despacho Interno'), false);
  assert.strictEqual(isDefaultExcludedPrintAreaName('Almacen Principal'), false);
  assert.strictEqual(isDefaultExcludedPrintAreaName(''), false);
});

test('resuelve printAreaId de la categoria o cae al area por defecto', () => {
  assert.strictEqual(resolveProductPrintAreaId('area-ext', 'area-def'), 'area-ext');
  assert.strictEqual(resolveProductPrintAreaId(null, 'area-def'), 'area-def');
  assert.strictEqual(resolveProductPrintAreaId(undefined, 'area-def'), 'area-def');
  assert.strictEqual(resolveProductPrintAreaId(null, null), null);
});

test('calcula dias calendario entre fechas YYYY-MM-DD sin negativos', () => {
  assert.strictEqual(calendarDaysBetweenYmd('2026-12-21', '2026-12-21'), 0);
  assert.strictEqual(calendarDaysBetweenYmd('2026-11-21', '2026-12-21'), 30);
  assert.strictEqual(calendarDaysBetweenYmd('2026-12-06', '2026-12-21'), 15);
  assert.strictEqual(calendarDaysBetweenYmd('2026-12-25', '2026-12-21'), 0);
});

test('clasifica urgencia por dias sin exhibir', () => {
  assert.strictEqual(classifyPendingUrgency(null), 'none');
  assert.strictEqual(classifyPendingUrgency(0), 'normal');
  assert.strictEqual(classifyPendingUrgency(14), 'normal');
  assert.strictEqual(classifyPendingUrgency(15), 'warning');
  assert.strictEqual(classifyPendingUrgency(29), 'warning');
  assert.strictEqual(classifyPendingUrgency(30), 'critical');
  assert.strictEqual(classifyPendingUrgency(75), 'critical');
});

const sample = [
  { id: 'sold-old', name: 'A', unitsSold: 5, daysSincePurchase: 45, totalStock: 10 },
  { id: 'zero-mid', name: 'B', unitsSold: 0, daysSincePurchase: 20, totalStock: 8 },
  { id: 'zero-old', name: 'C', unitsSold: 0, daysSincePurchase: 40, totalStock: 3 },
  { id: 'zero-nopurchase', name: 'D', unitsSold: 0, daysSincePurchase: null, totalStock: 50 },
  { id: 'sold-low', name: 'E', unitsSold: 1, daysSincePurchase: 10, totalStock: 2 },
  { id: 'zero-old-morestock', name: 'F', unitsSold: 0, daysSincePurchase: 40, totalStock: 12 },
];

test('orden priority pone 0 ventas mas viejos primero, sin compra al final del bucket, luego menos vendidos', () => {
  const ordered = sortPendingItems(sample, 'priority').map((x) => x.id);
  assert.deepStrictEqual(ordered, [
    'zero-old-morestock', // 0 ventas, 40d, stock 12
    'zero-old',           // 0 ventas, 40d, stock 3
    'zero-mid',           // 0 ventas, 20d
    'zero-nopurchase',    // 0 ventas, sin compra
    'sold-low',           // 1 venta, 10d
    'sold-old',           // 5 ventas, 45d
  ]);
});

test('orden oldest pone mas dias desde compra primero (null al final)', () => {
  const ordered = sortPendingItems(sample, 'oldest').map((x) => x.id);
  assert.deepStrictEqual(ordered, [
    'sold-old',           // 45d
    'zero-old-morestock', // 40d, 0 ventas, stock 12
    'zero-old',           // 40d, 0 ventas, stock 3
    'zero-mid',           // 20d
    'sold-low',           // 10d
    'zero-nopurchase',    // null
  ]);
});

test('orden least_sold ordena por menos ventas y desempata por mas dias', () => {
  const ordered = sortPendingItems(sample, 'least_sold').map((x) => x.id);
  assert.deepStrictEqual(ordered, [
    'zero-old-morestock',
    'zero-old',
    'zero-mid',
    'zero-nopurchase',
    'sold-low',
    'sold-old',
  ]);
});

test('summarizePendingItems y filterPendingQuick calculan KPIs y filtros rapidos correctamente', () => {
  const summary = summarizePendingItems(sample);
  assert.deepStrictEqual(summary, {
    total: 6,
    zeroSales: 4,
    over15Days: 4, // 45, 20, 40, 40
    over30Days: 3, // 45, 40, 40
    totalStockUnits: 85,
  });

  const onlyZeroOver30 = filterPendingQuick(sample, { zeroSalesOnly: true, minDays: 30 }).map((x) => x.id);
  assert.deepStrictEqual(onlyZeroOver30, ['zero-old', 'zero-old-morestock']);
});

console.log(`\nALL PASSED (${passed}/${passed})`);
