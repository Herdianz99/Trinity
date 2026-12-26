'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileDown,
  FileSpreadsheet,
  Loader2,
  Lock,
  PiggyBank,
  ShieldAlert,
  SlidersHorizontal,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import BudgetTemplateModal from './_components/budget-template-modal';
import LockMonthModal from './_components/lock-month-modal';
import {
  currentLocalYearMonth,
  fmtPct,
  fmtUsd,
  formatYearMonthEs,
  MonthlyExpenseBudgetView,
  shiftYearMonth,
} from './_components/types';

export default function ExpenseBudgetPage() {
  const [month, setMonth] = useState<string>(() => currentLocalYearMonth());
  const [view, setView] = useState<MonthlyExpenseBudgetView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [userRole, setUserRole] = useState('');
  const [templateOpen, setTemplateOpen] = useState(false);
  const [lockOpen, setLockOpen] = useState(false);
  const [othersExpanded, setOthersExpanded] = useState(false);
  const [excludedExpanded, setExcludedExpanded] = useState(false);
  const [activating, setActivating] = useState(false);
  const [initialGrowthPct, setInitialGrowthPct] = useState('8');

  useEffect(() => {
    document.title = 'Presupuesto de Gastos | Trinity ERP';
  }, []);

  useEffect(() => {
    fetch('/api/proxy/auth/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.role) setUserRole(d.role);
      })
      .catch(() => {});
  }, []);

  const isAdmin = userRole === 'ADMIN';

  const fetchBudget = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/proxy/expenses/budget?month=${month}`);
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.message || 'Error al cargar el presupuesto');
      }
      const data: MonthlyExpenseBudgetView = await res.json();
      setView(data);
    } catch (err: any) {
      setError(err.message || 'Error al cargar presupuesto');
    } finally {
      setLoading(false);
    }
  }, [month]);

  useEffect(() => {
    fetchBudget();
  }, [fetchBudget]);

  async function handleQuickActivate() {
    setActivating(true);
    setError('');
    try {
      const g = parseFloat(initialGrowthPct);
      const res = await fetch('/api/proxy/expenses/budget/template', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled: true,
          growthPct: Number.isFinite(g) && g >= 0 && g <= 100 ? g : 8,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.message || 'No se pudo activar el presupuesto');
      }
      await fetchBudget();
    } catch (err: any) {
      setError(err.message || 'Error al activar');
    } finally {
      setActivating(false);
    }
  }

  const b = view?.budget;

  // Escala visual para la barra de doble techo (presupuesto vs ganancia del mes anterior)
  const scaleMax = b
    ? Math.max(b.profitCeilingUsd, b.budgetUsd, b.spentUsd, 1) * 1.05
    : 1;
  const budgetMarkPct = b ? Math.min(100, (b.budgetUsd / scaleMax) * 100) : 0;
  const profitMarkPct = b ? Math.min(100, (b.profitCeilingUsd / scaleMax) * 100) : 0;
  const spentBarPct = b ? Math.min(100, (b.spentUsd / scaleMax) * 100) : 0;

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-[1400px] mx-auto">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/25 text-emerald-400">
            <PiggyBank size={22} />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-slate-100">Presupuesto Mensual de Gastos</h1>
              {view?.enabled && (
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-semibold border ${
                    view.isLocked
                      ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                      : 'bg-slate-700/60 text-slate-300 border-slate-600'
                  }`}
                >
                  {view.isLocked ? 'Fijado' : 'Automatico'}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Control de gastos basado en las ventas netas y la ganancia del mes anterior
            </p>
          </div>
        </div>

        {/* Month selector + Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl bg-slate-800/80 border border-slate-700/70 p-1">
            <button
              type="button"
              onClick={() => setMonth((m) => shiftYearMonth(m, -1))}
              className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-300"
              title="Mes anterior"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="px-3 text-sm font-semibold text-slate-100 min-w-[140px] text-center">
              {formatYearMonthEs(month)}
            </span>
            <button
              type="button"
              onClick={() => setMonth((m) => shiftYearMonth(m, 1))}
              className="p-1.5 rounded-lg hover:bg-slate-700 text-slate-300"
              title="Mes siguiente"
            >
              <ChevronRight size={16} />
            </button>
          </div>

          {view?.enabled && (
            <>
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => setTemplateOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium"
                  >
                    <SlidersHorizontal size={14} className="text-emerald-400" />
                    Plantilla global
                  </button>
                  <button
                    type="button"
                    onClick={() => setLockOpen(true)}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/40 text-sky-300 text-xs font-medium"
                  >
                    <Lock size={14} />
                    {view.isLocked ? 'Ajustar mes' : 'Fijar este mes'}
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => window.open(`/api/proxy/expenses/budget/pdf?month=${month}`, '_blank')}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium"
              >
                <FileDown size={14} className="text-rose-400" />
                PDF
              </button>
              <button
                type="button"
                onClick={() => window.open(`/api/proxy/expenses/budget/xlsx?month=${month}`, '_blank')}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium"
              >
                <FileSpreadsheet size={14} className="text-emerald-400" />
                Excel
              </button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm">
          {error}
        </div>
      )}

      {loading && !view ? (
        <div className="flex items-center justify-center py-20 text-slate-400 gap-2">
          <Loader2 size={20} className="animate-spin" />
          <span className="text-sm">Calculando presupuesto mensual...</span>
        </div>
      ) : view && !view.enabled ? (
        /* Opt-in activation panel */
        <div className="rounded-2xl bg-slate-800/50 border border-slate-700/60 p-8 max-w-2xl mx-auto text-center space-y-5">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-400">
            <PiggyBank size={28} />
          </div>
          <div className="space-y-2">
            <h2 className="text-lg font-bold text-slate-100">
              Presupuesto mensual de gastos desactivado
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              Activa esta funcion para calcular automaticamente el presupuesto de cada mes reservando un
              porcentaje de las ventas netas del mes anterior para crecimiento, repartir topes por categoria y
              recibir las alertas de limite de presupuesto y de ganancia.
            </p>
          </div>
          {isAdmin ? (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <div className="flex items-center gap-2 bg-slate-900 border border-slate-700 rounded-xl px-3 py-2">
                <span className="text-xs text-slate-400">% Crecimiento:</span>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  max={100}
                  value={initialGrowthPct}
                  onChange={(e) => setInitialGrowthPct(e.target.value)}
                  className="w-16 bg-transparent text-right text-sm font-mono font-bold text-emerald-400 focus:outline-none"
                />
                <span className="text-xs text-slate-500">%</span>
              </div>
              <button
                type="button"
                onClick={handleQuickActivate}
                disabled={activating}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-semibold"
              >
                {activating && <Loader2 size={16} className="animate-spin" />}
                Activar presupuesto mensual
              </button>
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Un administrador puede activar esta funcion desde aqui o en Configuracion.
            </p>
          )}
        </div>
      ) : view && b ? (
        <>
          {/* Alerts */}
          {b.alertLevel === 'OVER_PROFIT' && (
            <div className="rounded-xl bg-red-500/15 border border-red-500/40 p-4 flex items-start gap-3">
              <AlertOctagon className="text-red-400 shrink-0 mt-0.5" size={22} />
              <div className="space-y-1">
                <p className="text-sm font-bold text-red-300">
                  ALERTA 2 CRITICA — Se agoto toda la ganancia del mes anterior ({formatYearMonthEs(b.prevYearMonth)})
                </p>
                <p className="text-xs text-red-200/85">
                  Los gastos computables de {formatYearMonthEs(b.yearMonth)} van en{' '}
                  <strong className="font-mono">${fmtUsd(b.spentUsd)}</strong>, superando el techo total de ganancia de{' '}
                  <strong className="font-mono">${fmtUsd(b.profitCeilingUsd)}</strong> por{' '}
                  <strong className="font-mono">${fmtUsd(b.overProfitUsd)}</strong> (y el presupuesto de gastos por{' '}
                  <strong className="font-mono">${fmtUsd(b.overBudgetUsd)}</strong>).
                </p>
              </div>
            </div>
          )}

          {b.alertLevel === 'OVER_BUDGET' && (
            <div className="rounded-xl bg-orange-500/15 border border-orange-500/40 p-4 flex items-start gap-3">
              <AlertTriangle className="text-orange-400 shrink-0 mt-0.5" size={22} />
              <div className="space-y-1">
                <p className="text-sm font-bold text-orange-300">
                  ALERTA 1 — Se excedio el presupuesto asignado para gastos (${fmtUsd(b.budgetUsd)})
                </p>
                <p className="text-xs text-orange-200/85">
                  Llevas gastados <strong className="font-mono">${fmtUsd(b.spentUsd)}</strong> (excedido en{' '}
                  <strong className="font-mono">${fmtUsd(b.overBudgetUsd)}</strong>). Aun quedan{' '}
                  <strong className="font-mono">${fmtUsd(b.growthRemainingUsd)}</strong> de la reserva de crecimiento antes de
                  consumir toda la ganancia de {formatYearMonthEs(b.prevYearMonth)} (${fmtUsd(b.profitCeilingUsd)}).
                </p>
              </div>
            </div>
          )}

          {b.insufficientProfit && b.manualBudgetUsd === null && (
            <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 px-4 py-3 text-xs text-amber-300 flex items-center justify-between gap-3">
              <span>
                La ganancia de {formatYearMonthEs(b.prevYearMonth)} (${fmtUsd(b.profitCeilingUsd)}) no cubrio la reserva de{' '}
                {fmtPct(b.growthPct)}% de crecimiento (${fmtUsd(b.growthReserveUsd)}). El presupuesto automatico es $0,00.
              </span>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => setLockOpen(true)}
                  className="shrink-0 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 font-semibold"
                >
                  Fijar monto manual
                </button>
              )}
            </div>
          )}

          {/* Formula KPI strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-xl bg-slate-800/50 border border-slate-700/50 p-4">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] uppercase tracking-wider text-slate-400 font-medium">
                  Ventas netas ({formatYearMonthEs(b.prevYearMonth)})
                </span>
                <TrendingUp size={15} className="text-slate-400" />
              </div>
              <p className="text-2xl font-bold text-white font-mono tabular-nums">${fmtUsd(b.prevNetSalesUsd)}</p>
              <p className="text-xs text-slate-500 mt-1">Base para calcular el crecimiento</p>
            </div>

            <div className="rounded-xl bg-slate-800/50 border border-slate-700/50 p-4">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] uppercase tracking-wider text-sky-400 font-medium">
                  Reserva crecimiento ({fmtPct(b.growthPct)}%)
                </span>
                <span className="text-[11px] text-slate-500">−</span>
              </div>
              <p className="text-2xl font-bold text-sky-300 font-mono tabular-nums">${fmtUsd(b.growthReserveUsd)}</p>
              <p className="text-xs text-slate-500 mt-1">
                {b.alertLevel === 'OVER_PROFIT'
                  ? 'Reserva consumida totalmente'
                  : b.alertLevel === 'OVER_BUDGET'
                  ? `Quedan $${fmtUsd(b.growthRemainingUsd)} sin tocar`
                  : 'Intacta (100% protegida)'}
              </p>
            </div>

            <div className="rounded-xl bg-slate-800/50 border border-slate-700/50 p-4">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] uppercase tracking-wider text-rose-400 font-medium">
                  Ganancia ({formatYearMonthEs(b.prevYearMonth)})
                </span>
                <ShieldAlert size={15} className="text-rose-400" />
              </div>
              <p className="text-2xl font-bold text-white font-mono tabular-nums">${fmtUsd(b.profitCeilingUsd)}</p>
              <p className="text-xs text-slate-500 mt-1">Techo Alerta 2 · {fmtPct(b.usedProfitPct)}% consumido</p>
            </div>

            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-4">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] uppercase tracking-wider text-emerald-300 font-semibold">
                  Presupuesto de gastos
                </span>
                <Wallet size={15} className="text-emerald-400" />
              </div>
              <p className="text-2xl font-bold text-emerald-300 font-mono tabular-nums">${fmtUsd(b.budgetUsd)}</p>
              <p className="text-xs text-emerald-200/75 mt-1">
                {b.manualBudgetUsd !== null
                  ? `Manual (calculado: $${fmtUsd(b.calculatedBudgetUsd)})`
                  : 'Techo Alerta 1 (Ganancia − Crecimiento)'}
              </p>
            </div>
          </div>

          {/* Double-ceiling progress visual */}
          <div className="rounded-xl bg-slate-800/50 border border-slate-700/50 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-200 flex items-center gap-2">
                  Avance de gastos en {formatYearMonthEs(b.yearMonth)}
                  {b.alertLevel === 'OK' && <CheckCircle2 size={16} className="text-emerald-400" />}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Gastado computable:{' '}
                  <strong className="text-white font-mono">${fmtUsd(b.spentUsd)}</strong> ({b.expenseCount}{' '}
                  reg.) ·{' '}
                  {b.overBudgetUsd > 0 ? (
                    <span className="text-orange-400 font-semibold">
                      Excedido en ${fmtUsd(b.overBudgetUsd)}
                    </span>
                  ) : (
                    <span className="text-emerald-400 font-semibold">
                      Disponible: ${fmtUsd(b.remainingBudgetUsd)}
                    </span>
                  )}
                </p>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-300 font-mono">
                  {fmtPct(b.usedBudgetPct)}% del presupuesto
                </span>
                <Link
                  href={`/expenses`}
                  className="text-emerald-400 hover:text-emerald-300 flex items-center gap-1 font-medium"
                >
                  Ir a Gastos <ArrowRight size={13} />
                </Link>
              </div>
            </div>

            {/* Dual-threshold bar */}
            <div className="space-y-2 pt-1">
              <div className="relative h-5 rounded-full bg-slate-900 border border-slate-700/80 overflow-visible">
                {/* Fill */}
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    b.alertLevel === 'OVER_PROFIT'
                      ? 'bg-gradient-to-r from-orange-500 via-red-500 to-rose-600'
                      : b.alertLevel === 'OVER_BUDGET'
                      ? 'bg-gradient-to-r from-amber-500 to-orange-500'
                      : b.alertLevel === 'NEAR_BUDGET'
                      ? 'bg-gradient-to-r from-emerald-500 to-amber-500'
                      : 'bg-gradient-to-r from-emerald-600 to-emerald-400'
                  }`}
                  style={{ width: `${spentBarPct}%` }}
                />

                {/* Techo 1: Presupuesto */}
                {b.budgetUsd > 0 && (
                  <div
                    className="absolute -top-1 -bottom-1 w-0.5 bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.8)]"
                    style={{ left: `${budgetMarkPct}%` }}
                    title={`Techo 1 (Presupuesto gastos): $${fmtUsd(b.budgetUsd)}`}
                  />
                )}

                {/* Techo 2: Ganancia anterior */}
                {b.profitCeilingUsd > 0 && (
                  <div
                    className="absolute -top-1 -bottom-1 w-0.5 bg-red-400 shadow-[0_0_8px_rgba(248,113,113,0.8)]"
                    style={{ left: `${profitMarkPct}%` }}
                    title={`Techo 2 (Ganancia mes anterior): $${fmtUsd(b.profitCeilingUsd)}`}
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" />
                    Techo 1 — Presupuesto: <strong className="text-slate-200 font-mono">${fmtUsd(b.budgetUsd)}</strong>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-red-400" />
                    Techo 2 — Ganancia ant.: <strong className="text-slate-200 font-mono">${fmtUsd(b.profitCeilingUsd)}</strong>
                  </span>
                </div>
                {b.excludedSpentUsd > 0 && (
                  <span className="text-slate-400">
                    Excluidos aparte: <strong className="text-slate-300 font-mono">${fmtUsd(b.excludedSpentUsd)}</strong> (
                    {b.excludedExpenseCount} reg.)
                  </span>
                )}
              </div>
            </div>

            {view.notes && (
              <p className="text-xs text-slate-400 bg-slate-900/60 border border-slate-700/50 rounded-lg px-3 py-2">
                <span className="text-slate-500 font-medium">Nota del mes:</span> {view.notes}
              </p>
            )}
          </div>

          {/* Categories breakdown table */}
          <div className="rounded-xl bg-slate-800/50 border border-slate-700/50 overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 border-b border-slate-700/50">
              <div>
                <h2 className="text-sm font-semibold text-slate-200">Distribucion por categoria</h2>
                <p className="text-xs text-slate-400">
                  {b.assignedCategories.length} categoria{b.assignedCategories.length !== 1 ? 's' : ''} con % asignado (
                  {fmtPct(b.assignedPctTotal)}%) · Otros: {fmtPct(b.unassignedPool.pct)}%
                  {b.exceededCategoriesCount > 0 && (
                    <span className="ml-2 text-red-400 font-semibold">
                      · {b.exceededCategoriesCount} excedida{b.exceededCategoriesCount !== 1 ? 's' : ''}
                    </span>
                  )}
                </p>
              </div>
              {isAdmin && b.assignedCategories.length === 0 && (
                <button
                  type="button"
                  onClick={() => setTemplateOpen(true)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-medium"
                >
                  Asignar % a categorias
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-900/50 border-b border-slate-700/50 text-xs text-slate-400">
                    <th className="text-left px-4 py-3 font-medium">Categoria</th>
                    <th className="text-right px-3 py-3 font-medium">%</th>
                    <th className="text-right px-3 py-3 font-medium">Presupuesto</th>
                    <th className="text-right px-3 py-3 font-medium">Gastado</th>
                    <th className="text-right px-3 py-3 font-medium">Disponible / Exc.</th>
                    <th className="text-left px-4 py-3 font-medium w-48">Avance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {b.assignedCategories.map((c) => (
                    <tr key={c.categoryId} className="hover:bg-slate-800/50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-slate-200">{c.categoryName}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-700/60 text-slate-400">
                            {c.expenseType === 'FIXED' ? 'Fijo' : 'Ext.'}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500">{c.expenseCount} reg.</p>
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-300">
                        {fmtPct(c.pct)}%
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-200">
                        ${fmtUsd(c.allocatedUsd)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums font-semibold text-white">
                        ${fmtUsd(c.spentUsd)}
                      </td>
                      <td className="px-3 py-3 text-right font-mono tabular-nums">
                        {c.overrunUsd > 0 ? (
                          <span className="text-red-400 font-semibold">-${fmtUsd(c.overrunUsd)}</span>
                        ) : (
                          <span className="text-emerald-400">${fmtUsd(c.remainingUsd)}</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 rounded-full bg-slate-700/70 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                c.status === 'EXCEEDED'
                                  ? 'bg-red-500'
                                  : c.status === 'WARNING'
                                  ? 'bg-amber-500'
                                  : 'bg-emerald-500'
                              }`}
                              style={{ width: `${Math.min(100, c.usedPct)}%` }}
                            />
                          </div>
                          <span
                            className={`text-xs font-mono font-semibold w-14 text-right tabular-nums ${
                              c.status === 'EXCEEDED'
                                ? 'text-red-400'
                                : c.status === 'WARNING'
                                ? 'text-amber-400'
                                : 'text-emerald-400'
                            }`}
                          >
                            {fmtPct(c.usedPct)}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))}

                  {/* Unassigned pool row (expandable) */}
                  <tr
                    className="bg-slate-900/35 hover:bg-slate-800/60 cursor-pointer transition-colors"
                    onClick={() => setOthersExpanded((v) => !v)}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {othersExpanded ? (
                          <ChevronDown size={15} className="text-sky-400" />
                        ) : (
                          <ChevronRight size={15} className="text-sky-400" />
                        )}
                        <span className="font-semibold text-sky-300">Otros / Sin asignar</span>
                        <span className="text-[11px] text-slate-400">
                          ({b.unassignedPool.breakdown.length} cat. con gasto)
                        </span>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-sky-300 font-semibold">
                      {fmtPct(b.unassignedPool.pct)}%
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-200 font-semibold">
                      ${fmtUsd(b.unassignedPool.allocatedUsd)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums text-white font-semibold">
                      ${fmtUsd(b.unassignedPool.spentUsd)}
                    </td>
                    <td className="px-3 py-3 text-right font-mono tabular-nums">
                      {b.unassignedPool.overrunUsd > 0 ? (
                        <span className="text-red-400 font-semibold">-${fmtUsd(b.unassignedPool.overrunUsd)}</span>
                      ) : (
                        <span className="text-emerald-400">${fmtUsd(b.unassignedPool.remainingUsd)}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 rounded-full bg-slate-700/70 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              b.unassignedPool.status === 'EXCEEDED'
                                ? 'bg-red-500'
                                : b.unassignedPool.status === 'WARNING'
                                ? 'bg-amber-500'
                                : 'bg-sky-500'
                            }`}
                            style={{ width: `${Math.min(100, b.unassignedPool.usedPct)}%` }}
                          />
                        </div>
                        <span
                          className={`text-xs font-mono font-semibold w-14 text-right tabular-nums ${
                            b.unassignedPool.status === 'EXCEEDED'
                              ? 'text-red-400'
                              : b.unassignedPool.status === 'WARNING'
                              ? 'text-amber-400'
                              : 'text-sky-400'
                          }`}
                        >
                          {fmtPct(b.unassignedPool.usedPct)}%
                        </span>
                      </div>
                    </td>
                  </tr>

                  {othersExpanded &&
                    b.unassignedPool.breakdown.map((u) => (
                      <tr key={u.categoryId} className="bg-slate-900/60 text-xs">
                        <td className="pl-11 pr-4 py-2 text-slate-300">
                          {u.categoryName}{' '}
                          <span className="text-slate-500">({u.expenseCount} reg.)</span>
                        </td>
                        <td className="px-3 py-2 text-right text-slate-600">—</td>
                        <td className="px-3 py-2 text-right text-slate-600">—</td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-200">
                          ${fmtUsd(u.spentUsd)}
                        </td>
                        <td className="px-3 py-2 text-right text-slate-600">—</td>
                        <td className="px-4 py-2 text-slate-500">Bolsa Otros</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Excluded categories collapsible */}
          {b.excludedCategories.length > 0 && (
            <div className="rounded-xl bg-slate-800/35 border border-slate-700/40 overflow-hidden">
              <button
                type="button"
                onClick={() => setExcludedExpanded((v) => !v)}
                className="w-full flex items-center justify-between px-5 py-3 text-left hover:bg-slate-800/50 transition-colors"
              >
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  {excludedExpanded ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                  <span className="font-semibold">
                    Categorias excluidas del presupuesto ({b.excludedCategories.length})
                  </span>
                  <span className="text-slate-500">· No suman ni disparan alertas</span>
                </div>
                <span className="text-xs font-mono font-semibold text-slate-300 tabular-nums">
                  ${fmtUsd(b.excludedSpentUsd)} ({b.excludedExpenseCount} reg.)
                </span>
              </button>
              {excludedExpanded && (
                <div className="border-t border-slate-700/40 divide-y divide-slate-800/60">
                  {b.excludedCategories.map((ex) => (
                    <div
                      key={ex.categoryId}
                      className="flex items-center justify-between px-5 py-2.5 text-xs"
                    >
                      <span className="text-slate-300">
                        {ex.categoryName}{' '}
                        <span className="text-slate-500">({ex.expenseCount} reg.)</span>
                      </span>
                      <span className="font-mono tabular-nums text-slate-400">
                        ${fmtUsd(ex.spentUsd)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Modals */}
          <BudgetTemplateModal
            open={templateOpen}
            onClose={() => setTemplateOpen(false)}
            enabled={view.enabled}
            defaultGrowthPct={view.defaultGrowthPct}
            previewBudgetUsd={b.budgetUsd}
            categories={view.categoriesConfig}
            onSaved={fetchBudget}
          />
          <LockMonthModal
            open={lockOpen}
            onClose={() => setLockOpen(false)}
            isLocked={view.isLocked}
            notes={view.notes}
            budget={b}
            categories={view.categoriesConfig}
            onSaved={fetchBudget}
          />
        </>
      ) : null}
    </div>
  );
}
