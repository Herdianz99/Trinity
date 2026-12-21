// Verificacion sin jest: node apps/api/src/modules/inventory-analysis/damage-pairs.rules.check.ts
import assert from 'node:assert/strict';
import {
  computeDamagePairStats,
  aggregateDamagePairs,
  type DamagePairInput,
} from './damage-pairs.rules.ts';

// 1. Caso normal: 2000 comprados, 40 pasados a partido, 10 merma -> 50 dañados = 2.5% (meta 3% -> WARNING >= 80%)
const p1: DamagePairInput = {
  id: 'pair-1',
  goodProduct: { id: 'g1', code: 'CON01014', name: 'BLOQUE DE 10', costUsd: 0.6 },
  damagedProduct: { id: 'd1', code: 'CON03096', name: 'BLOQUE DE 10 PARTIDO', costUsd: 0.25 },
  maxDamagePct: 3,
  purchasedQty: 2000,
  returnOutQty: 0,
  movedToDamagedQty: 40,
  mermaQty: 10,
  damagedSoldQty: 25,
  goodStock: 1200,
  damagedStock: 85,
};

const s1 = computeDamagePairStats(p1);
assert.strictEqual(s1.purchasedQty, 2000);
assert.strictEqual(s1.totalDamagedQty, 50);
assert.strictEqual(s1.damagePct, 2.5);
assert.strictEqual(s1.status, 'WARNING'); // 2.5 / 3 = 83.3%
// Perdida: 10 * 0.60 + 40 * (0.60 - 0.25) = 6 + 14 = 20
assert.strictEqual(s1.estimatedLossUsd, 20);

// 2. Supera meta -> ALERT; descuenta RETURN_OUT de compras
const p2: DamagePairInput = {
  ...p1,
  id: 'pair-2',
  purchasedQty: 1100,
  returnOutQty: 100, // net = 1000
  movedToDamagedQty: 45,
  mermaQty: 0,
  maxDamagePct: 3,
};
const s2 = computeDamagePairStats(p2);
assert.strictEqual(s2.purchasedQty, 1000);
assert.strictEqual(s2.damagePct, 4.5);
assert.strictEqual(s2.status, 'ALERT');

// 3. Sin compras en el periodo -> damagePct = null, status = NO_PURCHASES
const p3: DamagePairInput = {
  ...p1,
  id: 'pair-3',
  purchasedQty: 0,
  returnOutQty: 0,
  movedToDamagedQty: 12,
  mermaQty: 0,
};
const s3 = computeDamagePairStats(p3);
assert.strictEqual(s3.damagePct, null);
assert.strictEqual(s3.status, 'NO_PURCHASES');

// 4. Sin meta configurada pero con daño bajo -> OK
const p4: DamagePairInput = {
  ...p1,
  id: 'pair-4',
  maxDamagePct: null,
  purchasedQty: 500,
  movedToDamagedQty: 5,
  mermaQty: 0,
};
const s4 = computeDamagePairStats(p4);
assert.strictEqual(s4.damagePct, 1);
assert.strictEqual(s4.status, 'OK');

// 5. Agregación global (p1 + p2 + p3)
const agg = aggregateDamagePairs([p1, p2, p3]);
assert.strictEqual(agg.summary.pairsCount, 3);
assert.strictEqual(agg.summary.totalPurchased, 3000);
assert.strictEqual(agg.summary.totalMovedToDamaged, 97);
assert.strictEqual(agg.summary.totalMerma, 10);
assert.strictEqual(agg.summary.totalDamaged, 107);
assert.strictEqual(agg.summary.globalDamagePct, 3.57); // 107 / 3000 * 100
assert.strictEqual(agg.items[0].id, 'pair-2'); // ordenado por mayor % de daño / perdida

console.log('damage-pairs.rules.check: ALL 5 ASSERTION GROUPS PASSED');
