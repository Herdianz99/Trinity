import { buildEngineParams, computePayrollLine, DEFAULT_PAYROLL_PARAM, type PayrollParamRecord } from './payroll-calc';

const r2 = (n: number) => Math.round(n * 100) / 100;

export interface SummaryRunLineInput {
  employeeId: string;
  salaryBaseUsd: number;
  daysWorked: number;
  daysRest: number;
  sundayHolidayDays?: number;
  overtimeDayHours: number;
  overtimeNightHours: number;
  bonusUsd: number;
  manualDeductionUsd: number;
  creditDeductionBs: number;
  salaryBs: number;
  sundayHolidayBs?: number;
  grossBs: number;
  employee: {
    code: string | null;
    customer: { name: string };
    department: { name: string } | null;
    position: { name: string } | null;
  };
}

export interface SummaryRunInput {
  id: string;
  number: string | null;
  type: string;
  status: string;
  calcVersion?: number;
  periodFrom: Date;
  periodTo: Date;
  exchangeRate: number;
  lines: SummaryRunLineInput[];
}

export interface RunAmountBreakdown {
  salaryBs: number;
  sundayHolidayBs: number;
  overtimeBs: number;
  totalBs: number;
}

export interface SummaryRunColumn {
  id: string;
  number: string | null;
  type: string;
  status: string;
  calcVersion: number;
  periodFrom: string;
  periodTo: string;
  exchangeRate: number;
  totalSalaryBs: number;
  totalSundayHolidayBs: number;
  totalOvertimeBs: number;
  totalBs: number;
}

export interface SummaryEmployeeRow {
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  department: string;
  position: string;
  perRun: Record<string, RunAmountBreakdown>;
  salaryBs: number;
  sundayHolidayBs: number;
  overtimeBs: number;
  totalBs: number;
}

export interface SummaryTotals {
  perRun: Record<string, RunAmountBreakdown>;
  salaryBs: number;
  sundayHolidayBs: number;
  overtimeBs: number;
  totalBs: number;
}

export interface SummaryDepartmentGroup {
  department: string;
  employees: SummaryEmployeeRow[];
  subtotal: SummaryTotals;
}

export interface PayrollRunsSummary {
  runs: SummaryRunColumn[];
  departments: SummaryDepartmentGroup[];
  grandTotal: SummaryTotals & { employeeCount: number };
}

function addBreakdown(acc: Record<string, RunAmountBreakdown>, runId: string, val: RunAmountBreakdown) {
  const prev = acc[runId];
  if (!prev) {
    acc[runId] = {
      salaryBs: val.salaryBs,
      sundayHolidayBs: val.sundayHolidayBs,
      overtimeBs: val.overtimeBs,
      totalBs: val.totalBs,
    };
  } else {
    prev.salaryBs = r2(prev.salaryBs + val.salaryBs);
    prev.sundayHolidayBs = r2(prev.sundayHolidayBs + val.sundayHolidayBs);
    prev.overtimeBs = r2(prev.overtimeBs + val.overtimeBs);
    prev.totalBs = r2(prev.totalBs + val.totalBs);
  }
}

/**
 * Construye el reporte consolidado de corridas de nómina por empleado y departamento.
 * Usa EXACTAMENTE las mismas fórmulas que `/payroll-runs/:id/relation/pdf`:
 * - Salario   = line.salaryBs
 * - Dom./Fer. = line.sundayHolidayBs (solo v2; 0 en v1)
 * - Total HE  = computePayrollLine(...).overtimeBs
 * - Total     = line.grossBs (Salario + Dom./Fer. + Total HE + Bonificación si hubiera)
 */
export function buildPayrollRunsSummary(
  runs: SummaryRunInput[],
  param: PayrollParamRecord = DEFAULT_PAYROLL_PARAM,
): PayrollRunsSummary {
  const engineCache = new Map<string, ReturnType<typeof buildEngineParams>>();
  const getEng = (type: string, calcVersion: number) => {
    const key = `${type}:${calcVersion}`;
    let eng = engineCache.get(key);
    if (!eng) {
      eng = buildEngineParams(type, param, calcVersion);
      engineCache.set(key, eng);
    }
    return eng;
  };

  const empMap = new Map<string, SummaryEmployeeRow>();
  const runCols: SummaryRunColumn[] = [];

  for (const run of runs) {
    const calcVersion = run.calcVersion ?? 1;
    const eng = getEng(run.type, calcVersion);
    let runSalary = 0;
    let runSundayHoliday = 0;
    let runOvertime = 0;
    let runTotal = 0;

    for (const l of run.lines) {
      const c = computePayrollLine(
        {
          salaryBaseUsd: l.salaryBaseUsd,
          daysWorked: l.daysWorked,
          daysRest: l.daysRest,
          sundayHolidayDays: l.sundayHolidayDays ?? 0,
          overtimeDayHours: l.overtimeDayHours,
          overtimeNightHours: l.overtimeNightHours,
          bonusUsd: l.bonusUsd,
          manualDeductionUsd: l.manualDeductionUsd,
          creditDeductionBs: l.creditDeductionBs,
          rate: run.exchangeRate,
        },
        eng,
      );

      const val: RunAmountBreakdown = {
        salaryBs: r2(l.salaryBs),
        sundayHolidayBs: r2(l.sundayHolidayBs ?? c.sundayHolidayBs),
        overtimeBs: r2(c.overtimeBs),
        totalBs: r2(l.grossBs),
      };

      runSalary = r2(runSalary + val.salaryBs);
      runSundayHoliday = r2(runSundayHoliday + val.sundayHolidayBs);
      runOvertime = r2(runOvertime + val.overtimeBs);
      runTotal = r2(runTotal + val.totalBs);

      let row = empMap.get(l.employeeId);
      if (!row) {
        row = {
          employeeId: l.employeeId,
          employeeCode: l.employee.code || '',
          employeeName: l.employee.customer.name,
          department: l.employee.department?.name || '(sin departamento)',
          position: l.employee.position?.name || '',
          perRun: {},
          salaryBs: 0,
          sundayHolidayBs: 0,
          overtimeBs: 0,
          totalBs: 0,
        };
        empMap.set(l.employeeId, row);
      }

      addBreakdown(row.perRun, run.id, val);
      row.salaryBs = r2(row.salaryBs + val.salaryBs);
      row.sundayHolidayBs = r2(row.sundayHolidayBs + val.sundayHolidayBs);
      row.overtimeBs = r2(row.overtimeBs + val.overtimeBs);
      row.totalBs = r2(row.totalBs + val.totalBs);
    }

    runCols.push({
      id: run.id,
      number: run.number,
      type: run.type,
      status: run.status,
      calcVersion,
      periodFrom: new Date(run.periodFrom).toISOString(),
      periodTo: new Date(run.periodTo).toISOString(),
      exchangeRate: run.exchangeRate,
      totalSalaryBs: runSalary,
      totalSundayHolidayBs: runSundayHoliday,
      totalOvertimeBs: runOvertime,
      totalBs: runTotal,
    });
  }

  // Agrupar por departamento (orden alfabético, "(sin departamento)" al final)
  const deptMap = new Map<string, SummaryEmployeeRow[]>();
  for (const row of empMap.values()) {
    const list = deptMap.get(row.department);
    if (list) list.push(row);
    else deptMap.set(row.department, [row]);
  }

  const deptNames = [...deptMap.keys()].sort((a, b) => {
    if (a === '(sin departamento)') return 1;
    if (b === '(sin departamento)') return -1;
    return a.localeCompare(b, 'es');
  });

  const grandPerRun: Record<string, RunAmountBreakdown> = {};
  let grandSalary = 0;
  let grandSundayHoliday = 0;
  let grandOvertime = 0;
  let grandTotal = 0;

  const departments: SummaryDepartmentGroup[] = deptNames.map((department) => {
    const employees = deptMap.get(department)!.sort((a, b) => {
      const codeCmp = (a.employeeCode || '').localeCompare(b.employeeCode || '', 'es', { numeric: true });
      if (codeCmp !== 0) return codeCmp;
      return a.employeeName.localeCompare(b.employeeName, 'es');
    });

    const subPerRun: Record<string, RunAmountBreakdown> = {};
    let subSalary = 0;
    let subSundayHoliday = 0;
    let subOvertime = 0;
    let subTotal = 0;

    for (const emp of employees) {
      subSalary = r2(subSalary + emp.salaryBs);
      subSundayHoliday = r2(subSundayHoliday + emp.sundayHolidayBs);
      subOvertime = r2(subOvertime + emp.overtimeBs);
      subTotal = r2(subTotal + emp.totalBs);
      for (const [runId, val] of Object.entries(emp.perRun)) {
        addBreakdown(subPerRun, runId, val);
      }
    }

    grandSalary = r2(grandSalary + subSalary);
    grandSundayHoliday = r2(grandSundayHoliday + subSundayHoliday);
    grandOvertime = r2(grandOvertime + subOvertime);
    grandTotal = r2(grandTotal + subTotal);
    for (const [runId, val] of Object.entries(subPerRun)) {
      addBreakdown(grandPerRun, runId, val);
    }

    return {
      department,
      employees,
      subtotal: {
        perRun: subPerRun,
        salaryBs: subSalary,
        sundayHolidayBs: subSundayHoliday,
        overtimeBs: subOvertime,
        totalBs: subTotal,
      },
    };
  });

  return {
    runs: runCols,
    departments,
    grandTotal: {
      employeeCount: empMap.size,
      perRun: grandPerRun,
      salaryBs: grandSalary,
      sundayHolidayBs: grandSundayHoliday,
      overtimeBs: grandOvertime,
      totalBs: grandTotal,
    },
  };
}
