'use client';

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, Lock, Search, Unlock, X } from 'lucide-react';
import {
  CategoryBudgetConfigRow,
  fmtPct,
  fmtUsd,
  formatYearMonthEs,
  MonthlyExpenseBudgetResult,
} from './types';

interface Props {
  open: boolean;
  onClose: () => void;
  isLocked: boolean;
  notes: string | null;
  budget: MonthlyExpenseBudgetResult;
  categories: CategoryBudgetConfigRow[];
  onSaved: () => void;
}

interface RowDraft {
  categoryId: string;
  categoryName: string;
  expenseType: string;
  pct: string;
  excludeFromBudget: boolean;
  spentUsd: number;
}

export default function LockMonthModal({
  open,
  onClose,
  isLocked,
  notes: initialNotes,
  budget,
  categories,
  onSaved,
}: Props) {
  const [mounted, setMounted] = useState(false);
  const [growthPct, setGrowthPct] = useState(String(budget.growthPct));
  const [useManualBudget, setUseManualBudget] = useState(budget.manualBudgetUsd !== null);
  const [manualBudgetUsd, setManualBudgetUsd] = useState(
    budget.manualBudgetUsd !== null ? String(budget.manualBudgetUsd) : '',
  );
  const [refreshPrev, setRefreshPrev] = useState(!isLocked);
  const [notes, setNotes] = useState(initialNotes || '');
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<RowDraft[]>([]);
  const [saving, setSaving] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    setGrowthPct(String(budget.growthPct));
    setUseManualBudget(budget.manualBudgetUsd !== null);
    setManualBudgetUsd(budget.manualBudgetUsd !== null ? String(budget.manualBudgetUsd) : '');
    setRefreshPrev(!isLocked);
    setNotes(initialNotes || '');
    setSearch('');
    setError('');
    setRows(
      categories.map((c) => ({
        categoryId: c.categoryId,
        categoryName: c.categoryName,
        expenseType: c.expenseType,
        pct: c.excludeFromBudget || c.pct <= 0 ? '' : String(c.pct),
        excludeFromBudget: c.excludeFromBudget,
        spentUsd: c.spentUsd,
      })),
    );
  }, [open, isLocked, initialNotes, budget, categories]);

  const parsedGrowth = parseFloat(growthPct);
  const previewGrowthReserve =
    Number.isFinite(parsedGrowth) && parsedGrowth >= 0
      ? Math.round(budget.prevNetSalesUsd * (parsedGrowth / 100) * 100) / 100
      : 0;
  const previewCalculated = Math.round(Math.max(0, budget.prevProfitUsd - previewGrowthReserve) * 100) / 100;
  const parsedManual = parseFloat(manualBudgetUsd);
  const effectiveBudget =
    useManualBudget && Number.isFinite(parsedManual) && parsedManual >= 0
      ? Math.round(parsedManual * 100) / 100
      : previewCalculated;

  const totalAssignedPct = useMemo(() => {
    let sum = 0;
    for (const r of rows) {
      if (r.excludeFromBudget) continue;
      const n = parseFloat(r.pct);
      if (Number.isFinite(n) && n > 0) sum += n;
    }
    return Math.round(sum * 100) / 100;
  }, [rows]);

  const unassignedPct = Math.round(Math.max(0, 100 - totalAssignedPct) * 100) / 100;
  const overLimit = totalAssignedPct > 100.0001;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? rows.filter((r) => r.categoryName.toLowerCase().includes(q)) : rows;
  }, [rows, search]);

  function updateRow(categoryId: string, patch: Partial<RowDraft>) {
    setRows((prev) =>
      prev.map((r) => {
        if (r.categoryId !== categoryId) return r;
        const next = { ...r, ...patch };
        if (next.excludeFromBudget) next.pct = '';
        return next;
      }),
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!Number.isFinite(parsedGrowth) || parsedGrowth < 0 || parsedGrowth > 100) {
      setError('El % de crecimiento debe estar entre 0 y 100.');
      return;
    }
    if (useManualBudget && (!Number.isFinite(parsedManual) || parsedManual < 0)) {
      setError('Ingrese un monto manual valido (>= 0).');
      return;
    }
    if (overLimit) {
      setError(`La suma de porcentajes (${totalAssignedPct}%) supera el 100%.`);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/proxy/expenses/budget/${budget.yearMonth}/lock`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          growthPct: parsedGrowth,
          manualBudgetUsd: useManualBudget ? parsedManual : null,
          refreshPreviousMonth: refreshPrev,
          notes: notes.trim() || null,
          categories: rows.map((r) => ({
            categoryId: r.categoryId,
            excludeFromBudget: r.excludeFromBudget,
            pct: r.excludeFromBudget ? 0 : Math.max(0, parseFloat(r.pct) || 0),
          })),
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.message || 'No se pudo fijar el presupuesto del mes');
      }
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Error al guardar');
    } finally {
      setSaving(false);
    }
  }

  async function handleUnlock() {
    setUnlocking(true);
    setError('');
    try {
      const res = await fetch(`/api/proxy/expenses/budget/${budget.yearMonth}/lock`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.message || 'No se pudo desbloquear el mes');
      }
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Error al desbloquear');
    } finally {
      setUnlocking(false);
    }
  }

  if (!open || !mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-3xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-sky-500/15 text-sky-400">
              <Lock size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100">
                {isLocked ? 'Ajustar presupuesto fijado' : 'Fijar / Ajustar presupuesto'} —{' '}
                {formatYearMonthEs(budget.yearMonth)}
              </h2>
              <p className="text-xs text-slate-400">
                Congela las cifras de {formatYearMonthEs(budget.prevYearMonth)} y guarda ajustes solo para este mes
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-slate-200"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSave} className="flex flex-col flex-1 min-h-0">
          <div className="p-6 space-y-4 overflow-y-auto flex-1">
            {error && (
              <div className="px-3.5 py-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-medium">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-800/60 border border-slate-700/60">
              <div>
                <label className="block text-xs text-slate-400 mb-1">% Crecimiento para este mes</label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    max={100}
                    value={growthPct}
                    onChange={(e) => setGrowthPct(e.target.value)}
                    className="w-24 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100 text-sm font-mono tabular-nums"
                  />
                  <span className="text-xs text-slate-400">
                    Reserva: <strong className="text-slate-200">${fmtUsd(previewGrowthReserve)}</strong>
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Presupuesto calculado: <strong className="text-emerald-400">${fmtUsd(previewCalculated)}</strong>
                </p>
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-2 text-xs text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useManualBudget}
                    onChange={(e) => setUseManualBudget(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-600 bg-slate-700 text-sky-500"
                  />
                  Usar monto manual de presupuesto para este mes
                </label>
                {useManualBudget && (
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={manualBudgetUsd}
                    onChange={(e) => setManualBudgetUsd(e.target.value)}
                    placeholder="Ej. 80000"
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100 text-sm font-mono tabular-nums"
                  />
                )}
                {isLocked && (
                  <label className="flex items-center gap-2 text-xs text-slate-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={refreshPrev}
                      onChange={(e) => setRefreshPrev(e.target.checked)}
                      className="w-3.5 h-3.5 rounded border-slate-600 bg-slate-700 text-sky-500"
                    />
                    Recalcular ventas y ganancia de {formatYearMonthEs(budget.prevYearMonth)} desde BD
                  </label>
                )}
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Nota / justificacion (opcional)</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ej. Mes de cierre con utilidades, tope ajustado..."
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs px-3.5 py-2.5 rounded-xl bg-slate-800/40 border border-slate-700/50">
              <span className="text-slate-300">
                Presupuesto vigente: <strong className="text-white">${fmtUsd(effectiveBudget)}</strong> · Asignado:{' '}
                <strong className={overLimit ? 'text-red-400' : 'text-emerald-400'}>
                  {fmtPct(totalAssignedPct)}%
                </strong>
              </span>
              <span className="text-slate-400">
                Otros: <strong className="text-sky-400">{fmtPct(unassignedPct)}%</strong> ($
                {fmtUsd((effectiveBudget * unassignedPct) / 100)})
              </span>
            </div>

            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filtrar categoria..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-xs"
              />
            </div>

            <div className="rounded-xl border border-slate-700/60 overflow-hidden">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-800/80 border-b border-slate-700/60 text-slate-400">
                    <th className="text-left px-3 py-2 font-medium">Categoria</th>
                    <th className="text-center px-2 py-2 font-medium">Excluir</th>
                    <th className="text-right px-3 py-2 font-medium w-28">% Este mes</th>
                    <th className="text-right px-3 py-2 font-medium w-28">Tope ($)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {filtered.map((r) => {
                    const n = parseFloat(r.pct);
                    const usdRef =
                      !r.excludeFromBudget && Number.isFinite(n) && n > 0 && effectiveBudget > 0
                        ? (effectiveBudget * n) / 100
                        : 0;
                    return (
                      <tr key={r.categoryId} className="hover:bg-slate-800/40">
                        <td className="px-3 py-2 text-slate-200 font-medium">{r.categoryName}</td>
                        <td className="px-2 py-2 text-center">
                          <input
                            type="checkbox"
                            checked={r.excludeFromBudget}
                            onChange={(e) => updateRow(r.categoryId, { excludeFromBudget: e.target.checked })}
                            className="w-4 h-4 rounded border-slate-600 bg-slate-700 text-amber-500"
                          />
                        </td>
                        <td className="px-3 py-1.5 text-right">
                          <input
                            type="number"
                            step="0.5"
                            min={0}
                            max={100}
                            disabled={r.excludeFromBudget}
                            value={r.pct}
                            onChange={(e) => updateRow(r.categoryId, { pct: e.target.value })}
                            placeholder={r.excludeFromBudget ? 'Excluida' : '0'}
                            className="w-20 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-right text-slate-100 font-mono tabular-nums disabled:opacity-40"
                          />
                        </td>
                        <td className="px-3 py-2 text-right font-mono tabular-nums text-slate-400">
                          {r.excludeFromBudget ? (
                            <span className="text-amber-400/80 text-[11px]">Excluida</span>
                          ) : usdRef > 0 ? (
                            `$${fmtUsd(usdRef)}`
                          ) : (
                            <span className="text-slate-600">En Otros</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-4 border-t border-slate-800 bg-slate-900/90 rounded-b-2xl">
            <div>
              {isLocked && (
                <button
                  type="button"
                  onClick={handleUnlock}
                  disabled={unlocking || saving}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 text-xs font-medium"
                >
                  {unlocking ? <Loader2 size={14} className="animate-spin" /> : <Unlock size={14} />}
                  Volver a automatico
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={saving || unlocking || overLimit}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-xs font-semibold"
              >
                {saving && <Loader2 size={14} className="animate-spin" />}
                Guardar mes fijado
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
