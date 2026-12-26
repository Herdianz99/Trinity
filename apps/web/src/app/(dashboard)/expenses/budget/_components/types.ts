export type BudgetAlertLevel = 'OK' | 'NEAR_BUDGET' | 'OVER_BUDGET' | 'OVER_PROFIT';
export type CategoryBudgetStatus = 'OK' | 'WARNING' | 'EXCEEDED';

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

export interface CategoryBudgetConfigRow {
  categoryId: string;
  categoryName: string;
  expenseType: string;
  isActive: boolean;
  pct: number;
  excludeFromBudget: boolean;
  defaultBudgetPct: number;
  defaultExcludeFromBudget: boolean;
  spentUsd: number;
  expenseCount: number;
}

export interface MonthlyExpenseBudgetView {
  enabled: boolean;
  defaultGrowthPct: number;
  isLocked: boolean;
  lockedAt: string | null;
  lockedByName: string | null;
  notes: string | null;
  budget: MonthlyExpenseBudgetResult;
  categoriesConfig: CategoryBudgetConfigRow[];
}

const MONTHS_ES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

export function formatYearMonthEs(ym: string): string {
  const [y, m] = (ym || '').split('-');
  return `${MONTHS_ES[Number(m) - 1] || m} ${y}`;
}

export function shiftYearMonth(ym: string, deltaMonths: number): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + deltaMonths, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function currentLocalYearMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export function fmtUsd(n: number): string {
  return (Number.isFinite(n) ? n : 0).toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function fmtPct(n: number): string {
  return (Number.isFinite(n) ? n : 0).toLocaleString('es-VE', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  });
}

const r2 = (n: number) => Math.round((Number.isFinite(n) ? n : 0) * 100) / 100;

export interface ExpenseImpactPreview {
  excluded: boolean;
  categoryName: string;
  isUnassignedPool: boolean;
  projectedCategorySpentUsd: number;
  categoryAllocatedUsd: number;
  categoryExceeded: boolean;
  categoryOverrunUsd: number;
  projectedMonthSpentUsd: number;
  exceedsBudget: boolean;
  overBudgetUsd: number;
  exceedsProfit: boolean;
  overProfitUsd: number;
}

export function simulateExpenseImpactClient(
  budget: MonthlyExpenseBudgetResult,
  categoryId: string,
  amountUsd: number,
  previousAmountInSameMonthUsd = 0,
): ExpenseImpactPreview | null {
  if (!categoryId || !Number.isFinite(amountUsd) || amountUsd <= 0) return null;
  const delta = r2(Math.max(0, amountUsd) - Math.max(0, previousAmountInSameMonthUsd));

  const excluded = budget.excludedCategories.find((c) => c.categoryId === categoryId);
  if (excluded) {
    return {
      excluded: true,
      categoryName: excluded.categoryName,
      isUnassignedPool: false,
      projectedCategorySpentUsd: r2(excluded.spentUsd + delta),
      categoryAllocatedUsd: 0,
      categoryExceeded: false,
      categoryOverrunUsd: 0,
      projectedMonthSpentUsd: budget.spentUsd,
      exceedsBudget: false,
      overBudgetUsd: 0,
      exceedsProfit: false,
      overProfitUsd: 0,
    };
  }

  const assigned = budget.assignedCategories.find((c) => c.categoryId === categoryId);
  const projectedMonthSpentUsd = r2(Math.max(0, budget.spentUsd + delta));
  const exceedsProfit = budget.profitCeilingUsd > 0 && projectedMonthSpentUsd > budget.profitCeilingUsd + 0.005;
  const exceedsBudget = projectedMonthSpentUsd > budget.budgetUsd + 0.005;

  const isUnassignedPool = !assigned;
  const catSpent = assigned ? assigned.spentUsd : budget.unassignedPool.spentUsd;
  const catAlloc = assigned ? assigned.allocatedUsd : budget.unassignedPool.allocatedUsd;
  const projectedCategorySpentUsd = r2(Math.max(0, catSpent + delta));
  const categoryExceeded = projectedCategorySpentUsd > catAlloc + 0.005;

  return {
    excluded: false,
    categoryName: assigned ? assigned.categoryName : 'Otros / Sin asignar',
    isUnassignedPool,
    projectedCategorySpentUsd,
    categoryAllocatedUsd: catAlloc,
    categoryExceeded,
    categoryOverrunUsd: r2(Math.max(0, projectedCategorySpentUsd - catAlloc)),
    projectedMonthSpentUsd,
    exceedsBudget,
    overBudgetUsd: r2(Math.max(0, projectedMonthSpentUsd - budget.budgetUsd)),
    exceedsProfit,
    overProfitUsd: r2(Math.max(0, projectedMonthSpentUsd - budget.profitCeilingUsd)),
  };
}
