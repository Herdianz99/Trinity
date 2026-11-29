// Verificación sin jest: node apps/api/src/modules/fleet/fleet.rules.check.ts
import assert from 'node:assert/strict';
import {
  normalizePlate,
  summarizeTrips,
  validateFuelPair,
  validateTripTimingAndFuel,
} from './fleet.rules.ts';

// 1. Normalización de placas
assert.equal(normalizePlate('  ab  123 cd '), 'AB 123 CD');
assert.equal(normalizePlate('a01bc2d'), 'A01BC2D');
assert.equal(normalizePlate('   '), '');

// 2. Combustible: si es false limpia litros aunque manden número; si es true exige > 0
assert.deepEqual(validateFuelPair(false, 45, 'salida'), {
  ok: true,
  fueled: false,
  liters: null,
});
assert.equal(validateFuelPair(true, null, 'salida').ok, false);
assert.equal(validateFuelPair(true, 0, 'llegada').ok, false);
assert.equal(validateFuelPair(true, -5, 'llegada').ok, false);
assert.deepEqual(validateFuelPair(true, 42.567, 'salida'), {
  ok: true,
  fueled: true,
  liters: 42.57,
});

// 3. Viaje solo con salida -> queda IN_ROUTE y fuerza combustible de llegada en false/null
const dep = new Date('2026-11-29T08:00:00-04:00');
const inRouteRes = validateTripTimingAndFuel({
  departureAt: dep,
  arrivalAt: null,
  fueledAtDeparture: true,
  departureFuelLiters: 60,
  fueledAtArrival: true,
  arrivalFuelLiters: 20,
});
assert.deepEqual(inRouteRes, {
  ok: true,
  status: 'IN_ROUTE',
  fueledAtDeparture: true,
  departureFuelLiters: 60,
  fueledAtArrival: false,
  arrivalFuelLiters: null,
});

// 4. Llegada anterior a la salida -> error
const badTiming = validateTripTimingAndFuel({
  departureAt: dep,
  arrivalAt: new Date('2026-11-29T07:59:00-04:00'),
  fueledAtDeparture: false,
  fueledAtArrival: false,
});
assert.equal(badTiming.ok, false);

// 5. Viaje completo válido -> COMPLETED
const completedRes = validateTripTimingAndFuel({
  departureAt: dep,
  arrivalAt: new Date('2026-11-29T11:30:00-04:00'),
  fueledAtDeparture: true,
  departureFuelLiters: 50,
  fueledAtArrival: true,
  arrivalFuelLiters: 25.5,
});
assert.deepEqual(completedRes, {
  ok: true,
  status: 'COMPLETED',
  fueledAtDeparture: true,
  departureFuelLiters: 50,
  fueledAtArrival: true,
  arrivalFuelLiters: 25.5,
});

// 6. Resumen: excluye CANCELLED, cuenta motivos para la paga y suma litros
const summary = summarizeTrips(
  [
    { status: 'COMPLETED', reason: 'VENTA_MAYOR', departureFuelLiters: 40, arrivalFuelLiters: 15.5 },
    { status: 'COMPLETED', reason: 'VENTA_MAYOR', departureFuelLiters: 0, arrivalFuelLiters: null },
    { status: 'IN_ROUTE', reason: 'CASA_JALIL', departureFuelLiters: 30.25, arrivalFuelLiters: null },
    { status: 'COMPLETED', reason: 'DESPACHO_SAN_RAFAEL', departureFuelLiters: null, arrivalFuelLiters: 20 },
    { status: 'CANCELLED', reason: 'BUSQUEDA_MATERIALES', departureFuelLiters: 99, arrivalFuelLiters: 99 },
  ],
  2,
);

assert.deepEqual(summary, {
  inRouteNow: 2,
  inRouteCount: 1,
  completedCount: 3,
  totalTrips: 4,
  departureFuelLiters: 70.25,
  arrivalFuelLiters: 35.5,
  totalFuelLiters: 105.75,
  byReason: {
    VENTA_MAYOR: 2,
    BUSQUEDA_MATERIALES: 0,
    CASA_JALIL: 1,
    DESPACHO_SAN_RAFAEL: 1,
  },
});

console.log('fleet.rules.check.ts: ALL PASSED');
