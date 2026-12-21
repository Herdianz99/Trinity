// Motor puro de calculo de SLA y rendimiento para Recepcion de Compras (Almacen <-> Compras).
// Sin dependencias de Prisma ni NestJS para facilitar pruebas unitarias directas.

export type ReceptionStatusValue =
  | 'IN_REVIEW'
  | 'CERTIFIED_OK'
  | 'CERTIFIED_ISSUE'
  | 'ENTERED'
  | 'CANCELLED';

export type ClaimStatusValue = 'NONE' | 'OPEN' | 'RESOLVED';

export type SlaStatus = 'OK' | 'WARNING' | 'CRITICAL' | 'OVERDUE';

export interface SlaConfig {
  warehouseCertSlaHours: number;
  purchaseEntrySlaHours: number;
}

export interface ReceptionMetricInput {
  id: string;
  status: ReceptionStatusValue;
  supplierId: string;
  supplierName: string;
  arrivedAt: Date;
  receivedById: string;
  receivedByName: string;
  certifiedAt: Date | null;
  certifiedById: string | null;
  certifiedByName: string | null;
  enteredAt: Date | null;
  enteredById: string | null;
  enteredByName: string | null;
  issueTypes: string[];
  claimStatus: ClaimStatusValue;
  claimResolvedAt: Date | null;
}

export interface ReceptionComputedMetrics {
  warehouseHours: number;
  warehouseSlaStatus: SlaStatus;
  warehouseMetSla: boolean;
  purchaseHours: number | null;
  purchaseSlaStatus: SlaStatus | null;
  purchaseMetSla: boolean | null;
  totalHours: number | null;
  /** Horas restantes del reloj activo (negativo si ya vencio). Null si ENTERED o CANCELLED. */
  remainingHours: number | null;
}

export interface WarehouseUserPerformance {
  userId: string;
  userName: string;
  certifiedCount: number;
  avgHours: number;
  metSlaCount: number;
  overdueCount: number;
  compliancePct: number;
  issueCount: number;
}

export interface BuyerUserPerformance {
  userId: string;
  userName: string;
  enteredCount: number;
  avgHours: number;
  metSlaCount: number;
  overdueCount: number;
  compliancePct: number;
}

export interface SupplierReceptionPerformance {
  supplierId: string;
  supplierName: string;
  totalReceptions: number;
  withIssueCount: number;
  issueRatePct: number;
  openClaimsCount: number;
  avgSupplierLeadDays: number | null;
}

export interface PerformanceAggregation {
  kpis: {
    totalReceptions: number;
    warehouse: {
      certifiedCount: number;
      inReviewCount: number;
      avgHours: number | null;
      metSlaCount: number;
      overdueCount: number;
      compliancePct: number | null;
    };
    purchase: {
      enteredCount: number;
      pendingEntryCount: number;
      avgHours: number | null;
      metSlaCount: number;
      overdueCount: number;
      compliancePct: number | null;
    };
    totalLeadTimeAvgHours: number | null;
    claims: {
      withIssueCount: number;
      issueRatePct: number;
      openCount: number;
      resolvedCount: number;
      avgResolutionHours: number | null;
    };
  };
  byWarehouseUser: WarehouseUserPerformance[];
  byBuyerUser: BuyerUserPerformance[];
  bySupplier: SupplierReceptionPerformance[];
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function diffHours(from: Date, to: Date): number {
  const diffMs = to.getTime() - from.getTime();
  if (diffMs <= 0) return 0;
  return round1(diffMs / 3600000);
}

export function classifySlaStatus(elapsedHours: number, slaHours: number): SlaStatus {
  const safeSla = slaHours > 0 ? slaHours : 1;
  if (elapsedHours > safeSla) return 'OVERDUE';
  const ratio = elapsedHours / safeSla;
  if (ratio >= 0.9) return 'CRITICAL';
  if (ratio >= 0.65) return 'WARNING';
  return 'OK';
}

export function computeReceptionMetrics(
  rec: ReceptionMetricInput,
  sla: SlaConfig,
  now: Date = new Date(),
): ReceptionComputedMetrics {
  const whEnd = rec.certifiedAt ?? now;
  const warehouseHours = diffHours(rec.arrivedAt, whEnd);
  const warehouseSlaStatus = classifySlaStatus(warehouseHours, sla.warehouseCertSlaHours);
  const warehouseMetSla = warehouseHours <= sla.warehouseCertSlaHours;

  let purchaseHours: number | null = null;
  let purchaseSlaStatus: SlaStatus | null = null;
  let purchaseMetSla: boolean | null = null;

  if (rec.certifiedAt && rec.status !== 'CANCELLED') {
    const purEnd = rec.enteredAt ?? now;
    purchaseHours = diffHours(rec.certifiedAt, purEnd);
    purchaseSlaStatus = classifySlaStatus(purchaseHours, sla.purchaseEntrySlaHours);
    purchaseMetSla = purchaseHours <= sla.purchaseEntrySlaHours;
  }

  const totalHours =
    rec.status === 'ENTERED' && rec.enteredAt
      ? diffHours(rec.arrivedAt, rec.enteredAt)
      : null;

  let remainingHours: number | null = null;
  if (rec.status === 'IN_REVIEW') {
    remainingHours = round1(sla.warehouseCertSlaHours - warehouseHours);
  } else if (
    (rec.status === 'CERTIFIED_OK' || rec.status === 'CERTIFIED_ISSUE') &&
    purchaseHours !== null
  ) {
    remainingHours = round1(sla.purchaseEntrySlaHours - purchaseHours);
  }

  return {
    warehouseHours,
    warehouseSlaStatus,
    warehouseMetSla,
    purchaseHours,
    purchaseSlaStatus,
    purchaseMetSla,
    totalHours,
    remainingHours,
  };
}

export function aggregatePerformance(
  receptions: ReceptionMetricInput[],
  supplierLeadDaysByReceptionId: Map<string, number>,
  sla: SlaConfig,
  now: Date = new Date(),
): PerformanceAggregation {
  const valid = receptions.filter((r) => r.status !== 'CANCELLED');

  let whCertifiedCount = 0;
  let whInReviewCount = 0;
  let whHoursSum = 0;
  let whMetSlaCount = 0;
  let whOverdueCount = 0;

  let purEnteredCount = 0;
  let purPendingEntryCount = 0;
  let purHoursSum = 0;
  let purMetSlaCount = 0;
  let purOverdueCount = 0;

  let totalLeadHoursSum = 0;
  let totalLeadCount = 0;

  let withIssueCount = 0;
  let openClaimsCount = 0;
  let resolvedClaimsCount = 0;
  let claimResHoursSum = 0;

  const whUsers = new Map<
    string,
    {
      userId: string;
      userName: string;
      certifiedCount: number;
      hoursSum: number;
      metSlaCount: number;
      overdueCount: number;
      issueCount: number;
    }
  >();

  const buyerUsers = new Map<
    string,
    {
      userId: string;
      userName: string;
      enteredCount: number;
      hoursSum: number;
      metSlaCount: number;
      overdueCount: number;
    }
  >();

  const suppliers = new Map<
    string,
    {
      supplierId: string;
      supplierName: string;
      totalReceptions: number;
      withIssueCount: number;
      openClaimsCount: number;
      leadDaysSum: number;
      leadDaysCount: number;
    }
  >();

  for (const r of valid) {
    const m = computeReceptionMetrics(r, sla, now);
    const hasIssue = r.issueTypes.length > 0 || r.claimStatus !== 'NONE';

    if (hasIssue) withIssueCount++;
    if (r.claimStatus === 'OPEN') openClaimsCount++;
    if (r.claimStatus === 'RESOLVED' && r.certifiedAt && r.claimResolvedAt) {
      resolvedClaimsCount++;
      claimResHoursSum += diffHours(r.certifiedAt, r.claimResolvedAt);
    }

    // Almacen
    if (r.certifiedAt) {
      whCertifiedCount++;
      whHoursSum += m.warehouseHours;
      if (m.warehouseMetSla) whMetSlaCount++;
      else whOverdueCount++;

      if (r.certifiedById) {
        const cur = whUsers.get(r.certifiedById) ?? {
          userId: r.certifiedById,
          userName: r.certifiedByName || 'Sin nombre',
          certifiedCount: 0,
          hoursSum: 0,
          metSlaCount: 0,
          overdueCount: 0,
          issueCount: 0,
        };
        cur.certifiedCount++;
        cur.hoursSum += m.warehouseHours;
        if (m.warehouseMetSla) cur.metSlaCount++;
        else cur.overdueCount++;
        if (hasIssue) cur.issueCount++;
        whUsers.set(r.certifiedById, cur);
      }
    } else if (r.status === 'IN_REVIEW') {
      whInReviewCount++;
      if (!m.warehouseMetSla) whOverdueCount++;
    }

    // Compras
    if (r.status === 'ENTERED' && r.enteredAt && m.purchaseHours !== null) {
      purEnteredCount++;
      purHoursSum += m.purchaseHours;
      if (m.purchaseMetSla) purMetSlaCount++;
      else purOverdueCount++;

      if (m.totalHours !== null) {
        totalLeadHoursSum += m.totalHours;
        totalLeadCount++;
      }

      if (r.enteredById) {
        const cur = buyerUsers.get(r.enteredById) ?? {
          userId: r.enteredById,
          userName: r.enteredByName || 'Sin nombre',
          enteredCount: 0,
          hoursSum: 0,
          metSlaCount: 0,
          overdueCount: 0,
        };
        cur.enteredCount++;
        cur.hoursSum += m.purchaseHours;
        if (m.purchaseMetSla) cur.metSlaCount++;
        else cur.overdueCount++;
        buyerUsers.set(r.enteredById, cur);
      }
    } else if (r.status === 'CERTIFIED_OK' || r.status === 'CERTIFIED_ISSUE') {
      purPendingEntryCount++;
      if (m.purchaseMetSla === false) purOverdueCount++;
    }

    // Proveedor
    const sup = suppliers.get(r.supplierId) ?? {
      supplierId: r.supplierId,
      supplierName: r.supplierName,
      totalReceptions: 0,
      withIssueCount: 0,
      openClaimsCount: 0,
      leadDaysSum: 0,
      leadDaysCount: 0,
    };
    sup.totalReceptions++;
    if (hasIssue) sup.withIssueCount++;
    if (r.claimStatus === 'OPEN') sup.openClaimsCount++;
    const leadDays = supplierLeadDaysByReceptionId.get(r.id);
    if (leadDays !== undefined && leadDays >= 0) {
      sup.leadDaysSum += leadDays;
      sup.leadDaysCount++;
    }
    suppliers.set(r.supplierId, sup);
  }

  const whEvaluable = whMetSlaCount + whOverdueCount;
  const purEvaluable = purMetSlaCount + purOverdueCount;

  return {
    kpis: {
      totalReceptions: valid.length,
      warehouse: {
        certifiedCount: whCertifiedCount,
        inReviewCount: whInReviewCount,
        avgHours: whCertifiedCount > 0 ? round1(whHoursSum / whCertifiedCount) : null,
        metSlaCount: whMetSlaCount,
        overdueCount: whOverdueCount,
        compliancePct: whEvaluable > 0 ? round1((whMetSlaCount / whEvaluable) * 100) : null,
      },
      purchase: {
        enteredCount: purEnteredCount,
        pendingEntryCount: purPendingEntryCount,
        avgHours: purEnteredCount > 0 ? round1(purHoursSum / purEnteredCount) : null,
        metSlaCount: purMetSlaCount,
        overdueCount: purOverdueCount,
        compliancePct: purEvaluable > 0 ? round1((purMetSlaCount / purEvaluable) * 100) : null,
      },
      totalLeadTimeAvgHours: totalLeadCount > 0 ? round1(totalLeadHoursSum / totalLeadCount) : null,
      claims: {
        withIssueCount,
        issueRatePct: valid.length > 0 ? round1((withIssueCount / valid.length) * 100) : 0,
        openCount: openClaimsCount,
        resolvedCount: resolvedClaimsCount,
        avgResolutionHours:
          resolvedClaimsCount > 0 ? round1(claimResHoursSum / resolvedClaimsCount) : null,
      },
    },
    byWarehouseUser: Array.from(whUsers.values())
      .map((u) => ({
        userId: u.userId,
        userName: u.userName,
        certifiedCount: u.certifiedCount,
        avgHours: round1(u.hoursSum / u.certifiedCount),
        metSlaCount: u.metSlaCount,
        overdueCount: u.overdueCount,
        compliancePct: round1((u.metSlaCount / u.certifiedCount) * 100),
        issueCount: u.issueCount,
      }))
      .sort((a, b) => b.certifiedCount - a.certifiedCount || a.avgHours - b.avgHours),
    byBuyerUser: Array.from(buyerUsers.values())
      .map((u) => ({
        userId: u.userId,
        userName: u.userName,
        enteredCount: u.enteredCount,
        avgHours: round1(u.hoursSum / u.enteredCount),
        metSlaCount: u.metSlaCount,
        overdueCount: u.overdueCount,
        compliancePct: round1((u.metSlaCount / u.enteredCount) * 100),
      }))
      .sort((a, b) => b.enteredCount - a.enteredCount || a.avgHours - b.avgHours),
    bySupplier: Array.from(suppliers.values())
      .map((s) => ({
        supplierId: s.supplierId,
        supplierName: s.supplierName,
        totalReceptions: s.totalReceptions,
        withIssueCount: s.withIssueCount,
        issueRatePct: round1((s.withIssueCount / s.totalReceptions) * 100),
        openClaimsCount: s.openClaimsCount,
        avgSupplierLeadDays:
          s.leadDaysCount > 0 ? round1(s.leadDaysSum / s.leadDaysCount) : null,
      }))
      .sort((a, b) => b.withIssueCount - a.withIssueCount || b.totalReceptions - a.totalReceptions),
  };
}
