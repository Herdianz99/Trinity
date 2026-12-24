'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Ban,
  Search,
  Download,
  FileText,
  Loader2,
  RotateCcw,
  Plus,
  UserCheck,
  MapPin,
  ChevronLeft,
  ChevronRight,
  Package,
} from 'lucide-react';
import {
  PlaceExhibitionModal,
  type PlaceTargetProduct,
} from '../../_components/place-exhibition-modal';

interface NotExhibitableItem {
  id: string;
  code: string;
  name: string;
  supplierRef: string | null;
  warehouseLocation: string | null;
  priceDetal: number;
  totalStock: number;
  categoryId: string | null;
  categoryName: string | null;
  brandName: string | null;
  notExhibitableAt: string | null;
  notExhibitableById: string | null;
  notExhibitableByName: string | null;
}

interface UserStat {
  userId: string;
  userName: string;
  count: number;
  inStockCount: number;
}

interface NotExhibitableResponse {
  data: NotExhibitableItem[];
  summary: { total: number; inStock: number; outOfStock: number };
  byUser: UserStat[];
  categories: { id: string; name: string; count: number }[];
  meta: { total: number; page: number; limit: number; totalPages: number };
}

const LIMIT = 50;

export function NotExhibitableAuditTab() {
  const [markedById, setMarkedById] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [resp, setResp] = useState<NotExhibitableResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [placeTarget, setPlaceTarget] = useState<PlaceTargetProduct | null>(null);
  const [toast, setToast] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      setSearch(searchInput.trim());
    }, 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const buildParams = useCallback(
    (includePagination: boolean) => {
      const p = new URLSearchParams();
      if (includePagination) {
        p.set('page', String(page));
        p.set('limit', String(LIMIT));
      }
      if (markedById) p.set('markedById', markedById);
      if (categoryId) p.set('categoryId', categoryId);
      if (inStockOnly) p.set('inStockOnly', 'true');
      if (search) p.set('search', search);
      return p;
    },
    [page, markedById, categoryId, inStockOnly, search],
  );

  const fetchData = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/proxy/exhibition/not-exhibitable?${buildParams(true).toString()}`);
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.message || 'Error al cargar artículos no exhibibles');
        }
        setResp(await res.json());
      } catch (e: any) {
        setError(e?.message || 'Error al cargar artículos no exhibibles');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [buildParams],
  );

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  async function restoreExhibitable(productId: string) {
    setRestoringId(productId);
    try {
      const res = await fetch('/api/proxy/exhibition/not-exhibitable', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, notExhibitable: false }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message || 'Error al habilitar artículo');
      }
      await fetchData(true);
      setToast({
        type: 'success',
        text: 'Artículo habilitado nuevamente para exhibición (volverá a Pendientes si tiene stock)',
      });
    } catch (e: any) {
      setToast({ type: 'error', text: e?.message || 'Error al habilitar artículo' });
    } finally {
      setRestoringId(null);
    }
  }

  const exportUrl = (fmt: 'pdf' | 'xlsx') =>
    `/api/proxy/exhibition/not-exhibitable/${fmt}?${buildParams(false).toString()}`;

  const summary = resp?.summary ?? { total: 0, inStock: 0, outOfStock: 0 };
  const byUser = resp?.byUser ?? [];
  const rows = resp?.data ?? [];
  const meta = resp?.meta ?? { total: 0, page: 1, limit: LIMIT, totalPages: 1 };

  return (
    <div className="space-y-4">
      {/* KPIs + Export */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="grid grid-cols-3 gap-3 flex-1">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
            <p className="text-xs text-slate-400">Total no exhibibles</p>
            <p className="text-2xl font-bold text-amber-300 tabular-nums mt-0.5">{summary.total}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setPage(1);
              setInStockOnly((v) => !v);
            }}
            className={`text-left bg-slate-900 border rounded-xl p-3.5 transition-colors ${
              inStockOnly ? 'border-emerald-500/50 bg-emerald-500/10' : 'border-slate-800 hover:border-slate-700'
            }`}
          >
            <p className="text-xs text-emerald-400">Con existencia (&gt;0)</p>
            <p className="text-2xl font-bold text-slate-100 tabular-nums mt-0.5">{summary.inStock}</p>
          </button>
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
            <p className="text-xs text-slate-400">Sin existencia</p>
            <p className="text-2xl font-bold text-slate-400 tabular-nums mt-0.5">{summary.outOfStock}</p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:flex gap-2 shrink-0">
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

      {/* Auditoría por exhibidor */}
      {byUser.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
            <UserCheck size={14} className="text-amber-400" />
            Control por exhibidor (clic para auditar sus marcados)
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setPage(1);
                setMarkedById('');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                markedById === ''
                  ? 'bg-amber-500/20 text-amber-200 border-amber-500/40'
                  : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200'
              }`}
            >
              Todos ({summary.total})
            </button>
            {byUser.map((u) => {
              const active = markedById === u.userId;
              return (
                <button
                  key={u.userId}
                  type="button"
                  onClick={() => {
                    setPage(1);
                    setMarkedById(active ? '' : u.userId);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors inline-flex items-center gap-2 ${
                    active
                      ? 'bg-amber-500/20 text-amber-200 border-amber-500/50'
                      : 'bg-slate-800 text-slate-300 border-slate-700 hover:border-amber-500/35'
                  }`}
                >
                  <span>{u.userName}</span>
                  <span className="px-1.5 py-0.5 rounded bg-slate-950/60 text-amber-300 font-mono text-[11px]">
                    {u.count}
                  </span>
                  {u.inStockCount > 0 && (
                    <span className="text-[10px] text-emerald-400">({u.inStockCount} c/stock)</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Buscar por código, artículo, ubicación o usuario…"
            className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-8 pr-3 py-2 text-sm text-slate-200"
          />
        </div>

        <select
          value={categoryId}
          onChange={(e) => {
            setPage(1);
            setCategoryId(e.target.value);
          }}
          className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 max-w-[220px]"
        >
          <option value="">Todas las categorías</option>
          {(resp?.categories || []).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.count})
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() => {
            setPage(1);
            setInStockOnly((v) => !v);
          }}
          className={`px-3 py-2 rounded-lg text-sm border inline-flex items-center gap-1.5 transition-colors ${
            inStockOnly
              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
              : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200'
          }`}
        >
          <Package size={15} /> Solo con existencia
        </button>
      </div>

      {toast && (
        <div
          className={`px-4 py-2 rounded-lg text-sm border ${
            toast.type === 'success'
              ? 'bg-green-500/15 text-green-400 border-green-500/25'
              : 'bg-red-500/15 text-red-400 border-red-500/25'
          }`}
        >
          {toast.text}
        </div>
      )}
      {error && (
        <div className="px-4 py-2 rounded-lg text-sm bg-red-500/15 text-red-400 border border-red-500/25">
          {error}
        </div>
      )}

      {/* Listado */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-slate-500">
            <Loader2 className="animate-spin mx-auto" />
          </div>
        ) : rows.length === 0 ? (
          <div className="p-10 text-center text-slate-500">
            <Ban size={24} className="mx-auto mb-2 opacity-40" />
            No hay artículos marcados como no exhibibles con estos filtros.
          </div>
        ) : (
          <>
            {/* Móvil */}
            <div className="md:hidden divide-y divide-slate-800/60">
              {rows.map((it) => (
                <div key={it.id} className="p-3.5 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-slate-200 font-medium leading-snug">{it.name}</p>
                      <p className="text-xs font-mono text-slate-500">
                        {it.code}
                        {it.categoryName ? ` · ${it.categoryName}` : ''}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-mono text-slate-300">
                      Stock: {it.totalStock}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    {it.warehouseLocation && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                        <MapPin size={10} /> {it.warehouseLocation}
                      </span>
                    )}
                    <span>
                      Marcado por: <strong className="text-amber-300">{it.notExhibitableByName || 'Sin registro'}</strong>
                    </span>
                    {it.notExhibitableAt && (
                      <span className="text-slate-500">
                        · {new Date(it.notExhibitableAt).toLocaleString('es-VE')}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={restoringId === it.id}
                      onClick={() => restoreExhibitable(it.id)}
                      className="flex-1 px-3 py-2 rounded-lg text-sky-300 bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/25 text-xs font-medium inline-flex items-center justify-center gap-1 disabled:opacity-50"
                    >
                      <RotateCcw size={13} /> Habilitar
                    </button>
                    {it.totalStock > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPlaceTarget({
                            id: it.id,
                            code: it.code,
                            name: it.name,
                            totalStock: it.totalStock,
                            isExhibited: false,
                            exhibitedQuantity: 0,
                          })
                        }
                        className="flex-1 px-3 py-2 rounded-lg text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 text-xs font-medium inline-flex items-center justify-center gap-1"
                      >
                        <Plus size={13} /> Exhibir
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wider text-slate-400 border-b border-slate-800">
                    <th className="px-4 py-3">Código</th>
                    <th className="px-4 py-3">Artículo</th>
                    <th className="px-3 py-3">Ubicación</th>
                    <th className="px-3 py-3 text-right">Stock</th>
                    <th className="px-3 py-3 text-right">Precio $</th>
                    <th className="px-3 py-3">Marcado por</th>
                    <th className="px-3 py-3">Fecha</th>
                    <th className="px-4 py-3 text-center">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/50">
                  {rows.map((it) => (
                    <tr key={it.id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-300 whitespace-nowrap">
                        {it.code}
                      </td>
                      <td className="px-4 py-2.5 max-w-[300px]">
                        <div className="text-slate-200 font-medium truncate" title={it.name}>
                          {it.name}
                        </div>
                        {it.categoryName && (
                          <div className="text-[11px] text-slate-500">{it.categoryName}</div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-400 whitespace-nowrap">
                        {it.warehouseLocation || '—'}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums font-medium">
                        <span className={it.totalStock > 0 ? 'text-emerald-300' : 'text-slate-500'}>
                          {it.totalStock}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums text-slate-300 whitespace-nowrap">
                        ${it.priceDetal.toFixed(2)}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span className="text-xs font-medium text-amber-300">
                          {it.notExhibitableByName || 'Sin registro'}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-400 whitespace-nowrap">
                        {it.notExhibitableAt
                          ? new Date(it.notExhibitableAt).toLocaleString('es-VE')
                          : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-center whitespace-nowrap">
                        <button
                          type="button"
                          disabled={restoringId === it.id}
                          onClick={() => restoreExhibitable(it.id)}
                          title="Quitar marca de no exhibible"
                          className="px-2.5 py-1.5 rounded-lg text-sky-300 bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/25 text-xs font-medium inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <RotateCcw size={12} /> Habilitar
                        </button>
                        {it.totalStock > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              setPlaceTarget({
                                id: it.id,
                                code: it.code,
                                name: it.name,
                                totalStock: it.totalStock,
                                isExhibited: false,
                                exhibitedQuantity: 0,
                              })
                            }
                            className="ml-1.5 px-2.5 py-1.5 rounded-lg text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 text-xs font-medium inline-flex items-center gap-1"
                          >
                            <Plus size={12} /> Exhibir
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* Paginación */}
      {!loading && meta.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <span className="text-sm text-slate-400">
            Página {meta.page} de {meta.totalPages} ({meta.total.toLocaleString('es-VE')} artículos)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 disabled:opacity-30"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
              disabled={page >= meta.totalPages}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 disabled:opacity-30"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      <PlaceExhibitionModal
        target={placeTarget}
        onClose={() => setPlaceTarget(null)}
        onSuccess={async (qty) => {
          await fetchData(true);
          setToast({ type: 'success', text: `${qty} u. puesta(s) en exhibición — removido de No exhibibles` });
        }}
        onError={(msg) => setToast({ type: 'error', text: msg })}
      />
    </div>
  );
}
