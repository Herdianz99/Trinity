// Ejecutar: node apps/api/src/modules/payroll/payroll-calc.check.ts
import assert from 'node:assert/strict';
import { buildEngineParams, computePayrollLine, DEFAULT_PAYROLL_PARAM } from './payroll-calc.ts';

const near = (got: number, exp: number, tol = 0.02, msg = '') => {
  assert.ok(Math.abs(got - exp) <= tol, `${msg}: got ${got}, expected ${exp} (±${tol})`);
};

// 1. Regresión v1 contra filas reales del Excel de RRHH (tasa 563.29)
const pExcel = { ...DEFAULT_PAYROLL_PARAM, ivssBs: 6.75, faovBs: 3.46, calcVersion: 1 };
const engV1 = buildEngineParams('WEEKLY', pExcel, 1);

const cleider = computePayrollLine({
  salaryBaseUsd: 50, daysWorked: 5, daysRest: 2, sundayHolidayDays: 1, // ignorado en v1
  overtimeDayHours: 0, overtimeNightHours: 0, bonusUsd: 0,
  manualDeductionUsd: 0, creditDeductionBs: 0, rate: 563.29,
}, engV1);
near(cleider.salaryBs, 28477.44, 0.02, 'v1 CLEIDER salaryBs');
near(cleider.netBs, 28467.23, 0.02, 'v1 CLEIDER netBs');
assert.equal(cleider.sundayHolidayBs, 0, 'v1 ignora sundayHolidayDays');
assert.equal(cleider.restAveraged, false, 'v1 nunca promedia descanso');

const pedro = computePayrollLine({
  salaryBaseUsd: 50, daysWorked: 5, daysRest: 2,
  overtimeDayHours: 14, overtimeNightHours: 0, bonusUsd: 0,
  manualDeductionUsd: 0, creditDeductionBs: 0, rate: 563.29,
}, engV1);
near(pedro.hourlyBs, 711.94, 0.05, 'v1 PEDRO hourlyBs');
near(pedro.otDayRateBs, 1067.90, 0.05, 'v1 PEDRO otDayRateBs');
near(pedro.otNightRateBs, 1388.28, 0.05, 'v1 PEDRO otNightRateBs');
near(pedro.otDayTotalBs, 14950.66, 0.1, 'v1 PEDRO otDayTotalBs');
assert.equal(pedro.restAveraged, false, 'v1 PEDRO no promedia descanso');

// 2. v2 SIN horas extra ni domingo/feriado -> descanso normal, restAveraged = false
const pV2 = { ...DEFAULT_PAYROLL_PARAM, ivssBs: 100, faovBs: 50, holidayFactor: 1.5, calcVersion: 2 };
const engV2 = buildEngineParams('WEEKLY', pV2, 2);

const normal = computePayrollLine({
  salaryBaseUsd: 50, daysWorked: 5, daysRest: 2, sundayHolidayDays: 0,
  overtimeDayHours: 0, overtimeNightHours: 0, bonusUsd: 10,
  manualDeductionUsd: 0, creditDeductionBs: 0, rate: 500,
}, engV2);
assert.equal(normal.restAveraged, false, 'v2 sin HE/DomFer no promedia');
assert.equal(normal.workedBs, 18055.56);
assert.equal(normal.restBs, 7222.22);
assert.equal(normal.sundayHolidayBs, 0);
assert.equal(normal.salaryBs, 25277.78);
assert.equal(normal.bonusBs, 5000);
assert.equal(normal.grossBs, 30277.78);

// 3. v2 CON horas extra diurnas + domingo/feriado + bonificación (bonif NO entra en promedio)
const combo = computePayrollLine({
  salaryBaseUsd: 50, daysWorked: 5, daysRest: 2, sundayHolidayDays: 1,
  overtimeDayHours: 2, overtimeNightHours: 0, bonusUsd: 10,
  manualDeductionUsd: 0, creditDeductionBs: 0, rate: 500,
}, engV2);
assert.equal(combo.restAveraged, true, 'v2 con HE+DomFer promedia descanso');
assert.equal(combo.workedBs, 18055.56);
assert.equal(combo.sundayHolidayBs, 5416.67);
assert.equal(combo.otDayTotalBs, 1895.83);
assert.equal(combo.otNightTotalBs, 0);
// ((18055.56 + 5416.67 + 1895.83) / 5) * 2 = 10147.224 -> 10147.22
assert.equal(combo.restBs, 10147.22);
assert.equal(combo.salaryBs, 28202.78);
assert.equal(combo.bonusBs, 5000);
assert.equal(combo.grossBs, 40515.28);
// Verificar suma exacta de conceptos
assert.equal(
  Math.round((combo.workedBs + combo.sundayHolidayBs + combo.otDayTotalBs + combo.otNightTotalBs + combo.restBs + combo.bonusBs) * 100) / 100,
  combo.grossBs,
);
// Verificar que el valor-hora NO cambia respecto a v1 (sin bucle)
assert.equal(combo.hourlyBs, normal.hourlyBs);

// 4. v2 SOLO con domingo/feriado (sin HE) -> SÍ promedia descanso
const onlyHoliday = computePayrollLine({
  salaryBaseUsd: 50, daysWorked: 5, daysRest: 2, sundayHolidayDays: 1,
  overtimeDayHours: 0, overtimeNightHours: 0, bonusUsd: 0,
  manualDeductionUsd: 0, creditDeductionBs: 0, rate: 500,
}, engV2);
assert.equal(onlyHoliday.restAveraged, true, 'v2 solo con Dom/Fer promedia descanso');
assert.equal(onlyHoliday.sundayHolidayBs, 5416.67);
// ((18055.56 + 5416.67) / 5) * 2 = 9388.892 -> 9388.89
assert.equal(onlyHoliday.restBs, 9388.89);

// 5. v2 SOLO con HE nocturna -> SÍ promedia descanso
const onlyNight = computePayrollLine({
  salaryBaseUsd: 50, daysWorked: 5, daysRest: 2, sundayHolidayDays: 0,
  overtimeDayHours: 0, overtimeNightHours: 2, bonusUsd: 0,
  manualDeductionUsd: 0, creditDeductionBs: 0, rate: 500,
}, engV2);
assert.equal(onlyNight.restAveraged, true, 'v2 solo con HE nocturna promedia descanso');
assert.ok(onlyNight.otNightTotalBs > 0);
assert.ok(onlyNight.restBs > normal.restBs);

// 6. v2 con daysWorked = 4 (divisor dinámico = daysWorked, no 5 fijo) y quincenal (daysWorked = 10)
const fourDays = computePayrollLine({
  salaryBaseUsd: 50, daysWorked: 4, daysRest: 2, sundayHolidayDays: 1,
  overtimeDayHours: 0, overtimeNightHours: 0, bonusUsd: 0,
  manualDeductionUsd: 0, creditDeductionBs: 0, rate: 500,
}, engV2);
assert.equal(fourDays.restAveraged, true);
assert.equal(
  fourDays.restBs,
  Math.round(((fourDays.workedBs + fourDays.sundayHolidayBs) / 4) * 2 * 100) / 100,
);

const engV2Bi = buildEngineParams('BIWEEKLY', pV2, 2);
const biweekly = computePayrollLine({
  salaryBaseUsd: 100, daysWorked: 10, daysRest: 4, sundayHolidayDays: 1,
  overtimeDayHours: 3, overtimeNightHours: 0, bonusUsd: 0,
  manualDeductionUsd: 0, creditDeductionBs: 0, rate: 500,
}, engV2Bi);
assert.equal(biweekly.restAveraged, true);
assert.equal(
  biweekly.restBs,
  Math.round(((biweekly.workedBs + biweekly.sundayHolidayBs + biweekly.otDayTotalBs) / 10) * 4 * 100) / 100,
);

// 7. Edge case: daysWorked = 0 con domingo/feriado -> sin división por cero
const zeroWorked = computePayrollLine({
  salaryBaseUsd: 50, daysWorked: 0, daysRest: 2, sundayHolidayDays: 1,
  overtimeDayHours: 0, overtimeNightHours: 0, bonusUsd: 0,
  manualDeductionUsd: 0, creditDeductionBs: 0, rate: 500,
}, engV2);
assert.equal(zeroWorked.restAveraged, false, 'sin días trabajados no divide entre 0');
assert.ok(Number.isFinite(zeroWorked.restBs));
assert.equal(zeroWorked.ivssBs, 100, 'domingo/feriado cuenta como período trabajado para deducciones');

console.log('payroll-calc.check.ts: ALL PASSED');
