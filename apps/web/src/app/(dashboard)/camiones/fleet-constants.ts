export type TruckTripReason =
  | 'VENTA_MAYOR'
  | 'BUSQUEDA_MATERIALES'
  | 'CASA_JALIL'
  | 'DESPACHO_SAN_RAFAEL';

export type TruckCargoType = 'ESCOMBROS' | 'CEMENTO' | 'MATERIAL_HIERRO' | 'OTROS' | 'VACIO';
export type TruckTripStatus = 'IN_ROUTE' | 'COMPLETED' | 'CANCELLED';
export type TruckFuelType = 'GASOLINA' | 'GASOIL';

export interface DriverItem {
  id: string;
  name: string;
  document: string | null;
  phone: string | null;
  notes: string | null;
  isActive: boolean;
  createdAt: string;
  _count?: { trips: number };
}

export interface TruckItem {
  id: string;
  plate: string;
  name: string;
  brand: string | null;
  model: string | null;
  fuelType: TruckFuelType | null;
  notes: string | null;
  isActive: boolean;
  createdAt: string;
  _count?: { trips: number };
}

export interface TruckTripItem {
  id: string;
  number: string;
  reportDate: string;
  driverId: string;
  driver: { id: string; name: string; document: string | null; phone: string | null; isActive: boolean };
  truckId: string;
  truck: {
    id: string;
    plate: string;
    name: string;
    brand: string | null;
    model: string | null;
    fuelType: TruckFuelType | null;
    isActive: boolean;
  };
  destination: string;
  reason: TruckTripReason;
  cargoType: TruckCargoType;
  description: string | null;
  fueledAtDeparture: boolean;
  departureFuelLiters: number | null;
  departureAt: string;
  arrivalAt: string | null;
  fueledAtArrival: boolean;
  arrivalFuelLiters: number | null;
  arrivalNotes: string | null;
  status: TruckTripStatus;
  createdBy: { id: string; name: string } | null;
  closedBy: { id: string; name: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface FleetSummary {
  inRouteNow: number;
  inRouteCount: number;
  completedCount: number;
  totalTrips: number;
  departureFuelLiters: number;
  arrivalFuelLiters: number;
  totalFuelLiters: number;
  byReason: Record<TruckTripReason, number>;
}

export const TRIP_REASONS: { value: TruckTripReason; label: string; shortLabel: string; badgeClass: string; activeCardClass: string }[] = [
  {
    value: 'VENTA_MAYOR',
    label: 'Venta del mayor',
    shortLabel: 'Venta del mayor',
    badgeClass: 'bg-sky-500/15 text-sky-300 border-sky-500/30',
    activeCardClass: 'border-sky-400 bg-sky-500/15 ring-1 ring-sky-400/40',
  },
  {
    value: 'BUSQUEDA_MATERIALES',
    label: 'Búsqueda materiales',
    shortLabel: 'Búsqueda materiales',
    badgeClass: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    activeCardClass: 'border-amber-400 bg-amber-500/15 ring-1 ring-amber-400/40',
  },
  {
    value: 'CASA_JALIL',
    label: 'Casa Jalil',
    shortLabel: 'Casa Jalil',
    badgeClass: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
    activeCardClass: 'border-emerald-400 bg-emerald-500/15 ring-1 ring-emerald-400/40',
  },
  {
    value: 'DESPACHO_SAN_RAFAEL',
    label: 'Despacho a San Rafael',
    shortLabel: 'Despacho San Rafael',
    badgeClass: 'bg-violet-500/15 text-violet-300 border-violet-500/30',
    activeCardClass: 'border-violet-400 bg-violet-500/15 ring-1 ring-violet-400/40',
  },
];

export const CARGO_TYPES: { value: TruckCargoType; label: string; badgeClass: string }[] = [
  { value: 'CEMENTO', label: 'Cemento', badgeClass: 'bg-slate-500/20 text-slate-200 border-slate-500/40' },
  { value: 'MATERIAL_HIERRO', label: 'Material Hierro', badgeClass: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30' },
  { value: 'ESCOMBROS', label: 'Escombros', badgeClass: 'bg-orange-500/15 text-orange-300 border-orange-500/30' },
  { value: 'OTROS', label: 'Otros', badgeClass: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30' },
  { value: 'VACIO', label: 'Vacío', badgeClass: 'bg-slate-800 text-slate-400 border-slate-700' },
];

export const FUEL_TYPES: { value: TruckFuelType; label: string }[] = [
  { value: 'GASOIL', label: 'Gasoil (Diésel)' },
  { value: 'GASOLINA', label: 'Gasolina' },
];

export const REASON_LABEL: Record<TruckTripReason, string> = {
  VENTA_MAYOR: 'Venta del mayor',
  BUSQUEDA_MATERIALES: 'Búsqueda materiales',
  CASA_JALIL: 'Casa Jalil',
  DESPACHO_SAN_RAFAEL: 'Despacho a San Rafael',
};

export const CARGO_LABEL: Record<TruckCargoType, string> = {
  ESCOMBROS: 'Escombros',
  CEMENTO: 'Cemento',
  MATERIAL_HIERRO: 'Material Hierro',
  OTROS: 'Otros',
  VACIO: 'Vacío',
};

export const STATUS_LABEL: Record<TruckTripStatus, string> = {
  IN_ROUTE: 'En ruta',
  COMPLETED: 'Completado',
  CANCELLED: 'Anulado',
};

export const FUEL_LABEL: Record<TruckFuelType, string> = {
  GASOIL: 'Gasoil',
  GASOLINA: 'Gasolina',
};

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

// Fecha local del navegador (Caracas para los usuarios) sin usar toISOString().
export function localYmd(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function localWeekStartYmd(): string {
  const d = new Date();
  const day = d.getDay(); // 0=Dom, 1=Lun...
  const diff = day === 0 ? 6 : day - 1;
  d.setDate(d.getDate() - diff);
  return localYmd(d);
}

export function localMonthStartYmd(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-01`;
}

export function toLocalDateTimeInput(iso?: string | null): string {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export function localDateTimeInputToIso(val: string): string {
  const d = new Date(val);
  return d.toISOString();
}

// reportDate viene guardado a medianoche UTC (date-only): formatear directo desde YYYY-MM-DD.
export function extractReportDateYmd(iso: string): string {
  return iso ? iso.slice(0, 10) : '';
}

export function formatReportDate(iso: string): string {
  const ymd = extractReportDateYmd(iso);
  if (ymd.length !== 10) return '-';
  const [y, m, d] = ymd.split('-');
  return `${d}/${m}/${y}`;
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const day = `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()}`;
  const rawH = d.getHours();
  const suffix = rawH >= 12 ? 'pm' : 'am';
  const h12 = rawH % 12 === 0 ? 12 : rawH % 12;
  return `${day} ${h12}:${pad2(d.getMinutes())} ${suffix}`;
}

export function formatTimeShort(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const rawH = d.getHours();
  const suffix = rawH >= 12 ? 'pm' : 'am';
  const h12 = rawH % 12 === 0 ? 12 : rawH % 12;
  return `${h12}:${pad2(d.getMinutes())} ${suffix}`;
}

export function formatDuration(depIso: string, arrIso?: string | null): string | null {
  if (!arrIso) return null;
  const diffMs = new Date(arrIso).getTime() - new Date(depIso).getTime();
  if (!Number.isFinite(diffMs) || diffMs < 0) return null;
  const totalMin = Math.round(diffMs / 60000);
  const hours = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export function formatLiters(val: number | null | undefined): string {
  if (val === null || val === undefined) return '0';
  return Number(val).toLocaleString('es-VE', { maximumFractionDigits: 2 });
}

export async function exportTripsExcel(trips: TruckTripItem[], rangeTag: string) {
  const XLSX = await import('xlsx');

  const detailHeaders = [
    'N° Viaje',
    'Fecha reporte',
    'Estado',
    'Chofer',
    'Cédula',
    'Placa',
    'Camión',
    'Destino',
    'Motivo de viaje',
    'Tipo de carga',
    'Descripción y observaciones',
    'Salida',
    'Surtió salida',
    'Litros salida',
    'Llegada',
    'Duración',
    'Surtió llegada',
    'Litros llegada',
    'Litros totales',
    'Observaciones adicionales',
    'Registrado por',
    'Cerrado por',
  ];

  const detailRows = trips.map((t) => {
    const depL = t.departureFuelLiters ?? 0;
    const arrL = t.arrivalFuelLiters ?? 0;
    const totalL = Math.round((depL + arrL) * 100) / 100;
    return [
      t.number,
      formatReportDate(t.reportDate),
      STATUS_LABEL[t.status],
      t.driver.name,
      t.driver.document || '',
      t.truck.plate,
      t.truck.name,
      t.destination,
      REASON_LABEL[t.reason],
      CARGO_LABEL[t.cargoType],
      t.description || '',
      formatDateTime(t.departureAt),
      t.fueledAtDeparture ? 'Sí' : 'No',
      t.fueledAtDeparture ? depL : 0,
      t.arrivalAt ? formatDateTime(t.arrivalAt) : '',
      formatDuration(t.departureAt, t.arrivalAt) || '',
      t.fueledAtArrival ? 'Sí' : 'No',
      t.fueledAtArrival ? arrL : 0,
      totalL,
      t.arrivalNotes || '',
      t.createdBy?.name || '',
      t.closedBy?.name || '',
    ];
  });

  const wsTrips = XLSX.utils.aoa_to_sheet([detailHeaders, ...detailRows]);
  wsTrips['!cols'] = [
    { wch: 11 }, // N° Viaje
    { wch: 13 }, // Fecha reporte
    { wch: 12 }, // Estado
    { wch: 24 }, // Chofer
    { wch: 14 }, // Cédula
    { wch: 12 }, // Placa
    { wch: 22 }, // Camión
    { wch: 28 }, // Destino
    { wch: 22 }, // Motivo
    { wch: 14 }, // Tipo carga
    { wch: 32 }, // Descripción
    { wch: 20 }, // Salida
    { wch: 12 }, // Surtió salida
    { wch: 12 }, // Litros salida
    { wch: 20 }, // Llegada
    { wch: 10 }, // Duración
    { wch: 13 }, // Surtió llegada
    { wch: 13 }, // Litros llegada
    { wch: 13 }, // Litros totales
    { wch: 32 }, // Obs adicionales
    { wch: 18 }, // Registrado por
    { wch: 18 }, // Cerrado por
  ];
  wsTrips['!autofilter'] = {
    ref: XLSX.utils.encode_range({
      s: { r: 0, c: 0 },
      e: { r: Math.max(detailRows.length, 1), c: detailHeaders.length - 1 },
    }),
  };

  // Hoja 2: Resumen por chofer y motivo de viaje (para cálculo de paga; excluye anulados)
  const driverMap = new Map<
    string,
    {
      name: string;
      document: string;
      VENTA_MAYOR: number;
      BUSQUEDA_MATERIALES: number;
      CASA_JALIL: number;
      DESPACHO_SAN_RAFAEL: number;
      totalTrips: number;
      depLiters: number;
      arrLiters: number;
    }
  >();

  for (const t of trips) {
    if (t.status === 'CANCELLED') continue;
    let entry = driverMap.get(t.driverId);
    if (!entry) {
      entry = {
        name: t.driver.name,
        document: t.driver.document || '',
        VENTA_MAYOR: 0,
        BUSQUEDA_MATERIALES: 0,
        CASA_JALIL: 0,
        DESPACHO_SAN_RAFAEL: 0,
        totalTrips: 0,
        depLiters: 0,
        arrLiters: 0,
      };
      driverMap.set(t.driverId, entry);
    }
    entry[t.reason]++;
    entry.totalTrips++;
    entry.depLiters += t.departureFuelLiters ?? 0;
    entry.arrLiters += t.arrivalFuelLiters ?? 0;
  }

  const sortedDrivers = Array.from(driverMap.values()).sort((a, b) =>
    a.name.localeCompare(b.name, 'es'),
  );

  const summaryHeaders = [
    'Chofer',
    'Cédula',
    'Venta del mayor',
    'Búsqueda materiales',
    'Casa Jalil',
    'Despacho a San Rafael',
    'Total viajes',
    'Litros salida',
    'Litros llegada',
    'Litros totales',
  ];

  const totals = {
    VENTA_MAYOR: 0,
    BUSQUEDA_MATERIALES: 0,
    CASA_JALIL: 0,
    DESPACHO_SAN_RAFAEL: 0,
    totalTrips: 0,
    depLiters: 0,
    arrLiters: 0,
  };

  const summaryRows = sortedDrivers.map((d) => {
    const dep = Math.round(d.depLiters * 100) / 100;
    const arr = Math.round(d.arrLiters * 100) / 100;
    const tot = Math.round((dep + arr) * 100) / 100;
    totals.VENTA_MAYOR += d.VENTA_MAYOR;
    totals.BUSQUEDA_MATERIALES += d.BUSQUEDA_MATERIALES;
    totals.CASA_JALIL += d.CASA_JALIL;
    totals.DESPACHO_SAN_RAFAEL += d.DESPACHO_SAN_RAFAEL;
    totals.totalTrips += d.totalTrips;
    totals.depLiters += dep;
    totals.arrLiters += arr;
    return [
      d.name,
      d.document,
      d.VENTA_MAYOR,
      d.BUSQUEDA_MATERIALES,
      d.CASA_JALIL,
      d.DESPACHO_SAN_RAFAEL,
      d.totalTrips,
      dep,
      arr,
      tot,
    ];
  });

  summaryRows.push([
    'TOTAL GENERAL',
    '',
    totals.VENTA_MAYOR,
    totals.BUSQUEDA_MATERIALES,
    totals.CASA_JALIL,
    totals.DESPACHO_SAN_RAFAEL,
    totals.totalTrips,
    Math.round(totals.depLiters * 100) / 100,
    Math.round(totals.arrLiters * 100) / 100,
    Math.round((totals.depLiters + totals.arrLiters) * 100) / 100,
  ]);

  const wsSummary = XLSX.utils.aoa_to_sheet([summaryHeaders, ...summaryRows]);
  wsSummary['!cols'] = [
    { wch: 26 },
    { wch: 14 },
    { wch: 16 },
    { wch: 20 },
    { wch: 12 },
    { wch: 22 },
    { wch: 13 },
    { wch: 13 },
    { wch: 14 },
    { wch: 14 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsTrips, 'Viajes');
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Resumen por chofer');
  XLSX.writeFile(wb, `control-camiones-${rangeTag}.xlsx`, { compression: true });
}
