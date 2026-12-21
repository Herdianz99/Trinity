'use client';

import { useState, useEffect, useCallback } from 'react';
import {
  Download,
  FileText,
  Loader2,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Truck,
  Users,
} from 'lucide-react';
import { SupplierOption, PurchaseReception, localYmd, formatHours } from './types';

interface Props {
  suppliers: SupplierOption[];
  onSelectReception: (id: string) => void;
}

interface PerformanceData {
  period: { from: string; to: string };
  slaConfig: { warehouseCertSlaHours: number; purchaseEntrySlaHours: number };
  kpis: {
    totalReceptions: number;
    warehouse: {
      certifiedCount: number;
      inReviewCount: number;
      avgHours: number | null;
      metSlaCount: number;
      overdueCount: number;
      compliancePct: number | null;
    };
    purchase: {
      enteredCount: number;
      pendingEntryCount: number;
      avgHours: number | null;
      metSlaCount: number;
      overdueCount: number;
      compliancePct: number | null;
    };
    totalLeadTimeAvgHours: number | null;
    claims: {
      withIssueCount: number;
      issueRatePct: number;
      openCount: number;
      resolvedCount: number;
      avgResolutionHours: number | null;
    };
  };
  byWarehouseUser: {
    userId: string;
    userName: string;
    certifiedCount: number;
    avgHours: number;
    metSlaCount: number;
    overdueCount: number;
    compliancePct: number;
    issueCount: number;
  }[];
  byBuyerUser: {
    userId: string;
    userName: string;
    enteredCount: number;
    avgHours: number;
    metSlaCount: number;
    overdueCount: number;
    compliancePct: number;
  }[];
  bySupplier: {
    supplierId: string;
    supplierName: string;
    totalReceptions: number;
    withIssueCount: number;
    issueRatePct: number;
    openClaimsCount: number;
    avgSupplierLeadDays: number | null;
  }[];
  details: PurchaseReception[];
}

function defaultFrom(): string {
  const d = new Date();
  d.setDate(d.getDate() - 29);
  return localYmd(d);
}

export default function PerformanceTab({ suppliers, onSelectReception }: Props) {
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(() => localYmd());
  const [supplierId, setSupplierId] = useState('');
  const [data, setData] = useState<PerformanceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const qs = new URLSearchParams();
      if (from) qs.set('from', from);
      if (to) qs.set('to', to);
      if (supplierId) qs.set('supplierId', supplierId);
      const res = await fetch(`/api/proxy/purchase-receptions/performance?${qs}`);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.message || 'No se pudo cargar el rendimiento');
      }
      setData(await res.json());
    } catch (e: any) {
      setError(e?.message || 'Error al cargar métricas');
    } finally {
      setLoading(false);
    }
  }, [from, to, supplierId]);

  useEffect(() => {
    load();
  }, [load]);

  const applyPreset = (preset: '30d' | 'this_month' | 'last_month') => {
    const now = new Date();
    if (preset === '30d') {
      const s = new Date(now);
      s.setDate(s.getDate() - 29);
      setFrom(localYmd(s));
      setTo(localYmd(now));
    } else if (preset === 'this_month') {
      const s = new Date(now.getFullYear(), now.getMonth(), 1);
      setFrom(localYmd(s));
      setTo(localYmd(now));
    } else {
      const s = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const e = new Date(now.getFullYear(), now.getMonth(), 0);
      setFrom(localYmd(s));
      setTo(localYmd(e));
    }
  };

  const exportUrl = (kind: 'xlsx' | 'pdf') => {
    const qs = new URLSearchParams();
    if (from) qs.set('from', from);
    if (to) qs.set('to', to);
    if (supplierId) qs.set('supplierId', supplierId);
    return `/api/proxy/purchase-receptions/performance/${kind}?${qs}`;
  };

  return (
    <div className="space-y-5">
      {/* Barra de filtros + exportaciones */}
      <div className="p-4 rounded-xl bg-slate-800/50 border border-slate-700/60 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => applyPreset('30d')}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-300"
            >
              Últ. 30d
            </button>
            <button
              type="button"
              onClick={() => applyPreset('this_month')}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-300"
            >
              Este mes
            </button>
            <button
              type="button"
              onClick={() => applyPreset('last_month')}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-300"
            >
              Mes pasado
            </button>
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Desde</label>
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Hasta</label>
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Proveedor</label>
            <select
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white text-xs max-w-[220px]"
            >
              <option value="">Todos los proveedores</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={exportUrl('xlsx')}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-semibold"
          >
            <Download size={14} /> Excel
          </a>
          <a
            href={exportUrl('pdf')}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold"
          >
            <FileText size={14} /> PDF Ejecutivo
          </a>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs">
          {error}
        </div>
      )}

      {loading || !data ? (
        <div className="py-16 flex items-center justify-center text-slate-400 gap-2">
          <Loader2 size={20} className="animate-spin" /> Calculando rendimiento...
        </div>
      ) : (
        <>
          {/* 4 KPI cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700/60">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Almacén (meta ≤ {data.slaConfig.warehouseCertSlaHours}h)</span>
                <Clock size={15} className="text-sky-400" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-white tabular-nums">
                  {formatHours(data.kpis.warehouse.avgHours)}
                </span>
                <span className="text-xs font-semibold text-emerald-400 tabular-nums">
                  {data.kpis.warehouse.compliancePct !== null
                    ? `${data.kpis.warehouse.compliancePct}% a tiempo`
                    : '—'}
                </span>
              </div>
              <div className="mt-1.5 text-[11px] text-slate-400 flex items-center gap-3">
                <span>Certif.: {data.kpis.warehouse.certifiedCount}</span>
                <span className={data.kpis.warehouse.overdueCount > 0 ? 'text-rose-400 font-semibold' : ''}>
                  Vencidas: {data.kpis.warehouse.overdueCount}
                </span>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700/60">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Compras (meta ≤ {data.slaConfig.purchaseEntrySlaHours}h)</span>
                <CheckCircle2 size={15} className="text-emerald-400" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-white tabular-nums">
                  {formatHours(data.kpis.purchase.avgHours)}
                </span>
                <span className="text-xs font-semibold text-emerald-400 tabular-nums">
                  {data.kpis.purchase.compliancePct !== null
                    ? `${data.kpis.purchase.compliancePct}% a tiempo`
                    : '—'}
                </span>
              </div>
              <div className="mt-1.5 text-[11px] text-slate-400 flex items-center gap-3">
                <span>Ingresadas: {data.kpis.purchase.enteredCount}</span>
                <span className={data.kpis.purchase.overdueCount > 0 ? 'text-rose-400 font-semibold' : ''}>
                  Atrasadas: {data.kpis.purchase.overdueCount}
                </span>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700/60">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Lead Time Interno Total</span>
                <Truck size={15} className="text-indigo-400" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-white tabular-nums">
                  {formatHours(data.kpis.totalLeadTimeAvgHours)}
                </span>
                {data.kpis.totalLeadTimeAvgHours !== null && (
                  <span className="text-xs text-slate-400 tabular-nums">
                    ({(data.kpis.totalLeadTimeAvgHours / 24).toFixed(1)} días)
                  </span>
                )}
              </div>
              <div className="mt-1.5 text-[11px] text-slate-400">
                Llegada camión → Stock y precios en POS ({data.kpis.totalReceptions} recepciones)
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-800/60 border border-slate-700/60">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Novedades y Reclamos</span>
                <AlertTriangle size={15} className="text-amber-400" />
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-white tabular-nums">
                  {data.kpis.claims.issueRatePct}%
                </span>
                <span className="text-xs text-slate-400">
                  ({data.kpis.claims.withIssueCount} entregas)
                </span>
              </div>
              <div className="mt-1.5 text-[11px] text-slate-400 flex items-center gap-3">
                <span className={data.kpis.claims.openCount > 0 ? 'text-amber-300 font-semibold' : ''}>
                  Abiertos: {data.kpis.claims.openCount}
                </span>
                <span>Resueltos: {data.kpis.claims.resolvedCount}</span>
                {data.kpis.claims.avgResolutionHours !== null && (
                  <span>Prom.: {formatHours(data.kpis.claims.avgResolutionHours)}</span>
                )}
              </div>
            </div>
          </div>

          {/* Tablas por usuario: Almacén y Compras */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl bg-slate-800/50 border border-slate-700/60 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-700/60 flex items-center gap-2 text-sm font-semibold text-white">
                <Users size={15} className="text-sky-400" />
                Almacén — Desempeño por usuario
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-900/60 text-slate-400">
                    <tr>
                      <th className="text-left px-3 py-2">Usuario</th>
                      <th className="text-right px-2 py-2">Certif.</th>
                      <th className="text-right px-2 py-2">Prom.</th>
                      <th className="text-right px-2 py-2">Cumpl.</th>
                      <th className="text-right px-2 py-2">Venc.</th>
                      <th className="text-right px-3 py-2">Noved.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {data.byWarehouseUser.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                          Sin certificaciones en el período
                        </td>
                      </tr>
                    ) : (
                      data.byWarehouseUser.map((u) => (
                        <tr key={u.userId} className="hover:bg-slate-800/40">
                          <td className="px-3 py-2.5 text-white font-medium">{u.userName}</td>
                          <td className="px-2 py-2.5 text-right tabular-nums text-slate-200">{u.certifiedCount}</td>
                          <td className="px-2 py-2.5 text-right tabular-nums text-slate-200">{formatHours(u.avgHours)}</td>
                          <td className="px-2 py-2.5 text-right tabular-nums font-semibold text-emerald-400">
                            {u.compliancePct}%
                          </td>
                          <td className={`px-2 py-2.5 text-right tabular-nums ${u.overdueCount > 0 ? 'text-rose-400 font-bold' : 'text-slate-400'}`}>
                            {u.overdueCount}
                          </td>
                          <td className="px-3 py-2.5 text-right tabular-nums text-amber-300">{u.issueCount}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="rounded-xl bg-slate-800/50 border border-slate-700/60 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-700/60 flex items-center gap-2 text-sm font-semibold text-white">
                <Users size={15} className="text-emerald-400" />
                Compras — Desempeño por usuario
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-900/60 text-slate-400">
                    <tr>
                      <th className="text-left px-3 py-2">Usuario</th>
                      <th className="text-right px-2 py-2">Ingresadas</th>
                      <th className="text-right px-2 py-2">Prom.</th>
                      <th className="text-right px-2 py-2">Cumpl.</th>
                      <th className="text-right px-3 py-2">Atrasadas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {data.byBuyerUser.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                          Sin facturas ingresadas en el período
                        </td>
                      </tr>
                    ) : (
                      data.byBuyerUser.map((u) => (
                        <tr key={u.userId} className="hover:bg-slate-800/40">
                          <td className="px-3 py-2.5 text-white font-medium">{u.userName}</td>
                          <td className="px-2 py-2.5 text-right tabular-nums text-slate-200">{u.enteredCount}</td>
                          <td className="px-2 py-2.5 text-right tabular-nums text-slate-200">{formatHours(u.avgHours)}</td>
                          <td className="px-2 py-2.5 text-right tabular-nums font-semibold text-emerald-400">
                            {u.compliancePct}%
                          </td>
                          <td className={`px-3 py-2.5 text-right tabular-nums ${u.overdueCount > 0 ? 'text-rose-400 font-bold' : 'text-slate-400'}`}>
                            {u.overdueCount}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Por Proveedor */}
          <div className="rounded-xl bg-slate-800/50 border border-slate-700/60 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-700/60 flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Truck size={15} className="text-amber-400" />
                Rendimiento por Proveedor (novedades y entrega desde /pedidos)
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-900/60 text-slate-400">
                  <tr>
                    <th className="text-left px-4 py-2">Proveedor</th>
                    <th className="text-right px-3 py-2">Recepciones</th>
                    <th className="text-right px-3 py-2">Con novedad</th>
                    <th className="text-right px-3 py-2">% Novedad</th>
                    <th className="text-right px-3 py-2">Reclamos abiertos</th>
                    <th className="text-right px-4 py-2">Entrega prom. (días)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {data.bySupplier.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                        Sin datos de proveedores en el período
                      </td>
                    </tr>
                  ) : (
                    data.bySupplier.map((s) => (
                      <tr key={s.supplierId} className="hover:bg-slate-800/40">
                        <td className="px-4 py-2.5 text-white font-medium">{s.supplierName}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-slate-200">{s.totalReceptions}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums text-amber-300">{s.withIssueCount}</td>
                        <td className={`px-3 py-2.5 text-right tabular-nums font-semibold ${s.issueRatePct >= 25 ? 'text-rose-400' : 'text-slate-300'}`}>
                          {s.issueRatePct}%
                        </td>
                        <td className={`px-3 py-2.5 text-right tabular-nums ${s.openClaimsCount > 0 ? 'text-rose-400 font-bold' : 'text-slate-400'}`}>
                          {s.openClaimsCount}
                        </td>
                        <td className="px-4 py-2.5 text-right tabular-nums text-slate-200">
                          {s.avgSupplierLeadDays !== null ? `${s.avgSupplierLeadDays}d` : '—'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Trazabilidad de vencidas / abiertas relevantes */}
          {data.details.length > 0 && (
            <div className="rounded-xl bg-slate-800/50 border border-slate-700/60 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-700/60 text-sm font-semibold text-white">
                Auditoría de recepciones del período ({data.details.length})
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-900/60 text-slate-400">
                    <tr>
                      <th className="text-left px-3 py-2">RCP</th>
                      <th className="text-left px-3 py-2">Proveedor</th>
                      <th className="text-right px-2 py-2">T. Almacén</th>
                      <th className="text-right px-2 py-2">T. Compras</th>
                      <th className="text-right px-2 py-2">Total</th>
                      <th className="text-left px-3 py-2">Factura</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800">
                    {data.details.slice(0, 50).map((r) => (
                      <tr
                        key={r.id}
                        onClick={() => onSelectReception(r.id)}
                        className="hover:bg-slate-800/60 cursor-pointer"
                      >
                        <td className="px-3 py-2 font-mono font-semibold text-emerald-400">{r.number}</td>
                        <td className="px-3 py-2 text-white">{r.supplier.name}</td>
                        <td className={`px-2 py-2 text-right tabular-nums font-semibold ${r.metrics.warehouseMetSla ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {formatHours(r.metrics.warehouseHours)}
                        </td>
                        <td className={`px-2 py-2 text-right tabular-nums font-semibold ${r.metrics.purchaseMetSla === false ? 'text-rose-400' : 'text-slate-200'}`}>
                          {formatHours(r.metrics.purchaseHours)}
                        </td>
                        <td className="px-2 py-2 text-right tabular-nums text-slate-300">
                          {formatHours(r.metrics.totalHours)}
                        </td>
                        <td className="px-3 py-2 text-slate-300">
                          {r.purchaseOrder?.number || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
