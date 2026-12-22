// Verificacion sin jest: node apps/api/src/modules/inventory-analysis/inventory-transit.rules.check.ts
import assert from 'node:assert/strict';
import {
  caracasCalendarDaysBetween,
  matchPendingOrdersToProducts,
  computeStockoutBreakdown,
  orderMatchesProduct,
  type ProductTransitCandidate,
  type PendingOrderLite,
} from './inventory-transit.rules.ts';

// 1. Días calendario Caracas (evita bug de las 8 PM Caracas = medianoche UTC)
// 2026-12-21 21:30 Caracas = 2026-12-22T01:30:00Z; 2026-12-22 09:00 Caracas = 2026-12-22T13:00:00Z -> 1 día Caracas
assert.strictEqual(
  caracasCalendarDaysBetween('2026-12-22T01:30:00.000Z', '2026-12-22T13:00:00.000Z'),
  1,
);
// Mismo día Caracas (10:00 y 22:00 Caracas) -> 0 días
assert.strictEqual(
  caracasCalendarDaysBetween('2026-12-22T14:00:00.000Z', '2026-12-23T02:00:00.000Z'),
  0,
);
// Exactamente 29 vs 30 días
assert.strictEqual(
  caracasCalendarDaysBetween('2026-11-23T15:00:00.000Z', '2026-12-22T15:00:00.000Z'),
  29,
);
assert.strictEqual(
  caracasCalendarDaysBetween('2026-11-22T15:00:00.000Z', '2026-12-22T15:00:00.000Z'),
  30,
);

// 2. Cruce por productId, respaldo supplierRef y respaldo code (case-insensitive)
const products: ProductTransitCandidate[] = [
  { id: 'p1', code: 'FER00001', supplierRef: 'REF-100', supplierId: 'sup-a', supplierName: 'Prov A' },
  { id: 'p2', code: 'FER00002', supplierRef: 'REF-200', supplierId: 'sup-a', supplierName: 'Prov A' },
  { id: 'p3', code: 'FER00003', supplierRef: null, supplierId: 'sup-b', supplierName: 'Prov B' },
  { id: 'p4', code: 'FER00004', supplierRef: 'REF-400', supplierId: 'sup-b', supplierName: 'Prov B' },
];

const now = new Date('2026-12-22T15:00:00.000Z'); // 11:00 AM Caracas

const orders: PendingOrderLite[] = [
  // p1 tiene 2 pedidos pendientes: uno hace 35d y otro hace 10d
  {
    id: 'ord-1a',
    productId: 'p1',
    supplierRef: 'REF-100',
    quantityOrdered: 12,
    orderedAt: new Date('2026-11-17T15:00:00.000Z'), // 35 días
    supplierId: 'sup-x',
    supplierName: 'Prov X',
    supplier: { id: 'sup-x', name: 'PROVEEDOR X C.A.' },
    observation: 'Lote 1',
  },
  {
    id: 'ord-1b',
    productId: 'p1',
    supplierRef: 'REF-100',
    quantityOrdered: 8,
    orderedAt: new Date('2026-12-12T15:00:00.000Z'), // 10 días
    supplierId: 'sup-x',
    supplierName: 'Prov X',
    supplier: { id: 'sup-x', name: 'PROVEEDOR X C.A.' },
    observation: 'Refuerzo',
  },
  // p2: legado sin productId, matchea por supplierRef en minúsculas
  {
    id: 'ord-2',
    productId: null,
    supplierRef: ' ref-200 ',
    quantityOrdered: 5,
    orderedAt: new Date('2026-11-23T15:00:00.000Z'), // 29 días -> NO vencido aún
    supplierId: null,
    supplierName: 'Importadora Legacy',
    observation: null,
  },
  // p3: legado sin productId, matchea por code interno
  {
    id: 'ord-3',
    productId: null,
    supplierRef: 'fer00003',
    quantityOrdered: 20,
    orderedAt: new Date('2026-11-22T15:00:00.000Z'), // 30 días exactos -> VENCIDO
    supplierId: null,
    supplierName: null, // usa respaldo del producto: Prov B
    observation: 'Esperando contenedor',
  },
];

const transitMap = matchPendingOrdersToProducts(products, orders, now);

assert.strictEqual(transitMap.size, 3);
assert.strictEqual(transitMap.has('p4'), false);

// p1 consolidado
const t1 = transitMap.get('p1')!;
assert.deepStrictEqual(t1.orderIds, ['ord-1a', 'ord-1b']);
assert.strictEqual(t1.orderCount, 2);
assert.strictEqual(t1.totalQtyOrdered, 20);
assert.strictEqual(t1.daysInTransit, 35);
assert.strictEqual(t1.isOverdue, true);
assert.strictEqual(t1.supplierName, 'PROVEEDOR X C.A.');
assert.strictEqual(t1.observation, 'Refuerzo · Lote 1');

// p2 (29 días -> no vencido)
const t2 = transitMap.get('p2')!;
assert.strictEqual(t2.daysInTransit, 29);
assert.strictEqual(t2.isOverdue, false);
assert.strictEqual(t2.supplierName, 'Importadora Legacy');

// p3 (30 días exactos -> vencido, respaldo proveedor del producto)
const t3 = transitMap.get('p3')!;
assert.strictEqual(t3.daysInTransit, 30);
assert.strictEqual(t3.isOverdue, true);
assert.strictEqual(t3.supplierName, 'Prov B');

// 3. orderMatchesProduct unitario
assert.strictEqual(orderMatchesProduct(orders[0], products[0]), true);
assert.strictEqual(orderMatchesProduct(orders[0], products[1]), false);
assert.strictEqual(orderMatchesProduct(orders[2], products[1]), true);
assert.strictEqual(orderMatchesProduct(orders[3], products[2]), true);

// 4. Desglose de quiebre: 4 productos activos, 3 agotados (p1 en tránsito vencido, p2 en tránsito vigente, p4 sin pedir), p3 con stock (no suma a quiebre aunque tenga pedido)
const breakdown = computeStockoutBreakdown([
  { currentStock: 0, inTransit: transitMap.get('p1') || null },
  { currentStock: -2, inTransit: transitMap.get('p2') || null },
  { currentStock: 10, inTransit: transitMap.get('p3') || null },
  { currentStock: 0, inTransit: transitMap.get('p4') || null },
]);

assert.strictEqual(breakdown.total, 4);
assert.strictEqual(breakdown.agotados, 3);
assert.strictEqual(breakdown.pct, 75); // 3 / 4 = 75% (quiebre total sin alterar)
assert.strictEqual(breakdown.sinPedir, 1);
assert.strictEqual(breakdown.pctSinPedir, 25); // 1 / 4 = 25%
assert.strictEqual(breakdown.enTransito, 2);
assert.strictEqual(breakdown.enTransitoVencidos, 1);

console.log('inventory-transit.rules.check: ALL 4 ASSERTION GROUPS PASSED');
