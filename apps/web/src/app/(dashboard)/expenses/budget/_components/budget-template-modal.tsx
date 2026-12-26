'use client';

import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, Search, SlidersHorizontal, X } from 'lucide-react';
import { CategoryBudgetConfigRow, fmtPct, fmtUsd } from './types';

interface Props {
  open: boolean;
  onClose: () => void;
  enabled: boolean;
  defaultGrowthPct: number;
  previewBudgetUsd: number;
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

export default function BudgetTemplateModal({
  open,
  onClose,
  enabled: initialEnabled,
  defaultGrowthPct,
  previewBudgetUsd,
  categories,
  onSaved,
}: Props) {
  const [mounted, setMounted] = useState(false);
  const [enabled, setEnabled] = useState(initialEnabled);
  const [growthPct, setGrowthPct] = useState(String(defaultGrowthPct));
  const [search, setSearch] = useState('');
  const [onlyAssignedOrSpent, setOnlyAssignedOrSpent] = useState(false);
  const [rows, setRows] = useState<RowDraft[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    setEnabled(initialEnabled);
    setGrowthPct(String(defaultGrowthPct));
    setSearch('');
    setOnlyAssignedOrSpent(false);
    setError('');
    setRows(
      categories
        .filter((c) => c.isActive)
        .map((c) => ({
          categoryId: c.categoryId,
          categoryName: c.categoryName,
          expenseType: c.expenseType,
          pct: c.defaultExcludeFromBudget || c.defaultBudgetPct <= 0 ? '' : String(c.defaultBudgetPct),
          excludeFromBudget: c.defaultExcludeFromBudget,
          spentUsd: c.spentUsd,
        })),
    );
  }, [open, initialEnabled, defaultGrowthPct, categories]);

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
    return rows.filter((r) => {
      if (q && !r.categoryName.toLowerCase().includes(q)) return false;
      if (onlyAssignedOrSpent) {
        const n = parseFloat(r.pct);
        return (Number.isFinite(n) && n > 0) || r.excludeFromBudget || r.spentUsd > 0;
      }
      return true;
    });
  }, [rows, search, onlyAssignedOrSpent]);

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
    const g = parseFloat(growthPct);
    if (!Number.isFinite(g) || g < 0 || g > 100) {
      setError('El % de crecimiento debe estar entre 0 y 100.');
      return;
    }
    if (overLimit) {
      setError(`La suma de porcentajes (${totalAssignedPct}%) supera el 100%.`);
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/proxy/expenses/budget/template', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled,
          growthPct: g,
          categories: rows.map((r) => ({
            categoryId: r.categoryId,
            excludeFromBudget: r.excludeFromBudget,
            pct: r.excludeFromBudget ? 0 : Math.max(0, parseFloat(r.pct) || 0),
          })),
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.message || 'No se pudo guardar la plantilla');
      }
      onSaved();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Error al guardar');
    } finally {
      setSaving(false);
    }
  }

  if (!open || !mounted) return null;

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className="relative w-full max-w-3xl bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-emerald-500/15 text-emerald-400">
              <SlidersHorizontal size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100">Plantilla global de presupuesto</h2>
              <p className="text-xs text-slate-400">
                Se aplica automaticamente a todos los meses que no esten fijados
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

            {/* Global controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-800/60 border border-slate-700/60">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) => setEnabled(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-slate-600 bg-slate-700 text-emerald-500 focus:ring-emerald-500/40"
                />
                <div>
                  <span className="text-sm font-medium text-slate-100">Presupuesto mensual activo</span>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Muestra el control y alertas en Gastos y Dashboard
                  </p>
                </div>
              </label>

              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  % de Ventas netas del mes anterior para Crecimiento
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    max={100}
                    value={growthPct}
                    onChange={(e) => setGrowthPct(e.target.value)}
                    className="w-28 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-100 text-sm font-mono tabular-nums"
                  />
                  <span className="text-xs text-slate-400">% (default 8%)</span>
                </div>
              </div>
            </div>

            {/* Allocation bar */}
            <div className="p-3.5 rounded-xl bg-slate-800/40 border border-slate-700/50 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="text-slate-300">
                  Asignado a categorias:{' '}
                  <strong className={overLimit ? 'text-red-400' : 'text-emerald-400'}>
                    {fmtPct(totalAssignedPct)}%
                  </strong>
                </span>
                <span className="text-slate-400">
                  Bolsa <strong className="text-slate-200">Otros / Sin asignar</strong>:{' '}
                  <strong className="text-sky-400">{fmtPct(unassignedPct)}%</strong>
                  {previewBudgetUsd > 0 && (
                    <span className="text-slate-500">
                      {' '}
                      (${fmtUsd((previewBudgetUsd * unassignedPct) / 100)})
                    </span>
                  )}
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-700/60 overflow-hidden">
                <div
                  className={`h-full transition-all ${overLimit ? 'bg-red-500' : 'bg-emerald-500'}`}
                  style={{ width: `${Math.min(100, totalAssignedPct)}%` }}
                />
              </div>
            </div>

            {/* Filters */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative flex-1 min-w-[200px]">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar categoria..."
                  className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-xs"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onlyAssignedOrSpent}
                  onChange={(e) => setOnlyAssignedOrSpent(e.target.checked)}
                  className="w-3.5 h-3.5 rounded border-slate-600 bg-slate-700 text-emerald-500"
                />
                Solo con %, excluidas o con gasto
              </label>
            </div>

            {/* Categories table */}
            <div className="rounded-xl border border-slate-700/60 overflow-hidden">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-800/80 border-b border-slate-700/60 text-slate-400">
                    <th className="text-left px-3 py-2.5 font-medium">Categoria</th>
                    <th className="text-center px-2 py-2.5 font-medium">Excluir</th>
                    <th className="text-right px-3 py-2.5 font-medium w-28">% Presupuesto</th>
                    <th className="text-right px-3 py-2.5 font-medium w-28">Tope ref. ($)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {filtered.map((r) => {
                    const n = parseFloat(r.pct);
                    const usdRef =
                      !r.excludeFromBudget && Number.isFinite(n) && n > 0 && previewBudgetUsd > 0
                        ? (previewBudgetUsd * n) / 100
                        : 0;
                    return (
                      <tr key={r.categoryId} className="hover:bg-slate-800/40">
                        <td className="px-3 py-2">
                          <span className="text-slate-200 font-medium">{r.categoryName}</span>
                          <span className="ml-2 text-[10px] text-slate-500">
                            {r.expenseType === 'FIXED' ? 'Fijo' : 'Ext.'}
                          </span>
                        </td>
                        <td className="px-2 py-2 text-center">
                          <input
                            type="checkbox"
                            checked={r.excludeFromBudget}
                            onChange={(e) => updateRow(r.categoryId, { excludeFromBudget: e.target.checked })}
                            className="w-4 h-4 rounded border-slate-600 bg-slate-700 text-amber-500"
                            title="Excluir esta categoria del computo de presupuesto"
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

          {/* Footer */}
          <div className="flex items-center justify-end gap-2 px-6 py-4 border-t border-slate-800 bg-slate-900/90 rounded-b-2xl">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || overLimit}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold"
            >
              {saving && <Loader2 size={14} className="animate-spin" />}
              Guardar plantilla
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}
