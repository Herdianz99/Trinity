// Verificación unitaria de resolveTenantInfo / parseCompanySwitcherEnv
// Ejecutar: node apps/web/src/lib/companies-server.check.ts
import assert from 'node:assert/strict';
import { normalizeHost, resolveTenantInfo } from './companies-server.ts';

// 1. Normalización de host
assert.equal(normalizeHost('ACEROS.ELTREBOL.APP:443'), 'aceros.eltrebol.app');
assert.equal(normalizeHost('cocacola.eltrebol.app, 127.0.0.1:3000'), 'cocacola.eltrebol.app');

// 2. Empresa registrada del Grupo El Trébol (sin env) -> muestra las 7 + marca Trébol
const aceros = resolveTenantInfo('aceros.eltrebol.app', {});
assert.equal(aceros.current?.key, 'aceros');
assert.equal(aceros.brandName, 'Aceros Portuguesa');
assert.equal(aceros.companies.length, 7);
assert.equal(aceros.reglamentoUrl, '/docs/reglamento-interno-grupo-trebol.pdf');
assert.equal(aceros.zelleReportCompany?.rif, 'J-40990760-0');

// 3. Cliente externo en dominio no registrado (incluso bajo .eltrebol.app!) -> SIN selector ni marca Trébol
const cocacola = resolveTenantInfo('cocacola.eltrebol.app', {});
assert.equal(cocacola.current, null);
assert.equal(cocacola.brandName, null);
assert.equal(cocacola.companies.length, 0);
assert.equal(cocacola.reglamentoUrl, null);
assert.equal(cocacola.zelleReportCompany, null);

// 4. Cliente externo con 1 sola empresa + COMPANY_BRAND_NAME -> muestra nombre en login, SIN selector
const singleClient = resolveTenantInfo('demo.trinityerp.com', {
  COMPANY_BRAND_NAME: 'Ferretería Demo C.A.',
  COMPANY_SWITCHER: 'Ferretería Demo|https://demo.trinityerp.com',
});
assert.equal(singleClient.brandName, 'Ferretería Demo C.A.');
assert.equal(singleClient.current?.host, 'demo.trinityerp.com');
assert.equal(singleClient.companies.length, 0, 'Con 1 sola empresa el selector no debe salir');

// 5. Cliente externo que crece a 2+ empresas (formato simple COMPANY_SWITCHER)
const multiClient = resolveTenantInfo('sucursal2.cliente.com', {
  COMPANY_SWITCHER: 'Cliente Sucursal 1|https://sucursal1.cliente.com;Cliente Sucursal 2|https://sucursal2.cliente.com',
});
assert.equal(multiClient.current?.name, 'Cliente Sucursal 2');
assert.equal(multiClient.brandName, 'Cliente Sucursal 2');
assert.equal(multiClient.companies.length, 2);
assert.deepEqual(
  multiClient.companies.map((c) => c.host),
  ['sucursal1.cliente.com', 'sucursal2.cliente.com'],
);
assert.equal(multiClient.reglamentoUrl, null);
assert.equal(multiClient.zelleReportCompany, null);

// 6. Cliente externo con COMPANY_SWITCHER_JSON y dominio fuera del grupo -> no muestra selector
const outsider = resolveTenantInfo('otro.cliente.com', {
  COMPANY_SWITCHER_JSON: JSON.stringify([
    { name: 'Emp A', url: 'https://a.cliente.com' },
    { name: 'Emp B', url: 'https://b.cliente.com' },
  ]),
});
assert.equal(outsider.companies.length, 0);
assert.equal(outsider.current, null);

// 7. Forzar desactivado incluso en un dominio Trébol (COMPANY_SWITCHER=none)
const disabled = resolveTenantInfo('aceros.eltrebol.app', { COMPANY_SWITCHER: 'none' });
assert.equal(disabled.companies.length, 0);
assert.equal(disabled.reglamentoUrl, null);
assert.equal(disabled.zelleReportCompany, null);

console.log('companies-server.check.ts: ALL PASSED');
