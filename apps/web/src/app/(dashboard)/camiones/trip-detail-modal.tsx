'use client';

import { X, Truck, Fuel, Clock, MapPin, User } from 'lucide-react';
import {
  CARGO_LABEL,
  REASON_LABEL,
  STATUS_LABEL,
  TruckTripItem,
  formatDateTime,
  formatDuration,
  formatLiters,
  formatReportDate,
} from './fleet-constants';

interface TripDetailModalProps {
  trip: TruckTripItem | null;
  onClose: () => void;
}

export default function TripDetailModal({ trip, onClose }: TripDetailModalProps) {
  if (!trip) return null;

  const totalLiters = (trip.departureFuelLiters ?? 0) + (trip.arrivalFuelLiters ?? 0);
  const duration = formatDuration(trip.departureAt, trip.arrivalAt);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="bg-slate-900 border border-slate-700/80 rounded-2xl w-full max-w-xl max-h-[90vh] flex flex-col shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <span className="font-mono text-base font-bold text-slate-100">{trip.number}</span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                trip.status === 'COMPLETED'
                  ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                  : trip.status === 'IN_ROUTE'
                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                    : 'bg-slate-700/40 text-slate-400 border-slate-600/50'
              }`}
            >
              {STATUS_LABEL[trip.status]}
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800"
          >
            <X size={18} />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-slate-800/50 border border-slate-700/60 p-3">
              <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-1">
                <User size={13} /> Chofer
              </div>
              <div className="font-semibold text-slate-100">{trip.driver.name}</div>
              {trip.driver.document ? (
                <div className="text-xs text-slate-400">CI: {trip.driver.document}</div>
              ) : null}
            </div>
            <div className="rounded-xl bg-slate-800/50 border border-slate-700/60 p-3">
              <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-1">
                <Truck size={13} /> Camión
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-950 border border-slate-600 text-amber-300 font-semibold">
                  {trip.truck.plate}
                </span>
                <span className="font-semibold text-slate-100 truncate">{trip.truck.name}</span>
              </div>
              {trip.truck.brand || trip.truck.model ? (
                <div className="text-xs text-slate-400 mt-0.5">
                  {[trip.truck.brand, trip.truck.model].filter(Boolean).join(' ')}
                </div>
              ) : null}
            </div>
          </div>

          <div className="rounded-xl bg-slate-800/40 border border-slate-700/60 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span className="flex items-center gap-1.5">
                <MapPin size={13} className="text-sky-400" /> Destino y motivo
              </span>
              <span>Fecha reporte: <strong className="text-slate-200">{formatReportDate(trip.reportDate)}</strong></span>
            </div>
            <div className="text-slate-100 font-medium text-base">{trip.destination}</div>
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="px-2.5 py-0.5 rounded-md bg-sky-500/15 text-sky-300 border border-sky-500/30">
                Motivo: {REASON_LABEL[trip.reason]}
              </span>
              <span className="px-2.5 py-0.5 rounded-md bg-slate-700/60 text-slate-200 border border-slate-600">
                Carga: {CARGO_LABEL[trip.cargoType]}
              </span>
            </div>
            {trip.description ? (
              <div className="pt-2 border-t border-slate-700/50 text-slate-300 whitespace-pre-wrap">
                <span className="block text-[11px] uppercase tracking-wider text-slate-400 mb-0.5">
                  Descripción y observaciones
                </span>
                {trip.description}
              </div>
            ) : null}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl bg-slate-800/40 border border-slate-700/60 p-3.5 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300 uppercase tracking-wider">
                <Clock size={13} /> Salida
              </div>
              <div className="text-slate-100 font-medium">{formatDateTime(trip.departureAt)}</div>
              <div className="flex items-center gap-1.5 text-xs text-slate-300">
                <Fuel size={13} className="text-amber-400" />
                {trip.fueledAtDeparture
                  ? `Surtió ${formatLiters(trip.departureFuelLiters)} L`
                  : 'No surtió combustible'}
              </div>
            </div>

            <div className="rounded-xl bg-slate-800/40 border border-slate-700/60 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-emerald-300 uppercase tracking-wider">
                <span className="flex items-center gap-1.5">
                  <Clock size={13} /> Llegada
                </span>
                {duration ? <span className="text-slate-400 normal-case">Duración: {duration}</span> : null}
              </div>
              <div className="text-slate-100 font-medium">
                {trip.arrivalAt ? formatDateTime(trip.arrivalAt) : 'Pendiente (En ruta)'}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-slate-300">
                <Fuel size={13} className="text-emerald-400" />
                {trip.fueledAtArrival
                  ? `Surtió ${formatLiters(trip.arrivalFuelLiters)} L`
                  : trip.arrivalAt
                    ? 'No surtió al llegar'
                    : '—'}
              </div>
            </div>
          </div>

          {trip.arrivalNotes ? (
            <div className="rounded-xl bg-slate-800/40 border border-slate-700/60 p-3.5">
              <div className="text-[11px] uppercase tracking-wider text-slate-400 mb-1">
                Observaciones adicionales
              </div>
              <div className="text-slate-200 whitespace-pre-wrap">{trip.arrivalNotes}</div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800 text-xs text-slate-400">
            <div>
              Combustible total:{' '}
              <strong className="text-slate-200">{formatLiters(totalLiters)} L</strong>
            </div>
            <div className="text-right">
              {trip.createdBy ? <span>Salida: {trip.createdBy.name}</span> : null}
              {trip.closedBy ? <span className="ml-3">Llegada: {trip.closedBy.name}</span> : null}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
