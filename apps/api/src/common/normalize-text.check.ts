import assert from 'node:assert/strict';
import { normalizeCustomerName } from './normalize-text.ts';

assert.equal(normalizeCustomerName('Diego Hernández'), 'DIEGO HERNANDEZ');
assert.equal(normalizeCustomerName('  María   José  Pérez  '), 'MARIA JOSE PEREZ');
assert.equal(normalizeCustomerName('Constructora Güigüe, C.A.'), 'CONSTRUCTORA GUIGUE, C.A.');
assert.equal(normalizeCustomerName('Inversiones Peña & Muñoz, C.A.'), 'INVERSIONES PEÑA & MUÑOZ, C.A.');
assert.equal(normalizeCustomerName('ÁÉÍÓÚ áéíóú Üü Ññ'), 'AEIOU AEIOU UU ÑÑ');
assert.equal(normalizeCustomerName('Ferretería El Trébol 2017, C.A.'), 'FERRETERIA EL TREBOL 2017, C.A.');
assert.equal(normalizeCustomerName(''), '');

console.log('normalize-text.check.ts: ALL PASSED');
