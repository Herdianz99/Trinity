'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  DollarSign, RotateCcw, TrendingUp, TrendingDown,
  AlertCircle, Loader2, RefreshCw, Calendar, ChevronDown, Package, PackageX,
  Wallet, ArrowUpRight, ArrowDownRight, CreditCard, Landmark, Banknote, HandCoins,
  Building2, PiggyBank, ClipboardCheck, UserPlus, Layers,
} from 'lucide-react';
import {
  AreaChart, Area, ComposedChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, Cell, PieChart, Pie,
} from 'recharts';
import { MetricsHelpButton } from '@/components/metrics-help-modal';
import { DASHBOARD_METRIC_KEYS } from '@/lib/metrics-help';

// ── Types ────────────────────────────────────────────────────────────────────

interface DashboardData {
  period: { from: string; to: string };
  sales: {
    totalUsd: number;
    totalBs: number;
    grossUsd: number;
    grossBs: number;
    invoiceCount: number;
    avgTicketUsd: number;
    vsLastPeriod: number | null;
    vsLastPeriodCount: number | null;
    vsLastPeriodAvgTicket: number | null;
  };
  returns: {
    totalUsd: number;
    count: number;
    vsLastPeriod: number | null;
  };
  salesBySeller: {
    sellerId: string;
    sellerName: string;
    sellerCode: string;
    totalUsd: number;
    returnsUsd: number;
    netUsd: number;
    invoiceCount: number;
    returnCount: number;
    pct: number;
  }[];
  topProducts: {
    productId: string;
    productCode: string;
    productName: string;
    unitsSold: number;
    totalUsd: number;
    category: string;
  }[];
  salesByCategory: {
    categoryName: string;
    totalUsd: number;
    pct: number;
    breakdown?: { categoryName: string; totalUsd: number; pct: number }[];
  }[];
  salesByFiscalType: {
    fiscalUsd: number;
    fiscalBs: number;
    fiscalCount: number;
    fiscalPct: number;
    nonFiscalUsd: number;
    nonFiscalBs: number;
    nonFiscalCount: number;
    nonFiscalPct: number;
    totalUsd: number;
  };
  cashSummary: {
    totalIncomeUsd: number;
    totalIncomeBs: number;
    totalExpensesUsd: number;
    totalExpensesBs: number;
    netUsd: number;
    netBs: number;
    byMethod: { methodName: string; totalUsd: number; totalBs: number }[];
  };
  expenses: {
    totalUsd: number;
    totalBs: number;
    byCategory: { categoryName: string; totalUsd: number }[];
    budget?: {
      yearMonth: string;
      prevYearMonth: string;
      isLocked: boolean;
      budgetUsd: number;
      profitCeilingUsd: number;
      growthReserveUsd: number;
      spentUsd: number;
      excludedSpentUsd: number;
      remainingBudgetUsd: number;
      overBudgetUsd: number;
      overProfitUsd: number;
      usedBudgetPct: number;
      alertLevel: 'OK' | 'NEAR_BUDGET' | 'OVER_BUDGET' | 'OVER_PROFIT';
      exceededCategoriesCount: number;
    } | null;
  };
  receivables: {
    totalPendingUsd: number;
    totalOverdueUsd: number;
    count: number;
    overdueCount: number;
    // Cobros DEL PERIODO mostrado (recibos de cobro POSTED), no el saldo pendiente.
    collectedUsd: number;
    collectedBs: number;
    collectedCount: number;
  };
  payables: {
    totalPendingUsd: number;
    totalOverdueUsd: number;
    count: number;
    overdueCount: number;
    commercialPendingUsd?: number;
    commercialCount?: number;
    financialPendingUsd?: number;
    financialOverdueUsd?: number;
    financialCount?: number;
    financialOverdueCount?: number;
    hasFinancialSuppliers?: boolean;
    // Pagos DEL PERIODO mostrado (recibos de pago POSTED), no el saldo pendiente.
    paidUsd: number;
    paidBs: number;
    paidCount: number;
    financialPaidUsd?: number;
    financialPaidBs?: number;
    financialPaidCount?: number;
  };
  salesTimeline: { label: string; totalUsd: number; count: number }[];
  financing: {
    casheaUsd: number;
    casheaBs: number;
    crediagroUsd: number;
    crediagroBs: number;
    vsCashea: number | null;
    vsCrediagro: number | null;
  };
  salesByType: {
    contadoUsd: number;
    contadoBs: number;
    contadoCount: number;
    creditoUsd: number;
    creditoBs: number;
    creditoCount: number;
    vsContado: number | null;
    vsCredito: number | null;
  };
  profit: {
    totalUsd: number;
    marginPct: number;
    withNoteIvaUsd: number;
    vsLastPeriod: number | null;
    differentialFund?: {
      generatedUsd: number;
      divisaDiscountUsd: number;
      netUsd: number;
      financialPaidUsd?: number;
      financialPaidCount?: number;
      remainingAfterFinancialUsd?: number;
    } | null;
  };
  groupSales: {
    totalUsd: number;
    totalBs: number;
    count: number;
    vsLastPeriod: number | null;
  };
  inventory: {
    stockout: {
      agotados: number;
      total: number;
      pct: number;
      sinPedir?: number;
      pctSinPedir?: number;
      enTransito?: number;
      enTransitoVencidos?: number;
    };
    countAccuracy: {
      d15: CountAccuracyWindow;
      d30: CountAccuracyWindow;
    };
    lowMargin?: {
      thresholdPct: number;
      total: number;
      withStock: number;
      totalEvaluated: number;
    } | null;
  };
  newCustomers: {
    count: number;
    purchasedCount: number;
    vsLastPeriod: number | null;
  };
  salesByBrecha: {
    conBrechaUsd: number;
    conBrechaBs: number;
    conBrechaPct: number;
    sinBrechaUsd: number;
    sinBrechaBs: number;
    sinBrechaPct: number;
    totalUsd: number;
  };
}

interface CountAccuracyWindow {
  counts: number;
  audited: number;
  matched: number;
  mismatches: number;
  pct: number | null;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function fmt(n: number): string {
  return n.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// Tasa BCV: siempre con 4 decimales (la tasa se guarda y opera con 4 decimales).
function fmt4(n: number): string {
  return n.toLocaleString('es-VE', { minimumFractionDigits: 4, maximumFractionDigits: 4 });
}

function fmtCompact(n: number): string {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1)}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return fmt(n);
}

function toLocalDateStr(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function periodLabel(from: string, to: string): string {
  const f = new Date(from);
  const t = new Date(to);
  const months = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  if (f.toDateString() === t.toDateString()) {
    return `${f.getDate()} ${months[f.getMonth()]} ${f.getFullYear()}`;
  }
  return `${f.getDate()} ${months[f.getMonth()]} - ${t.getDate()} ${months[t.getMonth()]} ${t.getFullYear()}`;
}

const PRODUCT_BAR_COLORS = ['#10b981', '#06b6d4', '#8b5cf6', '#f59e0b', '#ef4444'];
const CATEGORY_BAR_COLORS = ['#10b981', '#06b6d4', '#8b5cf6', '#f59e0b', '#ef4444', '#ec4899', '#3b82f6', '#eab308', '#64748b'];
// Fiscal = azul (SENIAT), No fiscal = ámbar.
const FISCAL_COLOR = '#3b82f6';
const NON_FISCAL_COLOR = '#f59e0b';
const BRECHA_COLOR = '#10b981';
const NO_BRECHA_COLOR = '#64748b';

// ── Component ────────────────────────────────────────────────────────────────

// El control de acceso por rol se hace en el server component (page.tsx): esta vista SOLO
// se renderiza para ADMIN/SUPERVISOR, asi que un vendedor/cajero nunca recibe estos totales.
export default function DashboardGerencialClient() {
  const now = new Date();
  const today = toLocalDateStr(now);

  const [period, setPeriod] = useState<'today' | 'week' | 'month' | 'custom'>('today');
  const [fromDate, setFromDate] = useState(today);
  const [toDate, setToDate] = useState(today);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  // Series ocultas en la grafica de ventas (toggle al hacer clic en la leyenda)
  const [hiddenSeries, setHiddenSeries] = useState<Record<string, boolean>>({});

  // Ventana del KPI de precisión de conteo (auditoría): 15 o 30 días.
  const [accWindow, setAccWindow] = useState<'d15' | 'd30'>('d30');
  // Desglose de "Otras" categorías (modal): null = cerrado.
  const [othersDetail, setOthersDetail] = useState<{ categoryName: string; totalUsd: number; pct: number }[] | null>(null);
  // Contexto de la instancia: nombre de la empresa (usuarios con varias empresas se
  // pierden en cual estan) y tasa BCV del dia (para tenerla siempre a la vista).
  const [companyName, setCompanyName] = useState('');
  const [todayRate, setTodayRate] = useState<{ rate: number; date: string; source: string } | null>(null);

  useEffect(() => { document.title = 'Dashboard | Trinity ERP'; }, []);

  // Empresa + tasa de hoy: se cargan una vez (no dependen del periodo del dashboard).
  useEffect(() => {
    fetch('/api/proxy/config')
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d?.companyName) setCompanyName(d.companyName); })
      .catch(() => {});
    fetch('/api/proxy/exchange-rate/today')
      .then(r => r.ok ? r.text() : '')
      .then(t => {
        if (t && t !== 'null') {
          try { const d = JSON.parse(t); if (d?.rate) setTodayRate(d); } catch {}
        }
      })
      .catch(() => {});
  }, []);

  // Calculate from/to based on period selection
  useEffect(() => {
    if (period === 'today') {
      setFromDate(today);
      setToDate(today);
    } else if (period === 'week') {
      const start = new Date(now);
      const day = start.getDay();
      start.setDate(start.getDate() - (day === 0 ? 6 : day - 1)); // Monday
      setFromDate(toLocalDateStr(start));
      setToDate(today);
    } else if (period === 'month') {
      setFromDate(toLocalDateStr(new Date(now.getFullYear(), now.getMonth(), 1)));
      setToDate(today);
    }
    // 'custom' doesn't auto-set
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period]);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/proxy/dashboard/gerencial?from=${fromDate}&to=${toDate}`);
      if (!res.ok) throw new Error('Error al cargar dashboard');
      const json = await res.json();
      setData(json);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // ── Period label text ───────────────────────────────────────────────────
  const periodLabelMap = { today: 'Hoy', week: 'Esta semana', month: 'Este mes', custom: 'Personalizado' };
  const dateLabel = data ? periodLabel(data.period.from, data.period.to) : '';

  // ── Render ──────────────────────────────────────────────────────────────

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-[1440px] mx-auto">
      {/* ═══ Header + Period Selector ═══ */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          {/* Contexto de instancia: empresa actual + tasa BCV del dia */}
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            {companyName && (
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                <Building2 size={13} className="text-emerald-400" />
                <span className="text-xs font-semibold uppercase tracking-wider text-emerald-300">{companyName}</span>
              </div>
            )}
            {todayRate && (
              <div
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700/50"
                title={`Tasa ${todayRate.source} · ${new Date(todayRate.date).toLocaleDateString('es-VE', { timeZone: 'UTC' })}`}
              >
                <DollarSign size={13} className="text-sky-400" />
                <span className="text-[11px] text-slate-400 uppercase tracking-wider">Tasa del día</span>
                <span className="text-xs font-semibold text-slate-100 tabular-nums">Bs {fmt4(todayRate.rate)}</span>
              </div>
            )}
          </div>
          <h1 className="text-2xl font-bold text-slate-100">Dashboard Gerencial</h1>
          {data && (
            <p className="text-sm text-slate-400 mt-0.5">
              Mostrando datos de: <span className="text-slate-200 font-medium">{periodLabelMap[period]}</span>, {dateLabel}
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {(['today', 'week', 'month'] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                period === p
                  ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/25'
                  : 'bg-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-700 border border-slate-700/50'
              }`}
            >
              {p === 'today' ? 'Hoy' : p === 'week' ? 'Esta semana' : 'Este mes'}
            </button>
          ))}
          <button
            onClick={() => setPeriod('custom')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1 ${
              period === 'custom'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/25'
                : 'bg-slate-800 text-slate-400 hover:text-slate-200 hover:bg-slate-700 border border-slate-700/50'
            }`}
          >
            <Calendar size={12} />
            Personalizado
          </button>

          <MetricsHelpButton metricKeys={DASHBOARD_METRIC_KEYS} small />

          {period === 'custom' && (
            <>
              <input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 w-[130px]" />
              <input type="date" value={toDate} onChange={e => setToDate(e.target.value)}
                className="bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 w-[130px]" />
            </>
          )}

          <button onClick={fetchData} disabled={loading}
            className="p-1.5 rounded-lg bg-slate-800 border border-slate-700/50 text-slate-400 hover:text-white hover:bg-slate-700 transition-colors disabled:opacity-50">
            {loading ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="px-4 py-3 rounded-xl border bg-red-500/10 border-red-500/30 text-red-400 flex items-center gap-2">
          <AlertCircle size={16} />
          <span className="text-sm">{error}</span>
          <button onClick={fetchData} className="ml-auto text-xs underline hover:text-red-300">Reintentar</button>
        </div>
      )}

      {/* Loading skeleton */}
      {loading && !data && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-5 animate-pulse">
              <div className="h-3 bg-slate-700 rounded w-20 mb-3" />
              <div className="h-8 bg-slate-700 rounded w-32 mb-2" />
              <div className="h-3 bg-slate-700 rounded w-16" />
            </div>
          ))}
        </div>
      )}

      {data && (
        <>
          {/* ═══ Row 1: KPI Cards ═══ */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <KpiCard
              icon={<DollarSign size={20} />}
              iconBg="bg-emerald-500/15 text-emerald-400"
              label="Ventas (neto)"
              value={`$${fmt(data.sales.totalUsd)}`}
              sub={<>Bs {fmt(data.sales.totalBs)} · <span className="text-emerald-400 font-semibold">{data.sales.invoiceCount} fact.</span>{data.sales.grossUsd > data.sales.totalUsd && <> · <span className="text-slate-500">bruto ${fmt(data.sales.grossUsd)}</span></>}</>}
              change={data.sales.vsLastPeriod}
              positiveIsGood
              href={`/sales/invoices?from=${fromDate}&to=${toDate}`}
            />
            <KpiCard
              icon={<PiggyBank size={20} />}
              iconBg="bg-lime-500/15 text-lime-400"
              label="Ganancia"
              value={`$${fmt(data.profit.totalUsd)}`}
              sub={
                <>
                  Margen {fmt(data.profit.marginPct)}% ·{' '}
                  <span className="text-purple-300 font-semibold">Prom. ${fmt(data.sales.avgTicketUsd)}</span>
                  <span className="block mt-0.5 text-[11px] text-slate-500">
                    Otros ingresos:{' '}
                    <span className="text-lime-300/80 font-semibold">
                      ${fmt(data.profit.withNoteIvaUsd ?? data.profit.totalUsd)}
                    </span>
                  </span>
                  {data.profit.differentialFund && (() => {
                    const df = data.profit.differentialFund;
                    const showFin =
                      Boolean(data.payables.hasFinancialSuppliers) ||
                      (df.financialPaidUsd ?? 0) > 0;
                    const finPaid = df.financialPaidUsd ?? 0;
                    const remaining = df.remainingAfterFinancialUsd ?? df.netUsd;
                    const tooltip = showFin
                      ? `Brecha generada: $${fmt(df.generatedUsd)} · Desc. divisa: -$${fmt(df.divisaDiscountUsd)} · Fondo neto: $${fmt(df.netUsd)} · Pagado CxP fin.: -$${fmt(finPaid)} (${df.financialPaidCount ?? 0}) · Restante: $${fmt(remaining)}`
                      : `Brecha generada: $${fmt(df.generatedUsd)} · Desc. divisa: -$${fmt(df.divisaDiscountUsd)}`;
                    return (
                      <span className="block mt-0.5 text-[11px] text-slate-500" title={tooltip}>
                        {showFin ? (
                          <>
                            Fondo dif.:{' '}
                            <span
                              className={
                                df.netUsd >= 0
                                  ? 'text-cyan-300/85 font-semibold'
                                  : 'text-rose-400 font-semibold'
                              }
                            >
                              ${fmt(df.netUsd)}
                            </span>
                            {' · '}Pagado fin.:{' '}
                            <span className="text-rose-300 font-semibold">
                              -${fmt(finPaid)}
                            </span>
                            <span className="block mt-0.5">
                              Restante fondo:{' '}
                              <span
                                className={
                                  remaining >= 0
                                    ? 'text-emerald-300 font-semibold'
                                    : 'text-rose-400 font-semibold'
                                }
                              >
                                ${fmt(remaining)}
                              </span>
                            </span>
                          </>
                        ) : (
                          <>
                            Fondo diferencial:{' '}
                            <span
                              className={
                                df.netUsd >= 0
                                  ? 'text-cyan-300/85 font-semibold'
                                  : 'text-rose-400 font-semibold'
                              }
                            >
                              ${fmt(df.netUsd)}
                            </span>
                          </>
                        )}
                      </span>
                    );
                  })()}
                </>
              }
              change={data.profit.vsLastPeriod}
              positiveIsGood
              href={`/reports/profit-margin?from=${fromDate}&to=${toDate}`}
            />
            <KpiCard
              icon={<Banknote size={20} />}
              iconBg="bg-green-500/15 text-green-400"
              label="Ventas de contado"
              value={`$${fmt(data.salesByType.contadoUsd)}`}
              sub={`${data.salesByType.contadoCount} fact. · Bs ${fmt(data.salesByType.contadoBs)}`}
              change={data.salesByType.vsContado}
              positiveIsGood
              href={`/sales/invoices?paymentType=CASH&from=${fromDate}&to=${toDate}`}
            />
            <KpiCard
              icon={<HandCoins size={20} />}
              iconBg="bg-amber-500/15 text-amber-400"
              label="Ventas a crédito"
              value={`$${fmt(data.salesByType.creditoUsd)}`}
              sub={`${data.salesByType.creditoCount} fact. · Bs ${fmt(data.salesByType.creditoBs)}`}
              change={data.salesByType.vsCredito}
              positiveIsGood
              href={`/sales/invoices?paymentType=CREDIT&from=${fromDate}&to=${toDate}`}
            />
            <KpiCard
              icon={<RotateCcw size={20} />}
              iconBg="bg-orange-500/15 text-orange-400"
              label="Devoluciones"
              value={`$${fmt(data.returns.totalUsd)}`}
              sub={`${data.returns.count} notas crédito`}
              change={data.returns.vsLastPeriod}
              positiveIsGood={false}
              href={`/credit-debit-notes?scope=sale&type=NCV&from=${fromDate}&to=${toDate}`}
            />
            <KpiCard
              icon={<Building2 size={20} />}
              iconBg="bg-indigo-500/15 text-indigo-400"
              label="Ventas del grupo"
              value={`$${fmt(data.groupSales.totalUsd)}`}
              sub={<>Bs {fmt(data.groupSales.totalBs)} · <span className="text-indigo-300 font-semibold">{data.groupSales.count} fact.</span></>}
              change={data.groupSales.vsLastPeriod}
              positiveIsGood
              href={`/sales/invoices?groupOnly=true&from=${fromDate}&to=${toDate}`}
            />
            <KpiCard
              icon={<CreditCard size={20} />}
              iconBg="bg-pink-500/15 text-pink-400"
              label="Cashea"
              value={`$${fmt(data.financing.casheaUsd)}`}
              sub={`Bs ${fmt(data.financing.casheaBs)}`}
              change={data.financing.vsCashea}
              positiveIsGood
              href={`/receivables?type=FINANCING_PLATFORM&from=${fromDate}&to=${toDate}`}
            />
            <KpiCard
              icon={<Landmark size={20} />}
              iconBg="bg-teal-500/15 text-teal-400"
              label="Crediagro"
              value={`$${fmt(data.financing.crediagroUsd)}`}
              sub={`Bs ${fmt(data.financing.crediagroBs)}`}
              change={data.financing.vsCrediagro}
              positiveIsGood
              href={`/receivables?type=FINANCING_PLATFORM&from=${fromDate}&to=${toDate}`}
            />
            {/* Panel ancho (llena la fila): Clientes nuevos + desglose compraron/sin comprar,
                cada segmento clickeable a la lista filtrada (purchased=true|false). */}
            {(() => {
              const nc = data.newCustomers;
              const notBought = nc.count - nc.purchasedCount;
              const pctBought = nc.count > 0 ? Math.round((nc.purchasedCount / nc.count) * 100) : 0;
              const baseUrl = `/sales/customers?createdFrom=${fromDate}&createdTo=${toDate}`;
              return (
                <div className="col-span-full bg-slate-800/50 border border-slate-700/50 rounded-xl p-5">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <div className="p-2 rounded-lg bg-sky-500/15 text-sky-400"><UserPlus size={20} /></div>
                      <span className="text-xs text-slate-400 font-medium uppercase tracking-wider">Clientes nuevos</span>
                    </div>
                    {nc.vsLastPeriod !== null && nc.vsLastPeriod !== 0 ? (
                      <span className={`text-xs font-medium flex items-center gap-0.5 ${nc.vsLastPeriod > 0 ? 'text-emerald-400' : 'text-red-400'}`}>
                        {nc.vsLastPeriod > 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                        {nc.vsLastPeriod > 0 ? '+' : ''}{nc.vsLastPeriod}%
                      </span>
                    ) : <span className="text-xs text-slate-600">--</span>}
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center gap-5">
                    <Link href={baseUrl} className="shrink-0 hover:opacity-80 transition-opacity">
                      <p className="text-4xl font-bold text-white tabular-nums leading-none">{nc.count}</p>
                      <p className="text-xs text-slate-500 mt-1">nuevos en el período</p>
                    </Link>
                    <div className="flex-1 min-w-0">
                      <div className="flex h-3 rounded-full overflow-hidden bg-slate-700/50">
                        <div className="bg-sky-500" style={{ width: `${pctBought}%` }} />
                        <div className="bg-slate-600" style={{ width: `${100 - pctBought}%` }} />
                      </div>
                      <div className="flex flex-wrap gap-2 mt-3">
                        <Link href={`${baseUrl}&purchased=true`}
                          className="flex-1 min-w-[150px] flex items-center gap-2 rounded-lg border border-slate-700/50 hover:border-sky-500/40 hover:bg-slate-800/80 px-3 py-2 transition-colors">
                          <span className="h-2.5 w-2.5 rounded-full bg-sky-500 shrink-0" />
                          <span className="text-sm font-semibold text-white tabular-nums">{nc.purchasedCount}</span>
                          <span className="text-xs text-slate-400">compraron ({pctBought}%)</span>
                        </Link>
                        <Link href={`${baseUrl}&purchased=false`}
                          className="flex-1 min-w-[150px] flex items-center gap-2 rounded-lg border border-slate-700/50 hover:border-sky-500/40 hover:bg-slate-800/80 px-3 py-2 transition-colors">
                          <span className="h-2.5 w-2.5 rounded-full bg-slate-500 shrink-0" />
                          <span className="text-sm font-semibold text-white tabular-nums">{notBought}</span>
                          <span className="text-xs text-slate-400">sin comprar ({100 - pctBought}%)</span>
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* ═══ Indicadores de inventario (Compras + Auditoría) ═══ */}
          {data.inventory && (
            <div className={`grid grid-cols-1 ${data.inventory.lowMargin ? 'sm:grid-cols-3' : 'sm:grid-cols-2'} gap-4`}>
              {/* Quiebre de inventario (Compras) */}
              <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-5 transition-colors hover:border-amber-500/40 hover:bg-slate-800/80">
                <Link href="/inventory/alerts" className="block">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs text-slate-400 font-medium uppercase tracking-wider">Quiebre de inventario</span>
                    <div className="p-2 rounded-lg bg-amber-500/15 text-amber-400"><PackageX size={20} /></div>
                  </div>
                  <p className={`text-2xl font-bold tabular-nums mb-1 ${
                    data.inventory.stockout.pct >= 30 ? 'text-red-400' : data.inventory.stockout.pct >= 15 ? 'text-amber-400' : 'text-emerald-400'
                  }`}>
                    {data.inventory.stockout.pct}%
                  </p>
                  <p className="text-xs text-slate-500">
                    {data.inventory.stockout.agotados.toLocaleString()} agotados de {data.inventory.stockout.total.toLocaleString()} artículos
                  </p>
                </Link>
                {typeof data.inventory.stockout.enTransito === 'number' && (
                  <div className="mt-2 pt-2 border-t border-slate-700/50 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                    <Link href="/inventory/alerts?report=agotados" className="text-slate-300 hover:text-white transition-colors">
                      <span className="font-semibold tabular-nums">{(data.inventory.stockout.sinPedir ?? 0).toLocaleString()}</span> sin pedir ({data.inventory.stockout.pctSinPedir ?? 0}%)
                    </Link>
                    <span className="text-slate-600">·</span>
                    <Link href="/inventory/alerts?report=en-transito" className="text-sky-400 hover:text-sky-300 transition-colors">
                      <span className="font-semibold tabular-nums">{data.inventory.stockout.enTransito.toLocaleString()}</span> en tránsito
                    </Link>
                    {(data.inventory.stockout.enTransitoVencidos ?? 0) > 0 && (
                      <Link
                        href="/inventory/alerts?report=en-transito&overdue=1"
                        className="ml-auto px-1.5 py-0.5 rounded bg-red-500/15 border border-red-500/30 text-red-300 hover:bg-red-500/25 font-medium tabular-nums transition-colors"
                        title="Artículos en tránsito con 30 días o más sin llegar"
                      >
                        {data.inventory.stockout.enTransitoVencidos} con +30d
                      </Link>
                    )}
                  </div>
                )}
              </div>

              {/* Precisión de conteo (Auditoría) con selector 15/30 días */}
              <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-5">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs text-slate-400 font-medium uppercase tracking-wider">Precisión de conteo</span>
                  <div className="flex items-center gap-2">
                    <div className="flex rounded-lg bg-slate-700/50 p-0.5 text-[11px] font-medium">
                      {(['d15', 'd30'] as const).map((w) => (
                        <button
                          key={w}
                          onClick={() => setAccWindow(w)}
                          className={`px-2 py-0.5 rounded-md transition-colors ${
                            accWindow === w ? 'bg-slate-600 text-white' : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {w === 'd15' ? '15d' : '30d'}
                        </button>
                      ))}
                    </div>
                    <div className="p-2 rounded-lg bg-sky-500/15 text-sky-400"><ClipboardCheck size={20} /></div>
                  </div>
                </div>
                {data.inventory.countAccuracy[accWindow].pct === null ? (
                  <>
                    <p className="text-2xl font-bold text-slate-500 tabular-nums mb-1">—</p>
                    <span className="text-xs text-slate-500">Sin conteos aprobados en {accWindow === 'd15' ? '15' : '30'} días</span>
                  </>
                ) : (
                  <>
                    <p className={`text-2xl font-bold tabular-nums mb-1 ${
                      (data.inventory.countAccuracy[accWindow].pct ?? 0) >= 95 ? 'text-emerald-400'
                        : (data.inventory.countAccuracy[accWindow].pct ?? 0) >= 85 ? 'text-amber-400' : 'text-red-400'
                    }`}>
                      {data.inventory.countAccuracy[accWindow].pct}%
                    </p>
                    <span className="text-xs text-slate-500">
                      {data.inventory.countAccuracy[accWindow].matched.toLocaleString()} de {data.inventory.countAccuracy[accWindow].audited.toLocaleString()} ítems ·{' '}
                      {data.inventory.countAccuracy[accWindow].counts} conteo{data.inventory.countAccuracy[accWindow].counts !== 1 ? 's' : ''}
                    </span>
                  </>
                )}
              </div>

              {/* Utilidad bajo mínimo (opt-in si minGananciaAlertPct > 0 en /config) */}
              {data.inventory.lowMargin && (() => {
                const lm = data.inventory.lowMargin!;
                const withoutStock = Math.max(0, lm.total - lm.withStock);
                return (
                  <Link
                    href="/catalog/price-adjustment?lowMargin=1"
                    className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-5 block cursor-pointer transition-colors hover:border-rose-500/40 hover:bg-slate-800/80"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-xs text-slate-400 font-medium uppercase tracking-wider">
                        Utilidad &lt; {lm.thresholdPct}%
                      </span>
                      <div className={`p-2 rounded-lg ${
                        lm.total === 0
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : lm.withStock > 0
                            ? 'bg-rose-500/15 text-rose-400'
                            : 'bg-amber-500/15 text-amber-400'
                      }`}>
                        <TrendingDown size={20} />
                      </div>
                    </div>
                    <p className={`text-2xl font-bold tabular-nums mb-1 ${
                      lm.total === 0 ? 'text-emerald-400' : lm.withStock > 0 ? 'text-rose-400' : 'text-amber-400'
                    }`}>
                      {lm.total.toLocaleString()}
                    </p>
                    <span className="text-xs text-slate-500">
                      {lm.total === 0
                        ? `Todos los ${lm.totalEvaluated.toLocaleString()} artículos cumplen el mínimo`
                        : `${lm.withStock.toLocaleString()} con stock · ${withoutStock.toLocaleString()} agotados`}
                    </span>
                  </Link>
                );
              })()}
            </div>
          )}

          {/* ═══ Row 2: CxC + CxP ═══ */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Link href="/receivables" className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-5 block cursor-pointer transition-colors hover:border-emerald-500/40 hover:bg-slate-800/80">
              <div className="flex items-center gap-2 mb-3">
                <div className="p-1.5 rounded-lg bg-cyan-500/15">
                  <ArrowUpRight size={16} className="text-cyan-400" />
                </div>
                <h3 className="text-sm font-semibold text-slate-300">Cuentas por Cobrar</h3>
                <span className="ml-auto text-[10px] px-2 py-0.5 rounded-full bg-slate-700/60 text-slate-400 font-medium">TIEMPO REAL</span>
              </div>
              <p className="text-2xl font-bold text-white tabular-nums">${fmt(data.receivables.totalPendingUsd)}</p>
              <div className="flex items-center gap-3 mt-2">
                <span className="text-xs text-slate-400">{data.receivables.count} documentos</span>
                {data.receivables.overdueCount > 0 && (
                  <span className="text-xs text-red-400 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />
                    ${fmt(data.receivables.totalOverdueUsd)} vencidas ({data.receivables.overdueCount})
                  </span>
                )}
              </div>
              {/* Monto COBRADO en el periodo mostrado (recibos de cobro), aparte del saldo por cobrar. */}
              <div className="mt-3 pt-3 border-t border-slate-700/50">
                <span className="text-xs text-slate-400">Cobrado en el periodo</span>
                <p className="text-sm font-semibold text-emerald-400 tabular-nums mt-0.5">
                  ${fmt(data.receivables.collectedUsd)}
                  <span className="text-slate-500 font-normal"> · Bs {fmt(data.receivables.collectedBs)}</span>
                </p>
                <span className="text-[11px] text-slate-500">{data.receivables.collectedCount} recibo{data.receivables.collectedCount !== 1 ? 's' : ''} de cobro</span>
              </div>
            </Link>

            <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-5 transition-colors hover:border-emerald-500/40 hover:bg-slate-800/80">
              <Link href="/payables" className="block">
                <div className="flex items-center gap-2 mb-3">
                  <div className="p-1.5 rounded-lg bg-rose-500/15">
                    <ArrowDownRight size={16} className="text-rose-400" />
                  </div>
                  <h3 className="text-sm font-semibold text-slate-300">Cuentas por Pagar</h3>
                  <span className="ml-auto text-[10px] px-2 py-0.5 rounded-full bg-slate-700/60 text-slate-400 font-medium">TIEMPO REAL</span>
                </div>
                <p className="text-2xl font-bold text-white tabular-nums">${fmt(data.payables.totalPendingUsd)}</p>
                <div className="flex items-center gap-3 mt-2">
                  <span className="text-xs text-slate-400">{data.payables.count} documentos</span>
                  {data.payables.overdueCount > 0 && (
                    <span className="text-xs text-red-400 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />
                      ${fmt(data.payables.totalOverdueUsd)} vencidas ({data.payables.overdueCount})
                    </span>
                  )}
                </div>
              </Link>
              {/* Desglose Comerciales vs. Financieras cuando hay proveedores financieros */}
              {(data.payables.hasFinancialSuppliers || (data.payables.financialCount ?? 0) > 0) && (
                <div className="mt-2.5 pt-2.5 border-t border-slate-700/40 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  <Link
                    href="/payables?financial=false"
                    className="text-slate-300 hover:text-white transition-colors tabular-nums"
                  >
                    Comerciales:{' '}
                    <span className="font-semibold">${fmt(data.payables.commercialPendingUsd ?? 0)}</span>{' '}
                    <span className="text-slate-500">({data.payables.commercialCount ?? 0})</span>
                  </Link>
                  <span className="text-slate-600">·</span>
                  <Link
                    href="/payables?financial=true"
                    className="text-cyan-300 hover:text-cyan-200 transition-colors tabular-nums"
                    title={
                      (data.payables.financialOverdueCount ?? 0) > 0
                        ? `Incluye $${fmt(data.payables.financialOverdueUsd ?? 0)} vencidas (${data.payables.financialOverdueCount})`
                        : 'Ver cuentas por pagar financieras'
                    }
                  >
                    Financieras:{' '}
                    <span className="font-semibold">${fmt(data.payables.financialPendingUsd ?? 0)}</span>{' '}
                    <span className="text-cyan-400/70">({data.payables.financialCount ?? 0})</span>
                  </Link>
                </div>
              )}
              {/* Monto PAGADO en el periodo mostrado (recibos de pago), aparte del saldo por pagar. */}
              <Link href="/payables" className="block mt-3 pt-3 border-t border-slate-700/50">
                <span className="text-xs text-slate-400">Pagado en el periodo</span>
                <p className="text-sm font-semibold text-rose-400 tabular-nums mt-0.5">
                  ${fmt(data.payables.paidUsd)}
                  <span className="text-slate-500 font-normal"> · Bs {fmt(data.payables.paidBs)}</span>
                </p>
                <span className="text-[11px] text-slate-500">
                  {data.payables.paidCount} recibo{data.payables.paidCount !== 1 ? 's' : ''} de pago
                  {(data.payables.financialPaidUsd ?? 0) > 0 && (
                    <span className="text-cyan-300/85">
                      {' '}· Financieras: ${fmt(data.payables.financialPaidUsd ?? 0)} ({data.payables.financialPaidCount ?? 0})
                    </span>
                  )}
                </span>
              </Link>
            </div>
          </div>

          {/* ═══ Row 3: Sales Chart + Sellers ═══ */}
          <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
            {/* Sales timeline chart */}
            <div className="lg:col-span-3 bg-slate-800/50 border border-slate-700/50 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-slate-300 mb-4">
                Ventas (USD) y N° de facturas {period === 'today' ? 'por hora' : 'por día'}
              </h3>
              {data.salesTimeline.length > 0 && data.salesTimeline.some(t => t.totalUsd > 0) ? (
                <ResponsiveContainer width="100%" height={220}>
                  <ComposedChart data={data.salesTimeline} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10b981" stopOpacity={0.3} />
                        <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                    <XAxis dataKey="label" tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={{ stroke: '#475569' }} tickLine={false} />
                    <YAxis yAxisId="left" tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${fmtCompact(Number(v))}`} />
                    <YAxis yAxisId="right" orientation="right" allowDecimals={false} tick={{ fill: '#f59e0b', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{ background: '#1e293b', border: '1px solid #475569', borderRadius: 8, fontSize: 12 }}
                      labelStyle={{ color: '#94a3b8' }}
                      formatter={(v: any, name: any) => name === 'Facturas' ? [`${v}`, 'Facturas'] : [`$${fmt(Number(v) || 0)}`, 'Ventas']}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: 11, cursor: 'pointer' }}
                      onClick={(e: any) => {
                        const key = e?.dataKey;
                        if (key) setHiddenSeries(prev => ({ ...prev, [key]: !prev[key] }));
                      }}
                      formatter={(value: any, entry: any) => (
                        <span style={{
                          color: hiddenSeries[entry?.dataKey] ? '#64748b' : '#cbd5e1',
                          textDecoration: hiddenSeries[entry?.dataKey] ? 'line-through' : 'none',
                        }}>{value}</span>
                      )}
                    />
                    <Area yAxisId="left" type="monotone" dataKey="totalUsd" name="Ventas" stroke="#10b981" strokeWidth={2} fill="url(#salesGrad)" hide={!!hiddenSeries.totalUsd} />
                    <Line yAxisId="right" type="monotone" dataKey="count" name="Facturas" stroke="#f59e0b" strokeWidth={2} dot={false} hide={!!hiddenSeries.count} />
                  </ComposedChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-[220px] flex items-center justify-center text-slate-500 text-sm">
                  Sin ventas en este período
                </div>
              )}
            </div>

            {/* Sellers table */}
            <div className="lg:col-span-2 bg-slate-800/50 border border-slate-700/50 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-slate-300 mb-4">Ventas por Vendedor</h3>
              {data.salesBySeller.length > 0 ? (
                <div className="space-y-3">
                  {data.salesBySeller.map((s) => {
                    // "Sin vendedor" no tiene filtro en /sales/invoices: queda sin enlace.
                    const linkable = s.sellerId !== '__no_seller__';
                    const body = (
                      <>
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-2">
                          <span className={`text-xs font-medium truncate max-w-[120px] ${linkable ? 'text-slate-300 group-hover:text-emerald-300' : 'text-slate-300'}`}>{s.sellerName}</span>
                          <span className="text-[10px] text-slate-500">{s.invoiceCount} fact.</span>
                        </div>
                        <div className="text-right leading-tight">
                          <span className="text-xs text-white font-mono font-semibold tabular-nums">${fmt(s.totalUsd)}</span>
                          {s.returnsUsd > 0 && (
                            <span className="block text-[10px] text-orange-400 font-mono tabular-nums">
                              − ${fmt(s.returnsUsd)} devol.{s.returnCount > 0 ? ` (${s.returnCount})` : ''}
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="h-1.5 bg-slate-700/60 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-emerald-500 to-emerald-400 rounded-full transition-all duration-500"
                          style={{ width: `${Math.max(s.pct, 2)}%` }}
                        />
                      </div>
                      <p className="text-[10px] text-slate-500 mt-0.5 text-right">{s.pct}%</p>
                      </>
                    );
                    return linkable ? (
                      <Link
                        key={s.sellerId}
                        href={`/sales/invoices?sellerId=${s.sellerId}&from=${fromDate}&to=${toDate}`}
                        title={`Ver las facturas de ${s.sellerName} en este período`}
                        className="block -mx-2 px-2 py-1 rounded-lg hover:bg-slate-700/40 transition-colors group"
                      >
                        {body}
                      </Link>
                    ) : (
                      <div key={s.sellerId} className="-mx-2 px-2 py-1">{body}</div>
                    );
                  })}
                </div>
              ) : (
                <div className="h-[200px] flex items-center justify-center text-slate-500 text-sm">
                  Sin ventas por vendedor
                </div>
              )}
            </div>
          </div>

          {/* ═══ Row 4: Top Products + Cash Summary ═══ */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Top 5 Products */}
            <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
                <Package size={14} className="text-slate-500" />
                Top 5 Productos
              </h3>
              {data.topProducts.length > 0 ? (
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={data.topProducts} layout="vertical" margin={{ top: 0, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" horizontal={false} />
                    <XAxis type="number" tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${fmtCompact(Number(v))}`} />
                    <YAxis dataKey="productName" type="category" width={120} tick={{ fill: '#cbd5e1', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{ background: '#1e293b', border: '1px solid #475569', borderRadius: 8, fontSize: 12 }}
                      formatter={(v: any, _: any, props: any) => [`$${fmt(Number(v) || 0)} (${props.payload?.unitsSold ?? 0} uds)`, 'Ventas']}
                    />
                    <Bar dataKey="totalUsd" radius={[0, 4, 4, 0]} barSize={20}>
                      {data.topProducts.map((_, i) => (
                        <Cell key={i} fill={PRODUCT_BAR_COLORS[i % PRODUCT_BAR_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-[200px] flex items-center justify-center text-slate-500 text-sm">
                  Sin productos vendidos
                </div>
              )}
            </div>

            {/* Cash Summary */}
            <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
                <Wallet size={14} className="text-slate-500" />
                Resumen de Caja
              </h3>
              <div className="grid grid-cols-3 gap-3 mb-4">
                <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-3 text-center">
                  <p className="text-[10px] text-emerald-400/80 uppercase font-medium mb-1">Ingresos</p>
                  <p className="text-sm font-bold text-emerald-400 tabular-nums">${fmtCompact(data.cashSummary.totalIncomeUsd)}</p>
                  <p className="text-[10px] text-slate-500 tabular-nums">Bs {fmtCompact(data.cashSummary.totalIncomeBs)}</p>
                </div>
                <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3 text-center">
                  <p className="text-[10px] text-red-400/80 uppercase font-medium mb-1">Egresos</p>
                  <p className="text-sm font-bold text-red-400 tabular-nums">${fmtCompact(data.cashSummary.totalExpensesUsd)}</p>
                  <p className="text-[10px] text-slate-500 tabular-nums">Bs {fmtCompact(data.cashSummary.totalExpensesBs)}</p>
                </div>
                <div className={`border rounded-lg p-3 text-center ${
                  data.cashSummary.netUsd >= 0
                    ? 'bg-blue-500/10 border-blue-500/20'
                    : 'bg-orange-500/10 border-orange-500/20'
                }`}>
                  <p className={`text-[10px] uppercase font-medium mb-1 ${data.cashSummary.netUsd >= 0 ? 'text-blue-400/80' : 'text-orange-400/80'}`}>
                    Neto
                  </p>
                  <p className={`text-sm font-bold tabular-nums ${data.cashSummary.netUsd >= 0 ? 'text-blue-400' : 'text-orange-400'}`}>
                    ${fmtCompact(data.cashSummary.netUsd)}
                  </p>
                  <p className="text-[10px] text-slate-500 tabular-nums">Bs {fmtCompact(data.cashSummary.netBs)}</p>
                </div>
              </div>
              {/* By method */}
              {data.cashSummary.byMethod.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[10px] text-slate-500 uppercase font-medium">Por método</p>
                  {data.cashSummary.byMethod.map((m) => (
                    <div key={m.methodName} className="flex items-center justify-between py-1 border-b border-slate-700/30 last:border-0">
                      <span className="text-xs text-slate-400">{m.methodName}</span>
                      <span className="text-right">
                        <span className={`block text-xs font-mono tabular-nums ${m.totalUsd < 0 ? 'text-red-400' : 'text-white'}`}>${fmt(m.totalUsd)}</span>
                        <span className="block text-[10px] font-mono text-slate-500 tabular-nums">Bs {fmt(m.totalBs)}</span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
              {data.cashSummary.byMethod.length === 0 && data.cashSummary.totalIncomeUsd === 0 && (
                <div className="text-center text-slate-500 text-sm py-4">Sin movimientos</div>
              )}
            </div>
          </div>

          {/* ═══ Row 5: Ventas por Categoría + Fiscal vs No Fiscal ═══ */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Ventas por categoría */}
            <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
                <Package size={14} className="text-slate-500" />
                Ventas por Categoría
              </h3>
              {data.salesByCategory.length > 0 ? (
                <>
                  <ResponsiveContainer width="100%" height={Math.max(200, data.salesByCategory.length * 32)}>
                    <BarChart data={data.salesByCategory} layout="vertical" margin={{ top: 0, right: 10, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" horizontal={false} />
                      <XAxis type="number" tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${fmtCompact(Number(v))}`} />
                      <YAxis dataKey="categoryName" type="category" width={120} tick={{ fill: '#cbd5e1', fontSize: 10 }} axisLine={false} tickLine={false} />
                      <Tooltip
                        cursor={{ fill: '#334155', fillOpacity: 0.3 }}
                        contentStyle={{ background: '#1e293b', border: '1px solid #475569', borderRadius: 8, fontSize: 12 }}
                        labelStyle={{ color: '#ffffff', fontWeight: 600 }}
                        itemStyle={{ color: '#ffffff' }}
                        formatter={(v: any, _: any, props: any) => [`$${fmt(Number(v) || 0)} (${props.payload?.pct ?? 0}%)`, 'Ventas']}
                      />
                      <Bar
                        dataKey="totalUsd"
                        radius={[0, 4, 4, 0]}
                        barSize={20}
                        onClick={(d: any) => { if (d?.breakdown) setOthersDetail(d.breakdown); }}
                      >
                        {data.salesByCategory.map((c, i) => (
                          <Cell
                            key={i}
                            fill={c.categoryName === 'Otras' ? '#64748b' : CATEGORY_BAR_COLORS[i % CATEGORY_BAR_COLORS.length]}
                            cursor={c.breakdown ? 'pointer' : 'default'}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                  {data.salesByCategory.some(c => c.breakdown) && (
                    <p className="text-[10px] text-slate-500 mt-2 text-center">
                      Haz clic en la barra <span className="text-slate-400 font-medium">«Otras»</span> para ver el detalle
                    </p>
                  )}
                </>
              ) : (
                <div className="h-[200px] flex items-center justify-center text-slate-500 text-sm">
                  Sin ventas en este período
                </div>
              )}
            </div>

            {/* Fiscal vs No Fiscal */}
            <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
                <Landmark size={14} className="text-slate-500" />
                Ventas Fiscales vs No Fiscales
              </h3>
              {data.salesByFiscalType.totalUsd > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart>
                      <Pie
                        data={[
                          { name: 'Fiscal', value: data.salesByFiscalType.fiscalUsd, pct: data.salesByFiscalType.fiscalPct },
                          { name: 'No Fiscal', value: data.salesByFiscalType.nonFiscalUsd, pct: data.salesByFiscalType.nonFiscalPct },
                        ]}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={45}
                        outerRadius={80}
                        paddingAngle={2}
                        stroke="none"
                      >
                        <Cell fill={FISCAL_COLOR} />
                        <Cell fill={NON_FISCAL_COLOR} />
                      </Pie>
                      <Tooltip
                        contentStyle={{ background: '#1e293b', border: '1px solid #475569', borderRadius: 8, fontSize: 12 }}
                        labelStyle={{ color: '#ffffff', fontWeight: 600 }}
                        itemStyle={{ color: '#ffffff' }}
                        formatter={(v: any, _: any, props: any) => [`$${fmt(Number(v) || 0)} (${props.payload?.pct ?? 0}%)`, props.payload?.name]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="space-y-3">
                    <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-3">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="w-2.5 h-2.5 rounded-sm" style={{ background: FISCAL_COLOR }} />
                        <span className="text-xs text-slate-300 font-medium">Fiscal</span>
                        <span className="text-xs text-blue-400 font-semibold ml-auto">{data.salesByFiscalType.fiscalPct}%</span>
                      </div>
                      <p className="text-lg font-bold text-white tabular-nums">${fmt(data.salesByFiscalType.fiscalUsd)}</p>
                      <p className="text-[10px] text-slate-500 tabular-nums">Bs {fmt(data.salesByFiscalType.fiscalBs)} · {data.salesByFiscalType.fiscalCount} fact.</p>
                    </div>
                    <div className="bg-amber-500/10 border border-amber-500/20 rounded-lg p-3">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="w-2.5 h-2.5 rounded-sm" style={{ background: NON_FISCAL_COLOR }} />
                        <span className="text-xs text-slate-300 font-medium">No Fiscal</span>
                        <span className="text-xs text-amber-400 font-semibold ml-auto">{data.salesByFiscalType.nonFiscalPct}%</span>
                      </div>
                      <p className="text-lg font-bold text-white tabular-nums">${fmt(data.salesByFiscalType.nonFiscalUsd)}</p>
                      <p className="text-[10px] text-slate-500 tabular-nums">Bs {fmt(data.salesByFiscalType.nonFiscalBs)} · {data.salesByFiscalType.nonFiscalCount} fact.</p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="h-[200px] flex items-center justify-center text-slate-500 text-sm">
                  Sin ventas en este período
                </div>
              )}
            </div>
          </div>

          {/* ═══ Row 5b: Ventas con brecha vs sin brecha ═══ */}
          <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-5">
            <h3 className="text-sm font-semibold text-slate-300 mb-4 flex items-center gap-2">
              <Layers size={14} className="text-slate-500" />
              Ventas con Brecha vs sin Brecha
            </h3>
            {data.salesByBrecha.totalUsd > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <ResponsiveContainer width="100%" height={200}>
                  <PieChart>
                    <Pie
                      data={[
                        { name: 'Con brecha', value: data.salesByBrecha.conBrechaUsd, pct: data.salesByBrecha.conBrechaPct },
                        { name: 'Sin brecha', value: data.salesByBrecha.sinBrechaUsd, pct: data.salesByBrecha.sinBrechaPct },
                      ]}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={80}
                      paddingAngle={2}
                      stroke="none"
                    >
                      <Cell fill={BRECHA_COLOR} />
                      <Cell fill={NO_BRECHA_COLOR} />
                    </Pie>
                    <Tooltip
                      contentStyle={{ background: '#1e293b', border: '1px solid #475569', borderRadius: 8, fontSize: 12 }}
                      labelStyle={{ color: '#ffffff', fontWeight: 600 }}
                      itemStyle={{ color: '#ffffff' }}
                      formatter={(v: any, _: any, props: any) => [`$${fmt(Number(v) || 0)} (${props.payload?.pct ?? 0}%)`, props.payload?.name]}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="space-y-3">
                  <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="w-2.5 h-2.5 rounded-sm" style={{ background: BRECHA_COLOR }} />
                      <span className="text-xs text-slate-300 font-medium">Con brecha</span>
                      <span className="text-xs text-emerald-400 font-semibold ml-auto">{data.salesByBrecha.conBrechaPct}%</span>
                    </div>
                    <p className="text-lg font-bold text-white tabular-nums">${fmt(data.salesByBrecha.conBrechaUsd)}</p>
                    <p className="text-[10px] text-slate-500 tabular-nums">Bs {fmt(data.salesByBrecha.conBrechaBs)}</p>
                  </div>
                  <div className="bg-slate-500/10 border border-slate-500/20 rounded-lg p-3">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="w-2.5 h-2.5 rounded-sm" style={{ background: NO_BRECHA_COLOR }} />
                      <span className="text-xs text-slate-300 font-medium">Sin brecha</span>
                      <span className="text-xs text-slate-400 font-semibold ml-auto">{data.salesByBrecha.sinBrechaPct}%</span>
                    </div>
                    <p className="text-lg font-bold text-white tabular-nums">${fmt(data.salesByBrecha.sinBrechaUsd)}</p>
                    <p className="text-[10px] text-slate-500 tabular-nums">Bs {fmt(data.salesByBrecha.sinBrechaBs)}</p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="h-[200px] flex items-center justify-center text-slate-500 text-sm">
                Sin ventas en este período
              </div>
            )}
          </div>

          {/* ═══ Row 6: Expenses ═══ */}
          <div className="bg-slate-800/50 border border-slate-700/50 rounded-xl p-5">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <h3 className="text-sm font-semibold text-slate-300">Gastos del Período</h3>
              {data.expenses.budget && (() => {
                const eb = data.expenses.budget!;
                const badgeClass =
                  eb.alertLevel === 'OVER_PROFIT'
                    ? 'bg-red-500/20 border-red-500/40 text-red-300 hover:bg-red-500/30'
                    : eb.alertLevel === 'OVER_BUDGET'
                    ? 'bg-orange-500/20 border-orange-500/40 text-orange-300 hover:bg-orange-500/30'
                    : eb.alertLevel === 'NEAR_BUDGET'
                    ? 'bg-amber-500/20 border-amber-500/40 text-amber-300 hover:bg-amber-500/30'
                    : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25';
                const statusText =
                  eb.alertLevel === 'OVER_PROFIT'
                    ? `Alerta 2: superó ganancia ant. (+$${fmt(eb.overProfitUsd)})`
                    : eb.alertLevel === 'OVER_BUDGET'
                    ? `Alerta 1: excedió presupuesto (+$${fmt(eb.overBudgetUsd)})`
                    : `Presup. mes: ${fmt(eb.usedBudgetPct)}% ($${fmt(eb.spentUsd)} / $${fmt(eb.budgetUsd)})`;
                return (
                  <Link
                    href="/expenses/budget"
                    className={`text-xs font-medium px-2.5 py-1 rounded-lg border transition-colors tabular-nums ${badgeClass}`}
                    title={`Presupuesto ${eb.yearMonth} (techo gastos $${fmt(eb.budgetUsd)} · techo ganancia ant. $${fmt(eb.profitCeilingUsd)})`}
                  >
                    {statusText}
                  </Link>
                );
              })()}
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Summary */}
              <div>
                <div className="flex items-baseline gap-3 mb-4">
                  <p className="text-2xl font-bold text-white tabular-nums">${fmt(data.expenses.totalUsd)}</p>
                  <p className="text-sm text-slate-500 tabular-nums">Bs {fmt(data.expenses.totalBs)}</p>
                </div>
                {data.expenses.byCategory.length > 0 ? (
                  <div className="space-y-2">
                    {data.expenses.byCategory.map((cat) => {
                      const pct = data.expenses.totalUsd > 0 ? (cat.totalUsd / data.expenses.totalUsd) * 100 : 0;
                      return (
                        <div key={cat.categoryName}>
                          <div className="flex items-center justify-between mb-0.5">
                            <span className="text-xs text-slate-400">{cat.categoryName}</span>
                            <span className="text-xs text-white font-mono tabular-nums">${fmt(cat.totalUsd)}</span>
                          </div>
                          <div className="h-1 bg-slate-700/60 rounded-full overflow-hidden">
                            <div className="h-full bg-orange-500/70 rounded-full" style={{ width: `${Math.max(pct, 2)}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">Sin gastos registrados</p>
                )}
              </div>

              {/* Ingresos vs Gastos comparison */}
              <div>
                <p className="text-xs text-slate-500 uppercase font-medium mb-3">Ingresos vs Gastos</p>
                <ResponsiveContainer width="100%" height={160}>
                  <BarChart data={[
                    { name: 'Ingresos', value: data.cashSummary.totalIncomeUsd },
                    { name: 'Gastos', value: data.expenses.totalUsd },
                  ]} margin={{ top: 0, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                    <XAxis dataKey="name" tick={{ fill: '#94a3b8', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: '#94a3b8', fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${fmtCompact(Number(v))}`} />
                    <Tooltip
                      contentStyle={{ background: '#1e293b', border: '1px solid #475569', borderRadius: 8, fontSize: 12 }}
                      formatter={(v: any) => [`$${fmt(Number(v) || 0)}`, '']}
                    />
                    <Bar dataKey="value" radius={[4, 4, 0, 0]} barSize={40}>
                      <Cell fill="#10b981" />
                      <Cell fill="#f97316" />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Modal: desglose de "Otras" categorías */}
      {othersDetail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setOthersDetail(null)}
        >
          <div
            className="bg-slate-800 border border-slate-700 rounded-xl w-full max-w-md max-h-[80vh] overflow-hidden flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-700/50">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Package size={15} className="text-slate-400" />
                Detalle de «Otras» categorías
              </h3>
              <button
                onClick={() => setOthersDetail(null)}
                className="text-slate-400 hover:text-white text-lg leading-none px-1"
                aria-label="Cerrar"
              >
                ✕
              </button>
            </div>
            <div className="overflow-y-auto p-5 space-y-2">
              {othersDetail.map((c) => {
                const maxUsd = othersDetail[0]?.totalUsd || 1;
                const barPct = maxUsd > 0 ? (c.totalUsd / maxUsd) * 100 : 0;
                return (
                  <div key={c.categoryName}>
                    <div className="flex items-center justify-between mb-0.5">
                      <span className="text-xs text-slate-300">{c.categoryName}</span>
                      <span className="text-xs text-white font-mono tabular-nums">${fmt(c.totalUsd)} <span className="text-slate-500">({c.pct}%)</span></span>
                    </div>
                    <div className="h-1 bg-slate-700/60 rounded-full overflow-hidden">
                      <div className="h-full bg-slate-400/70 rounded-full" style={{ width: `${Math.max(barPct, 1)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ── KPI Card Sub-Component ───────────────────────────────────────────────────

function KpiCard({
  icon, iconBg, label, value, sub, change, positiveIsGood, href,
}: {
  icon: React.ReactNode;
  iconBg: string;
  label: string;
  value: string;
  sub: React.ReactNode;
  change: number | null;
  positiveIsGood: boolean;
  // Si se define, la tarjeta es clickeable y navega al detalle filtrado (lista existente).
  href?: string;
}) {
  const isGood = change !== null && change !== 0
    ? positiveIsGood ? change > 0 : change < 0
    : null;

  const inner = (
    <>
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs text-slate-400 font-medium uppercase tracking-wider">{label}</span>
        <div className={`p-2 rounded-lg ${iconBg}`}>{icon}</div>
      </div>
      <p className="text-2xl font-bold text-white tabular-nums mb-1">{value}</p>
      <div className="flex items-center justify-between">
        <span className="text-xs text-slate-500">{sub}</span>
        {change !== null && change !== 0 ? (
          <span className={`text-xs font-medium flex items-center gap-0.5 ${
            isGood ? 'text-emerald-400' : 'text-red-400'
          }`}>
            {change > 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
            {change > 0 ? '+' : ''}{change}%
          </span>
        ) : change === null ? (
          <span className="text-xs text-slate-600">--</span>
        ) : null}
      </div>
    </>
  );

  const base = 'bg-slate-800/50 border border-slate-700/50 rounded-xl p-5 transition-colors';
  if (href) {
    return (
      <Link
        href={href}
        className={`${base} block hover:border-emerald-500/40 hover:bg-slate-800/80 cursor-pointer`}
      >
        {inner}
      </Link>
    );
  }
  return <div className={`${base} hover:border-slate-600/60`}>{inner}</div>;
}
