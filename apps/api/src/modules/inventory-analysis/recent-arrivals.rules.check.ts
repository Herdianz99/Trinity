// Verificacion sin jest: node apps/api/src/modules/inventory-analysis/recent-arrivals.rules.check.ts
import assert from 'node:assert/strict';
import {
  classifyArrival,
  aggregateRecentArrivals,
  type ArrivalProductInput,
  type ArrivalMovementInput,
} from './recent-arrivals.rules.ts';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`✓ ${name}`);
}

const periodStart = new Date('2026-12-08T04:00:00.000Z'); // 08 dic 00:00 Caracas

test('clasifica como NEW cuando el producto fue creado dentro del rango', () => {
  const res = classifyArrival({
    productCreatedAt: new Date('2026-12-10T12:00:00.000Z'),
    periodStart,
    hasPriorPurchase: true,
    firstPurchaseStockBefore: 5,
  });
  assert.strictEqual(res, 'NEW');
});

test('clasifica como NEW cuando no tiene compras previas antes del rango', () => {
  const res = classifyArrival({
    productCreatedAt: new Date('2026-06-01T12:00:00.000Z'),
    periodStart,
    hasPriorPurchase: false,
    firstPurchaseStockBefore: 0,
  });
  assert.strictEqual(res, 'NEW');
});

test('clasifica como RESTOCKED_OUT cuando existia pero estaba agotado (<= 0)', () => {
  assert.strictEqual(
    classifyArrival({
      productCreatedAt: new Date('2026-05-01T12:00:00.000Z'),
      periodStart,
      hasPriorPurchase: true,
      firstPurchaseStockBefore: 0,
    }),
    'RESTOCKED_OUT',
  );
  assert.strictEqual(
    classifyArrival({
      productCreatedAt: new Date('2026-05-01T12:00:00.000Z'),
      periodStart,
      hasPriorPurchase: true,
      firstPurchaseStockBefore: -3,
    }),
    'RESTOCKED_OUT',
  );
});

test('clasifica como RESTOCK cuando ya tenia existencia positiva', () => {
  const res = classifyArrival({
    productCreatedAt: new Date('2026-05-01T12:00:00.000Z'),
    periodStart,
    hasPriorPurchase: true,
    firstPurchaseStockBefore: 12,
  });
  assert.strictEqual(res, 'RESTOCK');
});

test('agrupa multiples compras del mismo producto usando la primera para stock previo y la ultima como fecha', () => {
  const products = new Map<string, ArrivalProductInput>([
    [
      'p1',
      {
        id: 'p1',
        code: 'FER001',
        name: 'TALADRO',
        createdAt: new Date('2026-02-01T12:00:00.000Z'),
        priceDetal: 45,
        isExhibited: false,
        exhibitedQuantity: 0,
        categoryId: 'c1',
        categoryName: 'HERRAMIENTAS',
        brandName: 'INGCO',
        currentStock: 18,
      },
    ],
    [
      'p2',
      {
        id: 'p2',
        code: 'CON001',
        name: 'PEGO GRIS',
        createdAt: new Date('2026-12-10T15:00:00.000Z'),
        priceDetal: 8.5,
        isExhibited: true,
        exhibitedQuantity: 1,
        categoryId: 'c2',
        categoryName: 'CONSTRUCCION',
        brandName: 'MAPLEX',
        currentStock: 50,
      },
    ],
  ]);

  const movements: ArrivalMovementInput[] = [
    // Segunda entrada primero en el array para validar que ordena cronologicamente
    { productId: 'p1', quantity: 10, stockAfter: 18, createdAt: new Date('2026-12-12T15:00:00.000Z') },
    // Primera entrada venia en 0 (stockAfter 10 - qty 10 = 0 => RESTOCKED_OUT)
    { productId: 'p1', quantity: 10, stockAfter: 10, createdAt: new Date('2026-12-09T14:00:00.000Z') },
    { productId: 'p2', quantity: 50, stockAfter: 50, createdAt: new Date('2026-12-11T10:00:00.000Z') },
  ];

  const out = aggregateRecentArrivals({
    movements,
    products,
    priorPurchaseProductIds: new Set(['p1']),
    periodStart,
  });

  assert.strictEqual(out.summary.total, 2);
  assert.strictEqual(out.summary.nuevos, 1);
  assert.strictEqual(out.summary.volvieron, 1);
  assert.strictEqual(out.summary.reposiciones, 0);
  assert.strictEqual(out.summary.exhibidos, 1);
  assert.strictEqual(out.summary.sinExhibir, 1);

  // Ordenado por categoria A-Z: CONSTRUCCION primero, luego HERRAMIENTAS
  assert.strictEqual(out.items[0].code, 'CON001');
  assert.strictEqual(out.items[0].arrivalType, 'NEW');
  assert.strictEqual(out.items[1].code, 'FER001');
  assert.strictEqual(out.items[1].arrivalType, 'RESTOCKED_OUT');
  assert.strictEqual(out.items[1].qtyEntered, 20);
  assert.strictEqual(out.items[1].lastEntryAt, '2026-12-12T15:00:00.000Z');
});

test('filtra por exhibicion y tipo sin alterar summary global', () => {
  const products = new Map<string, ArrivalProductInput>([
    [
      'p1',
      {
        id: 'p1', code: 'A1', name: 'UNO', createdAt: new Date('2026-01-01T00:00:00Z'),
        priceDetal: 10, isExhibited: false, exhibitedQuantity: 0,
        categoryId: 'c1', categoryName: 'CAT', brandName: null, currentStock: 5,
      },
    ],
    [
      'p2',
      {
        id: 'p2', code: 'A2', name: 'DOS', createdAt: new Date('2026-01-01T00:00:00Z'),
        priceDetal: 20, isExhibited: true, exhibitedQuantity: 1,
        categoryId: 'c1', categoryName: 'CAT', brandName: null, currentStock: 10,
      },
    ],
  ]);

  const movements: ArrivalMovementInput[] = [
    { productId: 'p1', quantity: 5, stockAfter: 5, createdAt: new Date('2026-12-10T12:00:00Z') },
    { productId: 'p2', quantity: 5, stockAfter: 15, createdAt: new Date('2026-12-10T12:00:00Z') },
  ];

  const out = aggregateRecentArrivals({
    movements,
    products,
    priorPurchaseProductIds: new Set(['p1', 'p2']),
    periodStart,
    filter: { exhibited: 'false' },
  });

  assert.strictEqual(out.summary.total, 2);
  assert.strictEqual(out.filteredSummary.total, 1);
  assert.strictEqual(out.items.length, 1);
  assert.strictEqual(out.items[0].code, 'A1');
});

test('excluye notExhibitable de sinExhibir y soporta filtro not_exhibitable', () => {
  const products = new Map<string, ArrivalProductInput>([
    [
      'p1',
      {
        id: 'p1', code: 'A1', name: 'PENDIENTE', createdAt: new Date('2026-01-01T00:00:00Z'),
        priceDetal: 10, isExhibited: false, exhibitedQuantity: 0, notExhibitable: false,
        categoryId: 'c1', categoryName: 'CAT', brandName: null, currentStock: 5,
      },
    ],
    [
      'p2',
      {
        id: 'p2', code: 'A2', name: 'PESADO', createdAt: new Date('2026-01-01T00:00:00Z'),
        priceDetal: 50, isExhibited: false, exhibitedQuantity: 0, notExhibitable: true,
        categoryId: 'c1', categoryName: 'CAT', brandName: null, currentStock: 10,
      },
    ],
    [
      'p3',
      {
        id: 'p3', code: 'A3', name: 'EXHIBIDO', createdAt: new Date('2026-01-01T00:00:00Z'),
        priceDetal: 20, isExhibited: true, exhibitedQuantity: 1, notExhibitable: false,
        categoryId: 'c1', categoryName: 'CAT', brandName: null, currentStock: 8,
      },
    ],
  ]);

  const movements: ArrivalMovementInput[] = [
    { productId: 'p1', quantity: 5, stockAfter: 5, createdAt: new Date('2026-12-10T12:00:00Z') },
    { productId: 'p2', quantity: 10, stockAfter: 10, createdAt: new Date('2026-12-10T12:00:00Z') },
    { productId: 'p3', quantity: 8, stockAfter: 8, createdAt: new Date('2026-12-10T12:00:00Z') },
  ];

  const onlyPending = aggregateRecentArrivals({
    movements,
    products,
    priorPurchaseProductIds: new Set(['p1', 'p2', 'p3']),
    periodStart,
    filter: { exhibited: 'false' },
  });
  assert.strictEqual(onlyPending.summary.exhibidos, 1);
  assert.strictEqual(onlyPending.summary.sinExhibir, 1);
  assert.strictEqual(onlyPending.summary.noExhibibles, 1);
  assert.deepStrictEqual(onlyPending.items.map((x) => x.code), ['A1']);

  const onlyNotExh = aggregateRecentArrivals({
    movements,
    products,
    priorPurchaseProductIds: new Set(['p1', 'p2', 'p3']),
    periodStart,
    filter: { exhibited: 'not_exhibitable' },
  });
  assert.deepStrictEqual(onlyNotExh.items.map((x) => x.code), ['A2']);
});

console.log(`ALL ${passed} RECENT ARRIVALS CHECKS PASSED`);
