// Motor de cálculo de nómina. Función PURA (sin I/O) para poder validarla contra el Excel de RRHH.
// Reglas v1 verificadas en docs/superpowers/plans/2026-07-17-nomina.md. NO se redondean los intermedios
// (diario, valor-hora): solo los montos Bs finales, para reproducir el Excel al centavo.
//
// Versiones de cálculo (PayrollRun.calcVersion):
// - v1 (clásica): salario = (daysWorked + daysRest) * diario * tasa; sin domingo/feriado.
// - v2 (descanso promediado + domingo/feriado):
//   * sundayHolidayBs = sundayHolidayDays * diario * holidayFactor * tasa (default 1.5)
//   * El valor-hora para HE sigue usando el salario base normal (daysWorked + daysRest) * diario * tasa / periodHours
//     (sin circularidad).
//   * Si hubo HE diurnas, HE nocturnas o domingo/feriado (y daysWorked > 0):
//       restBs = ((workedBs + sundayHolidayBs + otDayTotalBs + otNightTotalBs) / daysWorked) * daysRest
//       restAveraged = true ("Días de descanso promediado")
//     Si no, restBs = daysRest * diario * tasa y restAveraged = false ("Días de descanso").
//   * La bonificación (bonusUsd) NO entra en el promedio y queda de última.
//   * salaryBs = workedBs + restBs; grossBs = salaryBs + sundayHolidayBs + overtimeBs + bonusBs.

export interface PayrollParams {
  ivssBs: number;        // monto fijo IVSS por período
  faovBs: number;        // monto fijo FAOV por período
  incesBs: number;       // monto fijo INCES por período (0 por ahora)
  otDayFactor: number;   // 1.5
  otNightFactor: number; // 1.3
  holidayFactor: number; // 1.5 (domingo/feriado sobre el diario, solo v2)
  monthDays: number;     // 30
  periodHours: number;   // 40 (semanal); 80 si quincenal
  periodsPerYear: number;// 52 (semanal) | 24 (quincenal)
  calcVersion: number;   // 1 (clásica) | 2 (descanso promediado + dom/feriado)
}

export interface PayrollLineInput {
  salaryBaseUsd: number;
  daysWorked: number;
  daysRest: number;
  sundayHolidayDays?: number; // días domingo/feriado trabajados (solo v2)
  overtimeDayHours: number;
  overtimeNightHours: number;
  bonusUsd: number;   // bonificación del período, en USD (se convierte a Bs con la tasa)
  manualDeductionUsd: number;
  creditDeductionBs: number;
  rate: number; // tasa BCV
}

export interface PayrollLineResult {
  monthlyUsd: number; dailyUsd: number; totalDays: number; periodSalaryUsd: number;
  workedBs: number; sundayHolidayBs: number; restBs: number; restAveraged: boolean;
  salaryBs: number; hourlyBs: number; otDayRateBs: number; otNightRateBs: number;
  otDayTotalBs: number; otNightTotalBs: number; overtimeBs: number; bonusBs: number;
  ivssBs: number; faovBs: number; incesBs: number; manualDeductionBs: number;
  creditDeductionBs: number; totalDeductionsBs: number;
  grossBs: number; netBs: number; netUsd: number;
}

const r2 = (n: number) => Math.round(n * 100) / 100;

// Defaults del schema, por si el singleton de parámetros aún no existe.
export const DEFAULT_PAYROLL_PARAM = {
  ivssBs: 0, faovBs: 0, incesBs: 0,
  otDayFactor: 1.5, otNightFactor: 1.3, holidayFactor: 1.5,
  monthDays: 30, weeklyHours: 40, calcVersion: 1,
};

export type PayrollParamRecord = {
  ivssBs: number;
  faovBs: number;
  incesBs: number;
  otDayFactor: number;
  otNightFactor: number;
  holidayFactor?: number;
  monthDays: number;
  weeklyHours: number;
  calcVersion?: number;
};

// Mapea los parámetros globales a los que espera el motor, según la frecuencia y versión de la corrida.
export function buildEngineParams(
  type: string,
  p: PayrollParamRecord,
  calcVersionOverride?: number,
): PayrollParams {
  const weekly = type === 'WEEKLY';
  return {
    ivssBs: p.ivssBs, faovBs: p.faovBs, incesBs: p.incesBs,
    otDayFactor: p.otDayFactor, otNightFactor: p.otNightFactor,
    holidayFactor: p.holidayFactor ?? DEFAULT_PAYROLL_PARAM.holidayFactor,
    monthDays: p.monthDays,
    periodHours: weekly ? p.weeklyHours : p.weeklyHours * 2,
    periodsPerYear: weekly ? 52 : 24,
    calcVersion: calcVersionOverride ?? p.calcVersion ?? DEFAULT_PAYROLL_PARAM.calcVersion,
  };
}

export function computePayrollLine(input: PayrollLineInput, p: PayrollParams): PayrollLineResult {
  const calcVersion = p.calcVersion ?? 1;
  const holidayFactor = p.holidayFactor ?? 1.5;
  const sundayHolidayDays = calcVersion >= 2 ? (input.sundayHolidayDays ?? 0) : 0;

  const monthlyUsd = (input.salaryBaseUsd * p.periodsPerYear) / 12;
  const dailyUsd = monthlyUsd / p.monthDays;
  const dailyBs = dailyUsd * input.rate;
  const totalDays = input.daysWorked + input.daysRest;
  const basePeriodSalaryUsd = totalDays * dailyUsd;
  const basePeriodSalaryBs = basePeriodSalaryUsd * input.rate;

  // Valor-hora y horas extra: siempre sobre el salario base normal del período (evita circularidad).
  const hourlyBs = basePeriodSalaryBs / p.periodHours;
  const otDayRateBs = hourlyBs * p.otDayFactor;
  const otNightRateBs = otDayRateBs * p.otNightFactor;
  const otDayTotalBs = r2(input.overtimeDayHours * otDayRateBs);
  const otNightTotalBs = r2(input.overtimeNightHours * otNightRateBs);
  const overtimeBs = r2(otDayTotalBs + otNightTotalBs);

  let workedBs: number;
  let sundayHolidayBs: number;
  let restBs: number;
  let restAveraged: boolean;
  let salaryBs: number;
  let periodSalaryUsd: number;

  if (calcVersion >= 2) {
    workedBs = r2(input.daysWorked * dailyBs);
    sundayHolidayBs = r2(sundayHolidayDays * dailyBs * holidayFactor);
    const hasVariable =
      input.overtimeDayHours > 0 || input.overtimeNightHours > 0 || sundayHolidayDays > 0;
    restAveraged = hasVariable && input.daysWorked > 0;
    restBs = restAveraged
      ? r2(((workedBs + sundayHolidayBs + otDayTotalBs + otNightTotalBs) / input.daysWorked) * input.daysRest)
      : r2(input.daysRest * dailyBs);
    salaryBs = r2(workedBs + restBs);
    periodSalaryUsd = input.rate > 0 ? salaryBs / input.rate : basePeriodSalaryUsd;
  } else {
    // v1: idéntica al centavo a la implementación histórica.
    periodSalaryUsd = basePeriodSalaryUsd;
    salaryBs = r2(basePeriodSalaryBs);
    workedBs = r2(input.daysWorked * dailyBs);
    restBs = r2(input.daysRest * dailyBs);
    sundayHolidayBs = 0;
    restAveraged = false;
  }

  // Bonificación: monto en USD convertido a Bs. NO entra en el promedio de descanso.
  const bonusBs = r2(input.bonusUsd * input.rate);

  const worked = totalDays + sundayHolidayDays > 0;
  const ivssBs = worked ? p.ivssBs : 0;
  const faovBs = worked ? p.faovBs : 0;
  const incesBs = worked ? p.incesBs : 0;
  const manualDeductionBs = r2(input.manualDeductionUsd * input.rate);
  const creditDeductionBs = r2(input.creditDeductionBs);
  const totalDeductionsBs = r2(ivssBs + faovBs + incesBs + manualDeductionBs + creditDeductionBs);

  const grossBs = r2(salaryBs + sundayHolidayBs + overtimeBs + bonusBs);
  const netBs = r2(grossBs - totalDeductionsBs);
  const netUsd = input.rate > 0 ? r2(netBs / input.rate) : 0;

  return {
    monthlyUsd, dailyUsd, totalDays, periodSalaryUsd,
    workedBs, sundayHolidayBs, restBs, restAveraged,
    salaryBs, hourlyBs,
    otDayRateBs, otNightRateBs, otDayTotalBs, otNightTotalBs, overtimeBs, bonusBs,
    ivssBs, faovBs, incesBs, manualDeductionBs, creditDeductionBs, totalDeductionsBs,
    grossBs, netBs, netUsd,
  };
}
