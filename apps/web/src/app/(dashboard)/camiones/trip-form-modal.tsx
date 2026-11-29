'use client';

import { useState, useEffect } from 'react';
import { X, Loader2, Fuel, Truck, CalendarClock, MapPin } from 'lucide-react';
import {
  CARGO_TYPES,
  TRIP_REASONS,
  DriverItem,
  TruckItem,
  TruckTripItem,
  TruckTripReason,
  TruckCargoType,
  extractReportDateYmd,
  localDateTimeInputToIso,
  localYmd,
  toLocalDateTimeInput,
} from './fleet-constants';

interface TripFormModalProps {
  open: boolean;
  editing: TruckTripItem | null;
  drivers: DriverItem[];
  trucks: TruckItem[];
  onClose: () => void;
  onSaved: (msg: string) => void;
}

export default function TripFormModal({
  open,
  editing,
  drivers,
  trucks,
  onClose,
  onSaved,
}: TripFormModalProps) {
  const [reportDate, setReportDate] = useState(localYmd());
  const [driverId, setDriverId] = useState('');
  const [truckId, setTruckId] = useState('');
  const [destination, setDestination] = useState('');
  const [reason, setReason] = useState<TruckTripReason>('VENTA_MAYOR');
  const [cargoType, setCargoType] = useState<TruckCargoType>('CEMENTO');
  const [description, setDescription] = useState('');

  const [departureAt, setDepartureAt] = useState('');
  const [fueledAtDeparture, setFueledAtDeparture] = useState(false);
  const [departureFuelLiters, setDepartureFuelLiters] = useState('');

  const [includeArrival, setIncludeArrival] = useState(false);
  const [arrivalAt, setArrivalAt] = useState('');
  const [fueledAtArrival, setFueledAtArrival] = useState(false);
  const [arrivalFuelLiters, setArrivalFuelLiters] = useState('');
  const [arrivalNotes, setArrivalNotes] = useState('');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editing) {
      setReportDate(extractReportDateYmd(editing.reportDate) || localYmd());
      setDriverId(editing.driverId);
      setTruckId(editing.truckId);
      setDestination(editing.destination);
      setReason(editing.reason);
      setCargoType(editing.cargoType);
      setDescription(editing.description || '');
      setDepartureAt(toLocalDateTimeInput(editing.departureAt));
      setFueledAtDeparture(editing.fueledAtDeparture);
      setDepartureFuelLiters(
        editing.departureFuelLiters !== null && editing.departureFuelLiters !== undefined
          ? String(editing.departureFuelLiters)
          : '',
      );
      const hasArr = Boolean(editing.arrivalAt);
      setIncludeArrival(hasArr);
      setArrivalAt(hasArr ? toLocalDateTimeInput(editing.arrivalAt) : toLocalDateTimeInput());
      setFueledAtArrival(editing.fueledAtArrival);
      setArrivalFuelLiters(
        editing.arrivalFuelLiters !== null && editing.arrivalFuelLiters !== undefined
          ? String(editing.arrivalFuelLiters)
          : '',
      );
      setArrivalNotes(editing.arrivalNotes || '');
    } else {
      const nowInput = toLocalDateTimeInput();
      setReportDate(localYmd());
      setDriverId('');
      setTruckId('');
      setDestination('');
      setReason('VENTA_MAYOR');
      setCargoType('CEMENTO');
      setDescription('');
      setDepartureAt(nowInput);
      setFueledAtDeparture(false);
      setDepartureFuelLiters('');
      setIncludeArrival(false);
      setArrivalAt(nowInput);
      setFueledAtArrival(false);
      setArrivalFuelLiters('');
      setArrivalNotes('');
    }
  }, [open, editing]);

  if (!open) return null;

  // Mostrar solo activos, preservando el asignado al editar si luego se desactivó.
  const driverOptions = drivers.filter((d) => d.isActive || d.id === editing?.driverId);
  const truckOptions = trucks.filter((t) => t.isActive || t.id === editing?.truckId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (!driverId) return setError('Selecciona un chofer');
    if (!truckId) return setError('Selecciona un camión');
    if (destination.trim().length < 2) return setError('Indica el destino del viaje');
    if (!departureAt) return setError('Indica la fecha y hora de salida');

    const depLiters = fueledAtDeparture ? parseFloat(departureFuelLiters) : null;
    if (fueledAtDeparture && (!Number.isFinite(depLiters) || (depLiters ?? 0) <= 0)) {
      return setError('Indica los litros de combustible de salida mayores a 0');
    }

    let arrIso: string | null = null;
    let arrLiters: number | null = null;
    if (includeArrival) {
      if (!arrivalAt) return setError('Indica la fecha y hora de llegada');
      if (new Date(arrivalAt).getTime() < new Date(departureAt).getTime()) {
        return setError('La fecha/hora de llegada no puede ser anterior a la salida');
      }
      arrIso = localDateTimeInputToIso(arrivalAt);
      if (fueledAtArrival) {
        arrLiters = parseFloat(arrivalFuelLiters);
        if (!Number.isFinite(arrLiters) || arrLiters <= 0) {
          return setError('Indica los litros de combustible al llegar mayores a 0');
        }
      }
    }

    const payload = {
      reportDate,
      driverId,
      truckId,
      destination: destination.trim(),
      reason,
      cargoType,
      description: description.trim() || null,
      departureAt: localDateTimeInputToIso(departureAt),
      fueledAtDeparture,
      departureFuelLiters: fueledAtDeparture ? depLiters : null,
      arrivalAt: arrIso,
      fueledAtArrival: includeArrival ? fueledAtArrival : false,
      arrivalFuelLiters: includeArrival && fueledAtArrival ? arrLiters : null,
      arrivalNotes: includeArrival ? arrivalNotes.trim() || null : null,
    };

    setSaving(true);
    try {
      const url = editing ? `/api/proxy/fleet/trips/${editing.id}` : '/api/proxy/fleet/trips';
      const res = await fetch(url, {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        const msg = Array.isArray(err.message) ? err.message.join(', ') : err.message;
        throw new Error(msg || 'Error al guardar el viaje');
      }
      onSaved(editing ? `Viaje ${editing.number} actualizado` : 'Viaje registrado correctamente');
      onClose();
    } catch (err: any) {
      setError(err.message || 'Error al guardar');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-amber-500/15 border border-amber-500/30">
              <Truck className="text-amber-400" size={18} />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100">
                {editing ? `Editar viaje ${editing.number}` : 'Registrar nuevo viaje'}
              </h2>
              <p className="text-xs text-slate-400">
                {editing
                  ? 'Actualiza los datos de salida o llegada del viaje'
                  : 'Registra la salida ahora y cierra la llegada cuando regrese el camión'}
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

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-5">
          {error ? (
            <div className="px-3.5 py-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm">
              {error}
            </div>
          ) : null}

          {/* Bloque 1: Datos generales */}
          <div className="space-y-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              <MapPin size={14} className="text-sky-400" />
              Datos del reporte y viaje
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Fecha del reporte *
                </label>
                <input
                  type="date"
                  required
                  value={reportDate}
                  onChange={(e) => setReportDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Chofer *
                </label>
                <select
                  required
                  value={driverId}
                  onChange={(e) => setDriverId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-amber-500"
                >
                  <option value="">Seleccionar chofer...</option>
                  {driverOptions.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                      {!d.isActive ? ' (inactivo)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Camión *
                </label>
                <select
                  required
                  value={truckId}
                  onChange={(e) => setTruckId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-amber-500"
                >
                  <option value="">Seleccionar camión...</option>
                  {truckOptions.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.plate} — {t.name}
                      {!t.isActive ? ' (inactivo)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-1">
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Motivo de viaje *
                </label>
                <select
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value as TruckTripReason)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-amber-500"
                >
                  {TRIP_REASONS.map((r) => (
                    <option key={r.value} value={r.value}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-1">
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Tipo de carga *
                </label>
                <select
                  required
                  value={cargoType}
                  onChange={(e) => setCargoType(e.target.value as TruckCargoType)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-amber-500"
                >
                  {CARGO_TYPES.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-1">
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Destino *
                </label>
                <input
                  type="text"
                  required
                  maxLength={200}
                  placeholder="Ej. Acarigua, Barquisimeto, Obra..."
                  value={destination}
                  onChange={(e) => setDestination(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-sm placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Descripción y observaciones
              </label>
              <textarea
                rows={2}
                maxLength={1000}
                placeholder="Detalle de la carga, cliente, nota de despacho u observaciones iniciales..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-sm placeholder:text-slate-500 focus:outline-none focus:border-amber-500 resize-none"
              />
            </div>
          </div>

          {/* Bloque 2: Salida */}
          <div className="rounded-xl bg-slate-800/50 border border-slate-700/70 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
              <CalendarClock size={14} />
              Salida del viaje
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Fecha y hora de salida *
                </label>
                <input
                  type="datetime-local"
                  required
                  value={departureAt}
                  onChange={(e) => setDepartureAt(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex items-center gap-3">
                <label className="flex items-center gap-2.5 cursor-pointer select-none px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-slate-200 flex-1">
                  <input
                    type="checkbox"
                    checked={fueledAtDeparture}
                    onChange={(e) => {
                      setFueledAtDeparture(e.target.checked);
                      if (!e.target.checked) setDepartureFuelLiters('');
                    }}
                    className="rounded border-slate-600 text-amber-500 focus:ring-amber-500"
                  />
                  <Fuel size={15} className="text-amber-400" />
                  <span>¿Surtió combustible?</span>
                </label>

                {fueledAtDeparture ? (
                  <div className="w-32">
                    <label className="block text-[11px] font-medium text-slate-400 mb-1">
                      Litros salida *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      placeholder="0.00"
                      value={departureFuelLiters}
                      onChange={(e) => setDepartureFuelLiters(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-amber-500/50 text-slate-100 text-sm focus:outline-none focus:border-amber-400"
                    />
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          {/* Bloque 3: Llegada (opcional al crear, para permitir 2 pasos o carga completa) */}
          <div className="rounded-xl bg-slate-800/40 border border-slate-700/70 p-4 space-y-3">
            <label className="flex items-center justify-between cursor-pointer select-none">
              <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                <CalendarClock size={14} />
                Llegada del viaje
              </span>
              <span className="flex items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={includeArrival}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setIncludeArrival(checked);
                    if (checked && !arrivalAt) setArrivalAt(toLocalDateTimeInput());
                    if (!checked) {
                      setFueledAtArrival(false);
                      setArrivalFuelLiters('');
                    }
                  }}
                  className="rounded border-slate-600 text-emerald-500 focus:ring-emerald-500"
                />
                {includeArrival ? 'Viaje completado (con llegada)' : 'Registrar llegada ahora'}
              </span>
            </label>

            {includeArrival ? (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Fecha y hora de llegada *
                    </label>
                    <input
                      type="datetime-local"
                      required
                      value={arrivalAt}
                      onChange={(e) => setArrivalAt(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2.5 cursor-pointer select-none px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-sm text-slate-200 flex-1">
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
                      <span>¿Surtió al llegar?</span>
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
                          className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-emerald-500/50 text-slate-100 text-sm focus:outline-none focus:border-emerald-400"
                        />
                      </div>
                    ) : null}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Observaciones adicionales
                  </label>
                  <textarea
                    rows={2}
                    maxLength={1000}
                    placeholder="Novedades del retorno, incidencias en vía, comentarios de llegada..."
                    value={arrivalNotes}
                    onChange={(e) => setArrivalNotes(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100 text-sm placeholder:text-slate-500 focus:outline-none focus:border-emerald-500 resize-none"
                  />
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                El viaje se guardará en estado <span className="text-amber-300 font-medium">En ruta</span> y podrás cerrar la llegada con un clic cuando regrese el camión.
              </p>
            )}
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
              className="flex items-center gap-2 px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors disabled:opacity-50"
            >
              {saving ? <Loader2 size={16} className="animate-spin" /> : null}
              {editing ? 'Guardar cambios' : includeArrival ? 'Guardar viaje completo' : 'Registrar salida'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
