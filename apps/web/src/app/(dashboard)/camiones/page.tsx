'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Truck,
  Plus,
  FileSpreadsheet,
  Search,
  Fuel,
  CheckCircle2,
  Eye,
  Printer,
  Pencil,
  Ban,
  Loader2,
  Route,
  Clock,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import {
  CARGO_LABEL,
  CARGO_TYPES,
  DriverItem,
  FleetSummary,
  REASON_LABEL,
  STATUS_LABEL,
  TRIP_REASONS,
  TruckCargoType,
  TruckItem,
  TruckTripItem,
  TruckTripReason,
  TruckTripStatus,
  exportTripsExcel,
  formatDuration,
  formatLiters,
  formatReportDate,
  formatTimeShort,
  localMonthStartYmd,
  localWeekStartYmd,
  localYmd,
} from './fleet-constants';
import TripFormModal from './trip-form-modal';
import TripArrivalModal from './trip-arrival-modal';

const EMPTY_SUMMARY: FleetSummary = {
  inRouteNow: 0,
  inRouteCount: 0,
  completedCount: 0,
  totalTrips: 0,
  departureFuelLiters: 0,
  arrivalFuelLiters: 0,
  totalFuelLiters: 0,
  byReason: {
    VENTA_MAYOR: 0,
    BUSQUEDA_MATERIALES: 0,
    CASA_JALIL: 0,
    DESPACHO_SAN_RAFAEL: 0,
  },
};

const REASON_BADGE_MAP = Object.fromEntries(
  TRIP_REASONS.map((r) => [r.value, r.badgeClass]),
) as Record<TruckTripReason, string>;

const CARGO_BADGE_MAP = Object.fromEntries(
  CARGO_TYPES.map((c) => [c.value, c.badgeClass]),
) as Record<TruckCargoType, string>;

export default function FleetTripsPage() {
  const [trips, setTrips] = useState<TruckTripItem[]>([]);
  const [summary, setSummary] = useState<FleetSummary>(EMPTY_SUMMARY);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const [drivers, setDrivers] = useState<DriverItem[]>([]);
  const [trucks, setTrucks] = useState<TruckItem[]>([]);

  // Filtros
  const [dateFrom, setDateFrom] = useState(() => localMonthStartYmd());
  const [dateTo, setDateTo] = useState(() => localYmd());
  const [driverId, setDriverId] = useState('');
  const [truckId, setTruckId] = useState('');
  const [reason, setReason] = useState<TruckTripReason | ''>('');
  const [cargoType, setCargoType] = useState<TruckCargoType | ''>('');
  const [status, setStatus] = useState<TruckTripStatus | ''>('');
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');

  // Modales
  const [formOpen, setFormOpen] = useState(false);
  const [editingTrip, setEditingTrip] = useState<TruckTripItem | null>(null);
  const [arrivingTrip, setArrivingTrip] = useState<TruckTripItem | null>(null);

  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    document.title = 'Control de camiones | Trinity ERP';
  }, []);

  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => setMessage(null), 4500);
    return () => clearTimeout(t);
  }, [message]);

  // Debounce del buscador de texto
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  // Cargar maestros una vez en paralelo
  const loadMasters = useCallback(async () => {
    try {
      const [resD, resT] = await Promise.all([
        fetch('/api/proxy/fleet/drivers'),
        fetch('/api/proxy/fleet/trucks'),
      ]);
      if (resD.ok) {
        const d = await resD.json();
        setDrivers(Array.isArray(d) ? d : []);
      }
      if (resT.ok) {
        const t = await resT.json();
        setTrucks(Array.isArray(t) ? t : []);
      }
    } catch {
      // Silencioso; si falla el listado principal ya muestra alerta
    }
  }, []);

  useEffect(() => {
    loadMasters();
  }, [loadMasters]);

  const buildQueryString = useCallback(
    (extra?: { all?: boolean; pageOverride?: number }) => {
      const params = new URLSearchParams();
      if (dateFrom) params.set('dateFrom', dateFrom);
      if (dateTo) params.set('dateTo', dateTo);
      if (driverId) params.set('driverId', driverId);
      if (truckId) params.set('truckId', truckId);
      if (reason) params.set('reason', reason);
      if (cargoType) params.set('cargoType', cargoType);
      if (status) params.set('status', status);
      if (search) params.set('search', search);
      if (extra?.all) {
        params.set('all', '1');
      } else {
        params.set('page', String(extra?.pageOverride ?? page));
        params.set('limit', '50');
      }
      return params.toString();
    },
    [dateFrom, dateTo, driverId, truckId, reason, cargoType, status, search, page],
  );

  const fetchTrips = useCallback(async () => {
    setLoading(true);
    try {
      const qs = buildQueryString();
      const res = await fetch(`/api/proxy/fleet/trips?${qs}`);
      if (!res.ok) throw new Error('Error al cargar los viajes');
      const data = await res.json();
      setTrips(Array.isArray(data.items) ? data.items : []);
      setTotal(data.total ?? 0);
      setTotalPages(data.totalPages ?? 1);
      setSummary(data.summary ?? EMPTY_SUMMARY);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Error al cargar viajes' });
    } finally {
      setLoading(false);
    }
  }, [buildQueryString]);

  useEffect(() => {
    fetchTrips();
  }, [fetchTrips]);

  async function handleExportExcel() {
    setExporting(true);
    try {
      const qs = buildQueryString({ all: true });
      const res = await fetch(`/api/proxy/fleet/trips?${qs}`);
      if (!res.ok) throw new Error('No se pudieron obtener los viajes para exportar');
      const data = await res.json();
      const rows: TruckTripItem[] = Array.isArray(data.items) ? data.items : [];
      if (rows.length === 0) {
        setMessage({ type: 'error', text: 'No hay viajes con los filtros actuales para exportar' });
        return;
      }
      const tag =
        dateFrom && dateTo
          ? `${dateFrom}_a_${dateTo}`
          : dateFrom || dateTo || localYmd();
      await exportTripsExcel(rows, tag);
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || 'Error al generar Excel' });
    } finally {
      setExporting(false);
    }
  }

  async function handleCancelTrip(trip: TruckTripItem) {
    const ok = window.confirm(
      `¿Anular el viaje ${trip.number} (${trip.driver.name} — ${trip.destination})?\nLos viajes anulados no suman en combustible ni en el conteo por motivo.`,
    );
    if (!ok) return;

    try {
      const res = await fetch(`/api/proxy/fleet/trips/${trip.id}/cancel`, {
        method: 'PATCH',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'No se pudo anular el viaje');
      }
      setMessage({ type: 'success', text: `Viaje ${trip.number} anulado` });
      fetchTrips();
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message });
    }
  }

  function applyQuickRange(kind: 'today' | 'week' | 'month' | 'all') {
    const today = localYmd();
    if (kind === 'today') {
      setDateFrom(today);
      setDateTo(today);
    } else if (kind === 'week') {
      setDateFrom(localWeekStartYmd());
      setDateTo(today);
    } else if (kind === 'month') {
      setDateFrom(localMonthStartYmd());
      setDateTo(today);
    } else {
      setDateFrom('');
      setDateTo('');
    }
    setPage(1);
  }

  function showOnlyInRouteNow() {
    setDateFrom('');
    setDateTo('');
    setStatus('IN_ROUTE');
    setReason('');
    setCargoType('');
    setPage(1);
  }

  function clearFilters() {
    setDateFrom(localMonthStartYmd());
    setDateTo(localYmd());
    setDriverId('');
    setTruckId('');
    setReason('');
    setCargoType('');
    setStatus('');
    setSearchInput('');
    setSearch('');
    setPage(1);
  }

  const selectedDriverName = driverId
    ? drivers.find((d) => d.id === driverId)?.name || null
    : null;

  return (
    <div className="p-4 md:p-6 space-y-5">
      {/* Encabezado */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-500/30">
            <Truck className="text-amber-400" size={22} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-100 tracking-tight">
              Control de camiones
            </h1>
            <p className="text-sm text-slate-400">
              Salidas, llegadas, combustible y conteo de viajes por motivo
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportExcel}
            disabled={exporting}
            className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-sm font-medium transition-colors disabled:opacity-50"
            title="Exporta los viajes filtrados y una hoja resumen por chofer y motivo"
          >
            {exporting ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <FileSpreadsheet size={16} />
            )}
            Excel
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingTrip(null);
              setFormOpen(true);
            }}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-semibold transition-colors shadow-lg shadow-amber-500/10"
          >
            <Plus size={16} />
            Nuevo viaje
          </button>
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

      {/* KPIs principales */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <button
          type="button"
          onClick={showOnlyInRouteNow}
          className={`text-left rounded-2xl border p-4 transition-all ${
            summary.inRouteNow > 0
              ? 'bg-amber-500/10 border-amber-500/40 hover:border-amber-400'
              : 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              En ruta ahora
            </span>
            <span className="flex items-center gap-1.5 text-xs text-amber-300">
              {summary.inRouteNow > 0 ? (
                <span className="h-2 w-2 rounded-full bg-amber-400 animate-pulse" />
              ) : null}
              Ver abiertos
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-3xl font-bold text-slate-100 tabular-nums">
              {summary.inRouteNow}
            </span>
            <span className="text-xs text-slate-400">
              {summary.inRouteNow === 1 ? 'camión afuera' : 'camiones afuera'}
            </span>
          </div>
        </button>

        <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Viajes del período
            </span>
            <Route size={16} className="text-sky-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-3xl font-bold text-slate-100 tabular-nums">
              {summary.totalTrips}
            </span>
            <span className="text-xs text-slate-400">
              {summary.completedCount} completados · {summary.inRouteCount} en ruta
            </span>
          </div>
        </div>

        <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Combustible surtido
            </span>
            <Fuel size={16} className="text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-3xl font-bold text-slate-100 tabular-nums">
              {formatLiters(summary.totalFuelLiters)} <span className="text-base font-medium text-slate-400">L</span>
            </span>
            <span className="text-xs text-slate-400">
              Salida {formatLiters(summary.departureFuelLiters)} L · Llegada{' '}
              {formatLiters(summary.arrivalFuelLiters)} L
            </span>
          </div>
        </div>
      </div>

      {/* Conteo por motivo de viaje (paga) */}
      <div className="rounded-2xl bg-slate-900/60 border border-slate-800 p-3.5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Conteo por motivo de viaje{' '}
            <span className="text-slate-500 normal-case font-normal">
              (para cálculo de paga · clic para filtrar)
            </span>
          </div>
          {selectedDriverName ? (
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 font-medium">
              Chofer: {selectedDriverName}
            </span>
          ) : null}
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {TRIP_REASONS.map((r) => {
            const active = reason === r.value;
            const count = summary.byReason[r.value] ?? 0;
            return (
              <button
                key={r.value}
                type="button"
                onClick={() => {
                  setReason((prev) => (prev === r.value ? '' : r.value));
                  setPage(1);
                }}
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border transition-all text-left ${
                  active
                    ? r.activeCardClass
                    : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
                }`}
              >
                <span className="text-xs font-medium text-slate-200 truncate pr-2">
                  {r.label}
                </span>
                <span className="text-lg font-bold text-slate-100 tabular-nums shrink-0">
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Barra de filtros */}
      <div className="rounded-2xl bg-slate-900/70 border border-slate-800 p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-400">Desde</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-xs focus:outline-none focus:border-amber-500"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-slate-400">Hasta</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-xs focus:outline-none focus:border-amber-500"
            />
          </div>

          <div className="flex items-center gap-1 ml-1">
            {(
              [
                ['today', 'Hoy'],
                ['week', 'Semana'],
                ['month', 'Mes'],
                ['all', 'Todo'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => applyQuickRange(k)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700/80 text-slate-300 text-xs font-medium transition-colors"
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={clearFilters}
            className="ml-auto flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition-colors"
          >
            <RotateCcw size={13} />
            Restablecer
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <select
            value={driverId}
            onChange={(e) => {
              setDriverId(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-xs focus:outline-none focus:border-amber-500"
          >
            <option value="">Todos los choferes</option>
            {drivers.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
                {!d.isActive ? ' (inactivo)' : ''}
              </option>
            ))}
          </select>

          <select
            value={truckId}
            onChange={(e) => {
              setTruckId(e.target.value);
              setPage(1);
            }}
            className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-xs focus:outline-none focus:border-amber-500"
          >
            <option value="">Todos los camiones</option>
            {trucks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.plate} — {t.name}
              </option>
            ))}
          </select>

          <select
            value={reason}
            onChange={(e) => {
              setReason(e.target.value as TruckTripReason | '');
              setPage(1);
            }}
            className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-xs focus:outline-none focus:border-amber-500"
          >
            <option value="">Todos los motivos</option>
            {TRIP_REASONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>

          <select
            value={cargoType}
            onChange={(e) => {
              setCargoType(e.target.value as TruckCargoType | '');
              setPage(1);
            }}
            className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-xs focus:outline-none focus:border-amber-500"
          >
            <option value="">Todas las cargas</option>
            {CARGO_TYPES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value as TruckTripStatus | '');
              setPage(1);
            }}
            className="px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-xs focus:outline-none focus:border-amber-500"
          >
            <option value="">Todos los estados</option>
            <option value="IN_ROUTE">En ruta</option>
            <option value="COMPLETED">Completado</option>
            <option value="CANCELLED">Anulado</option>
          </select>

          <div className="relative">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              placeholder="Destino, N°, nota..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="w-full pl-8 pr-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-100 text-xs placeholder:text-slate-500 focus:outline-none focus:border-amber-500"
            />
          </div>
        </div>
      </div>

      {/* Tabla */}
      <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/60">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-slate-800/70 border-b border-slate-800 text-xs text-slate-400 uppercase tracking-wider">
              <th className="text-left px-4 py-3 font-semibold">N° / Fecha</th>
              <th className="text-left px-4 py-3 font-semibold">Estado</th>
              <th className="text-left px-4 py-3 font-semibold">Chofer / Camión</th>
              <th className="text-left px-4 py-3 font-semibold">Destino / Motivo</th>
              <th className="text-left px-4 py-3 font-semibold">Carga</th>
              <th className="text-left px-4 py-3 font-semibold">Salida → Llegada</th>
              <th className="text-right px-4 py-3 font-semibold">Combustible</th>
              <th className="text-right px-4 py-3 font-semibold">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {loading ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-slate-400">
                  <Loader2 className="animate-spin inline mr-2" size={18} />
                  Cargando viajes...
                </td>
              </tr>
            ) : trips.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-slate-400">
                  No hay viajes registrados con los filtros actuales.
                </td>
              </tr>
            ) : (
              trips.map((t) => {
                const depL = t.departureFuelLiters ?? 0;
                const arrL = t.arrivalFuelLiters ?? 0;
                const totalL = Math.round((depL + arrL) * 100) / 100;
                const duration = formatDuration(t.departureAt, t.arrivalAt);
                const cancelled = t.status === 'CANCELLED';

                return (
                  <tr
                    key={t.id}
                    className={`hover:bg-slate-800/40 transition-colors ${
                      cancelled ? 'opacity-55' : ''
                    }`}
                  >
                    <td className="px-4 py-3 whitespace-nowrap">
                      <Link
                        href={`/camiones/${t.id}`}
                        className="font-mono font-semibold text-amber-300 hover:text-amber-200 hover:underline text-xs"
                      >
                        {t.number}
                      </Link>
                      <div className="text-xs text-slate-400">{formatReportDate(t.reportDate)}</div>
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                          t.status === 'COMPLETED'
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : t.status === 'IN_ROUTE'
                              ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                              : 'bg-slate-700/40 text-slate-400 border-slate-600/50'
                        }`}
                      >
                        {t.status === 'IN_ROUTE' ? (
                          <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
                        ) : null}
                        {STATUS_LABEL[t.status]}
                      </span>
                    </td>

                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-100">{t.driver.name}</div>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-amber-300 font-semibold">
                          {t.truck.plate}
                        </span>
                        <span className="text-xs text-slate-400 truncate max-w-[140px]">
                          {t.truck.name}
                        </span>
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <div className="text-slate-100 font-medium max-w-[220px] truncate" title={t.destination}>
                        {t.destination}
                      </div>
                      <span
                        className={`inline-block mt-1 px-2 py-0.5 rounded-md text-[11px] font-medium border ${REASON_BADGE_MAP[t.reason]}`}
                      >
                        {REASON_LABEL[t.reason]}
                      </span>
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md text-xs font-medium border ${CARGO_BADGE_MAP[t.cargoType]}`}
                      >
                        {CARGO_LABEL[t.cargoType]}
                      </span>
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap text-xs">
                      <div className="flex items-center gap-1 text-slate-200">
                        <Clock size={12} className="text-amber-400" />
                        <span>{formatTimeShort(t.departureAt)}</span>
                        <span className="text-slate-500">→</span>
                        <span className={t.arrivalAt ? 'text-emerald-300' : 'text-slate-500'}>
                          {t.arrivalAt ? formatTimeShort(t.arrivalAt) : 'En ruta'}
                        </span>
                      </div>
                      {duration ? (
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Duración: {duration}
                        </div>
                      ) : null}
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap text-right text-xs tabular-nums">
                      {totalL > 0 ? (
                        <div>
                          <div className="font-semibold text-slate-100">
                            {formatLiters(totalL)} L
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {depL > 0 ? `Sal: ${formatLiters(depL)}` : ''}
                            {depL > 0 && arrL > 0 ? ' · ' : ''}
                            {arrL > 0 ? `Lle: ${formatLiters(arrL)}` : ''}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-500">Sin surtir</span>
                      )}
                    </td>

                    <td className="px-4 py-3 whitespace-nowrap text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        {t.status === 'IN_ROUTE' ? (
                          <button
                            type="button"
                            onClick={() => setArrivingTrip(t)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-300 text-xs font-semibold transition-colors mr-1"
                            title="Registrar llegada del camión"
                          >
                            <CheckCircle2 size={14} />
                            Llegada
                          </button>
                        ) : null}

                        <Link
                          href={`/camiones/${t.id}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800"
                          title="Ver detalle del viaje"
                        >
                          <Eye size={15} />
                        </Link>

                        <button
                          type="button"
                          onClick={() =>
                            window.open(`/api/proxy/fleet/trips/${encodeURIComponent(t.id)}/pdf`, '_blank')
                          }
                          className="p-1.5 rounded-lg text-slate-400 hover:text-sky-300 hover:bg-slate-800"
                          title="Imprimir hoja de ruta PDF (con sección para observaciones del chofer)"
                        >
                          <Printer size={15} />
                        </button>

                        {!cancelled ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingTrip(t);
                                setFormOpen(true);
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-amber-300 hover:bg-slate-800"
                              title="Editar viaje"
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCancelTrip(t)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-slate-800"
                              title="Anular viaje"
                            >
                              <Ban size={15} />
                            </button>
                          </>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Paginación */}
      {totalPages > 1 ? (
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>
            Mostrando {trips.length} de {total} registros · Página {page} de {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 disabled:opacity-40"
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 disabled:opacity-40"
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>
      ) : null}

      {/* Modales */}
      <TripFormModal
        open={formOpen}
        editing={editingTrip}
        drivers={drivers}
        trucks={trucks}
        onClose={() => setFormOpen(false)}
        onSaved={(msg) => {
          setMessage({ type: 'success', text: msg });
          fetchTrips();
        }}
      />

      <TripArrivalModal
        trip={arrivingTrip}
        onClose={() => setArrivingTrip(null)}
        onSaved={(msg) => {
          setMessage({ type: 'success', text: msg });
          fetchTrips();
        }}
      />
    </div>
  );
}
