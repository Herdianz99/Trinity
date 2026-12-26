import { caracasDayEnd, caracasDayStart } from '../../common/timezone';

export type BudgetAlertLevel = 'OK' | 'NEAR_BUDGET' | 'OVER_BUDGET' | 'OVER_PROFIT';
export type CategoryBudgetStatus = 'OK' | 'WARNING' | 'EXCEEDED';

export interface CategoryBudgetInput {
  categoryId: string;
  categoryName: string;
  expenseType: string;
  pct: number;
  excludeFromBudget: boolean;
  spentUsd: number;
  expenseCount: number;
}

export interface ComputeMonthlyBudgetInput {
  yearMonth: string;
  prevNetSalesUsd: number;
  prevProfitUsd: number;
  growthPct: number;
  manualBudgetUsd?: number | null;
  categories: CategoryBudgetInput[];
}

export interface AssignedCategoryBudgetRow {
  categoryId: string;
  categoryName: string;
  expenseType: string;
  pct: number;
  allocatedUsd: number;
  spentUsd: number;
  remainingUsd: number;
  overrunUsd: number;
  usedPct: number;
  expenseCount: number;
  status: CategoryBudgetStatus;
}

export interface UnassignedCategoryBreakdown {
  categoryId: string;
  categoryName: string;
  expenseType: string;
  spentUsd: number;
  expenseCount: number;
}

export interface UnassignedBudgetPool {
  pct: number;
  allocatedUsd: number;
  spentUsd: number;
  remainingUsd: number;
  overrunUsd: number;
  usedPct: number;
  expenseCount: number;
  status: CategoryBudgetStatus;
  breakdown: UnassignedCategoryBreakdown[];
}

export interface ExcludedCategoryRow {
  categoryId: string;
  categoryName: string;
  expenseType: string;
  spentUsd: number;
  expenseCount: number;
}

export interface MonthlyExpenseBudgetResult {
  yearMonth: string;
  prevYearMonth: string;
  prevNetSalesUsd: number;
  prevProfitUsd: number;
  growthPct: number;
  growthReserveUsd: number;
  calculatedBudgetUsd: number;
  manualBudgetUsd: number | null;
  budgetUsd: number;
  profitCeilingUsd: number;
  insufficientProfit: boolean;
  spentUsd: number;
  expenseCount: number;
  excludedSpentUsd: number;
  excludedExpenseCount: number;
  totalWithExcludedUsd: number;
  remainingBudgetUsd: number;
  overBudgetUsd: number;
  growthRemainingUsd: number;
  overProfitUsd: number;
  usedBudgetPct: number;
  usedProfitPct: number;
  alertLevel: BudgetAlertLevel;
  assignedPctTotal: number;
  exceededCategoriesCount: number;
  assignedCategories: AssignedCategoryBudgetRow[];
  unassignedPool: UnassignedBudgetPool;
  excludedCategories: ExcludedCategoryRow[];
}

export interface ExpenseImpactSimulation {
  excluded: boolean;
  categoryName: string;
  isUnassignedPool: boolean;
  projectedCategorySpentUsd: number;
  categoryAllocatedUsd: number;
  categoryUsedPct: number;
  categoryExceeded: boolean;
  categoryOverrunUsd: number;
  projectedMonthSpentUsd: number;
  budgetUsd: number;
  profitCeilingUsd: number;
  projectedAlertLevel: BudgetAlertLevel;
  exceedsBudget: boolean;
  overBudgetUsd: number;
  exceedsProfit: boolean;
  overProfitUsd: number;
}

export function round2(n: number): number {
  return Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;
}

const YM_RE = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function assertValidYearMonth(yearMonth: string): { year: number; month: number } {
  const m = YM_RE.exec((yearMonth || '').trim());
  if (!m) {
    throw new Error(`Mes invalido "${yearMonth}". Use formato YYYY-MM (ej. 2026-12).`);
  }
  return { year: Number(m[1]), month: Number(m[2]) };
}

export function previousYearMonth(yearMonth: string): string {
  const { year, month } = assertValidYearMonth(yearMonth);
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  return `${prevYear}-${String(prevMonth).padStart(2, '0')}`;
}

export function yearMonthBounds(yearMonth: string): {
  fromYmd: string;
  toYmd: string;
  gte: Date;
  lte: Date;
} {
  const { year, month } = assertValidYearMonth(yearMonth);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const mm = String(month).padStart(2, '0');
  const fromYmd = `${year}-${mm}-01`;
  const toYmd = `${year}-${mm}-${String(lastDay).padStart(2, '0')}`;
  return {
    fromYmd,
    toYmd,
    gte: caracasDayStart(fromYmd),
    lte: caracasDayEnd(toYmd),
  };
}

export function validateBudgetAllocations(
  growthPct: number,
  items: { pct: number; excludeFromBudget?: boolean }[],
): { ok: true; totalAssignedPct: number } | { ok: false; error: string } {
  if (!Number.isFinite(growthPct) || growthPct < 0 || growthPct > 100) {
    return { ok: false, error: 'El porcentaje de crecimiento debe estar entre 0% y 100%.' };
  }
  let sum = 0;
  for (const item of items) {
    const pct = Number(item.pct ?? 0);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      return { ok: false, error: 'Cada porcentaje de categoria debe estar entre 0% y 100%.' };
    }
    if (!item.excludeFromBudget) {
      sum += pct;
    }
  }
  const rounded = round2(sum);
  if (rounded > 100.0001) {
    return {
      ok: false,
      error: `La suma de porcentajes asignados (${rounded}%) supera el 100%.`,
    };
  }
  return { ok: true, totalAssignedPct: rounded };
}

function classifyCategoryStatus(spentUsd: number, allocatedUsd: number): {
  usedPct: number;
  status: CategoryBudgetStatus;
} {
  const spent = round2(Math.max(0, spentUsd));
  const alloc = round2(Math.max(0, allocatedUsd));
  if (alloc <= 0) {
    return spent > 0.005 ? { usedPct: 100, status: 'EXCEEDED' } : { usedPct: 0, status: 'OK' };
  }
  const usedPct = round2((spent / alloc) * 100);
  if (spent > alloc + 0.005) return { usedPct, status: 'EXCEEDED' };
  if (usedPct >= 80) return { usedPct, status: 'WARNING' };
  return { usedPct, status: 'OK' };
}

export function classifyGlobalAlertLevel(
  spentUsd: number,
  budgetUsd: number,
  profitCeilingUsd: number,
): BudgetAlertLevel {
  const spent = round2(Math.max(0, spentUsd));
  const budget = round2(Math.max(0, budgetUsd));
  const ceiling = round2(Math.max(0, profitCeilingUsd));

  if (ceiling > 0 && spent > ceiling + 0.005) {
    return 'OVER_PROFIT';
  }
  if (spent > budget + 0.005) {
    return 'OVER_BUDGET';
  }
  if (budget > 0 && (spent / budget) * 100 >= 80) {
    return 'NEAR_BUDGET';
  }
  return 'OK';
}

export function computeMonthlyExpenseBudget(
  input: ComputeMonthlyBudgetInput,
): MonthlyExpenseBudgetResult {
  const prevYearMonth = previousYearMonth(input.yearMonth);
  const prevNetSalesUsd = round2(Math.max(0, input.prevNetSalesUsd || 0));
  const prevProfitUsd = round2(input.prevProfitUsd || 0);
  const growthPct = round2(Math.max(0, Math.min(100, input.growthPct || 0)));

  const growthReserveUsd = round2(prevNetSalesUsd * (growthPct / 100));
  const calculatedBudgetUsd = round2(Math.max(0, prevProfitUsd - growthReserveUsd));
  const manualBudgetUsd =
    input.manualBudgetUsd !== null && input.manualBudgetUsd !== undefined
      ? round2(Math.max(0, input.manualBudgetUsd))
      : null;
  const budgetUsd = manualBudgetUsd !== null ? manualBudgetUsd : calculatedBudgetUsd;
  const profitCeilingUsd = round2(Math.max(0, prevProfitUsd));
  const insufficientProfit = prevProfitUsd <= growthReserveUsd;

  const assignedCategories: AssignedCategoryBudgetRow[] = [];
  const unassignedBreakdown: UnassignedCategoryBreakdown[] = [];
  const excludedCategories: ExcludedCategoryRow[] = [];

  let spentUsd = 0;
  let expenseCount = 0;
  let excludedSpentUsd = 0;
  let excludedExpenseCount = 0;
  let assignedPctTotal = 0;
  let allocatedAssignedSum = 0;
  let unassignedSpentUsd = 0;
  let unassignedExpenseCount = 0;

  for (const cat of input.categories) {
    const catSpent = round2(Math.max(0, cat.spentUsd || 0));
    const catCount = Math.max(0, cat.expenseCount || 0);

    if (cat.excludeFromBudget) {
      excludedSpentUsd += catSpent;
      excludedExpenseCount += catCount;
      excludedCategories.push({
        categoryId: cat.categoryId,
        categoryName: cat.categoryName,
        expenseType: cat.expenseType,
        spentUsd: catSpent,
        expenseCount: catCount,
      });
      continue;
    }

    spentUsd += catSpent;
    expenseCount += catCount;

    const pct = round2(Math.max(0, cat.pct || 0));
    if (pct > 0) {
      const allocatedUsd = round2(budgetUsd * (pct / 100));
      assignedPctTotal += pct;
      allocatedAssignedSum += allocatedUsd;
      const remainingUsd = round2(Math.max(0, allocatedUsd - catSpent));
      const overrunUsd = round2(Math.max(0, catSpent - allocatedUsd));
      const { usedPct, status } = classifyCategoryStatus(catSpent, allocatedUsd);
      assignedCategories.push({
        categoryId: cat.categoryId,
        categoryName: cat.categoryName,
        expenseType: cat.expenseType,
        pct,
        allocatedUsd,
        spentUsd: catSpent,
        remainingUsd,
        overrunUsd,
        usedPct,
        expenseCount: catCount,
        status,
      });
    } else {
      unassignedSpentUsd += catSpent;
      unassignedExpenseCount += catCount;
      if (catSpent > 0 || catCount > 0) {
        unassignedBreakdown.push({
          categoryId: cat.categoryId,
          categoryName: cat.categoryName,
          expenseType: cat.expenseType,
          spentUsd: catSpent,
          expenseCount: catCount,
        });
      }
    }
  }

  spentUsd = round2(spentUsd);
  excludedSpentUsd = round2(excludedSpentUsd);
  assignedPctTotal = round2(assignedPctTotal);
  allocatedAssignedSum = round2(allocatedAssignedSum);
  unassignedSpentUsd = round2(unassignedSpentUsd);

  const unassignedPct = round2(Math.max(0, 100 - assignedPctTotal));
  const unassignedAllocatedUsd = round2(Math.max(0, budgetUsd - allocatedAssignedSum));
  const unassignedRemainingUsd = round2(Math.max(0, unassignedAllocatedUsd - unassignedSpentUsd));
  const unassignedOverrunUsd = round2(Math.max(0, unassignedSpentUsd - unassignedAllocatedUsd));
  const unassignedClass = classifyCategoryStatus(unassignedSpentUsd, unassignedAllocatedUsd);

  assignedCategories.sort((a, b) => b.usedPct - a.usedPct || b.spentUsd - a.spentUsd || a.categoryName.localeCompare(b.categoryName));
  unassignedBreakdown.sort((a, b) => b.spentUsd - a.spentUsd || a.categoryName.localeCompare(b.categoryName));
  excludedCategories.sort((a, b) => b.spentUsd - a.spentUsd || a.categoryName.localeCompare(b.categoryName));

  const alertLevel = classifyGlobalAlertLevel(spentUsd, budgetUsd, profitCeilingUsd);
  const remainingBudgetUsd = round2(Math.max(0, budgetUsd - spentUsd));
  const overBudgetUsd = round2(Math.max(0, spentUsd - budgetUsd));
  const growthRemainingUsd = round2(Math.max(0, profitCeilingUsd - spentUsd));
  const overProfitUsd = round2(Math.max(0, spentUsd - profitCeilingUsd));
  const usedBudgetPct = budgetUsd > 0 ? round2((spentUsd / budgetUsd) * 100) : spentUsd > 0 ? 100 : 0;
  const usedProfitPct = profitCeilingUsd > 0 ? round2((spentUsd / profitCeilingUsd) * 100) : spentUsd > 0 ? 100 : 0;

  let exceededCategoriesCount = assignedCategories.filter((c) => c.status === 'EXCEEDED').length;
  if (unassignedClass.status === 'EXCEEDED' && unassignedSpentUsd > 0) {
    exceededCategoriesCount += 1;
  }

  return {
    yearMonth: input.yearMonth,
    prevYearMonth,
    prevNetSalesUsd,
    prevProfitUsd,
    growthPct,
    growthReserveUsd,
    calculatedBudgetUsd,
    manualBudgetUsd,
    budgetUsd,
    profitCeilingUsd,
    insufficientProfit,
    spentUsd,
    expenseCount,
    excludedSpentUsd,
    excludedExpenseCount,
    totalWithExcludedUsd: round2(spentUsd + excludedSpentUsd),
    remainingBudgetUsd,
    overBudgetUsd,
    growthRemainingUsd,
    overProfitUsd,
    usedBudgetPct,
    usedProfitPct,
    alertLevel,
    assignedPctTotal,
    exceededCategoriesCount,
    assignedCategories,
    unassignedPool: {
      pct: unassignedPct,
      allocatedUsd: unassignedAllocatedUsd,
      spentUsd: unassignedSpentUsd,
      remainingUsd: unassignedRemainingUsd,
      overrunUsd: unassignedOverrunUsd,
      usedPct: unassignedClass.usedPct,
      expenseCount: unassignedExpenseCount,
      status: unassignedClass.status,
      breakdown: unassignedBreakdown,
    },
    excludedCategories,
  };
}

export function simulateExpenseImpact(
  budget: MonthlyExpenseBudgetResult,
  candidate: { categoryId: string; amountUsd: number; previousAmountInSameMonthUsd?: number },
): ExpenseImpactSimulation {
  const delta = round2(Math.max(0, candidate.amountUsd || 0) - Math.max(0, candidate.previousAmountInSameMonthUsd || 0));
  const excluded = budget.excludedCategories.find((c) => c.categoryId === candidate.categoryId);
  if (excluded) {
    return {
      excluded: true,
      categoryName: excluded.categoryName,
      isUnassignedPool: false,
      projectedCategorySpentUsd: round2(excluded.spentUsd + delta),
      categoryAllocatedUsd: 0,
      categoryUsedPct: 0,
      categoryExceeded: false,
      categoryOverrunUsd: 0,
      projectedMonthSpentUsd: budget.spentUsd,
      budgetUsd: budget.budgetUsd,
      profitCeilingUsd: budget.profitCeilingUsd,
      projectedAlertLevel: budget.alertLevel,
      exceedsBudget: budget.alertLevel === 'OVER_BUDGET' || budget.alertLevel === 'OVER_PROFIT',
      overBudgetUsd: budget.overBudgetUsd,
      exceedsProfit: budget.alertLevel === 'OVER_PROFIT',
      overProfitUsd: budget.overProfitUsd,
    };
  }

  const assigned = budget.assignedCategories.find((c) => c.categoryId === candidate.categoryId);
  const projectedMonthSpentUsd = round2(Math.max(0, budget.spentUsd + delta));
  const projectedAlertLevel = classifyGlobalAlertLevel(
    projectedMonthSpentUsd,
    budget.budgetUsd,
    budget.profitCeilingUsd,
  );

  const isUnassignedPool = !assigned;
  const catBaseSpent = assigned ? assigned.spentUsd : budget.unassignedPool.spentUsd;
  const categoryAllocatedUsd = assigned ? assigned.allocatedUsd : budget.unassignedPool.allocatedUsd;
  const projectedCategorySpentUsd = round2(Math.max(0, catBaseSpent + delta));
  const catClass = classifyCategoryStatus(projectedCategorySpentUsd, categoryAllocatedUsd);

  return {
    excluded: false,
    categoryName: assigned ? assigned.categoryName : 'Otros / Sin asignar',
    isUnassignedPool,
    projectedCategorySpentUsd,
    categoryAllocatedUsd,
    categoryUsedPct: catClass.usedPct,
    categoryExceeded: catClass.status === 'EXCEEDED',
    categoryOverrunUsd: round2(Math.max(0, projectedCategorySpentUsd - categoryAllocatedUsd)),
    projectedMonthSpentUsd,
    budgetUsd: budget.budgetUsd,
    profitCeilingUsd: budget.profitCeilingUsd,
    projectedAlertLevel,
    exceedsBudget: projectedAlertLevel === 'OVER_BUDGET' || projectedAlertLevel === 'OVER_PROFIT',
    overBudgetUsd: round2(Math.max(0, projectedMonthSpentUsd - budget.budgetUsd)),
    exceedsProfit: projectedAlertLevel === 'OVER_PROFIT',
    overProfitUsd: round2(Math.max(0, projectedMonthSpentUsd - budget.profitCeilingUsd)),
  };
}
