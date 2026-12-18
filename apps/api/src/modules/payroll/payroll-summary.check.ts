// Ejecutar: node apps/api/src/modules/payroll/payroll-summary.check.ts
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

// Permite resolver imports sin extensión (.ts) dentro de módulos CommonJS de NestJS al correr con Node 24.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith('./') && !specifier.endsWith('.ts') && !specifier.endsWith('.js')) {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  },
});

const { buildEngineParams, computePayrollLine, DEFAULT_PAYROLL_PARAM } = await import('./payroll-calc.ts');
const { buildPayrollRunsSummary } = await import('./payroll-summary.ts');
import type { SummaryRunInput } from './payroll-summary.ts';

const param = { ...DEFAULT_PAYROLL_PARAM, ivssBs: 150, faovBs: 80 };

function makeLine(
  employeeId: string,
  code: string,
  name: string,
  dept: string | null,
  salaryBaseUsd: number,
  daysWorked: number,
  daysRest: number,
  otDay: number,
  otNight: number,
  bonusUsd: number,
  rate: number,
  calcVersion = 1,
  sundayHolidayDays = 0,
) {
  const eng = buildEngineParams('WEEKLY', param, calcVersion);
  const c = computePayrollLine(
    {
      salaryBaseUsd,
      daysWorked,
      daysRest,
      sundayHolidayDays,
      overtimeDayHours: otDay,
      overtimeNightHours: otNight,
      bonusUsd,
      manualDeductionUsd: 0,
      creditDeductionBs: 0,
      rate,
    },
    eng,
  );
  return {
    employeeId,
    salaryBaseUsd,
    daysWorked,
    daysRest,
    sundayHolidayDays,
    overtimeDayHours: otDay,
    overtimeNightHours: otNight,
    bonusUsd,
    manualDeductionUsd: 0,
    creditDeductionBs: 0,
    salaryBs: c.salaryBs,
    sundayHolidayBs: c.sundayHolidayBs,
    grossBs: c.grossBs,
    employee: {
      code,
      customer: { name },
      department: dept ? { name: dept } : null,
      position: { name: 'Vendedor' },
    },
  };
}

// Corrida 1 (v1) + Corrida 2 (v2 con domingo/feriado) conviviendo en el mismo rango
const run1: SummaryRunInput = {
  id: 'run-1',
  number: 'NOM-0001',
  type: 'WEEKLY',
  status: 'CLOSED',
  calcVersion: 1,
  periodFrom: new Date('2026-12-28T00:00:00.000Z'),
  periodTo: new Date('2027-01-03T00:00:00.000Z'),
  exchangeRate: 50,
  lines: [
    makeLine('e1', 'EMP-01', 'ANA PEREZ', 'Ventas', 100, 5, 2, 2, 1, 0, 50, 1, 0),
    makeLine('e2', 'EMP-02', 'LUIS GOMEZ', 'Almacen', 80, 5, 2, 0, 0, 10, 50, 1, 0),
  ],
};

const run2: SummaryRunInput = {
  id: 'run-2',
  number: 'NOM-0002',
  type: 'WEEKLY',
  status: 'CLOSED',
  calcVersion: 2,
  periodFrom: new Date('2027-01-04T00:00:00.000Z'),
  periodTo: new Date('2027-01-10T00:00:00.000Z'),
  exchangeRate: 52,
  lines: [
    makeLine('e1', 'EMP-01', 'ANA PEREZ', 'Ventas', 100, 5, 2, 0, 0, 0, 52, 2, 1),
  ],
};

const res = buildPayrollRunsSummary([run1, run2], param);

// 2 corridas, 2 departamentos ordenados alfabéticamente (Almacen, Ventas)
assert.equal(res.runs.length, 2);
assert.equal(res.runs[0].calcVersion, 1);
assert.equal(res.runs[1].calcVersion, 2);
assert.equal(res.runs[0].totalSundayHolidayBs, 0);
assert.ok(res.runs[1].totalSundayHolidayBs > 0);
assert.deepEqual(
  res.departments.map((d) => d.department),
  ['Almacen', 'Ventas'],
);
assert.equal(res.grandTotal.employeeCount, 2);

// Verificar ANA PEREZ (aparece en v1 sin Dom/Fer y en v2 con 1 día Dom/Fer)
const ventas = res.departments[1];
const ana = ventas.employees[0];
assert.equal(ana.employeeCode, 'EMP-01');
assert.ok(ana.perRun['run-1']);
assert.ok(ana.perRun['run-2']);
assert.equal(ana.perRun['run-1'].sundayHolidayBs, 0);
assert.ok(ana.perRun['run-2'].sundayHolidayBs > 0);
assert.equal(ana.sundayHolidayBs, ana.perRun['run-2'].sundayHolidayBs);
assert.equal(ana.salaryBs, Math.round((ana.perRun['run-1'].salaryBs + ana.perRun['run-2'].salaryBs) * 100) / 100);
assert.equal(ana.overtimeBs, ana.perRun['run-1'].overtimeBs); // 0 HE en run-2
assert.equal(ana.totalBs, Math.round((ana.perRun['run-1'].totalBs + ana.perRun['run-2'].totalBs) * 100) / 100);

// Verificar LUIS GOMEZ (solo aparece en run-1, con bonusUsd=10 → grossBs incluye bonus, igual a /relation/pdf)
const almacen = res.departments[0];
const luis = almacen.employees[0];
assert.ok(luis.perRun['run-1']);
assert.equal(luis.perRun['run-2'], undefined);
assert.equal(luis.overtimeBs, 0);
assert.equal(luis.sundayHolidayBs, 0);
assert.equal(luis.totalBs, Math.round((luis.salaryBs + 10 * 50) * 100) / 100);

// Verificar totales generales coinciden con suma de corridas
const sumRunsTotal = Math.round((res.runs[0].totalBs + res.runs[1].totalBs) * 100) / 100;
assert.equal(res.grandTotal.totalBs, sumRunsTotal);
assert.equal(res.grandTotal.sundayHolidayBs, res.runs[1].totalSundayHolidayBs);
assert.equal(res.grandTotal.perRun['run-1'].totalBs, res.runs[0].totalBs);
assert.equal(res.grandTotal.perRun['run-2'].totalBs, res.runs[1].totalBs);

// Corrida vacía
const empty = buildPayrollRunsSummary([], param);
assert.equal(empty.runs.length, 0);
assert.equal(empty.departments.length, 0);
assert.equal(empty.grandTotal.employeeCount, 0);
assert.equal(empty.grandTotal.totalBs, 0);
assert.equal(empty.grandTotal.sundayHolidayBs, 0);

console.log('payroll-summary.check.ts: ALL PASSED');
