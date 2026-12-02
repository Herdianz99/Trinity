// Reglas puras del módulo Control de Camiones (sin dependencias de Nest/Prisma
// para poder validarlas directamente con `node apps/api/src/modules/fleet/fleet.rules.check.ts`).

export type FleetTripReason =
  | 'VENTA_MAYOR'
  | 'BUSQUEDA_MATERIALES'
  | 'CASA_JALIL'
  | 'DESPACHO_SAN_RAFAEL';

export type FleetCargoType =
  | 'ESCOMBROS'
  | 'CEMENTO'
  | 'MATERIAL_HIERRO'
  | 'OTROS'
  | 'VACIO';
export type FleetTripStatus = 'IN_ROUTE' | 'COMPLETED' | 'CANCELLED';
export type FleetFuelType = 'GASOLINA' | 'GASOIL';

export const ALL_TRIP_REASONS: readonly FleetTripReason[] = [
  'VENTA_MAYOR',
  'BUSQUEDA_MATERIALES',
  'CASA_JALIL',
  'DESPACHO_SAN_RAFAEL',
] as const;

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function normalizePlate(raw: string): string {
  return String(raw ?? '')
    .trim()
    .replace(/\s+/g, ' ')
    .toUpperCase();
}

export type FuelValidationResult =
  | { ok: true; fueled: boolean; liters: number | null }
  | { ok: false; error: string };

export function validateFuelPair(
  fueled: boolean,
  liters: number | null | undefined,
  stage: 'salida' | 'llegada',
): FuelValidationResult {
  if (!fueled) {
    return { ok: true, fueled: false, liters: null };
  }
  if (liters === null || liters === undefined || !Number.isFinite(liters) || liters <= 0) {
    return {
      ok: false,
      error: `Debe indicar los litros de combustible de ${stage} mayores a 0`,
    };
  }
  return { ok: true, fueled: true, liters: round2(liters) };
}

export interface TripTimingFuelInput {
  departureAt: Date;
  arrivalAt: Date | null;
  fueledAtDeparture: boolean;
  departureFuelLiters?: number | null;
  fueledAtArrival: boolean;
  arrivalFuelLiters?: number | null;
}

export type TripTimingFuelResult =
  | {
      ok: true;
      status: 'IN_ROUTE' | 'COMPLETED';
      fueledAtDeparture: boolean;
      departureFuelLiters: number | null;
      fueledAtArrival: boolean;
      arrivalFuelLiters: number | null;
    }
  | { ok: false; error: string };

export function validateTripTimingAndFuel(input: TripTimingFuelInput): TripTimingFuelResult {
  if (!(input.departureAt instanceof Date) || Number.isNaN(input.departureAt.getTime())) {
    return { ok: false, error: 'La fecha/hora de salida es inválida' };
  }

  const depFuel = validateFuelPair(input.fueledAtDeparture, input.departureFuelLiters, 'salida');
  if (!depFuel.ok) return depFuel;

  if (input.arrivalAt === null) {
    return {
      ok: true,
      status: 'IN_ROUTE',
      fueledAtDeparture: depFuel.fueled,
      departureFuelLiters: depFuel.liters,
      fueledAtArrival: false,
      arrivalFuelLiters: null,
    };
  }

  if (!(input.arrivalAt instanceof Date) || Number.isNaN(input.arrivalAt.getTime())) {
    return { ok: false, error: 'La fecha/hora de llegada es inválida' };
  }
  if (input.arrivalAt.getTime() < input.departureAt.getTime()) {
    return { ok: false, error: 'La fecha/hora de llegada no puede ser anterior a la salida' };
  }

  const arrFuel = validateFuelPair(input.fueledAtArrival, input.arrivalFuelLiters, 'llegada');
  if (!arrFuel.ok) return arrFuel;

  return {
    ok: true,
    status: 'COMPLETED',
    fueledAtDeparture: depFuel.fueled,
    departureFuelLiters: depFuel.liters,
    fueledAtArrival: arrFuel.fueled,
    arrivalFuelLiters: arrFuel.liters,
  };
}

export interface TripSummaryRow {
  status: FleetTripStatus;
  reason: FleetTripReason;
  departureFuelLiters: number | null;
  arrivalFuelLiters: number | null;
}

export interface FleetTripsSummary {
  inRouteNow: number;
  inRouteCount: number;
  completedCount: number;
  totalTrips: number;
  departureFuelLiters: number;
  arrivalFuelLiters: number;
  totalFuelLiters: number;
  byReason: Record<FleetTripReason, number>;
}

export function summarizeTrips(rows: TripSummaryRow[], inRouteNow: number): FleetTripsSummary {
  const byReason: Record<FleetTripReason, number> = {
    VENTA_MAYOR: 0,
    BUSQUEDA_MATERIALES: 0,
    CASA_JALIL: 0,
    DESPACHO_SAN_RAFAEL: 0,
  };

  let inRouteCount = 0;
  let completedCount = 0;
  let depLiters = 0;
  let arrLiters = 0;

  for (const r of rows) {
    if (r.status === 'CANCELLED') continue;
    if (r.status === 'IN_ROUTE') inRouteCount++;
    else if (r.status === 'COMPLETED') completedCount++;
    if (r.reason in byReason) {
      byReason[r.reason]++;
    }
    if (r.departureFuelLiters && r.departureFuelLiters > 0) depLiters += r.departureFuelLiters;
    if (r.arrivalFuelLiters && r.arrivalFuelLiters > 0) arrLiters += r.arrivalFuelLiters;
  }

  const departureFuelLiters = round2(depLiters);
  const arrivalFuelLiters = round2(arrLiters);

  return {
    inRouteNow,
    inRouteCount,
    completedCount,
    totalTrips: inRouteCount + completedCount,
    departureFuelLiters,
    arrivalFuelLiters,
    totalFuelLiters: round2(departureFuelLiters + arrivalFuelLiters),
    byReason,
  };
}
