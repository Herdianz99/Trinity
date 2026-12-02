'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  Truck,
  User,
  MapPin,
  Clock,
  Fuel,
  Printer,
  CheckCircle2,
  Pencil,
  Ban,
  Loader2,
  FileText,
  Save,
  Phone,
  CreditCard,
  ShieldCheck,
  AlertCircle,
  ClipboardPenLine,
} from 'lucide-react';
import {
  CARGO_LABEL,
  CARGO_TYPES,
  DriverItem,
  FUEL_LABEL,
  REASON_LABEL,
  STATUS_LABEL,
  TRIP_REASONS,
  TruckCargoType,
  TruckItem,
  TruckTripItem,
  TruckTripReason,
  formatDateTime,
  formatDuration,
  formatLiters,
  formatReportDate,
} from '../fleet-constants';
import TripFormModal from '../trip-form-modal';
import TripArrivalModal from '../trip-arrival-modal';

const REASON_BADGE_MAP = Object.fromEntries(
  TRIP_REASONS.map((r) => [r.value, r.badgeClass]),
) as Record<TruckTripReason, string>;

const CARGO_BADGE_MAP = Object.fromEntries(
  CARGO_TYPES.map((c) => [c.value, c.badgeClass]),
) as Record<TruckCargoType, string>;

export default function FleetTripDetailPage() {
  const params = useParams();
  const id = typeof params?.id === 'string' ? params.id : '';

  const [trip, setTrip] = useState<TruckTripItem | null>(null);
  const [drivers, setDrivers] = useState<DriverItem[]>([]);
  const [trucks, setTrucks] = useState<TruckItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  // Observaciones del chofer (carga rápida desde hoja impresa)
  const [driverNotes, setDriverNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  // Modales
  const [editOpen, setEditOpen] = useState(false);
  const [arriveOpen, setArriveOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    document.title = trip
      ? `${trip.number} - ${trip.driver.name} | Trinity ERP`
      : 'Detalle de viaje | Trinity ERP';
  }, [trip]);

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 4500);
    return () => clearTimeout(t);
  }, [message]);

  const loadData = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    setNotFound(false);
    try {
      const [resTrip, resD, resT] = await Promise.all([
        fetch(`/api/proxy/fleet/trips/${encodeURIComponent(id)}`),
        fetch('/api/proxy/fleet/drivers'),
        fetch('/api/proxy/fleet/trucks'),
      ]);

      if (resTrip.status === 404) {
        setNotFound(true);
        setTrip(null);
        return;
      }
      if (!resTrip.ok) {
        throw new Error('Error al cargar el detalle del viaje');
      }

      const tripData: TruckTripItem = await resTrip.json();
      setTrip(tripData);
      setDriverNotes(tripData.arrivalNotes || '');

      if (resD.ok) {
        const d = await resD.json();
        setDrivers(Array.isArray(d) ? d : []);
      }
      if (resT.ok) {
        const t = await resT.json();
        setTrucks(Array.isArray(t) ? t : []);
      }
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Error al cargar el viaje' });
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  function handlePrintPdf() {
    if (!trip) return;
    window.open(`/api/proxy/fleet/trips/${encodeURIComponent(trip.id)}/pdf`, '_blank');
  }

  async function handleSaveDriverNotes() {
    if (!trip || trip.status === 'CANCELLED') return;
    setSavingNotes(true);
    try {
      const res = await fetch(`/api/proxy/fleet/trips/${encodeURIComponent(trip.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ arrivalNotes: driverNotes.trim() || null }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        const msg = Array.isArray(err.message) ? err.message.join(', ') : err.message;
        throw new Error(msg || 'No se pudieron guardar las observaciones');
      }
      const updated: TruckTripItem = await res.json();
      setTrip(updated);
      setDriverNotes(updated.arrivalNotes || '');
      setMessage({ type: 'success', text: 'Observaciones del chofer guardadas en el viaje' });
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Error al guardar observaciones' });
    } finally {
      setSavingNotes(false);
    }
  }

  async function handleCancelTrip() {
    if (!trip || trip.status === 'CANCELLED') return;
    const ok = window.confirm(
      `¿Anular el viaje ${trip.number} (${trip.driver.name} — ${trip.destination})?\nLos viajes anulados no suman en combustible ni en el conteo por motivo.`,
    );
    if (!ok) return;

    setCancelling(true);
    try {
      const res = await fetch(`/api/proxy/fleet/trips/${encodeURIComponent(trip.id)}/cancel`, {
        method: 'PATCH',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'No se pudo anular el viaje');
      }
      const updated: TruckTripItem = await res.json();
      setTrip(updated);
      setMessage({ type: 'success', text: `Viaje ${updated.number} anulado` });
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Error al anular' });
    } finally {
      setCancelling(false);
    }
  }

  if (loading) {
    return (
      <div className="p-6 flex items-center justify-center min-h-[50vh] text-slate-400 gap-2.5">
        <Loader2 className="animate-spin text-amber-400" size={20} />
        <span>Cargando detalle del viaje...</span>
      </div>
    );
  }

  if (notFound || !trip) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-8 text-center space-y-4">
          <AlertCircle className="mx-auto text-slate-500" size={36} />
          <div>
            <h1 className="text-lg font-bold text-slate-100">Viaje no encontrado</h1>
            <p className="text-sm text-slate-400 mt-1">
              El viaje solicitado no existe o fue eliminado.
            </p>
          </div>
          <Link
            href="/camiones"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-semibold transition-colors"
          >
            <ArrowLeft size={16} />
            Volver a Control de camiones
          </Link>
        </div>
      </div>
    );
  }

  const depLiters = trip.departureFuelLiters ?? 0;
  const arrLiters = trip.arrivalFuelLiters ?? 0;
  const totalLiters = Math.round((depLiters + arrLiters) * 100) / 100;
  const duration = formatDuration(trip.departureAt, trip.arrivalAt);
  const cancelled = trip.status === 'CANCELLED';
  const notesChanged = driverNotes.trim() !== (trip.arrivalNotes || '').trim();

  return (
    <div className="p-4 md:p-6 space-y-5 max-w-6xl mx-auto">
      {/* Navegación y acciones superiores */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2">
          <Link
            href="/camiones"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-amber-300 transition-colors"
          >
            <ArrowLeft size={14} />
            Volver a Control de camiones
          </Link>

          <div className="flex flex-wrap items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30">
              <Truck className="text-amber-400" size={22} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-bold font-mono text-slate-100 tracking-tight">
                  {trip.number}
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                    trip.status === 'COMPLETED'
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      : trip.status === 'IN_ROUTE'
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                        : 'bg-slate-700/40 text-slate-400 border-slate-600/50'
                  }`}
                >
                  {trip.status === 'IN_ROUTE' ? (
                    <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
                  ) : null}
                  {STATUS_LABEL[trip.status]}
                </span>
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-slate-300">
                  Fecha reporte: <strong className="text-slate-100">{formatReportDate(trip.reportDate)}</strong>
                </span>
              </div>
              <p className="text-sm text-slate-400 mt-0.5">
                {trip.driver.name} ·{' '}
                <span className="font-mono text-amber-300 font-medium">{trip.truck.plate}</span> ({trip.truck.name})
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 text-sm font-semibold transition-colors"
            title="Abrir hoja de ruta imprimible en PDF con espacio para observaciones a mano del chofer"
          >
            <Printer size={16} />
            Imprimir PDF
          </button>

          {trip.status === 'IN_ROUTE' ? (
            <button
              type="button"
              onClick={() => setArriveOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors shadow-lg shadow-emerald-600/15"
            >
              <CheckCircle2 size={16} />
              Registrar llegada
            </button>
          ) : null}

          {!cancelled ? (
            <>
              <button
                type="button"
                onClick={() => setEditOpen(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-sm font-medium transition-colors"
              >
                <Pencil size={15} />
                Editar
              </button>
              <button
                type="button"
                onClick={handleCancelTrip}
                disabled={cancelling}
                className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 text-red-300 text-sm font-medium transition-colors disabled:opacity-50"
              >
                {cancelling ? <Loader2 size={15} className="animate-spin" /> : <Ban size={15} />}
                Anular
              </button>
            </>
          ) : null}
        </div>
      </div>

      {message ? (
        <div
          className={`px-4 py-3 rounded-xl border text-sm font-medium ${
            message.type === 'error'
              ? 'bg-red-500/10 border-red-500/30 text-red-300'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
          }`}
        >
          {message.text}
        </div>
      ) : null}

      {/* Layout principal 12 columnas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Columna izquierda (8 cols): Ruta, Salida/Llegada y Observaciones del chofer */}
        <div className="lg:col-span-8 space-y-5">
          {/* Ruta, motivo y carga */}
          <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-5 space-y-4">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              <MapPin size={14} className="text-sky-400" />
              Ruta, motivo y tipo de carga
            </div>

            <div>
              <div className="text-xs text-slate-400 mb-1">Destino</div>
              <div className="text-xl font-bold text-slate-100 leading-snug">{trip.destination}</div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <span
                className={`inline-flex items-center px-3 py-1 rounded-lg text-xs font-semibold border ${REASON_BADGE_MAP[trip.reason]}`}
              >
                Motivo: {REASON_LABEL[trip.reason]}
              </span>
              <span
                className={`inline-flex items-center px-3 py-1 rounded-lg text-xs font-semibold border ${CARGO_BADGE_MAP[trip.cargoType]}`}
              >
                Carga: {CARGO_LABEL[trip.cargoType]}
              </span>
            </div>

            <div className="pt-3 border-t border-slate-800">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                <FileText size={13} />
                Descripción y observaciones iniciales
              </div>
              {trip.description ? (
                <p className="text-sm text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {trip.description}
                </p>
              ) : (
                <p className="text-sm text-slate-500 italic">Sin descripción inicial registrada.</p>
              )}
            </div>
          </div>

          {/* Control de Salida y Llegada */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-slate-900/70 border border-amber-500/25 p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-300">
                  <Clock size={14} />
                  Salida
                </span>
                <span className="text-[11px] text-slate-400">Etapa 1</span>
              </div>
              <div className="text-lg font-bold text-slate-100 tabular-nums">
                {formatDateTime(trip.departureAt)}
              </div>
              <div className="rounded-xl bg-slate-950/60 border border-slate-800 px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-slate-400">
                  <Fuel size={14} className="text-amber-400" />
                  Combustible salida
                </span>
                <span className="font-semibold text-slate-100 tabular-nums">
                  {trip.fueledAtDeparture ? `${formatLiters(depLiters)} L` : 'No surtió'}
                </span>
              </div>
            </div>

            <div
              className={`rounded-2xl bg-slate-900/70 border p-5 space-y-3 ${
                trip.arrivalAt ? 'border-emerald-500/25' : 'border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between">
                <span
                  className={`flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider ${
                    trip.arrivalAt ? 'text-emerald-300' : 'text-slate-400'
                  }`}
                >
                  <Clock size={14} />
                  Llegada
                </span>
                {duration ? (
                  <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 font-medium tabular-nums">
                    Duración: {duration}
                  </span>
                ) : (
                  <span className="text-[11px] text-amber-300">Pendiente</span>
                )}
              </div>
              <div
                className={`text-lg font-bold tabular-nums ${
                  trip.arrivalAt ? 'text-slate-100' : 'text-slate-500'
                }`}
              >
                {trip.arrivalAt ? formatDateTime(trip.arrivalAt) : 'En ruta'}
              </div>
              <div className="rounded-xl bg-slate-950/60 border border-slate-800 px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="flex items-center gap-1.5 text-slate-400">
                  <Fuel size={14} className="text-emerald-400" />
                  Combustible llegada
                </span>
                <span className="font-semibold text-slate-100 tabular-nums">
                  {trip.fueledAtArrival
                    ? `${formatLiters(arrLiters)} L`
                    : trip.arrivalAt
                      ? 'No surtió'
                      : '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Observaciones del chofer (carga desde hoja impresa) */}
          <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-5 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
                  <ClipboardPenLine size={15} />
                  Observaciones del chofer (hoja de ruta)
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Imprime la hoja de ruta para que el chofer anote sus observaciones a mano y luego transcríbelas aquí.
                </p>
              </div>
              <button
                type="button"
                onClick={handlePrintPdf}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sky-300 text-xs font-medium transition-colors"
              >
                <Printer size={13} />
                Abrir hoja PDF
              </button>
            </div>

            <textarea
              rows={5}
              maxLength={1000}
              disabled={cancelled || savingNotes}
              placeholder={
                cancelled
                  ? 'Viaje anulado'
                  : 'Escribe aquí las observaciones entregadas por el chofer en la hoja impresa (novedades en vía, tiempos de espera, peajes, entrega de material, incidencias)...'
              }
              value={driverNotes}
              onChange={(e) => setDriverNotes(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/70 border border-slate-700 text-slate-100 text-sm placeholder:text-slate-500 focus:outline-none focus:border-amber-500 disabled:opacity-60 resize-y"
            />

            {!cancelled ? (
              <div className="flex items-center justify-between gap-3">
                <span className="text-[11px] text-slate-500">
                  {driverNotes.length}/1000 caracteres
                  {notesChanged ? ' · Cambios sin guardar' : ''}
                </span>
                <button
                  type="button"
                  onClick={handleSaveDriverNotes}
                  disabled={savingNotes || !notesChanged}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-semibold transition-colors disabled:opacity-40 disabled:hover:bg-amber-500"
                >
                  {savingNotes ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Save size={14} />
                  )}
                  Guardar observaciones
                </button>
              </div>
            ) : null}
          </div>
        </div>

        {/* Columna derecha (4 cols): Chofer, Camión, Combustible y Auditoría */}
        <div className="lg:col-span-4 space-y-4">
          {/* Chofer */}
          <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <User size={14} className="text-amber-400" />
                Chofer
              </span>
              {!trip.driver.isActive ? (
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">
                  Inactivo
                </span>
              ) : null}
            </div>
            <div className="text-base font-bold text-slate-100">{trip.driver.name}</div>
            <div className="space-y-1.5 text-xs text-slate-300">
              <div className="flex items-center gap-2">
                <CreditCard size={13} className="text-slate-500 shrink-0" />
                <span>{trip.driver.document ? `CI: ${trip.driver.document}` : 'Sin cédula registrada'}</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone size={13} className="text-slate-500 shrink-0" />
                {trip.driver.phone ? (
                  <a
                    href={`tel:${trip.driver.phone}`}
                    className="text-sky-300 hover:underline"
                  >
                    {trip.driver.phone}
                  </a>
                ) : (
                  <span className="text-slate-500">Sin teléfono registrado</span>
                )}
              </div>
            </div>
          </div>

          {/* Camión */}
          <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
                <Truck size={14} className="text-amber-400" />
                Camión
              </span>
              {!trip.truck.isActive ? (
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">
                  Inactivo
                </span>
              ) : null}
            </div>
            <div className="flex items-center gap-2.5">
              <span className="font-mono text-sm px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-700 text-amber-300 font-bold tracking-wider">
                {trip.truck.plate}
              </span>
              <span className="font-semibold text-slate-100 text-sm truncate">
                {trip.truck.name}
              </span>
            </div>
            <div className="space-y-1 text-xs text-slate-300">
              <div>
                <span className="text-slate-500">Marca / Modelo:</span>{' '}
                {[trip.truck.brand, trip.truck.model].filter(Boolean).join(' ') || '—'}
              </div>
              <div>
                <span className="text-slate-500">Combustible:</span>{' '}
                {trip.truck.fuelType ? FUEL_LABEL[trip.truck.fuelType] : '—'}
              </div>
            </div>
          </div>

          {/* Resumen de combustible */}
          <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-4 space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400">
              <Fuel size={14} className="text-emerald-400" />
              Resumen de combustible
            </div>
            <div className="flex items-baseline justify-between">
              <span className="text-xs text-slate-400">Total surtido en el viaje</span>
              <span className="text-2xl font-bold text-slate-100 tabular-nums">
                {formatLiters(totalLiters)}{' '}
                <span className="text-sm font-medium text-slate-400">L</span>
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800 text-xs">
              <div className="rounded-lg bg-slate-950/60 px-2.5 py-2">
                <div className="text-slate-500">Salida</div>
                <div className="font-semibold text-slate-200 tabular-nums">
                  {trip.fueledAtDeparture ? `${formatLiters(depLiters)} L` : '0 L'}
                </div>
              </div>
              <div className="rounded-lg bg-slate-950/60 px-2.5 py-2">
                <div className="text-slate-500">Llegada</div>
                <div className="font-semibold text-slate-200 tabular-nums">
                  {trip.fueledAtArrival ? `${formatLiters(arrLiters)} L` : '0 L'}
                </div>
              </div>
            </div>
          </div>

          {/* Auditoría */}
          <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-4 space-y-2 text-xs">
            <div className="flex items-center gap-1.5 font-semibold uppercase tracking-wider text-slate-400 mb-1">
              <ShieldCheck size={14} className="text-slate-400" />
              Registro y auditoría
            </div>
            <div className="flex justify-between gap-2 text-slate-300">
              <span className="text-slate-500">Registró salida:</span>
              <span className="font-medium text-right">{trip.createdBy?.name || '—'}</span>
            </div>
            <div className="flex justify-between gap-2 text-slate-300">
              <span className="text-slate-500">Cerró llegada:</span>
              <span className="font-medium text-right">{trip.closedBy?.name || '—'}</span>
            </div>
            <div className="flex justify-between gap-2 text-slate-400 pt-1.5 border-t border-slate-800">
              <span>Creado:</span>
              <span className="tabular-nums">{formatDateTime(trip.createdAt)}</span>
            </div>
            <div className="flex justify-between gap-2 text-slate-400">
              <span>Actualizado:</span>
              <span className="tabular-nums">{formatDateTime(trip.updatedAt)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Modales reutilizados para editar y cerrar llegada */}
      <TripFormModal
        open={editOpen}
        editing={trip}
        drivers={drivers}
        trucks={trucks}
        onClose={() => setEditOpen(false)}
        onSaved={(msg) => {
          setMessage({ type: 'success', text: msg });
          loadData();
        }}
      />

      <TripArrivalModal
        trip={arriveOpen ? trip : null}
        onClose={() => setArriveOpen(false)}
        onSaved={(msg) => {
          setMessage({ type: 'success', text: msg });
          loadData();
        }}
      />
    </div>
  );
}
