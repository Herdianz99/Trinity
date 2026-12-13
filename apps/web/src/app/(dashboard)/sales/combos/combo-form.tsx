'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  Calendar,
  Check,
  CheckCircle2,
  DollarSign,
  Info,
  Layers,
  Loader2,
  Percent,
  Save,
  Search,
  ShieldAlert,
  Sparkles,
  Tag,
  TrendingDown,
  TrendingUp,
  AlertTriangle,
  X,
} from 'lucide-react';

export type ComboBenefitType = 'FIXED_PRICE' | 'DISCOUNT_PCT';
export type ComboComputedStatus = 'ACTIVE' | 'SCHEDULED' | 'EXPIRED' | 'PAUSED';
export type ComboMarginStatus = 'OK' | 'LOW' | 'LOSS';

export interface ComboProductOption {
  id: string;
  code: string;
  name: string;
  priceDetal: number;
  isActive?: boolean;
}

export interface MarginProductSample {
  id: string;
  code: string;
  name: string;
  priceDetal: number;
  costUsd: number;
  effectiveCostUsd: number;
  bregaPct: number;
  ivaType: string;
  promoPriceWithIva?: number;
}

export interface ComboMarginResult {
  regularTotalUsd: number;
  comboTotalUsd: number;
  customerSavingsUsd: number;
  totalEffectiveCostUsd: number;
  fiscalRevenueUsd: number;
  fiscalProfitUsd: number;
  fiscalMarginPct: number;
  nonFiscalProfitUsd: number;
  nonFiscalMarginPct: number;
  status: ComboMarginStatus;
}

export interface ComboMarginPreviewResponse {
  margin: ComboMarginResult | null;
  triggerSample: MarginProductSample | null;
  rewardSample: MarginProductSample | null;
  warning?: string;
}

export interface ComboDetail {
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
  createdById: string;
  createdBy: { id: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
  computedStatus: ComboComputedStatus;
  triggerProducts: ComboProductOption[];
  rewardProducts: ComboProductOption[];
  marginPreview: ComboMarginPreviewResponse;
  invoicesCount: number;
  totalSavingsUsd: number;
  totalRewardRevenueUsd: number;
}

interface RawCategory {
  id: string;
  name: string;
  parentId?: string | null;
  children?: Array<{ id: string; name: string }>;
}

interface FlatCategoryOption {
  id: string;
  label: string;
  isChild: boolean;
}

interface BrandOption {
  id: string;
  name: string;
}

type ScopeMode = 'PRODUCTS' | 'CATEGORY_BRAND';

export function extractDateOnlyYmd(isoOrYmd: string | null | undefined): string {
  if (!isoOrYmd) return '';
  const match = String(isoOrYmd).match(/^(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : '';
}

export function formatDateOnlyShort(isoOrYmd: string | null | undefined): string {
  const ymd = extractDateOnlyYmd(isoOrYmd);
  if (!ymd) return '';
  const [y, m, d] = ymd.split('-');
  return `${d}/${m}/${y}`;
}

export function formatUsd(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const sign = safe < 0 ? '-' : '';
  return `${sign}$${Math.abs(safe).toFixed(2)}`;
}

export function formatQty(qty: number): string {
  if (!Number.isFinite(qty)) return '0';
  return Number.isInteger(qty) ? String(qty) : qty.toFixed(2).replace(/\.?0+$/, '');
}

function flattenCategories(roots: RawCategory[]): FlatCategoryOption[] {
  const out: FlatCategoryOption[] = [];
  for (const root of roots) {
    out.push({ id: root.id, label: root.name, isChild: false });
    if (Array.isArray(root.children)) {
      for (const child of root.children) {
        out.push({ id: child.id, label: `↳ ${child.name}`, isChild: true });
      }
    }
  }
  return out;
}

interface ProductMultiPickerProps {
  label: string;
  placeholder: string;
  accent: 'sky' | 'emerald';
  selected: ComboProductOption[];
  onChange: (next: ComboProductOption[]) => void;
}

function ProductMultiPicker({
  label,
  placeholder,
  accent,
  selected,
  onChange,
}: ProductMultiPickerProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ComboProductOption[]>([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selectedIds = useMemo(() => new Set(selected.map((p) => p.id)), [selected]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(
          `/api/proxy/products?search=${encodeURIComponent(trimmed)}&limit=15`,
          { signal: controller.signal },
        );
        if (!res.ok) return;
        const json = await res.json();
        const rows: any[] = Array.isArray(json?.data)
          ? json.data
          : Array.isArray(json)
            ? json
            : [];
        const mapped: ComboProductOption[] = rows.map((r) => ({
          id: r.id,
          code: r.code || '',
          name: r.name || '',
          priceDetal: Number(r.priceDetal) || 0,
          isActive: r.isActive !== false,
        }));
        setResults(mapped);
        setOpen(true);
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          setResults([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setSearching(false);
        }
      }
    }, 280);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  function addProduct(product: ComboProductOption) {
    if (selectedIds.has(product.id)) return;
    onChange([...selected, product]);
    setQuery('');
    setResults([]);
    setOpen(false);
  }

  function removeProduct(id: string) {
    onChange(selected.filter((p) => p.id !== id));
  }

  const focusBorder =
    accent === 'emerald' ? 'focus:border-emerald-500' : 'focus:border-sky-500';
  const chipStyle =
    accent === 'emerald'
      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-100'
      : 'bg-sky-500/10 border-sky-500/30 text-sky-100';
  const codeStyle =
    accent === 'emerald'
      ? 'bg-emerald-950/80 text-emerald-300 border-emerald-500/30'
      : 'bg-sky-950/80 text-sky-300 border-sky-500/30';

  return (
    <div className="space-y-2.5" ref={containerRef}>
      <label className="block text-xs font-medium text-slate-300">{label}</label>

      <div className="relative">
        <Search
          size={15}
          className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
        />
        <input
          type="text"
          value={query}
          onFocus={() => {
            if (results.length > 0) setOpen(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setOpen(false);
          }}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={placeholder}
          className={`w-full pl-9 pr-9 py-2.5 rounded-xl bg-slate-950/75 border border-slate-700 text-slate-100 text-sm placeholder:text-slate-500 focus:outline-none ${focusBorder}`}
        />
        {searching ? (
          <Loader2
            size={15}
            className="animate-spin absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
        ) : query ? (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setResults([]);
              setOpen(false);
            }}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200 p-0.5"
            aria-label="Limpiar búsqueda"
          >
            <X size={14} />
          </button>
        ) : null}

        {open && query.trim().length >= 2 ? (
          <div className="absolute z-30 mt-1.5 w-full rounded-xl bg-slate-900 border border-slate-700 shadow-2xl shadow-black/60 max-h-64 overflow-y-auto divide-y divide-slate-800/80">
            {searching ? (
              <div className="px-3.5 py-4 text-xs text-slate-400 flex items-center gap-2">
                <Loader2 size={14} className="animate-spin" />
                Buscando artículos...
              </div>
            ) : results.length === 0 ? (
              <div className="px-3.5 py-4 text-xs text-slate-400">
                Sin coincidencias para &ldquo;{query.trim()}&rdquo;.
              </div>
            ) : (
              results.map((prod) => {
                const already = selectedIds.has(prod.id);
                return (
                  <button
                    key={prod.id}
                    type="button"
                    disabled={already}
                    onClick={() => addProduct(prod)}
                    className={`w-full text-left px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                      already
                        ? 'opacity-50 cursor-not-allowed bg-slate-900/60'
                        : 'hover:bg-slate-800/80'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-slate-300 shrink-0">
                          {prod.code}
                        </span>
                        <span className="text-xs font-medium text-slate-100 truncate">
                          {prod.name}
                        </span>
                        {prod.isActive === false ? (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-500/15 text-red-300 border border-red-500/30 shrink-0">
                            Inactivo
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs font-semibold text-emerald-300 tabular-nums">
                        {formatUsd(prod.priceDetal)}
                      </span>
                      {already ? (
                        <Check size={14} className="text-emerald-400" />
                      ) : null}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        ) : null}
      </div>

      {selected.length > 0 ? (
        <div className="flex flex-wrap gap-2 pt-0.5">
          {selected.map((prod) => (
            <div
              key={prod.id}
              className={`inline-flex items-center gap-2 max-w-full px-2.5 py-1.5 rounded-xl border text-xs ${chipStyle}`}
            >
              <span
                className={`font-mono text-[10px] px-1.5 py-0.5 rounded border shrink-0 ${codeStyle}`}
              >
                {prod.code}
              </span>
              <span className="truncate max-w-[200px] sm:max-w-[260px] font-medium" title={prod.name}>
                {prod.name}
              </span>
              <span className="text-[11px] text-slate-300 tabular-nums shrink-0">
                {formatUsd(prod.priceDetal)}
              </span>
              {prod.isActive === false ? (
                <span className="text-[10px] text-red-300 shrink-0">(inactivo)</span>
              ) : null}
              <button
                type="button"
                onClick={() => removeProduct(prod.id)}
                className="p-0.5 rounded-md hover:bg-slate-950/60 text-slate-400 hover:text-red-300 transition-colors shrink-0"
                title="Quitar artículo"
                aria-label={`Quitar ${prod.name}`}
              >
                <X size={13} />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-[11px] text-slate-500">
          Escribe al menos 2 caracteres (código, referencia o descripción) para agregar uno o más artículos.
        </p>
      )}
    </div>
  );
}

interface MarginSimulatorPanelProps {
  preview: ComboMarginPreviewResponse | null;
  loading: boolean;
  error: string;
  isConservativeGroup: boolean;
  triggerMinQty: number;
  rewardQty: number;
}

function MarginSimulatorPanel({
  preview,
  loading,
  error,
  isConservativeGroup,
  triggerMinQty,
  rewardQty,
}: MarginSimulatorPanelProps) {
  const margin = preview?.margin ?? null;
  const status = margin?.status ?? null;

  const containerTheme =
    status === 'LOSS'
      ? 'border-red-500/45 bg-gradient-to-b from-red-950/35 via-slate-900/90 to-slate-900/90'
      : status === 'LOW'
        ? 'border-amber-500/45 bg-gradient-to-b from-amber-950/30 via-slate-900/90 to-slate-900/90'
        : status === 'OK'
          ? 'border-emerald-500/40 bg-gradient-to-b from-emerald-950/25 via-slate-900/90 to-slate-900/90'
          : 'border-slate-800 bg-slate-900/80';

  const statusBadge =
    status === 'LOSS'
      ? {
          label: 'Venta a pérdida',
          cls: 'bg-red-500/15 text-red-300 border-red-500/40',
          dot: 'bg-red-400 animate-pulse',
        }
      : status === 'LOW'
        ? {
            label: 'Margen bajo (<10%)',
            cls: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
            dot: 'bg-amber-400',
          }
        : status === 'OK'
          ? {
              label: 'Rentabilidad saludable',
              cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
              dot: 'bg-emerald-400',
            }
          : null;

  return (
    <div className={`rounded-2xl border p-5 space-y-4 transition-colors ${containerTheme}`}>
      {/* Header del simulador */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-slate-950/80 border border-slate-700/80">
            <Calculator size={16} className="text-emerald-400" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-100 tracking-tight">
              Simulador de rentabilidad
            </h2>
            <p className="text-[11px] text-slate-400">
              Cálculo en vivo con brecha e IVA
            </p>
          </div>
        </div>
        {loading ? (
          <Loader2 size={16} className="animate-spin text-emerald-400 shrink-0 mt-1" />
        ) : null}
      </div>

      {/* Semáforo de estado */}
      {statusBadge ? (
        <div
          className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs font-semibold ${statusBadge.cls}`}
        >
          <span className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${statusBadge.dot}`} />
            {statusBadge.label}
          </span>
          <span className="tabular-nums font-bold">
            {margin ? `${margin.fiscalMarginPct.toFixed(1)}% fiscal` : ''}
          </span>
        </div>
      ) : null}

      {error ? (
        <div className="px-3 py-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-300">
          {error}
        </div>
      ) : null}

      {preview?.warning ? (
        <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 leading-relaxed">
          <AlertTriangle size={14} className="text-amber-400 shrink-0 mt-0.5" />
          <span>{preview.warning}</span>
        </div>
      ) : null}

      {!margin && !loading ? (
        <div className="rounded-xl bg-slate-950/60 border border-slate-800/90 p-4 text-center space-y-2">
          <Sparkles size={20} className="mx-auto text-slate-500" />
          <p className="text-xs text-slate-400 leading-relaxed">
            Configura el <span className="text-slate-200 font-medium">detonante</span>, el{' '}
            <span className="text-slate-200 font-medium">beneficio</span> y el valor promocional
            para simular el margen combinado.
          </p>
        </div>
      ) : null}

      {/* Par de referencia evaluado */}
      {preview?.triggerSample || preview?.rewardSample ? (
        <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Par evaluado
            </span>
            {isConservativeGroup ? (
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-slate-300">
                Caso más conservador
              </span>
            ) : null}
          </div>

          {preview.triggerSample ? (
            <div className="space-y-0.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-sky-300 font-semibold shrink-0">
                  {formatQty(triggerMinQty)} × Detonante
                </span>
                <span className="text-slate-200 font-semibold tabular-nums">
                  {formatUsd(preview.triggerSample.priceDetal)} c/u
                </span>
              </div>
              <div className="text-xs text-slate-300 truncate" title={preview.triggerSample.name}>
                <span className="font-mono text-[10px] text-slate-400 mr-1.5">
                  {preview.triggerSample.code}
                </span>
                {preview.triggerSample.name}
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums">
                Costo efectivo: {formatUsd(preview.triggerSample.effectiveCostUsd)}
                {preview.triggerSample.bregaPct > 0
                  ? ` (incl. ${preview.triggerSample.bregaPct}% brecha)`
                  : ''}
              </div>
            </div>
          ) : null}

          {preview.rewardSample ? (
            <div className="pt-2 border-t border-slate-800/80 space-y-0.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-emerald-300 font-semibold shrink-0">
                  {formatQty(rewardQty)} × Beneficio
                </span>
                <span className="flex items-center gap-1.5 tabular-nums">
                  <span className="text-slate-500 line-through">
                    {formatUsd(preview.rewardSample.priceDetal)}
                  </span>
                  <ArrowRight size={11} className="text-slate-500" />
                  <span className="text-emerald-300 font-bold">
                    {formatUsd(preview.rewardSample.promoPriceWithIva ?? preview.rewardSample.priceDetal)}
                  </span>
                </span>
              </div>
              <div className="text-xs text-slate-300 truncate" title={preview.rewardSample.name}>
                <span className="font-mono text-[10px] text-slate-400 mr-1.5">
                  {preview.rewardSample.code}
                </span>
                {preview.rewardSample.name}
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums">
                Costo efectivo: {formatUsd(preview.rewardSample.effectiveCostUsd)}
                {preview.rewardSample.bregaPct > 0
                  ? ` (incl. ${preview.rewardSample.bregaPct}% brecha)`
                  : ''}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Métricas de precio y costo */}
      {margin ? (
        <>
          <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-3.5 space-y-2 text-xs">
            <div className="flex items-center justify-between text-slate-400">
              <span>Precio normal conjunto</span>
              <span className="tabular-nums line-through text-slate-400">
                {formatUsd(margin.regularTotalUsd)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-200 font-medium">Precio total del combo</span>
              <span className="text-sm font-bold text-slate-100 tabular-nums">
                {formatUsd(margin.comboTotalUsd)}
              </span>
            </div>
            <div className="flex items-center justify-between text-emerald-300">
              <span>Ahorro para el cliente</span>
              <span className="font-semibold tabular-nums">
                -{formatUsd(margin.customerSavingsUsd)}
              </span>
            </div>
            <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-slate-400">
              <span>Costo efectivo (con brecha)</span>
              <span className="font-medium text-slate-200 tabular-nums">
                {formatUsd(margin.totalEffectiveCostUsd)}
              </span>
            </div>
            <div className="flex items-center justify-between text-slate-500 text-[11px]">
              <span>Ingreso neto sin IVA (fiscal)</span>
              <span className="tabular-nums">{formatUsd(margin.fiscalRevenueUsd)}</span>
            </div>
          </div>

          {/* Tarjetas Fiscal vs No Fiscal */}
          <div className="grid grid-cols-2 gap-2.5">
            <div
              className={`rounded-xl border p-3 space-y-1 ${
                margin.status === 'LOSS'
                  ? 'bg-red-500/10 border-red-500/40'
                  : margin.status === 'LOW'
                    ? 'bg-amber-500/10 border-amber-500/40'
                    : 'bg-emerald-500/10 border-emerald-500/35'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                  Fiscal (sin IVA)
                </span>
                {margin.fiscalProfitUsd < 0 ? (
                  <TrendingDown size={13} className="text-red-400" />
                ) : (
                  <TrendingUp size={13} className="text-emerald-400" />
                )}
              </div>
              <div
                className={`text-lg font-bold tabular-nums ${
                  margin.status === 'LOSS'
                    ? 'text-red-300'
                    : margin.status === 'LOW'
                      ? 'text-amber-300'
                      : 'text-emerald-300'
                }`}
              >
                {margin.fiscalMarginPct.toFixed(1)}%
              </div>
              <div className="text-[11px] text-slate-300 tabular-nums">
                {margin.fiscalProfitUsd >= 0 ? '+' : ''}
                {formatUsd(margin.fiscalProfitUsd)} / combo
              </div>
            </div>

            <div className="rounded-xl bg-slate-950/75 border border-slate-800 p-3 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  No fiscal (c/IVA)
                </span>
                {margin.nonFiscalProfitUsd < 0 ? (
                  <TrendingDown size={13} className="text-red-400" />
                ) : (
                  <CheckCircle2 size={13} className="text-sky-400" />
                )}
              </div>
              <div
                className={`text-lg font-bold tabular-nums ${
                  margin.nonFiscalProfitUsd < 0 ? 'text-red-300' : 'text-slate-100'
                }`}
              >
                {margin.nonFiscalMarginPct.toFixed(1)}%
              </div>
              <div className="text-[11px] text-slate-400 tabular-nums">
                {margin.nonFiscalProfitUsd >= 0 ? '+' : ''}
                {formatUsd(margin.nonFiscalProfitUsd)} / combo
              </div>
            </div>
          </div>

          {margin.status === 'LOSS' ? (
            <div className="flex items-start gap-2 px-3 py-2.5 rounded-xl bg-red-500/15 border border-red-500/40 text-xs text-red-200 leading-relaxed">
              <ShieldAlert size={15} className="text-red-400 shrink-0 mt-0.5" />
              <span>
                En serie fiscal este combo genera <strong>pérdida</strong>. Ajusta el precio
                promocional, el descuento o la cantidad mínima del detonante.
              </span>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}

export interface ComboFormProps {
  mode: 'create' | 'edit';
  initialData?: ComboDetail | null;
  onSaved?: (saved: ComboDetail) => void;
}

export default function ComboForm({ mode, initialData, onSaved }: ComboFormProps) {
  const router = useRouter();
  const editing = mode === 'edit' ? (initialData ?? null) : null;

  // Catálogos auxiliares (categorías y marcas)
  const [categories, setCategories] = useState<FlatCategoryOption[]>([]);
  const [brands, setBrands] = useState<BrandOption[]>([]);
  const [loadingCatalogs, setLoadingCatalogs] = useState(true);

  // Bloque 1: Identidad
  const [name, setName] = useState(() => editing?.name || '');
  const [promoText, setPromoText] = useState(() => editing?.promoText || '');
  const [priority, setPriority] = useState(() =>
    editing ? String(editing.priority) : '0',
  );
  const [isActive, setIsActive] = useState(() => editing?.isActive ?? true);

  // Bloque 2: Detonante (Trigger)
  const [triggerMode, setTriggerMode] = useState<ScopeMode>(() =>
    editing && editing.triggerProductIds.length === 0 && (editing.triggerCategoryId || editing.triggerBrandId)
      ? 'CATEGORY_BRAND'
      : 'PRODUCTS',
  );
  const [triggerProducts, setTriggerProducts] = useState<ComboProductOption[]>(
    () => editing?.triggerProducts || [],
  );
  const [triggerCategoryId, setTriggerCategoryId] = useState(
    () => editing?.triggerCategoryId || '',
  );
  const [triggerBrandId, setTriggerBrandId] = useState(
    () => editing?.triggerBrandId || '',
  );
  const [triggerMinQty, setTriggerMinQty] = useState(() =>
    editing ? String(editing.triggerMinQty) : '1',
  );

  // Bloque 3: Beneficio (Reward)
  const [rewardMode, setRewardMode] = useState<ScopeMode>(() =>
    editing && editing.rewardProductIds.length === 0 && (editing.rewardCategoryId || editing.rewardBrandId)
      ? 'CATEGORY_BRAND'
      : 'PRODUCTS',
  );
  const [rewardProducts, setRewardProducts] = useState<ComboProductOption[]>(
    () => editing?.rewardProducts || [],
  );
  const [rewardCategoryId, setRewardCategoryId] = useState(
    () => editing?.rewardCategoryId || '',
  );
  const [rewardBrandId, setRewardBrandId] = useState(
    () => editing?.rewardBrandId || '',
  );
  const [rewardQty, setRewardQty] = useState(() =>
    editing ? String(editing.rewardQty) : '1',
  );
  const [benefitType, setBenefitType] = useState<ComboBenefitType>(
    () => editing?.benefitType || 'FIXED_PRICE',
  );
  const [benefitValue, setBenefitValue] = useState(() =>
    editing ? String(editing.benefitValue) : '1',
  );

  // Bloque 4: Vigencia y restricciones
  const [startsAt, setStartsAt] = useState(() => extractDateOnlyYmd(editing?.startsAt));
  const [endsAt, setEndsAt] = useState(() => extractDateOnlyYmd(editing?.endsAt));
  const [maxApplicationsPerInvoice, setMaxApplicationsPerInvoice] = useState(() =>
    editing?.maxApplicationsPerInvoice != null
      ? String(editing.maxApplicationsPerInvoice)
      : '',
  );
  const [maxTotalUses, setMaxTotalUses] = useState(() =>
    editing?.maxTotalUses != null ? String(editing.maxTotalUses) : '',
  );
  const [cashOnly, setCashOnly] = useState(() => editing?.cashOnly ?? false);
  const [excludeGroupCompanies, setExcludeGroupCompanies] = useState(
    () => editing?.excludeGroupCompanies ?? true,
  );

  // Estado del simulador de rentabilidad en vivo
  const [preview, setPreview] = useState<ComboMarginPreviewResponse | null>(
    () => editing?.marginPreview ?? null,
  );
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');

  // Submit state
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Cargar categorías y marcas en paralelo
  useEffect(() => {
    let mounted = true;
    async function loadCatalogs() {
      setLoadingCatalogs(true);
      try {
        const [resCat, resBrand] = await Promise.all([
          fetch('/api/proxy/categories'),
          fetch('/api/proxy/brands'),
        ]);
        if (!mounted) return;
        if (resCat.ok) {
          const cats = await resCat.json();
          setCategories(Array.isArray(cats) ? flattenCategories(cats) : []);
        }
        if (resBrand.ok) {
          const brs = await resBrand.json();
          setBrands(
            Array.isArray(brs)
              ? brs.map((b: any) => ({ id: b.id, name: b.name }))
              : [],
          );
        }
      } catch {
        // Silencioso; los selectores quedan vacíos si falla la red
      } finally {
        if (mounted) setLoadingCatalogs(false);
      }
    }
    loadCatalogs();
    return () => {
      mounted = false;
    };
  }, []);

  // Derivar payload del simulador de rentabilidad
  const triggerIdsKey = triggerProducts.map((p) => p.id).join(',');
  const rewardIdsKey = rewardProducts.map((p) => p.id).join(',');
  const parsedTriggerQty = Number(triggerMinQty);
  const parsedRewardQty = Number(rewardQty);
  const parsedBenefitVal = Number(benefitValue);

  const hasValidTrigger =
    triggerMode === 'PRODUCTS'
      ? triggerProducts.length > 0
      : Boolean(triggerCategoryId || triggerBrandId);
  const hasValidReward =
    rewardMode === 'PRODUCTS'
      ? rewardProducts.length > 0
      : Boolean(rewardCategoryId || rewardBrandId);
  const hasValidBenefitVal =
    Number.isFinite(parsedBenefitVal) &&
    (benefitType === 'FIXED_PRICE'
      ? parsedBenefitVal >= 0.01
      : parsedBenefitVal > 0 && parsedBenefitVal <= 90);

  const canSimulate =
    hasValidTrigger &&
    hasValidReward &&
    Number.isFinite(parsedTriggerQty) &&
    parsedTriggerQty > 0 &&
    Number.isFinite(parsedRewardQty) &&
    parsedRewardQty > 0 &&
    hasValidBenefitVal;

  useEffect(() => {
    if (!canSimulate) {
      setPreview(null);
      setPreviewError('');
      setPreviewLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setPreviewLoading(true);
      setPreviewError('');
      try {
        const body = {
          triggerProductIds:
            triggerMode === 'PRODUCTS' ? triggerIdsKey.split(',').filter(Boolean) : [],
          triggerCategoryId:
            triggerMode === 'CATEGORY_BRAND' ? triggerCategoryId || null : null,
          triggerBrandId:
            triggerMode === 'CATEGORY_BRAND' ? triggerBrandId || null : null,
          triggerMinQty: parsedTriggerQty,
          rewardProductIds:
            rewardMode === 'PRODUCTS' ? rewardIdsKey.split(',').filter(Boolean) : [],
          rewardCategoryId:
            rewardMode === 'CATEGORY_BRAND' ? rewardCategoryId || null : null,
          rewardBrandId:
            rewardMode === 'CATEGORY_BRAND' ? rewardBrandId || null : null,
          rewardQty: parsedRewardQty,
          benefitType,
          benefitValue: parsedBenefitVal,
        };

        const res = await fetch('/api/proxy/combos/preview-margin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: controller.signal,
        });

        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          const msg = Array.isArray(err.message) ? err.message.join(', ') : err.message;
          throw new Error(msg || 'No se pudo calcular la rentabilidad');
        }

        const data: ComboMarginPreviewResponse = await res.json();
        setPreview(data);
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          setPreviewError(err?.message || 'Error al simular rentabilidad');
        }
      } finally {
        if (!controller.signal.aborted) {
          setPreviewLoading(false);
        }
      }
    }, 350);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [
    canSimulate,
    triggerMode,
    triggerIdsKey,
    triggerCategoryId,
    triggerBrandId,
    parsedTriggerQty,
    rewardMode,
    rewardIdsKey,
    rewardCategoryId,
    rewardBrandId,
    parsedRewardQty,
    benefitType,
    parsedBenefitVal,
  ]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      return setError('El nombre del combo debe tener al menos 2 caracteres.');
    }

    if (!hasValidTrigger) {
      return setError(
        triggerMode === 'PRODUCTS'
          ? 'Selecciona al menos un producto en el detonante.'
          : 'Selecciona una categoría y/o una marca en el detonante.',
      );
    }

    if (!hasValidReward) {
      return setError(
        rewardMode === 'PRODUCTS'
          ? 'Selecciona al menos un producto en el beneficio.'
          : 'Selecciona una categoría y/o una marca en el beneficio.',
      );
    }

    if (!Number.isFinite(parsedTriggerQty) || parsedTriggerQty <= 0) {
      return setError('La cantidad mínima del detonante debe ser mayor a 0.');
    }

    if (!Number.isFinite(parsedRewardQty) || parsedRewardQty <= 0) {
      return setError('La cantidad máxima de beneficio por aplicación debe ser mayor a 0.');
    }

    if (benefitType === 'FIXED_PRICE') {
      if (!Number.isFinite(parsedBenefitVal) || parsedBenefitVal < 0.01) {
        return setError(
          'El precio promocional debe ser al menos $0,01 (la máquina fiscal no permite líneas en $0,00).',
        );
      }
    } else {
      if (!Number.isFinite(parsedBenefitVal) || parsedBenefitVal <= 0 || parsedBenefitVal > 90) {
        return setError('El porcentaje de descuento debe ser mayor a 0% y como máximo 90%.');
      }
    }

    if (startsAt && endsAt && endsAt < startsAt) {
      return setError('La fecha de fin no puede ser anterior a la fecha de inicio.');
    }

    const parsedPriority = priority.trim() === '' ? 0 : Math.trunc(Number(priority));
    if (!Number.isFinite(parsedPriority)) {
      return setError('La prioridad debe ser un número entero.');
    }

    let parsedMaxInvoice: number | null = null;
    if (maxApplicationsPerInvoice.trim() !== '') {
      parsedMaxInvoice = Math.trunc(Number(maxApplicationsPerInvoice));
      if (!Number.isFinite(parsedMaxInvoice) || parsedMaxInvoice < 1) {
        return setError('El máximo de aplicaciones por factura debe ser un entero >= 1.');
      }
    }

    let parsedMaxTotal: number | null = null;
    if (maxTotalUses.trim() !== '') {
      parsedMaxTotal = Math.trunc(Number(maxTotalUses));
      if (!Number.isFinite(parsedMaxTotal) || parsedMaxTotal < 1) {
        return setError('El cupo global total debe ser un entero >= 1.');
      }
    }

    const payload = {
      name: trimmedName,
      promoText: promoText.trim() || null,
      isActive,
      triggerProductIds:
        triggerMode === 'PRODUCTS' ? triggerProducts.map((p) => p.id) : [],
      triggerCategoryId:
        triggerMode === 'CATEGORY_BRAND' ? triggerCategoryId || null : null,
      triggerBrandId:
        triggerMode === 'CATEGORY_BRAND' ? triggerBrandId || null : null,
      triggerMinQty: parsedTriggerQty,
      rewardProductIds:
        rewardMode === 'PRODUCTS' ? rewardProducts.map((p) => p.id) : [],
      rewardCategoryId:
        rewardMode === 'CATEGORY_BRAND' ? rewardCategoryId || null : null,
      rewardBrandId:
        rewardMode === 'CATEGORY_BRAND' ? rewardBrandId || null : null,
      rewardQty: parsedRewardQty,
      benefitType,
      benefitValue: Math.round(parsedBenefitVal * 100) / 100,
      startsAt: startsAt || null,
      endsAt: endsAt || null,
      priority: parsedPriority,
      maxApplicationsPerInvoice: parsedMaxInvoice,
      maxTotalUses: parsedMaxTotal,
      cashOnly,
      excludeGroupCompanies,
    };

    setSaving(true);
    try {
      const url = editing
        ? `/api/proxy/combos/${encodeURIComponent(editing.id)}`
        : '/api/proxy/combos';
      const res = await fetch(url, {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        const msg = Array.isArray(err.message) ? err.message.join(', ') : err.message;
        throw new Error(msg || 'Error al guardar el combo');
      }
      const saved = await res.json();
      if (onSaved) {
        onSaved(saved);
      } else {
        router.push('/sales/combos');
        router.refresh();
      }
    } catch (err: any) {
      setError(err?.message || 'Error al guardar el combo');
    } finally {
      setSaving(false);
    }
  }

  const isConservativeGroup =
    triggerMode === 'CATEGORY_BRAND' ||
    rewardMode === 'CATEGORY_BRAND' ||
    triggerProducts.length > 1 ||
    rewardProducts.length > 1;

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error ? (
        <div className="flex items-start gap-2.5 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/35 text-red-300 text-sm font-medium">
          <AlertTriangle size={16} className="shrink-0 mt-0.5 text-red-400" />
          <span>{error}</span>
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Columna izquierda (2 cols): Bloques del formulario */}
        <div className="lg:col-span-2 space-y-5">
          {/* Bloque 1 — Identidad */}
          <section className="rounded-2xl bg-slate-900/75 border border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
                <Tag size={14} className="text-emerald-400" />
                1. Identidad del combo
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer select-none px-3 py-1.5 rounded-xl bg-slate-950/70 border border-slate-700/80 text-xs font-medium text-slate-200">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="rounded border-slate-600 text-emerald-500 focus:ring-emerald-500"
                />
                <span>{isActive ? 'Combo activo' : 'Pausado'}</span>
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Nombre del combo *
                </label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  placeholder='Ej. Pintura 1 Gal + Brocha 2" a $1'
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/75 border border-slate-700 text-slate-100 text-sm placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Prioridad
                </label>
                <input
                  type="number"
                  step="1"
                  value={priority}
                  onChange={(e) => setPriority(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/75 border border-slate-700 text-slate-100 text-sm tabular-nums focus:outline-none focus:border-emerald-500"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Mayor número gana si compiten dos combos.
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Texto comercial para el vendedor en POS (opcional)
              </label>
              <input
                type="text"
                maxLength={220}
                placeholder='Ej. Ofrece hasta 3 mechas a $1 c/u por cada taladro'
                value={promoText}
                onChange={(e) => setPromoText(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/75 border border-slate-700 text-slate-100 text-sm placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                Aparece en el aviso de sugerencia del POS cuando el carrito cumple el detonante.
              </p>
            </div>
          </section>

          {/* Bloque 2 — Detonante */}
          <section className="rounded-2xl bg-slate-900/75 border border-sky-500/25 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-300">
                <Layers size={14} />
                2. Detonante (lo que compra el cliente)
              </div>

              <div className="inline-flex rounded-xl bg-slate-950/80 border border-slate-800 p-1">
                <button
                  type="button"
                  onClick={() => setTriggerMode('PRODUCTS')}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                    triggerMode === 'PRODUCTS'
                      ? 'bg-sky-500/20 text-sky-200 border border-sky-500/40'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Productos específicos
                </button>
                <button
                  type="button"
                  onClick={() => setTriggerMode('CATEGORY_BRAND')}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                    triggerMode === 'CATEGORY_BRAND'
                      ? 'bg-sky-500/20 text-sky-200 border border-sky-500/40'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Categoría y/o Marca
                </button>
              </div>
            </div>

            {triggerMode === 'PRODUCTS' ? (
              <ProductMultiPicker
                label="Artículos detonantes *"
                placeholder="Buscar producto detonante por código o nombre..."
                accent="sky"
                selected={triggerProducts}
                onChange={setTriggerProducts}
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Categoría detonante
                  </label>
                  <select
                    value={triggerCategoryId}
                    onChange={(e) => setTriggerCategoryId(e.target.value)}
                    disabled={loadingCatalogs}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/75 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-sky-500 disabled:opacity-50"
                  >
                    <option value="">Cualquier categoría</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Las categorías raíz incluyen automáticamente sus subcategorías.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Marca detonante
                  </label>
                  <select
                    value={triggerBrandId}
                    onChange={(e) => setTriggerBrandId(e.target.value)}
                    disabled={loadingCatalogs}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/75 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-sky-500 disabled:opacity-50"
                  >
                    <option value="">Cualquier marca</option>
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                  <p className="text-[11px] text-slate-500 mt-1">
                    Puedes elegir solo categoría, solo marca o combinar ambas.
                  </p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Cantidad mínima *
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  required
                  value={triggerMinQty}
                  onChange={(e) => setTriggerMinQty(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/75 border border-slate-700 text-slate-100 text-sm tabular-nums focus:outline-none focus:border-sky-500"
                />
              </div>
              <div className="sm:col-span-2 flex items-end pb-1">
                <p className="text-xs text-slate-400 leading-relaxed">
                  Unidades necesarias del detonante para activar 1 aplicación del combo (ej.{' '}
                  <span className="text-slate-200 font-medium">1</span> taladro o{' '}
                  <span className="text-slate-200 font-medium">2</span> galones de pintura).
                </p>
              </div>
            </div>
          </section>

          {/* Bloque 3 — Beneficio */}
          <section className="rounded-2xl bg-slate-900/75 border border-emerald-500/25 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                <Sparkles size={14} />
                3. Beneficio (lo que se lleva en promoción)
              </div>

              <div className="inline-flex rounded-xl bg-slate-950/80 border border-slate-800 p-1">
                <button
                  type="button"
                  onClick={() => setRewardMode('PRODUCTS')}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                    rewardMode === 'PRODUCTS'
                      ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Productos específicos
                </button>
                <button
                  type="button"
                  onClick={() => setRewardMode('CATEGORY_BRAND')}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-colors ${
                    rewardMode === 'CATEGORY_BRAND'
                      ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Categoría y/o Marca
                </button>
              </div>
            </div>

            {rewardMode === 'PRODUCTS' ? (
              <ProductMultiPicker
                label="Artículos con precio promocional *"
                placeholder="Buscar producto beneficio por código o nombre..."
                accent="emerald"
                selected={rewardProducts}
                onChange={setRewardProducts}
              />
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Categoría beneficio
                  </label>
                  <select
                    value={rewardCategoryId}
                    onChange={(e) => setRewardCategoryId(e.target.value)}
                    disabled={loadingCatalogs}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/75 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-emerald-500 disabled:opacity-50"
                  >
                    <option value="">Cualquier categoría</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Marca beneficio
                  </label>
                  <select
                    value={rewardBrandId}
                    onChange={(e) => setRewardBrandId(e.target.value)}
                    disabled={loadingCatalogs}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/75 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-emerald-500 disabled:opacity-50"
                  >
                    <option value="">Cualquier marca</option>
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Cantidad máx. por aplicación *
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  required
                  value={rewardQty}
                  onChange={(e) => setRewardQty(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/75 border border-slate-700 text-slate-100 text-sm tabular-nums focus:outline-none focus:border-emerald-500"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Ej. 3 para &ldquo;1 taladro → hasta 3 mechas&rdquo;.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Tipo de beneficio *
                </label>
                <select
                  value={benefitType}
                  onChange={(e) => {
                    const nextType = e.target.value as ComboBenefitType;
                    setBenefitType(nextType);
                    if (nextType === 'DISCOUNT_PCT' && Number(benefitValue) > 90) {
                      setBenefitValue('20');
                    }
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/75 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-emerald-500"
                >
                  <option value="FIXED_PRICE">Precio fijo promocional (USD c/IVA)</option>
                  <option value="DISCOUNT_PCT">Porcentaje de descuento (%)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  {benefitType === 'FIXED_PRICE'
                    ? 'Precio unitario promo (USD) *'
                    : 'Descuento sobre detal (%) *'}
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                    {benefitType === 'FIXED_PRICE' ? (
                      <DollarSign size={14} />
                    ) : (
                      <Percent size={14} />
                    )}
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={benefitType === 'DISCOUNT_PCT' ? '90' : undefined}
                    required
                    value={benefitValue}
                    onChange={(e) => setBenefitValue(e.target.value)}
                    className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-slate-950/75 border border-slate-700 text-slate-100 text-sm font-semibold tabular-nums focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-slate-950/70 border border-slate-800 text-[11px] text-slate-400">
              <Info size={14} className="text-sky-400 shrink-0 mt-0.5" />
              <span>
                {benefitType === 'FIXED_PRICE'
                  ? 'El precio promocional es con IVA incluido y debe ser al menos $0.01: la máquina fiscal venezolana rechaza líneas en $0.00. Si un producto vale menos que el precio promo, nunca se encarece.'
                  : 'El porcentaje de descuento (entre 0.01% y 90%) se calcula sobre el precio detal y respeta el piso fiscal de $0.01. No se acumula con descuentos manuales.'}
              </span>
            </div>
          </section>

          {/* Bloque 4 — Vigencia y restricciones */}
          <section className="rounded-2xl bg-slate-900/75 border border-slate-800 p-5 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
              <Calendar size={14} className="text-amber-400" />
              4. Vigencia, cupos y restricciones
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Fecha inicio (opcional)
                </label>
                <input
                  type="date"
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-950/75 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Fecha fin (opcional)
                </label>
                <input
                  type="date"
                  value={endsAt}
                  onChange={(e) => setEndsAt(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-950/75 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Máx. por factura
                </label>
                <input
                  type="number"
                  step="1"
                  min="1"
                  placeholder="Sin límite"
                  value={maxApplicationsPerInvoice}
                  onChange={(e) => setMaxApplicationsPerInvoice(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-950/75 border border-slate-700 text-slate-100 text-sm placeholder:text-slate-500 tabular-nums focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Cupo global total
                </label>
                <input
                  type="number"
                  step="1"
                  min="1"
                  placeholder="Ilimitado"
                  value={maxTotalUses}
                  onChange={(e) => setMaxTotalUses(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-slate-950/75 border border-slate-700 text-slate-100 text-sm placeholder:text-slate-500 tabular-nums focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              <label className="flex items-start gap-3 cursor-pointer select-none px-3.5 py-3 rounded-xl bg-slate-950/70 border border-slate-800 hover:border-slate-700 transition-colors">
                <input
                  type="checkbox"
                  checked={cashOnly}
                  onChange={(e) => setCashOnly(e.target.checked)}
                  className="mt-0.5 rounded border-slate-600 text-amber-500 focus:ring-amber-500"
                />
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-slate-100">Solo contado</div>
                  <div className="text-[11px] text-slate-400 leading-snug">
                    Excluye ventas a crédito y financiamiento como Cashea o Crediagro.
                  </div>
                </div>
              </label>

              <label className="flex items-start gap-3 cursor-pointer select-none px-3.5 py-3 rounded-xl bg-slate-950/70 border border-slate-800 hover:border-slate-700 transition-colors">
                <input
                  type="checkbox"
                  checked={excludeGroupCompanies}
                  onChange={(e) => setExcludeGroupCompanies(e.target.checked)}
                  className="mt-0.5 rounded border-slate-600 text-emerald-500 focus:ring-emerald-500"
                />
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-slate-100">
                    Excluir empresas del grupo
                  </div>
                  <div className="text-[11px] text-slate-400 leading-snug">
                    No aplica automáticamente cuando el cliente está marcado como empresa del grupo.
                  </div>
                </div>
              </label>
            </div>
          </section>

          {/* Acciones */}
          <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
            <Link
              href="/sales/combos"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-sm font-medium transition-colors"
            >
              <ArrowLeft size={15} />
              Cancelar
            </Link>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-sm transition-colors shadow-lg shadow-emerald-500/15 disabled:opacity-50"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
              {editing ? 'Guardar cambios' : 'Crear combo'}
            </button>
          </div>
        </div>

        {/* Columna derecha (1 col sticky): Simulador de rentabilidad en vivo */}
        <aside className="lg:col-span-1 lg:sticky lg:top-6">
          <MarginSimulatorPanel
            preview={preview}
            loading={previewLoading}
            error={previewError}
            isConservativeGroup={isConservativeGroup}
            triggerMinQty={Number.isFinite(parsedTriggerQty) && parsedTriggerQty > 0 ? parsedTriggerQty : 1}
            rewardQty={Number.isFinite(parsedRewardQty) && parsedRewardQty > 0 ? parsedRewardQty : 1}
          />
        </aside>
      </div>
    </form>
  );
}
