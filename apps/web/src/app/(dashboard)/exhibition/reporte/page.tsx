'use client';

import { useState, useEffect, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from 'next/navigation';
import { BarChart3, Download, FileText, Loader2, Clock, TrendingUp, Ban, Activity } from 'lucide-react';
import { ExhibitionImpactTab } from './_components/impact-tab';
import { NotExhibitableAuditTab } from './_components/not-exhibitable-tab';

type ReportTab = 'actividad' | 'impacto' | 'no-exhibibles';

interface Entry {
  id: string;
  createdAt: string;
  action: 'PLACED' | 'REMOVED' | 'MARKED_NOT_EXHIBITABLE' | 'UNMARKED_NOT_EXHIBITABLE';
  quantity: number;
  isAutomatic: boolean;
  location: string | null;
  reason: string | null;
  createdBy: { name: string } | null;
  product: { code: string; name: string; category: { name: string } | null } | null;
}

interface Summary {
  currentlyExhibited: number;
  notExhibitableCount?: number;
  placedCount: number;
  removedCount: number;
  autoRemovedCount: number;
  avgDaysExhibited: number;
  top: { product: { code: string; name: string } | null; placedCount: number }[];
}

const ACTION_LABEL: Record<string, string> = {
  PLACED: 'Puesto',
  REMOVED: 'Retirado',
  MARKED_NOT_EXHIBITABLE: 'No exhibible',
  UNMARKED_NOT_EXHIBITABLE: 'Habilitado',
};
const REASON_LABEL: Record<string, string> = {
  SOLD: 'Vendido',
  DAMAGED: 'Dañado',
  ROTATION: 'Rotación',
  OTHER: 'Otro',
};

function actionBadgeCls(action: Entry['action']): string {
  if (action === 'PLACED') return 'bg-green-500/15 text-green-400 border-green-500/25';
  if (action === 'REMOVED') return 'bg-red-500/15 text-red-400 border-red-500/25';
  if (action === 'MARKED_NOT_EXHIBITABLE') return 'bg-amber-500/15 text-amber-300 border-amber-500/25';
  return 'bg-sky-500/15 text-sky-300 border-sky-500/25';
}

function actionTextCls(action: Entry['action']): string {
  if (action === 'PLACED') return 'text-green-400';
  if (action === 'REMOVED') return 'text-red-400';
  if (action === 'MARKED_NOT_EXHIBITABLE') return 'text-amber-300';
  return 'text-sky-300';
}

// Rango en fecha LOCAL (navegador = Caracas), formato YYYY-MM-DD
function ymd(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function rangeFor(preset: string): { from: string; to: string } {
  const now = new Date();
  const today = ymd(now);
  if (preset === 'today') return { from: today, to: today };
  if (preset === 'week') {
    const d = new Date(now);
    const day = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - day);
    return { from: ymd(d), to: today };
  }
  if (preset === 'month') {
    const d = new Date(now.getFullYear(), now.getMonth(), 1);
    return { from: ymd(d), to: today };
  }
  return { from: today, to: today };
}

function ExhibitionReportContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const rawTab = searchParams.get('tab');
  const initialTab: ReportTab =
    rawTab === 'impacto' || rawTab === 'no-exhibibles' ? rawTab : 'actividad';

  const [activeTab, setActiveTab] = useState<ReportTab>(initialTab);
  const [preset, setPreset] = useState('today');
  const [from, setFrom] = useState(rangeFor('today').from);
  const [to, setTo] = useState(rangeFor('today').to);
  const [action, setAction] = useState<
    '' | 'PLACED' | 'REMOVED' | 'MARKED_NOT_EXHIBITABLE' | 'UNMARKED_NOT_EXHIBITABLE'
  >('');
  const [entries, setEntries] = useState<Entry[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    document.title = 'Reporte de Exhibición | Trinity ERP';
  }, []);

  useEffect(() => {
    if (rawTab === 'impacto' || rawTab === 'no-exhibibles' || rawTab === 'actividad') {
      setActiveTab(rawTab);
    }
  }, [rawTab]);

  function switchTab(next: ReportTab) {
    setActiveTab(next);
    router.replace(`/exhibition/reporte?tab=${next}`, { scroll: false });
  }

  function applyPreset(p: string) {
    setPreset(p);
    if (p !== 'custom') {
      const r = rangeFor(p);
      setFrom(r.from);
      setTo(r.to);
    }
  }

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const actParams = new URLSearchParams({ from, to });
      if (action) actParams.set('action', action);
      // El resumen (KPIs) NO se filtra por acción: siempre refleja todo el rango.
      const sumQs = new URLSearchParams({ from, to }).toString();
      const [aRes, sRes] = await Promise.all([
        fetch(`/api/proxy/exhibition/activity?${actParams.toString()}`),
        fetch(`/api/proxy/exhibition/summary?${sumQs}`),
      ]);
      setEntries(await aRes.json());
      setSummary(await sRes.json());
    } finally {
      setLoading(false);
    }
  }, [from, to, action]);

  useEffect(() => {
    if (activeTab === 'actividad') {
      fetchData();
    }
  }, [activeTab, fetchData]);

  const exportUrl = (fmt: 'pdf' | 'xlsx') => {
    const p = new URLSearchParams({ from, to });
    if (action) p.set('action', action);
    return `/api/proxy/exhibition/activity/${fmt}?${p.toString()}`;
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-green-500/10 border border-green-500/20">
            <BarChart3 size={22} className="text-green-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Reporte de Exhibición</h1>
            <p className="text-sm text-slate-400">
              {activeTab === 'actividad'
                ? 'Actividad de puestas, retiros y cambios por fecha'
                : activeTab === 'impacto'
                  ? 'Seguimiento de ventas antes vs. después de exhibir'
                  : 'Auditoría de artículos marcados como no exhibibles por exhibidor'}
            </p>
          </div>
        </div>
        <Link
          href="/exhibition/pendientes"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 text-amber-300 text-sm"
        >
          <Clock size={15} /> Pendientes por exhibir
        </Link>
      </div>

      {/* Pestañas */}
      <div className="flex flex-wrap gap-2 mb-5 border-b border-slate-800 pb-3">
        <button
          type="button"
          onClick={() => switchTab('actividad')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === 'actividad'
              ? 'bg-green-500/20 text-green-300 border border-green-500/35'
              : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-200'
          }`}
        >
          <Activity size={16} /> Actividad
        </button>
        <button
          type="button"
          onClick={() => switchTab('impacto')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === 'impacto'
              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
              : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-200'
          }`}
        >
          <TrendingUp size={16} /> Impacto en ventas
        </button>
        <button
          type="button"
          onClick={() => switchTab('no-exhibibles')}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            activeTab === 'no-exhibibles'
              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/35'
              : 'bg-slate-900 text-slate-400 border border-slate-800 hover:text-slate-200'
          }`}
        >
          <Ban size={16} /> No exhibibles
          {summary?.notExhibitableCount != null && summary.notExhibitableCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-200 text-xs font-mono">
              {summary.notExhibitableCount}
            </span>
          )}
        </button>
      </div>

      {activeTab === 'impacto' ? (
        <ExhibitionImpactTab />
      ) : activeTab === 'no-exhibibles' ? (
        <NotExhibitableAuditTab />
      ) : (
        <>
          {/* Rango */}
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-end gap-3 mb-4">
            <div className="grid grid-cols-2 sm:flex gap-1.5">
              {[
                ['today', 'Hoy'],
                ['week', 'Semana'],
                ['month', 'Mes'],
                ['custom', 'Personalizado'],
              ].map(([k, l]) => (
                <button
                  key={k}
                  onClick={() => applyPreset(k)}
                  className={`px-3 py-2 rounded-lg text-sm ${preset === k ? 'bg-green-500/20 text-green-400' : 'bg-slate-800 text-slate-400'}`}
                >
                  {l}
                </button>
              ))}
            </div>
            {preset === 'custom' && (
              <div className="grid grid-cols-2 sm:flex gap-2">
                <input
                  type="date"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200"
                />
                <input
                  type="date"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200"
                />
              </div>
            )}
            <div className="grid grid-cols-2 sm:flex gap-2 sm:ml-auto">
              <a
                href={exportUrl('pdf')}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 text-slate-300 text-sm"
              >
                <FileText size={16} /> PDF
              </a>
              <a
                href={exportUrl('xlsx')}
                className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 text-slate-300 text-sm"
              >
                <Download size={16} /> Excel
              </a>
            </div>
          </div>

          {/* Filtro por acción */}
          <div className="flex flex-wrap gap-1.5 mb-4">
            {([
              ['', 'Todas'],
              ['PLACED', 'Puestos'],
              ['REMOVED', 'Quitados'],
              ['MARKED_NOT_EXHIBITABLE', 'No exhibibles'],
              ['UNMARKED_NOT_EXHIBITABLE', 'Habilitados'],
            ] as const).map(([k, l]) => (
              <button
                key={k}
                onClick={() => setAction(k)}
                className={`px-3 py-1.5 rounded-lg text-sm ${action === k ? 'bg-green-500/20 text-green-400' : 'bg-slate-800 text-slate-400'}`}
              >
                {l}
              </button>
            ))}
          </div>

          {/* KPIs */}
          {summary && (
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-4">
              <Kpi label="Exhibidos ahora" value={summary.currentlyExhibited} />
              <Kpi label="Puestas (período)" value={summary.placedCount} />
              <Kpi label="Retiros (período)" value={summary.removedCount} />
              <Kpi label="Retiros auto" value={summary.autoRemovedCount} />
              <Kpi label="Días prom. en vitrina" value={summary.avgDaysExhibited} />
            </div>
          )}

          {/* Tabla actividad */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl overflow-hidden">
            {loading ? (
              <div className="p-10 text-center text-slate-500">
                <Loader2 className="animate-spin mx-auto" />
              </div>
            ) : entries.length === 0 ? (
              <div className="p-10 text-center text-slate-500">Sin actividad en el rango</div>
            ) : (
              <>
                {/* Móvil: tarjetas */}
                <div className="md:hidden divide-y divide-slate-800/50">
                  {entries.map((e) => (
                    <div key={e.id} className="p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-slate-200 font-medium truncate">
                            {e.product?.name || '—'}
                          </div>
                          <div className="text-xs font-mono text-slate-500">
                            {e.product?.code || '—'}
                          </div>
                        </div>
                        <div className="shrink-0 flex flex-col items-end gap-1">
                          <span className={`text-xs px-2 py-0.5 rounded-full border ${actionBadgeCls(e.action)}`}>
                            {ACTION_LABEL[e.action] ?? e.action}
                          </span>
                          {e.isAutomatic && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/25">
                              Auto · existencia
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-slate-400">
                        <span className="col-span-2">
                          {new Date(e.createdAt).toLocaleString('es-VE')}
                        </span>
                        <span>
                          <span className="text-slate-500">Cant:</span> {e.quantity || '—'}
                        </span>
                        <span>
                          <span className="text-slate-500">Ubic:</span> {e.location || '—'}
                        </span>
                        <span>
                          <span className="text-slate-500">Motivo:</span>{' '}
                          {e.reason ? REASON_LABEL[e.reason] : '—'}
                        </span>
                        <span className="col-span-2">
                          <span className="text-slate-500">Usuario:</span>{' '}
                          {e.createdBy?.name || '—'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop: tabla */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-slate-400 border-b border-slate-800">
                        <th className="px-4 py-3">Fecha</th>
                        <th className="px-4 py-3">Código</th>
                        <th className="px-4 py-3">Artículo</th>
                        <th className="px-4 py-3 text-center">Cant.</th>
                        <th className="px-4 py-3">Acción</th>
                        <th className="px-4 py-3">Ubicación</th>
                        <th className="px-4 py-3">Motivo</th>
                        <th className="px-4 py-3">Usuario</th>
                      </tr>
                    </thead>
                    <tbody>
                      {entries.map((e) => (
                        <tr key={e.id} className="border-b border-slate-800/50">
                          <td className="px-4 py-2.5 text-slate-400 whitespace-nowrap">
                            {new Date(e.createdAt).toLocaleString('es-VE')}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-xs text-slate-300">
                            {e.product?.code}
                          </td>
                          <td className="px-4 py-2.5 text-slate-200">{e.product?.name}</td>
                          <td className="px-4 py-2.5 text-center text-slate-300">
                            {e.quantity || '—'}
                          </td>
                          <td className="px-4 py-2.5 whitespace-nowrap">
                            <span className={actionTextCls(e.action)}>
                              {ACTION_LABEL[e.action] ?? e.action}
                            </span>
                            {e.isAutomatic && (
                              <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/25">
                                Auto · existencia
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-slate-400">{e.location || '—'}</td>
                          <td className="px-4 py-2.5 text-slate-400">
                            {e.reason ? REASON_LABEL[e.reason] : '—'}
                          </td>
                          <td className="px-4 py-2.5 text-slate-400">
                            {e.createdBy?.name || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default function ExhibitionReportPage() {
  return (
    <Suspense
      fallback={
        <div className="p-10 text-center text-slate-500">
          <Loader2 className="animate-spin mx-auto" />
        </div>
      }
    >
      <ExhibitionReportContent />
    </Suspense>
  );
}

function Kpi({ label, value }: { label: string; value: number }) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="text-2xl font-bold text-slate-100">{value}</p>
    </div>
  );
}
