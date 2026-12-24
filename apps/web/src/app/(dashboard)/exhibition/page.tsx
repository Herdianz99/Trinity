'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { Store, Search, Plus, X, Loader2, History, Camera, ChevronLeft, ChevronRight, Clock, Ban, RotateCcw } from 'lucide-react';
import { BarcodeScanner } from '@/components/barcode-scanner';
import { PlaceExhibitionModal, ExhibitionHistoryModal } from './_components/place-exhibition-modal';

interface Prod {
  id: string;
  code: string;
  name: string;
  barcode: string | null;
  isExhibited: boolean;
  exhibitedQuantity: number;
  totalStock: number;
  exhibitedSince: string | null;
  exhibitionLocation: string | null;
  daysExhibited: number | null;
  notExhibitable: boolean;
  notExhibitableAt: string | null;
  notExhibitableBy: { id: string; name: string } | null;
  category: { id: string; name: string } | null;
  brand: { id: string; name: string } | null;
}

const REASONS = [
  { value: 'SOLD', label: 'Vendido' },
  { value: 'DAMAGED', label: 'Dañado' },
  { value: 'ROTATION', label: 'Rotación' },
  { value: 'OTHER', label: 'Otro' },
];

export default function ExhibitionPage() {
  const [rows, setRows] = useState<Prod[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [exhibitedFilter, setExhibitedFilter] = useState<'all' | 'yes' | 'no' | 'not_exhibitable'>('all');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const LIMIT = 50;
  const [processing, setProcessing] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [message, setMessage] = useState<{
    type: string;
    text: string;
    undo?: { productId: string; prevNotExhibitable: boolean };
  } | null>(null);
  const [showScanner, setShowScanner] = useState(false);

  // Modal poner
  const [placeTarget, setPlaceTarget] = useState<Prod | null>(null);
  // Modal retirar
  const [removeTarget, setRemoveTarget] = useState<Prod | null>(null);
  const [removeReason, setRemoveReason] = useState('OTHER');
  const [removeNote, setRemoveNote] = useState('');
  const [removeQty, setRemoveQty] = useState('');
  // Modal historial
  const [historyTarget, setHistoryTarget] = useState<Prod | null>(null);

  useEffect(() => { document.title = 'Exhibición | Trinity ERP'; }, []);

  // silent=true recarga sin mostrar el spinner (evita que la lista colapse y el
  // scroll salte al exhibir/retirar). La vista se actualiza en su lugar.
  const fetchRows = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const params = new URLSearchParams();
      params.set('limit', String(LIMIT));
      params.set('page', String(page));
      if (search) params.set('search', search);
      if (exhibitedFilter === 'yes') params.set('exhibited', 'true');
      if (exhibitedFilter === 'no') params.set('exhibited', 'false');
      if (exhibitedFilter === 'not_exhibitable') params.set('exhibited', 'not_exhibitable');
      const res = await fetch(`/api/proxy/exhibition/products?${params}`);
      const data = await res.json();
      setRows(data.data || []);
      setTotal(data.total || 0);
      setTotalPages(data.totalPages || 1);
    } catch {
      setMessage({ type: 'error', text: 'Error al cargar artículos' });
    } finally {
      if (!silent) setLoading(false);
    }
  }, [search, exhibitedFilter, page]);

  useEffect(() => { fetchRows(); }, [fetchRows]);

  useEffect(() => {
    if (message) {
      const t = setTimeout(() => setMessage(null), message.undo ? 5500 : 4000);
      return () => clearTimeout(t);
    }
  }, [message]);

  async function toggleNotExhibitable(productId: string, nextValue: boolean, isUndo = false) {
    setTogglingId(productId);
    try {
      const res = await fetch('/api/proxy/exhibition/not-exhibitable', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, notExhibitable: nextValue }),
      });
      if (!res.ok) throw new Error((await res.json()).message || 'Error al actualizar estado');
      await fetchRows(true);
      setMessage({
        type: 'success',
        text: nextValue ? 'Artículo marcado como no exhibible' : 'Artículo habilitado para exhibir',
        undo: isUndo ? undefined : { productId, prevNotExhibitable: !nextValue },
      });
    } catch (e: any) {
      setMessage({ type: 'error', text: e.message || 'Error al actualizar estado' });
    } finally {
      setTogglingId(null);
    }
  }

  async function confirmRemove() {
    if (!removeTarget) return;
    const target = removeTarget;
    const qty = removeQty.trim() ? parseInt(removeQty, 10) : undefined;
    if (qty !== undefined && (!qty || qty < 1 || qty > target.exhibitedQuantity)) {
      setMessage({ type: 'error', text: `Cantidad entre 1 y ${target.exhibitedQuantity}` });
      return;
    }
    setProcessing(true);
    try {
      const res = await fetch('/api/proxy/exhibition/remove', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: target.id, quantity: qty, reason: removeReason, note: removeNote || undefined }),
      });
      if (!res.ok) throw new Error((await res.json()).message || 'Error');
      // Refresca la lista en su lugar (silent) para reflejar cantidad y existencia reales.
      await fetchRows(true);
      setMessage({ type: 'success', text: 'Artículo retirado de exhibición' });
      setRemoveTarget(null); setRemoveReason('OTHER'); setRemoveNote(''); setRemoveQty('');
    } catch (e: any) {
      setMessage({ type: 'error', text: e.message });
    } finally { setProcessing(false); }
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-green-500/10 border border-green-500/20">
            <Store size={22} className="text-green-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">Exhibición</h1>
            <p className="text-sm text-slate-400">
              {total.toLocaleString('es-VE')}{' '}
              {exhibitedFilter === 'yes'
                ? 'exhibidos'
                : exhibitedFilter === 'no'
                  ? 'no exhibidos'
                  : exhibitedFilter === 'not_exhibitable'
                    ? 'no exhibibles'
                    : 'artículos'}
              {search ? ' (filtrado)' : ''}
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

      {/* Filtros */}
      <div className="flex flex-wrap gap-2 sm:gap-3 mb-4">
        <div className="w-full sm:flex-1 sm:min-w-[220px] relative order-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            value={search}
            onChange={(e) => { setPage(1); setSearch(e.target.value); }}
            placeholder="Buscar por nombre, código, barras o ref. proveedor…"
            className="w-full bg-slate-800 border border-slate-700 rounded-lg pl-9 pr-3 py-2 text-sm text-slate-200"
          />
        </div>
        <button
          type="button"
          onClick={() => setShowScanner(true)}
          className="order-2 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 text-sm hover:bg-slate-700"
          title="Escanear código de barras"
        >
          <Camera size={16} /> Escanear
        </button>
        <select
          value={exhibitedFilter}
          onChange={(e) => { setPage(1); setExhibitedFilter(e.target.value as any); }}
          className="order-3 flex-1 sm:flex-none bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200"
        >
          <option value="all">Todos</option>
          <option value="yes">Exhibidos</option>
          <option value="no">No exhibidos</option>
          <option value="not_exhibitable">No exhibibles</option>
        </select>
      </div>

      {message && (
        <div className={`mb-3 px-4 py-2 rounded-lg text-sm flex items-center justify-between gap-3 ${message.type === 'success' ? 'bg-green-500/15 text-green-400' : 'bg-red-500/15 text-red-400'}`}>
          <span>{message.text}</span>
          {message.undo && (
            <button
              type="button"
              onClick={() => toggleNotExhibitable(message.undo!.productId, message.undo!.prevNotExhibitable, true)}
              className="shrink-0 px-2.5 py-1 rounded-md bg-slate-900/70 hover:bg-slate-900 text-slate-200 text-xs font-medium inline-flex items-center gap-1"
            >
              <RotateCcw size={12} /> Deshacer
            </button>
          )}
        </div>
      )}

      {/* Lista */}
      {loading ? (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-10 text-center text-slate-500"><Loader2 className="animate-spin mx-auto" /></div>
      ) : rows.length === 0 ? (
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-10 text-center text-slate-500">Sin artículos</div>
      ) : (
        <>
          {/* Desktop: tabla */}
          <div className="hidden md:block bg-slate-900 border border-slate-800 rounded-xl overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-slate-400 border-b border-slate-800">
                  <th className="px-4 py-3">Código</th>
                  <th className="px-4 py-3">Artículo</th>
                  <th className="px-4 py-3">Estado</th>
                  <th className="px-4 py-3 text-center">Exhib. / Exist.</th>
                  <th className="px-4 py-3">Ubicación</th>
                  <th className="px-4 py-3 text-center">Días</th>
                  <th className="px-4 py-3 text-center">Acción</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id} className={`border-b border-slate-800/50 ${p.isExhibited ? 'bg-green-500/5' : p.notExhibitable ? 'bg-amber-500/5' : ''}`}>
                    <td className="px-4 py-2.5 text-slate-300 font-mono text-xs">{p.code}</td>
                    <td className="px-4 py-2.5 text-slate-200">{p.name}</td>
                    <td className="px-4 py-2.5">
                      {p.isExhibited ? (
                        <span className="text-green-400">Exhibido</span>
                      ) : p.notExhibitable ? (
                        <span
                          className="inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30"
                          title={p.notExhibitableBy ? `Marcado por ${p.notExhibitableBy.name}` : 'No exhibible'}
                        >
                          <Ban size={11} /> No exhibible
                        </span>
                      ) : (
                        <span className="text-slate-500">No exhibido</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-center whitespace-nowrap">
                      <span className={p.isExhibited ? 'text-green-400 font-medium' : 'text-slate-500'}>{p.exhibitedQuantity}</span>
                      <span className="text-slate-600"> / </span>
                      <span className="text-slate-400">{p.totalStock}</span>
                    </td>
                    <td className="px-4 py-2.5 text-slate-400">{p.exhibitionLocation || '—'}</td>
                    <td className="px-4 py-2.5 text-center text-slate-400">{p.daysExhibited ?? '—'}</td>
                    <td className="px-4 py-2.5 text-center whitespace-nowrap">
                      {p.isExhibited ? (
                        <>
                          <button onClick={() => setPlaceTarget(p)} className="px-2.5 py-1.5 rounded-lg text-green-400 bg-green-500/10 hover:bg-green-500/20 text-xs inline-flex items-center gap-1">
                            <Plus size={13} /> Añadir
                          </button>
                          <button onClick={() => { setRemoveTarget(p); setRemoveQty(''); }} className="ml-1.5 px-2.5 py-1.5 rounded-lg text-red-400 bg-red-500/10 hover:bg-red-500/20 text-xs">
                            Retirar
                          </button>
                        </>
                      ) : (
                        <>
                          <button onClick={() => setPlaceTarget(p)} className="px-2.5 py-1.5 rounded-lg text-green-400 bg-green-500/10 hover:bg-green-500/20 text-xs inline-flex items-center gap-1">
                            <Plus size={13} /> Exhibir
                          </button>
                          {p.notExhibitable ? (
                            <button
                              type="button"
                              disabled={togglingId === p.id}
                              onClick={() => toggleNotExhibitable(p.id, false)}
                              title="Volver a habilitar para exhibición"
                              className="ml-1.5 px-2.5 py-1.5 rounded-lg text-sky-300 bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/25 text-xs inline-flex items-center gap-1 disabled:opacity-50"
                            >
                              <RotateCcw size={12} /> Habilitar
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={togglingId === p.id}
                              onClick={() => toggleNotExhibitable(p.id, true)}
                              title="Marcar como no exhibible (1 clic)"
                              className="ml-1.5 px-2.5 py-1.5 rounded-lg text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 text-xs inline-flex items-center gap-1 disabled:opacity-50"
                            >
                              <Ban size={12} /> No exhibible
                            </button>
                          )}
                        </>
                      )}
                      <button onClick={() => setHistoryTarget(p)} title="Historial" className="ml-1.5 p-1.5 rounded-lg text-slate-400 hover:bg-slate-800">
                        <History size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile: tarjetas */}
          <div className="md:hidden space-y-2">
            {rows.map((p) => (
              <div key={p.id} className={`bg-slate-900 border rounded-xl p-3 ${p.isExhibited ? 'border-green-500/30' : p.notExhibitable ? 'border-amber-500/30' : 'border-slate-800'}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-slate-200 font-medium leading-tight">{p.name}</p>
                    <p className="text-xs text-slate-500 font-mono mt-0.5">{p.code}</p>
                  </div>
                  <span className={`shrink-0 text-xs px-2 py-0.5 rounded-full ${p.isExhibited ? 'bg-green-500/15 text-green-400' : p.notExhibitable ? 'bg-amber-500/15 text-amber-300' : 'bg-slate-800 text-slate-500'}`}>
                    {p.isExhibited ? `Exhibido · ${p.exhibitedQuantity} u.` : p.notExhibitable ? 'No exhibible' : 'No exhibido'}
                  </span>
                </div>
                <p className="text-xs text-slate-400 mt-2">
                  <span className="text-slate-500">Existencia:</span> {p.totalStock}
                  {p.isExhibited && (
                    <>{' · '}{p.exhibitionLocation || 'Sin ubicación'}{p.daysExhibited != null ? ` · ${p.daysExhibited} día(s)` : ''}</>
                  )}
                </p>
                <div className="flex items-center gap-2 mt-3">
                  {p.isExhibited ? (
                    <>
                      <button onClick={() => setPlaceTarget(p)} className="flex-1 px-3 py-2 rounded-lg text-green-400 bg-green-500/10 hover:bg-green-500/20 text-sm inline-flex items-center justify-center gap-1">
                        <Plus size={16} /> Añadir
                      </button>
                      <button onClick={() => { setRemoveTarget(p); setRemoveQty(''); }} className="flex-1 px-3 py-2 rounded-lg text-red-400 bg-red-500/10 hover:bg-red-500/20 text-sm">
                        Retirar
                      </button>
                    </>
                  ) : (
                    <>
                      <button onClick={() => setPlaceTarget(p)} className="flex-1 px-3 py-2 rounded-lg text-green-400 bg-green-500/10 hover:bg-green-500/20 text-sm inline-flex items-center justify-center gap-1">
                        <Plus size={16} /> Exhibir
                      </button>
                      {p.notExhibitable ? (
                        <button
                          type="button"
                          disabled={togglingId === p.id}
                          onClick={() => toggleNotExhibitable(p.id, false)}
                          className="flex-1 px-3 py-2 rounded-lg text-sky-300 bg-sky-500/10 hover:bg-sky-500/20 border border-sky-500/25 text-sm inline-flex items-center justify-center gap-1 disabled:opacity-50"
                        >
                          <RotateCcw size={15} /> Habilitar
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={togglingId === p.id}
                          onClick={() => toggleNotExhibitable(p.id, true)}
                          className="flex-1 px-3 py-2 rounded-lg text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 text-sm inline-flex items-center justify-center gap-1 disabled:opacity-50"
                        >
                          <Ban size={15} /> No exhibible
                        </button>
                      )}
                    </>
                  )}
                  <button onClick={() => setHistoryTarget(p)} title="Historial" className="px-3 py-2 rounded-lg text-slate-400 bg-slate-800 hover:bg-slate-700">
                    <History size={16} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Paginación */}
      {!loading && totalPages > 1 && (
        <div className="flex items-center justify-between mt-4">
          <span className="text-sm text-slate-400">
            Página {page} de {totalPages} ({total.toLocaleString('es-VE')})
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 disabled:opacity-30"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 disabled:opacity-30"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Escáner */}
      {showScanner && (
        <BarcodeScanner
          onScan={(code) => { setPage(1); setSearch(code); setShowScanner(false); }}
          onClose={() => setShowScanner(false)}
        />
      )}

      {/* Modal poner */}
      <PlaceExhibitionModal
        target={placeTarget}
        onClose={() => setPlaceTarget(null)}
        onSuccess={async (qty) => {
          await fetchRows(true);
          setMessage({ type: 'success', text: `${qty} u. puesta(s) en exhibición` });
        }}
        onError={(msg) => setMessage({ type: 'error', text: msg })}
      />

      {/* Modal retirar */}
      {removeTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setRemoveTarget(null)}>
          <div className="bg-slate-900 border border-slate-700 rounded-xl p-5 w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-white">Retirar: {removeTarget.name}</h3>
              <button onClick={() => setRemoveTarget(null)}><X size={18} className="text-slate-500" /></button>
            </div>
            <label className="block text-xs text-slate-500 mb-1">
              Cantidad a retirar (vacío = todas: {removeTarget.exhibitedQuantity})
            </label>
            <input type="number" min={1} max={removeTarget.exhibitedQuantity} value={removeQty} onChange={(e) => setRemoveQty(e.target.value)} placeholder={`Todas (${removeTarget.exhibitedQuantity})`} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 mb-3" />
            <label className="block text-xs text-slate-500 mb-1">Motivo</label>
            <select value={removeReason} onChange={(e) => setRemoveReason(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 mb-3">
              {REASONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
            </select>
            <label className="block text-xs text-slate-500 mb-1">Nota (opcional)</label>
            <input value={removeNote} onChange={(e) => setRemoveNote(e.target.value)} className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 mb-4" />
            <button onClick={confirmRemove} disabled={processing} className="btn-primary w-full disabled:opacity-50">
              {processing ? 'Guardando…' : 'Confirmar retiro'}
            </button>
          </div>
        </div>
      )}

      {/* Modal historial */}
      <ExhibitionHistoryModal
        target={historyTarget}
        onClose={() => setHistoryTarget(null)}
      />
    </div>
  );
}
