'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  Loader2,
  Search,
  FileDown,
  FileText,
  Truck,
  Clock,
  XCircle,
  PowerOff,
  X,
  ExternalLink,
  CheckCircle2,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { MetricsHelpButton } from '@/components/metrics-help-modal';

type Nivel = 'RECIEN_INGRESADO' | 'NUEVO_SIN_ROTACION' | 'STOCK_MUERTO';

interface InTransitInfo {
  orderIds: string[];
  orderCount: number;
  totalQtyOrdered: number;
  oldestOrderedAt: string;
  daysInTransit: number;
  isOverdue: boolean;
  supplierId: string | null;
  supplierName: string;
  observation: string | null;
}

interface StockoutBreakdown {
  total: number;
  agotados: number;
  pct: number;
  sinPedir: number;
  pctSinPedir: number;
  enTransito: number;
  enTransitoVencidos: number;
}

interface AlertItem {
  productId: string;
  productCode: string;
  productName: string;
  category: string;
  supplierRef: string;
  supplierId: string | null;
  supplierName: string;
  currentStock: number;
  minStock: number;
  costUsd: number;
  inventoryValueUsd: number;
  bregaPct: number;
  costoConBrechaUsd: number;
  inventoryValueBregaUsd: number;
  lastEntryDate: string;
  lastEntrySource: 'PURCHASE' | 'CREATED';
  outOfStockDate: string | null;
  daysOutOfStock: number | null;
  daysSinceEntry: number;
  soldSinceEntry: boolean;
  periodSales: number;
  daysOfInventory: number;
  inTransit: InTransitInfo | null;
  alerts: {
    agotado: boolean;
    agotadoSinPedir?: boolean;
    enTransito?: boolean;
    negativo: boolean;
    bajoMinimo: boolean;
    sinRotacion: Nivel | null;
    exceso: boolean;
  };
}

type ReportKey = 'agotados' | 'en-transito' | 'negativos' | 'bajo-minimo' | 'sin-rotacion' | 'exceso' | 'todos';
type ResolveAction = 'REMOVE_ORDER' | 'REMOVE_ORDER_AND_DEACTIVATE';

const REPORTS: { key: ReportKey; label: string }[] = [
  { key: 'agotados', label: 'Agotados' },
  { key: 'en-transito', label: 'En tránsito' },
  { key: 'negativos', label: 'Negativos' },
  { key: 'bajo-minimo', label: 'Bajo mínimo' },
  { key: 'sin-rotacion', label: 'Sin rotación' },
  { key: 'exceso', label: 'Exceso' },
  { key: 'todos', label: 'Todos' },
];

const VALID_REPORTS = new Set<ReportKey>(REPORTS.map((r) => r.key));
const MANAGE_ROLES = new Set(['ADMIN', 'SUPERVISOR', 'BUYER']);

const QUICK_DEACTIVATE_REASONS = [
  'Proveedor confirmó que no llega más',
  'Artículo descontinuado',
  'Reemplazado por otro código',
];

const NIVEL_BADGE: Record<Nivel, { label: string; cls: string }> = {
  RECIEN_INGRESADO: { label: 'Recién ingresado', cls: 'bg-slate-500/10 text-slate-300 border-slate-500/20' },
  NUEVO_SIN_ROTACION: { label: 'Nuevo sin rotación', cls: 'bg-amber-500/10 text-amber-400 border-amber-500/20' },
  STOCK_MUERTO: { label: 'Stock muerto', cls: 'bg-red-500/10 text-red-400 border-red-500/20' },
};

function matchesReport(it: AlertItem, r: ReportKey): boolean {
  switch (r) {
    case 'agotados':
      return it.alerts.agotado && !it.alerts.enTransito;
    case 'en-transito':
      return !!it.alerts.enTransito;
    case 'negativos':
      return it.alerts.negativo;
    case 'bajo-minimo':
      return it.alerts.bajoMinimo;
    case 'sin-rotacion':
      return !!it.alerts.sinRotacion;
    case 'exceso':
      return it.alerts.exceso;
    default:
      return it.alerts.agotado || it.alerts.bajoMinimo || !!it.alerts.sinRotacion || it.alerts.exceso;
  }
}

function fmtDate(iso: string) {
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}

function fmtQty(n: number) {
  return n.toLocaleString('es-VE', { maximumFractionDigits: 2 });
}

export default function InventoryAlertsPage() {
  const [period, setPeriod] = useState<'30' | '60' | '90'>('30');
  const [report, setReport] = useState<ReportKey>('agotados');
  const [search, setSearch] = useState('');
  const [transitSupplier, setTransitSupplier] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [loading, setLoading] = useState(false);
  const [items, setItems] = useState<AlertItem[]>([]);
  const [stockout, setStockout] = useState<StockoutBreakdown | null>(null);
  const [canManageTransit, setCanManageTransit] = useState(false);

  // Modal de gestión de artículo en tránsito
  const [resolveTarget, setResolveTarget] = useState<AlertItem | null>(null);
  const [resolveAction, setResolveAction] = useState<ResolveAction>('REMOVE_ORDER');
  const [deactivateReason, setDeactivateReason] = useState('');
  const [resolving, setResolving] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    document.title = 'Alertas de Inventario | Trinity ERP';
    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      const r = sp.get('report') as ReportKey | null;
      if (r && VALID_REPORTS.has(r)) setReport(r);
      if (sp.get('overdue') === '1' || sp.get('overdue') === 'true') {
        setOverdueOnly(true);
        if (!r) setReport('en-transito');
      }
    }
    fetch('/api/auth/me')
      .then((res) => (res.ok ? res.json() : null))
      .then((me) => {
        if (me?.role && MANAGE_ROLES.has(me.role)) setCanManageTransit(true);
      })
      .catch(() => {});
  }, []);

  function getRange() {
    const to = new Date();
    const from = new Date();
    from.setDate(from.getDate() - Number(period));
    const f = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { from: f(from), to: f(to) };
  }

  const load = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const { from, to } = getRange();
      const res = await fetch(`/api/proxy/inventory-analysis/alerts?from=${from}&to=${to}`);
      if (res.ok) {
        const data = await res.json();
        setItems(data.items || []);
        setStockout(data.stockout || null);
      }
    } catch {
      /* ignore */
    } finally {
      if (!silent) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period]);

  useEffect(() => {
    load();
  }, [load]);

  // Auto-ocultar notificación
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  // Contadores por pestaña
  const tabCounts = useMemo(() => {
    const c: Record<ReportKey, number> = {
      agotados: 0,
      'en-transito': 0,
      negativos: 0,
      'bajo-minimo': 0,
      'sin-rotacion': 0,
      exceso: 0,
      todos: 0,
    };
    let overdue = 0;
    for (const it of items) {
      if (it.alerts.agotado && !it.alerts.enTransito) c.agotados++;
      if (it.alerts.enTransito) {
        c['en-transito']++;
        if (it.inTransit?.isOverdue) overdue++;
      }
      if (it.alerts.negativo) c.negativos++;
      if (it.alerts.bajoMinimo) c['bajo-minimo']++;
      if (it.alerts.sinRotacion) c['sin-rotacion']++;
      if (it.alerts.exceso) c.exceso++;
      if (it.alerts.agotado || it.alerts.bajoMinimo || !!it.alerts.sinRotacion || it.alerts.exceso) c.todos++;
    }
    return { counts: c, overdue };
  }, [items]);

  // Proveedores disponibles en la pestaña "En tránsito"
  const transitSuppliers = useMemo(() => {
    const map = new Map<string, { name: string; count: number; overdue: number }>();
    for (const it of items) {
      if (!it.alerts.enTransito || !it.inTransit) continue;
      const name = it.inTransit.supplierName || 'Sin proveedor';
      const prev = map.get(name);
      if (prev) {
        prev.count++;
        if (it.inTransit.isOverdue) prev.overdue++;
      } else {
        map.set(name, { name, count: 1, overdue: it.inTransit.isOverdue ? 1 : 0 });
      }
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }, [items]);

  function estadoTexto(it: AlertItem): string {
    if (it.alerts.negativo) return it.alerts.enTransito ? 'Negativo (En tránsito)' : 'Negativo';
    if (it.alerts.enTransito) return `En tránsito (${it.inTransit?.daysInTransit ?? 0}d)`;
    if (it.alerts.agotado) return 'Agotado';
    if (it.alerts.sinRotacion) return NIVEL_BADGE[it.alerts.sinRotacion].label;
    if (it.alerts.exceso) return `Exceso (${it.daysOfInventory} d)`;
    if (it.alerts.bajoMinimo) return 'Bajo mínimo';
    return '';
  }

  const showTransit = report === 'en-transito';
  // El valor del stock parado (costo + brecha) solo aplica a Exceso y Sin rotación (stock muerto).
  const showValor = report === 'exceso' || report === 'sin-rotacion';
  // La fecha de agotamiento solo aplica a Agotados y Negativos.
  const showAgotado = report === 'agotados' || report === 'negativos';
  const showStockoutStrip = report === 'agotados' || report === 'en-transito';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items
      .filter((it) => matchesReport(it, report))
      .filter((it) => {
        if (!showTransit) return true;
        if (transitSupplier && (it.inTransit?.supplierName || 'Sin proveedor') !== transitSupplier) return false;
        if (overdueOnly && !it.inTransit?.isOverdue) return false;
        return true;
      })
      .filter((it) => {
        if (!q) return true;
        return (
          it.productCode.toLowerCase().includes(q) ||
          it.productName.toLowerCase().includes(q) ||
          (it.supplierRef || '').toLowerCase().includes(q) ||
          (it.supplierName || '').toLowerCase().includes(q) ||
          (it.inTransit?.supplierName || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (showTransit) {
          const dDiff = (b.inTransit?.daysInTransit ?? 0) - (a.inTransit?.daysInTransit ?? 0);
          if (dDiff !== 0) return dDiff;
          return a.productName.localeCompare(b.productName, 'es');
        }
        if (showValor) return b.inventoryValueBregaUsd - a.inventoryValueBregaUsd;
        return 0;
      });
  }, [items, report, showTransit, transitSupplier, overdueOnly, search, showValor]);

  const totalValorBrecha = showValor ? filtered.reduce((s, it) => s + (it.inventoryValueBregaUsd || 0), 0) : 0;
  const fmtUsd = (n: number) => n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function openResolveModal(it: AlertItem, action: ResolveAction) {
    setResolveTarget(it);
    setResolveAction(action);
    setDeactivateReason(action === 'REMOVE_ORDER_AND_DEACTIVATE' ? 'Proveedor confirmó que no llega más' : '');
  }

  async function confirmResolve() {
    if (!resolveTarget) return;
    setResolving(true);
    try {
      const res = await fetch(`/api/proxy/inventory-analysis/alerts/in-transit/${resolveTarget.productId}/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: resolveAction,
          orderIds: resolveTarget.inTransit?.orderIds || [],
          reason: resolveAction === 'REMOVE_ORDER_AND_DEACTIVATE' ? deactivateReason.trim() : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setToast({ type: 'err', text: data.message || 'No se pudo procesar la acción' });
        return;
      }
      setToast({
        type: 'ok',
        text:
          resolveAction === 'REMOVE_ORDER_AND_DEACTIVATE'
            ? `${resolveTarget.productCode} sacado de pedido y desactivado del catálogo`
            : `${resolveTarget.productCode} sacado de pedido (${data.removedOrders || 1} registro${(data.removedOrders || 1) === 1 ? '' : 's'}) — volvió a Agotados`,
      });
      setResolveTarget(null);
      await load(true);
    } catch {
      setToast({ type: 'err', text: 'Error de conexión al procesar la acción' });
    } finally {
      setResolving(false);
    }
  }

  function exportExcel() {
    if (showTransit) {
      const header = [
        'Código',
        'Ref. proveedor',
        'Producto',
        'Proveedor (pedido)',
        'Stock',
        'Cant. pedida',
        'Pedidos',
        'Fecha pedido',
        'Días en tránsito',
        'Alerta +30d',
        'Observación',
      ];
      const aoa: (string | number)[][] = [
        header,
        ...filtered.map((it) => [
          it.productCode,
          it.supplierRef || '—',
          it.productName,
          it.inTransit?.supplierName || 'Sin proveedor',
          it.currentStock,
          it.inTransit?.totalQtyOrdered ?? 0,
          it.inTransit?.orderCount ?? 0,
          it.inTransit ? fmtDate(it.inTransit.oldestOrderedAt) : '—',
          it.inTransit?.daysInTransit ?? 0,
          it.inTransit?.isOverdue ? 'SI (+30d)' : 'No',
          it.inTransit?.observation || '',
        ]),
      ];
      const ws = XLSX.utils.aoa_to_sheet(aoa);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, 'En tránsito');
      XLSX.writeFile(wb, `alertas-en-transito${overdueOnly ? '-mas-30d' : ''}.xlsx`);
      return;
    }

    const header = ['Código', 'Ref. proveedor', 'Producto', 'Proveedor', 'Stock', 'Mínimo', `Ventas (${period}d)`, 'Última entrada', 'Días', 'Estado'];
    if (showAgotado) header.push('Agotado desde', 'Días agotado');
    if (showValor) header.push('Costo+brecha (USD)', 'Valor stock (USD)');
    const aoa: (string | number)[][] = [
      header,
      ...filtered.map((it) => {
        const row: (string | number)[] = [
          it.productCode,
          it.supplierRef || '—',
          it.productName,
          it.supplierName,
          it.currentStock,
          it.minStock,
          it.periodSales,
          fmtDate(it.lastEntryDate),
          it.daysSinceEntry,
          estadoTexto(it),
        ];
        if (showAgotado) row.push(it.outOfStockDate ? fmtDate(it.outOfStockDate) : '—', it.daysOutOfStock ?? '—');
        if (showValor) row.push(it.costoConBrechaUsd, it.inventoryValueBregaUsd);
        return row;
      }),
    ];
    if (showValor) aoa.push(['', '', '', '', '', '', '', '', '', 'TOTAL', '', Math.round(totalValorBrecha * 100) / 100]);
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Alertas');
    XLSX.writeFile(wb, `alertas-${report}.xlsx`);
  }

  function exportPdf() {
    const { from, to } = getRange();
    const params = new URLSearchParams({ from, to, report });
    if (showTransit && transitSupplier) params.set('supplier', transitSupplier);
    if (showTransit && overdueOnly) params.set('overdueOnly', '1');
    window.open(`/api/proxy/inventory-analysis/alerts/pdf?${params.toString()}`, '_blank');
  }

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/20">
            <AlertTriangle className="text-red-400" size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Alertas de Inventario</h1>
            <p className="text-slate-400 text-sm">Agotados, en tránsito, negativos, bajo mínimo, sin rotación y exceso</p>
          </div>
        </div>
        <MetricsHelpButton metricKeys={['dashQuiebre', 'agotado', 'bajoMinimo', 'sinRotacion', 'exceso', 'valorInventario']} />
      </div>

      {/* Toast */}
      {toast && (
        <div
          className={`mb-4 px-4 py-2.5 rounded-lg border text-sm flex items-center justify-between gap-3 ${
            toast.type === 'ok'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
              : 'bg-red-500/10 border-red-500/30 text-red-300'
          }`}
        >
          <span className="flex items-center gap-2">
            {toast.type === 'ok' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
            {toast.text}
          </span>
          <button onClick={() => setToast(null)} className="text-slate-400 hover:text-white">
            <X size={15} />
          </button>
        </div>
      )}

      {/* Controls */}
      <div className="card p-4 mb-4 flex flex-wrap items-center gap-3">
        {/* Report selector */}
        <div className="flex flex-wrap gap-2">
          {REPORTS.map((r) => {
            const count = tabCounts.counts[r.key];
            const isTransit = r.key === 'en-transito';
            const active = report === r.key;
            return (
              <button
                key={r.key}
                onClick={() => setReport(r.key)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 ${
                  active
                    ? isTransit
                      ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40'
                      : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                    : 'text-slate-400 hover:bg-slate-700 border border-transparent'
                }`}
              >
                {isTransit && <Truck size={14} />}
                {r.label}
                {!loading && (
                  <span className={`text-xs tabular-nums ${active ? 'opacity-90' : 'text-slate-500'}`}>
                    ({count})
                  </span>
                )}
                {isTransit && tabCounts.overdue > 0 && (
                  <span
                    className="ml-0.5 px-1.5 py-0.2 rounded-full bg-red-500/20 border border-red-500/40 text-red-300 text-[10px] font-semibold tabular-nums"
                    title={`${tabCounts.overdue} artículos con 30 días o más en tránsito`}
                  >
                    +30d: {tabCounts.overdue}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Period (relevant for excess) */}
        <div className="flex items-center gap-2 ml-auto">
          <span className="text-xs text-slate-500">Período (ventas / exceso):</span>
          {(['30', '60', '90'] as const).map((d) => (
            <button
              key={d}
              onClick={() => setPeriod(d)}
              className={`px-2.5 py-1 rounded text-xs font-medium ${
                period === d ? 'bg-emerald-500/20 text-emerald-400' : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              {d}d
            </button>
          ))}
        </div>
      </div>

      {/* Desglose de Quiebre (Agotados vs En tránsito) */}
      {showStockoutStrip && stockout && !loading && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
          <div className="card p-3.5 border-slate-700/60">
            <p className="text-[11px] uppercase tracking-wider text-slate-400">Quiebre total</p>
            <div className="flex items-baseline gap-2 mt-1">
              <span
                className={`text-2xl font-bold tabular-nums ${
                  stockout.pct >= 30 ? 'text-red-400' : stockout.pct >= 15 ? 'text-amber-400' : 'text-emerald-400'
                }`}
              >
                {stockout.pct}%
              </span>
              <span className="text-xs text-slate-500 tabular-nums">
                {stockout.agotados.toLocaleString()} / {stockout.total.toLocaleString()}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setReport('agotados');
              setOverdueOnly(false);
            }}
            className={`card p-3.5 text-left transition-colors ${
              report === 'agotados' ? 'border-red-500/40 bg-red-500/5' : 'border-slate-700/60 hover:border-slate-600'
            }`}
          >
            <p className="text-[11px] uppercase tracking-wider text-slate-400">Sin pedir (por gestionar)</p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-bold text-red-400 tabular-nums">{stockout.sinPedir.toLocaleString()}</span>
              <span className="text-xs text-slate-400 tabular-nums">({stockout.pctSinPedir}% real)</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setReport('en-transito');
              setOverdueOnly(false);
            }}
            className={`card p-3.5 text-left transition-colors ${
              report === 'en-transito' && !overdueOnly
                ? 'border-sky-500/40 bg-sky-500/5'
                : 'border-slate-700/60 hover:border-slate-600'
            }`}
          >
            <p className="text-[11px] uppercase tracking-wider text-sky-400/90 flex items-center gap-1.5">
              <Truck size={12} /> En tránsito (pedidos)
            </p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-bold text-sky-400 tabular-nums">{stockout.enTransito.toLocaleString()}</span>
              <span className="text-xs text-slate-500">ya solicitados</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setReport('en-transito');
              setOverdueOnly(true);
            }}
            className={`card p-3.5 text-left transition-colors ${
              report === 'en-transito' && overdueOnly
                ? 'border-red-500/50 bg-red-500/10'
                : stockout.enTransitoVencidos > 0
                ? 'border-red-500/30 bg-red-500/5 hover:border-red-500/50'
                : 'border-slate-700/60 hover:border-slate-600'
            }`}
          >
            <p className="text-[11px] uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Clock size={12} className={stockout.enTransitoVencidos > 0 ? 'text-red-400' : 'text-slate-500'} />
              Atrasados (+30 días)
            </p>
            <div className="flex items-baseline gap-2 mt-1">
              <span
                className={`text-2xl font-bold tabular-nums ${
                  stockout.enTransitoVencidos > 0 ? 'text-red-400' : 'text-emerald-400'
                }`}
              >
                {stockout.enTransitoVencidos.toLocaleString()}
              </span>
              <span className="text-xs text-slate-500">
                {stockout.enTransitoVencidos > 0 ? 'revisar con proveedor' : 'al día'}
              </span>
            </div>
          </button>
        </div>
      )}

      {/* Search + filtros en tránsito + exports */}
      <div className="flex flex-wrap items-center gap-3 mb-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              showTransit
                ? 'Buscar por código, ref., producto o proveedor...'
                : 'Buscar por código, ref. o nombre...'
            }
            className="input-field !pl-9 w-full"
          />
        </div>

        {showTransit && (
          <>
            <select
              value={transitSupplier}
              onChange={(e) => setTransitSupplier(e.target.value)}
              className="input-field !py-1.5 text-sm min-w-[200px] max-w-[280px]"
            >
              <option value="">Todos los proveedores ({tabCounts.counts['en-transito']})</option>
              {transitSuppliers.map((s) => (
                <option key={s.name} value={s.name}>
                  {s.name} ({s.count}{s.overdue > 0 ? ` · ${s.overdue} +30d` : ''})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setOverdueOnly((v) => !v)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium border flex items-center gap-1.5 transition-colors ${
                overdueOnly
                  ? 'bg-red-500/20 border-red-500/40 text-red-300'
                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
              }`}
            >
              <Clock size={14} /> Solo +30 días ({tabCounts.overdue})
            </button>
          </>
        )}

        <span className="text-xs text-slate-500 tabular-nums">{filtered.length} artículos</span>
        <button onClick={exportExcel} className="btn-secondary !py-1.5 text-sm flex items-center gap-2">
          <FileDown size={16} /> Excel
        </button>
        <button onClick={exportPdf} className="btn-secondary !py-1.5 text-sm flex items-center gap-2">
          <FileText size={16} /> PDF
        </button>
      </div>

      {/* Valor del stock parado (costo + brecha) — solo Exceso y Sin rotación */}
      {showValor && !loading && filtered.length > 0 && (
        <div className="card p-4 mb-3 flex items-center justify-between bg-amber-500/5 border-amber-500/20">
          <div>
            <p className="text-xs text-slate-400 uppercase tracking-wider">
              Valor {report === 'exceso' ? 'del exceso' : 'sin rotación'} parado (costo + brecha)
            </p>
            <p className="text-2xl font-bold text-amber-400">${fmtUsd(totalValorBrecha)}</p>
          </div>
          <p className="text-xs text-slate-500 text-right max-w-[240px]">
            Suma del stock × (costo + brecha) de los {filtered.length} artículos de este reporte
          </p>
        </div>
      )}

      {/* Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="animate-spin text-emerald-500" size={32} />
          </div>
        ) : showTransit ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-700/50">
                  <th className="text-left px-3 py-3 text-slate-400 font-medium">Código / Ref.</th>
                  <th className="text-left px-3 py-3 text-slate-400 font-medium">Producto</th>
                  <th className="text-left px-3 py-3 text-slate-400 font-medium">Proveedor (pedido)</th>
                  <th className="text-right px-3 py-3 text-slate-400 font-medium">Stock</th>
                  <th className="text-right px-3 py-3 text-slate-400 font-medium">Pedido</th>
                  <th className="text-left px-3 py-3 text-slate-400 font-medium">Fecha pedido</th>
                  <th className="text-right px-3 py-3 text-slate-400 font-medium">En tránsito</th>
                  <th className="text-left px-3 py-3 text-slate-400 font-medium">Observación</th>
                  {canManageTransit && (
                    <th className="text-right px-3 py-3 text-slate-400 font-medium">Acciones</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={canManageTransit ? 9 : 8} className="text-center py-12 text-slate-500">
                      {overdueOnly
                        ? 'No hay artículos en tránsito con 30 días o más de retraso'
                        : 'No hay artículos agotados en tránsito con los filtros seleccionados'}
                    </td>
                  </tr>
                ) : (
                  filtered.map((it) => {
                    const tr = it.inTransit!;
                    const daysCls = tr.isOverdue
                      ? 'bg-red-500/15 text-red-300 border-red-500/35 font-semibold'
                      : tr.daysInTransit >= 15
                      ? 'bg-amber-500/10 text-amber-300 border-amber-500/25'
                      : 'bg-sky-500/10 text-sky-300 border-sky-500/25';
                    return (
                      <tr
                        key={it.productId}
                        className={`border-b border-slate-700/30 hover:bg-slate-800/40 ${
                          tr.isOverdue ? 'bg-red-500/[0.03]' : ''
                        }`}
                      >
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <Link
                            href={`/catalog/products/${encodeURIComponent(it.productCode)}`}
                            className="font-mono text-xs text-emerald-400 hover:underline inline-flex items-center gap-1"
                            title="Ver ficha del artículo"
                          >
                            {it.productCode}
                            <ExternalLink size={11} className="opacity-60" />
                          </Link>
                          {it.supplierRef && (
                            <div className="font-mono text-[11px] text-slate-500">{it.supplierRef}</div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-white">{it.productName}</td>
                        <td className="px-3 py-2.5 text-slate-300 text-xs">{tr.supplierName}</td>
                        <td className="px-3 py-2.5 text-right font-mono text-red-400">{it.currentStock}</td>
                        <td className="px-3 py-2.5 text-right font-mono text-sky-300 whitespace-nowrap">
                          {fmtQty(tr.totalQtyOrdered)}
                          {tr.orderCount > 1 && (
                            <span className="ml-1 text-[10px] px-1.5 py-0.5 rounded bg-sky-500/10 text-sky-400 border border-sky-500/20">
                              {tr.orderCount} ped.
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-slate-300 text-xs whitespace-nowrap">
                          {fmtDate(tr.oldestOrderedAt)}
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <span className={`inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded border tabular-nums ${daysCls}`}>
                            {tr.isOverdue && <Clock size={11} />}
                            {tr.daysInTransit} d
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-slate-400 text-xs max-w-[200px] truncate" title={tr.observation || ''}>
                          {tr.observation || <span className="text-slate-600">—</span>}
                        </td>
                        {canManageTransit && (
                          <td className="px-3 py-2.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openResolveModal(it, 'REMOVE_ORDER')}
                                title="Sacar de pedido en tránsito (el artículo queda activo en Agotados)"
                                className="px-2 py-1 rounded text-xs font-medium bg-slate-700/60 hover:bg-amber-500/20 text-slate-200 hover:text-amber-300 border border-slate-600/60 hover:border-amber-500/40 inline-flex items-center gap-1 transition-colors"
                              >
                                <XCircle size={13} /> Sacar
                              </button>
                              <button
                                type="button"
                                onClick={() => openResolveModal(it, 'REMOVE_ORDER_AND_DEACTIVATE')}
                                title="Sacar de pedido y desactivar artículo del catálogo"
                                className="px-2 py-1 rounded text-xs font-medium bg-red-500/10 hover:bg-red-500/20 text-red-300 border border-red-500/30 inline-flex items-center gap-1 transition-colors"
                              >
                                <PowerOff size={13} /> Desactivar
                              </button>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-700/50">
                  <th className="text-left px-3 py-3 text-slate-400 font-medium">Código</th>
                  <th className="text-left px-3 py-3 text-slate-400 font-medium">Producto</th>
                  <th className="text-left px-3 py-3 text-slate-400 font-medium">Proveedor</th>
                  <th className="text-right px-3 py-3 text-slate-400 font-medium">Stock</th>
                  <th className="text-right px-3 py-3 text-slate-400 font-medium">Mín.</th>
                  <th className="text-right px-3 py-3 text-slate-400 font-medium" title={`Unidades vendidas en los últimos ${period} días`}>
                    Ventas ({period}d)
                  </th>
                  <th className="text-left px-3 py-3 text-slate-400 font-medium">Últ. entrada</th>
                  <th className="text-right px-3 py-3 text-slate-400 font-medium">Días</th>
                  {showAgotado && (
                    <th className="text-left px-3 py-3 text-slate-400 font-medium" title="Fecha en que quedó agotado (último movimiento de stock)">
                      Agotado desde
                    </th>
                  )}
                  {showValor && (
                    <th className="text-right px-3 py-3 text-slate-400 font-medium" title="Costo unitario + brecha (USD)">
                      Costo+brecha
                    </th>
                  )}
                  {showValor && (
                    <th className="text-right px-3 py-3 text-slate-400 font-medium" title="Stock × (costo + brecha)">
                      Valor stock
                    </th>
                  )}
                  <th className="text-left px-3 py-3 text-slate-400 font-medium">Estado</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={showValor ? 11 : showAgotado ? 10 : 9} className="text-center py-10 text-slate-500">
                      Sin artículos en este reporte
                    </td>
                  </tr>
                ) : (
                  filtered.map((it) => (
                    <tr key={it.productId} className="border-b border-slate-700/30 hover:bg-slate-800/40">
                      <td className="px-3 py-2.5 font-mono text-xs text-emerald-400">
                        <Link href={`/catalog/products/${encodeURIComponent(it.productCode)}`} className="hover:underline">
                          {it.productCode}
                        </Link>
                      </td>
                      <td className="px-3 py-2.5 text-white">{it.productName}</td>
                      <td className="px-3 py-2.5 text-slate-400 text-xs">{it.supplierName}</td>
                      <td className={`px-3 py-2.5 text-right font-mono ${it.currentStock <= it.minStock ? 'text-red-400' : 'text-slate-300'}`}>
                        {it.currentStock}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-500">{it.minStock}</td>
                      <td className={`px-3 py-2.5 text-right font-mono ${it.periodSales > 0 ? 'text-emerald-400' : 'text-slate-600'}`}>
                        {it.periodSales}
                      </td>
                      <td className="px-3 py-2.5 text-slate-400 text-xs">
                        {fmtDate(it.lastEntryDate)}
                        {it.lastEntrySource === 'CREATED' && <span className="text-slate-600"> (creado)</span>}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-300">{it.daysSinceEntry}</td>
                      {showAgotado && (
                        <td className="px-3 py-2.5 text-slate-300 text-xs whitespace-nowrap">
                          {it.outOfStockDate ? (
                            <>
                              {fmtDate(it.outOfStockDate)}
                              {it.daysOutOfStock != null && <span className="text-slate-600"> (hace {it.daysOutOfStock} d)</span>}
                            </>
                          ) : (
                            <span className="text-slate-600">—</span>
                          )}
                        </td>
                      )}
                      {showValor && <td className="px-3 py-2.5 text-right font-mono text-slate-400">${fmtUsd(it.costoConBrechaUsd)}</td>}
                      {showValor && (
                        <td className="px-3 py-2.5 text-right font-mono text-amber-400 font-semibold">
                          ${fmtUsd(it.inventoryValueBregaUsd)}
                        </td>
                      )}
                      <td className="px-3 py-2.5">
                        <div className="flex flex-wrap items-center gap-1">
                          {it.alerts.negativo && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded border bg-red-600/20 text-red-300 border-red-600/40 font-semibold">
                              Negativo
                            </span>
                          )}
                          {it.alerts.enTransito && (
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded border inline-flex items-center gap-1 ${
                                it.inTransit?.isOverdue
                                  ? 'bg-red-500/15 text-red-300 border-red-500/30 font-medium'
                                  : 'bg-sky-500/10 text-sky-300 border-sky-500/25'
                              }`}
                            >
                              En tránsito ({it.inTransit?.daysInTransit ?? 0}d)
                            </span>
                          )}
                          {it.alerts.agotado && !it.alerts.negativo && !it.alerts.enTransito && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded border bg-red-500/10 text-red-400 border-red-500/20">
                              Agotado
                            </span>
                          )}
                          {it.alerts.sinRotacion && (
                            <span className={`text-[10px] px-1.5 py-0.5 rounded border ${NIVEL_BADGE[it.alerts.sinRotacion].cls}`}>
                              {NIVEL_BADGE[it.alerts.sinRotacion].label}
                            </span>
                          )}
                          {it.alerts.exceso && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded border bg-amber-500/10 text-amber-400 border-amber-500/20">
                              Exceso
                            </span>
                          )}
                          {!it.alerts.agotado && !it.alerts.sinRotacion && it.alerts.bajoMinimo && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded border bg-yellow-500/10 text-yellow-400 border-yellow-500/20">
                              Bajo mínimo
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal: Sacar de pedido / Desactivar artículo */}
      {resolveTarget && (
        <div
          onClick={() => !resolving && setResolveTarget(null)}
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
        >
          <div onClick={(e) => e.stopPropagation()} className="card p-5 w-full max-w-md border-slate-700">
            <div className="flex items-start justify-between gap-3 mb-3">
              <div>
                <p className="text-xs font-mono text-emerald-400">
                  {resolveTarget.productCode}
                  {resolveTarget.supplierRef ? ` · ${resolveTarget.supplierRef}` : ''}
                </p>
                <h2 className="text-base font-semibold text-white mt-0.5">{resolveTarget.productName}</h2>
              </div>
              <button
                type="button"
                disabled={resolving}
                onClick={() => setResolveTarget(null)}
                className="text-slate-400 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            {resolveTarget.inTransit && (
              <div className="mb-4 rounded-lg bg-slate-900/60 border border-slate-700/60 p-3 text-xs text-slate-300 space-y-1">
                <div className="flex justify-between">
                  <span className="text-slate-500">Proveedor del pedido:</span>
                  <span className="font-medium text-white">{resolveTarget.inTransit.supplierName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Pedido en tránsito:</span>
                  <span className="font-mono text-sky-300">
                    {fmtQty(resolveTarget.inTransit.totalQtyOrdered)} uds
                    {resolveTarget.inTransit.orderCount > 1 ? ` (${resolveTarget.inTransit.orderCount} pedidos)` : ''}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Tiempo esperando:</span>
                  <span className={resolveTarget.inTransit.isOverdue ? 'text-red-400 font-semibold' : 'text-slate-200'}>
                    {resolveTarget.inTransit.daysInTransit} días (desde {fmtDate(resolveTarget.inTransit.oldestOrderedAt)})
                  </span>
                </div>
              </div>
            )}

            {/* Selector de acción */}
            <div className="grid grid-cols-2 gap-2 mb-4">
              <button
                type="button"
                onClick={() => setResolveAction('REMOVE_ORDER')}
                className={`p-2.5 rounded-lg border text-left transition-colors ${
                  resolveAction === 'REMOVE_ORDER'
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                    : 'bg-slate-800/60 border-slate-700 text-slate-400 hover:text-slate-200'
                }`}
              >
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <XCircle size={14} /> Solo sacar de pedido
                </div>
                <p className="text-[11px] opacity-80 mt-1">Quita el pedido y el artículo vuelve a Agotados.</p>
              </button>

              <button
                type="button"
                onClick={() => {
                  setResolveAction('REMOVE_ORDER_AND_DEACTIVATE');
                  if (!deactivateReason) setDeactivateReason('Proveedor confirmó que no llega más');
                }}
                className={`p-2.5 rounded-lg border text-left transition-colors ${
                  resolveAction === 'REMOVE_ORDER_AND_DEACTIVATE'
                    ? 'bg-red-500/15 border-red-500/40 text-red-200'
                    : 'bg-slate-800/60 border-slate-700 text-slate-400 hover:text-slate-200'
                }`}
              >
                <div className="text-xs font-semibold flex items-center gap-1.5">
                  <PowerOff size={14} /> Sacar y desactivar
                </div>
                <p className="text-[11px] opacity-80 mt-1">Quita el pedido y desactiva el artículo del catálogo.</p>
              </button>
            </div>

            {resolveAction === 'REMOVE_ORDER_AND_DEACTIVATE' && (
              <div className="mb-4">
                <label className="block text-xs text-slate-300 mb-1.5">Motivo de desactivación</label>
                <input
                  value={deactivateReason}
                  onChange={(e) => setDeactivateReason(e.target.value)}
                  maxLength={300}
                  placeholder="Ej: Proveedor confirmó que no llega más"
                  className="input-field w-full text-sm"
                />
                <div className="flex flex-wrap gap-1.5 mt-2">
                  {QUICK_DEACTIVATE_REASONS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setDeactivateReason(r)}
                      className="text-[11px] px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700"
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={resolving}
                onClick={() => setResolveTarget(null)}
                className="btn-secondary text-sm"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={resolving}
                onClick={confirmResolve}
                className={`px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 transition-colors disabled:opacity-50 ${
                  resolveAction === 'REMOVE_ORDER_AND_DEACTIVATE'
                    ? 'bg-red-600 hover:bg-red-500 text-white'
                    : 'bg-amber-600 hover:bg-amber-500 text-white'
                }`}
              >
                {resolving && <Loader2 size={15} className="animate-spin" />}
                {resolveAction === 'REMOVE_ORDER_AND_DEACTIVATE' ? 'Sacar y desactivar' : 'Sacar de pedido'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
