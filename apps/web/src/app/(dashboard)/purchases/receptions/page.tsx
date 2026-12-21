'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  ClipboardCheck,
  Plus,
  Search,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Clock,
  FilePlus2,
  Eye,
  BarChart3,
  Camera,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from 'lucide-react';
import {
  PurchaseReception,
  SupplierOption,
  STATUS_META,
  SLA_STYLE,
  ISSUE_TYPE_LABELS,
  formatHours,
  formatRemaining,
  formatDateTimeCaracas,
} from './_components/types';
import RegisterArrivalModal from './_components/register-arrival-modal';
import CertifyIssueModal from './_components/certify-issue-modal';
import ReceptionDetailModal from './_components/reception-detail-modal';
import PerformanceTab from './_components/performance-tab';

type TabKey =
  | 'in_review'
  | 'ready_for_entry'
  | 'open_claims'
  | 'entered'
  | 'performance';

const WAREHOUSE_ROLES = ['ADMIN', 'SUPERVISOR', 'WAREHOUSE'];
const BUYER_ROLES = ['ADMIN', 'SUPERVISOR', 'BUYER'];
const PERF_ROLES = ['ADMIN', 'SUPERVISOR', 'BUYER', 'AUDITOR'];

export default function PurchaseReceptionsPage() {
  const [role, setRole] = useState<string>('');
  const [tab, setTab] = useState<TabKey>('in_review');
  const [items, setItems] = useState<PurchaseReception[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [counts, setCounts] = useState({
    inReview: 0,
    readyForEntry: 0,
    openClaims: 0,
    entered: 0,
    cancelled: 0,
    all: 0,
  });
  const [alerts, setAlerts] = useState({
    urgentWarehouseCount: 0,
    overdueWarehouseCount: 0,
    overduePurchaseCount: 0,
  });
  const [slaConfig, setSlaConfig] = useState({
    warehouseCertSlaHours: 72,
    purchaseEntrySlaHours: 24,
  });

  const [search, setSearch] = useState('');
  const [searchDebounced, setSearchDebounced] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [certifyingId, setCertifyingId] = useState<string | null>(null);

  // Modales
  const [arrivalOpen, setArrivalOpen] = useState(false);
  const [issueTarget, setIssueTarget] = useState<PurchaseReception | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);

  const canWarehouse = WAREHOUSE_ROLES.includes(role);
  const canBuyer = BUYER_ROLES.includes(role);
  const canPerf = PERF_ROLES.includes(role);

  useEffect(() => {
    document.title = 'Recepción de Compras y SLA | Trinity ERP';
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearchDebounced(search);
      setPage(1);
    }, 350);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    Promise.all([
      fetch('/api/proxy/auth/me')
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch('/api/proxy/suppliers?limit=500')
        .then((r) => (r.ok ? r.json() : []))
        .catch(() => []),
    ]).then(([me, supData]) => {
      const userRole = me?.role || '';
      setRole(userRole);
      if (userRole === 'BUYER') {
        setTab('ready_for_entry');
      }
      const list = Array.isArray(supData) ? supData : supData?.data || [];
      setSuppliers(list);
    });
  }, []);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const loadList = useCallback(
    async (silent = false) => {
      if (tab === 'performance') return;
      if (!silent) setLoading(true);
      try {
        const qs = new URLSearchParams();
        qs.set('tab', tab);
        qs.set('page', String(page));
        qs.set('limit', '30');
        if (searchDebounced) qs.set('search', searchDebounced);
        if (supplierId) qs.set('supplierId', supplierId);

        const res = await fetch(`/api/proxy/purchase-receptions?${qs}`);
        if (!res.ok) throw new Error('Error al cargar recepciones');
        const data = await res.json();
        setItems(data.data || []);
        setTotalPages(data.meta?.totalPages || 1);
        if (data.counts) setCounts(data.counts);
        if (data.alerts) setAlerts(data.alerts);
        if (data.slaConfig) setSlaConfig(data.slaConfig);
      } catch {
        showToast('err', 'No se pudo cargar el listado de recepciones');
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [tab, page, searchDebounced, supplierId],
  );

  useEffect(() => {
    loadList();
  }, [loadList]);

  const handleCertifyOk = async (rec: PurchaseReception) => {
    if (
      !window.confirm(
        `¿Certificar conforme ${rec.number} (${rec.supplier.name})?\n\nEsto detiene el reloj de Almacén y pasa la factura a Compras para ingreso.`,
      )
    ) {
      return;
    }
    setCertifyingId(rec.id);
    try {
      const res = await fetch(`/api/proxy/purchase-receptions/${rec.id}/certify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hasIssue: false }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        showToast('err', data?.message || 'Error al certificar');
        return;
      }
      window.dispatchEvent(new Event('trinity-receptions-changed'));
      showToast('ok', `${rec.number} certificada conforme y enviada a Compras`);
      loadList(true);
    } catch {
      showToast('err', 'Error de conexión al certificar');
    } finally {
      setCertifyingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Cabecera */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <ClipboardCheck className="text-emerald-400" size={26} />
            Recepción de Compras y SLA
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
            Trazabilidad auditable Almacén ↔ Compras · Metas: Almacén ≤{' '}
            <span className="text-slate-200 font-semibold">{slaConfig.warehouseCertSlaHours}h</span> · Compras ≤{' '}
            <span className="text-slate-200 font-semibold">{slaConfig.purchaseEntrySlaHours}h</span>
          </p>
        </div>

        <div className="flex items-center gap-2">
          {tab !== 'performance' && (
            <button
              type="button"
              onClick={() => loadList(false)}
              className="p-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300"
              title="Actualizar"
            >
              <RefreshCw size={16} />
            </button>
          )}
          {canWarehouse && (
            <button
              type="button"
              onClick={() => setArrivalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold shadow-lg shadow-emerald-950/40 transition-colors"
            >
              <Plus size={18} />
              Registrar llegada
            </button>
          )}
        </div>
      </div>

      {/* Franja de alertas tempranas */}
      {(alerts.overdueWarehouseCount > 0 ||
        alerts.urgentWarehouseCount > 0 ||
        alerts.overduePurchaseCount > 0) && (
        <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex flex-wrap items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5 text-rose-300 font-bold">
            <AlertTriangle size={16} /> Atención SLA:
          </div>
          {alerts.overdueWarehouseCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setTab('in_review');
                setPage(1);
              }}
              className="px-2.5 py-1 rounded-full bg-rose-500/20 text-rose-200 border border-rose-500/40 font-semibold"
            >
              {alerts.overdueWarehouseCount} vencida(s) en Almacén (&gt;{slaConfig.warehouseCertSlaHours}h)
            </button>
          )}
          {alerts.urgentWarehouseCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setTab('in_review');
                setPage(1);
              }}
              className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-200 border border-amber-500/40 font-semibold"
            >
              {alerts.urgentWarehouseCount} por vencer en Almacén
            </button>
          )}
          {alerts.overduePurchaseCount > 0 && (
            <button
              type="button"
              onClick={() => {
                setTab('ready_for_entry');
                setPage(1);
              }}
              className="px-2.5 py-1 rounded-full bg-orange-500/20 text-orange-200 border border-orange-500/40 font-semibold"
            >
              {alerts.overduePurchaseCount} atrasada(s) por ingresar en Compras (&gt;{slaConfig.purchaseEntrySlaHours}h)
            </button>
          )}
        </div>
      )}

      {toast && (
        <div
          className={`p-3 rounded-xl text-xs font-medium border ${
            toast.type === 'ok'
              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
              : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Pestañas */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-slate-800">
        {[
          { key: 'in_review' as TabKey, label: 'En revisión (Almacén)', count: counts.inReview },
          { key: 'ready_for_entry' as TabKey, label: 'Listas para ingresar (Compras)', count: counts.readyForEntry },
          { key: 'open_claims' as TabKey, label: 'Reclamos abiertos', count: counts.openClaims },
          { key: 'entered' as TabKey, label: 'Ingresadas', count: counts.entered },
        ].map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                setTab(t.key);
                setPage(1);
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-t-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors border-b-2 ${
                active
                  ? 'border-emerald-400 text-emerald-300 bg-emerald-500/10'
                  : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
              }`}
            >
              {t.label}
              <span
                className={`px-1.5 py-0.5 rounded-full text-[11px] tabular-nums ${
                  active ? 'bg-emerald-500/20 text-emerald-200' : 'bg-slate-800 text-slate-400'
                }`}
              >
                {t.count}
              </span>
            </button>
          );
        })}

        {canPerf && (
          <button
            type="button"
            onClick={() => setTab('performance')}
            className={`ml-auto inline-flex items-center gap-1.5 px-3.5 py-2 rounded-t-lg text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors border-b-2 ${
              tab === 'performance'
                ? 'border-sky-400 text-sky-300 bg-sky-500/10'
                : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
            }`}
          >
            <BarChart3 size={15} />
            Rendimiento
          </button>
        )}
      </div>

      {/* Contenido de pestaña */}
      {tab === 'performance' ? (
        <PerformanceTab suppliers={suppliers} onSelectReception={(id) => setDetailId(id)} />
      ) : (
        <>
          {/* Filtros */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar por RCP, proveedor, N° factura o nota..."
                className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-800/80 border border-slate-700 text-white text-sm placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
            </div>
            <select
              value={supplierId}
              onChange={(e) => {
                setSupplierId(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 rounded-lg bg-slate-800/80 border border-slate-700 text-white text-sm sm:w-64"
            >
              <option value="">Todos los proveedores</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="py-16 flex items-center justify-center text-slate-400 gap-2">
              <Loader2 size={20} className="animate-spin" /> Cargando recepciones...
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center rounded-xl bg-slate-800/30 border border-slate-800">
              <ClipboardCheck size={34} className="mx-auto text-slate-600 mb-2" />
              <p className="text-sm text-slate-300 font-medium">
                No hay recepciones en esta vista
              </p>
              {tab === 'in_review' && canWarehouse && (
                <p className="text-xs text-slate-500 mt-1">
                  Pulsa &quot;Registrar llegada&quot; cuando llegue un proveedor con mercancía.
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              {items.map((rec) => {
                const activeSla =
                  rec.status === 'IN_REVIEW'
                    ? rec.metrics.warehouseSlaStatus
                    : rec.metrics.purchaseSlaStatus || rec.metrics.warehouseSlaStatus;

                return (
                  <div
                    key={rec.id}
                    className="p-4 rounded-xl bg-slate-800/50 hover:bg-slate-800/75 border border-slate-700/60 transition-colors"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      {/* Info principal */}
                      <div
                        className="flex-1 min-w-0 cursor-pointer"
                        onClick={() => setDetailId(rec.id)}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-bold text-emerald-400">
                            {rec.number}
                          </span>
                          <span className="text-sm font-semibold text-white truncate">
                            {rec.supplier.name}
                          </span>
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${STATUS_META[rec.status].badgeClass}`}
                          >
                            {STATUS_META[rec.status].label}
                          </span>
                          {rec.claimStatus === 'OPEN' && (
                            <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/40">
                              Reclamo abierto
                            </span>
                          )}
                          {rec.claimStatus === 'RESOLVED' && (
                            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                              Reclamo resuelto
                            </span>
                          )}
                        </div>

                        <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                          {rec.supplierInvoiceNumber && (
                            <span>
                              Fact. Prov.: <strong className="text-slate-200">{rec.supplierInvoiceNumber}</strong>
                            </span>
                          )}
                          {rec.packagesCount && <span>{rec.packagesCount} bulto(s)</span>}
                          <span className="inline-flex items-center gap-1">
                            <Camera size={12} /> {rec.photos.length} arch.
                          </span>
                          <span>
                            Llegó: <strong className="text-slate-300">{formatDateTimeCaracas(rec.arrivedAt)}</strong> ({rec.receivedBy.name})
                          </span>
                          {rec.certifiedAt && (
                            <span>
                              Certif.: <strong className="text-slate-300">{formatDateTimeCaracas(rec.certifiedAt)}</strong> ({rec.certifiedBy?.name})
                            </span>
                          )}
                        </div>

                        {rec.issueTypes.length > 0 && (
                          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                            {rec.issueTypes.map((t) => (
                              <span
                                key={t}
                                className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 text-[11px] font-medium"
                              >
                                {ISSUE_TYPE_LABELS[t] || t}
                              </span>
                            ))}
                            {rec.issueNotes && (
                              <span className="text-amber-200/80 truncate max-w-md">
                                {rec.issueNotes}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Relojes y Acciones */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {/* Reloj / Semáforo */}
                        {rec.status === 'IN_REVIEW' && (
                          <div
                            className={`px-3 py-1.5 rounded-lg border text-xs font-bold tabular-nums flex items-center gap-1.5 ${SLA_STYLE[activeSla]}`}
                          >
                            <Clock size={14} />
                            <span>{formatHours(rec.metrics.warehouseHours)}</span>
                            <span className="opacity-80 font-medium">
                              · {formatRemaining(rec.metrics.remainingHours)}
                            </span>
                          </div>
                        )}

                        {(rec.status === 'CERTIFIED_OK' || rec.status === 'CERTIFIED_ISSUE') && (
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`px-2 py-1 rounded-lg border text-[11px] font-semibold tabular-nums ${SLA_STYLE[rec.metrics.warehouseSlaStatus]}`}
                              title="Tiempo de Almacén"
                            >
                              Alm: {formatHours(rec.metrics.warehouseHours)}
                            </span>
                            {rec.metrics.purchaseSlaStatus && (
                              <span
                                className={`px-2.5 py-1 rounded-lg border text-xs font-bold tabular-nums flex items-center gap-1 ${SLA_STYLE[rec.metrics.purchaseSlaStatus]}`}
                                title="Reloj de Compras"
                              >
                                <Clock size={13} />
                                {formatHours(rec.metrics.purchaseHours)} ·{' '}
                                {formatRemaining(rec.metrics.remainingHours)}
                              </span>
                            )}
                          </div>
                        )}

                        {rec.status === 'ENTERED' && (
                          <div className="flex items-center gap-1.5 text-xs tabular-nums">
                            <span
                              className={`px-2 py-1 rounded border font-semibold ${SLA_STYLE[rec.metrics.warehouseSlaStatus]}`}
                            >
                              Alm: {formatHours(rec.metrics.warehouseHours)}
                            </span>
                            {rec.metrics.purchaseSlaStatus && (
                              <span
                                className={`px-2 py-1 rounded border font-semibold ${SLA_STYLE[rec.metrics.purchaseSlaStatus]}`}
                              >
                                Comp: {formatHours(rec.metrics.purchaseHours)}
                              </span>
                            )}
                            <span className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-200 font-semibold">
                              Total: {formatHours(rec.metrics.totalHours)}
                            </span>
                          </div>
                        )}

                        {/* Botones de acción por estado */}
                        {rec.status === 'IN_REVIEW' && canWarehouse && (
                          <>
                            <button
                              type="button"
                              disabled={certifyingId === rec.id}
                              onClick={() => handleCertifyOk(rec)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold disabled:opacity-50"
                            >
                              {certifyingId === rec.id ? (
                                <Loader2 size={14} className="animate-spin" />
                              ) : (
                                <CheckCircle2 size={14} />
                              )}
                              Certificar OK
                            </button>
                            <button
                              type="button"
                              onClick={() => setIssueTarget(rec)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/40 text-amber-300 text-xs font-semibold"
                            >
                              <AlertTriangle size={14} />
                              Con novedad
                            </button>
                          </>
                        )}

                        {(rec.status === 'CERTIFIED_OK' || rec.status === 'CERTIFIED_ISSUE') &&
                          canBuyer &&
                          (rec.purchaseOrder ? (
                            <Link
                              href={`/purchases/${rec.purchaseOrder.id}`}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600/20 hover:bg-sky-600/30 border border-sky-500/40 text-sky-300 text-xs font-semibold"
                            >
                              Ver borrador {rec.purchaseOrder.number}
                            </Link>
                          ) : (
                            <Link
                              href={`/purchases/new?receptionId=${rec.id}`}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                            >
                              <FilePlus2 size={14} />
                              Ingresar factura
                            </Link>
                          ))}

                        {rec.status === 'ENTERED' && rec.purchaseOrder && (
                          <Link
                            href={`/purchases/${rec.purchaseOrder.id}`}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-700 border border-slate-700 text-emerald-300 text-xs font-semibold"
                          >
                            {rec.purchaseOrder.number}
                          </Link>
                        )}

                        <button
                          type="button"
                          onClick={() => setDetailId(rec.id)}
                          className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-700 border border-slate-700 text-slate-300"
                          title="Ver bitácora y fotos"
                        >
                          <Eye size={15} />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Paginación */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between pt-2 text-xs text-slate-400">
                  <span>
                    Página {page} de {totalPages}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => p - 1)}
                      className="p-1.5 rounded-lg bg-slate-800 border border-slate-700 disabled:opacity-40"
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <button
                      type="button"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => p + 1)}
                      className="p-1.5 rounded-lg bg-slate-800 border border-slate-700 disabled:opacity-40"
                    >
                      <ChevronRight size={15} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Modales */}
      <RegisterArrivalModal
        open={arrivalOpen}
        suppliers={suppliers}
        warehouseSlaHours={slaConfig.warehouseCertSlaHours}
        onClose={() => setArrivalOpen(false)}
        onCreated={() => {
          showToast('ok', 'Llegada registrada. Reloj de Almacén iniciado.');
          setTab('in_review');
          loadList(true);
        }}
      />

      <CertifyIssueModal
        reception={issueTarget}
        onClose={() => setIssueTarget(null)}
        onCertified={() => {
          showToast('ok', 'Recepción certificada con novedad y reclamo abierto.');
          loadList(true);
        }}
      />

      <ReceptionDetailModal
        receptionId={detailId}
        userRole={role}
        slaConfig={slaConfig}
        onClose={() => setDetailId(null)}
        onUpdated={() => loadList(true)}
      />
    </div>
  );
}
