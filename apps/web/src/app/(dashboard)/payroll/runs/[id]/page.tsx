'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Save, Lock, Loader2, RefreshCw, Users, FileText, Files, Mail, Check, X, ChevronDown, Receipt } from 'lucide-react';
import CloseRunModal, { type ClosePayload } from './close-run-modal';

interface Line {
  id: string;
  salaryBaseUsd: number;
  daysWorked: number;
  daysRest: number;
  sundayHolidayDays: number;
  overtimeDayHours: number;
  overtimeNightHours: number;
  bonusUsd: number;
  manualDeductionUsd: number;
  creditDeductionBs: number;
  salaryBs: number;
  sundayHolidayBs: number;
  restBs: number;
  overtimeBs: number;
  bonusBs: number;
  grossBs: number;
  ivssBs: number;
  faovBs: number;
  totalDeductionsBs: number;
  netBs: number;
  netUsd: number;
  receiptSentAt: string | null;
  employee: { code: string | null; department: { name: string } | null; customerDebtUsd?: number; customer: { name: string; email?: string | null } };
}

interface Run {
  id: string;
  number: string | null;
  type: string;
  calcVersion?: number;
  periodFrom: string;
  periodTo: string;
  exchangeRate: number;
  rateDate: string | null;
  status: string;
  totalGrossBs: number;
  totalDeductionsBs: number;
  totalNetBs: number;
  lines: Line[];
  // Gasto "Nomina" generado al cerrar (total bruto)
  expense?: {
    id: string;
    amountUsd: number;
    amountBs: number;
    isCredit: boolean;
    cashSession: { cashRegister: { name: string | null; code: string } | null } | null;
    method: { name: string } | null;
    supplier: { name: string } | null;
  } | null;
}

const TYPE_LABEL: Record<string, string> = { WEEKLY: 'Semanal', BIWEEKLY: 'Quincenal' };
const fmt = (n: number) => (n ?? 0).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtDate = (s: string) => new Date(s).toLocaleDateString('es-VE', { timeZone: 'UTC' });

// Campos capturables por el usuario (v2 añade días domingo/feriado)
const INPUT_FIELDS_V1 = ['daysWorked', 'daysRest', 'overtimeDayHours', 'overtimeNightHours', 'bonusUsd', 'manualDeductionUsd', 'creditDeductionBs'] as const;
const INPUT_FIELDS_V2 = ['daysWorked', 'daysRest', 'sundayHolidayDays', 'overtimeDayHours', 'overtimeNightHours', 'bonusUsd', 'manualDeductionUsd', 'creditDeductionBs'] as const;
type InputField = typeof INPUT_FIELDS_V2[number];

export default function PayrollRunDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [run, setRun] = useState<Run | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [closing, setClosing] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  // Popover de deducción de crédito por % de la deuda (por línea)
  const [pctOpen, setPctOpen] = useState<string | null>(null);
  const [pctVal, setPctVal] = useState('30');
  // Modal: preguntar si el recibo se genera con o sin horas extra. Guarda la URL base del PDF.
  const [otAsk, setOtAsk] = useState<string | null>(null);
  // Dropdown de reportes (relación, relación neto+HE, recibos)
  const [reportsOpen, setReportsOpen] = useState(false);
  // Edición de la tasa: fecha de la tasa (editable) + tasa (editable). A veces la tasa se
  // registra al día siguiente, por eso la fecha es aparte del período.
  const [rateDateInput, setRateDateInput] = useState('');
  const [rateInput, setRateInput] = useState('');
  const [savingRate, setSavingRate] = useState(false);
  const [rateHint, setRateHint] = useState<string | null>(null);

  function openReceipt(includeOvertime: boolean) {
    if (!otAsk) return;
    window.open(`${otAsk}?overtime=${includeOvertime}`, '_blank', 'noopener,noreferrer');
    setOtAsk(null);
  }

  // Envío de recibos por correo
  const [sendOpen, setSendOpen] = useState(false);
  const [sendOvertime, setSendOvertime] = useState(true);
  const [sending, setSending] = useState(false);
  const [sendResult, setSendResult] = useState<{ total: number; sentCount: number; noEmailCount: number; failedCount: number; noEmail: { name: string }[]; failed: { name: string; error: string }[] } | null>(null);

  const [resendingId, setResendingId] = useState<string | null>(null);
  async function resendOne(l: Line) {
    if (!(l.employee.customer.email || '').trim()) {
      setMessage({ type: 'error', text: `${l.employee.customer.name} no tiene correo registrado` });
      return;
    }
    setResendingId(l.id); setMessage(null);
    try {
      const res = await fetch(`/api/proxy/payroll-runs/${id}/send-receipts`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ includeOvertime: true, lineIds: [l.id] }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(Array.isArray(data.message) ? data.message[0] : data.message);
      if (data.sentCount === 1) setMessage({ type: 'success', text: `Recibo enviado a ${l.employee.customer.name}` });
      else setMessage({ type: 'error', text: data.failed?.[0]?.error || 'No se pudo enviar el recibo' });
      await fetchRun();
    } catch (err: any) { setMessage({ type: 'error', text: err.message }); }
    setResendingId(null);
  }

  async function handleSendReceipts(lineIds?: string[]) {
    setSending(true); setSendResult(null); setMessage(null);
    try {
      const res = await fetch(`/api/proxy/payroll-runs/${id}/send-receipts`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ includeOvertime: sendOvertime, ...(lineIds ? { lineIds } : {}) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(Array.isArray(data.message) ? data.message[0] : data.message);
      setSendResult(data);
      await fetchRun(); // refresca receiptSentAt
    } catch (err: any) { setMessage({ type: 'error', text: err.message }); setSendOpen(false); }
    setSending(false);
  }

  const fetchRun = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/proxy/payroll-runs/${id}`);
      if (res.ok) setRun(await res.json());
    } catch { /* empty */ }
    setLoading(false);
  }, [id]);

  useEffect(() => { fetchRun(); }, [fetchRun]);
  useEffect(() => { if (run) document.title = `${run.number || 'Corrida'} | Trinity ERP`; }, [run]);
  // Sincroniza los campos editables de tasa con lo persistido cada vez que llega la corrida.
  useEffect(() => {
    if (run) {
      setRateDateInput(run.rateDate ? run.rateDate.slice(0, 10) : '');
      setRateInput(String(run.exchangeRate ?? ''));
      setRateHint(null);
    }
  }, [run]);

  const isDraft = run?.status === 'DRAFT';
  const isV2 = (run?.calcVersion ?? 1) >= 2;
  const inputFields = isV2 ? INPUT_FIELDS_V2 : INPUT_FIELDS_V1;
  const [savingVersion, setSavingVersion] = useState(false);

  async function handleChangeVersion(nextVersion: number) {
    if (!run || !isDraft || nextVersion === (run.calcVersion ?? 1)) return;
    setSavingVersion(true); setMessage(null);
    try {
      const res = await fetch(`/api/proxy/payroll-runs/${id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ calcVersion: nextVersion }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(Array.isArray(data.message) ? data.message[0] : data.message);
      setRun(data);
      setMessage({ type: 'success', text: `Versión de cálculo cambiada a v${nextVersion} y montos recalculados` });
    } catch (err: any) { setMessage({ type: 'error', text: err.message }); }
    setSavingVersion(false);
  }

  // Al cambiar la fecha de la tasa, trae la tasa registrada de ese día (editable después).
  async function onRateDateChange(date: string) {
    setRateDateInput(date);
    setRateHint(null);
    if (!date) return;
    try {
      const res = await fetch(`/api/proxy/exchange-rate/by-date?date=${date}`);
      const data = await res.json().catch(() => null);
      if (data && data.rate) {
        setRateInput(String(data.rate));
        setRateHint(`Tasa del ${fmtDate(date)}: ${fmt(data.rate)} Bs/$`);
      } else {
        setRateHint('No hay tasa registrada para ese día — ingrésala manualmente.');
      }
    } catch { /* empty */ }
  }

  async function handleSaveRate() {
    if (!run) return;
    const rateNum = Number(rateInput);
    if (!rateNum || rateNum <= 0) { setMessage({ type: 'error', text: 'La tasa debe ser mayor a 0' }); return; }
    setSavingRate(true); setMessage(null);
    try {
      const body: { exchangeRate: number; rateDate?: string } = { exchangeRate: rateNum };
      if (rateDateInput) body.rateDate = rateDateInput;
      const res = await fetch(`/api/proxy/payroll-runs/${id}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(Array.isArray(data.message) ? data.message[0] : data.message);
      setRun(data);
      setMessage({ type: 'success', text: 'Tasa actualizada y montos recalculados' });
    } catch (err: any) { setMessage({ type: 'error', text: err.message }); }
    setSavingRate(false);
  }

  function setLineInput(lineId: string, field: InputField, value: number) {
    setRun((r) => r ? { ...r, lines: r.lines.map((l) => l.id === lineId ? { ...l, [field]: value } : l) } : r);
  }

  // Aplica un % (o monto USD) de la deuda como deducción de crédito (en Bs), tope = deuda total.
  function applyCreditPct(lineId: string, debtUsd: number, pct: number) {
    if (!run) return;
    const usd = Math.min(debtUsd, Math.max(0, (debtUsd * pct) / 100));
    const bs = Math.round(usd * run.exchangeRate * 100) / 100;
    setLineInput(lineId, 'creditDeductionBs', bs);
    setPctOpen(null);
  }

  async function handleSave() {
    if (!run) return;
    setSaving(true); setMessage(null);
    try {
      const res = await fetch(`/api/proxy/payroll-runs/${id}/lines`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          lines: run.lines.map((l) => ({
            id: l.id,
            daysWorked: l.daysWorked, daysRest: l.daysRest,
            sundayHolidayDays: l.sundayHolidayDays ?? 0,
            overtimeDayHours: l.overtimeDayHours, overtimeNightHours: l.overtimeNightHours,
            bonusUsd: l.bonusUsd,
            manualDeductionUsd: l.manualDeductionUsd, creditDeductionBs: l.creditDeductionBs,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(Array.isArray(data.message) ? data.message[0] : data.message);
      setRun(data);
      setMessage({ type: 'success', text: 'Cálculo actualizado' });
    } catch (err: any) { setMessage({ type: 'error', text: err.message }); }
    setSaving(false);
  }

  async function handleSync() {
    setSyncing(true); setMessage(null);
    try {
      const res = await fetch(`/api/proxy/payroll-runs/${id}/sync-employees`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(Array.isArray(data.message) ? data.message[0] : data.message);
      setRun(data);
      setMessage({ type: 'success', text: 'Empleados sincronizados' });
    } catch (err: any) { setMessage({ type: 'error', text: err.message }); }
    setSyncing(false);
  }

  async function handleClose(payload: ClosePayload) {
    setClosing(true); setMessage(null);
    try {
      const res = await fetch(`/api/proxy/payroll-runs/${id}/close`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(Array.isArray(data.message) ? data.message[0] : data.message);
      setRun(data);
      setCloseOpen(false);
      setMessage({ type: 'success', text: data.expense ? 'Corrida cerrada y gasto de nómina registrado' : 'Corrida cerrada' });
    } catch (err: any) {
      setCloseOpen(false);
      setMessage({ type: 'error', text: err.message });
    }
    setClosing(false);
  }

  if (loading) return <div className="flex items-center justify-center py-32"><Loader2 className="animate-spin text-green-400" size={32} /></div>;
  if (!run) return <div className="text-center py-32 text-slate-500">Corrida no encontrada</div>;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button onClick={() => router.push('/payroll/runs')} className="p-2 rounded-lg border border-slate-600 text-slate-400 hover:text-white hover:border-slate-500 transition-colors"><ArrowLeft size={18} /></button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-white">{run.number}</h1>
              <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-semibold border ${run.status === 'CLOSED' ? 'bg-slate-500/15 text-slate-300 border-slate-500/30' : 'bg-amber-500/15 text-amber-400 border-amber-500/30'}`}>{run.status === 'CLOSED' ? 'Cerrada' : 'Borrador'}</span>
              <span
                className={`inline-flex px-2 py-0.5 rounded-full text-xs font-mono font-semibold border ${
                  isV2
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-slate-700/50 text-slate-300 border-slate-600/50'
                }`}
                title={isV2 ? 'Descanso promediado + Domingo/Feriado' : 'Fórmula clásica (descanso fijo)'}
              >
                {isV2 ? 'Fórmula v2' : 'Fórmula v1'}
              </span>
            </div>
            <p className="text-sm text-slate-400">{TYPE_LABEL[run.type]} · {fmtDate(run.periodFrom)} — {fmtDate(run.periodTo)} · Tasa {fmt(run.exchangeRate)} Bs/$</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <button onClick={() => setReportsOpen((o) => !o)} className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-colors">
              <FileText size={15} /> Reportes <ChevronDown size={14} className={`transition-transform ${reportsOpen ? 'rotate-180' : ''}`} />
            </button>
            {reportsOpen && (
              <>
                {/* backdrop para cerrar al hacer click afuera */}
                <div className="fixed inset-0 z-10" onClick={() => setReportsOpen(false)} />
                <div className="absolute right-0 mt-1 w-64 z-20 rounded-lg border border-slate-700 bg-slate-800 shadow-xl py-1">
                  <a
                    href={`/api/proxy/payroll-runs/${id}/relation/pdf`} target="_blank" rel="noopener noreferrer"
                    onClick={() => setReportsOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-sm text-slate-300 hover:bg-slate-700 transition-colors"
                  >
                    <FileText size={15} /> Relacion PDF
                  </a>
                  <a
                    href={`/api/proxy/payroll-runs/${id}/relation-neto/pdf`} target="_blank" rel="noopener noreferrer"
                    onClick={() => setReportsOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-sm text-slate-300 hover:bg-slate-700 transition-colors"
                  >
                    <FileText size={15} /> Relacion PDF (Neto + HE)
                  </a>
                  <button
                    onClick={() => { setReportsOpen(false); setOtAsk(`/api/proxy/payroll-runs/${id}/receipts/pdf`); }}
                    className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-300 hover:bg-slate-700 transition-colors text-left"
                  >
                    <Files size={15} /> Recibos PDF
                  </button>
                </div>
              </>
            )}
          </div>
          <button onClick={() => { setSendResult(null); setSendOpen(true); }} className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-indigo-200 bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/40 transition-colors">
            <Mail size={15} /> Enviar recibos
          </button>
          {isDraft && (
            <>
              <button onClick={handleSync} disabled={syncing} className="flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-colors disabled:opacity-50">
                {syncing ? <Loader2 className="animate-spin" size={15} /> : <Users size={15} />} Sincronizar
              </button>
              <button onClick={handleSave} disabled={saving} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white bg-green-600 hover:bg-green-700 transition-colors disabled:opacity-50">
                {saving ? <Loader2 className="animate-spin" size={15} /> : <Save size={15} />} Guardar y recalcular
              </button>
              <button onClick={() => setCloseOpen(true)} disabled={closing} className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 transition-colors disabled:opacity-50">
                {closing ? <Loader2 className="animate-spin" size={15} /> : <Lock size={15} />} Cerrar corrida
              </button>
            </>
          )}
        </div>
      </div>

      {message && (
        <div className={`p-3 rounded-lg border text-sm ${message.type === 'success' ? 'bg-green-500/10 border-green-500/30 text-green-400' : 'bg-red-500/10 border-red-500/30 text-red-400'}`}>{message.text}</div>
      )}

      {run.expense && (
        <div className="flex flex-wrap items-center gap-2 p-3 rounded-lg border border-slate-700/50 bg-slate-800/40 text-sm text-slate-300">
          <Receipt size={15} className="text-slate-400" />
          <span>
            Gasto de nómina registrado: <span className="font-semibold text-white tabular-nums">Bs {fmt(run.expense.amountBs)}</span>
            <span className="text-slate-400 tabular-nums"> (${fmt(run.expense.amountUsd)})</span>
          </span>
          <span className="text-slate-400">
            · {run.expense.isCredit
              ? `A crédito${run.expense.supplier ? ` — ${run.expense.supplier.name}` : ''}`
              : run.expense.cashSession
                ? `${run.expense.cashSession.cashRegister?.name || `Caja ${run.expense.cashSession.cashRegister?.code ?? ''}`}${run.expense.method ? ` · ${run.expense.method.name}` : ''}`
                : 'Sin caja'}
          </span>
        </div>
      )}

      {/* Tasa de cambio (editable) — la fecha es aparte del período porque a veces la tasa se registra al día siguiente */}
      <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4 flex flex-wrap items-end gap-4">
        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1">Fecha de la tasa</label>
          <input
            type="date" value={rateDateInput} disabled={!isDraft}
            onChange={(e) => onRateDateChange(e.target.value)}
            className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-green-500 disabled:opacity-60 disabled:cursor-not-allowed"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-400 mb-1">Tasa (Bs/$)</label>
          <input
            type="number" min={0} step="any" value={rateInput} disabled={!isDraft}
            onChange={(e) => setRateInput(e.target.value)}
            className="w-32 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-right font-mono text-slate-100 focus:outline-none focus:border-green-500 disabled:opacity-60 disabled:cursor-not-allowed"
          />
        </div>
        {isDraft && (
          <button
            onClick={handleSaveRate} disabled={savingRate}
            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-white bg-green-600 hover:bg-green-700 transition-colors disabled:opacity-50"
          >
            {savingRate ? <Loader2 className="animate-spin" size={15} /> : <Save size={15} />} Aplicar tasa
          </button>
        )}
        <p className="text-[11px] text-slate-500 flex-1 min-w-[200px] self-center">
          {rateHint || (isDraft
            ? 'Al cambiar la fecha se trae la tasa de ese día; puedes ajustarla. Se recalculan todos los montos en Bs.'
            : 'La corrida está cerrada; la tasa y la versión no se pueden editar.')}
        </p>
        <div className="border-l border-slate-700/60 pl-4">
          <label className="block text-[11px] font-medium text-slate-400 mb-1">Versión de cálculo</label>
          <select
            value={run.calcVersion ?? 1}
            disabled={!isDraft || savingVersion}
            onChange={(e) => handleChangeVersion(Number(e.target.value))}
            className="bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-green-500 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <option value={1}>v1 — Clásica</option>
            <option value={2}>v2 — Promediado + Dom./Fer.</option>
          </select>
        </div>
      </div>

      {isDraft && (
        <p className="text-xs text-slate-500 flex items-center gap-1.5"><RefreshCw size={13} /> Al pulsar <span className="text-slate-300">Guardar y recalcular</span> se vuelve a leer el sueldo base de cada empleado y se recalculan todas las columnas.</p>
      )}

      {/* Table */}
      <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl overflow-hidden">
        <div className="overflow-x-auto h-[calc(100vh-190px)] overflow-y-auto">
          <table className="w-full text-xs whitespace-nowrap">
            <thead className="sticky top-0 z-10">
              <tr className="bg-slate-800">
                <Th className="text-left sticky left-0 bg-slate-800">Empleado</Th>
                <Th>Días<br/>trab.</Th>
                <Th>Días<br/>desc.</Th>
                {isV2 && <Th className="text-sky-300">Dom./<br/>Fer.</Th>}
                <Th>HE<br/>diurnas</Th>
                <Th>HE<br/>noct.</Th>
                <Th>Bonif.<br/>USD</Th>
                <Th>Deduc.<br/>USD</Th>
                <Th>Deduc.<br/>créd. Bs</Th>
                <Th className="text-right bg-slate-800/60">Salario<br/>Bs</Th>
                {isV2 && <Th className="text-right bg-slate-800/60 text-sky-300">Dom./Fer.<br/>Bs</Th>}
                <Th className="text-right bg-slate-800/60">HE Bs</Th>
                <Th className="text-right bg-slate-800/60">Bonif.<br/>Bs</Th>
                <Th className="text-right bg-slate-800/60">Bruto<br/>Bs</Th>
                <Th className="text-right bg-slate-800/60">Deduc.<br/>Bs</Th>
                <Th className="text-right bg-slate-800/60">Neto Bs</Th>
                <Th className="text-right bg-slate-800/60">Neto<br/>USD</Th>
                <Th className="bg-slate-800/60"></Th>
              </tr>
            </thead>
            <tbody>
              {run.lines.map((l) => (
                <tr key={l.id} className="border-t border-slate-700/30 hover:bg-slate-800/30">
                  <td className={`px-3 py-2 sticky left-0 bg-slate-900/95 ${pctOpen === l.id ? 'z-40' : ''}`}>
                    <div className="font-medium text-slate-200">{l.employee.customer.name}</div>
                    <div className="text-[10px] text-slate-500">{l.employee.code} · {l.employee.department?.name || 's/depto'} · ${fmt(l.salaryBaseUsd)}</div>
                    {(l.employee.customerDebtUsd ?? 0) > 0.01 && (
                      <div className="relative text-[10px] text-amber-400/90 flex items-center gap-1.5">
                        Deuda CxC: ${fmt(l.employee.customerDebtUsd!)}
                        {isDraft && (
                          <>
                            <button
                              type="button"
                              onClick={() => { setPctOpen(pctOpen === l.id ? null : l.id); setPctVal('30'); }}
                              className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 transition-colors"
                              title="Descontar parte de la deuda"
                            >descontar…</button>
                            <button
                              type="button"
                              onClick={() => applyCreditPct(l.id, l.employee.customerDebtUsd!, 100)}
                              className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 transition-colors"
                              title="Descontar el total de la deuda"
                            >todo</button>
                          </>
                        )}
                        {pctOpen === l.id && (
                          <div className="absolute top-5 left-0 z-50 w-52 bg-slate-800 border border-slate-600 rounded-lg shadow-xl p-2.5 text-slate-200 font-sans">
                            <div className="text-[11px] font-medium mb-1.5">Descontar de ${fmt(l.employee.customerDebtUsd!)}</div>
                            <div className="flex gap-1 mb-2">
                              {[25, 50, 75, 100].map((p) => (
                                <button key={p} type="button" onClick={() => setPctVal(String(p))}
                                  className={`flex-1 text-[10px] py-0.5 rounded ${Number(pctVal) === p ? 'bg-amber-500/30 text-amber-200' : 'bg-slate-700 hover:bg-slate-600 text-slate-300'}`}>{p}%</button>
                              ))}
                            </div>
                            <div className="flex items-center gap-1.5 mb-1.5">
                              <input type="number" min={0} max={100} value={pctVal}
                                onChange={(e) => setPctVal(e.target.value)}
                                className="w-14 bg-slate-900 border border-slate-600 rounded px-1.5 py-1 text-right text-xs font-mono focus:outline-none focus:border-amber-500" />
                              <span className="text-[11px] text-slate-400">% de la deuda</span>
                            </div>
                            <div className="text-[10px] text-slate-400 mb-2">
                              = ${fmt(Math.min(l.employee.customerDebtUsd!, (l.employee.customerDebtUsd! * (Number(pctVal) || 0)) / 100))}
                              {' '}({fmt(Math.round(Math.min(l.employee.customerDebtUsd!, (l.employee.customerDebtUsd! * (Number(pctVal) || 0)) / 100) * run.exchangeRate * 100) / 100)} Bs)
                            </div>
                            <div className="flex gap-1.5">
                              <button type="button" onClick={() => applyCreditPct(l.id, l.employee.customerDebtUsd!, Number(pctVal) || 0)}
                                className="flex-1 text-[11px] py-1 rounded bg-amber-600 hover:bg-amber-500 text-white transition-colors">Aplicar</button>
                              <button type="button" onClick={() => setPctOpen(null)}
                                className="px-2 text-[11px] py-1 rounded bg-slate-700 hover:bg-slate-600 text-slate-300 transition-colors">Cancelar</button>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </td>
                  {inputFields.map((f) => (
                    <td key={f} className="px-1.5 py-1.5">
                      <input
                        type="number" min={0} step="any" disabled={!isDraft}
                        value={(l[f] ?? 0) === 0 ? '' : l[f]}
                        onChange={(e) => setLineInput(l.id, f, Number(e.target.value) || 0)}
                        placeholder="0"
                        className="w-16 bg-slate-800 border border-slate-700 rounded px-1.5 py-1 text-right text-slate-100 font-mono text-xs focus:outline-none focus:border-green-500 disabled:opacity-60 disabled:cursor-not-allowed"
                      />
                    </td>
                  ))}
                  <Td>
                    <div title={isV2 && l.restBs > 0 ? `Incluye días de descanso: Bs ${fmt(l.restBs)}` : undefined}>
                      {fmt(l.salaryBs)}
                      {isV2 && l.daysWorked > 0 && (l.overtimeDayHours > 0 || l.overtimeNightHours > 0 || (l.sundayHolidayDays ?? 0) > 0) && (
                        <div className="text-[9px] text-emerald-400/90 font-sans">desc. prom.</div>
                      )}
                    </div>
                  </Td>
                  {isV2 && <Td className={(l.sundayHolidayBs ?? 0) > 0 ? 'text-sky-300' : ''}>{fmt(l.sundayHolidayBs ?? 0)}</Td>}
                  <Td>{fmt(l.overtimeBs)}</Td>
                  <Td className={l.bonusBs > 0 ? 'text-emerald-300' : ''}>{fmt(l.bonusBs)}</Td>
                  <Td className="text-slate-200">{fmt(l.grossBs)}</Td>
                  <Td className="text-red-300">{fmt(l.totalDeductionsBs)}</Td>
                  <Td className="text-green-300 font-semibold">{fmt(l.netBs)}</Td>
                  <Td>${fmt(l.netUsd)}</Td>
                  <td className="px-2 py-2 text-center whitespace-nowrap">
                    <button onClick={() => setOtAsk(`/api/proxy/payroll-runs/${id}/receipt/${l.id}/pdf`)} className="inline-flex p-1 rounded text-slate-400 hover:text-green-400 hover:bg-green-500/10 transition-colors" title="Recibo PDF">
                      <FileText size={14} />
                    </button>
                    <button
                      onClick={() => resendOne(l)}
                      disabled={resendingId === l.id || !(l.employee.customer.email || '').trim()}
                      className="inline-flex p-1 rounded text-slate-400 hover:text-indigo-400 hover:bg-indigo-500/10 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                      title={(l.employee.customer.email || '').trim() ? (l.receiptSentAt ? `Reenviar recibo (último envío: ${fmtDate(l.receiptSentAt)})` : 'Enviar recibo por correo') : 'Sin correo registrado'}
                    >
                      {resendingId === l.id ? <Loader2 className="animate-spin" size={14} /> : <Mail size={14} />}
                    </button>
                    {l.receiptSentAt && <Check size={12} className="inline text-green-400 ml-0.5" />}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="sticky bottom-0">
              <tr className="bg-slate-800 border-t-2 border-slate-600 font-semibold">
                <td className="px-3 py-2.5 sticky left-0 bg-slate-800 text-slate-300">TOTALES ({run.lines.length})</td>
                <td colSpan={inputFields.length}></td>
                <td colSpan={isV2 ? 4 : 3}></td>
                <Td className="text-slate-100">{fmt(run.totalGrossBs)}</Td>
                <Td className="text-red-300">{fmt(run.totalDeductionsBs)}</Td>
                <Td className="text-green-300">{fmt(run.totalNetBs)}</Td>
                <td></td>
                <td></td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Preguntar: recibo con o sin horas extra */}
      {closeOpen && (
        <CloseRunModal
          runNumber={run.number}
          totalGrossBs={run.totalGrossBs}
          exchangeRate={run.exchangeRate}
          closing={closing}
          onCancel={() => setCloseOpen(false)}
          onConfirm={handleClose}
        />
      )}

      {otAsk && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setOtAsk(null)} />
          <div className="relative bg-slate-900 border border-slate-700/50 rounded-2xl shadow-2xl w-full max-w-sm mx-4 p-6">
            <h2 className="text-lg font-bold text-white mb-1">Generar recibo</h2>
            <p className="text-sm text-slate-400 mb-5">¿Deseas incluir las horas extra en el recibo?</p>
            <div className="flex flex-col gap-2">
              <button onClick={() => openReceipt(true)} className="w-full bg-green-600 hover:bg-green-700 text-white px-4 py-2.5 rounded-lg text-sm font-medium transition-colors">
                Con horas extra
              </button>
              <button onClick={() => openReceipt(false)} className="w-full bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors">
                Sin horas extra
              </button>
              <button onClick={() => setOtAsk(null)} className="w-full text-slate-400 hover:text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors">
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Enviar recibos por correo */}
      {sendOpen && (() => {
        const withEmail = run.lines.filter((l) => (l.employee.customer.email || '').trim()).length;
        const withoutEmail = run.lines.length - withEmail;
        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => !sending && setSendOpen(false)} />
            <div className="relative bg-slate-900 border border-slate-700/50 rounded-2xl shadow-2xl w-full max-w-md mx-4 p-6">
              <h2 className="text-lg font-bold text-white mb-1 flex items-center gap-2"><Mail size={18} /> Enviar recibos por correo</h2>
              {!sendResult ? (
                <>
                  <p className="text-sm text-slate-400 mb-4">
                    Se enviará el recibo PDF individual a cada empleado con correo registrado.
                    <br />
                    <span className="text-slate-300">{withEmail}</span> con correo
                    {withoutEmail > 0 && <> · <span className="text-amber-400">{withoutEmail}</span> sin correo (se omiten)</>}.
                  </p>
                  <label className="flex items-center gap-2 mb-5 text-sm text-slate-300 cursor-pointer">
                    <input type="checkbox" checked={sendOvertime} onChange={(e) => setSendOvertime(e.target.checked)} className="accent-indigo-500" />
                    Incluir horas extra / bonificación en el recibo
                  </label>
                  <div className="flex gap-2">
                    <button onClick={() => handleSendReceipts()} disabled={sending || withEmail === 0}
                      className="flex-1 flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-lg text-sm font-medium transition-colors disabled:opacity-50">
                      {sending ? <><Loader2 className="animate-spin" size={15} /> Enviando…</> : <><Mail size={15} /> Enviar {withEmail} recibo{withEmail === 1 ? '' : 's'}</>}
                    </button>
                    <button onClick={() => setSendOpen(false)} disabled={sending} className="px-4 py-2.5 rounded-lg text-sm font-medium text-slate-300 bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-colors disabled:opacity-50">
                      Cancelar
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="text-sm text-slate-300 mb-3 mt-2">
                    <div className="flex items-center gap-2 text-green-400"><Check size={15} /> Enviados: <b>{sendResult.sentCount}</b></div>
                    {sendResult.noEmailCount > 0 && <div className="flex items-center gap-2 text-amber-400 mt-1"><X size={15} /> Sin correo: <b>{sendResult.noEmailCount}</b></div>}
                    {sendResult.failedCount > 0 && <div className="flex items-center gap-2 text-red-400 mt-1"><X size={15} /> Fallidos: <b>{sendResult.failedCount}</b></div>}
                  </div>
                  {sendResult.failedCount > 0 && (
                    <div className="max-h-32 overflow-auto text-xs text-red-300/90 bg-red-500/5 border border-red-500/20 rounded-lg p-2 mb-3">
                      {sendResult.failed.map((f, i) => <div key={i}>{f.name}: {f.error}</div>)}
                    </div>
                  )}
                  {sendResult.noEmailCount > 0 && (
                    <div className="max-h-24 overflow-auto text-xs text-amber-300/80 bg-amber-500/5 border border-amber-500/20 rounded-lg p-2 mb-3">
                      Sin correo: {sendResult.noEmail.map((n) => n.name).join(', ')}
                    </div>
                  )}
                  <button onClick={() => { setSendOpen(false); setSendResult(null); }} className="w-full bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors">
                    Cerrar
                  </button>
                </>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
}

function Th({ children, className = '' }: { children?: React.ReactNode; className?: string }) {
  return <th className={`px-2.5 py-2 text-[10px] font-semibold text-slate-400 uppercase tracking-wide align-bottom ${className.includes('text-') ? '' : 'text-center'} ${className}`}>{children}</th>;
}
function Td({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <td className={`px-3 py-2 text-right font-mono text-slate-300 ${className}`}>{children}</td>;
}
