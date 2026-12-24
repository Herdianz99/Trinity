'use client';

import { useState, useEffect } from 'react';
import { X, Loader2 } from 'lucide-react';

export interface PlaceTargetProduct {
  id: string;
  name: string;
  code?: string;
  totalStock: number;
  isExhibited?: boolean;
  exhibitedQuantity?: number;
  exhibitionLocation?: string | null;
}

export interface ExhibitionHistoryEntry {
  id: string;
  action: 'PLACED' | 'REMOVED' | 'MARKED_NOT_EXHIBITABLE' | 'UNMARKED_NOT_EXHIBITABLE';
  quantity: number;
  isAutomatic: boolean;
  location: string | null;
  reason: string | null;
  note: string | null;
  createdAt: string;
  createdBy: { name: string } | null;
}

const REASON_LABEL: Record<string, string> = {
  SOLD: 'Vendido',
  DAMAGED: 'Dañado',
  ROTATION: 'Rotación',
  OTHER: 'Otro',
};

export function PlaceExhibitionModal({
  target,
  onClose,
  onSuccess,
  onError,
}: {
  target: PlaceTargetProduct | null;
  onClose: () => void;
  onSuccess: (qty: number) => Promise<void> | void;
  onError?: (msg: string) => void;
}) {
  const [qty, setQty] = useState('1');
  const [location, setLocation] = useState('');
  const [saving, setSaving] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (target) {
      setQty('1');
      setLocation(target.exhibitionLocation || '');
      setLocalError(null);
    }
  }, [target]);

  if (!target) return null;

  const isExhibited = Boolean(target.isExhibited);
  const exhibitedQty = target.exhibitedQuantity ?? 0;
  const maxQty = Math.max(0, Math.floor(target.totalStock - exhibitedQty));

  async function handleConfirm() {
    if (!target) return;
    const parsed = parseInt(qty, 10);
    if (!parsed || parsed < 1) {
      setLocalError('Cantidad inválida');
      return;
    }
    if (parsed > maxQty) {
      setLocalError(`No puede superar el disponible (${maxQty})`);
      return;
    }
    setSaving(true);
    setLocalError(null);
    try {
      const res = await fetch('/api/proxy/exhibition/place', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: target.id,
          quantity: parsed,
          location: location.trim() || undefined,
        }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message || 'Error al registrar exhibición');
      }
      await onSuccess(parsed);
      onClose();
    } catch (e: any) {
      const msg = e?.message || 'Error al registrar exhibición';
      setLocalError(msg);
      onError?.(msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[1px] p-4"
      onClick={onClose}
    >
      <div
        className="bg-slate-900 border border-slate-700 rounded-xl p-5 w-full max-w-md shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="min-w-0">
            <h3 className="font-semibold text-white leading-snug">
              {isExhibited ? 'Añadir a exhibición' : 'Exhibir artículo'}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5 truncate">
              {target.code ? `${target.code} · ` : ''}
              {target.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-500 hover:text-slate-300 hover:bg-slate-800"
          >
            <X size={18} />
          </button>
        </div>

        <p className="text-xs text-slate-400 mb-3 bg-slate-800/60 border border-slate-800 rounded-lg px-3 py-2">
          Existencia: <span className="text-slate-200 font-medium">{target.totalStock}</span>
          {isExhibited && (
            <>
              {' · '}Ya exhibidas: <span className="text-green-400 font-medium">{exhibitedQty}</span>
            </>
          )}
          {' · '}Máx. a {isExhibited ? 'añadir' : 'exhibir'}:{' '}
          <span className="text-slate-200 font-medium">{maxQty}</span>
        </p>

        {localError && (
          <div className="mb-3 px-3 py-2 rounded-lg text-xs bg-red-500/15 text-red-400 border border-red-500/25">
            {localError}
          </div>
        )}

        <label className="block text-xs text-slate-400 mb-1">
          Cantidad a {isExhibited ? 'añadir' : 'exhibir'}
        </label>
        <input
          type="number"
          min={1}
          max={maxQty || 1}
          value={qty}
          onChange={(e) => setQty(e.target.value)}
          className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 mb-3 focus:outline-none focus:border-green-500/60"
        />

        <label className="block text-xs text-slate-400 mb-1">Ubicación en vitrina (opcional)</label>
        <input
          value={location}
          onChange={(e) => setLocation(e.target.value)}
          placeholder="Ej. Vitrina 3, Entrada, Góndola B…"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !saving) handleConfirm();
          }}
          className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-sm text-slate-200 mb-4 focus:outline-none focus:border-green-500/60"
        />

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-sm"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={saving || maxQty < 1}
            className="flex-1 btn-primary disabled:opacity-50"
          >
            {saving ? 'Guardando…' : 'Confirmar exhibición'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ExhibitionHistoryModal({
  target,
  onClose,
}: {
  target: { id: string; name: string; code?: string } | null;
  onClose: () => void;
}) {
  const [entries, setEntries] = useState<ExhibitionHistoryEntry[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!target) return;
    let cancelled = false;
    setLoading(true);
    setEntries([]);
    fetch(`/api/proxy/exhibition/products/${target.id}/history`)
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled) setEntries(d.entries || []);
      })
      .catch(() => {
        if (!cancelled) setEntries([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [target]);

  if (!target) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[1px] p-4"
      onClick={onClose}
    >
      <div
        className="bg-slate-900 border border-slate-700 rounded-xl p-5 w-full max-w-lg max-h-[80vh] overflow-auto shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="min-w-0">
            <h3 className="font-semibold text-white">Historial de exhibición</h3>
            <p className="text-xs text-slate-400 mt-0.5 truncate">
              {target.code ? `${target.code} · ` : ''}
              {target.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-500 hover:text-slate-300 hover:bg-slate-800"
          >
            <X size={18} />
          </button>
        </div>
        {loading ? (
          <div className="py-8 text-center">
            <Loader2 className="animate-spin mx-auto text-slate-500" />
          </div>
        ) : entries.length === 0 ? (
          <p className="text-slate-500 text-sm py-4">Este artículo nunca ha sido exhibido.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {entries.map((e) => (
              <li
                key={e.id}
                className="flex justify-between gap-3 border-b border-slate-800/50 pb-2 last:border-b-0"
              >
                <span
                  className={
                    e.action === 'PLACED'
                      ? 'text-green-400'
                      : e.action === 'REMOVED'
                        ? 'text-red-400'
                        : e.action === 'MARKED_NOT_EXHIBITABLE'
                          ? 'text-amber-400'
                          : 'text-sky-400'
                  }
                >
                  {e.action === 'PLACED'
                    ? `Puesto ${e.quantity} u.`
                    : e.action === 'REMOVED'
                      ? `Retirado ${e.quantity} u.`
                      : e.action === 'MARKED_NOT_EXHIBITABLE'
                        ? 'Marcado como no exhibible'
                        : 'Habilitado para exhibir'}
                  {e.location ? ` · ${e.location}` : ''}
                  {e.reason ? ` · ${REASON_LABEL[e.reason] ?? e.reason}` : ''}
                  {e.note ? ` · ${e.note}` : ''}
                  {e.isAutomatic && (
                    <span className="ml-2 text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/25">
                      Auto · existencia
                    </span>
                  )}
                </span>
                <span className="text-xs text-slate-500 text-right shrink-0">
                  {new Date(e.createdAt).toLocaleString('es-VE')}
                  <br />
                  {e.createdBy?.name || ''}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
