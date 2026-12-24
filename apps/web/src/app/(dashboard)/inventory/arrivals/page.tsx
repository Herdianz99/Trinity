'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  PackagePlus, FileDown, Loader2, Search, Sparkles, RotateCcw,
  Package, Eye, EyeOff, RefreshCw, Calendar, Plus, Ban,
} from 'lucide-react';
import {
  PlaceExhibitionModal,
  type PlaceTargetProduct,
} from '../../exhibition/_components/place-exhibition-modal';

type ArrivalType = 'NEW' | 'RESTOCKED_OUT' | 'RESTOCK';

interface ArrivalItem {
  productId: string;
  code: string;
  name: string;
  categoryId: string | null;
  categoryName: string;
  brandName: string | null;
  arrivalType: ArrivalType;
  lastEntryAt: string;
  qtyEntered: number;
  currentStock: number;
  priceDetal: number;
  isExhibited: boolean;
  exhibitedQuantity: number;
  notExhibitable: boolean;
}

interface Summary {
  total: number;
  nuevos: number;
  volvieron: number;
  reposiciones: number;
  exhibidos: number;
  sinExhibir: number;
  noExhibibles: number;
}

interface ArrivalsResponse {
  from: string;
  to: string;
  summary: Summary;
  filteredSummary: Summary;
  categories: { id: string; name: string; count: number }[];
  items: ArrivalItem[];
}

function toLocalYmd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function daysAgoYmd(daysBack: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysBack);
  return toLocalYmd(d);
}

function fmtShortDate(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

function fmtUsd(n: number): string {
  return (n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtQty(n: number): string {
  return (Math.round((n || 0) * 100) / 100).toLocaleString('es-VE', { maximumFractionDigits: 2 });
}

const TYPE_META: Record<ArrivalType, { label: string; cls: string }> = {
  NEW: {
    label: 'Nuevo',
    cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
  },
  RESTOCKED_OUT: {
    label: 'Volvió a haber',
    cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
  },
  RESTOCK: {
    label: 'Reposición',
    cls: 'bg-slate-600/25 text-slate-300 border-slate-500/30',
  },
};

export default function RecentArrivalsPage() {
  const today = useMemo(() => toLocalYmd(new Date()), []);
  const [preset, setPreset] = useState<'today' | '7d' | '15d' | '30d' | 'custom'>('7d');
  const [fromDate, setFromDate] = useState(() => daysAgoYmd(6));
  const [toDate, setToDate] = useState(() => toLocalYmd(new Date()));

  const [typeFilter, setTypeFilter] = useState<'ALL' | ArrivalType>('ALL');
  const [exhibitedFilter, setExhibitedFilter] = useState<'all' | 'true' | 'false' | 'not_exhibitable'>('all');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [search, setSearch] = useState('');

  const [data, setData] = useState<ArrivalsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Permiso 'exhibicion' (o ADMIN): solo habilita botones de exhibir / no exhibible a personal autorizado
  const [canManageExhibition, setCanManageExhibition] = useState(false);
  const [placeTarget, setPlaceTarget] = useState<PlaceTargetProduct | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    text: string;
    undo?: { productId: string; prevNotExhibitable: boolean };
  } | null>(null);

  useEffect(() => {
    document.title = 'Recién llegados | Trinity ERP';
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/proxy/auth/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((user) => {
        if (cancelled || !user) return;
        const perms: string[] = Array.isArray(user.permissions) ? user.permissions : [];
        setCanManageExhibition(perms.includes('*') || perms.includes('exhibicion'));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.undo ? 5500 : 4000);
    return () => clearTimeout(t);
  }, [toast]);

  function applyPreset(p: 'today' | '7d' | '15d' | '30d') {
    setPreset(p);
    const t = toLocalYmd(new Date());
    setToDate(t);
    if (p === 'today') setFromDate(t);
    else if (p === '7d') setFromDate(daysAgoYmd(6));
    else if (p === '15d') setFromDate(daysAgoYmd(14));
    else setFromDate(daysAgoYmd(29));
  }

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ from: fromDate, to: toDate });
      const res = await fetch(`/api/proxy/inventory-analysis/recent-arrivals?${params}`);
      if (!res.ok) throw new Error('No se pudo cargar la mercancía recién llegada');
      const json: ArrivalsResponse = await res.json();
      setData(json);
    } catch (err: any) {
      setError(err.message || 'Error al cargar datos');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function toggleNotExhibitable(productId: string, nextValue: boolean, isUndo = false) {
    setTogglingId(productId);
    try {
      const res = await fetch('/api/proxy/exhibition/not-exhibitable', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, notExhibitable: nextValue }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message || 'Error al actualizar estado');
      }
      await loadData(true);
      setToast({
        type: 'success',
        text: nextValue ? 'Artículo marcado como no exhibible' : 'Artículo habilitado para exhibir',
        undo: isUndo ? undefined : { productId, prevNotExhibitable: !nextValue },
      });
    } catch (err: any) {
      setToast({ type: 'error', text: err?.message || 'Error al actualizar estado' });
    } finally {
      setTogglingId(null);
    }
  }

  // Filtrado instantáneo en cliente (los mismos filtros se pasan al endpoint del PDF)
  const filteredItems = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.items.filter((it) => {
      if (typeFilter !== 'ALL' && it.arrivalType !== typeFilter) return false;
      if (exhibitedFilter === 'true' && !it.isExhibited) return false;
      if (exhibitedFilter === 'false' && (it.isExhibited || it.notExhibitable)) return false;
      if (exhibitedFilter === 'not_exhibitable' && !it.notExhibitable) return false;
      if (categoryFilter && it.categoryId !== categoryFilter) return false;
      if (q) {
        const hay = `${it.code} ${it.name} ${it.categoryName} ${it.brandName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data, typeFilter, exhibitedFilter, categoryFilter, search]);

  function downloadPdf() {
    const params = new URLSearchParams({ from: fromDate, to: toDate });
    if (typeFilter !== 'ALL') params.set('type', typeFilter);
    if (exhibitedFilter !== 'all') params.set('exhibited', exhibitedFilter);
    if (categoryFilter) params.set('categoryId', categoryFilter);
    if (search.trim()) params.set('search', search.trim());
    window.open(`/api/proxy/inventory-analysis/recent-arrivals/pdf?${params}`, '_blank');
  }

  const s = data?.summary ?? {
    total: 0,
    nuevos: 0,
    volvieron: 0,
    reposiciones: 0,
    exhibidos: 0,
    sinExhibir: 0,
    noExhibibles: 0,
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-lg shadow-emerald-500/20 shrink-0">
            <PackagePlus size={20} className="text-white" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-100 tracking-tight">
              Mercancía recién llegada
            </h1>
            <p className="text-xs sm:text-sm text-slate-400">
              Artículos ingresados por compra (nuevos, los que volvieron a haber y reposiciones) y su estado de exhibición
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => loadData()}
            disabled={loading}
            className="p-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700/60 transition-colors"
            title="Actualizar"
          >
            <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          </button>
          <button
            onClick={downloadPdf}
            disabled={loading || filteredItems.length === 0}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:bg-slate-700 disabled:text-slate-500 text-white text-sm font-semibold shadow-lg shadow-rose-600/20 disabled:shadow-none transition-colors"
          >
            <FileDown size={16} />
            Descargar PDF ({filteredItems.length})
          </button>
        </div>
      </div>

      {/* Rango de fechas */}
      <div className="bg-slate-800/60 border border-slate-700/50 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-slate-900/70 rounded-lg p-1 border border-slate-700/50">
            {([
              { key: 'today', label: 'Hoy' },
              { key: '7d', label: '7 días' },
              { key: '15d', label: '15 días' },
              { key: '30d', label: '30 días' },
            ] as const).map(({ key, label }) => (
              <button
                key={key}
                onClick={() => applyPreset(key)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                  preset === key
                    ? 'bg-emerald-600 text-white shadow'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 ml-auto">
            <div className="flex items-center gap-1.5">
              <Calendar size={14} className="text-slate-400" />
              <span className="text-xs text-slate-400">Desde</span>
              <input
                type="date"
                value={fromDate}
                max={toDate}
                onChange={(e) => { setPreset('custom'); setFromDate(e.target.value); }}
                className="bg-slate-900/80 border border-slate-600/50 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500/50"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-slate-400">Hasta</span>
              <input
                type="date"
                value={toDate}
                min={fromDate}
                max={today}
                onChange={(e) => { setPreset('custom'); setToDate(e.target.value); }}
                className="bg-slate-900/80 border border-slate-600/50 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500/50"
              />
            </div>
          </div>
        </div>

        {/* Filtros secundarios */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2.5 border-t border-slate-700/40">
          <div className="relative flex-1 min-w-[200px]">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por código, producto, marca o categoría..."
              className="w-full bg-slate-900/80 border border-slate-600/50 rounded-lg pl-8 pr-3 py-1.5 text-sm text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/50"
            />
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'ALL' | ArrivalType)}
            className="bg-slate-900/80 border border-slate-600/50 rounded-lg px-3 py-1.5 text-sm text-slate-200 focus:outline-none focus:border-emerald-500/50"
          >
            <option value="ALL">Todos los tipos</option>
            <option value="NEW">Solo Nuevos</option>
            <option value="RESTOCKED_OUT">Solo Volvieron a haber</option>
            <option value="RESTOCK">Solo Reposición</option>
          </select>

          <select
            value={exhibitedFilter}
            onChange={(e) => setExhibitedFilter(e.target.value as 'all' | 'true' | 'false' | 'not_exhibitable')}
            className="bg-slate-900/80 border border-slate-600/50 rounded-lg px-3 py-1.5 text-sm text-slate-200 focus:outline-none focus:border-emerald-500/50"
          >
            <option value="all">Exhibición: Todos</option>
            <option value="false">Solo Sin exhibir</option>
            <option value="true">Solo Exhibidos</option>
            <option value="not_exhibitable">Solo No exhibibles</option>
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="bg-slate-900/80 border border-slate-600/50 rounded-lg px-3 py-1.5 text-sm text-slate-200 focus:outline-none focus:border-emerald-500/50 max-w-[220px]"
          >
            <option value="">Todas las categorías</option>
            {(data?.categories || []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.count})
              </option>
            ))}
          </select>

          {(typeFilter !== 'ALL' || exhibitedFilter !== 'all' || categoryFilter || search) && (
            <button
              onClick={() => {
                setTypeFilter('ALL');
                setExhibitedFilter('all');
                setCategoryFilter('');
                setSearch('');
              }}
              className="text-xs text-slate-400 hover:text-slate-200 px-2 py-1"
            >
              Limpiar
            </button>
          )}
        </div>
      </div>

      {/* KPIs clickeables */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <button
          onClick={() => { setTypeFilter('ALL'); setExhibitedFilter('all'); }}
          className={`text-left rounded-xl p-3.5 border transition-colors ${
            typeFilter === 'ALL' && exhibitedFilter === 'all'
              ? 'bg-slate-800 border-emerald-500/50'
              : 'bg-slate-800/50 border-slate-700/50 hover:border-slate-600'
          }`}
        >
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-semibold uppercase">
            <span>Total</span>
            <Package size={14} />
          </div>
          <p className="text-2xl font-bold text-slate-100 tabular-nums mt-1">{s.total.toLocaleString()}</p>
        </button>

        <button
          onClick={() => setTypeFilter(typeFilter === 'NEW' ? 'ALL' : 'NEW')}
          className={`text-left rounded-xl p-3.5 border transition-colors ${
            typeFilter === 'NEW'
              ? 'bg-sky-500/15 border-sky-500/50'
              : 'bg-slate-800/50 border-slate-700/50 hover:border-sky-500/40'
          }`}
        >
          <div className="flex items-center justify-between text-sky-400 text-[11px] font-semibold uppercase">
            <span>Nuevos</span>
            <Sparkles size={14} />
          </div>
          <p className="text-2xl font-bold text-sky-300 tabular-nums mt-1">{s.nuevos.toLocaleString()}</p>
        </button>

        <button
          onClick={() => setTypeFilter(typeFilter === 'RESTOCKED_OUT' ? 'ALL' : 'RESTOCKED_OUT')}
          className={`text-left rounded-xl p-3.5 border transition-colors ${
            typeFilter === 'RESTOCKED_OUT'
              ? 'bg-amber-500/15 border-amber-500/50'
              : 'bg-slate-800/50 border-slate-700/50 hover:border-amber-500/40'
          }`}
        >
          <div className="flex items-center justify-between text-amber-400 text-[11px] font-semibold uppercase">
            <span>Volvieron</span>
            <RotateCcw size={14} />
          </div>
          <p className="text-2xl font-bold text-amber-300 tabular-nums mt-1">{s.volvieron.toLocaleString()}</p>
        </button>

        <button
          onClick={() => setTypeFilter(typeFilter === 'RESTOCK' ? 'ALL' : 'RESTOCK')}
          className={`text-left rounded-xl p-3.5 border transition-colors ${
            typeFilter === 'RESTOCK'
              ? 'bg-slate-700/60 border-slate-400/50'
              : 'bg-slate-800/50 border-slate-700/50 hover:border-slate-500/50'
          }`}
        >
          <div className="flex items-center justify-between text-slate-400 text-[11px] font-semibold uppercase">
            <span>Reposición</span>
            <PackagePlus size={14} />
          </div>
          <p className="text-2xl font-bold text-slate-200 tabular-nums mt-1">{s.reposiciones.toLocaleString()}</p>
        </button>

        <button
          onClick={() => setExhibitedFilter(exhibitedFilter === 'true' ? 'all' : 'true')}
          className={`text-left rounded-xl p-3.5 border transition-colors ${
            exhibitedFilter === 'true'
              ? 'bg-emerald-500/15 border-emerald-500/50'
              : 'bg-slate-800/50 border-slate-700/50 hover:border-emerald-500/40'
          }`}
        >
          <div className="flex items-center justify-between text-emerald-400 text-[11px] font-semibold uppercase">
            <span>Exhibidos</span>
            <Eye size={14} />
          </div>
          <p className="text-2xl font-bold text-emerald-300 tabular-nums mt-1">{s.exhibidos.toLocaleString()}</p>
        </button>

        <button
          onClick={() => setExhibitedFilter(exhibitedFilter === 'false' ? 'all' : 'false')}
          className={`text-left rounded-xl p-3.5 border transition-colors ${
            exhibitedFilter === 'false'
              ? 'bg-rose-500/15 border-rose-500/50'
              : 'bg-slate-800/50 border-slate-700/50 hover:border-rose-500/40'
          }`}
        >
          <div className="flex items-center justify-between text-rose-400 text-[11px] font-semibold uppercase">
            <span>Sin exhibir</span>
            <EyeOff size={14} />
          </div>
          <div className="flex items-baseline justify-between gap-2 mt-1">
            <p className="text-2xl font-bold text-rose-300 tabular-nums">{s.sinExhibir.toLocaleString()}</p>
            {s.noExhibibles > 0 && (
              <span
                onClick={(e) => {
                  e.stopPropagation();
                  setExhibitedFilter(exhibitedFilter === 'not_exhibitable' ? 'all' : 'not_exhibitable');
                }}
                title="Filtrar no exhibibles"
                className={`text-[10px] px-1.5 py-0.5 rounded-full border cursor-pointer ${
                  exhibitedFilter === 'not_exhibitable'
                    ? 'bg-amber-500/25 text-amber-200 border-amber-400/60'
                    : 'bg-amber-500/10 text-amber-300 border-amber-500/30 hover:bg-amber-500/20'
                }`}
              >
                {s.noExhibibles} no exh.
              </span>
            )}
          </div>
        </button>
      </div>

      {toast && (
        <div
          className={`px-4 py-2 rounded-lg text-sm border flex items-center justify-between gap-3 ${
            toast.type === 'success'
              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
              : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
          }`}
        >
          <span>{toast.text}</span>
          {toast.undo && (
            <button
              type="button"
              onClick={() => toggleNotExhibitable(toast.undo!.productId, toast.undo!.prevNotExhibitable, true)}
              className="shrink-0 px-2.5 py-1 rounded-md bg-slate-900/70 hover:bg-slate-900 text-slate-200 text-xs font-medium inline-flex items-center gap-1"
            >
              <RotateCcw size={12} /> Deshacer
            </button>
          )}
        </div>
      )}

      {/* Tabla */}
      <div className="bg-slate-800/60 border border-slate-700/50 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-700/40 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Mostrando {filteredItems.length.toLocaleString()} artículo{filteredItems.length !== 1 ? 's' : ''}
          </span>
          {data && (
            <span className="text-xs text-slate-500">
              {data.from} a {data.to}
            </span>
          )}
        </div>

        {loading && (
          <div className="py-16 text-center">
            <Loader2 size={28} className="animate-spin text-emerald-400 mx-auto mb-2" />
            <p className="text-sm text-slate-400">Cargando ingresos...</p>
          </div>
        )}

        {!loading && error && (
          <div className="py-16 text-center text-rose-400 text-sm">{error}</div>
        )}

        {!loading && !error && filteredItems.length === 0 && (
          <div className="py-16 text-center text-slate-400 text-sm">
            No hay artículos ingresados que coincidan con los filtros seleccionados.
          </div>
        )}

        {!loading && !error && filteredItems.length > 0 && (
          <div className="overflow-x-auto max-h-[calc(100vh-360px)]">
            <table className="w-full text-sm">
              <thead className="sticky top-0 z-10 bg-slate-900/95 backdrop-blur">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase">Código</th>
                  <th className="text-left px-4 py-3 text-xs font-semibold text-slate-400 uppercase">Producto</th>
                  <th className="text-left px-3 py-3 text-xs font-semibold text-slate-400 uppercase hidden md:table-cell">Categoría</th>
                  <th className="text-center px-3 py-3 text-xs font-semibold text-slate-400 uppercase">Tipo</th>
                  <th className="text-center px-3 py-3 text-xs font-semibold text-slate-400 uppercase whitespace-nowrap">Fecha entrada</th>
                  <th className="text-right px-3 py-3 text-xs font-semibold text-slate-400 uppercase">Stock</th>
                  <th className="text-right px-4 py-3 text-xs font-semibold text-slate-400 uppercase whitespace-nowrap">Precio Detal $</th>
                  <th className="text-center px-4 py-3 text-xs font-semibold text-slate-400 uppercase">Exhibido</th>
                  {canManageExhibition && (
                    <th className="text-center px-4 py-3 text-xs font-semibold text-slate-400 uppercase">Acción</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-700/30">
                {filteredItems.map((it) => {
                  const meta = TYPE_META[it.arrivalType];
                  return (
                    <tr key={it.productId} className="hover:bg-slate-700/20 transition-colors">
                      <td className="px-4 py-2.5 font-mono text-xs text-slate-300 whitespace-nowrap">{it.code}</td>
                      <td className="px-4 py-2.5 text-slate-100 font-medium max-w-[300px]">
                        <p className="truncate" title={it.name}>{it.name}</p>
                        <p className="text-[11px] text-slate-500 md:hidden">{it.categoryName}</p>
                      </td>
                      <td className="px-3 py-2.5 text-xs text-slate-400 hidden md:table-cell">{it.categoryName}</td>
                      <td className="px-3 py-2.5 text-center whitespace-nowrap">
                        <span className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded-full border ${meta.cls}`}>
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center text-xs text-slate-400 tabular-nums whitespace-nowrap">
                        {fmtShortDate(it.lastEntryAt)}
                      </td>
                      <td className={`px-3 py-2.5 text-right font-mono text-xs tabular-nums ${it.currentStock > 0 ? 'text-slate-200' : 'text-rose-400'}`}>
                        {fmtQty(it.currentStock)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono text-sm font-semibold text-slate-100 tabular-nums whitespace-nowrap">
                        ${fmtUsd(it.priceDetal)}
                      </td>
                      <td className="px-4 py-2.5 text-center whitespace-nowrap">
                        {it.isExhibited ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                            Sí
                          </span>
                        ) : it.notExhibitable ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
                            <Ban size={10} /> No exh.
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30">
                            No
                          </span>
                        )}
                      </td>
                      {canManageExhibition && (
                        <td className="px-4 py-2.5 text-center whitespace-nowrap">
                          {it.isExhibited ? (
                            <span className="text-[11px] text-slate-500">—</span>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              {it.currentStock > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPlaceTarget({
                                      id: it.productId,
                                      code: it.code,
                                      name: it.name,
                                      totalStock: it.currentStock,
                                      isExhibited: false,
                                      exhibitedQuantity: 0,
                                    })
                                  }
                                  className="px-2.5 py-1 rounded-lg text-emerald-300 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 text-xs font-medium inline-flex items-center gap-1"
                                >
                                  <Plus size={12} /> Exhibir
                                </button>
                              )}
                              {it.notExhibitable ? (
                                <button
                                  type="button"
                                  disabled={togglingId === it.productId}
                                  onClick={() => toggleNotExhibitable(it.productId, false)}
                                  title="Volver a habilitar para exhibición"
                                  className="px-2 py-1 rounded-lg text-sky-300 bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/25 text-xs font-medium inline-flex items-center gap-1 disabled:opacity-50"
                                >
                                  <RotateCcw size={11} /> Habilitar
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={togglingId === it.productId}
                                  onClick={() => toggleNotExhibitable(it.productId, true)}
                                  title="Marcar como no exhibible (1 clic)"
                                  className="px-2 py-1 rounded-lg text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 text-xs font-medium inline-flex items-center gap-1 disabled:opacity-50"
                                >
                                  <Ban size={11} /> No exhibible
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {canManageExhibition && (
        <PlaceExhibitionModal
          target={placeTarget}
          onClose={() => setPlaceTarget(null)}
          onSuccess={async (qty) => {
            await loadData(true);
            setToast({ type: 'success', text: `${qty} u. puesta(s) en exhibición` });
          }}
          onError={(msg) => setToast({ type: 'error', text: msg })}
        />
      )}
    </div>
  );
}
