'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import {
  X,
  Clock,
  CheckCircle2,
  AlertTriangle,
  FileText,
  ExternalLink,
  Camera,
  Loader2,
  Link2,
  Ban,
  ShieldCheck,
} from 'lucide-react';
import {
  PurchaseReception,
  STATUS_META,
  SLA_STYLE,
  ISSUE_TYPE_LABELS,
  formatDateTimeCaracas,
  formatHours,
  fileToCompressedDataUri,
} from './types';

interface Props {
  receptionId: string | null;
  userRole: string;
  slaConfig: { warehouseCertSlaHours: number; purchaseEntrySlaHours: number };
  onClose: () => void;
  onUpdated: () => void;
}

interface CandidatePurchase {
  id: string;
  number: string;
  status: string;
  supplierInvoiceNumber: string | null;
  totalUsd: number;
  createdAt: string;
}

export default function ReceptionDetailModal({
  receptionId,
  userRole,
  slaConfig,
  onClose,
  onUpdated,
}: Props) {
  const [rec, setRec] = useState<PurchaseReception | null>(null);
  const [loading, setLoading] = useState(false);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Resolver reclamo
  const [resolveNote, setResolveNote] = useState('');
  const [showResolve, setShowResolve] = useState(false);

  // Vincular FC existente
  const [showLink, setShowLink] = useState(false);
  const [candidates, setCandidates] = useState<CandidatePurchase[]>([]);
  const [loadingCandidates, setLoadingCandidates] = useState(false);
  const [selectedPoId, setSelectedPoId] = useState('');

  // Anular
  const [showCancel, setShowCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  const addPhotoInputRef = useRef<HTMLInputElement>(null);

  const canWarehouse = ['ADMIN', 'SUPERVISOR', 'WAREHOUSE'].includes(userRole);
  const canBuyer = ['ADMIN', 'SUPERVISOR', 'BUYER'].includes(userRole);
  const canCancel = ['ADMIN', 'SUPERVISOR'].includes(userRole);

  const fetchDetail = async () => {
    if (!receptionId) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch(`/api/proxy/purchase-receptions/${receptionId}`);
      if (!res.ok) throw new Error('No se pudo cargar el detalle');
      const data = await res.json();
      setRec(data);
    } catch (e: any) {
      setError(e?.message || 'Error al cargar');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!receptionId) {
      setRec(null);
      setShowResolve(false);
      setShowLink(false);
      setShowCancel(false);
      return;
    }
    fetchDetail();
  }, [receptionId]);

  if (!receptionId) return null;

  const handleAddPhotos = async (files: FileList | null) => {
    if (!files?.length || !rec) return;
    setBusy(true);
    setError('');
    try {
      const uris: string[] = [];
      for (const f of Array.from(files)) {
        uris.push(await fileToCompressedDataUri(f));
      }
      const res = await fetch(`/api/proxy/purchase-receptions/${rec.id}/photos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'INVOICE', photos: uris }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || 'Error al subir archivo');
      setRec(data);
      onUpdated();
    } catch (e: any) {
      setError(e?.message || 'Error al agregar fotos');
    } finally {
      setBusy(false);
      if (addPhotoInputRef.current) addPhotoInputRef.current.value = '';
    }
  };

  const handleResolveClaim = async () => {
    if (!rec || !resolveNote.trim()) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/proxy/purchase-receptions/${rec.id}/resolve-claim`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resolutionNote: resolveNote.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || 'Error al resolver reclamo');
      setRec(data);
      setShowResolve(false);
      setResolveNote('');
      window.dispatchEvent(new Event('trinity-receptions-changed'));
      onUpdated();
    } catch (e: any) {
      setError(e?.message || 'Error');
    } finally {
      setBusy(false);
    }
  };

  const openLinkPicker = async () => {
    if (!rec) return;
    setShowLink(true);
    setLoadingCandidates(true);
    try {
      const res = await fetch(`/api/proxy/purchases?supplierId=${rec.supplierId}&limit=30`);
      if (res.ok) {
        const data = await res.json();
        const rows = (data.data || []).filter((p: any) => p.status !== 'CANCELLED');
        setCandidates(rows);
      }
    } catch {}
    setLoadingCandidates(false);
  };

  const handleLinkPurchase = async () => {
    if (!rec || !selectedPoId) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/proxy/purchase-receptions/${rec.id}/link-purchase`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ purchaseOrderId: selectedPoId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || 'No se pudo vincular la factura');
      setRec(data);
      setShowLink(false);
      setSelectedPoId('');
      window.dispatchEvent(new Event('trinity-receptions-changed'));
      onUpdated();
    } catch (e: any) {
      setError(e?.message || 'Error');
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = async () => {
    if (!rec || !cancelReason.trim()) return;
    setBusy(true);
    setError('');
    try {
      const res = await fetch(`/api/proxy/purchase-receptions/${rec.id}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: cancelReason.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message || 'No se pudo anular');
      setRec(data);
      setShowCancel(false);
      setCancelReason('');
      window.dispatchEvent(new Event('trinity-receptions-changed'));
      onUpdated();
    } catch (e: any) {
      setError(e?.message || 'Error');
    } finally {
      setBusy(false);
    }
  };

  const invoicePhotos = (rec?.photos || []).filter((p) => p.kind === 'INVOICE');
  const issuePhotos = (rec?.photos || []).filter((p) => p.kind === 'ISSUE');

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-700/80 rounded-2xl shadow-2xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-white">
                {rec ? rec.number : 'Cargando recepción...'}
              </h2>
              {rec && (
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${STATUS_META[rec.status].badgeClass}`}
                >
                  {STATUS_META[rec.status].label}
                </span>
              )}
            </div>
            {rec && (
              <p className="text-xs text-slate-400 mt-0.5">
                {rec.supplier.name}
                {rec.supplierInvoiceNumber ? ` · Fact. Prov. ${rec.supplierInvoiceNumber}` : ''}
                {rec.packagesCount ? ` · ${rec.packagesCount} bulto(s)` : ''}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {error && (
            <div className="p-3 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs">
              {error}
            </div>
          )}

          {loading || !rec ? (
            <div className="py-12 flex items-center justify-center text-slate-400 gap-2">
              <Loader2 size={18} className="animate-spin" /> Cargando auditoría...
            </div>
          ) : (
            <>
              {/* Línea de tiempo auditable */}
              <div className="rounded-xl bg-slate-800/50 border border-slate-700/60 p-4 space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Clock size={14} /> Bitácora auditable (reloj del servidor)
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-slate-900/70 border border-slate-800">
                    <div className="text-slate-400">1. Llegada a Almacén</div>
                    <div className="text-white font-semibold mt-1">{formatDateTimeCaracas(rec.arrivedAt)}</div>
                    <div className="text-slate-400 mt-0.5">Por: {rec.receivedBy.name}</div>
                  </div>

                  <div className="p-3 rounded-lg bg-slate-900/70 border border-slate-800">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-slate-400">2. Certificación Almacén</span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold border tabular-nums ${SLA_STYLE[rec.metrics.warehouseSlaStatus]}`}
                      >
                        {formatHours(rec.metrics.warehouseHours)} / {slaConfig.warehouseCertSlaHours}h
                      </span>
                    </div>
                    <div className="text-white font-semibold mt-1">
                      {rec.certifiedAt ? formatDateTimeCaracas(rec.certifiedAt) : 'Pendiente'}
                    </div>
                    <div className="text-slate-400 mt-0.5">
                      {rec.certifiedBy ? `Por: ${rec.certifiedBy.name}` : 'En revisión física'}
                    </div>
                  </div>

                  <div className="p-3 rounded-lg bg-slate-900/70 border border-slate-800">
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-slate-400">3. Ingreso Compras</span>
                      {rec.metrics.purchaseSlaStatus && (
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-bold border tabular-nums ${SLA_STYLE[rec.metrics.purchaseSlaStatus]}`}
                        >
                          {formatHours(rec.metrics.purchaseHours)} / {slaConfig.purchaseEntrySlaHours}h
                        </span>
                      )}
                    </div>
                    <div className="text-white font-semibold mt-1">
                      {rec.enteredAt ? formatDateTimeCaracas(rec.enteredAt) : 'Pendiente'}
                    </div>
                    <div className="text-slate-400 mt-0.5">
                      {rec.enteredBy
                        ? `Por: ${rec.enteredBy.name}`
                        : rec.purchaseOrder
                          ? `Borrador ${rec.purchaseOrder.number}`
                          : 'Sin factura vinculada'}
                    </div>
                  </div>
                </div>

                {rec.metrics.totalHours !== null && (
                  <div className="text-xs text-emerald-300 font-medium pt-1">
                    Lead Time interno total (llegada → stock/precios):{' '}
                    <span className="font-bold tabular-nums">{formatHours(rec.metrics.totalHours)}</span>
                  </div>
                )}

                {rec.arrivalNotes && (
                  <div className="text-xs text-slate-300 pt-1 border-t border-slate-800">
                    <span className="text-slate-500">Obs. llegada:</span> {rec.arrivalNotes}
                  </div>
                )}

                {rec.status === 'CANCELLED' && (
                  <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
                    <strong>Anulada</strong> el {formatDateTimeCaracas(rec.cancelledAt)} por{' '}
                    {rec.cancelledBy?.name}: {rec.cancelReason}
                  </div>
                )}
              </div>

              {/* Bloque de novedad / reclamo */}
              {(rec.issueTypes.length > 0 || rec.claimStatus !== 'NONE') && (
                <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-amber-300 font-semibold text-sm">
                      <AlertTriangle size={16} />
                      Novedad reportada por Almacén
                    </div>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                        rec.claimStatus === 'OPEN'
                          ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                          : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                      }`}
                    >
                      {rec.claimStatus === 'OPEN' ? 'Reclamo abierto' : 'Reclamo resuelto'}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {rec.issueTypes.map((t) => (
                      <span
                        key={t}
                        className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-200 text-[11px] font-medium"
                      >
                        {ISSUE_TYPE_LABELS[t] || t}
                      </span>
                    ))}
                  </div>
                  {rec.issueNotes && <p className="text-xs text-slate-200">{rec.issueNotes}</p>}

                  {rec.claimStatus === 'RESOLVED' && (
                    <div className="pt-2 border-t border-amber-500/20 text-xs text-emerald-300 flex items-start gap-2">
                      <ShieldCheck size={15} className="shrink-0 mt-0.5" />
                      <div>
                        <strong>Resuelto</strong> el {formatDateTimeCaracas(rec.claimResolvedAt)} por{' '}
                        {rec.claimResolvedBy?.name}: {rec.claimResolutionNote}
                      </div>
                    </div>
                  )}

                  {rec.claimStatus === 'OPEN' && canBuyer && rec.status !== 'CANCELLED' && (
                    <div className="pt-2">
                      {!showResolve ? (
                        <button
                          type="button"
                          onClick={() => setShowResolve(true)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                        >
                          <CheckCircle2 size={14} /> Marcar reclamo resuelto
                        </button>
                      ) : (
                        <div className="space-y-2 bg-slate-900/70 p-3 rounded-lg border border-slate-700">
                          <textarea
                            rows={2}
                            value={resolveNote}
                            onChange={(e) => setResolveNote(e.target.value)}
                            placeholder="Ej: Proveedor emitió nota de crédito #456 / reposición recibida..."
                            className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-white text-xs"
                          />
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setShowResolve(false)}
                              className="px-2.5 py-1 text-xs text-slate-400 hover:text-white"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              disabled={busy || !resolveNote.trim()}
                              onClick={handleResolveClaim}
                              className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold disabled:opacity-50"
                            >
                              Guardar cierre
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Fotos de factura */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    Factura / guía física ({invoicePhotos.length})
                  </h3>
                  {rec.status === 'IN_REVIEW' && canWarehouse && rec.photos.length < 10 && (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => addPhotoInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 text-xs text-emerald-400 hover:text-emerald-300 font-medium"
                      >
                        <Camera size={14} /> Agregar página
                      </button>
                      <input
                        ref={addPhotoInputRef}
                        type="file"
                        accept="image/*,application/pdf"
                        multiple
                        onChange={(e) => handleAddPhotos(e.target.files)}
                        className="hidden"
                      />
                    </>
                  )}
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {invoicePhotos.map((p) =>
                    p.mimeType === 'application/pdf' ? (
                      <a
                        key={p.id}
                        href={p.fullUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="aspect-square rounded-lg border border-slate-700 bg-slate-800 hover:border-emerald-500/50 flex flex-col items-center justify-center gap-1 p-2 text-center"
                      >
                        <FileText size={24} className="text-rose-400" />
                        <span className="text-[10px] text-slate-300">Abrir PDF</span>
                      </a>
                    ) : (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setLightboxUrl(p.fullUrl)}
                        className="aspect-square rounded-lg overflow-hidden border border-slate-700 hover:border-emerald-400 transition-colors"
                      >
                        <img src={p.thumbUrl} alt="Factura" className="w-full h-full object-cover" />
                      </button>
                    ),
                  )}
                </div>
              </div>

              {/* Fotos de evidencia de novedad */}
              {issuePhotos.length > 0 && (
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400 mb-2">
                    Evidencia de novedad ({issuePhotos.length})
                  </h3>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                    {issuePhotos.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setLightboxUrl(p.fullUrl)}
                        className="aspect-square rounded-lg overflow-hidden border border-amber-500/40 hover:border-amber-400"
                      >
                        <img src={p.thumbUrl} alt="Evidencia" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Factura de compra vinculada o acciones de Compras */}
              <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {rec.purchaseOrder ? (
                    <Link
                      href={`/purchases/${rec.purchaseOrder.id}`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-semibold"
                    >
                      <ExternalLink size={14} />
                      Ver factura {rec.purchaseOrder.number} ({rec.purchaseOrder.status === 'PROCESSED' ? 'Procesada' : 'En borrador'})
                    </Link>
                  ) : (
                    (rec.status === 'CERTIFIED_OK' || rec.status === 'CERTIFIED_ISSUE') &&
                    canBuyer && (
                      <>
                        <Link
                          href={`/purchases/new?receptionId=${rec.id}`}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                        >
                          Ingresar factura ahora
                        </Link>
                        <button
                          type="button"
                          onClick={openLinkPicker}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-medium"
                        >
                          <Link2 size={14} /> Vincular factura existente
                        </button>
                      </>
                    )
                  )}
                </div>

                {canCancel && rec.status !== 'ENTERED' && rec.status !== 'CANCELLED' && (
                  <button
                    type="button"
                    onClick={() => setShowCancel((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-rose-400 hover:bg-rose-500/10"
                  >
                    <Ban size={13} /> Anular recepción
                  </button>
                )}
              </div>

              {showLink && (
                <div className="p-3.5 rounded-xl bg-slate-800/70 border border-slate-700 space-y-2.5">
                  <div className="text-xs font-semibold text-white">
                    Seleccionar factura de {rec.supplier.name}
                  </div>
                  {loadingCandidates ? (
                    <div className="text-xs text-slate-400 flex items-center gap-2">
                      <Loader2 size={14} className="animate-spin" /> Buscando facturas...
                    </div>
                  ) : candidates.length === 0 ? (
                    <div className="text-xs text-slate-400">
                      No hay facturas recientes para este proveedor.
                    </div>
                  ) : (
                    <select
                      value={selectedPoId}
                      onChange={(e) => setSelectedPoId(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-white text-xs"
                    >
                      <option value="">-- Elegir factura --</option>
                      {candidates.map((po) => (
                        <option key={po.id} value={po.id}>
                          {po.number} · {po.status === 'PROCESSED' ? 'Procesada' : 'Pendiente'}
                          {po.supplierInvoiceNumber ? ` · Fact. ${po.supplierInvoiceNumber}` : ''} · $
                          {po.totalUsd.toFixed(2)}
                        </option>
                      ))}
                    </select>
                  )}
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowLink(false)}
                      className="px-2.5 py-1 text-xs text-slate-400 hover:text-white"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={busy || !selectedPoId}
                      onClick={handleLinkPurchase}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      Confirmar vínculo
                    </button>
                  </div>
                </div>
              )}

              {showCancel && (
                <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 space-y-2.5">
                  <div className="text-xs font-semibold text-rose-300">
                    Anular {rec.number} (excluida de los KPIs)
                  </div>
                  <input
                    type="text"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Motivo obligatorio (ej: registro duplicado por error)..."
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-rose-500/40 text-white text-xs"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowCancel(false)}
                      className="px-2.5 py-1 text-xs text-slate-400 hover:text-white"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      disabled={busy || !cancelReason.trim()}
                      onClick={handleCancel}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold disabled:opacity-50"
                    >
                      Confirmar anulación
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxUrl(null)}
            className="absolute top-4 right-4 p-2 rounded-full bg-slate-800 text-white hover:bg-slate-700"
          >
            <X size={20} />
          </button>
          <img
            src={lightboxUrl}
            alt="Documento ampliado"
            className="max-w-full max-h-[90vh] object-contain rounded-lg shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
