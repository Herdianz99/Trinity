'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Link from 'next/link';
import {
  Clock,
  Search,
  Plus,
  History,
  Loader2,
  Download,
  FileText,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Eye,
  EyeOff,
  RotateCcw,
  Store,
  X,
  ArrowUpDown,
  Ban,
} from 'lucide-react';
import {
  PlaceExhibitionModal,
  ExhibitionHistoryModal,
  type PlaceTargetProduct,
} from '../_components/place-exhibition-modal';

type SalesWindow = 'since_purchase' | '30d' | '60d' | '90d';
type SortMode = 'priority' | 'oldest' | 'least_sold';
type Urgency = 'critical' | 'warning' | 'normal' | 'none';

interface PendingItem {
  id: string;
  code: string;
  name: string;
  barcode: string | null;
  supplierRef: string | null;
  warehouseLocation: string | null;
  totalStock: number;
  priceDetal: number;
  categoryId: string | null;
  categoryName: string | null;
  brandId: string | null;
  brandName: string | null;
  printAreaId: string | null;
  printAreaName: string | null;
  lastPurchaseAt: string | null;
  lastPurchaseYmd: string | null;
  lastPurchaseRef: string | null;
  lastPurchaseQty: number | null;
  daysSincePurchase: number | null;
  urgency: Urgency;
  unitsSold: number;
  everExhibited: boolean;
}

interface PendingSummary {
  total: number;
  zeroSales: number;
  over15Days: number;
  over30Days: number;
  totalStockUnits: number;
}

interface PrintAreaOption {
  id: string;
  name: string;
  isDefault: boolean;
  excludedByDefault: boolean;
  pendingCount: number;
}

interface CategoryOption {
  id: string;
  name: string;
  count: number;
}

const STORAGE_KEY = 'trinity.exhibition.pending.excludedAreas.v1';
const LIMIT = 50;

const SALES_WINDOW_OPTIONS: { value: SalesWindow; label: string; short: string }[] = [
  { value: 'since_purchase', label: 'Desde últ. compra', short: 'Desde compra' },
  { value: '30d', label: 'Últimos 30 días', short: '30d' },
  { value: '60d', label: 'Últimos 60 días', short: '60d' },
  { value: '90d', label: 'Últimos 90 días', short: '90d' },
];

const SORT_OPTIONS: { value: SortMode; label: string }[] = [
  { value: 'priority', label: 'Prioridad: 0 ventas + más antiguos' },
  { value: 'oldest', label: 'Más días desde la compra' },
  { value: 'least_sold', label: 'Menos vendidos primero' },
];

const MIN_DAYS_OPTIONS = [
  { value: 0, label: 'Todos' },
  { value: 7, label: '+7d' },
  { value: 15, label: '+15d' },
  { value: 30, label: '+30d' },
];

function fmtYmd(ymd: string | null): string {
  if (!ymd) return 'Sin compra';
  const [y, m, d] = ymd.split('-');
  return `${d}/${m}/${y.slice(-2)}`;
}

function readStoredExcludedAreas(): string[] | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : null;
  } catch {
    return null;
  }
}

function saveStoredExcludedAreas(ids: string[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // ignore storage quota errors
  }
}

export default function ExhibitionPendingPage() {
  const [rows, setRows] = useState<PendingItem[]>([]);
  const [summary, setSummary] = useState<PendingSummary>({
    total: 0,
    zeroSales: 0,
    over15Days: 0,
    over30Days: 0,
    totalStockUnits: 0,
  });
  const [printAreas, setPrintAreas] = useState<PrintAreaOption[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    text: string;
    undo?: { productId: string; prevNotExhibitable: boolean };
  } | null>(null);

  // Filtros
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [salesWindow, setSalesWindow] = useState<SalesWindow>('since_purchase');
  const [sort, setSort] = useState<SortMode>('priority');
  const [zeroSalesOnly, setZeroSalesOnly] = useState(false);
  const [minDays, setMinDays] = useState(0);
  const [includeWithoutPurchase, setIncludeWithoutPurchase] = useState(false);

  // null = aún no inicializado desde localStorage ni defaults del servidor -> pide excludeDefaultAreas=true
  const [excludedAreaIds, setExcludedAreaIds] = useState<string[] | null>(() => readStoredExcludedAreas());
  const excludedInitializedRef = useRef<boolean>(excludedAreaIds !== null);

  // Paginación
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // Modales
  const [placeTarget, setPlaceTarget] = useState<PlaceTargetProduct | null>(null);
  const [historyTarget, setHistoryTarget] = useState<{ id: string; name: string; code?: string } | null>(null);

  useEffect(() => {
    document.title = 'Pendientes por exhibir | Trinity ERP';
  }, []);

  // Debounce de búsqueda
  useEffect(() => {
    const t = setTimeout(() => {
      setPage(1);
      setSearch(searchInput.trim());
    }, 250);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.undo ? 5500 : 4000);
    return () => clearTimeout(t);
  }, [toast]);

  async function markNotExhibitable(productId: string, nextValue: boolean, isUndo = false) {
    setMarkingId(productId);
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
      await fetchPending(true);
      setToast({
        type: 'success',
        text: nextValue
          ? 'Marcado como no exhibible — retirado de pendientes'
          : 'Artículo habilitado nuevamente para exhibición',
        undo: isUndo ? undefined : { productId, prevNotExhibitable: !nextValue },
      });
    } catch (e: any) {
      setToast({ type: 'error', text: e?.message || 'Error al actualizar estado' });
    } finally {
      setMarkingId(null);
    }
  }

  const buildQueryParams = useCallback(
    (includePagination: boolean) => {
      const p = new URLSearchParams();
      if (includePagination) {
        p.set('page', String(page));
        p.set('limit', String(LIMIT));
      }
      if (search) p.set('search', search);
      if (categoryId) p.set('categoryId', categoryId);
      p.set('salesWindow', salesWindow);
      p.set('sort', sort);
      if (zeroSalesOnly) p.set('zeroSalesOnly', 'true');
      if (minDays > 0) p.set('minDays', String(minDays));
      if (includeWithoutPurchase) p.set('includeWithoutPurchase', 'true');

      if (excludedAreaIds === null) {
        p.set('excludeDefaultAreas', 'true');
      } else if (excludedAreaIds.length > 0) {
        p.set('excludePrintAreaIds', excludedAreaIds.join(','));
      }
      return p;
    },
    [
      page,
      search,
      categoryId,
      salesWindow,
      sort,
      zeroSalesOnly,
      minDays,
      includeWithoutPurchase,
      excludedAreaIds,
    ],
  );

  const fetchPending = useCallback(
    async (silent = false, signal?: AbortSignal) => {
      if (!silent) setLoading(true);
      setError(null);
      try {
        const qs = buildQueryParams(true).toString();
        const res = await fetch(`/api/proxy/exhibition/pending?${qs}`, { signal });
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          throw new Error(body.message || 'Error al cargar artículos pendientes');
        }
        const data = await res.json();
        setRows(data.data || []);
        if (data.summary) setSummary(data.summary);
        const areas: PrintAreaOption[] = data.printAreas || [];
        setPrintAreas(areas);
        // Al seleccionar una categoría específica, conservamos el catálogo completo de categorías para cambiar fácilmente
        if (!categoryId && Array.isArray(data.categories)) {
          setCategories(data.categories);
        }
        setTotal(data.meta?.total ?? 0);
        setTotalPages(data.meta?.totalPages ?? 1);

        // Sembrar zonas excluidas por defecto solo una vez si el usuario no tenía preferencia previa
        if (!excludedInitializedRef.current) {
          excludedInitializedRef.current = true;
          const defaults = areas.filter((a) => a.excludedByDefault).map((a) => a.id);
          setExcludedAreaIds(defaults);
        }
      } catch (e: any) {
        if (e?.name === 'AbortError') return;
        setError(e?.message || 'Error al cargar artículos pendientes');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [buildQueryParams, categoryId],
  );

  useEffect(() => {
    const controller = new AbortController();
    fetchPending(false, controller.signal);
    return () => controller.abort();
  }, [fetchPending]);

  const excludedSet = useMemo(() => {
    if (excludedAreaIds !== null) return new Set(excludedAreaIds);
    return new Set(printAreas.filter((a) => a.excludedByDefault).map((a) => a.id));
  }, [excludedAreaIds, printAreas]);

  const defaultExcludedIds = useMemo(
    () => printAreas.filter((a) => a.excludedByDefault).map((a) => a.id).sort(),
    [printAreas],
  );

  const hasCustomExcludedAreas = useMemo(() => {
    if (excludedAreaIds === null) return false;
    const currentSorted = [...excludedAreaIds].sort();
    if (currentSorted.length !== defaultExcludedIds.length) return true;
    return currentSorted.some((id, i) => id !== defaultExcludedIds[i]);
  }, [excludedAreaIds, defaultExcludedIds]);

  function togglePrintArea(areaId: string) {
    setPage(1);
    setExcludedAreaIds((prev) => {
      const base = prev ?? printAreas.filter((a) => a.excludedByDefault).map((a) => a.id);
      const next = base.includes(areaId) ? base.filter((id) => id !== areaId) : [...base, areaId];
      saveStoredExcludedAreas(next);
      return next;
    });
  }

  function resetPrintAreasToDefault() {
    setPage(1);
    const defaults = printAreas.filter((a) => a.excludedByDefault).map((a) => a.id);
    setExcludedAreaIds(defaults);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // ignore
      }
    }
  }

  const exportUrl = useCallback(
    (fmt: 'pdf' | 'xlsx') => `/api/proxy/exhibition/pending/${fmt}?${buildQueryParams(false).toString()}`,
    [buildQueryParams],
  );

  const salesWindowShort =
    SALES_WINDOW_OPTIONS.find((o) => o.value === salesWindow)?.short ?? 'Desde compra';

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/20">
            <Clock size={22} className="text-amber-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Pendientes por exhibir</h1>
            <p className="text-sm text-slate-400">
              Artículos con existencia sin exhibir, priorizados por antigüedad de compra y baja rotación
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/exhibition"
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-sm"
          >
            <Store size={15} /> Catálogo
          </Link>
          <a
            href={exportUrl('pdf')}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-sm"
            title="Hoja de trabajo imprimible con casillas y ubicación en almacén"
          >
            <FileText size={15} className="text-red-400" /> PDF
          </a>
          <a
            href={exportUrl('xlsx')}
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-sm"
          >
            <Download size={15} className="text-green-400" /> Excel
          </a>
        </div>
      </div>

      {/* KPIs clickeables */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 mb-4">
        <button
          type="button"
          onClick={() => {
            setPage(1);
            setZeroSalesOnly(false);
            setMinDays(0);
          }}
          className={`text-left bg-slate-900 border rounded-xl p-3.5 transition-colors ${
            !zeroSalesOnly && minDays === 0
              ? 'border-green-500/50 ring-1 ring-green-500/20'
              : 'border-slate-800 hover:border-slate-700'
          }`}
        >
          <p className="text-xs text-slate-400">Pendientes</p>
          <p className="text-2xl font-bold text-slate-100 tabular-nums mt-0.5">
            {summary.total.toLocaleString('es-VE')}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setPage(1);
            setZeroSalesOnly((v) => !v);
          }}
          className={`text-left bg-slate-900 border rounded-xl p-3.5 transition-colors ${
            zeroSalesOnly
              ? 'border-red-500/60 bg-red-500/5 ring-1 ring-red-500/20'
              : 'border-slate-800 hover:border-slate-700'
          }`}
        >
          <p className="text-xs text-slate-400">Con 0 ventas</p>
          <p className="text-2xl font-bold text-red-400 tabular-nums mt-0.5">
            {summary.zeroSales.toLocaleString('es-VE')}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setPage(1);
            setMinDays((d) => (d === 15 ? 0 : 15));
          }}
          className={`text-left bg-slate-900 border rounded-xl p-3.5 transition-colors ${
            minDays === 15
              ? 'border-amber-500/60 bg-amber-500/5 ring-1 ring-amber-500/20'
              : 'border-slate-800 hover:border-slate-700'
          }`}
        >
          <p className="text-xs text-slate-400">+15 días sin exhibir</p>
          <p className="text-2xl font-bold text-amber-400 tabular-nums mt-0.5">
            {summary.over15Days.toLocaleString('es-VE')}
          </p>
        </button>

        <button
          type="button"
          onClick={() => {
            setPage(1);
            setMinDays((d) => (d === 30 ? 0 : 30));
          }}
          className={`text-left bg-slate-900 border rounded-xl p-3.5 transition-colors ${
            minDays === 30
              ? 'border-rose-500/60 bg-rose-500/5 ring-1 ring-rose-500/20'
              : 'border-slate-800 hover:border-slate-700'
          }`}
        >
          <p className="text-xs text-slate-400">+30 días sin exhibir</p>
          <p className="text-2xl font-bold text-rose-400 tabular-nums mt-0.5">
            {summary.over30Days.toLocaleString('es-VE')}
          </p>
        </button>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5 col-span-2 sm:col-span-1">
          <p className="text-xs text-slate-400">Uds. sin exhibir</p>
          <p className="text-2xl font-bold text-slate-200 tabular-nums mt-0.5">
            {summary.totalStockUnits.toLocaleString('es-VE')}
          </p>
        </div>
      </div>

      {/* Panel de filtros */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-3.5 mb-4 space-y-3">
        {/* Fila 1: Buscador + Orden + Ventana ventas */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
          <div className="md:col-span-5 relative">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Buscar por nombre, código, barras o ref…"
              className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-9 pr-8 py-2 text-sm text-slate-200 focus:outline-none focus:border-green-500/50"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="md:col-span-4 relative">
            <ArrowUpDown size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
            <select
              value={sort}
              onChange={(e) => {
                setPage(1);
                setSort(e.target.value as SortMode);
              }}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-8 pr-3 py-2 text-sm text-slate-200"
              title="Ordenar resultados"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={salesWindow}
              onChange={(e) => {
                setPage(1);
                setSalesWindow(e.target.value as SalesWindow);
              }}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200"
              title="Período para contar unidades vendidas"
            >
              {SALES_WINDOW_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  Ventas: {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Fila 2: Categoría + Antigüedad mínima + Solo 0 ventas + Sin compras */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryId}
            onChange={(e) => {
              setPage(1);
              setCategoryId(e.target.value);
            }}
            className="bg-slate-800 border border-slate-700 rounded-lg px-3 py-1.5 text-xs sm:text-sm text-slate-200 min-w-[170px]"
          >
            <option value="">Todas las categorías</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.count})
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-lg bg-slate-800 p-0.5 border border-slate-700">
            {MIN_DAYS_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  setPage(1);
                  setMinDays(opt.value);
                }}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
                  minDays === opt.value
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setPage(1);
              setZeroSalesOnly((v) => !v);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              zeroSalesOnly
                ? 'bg-red-500/20 text-red-300 border-red-500/40'
                : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200'
            }`}
          >
            Solo 0 ventas
          </button>

          <label className="inline-flex items-center gap-1.5 text-xs text-slate-400 cursor-pointer select-none ml-auto">
            <input
              type="checkbox"
              checked={includeWithoutPurchase}
              onChange={(e) => {
                setPage(1);
                setIncludeWithoutPurchase(e.target.checked);
              }}
              className="rounded border-slate-600 bg-slate-800 text-green-500 focus:ring-0"
            />
            Incluir sin compras registradas
          </label>
        </div>

        {/* Fila 3: Zonas de despacho (exclusión sin migraciones) */}
        {printAreas.length > 0 && (
          <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-500 mr-1">Zonas de despacho:</span>
            {printAreas.map((area) => {
              const isExcluded = excludedSet.has(area.id);
              return (
                <button
                  key={area.id}
                  type="button"
                  onClick={() => togglePrintArea(area.id)}
                  title={
                    isExcluded
                      ? `Zona "${area.name}" excluida del reporte (clic para incluir)`
                      : `Zona "${area.name}" incluida (clic para excluir)`
                  }
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs border transition-colors ${
                    isExcluded
                      ? 'bg-slate-900 text-slate-500 border-slate-800 line-through hover:border-slate-700 hover:text-slate-300'
                      : 'bg-slate-800 text-slate-200 border-slate-700 hover:border-slate-600'
                  }`}
                >
                  {isExcluded ? (
                    <EyeOff size={12} className="text-slate-600 shrink-0" />
                  ) : (
                    <Eye size={12} className="text-green-400 shrink-0" />
                  )}
                  <span>{area.name}</span>
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full tabular-nums ${
                      isExcluded ? 'bg-slate-800 text-slate-500' : 'bg-slate-700 text-slate-300'
                    }`}
                  >
                    {area.pendingCount}
                  </span>
                </button>
              );
            })}
            {hasCustomExcludedAreas && (
              <button
                type="button"
                onClick={resetPrintAreasToDefault}
                className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-200 ml-1 px-2 py-1 rounded-md hover:bg-slate-800"
              >
                <RotateCcw size={12} /> Restablecer
              </button>
            )}
          </div>
        )}
      </div>

      {/* Toast / Error */}
      {toast && (
        <div
          className={`mb-3 px-4 py-2 rounded-lg text-sm border flex items-center justify-between gap-3 ${
            toast.type === 'success'
              ? 'bg-green-500/15 text-green-400 border-green-500/25'
              : 'bg-red-500/15 text-red-400 border-red-500/25'
          }`}
        >
          <span>{toast.text}</span>
          {toast.undo && (
            <button
              type="button"
              onClick={() => markNotExhibitable(toast.undo!.productId, toast.undo!.prevNotExhibitable, true)}
              className="shrink-0 px-2.5 py-1 rounded-md bg-slate-900/70 hover:bg-slate-900 text-slate-200 text-xs font-medium inline-flex items-center gap-1"
            >
              <RotateCcw size={12} /> Deshacer
            </button>
          )}
        </div>
      )}
      {error && (
        <div className="mb-3 px-4 py-2 rounded-lg text-sm bg-red-500/15 text-red-400 border border-red-500/25">
          {error}
        </div>
      )}

      {/* Listado */}
      {loading ? (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-12 text-center text-slate-500">
          <Loader2 className="animate-spin mx-auto mb-2" />
          <p className="text-xs">Analizando compras y ventas…</p>
        </div>
      ) : rows.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-12 text-center text-slate-400">
          <p className="font-medium text-slate-300">No hay artículos pendientes con estos filtros</p>
          <p className="text-xs text-slate-500 mt-1">
            Prueba quitando el filtro de antigüedad o revisando las zonas de despacho excluidas.
          </p>
        </div>
      ) : (
        <>
          {/* Desktop: Tabla */}
          <div className="hidden md:block bg-slate-900 border border-slate-800 rounded-xl overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs uppercase tracking-wider text-slate-400 border-b border-slate-800">
                  <th className="px-4 py-3">Código</th>
                  <th className="px-4 py-3">Artículo</th>
                  <th className="px-4 py-3">Ubicación</th>
                  <th className="px-4 py-3">Últ. compra</th>
                  <th className="px-3 py-3 text-right">Ventas ({salesWindowShort})</th>
                  <th className="px-3 py-3 text-right">Stock</th>
                  <th className="px-3 py-3 text-right">Precio $</th>
                  <th className="px-4 py-3 text-center">Acción</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b border-slate-800/60 hover:bg-slate-800/30 transition-colors"
                  >
                    <td className="px-4 py-2.5 align-top whitespace-nowrap">
                      <div className="font-mono text-xs text-slate-300">{item.code}</div>
                      {item.supplierRef && item.supplierRef !== item.code && (
                        <div className="font-mono text-[10px] text-slate-500 mt-0.5">
                          {item.supplierRef}
                        </div>
                      )}
                    </td>

                    <td className="px-4 py-2.5 align-top max-w-[340px]">
                      <div className="text-slate-200 font-medium leading-snug">{item.name}</div>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        {item.everExhibited ? (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/20">
                            Estuvo antes
                          </span>
                        ) : (
                          <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20">
                            Nunca exhibido
                          </span>
                        )}
                        {item.categoryName && (
                          <span className="text-[11px] text-slate-500">{item.categoryName}</span>
                        )}
                        {item.printAreaName && (
                          <span className="text-[10px] text-slate-500">· {item.printAreaName}</span>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-2.5 align-top whitespace-nowrap">
                      {item.warehouseLocation ? (
                        <span className="inline-flex items-center gap-1 text-xs text-slate-300 bg-slate-800/80 border border-slate-700/70 px-2 py-0.5 rounded-md">
                          <MapPin size={11} className="text-slate-400 shrink-0" />
                          {item.warehouseLocation}
                        </span>
                      ) : (
                        <span className="text-slate-600 text-xs">—</span>
                      )}
                    </td>

                    <td className="px-4 py-2.5 align-top whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <UrgencyPill days={item.daysSincePurchase} urgency={item.urgency} />
                        <div>
                          <div className="text-xs text-slate-300">{fmtYmd(item.lastPurchaseYmd)}</div>
                          {item.lastPurchaseRef && (
                            <div className="text-[10px] font-mono text-slate-500">
                              {item.lastPurchaseRef}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="px-3 py-2.5 align-top text-right whitespace-nowrap tabular-nums">
                      {item.unitsSold <= 0 ? (
                        <span className="inline-block px-2 py-0.5 rounded-full text-xs font-semibold bg-red-500/15 text-red-400 border border-red-500/25">
                          0
                        </span>
                      ) : (
                        <span className="text-slate-300 text-sm font-medium">{item.unitsSold}</span>
                      )}
                    </td>

                    <td className="px-3 py-2.5 align-top text-right whitespace-nowrap tabular-nums text-slate-200 font-medium">
                      {item.totalStock}
                    </td>

                    <td className="px-3 py-2.5 align-top text-right whitespace-nowrap tabular-nums text-slate-300">
                      ${item.priceDetal.toFixed(2)}
                    </td>

                    <td className="px-4 py-2.5 align-top text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          setPlaceTarget({
                            id: item.id,
                            code: item.code,
                            name: item.name,
                            totalStock: item.totalStock,
                            isExhibited: false,
                            exhibitedQuantity: 0,
                          })
                        }
                        className="px-2.5 py-1.5 rounded-lg text-green-400 bg-green-500/10 hover:bg-green-500/20 border border-green-500/20 text-xs font-medium inline-flex items-center gap-1"
                      >
                        <Plus size={13} /> Exhibir
                      </button>
                      <button
                        type="button"
                        disabled={markingId === item.id}
                        onClick={() => markNotExhibitable(item.id, true)}
                        title="Marcar como no exhibible (1 clic)"
                        className="ml-1.5 px-2.5 py-1.5 rounded-lg text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 text-xs font-medium inline-flex items-center gap-1 disabled:opacity-50"
                      >
                        <Ban size={12} /> No exhibible
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setHistoryTarget({ id: item.id, name: item.name, code: item.code })
                        }
                        title="Historial de exhibición"
                        className="ml-1.5 p-1.5 rounded-lg text-slate-400 hover:bg-slate-800 hover:text-slate-200"
                      >
                        <History size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile: Tarjetas */}
          <div className="md:hidden space-y-2.5">
            {rows.map((item) => (
              <div
                key={item.id}
                className="bg-slate-900 border border-slate-800 rounded-xl p-3.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-slate-200 font-medium leading-snug">{item.name}</p>
                    <p className="text-xs text-slate-500 font-mono mt-0.5">
                      {item.code}
                      {item.categoryName ? ` · ${item.categoryName}` : ''}
                    </p>
                  </div>
                  <UrgencyPill days={item.daysSincePurchase} urgency={item.urgency} />
                </div>

                <div className="flex flex-wrap items-center gap-1.5 mt-2">
                  {item.everExhibited ? (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/20">
                      Estuvo antes
                    </span>
                  ) : (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/10 text-amber-300 border border-amber-500/20">
                      Nunca exhibido
                    </span>
                  )}
                  {item.warehouseLocation && (
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-300 bg-slate-800 px-2 py-0.5 rounded-md">
                      <MapPin size={10} /> {item.warehouseLocation}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-4 gap-2 mt-2.5 pt-2.5 border-t border-slate-800/70 text-xs">
                  <div>
                    <span className="block text-[10px] text-slate-500">Compra</span>
                    <span className="text-slate-300">{fmtYmd(item.lastPurchaseYmd)}</span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-500">Ventas</span>
                    <span className={item.unitsSold <= 0 ? 'text-red-400 font-semibold' : 'text-slate-300'}>
                      {item.unitsSold}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[10px] text-slate-500">Stock</span>
                    <span className="text-slate-200 font-medium">{item.totalStock}</span>
                  </div>
                  <div className="text-right">
                    <span className="block text-[10px] text-slate-500">Precio</span>
                    <span className="text-slate-200">${item.priceDetal.toFixed(2)}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2 mt-3">
                  <button
                    type="button"
                    onClick={() =>
                      setPlaceTarget({
                        id: item.id,
                        code: item.code,
                        name: item.name,
                        totalStock: item.totalStock,
                        isExhibited: false,
                        exhibitedQuantity: 0,
                      })
                    }
                    className="flex-1 px-3 py-2 rounded-lg text-green-400 bg-green-500/10 hover:bg-green-500/20 border border-green-500/20 text-sm font-medium inline-flex items-center justify-center gap-1"
                  >
                    <Plus size={16} /> Exhibir
                  </button>
                  <button
                    type="button"
                    disabled={markingId === item.id}
                    onClick={() => markNotExhibitable(item.id, true)}
                    className="flex-1 px-3 py-2 rounded-lg text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 text-sm font-medium inline-flex items-center justify-center gap-1 disabled:opacity-50"
                  >
                    <Ban size={15} /> No exhibible
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setHistoryTarget({ id: item.id, name: item.name, code: item.code })
                    }
                    title="Historial"
                    className="px-3 py-2 rounded-lg text-slate-400 bg-slate-800 hover:bg-slate-700"
                  >
                    <History size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Paginación */}
      {!loading && totalPages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <span className="text-sm text-slate-400">
            Página {page} de {totalPages} ({total.toLocaleString('es-VE')} artículos)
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
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 disabled:opacity-30"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Modales reutilizables */}
      <PlaceExhibitionModal
        target={placeTarget}
        onClose={() => setPlaceTarget(null)}
        onSuccess={async (qty) => {
          await fetchPending(true);
          setToast({ type: 'success', text: `${qty} u. puesta(s) en exhibición — retirado de pendientes` });
        }}
        onError={(msg) => setToast({ type: 'error', text: msg })}
      />

      <ExhibitionHistoryModal
        target={historyTarget}
        onClose={() => setHistoryTarget(null)}
      />
    </div>
  );
}

function UrgencyPill({ days, urgency }: { days: number | null; urgency: Urgency }) {
  if (days === null || urgency === 'none') {
    return (
      <span className="shrink-0 text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">
        S/C
      </span>
    );
  }
  const styles =
    urgency === 'critical'
      ? 'bg-rose-500/15 text-rose-400 border-rose-500/30'
      : urgency === 'warning'
        ? 'bg-amber-500/15 text-amber-400 border-amber-500/30'
        : 'bg-slate-800 text-slate-300 border-slate-700';

  return (
    <span className={`shrink-0 text-xs font-semibold px-2 py-0.5 rounded-full border tabular-nums ${styles}`}>
      {days}d
    </span>
  );
}
