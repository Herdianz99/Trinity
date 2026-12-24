// Verificacion sin jest: node apps/api/src/modules/exhibition/exhibition-impact.rules.check.ts
import assert from 'node:assert/strict';
import {
  classifyImpactOutcome,
  isRecentExhibition,
  summarizeImpactItems,
  filterImpactItems,
  sortImpactItems,
  type ExhibitionImpactItem,
} from './exhibition-impact.rules.ts';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`✓ ${name}`);
}

test('clasifica resultados de impacto post-exhibicion correctamente', () => {
  assert.strictEqual(
    classifyImpactOutcome({ unitsSoldBefore: 0, unitsSoldAfter: 5, currentStock: 0 }),
    'SOLD_OUT',
  );
  assert.strictEqual(
    classifyImpactOutcome({ unitsSoldBefore: 3, unitsSoldAfter: 2, currentStock: 0 }),
    'SOLD_OUT',
  );
  assert.strictEqual(
    classifyImpactOutcome({ unitsSoldBefore: 0, unitsSoldAfter: 4, currentStock: 6 }),
    'TOOK_OFF',
  );
  assert.strictEqual(
    classifyImpactOutcome({ unitsSoldBefore: 2, unitsSoldAfter: 6, currentStock: 10 }),
    'SOLD',
  );
  assert.strictEqual(
    classifyImpactOutcome({ unitsSoldBefore: 0, unitsSoldAfter: 0, currentStock: 8 }),
    'NO_SALES',
  );
  assert.strictEqual(
    classifyImpactOutcome({ unitsSoldBefore: 5, unitsSoldAfter: 0, currentStock: 8 }),
    'NO_SALES',
  );
});

test('identifica exhibiciones recientes (< 7 dias)', () => {
  assert.strictEqual(isRecentExhibition(0), true);
  assert.strictEqual(isRecentExhibition(6), true);
  assert.strictEqual(isRecentExhibition(7), false);
  assert.strictEqual(isRecentExhibition(30), false);
});

const baseItem = (overrides: Partial<ExhibitionImpactItem>): ExhibitionImpactItem => ({
  id: 'p1',
  code: 'COD1',
  name: 'Producto',
  supplierRef: null,
  categoryId: 'cat1',
  categoryName: 'Herramientas',
  brandName: 'Total',
  priceDetal: 10,
  currentStock: 5,
  isExhibited: true,
  exhibitionLocation: 'Pasillo 1',
  placedAt: '2026-12-10T14:00:00.000Z',
  placedYmd: '2026-12-10',
  placedById: 'u1',
  placedByName: 'Carlos',
  lastPurchaseBeforeYmd: '2026-11-01',
  daysBeforeExhibition: 39,
  unitsSoldBefore: 0,
  daysAfterExhibition: 14,
  unitsSoldAfter: 3,
  salesUsdAfter: 30,
  outcome: 'TOOK_OFF',
  isRecent: false,
  ...overrides,
});

const sample: ExhibitionImpactItem[] = [
  baseItem({
    id: 'took-off',
    code: 'FER01',
    name: 'Taladro',
    unitsSoldBefore: 0,
    unitsSoldAfter: 6,
    salesUsdAfter: 180,
    currentStock: 4,
    daysBeforeExhibition: 40,
    placedAt: '2026-12-05T14:00:00.000Z',
    outcome: 'TOOK_OFF',
  }),
  baseItem({
    id: 'sold-out',
    code: 'FER02',
    name: 'Esmeril',
    unitsSoldBefore: 0,
    unitsSoldAfter: 4,
    salesUsdAfter: 200,
    currentStock: 0,
    daysBeforeExhibition: 20,
    placedAt: '2026-12-12T14:00:00.000Z',
    outcome: 'SOLD_OUT',
    placedById: 'u2',
    placedByName: 'Maria',
  }),
  baseItem({
    id: 'sold-regular',
    code: 'FER03',
    name: 'Llave',
    unitsSoldBefore: 3,
    unitsSoldAfter: 10,
    salesUsdAfter: 90,
    currentStock: 12,
    daysBeforeExhibition: 10,
    placedAt: '2026-12-15T14:00:00.000Z',
    outcome: 'SOLD',
  }),
  baseItem({
    id: 'no-sales',
    code: 'FER04',
    name: 'Pinza',
    unitsSoldBefore: 0,
    unitsSoldAfter: 0,
    salesUsdAfter: 0,
    currentStock: 8,
    daysBeforeExhibition: 50,
    daysAfterExhibition: 3,
    isRecent: true,
    placedAt: '2026-12-21T14:00:00.000Z',
    outcome: 'NO_SALES',
  }),
];

test('summarizeImpactItems calcula KPIs y tasa de reactivacion 0 -> vendio', () => {
  const s = summarizeImpactItems(sample);
  assert.deepStrictEqual(s, {
    total: 4,
    soldOut: 1,
    tookOff: 1,
    sold: 1,
    noSales: 1,
    zeroBeforeTotal: 3, // took-off, sold-out, no-sales
    zeroBeforeReactivated: 2, // took-off, sold-out
    reactivationRatePct: 66.67,
    totalUnitsSoldAfter: 20,
    totalSalesUsdAfter: 470,
  });
});

test('filterImpactItems soporta zeroSalesBeforeOnly, minDaysBefore, REACTIVATED y usuario', () => {
  const reactivated = filterImpactItems(sample, { outcome: 'REACTIVATED' }).map((x) => x.id);
  assert.deepStrictEqual(reactivated, ['took-off', 'sold-out']);

  const coldOver30 = filterImpactItems(sample, {
    zeroSalesBeforeOnly: true,
    minDaysBefore: 30,
  }).map((x) => x.id);
  assert.deepStrictEqual(coldOver30, ['took-off', 'no-sales']);

  const byMaria = filterImpactItems(sample, { placedById: 'u2' }).map((x) => x.id);
  assert.deepStrictEqual(byMaria, ['sold-out']);
});

test('sortImpactItems ordena por impacto, ventas, fecha exhibicion y dias previos', () => {
  assert.deepStrictEqual(
    sortImpactItems(sample, 'impact').map((x) => x.id),
    ['sold-out', 'took-off', 'sold-regular', 'no-sales'],
  );
  assert.deepStrictEqual(
    sortImpactItems(sample, 'sales_desc').map((x) => x.id),
    ['sold-regular', 'took-off', 'sold-out', 'no-sales'],
  );
  assert.deepStrictEqual(
    sortImpactItems(sample, 'placed_desc').map((x) => x.id),
    ['no-sales', 'sold-regular', 'sold-out', 'took-off'],
  );
  assert.deepStrictEqual(
    sortImpactItems(sample, 'days_before_desc').map((x) => x.id),
    ['no-sales', 'took-off', 'sold-out', 'sold-regular'],
  );
});

console.log(`\nALL IMPACT CHECKS PASSED (${passed}/${passed})`);
