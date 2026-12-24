// Verificacion sin jest: node apps/api/src/modules/hr-inbox/hr-inbox.rules.check.ts
import assert from 'node:assert/strict';
import {
  nextHrInboxCode,
  sanitizeSubject,
  sanitizeMessageBody,
  nextStatusOnEmployeeReply,
  nextStatusOnHrReply,
  summarizeHrInboxThreads,
  HR_INBOX_MAX_SUBJECT,
  HR_INBOX_MAX_BODY,
} from './hr-inbox.rules.ts';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`✓ ${name}`);
}

test('genera correlativos BZN-XXXX consecutivos correctamente', () => {
  assert.strictEqual(nextHrInboxCode(null), 'BZN-0001');
  assert.strictEqual(nextHrInboxCode(undefined), 'BZN-0001');
  assert.strictEqual(nextHrInboxCode('BZN-0001'), 'BZN-0002');
  assert.strictEqual(nextHrInboxCode('BZN-0099'), 'BZN-0100');
  assert.strictEqual(nextHrInboxCode('BZN-9999'), 'BZN-10000');
});

test('sanea asunto y rechaza vacios o excesivamente largos', () => {
  assert.strictEqual(sanitizeSubject('  Consulta   sobre\nhorario  '), 'Consulta sobre horario');
  assert.throws(() => sanitizeSubject('   '), /obligatorio/);
  assert.throws(() => sanitizeSubject('a'.repeat(HR_INBOX_MAX_SUBJECT + 1)), /superar/);
});

test('sanea cuerpo preservando saltos de linea y validando limites', () => {
  assert.strictEqual(sanitizeMessageBody('  Linea 1\r\nLinea 2  '), 'Linea 1\nLinea 2');
  assert.throws(() => sanitizeMessageBody('   \n  '), /vacío/);
  assert.throws(() => sanitizeMessageBody('x'.repeat(HR_INBOX_MAX_BODY + 1)), /superar/);
});

test('transiciones automaticas de estado al responder empleado o RRHH', () => {
  assert.strictEqual(nextStatusOnEmployeeReply('OPEN'), 'OPEN');
  assert.strictEqual(nextStatusOnEmployeeReply('IN_REVIEW'), 'IN_REVIEW');
  assert.strictEqual(nextStatusOnEmployeeReply('CLOSED'), 'OPEN');

  assert.strictEqual(nextStatusOnHrReply('OPEN'), 'IN_REVIEW');
  assert.strictEqual(nextStatusOnHrReply('IN_REVIEW'), 'IN_REVIEW');
  assert.strictEqual(nextStatusOnHrReply('CLOSED'), 'IN_REVIEW');
});

test('calcula resumen de KPIs de la bandeja RRHH', () => {
  const s = summarizeHrInboxThreads([
    { status: 'OPEN', hrUnreadCount: 2 },
    { status: 'IN_REVIEW', hrUnreadCount: 1 },
    { status: 'IN_REVIEW', hrUnreadCount: 0 },
    { status: 'CLOSED', hrUnreadCount: 0 },
  ]);
  assert.deepStrictEqual(s, {
    total: 4,
    unreadThreads: 2,
    open: 1,
    inReview: 2,
    closed: 1,
  });
});

console.log(`\nALL HR INBOX CHECKS PASSED (${passed}/${passed})`);
