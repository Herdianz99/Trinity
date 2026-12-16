import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { ComboBenefitType, IvaType, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { caracasDateKey } from '../../common/timezone';
import { resolveBregaPct, effectiveCost, round2 } from '../../common/pricing';
import { buildCategoryBregaMap } from '../../common/category-brega';
import {
  ComboRule,
  ComboMarginResult,
  ComboMarginStatus,
  computeComboMargin,
} from './combo-engine';
import { CreateComboDto } from './dto/create-combo.dto';
import { UpdateComboDto } from './dto/update-combo.dto';
import { QueryCombosDto, PreviewComboMarginDto } from './dto/query-combos.dto';

const IVA_RATES: Record<string, number> = {
  EXEMPT: 0,
  REDUCED: 0.08,
  GENERAL: 0.16,
  SPECIAL: 0.31,
};

export type ComboComputedStatus = 'ACTIVE' | 'SCHEDULED' | 'EXPIRED' | 'PAUSED';

export interface PosRewardProduct {
  id: string;
  code: string;
  supplierRef: string | null;
  name: string;
  priceDetal: number;
  priceMayor: number;
  ivaType: IvaType;
  bregaApplies: boolean;
  costUsd: number;
  gananciaPct: number;
  gananciaMayorPct: number;
  manualPrice: boolean;
  categoryId: string | null;
  brandId: string | null;
  isService: boolean;
  stock: number;
}

export interface ActiveCombosForPosResponse {
  enabled: boolean;
  combos: ComboRule[];
  categoryParents: Record<string, string | null>;
  rewardProducts: Record<string, PosRewardProduct>;
  categoryNames: Record<string, string>;
  brandNames: Record<string, string>;
}

export interface MarginProductSample {
  id: string;
  code: string;
  name: string;
  priceDetal: number;
  costUsd: number;
  effectiveCostUsd: number;
  bregaPct: number;
  ivaType: IvaType;
  promoPriceWithIva?: number;
}

export interface ComboMarginPreviewResponse {
  margin: ComboMarginResult | null;
  triggerSample: MarginProductSample | null;
  rewardSample: MarginProductSample | null;
  warning?: string;
}

interface ValidatedComboData {
  name: string;
  promoText: string | null;
  isActive: boolean;
  triggerProductIds: string[];
  triggerCategoryId: string | null;
  triggerBrandId: string | null;
  triggerMinQty: number;
  rewardProductIds: string[];
  rewardCategoryId: string | null;
  rewardBrandId: string | null;
  rewardQty: number;
  benefitType: ComboBenefitType;
  benefitValue: number;
  startsAt: Date | null;
  endsAt: Date | null;
  priority: number;
  maxApplicationsPerInvoice: number | null;
  maxTotalUses: number | null;
  cashOnly: boolean;
  excludeGroupCompanies: boolean;
}

interface MarginCandidateProduct {
  id: string;
  code: string;
  name: string;
  categoryId: string | null;
  brandId: string | null;
  costUsd: number;
  priceDetal: number;
  ivaType: IvaType;
  bregaApplies: boolean;
}

interface ComboUsageMetrics {
  invoicesCount: number;
  totalSavingsUsd: number;
  totalRewardRevenueUsd: number;
}

@Injectable()
export class CombosService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Parsea una fecha date-only ('YYYY-MM-DD' o ISO medianoche UTC) a Date UTC medianoche
   * sin depender de la zona horaria del servidor y sin usar setUTCHours.
   */
  parseDateOnly(ymd: string | Date | null | undefined): Date | null {
    if (ymd === null || ymd === undefined) return null;
    if (ymd instanceof Date) {
      if (Number.isNaN(ymd.getTime())) {
        throw new BadRequestException('Fecha inválida');
      }
      const iso = ymd.toISOString().slice(0, 10);
      return new Date(`${iso}T00:00:00.000Z`);
    }
    const trimmed = String(ymd).trim();
    if (!trimmed) return null;
    const match = trimmed.match(/^(\d{4}-\d{2}-\d{2})(?:T00:00:00(?:\.000)?Z)?$/);
    if (!match) {
      throw new BadRequestException(`Fecha inválida "${trimmed}". Debe tener formato YYYY-MM-DD.`);
    }
    const datePart = match[1];
    const parsed = new Date(`${datePart}T00:00:00.000Z`);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== datePart) {
      throw new BadRequestException(`Fecha calendario inválida "${datePart}".`);
    }
    return parsed;
  }

  /**
   * Construye el mapa categoryId -> parentId para matching jerárquico de categorías.
   */
  async getCategoryParentMap(): Promise<Map<string, string | null>> {
    const cats = await this.prisma.category.findMany({
      select: { id: true, parentId: true },
    });
    return new Map(cats.map((c) => [c.id, c.parentId]));
  }

  /**
   * Expande una categoría padre a un arreglo que la incluye junto a todas sus subcategorías descendientes.
   */
  expandCategoryDescendants(
    categoryId: string,
    parentMap: Map<string, string | null>,
  ): string[] {
    const childrenMap = new Map<string, string[]>();
    for (const [id, parentId] of parentMap.entries()) {
      if (!parentId) continue;
      const list = childrenMap.get(parentId) ?? [];
      list.push(id);
      childrenMap.set(parentId, list);
    }
    const visited = new Set<string>();
    const queue: string[] = [categoryId];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      if (visited.has(cur)) continue;
      visited.add(cur);
      const children = childrenMap.get(cur);
      if (children) {
        for (const childId of children) {
          if (!visited.has(childId)) queue.push(childId);
        }
      }
    }
    return Array.from(visited);
  }

  private cleanIdList(ids?: string[] | null): string[] {
    if (!Array.isArray(ids)) return [];
    const seen = new Set<string>();
    const out: string[] = [];
    for (const raw of ids) {
      const id = String(raw || '').trim();
      if (id && !seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    }
    return out;
  }

  private cleanNullableId(id?: string | null): string | null {
    if (id === null || id === undefined) return null;
    const trimmed = String(id).trim();
    return trimmed || null;
  }

  private validateComboData(input: {
    name: string;
    promoText?: string | null;
    isActive?: boolean;
    triggerProductIds?: string[];
    triggerCategoryId?: string | null;
    triggerBrandId?: string | null;
    triggerMinQty: number;
    rewardProductIds?: string[];
    rewardCategoryId?: string | null;
    rewardBrandId?: string | null;
    rewardQty: number;
    benefitType: ComboBenefitType;
    benefitValue: number;
    startsAt?: string | Date | null;
    endsAt?: string | Date | null;
    priority?: number;
    maxApplicationsPerInvoice?: number | null;
    maxTotalUses?: number | null;
    cashOnly?: boolean;
    excludeGroupCompanies?: boolean;
  }): ValidatedComboData {
    const name = String(input.name || '').trim();
    if (name.length < 2) {
      throw new BadRequestException('El nombre del combo debe tener al menos 2 caracteres.');
    }

    const promoText = input.promoText ? String(input.promoText).trim() || null : null;

    const triggerProductIds = this.cleanIdList(input.triggerProductIds);
    let triggerCategoryId = this.cleanNullableId(input.triggerCategoryId);
    let triggerBrandId = this.cleanNullableId(input.triggerBrandId);
    if (triggerProductIds.length > 0) {
      triggerCategoryId = null;
      triggerBrandId = null;
    }
    if (triggerProductIds.length === 0 && !triggerCategoryId && !triggerBrandId) {
      throw new BadRequestException(
        'El detonante debe definir al menos un producto, una categoría o una marca.',
      );
    }

    const rewardProductIds = this.cleanIdList(input.rewardProductIds);
    let rewardCategoryId = this.cleanNullableId(input.rewardCategoryId);
    let rewardBrandId = this.cleanNullableId(input.rewardBrandId);
    if (rewardProductIds.length > 0) {
      rewardCategoryId = null;
      rewardBrandId = null;
    }
    if (rewardProductIds.length === 0 && !rewardCategoryId && !rewardBrandId) {
      throw new BadRequestException(
        'El beneficio debe definir al menos un producto, una categoría o una marca.',
      );
    }

    const triggerMinQty = Number(input.triggerMinQty);
    if (!Number.isFinite(triggerMinQty) || triggerMinQty <= 0) {
      throw new BadRequestException('La cantidad mínima del detonante debe ser mayor a 0.');
    }

    const rewardQty = Number(input.rewardQty);
    if (!Number.isFinite(rewardQty) || rewardQty <= 0) {
      throw new BadRequestException('La cantidad de beneficio por combo debe ser mayor a 0.');
    }

    const benefitType = input.benefitType;
    const benefitValue = Number(input.benefitValue);
    if (!Number.isFinite(benefitValue)) {
      throw new BadRequestException('El valor del beneficio es inválido.');
    }
    if (benefitType === 'FIXED_PRICE') {
      if (benefitValue < 0.01) {
        throw new BadRequestException(
          'El precio promocional debe ser al menos $0,01 (la máquina fiscal rechaza líneas en $0,00).',
        );
      }
    } else if (benefitType === 'DISCOUNT_PCT') {
      if (benefitValue <= 0 || benefitValue > 90) {
        throw new BadRequestException(
          'El porcentaje de descuento debe ser mayor a 0% y como máximo 90%.',
        );
      }
    } else {
      throw new BadRequestException('Tipo de beneficio inválido.');
    }

    const startsAt = this.parseDateOnly(input.startsAt);
    const endsAt = this.parseDateOnly(input.endsAt);
    if (startsAt && endsAt && endsAt.getTime() < startsAt.getTime()) {
      throw new BadRequestException(
        'La fecha de fin no puede ser anterior a la fecha de inicio.',
      );
    }

    const priority = input.priority !== undefined && input.priority !== null
      ? Math.trunc(Number(input.priority))
      : 0;
    if (!Number.isFinite(priority)) {
      throw new BadRequestException('La prioridad debe ser un número entero.');
    }

    const maxApplicationsPerInvoice =
      input.maxApplicationsPerInvoice === null || input.maxApplicationsPerInvoice === undefined
        ? null
        : Math.trunc(Number(input.maxApplicationsPerInvoice));
    if (
      maxApplicationsPerInvoice !== null &&
      (!Number.isFinite(maxApplicationsPerInvoice) || maxApplicationsPerInvoice < 1)
    ) {
      throw new BadRequestException(
        'El máximo de aplicaciones por factura debe ser un entero mayor o igual a 1.',
      );
    }

    const maxTotalUses =
      input.maxTotalUses === null || input.maxTotalUses === undefined
        ? null
        : Math.trunc(Number(input.maxTotalUses));
    if (maxTotalUses !== null && (!Number.isFinite(maxTotalUses) || maxTotalUses < 1)) {
      throw new BadRequestException(
        'El cupo máximo global debe ser un entero mayor o igual a 1.',
      );
    }

    return {
      name,
      promoText,
      isActive: input.isActive ?? true,
      triggerProductIds,
      triggerCategoryId,
      triggerBrandId,
      triggerMinQty,
      rewardProductIds,
      rewardCategoryId,
      rewardBrandId,
      rewardQty,
      benefitType,
      benefitValue: round2(benefitValue),
      startsAt,
      endsAt,
      priority,
      maxApplicationsPerInvoice,
      maxTotalUses,
      cashOnly: input.cashOnly ?? false,
      excludeGroupCompanies: input.excludeGroupCompanies ?? true,
    };
  }

  private computeStatus(
    combo: {
      isActive: boolean;
      startsAt: Date | null;
      endsAt: Date | null;
      maxTotalUses: number | null;
      usedCount: number;
    },
    todayKey: Date,
  ): ComboComputedStatus {
    if (!combo.isActive) return 'PAUSED';
    const todayMs = Date.UTC(
      todayKey.getUTCFullYear(),
      todayKey.getUTCMonth(),
      todayKey.getUTCDate(),
    );
    if (combo.startsAt) {
      const startMs = Date.UTC(
        combo.startsAt.getUTCFullYear(),
        combo.startsAt.getUTCMonth(),
        combo.startsAt.getUTCDate(),
      );
      if (todayMs < startMs) return 'SCHEDULED';
    }
    if (combo.endsAt) {
      const endMs = Date.UTC(
        combo.endsAt.getUTCFullYear(),
        combo.endsAt.getUTCMonth(),
        combo.endsAt.getUTCDate(),
      );
      if (todayMs > endMs) return 'EXPIRED';
    }
    if (combo.maxTotalUses !== null && combo.usedCount >= combo.maxTotalUses) {
      return 'EXPIRED';
    }
    return 'ACTIVE';
  }

  private toComboRule(row: {
    id: string;
    name: string;
    promoText: string | null;
    isActive: boolean;
    triggerProductIds: string[];
    triggerCategoryId: string | null;
    triggerBrandId: string | null;
    triggerMinQty: number;
    rewardProductIds: string[];
    rewardCategoryId: string | null;
    rewardBrandId: string | null;
    rewardQty: number;
    benefitType: ComboBenefitType;
    benefitValue: number;
    startsAt: Date | null;
    endsAt: Date | null;
    priority: number;
    maxApplicationsPerInvoice: number | null;
    maxTotalUses: number | null;
    usedCount: number;
    cashOnly: boolean;
    excludeGroupCompanies: boolean;
    createdAt: Date;
  }): ComboRule {
    return {
      id: row.id,
      name: row.name,
      promoText: row.promoText,
      isActive: row.isActive,
      triggerProductIds: row.triggerProductIds,
      triggerCategoryId: row.triggerCategoryId,
      triggerBrandId: row.triggerBrandId,
      triggerMinQty: row.triggerMinQty,
      rewardProductIds: row.rewardProductIds,
      rewardCategoryId: row.rewardCategoryId,
      rewardBrandId: row.rewardBrandId,
      rewardQty: row.rewardQty,
      benefitType: row.benefitType,
      benefitValue: row.benefitValue,
      startsAt: row.startsAt,
      endsAt: row.endsAt,
      priority: row.priority,
      maxApplicationsPerInvoice: row.maxApplicationsPerInvoice,
      maxTotalUses: row.maxTotalUses,
      usedCount: row.usedCount,
      cashOnly: row.cashOnly,
      excludeGroupCompanies: row.excludeGroupCompanies,
      createdAt: row.createdAt,
    };
  }

  /**
   * Devuelve las reglas activas vigentes hoy (fecha Caracas) y el mapa de categorías padre,
   * listas para pasar a evaluateCombos() en InvoicesService y POS.
   */
  async getActiveRulesForEvaluation(): Promise<{
    combos: ComboRule[];
    categoryParentMap: Map<string, string | null>;
  }> {
    const todayKey = caracasDateKey();
    const [rows, categoryParentMap] = await Promise.all([
      this.prisma.combo.findMany({
        where: {
          isActive: true,
          AND: [
            { OR: [{ startsAt: null }, { startsAt: { lte: todayKey } }] },
            { OR: [{ endsAt: null }, { endsAt: { gte: todayKey } }] },
          ],
        },
        orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
      }),
      this.getCategoryParentMap(),
    ]);

    const combos = rows
      .filter((r) => r.maxTotalUses === null || r.usedCount < r.maxTotalUses)
      .map((r) => this.toComboRule(r));

    return { combos, categoryParentMap };
  }

  /**
   * Payload ligero para el POS: verifica CompanyConfig.combosEnabled y devuelve combos activos
   * vigentes hoy, jerarquía de categorías, catálogo mínimo de rewardProducts con stock vendible
   * (countsForSale !== false menos reservado en facturas PENDING), y nombres de categorías/marcas.
   */
  async getActiveForPos(): Promise<ActiveCombosForPosResponse> {
    const config = await this.prisma.companyConfig.findUnique({
      where: { id: 'singleton' },
      select: { combosEnabled: true },
    });

    if (!config?.combosEnabled) {
      return {
        enabled: false,
        combos: [],
        categoryParents: {},
        rewardProducts: {},
        categoryNames: {},
        brandNames: {},
      };
    }

    const { combos, categoryParentMap } = await this.getActiveRulesForEvaluation();
    const categoryParents: Record<string, string | null> = Object.fromEntries(
      categoryParentMap.entries(),
    );

    const rewardIdSet = new Set<string>();
    const categoryIdSet = new Set<string>();
    const brandIdSet = new Set<string>();

    for (const c of combos) {
      for (const pid of c.rewardProductIds) rewardIdSet.add(pid);
      if (c.triggerCategoryId) categoryIdSet.add(c.triggerCategoryId);
      if (c.rewardCategoryId) categoryIdSet.add(c.rewardCategoryId);
      if (c.triggerBrandId) brandIdSet.add(c.triggerBrandId);
      if (c.rewardBrandId) brandIdSet.add(c.rewardBrandId);
    }

    const rewardIds = Array.from(rewardIdSet);
    const categoryIds = Array.from(categoryIdSet);
    const brandIds = Array.from(brandIdSet);

    const [products, reservedRows, categories, brands] = await Promise.all([
      rewardIds.length > 0
        ? this.prisma.product.findMany({
            where: {
              id: { in: rewardIds },
              isActive: true,
              saleBlocked: false,
            },
            select: {
              id: true,
              code: true,
              supplierRef: true,
              name: true,
              priceDetal: true,
              priceMayor: true,
              ivaType: true,
              bregaApplies: true,
              costUsd: true,
              gananciaPct: true,
              gananciaMayorPct: true,
              manualPrice: true,
              categoryId: true,
              brandId: true,
              isService: true,
              stock: {
                where: { warehouse: { countsForSale: true } },
                select: { quantity: true },
              },
            },
          })
        : Promise.resolve([]),
      rewardIds.length > 0
        ? this.prisma.invoiceItem.groupBy({
            by: ['productId'],
            where: {
              productId: { in: rewardIds },
              invoice: { status: 'PENDING' },
            },
            _sum: { quantity: true },
          })
        : Promise.resolve([]),
      categoryIds.length > 0
        ? this.prisma.category.findMany({
            where: { id: { in: categoryIds } },
            select: { id: true, name: true },
          })
        : Promise.resolve([]),
      brandIds.length > 0
        ? this.prisma.brand.findMany({
            where: { id: { in: brandIds } },
            select: { id: true, name: true },
          })
        : Promise.resolve([]),
    ]);

    const reservedMap = new Map<string, number>();
    for (const r of reservedRows) {
      reservedMap.set(r.productId, r._sum.quantity || 0);
    }

    const rewardProducts: Record<string, PosRewardProduct> = {};
    for (const p of products) {
      const rawStock = p.stock.reduce((sum, s) => sum + (s.quantity || 0), 0);
      const reserved = reservedMap.get(p.id) || 0;
      const sellable = p.isService ? 0 : Math.max(0, round2(rawStock - reserved));
      rewardProducts[p.id] = {
        id: p.id,
        code: p.code,
        supplierRef: p.supplierRef ?? null,
        name: p.name,
        priceDetal: p.priceDetal,
        priceMayor: p.priceMayor,
        ivaType: p.ivaType,
        bregaApplies: p.bregaApplies,
        costUsd: p.costUsd,
        gananciaPct: p.gananciaPct,
        gananciaMayorPct: p.gananciaMayorPct,
        manualPrice: p.manualPrice,
        categoryId: p.categoryId,
        brandId: p.brandId,
        isService: p.isService,
        stock: sellable,
      };
    }

    const categoryNames: Record<string, string> = {};
    for (const cat of categories) categoryNames[cat.id] = cat.name;

    const brandNames: Record<string, string> = {};
    for (const br of brands) brandNames[br.id] = br.name;

    return {
      enabled: true,
      combos,
      categoryParents,
      rewardProducts,
      categoryNames,
      brandNames,
    };
  }

  private categoryMatchesInMap(
    itemCategoryId: string | null,
    targetCategoryId: string,
    parentMap: Map<string, string | null>,
  ): boolean {
    if (!itemCategoryId) return false;
    let cur: string | null | undefined = itemCategoryId;
    const seen = new Set<string>();
    while (cur && !seen.has(cur)) {
      if (cur === targetCategoryId) return true;
      seen.add(cur);
      cur = parentMap.get(cur) ?? null;
    }
    return false;
  }

  private matchesSideCriteria(
    product: { id: string; categoryId: string | null; brandId: string | null },
    productIds: string[],
    categoryId: string | null,
    brandId: string | null,
    parentMap: Map<string, string | null>,
  ): boolean {
    if (productIds.length > 0) {
      return productIds.includes(product.id);
    }
    if (!categoryId && !brandId) return false;
    if (categoryId && !this.categoryMatchesInMap(product.categoryId, categoryId, parentMap)) {
      return false;
    }
    if (brandId && product.brandId !== brandId) return false;
    return true;
  }

  private computePromoUnitPrice(
    priceDetal: number,
    benefitType: ComboBenefitType,
    benefitValue: number,
  ): number {
    const raw =
      benefitType === 'FIXED_PRICE'
        ? round2(benefitValue)
        : round2(priceDetal * (1 - benefitValue / 100));
    return Math.max(0.01, raw);
  }

  private evaluateWorstCaseMargin(
    spec: {
      triggerProductIds: string[];
      triggerCategoryId: string | null;
      triggerBrandId: string | null;
      triggerMinQty: number;
      rewardProductIds: string[];
      rewardCategoryId: string | null;
      rewardBrandId: string | null;
      rewardQty: number;
      benefitType: ComboBenefitType;
      benefitValue: number;
    },
    activeProducts: MarginCandidateProduct[],
    categoryParentMap: Map<string, string | null>,
    catBregaMap: Map<string, number>,
    bregaGlobalPct: number,
  ): ComboMarginPreviewResponse {
    const enrich = (p: MarginCandidateProduct) => {
      const catBrega = p.categoryId ? (catBregaMap.get(p.categoryId) ?? 0) : 0;
      const bregaPct = resolveBregaPct({
        bregaApplies: p.bregaApplies,
        categoryBregaPct: catBrega,
        bregaGlobalPct,
      });
      const effCost = effectiveCost(p.costUsd, bregaPct);
      const ivaRate = IVA_RATES[p.ivaType] ?? 0;
      return { p, bregaPct, effCost, ivaRate };
    };

    const toSample = (
      e: ReturnType<typeof enrich>,
      promoPriceWithIva?: number,
    ): MarginProductSample => ({
      id: e.p.id,
      code: e.p.code,
      name: e.p.name,
      priceDetal: e.p.priceDetal,
      costUsd: e.p.costUsd,
      effectiveCostUsd: round2(e.effCost),
      bregaPct: e.bregaPct,
      ivaType: e.p.ivaType,
      ...(promoPriceWithIva !== undefined ? { promoPriceWithIva } : {}),
    });

    const trigMatches = activeProducts
      .filter(
        (p) =>
          p.priceDetal > 0 &&
          this.matchesSideCriteria(
            p,
            spec.triggerProductIds,
            spec.triggerCategoryId,
            spec.triggerBrandId,
            categoryParentMap,
          ),
      )
      .map(enrich);

    const rewMatchesAll = activeProducts
      .filter(
        (p) =>
          p.priceDetal > 0 &&
          this.matchesSideCriteria(
            p,
            spec.rewardProductIds,
            spec.rewardCategoryId,
            spec.rewardBrandId,
            categoryParentMap,
          ),
      )
      .map((p) => {
        const e = enrich(p);
        const promo = this.computePromoUnitPrice(
          p.priceDetal,
          spec.benefitType,
          spec.benefitValue,
        );
        return { ...e, promo };
      });

    if (trigMatches.length === 0 || rewMatchesAll.length === 0) {
      const missing: string[] = [];
      if (trigMatches.length === 0) missing.push('el detonante');
      if (rewMatchesAll.length === 0) missing.push('el beneficio');
      return {
        margin: null,
        triggerSample: trigMatches[0] ? toSample(trigMatches[0]) : null,
        rewardSample: rewMatchesAll[0]
          ? toSample(rewMatchesAll[0], rewMatchesAll[0].promo)
          : null,
        warning: `No se encontraron productos activos con precio para ${missing.join(' y ')}.`,
      };
    }

    const qualifyingRewards = rewMatchesAll.filter(
      (r) => r.promo < r.p.priceDetal - 0.001,
    );

    if (qualifyingRewards.length === 0) {
      const cheapestRew = [...rewMatchesAll].sort(
        (a, b) => a.p.priceDetal - b.p.priceDetal,
      )[0];
      const cheapestTrig = [...trigMatches].sort(
        (a, b) => a.p.priceDetal - b.p.priceDetal,
      )[0];
      return {
        margin: null,
        triggerSample: toSample(cheapestTrig),
        rewardSample: toSample(cheapestRew, cheapestRew.promo),
        warning:
          'El precio promocional es igual o mayor al precio detal de los productos beneficio; el combo no aplicará descuento.',
      };
    }

    // Seleccionar candidatos de peor caso (menor utilidad unitaria fiscal y menor margen % unitario)
    // para evaluar en O(N + M) sin perder el mínimo global del par combinado.
    let worstTrigByProfit = trigMatches[0];
    let worstTrigByMargin = trigMatches[0];
    let minTrigProfit = Infinity;
    let minTrigMargin = Infinity;

    for (const t of trigMatches) {
      const net = t.p.priceDetal / (1 + t.ivaRate);
      const profit = net - t.effCost;
      const margin = net > 0 ? profit / net : -Infinity;
      if (
        profit < minTrigProfit - 1e-9 ||
        (Math.abs(profit - minTrigProfit) <= 1e-9 &&
          t.p.priceDetal < worstTrigByProfit.p.priceDetal)
      ) {
        minTrigProfit = profit;
        worstTrigByProfit = t;
      }
      if (
        margin < minTrigMargin - 1e-9 ||
        (Math.abs(margin - minTrigMargin) <= 1e-9 &&
          t.p.priceDetal < worstTrigByMargin.p.priceDetal)
      ) {
        minTrigMargin = margin;
        worstTrigByMargin = t;
      }
    }

    let worstRewByProfit = qualifyingRewards[0];
    let worstRewByMargin = qualifyingRewards[0];
    let minRewProfit = Infinity;
    let minRewMargin = Infinity;

    for (const r of qualifyingRewards) {
      const net = r.promo / (1 + r.ivaRate);
      const profit = net - r.effCost;
      const margin = net > 0 ? profit / net : -Infinity;
      if (
        profit < minRewProfit - 1e-9 ||
        (Math.abs(profit - minRewProfit) <= 1e-9 &&
          r.p.priceDetal < worstRewByProfit.p.priceDetal)
      ) {
        minRewProfit = profit;
        worstRewByProfit = r;
      }
      if (
        margin < minRewMargin - 1e-9 ||
        (Math.abs(margin - minRewMargin) <= 1e-9 &&
          r.p.priceDetal < worstRewByMargin.p.priceDetal)
      ) {
        minRewMargin = margin;
        worstRewByMargin = r;
      }
    }

    const trigCandidates =
      worstTrigByProfit.p.id === worstTrigByMargin.p.id
        ? [worstTrigByProfit]
        : [worstTrigByProfit, worstTrigByMargin];
    const rewCandidates =
      worstRewByProfit.p.id === worstRewByMargin.p.id
        ? [worstRewByProfit]
        : [worstRewByProfit, worstRewByMargin];

    let worstResult: {
      margin: ComboMarginResult;
      trig: (typeof trigMatches)[number];
      rew: (typeof qualifyingRewards)[number];
    } | null = null;

    for (const trig of trigCandidates) {
      for (const rew of rewCandidates) {
        const margin = computeComboMargin({
          triggerPriceWithIva: trig.p.priceDetal,
          triggerIvaRate: trig.ivaRate,
          triggerEffectiveCostUsd: trig.effCost,
          triggerMinQty: spec.triggerMinQty,
          rewardOriginalPriceWithIva: rew.p.priceDetal,
          rewardPromoPriceWithIva: rew.promo,
          rewardIvaRate: rew.ivaRate,
          rewardEffectiveCostUsd: rew.effCost,
          rewardQty: spec.rewardQty,
        });

        if (
          !worstResult ||
          margin.fiscalMarginPct < worstResult.margin.fiscalMarginPct - 1e-9 ||
          (Math.abs(margin.fiscalMarginPct - worstResult.margin.fiscalMarginPct) <= 1e-9 &&
            margin.fiscalProfitUsd < worstResult.margin.fiscalProfitUsd)
        ) {
          worstResult = { margin, trig, rew };
        }
      }
    }

    const warning =
      qualifyingRewards.length < rewMatchesAll.length
        ? `${rewMatchesAll.length - qualifyingRewards.length} producto(s) del grupo beneficio tienen precio detal menor o igual al promocional y no recibirán descuento.`
        : undefined;

    return {
      margin: worstResult!.margin,
      triggerSample: toSample(worstResult!.trig),
      rewardSample: toSample(worstResult!.rew, worstResult!.rew.promo),
      ...(warning ? { warning } : {}),
    };
  }

  private async loadUsageMetrics(
    comboIds: string[],
  ): Promise<Map<string, ComboUsageMetrics>> {
    const metricsMap = new Map<string, ComboUsageMetrics>();
    if (comboIds.length === 0) return metricsMap;

    const items = await this.prisma.invoiceItem.findMany({
      where: {
        comboId: { in: comboIds },
        comboRole: 'REWARD',
        invoice: { status: { in: ['PAID', 'PARTIAL_RETURN'] } },
      },
      select: {
        comboId: true,
        invoiceId: true,
        quantity: true,
        returnedQty: true,
        unitPrice: true,
        comboOriginalPriceUsd: true,
      },
    });

    const acc = new Map<
      string,
      { invoiceIds: Set<string>; savings: number; revenue: number }
    >();

    for (const item of items) {
      if (!item.comboId) continue;
      let entry = acc.get(item.comboId);
      if (!entry) {
        entry = { invoiceIds: new Set<string>(), savings: 0, revenue: 0 };
        acc.set(item.comboId, entry);
      }
      const netQty = Math.max(0, item.quantity - (item.returnedQty || 0));
      if (netQty <= 0) continue;
      entry.invoiceIds.add(item.invoiceId);
      const orig = item.comboOriginalPriceUsd ?? item.unitPrice;
      const unitSavings = Math.max(0, orig - item.unitPrice);
      entry.savings += unitSavings * netQty;
      entry.revenue += item.unitPrice * netQty;
    }

    for (const [comboId, entry] of acc.entries()) {
      metricsMap.set(comboId, {
        invoicesCount: entry.invoiceIds.size,
        totalSavingsUsd: round2(entry.savings),
        totalRewardRevenueUsd: round2(entry.revenue),
      });
    }

    return metricsMap;
  }

  private buildCandidateProductsWhere(
    specs: Array<{
      triggerProductIds: string[];
      triggerCategoryId: string | null;
      triggerBrandId: string | null;
      rewardProductIds: string[];
      rewardCategoryId: string | null;
      rewardBrandId: string | null;
    }>,
    categoryParentMap: Map<string, string | null>,
  ): Prisma.ProductWhereInput | null {
    const productIds = new Set<string>();
    const categoryIds = new Set<string>();
    const brandIds = new Set<string>();

    for (const s of specs) {
      for (const id of s.triggerProductIds) productIds.add(id);
      for (const id of s.rewardProductIds) productIds.add(id);
      if (s.triggerCategoryId) {
        for (const cid of this.expandCategoryDescendants(s.triggerCategoryId, categoryParentMap)) {
          categoryIds.add(cid);
        }
      }
      if (s.rewardCategoryId) {
        for (const cid of this.expandCategoryDescendants(s.rewardCategoryId, categoryParentMap)) {
          categoryIds.add(cid);
        }
      }
      if (s.triggerBrandId) brandIds.add(s.triggerBrandId);
      if (s.rewardBrandId) brandIds.add(s.rewardBrandId);
    }

    const orClauses: Prisma.ProductWhereInput[] = [];
    if (productIds.size > 0) orClauses.push({ id: { in: Array.from(productIds) } });
    if (categoryIds.size > 0) orClauses.push({ categoryId: { in: Array.from(categoryIds) } });
    if (brandIds.size > 0) orClauses.push({ brandId: { in: Array.from(brandIds) } });

    if (orClauses.length === 0) return null;
    return { isActive: true, OR: orClauses };
  }

  async findAll(query: QueryCombosDto) {
    const todayKey = caracasDateKey();
    const search = query.search?.trim();

    const where: Prisma.ComboWhereInput = search
      ? {
          OR: [
            { name: { contains: search, mode: 'insensitive' } },
            { promoText: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {};

    const [combos, config, catBregaMap, categoryParentMap] = await Promise.all([
      this.prisma.combo.findMany({
        where,
        include: {
          triggerCategory: { select: { id: true, name: true } },
          triggerBrand: { select: { id: true, name: true } },
          rewardCategory: { select: { id: true, name: true } },
          rewardBrand: { select: { id: true, name: true } },
          createdBy: { select: { id: true, name: true } },
        },
        orderBy: [{ priority: 'desc' }, { createdAt: 'desc' }],
      }),
      this.prisma.companyConfig.findUnique({
        where: { id: 'singleton' },
        select: { bregaGlobalPct: true },
      }),
      buildCategoryBregaMap(this.prisma),
      this.getCategoryParentMap(),
    ]);

    const comboIds = combos.map((c) => c.id);
    const explicitProductIds = Array.from(
      new Set(
        combos.flatMap((c) => [...c.triggerProductIds, ...c.rewardProductIds]),
      ),
    );
    const candidateWhere = this.buildCandidateProductsWhere(combos, categoryParentMap);

    const [metricsMap, candidateProducts, explicitProducts] = await Promise.all([
      this.loadUsageMetrics(comboIds),
      candidateWhere
        ? this.prisma.product.findMany({
            where: candidateWhere,
            select: {
              id: true,
              code: true,
              supplierRef: true,
              name: true,
              categoryId: true,
              brandId: true,
              costUsd: true,
              priceDetal: true,
              ivaType: true,
              bregaApplies: true,
            },
          })
        : Promise.resolve([]),
      explicitProductIds.length > 0
        ? this.prisma.product.findMany({
            where: { id: { in: explicitProductIds } },
            select: { id: true, code: true, name: true, priceDetal: true, isActive: true },
          })
        : Promise.resolve([]),
    ]);

    const explicitById = new Map(explicitProducts.map((p) => [p.id, p]));
    const bregaGlobalPct = config?.bregaGlobalPct || 0;

    const enriched = combos.map((combo) => {
      const computedStatus = this.computeStatus(combo, todayKey);
      const metrics = metricsMap.get(combo.id) ?? {
        invoicesCount: 0,
        totalSavingsUsd: 0,
        totalRewardRevenueUsd: 0,
      };
      const marginEval = this.evaluateWorstCaseMargin(
        combo,
        candidateProducts,
        categoryParentMap,
        catBregaMap,
        bregaGlobalPct,
      );

      const triggerSampleProducts = combo.triggerProductIds
        .map((id) => explicitById.get(id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p));

      const rewardSampleProducts = combo.rewardProductIds
        .map((id) => explicitById.get(id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p));

      return {
        ...combo,
        computedStatus,
        triggerSampleProducts,
        rewardSampleProducts,
        invoicesCount: metrics.invoicesCount,
        totalSavingsUsd: metrics.totalSavingsUsd,
        totalRewardRevenueUsd: metrics.totalRewardRevenueUsd,
        marginStatus: (marginEval.margin?.status ?? null) as ComboMarginStatus | null,
        fiscalMarginPct: marginEval.margin?.fiscalMarginPct ?? null,
        nonFiscalMarginPct: marginEval.margin?.nonFiscalMarginPct ?? null,
      };
    });

    const summary = {
      total: enriched.length,
      active: enriched.filter((c) => c.computedStatus === 'ACTIVE').length,
      scheduled: enriched.filter((c) => c.computedStatus === 'SCHEDULED').length,
      expired: enriched.filter((c) => c.computedStatus === 'EXPIRED').length,
      paused: enriched.filter((c) => c.computedStatus === 'PAUSED').length,
      totalUsedCount: enriched.reduce((s, c) => s + c.usedCount, 0),
      totalSavingsUsd: round2(enriched.reduce((s, c) => s + c.totalSavingsUsd, 0)),
      totalRewardRevenueUsd: round2(
        enriched.reduce((s, c) => s + c.totalRewardRevenueUsd, 0),
      ),
      marginAlertsCount: enriched.filter(
        (c) =>
          c.computedStatus === 'ACTIVE' &&
          (c.marginStatus === 'LOSS' || c.marginStatus === 'LOW'),
      ).length,
    };

    const data =
      query.status && query.status !== 'ALL'
        ? enriched.filter((c) => c.computedStatus === query.status)
        : enriched;

    return { data, summary };
  }

  async findOne(id: string) {
    const combo = await this.prisma.combo.findUnique({
      where: { id },
      include: {
        triggerCategory: { select: { id: true, name: true } },
        triggerBrand: { select: { id: true, name: true } },
        rewardCategory: { select: { id: true, name: true } },
        rewardBrand: { select: { id: true, name: true } },
        createdBy: { select: { id: true, name: true } },
      },
    });
    if (!combo) throw new NotFoundException('Combo no encontrado');

    const todayKey = caracasDateKey();
    const [config, catBregaMap, categoryParentMap, metricsMap] = await Promise.all([
      this.prisma.companyConfig.findUnique({
        where: { id: 'singleton' },
        select: { bregaGlobalPct: true },
      }),
      buildCategoryBregaMap(this.prisma),
      this.getCategoryParentMap(),
      this.loadUsageMetrics([combo.id]),
    ]);

    const explicitIds = Array.from(
      new Set([...combo.triggerProductIds, ...combo.rewardProductIds]),
    );
    const candidateWhere = this.buildCandidateProductsWhere([combo], categoryParentMap);

    const [explicitProducts, candidateProducts] = await Promise.all([
      explicitIds.length > 0
        ? this.prisma.product.findMany({
            where: { id: { in: explicitIds } },
            select: {
              id: true,
              code: true,
              supplierRef: true,
              name: true,
              priceDetal: true,
              costUsd: true,
              ivaType: true,
              bregaApplies: true,
              categoryId: true,
              brandId: true,
              isActive: true,
            },
          })
        : Promise.resolve([]),
      candidateWhere
        ? this.prisma.product.findMany({
            where: candidateWhere,
            select: {
              id: true,
              code: true,
              supplierRef: true,
              name: true,
              categoryId: true,
              brandId: true,
              costUsd: true,
              priceDetal: true,
              ivaType: true,
              bregaApplies: true,
            },
          })
        : Promise.resolve([]),
    ]);

    const explicitById = new Map(explicitProducts.map((p) => [p.id, p]));
    const triggerProducts = combo.triggerProductIds
      .map((pid) => explicitById.get(pid))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
    const rewardProducts = combo.rewardProductIds
      .map((pid) => explicitById.get(pid))
      .filter((p): p is NonNullable<typeof p> => Boolean(p));

    const marginPreview = this.evaluateWorstCaseMargin(
      combo,
      candidateProducts,
      categoryParentMap,
      catBregaMap,
      config?.bregaGlobalPct || 0,
    );

    const metrics = metricsMap.get(combo.id) ?? {
      invoicesCount: 0,
      totalSavingsUsd: 0,
      totalRewardRevenueUsd: 0,
    };

    return {
      ...combo,
      computedStatus: this.computeStatus(combo, todayKey),
      triggerProducts,
      rewardProducts,
      marginPreview,
      invoicesCount: metrics.invoicesCount,
      totalSavingsUsd: metrics.totalSavingsUsd,
      totalRewardRevenueUsd: metrics.totalRewardRevenueUsd,
    };
  }

  async previewMargin(dto: PreviewComboMarginDto): Promise<ComboMarginPreviewResponse> {
    const triggerProductIds = this.cleanIdList(dto.triggerProductIds);
    const triggerCategoryId =
      triggerProductIds.length > 0 ? null : this.cleanNullableId(dto.triggerCategoryId);
    const triggerBrandId =
      triggerProductIds.length > 0 ? null : this.cleanNullableId(dto.triggerBrandId);

    const rewardProductIds = this.cleanIdList(dto.rewardProductIds);
    const rewardCategoryId =
      rewardProductIds.length > 0 ? null : this.cleanNullableId(dto.rewardCategoryId);
    const rewardBrandId =
      rewardProductIds.length > 0 ? null : this.cleanNullableId(dto.rewardBrandId);

    if (
      (triggerProductIds.length === 0 && !triggerCategoryId && !triggerBrandId) ||
      (rewardProductIds.length === 0 && !rewardCategoryId && !rewardBrandId)
    ) {
      return {
        margin: null,
        triggerSample: null,
        rewardSample: null,
        warning: 'Define un detonante y un beneficio para simular la rentabilidad.',
      };
    }

    if (dto.benefitType === 'DISCOUNT_PCT' && (dto.benefitValue <= 0 || dto.benefitValue > 90)) {
      throw new BadRequestException(
        'El porcentaje de descuento debe ser mayor a 0% y como máximo 90%.',
      );
    }

    const spec = {
      triggerProductIds,
      triggerCategoryId,
      triggerBrandId,
      triggerMinQty: dto.triggerMinQty,
      rewardProductIds,
      rewardCategoryId,
      rewardBrandId,
      rewardQty: dto.rewardQty,
      benefitType: dto.benefitType,
      benefitValue: dto.benefitValue,
    };

    const [config, catBregaMap, categoryParentMap] = await Promise.all([
      this.prisma.companyConfig.findUnique({
        where: { id: 'singleton' },
        select: { bregaGlobalPct: true },
      }),
      buildCategoryBregaMap(this.prisma),
      this.getCategoryParentMap(),
    ]);

    const candidateWhere = this.buildCandidateProductsWhere([spec], categoryParentMap);
    const candidateProducts = candidateWhere
      ? await this.prisma.product.findMany({
          where: candidateWhere,
          select: {
            id: true,
            code: true,
            name: true,
            categoryId: true,
            brandId: true,
            costUsd: true,
            priceDetal: true,
            ivaType: true,
            bregaApplies: true,
          },
        })
      : [];

    return this.evaluateWorstCaseMargin(
      spec,
      candidateProducts,
      categoryParentMap,
      catBregaMap,
      config?.bregaGlobalPct || 0,
    );
  }

  private async assertReferencesExist(data: ValidatedComboData): Promise<void> {
    const categoryIds = [data.triggerCategoryId, data.rewardCategoryId].filter(
      (id): id is string => Boolean(id),
    );
    const brandIds = [data.triggerBrandId, data.rewardBrandId].filter(
      (id): id is string => Boolean(id),
    );

    const [foundCats, foundBrands] = await Promise.all([
      categoryIds.length > 0
        ? this.prisma.category.findMany({
            where: { id: { in: categoryIds } },
            select: { id: true },
          })
        : Promise.resolve([]),
      brandIds.length > 0
        ? this.prisma.brand.findMany({
            where: { id: { in: brandIds } },
            select: { id: true },
          })
        : Promise.resolve([]),
    ]);

    const catSet = new Set(foundCats.map((c) => c.id));
    for (const cid of categoryIds) {
      if (!catSet.has(cid)) {
        throw new BadRequestException(`La categoría "${cid}" no existe.`);
      }
    }

    const brandSet = new Set(foundBrands.map((b) => b.id));
    for (const bid of brandIds) {
      if (!brandSet.has(bid)) {
        throw new BadRequestException(`La marca "${bid}" no existe.`);
      }
    }
  }

  async create(dto: CreateComboDto, userId: string) {
    const data = this.validateComboData(dto);
    await this.assertReferencesExist(data);

    const created = await this.prisma.combo.create({
      data: {
        ...data,
        createdById: userId,
      },
      include: {
        triggerCategory: { select: { id: true, name: true } },
        triggerBrand: { select: { id: true, name: true } },
        rewardCategory: { select: { id: true, name: true } },
        rewardBrand: { select: { id: true, name: true } },
        createdBy: { select: { id: true, name: true } },
      },
    });

    return {
      ...created,
      computedStatus: this.computeStatus(created, caracasDateKey()),
    };
  }

  async update(id: string, dto: UpdateComboDto) {
    const existing = await this.prisma.combo.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Combo no encontrado');

    const merged = this.validateComboData({
      name: dto.name !== undefined ? dto.name : existing.name,
      promoText: dto.promoText !== undefined ? dto.promoText : existing.promoText,
      isActive: dto.isActive !== undefined ? dto.isActive : existing.isActive,
      triggerProductIds:
        dto.triggerProductIds !== undefined
          ? dto.triggerProductIds
          : existing.triggerProductIds,
      triggerCategoryId:
        dto.triggerCategoryId !== undefined
          ? dto.triggerCategoryId
          : existing.triggerCategoryId,
      triggerBrandId:
        dto.triggerBrandId !== undefined ? dto.triggerBrandId : existing.triggerBrandId,
      triggerMinQty:
        dto.triggerMinQty !== undefined ? dto.triggerMinQty : existing.triggerMinQty,
      rewardProductIds:
        dto.rewardProductIds !== undefined
          ? dto.rewardProductIds
          : existing.rewardProductIds,
      rewardCategoryId:
        dto.rewardCategoryId !== undefined
          ? dto.rewardCategoryId
          : existing.rewardCategoryId,
      rewardBrandId:
        dto.rewardBrandId !== undefined ? dto.rewardBrandId : existing.rewardBrandId,
      rewardQty: dto.rewardQty !== undefined ? dto.rewardQty : existing.rewardQty,
      benefitType: dto.benefitType !== undefined ? dto.benefitType : existing.benefitType,
      benefitValue:
        dto.benefitValue !== undefined ? dto.benefitValue : existing.benefitValue,
      startsAt: dto.startsAt !== undefined ? dto.startsAt : existing.startsAt,
      endsAt: dto.endsAt !== undefined ? dto.endsAt : existing.endsAt,
      priority: dto.priority !== undefined ? dto.priority : existing.priority,
      maxApplicationsPerInvoice:
        dto.maxApplicationsPerInvoice !== undefined
          ? dto.maxApplicationsPerInvoice
          : existing.maxApplicationsPerInvoice,
      maxTotalUses:
        dto.maxTotalUses !== undefined ? dto.maxTotalUses : existing.maxTotalUses,
      cashOnly: dto.cashOnly !== undefined ? dto.cashOnly : existing.cashOnly,
      excludeGroupCompanies:
        dto.excludeGroupCompanies !== undefined
          ? dto.excludeGroupCompanies
          : existing.excludeGroupCompanies,
    });

    await this.assertReferencesExist(merged);

    const updated = await this.prisma.combo.update({
      where: { id },
      data: merged,
      include: {
        triggerCategory: { select: { id: true, name: true } },
        triggerBrand: { select: { id: true, name: true } },
        rewardCategory: { select: { id: true, name: true } },
        rewardBrand: { select: { id: true, name: true } },
        createdBy: { select: { id: true, name: true } },
      },
    });

    return {
      ...updated,
      computedStatus: this.computeStatus(updated, caracasDateKey()),
    };
  }

  async toggle(id: string) {
    const existing = await this.prisma.combo.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Combo no encontrado');

    const updated = await this.prisma.combo.update({
      where: { id },
      data: { isActive: !existing.isActive },
      include: {
        triggerCategory: { select: { id: true, name: true } },
        triggerBrand: { select: { id: true, name: true } },
        rewardCategory: { select: { id: true, name: true } },
        rewardBrand: { select: { id: true, name: true } },
        createdBy: { select: { id: true, name: true } },
      },
    });

    return {
      ...updated,
      computedStatus: this.computeStatus(updated, caracasDateKey()),
    };
  }

  async remove(id: string) {
    const existing = await this.prisma.combo.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Combo no encontrado');

    const linkedItems = await this.prisma.invoiceItem.count({
      where: { comboId: id },
    });
    if (linkedItems > 0) {
      throw new BadRequestException(
        'Este combo ya tiene facturas asociadas y no puede eliminarse. Puedes pausarlo para preservar el historial.',
      );
    }

    await this.prisma.combo.delete({ where: { id } });
    return { deleted: true, id };
  }
}
