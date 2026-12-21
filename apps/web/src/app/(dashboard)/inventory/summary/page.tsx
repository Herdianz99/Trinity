'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  BarChart3, Loader2, ClipboardCheck, AlertTriangle, PackageX, TrendingDown,
  ClipboardCheck as ClipboardIcon, ScanLine, Link2, ArrowRight,
} from 'lucide-react';
import DamagePairsModal from './_components/damage-pairs-modal';

interface DamagePairStat {
  id: string;
  goodProduct: { id: string; code: string; name: string; costUsd: number };
  damagedProduct: { id: string; code: string; name: string; costUsd: number };
  maxDamagePct: number | null;
  purchasedQty: number;
  movedToDamagedQty: number;
  mermaQty: number;
  totalDamagedQty: number;
  damagePct: number | null;
  status: 'OK' | 'WARNING' | 'ALERT' | 'NO_PURCHASES';
  estimatedLossUsd: number;
  damagedSoldQty: number;
  goodStock: number;
  damagedStock: number;
}

interface Summary {
  period: { from: string; to: string };
  salud: {
    audit5sAvg: number | null;
    audit5sCount: number;
    audit5sByZone: { zone: string; avgIndex: number; count: number }[];
    damage: {
      totalReports: number;
      byStatus: Record<string, number>;
      damagedUnits: number;
      mermaCount: number;
      mermaUnits: number;
      mermaCostUsd: number;
      reemplazoCount: number;
    };
  };
  rotura?: {
    summary: {
      pairsCount: number;
      totalPurchased: number;
      totalMovedToDamaged: number;
      totalMerma: number;
      totalDamaged: number;
      globalDamagePct: number | null;
      totalEstimatedLossUsd: number;
      totalDamagedStock: number;
      totalDamagedSold: number;
    };
    items: DamagePairStat[];
  };
  alertasRotacion: {
    totalInventoryValueUsd: number;
    lowStockCount: number;
    deadStockCount: number;
    topLowStock: { code: string; name: string; stock: number; minStock: number }[];
    topDeadStock: { code: string; name: string; stock: number; valueUsd: number }[];
  };
  exactitud: null | {
    date: string; warehouse: string | null;
    itemsCounted: number; withDiff: number;
    faltUnits: number; sobrUnits: number;
    faltUsd: number; sobrUsd: number; netUsd: number;
  };
}

function idxColor(idx: number) {
  if (idx >= 90) return 'text-green-400';
  if (idx >= 75) return 'text-amber-400';
  return 'text-red-400';
}
function idxBadge(idx: number) {
  if (idx >= 90) return 'bg-green-500/10 text-green-400 border-green-500/30';
  if (idx >= 75) return 'bg-amber-500/10 text-amber-400 border-amber-500/30';
  return 'bg-red-500/10 text-red-400 border-red-500/30';
}
const usd = (n: number) => `$${(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
function ymd(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
type PeriodPreset = 'hoy' | 'semana' | 'mes' | 'mes_pasado';

function rangeFor(preset: PeriodPreset): { from: string; to: string } {
  const now = new Date();
  const to = ymd(now);
  if (preset === 'hoy') return { from: to, to };
  if (preset === 'semana') { const f = new Date(now); f.setDate(f.getDate() - 6); return { from: ymd(f), to }; }
  if (preset === 'mes_pasado') {
    const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const end = new Date(now.getFullYear(), now.getMonth(), 0);
    return { from: ymd(start), to: ymd(end) };
  }
  return { from: ymd(new Date(now.getFullYear(), now.getMonth(), 1)), to };
}

function damageBadgeCls(status: DamagePairStat['status']) {
  if (status === 'ALERT') return 'bg-rose-500/15 text-rose-300 border-rose-500/35';
  if (status === 'WARNING') return 'bg-amber-500/15 text-amber-300 border-amber-500/35';
  if (status === 'NO_PURCHASES') return 'bg-slate-700/60 text-slate-400 border-slate-600/50';
  return 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35';
}

function Stat({ label, value, sub, tone = 'default' }: { label: string; value: string; sub?: string; tone?: 'default' | 'red' | 'green' | 'amber' }) {
  const toneCls = tone === 'red' ? 'text-red-400' : tone === 'green' ? 'text-green-400' : tone === 'amber' ? 'text-amber-400' : 'text-white';
  return (
    <div className="card p-4">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`text-2xl font-bold tabular-nums ${toneCls}`}>{value}</p>
      {sub && <p className="text-xs text-slate-500 mt-0.5">{sub}</p>}
    </div>
  );
}

const PRESETS: { key: PeriodPreset; label: string }[] = [
  { key: 'hoy', label: 'Hoy' },
  { key: 'semana', label: '7 días' },
  { key: 'mes', label: 'Este mes' },
  { key: 'mes_pasado', label: 'Mes pasado' },
];

const CONFIG_ROLES = ['ADMIN', 'SUPERVISOR', 'AUDITOR', 'WAREHOUSE'];

export default function InventorySummaryPage() {
  const [preset, setPreset] = useState<PeriodPreset>('mes');
  const [data, setData] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [role, setRole] = useState('');
  const [pairsModalOpen, setPairsModalOpen] = useState(false);

  const canConfigPairs = CONFIG_ROLES.includes(role);

  useEffect(() => {
    document.title = 'Resumen de inventario | Trinity ERP';
    fetch('/api/proxy/auth/me')
      .then((r) => (r.ok ? r.json() : null))
      .then((u) => setRole(u?.role || ''))
      .catch(() => {});
  }, []);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const { from, to } = rangeFor(preset);
      const res = await fetch(`/api/proxy/inventory-analysis/manager-summary?from=${from}&to=${to}`);
      if (res.ok) setData(await res.json());
    } catch { /* ignore */ } finally { setLoading(false); }
  }, [preset]);

  useEffect(() => { fetchData(); }, [fetchData]);

  return (
    <div className="max-w-6xl mx-auto p-4 space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <BarChart3 className="text-green-400" size={24} />
          <div>
            <h1 className="text-xl font-bold text-white">Resumen de inventario</h1>
            <p className="text-sm text-slate-400">Panorama operativo para gerencia.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {PRESETS.map((p) => (
            <button key={p.key} onClick={() => setPreset(p.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${preset === p.key ? 'bg-green-500/10 text-green-400 border-green-500/30' : 'text-slate-400 border-slate-700/50 hover:bg-slate-800/60'}`}>
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {loading || !data ? (
        <div className="p-12 text-center text-slate-500"><Loader2 className="animate-spin inline" size={24} /></div>
      ) : (
        <>
          {/* ── Bloque 1: Salud operativa (5S + daños) ── */}
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-300 flex items-center gap-2"><ClipboardCheck size={16} /> Salud operativa</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="card p-4">
                <p className="text-xs text-slate-500">Índice 5S promedio</p>
                {data.salud.audit5sAvg === null
                  ? <p className="text-2xl font-bold text-slate-600">—</p>
                  : <p className={`text-2xl font-bold ${idxColor(data.salud.audit5sAvg)}`}>{data.salud.audit5sAvg}%</p>}
                <p className="text-xs text-slate-500 mt-0.5">{data.salud.audit5sCount} auditoría(s)</p>
              </div>
              <Stat label="Reportes de daño" value={String(data.salud.damage.totalReports)} sub={`${data.salud.damage.damagedUnits} u. dañadas`} tone={data.salud.damage.totalReports ? 'amber' : 'default'} />
              <Stat label="Merma (pérdida)" value={usd(data.salud.damage.mermaCostUsd)} sub={`${data.salud.damage.mermaCount} reporte(s) · ${data.salud.damage.mermaUnits} u.`} tone={data.salud.damage.mermaCostUsd > 0 ? 'red' : 'default'} />
              <Stat label="Resueltos por reemplazo" value={String(data.salud.damage.reemplazoCount)} tone="green" />
            </div>
            {data.salud.audit5sByZone.length > 0 && (
              <div className="card p-4">
                <p className="text-xs text-slate-500 mb-2">Índice 5S por zona</p>
                <div className="flex flex-wrap gap-2">
                  {data.salud.audit5sByZone.map((z) => (
                    <span key={z.zone} className={`px-2.5 py-1 rounded-lg text-xs border ${idxBadge(z.avgIndex)}`}>
                      {z.zone}: <b>{z.avgIndex}%</b> <span className="opacity-60">({z.count})</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
            {data.salud.audit5sCount === 0 && data.salud.damage.totalReports === 0 && (
              <p className="text-xs text-slate-600">Sin actividad del módulo de almacén en el período.</p>
            )}
          </section>

          {/* ── Bloque 1B: Control de rotura / artículos dañados (pares) ── */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h2 className="text-sm font-semibold text-slate-300 flex items-center gap-2">
                <Link2 size={16} className="text-amber-400" />
                Control de rotura / artículos dañados (contra compras del período)
              </h2>
              {canConfigPairs && (
                <button
                  type="button"
                  onClick={() => setPairsModalOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-emerald-300 transition-colors"
                >
                  <Link2 size={13} /> Configurar artículos
                </button>
              )}
            </div>

            {!data.rotura || data.rotura.items.length === 0 ? (
              <div className="card p-4 flex items-center justify-between gap-3 flex-wrap">
                <p className="text-xs text-slate-500">
                  Aún no hay pares configurados (ej. Bloque de 10 → Bloque de 10 partido) para medir porcentaje de rotura contra compras.
                </p>
                {canConfigPairs && (
                  <button
                    type="button"
                    onClick={() => setPairsModalOpen(true)}
                    className="text-xs text-emerald-400 hover:underline font-medium"
                  >
                    + Enlazar primer par
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <Stat
                    label="Dañados en el período"
                    value={`${data.rotura.summary.totalDamaged} u.`}
                    sub={`${data.rotura.summary.totalMovedToDamaged} a partido · ${data.rotura.summary.totalMerma} merma`}
                    tone={data.rotura.summary.totalDamaged > 0 ? 'amber' : 'green'}
                  />
                  <Stat
                    label="% Rotura global"
                    value={
                      data.rotura.summary.globalDamagePct !== null
                        ? `${data.rotura.summary.globalDamagePct}%`
                        : 'Sin compras'
                    }
                    sub={`Sobre ${data.rotura.summary.totalPurchased} u. compradas`}
                    tone={
                      data.rotura.summary.globalDamagePct === null
                        ? 'default'
                        : data.rotura.summary.globalDamagePct > 5
                          ? 'red'
                          : data.rotura.summary.globalDamagePct >= 3
                            ? 'amber'
                            : 'green'
                    }
                  />
                  <Stat
                    label="Pérdida estimada"
                    value={usd(data.rotura.summary.totalEstimatedLossUsd)}
                    sub="Degradación + merma al costo"
                    tone={data.rotura.summary.totalEstimatedLossUsd > 0 ? 'red' : 'green'}
                  />
                  <Stat
                    label="Stock dañado en patio"
                    value={`${data.rotura.summary.totalDamagedStock} u.`}
                    sub={`Vendidas en período: ${data.rotura.summary.totalDamagedSold} u.`}
                    tone={data.rotura.summary.totalDamagedStock > 0 ? 'amber' : 'default'}
                  />
                </div>

                <div className="card p-0 overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-slate-800/60 text-slate-400 border-b border-slate-700/50">
                        <tr>
                          <th className="text-left px-3 py-2.5">Artículo bueno → Dañado</th>
                          <th className="text-right px-2.5 py-2.5">Comprados</th>
                          <th className="text-right px-2.5 py-2.5">A dañado</th>
                          <th className="text-right px-2.5 py-2.5">Merma</th>
                          <th className="text-right px-2.5 py-2.5">% Daño</th>
                          <th className="text-right px-2.5 py-2.5">Pérdida $</th>
                          <th className="text-right px-2.5 py-2.5">Vend. dañado</th>
                          <th className="text-right px-3 py-2.5">Stock (Bueno / Dañ.)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80">
                        {data.rotura.items.map((it) => (
                          <tr key={it.id} className="hover:bg-slate-800/40">
                            <td className="px-3 py-2.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono text-emerald-400 font-semibold">{it.goodProduct.code}</span>
                                <span className="text-white font-medium">{it.goodProduct.name}</span>
                              </div>
                              <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400">
                                <ArrowRight size={11} className="text-amber-400 shrink-0" />
                                <span className="font-mono text-amber-300">{it.damagedProduct.code}</span>
                                <span className="truncate max-w-[240px]">{it.damagedProduct.name}</span>
                                {it.maxDamagePct !== null && (
                                  <span className="ml-1 text-[10px] text-slate-500">
                                    (meta ≤ {it.maxDamagePct}%)
                                  </span>
                                )}
                              </div>
                            </td>
                            <td className="px-2.5 py-2.5 text-right tabular-nums text-slate-200">{it.purchasedQty}</td>
                            <td className="px-2.5 py-2.5 text-right tabular-nums text-amber-300 font-medium">{it.movedToDamagedQty}</td>
                            <td className="px-2.5 py-2.5 text-right tabular-nums text-rose-300">{it.mermaQty}</td>
                            <td className="px-2.5 py-2.5 text-right tabular-nums">
                              <span className={`inline-block px-2 py-0.5 rounded-full border text-[11px] font-bold ${damageBadgeCls(it.status)}`}>
                                {it.damagePct !== null ? `${it.damagePct}%` : 'Sin compras'}
                              </span>
                            </td>
                            <td className="px-2.5 py-2.5 text-right tabular-nums text-rose-400 font-medium">
                              {usd(it.estimatedLossUsd)}
                            </td>
                            <td className="px-2.5 py-2.5 text-right tabular-nums text-slate-300">{it.damagedSoldQty}</td>
                            <td className="px-3 py-2.5 text-right tabular-nums">
                              <span className="text-slate-200">{it.goodStock}</span>
                              <span className="text-slate-600 mx-1">/</span>
                              <span className={it.damagedStock > 0 ? 'text-amber-300 font-semibold' : 'text-slate-500'}>
                                {it.damagedStock}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </section>

          {/* ── Bloque 2: Alertas y rotación ── */}
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-300 flex items-center gap-2"><AlertTriangle size={16} /> Alertas y rotación</h2>
            <div className="grid grid-cols-2 gap-3">
              <Stat label="Bajo mínimo / quiebre" value={String(data.alertasRotacion.lowStockCount)} tone={data.alertasRotacion.lowStockCount ? 'red' : 'green'} />
              <Stat label="Stock muerto (sin ventas)" value={String(data.alertasRotacion.deadStockCount)} tone={data.alertasRotacion.deadStockCount ? 'amber' : 'green'} />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="card p-0 overflow-hidden">
                <div className="px-4 py-2.5 border-b border-slate-700/50 flex items-center gap-2 text-xs font-semibold text-slate-300"><TrendingDown size={14} className="text-red-400" /> Top bajo mínimo</div>
                {data.alertasRotacion.topLowStock.length === 0
                  ? <p className="p-4 text-xs text-slate-500">Nada bajo mínimo.</p>
                  : data.alertasRotacion.topLowStock.map((p) => (
                    <div key={p.code} className="px-4 py-2 border-b border-slate-700/20 last:border-0 flex items-center gap-3 text-sm">
                      <span className="font-mono text-xs text-slate-500 whitespace-nowrap">{p.code}</span>
                      <span className="text-white flex-1 break-words">{p.name}</span>
                      <span className="text-xs text-red-400 whitespace-nowrap">{p.stock} / mín {p.minStock}</span>
                    </div>
                  ))}
              </div>
              <div className="card p-0 overflow-hidden">
                <div className="px-4 py-2.5 border-b border-slate-700/50 flex items-center gap-2 text-xs font-semibold text-slate-300"><PackageX size={14} className="text-amber-400" /> Top stock muerto (por valor)</div>
                {data.alertasRotacion.topDeadStock.length === 0
                  ? <p className="p-4 text-xs text-slate-500">Sin stock muerto.</p>
                  : data.alertasRotacion.topDeadStock.map((p) => (
                    <div key={p.code} className="px-4 py-2 border-b border-slate-700/20 last:border-0 flex items-center gap-3 text-sm">
                      <span className="font-mono text-xs text-slate-500 whitespace-nowrap">{p.code}</span>
                      <span className="text-white flex-1 break-words">{p.name}</span>
                      <span className="text-xs text-amber-400 whitespace-nowrap">{usd(p.valueUsd)}</span>
                    </div>
                  ))}
              </div>
            </div>
            <p className="text-xs text-slate-600">
              Ver detalle en <Link href="/inventory/alerts" className="text-green-400 hover:underline">Alertas de inventario</Link>.
            </p>
          </section>

          {/* ── Bloque 3: Exactitud (conteo físico) ── */}
          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-300 flex items-center gap-2"><ScanLine size={16} /> Exactitud (último conteo físico)</h2>
            {!data.exactitud ? (
              <p className="text-xs text-slate-600">No hay conteos físicos aprobados.</p>
            ) : (
              <>
                <p className="text-xs text-slate-500">
                  {data.exactitud.warehouse || '—'} · {new Date(data.exactitud.date).toLocaleDateString('es-VE')} · {data.exactitud.itemsCounted} ítems contados · {data.exactitud.withDiff} con diferencia
                </p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  <Stat label="Faltantes" value={`${data.exactitud.faltUnits} u.`} sub={usd(data.exactitud.faltUsd)} tone="red" />
                  <Stat label="Sobrantes" value={`${data.exactitud.sobrUnits} u.`} sub={usd(data.exactitud.sobrUsd)} tone="green" />
                  <Stat label="Diferencia neta" value={usd(data.exactitud.netUsd)} tone={data.exactitud.netUsd < 0 ? 'red' : 'green'} />
                  <div className="card p-4 flex flex-col justify-center">
                    <Link href="/inventory/count" className="text-sm text-green-400 hover:underline inline-flex items-center gap-1"><ClipboardIcon size={14} /> Ver conteos</Link>
                  </div>
                </div>
              </>
            )}
          </section>
        </>
      )}

      <DamagePairsModal
        open={pairsModalOpen}
        onClose={() => setPairsModalOpen(false)}
        onChanged={fetchData}
      />
    </div>
  );
}
