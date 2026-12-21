// Verificacion sin jest: node apps/api/src/modules/purchase-receptions/purchase-receptions.rules.check.ts
import assert from 'node:assert/strict';
import {
  diffHours,
  classifySlaStatus,
  computeReceptionMetrics,
  aggregatePerformance,
  type SlaConfig,
  type ReceptionMetricInput,
} from './purchase-receptions.rules.ts';

const SLA: SlaConfig = { warehouseCertSlaHours: 72, purchaseEntrySlaHours: 24 };
const H = 3600 * 1000;
const BASE = new Date('2026-12-01T12:00:00.000Z');
const at = (hours: number) => new Date(BASE.getTime() + hours * H);

// 1. diffHours nunca es negativo y redondea a 1 decimal
assert.strictEqual(diffHours(BASE, at(10.26)), 10.3);
assert.strictEqual(diffHours(at(5), BASE), 0);

// 2. Semáforo SLA: <65% OK, 65-89% WARNING, 90-100% CRITICAL, >100% OVERDUE
assert.strictEqual(classifySlaStatus(40, 72), 'OK');
assert.strictEqual(classifySlaStatus(50, 72), 'WARNING');
assert.strictEqual(classifySlaStatus(66, 72), 'CRITICAL');
assert.strictEqual(classifySlaStatus(72, 72), 'CRITICAL');
assert.strictEqual(classifySlaStatus(72.1, 72), 'OVERDUE');

// 3. Recepción abierta IN_REVIEW con 80h -> vencida en vivo
const openOverdue: ReceptionMetricInput = {
  id: 'r1',
  status: 'IN_REVIEW',
  supplierId: 's1',
  supplierName: 'Prov A',
  arrivedAt: BASE,
  receivedById: 'u-w1',
  receivedByName: 'Juan',
  certifiedAt: null,
  certifiedById: null,
  certifiedByName: null,
  enteredAt: null,
  enteredById: null,
  enteredByName: null,
  issueTypes: [],
  claimStatus: 'NONE',
  claimResolvedAt: null,
};
const m1 = computeReceptionMetrics(openOverdue, SLA, at(80));
assert.strictEqual(m1.warehouseHours, 80);
assert.strictEqual(m1.warehouseSlaStatus, 'OVERDUE');
assert.strictEqual(m1.warehouseMetSla, false);
assert.strictEqual(m1.purchaseHours, null);
assert.strictEqual(m1.remainingHours, -8);

// 4. Recepción certificada con novedad (30h) y procesada por Compras en 12h (total 42h), reclamo resuelto en 20h
const fullCycle: ReceptionMetricInput = {
  id: 'r2',
  status: 'ENTERED',
  supplierId: 's1',
  supplierName: 'Prov A',
  arrivedAt: BASE,
  receivedById: 'u-w1',
  receivedByName: 'Juan',
  certifiedAt: at(30),
  certifiedById: 'u-w2',
  certifiedByName: 'Pedro',
  enteredAt: at(42),
  enteredById: 'u-b1',
  enteredByName: 'Maria',
  issueTypes: ['FALTANTE'],
  claimStatus: 'RESOLVED',
  claimResolvedAt: at(50),
};
const m2 = computeReceptionMetrics(fullCycle, SLA, at(60));
assert.strictEqual(m2.warehouseHours, 30);
assert.strictEqual(m2.warehouseMetSla, true);
assert.strictEqual(m2.purchaseHours, 12);
assert.strictEqual(m2.purchaseMetSla, true);
assert.strictEqual(m2.totalHours, 42);
assert.strictEqual(m2.remainingHours, null);

// 5. Recepción certificada aún sin procesar (borrador PENDING): reloj de Compras sigue corriendo
const pendingBuyer: ReceptionMetricInput = {
  id: 'r3',
  status: 'CERTIFIED_OK',
  supplierId: 's2',
  supplierName: 'Prov B',
  arrivedAt: BASE,
  receivedById: 'u-w1',
  receivedByName: 'Juan',
  certifiedAt: at(20),
  certifiedById: 'u-w2',
  certifiedByName: 'Pedro',
  enteredAt: null,
  enteredById: null,
  enteredByName: null,
  issueTypes: [],
  claimStatus: 'NONE',
  claimResolvedAt: null,
};
const m3 = computeReceptionMetrics(pendingBuyer, SLA, at(50));
assert.strictEqual(m3.warehouseHours, 20);
assert.strictEqual(m3.warehouseMetSla, true);
assert.strictEqual(m3.purchaseHours, 30);
assert.strictEqual(m3.purchaseSlaStatus, 'OVERDUE');
assert.strictEqual(m3.purchaseMetSla, false);
assert.strictEqual(m3.remainingHours, -6);

// 6. Anulada debe excluirse de todos los KPIs
const cancelled: ReceptionMetricInput = {
  ...openOverdue,
  id: 'r4',
  status: 'CANCELLED',
};
const m4 = computeReceptionMetrics(cancelled, SLA, at(80));
assert.strictEqual(m4.remainingHours, null);

// 7. Agregación global, por usuario y por proveedor (incluyendo lead time de /pedidos)
const perf = aggregatePerformance(
  [openOverdue, fullCycle, pendingBuyer, cancelled],
  new Map([['r2', 4.5]]),
  SLA,
  at(80),
);

assert.strictEqual(perf.kpis.totalReceptions, 3);
assert.strictEqual(perf.kpis.warehouse.certifiedCount, 2);
assert.strictEqual(perf.kpis.warehouse.inReviewCount, 1);
assert.strictEqual(perf.kpis.warehouse.avgHours, 25); // (30 + 20) / 2
assert.strictEqual(perf.kpis.warehouse.overdueCount, 1); // r1 abierta vencida >72h
assert.strictEqual(perf.kpis.warehouse.compliancePct, 66.7); // 2 a tiempo de 3 evaluables
assert.strictEqual(perf.kpis.purchase.enteredCount, 1);
assert.strictEqual(perf.kpis.purchase.pendingEntryCount, 1);
assert.strictEqual(perf.kpis.purchase.avgHours, 12);
assert.strictEqual(perf.kpis.purchase.overdueCount, 1); // r3 abierta >24h (60h transcurridas)
assert.strictEqual(perf.kpis.purchase.compliancePct, 50); // 1 a tiempo de 2 evaluables
assert.strictEqual(perf.kpis.totalLeadTimeAvgHours, 42);
assert.strictEqual(perf.kpis.claims.withIssueCount, 1);
assert.strictEqual(perf.kpis.claims.resolvedCount, 1);
assert.strictEqual(perf.kpis.claims.openCount, 0);
assert.strictEqual(perf.kpis.claims.avgResolutionHours, 20);
assert.strictEqual(perf.byWarehouseUser.length, 1);
assert.strictEqual(perf.byWarehouseUser[0].userName, 'Pedro');
assert.strictEqual(perf.byWarehouseUser[0].certifiedCount, 2);
assert.strictEqual(perf.byWarehouseUser[0].issueCount, 1);
assert.strictEqual(perf.byBuyerUser.length, 1);
assert.strictEqual(perf.byBuyerUser[0].userName, 'Maria');
assert.strictEqual(perf.byBuyerUser[0].enteredCount, 1);
assert.strictEqual(perf.bySupplier.length, 2);
const provA = perf.bySupplier.find((s) => s.supplierId === 's1')!;
assert.strictEqual(provA.avgSupplierLeadDays, 4.5);
assert.strictEqual(provA.issueRatePct, 50);

console.log('purchase-receptions.rules.check: ALL 7 ASSERTION GROUPS PASSED');
