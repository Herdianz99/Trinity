'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Layers,
  Loader2,
  Pause,
  Pencil,
  Play,
  Plus,
  Receipt,
  Search,
  Sparkles,
  Trash2,
  TrendingDown,
  Wallet,
} from 'lucide-react';
import {
  ComboBenefitType,
  ComboComputedStatus,
  ComboMarginStatus,
  formatDateOnlyShort,
  formatQty,
  formatUsd,
} from './combo-form';

type StatusTab = 'ALL' | ComboComputedStatus;

interface ComboSampleProduct {
  id: string;
  code: string;
  name: string;
  priceDetal: number;
  isActive: boolean;
}

interface ComboListItem {
  id: string;
  name: string;
  promoText: string | null;
  isActive: boolean;
  triggerProductIds: string[];
  triggerCategoryId: string | null;
  triggerCategory: { id: string; name: string } | null;
  triggerBrandId: string | null;
  triggerBrand: { id: string; name: string } | null;
  triggerMinQty: number;
  rewardProductIds: string[];
  rewardCategoryId: string | null;
  rewardCategory: { id: string; name: string } | null;
  rewardBrandId: string | null;
  rewardBrand: { id: string; name: string } | null;
  rewardQty: number;
  benefitType: ComboBenefitType;
  benefitValue: number;
  startsAt: string | null;
  endsAt: string | null;
  priority: number;
  maxApplicationsPerInvoice: number | null;
  maxTotalUses: number | null;
  usedCount: number;
  cashOnly: boolean;
  excludeGroupCompanies: boolean;
  computedStatus: ComboComputedStatus;
  triggerSampleProducts: ComboSampleProduct[];
  rewardSampleProducts: ComboSampleProduct[];
  invoicesCount: number;
  totalSavingsUsd: number;
  totalRewardRevenueUsd: number;
  marginStatus: ComboMarginStatus | null;
  fiscalMarginPct: number | null;
  nonFiscalMarginPct: number | null;
}

interface CombosSummary {
  total: number;
  active: number;
  scheduled: number;
  expired: number;
  paused: number;
  totalUsedCount: number;
  totalSavingsUsd: number;
  totalRewardRevenueUsd: number;
  marginAlertsCount: number;
}

const EMPTY_SUMMARY: CombosSummary = {
  total: 0,
  active: 0,
  scheduled: 0,
  expired: 0,
  paused: 0,
  totalUsedCount: 0,
  totalSavingsUsd: 0,
  totalRewardRevenueUsd: 0,
  marginAlertsCount: 0,
};

const STATUS_META: Record<
  ComboComputedStatus,
  { label: string; pillClass: string; dotClass: string }
> = {
  ACTIVE: {
    label: 'Activo',
    pillClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35',
    dotClass: 'bg-emerald-400',
  },
  SCHEDULED: {
    label: 'Programado',
    pillClass: 'bg-sky-500/15 text-sky-300 border-sky-500/35',
    dotClass: 'bg-sky-400',
  },
  EXPIRED: {
    label: 'Vencido',
    pillClass: 'bg-slate-700/50 text-slate-300 border-slate-600/60',
    dotClass: 'bg-slate-400',
  },
  PAUSED: {
    label: 'Pausado',
    pillClass: 'bg-amber-500/15 text-amber-300 border-amber-500/35',
    dotClass: 'bg-amber-400',
  },
};

function summarizeScope(
  sampleProducts: ComboSampleProduct[],
  productIds: string[],
  category: { id: string; name: string } | null,
  brand: { id: string; name: string } | null,
): string {
  if (sampleProducts.length > 0) {
    const first = sampleProducts[0].name;
    const extra = Math.max(sampleProducts.length, productIds.length) - 1;
    return extra > 0 ? `${first} (+${extra})` : first;
  }
  if (productIds.length > 0) {
    return `${productIds.length} producto${productIds.length === 1 ? '' : 's'}`;
  }
  const parts: string[] = [];
  if (category?.name) parts.push(category.name);
  if (brand?.name) parts.push(brand.name);
  return parts.length > 0 ? parts.join(' · ') : 'Sin criterio';
}

function formatValidity(startsAt: string | null, endsAt: string | null): string {
  const start = formatDateOnlyShort(startsAt);
  const end = formatDateOnlyShort(endsAt);
  if (start && end) return `${start} → ${end}`;
  if (start) return `Desde ${start}`;
  if (end) return `Hasta ${end}`;
  return 'Siempre vigente';
}

export default function CombosPage() {
  const router = useRouter();
  const [combos, setCombos] = useState<ComboListItem[]>([]);
  const [summary, setSummary] = useState<CombosSummary>(EMPTY_SUMMARY);
  const [loading, setLoading] = useState(true);
  const [statusTab, setStatusTab] = useState<StatusTab>('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [onlyMarginAlerts, setOnlyMarginAlerts] = useState(false);

  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  useEffect(() => {
    document.title = 'Combos | Trinity ERP';
  }, []);

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 4500);
    return () => clearTimeout(t);
  }, [message]);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
    }, 280);
    return () => clearTimeout(t);
  }, [searchInput]);

  const fetchCombos = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusTab !== 'ALL') params.set('status', statusTab);
      if (search) params.set('search', search);
      const qs = params.toString();
      const res = await fetch(`/api/proxy/combos${qs ? `?${qs}` : ''}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Error al cargar los combos');
      }
      const json = await res.json();
      setCombos(Array.isArray(json?.data) ? json.data : []);
      setSummary(json?.summary ?? EMPTY_SUMMARY);
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'Error al cargar combos' });
    } finally {
      setLoading(false);
    }
  }, [statusTab, search]);

  useEffect(() => {
    fetchCombos();
  }, [fetchCombos]);

  async function handleToggle(combo: ComboListItem) {
    setTogglingId(combo.id);
    try {
      const res = await fetch(`/api/proxy/combos/${encodeURIComponent(combo.id)}/toggle`, {
        method: 'PATCH',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'No se pudo cambiar el estado del combo');
      }
      setMessage({
        type: 'success',
        text: combo.isActive
          ? `Combo "${combo.name}" pausado`
          : `Combo "${combo.name}" activado`,
      });
      fetchCombos();
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'Error al cambiar estado' });
    } finally {
      setTogglingId(null);
    }
  }

  async function handleDelete(combo: ComboListItem) {
    const ok = window.confirm(
      `¿Eliminar definitivamente el combo "${combo.name}"?\nEsta acción no se puede deshacer.`,
    );
    if (!ok) return;

    setDeletingId(combo.id);
    try {
      const res = await fetch(`/api/proxy/combos/${encodeURIComponent(combo.id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'No se pudo eliminar el combo');
      }
      setMessage({ type: 'success', text: `Combo "${combo.name}" eliminado` });
      fetchCombos();
    } catch (err: any) {
      setMessage({ type: 'error', text: err?.message || 'Error al eliminar el combo' });
    } finally {
      setDeletingId(null);
    }
  }

  const visibleCombos = onlyMarginAlerts
    ? combos.filter((c) => c.marginStatus === 'LOSS' || c.marginStatus === 'LOW')
    : combos;

  const tabs: Array<{ key: StatusTab; label: string; count: number }> = [
    { key: 'ALL', label: 'Todos', count: summary.total },
    { key: 'ACTIVE', label: 'Activos', count: summary.active },
    { key: 'SCHEDULED', label: 'Programados', count: summary.scheduled },
    { key: 'EXPIRED', label: 'Vencidos', count: summary.expired },
    { key: 'PAUSED', label: 'Pausados', count: summary.paused },
  ];

  return (
    <div className="p-4 md:p-6 space-y-5">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30">
            <Layers className="text-emerald-400" size={22} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-100 tracking-tight">
              Combos y promociones emparejadas
            </h1>
            <p className="text-sm text-slate-400">
              Reglas detonante → beneficio en vivo para el POS con control de rentabilidad
            </p>
          </div>
        </div>

        <Link
          href="/sales/combos/new"
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-semibold transition-colors shadow-lg shadow-emerald-500/15 shrink-0"
        >
          <Plus size={16} />
          Nuevo combo
        </Link>
      </div>

      {message ? (
        <div
          className={`px-4 py-3 rounded-xl border text-sm font-medium ${
            message.type === 'error'
              ? 'bg-red-500/10 border-red-500/30 text-red-300'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
          }`}
        >
          {message.text}
        </div>
      ) : null}

      {/* 4 Tarjetas KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="rounded-2xl bg-slate-900/75 border border-slate-800 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Combos activos
            </span>
            <Sparkles size={16} className="text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-100 tabular-nums">
              {summary.active}
            </span>
            <span className="text-sm text-slate-400 tabular-nums">/ {summary.total}</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {summary.scheduled} programados · {summary.paused} pausados
          </p>
        </div>

        <div className="rounded-2xl bg-slate-900/75 border border-slate-800 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Aplicaciones vendidas
            </span>
            <Receipt size={16} className="text-sky-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-100 tabular-nums">
              {summary.totalUsedCount}
            </span>
            <span className="text-xs text-slate-400">usos acumulados</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Contabilizados en facturas cobradas
          </p>
        </div>

        <div className="rounded-2xl bg-slate-900/75 border border-slate-800 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Ahorro otorgado
            </span>
            <Wallet size={16} className="text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-emerald-300 tabular-nums">
              {formatUsd(summary.totalSavingsUsd)}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400 tabular-nums">
            Ingreso en promos:{' '}
            <span className="text-slate-200 font-medium">
              {formatUsd(summary.totalRewardRevenueUsd)}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (summary.marginAlertsCount > 0) {
              setStatusTab('ACTIVE');
              setOnlyMarginAlerts((prev) => !prev);
            } else {
              setOnlyMarginAlerts(false);
            }
          }}
          className={`text-left rounded-2xl border p-4 transition-all ${
            summary.marginAlertsCount > 0
              ? onlyMarginAlerts
                ? 'bg-red-500/15 border-red-400/70 ring-1 ring-red-400/40'
                : 'bg-amber-500/10 border-amber-500/45 hover:border-red-400/70'
              : 'bg-slate-900/75 border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Alertas de margen
            </span>
            {summary.marginAlertsCount > 0 ? (
              <span className="flex items-center gap-1.5 text-xs font-semibold text-amber-300">
                <span className="h-2 w-2 rounded-full bg-red-400 animate-pulse" />
                {onlyMarginAlerts ? 'Filtro activo' : 'Revisar'}
              </span>
            ) : (
              <CheckCircle2 size={16} className="text-emerald-400" />
            )}
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span
              className={`text-3xl font-bold tabular-nums ${
                summary.marginAlertsCount > 0 ? 'text-amber-300' : 'text-slate-100'
              }`}
            >
              {summary.marginAlertsCount}
            </span>
            <span className="text-xs text-slate-400">
              {summary.marginAlertsCount === 1 ? 'combo activo' : 'combos activos'}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            {summary.marginAlertsCount > 0
              ? 'Margen fiscal < 10% o a pérdida'
              : 'Todos los combos activos saludables'}
          </p>
        </button>
      </div>

      {/* Tabs de estado + Buscador */}
      <div className="rounded-2xl bg-slate-900/75 border border-slate-800 p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {tabs.map((tab) => {
            const active = statusTab === tab.key && !onlyMarginAlerts;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setStatusTab(tab.key);
                  setOnlyMarginAlerts(false);
                }}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all border ${
                  active
                    ? 'bg-emerald-500/15 border-emerald-500/45 text-emerald-200'
                    : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] tabular-nums ${
                    active
                      ? 'bg-emerald-500/25 text-emerald-200'
                      : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}

          {onlyMarginAlerts ? (
            <button
              type="button"
              onClick={() => setOnlyMarginAlerts(false)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-red-500/15 border border-red-500/40 text-red-200 hover:bg-red-500/25 transition-colors"
            >
              <AlertTriangle size={12} />
              Solo alertas de margen ×
            </button>
          ) : null}
        </div>

        <div className="relative w-full lg:w-72 shrink-0">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
          />
          <input
            type="text"
            placeholder="Buscar combo por nombre o texto..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-950/75 border border-slate-700 text-slate-100 text-xs placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
          />
        </div>
      </div>

      {/* Tabla principal */}
      <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/65">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-800/70 border-b border-slate-800 text-xs text-slate-400 uppercase tracking-wider">
              <th className="text-left px-4 py-3 font-semibold">Combo</th>
              <th className="text-left px-4 py-3 font-semibold">Regla</th>
              <th className="text-left px-4 py-3 font-semibold">Vigencia</th>
              <th className="text-left px-4 py-3 font-semibold">Usos</th>
              <th className="text-right px-4 py-3 font-semibold">Ahorro / Facturas</th>
              <th className="text-left px-4 py-3 font-semibold">Rentabilidad</th>
              <th className="text-left px-4 py-3 font-semibold">Estado</th>
              <th className="text-right px-4 py-3 font-semibold">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {loading ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-slate-400">
                  <Loader2 className="animate-spin inline mr-2 text-emerald-400" size={18} />
                  Cargando combos...
                </td>
              </tr>
            ) : visibleCombos.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-14 text-center space-y-2">
                  <Layers className="mx-auto text-slate-600" size={30} />
                  <p className="text-sm text-slate-400">
                    {search || statusTab !== 'ALL' || onlyMarginAlerts
                      ? 'No hay combos que coincidan con los filtros actuales.'
                      : 'Aún no hay combos configurados.'}
                  </p>
                  {!search && statusTab === 'ALL' && !onlyMarginAlerts ? (
                    <div className="pt-1">
                      <Link
                        href="/sales/combos/new"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/25 text-xs font-semibold transition-colors"
                      >
                        <Plus size={14} />
                        Crear primer combo
                      </Link>
                    </div>
                  ) : null}
                </td>
              </tr>
            ) : (
              visibleCombos.map((c) => {
                const triggerLabel = summarizeScope(
                  c.triggerSampleProducts,
                  c.triggerProductIds,
                  c.triggerCategory,
                  c.triggerBrand,
                );
                const rewardLabel = summarizeScope(
                  c.rewardSampleProducts,
                  c.rewardProductIds,
                  c.rewardCategory,
                  c.rewardBrand,
                );
                const benefitPill =
                  c.benefitType === 'FIXED_PRICE'
                    ? `${formatUsd(c.benefitValue)} c/u`
                    : `-${formatQty(c.benefitValue)}%`;

                const statusInfo = STATUS_META[c.computedStatus];
                const canDelete = c.invoicesCount === 0 && c.usedCount === 0;
                const usagePct =
                  c.maxTotalUses && c.maxTotalUses > 0
                    ? Math.min(100, Math.round((c.usedCount / c.maxTotalUses) * 100))
                    : null;

                return (
                  <tr
                    key={c.id}
                    onClick={() => router.push(`/sales/combos/${c.id}`)}
                    className={`cursor-pointer hover:bg-slate-800/40 transition-colors ${
                      c.computedStatus === 'PAUSED' || c.computedStatus === 'EXPIRED'
                        ? 'opacity-75'
                        : ''
                    }`}
                  >
                    {/* Combo */}
                    <td className="px-4 py-3.5 max-w-[240px]">
                      <Link
                        href={`/sales/combos/${c.id}`}
                        onClick={(e) => e.stopPropagation()}
                        className="font-semibold text-slate-100 hover:text-emerald-300 transition-colors block truncate"
                        title={c.name}
                      >
                        {c.name}
                      </Link>
                      {c.promoText ? (
                        <p
                          className="text-xs text-slate-400 truncate mt-0.5"
                          title={c.promoText}
                        >
                          {c.promoText}
                        </p>
                      ) : null}
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        {c.cashOnly ? (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-amber-500/15 border border-amber-500/35 text-amber-300 text-[10px] font-semibold">
                            Solo contado
                          </span>
                        ) : null}
                        {c.priority !== 0 ? (
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-slate-400 text-[10px] font-medium tabular-nums">
                            Prioridad {c.priority}
                          </span>
                        ) : null}
                      </div>
                    </td>

                    {/* Regla */}
                    <td className="px-4 py-3.5 min-w-[260px] max-w-[340px]">
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-sky-500/10 border border-sky-500/25 text-sky-200 max-w-[160px]"
                          title={`${formatQty(c.triggerMinQty)} × ${triggerLabel}`}
                        >
                          <span className="font-bold tabular-nums shrink-0">
                            {formatQty(c.triggerMinQty)}×
                          </span>
                          <span className="truncate">{triggerLabel}</span>
                        </span>

                        <ArrowRight size={12} className="text-slate-500 shrink-0" />

                        <span
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-slate-800/90 border border-slate-700 text-slate-200 max-w-[160px]"
                          title={`${formatQty(c.rewardQty)} × ${rewardLabel}`}
                        >
                          <span className="font-bold tabular-nums shrink-0">
                            {formatQty(c.rewardQty)}×
                          </span>
                          <span className="truncate">{rewardLabel}</span>
                        </span>

                        <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-bold tabular-nums shrink-0">
                          {benefitPill}
                        </span>
                      </div>
                    </td>

                    {/* Vigencia */}
                    <td className="px-4 py-3.5 whitespace-nowrap text-xs text-slate-300">
                      <div className="flex items-center gap-1.5">
                        <Calendar size={12} className="text-slate-500 shrink-0" />
                        <span>{formatValidity(c.startsAt, c.endsAt)}</span>
                      </div>
                    </td>

                    {/* Usos */}
                    <td className="px-4 py-3.5 whitespace-nowrap text-xs">
                      <div className="font-semibold text-slate-100 tabular-nums">
                        {c.usedCount}
                        {c.maxTotalUses !== null ? (
                          <span className="text-slate-400 font-normal">
                            {' '}
                            / {c.maxTotalUses}
                          </span>
                        ) : null}
                      </div>
                      {usagePct !== null ? (
                        <div className="mt-1.5 w-20 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              usagePct >= 95
                                ? 'bg-red-400'
                                : usagePct >= 75
                                  ? 'bg-amber-400'
                                  : 'bg-emerald-400'
                            }`}
                            style={{ width: `${usagePct}%` }}
                          />
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-500">Sin tope</span>
                      )}
                    </td>

                    {/* Ahorro / Facturas */}
                    <td className="px-4 py-3.5 whitespace-nowrap text-right text-xs tabular-nums">
                      <div className="font-semibold text-emerald-300">
                        {formatUsd(c.totalSavingsUsd)}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {c.invoicesCount} {c.invoicesCount === 1 ? 'factura' : 'facturas'}
                      </div>
                    </td>

                    {/* Rentabilidad */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      {c.marginStatus && c.fiscalMarginPct !== null ? (
                        <span
                          title={
                            c.nonFiscalMarginPct !== null
                              ? `Fiscal: ${c.fiscalMarginPct.toFixed(1)}% · No fiscal: ${c.nonFiscalMarginPct.toFixed(1)}%`
                              : `Fiscal: ${c.fiscalMarginPct.toFixed(1)}%`
                          }
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border tabular-nums ${
                            c.marginStatus === 'OK'
                              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                              : c.marginStatus === 'LOW'
                                ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                                : 'bg-red-500/15 text-red-300 border-red-500/40'
                          }`}
                        >
                          {c.marginStatus === 'LOSS' ? (
                            <TrendingDown size={12} className="text-red-400" />
                          ) : (
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                c.marginStatus === 'OK' ? 'bg-emerald-400' : 'bg-amber-400'
                              }`}
                            />
                          )}
                          <span>{c.fiscalMarginPct.toFixed(1)}%</span>
                        </span>
                      ) : (
                        <span
                          className="text-xs text-slate-500"
                          title="Sin productos activos calificables para evaluar margen"
                        >
                          —
                        </span>
                      )}
                    </td>

                    {/* Estado + Toggle */}
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusInfo.pillClass}`}
                        >
                          <span className={`h-1.5 w-1.5 rounded-full ${statusInfo.dotClass}`} />
                          {statusInfo.label}
                        </span>
                        <button
                          type="button"
                          disabled={togglingId === c.id}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggle(c);
                          }}
                          title={c.isActive ? 'Pausar combo' : 'Activar combo'}
                          className={`p-1.5 rounded-lg border transition-colors disabled:opacity-50 ${
                            c.isActive
                              ? 'border-slate-700 text-slate-300 hover:text-amber-300 hover:border-amber-500/40 hover:bg-amber-500/10'
                              : 'border-slate-700 text-slate-400 hover:text-emerald-300 hover:border-emerald-500/40 hover:bg-emerald-500/10'
                          }`}
                        >
                          {togglingId === c.id ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : c.isActive ? (
                            <Pause size={13} />
                          ) : (
                            <Play size={13} />
                          )}
                        </button>
                      </div>
                    </td>

                    {/* Acciones */}
                    <td
                      className="px-4 py-3.5 whitespace-nowrap text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center justify-end gap-1">
                        <Link
                          href={`/sales/combos/${c.id}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-300 hover:bg-slate-800 transition-colors"
                          title="Editar combo"
                        >
                          <Pencil size={15} />
                        </Link>

                        <button
                          type="button"
                          disabled={!canDelete || deletingId === c.id}
                          onClick={() => handleDelete(c)}
                          title={
                            canDelete
                              ? 'Eliminar combo'
                              : 'No se puede eliminar porque ya fue facturado. Puedes pausarlo para conservar el historial.'
                          }
                          className={`p-1.5 rounded-lg transition-colors ${
                            canDelete
                              ? 'text-slate-400 hover:text-red-400 hover:bg-slate-800'
                              : 'text-slate-600 cursor-not-allowed opacity-50'
                          }`}
                        >
                          {deletingId === c.id ? (
                            <Loader2 size={15} className="animate-spin" />
                          ) : (
                            <Trash2 size={15} />
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
