// Resolución SERVER-ONLY del grupo de empresas y marca blanca por instalación.
// NUNCA importar este archivo en componentes 'use client': así las listas de
// empresas/dominios de otros clientes no viajan en el bundle JS del navegador.
//
// Configuración opcional por instalación (en apps/web/.env.local o PM2 env):
//   - COMPANY_SWITCHER: lista simple "Nombre|https://sub.dom.com;Nombre 2|https://sub2.dom.com"
//     (o "none" / "off" para forzar desactivado).
//   - COMPANY_SWITCHER_JSON: alternativa JSON [{"name":"...","url":"https://..."}].
//   - COMPANY_BRAND_NAME: nombre amigable a mostrar en el login/tótem si no viene del selector.
//   - COMPANY_RULES_PDF_URL / COMPANY_RULES_PDF_NAME: PDF de reglamento interno en /mi-perfil.
//   - ZELLE_REPORT_COMPANY_NAME / _RIF / _ADDRESS / _PHONE: cabecera opcional del "Reporte Zelle".
//
// Si NO se configuran variables de entorno y el hostname coincide exactamente con uno de los
// 7 dominios oficiales del Grupo El Trébol, se usa automáticamente ese grupo (cero cambios
// en producción para las instalaciones actuales). En cualquier otro dominio sin env (ej. un
// cliente nuevo con 1 sola empresa), el selector NO se muestra.

import type { Company, TenantInfo, ZelleReportCompany } from './companies';

const TREBOL_GROUP_COMPANIES: Company[] = [
  { key: 'inversiones', name: 'Inversiones El Trébol',           host: 'inversiones.eltrebol.app', url: 'https://inversiones.eltrebol.app' },
  { key: 'trebolmayor', name: 'Inversiones El Trébol Mayorista', host: 'mayor.eltrebol.app',       url: 'https://mayor.eltrebol.app' },
  { key: 'eltrebol',    name: 'Ferreconstrucciones El Trébol',   host: 'eltrebol.app',             url: 'https://eltrebol.app' },
  { key: 'total',       name: 'Total Tools',                     host: 'total.eltrebol.app',       url: 'https://total.eltrebol.app' },
  { key: 'totalturen',  name: 'Total Tools Turén',               host: 'totalturen.eltrebol.app',  url: 'https://totalturen.eltrebol.app' },
  { key: 'aceros',      name: 'Aceros Portuguesa',               host: 'aceros.eltrebol.app',      url: 'https://aceros.eltrebol.app' },
  { key: 'acerosmayor', name: 'Aceros Mayor',                    host: 'acerosmayor.eltrebol.app', url: 'https://acerosmayor.eltrebol.app' },
];

const TREBOL_ZELLE_COMPANY: ZelleReportCompany = {
  companyName: 'INVERSIONES EL TREBOL 2017, C.A',
  rif: 'J-40990760-0',
  address: '  Calle 31 con avenida 35, y 36, Acarigua 3303',
  phone: '+58 424-5731353',
};

export function normalizeHost(raw: string | null | undefined): string {
  return (raw || '')
    .split(',')[0]
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/.*$/, '')
    .replace(/:\d+$/, '')
    .toLowerCase();
}

function slugKey(input: string, fallbackIdx: number): string {
  const s = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s || `company-${fallbackIdx + 1}`;
}

function buildCompanyEntry(
  raw: { key?: string; name?: string; host?: string; url?: string },
  idx: number,
): Company | null {
  const name = (raw.name || '').trim();
  const urlRaw = (raw.url || '').trim();
  if (!name || !urlRaw) return null;

  const urlWithProto = /^https?:\/\//i.test(urlRaw) ? urlRaw : `https://${urlRaw}`;
  let host = normalizeHost(raw.host);
  let cleanUrl = urlWithProto.replace(/\/+$/, '');
  try {
    const parsed = new URL(urlWithProto);
    if (!host) host = parsed.hostname.toLowerCase();
    cleanUrl = parsed.origin + (parsed.pathname === '/' ? '' : parsed.pathname.replace(/\/+$/, ''));
  } catch {
    if (!host) return null;
  }

  return {
    key: (raw.key || '').trim() || slugKey(host || name, idx),
    name,
    host,
    url: cleanUrl,
  };
}

export function parseCompanySwitcherEnv(env: Record<string, string | undefined>): {
  configured: boolean;
  companies: Company[];
} {
  const jsonRaw = (env.COMPANY_SWITCHER_JSON || '').trim();
  const simpleRaw = (env.COMPANY_SWITCHER || '').trim();
  const raw = jsonRaw || simpleRaw;

  if (!raw) return { configured: false, companies: [] };
  if (/^(none|off|false|0)$/i.test(raw)) return { configured: true, companies: [] };

  // Intentar JSON primero (si viene en COMPANY_SWITCHER_JSON o si empieza por "[")
  if (jsonRaw || raw.startsWith('[')) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const companies = parsed
          .map((item, idx) => (item && typeof item === 'object' ? buildCompanyEntry(item, idx) : null))
          .filter((c): c is Company => c !== null);
        return { configured: true, companies };
      }
    } catch {
      return { configured: true, companies: [] };
    }
  }

  // Formato simple: "Nombre 1|https://dom1.com;Nombre 2|https://dom2.com"
  const parts = raw.split(/[;\n]+/).map((s) => s.trim()).filter(Boolean);
  const companies: Company[] = [];
  for (let i = 0; i < parts.length; i++) {
    const [namePart, urlPart, hostPart] = parts[i].split('|').map((s) => s.trim());
    const entry = buildCompanyEntry({ name: namePart, url: urlPart, host: hostPart }, i);
    if (entry) companies.push(entry);
  }
  return { configured: true, companies };
}

export function resolveTenantInfo(
  rawHost: string | null | undefined,
  env: Record<string, string | undefined> = process.env,
): TenantInfo {
  const host = normalizeHost(rawHost);
  const { configured, companies: customCompanies } = parseCompanySwitcherEnv(env);

  let isTrebolGroup = false;
  let current: Company | null = null;
  let companies: Company[] = [];

  if (configured) {
    current = customCompanies.find((c) => c.host === host) ?? null;
    // Solo mostrar el selector si el grupo tiene 2+ empresas y el host pertenece
    // al grupo (o estamos en localhost para pruebas locales).
    const isLocal = host === 'localhost' || host === '127.0.0.1';
    if (customCompanies.length >= 2 && (current !== null || isLocal)) {
      companies = customCompanies;
    }
  } else {
    const trebolMatch = TREBOL_GROUP_COMPANIES.find((c) => c.host === host) ?? null;
    if (trebolMatch) {
      isTrebolGroup = true;
      current = trebolMatch;
      companies = TREBOL_GROUP_COMPANIES;
    }
  }

  const brandName = (env.COMPANY_BRAND_NAME || '').trim() || current?.name || null;

  const customRulesUrl = (env.COMPANY_RULES_PDF_URL || '').trim();
  const reglamentoUrl = customRulesUrl || (isTrebolGroup ? '/docs/reglamento-interno-grupo-trebol.pdf' : null);
  const reglamentoFilename = customRulesUrl
    ? (env.COMPANY_RULES_PDF_NAME || '').trim() || 'Reglamento Interno.pdf'
    : isTrebolGroup
      ? 'Reglamento Interno Grupo Trebol.pdf'
      : null;

  const customZelleName = (env.ZELLE_REPORT_COMPANY_NAME || '').trim();
  const zelleReportCompany: ZelleReportCompany | null = customZelleName
    ? {
        companyName: customZelleName,
        rif: (env.ZELLE_REPORT_COMPANY_RIF || '').trim(),
        address: (env.ZELLE_REPORT_COMPANY_ADDRESS || '').trim(),
        phone: (env.ZELLE_REPORT_COMPANY_PHONE || '').trim(),
      }
    : isTrebolGroup
      ? TREBOL_ZELLE_COMPANY
      : null;

  return {
    host,
    brandName,
    current,
    companies,
    reglamentoUrl,
    reglamentoFilename,
    zelleReportCompany,
  };
}
