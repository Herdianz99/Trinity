'use client';

import { useState, useEffect } from 'react';
import { X, Loader2, CheckCircle2, Fuel } from 'lucide-react';
import {
  REASON_LABEL,
  TruckTripItem,
  formatDateTime,
  localDateTimeInputToIso,
  toLocalDateTimeInput,
} from './fleet-constants';

interface TripArrivalModalProps {
  trip: TruckTripItem | null;
  onClose: () => void;
  onSaved: (msg: string) => void;
}

export default function TripArrivalModal({ trip, onClose, onSaved }: TripArrivalModalProps) {
  const [arrivalAt, setArrivalAt] = useState('');
  const [fueledAtArrival, setFueledAtArrival] = useState(false);
  const [arrivalFuelLiters, setArrivalFuelLiters] = useState('');
  const [arrivalNotes, setArrivalNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!trip) return;
    setArrivalAt(toLocalDateTimeInput());
    setFueledAtArrival(false);
    setArrivalFuelLiters('');
    setArrivalNotes(trip.arrivalNotes || '');
    setError('');
  }, [trip]);

  if (!trip) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!trip) return;
    setError('');

    if (!arrivalAt) return setError('Indica la fecha y hora de llegada');
    if (new Date(arrivalAt).getTime() < new Date(trip.departureAt).getTime()) {
      return setError('La fecha/hora de llegada no puede ser anterior a la salida');
    }

    const liters = fueledAtArrival ? parseFloat(arrivalFuelLiters) : null;
    if (fueledAtArrival && (!Number.isFinite(liters) || (liters ?? 0) <= 0)) {
      return setError('Indica los litros de combustible al llegar mayores a 0');
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/proxy/fleet/trips/${trip.id}/arrive`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          arrivalAt: localDateTimeInputToIso(arrivalAt),
          fueledAtArrival,
          arrivalFuelLiters: fueledAtArrival ? liters : null,
          arrivalNotes: arrivalNotes.trim() || null,
        }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        const msg = Array.isArray(err.message) ? err.message.join(', ') : err.message;
        throw new Error(msg || 'Error al registrar la llegada');
      }
      onSaved(`Llegada registrada para ${trip.number}`);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Error al guardar');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-lg shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-emerald-500/15 border border-emerald-500/30">
              <CheckCircle2 className="text-emerald-400" size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100">
                Registrar llegada — {trip.number}
              </h2>
              <p className="text-xs text-slate-400">
                Cierra el viaje y actualiza combustible y observaciones finales
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Resumen breve del viaje */}
          <div className="rounded-xl bg-slate-800/60 border border-slate-700/60 p-3.5 text-xs space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-slate-100 text-sm">{trip.driver.name}</span>
              <span className="font-mono px-2 py-0.5 rounded bg-slate-950 border border-slate-600/80 text-amber-300 font-semibold">
                {trip.truck.plate}
              </span>
            </div>
            <div className="text-slate-300">
              {trip.destination} · <span className="text-slate-400">{REASON_LABEL[trip.reason]}</span>
            </div>
            <div className="text-slate-400">
              Salida: <span className="text-slate-200">{formatDateTime(trip.departureAt)}</span>
            </div>
          </div>

          {error ? (
            <div className="px-3.5 py-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
              {error}
            </div>
          ) : null}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Fecha y hora de llegada *
            </label>
            <input
              type="datetime-local"
              required
              value={arrivalAt}
              onChange={(e) => setArrivalAt(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex items-end gap-3">
            <label className="flex items-center gap-2.5 cursor-pointer select-none px-3 py-2.5 rounded-lg bg-slate-800 border border-slate-700 text-sm text-slate-200 flex-1">
              <input
                type="checkbox"
                checked={fueledAtArrival}
                onChange={(e) => {
                  setFueledAtArrival(e.target.checked);
                  if (!e.target.checked) setArrivalFuelLiters('');
                }}
                className="rounded border-slate-600 text-emerald-500 focus:ring-emerald-500"
              />
              <Fuel size={15} className="text-emerald-400" />
              <span>¿Surtió combustible al llegar?</span>
            </label>

            {fueledAtArrival ? (
              <div className="w-32">
                <label className="block text-[11px] font-medium text-slate-400 mb-1">
                  Litros llegada *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  placeholder="0.00"
                  value={arrivalFuelLiters}
                  onChange={(e) => setArrivalFuelLiters(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-lg bg-slate-800 border border-emerald-500/50 text-slate-100 text-sm focus:outline-none focus:border-emerald-400"
                />
              </div>
            ) : null}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Observaciones adicionales
            </label>
            <textarea
              rows={3}
              maxLength={1000}
              placeholder="Observaciones al llegar, novedades del viaje..."
              value={arrivalNotes}
              onChange={(e) => setArrivalNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-sm placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-sm font-medium"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm transition-colors disabled:opacity-50"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
              Confirmar llegada
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
