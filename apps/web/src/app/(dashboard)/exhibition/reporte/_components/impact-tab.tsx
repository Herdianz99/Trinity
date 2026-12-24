'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  TrendingUp,
  Search,
  Download,
  FileText,
  Loader2,
  Sparkles,
  CheckCircle2,
  Clock,
  DollarSign,
  Package,
  Filter,
} from 'lucide-react';

type ImpactOutcome = 'SOLD_OUT' | 'TOOK_OFF' | 'SOLD' | 'NO_SALES';
type FilterOutcome = 'ALL' | 'REACTIVATED' | ImpactOutcome;
type SortMode = 'impact' | 'sales_desc' | 'placed_desc' | 'days_before_desc';

interface ImpactItem {
  id: string;
  code: string;
  name: string;
  supplierRef: string | null;
  categoryId: string | null;
  categoryName: string | null;
  brandName: string | null;
  priceDetal: number;
  currentStock: number;
  isExhibited: boolean;
  exhibitionLocation: string | null;
  placedAt: string;
  placedYmd: string;
  placedById: string | null;
  placedByName: string | null;
  lastPurchaseBeforeYmd: string | null;
  daysBeforeExhibition: number | null;
  unitsSoldBefore: number;
  daysAfterExhibition: number;
  unitsSoldAfter: number;
  salesUsdAfter: number;
  outcome: ImpactOutcome;
  isRecent: boolean;
}

interface ImpactSummary {
  total: number;
  soldOut: number;
  tookOff: number;
  sold: number;
  noSales: number;
  zeroBeforeTotal: number;
  zeroBeforeReactivated: number;
  reactivationRatePct: number;
  totalUnitsSoldAfter: number;
  totalSalesUsdAfter: number;
}

interface ImpactResponse {
  from: string;
  to: string;
  sort: SortMode;
  summary: ImpactSummary;
  filteredSummary: ImpactSummary;
  categories: { id: string; name: string; count: number }[];
  users: { id: string; name: string; count: number }[];
  data: ImpactItem[];
}

function toLocalYmd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function daysAgoYmd(daysBack: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysBack);
  return toLocalYmd(d);
}

function fmtYmd(ymd: string | null): string {
  if (!ymd) return 'Sin compra';
  const [y, m, d] = ymd.split('-');
  return `${d}/${m}/${y.slice(-2)}`;
}

function fmtUsd(n: number): string {
  return (n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const OUTCOME_META: Record<ImpactOutcome, { label: string; cls: string }> = {
  SOLD_OUT: {
    label: 'Se agotó',
    cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
  },
  TOOK_OFF: {
    label: 'Despegó',
    cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  SOLD: {
    label: 'Vendió',
    cls: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30',
  },
  NO_SALES: {
    label: 'Sin ventas',
    cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
};

export function ExhibitionImpactTab() {
  const today = useMemo(() => toLocalYmd(new Date()), []);
  const [preset, setPreset] = useState<'7d' | '30d' | '60d' | '90d' | 'custom'>('30d');
  const [from, setFrom] = useState(() => daysAgoYmd(29));
  const [to, setTo] = useState(() => toLocalYmd(new Date()));

  const [zeroSalesBeforeOnly, setZeroSalesBeforeOnly] = useState(false);
  const [minDaysBefore, setMinDaysBefore] = useState(0);
  const [outcome, setOutcome] = useState<FilterOutcome>('ALL');
  const [categoryId, setCategoryId] = useState('');
  const [placedById, setPlacedById] = useState('');
  const [sort, setSort] = useState<SortMode>('impact');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');

  const [resp, setResp] = useState<ImpactResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput.trim()), 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  function applyPreset(p: '7d' | '30d' | '60d' | '90d' | 'custom') {
    setPreset(p);
    if (p === 'custom') return;
    const t = toLocalYmd(new Date());
    setTo(t);
    if (p === '7d') setFrom(daysAgoYmd(6));
    else if (p === '30d') setFrom(daysAgoYmd(29));
    else if (p === '60d') setFrom(daysAgoYmd(59));
    else setFrom(daysAgoYmd(89));
  }

  const buildParams = useCallback(() => {
    const p = new URLSearchParams({ from, to, sort });
    if (zeroSalesBeforeOnly) p.set('zeroSalesBeforeOnly', 'true');
    if (minDaysBefore > 0) p.set('minDaysBefore', String(minDaysBefore));
    if (outcome !== 'ALL') p.set('outcome', outcome);
    if (categoryId) p.set('categoryId', categoryId);
    if (placedById) p.set('placedById', placedById);
    if (search) p.set('search', search);
    return p;
  }, [from, to, sort, zeroSalesBeforeOnly, minDaysBefore, outcome, categoryId, placedById, search]);

  const fetchImpact = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/proxy/exhibition/impact?${buildParams().toString()}`);
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message || 'Error al cargar impacto en ventas');
      }
      setResp(await res.json());
    } catch (e: any) {
      setError(e?.message || 'Error al cargar impacto en ventas');
    } finally {
      setLoading(false);
    }
  }, [buildParams]);

  useEffect(() => {
    fetchImpact();
  }, [fetchImpact]);

  const exportUrl = (fmt: 'pdf' | 'xlsx') =>
    `/api/proxy/exhibition/impact/${fmt}?${buildParams().toString()}`;

  const s = resp?.filteredSummary ?? {
    total: 0,
    soldOut: 0,
    tookOff: 0,
    sold: 0,
    noSales: 0,
    zeroBeforeTotal: 0,
    zeroBeforeReactivated: 0,
    reactivationRatePct: 0,
    totalUnitsSoldAfter: 0,
    totalSalesUsdAfter: 0,
  };
  const rows = resp?.data ?? [];

  const hasFilters =
    zeroSalesBeforeOnly || minDaysBefore > 0 || outcome !== 'ALL' || Boolean(categoryId) || Boolean(placedById) || Boolean(search);

  return (
    <div className="space-y-4">
      {/* Barra de fechas + Exportar */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-end gap-3">
        <div className="grid grid-cols-5 sm:flex gap-1.5">
          {([
            ['7d', '7d'],
            ['30d', '30d'],
            ['60d', '60d'],
            ['90d', '90d'],
            ['custom', 'Rango'],
          ] as const).map(([k, l]) => (
            <button
              key={k}
              type="button"
              onClick={() => applyPreset(k)}
              className={`px-3 py-2 rounded-lg text-sm transition-colors ${
                preset === k ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {l}
            </button>
          ))}
        </div>

        {preset === 'custom' && (
          <div className="grid grid-cols-2 sm:flex gap-2">
            <input
              type="date"
              value={from}
              max={to}
              onChange={(e) => setFrom(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200"
            />
            <input
              type="date"
              value={to}
              min={from}
              max={today}
              onChange={(e) => setTo(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200"
            />
          </div>
        )}

        <div className="grid grid-cols-2 sm:flex gap-2 sm:ml-auto">
          <a
            href={exportUrl('pdf')}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm border border-slate-700"
          >
            <FileText size={16} /> PDF
          </a>
          <a
            href={exportUrl('xlsx')}
            className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm border border-slate-700"
          >
            <Download size={16} /> Excel
          </a>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <button
          type="button"
          onClick={() => setOutcome('ALL')}
          className={`text-left bg-slate-900 border rounded-xl p-4 transition-colors ${
            outcome === 'ALL' ? 'border-emerald-500/40' : 'border-slate-800 hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Exhibidos (período)</span>
            <Package size={14} />
          </div>
          <p className="text-2xl font-bold text-slate-100 tabular-nums mt-1">{s.total}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {s.soldOut} agotados · {s.tookOff} despegaron
          </p>
        </button>

        <button
          type="button"
          onClick={() => setOutcome(outcome === 'REACTIVATED' ? 'ALL' : 'REACTIVATED')}
          className={`text-left bg-slate-900 border rounded-xl p-4 transition-colors ${
            outcome === 'REACTIVATED' ? 'border-sky-400/60 bg-sky-500/10' : 'border-slate-800 hover:border-sky-500/40'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-sky-400">
            <span>Reactivados (0→vendió)</span>
            <Sparkles size={14} />
          </div>
          <p className="text-2xl font-bold text-sky-300 tabular-nums mt-1">
            {s.zeroBeforeReactivated}
            <span className="text-sm font-normal text-slate-400"> / {s.zeroBeforeTotal}</span>
          </p>
          <p className="text-[11px] text-sky-400/80 mt-0.5 tabular-nums">
            {s.reactivationRatePct.toFixed(1)}% de éxito en artículos fríos
          </p>
        </button>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-emerald-400">
            <span>Unidades vendidas desp.</span>
            <TrendingUp size={14} />
          </div>
          <p className="text-2xl font-bold text-emerald-300 tabular-nums mt-1">
            {s.totalUnitsSoldAfter.toLocaleString('es-VE')}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Desde que se exhibieron</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-emerald-400">
            <span>Ventas USD después</span>
            <DollarSign size={14} />
          </div>
          <p className="text-2xl font-bold text-slate-100 tabular-nums mt-1">
            ${fmtUsd(s.totalSalesUsdAfter)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Facturación neta post-exhibición</p>
        </div>

        <button
          type="button"
          onClick={() => setOutcome(outcome === 'NO_SALES' ? 'ALL' : 'NO_SALES')}
          className={`text-left bg-slate-900 border rounded-xl p-4 transition-colors ${
            outcome === 'NO_SALES' ? 'border-amber-400/60 bg-amber-500/10' : 'border-slate-800 hover:border-amber-500/40'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-amber-400">
            <span>Sin ventas aún</span>
            <Clock size={14} />
          </div>
          <p className="text-2xl font-bold text-amber-300 tabular-nums mt-1">{s.noSales}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">Para revisar ubicación/precio</p>
        </button>
      </div>

      {/* Filtros rápidos */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setZeroSalesBeforeOnly((v) => !v)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border inline-flex items-center gap-1.5 transition-colors ${
              zeroSalesBeforeOnly
                ? 'bg-sky-500/20 text-sky-300 border-sky-500/40'
                : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200'
            }`}
          >
            <Filter size={13} /> Solo venían con 0 ventas
          </button>

          <div className="inline-flex items-center bg-slate-800 rounded-lg p-0.5 border border-slate-700 text-xs">
            {[
              { v: 0, l: 'Antigüedad: Todas' },
              { v: 15, l: '+15d guardado' },
              { v: 30, l: '+30d guardado' },
            ].map((opt) => (
              <button
                key={opt.v}
                type="button"
                onClick={() => setMinDaysBefore(opt.v)}
                className={`px-2.5 py-1 rounded-md transition-colors ${
                  minDaysBefore === opt.v ? 'bg-slate-700 text-white font-medium' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.l}
              </button>
            ))}
          </div>

          <select
            value={outcome}
            onChange={(e) => setOutcome(e.target.value as FilterOutcome)}
            className="bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
          >
            <option value="ALL">Resultado: Todos</option>
            <option value="REACTIVATED">Reactivados (0 → vendió)</option>
            <option value="SOLD_OUT">Se agotó</option>
            <option value="TOOK_OFF">Despegó</option>
            <option value="SOLD">Vendió</option>
            <option value="NO_SALES">Sin ventas aún</option>
          </select>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortMode)}
            className="bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
          >
            <option value="impact">Orden: Mayor impacto</option>
            <option value="sales_desc">Más unidades vendidas</option>
            <option value="days_before_desc">Más días guardados antes</option>
            <option value="placed_desc">Exhibidos más recientemente</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Buscar por código, artículo, ref. proveedor…"
              className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-8 pr-3 py-1.5 text-sm text-slate-200"
            />
          </div>

          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className="bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 max-w-[210px]"
          >
            <option value="">Todas las categorías</option>
            {(resp?.categories || []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.count})
              </option>
            ))}
          </select>

          <select
            value={placedById}
            onChange={(e) => setPlacedById(e.target.value)}
            className="bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 max-w-[200px]"
          >
            <option value="">Todos los exhibidores</option>
            {(resp?.users || []).map((u) => (
              <option key={u.id} value={u.id}>
                {u.name} ({u.count})
              </option>
            ))}
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setZeroSalesBeforeOnly(false);
                setMinDaysBefore(0);
                setOutcome('ALL');
                setCategoryId('');
                setPlacedById('');
                setSearchInput('');
                setSearch('');
              }}
              className="text-xs text-slate-400 hover:text-slate-200 px-2 py-1"
            >
              Limpiar
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="px-4 py-2 rounded-lg text-sm bg-red-500/15 text-red-400 border border-red-500/25">
          {error}
        </div>
      )}

      {/* Resultados */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-slate-500">
            <Loader2 className="animate-spin mx-auto mb-2" />
            <p className="text-xs">Calculando ventas antes y después de exhibir…</p>
          </div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-slate-500">
            No hay artículos exhibidos que coincidan con estos filtros en el rango seleccionado.
          </div>
        ) : (
          <>
            {/* Móvil */}
            <div className="md:hidden divide-y divide-slate-800/60">
              {rows.map((it) => {
                const meta = OUTCOME_META[it.outcome];
                return (
                  <div key={it.id} className="p-3.5 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-slate-200 font-medium leading-snug">{it.name}</p>
                        <p className="text-xs font-mono text-slate-500">
                          {it.code}
                          {it.categoryName ? ` · ${it.categoryName}` : ''}
                        </p>
                      </div>
                      <span className={`shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded-full border ${meta.cls}`}>
                        {meta.label}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-xs bg-slate-800/50 rounded-lg p-2.5">
                      <div>
                        <span className="block text-[10px] uppercase text-slate-500">Antes de exhibir</span>
                        <span className="text-slate-300">
                          {it.daysBeforeExhibition !== null ? `${it.daysBeforeExhibition}d guardado` : 'Sin compra previa'}
                        </span>
                        <span className="block text-slate-400">Ventas: {it.unitsSoldBefore} u.</span>
                      </div>
                      <div>
                        <span className="block text-[10px] uppercase text-emerald-400/80">Después ({it.daysAfterExhibition}d)</span>
                        <span className="text-emerald-300 font-semibold">
                          {it.unitsSoldAfter} u. · ${fmtUsd(it.salesUsdAfter)}
                        </span>
                        <span className="block text-slate-400">Stock actual: {it.currentStock}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>Exhibido el {fmtYmd(it.placedYmd)}</span>
                      <span>{it.placedByName || '—'}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wider text-slate-400 border-b border-slate-800">
                    <th className="px-4 py-3">Artículo</th>
                    <th className="px-3 py-3">Exhibido</th>
                    <th className="px-3 py-3 text-right">Antes (días / u.)</th>
                    <th className="px-3 py-3 text-right">Después (días)</th>
                    <th className="px-3 py-3 text-right">Vendió desp.</th>
                    <th className="px-3 py-3 text-right">Ventas USD</th>
                    <th className="px-3 py-3 text-right">Stock</th>
                    <th className="px-4 py-3 text-center">Resultado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50">
                  {rows.map((it) => {
                    const meta = OUTCOME_META[it.outcome];
                    return (
                      <tr key={it.id} className="hover:bg-slate-800/30 transition-colors">
                        <td className="px-4 py-2.5 max-w-[300px]">
                          <div className="text-slate-200 font-medium truncate" title={it.name}>
                            {it.name}
                          </div>
                          <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                            <span className="font-mono">{it.code}</span>
                            {it.categoryName && <span>· {it.categoryName}</span>}
                            {it.exhibitionLocation && <span>· {it.exhibitionLocation}</span>}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <div className="text-xs text-slate-200 tabular-nums">{fmtYmd(it.placedYmd)}</div>
                          <div className="text-[11px] text-slate-500">{it.placedByName || '—'}</div>
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums">
                          <div className="text-xs text-slate-300">
                            {it.daysBeforeExhibition !== null ? `${it.daysBeforeExhibition}d` : '—'}
                          </div>
                          <div className={`text-[11px] ${it.unitsSoldBefore <= 0 ? 'text-rose-400 font-medium' : 'text-slate-500'}`}>
                            {it.unitsSoldBefore} u.
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums text-slate-300">
                          {it.daysAfterExhibition}d
                          {it.isRecent && it.unitsSoldAfter <= 0 && (
                            <span className="block text-[10px] text-slate-500">Reciente</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums">
                          <span className={it.unitsSoldAfter > 0 ? 'text-emerald-300 font-semibold' : 'text-slate-500'}>
                            {it.unitsSoldAfter} u.
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums text-slate-200 font-medium">
                          ${fmtUsd(it.salesUsdAfter)}
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap tabular-nums">
                          <span className={it.currentStock <= 0 ? 'text-emerald-400 font-semibold' : 'text-slate-300'}>
                            {it.currentStock}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-center whitespace-nowrap">
                          <span className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${meta.cls}`}>
                            {it.outcome === 'SOLD_OUT' && <CheckCircle2 size={11} />}
                            {meta.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
