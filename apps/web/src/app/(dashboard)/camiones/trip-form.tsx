'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Loader2,
  Fuel,
  Truck,
  CalendarClock,
  MapPin,
  Save,
  ClipboardPenLine,
} from 'lucide-react';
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

interface TripFormProps {
  mode: 'create' | 'edit';
  initialTrip?: TruckTripItem | null;
  drivers: DriverItem[];
  trucks: TruckItem[];
}

export default function TripForm({ mode, initialTrip, drivers, trucks }: TripFormProps) {
  const router = useRouter();
  const editing = mode === 'edit' ? initialTrip ?? null : null;

  const [reportDate, setReportDate] = useState(() =>
    editing ? extractReportDateYmd(editing.reportDate) || localYmd() : localYmd(),
  );
  const [driverId, setDriverId] = useState(() => editing?.driverId || '');
  const [truckId, setTruckId] = useState(() => editing?.truckId || '');
  const [destination, setDestination] = useState(() => editing?.destination || '');
  const [reason, setReason] = useState<TruckTripReason>(() => editing?.reason || 'VENTA_MAYOR');
  const [cargoType, setCargoType] = useState<TruckCargoType>(() => editing?.cargoType || 'CEMENTO');
  const [description, setDescription] = useState(() => editing?.description || '');

  const [departureAt, setDepartureAt] = useState(() =>
    editing ? toLocalDateTimeInput(editing.departureAt) : toLocalDateTimeInput(),
  );
  const [fueledAtDeparture, setFueledAtDeparture] = useState(
    () => editing?.fueledAtDeparture ?? false,
  );
  const [departureFuelLiters, setDepartureFuelLiters] = useState(() =>
    editing?.departureFuelLiters !== null && editing?.departureFuelLiters !== undefined
      ? String(editing.departureFuelLiters)
      : '',
  );

  const [includeArrival, setIncludeArrival] = useState(() => Boolean(editing?.arrivalAt));
  const [arrivalAt, setArrivalAt] = useState(() =>
    editing?.arrivalAt ? toLocalDateTimeInput(editing.arrivalAt) : toLocalDateTimeInput(),
  );
  const [fueledAtArrival, setFueledAtArrival] = useState(() => editing?.fueledAtArrival ?? false);
  const [arrivalFuelLiters, setArrivalFuelLiters] = useState(() =>
    editing?.arrivalFuelLiters !== null && editing?.arrivalFuelLiters !== undefined
      ? String(editing.arrivalFuelLiters)
      : '',
  );
  const [arrivalNotes, setArrivalNotes] = useState(() => editing?.arrivalNotes || '');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Sincronizar cuando initialTrip cambia en modo edición
  useEffect(() => {
    if (!editing) return;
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
  }, [editing]);

  // Mostrar solo activos, preservando el asignado al editar si luego se desactivó.
  const driverOptions = drivers.filter((d) => d.isActive || d.id === editing?.driverId);
  const truckOptions = trucks.filter((t) => t.isActive || t.id === editing?.truckId);

  const backHref = editing ? `/camiones/${editing.id}` : '/camiones';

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
      arrivalNotes: arrivalNotes.trim() || null,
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
      const saved: TruckTripItem = await res.json();
      router.push(`/camiones/${saved.id}`);
      router.refresh();
    } catch (err: any) {
      setError(err.message || 'Error al guardar el viaje');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="p-4 md:p-6 max-w-5xl mx-auto space-y-5">
      {/* Encabezado */}
      <div className="space-y-2">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-amber-300 transition-colors"
        >
          <ArrowLeft size={14} />
          {editing ? `Volver al detalle de ${editing.number}` : 'Volver a Control de camiones'}
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30">
              <Truck className="text-amber-400" size={22} />
            </div>
            <div>
              <h1 className="text-xl md:text-2xl font-bold text-slate-100 tracking-tight">
                {editing ? `Editar viaje ${editing.number}` : 'Registrar nuevo viaje'}
              </h1>
              <p className="text-sm text-slate-400">
                {editing
                  ? 'Actualiza los datos de salida, llegada, combustible u observaciones del viaje'
                  : 'Registra la salida ahora y luego imprime la hoja de ruta o cierra la llegada al regresar'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {error ? (
        <div className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-300 text-sm font-medium">
          {error}
        </div>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Bloque 1: Datos generales del viaje */}
        <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-5 space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
            <MapPin size={14} className="text-sky-400" />
            Datos del reporte y viaje
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Fecha del reporte *
              </label>
              <input
                type="date"
                required
                value={reportDate}
                onChange={(e) => setReportDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-amber-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Chofer *
              </label>
              <select
                required
                value={driverId}
                onChange={(e) => setDriverId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-amber-500"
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
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Camión *
              </label>
              <select
                required
                value={truckId}
                onChange={(e) => setTruckId(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-amber-500"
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

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Motivo de viaje *
              </label>
              <select
                required
                value={reason}
                onChange={(e) => setReason(e.target.value as TruckTripReason)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-amber-500"
              >
                {TRIP_REASONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Tipo de carga *
              </label>
              <select
                required
                value={cargoType}
                onChange={(e) => setCargoType(e.target.value as TruckCargoType)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-amber-500"
              >
                {CARGO_TYPES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Destino *
              </label>
              <input
                type="text"
                required
                maxLength={200}
                placeholder="Ej. Acarigua, Barquisimeto, Obra..."
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-slate-100 text-sm placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Descripción y observaciones iniciales
            </label>
            <textarea
              rows={3}
              maxLength={1000}
              placeholder="Detalle de la carga, cliente, nota de despacho u observaciones iniciales..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-slate-100 text-sm placeholder:text-slate-500 focus:outline-none focus:border-amber-500 resize-y"
            />
          </div>
        </div>

        {/* Bloques 2 y 3 lado a lado en escritorio: Salida y Llegada */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Bloque 2: Salida */}
          <div className="rounded-2xl bg-slate-900/70 border border-amber-500/25 p-5 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
              <CalendarClock size={14} />
              Salida del viaje
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1.5">
                Fecha y hora de salida *
              </label>
              <input
                type="datetime-local"
                required
                value={departureAt}
                onChange={(e) => setDepartureAt(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end gap-3">
              <label className="flex items-center gap-2.5 cursor-pointer select-none px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-sm text-slate-200 flex-1">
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
                <span>¿Surtió combustible al salir?</span>
              </label>

              {fueledAtDeparture ? (
                <div className="sm:w-36">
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
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-950/70 border border-amber-500/50 text-slate-100 text-sm focus:outline-none focus:border-amber-400"
                  />
                </div>
              ) : null}
            </div>
          </div>

          {/* Bloque 3: Llegada */}
          <div
            className={`rounded-2xl bg-slate-900/70 border p-5 space-y-4 ${
              includeArrival ? 'border-emerald-500/25' : 'border-slate-800'
            }`}
          >
            <label className="flex items-center justify-between cursor-pointer select-none gap-2">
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
                {includeArrival ? 'Viaje completado' : 'Registrar llegada ahora'}
              </span>
            </label>

            {includeArrival ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Fecha y hora de llegada *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={arrivalAt}
                    onChange={(e) => setArrivalAt(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                  <label className="flex items-center gap-2.5 cursor-pointer select-none px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-sm text-slate-200 flex-1">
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
                    <div className="sm:w-36">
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
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-950/70 border border-emerald-500/50 text-slate-100 text-sm focus:outline-none focus:border-emerald-400"
                      />
                    </div>
                  ) : null}
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-400 leading-relaxed pt-1">
                El viaje se guardará en estado{' '}
                <span className="text-amber-300 font-medium">En ruta</span>. Podrás imprimir la hoja
                de ruta en PDF para el chofer y cerrar la llegada cuando regrese el camión.
              </p>
            )}
          </div>
        </div>

        {/* Bloque 4: Observaciones del chofer (hoja impresa) */}
        <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-5 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
            <ClipboardPenLine size={14} className="text-amber-400" />
            Observaciones del chofer / retorno (opcional)
          </div>
          <textarea
            rows={3}
            maxLength={1000}
            placeholder="Novedades del retorno, anotaciones de la hoja impresa del chofer, tiempos de espera, peajes o incidencias..."
            value={arrivalNotes}
            onChange={(e) => setArrivalNotes(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-slate-100 text-sm placeholder:text-slate-500 focus:outline-none focus:border-amber-500 resize-y"
          />
        </div>

        {/* Acciones finales */}
        <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
          <Link
            href={backHref}
            className="px-4 py-2.5 rounded-xl border border-slate-700 text-slate-300 hover:bg-slate-800 text-sm font-medium transition-colors"
          >
            Cancelar
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm transition-colors shadow-lg shadow-amber-500/10 disabled:opacity-50"
          >
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
            {editing
              ? 'Guardar cambios'
              : includeArrival
                ? 'Guardar viaje completo'
                : 'Registrar salida'}
          </button>
        </div>
      </form>
    </div>
  );
}
