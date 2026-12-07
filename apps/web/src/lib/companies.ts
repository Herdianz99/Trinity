// Tipos y cliente de lectura de la información de tenant/grupo (sin hardcodear
// dominios ni nombres de empresas en el bundle del navegador).
// La lista real se resuelve en el servidor vía GET /api/tenant-info.

export interface Company {
  key: string;
  name: string; // nombre amigable que ve el usuario
  host: string; // hostname exacto del subdominio (para detectar la empresa actual)
  url: string;  // URL a abrir al saltar a esa empresa
}

export interface ZelleReportCompany {
  companyName: string;
  rif: string;
  address: string;
  phone: string;
}

export interface TenantInfo {
  host: string;
  brandName: string | null;
  current: Company | null;
  companies: Company[];
  reglamentoUrl: string | null;
  reglamentoFilename: string | null;
  zelleReportCompany: ZelleReportCompany | null;
}

const EMPTY_TENANT_INFO: TenantInfo = {
  host: '',
  brandName: null,
  current: null,
  companies: [],
  reglamentoUrl: null,
  reglamentoFilename: null,
  zelleReportCompany: null,
};

let cachedPromise: Promise<TenantInfo> | null = null;

// Cache a nivel de módulo para deduplicar la petición entre Login, Sidebar,
// CompanySwitcher y páginas de detalle en la misma carga.
export function fetchTenantInfo(): Promise<TenantInfo> {
  if (typeof window === 'undefined') {
    return Promise.resolve(EMPTY_TENANT_INFO);
  }
  if (!cachedPromise) {
    cachedPromise = fetch('/api/tenant-info', { cache: 'no-store' })
      .then((res) => (res.ok ? (res.json() as Promise<TenantInfo>) : EMPTY_TENANT_INFO))
      .catch(() => EMPTY_TENANT_INFO);
  }
  return cachedPromise;
}
