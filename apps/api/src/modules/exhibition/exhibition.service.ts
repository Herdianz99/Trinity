import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { caracasDayStart, caracasDayEnd, caracasToday, caracasParts } from '../../common/timezone';
import { productSearchTsQuery } from '../../common/product-search';
import { PlaceItemDto } from './dto/place-item.dto';
import { RemoveItemDto } from './dto/remove-item.dto';
import { SetNotExhibitableDto } from './dto/set-not-exhibitable.dto';
import { QueryProductsDto } from './dto/query-products.dto';
import { QueryActivityDto } from './dto/query-activity.dto';
import { QueryPendingDto } from './dto/query-pending.dto';
import { QueryImpactDto } from './dto/query-impact.dto';
import { QueryNotExhibitableDto } from './dto/query-not-exhibitable.dto';
import {
  isDefaultExcludedPrintAreaName,
  resolveProductPrintAreaId,
  calendarDaysBetweenYmd,
  classifyPendingUrgency,
  sortPendingItems,
  summarizePendingItems,
  filterPendingQuick,
  type PendingExhibitionItem,
  type PendingSalesWindow,
  type PendingSortMode,
  type PrintAreaOption,
} from './exhibition-pending.rules';
import {
  classifyImpactOutcome,
  isRecentExhibition,
  summarizeImpactItems,
  filterImpactItems,
  sortImpactItems,
  type ExhibitionImpactItem,
  type ExhibitionImpactSortMode,
} from './exhibition-impact.rules';

@Injectable()
export class ExhibitionService {
  constructor(private readonly prisma: PrismaService) {}

  // Lista productos con su estado de exhibicion + filtros (reusa el patron de products)
  async findProducts(query: QueryProductsDto) {
    const page = Number(query.page) || 1;
    const limit = Number(query.limit) || 20;
    const where: Prisma.ProductWhereInput = { isActive: true };

    if (query.categoryId) where.categoryId = query.categoryId;
    if (query.brandId) where.brandId = query.brandId;
    if (query.exhibited === 'true') {
      where.isExhibited = true;
    } else if (query.exhibited === 'false') {
      where.isExhibited = false;
      where.notExhibitable = false;
    } else if (query.exhibited === 'not_exhibitable') {
      where.notExhibitable = true;
    }
    if (query.location) {
      where.exhibitionLocation = { contains: query.location, mode: 'insensitive' };
    }

    // Full-text search igual que /catalog/products: to_tsquery exige TODAS las palabras
    // en cualquier orden (prefijo palabra:*), con ILIKE de respaldo para codigos/refs.
    const search = query.search?.trim();
    if (search) {
      const tsq = productSearchTsQuery(search);
      const like = `%${search}%`;
      const searchResults = await this.prisma.$queryRaw<{ id: string }[]>`
        SELECT id FROM "Product"
        WHERE "searchVector" @@ to_tsquery('spanish', ${tsq})
        OR code ILIKE ${like}
        OR barcode ILIKE ${like}
        OR "supplierRef" ILIKE ${like}
        OR "otherCode" ILIKE ${like}
      `;
      const ids = searchResults.map((r) => r.id);
      if (ids.length === 0) {
        return { data: [], total: 0, page, limit, totalPages: 0 };
      }
      where.id = { in: ids };
    }

    const [rows, total] = await Promise.all([
      this.prisma.product.findMany({
        where,
        select: {
          id: true,
          code: true,
          name: true,
          barcode: true,
          isExhibited: true,
          exhibitedQuantity: true,
          exhibitedSince: true,
          exhibitionLocation: true,
          notExhibitable: true,
          notExhibitableAt: true,
          notExhibitableBy: { select: { id: true, name: true } },
          stock: { select: { quantity: true } },
          category: { select: { id: true, name: true } },
          brand: { select: { id: true, name: true } },
        },
        orderBy: [{ isExhibited: 'desc' }, { name: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.product.count({ where }),
    ]);

    const now = Date.now();
    const data = rows.map(({ stock, ...p }) => ({
      ...p,
      // Existencia total (todos los depósitos) para mostrar y para topar la cantidad a exhibir.
      totalStock: stock.reduce((s, x) => s + x.quantity, 0),
      daysExhibited: p.exhibitedSince
        ? Math.floor((now - new Date(p.exhibitedSince).getTime()) / 86400000)
        : null,
    }));

    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  // Existencia total (todos los depositos) de un producto
  private async totalStock(productId: string): Promise<number> {
    const agg = await this.prisma.stock.aggregate({
      where: { productId },
      _sum: { quantity: true },
    });
    return agg._sum.quantity ?? 0;
  }

  // Poner en exhibicion. La cantidad se SUMA a la ya exhibida; no puede superar la existencia.
  async place(dto: PlaceItemDto, userId: string) {
    const product = await this.prisma.product.findUnique({ where: { id: dto.productId } });
    if (!product) throw new NotFoundException('Producto no encontrado');

    const qty = dto.quantity ?? 1;
    if (qty < 1) throw new BadRequestException('La cantidad debe ser al menos 1');

    const stock = await this.totalStock(dto.productId);
    const newQty = product.exhibitedQuantity + qty;
    if (newQty > stock) {
      throw new BadRequestException(
        `No hay suficiente existencia: exhibidas ${product.exhibitedQuantity}, existencia ${stock}`,
      );
    }

    const location = dto.location?.trim() || product.exhibitionLocation || null;

    return this.prisma.$transaction(async (tx) => {
      await tx.product.update({
        where: { id: dto.productId },
        data: {
          isExhibited: true,
          exhibitedQuantity: newQty,
          // El "desde" arranca solo si venia de 0; si ya estaba exhibido se conserva.
          exhibitedSince: product.isExhibited ? undefined : new Date(),
          exhibitionLocation: location,
          // Al exhibir un articulo se revierte automaticamente cualquier marca previa de "No exhibible"
          notExhibitable: false,
          notExhibitableAt: null,
          notExhibitableById: null,
        },
      });
      return tx.exhibitionEntry.create({
        data: { productId: dto.productId, action: 'PLACED', quantity: qty, location, createdById: userId },
      });
    });
  }

  // Retirar de exhibicion. Sin cantidad retira TODO; con cantidad es retiro parcial.
  async remove(dto: RemoveItemDto, userId: string) {
    const product = await this.prisma.product.findUnique({ where: { id: dto.productId } });
    if (!product) throw new NotFoundException('Producto no encontrado');
    if (!product.isExhibited || product.exhibitedQuantity <= 0) {
      throw new BadRequestException('El producto no esta en exhibicion');
    }

    const qty = Math.min(dto.quantity ?? product.exhibitedQuantity, product.exhibitedQuantity);
    if (qty < 1) throw new BadRequestException('La cantidad debe ser al menos 1');
    const newQty = product.exhibitedQuantity - qty;
    const prevLocation = product.exhibitionLocation;

    return this.prisma.$transaction(async (tx) => {
      await tx.product.update({
        where: { id: dto.productId },
        data: {
          exhibitedQuantity: newQty,
          isExhibited: newQty > 0,
          exhibitedSince: newQty > 0 ? undefined : null,
          exhibitionLocation: newQty > 0 ? undefined : null,
        },
      });
      return tx.exhibitionEntry.create({
        data: {
          productId: dto.productId,
          action: 'REMOVED',
          quantity: qty,
          location: prevLocation,
          reason: dto.reason ?? null,
          note: dto.note?.trim() || null,
          createdById: userId,
        },
      });
    });
  }

  // Marcar o desmarcar un articulo como "No exhibible" (1 clic con trazabilidad por usuario).
  async setNotExhibitable(dto: SetNotExhibitableDto, userId: string) {
    const product = await this.prisma.product.findUnique({
      where: { id: dto.productId },
      select: {
        id: true,
        code: true,
        name: true,
        isExhibited: true,
        exhibitedQuantity: true,
        notExhibitable: true,
        notExhibitableAt: true,
        notExhibitableById: true,
      },
    });
    if (!product) throw new NotFoundException('Producto no encontrado');

    if (dto.notExhibitable && (product.isExhibited || product.exhibitedQuantity > 0)) {
      throw new BadRequestException(
        'Primero retira el artículo de exhibición antes de marcarlo como no exhibible',
      );
    }

    // Idempotente: si ya tiene ese estado, no duplicar entrada en historial
    if (product.notExhibitable === dto.notExhibitable) {
      return {
        productId: product.id,
        notExhibitable: product.notExhibitable,
        notExhibitableAt: product.notExhibitableAt,
        unchanged: true,
      };
    }

    const now = new Date();
    const note = dto.note?.trim() || null;

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.product.update({
        where: { id: dto.productId },
        data: dto.notExhibitable
          ? {
              notExhibitable: true,
              notExhibitableAt: now,
              notExhibitableById: userId,
            }
          : {
              notExhibitable: false,
              notExhibitableAt: null,
              notExhibitableById: null,
            },
        select: {
          id: true,
          notExhibitable: true,
          notExhibitableAt: true,
          notExhibitableBy: { select: { id: true, name: true } },
        },
      });

      const entry = await tx.exhibitionEntry.create({
        data: {
          productId: dto.productId,
          action: dto.notExhibitable ? 'MARKED_NOT_EXHIBITABLE' : 'UNMARKED_NOT_EXHIBITABLE',
          quantity: 0,
          note,
          createdById: userId,
        },
      });

      return {
        productId: updated.id,
        notExhibitable: updated.notExhibitable,
        notExhibitableAt: updated.notExhibitableAt,
        notExhibitableBy: updated.notExhibitableBy,
        entryId: entry.id,
        unchanged: false,
      };
    });
  }

  // Historial completo de un producto
  async history(productId: string) {
    const product = await this.prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, code: true, name: true, isExhibited: true, exhibitionLocation: true },
    });
    if (!product) throw new NotFoundException('Producto no encontrado');

    const entries = await this.prisma.exhibitionEntry.findMany({
      where: { productId },
      orderBy: { createdAt: 'desc' },
      include: { createdBy: { select: { id: true, name: true } } },
    });

    return { product, entries };
  }

  // Construye el rango de fechas Caracas para createdAt (timestamp)
  private dateRange(from?: string, to?: string): Prisma.DateTimeFilter | undefined {
    if (!from && !to) return undefined;
    const range: Prisma.DateTimeFilter = {};
    if (from) range.gte = caracasDayStart(from);
    if (to) range.lte = caracasDayEnd(to);
    return range;
  }

  // Reporte: toda la actividad (puestas + retiros) del rango
  async activity(query: QueryActivityDto) {
    const where: Prisma.ExhibitionEntryWhereInput = {};
    const range = this.dateRange(query.from, query.to);
    if (range) where.createdAt = range;
    if (query.action) where.action = query.action;
    const productFilter: Prisma.ProductWhereInput = {};
    if (query.categoryId) productFilter.categoryId = query.categoryId;
    if (query.brandId) productFilter.brandId = query.brandId;
    if (Object.keys(productFilter).length > 0) where.product = productFilter;

    return this.prisma.exhibitionEntry.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        createdBy: { select: { id: true, name: true } },
        product: {
          select: {
            id: true,
            code: true,
            name: true,
            category: { select: { name: true } },
            brand: { select: { name: true } },
          },
        },
      },
    });
  }

  // KPIs del rango
  async summary(query: QueryActivityDto) {
    const range = this.dateRange(query.from, query.to);
    const rangeWhere: Prisma.ExhibitionEntryWhereInput = range ? { createdAt: range } : {};

    const [currentlyExhibited, notExhibitableCount, placedCount, removedCount, autoRemovedCount, exhibitedProducts, topRaw] =
      await Promise.all([
        this.prisma.product.count({ where: { isExhibited: true, isActive: true } }),
        this.prisma.product.count({ where: { notExhibitable: true, isActive: true } }),
        this.prisma.exhibitionEntry.count({ where: { ...rangeWhere, action: 'PLACED' } }),
        this.prisma.exhibitionEntry.count({ where: { ...rangeWhere, action: 'REMOVED' } }),
        this.prisma.exhibitionEntry.count({ where: { ...rangeWhere, action: 'REMOVED', isAutomatic: true } }),
        this.prisma.product.findMany({
          where: { isExhibited: true, isActive: true },
          select: { exhibitedSince: true },
        }),
        this.prisma.exhibitionEntry.groupBy({
          by: ['productId'],
          where: { ...rangeWhere, action: 'PLACED' },
          _count: { productId: true },
          orderBy: { _count: { productId: 'desc' } },
          take: 5,
        }),
      ]);

    // Tiempo promedio en exhibicion (dias) de los actualmente exhibidos
    const now = Date.now();
    const days = exhibitedProducts
      .filter((p) => p.exhibitedSince)
      .map((p) => (now - new Date(p.exhibitedSince as Date).getTime()) / 86400000);
    const avgDaysExhibited =
      days.length > 0
        ? Math.round((days.reduce((a, b) => a + b, 0) / days.length) * 10) / 10
        : 0;

    // Nombres de los top
    const topIds = topRaw.map((t) => t.productId);
    const topProducts = topIds.length
      ? await this.prisma.product.findMany({
          where: { id: { in: topIds } },
          select: { id: true, code: true, name: true },
        })
      : [];
    const top = topRaw.map((t) => ({
      product: topProducts.find((p) => p.id === t.productId) || null,
      placedCount: t._count.productId,
    }));

    return { currentlyExhibited, notExhibitableCount, placedCount, removedCount, autoRemovedCount, avgDaysExhibited, top };
  }

  private subtractCaracasDaysYmd(todayYmd: string, days: number): string {
    const [y, m, d] = todayYmd.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d - days));
    return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(dt.getUTCDate()).padStart(2, '0')}`;
  }

  /**
   * Cola priorizada de articulos NO exhibidos con existencia > 0.
   * Nunca expone costos (costUsd) — pensado para personal de exhibicion/almacen.
   */
  async findPending(query: QueryPendingDto, opts: { paginate?: boolean } = {}) {
    const paginate = opts.paginate !== false;
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(query.limit) || 50));
    const salesWindow: PendingSalesWindow = query.salesWindow || 'since_purchase';
    const sortMode: PendingSortMode = query.sort || 'priority';
    const includeWithoutPurchase = query.includeWithoutPurchase === 'true';
    const zeroSalesOnly = query.zeroSalesOnly === 'true';
    const minDays = query.minDays && query.minDays > 0 ? Number(query.minDays) : 0;

    // 1. Zonas de impresion (PrintArea) activas y fallback igual que buildPrintAreaGroups
    const areas = await this.prisma.printArea.findMany({
      where: { isActive: true },
      orderBy: { createdAt: 'asc' },
      select: { id: true, name: true, isDefault: true },
    });
    const defaultArea = areas.find((a) => a.isDefault) ?? areas[0] ?? null;
    const fallbackAreaId = defaultArea?.id ?? null;
    const areaMap = new Map(areas.map((a) => [a.id, a]));

    // 2. Busqueda full-text + codigos/refs si aplica
    let searchIds: string[] | null = null;
    const search = query.search?.trim();
    if (search) {
      const tsq = productSearchTsQuery(search);
      const like = `%${search}%`;
      const found = await this.prisma.$queryRaw<{ id: string }[]>`
        SELECT id FROM "Product"
        WHERE "searchVector" @@ to_tsquery('spanish', ${tsq})
        OR code ILIKE ${like}
        OR barcode ILIKE ${like}
        OR "supplierRef" ILIKE ${like}
        OR "otherCode" ILIKE ${like}
      `;
      searchIds = found.map((r) => r.id);
      if (searchIds.length === 0) {
        const printAreas: PrintAreaOption[] = areas.map((a) => ({
          id: a.id,
          name: a.name,
          isDefault: a.isDefault,
          excludedByDefault: isDefaultExcludedPrintAreaName(a.name),
          pendingCount: 0,
        }));
        return {
          data: [] as PendingExhibitionItem[],
          summary: { total: 0, zeroSales: 0, over15Days: 0, over30Days: 0, totalStockUnits: 0 },
          printAreas,
          categories: [] as { id: string; name: string; count: number }[],
          salesWindow,
          sort: sortMode,
          meta: { total: 0, page, limit, totalPages: 0 },
        };
      }
    }

    // 3. Productos no exhibidos con existencia > 0 y su ultima compra PURCHASE
    type RawCandidate = {
      id: string;
      code: string;
      name: string;
      barcode: string | null;
      supplierRef: string | null;
      warehouseLocation: string | null;
      totalStock: number;
      priceDetal: number;
      categoryId: string | null;
      categoryName: string | null;
      categoryPrintAreaId: string | null;
      brandId: string | null;
      brandName: string | null;
      lastPurchaseAt: Date | null;
      lastPurchaseRef: string | null;
      lastPurchaseQty: number | null;
      everExhibited: boolean;
    };

    const rawCandidates = await this.prisma.$queryRaw<RawCandidate[]>(Prisma.sql`
      WITH stock_totals AS (
        SELECT "productId", SUM(quantity)::double precision AS "totalStock"
        FROM "Stock"
        GROUP BY "productId"
        HAVING SUM(quantity) > 0
      ),
      last_purchases AS (
        SELECT DISTINCT ON ("productId")
          "productId",
          "createdAt" AS "lastPurchaseAt",
          reference AS "lastPurchaseRef",
          quantity::double precision AS "lastPurchaseQty"
        FROM "StockMovement"
        WHERE type = 'PURCHASE'
        ORDER BY "productId", "createdAt" DESC
      )
      SELECT
        p.id,
        p.code,
        p.name,
        p.barcode,
        p."supplierRef",
        p.location AS "warehouseLocation",
        st."totalStock",
        p."priceDetal"::double precision AS "priceDetal",
        p."categoryId",
        c.name AS "categoryName",
        c."printAreaId" AS "categoryPrintAreaId",
        p."brandId",
        b.name AS "brandName",
        lp."lastPurchaseAt",
        lp."lastPurchaseRef",
        lp."lastPurchaseQty",
        EXISTS (
          SELECT 1 FROM "ExhibitionEntry" ee
          WHERE ee."productId" = p.id AND ee.action = 'PLACED'
        ) AS "everExhibited"
      FROM "Product" p
      INNER JOIN stock_totals st ON st."productId" = p.id
      LEFT JOIN last_purchases lp ON lp."productId" = p.id
      LEFT JOIN "Category" c ON c.id = p."categoryId"
      LEFT JOIN "Brand" b ON b.id = p."brandId"
      WHERE p."isActive" = true
        AND p."isService" = false
        AND p."isExhibited" = false
        AND p."notExhibitable" = false
        ${includeWithoutPurchase ? Prisma.empty : Prisma.sql`AND lp."lastPurchaseAt" IS NOT NULL`}
        ${query.categoryId ? Prisma.sql`AND p."categoryId" = ${query.categoryId}` : Prisma.empty}
        ${query.brandId ? Prisma.sql`AND p."brandId" = ${query.brandId}` : Prisma.empty}
        ${searchIds ? Prisma.sql`AND p.id = ANY(${searchIds}::text[])` : Prisma.empty}
    `);

    // 4. Resolver zona de impresion efectiva y contar pendientes por zona (antes de excluir zonas)
    const countByArea = new Map<string, number>();
    const withArea = rawCandidates.map((r) => {
      const effectiveAreaId = resolveProductPrintAreaId(r.categoryPrintAreaId, fallbackAreaId);
      if (effectiveAreaId) {
        countByArea.set(effectiveAreaId, (countByArea.get(effectiveAreaId) ?? 0) + 1);
      }
      return { ...r, effectiveAreaId };
    });

    const printAreas: PrintAreaOption[] = areas.map((a) => ({
      id: a.id,
      name: a.name,
      isDefault: a.isDefault,
      excludedByDefault: isDefaultExcludedPrintAreaName(a.name),
      pendingCount: countByArea.get(a.id) ?? 0,
    }));

    // 5. Filtrar zonas excluidas
    const excludedSet = new Set<string>();
    if (query.excludePrintAreaIds) {
      for (const rawId of query.excludePrintAreaIds.split(',')) {
        const trimmed = rawId.trim();
        if (trimmed) excludedSet.add(trimmed);
      }
    }
    if (query.excludeDefaultAreas === 'true') {
      for (const a of printAreas) {
        if (a.excludedByDefault) excludedSet.add(a.id);
      }
    }

    const candidates = withArea.filter(
      (r) => !r.effectiveAreaId || !excludedSet.has(r.effectiveAreaId),
    );

    // Categorias disponibles en el conjunto (para filtro en UI)
    const catCountMap = new Map<string, { id: string; name: string; count: number }>();
    for (const c of candidates) {
      if (c.categoryId && c.categoryName) {
        const prev = catCountMap.get(c.categoryId);
        if (prev) prev.count++;
        else catCountMap.set(c.categoryId, { id: c.categoryId, name: c.categoryName, count: 1 });
      }
    }
    const categories = Array.from(catCountMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'es'));

    // 6. Calcular ventas netas para los candidatos segun la ventana elegida (en 1 sola consulta)
    const todayYmd = caracasToday();
    const salesMap = new Map<string, number>();

    if (candidates.length > 0) {
      const candidateIds = candidates.map((c) => c.id);

      if (salesWindow === 'since_purchase') {
        const fallback30dStart = caracasDayStart(this.subtractCaracasDaysYmd(todayYmd, 30));
        const sinceDates = candidates.map((c) =>
          c.lastPurchaseAt ? new Date(c.lastPurchaseAt) : fallback30dStart,
        );
        const salesRows = await this.prisma.$queryRaw<{ productId: string; unitsSold: number }[]>(Prisma.sql`
          SELECT
            ii."productId",
            COALESCE(SUM(GREATEST(ii.quantity - COALESCE(ii."returnedQty", 0), 0)), 0)::double precision AS "unitsSold"
          FROM UNNEST(${candidateIds}::text[], ${sinceDates}::timestamptz[]) AS t(pid, since_at)
          INNER JOIN "InvoiceItem" ii ON ii."productId" = t.pid
          INNER JOIN "Invoice" i ON i.id = ii."invoiceId"
          WHERE i.type = 'SALE'
            AND i.status IN ('PAID', 'PARTIAL_RETURN')
            AND i."createdAt" >= t.since_at
          GROUP BY ii."productId"
        `);
        for (const s of salesRows) salesMap.set(s.productId, Number(s.unitsSold) || 0);
      } else {
        const windowDays = salesWindow === '30d' ? 30 : salesWindow === '60d' ? 60 : 90;
        const windowStart = caracasDayStart(this.subtractCaracasDaysYmd(todayYmd, windowDays));
        const salesRows = await this.prisma.$queryRaw<{ productId: string; unitsSold: number }[]>(Prisma.sql`
          SELECT
            ii."productId",
            COALESCE(SUM(GREATEST(ii.quantity - COALESCE(ii."returnedQty", 0), 0)), 0)::double precision AS "unitsSold"
          FROM "InvoiceItem" ii
          INNER JOIN "Invoice" i ON i.id = ii."invoiceId"
          WHERE ii."productId" = ANY(${candidateIds}::text[])
            AND i.type = 'SALE'
            AND i.status IN ('PAID', 'PARTIAL_RETURN')
            AND i."createdAt" >= ${windowStart}
          GROUP BY ii."productId"
        `);
        for (const s of salesRows) salesMap.set(s.productId, Number(s.unitsSold) || 0);
      }
    }

    // 7. Construir items enriquecidos (sin costUsd)
    const baseItems: PendingExhibitionItem[] = candidates.map((r) => {
      const lastPurchaseDate = r.lastPurchaseAt ? new Date(r.lastPurchaseAt) : null;
      const lastPurchaseYmd = lastPurchaseDate ? caracasParts(lastPurchaseDate).ymd : null;
      const daysSincePurchase = lastPurchaseYmd
        ? calendarDaysBetweenYmd(lastPurchaseYmd, todayYmd)
        : null;
      const unitsSold = Math.round((salesMap.get(r.id) ?? 0) * 100) / 100;
      const area = r.effectiveAreaId ? areaMap.get(r.effectiveAreaId) : null;

      return {
        id: r.id,
        code: r.code,
        name: r.name,
        barcode: r.barcode,
        supplierRef: r.supplierRef,
        warehouseLocation: r.warehouseLocation,
        totalStock: Math.round(Number(r.totalStock) * 100) / 100,
        priceDetal: Math.round(Number(r.priceDetal) * 100) / 100,
        categoryId: r.categoryId,
        categoryName: r.categoryName,
        brandId: r.brandId,
        brandName: r.brandName,
        printAreaId: r.effectiveAreaId,
        printAreaName: area?.name ?? null,
        lastPurchaseAt: lastPurchaseDate ? lastPurchaseDate.toISOString() : null,
        lastPurchaseYmd,
        lastPurchaseRef: r.lastPurchaseRef,
        lastPurchaseQty: r.lastPurchaseQty !== null ? Math.round(Number(r.lastPurchaseQty) * 100) / 100 : null,
        daysSincePurchase,
        urgency: classifyPendingUrgency(daysSincePurchase),
        unitsSold,
        everExhibited: Boolean(r.everExhibited),
      };
    });

    // 8. KPIs sobre la base antes de filtros rapidos (para que las tarjetas sigan siendo clickeables)
    const summary = summarizePendingItems(baseItems);

    // 9. Filtros rapidos + ordenamiento
    const quickFiltered = filterPendingQuick(baseItems, { zeroSalesOnly, minDays });
    const sorted = sortPendingItems(quickFiltered, sortMode);

    const total = sorted.length;
    const totalPages = Math.ceil(total / limit);
    const data = paginate ? sorted.slice((page - 1) * limit, page * limit) : sorted;

    return {
      data,
      summary,
      printAreas,
      categories,
      salesWindow,
      sort: sortMode,
      meta: { total, page, limit, totalPages },
    };
  }

  /**
   * Seguimiento de impacto en ventas post-exhibicion (Antes vs. Despues).
   * Evalua los articulos que tuvieron al menos un evento PLACED en el rango Caracas elegido.
   * Nunca expone costUsd.
   */
  async findImpact(query: QueryImpactDto) {
    const todayYmd = caracasToday();
    const toYmd = (query.to || todayYmd).slice(0, 10);
    const fromYmd = query.from
      ? query.from.slice(0, 10)
      : this.subtractCaracasDaysYmd(toYmd, 29);

    const fromDate = caracasDayStart(fromYmd);
    const toDate = caracasDayEnd(toYmd);
    const sortMode: ExhibitionImpactSortMode = query.sort || 'impact';

    type RawPlaced = {
      id: string;
      code: string;
      name: string;
      supplierRef: string | null;
      categoryId: string | null;
      categoryName: string | null;
      brandName: string | null;
      priceDetal: number;
      currentStock: number;
      isExhibited: boolean;
      exhibitionLocation: string | null;
      placedAt: Date;
      placedById: string | null;
      placedByName: string | null;
    };

    const placedRows = await this.prisma.$queryRaw<RawPlaced[]>(Prisma.sql`
      WITH first_placed AS (
        SELECT DISTINCT ON (ee."productId")
          ee."productId",
          ee."createdAt" AS "placedAt",
          ee.location AS "placedLocation",
          ee."createdById" AS "placedById"
        FROM "ExhibitionEntry" ee
        INNER JOIN "Product" p ON p.id = ee."productId"
        WHERE ee.action = 'PLACED'
          AND ee."createdAt" >= ${fromDate}
          AND ee."createdAt" <= ${toDate}
          AND p."isActive" = true
          AND p."isService" = false
        ORDER BY ee."productId", ee."createdAt" ASC
      ),
      stock_totals AS (
        SELECT "productId", SUM(quantity)::double precision AS "totalStock"
        FROM "Stock"
        GROUP BY "productId"
      )
      SELECT
        p.id,
        p.code,
        p.name,
        p."supplierRef",
        p."categoryId",
        c.name AS "categoryName",
        b.name AS "brandName",
        p."priceDetal"::double precision AS "priceDetal",
        COALESCE(st."totalStock", 0)::double precision AS "currentStock",
        p."isExhibited",
        COALESCE(p."exhibitionLocation", fp."placedLocation") AS "exhibitionLocation",
        fp."placedAt",
        fp."placedById",
        u.name AS "placedByName"
      FROM first_placed fp
      INNER JOIN "Product" p ON p.id = fp."productId"
      LEFT JOIN stock_totals st ON st."productId" = p.id
      LEFT JOIN "Category" c ON c.id = p."categoryId"
      LEFT JOIN "Brand" b ON b.id = p."brandId"
      LEFT JOIN "User" u ON u.id = fp."placedById"
    `);

    if (placedRows.length === 0) {
      const emptySummary = summarizeImpactItems([]);
      return {
        from: fromYmd,
        to: toYmd,
        sort: sortMode,
        summary: emptySummary,
        filteredSummary: emptySummary,
        categories: [] as { id: string; name: string; count: number }[],
        users: [] as { id: string; name: string; count: number }[],
        data: [] as ExhibitionImpactItem[],
      };
    }

    const pids = placedRows.map((r) => r.id);
    const placedDates = placedRows.map((r) => new Date(r.placedAt));

    // 1. Ultima compra PURCHASE anterior o igual a la fecha en que se exhibio
    const priorPurchases = await this.prisma.$queryRaw<
      { productId: string; lastPurchaseAt: Date }[]
    >(Prisma.sql`
      SELECT DISTINCT ON (t.pid)
        t.pid AS "productId",
        sm."createdAt" AS "lastPurchaseAt"
      FROM UNNEST(${pids}::text[], ${placedDates}::timestamptz[]) AS t(pid, placed_at)
      INNER JOIN "StockMovement" sm ON sm."productId" = t.pid
      WHERE sm.type = 'PURCHASE'
        AND sm."createdAt" <= t.placed_at
      ORDER BY t.pid, sm."createdAt" DESC
    `);
    const priorPurchaseMap = new Map(
      priorPurchases.map((r) => [r.productId, new Date(r.lastPurchaseAt)]),
    );

    // Ventana previa: desde ultima compra previa (o 30 dias antes de exhibir si no hubo compra previa)
    const beforeStarts = placedRows.map((r) => {
      const lp = priorPurchaseMap.get(r.id);
      if (lp) return lp;
      const placedYmd = caracasParts(new Date(r.placedAt)).ymd;
      return caracasDayStart(this.subtractCaracasDaysYmd(placedYmd, 30));
    });

    // 2. Ventas netas ANTES y DESPUES en paralelo (solo 2 queries SQL agregadas)
    const [beforeSalesRows, afterSalesRows] = await Promise.all([
      this.prisma.$queryRaw<{ productId: string; unitsSold: number }[]>(Prisma.sql`
        SELECT
          t.pid AS "productId",
          COALESCE(SUM(GREATEST(ii.quantity - COALESCE(ii."returnedQty", 0), 0)), 0)::double precision AS "unitsSold"
        FROM UNNEST(${pids}::text[], ${beforeStarts}::timestamptz[], ${placedDates}::timestamptz[]) AS t(pid, start_at, placed_at)
        INNER JOIN "InvoiceItem" ii ON ii."productId" = t.pid
        INNER JOIN "Invoice" i ON i.id = ii."invoiceId"
        WHERE i.type = 'SALE'
          AND i.status IN ('PAID', 'PARTIAL_RETURN')
          AND i."createdAt" >= t.start_at
          AND i."createdAt" < t.placed_at
        GROUP BY t.pid
      `),
      this.prisma.$queryRaw<{ productId: string; unitsSold: number; salesUsd: number }[]>(Prisma.sql`
        SELECT
          t.pid AS "productId",
          COALESCE(SUM(GREATEST(ii.quantity - COALESCE(ii."returnedQty", 0), 0)), 0)::double precision AS "unitsSold",
          COALESCE(SUM(
            CASE
              WHEN ii.quantity > 0 THEN ii."totalUsd" * (GREATEST(ii.quantity - COALESCE(ii."returnedQty", 0), 0) / ii.quantity)
              ELSE 0
            END
          ), 0)::double precision AS "salesUsd"
        FROM UNNEST(${pids}::text[], ${placedDates}::timestamptz[]) AS t(pid, placed_at)
        INNER JOIN "InvoiceItem" ii ON ii."productId" = t.pid
        INNER JOIN "Invoice" i ON i.id = ii."invoiceId"
        WHERE i.type = 'SALE'
          AND i.status IN ('PAID', 'PARTIAL_RETURN')
          AND i."createdAt" >= t.placed_at
        GROUP BY t.pid
      `),
    ]);

    const beforeMap = new Map(beforeSalesRows.map((r) => [r.productId, Number(r.unitsSold) || 0]));
    const afterMap = new Map(
      afterSalesRows.map((r) => [
        r.productId,
        { units: Number(r.unitsSold) || 0, usd: Number(r.salesUsd) || 0 },
      ]),
    );

    const catMap = new Map<string, { id: string; name: string; count: number }>();
    const userMap = new Map<string, { id: string; name: string; count: number }>();

    const allItems: ExhibitionImpactItem[] = placedRows.map((r) => {
      const placedDate = new Date(r.placedAt);
      const placedYmd = caracasParts(placedDate).ymd;
      const lastPurchaseDate = priorPurchaseMap.get(r.id) ?? null;
      const lastPurchaseBeforeYmd = lastPurchaseDate ? caracasParts(lastPurchaseDate).ymd : null;
      const daysBeforeExhibition = lastPurchaseBeforeYmd
        ? calendarDaysBetweenYmd(lastPurchaseBeforeYmd, placedYmd)
        : null;
      const daysAfterExhibition = calendarDaysBetweenYmd(placedYmd, todayYmd);
      const unitsSoldBefore = Math.round((beforeMap.get(r.id) ?? 0) * 100) / 100;
      const after = afterMap.get(r.id) ?? { units: 0, usd: 0 };
      const unitsSoldAfter = Math.round(after.units * 100) / 100;
      const salesUsdAfter = Math.round(after.usd * 100) / 100;
      const currentStock = Math.round(Number(r.currentStock) * 100) / 100;
      const outcome = classifyImpactOutcome({
        unitsSoldBefore,
        unitsSoldAfter,
        currentStock,
      });

      if (r.categoryId && r.categoryName) {
        const prev = catMap.get(r.categoryId);
        if (prev) prev.count++;
        else catMap.set(r.categoryId, { id: r.categoryId, name: r.categoryName, count: 1 });
      }
      if (r.placedById && r.placedByName) {
        const prev = userMap.get(r.placedById);
        if (prev) prev.count++;
        else userMap.set(r.placedById, { id: r.placedById, name: r.placedByName, count: 1 });
      }

      return {
        id: r.id,
        code: r.code,
        name: r.name,
        supplierRef: r.supplierRef,
        categoryId: r.categoryId,
        categoryName: r.categoryName,
        brandName: r.brandName,
        priceDetal: Math.round(Number(r.priceDetal) * 100) / 100,
        currentStock,
        isExhibited: Boolean(r.isExhibited),
        exhibitionLocation: r.exhibitionLocation,
        placedAt: placedDate.toISOString(),
        placedYmd,
        placedById: r.placedById,
        placedByName: r.placedByName,
        lastPurchaseBeforeYmd,
        daysBeforeExhibition,
        unitsSoldBefore,
        daysAfterExhibition,
        unitsSoldAfter,
        salesUsdAfter,
        outcome,
        isRecent: isRecentExhibition(daysAfterExhibition),
      };
    });

    const summary = summarizeImpactItems(allItems);
    const filtered = filterImpactItems(allItems, {
      zeroSalesBeforeOnly: query.zeroSalesBeforeOnly === 'true',
      minDaysBefore: query.minDaysBefore && query.minDaysBefore > 0 ? Number(query.minDaysBefore) : 0,
      outcome: query.outcome || 'ALL',
      categoryId: query.categoryId?.trim() || undefined,
      placedById: query.placedById?.trim() || undefined,
      search: query.search?.trim() || undefined,
    });
    const sorted = sortImpactItems(filtered, sortMode);
    const filteredSummary = summarizeImpactItems(sorted);

    return {
      from: fromYmd,
      to: toYmd,
      sort: sortMode,
      summary,
      filteredSummary,
      categories: Array.from(catMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'es')),
      users: Array.from(userMap.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'es')),
      data: sorted,
    };
  }

  /**
   * Auditoria de articulos marcados como "No exhibible" con resumen por usuario.
   * Nunca expone costUsd.
   */
  async findNotExhibitable(query: QueryNotExhibitableDto, opts: { paginate?: boolean } = {}) {
    const paginate = opts.paginate !== false;
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(query.limit) || 50));

    const allRaw = await this.prisma.product.findMany({
      where: { isActive: true, isService: false, notExhibitable: true },
      select: {
        id: true,
        code: true,
        name: true,
        supplierRef: true,
        location: true,
        priceDetal: true,
        isExhibited: true,
        notExhibitableAt: true,
        notExhibitableById: true,
        notExhibitableBy: { select: { id: true, name: true } },
        categoryId: true,
        category: { select: { id: true, name: true } },
        brand: { select: { id: true, name: true } },
        stock: { select: { quantity: true } },
      },
      orderBy: [{ notExhibitableAt: 'desc' }, { name: 'asc' }],
    });

    const allItems = allRaw.map((p) => {
      const totalStock = Math.round(p.stock.reduce((s, x) => s + x.quantity, 0) * 100) / 100;
      return {
        id: p.id,
        code: p.code,
        name: p.name,
        supplierRef: p.supplierRef,
        warehouseLocation: p.location,
        priceDetal: Math.round(Number(p.priceDetal) * 100) / 100,
        totalStock,
        categoryId: p.categoryId,
        categoryName: p.category?.name ?? null,
        brandName: p.brand?.name ?? null,
        notExhibitableAt: p.notExhibitableAt ? p.notExhibitableAt.toISOString() : null,
        notExhibitableById: p.notExhibitableById,
        notExhibitableByName: p.notExhibitableBy?.name ?? null,
      };
    });

    // Resumen global y conteo por exhibidor (siempre sobre todos los no exhibibles activos para auditar)
    let inStock = 0;
    const byUserMap = new Map<
      string,
      { userId: string; userName: string; count: number; inStockCount: number }
    >();
    const catMap = new Map<string, { id: string; name: string; count: number }>();

    for (const it of allItems) {
      const hasStock = it.totalStock > 0;
      if (hasStock) inStock++;

      const uid = it.notExhibitableById || '__unknown__';
      const uname = it.notExhibitableByName || 'Sin registro';
      const prevU = byUserMap.get(uid);
      if (prevU) {
        prevU.count++;
        if (hasStock) prevU.inStockCount++;
      } else {
        byUserMap.set(uid, {
          userId: uid,
          userName: uname,
          count: 1,
          inStockCount: hasStock ? 1 : 0,
        });
      }

      if (it.categoryId && it.categoryName) {
        const prevC = catMap.get(it.categoryId);
        if (prevC) prevC.count++;
        else catMap.set(it.categoryId, { id: it.categoryId, name: it.categoryName, count: 1 });
      }
    }

    const q = (query.search || '').trim().toLowerCase();
    const inStockOnly = query.inStockOnly === 'true';
    const markedById = query.markedById?.trim() || '';
    const categoryId = query.categoryId?.trim() || '';

    const filtered = allItems.filter((it) => {
      if (markedById) {
        if (markedById === '__unknown__') {
          if (it.notExhibitableById !== null) return false;
        } else if (it.notExhibitableById !== markedById) {
          return false;
        }
      }
      if (categoryId && it.categoryId !== categoryId) return false;
      if (inStockOnly && it.totalStock <= 0) return false;
      if (q) {
        const hay = `${it.code} ${it.name} ${it.supplierRef || ''} ${it.warehouseLocation || ''} ${it.categoryName || ''} ${it.notExhibitableByName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const total = filtered.length;
    const totalPages = Math.ceil(total / limit);
    const data = paginate ? filtered.slice((page - 1) * limit, page * limit) : filtered;

    return {
      data,
      summary: {
        total: allItems.length,
        inStock,
        outOfStock: allItems.length - inStock,
      },
      byUser: Array.from(byUserMap.values()).sort(
        (a, b) => b.count - a.count || a.userName.localeCompare(b.userName, 'es'),
      ),
      categories: Array.from(catMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'es')),
      meta: { total, page, limit, totalPages },
    };
  }
}
