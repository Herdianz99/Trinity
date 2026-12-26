import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  forwardRef,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { caracasToday } from '../../common/timezone';
import { DashboardService } from '../dashboard/dashboard.service';
import {
  assertValidYearMonth,
  computeMonthlyExpenseBudget,
  MonthlyExpenseBudgetResult,
  previousYearMonth,
  round2,
  validateBudgetAllocations,
  yearMonthBounds,
} from './expense-budget.rules';
import { LockMonthlyBudgetDto, UpdateBudgetTemplateDto } from './dto/expense-budget.dto';

export interface MonthlyExpenseBudgetView {
  enabled: boolean;
  defaultGrowthPct: number;
  isLocked: boolean;
  lockedAt: string | null;
  lockedByName: string | null;
  notes: string | null;
  budget: MonthlyExpenseBudgetResult;
  // Todas las categorias activas (y las inactivas con gasto en el mes) con la asignacion efectiva del mes
  // y la de la plantilla global, listas para los modales de edicion.
  categoriesConfig: {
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
  }[];
}

export interface DashboardExpenseBudgetSummary {
  yearMonth: string;
  prevYearMonth: string;
  isLocked: boolean;
  budgetUsd: number;
  profitCeilingUsd: number;
  growthReserveUsd: number;
  spentUsd: number;
  excludedSpentUsd: number;
  remainingBudgetUsd: number;
  overBudgetUsd: number;
  overProfitUsd: number;
  usedBudgetPct: number;
  alertLevel: MonthlyExpenseBudgetResult['alertLevel'];
  exceededCategoriesCount: number;
}

@Injectable()
export class ExpenseBudgetService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(forwardRef(() => DashboardService))
    private readonly dashboardService: DashboardService,
  ) {}

  private resolveMonth(month?: string): string {
    const ym = (month || caracasToday().slice(0, 7)).trim();
    try {
      assertValidYearMonth(ym);
      return ym;
    } catch (err: any) {
      throw new BadRequestException(err.message);
    }
  }

  async getMonthBudget(month?: string): Promise<MonthlyExpenseBudgetView> {
    const yearMonth = this.resolveMonth(month);
    const prevYm = previousYearMonth(yearMonth);
    const currentBounds = yearMonthBounds(yearMonth);
    const prevBounds = yearMonthBounds(prevYm);

    const [config, locked, categories, monthExpenses] = await Promise.all([
      this.prisma.companyConfig.findUnique({
        where: { id: 'singleton' },
        select: { expenseBudgetEnabled: true, expenseBudgetGrowthPct: true },
      }),
      this.prisma.expenseMonthlyBudget.findUnique({
        where: { yearMonth },
        include: {
          lockedBy: { select: { name: true } },
          items: true,
        },
      }),
      this.prisma.expenseCategory.findMany({
        orderBy: { name: 'asc' },
        select: {
          id: true,
          name: true,
          expenseType: true,
          isActive: true,
          excludeFromBudget: true,
          defaultBudgetPct: true,
        },
      }),
      this.prisma.expense.groupBy({
        by: ['categoryId'],
        where: { date: { gte: currentBounds.gte, lte: currentBounds.lte } },
        _sum: { amountUsd: true },
        _count: { id: true },
      }),
    ]);

    const enabled = !!config?.expenseBudgetEnabled;
    const defaultGrowthPct = config?.expenseBudgetGrowthPct ?? 8;

    let prevNetSalesUsd = 0;
    let prevProfitUsd = 0;
    let growthPct = defaultGrowthPct;
    let manualBudgetUsd: number | null = null;

    if (locked) {
      prevNetSalesUsd = locked.prevNetSalesUsd;
      prevProfitUsd = locked.prevProfitUsd;
      growthPct = locked.growthPct;
      manualBudgetUsd = locked.manualBudgetUsd ?? null;
    } else {
      const prevMetrics = await this.dashboardService.getPeriodSalesAndProfit({
        gte: prevBounds.gte,
        lte: prevBounds.lte,
      });
      prevNetSalesUsd = prevMetrics.netSalesUsd;
      prevProfitUsd = prevMetrics.profitUsd;
    }

    const spentByCat = new Map<string, { usd: number; count: number }>();
    for (const row of monthExpenses) {
      spentByCat.set(row.categoryId, {
        usd: round2(row._sum.amountUsd || 0),
        count: row._count.id || 0,
      });
    }

    const lockedItemMap = new Map(
      (locked?.items || []).map((it) => [it.categoryId, it]),
    );

    const categoriesConfig = categories
      .filter((c) => c.isActive || spentByCat.has(c.id) || lockedItemMap.has(c.id))
      .map((c) => {
        const spent = spentByCat.get(c.id) || { usd: 0, count: 0 };
        const lockedItem = lockedItemMap.get(c.id);
        const pct = locked
          ? lockedItem
            ? lockedItem.pct
            : 0
          : c.defaultBudgetPct;
        const excludeFromBudget = locked
          ? lockedItem
            ? lockedItem.excludeFromBudget
            : c.excludeFromBudget
          : c.excludeFromBudget;
        return {
          categoryId: c.id,
          categoryName: c.name,
          expenseType: c.expenseType,
          isActive: c.isActive,
          pct,
          excludeFromBudget,
          defaultBudgetPct: c.defaultBudgetPct,
          defaultExcludeFromBudget: c.excludeFromBudget,
          spentUsd: spent.usd,
          expenseCount: spent.count,
        };
      });

    const budget = computeMonthlyExpenseBudget({
      yearMonth,
      prevNetSalesUsd,
      prevProfitUsd,
      growthPct,
      manualBudgetUsd,
      categories: categoriesConfig.map((c) => ({
        categoryId: c.categoryId,
        categoryName: c.categoryName,
        expenseType: c.expenseType,
        pct: c.pct,
        excludeFromBudget: c.excludeFromBudget,
        spentUsd: c.spentUsd,
        expenseCount: c.expenseCount,
      })),
    });

    return {
      enabled,
      defaultGrowthPct,
      isLocked: !!locked,
      lockedAt: locked ? locked.lockedAt.toISOString() : null,
      lockedByName: locked?.lockedBy?.name || null,
      notes: locked?.notes || null,
      budget,
      categoriesConfig,
    };
  }

  async getDashboardBudgetSummary(yearMonth: string): Promise<DashboardExpenseBudgetSummary | null> {
    const config = await this.prisma.companyConfig.findUnique({
      where: { id: 'singleton' },
      select: { expenseBudgetEnabled: true },
    });
    if (!config?.expenseBudgetEnabled) return null;

    const view = await this.getMonthBudget(yearMonth);
    const b = view.budget;
    return {
      yearMonth: b.yearMonth,
      prevYearMonth: b.prevYearMonth,
      isLocked: view.isLocked,
      budgetUsd: b.budgetUsd,
      profitCeilingUsd: b.profitCeilingUsd,
      growthReserveUsd: b.growthReserveUsd,
      spentUsd: b.spentUsd,
      excludedSpentUsd: b.excludedSpentUsd,
      remainingBudgetUsd: b.remainingBudgetUsd,
      overBudgetUsd: b.overBudgetUsd,
      overProfitUsd: b.overProfitUsd,
      usedBudgetPct: b.usedBudgetPct,
      alertLevel: b.alertLevel,
      exceededCategoriesCount: b.exceededCategoriesCount,
    };
  }

  async updateTemplate(
    dto: UpdateBudgetTemplateDto,
    user: { id: string; role: UserRole },
  ): Promise<MonthlyExpenseBudgetView> {
    if (user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Solo ADMIN puede configurar la plantilla de presupuesto');
    }

    const categoriesInput = dto.categories || [];
    const check = validateBudgetAllocations(dto.growthPct, categoriesInput);
    if (!check.ok) {
      throw new BadRequestException(check.error);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.companyConfig.upsert({
        where: { id: 'singleton' },
        update: {
          ...(dto.enabled !== undefined ? { expenseBudgetEnabled: dto.enabled } : {}),
          expenseBudgetGrowthPct: round2(dto.growthPct),
        },
        create: {
          id: 'singleton',
          expenseBudgetEnabled: dto.enabled ?? false,
          expenseBudgetGrowthPct: round2(dto.growthPct),
        },
      });

      if (categoriesInput.length > 0) {
        for (const item of categoriesInput) {
          await tx.expenseCategory.update({
            where: { id: item.categoryId },
            data: {
              excludeFromBudget: item.excludeFromBudget,
              defaultBudgetPct: item.excludeFromBudget ? 0 : round2(item.pct),
            },
          });
        }
      }
    });

    return this.getMonthBudget();
  }

  async lockMonth(
    yearMonthParam: string,
    dto: LockMonthlyBudgetDto,
    user: { id: string; role: UserRole },
  ): Promise<MonthlyExpenseBudgetView> {
    if (user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Solo ADMIN puede fijar o ajustar el presupuesto mensual');
    }

    const yearMonth = this.resolveMonth(yearMonthParam);
    const prevYm = previousYearMonth(yearMonth);
    const check = validateBudgetAllocations(dto.growthPct, dto.categories);
    if (!check.ok) {
      throw new BadRequestException(check.error);
    }

    const existing = await this.prisma.expenseMonthlyBudget.findUnique({
      where: { yearMonth },
    });

    let prevNetSalesUsd: number;
    let prevProfitUsd: number;
    if (!existing || dto.refreshPreviousMonth) {
      const prevBounds = yearMonthBounds(prevYm);
      const prevMetrics = await this.dashboardService.getPeriodSalesAndProfit({
        gte: prevBounds.gte,
        lte: prevBounds.lte,
      });
      prevNetSalesUsd = prevMetrics.netSalesUsd;
      prevProfitUsd = prevMetrics.profitUsd;
    } else {
      prevNetSalesUsd = existing.prevNetSalesUsd;
      prevProfitUsd = existing.prevProfitUsd;
    }

    const growthPct = round2(dto.growthPct);
    const growthReserveUsd = round2(Math.max(0, prevNetSalesUsd) * (growthPct / 100));
    const calculatedBudgetUsd = round2(Math.max(0, prevProfitUsd - growthReserveUsd));
    const manualBudgetUsd =
      dto.manualBudgetUsd !== null && dto.manualBudgetUsd !== undefined
        ? round2(Math.max(0, dto.manualBudgetUsd))
        : null;

    await this.prisma.$transaction(async (tx) => {
      const saved = await tx.expenseMonthlyBudget.upsert({
        where: { yearMonth },
        update: {
          prevYearMonth: prevYm,
          prevNetSalesUsd,
          prevProfitUsd,
          growthPct,
          growthReserveUsd,
          calculatedBudgetUsd,
          manualBudgetUsd,
          notes: dto.notes?.trim() || null,
          lockedById: user.id,
          lockedAt: new Date(),
        },
        create: {
          yearMonth,
          prevYearMonth: prevYm,
          prevNetSalesUsd,
          prevProfitUsd,
          growthPct,
          growthReserveUsd,
          calculatedBudgetUsd,
          manualBudgetUsd,
          notes: dto.notes?.trim() || null,
          lockedById: user.id,
        },
      });

      await tx.expenseMonthlyBudgetItem.deleteMany({
        where: { budgetId: saved.id },
      });

      if (dto.categories.length > 0) {
        await tx.expenseMonthlyBudgetItem.createMany({
          data: dto.categories.map((c) => ({
            budgetId: saved.id,
            categoryId: c.categoryId,
            pct: c.excludeFromBudget ? 0 : round2(c.pct),
            excludeFromBudget: c.excludeFromBudget,
          })),
        });
      }
    });

    return this.getMonthBudget(yearMonth);
  }

  async unlockMonth(
    yearMonthParam: string,
    user: { id: string; role: UserRole },
  ): Promise<MonthlyExpenseBudgetView> {
    if (user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Solo ADMIN puede desbloquear un presupuesto mensual');
    }
    const yearMonth = this.resolveMonth(yearMonthParam);
    await this.prisma.expenseMonthlyBudget.deleteMany({ where: { yearMonth } });
    return this.getMonthBudget(yearMonth);
  }
}
