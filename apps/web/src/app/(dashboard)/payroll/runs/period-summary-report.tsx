'use client';

import { useState, useEffect, useCallback, useMemo, Fragment } from 'react';
import { useRouter } from 'next/navigation';
import {
  FileText, Download, Search, Loader2, Calendar,
  ChevronDown, ChevronRight, Users, Layers,
} from 'lucide-react';

interface RunAmountBreakdown {
  salaryBs: number;
  sundayHolidayBs: number;
  overtimeBs: number;
  totalBs: number;
}

interface SummaryRunColumn {
  id: string;
  number: string | null;
  type: string;
  status: string;
  calcVersion?: number;
  periodFrom: string;
  periodTo: string;
  exchangeRate: number;
  totalSalaryBs: number;
  totalSundayHolidayBs: number;
  totalOvertimeBs: number;
  totalBs: number;
}

interface SummaryEmployeeRow {
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  department: string;
  position: string;
  perRun: Record<string, RunAmountBreakdown>;
  salaryBs: number;
  sundayHolidayBs: number;
  overtimeBs: number;
  totalBs: number;
}

interface SummaryTotals {
  perRun: Record<string, RunAmountBreakdown>;
  salaryBs: number;
  sundayHolidayBs: number;
  overtimeBs: number;
  totalBs: number;
}

interface SummaryDepartmentGroup {
  department: string;
  employees: SummaryEmployeeRow[];
  subtotal: SummaryTotals;
}

interface PayrollSummaryResponse {
  from: string;
  to: string;
  type: string;
  status: string;
  runs: SummaryRunColumn[];
  departments: SummaryDepartmentGroup[];
  grandTotal: SummaryTotals & { employeeCount: number };
}

const TYPE_LABEL: Record<string, string> = { WEEKLY: 'Semanal', BIWEEKLY: 'Quincenal' };
const fmt = (n: number) => (n ?? 0).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('es-VE', { timeZone: 'UTC' });
const fmtShortDate = (iso: string) => {
  const d = new Date(iso);
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}`;
};
const r2 = (n: number) => Math.round(n * 100) / 100;

// Fechas locales del navegador (= Caracas), sin toISOString()
function toLocalYmd(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function getMonthRange(offsetMonths = 0): { from: string; to: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth() + offsetMonths;
  const first = new Date(y, m, 1);
  const last = new Date(y, m + 1, 0);
  return {
    from: toLocalYmd(first.getFullYear(), first.getMonth(), first.getDate()),
    to: toLocalYmd(last.getFullYear(), last.getMonth(), last.getDate()),
  };
}

export default function PeriodSummaryReport() {
  const router = useRouter();
  const initialRange = useMemo(() => getMonthRange(0), []);

  const [from, setFrom] = useState(initialRange.from);
  const [to, setTo] = useState(initialRange.to);
  const [type, setType] = useState('ALL');
  const [status, setStatus] = useState('ALL');
  const [search, setSearch] = useState('');

  const [data, setData] = useState<PayrollSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [expandedEmp, setExpandedEmp] = useState<Record<string, boolean>>({});

  const fetchSummary = useCallback(async () => {
    if (!from || !to) return;
    if (to < from) {
      setError('La fecha final no puede ser anterior a la inicial');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams({ from, to });
      if (type !== 'ALL') qs.set('type', type);
      if (status !== 'ALL') qs.set('status', status);
      const res = await fetch(`/api/proxy/payroll-runs/summary?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok) throw new Error(Array.isArray(json.message) ? json.message[0] : json.message || 'Error al cargar el reporte');
      setData(json);
    } catch (err: any) {
      setError(err.message || 'Error al cargar el reporte');
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [from, to, type, status]);

  useEffect(() => {
    fetchSummary();
  }, [fetchSummary]);

  const pdfUrl = useMemo(() => {
    const qs = new URLSearchParams({ from, to });
    if (type !== 'ALL') qs.set('type', type);
    if (status !== 'ALL') qs.set('status', status);
    return `/api/proxy/payroll-runs/summary/pdf?${qs.toString()}`;
  }, [from, to, type, status]);

  // Filtrado rápido en pantalla por empleado o departamento
  const filtered = useMemo(() => {
    if (!data) return null;
    const q = search.trim().toLowerCase();
    if (!q) return { departments: data.departments, grandTotal: data.grandTotal, isFiltered: false };

    const grandPerRun: Record<string, RunAmountBreakdown> = {};
    let grandSalary = 0;
    let grandSundayHoliday = 0;
    let grandOvertime = 0;
    let grandTotal = 0;
    let empCount = 0;

    const departments: SummaryDepartmentGroup[] = [];
    for (const g of data.departments) {
      const deptMatch = g.department.toLowerCase().includes(q);
      const emps = deptMatch
        ? g.employees
        : g.employees.filter(
            (e) =>
              e.employeeName.toLowerCase().includes(q) ||
              e.employeeCode.toLowerCase().includes(q) ||
              e.position.toLowerCase().includes(q),
          );
      if (emps.length === 0) continue;

      const subPerRun: Record<string, RunAmountBreakdown> = {};
      let subSalary = 0;
      let subSundayHoliday = 0;
      let subOvertime = 0;
      let subTotal = 0;

      for (const e of emps) {
        empCount++;
        subSalary = r2(subSalary + e.salaryBs);
        subSundayHoliday = r2(subSundayHoliday + (e.sundayHolidayBs ?? 0));
        subOvertime = r2(subOvertime + e.overtimeBs);
        subTotal = r2(subTotal + e.totalBs);
        for (const [rid, v] of Object.entries(e.perRun)) {
          const prev = subPerRun[rid];
          subPerRun[rid] = prev
            ? {
                salaryBs: r2(prev.salaryBs + v.salaryBs),
                sundayHolidayBs: r2(prev.sundayHolidayBs + (v.sundayHolidayBs ?? 0)),
                overtimeBs: r2(prev.overtimeBs + v.overtimeBs),
                totalBs: r2(prev.totalBs + v.totalBs),
              }
            : { ...v, sundayHolidayBs: v.sundayHolidayBs ?? 0 };
        }
      }

      grandSalary = r2(grandSalary + subSalary);
      grandSundayHoliday = r2(grandSundayHoliday + subSundayHoliday);
      grandOvertime = r2(grandOvertime + subOvertime);
      grandTotal = r2(grandTotal + subTotal);
      for (const [rid, v] of Object.entries(subPerRun)) {
        const prev = grandPerRun[rid];
        grandPerRun[rid] = prev
          ? {
              salaryBs: r2(prev.salaryBs + v.salaryBs),
              sundayHolidayBs: r2(prev.sundayHolidayBs + (v.sundayHolidayBs ?? 0)),
              overtimeBs: r2(prev.overtimeBs + v.overtimeBs),
              totalBs: r2(prev.totalBs + v.totalBs),
            }
          : { ...v, sundayHolidayBs: v.sundayHolidayBs ?? 0 };
      }

      departments.push({
        department: g.department,
        employees: emps,
        subtotal: {
          perRun: subPerRun,
          salaryBs: subSalary,
          sundayHolidayBs: subSundayHoliday,
          overtimeBs: subOvertime,
          totalBs: subTotal,
        },
      });
    }

    return {
      departments,
      grandTotal: {
        employeeCount: empCount,
        perRun: grandPerRun,
        salaryBs: grandSalary,
        sundayHolidayBs: grandSundayHoliday,
        overtimeBs: grandOvertime,
        totalBs: grandTotal,
      },
      isFiltered: true,
    };
  }, [data, search]);

  const runs = data?.runs ?? [];
  const showHoliday = runs.some((r) => (r.calcVersion ?? 1) >= 2 || (r.totalSundayHolidayBs ?? 0) > 0);
  const totalCols = 1 + runs.length + (showHoliday ? 4 : 3);

  async function handleExportExcel() {
    if (!data || !filtered || data.runs.length === 0) return;
    setExporting(true);
    try {
      const XLSX = await import('xlsx');

      // Hoja 1: Matriz consolidada (igual a la tabla y al PDF)
      const summaryRows: Record<string, any>[] = [];
      for (const g of filtered.departments) {
        for (const e of g.employees) {
          const row: Record<string, any> = {
            Departamento: g.department,
            Codigo: e.employeeCode,
            Empleado: e.employeeName,
          };
          for (const r of runs) {
            const label = `${r.number || r.id} (${fmtShortDate(r.periodFrom)}-${fmtShortDate(r.periodTo)})`;
            row[label] = e.perRun[r.id]?.totalBs ?? 0;
          }
          row['Salario'] = e.salaryBs;
          if (showHoliday) row['Dom./Fer.'] = e.sundayHolidayBs ?? 0;
          row['Total HE'] = e.overtimeBs;
          row['Total'] = e.totalBs;
          summaryRows.push(row);
        }
      }
      const totalRow: Record<string, any> = {
        Departamento: '',
        Codigo: '',
        Empleado: `TOTAL GENERAL (${filtered.grandTotal.employeeCount})`,
      };
      for (const r of runs) {
        const label = `${r.number || r.id} (${fmtShortDate(r.periodFrom)}-${fmtShortDate(r.periodTo)})`;
        totalRow[label] = filtered.grandTotal.perRun[r.id]?.totalBs ?? 0;
      }
      totalRow['Salario'] = filtered.grandTotal.salaryBs;
      if (showHoliday) totalRow['Dom./Fer.'] = filtered.grandTotal.sundayHolidayBs ?? 0;
      totalRow['Total HE'] = filtered.grandTotal.overtimeBs;
      totalRow['Total'] = filtered.grandTotal.totalBs;
      summaryRows.push(totalRow);

      // Hoja 2: Desglose por empleado y corrida (Salario, [Dom./Fer.,] Total HE, Total de cada corrida)
      const detailRows: Record<string, any>[] = [];
      for (const g of filtered.departments) {
        for (const e of g.employees) {
          for (const r of runs) {
            const cell = e.perRun[r.id];
            if (!cell) continue;
            const dRow: Record<string, any> = {
              Departamento: g.department,
              Codigo: e.employeeCode,
              Empleado: e.employeeName,
              Corrida: r.number || r.id,
              Tipo: TYPE_LABEL[r.type] || r.type,
              Periodo: `${fmtDate(r.periodFrom)} - ${fmtDate(r.periodTo)}`,
              Salario: cell.salaryBs,
            };
            if (showHoliday) dRow['Dom./Fer.'] = cell.sundayHolidayBs ?? 0;
            dRow['Total HE'] = cell.overtimeBs;
            dRow['Total'] = cell.totalBs;
            detailRows.push(dRow);
          }
        }
      }

      const wb = XLSX.utils.book_new();
      const ws1 = XLSX.utils.json_to_sheet(summaryRows);
      const ws2 = XLSX.utils.json_to_sheet(detailRows);
      XLSX.utils.book_append_sheet(wb, ws1, 'Consolidado');
      XLSX.utils.book_append_sheet(wb, ws2, 'Detalle por corrida');
      XLSX.writeFile(wb, `reporte-nomina-${from}_a_${to}.xlsx`);
    } finally {
      setExporting(false);
    }
  }

  function applyPreset(offsetMonths: number) {
    const r = getMonthRange(offsetMonths);
    setFrom(r.from);
    setTo(r.to);
  }

  function toggleExpand(empId: string) {
    setExpandedEmp((prev) => ({ ...prev, [empId]: !prev[empId] }));
  }

  return (
    <div className="space-y-4">
      {/* Barra de filtros */}
      <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Desde</label>
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className={filterInputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Hasta</label>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className={filterInputCls}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Frecuencia</label>
            <select value={type} onChange={(e) => setType(e.target.value)} className={filterInputCls}>
              <option value="ALL">Todas</option>
              <option value="WEEKLY">Semanal</option>
              <option value="BIWEEKLY">Quincenal</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1">Estado</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className={filterInputCls}>
              <option value="ALL">Todas</option>
              <option value="CLOSED">Solo cerradas</option>
              <option value="DRAFT">Solo borrador</option>
            </select>
          </div>
          <div className="flex items-center gap-1.5 pb-0.5">
            <button
              type="button"
              onClick={() => applyPreset(0)}
              className="px-2.5 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-colors flex items-center gap-1.5"
            >
              <Calendar size={13} /> Mes actual
            </button>
            <button
              type="button"
              onClick={() => applyPreset(-1)}
              className="px-2.5 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-colors"
            >
              Mes anterior
            </button>
          </div>

          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-medium text-slate-400 mb-1">Buscar empleado o departamento</label>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Nombre, codigo o departamento..."
                className={`${filterInputCls} pl-8 w-full`}
              />
            </div>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <a
              href={pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`px-3.5 py-2 rounded-lg text-sm font-medium border transition-colors flex items-center gap-2 ${
                runs.length === 0
                  ? 'pointer-events-none opacity-40 bg-slate-800 border-slate-700 text-slate-400'
                  : 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-slate-200'
              }`}
            >
              <FileText size={15} className="text-red-400" /> PDF
            </a>
            <button
              type="button"
              onClick={handleExportExcel}
              disabled={exporting || runs.length === 0}
              className="px-3.5 py-2 rounded-lg text-sm font-medium bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 transition-colors disabled:opacity-40 flex items-center gap-2"
            >
              {exporting ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} Excel
            </button>
          </div>
        </div>

        {/* Chips de corridas incluidas */}
        {runs.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-700/40">
            <span className="text-xs text-slate-500 mr-1 flex items-center gap-1">
              <Layers size={12} /> {runs.length} corrida(s) incluida(s):
            </span>
            {runs.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => router.push(`/payroll/runs/${r.id}`)}
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-300 transition-colors"
                title={`Abrir ${r.number} (${TYPE_LABEL[r.type] || r.type}, Tasa ${fmt(r.exchangeRate)})`}
              >
                <span className="font-mono text-green-400">{r.number || 'S/N'}</span>
                <span className="text-slate-400">{fmtShortDate(r.periodFrom)}–{fmtShortDate(r.periodTo)}</span>
                {r.status === 'DRAFT' && (
                  <span className="text-[10px] px-1 rounded bg-amber-500/15 text-amber-400">Borrador</span>
                )}
              </button>
            ))}
          </div>
        )}
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
          {error}
        </div>
      )}

      {/* Tarjetas resumen */}
      {filtered && !loading && (
        <div className={`grid grid-cols-2 ${showHoliday ? 'lg:grid-cols-5' : 'lg:grid-cols-4'} gap-3`}>
          <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4">
            <p className="text-xs text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
              <Users size={13} className="text-slate-400" /> Empleados {filtered.isFiltered ? '(filtrados)' : ''}
            </p>
            <p className="text-2xl font-bold text-white mt-1 font-mono">{filtered.grandTotal.employeeCount}</p>
            <p className="text-xs text-slate-500 mt-0.5">{runs.length} corrida(s) en el rango</p>
          </div>
          <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4">
            <p className="text-xs text-slate-400 uppercase tracking-wider">Salario</p>
            <p className="text-2xl font-bold text-slate-100 mt-1 font-mono">{fmt(filtered.grandTotal.salaryBs)}</p>
            <p className="text-xs text-slate-500 mt-0.5">Bs acumulado</p>
          </div>
          {showHoliday && (
            <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4">
              <p className="text-xs text-sky-300 uppercase tracking-wider">Dom. / Fer.</p>
              <p className="text-2xl font-bold text-sky-300 mt-1 font-mono">{fmt(filtered.grandTotal.sundayHolidayBs ?? 0)}</p>
              <p className="text-xs text-slate-500 mt-0.5">Bs domingos y feriados</p>
            </div>
          )}
          <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4">
            <p className="text-xs text-slate-400 uppercase tracking-wider">Total HE</p>
            <p className="text-2xl font-bold text-amber-300 mt-1 font-mono">{fmt(filtered.grandTotal.overtimeBs)}</p>
            <p className="text-xs text-slate-500 mt-0.5">Bs horas extra</p>
          </div>
          <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-4">
            <p className="text-xs text-emerald-300 uppercase tracking-wider font-semibold">Total</p>
            <p className="text-2xl font-bold text-emerald-400 mt-1 font-mono">{fmt(filtered.grandTotal.totalBs)}</p>
            <p className="text-xs text-emerald-300/70 mt-0.5">Bs cobrado en el período</p>
          </div>
        </div>
      )}

      {/* Tabla consolidada por departamento y empleado */}
      <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-slate-800/90 border-b border-slate-700/60">
                <th className="sticky left-0 z-10 bg-slate-800/95 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider px-4 py-3 min-w-[220px]">
                  Empleado
                </th>
                {runs.map((r) => (
                  <th
                    key={r.id}
                    className="text-right text-xs font-semibold text-slate-300 px-3 py-2.5 whitespace-nowrap min-w-[115px]"
                  >
                    <div className="font-mono text-green-400">{r.number || 'S/N'}</div>
                    <div className="text-[10px] font-normal text-slate-500">
                      {fmtShortDate(r.periodFrom)} – {fmtShortDate(r.periodTo)}
                    </div>
                  </th>
                ))}
                <th className="text-right text-xs font-semibold text-slate-300 uppercase tracking-wider px-3 py-3 whitespace-nowrap bg-slate-800/95 border-l border-slate-700/60 min-w-[115px]">
                  Salario
                </th>
                {showHoliday && (
                  <th className="text-right text-xs font-semibold text-sky-300 uppercase tracking-wider px-3 py-3 whitespace-nowrap bg-slate-800/95 min-w-[105px]">
                    Dom./Fer.
                  </th>
                )}
                <th className="text-right text-xs font-semibold text-amber-300 uppercase tracking-wider px-3 py-3 whitespace-nowrap bg-slate-800/95 min-w-[105px]">
                  Total HE
                </th>
                <th className="text-right text-xs font-semibold text-emerald-400 uppercase tracking-wider px-4 py-3 whitespace-nowrap bg-slate-800/95 min-w-[120px]">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={totalCols} className="text-center py-14 text-slate-400">
                    <Loader2 className="animate-spin inline mr-2 text-green-400" size={18} />
                    Calculando reporte...
                  </td>
                </tr>
              ) : !filtered || filtered.departments.length === 0 ? (
                <tr>
                  <td colSpan={totalCols} className="text-center py-14 text-slate-500 text-sm">
                    {runs.length === 0
                      ? 'No hay corridas de nómina en el rango de fechas seleccionado.'
                      : 'No hay empleados que coincidan con la búsqueda.'}
                  </td>
                </tr>
              ) : (
                <>
                  {filtered.departments.map((group) => (
                    <Fragment key={group.department}>
                      {/* Cabecera de departamento */}
                      <tr className="bg-emerald-950/30 border-t border-slate-700/60">
                        <td
                          colSpan={totalCols}
                          className="px-4 py-2 text-xs font-bold tracking-wider uppercase text-emerald-400"
                        >
                          {group.department} ({group.employees.length})
                        </td>
                      </tr>

                      {/* Filas de empleados */}
                      {group.employees.map((emp) => {
                        const isOpen = !!expandedEmp[emp.employeeId];
                        return (
                          <Fragment key={emp.employeeId}>
                            <tr
                              onClick={() => toggleExpand(emp.employeeId)}
                              className="border-t border-slate-700/30 hover:bg-slate-800/50 transition-colors cursor-pointer"
                            >
                              <td className="sticky left-0 z-10 bg-slate-900/95 px-4 py-2.5 text-sm text-slate-200 whitespace-nowrap">
                                <div className="flex items-center gap-2">
                                  {isOpen ? (
                                    <ChevronDown size={14} className="text-slate-500 shrink-0" />
                                  ) : (
                                    <ChevronRight size={14} className="text-slate-500 shrink-0" />
                                  )}
                                  {emp.employeeCode && (
                                    <span className="font-mono text-xs text-slate-500">{emp.employeeCode}</span>
                                  )}
                                  <span className="font-medium text-white">{emp.employeeName}</span>
                                </div>
                              </td>
                              {runs.map((r) => {
                                const cell = emp.perRun[r.id];
                                return (
                                  <td
                                    key={r.id}
                                    className="px-3 py-2.5 text-sm text-right font-mono text-slate-300 whitespace-nowrap"
                                    title={
                                      cell
                                        ? `${r.number}: Salario ${fmt(cell.salaryBs)} Bs${showHoliday ? ` · Dom./Fer. ${fmt(cell.sundayHolidayBs ?? 0)} Bs` : ''} · Total HE ${fmt(cell.overtimeBs)} Bs · Total ${fmt(cell.totalBs)} Bs`
                                        : 'No participó en esta corrida'
                                    }
                                  >
                                    {cell ? fmt(cell.totalBs) : <span className="text-slate-600">—</span>}
                                  </td>
                                );
                              })}
                              <td className="px-3 py-2.5 text-sm text-right font-mono text-slate-200 whitespace-nowrap border-l border-slate-700/40 bg-slate-900/30">
                                {fmt(emp.salaryBs)}
                              </td>
                              {showHoliday && (
                                <td className="px-3 py-2.5 text-sm text-right font-mono text-sky-300/90 whitespace-nowrap bg-slate-900/30">
                                  {fmt(emp.sundayHolidayBs ?? 0)}
                                </td>
                              )}
                              <td className="px-3 py-2.5 text-sm text-right font-mono text-amber-300/90 whitespace-nowrap bg-slate-900/30">
                                {fmt(emp.overtimeBs)}
                              </td>
                              <td className="px-4 py-2.5 text-sm text-right font-mono font-semibold text-emerald-400 whitespace-nowrap bg-slate-900/30">
                                {fmt(emp.totalBs)}
                              </td>
                            </tr>

                            {/* Desglose expandible por corrida del empleado */}
                            {isOpen && (
                              <tr className="bg-slate-950/60 border-t border-slate-800">
                                <td colSpan={totalCols} className="px-6 py-3">
                                  <div className="max-w-3xl rounded-lg border border-slate-700/50 overflow-hidden">
                                    <table className="w-full text-xs">
                                      <thead>
                                        <tr className="bg-slate-800/80 text-slate-400">
                                          <th className="text-left px-3 py-1.5 font-semibold">Corrida</th>
                                          <th className="text-left px-3 py-1.5 font-semibold">Período</th>
                                          <th className="text-left px-3 py-1.5 font-semibold">Tipo</th>
                                          <th className="text-right px-3 py-1.5 font-semibold">Salario</th>
                                          {showHoliday && (
                                            <th className="text-right px-3 py-1.5 font-semibold text-sky-300">Dom./Fer.</th>
                                          )}
                                          <th className="text-right px-3 py-1.5 font-semibold text-amber-300">Total HE</th>
                                          <th className="text-right px-3 py-1.5 font-semibold text-emerald-400">Total</th>
                                        </tr>
                                      </thead>
                                      <tbody>
                                        {runs
                                          .filter((r) => emp.perRun[r.id])
                                          .map((r) => {
                                            const c = emp.perRun[r.id];
                                            return (
                                              <tr key={r.id} className="border-t border-slate-800/80 text-slate-300">
                                                <td className="px-3 py-1.5 font-mono">
                                                  <button
                                                    type="button"
                                                    onClick={(ev) => { ev.stopPropagation(); router.push(`/payroll/runs/${r.id}`); }}
                                                    className="text-green-400 hover:underline"
                                                  >
                                                    {r.number || r.id}
                                                  </button>
                                                </td>
                                                <td className="px-3 py-1.5">{fmtDate(r.periodFrom)} — {fmtDate(r.periodTo)}</td>
                                                <td className="px-3 py-1.5 text-slate-400">{TYPE_LABEL[r.type] || r.type}</td>
                                                <td className="px-3 py-1.5 text-right font-mono">{fmt(c.salaryBs)}</td>
                                                {showHoliday && (
                                                  <td className="px-3 py-1.5 text-right font-mono text-sky-300">{fmt(c.sundayHolidayBs ?? 0)}</td>
                                                )}
                                                <td className="px-3 py-1.5 text-right font-mono text-amber-300">{fmt(c.overtimeBs)}</td>
                                                <td className="px-3 py-1.5 text-right font-mono font-semibold text-emerald-400">{fmt(c.totalBs)}</td>
                                              </tr>
                                            );
                                          })}
                                      </tbody>
                                    </table>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })}

                      {/* Subtotal departamento */}
                      <tr className="bg-slate-800/60 border-t border-slate-700/50">
                        <td className="sticky left-0 z-10 bg-slate-800/95 px-4 py-2 text-xs font-semibold text-slate-300">
                          Subtotal {group.department} ({group.employees.length})
                        </td>
                        {runs.map((r) => {
                          const cell = group.subtotal.perRun[r.id];
                          return (
                            <td key={r.id} className="px-3 py-2 text-xs text-right font-mono font-semibold text-slate-300 whitespace-nowrap">
                              {cell ? fmt(cell.totalBs) : '—'}
                            </td>
                          );
                        })}
                        <td className="px-3 py-2 text-xs text-right font-mono font-semibold text-slate-200 whitespace-nowrap border-l border-slate-700/50">
                          {fmt(group.subtotal.salaryBs)}
                        </td>
                        {showHoliday && (
                          <td className="px-3 py-2 text-xs text-right font-mono font-semibold text-sky-300 whitespace-nowrap">
                            {fmt(group.subtotal.sundayHolidayBs ?? 0)}
                          </td>
                        )}
                        <td className="px-3 py-2 text-xs text-right font-mono font-semibold text-amber-300 whitespace-nowrap">
                          {fmt(group.subtotal.overtimeBs)}
                        </td>
                        <td className="px-4 py-2 text-xs text-right font-mono font-bold text-emerald-400 whitespace-nowrap">
                          {fmt(group.subtotal.totalBs)}
                        </td>
                      </tr>
                    </Fragment>
                  ))}

                  {/* Total general */}
                  <tr className="bg-slate-900 border-t-2 border-emerald-500/40">
                    <td className="sticky left-0 z-10 bg-slate-900 px-4 py-3 text-sm font-bold text-white whitespace-nowrap">
                      TOTAL GENERAL ({filtered.grandTotal.employeeCount})
                    </td>
                    {runs.map((r) => {
                      const cell = filtered.grandTotal.perRun[r.id];
                      return (
                        <td key={r.id} className="px-3 py-3 text-sm text-right font-mono font-bold text-white whitespace-nowrap">
                          {cell ? fmt(cell.totalBs) : '—'}
                        </td>
                      );
                    })}
                    <td className="px-3 py-3 text-sm text-right font-mono font-bold text-white whitespace-nowrap border-l border-slate-700/60">
                      {fmt(filtered.grandTotal.salaryBs)}
                    </td>
                    {showHoliday && (
                      <td className="px-3 py-3 text-sm text-right font-mono font-bold text-sky-300 whitespace-nowrap">
                        {fmt(filtered.grandTotal.sundayHolidayBs ?? 0)}
                      </td>
                    )}
                    <td className="px-3 py-3 text-sm text-right font-mono font-bold text-amber-300 whitespace-nowrap">
                      {fmt(filtered.grandTotal.overtimeBs)}
                    </td>
                    <td className="px-4 py-3 text-sm text-right font-mono font-bold text-emerald-400 whitespace-nowrap">
                      {fmt(filtered.grandTotal.totalBs)}
                    </td>
                  </tr>
                </>
              )}
            </tbody>
          </table>
        </div>
        {runs.length > 0 && (
          <div className="px-4 py-2.5 bg-slate-900/50 border-t border-slate-700/40 text-xs text-slate-500">
            Haz clic en cualquier empleado para ver el desglose de <span className="text-slate-300">Salario</span>, <span className="text-amber-300/90">Total HE</span> y <span className="text-emerald-400">Total</span> por cada corrida (montos en Bs, mismos cálculos de la Relación PDF).
          </div>
        )}
      </div>
    </div>
  );
}

const filterInputCls = 'bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-green-500';
