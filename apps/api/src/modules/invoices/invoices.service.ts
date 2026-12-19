import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { writeCashLedger } from '../../common/cash-ledger';
import { recordPaymentToBank, removeBankMovements } from '../../common/bank-ledger';
import { syncExhibitionAfterSale } from '../../common/exhibition-sync';
import { PrismaService } from '../../prisma/prisma.service';
import {
  resolveBregaPct,
  effectiveCost,
  computeInvoiceLineTotals,
  computePriceWithForcedBrega,
} from '../../common/pricing';
import { buildCategoryBregaMap } from '../../common/category-brega';
import { CreateInvoiceDto, CreateInvoiceItemDto } from './dto/create-invoice.dto';
import { PayInvoiceDto } from './dto/pay-invoice.dto';
import { UpdatePaymentMethodsDto } from './dto/update-payment-methods.dto';
import { UserRole } from '@prisma/client';
import { caracasDateKey, caracasDayStart, caracasDayEnd } from '../../common/timezone';
import { normalizeCustomerName } from '../../common/normalize-text';
import { buildPrintAreaGroups } from '../print-jobs/print-area-grouping';
import { CombosService } from '../combos/combos.service';
import {
  ComboCartInput,
  ComboResolvedItem,
  evaluateCombos,
} from '../combos/combo-engine';

export const LOCK_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes

// true si la factura esta tomada (retomada en el POS) y el bloqueo no ha vencido.
export function isLockActive(lockedById: string | null, lockedAt: Date | null): boolean {
  return !!lockedById && !!lockedAt && Date.now() - new Date(lockedAt).getTime() < LOCK_EXPIRY_MS;
}

// Datos extra que el portal de clientes graba junto con la factura en espera.
export interface PortalInvoiceExtra {
  fromPortal?: boolean;
  portalNote?: string | null;
  clientUpdatedAt?: Date;
}

const IVA_RATES: Record<string, number> = {
  EXEMPT: 0,
  REDUCED: 0.08,
  GENERAL: 0.16,
  SPECIAL: 0.31,
};

@Injectable()
export class InvoicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly combosService: CombosService,
  ) {}

  /**
   * Valida si el usuario/empresa/caja pueden aplicar la opción "Quitar IVA" desde el POS.
   * Reglas: opt-in en CompanyConfig.allowPosExcludeIva, roles SELLER/CASHIER/SUPERVISOR/ADMIN,
   * y únicamente cajas NO fiscales (Notas de Entrega).
   */
  private assertCanExcludeIva(
    config: { allowPosExcludeIva?: boolean | null } | null,
    user: { role: UserRole },
    serie: { isFiscal?: boolean | null } | null | undefined,
  ) {
    if (!config?.allowPosExcludeIva) {
      throw new BadRequestException(
        'La opción "Quitar IVA" en el POS no está habilitada para esta empresa.',
      );
    }
    if (
      user.role !== 'ADMIN' &&
      user.role !== 'SUPERVISOR' &&
      user.role !== 'CASHIER' &&
      user.role !== 'SELLER'
    ) {
      throw new ForbiddenException(
        'Solo vendedores, cajeros, supervisores o administradores pueden quitar el IVA en el POS.',
      );
    }
    if (serie?.isFiscal) {
      throw new BadRequestException(
        'No se puede aplicar "Quitar IVA" en una caja fiscal. Desmarca "Quitar IVA" o usa una caja no fiscal (Nota de Entrega).',
      );
    }
  }

  /**
   * Valida si el usuario/empresa/caja pueden aplicar la opción "Agregar brecha" desde el POS.
   * Reglas: opt-in en CompanyConfig.allowPosExcludeIva, roles SELLER/CASHIER/SUPERVISOR/ADMIN,
   * mutuamente excluyente con excludeIva, y únicamente cajas FISCALES.
   */
  private assertCanApplyBrecha(
    config: { allowPosExcludeIva?: boolean | null } | null,
    user: { role: UserRole },
    serie: { isFiscal?: boolean | null } | null | undefined,
    excludeIva: boolean,
  ) {
    if (!config?.allowPosExcludeIva) {
      throw new BadRequestException(
        'La opción "Agregar brecha" en el POS no está habilitada para esta empresa.',
      );
    }
    if (
      user.role !== 'ADMIN' &&
      user.role !== 'SUPERVISOR' &&
      user.role !== 'CASHIER' &&
      user.role !== 'SELLER'
    ) {
      throw new ForbiddenException(
        'Solo vendedores, cajeros, supervisores o administradores pueden agregar brecha en el POS.',
      );
    }
    if (excludeIva) {
      throw new BadRequestException(
        'No se pueden activar "Quitar IVA" y "Agregar brecha" al mismo tiempo.',
      );
    }
    if (!serie?.isFiscal) {
      throw new BadRequestException(
        'No se puede aplicar "Agregar brecha" en una caja no fiscal. Usa una caja fiscal o desactiva "Agregar brecha".',
      );
    }
  }

  /**
   * Candado de modo automático obligatorio cuando `CompanyConfig.allowPosExcludeIva` está activo:
   * - Cajas fiscales: `applyBrecha` debe estar activo.
   * - Cajas no fiscales (y no exentas): `excludeIva` debe estar activo.
   * Únicamente un usuario `ADMIN` puede desactivarlo en una factura puntual.
   * Los pedidos del portal (`CLIENT`) y tótem (`TOTEM`) quedan excluidos al crearse porque
   * no eligen caja; el modo se aplica cuando el cajero los retoma en el POS.
   */
  private assertMandatoryPosPriceMode(
    config: { allowPosExcludeIva?: boolean | null } | null,
    user: { role: UserRole },
    serie: { isFiscal?: boolean | null; isVatExempt?: boolean | null } | null | undefined,
    excludeIva: boolean,
    applyBrecha: boolean,
  ) {
    if (!config?.allowPosExcludeIva || !serie) return;
    if (user.role === 'ADMIN') return;
    if (user.role !== 'CASHIER' && user.role !== 'SUPERVISOR' && user.role !== 'SELLER') return;

    if (serie.isFiscal && !applyBrecha) {
      throw new ForbiddenException(
        'En cajas fiscales "Agregar brecha" es obligatorio; solo un administrador puede desactivarlo. Si es una pre-factura anterior, retómala en el POS para actualizar los precios.',
      );
    }
    if (!serie.isFiscal && !serie.isVatExempt && !excludeIva) {
      throw new ForbiddenException(
        'En cajas no fiscales "Quitar IVA" es obligatorio; solo un administrador puede desactivarlo. Si es una pre-factura anterior, retómala en el POS para actualizar los precios.',
      );
    }
  }

  /**
   * Cuando `applyBrecha` está activo en caja fiscal, ajusta los precios de catálogo de los artículos
   * que NO tienen brecha (`bregaApplies === false`) y que no fueron editados manualmente (`!priceOverridden`).
   * Los artículos que ya tienen brecha y los servicios conservan su precio intacto.
   */
  private applyForcedBregaToDtoItems(
    dtoItems: CreateInvoiceItemDto[],
    productMap: Map<string, any>,
    catBregaMap: Map<string, number>,
    bregaGlobalPct: number,
  ): CreateInvoiceItemDto[] {
    return dtoItems.map((item) => {
      if (item.priceOverridden) return item;
      const product = productMap.get(item.productId);
      if (!product || product.bregaApplies || product.isService) return item;
      const basePrice = item.unitPrice ?? product.priceDetal;
      const isMayorPrice =
        Math.abs(basePrice - product.priceMayor) < 0.005 &&
        Math.abs(product.priceMayor - product.priceDetal) >= 0.005;
      const forced = computePriceWithForcedBrega({
        basePrice,
        costUsd: product.costUsd,
        gananciaPct: product.gananciaPct,
        gananciaMayorPct: product.gananciaMayorPct,
        priceType: isMayorPrice ? 'MAYOR' : 'DETAL',
        ivaType: product.ivaType,
        manualPrice: product.manualPrice,
        isService: product.isService,
        bregaApplies: product.bregaApplies,
        categoryBregaPct: product.categoryId ? (catBregaMap.get(product.categoryId) ?? 0) : 0,
        bregaGlobalPct,
      });
      return { ...item, unitPrice: forced.priceWithBrega };
    });
  }

  private async resolveInvoiceItemsWithCombos(
    dtoItems: CreateInvoiceItemDto[],
    productMap: Map<
      string,
      {
        id: string;
        categoryId: string | null;
        brandId: string | null;
        priceDetal: number;
      }
    >,
    config: { combosEnabled?: boolean | null } | null,
    customerId: string | null,
  ): Promise<ComboResolvedItem[]> {
    if (!config?.combosEnabled) {
      return dtoItems.map((item) => {
        const product = productMap.get(item.productId)!;
        const priceOverridden = Boolean(
          item.priceOverridden ||
            (item.unitPrice != null && Math.abs(item.unitPrice - product.priceDetal) > 0.001),
        );
        return {
          productId: item.productId,
          quantity: item.quantity,
          unitPrice: item.unitPrice ?? product.priceDetal,
          discountPct: item.discountPct || 0,
          priceOverridden,
          comboId: null,
          comboName: null,
          comboRole: null,
          comboApplications: null,
          comboOriginalPriceUsd: null,
        };
      });
    }

    const isGroupCompany = customerId
      ? (
          await this.prisma.customer.findUnique({
            where: { id: customerId },
            select: { isGroupCompany: true },
          })
        )?.isGroupCompany ?? false
      : false;

    const { combos, categoryParentMap } = await this.combosService.getActiveRulesForEvaluation();

    const inputs: ComboCartInput[] = dtoItems.map((item) => {
      const product = productMap.get(item.productId)!;
      // Solo tratar un unitPrice distinto a priceDetal como override manual si priceOverridden es true
      // (o si no llegó el flag, p.ej. createFromOnlineOrder). Si el POS envía priceOverridden: false
      // y discountPct: 0, el motor recalcula combos usando product.priceDetal.
      const isManualPriceOverride =
        item.priceOverridden === true ||
        (item.priceOverridden === undefined &&
          item.unitPrice != null &&
          Math.abs(item.unitPrice - product.priceDetal) > 0.001);

      return {
        productId: item.productId,
        categoryId: product.categoryId,
        brandId: product.brandId,
        priceDetal: product.priceDetal,
        quantity: item.quantity,
        unitPrice: isManualPriceOverride
          ? (item.unitPrice ?? product.priceDetal)
          : product.priceDetal,
        discountPct: item.discountPct || 0,
        priceOverridden: isManualPriceOverride,
      };
    });

    const { resolvedItems } = evaluateCombos(inputs, combos, {
      todayKey: caracasDateKey(),
      isGroupCompany,
      categoryParentMap,
    });

    return resolvedItems;
  }

  async findAll(filters: {
    status?: string;
    paymentType?: string;
    customerId?: string;
    sellerId?: string;
    cashRegisterId?: string;
    search?: string;
    from?: string;
    to?: string;
    page?: number;
    limit?: number;
    fiscalPrinted?: string;
    groupOnly?: string;
  }) {
    const page = filters.page || 1;
    const limit = filters.limit || 20;
    const where: any = {};

    if (filters.status) where.status = filters.status;
    if (filters.paymentType) where.paymentType = filters.paymentType;
    if (filters.fiscalPrinted === 'true') where.fiscalPrinted = true;
    if (filters.fiscalPrinted === 'false') where.fiscalPrinted = false;
    if (filters.customerId) where.customerId = filters.customerId;
    if (filters.sellerId) where.sellerId = filters.sellerId;
    if (filters.cashRegisterId) where.cashRegisterId = filters.cashRegisterId;
    // Solo facturas a empresas del grupo (usado por el KPI "Ventas del grupo" del dashboard).
    if (filters.groupOnly === 'true') where.customer = { isGroupCompany: true };

    // Unified search: invoice number, fiscal number, customer name, or customer rif
    if (filters.search) {
      where.OR = [
        { number: { contains: filters.search, mode: 'insensitive' } },
        { fiscalNumber: { contains: filters.search, mode: 'insensitive' } },
        { customer: { name: { contains: filters.search, mode: 'insensitive' } } },
        { customer: { rif: { contains: filters.search, mode: 'insensitive' } } },
      ];
    }

    if (filters.from || filters.to) {
      where.createdAt = {};
      if (filters.from) {
        where.createdAt.gte = caracasDayStart(filters.from);
      }
      if (filters.to) {
        where.createdAt.lte = caracasDayEnd(filters.to);
      }
    }

    const [data, total] = await Promise.all([
      this.prisma.invoice.findMany({
        where,
        include: {
          customer: { select: { id: true, name: true, rif: true } },
          seller: { select: { id: true, code: true, name: true } },
          cashRegister: { select: { id: true, code: true, name: true } },
          serie: { select: { id: true, name: true, prefix: true, isFiscal: true, comPort: true } },
          _count: { select: { items: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.invoice.count({ where }),
    ]);

    return { data, total, page, totalPages: Math.ceil(total / limit) };
  }

  /**
   * Suma la cantidad comprometida por producto en TODAS las facturas en espera
   * (status PENDING, de cualquier dia/vendedor/caja). El stock solo se descuenta al
   * pagar, asi que estos items aun figuran en el stock real; el POS resta este mapa
   * para mostrar el "Disponible". Devuelve { [productId]: cantidadReservada }.
   */
  async getReservedStock(): Promise<Record<string, number>> {
    const grouped = await this.prisma.invoiceItem.groupBy({
      by: ['productId'],
      where: { invoice: { status: 'PENDING' } },
      _sum: { quantity: true },
    });
    const map: Record<string, number> = {};
    for (const g of grouped) {
      const qty = g._sum.quantity || 0;
      if (qty > 0) map[g.productId] = qty;
    }
    return map;
  }

  async findPending(todayOnly = false) {
    // Con "Conservar facturas en espera" el cajon del POS muestra TODAS (no solo las de hoy),
    // porque ya no se borran a medianoche y los pedidos duran varios dias.
    if (todayOnly) {
      const cfg = await this.prisma.companyConfig.findUnique({
        where: { id: 'singleton' },
        select: { keepPendingInvoices: true },
      });
      if (cfg?.keepPendingInvoices) todayOnly = false;
    }

    const where: any = { status: 'PENDING' };

    if (todayOnly) {
      // "Hoy" segun la zona horaria de Venezuela (America/Caracas, UTC-4), NO la del
      // servidor ni un rango UTC-naive: una factura aparcada de noche en Caracas cae
      // en el dia UTC siguiente, y con el rango viejo desaparecia de "facturas en espera".
      const ymd = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'America/Caracas',
        year: 'numeric', month: '2-digit', day: '2-digit',
      }).format(new Date());
      const startOfDay = new Date(`${ymd}T00:00:00.000-04:00`);
      const endOfDay = new Date(`${ymd}T23:59:59.999-04:00`);
      where.createdAt = { gte: startOfDay, lte: endOfDay };
    }

    const invoices = await this.prisma.invoice.findMany({
      where,
      include: {
        customer: { select: { id: true, name: true, documentType: true, rif: true } },
        seller: { select: { id: true, code: true, name: true } },
        intendedPaymentMethod: { select: { id: true, name: true } },
        items: {
          take: 3,
          select: { id: true, productName: true, quantity: true },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    // Add item count for summary
    const invoiceIds = invoices.map((i) => i.id);
    const itemCounts = await this.prisma.invoiceItem.groupBy({
      by: ['invoiceId'],
      where: { invoiceId: { in: invoiceIds } },
      _count: true,
    });
    const countMap = new Map(itemCounts.map((c) => [c.invoiceId, c._count]));

    // Get locker names
    const lockerIds = invoices.filter((i) => i.lockedById).map((i) => i.lockedById!);
    const lockers = lockerIds.length > 0
      ? await this.prisma.user.findMany({ where: { id: { in: lockerIds } }, select: { id: true, name: true } })
      : [];
    const lockerMap = new Map(lockers.map((u) => [u.id, u.name]));

    // Marcar cuales facturas vienen de la tienda online (para el badge del cajon de "en espera").
    const onlineOrders = invoiceIds.length > 0
      ? await this.prisma.onlineOrder.findMany({
          where: { invoiceId: { in: invoiceIds } },
          select: { invoiceId: true, number: true },
        })
      : [];
    const onlineOrderMap = new Map(onlineOrders.map((o) => [o.invoiceId!, o.number]));

    const now = Date.now();
    return invoices.map((inv) => {
      // Auto-expire locks older than 10 minutes
      const lockExpired = inv.lockedAt && (now - inv.lockedAt.getTime() > LOCK_EXPIRY_MS);
      const isLocked = inv.lockedById && !lockExpired;

      return {
        ...inv,
        totalItems: countMap.get(inv.id) || 0,
        onlineOrderNumber: onlineOrderMap.get(inv.id) || null,
        lockedById: isLocked ? inv.lockedById : null,
        lockedAt: isLocked ? inv.lockedAt : null,
        lockedByName: isLocked ? lockerMap.get(inv.lockedById!) || null : null,
      };
    });
  }

  async findOne(id: string) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      include: {
        customer: true,
        cashRegister: true,
        serie: { select: { id: true, name: true, prefix: true, isFiscal: true, comPort: true } },
        items: true,
        payments: { include: { method: true, changeMethod: true } },
        receivables: {
          include: {
            payments: {
              orderBy: { createdAt: 'desc' },
              include: {
                method: true,
                receipt: { select: { id: true, number: true } },
              },
            },
          },
        },
        seller: { select: { id: true, code: true, name: true } },
        cashier: { select: { id: true, name: true } },
      },
    });
    if (!invoice) throw new NotFoundException('Factura no encontrada');

    // Enrich items with product codes for fiscal reprint
    const productIds = invoice.items.map(i => i.productId);
    const products = productIds.length > 0
      ? await this.prisma.product.findMany({
          where: { id: { in: productIds } },
          select: {
            id: true,
            code: true,
            supplierRef: true,
            priceDetal: true,
            priceMayor: true,
            ivaType: true,
            bregaApplies: true,
            costUsd: true,
            gananciaPct: true,
            gananciaMayorPct: true,
            manualPrice: true,
            isService: true,
            categoryId: true,
          },
        })
      : [];
    const prodById = new Map(products.map(p => [p.id, p]));

    // Caja de cada pago: el pago NO guarda cashSessionId, pero el libro mayor de caja
    // (CashLedgerEntry) si — al cobrar se escribio una fila SALE_PAYMENT por metodo con la
    // sesion abierta. Todas las lineas de una factura comparten la misma sesion/caja, y la
    // correccion de metodos mueve el methodId de la fila del ledger en sitio, asi que el
    // mapeo por methodId es fiable. Si no hay fila (factura vieja sin ledger) -> null (—).
    const saleLedger = await this.prisma.cashLedgerEntry.findMany({
      where: { sourceId: id, sourceType: 'SALE_PAYMENT' },
      orderBy: { createdAt: 'asc' },
      select: {
        methodId: true,
        cashSession: { select: { cashRegister: { select: { id: true, name: true, code: true } } } },
      },
    });
    const regByMethod = new Map<string, { id: string; name: string; code: string }>();
    for (const e of saleLedger) {
      if (e.methodId && e.cashSession?.cashRegister && !regByMethod.has(e.methodId)) {
        regByMethod.set(e.methodId, e.cashSession.cashRegister);
      }
    }
    const fallbackReg = saleLedger[0]?.cashSession?.cashRegister ?? null;

    return {
      ...invoice,
      payments: invoice.payments.map(p => ({
        ...p,
        cashRegister: (p.methodId && regByMethod.get(p.methodId)) || fallbackReg || null,
      })),
      items: invoice.items.map(item => {
        const prod = prodById.get(item.productId);
        return {
          ...item,
          productCode: prod?.code || null,
          supplierRef: prod?.supplierRef || null,
          priceDetal: prod?.priceDetal ?? null,
          priceMayor: prod?.priceMayor ?? null,
          productIvaType: prod?.ivaType ?? item.ivaType,
          productBregaApplies: prod?.bregaApplies ?? true,
          productCostUsd: prod?.costUsd ?? 0,
          productGananciaPct: prod?.gananciaPct ?? 0,
          productGananciaMayorPct: prod?.gananciaMayorPct ?? 0,
          productManualPrice: prod?.manualPrice ?? false,
          productIsService: prod?.isService ?? false,
          productCategoryId: prod?.categoryId ?? null,
        };
      }),
      receivables: invoice.receivables.map(r => ({
        ...r,
        balanceUsd: r.amountUsd - r.paidAmountUsd,
      })),
    };
  }

  async create(
    dto: CreateInvoiceDto,
    user: { id: string; role: UserRole },
    extra?: PortalInvoiceExtra,
  ) {
    // Get today's exchange rate
    const today = caracasDateKey();
    const rate = await this.prisma.exchangeRate.findUnique({ where: { date: today } });
    if (!rate) {
      throw new BadRequestException(
        'No hay tasa BCV registrada para hoy. Registra la tasa antes de facturar',
      );
    }

    // Get company config for brega calculation
    const config = await this.prisma.companyConfig.findFirst();
    const bregaGlobalPct = config?.bregaGlobalPct || 0;
    const catBregaMap = await buildCategoryBregaMap(this.prisma);

    // Auto-assign default customer if none provided
    let customerId = dto.customerId || null;
    if (!customerId && config?.defaultCustomerId) {
      customerId = config.defaultCustomerId;
    }

    // Validate customer exists
    if (customerId) {
      const customerExists = await this.prisma.customer.findUnique({
        where: { id: customerId },
        select: { id: true },
      });
      if (!customerExists) {
        throw new BadRequestException(
          `Cliente con ID ${customerId} no existe. Verifique que el cliente no haya sido eliminado.`,
        );
      }
    }

    const excludeIva = !!dto.excludeIva;
    const applyBrecha = !!dto.applyBrecha;

    // Determine cash register
    let cashRegisterId = dto.cashRegisterId;
    if (!cashRegisterId) {
      const session = await this.prisma.cashSession.findFirst({
        where: { openedById: user.id, status: 'OPEN' },
      });
      if (session) {
        cashRegisterId = session.cashRegisterId;
      } else {
        // Use matching active register for sellers/admins creating pre-invoices without a register selected
        let defaultRegister = null;
        if (excludeIva) {
          defaultRegister = await this.prisma.cashRegister.findFirst({
            where: { isActive: true, serie: { isFiscal: false } },
          });
        } else if (applyBrecha) {
          defaultRegister = await this.prisma.cashRegister.findFirst({
            where: { isActive: true, serie: { isFiscal: true } },
          });
        }
        if (!defaultRegister) {
          defaultRegister = await this.prisma.cashRegister.findFirst({
            where: { isActive: true },
          });
        }
        if (!defaultRegister) {
          throw new BadRequestException('No hay cajas registradoras disponibles');
        }
        cashRegisterId = defaultRegister.id;
      }
    }

    // Determine seller. BLINDAJE anti-fuga de vendedor: un usuario rol SELLER siempre
    // factura a su PROPIO vendedor. En el POS, retomar una factura en espera de otro
    // vendedor deja su sellerId "pegado" en la sesion (setSelectedSellerId), y sin este
    // guard esa seleccion se colaba a las facturas NUEVAS que creaba despues -> ventas
    // atribuidas al vendedor equivocado. Solo ADMIN/SUPERVISOR pueden asignar otro
    // vendedor (dto.sellerId). El flujo legitimo de retomar-y-editar usa updateItems(),
    // no este create(), asi que el vendedor original se respeta ahi.
    const userSeller = await this.prisma.seller.findUnique({
      where: { userId: user.id },
    });
    let sellerId: string | null;
    if (user.role === 'SELLER') {
      sellerId = userSeller?.id ?? null;
    } else {
      sellerId = dto.sellerId || userSeller?.id || null;
    }

    if (excludeIva || applyBrecha || config?.allowPosExcludeIva) {
      const registerSerie = await this.prisma.serie.findUnique({
        where: { cashRegisterId },
        select: { isFiscal: true, isVatExempt: true },
      });
      if (excludeIva) {
        this.assertCanExcludeIva(config, user, registerSerie);
      }
      if (applyBrecha) {
        this.assertCanApplyBrecha(config, user, registerSerie, excludeIva);
      }
      this.assertMandatoryPosPriceMode(config, user, registerSerie, excludeIva, applyBrecha);
    }

    // Fetch products and calculate totals
    const productIds = dto.items.map((i) => i.productId);
    const products = await this.prisma.product.findMany({
      where: { id: { in: productIds } },
    });

    const productMap = new Map(products.map((p) => [p.id, p]));

    for (const item of dto.items) {
      const product = productMap.get(item.productId);
      if (!product) throw new BadRequestException(`Producto ${item.productId} no encontrado`);
      if (!product.isActive) throw new BadRequestException(`El producto "${product.name}" esta desactivado y no se puede facturar`);
      if (product.saleBlocked) throw new BadRequestException(`El producto "${product.name}" esta bloqueado para la venta`);
    }

    const itemsForCombos = applyBrecha
      ? this.applyForcedBregaToDtoItems(dto.items, productMap, catBregaMap, bregaGlobalPct)
      : dto.items;

    const resolvedItems = await this.resolveInvoiceItemsWithCombos(
      itemsForCombos,
      productMap,
      config,
      customerId,
    );

    let subtotalUsd = 0;
    let subtotalBsAccum = 0;
    let ivaBsAccum = 0;
    const ivaBreakdown: Record<string, number> = {};
    const itemsData: any[] = [];

    for (const resolved of resolvedItems) {
      const product = productMap.get(resolved.productId)!;

      // priceDetal already includes IVA — extract base price using original product rate
      const priceWithIva = resolved.unitPrice ?? product.priceDetal;
      // La maquina fiscal rechaza lineas en 0 -> no permitir precio 0 en la factura
      if (priceWithIva == null || priceWithIva <= 0) {
        throw new BadRequestException(`El articulo "${product.name}" no puede facturarse con precio 0 (la maquina fiscal lo rechaza). Configurale un precio.`);
      }

      // Apply line discount
      const discountPct = resolved.discountPct || 0;
      // Descuento maximo permitido: 90%
      if (discountPct > 90) {
        throw new BadRequestException(`El descuento maximo permitido es 90% (articulo "${product.name}").`);
      }

      // At pre-invoice creation, use the product's original IVA type unless excludeIva is active.
      // Serie VAT exemption is applied at payment time based on the cashier's serie.
      const lineCalc = computeInvoiceLineTotals({
        priceWithIva,
        productIvaType: product.ivaType,
        quantity: resolved.quantity,
        discountPct,
        exchangeRate: rate.rate,
        excludeIva,
        serieIsVatExempt: false,
      });

      // costUsd guardado en la factura = costo efectivo (con brecha si aplica o si fue forzada en caja fiscal). Clave para el margen.
      const bregaPct = resolveBregaPct({
        bregaApplies: product.bregaApplies || (applyBrecha && !product.isService),
        categoryBregaPct: product.categoryId ? (catBregaMap.get(product.categoryId) ?? 0) : 0,
        bregaGlobalPct,
      });
      const costUsd = effectiveCost(product.costUsd, bregaPct);
      const costBs = Math.round(costUsd * rate.rate * 100) / 100;
      const comboOriginalPriceBs =
        resolved.comboOriginalPriceUsd != null
          ? Math.round(resolved.comboOriginalPriceUsd * rate.rate * 100) / 100
          : null;

      subtotalUsd += lineCalc.lineSubtotal;
      subtotalBsAccum += lineCalc.lineSubtotalBs;
      ivaBsAccum += lineCalc.lineIvaBs;
      ivaBreakdown[lineCalc.effectiveIvaType] =
        (ivaBreakdown[lineCalc.effectiveIvaType] || 0) + lineCalc.ivaAmount;

      itemsData.push({
        productId: product.id,
        productName: product.name,
        quantity: resolved.quantity,
        unitPrice: lineCalc.baseUnitPrice,
        ivaType: lineCalc.effectiveIvaType,
        ivaAmount: lineCalc.ivaAmount,
        totalUsd: lineCalc.totalUsd,
        unitPriceBs: lineCalc.unitPriceBs,
        ivaAmountBs: lineCalc.lineIvaBs,
        totalBs: lineCalc.lineTotalBs,
        unitPriceWithoutIva: lineCalc.unitPriceWithoutIva,
        unitPriceWithoutIvaBs: lineCalc.unitPriceWithoutIvaBs,
        discountPct,
        costUsd,
        costBs,
        bregaPct,
        priceOverridden: resolved.comboRole === 'REWARD' ? false : resolved.priceOverridden,
        wasOnSale: product.isOnSale, // snapshot: el reporte de ofertas vendidas no depende de la marca actual
        comboId: resolved.comboId,
        comboName: resolved.comboName,
        comboRole: resolved.comboRole,
        comboApplications: resolved.comboApplications,
        comboOriginalPriceUsd: resolved.comboOriginalPriceUsd,
        comboOriginalPriceBs,
      });
    }

    const totalIva = Object.values(ivaBreakdown).reduce((s, v) => s + v, 0);
    const totalUsd = subtotalUsd + totalIva;

    // All invoices start as PENDING without correlative number
    // Number will be assigned at payment time to avoid gaps
    const invoice = await this.prisma.invoice.create({
      data: {
        number: null,
        cashRegisterId,
        customerId,
        status: 'PENDING',
        excludeIva,
        applyBrecha,
        subtotalUsd: Math.round(subtotalUsd * 100) / 100,
        ivaUsd: Math.round(totalIva * 100) / 100,
        totalUsd: Math.round(totalUsd * 100) / 100,
        subtotalBs: Math.round(subtotalBsAccum * 100) / 100,
        ivaBs: Math.round(ivaBsAccum * 100) / 100,
        totalBs: Math.round((subtotalBsAccum + ivaBsAccum) * 100) / 100,
        exchangeRate: rate.rate,
        notes: dto.notes,
        intendedPaymentMethodId: dto.intendedPaymentMethodId || null,
        createdById: user.id,
        sellerId,
        ...(extra ?? {}),
        items: { create: itemsData },
      },
      include: {
        items: true,
        customer: true,
        seller: { select: { id: true, code: true, name: true } },
        cashRegister: { select: { id: true, code: true, name: true } },
      },
    });

    return invoice;
  }

  // Convierte un traslado socio en una factura de venta PENDIENTE (para retomar en el POS y
  // asignarle vendedor/caja). Toma los articulos y cantidades del traslado y los factura a
  // PRECIO DE VENTA de la empresa (priceDetal, via create() sin unitPrice). Cliente por defecto
  // (create() cae al defaultCustomerId); sin vendedor preseleccionado. Los articulos que no
  // existan / esten inactivos / bloqueados / sin precio se OMITEN y se reportan.
  async createFromPartnerTransfer(
    transferId: string,
    user: { id: string; role: UserRole },
  ) {
    const transfer = await this.prisma.partnerTransfer.findUnique({
      where: { id: transferId },
    });
    if (!transfer) throw new NotFoundException('Traslado no encontrado');

    const rawItems: any[] = Array.isArray(transfer.items) ? (transfer.items as any[]) : [];
    // Agrupar por codigo sumando cantidades (por si un codigo se repite en el traslado)
    const qtyByCode = new Map<string, number>();
    for (const it of rawItems) {
      const code = String(it?.code || '').trim();
      if (!code) continue;
      const qty = Number(it?.quantity ?? it?.requestedQuantity ?? 0);
      if (qty > 0) qtyByCode.set(code, (qtyByCode.get(code) || 0) + qty);
    }
    if (qtyByCode.size === 0) {
      throw new BadRequestException('El traslado no tiene articulos con cantidad valida para facturar');
    }

    const codes = Array.from(qtyByCode.keys());
    const products = await this.prisma.product.findMany({ where: { code: { in: codes } } });
    const byCode = new Map(products.map((p) => [p.code, p]));

    const items: { productId: string; quantity: number }[] = [];
    const skipped: { code: string; reason: string }[] = [];
    for (const [code, qty] of qtyByCode) {
      const p = byCode.get(code);
      if (!p) { skipped.push({ code, reason: 'no existe en el catalogo' }); continue; }
      if (!p.isActive) { skipped.push({ code, reason: 'producto desactivado' }); continue; }
      if (p.saleBlocked) { skipped.push({ code, reason: 'bloqueado para la venta' }); continue; }
      if (!p.priceDetal || p.priceDetal <= 0) { skipped.push({ code, reason: 'sin precio de venta' }); continue; }
      items.push({ productId: p.id, quantity: qty });
    }

    if (items.length === 0) {
      throw new BadRequestException(
        `Ningun articulo del traslado se pudo facturar: ${skipped.map((s) => `${s.code} (${s.reason})`).join(', ')}`,
      );
    }

    // Reusa create(): sin unitPrice -> precio actual de la empresa; sin customerId -> cliente
    // por defecto; el vendedor se asigna al retomar en el POS.
    const invoice = await this.create(
      { items, notes: `Convertida del traslado socio ${transfer.number}` } as any,
      user,
    );

    return { invoice, skipped };
  }

  // Convierte un pedido de la tienda online en una factura de venta PENDIENTE (para retomar en
  // el POS y cobrarla). Requiere el pedido en estado CONFIRMADO (pago ya verificado). Crea el
  // cliente si no existe usando los datos del pedido (dedup por cedula/RIF normalizado), factura
  // los articulos al PRECIO DEL PEDIDO (lo que el cliente pago), y deja rastro en notes + enlaza
  // OnlineOrder.invoiceId y lo marca FACTURADO. Articulos inexistentes/inactivos/bloqueados se OMITEN.
  async createFromOnlineOrder(
    orderId: string,
    user: { id: string; role: UserRole },
  ) {
    const order = await this.prisma.onlineOrder.findUnique({
      where: { id: orderId },
      include: { items: true },
    });
    if (!order) throw new NotFoundException('Pedido no encontrado');
    if (order.invoiceId) {
      throw new BadRequestException('Este pedido ya fue facturado');
    }
    if (order.status !== 'CONFIRMADO') {
      throw new BadRequestException(
        'El pedido debe estar CONFIRMADO (pago verificado) para poder facturarlo',
      );
    }

    // Cliente: buscar por cedula/RIF normalizado; si no existe, crearlo con los datos del pedido.
    const customerId = await this.resolveOnlineOrderCustomer(order);

    // Articulos del pedido al precio que pago el cliente (unitPrice = priceUsd del pedido).
    const codes = order.items.map((it) => it.code).filter(Boolean);
    const products = await this.prisma.product.findMany({ where: { code: { in: codes } } });
    const byCode = new Map(products.map((p) => [p.code, p]));

    const items: { productId: string; quantity: number; unitPrice: number }[] = [];
    const skipped: { code: string; reason: string }[] = [];
    for (const it of order.items) {
      const p = byCode.get(it.code);
      if (!p) { skipped.push({ code: it.code, reason: 'no existe en el catalogo' }); continue; }
      if (!p.isActive) { skipped.push({ code: it.code, reason: 'producto desactivado' }); continue; }
      if (p.saleBlocked) { skipped.push({ code: it.code, reason: 'bloqueado para la venta' }); continue; }
      if (!it.quantity || it.quantity <= 0) { skipped.push({ code: it.code, reason: 'cantidad invalida' }); continue; }
      items.push({ productId: p.id, quantity: it.quantity, unitPrice: it.priceUsd });
    }

    if (items.length === 0) {
      throw new BadRequestException(
        `Ningun articulo del pedido se pudo facturar: ${skipped.map((s) => `${s.code} (${s.reason})`).join(', ')}`,
      );
    }

    const notaPago = order.paymentRef ? ` · Pago Movil: ${order.paymentRef}` : '';
    const invoice = await this.create(
      {
        customerId,
        items,
        notes: `Pedido tienda online ${order.number}${notaPago}`,
      } as any,
      user,
    );

    // Enlazar el pedido con la factura y marcarlo FACTURADO.
    await this.prisma.onlineOrder.update({
      where: { id: order.id },
      data: { invoiceId: invoice.id, status: 'FACTURADO' },
    });

    return { invoice, skipped };
  }

  // Busca un cliente por la cedula/RIF del pedido (normalizado, sin guiones/espacios). Si no lo
  // encuentra lo crea con los datos del pedido. La cedula de la tienda llega como "V-12345678";
  // se separa el tipo de documento del numero. Sin cedula: crea cliente con RIF nulo.
  private async resolveOnlineOrderCustomer(order: {
    customerName: string;
    phone: string | null;
    cedula: string | null;
    email: string | null;
    address: string | null;
  }): Promise<string> {
    const raw = (order.cedula || '').trim();
    let documentType = 'V';
    let rif: string | null = null;
    if (raw) {
      const m = raw.match(/^\s*([VEJGCP])\s*-?\s*(.+)$/i);
      if (m) {
        documentType = m[1].toUpperCase();
        rif = m[2].replace(/[-\s]/g, '');
      } else {
        rif = raw.replace(/[-\s]/g, '');
      }
    }

    // Dedup por RIF normalizado + tipo (misma logica que customers.checkDuplicateRif).
    if (rif) {
      const normalized = rif.toUpperCase();
      const candidates = await this.prisma.customer.findMany({
        where: { isActive: true, rif: { not: null } },
        select: { id: true, rif: true, documentType: true },
      });
      const match = candidates.find(
        (c) => c.rif!.replace(/[-\s]/g, '').toUpperCase() === normalized && c.documentType === documentType,
      );
      if (match) return match.id;
    }

    const created = await this.prisma.customer.create({
      data: {
        name: normalizeCustomerName(order.customerName),
        documentType,
        rif,
        phone: order.phone || null,
        email: order.email || null,
        address: order.address || null,
      },
    });
    return created.id;
  }

  // Duplica una factura como pre-factura NUEVA en estado PENDING: copia los articulos y sus
  // cantidades tal cual, pero los precios se toman de los ACTUALES (priceDetal) porque no se
  // pasa unitPrice (create() cae al precio vigente del producto). Queda seleccionable en el POS.
  // No se copia el descuento por linea a proposito (precio actual limpio).
  async duplicate(id: string, user: { id: string; role: UserRole }) {
    const original = await this.prisma.invoice.findUnique({
      where: { id },
      include: { items: true },
    });
    if (!original) throw new NotFoundException('Factura no encontrada');
    if (!original.items.length) {
      throw new BadRequestException('La factura no tiene articulos para duplicar');
    }

    const dto: CreateInvoiceDto = {
      customerId: original.customerId || undefined,
      sellerId: original.sellerId || undefined,
      items: original.items.map((it) => ({
        productId: it.productId,
        quantity: it.quantity,
      })),
    };

    return this.create(dto, user);
  }

  // Categoría de gasto dedicada al autoconsumo del grupo. Se crea la primera vez
  // (nombre @unique) y se reutiliza. Corre dentro de la transacción del cobro.
  private async getAutoConsumoCategoryId(tx: any): Promise<string> {
    const cat = await tx.expenseCategory.upsert({
      where: { name: 'Autoconsumo Grupo' },
      update: {},
      create: {
        name: 'Autoconsumo Grupo',
        description: 'Ventas a empresas del grupo, registradas al costo del inventario.',
        expenseType: 'EXTRAORDINARY',
      },
      select: { id: true },
    });
    return cat.id;
  }

  async pay(
    id: string,
    dto: PayInvoiceDto,
    user: { id: string; role: UserRole },
  ) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      include: { items: true, customer: true, cashRegister: true, serie: true },
    });

    if (!invoice) throw new NotFoundException('Factura no encontrada');
    if (invoice.status !== 'PENDING') {
      throw new BadRequestException('Solo se pueden cobrar facturas en estado PENDING');
    }

    // Get default warehouse and IGTF config
    const config = await this.prisma.companyConfig.findFirst();
    let warehouseId = config?.defaultWarehouseId;
    if (!warehouseId) {
      const defaultWh = await this.prisma.warehouse.findFirst({
        where: { isDefault: true },
      });
      if (!defaultWh) {
        const anyWh = await this.prisma.warehouse.findFirst({ where: { isActive: true } });
        if (!anyWh) throw new BadRequestException('No hay almacén configurado');
        warehouseId = anyWh.id;
      } else {
        warehouseId = defaultWh.id;
      }
    }

    // Fetch payment method records for all methodIds in dto
    const methodIds = dto.payments.map(p => p.methodId);
    const paymentMethods = await this.prisma.paymentMethod.findMany({
      where: { id: { in: methodIds } },
    });
    const methodMap = new Map(paymentMethods.map(m => [m.id, m]));

    // Validate all methodIds exist
    for (const p of dto.payments) {
      if (!methodMap.has(p.methodId)) {
        throw new BadRequestException(`Metodo de pago con id "${p.methodId}" no encontrado`);
      }
    }

    // Validación cashOnly para combos aplicados (líneas REWARD)
    const rewardComboIds = [
      ...new Set(
        invoice.items
          .filter((item) => item.comboId && item.comboRole === 'REWARD')
          .map((item) => item.comboId!),
      ),
    ];
    if (rewardComboIds.length > 0) {
      const hasFinancingPayment = dto.payments.some(
        (p) =>
          (p.amountUsd > 0 || p.amountBs > 0) &&
          methodMap.get(p.methodId)?.createsReceivable === true,
      );
      if (dto.isCredit || hasFinancingPayment) {
        const appliedCombos = await this.prisma.combo.findMany({
          where: { id: { in: rewardComboIds } },
          select: { id: true, name: true, cashOnly: true },
        });
        const cashOnlyCombo = appliedCombos.find((c) => c.cashOnly);
        if (cashOnlyCombo) {
          throw new BadRequestException(
            `El combo "${cashOnlyCombo.name}" aplica solo para ventas de contado (no aplica para crédito ni financiamiento como Cashea/Crediagro).`,
          );
        }
      }
    }

    // Stock validation: if allowNegativeStock is false, check stock before proceeding.
    // Excepcion: si el POS marca negativeStockAuthorized, un supervisor ya autorizo la
    // venta en negativo con su clave dinamica (SELL_NEGATIVE_STOCK) al agregar el producto.
    // Agrupado por productId para que líneas divididas (ej. combo REWARD + normal) no burlen el control.
    if (config && config.allowNegativeStock === false && !dto.negativeStockAuthorized) {
      const productIds = [...new Set(invoice.items.map(i => i.productId))];
      const stocks = await this.prisma.stock.findMany({
        where: { productId: { in: productIds }, warehouseId: warehouseId! },
        include: { product: { select: { name: true, saleUnit: true } } },
      });
      const stockMap = new Map(stocks.map(s => [s.productId, s]));

      // Los servicios (flete, mano de obra...) no manejan inventario: se excluyen del
      // chequeo de stock, para que un vendedor pueda facturarlos sin autorizacion.
      const serviceProducts = await this.prisma.product.findMany({
        where: { id: { in: productIds }, isService: true },
        select: { id: true },
      });
      const serviceIds = new Set(serviceProducts.map(p => p.id));

      const qtyByProduct = new Map<string, { qty: number; name: string }>();
      for (const item of invoice.items) {
        if (serviceIds.has(item.productId)) continue;
        const prev = qtyByProduct.get(item.productId);
        qtyByProduct.set(item.productId, {
          qty: (prev?.qty || 0) + item.quantity,
          name: prev?.name || item.productName,
        });
      }

      const insufficientItems: string[] = [];
      for (const [productId, req] of qtyByProduct.entries()) {
        const stockRecord = stockMap.get(productId);
        const available = stockRecord?.quantity ?? 0;
        if (available < req.qty) {
          const name = stockRecord?.product?.name || req.name;
          const unit = stockRecord?.product?.saleUnit || 'und';
          insufficientItems.push(`Stock insuficiente para '${name}'. Stock disponible: ${available} ${unit}`);
        }
      }

      if (insufficientItems.length > 0) {
        // code: para que el POS lo detecte y ofrezca autorizar la venta sin stock
        // (clave SELL_NEGATIVE_STOCK) y reintente, incluso si el flag se perdio al
        // mover la factura de una PC/caja a otra (el flag vive solo en el navegador).
        throw new BadRequestException({
          message: insufficientItems.join('. '),
          code: 'NEGATIVE_STOCK',
        });
      }
    }

    // Resolve cash register at payment time. Priority:
    //   1. dto.cashRegisterId — the register the cashier is standing at (sent by POS).
    //      This is what matters: a seller may have parked the invoice with an arbitrary
    //      register, and the cashier can have several registers open at once.
    //   2. invoice.cashRegisterId — fallback to whatever was set at creation.
    //   3. cashier's only open session — last resort for direct API calls.
    let serieCashRegisterId: string = dto.cashRegisterId || invoice.cashRegisterId;
    if (!serieCashRegisterId) {
      const cashierSession = await this.prisma.cashSession.findFirst({
        where: { openedById: user.id, status: 'OPEN' },
      });
      if (!cashierSession) {
        throw new BadRequestException('No hay caja asignada a esta factura ni sesión de caja abierta');
      }
      serieCashRegisterId = cashierSession.cashRegisterId;
    }

    // The register where we cobramos must have an OPEN session, otherwise the sale
    // would not land in any cash count (arqueo). Shared registers may be opened by
    // another user; non-shared registers must be opened by this cashier. ADMIN/SUPERVISOR
    // pueden cobrar en la caja abierta de un cajero (no tienen caja propia; ver el POS).
    const register = await this.prisma.cashRegister.findUnique({
      where: { id: serieCashRegisterId },
    });
    if (!register) {
      throw new BadRequestException('La caja indicada no existe');
    }
    const privileged = user.role === 'ADMIN' || user.role === 'SUPERVISOR';
    const openSession = await this.prisma.cashSession.findFirst({
      where: {
        cashRegisterId: serieCashRegisterId,
        status: 'OPEN',
        ...(register.isShared || privileged ? {} : { openedById: user.id }),
      },
    });
    if (!openSession) {
      throw new BadRequestException(
        `Debes tener una caja abierta para cobrar (caja "${register.name}" sin sesión abierta)`,
      );
    }

    const paymentSerie = await this.prisma.serie.findUnique({
      where: { cashRegisterId: serieCashRegisterId },
    });
    if (!paymentSerie) {
      throw new BadRequestException(`La caja "${register.name}" no tiene serie configurada`);
    }
    if (!paymentSerie.isActive) {
      throw new BadRequestException('La serie de la caja del cajero está desactivada');
    }

    // Blindaje: una factura marcada "Quitar IVA" desde el POS nunca puede cobrarse en una caja fiscal,
    // y una marcada "Agregar brecha" nunca puede cobrarse en una caja no fiscal ni si se desactivó la función.
    if (invoice.excludeIva) {
      this.assertCanExcludeIva(config, user, paymentSerie);
    }
    if (invoice.applyBrecha) {
      this.assertCanApplyBrecha(config, user, paymentSerie, invoice.excludeIva);
    }
    this.assertMandatoryPosPriceMode(config, user, paymentSerie, invoice.excludeIva, invoice.applyBrecha);

    // If payment serie is VAT exempt, calculate effective totals without IVA
    let effectiveTotalUsd = invoice.totalUsd;
    let effectiveTotalBs = invoice.totalBs;
    let effectiveSubtotalUsd = invoice.subtotalUsd;
    let effectiveSubtotalBs = invoice.subtotalBs;
    if (paymentSerie.isVatExempt) {
      // Recalculate: sum base prices only (no IVA)
      let subtotalUsd = 0;
      let subtotalBsAccum = 0;
      for (const item of invoice.items) {
        // Aplicar el descuento de linea (item.unitPrice es el precio base SIN descuento)
        const discountMultiplier = 1 - (item.discountPct || 0) / 100;
        const lineSubtotal = item.unitPrice * item.quantity * discountMultiplier;
        const lineSubtotalBs = Math.round(lineSubtotal * invoice.exchangeRate * 100) / 100;
        subtotalUsd += lineSubtotal;
        subtotalBsAccum += lineSubtotalBs;
      }
      effectiveSubtotalUsd = Math.round(subtotalUsd * 100) / 100;
      effectiveSubtotalBs = Math.round(subtotalBsAccum * 100) / 100;
      effectiveTotalUsd = effectiveSubtotalUsd;
      effectiveTotalBs = effectiveSubtotalBs;
    }

    // Red de seguridad: descartar pagos en cero (amountUsd y amountBs ambos <= 0).
    // El POS pre-llena un metodo recien agregado con el restante; si el total ya
    // estaba cubierto, ese metodo entra en $0 y se persistiria como "pago fantasma"
    // que infla los reportes por metodo de pago. Ninguna ruta debe guardarlos.
    dto.payments = dto.payments.filter((p) => p.amountUsd > 0 || p.amountBs > 0);

    // Validate payment total (using effective totals that account for VAT exemption)
    const totalPaidUsd = dto.payments.reduce((s, p) => s + p.amountUsd, 0);

    if (!dto.isCredit && totalPaidUsd < effectiveTotalUsd - 0.01) {
      throw new BadRequestException(
        `El monto pagado ($${totalPaidUsd.toFixed(2)}) es menor al total ($${effectiveTotalUsd.toFixed(2)})`,
      );
    }

    // Credit validation — BLINDAJE (backend-enforced): el credito viene pre-aprobado en el
    // cliente (cupo/dias). El backend bloquea si se pasa del cupo o si el cliente tiene facturas
    // vencidas. Solo se salta con la clave dinamica OVERRIDE_CREDIT_BLOCK (frontend-gated, se pasa
    // el flag overrideCreditBlockAuthorized), reservada a excepciones que autoriza administracion.
    if (dto.isCredit && invoice.customer) {
      // 1) Cupo — la deuda es el SALDO PENDIENTE (amountUsd - paidAmountUsd), no el monto
      // original: para receivables PARTIAL hay que descontar lo ya abonado. Prisma no agrega
      // expresiones calculadas, así que se traen y se suman en JS (mismo criterio que
      // receivables.service.ts, la fuente que consume el frontend para mostrar el cupo).
      const pending = await this.prisma.receivable.findMany({
        where: {
          customerId: invoice.customerId,
          status: { in: ['PENDING', 'PARTIAL', 'OVERDUE'] },
        },
        select: { amountUsd: true, paidAmountUsd: true },
      });
      const currentDebt = pending.reduce((s, r) => s + (r.amountUsd - r.paidAmountUsd), 0);
      const availableCredit = invoice.customer.creditLimit - currentDebt;
      const overLimit = effectiveTotalUsd > availableCredit + 0.01;

      // 2) Vencidos: status OVERDUE (marcado por el cron a las 00:01) O dueDate < hoy (Caracas)
      // aun sin marcar — cubre el desfase del cron.
      const overdueCount = await this.prisma.receivable.count({
        where: {
          customerId: invoice.customerId,
          OR: [
            { status: 'OVERDUE' },
            { status: { in: ['PENDING', 'PARTIAL'] }, dueDate: { lt: caracasDateKey() } },
          ],
        },
      });
      const hasOverdue = overdueCount > 0;

      if ((overLimit || hasOverdue) && !dto.overrideCreditBlockAuthorized) {
        const reasons: string[] = [];
        if (overLimit)
          reasons.push(
            `excede el cupo (disponible $${availableCredit.toFixed(2)}, requerido $${effectiveTotalUsd.toFixed(2)})`,
          );
        if (hasOverdue) reasons.push('tiene facturas vencidas');
        throw new BadRequestException(
          `No se puede facturar a credito: el cliente ${reasons.join(' y ')}. Requiere autorizacion de supervisor.`,
        );
      }
    }

    // IGTF: se calcula UNA sola vez por factura, sobre el primer pago en divisas
    // Solo aplica si la caja es fiscal
    const isIGTFContributor = config?.isIGTFContributor || false;
    const igtfPct = config?.igtfPct || 3;
    const isCajaFiscal = paymentSerie.isFiscal || false;
    let invoiceIgtfUsd = 0;
    let invoiceIgtfBs = 0;

    if (isIGTFContributor && isCajaFiscal && invoice.igtfUsd === 0) {
      // Base IGTF = divisa que REALMENTE paga la factura, NO el vuelto. Se topa al total
      // (bienes+IVA) descontando lo cubierto por otros metodos, para no gravar el sobrepago
      // que se devuelve como vuelto.
      const divisaPaidUsd = dto.payments
        .filter(p => methodMap.get(p.methodId)?.isDivisa)
        .reduce((s, p) => s + p.amountUsd, 0);
      const nonDivisaPaidUsd = dto.payments
        .filter(p => !methodMap.get(p.methodId)?.isDivisa)
        .reduce((s, p) => s + p.amountUsd, 0);
      const igtfBaseUsd = Math.max(0, Math.min(divisaPaidUsd, effectiveTotalUsd - nonDivisaPaidUsd));
      if (igtfBaseUsd > 0) {
        invoiceIgtfUsd = Math.round(igtfBaseUsd * (igtfPct / 100) * 100) / 100;
        invoiceIgtfBs = Math.round(invoiceIgtfUsd * invoice.exchangeRate * 100) / 100;
      }
    }

    const newTotalUsd = invoiceIgtfUsd > 0
      ? Math.round((effectiveTotalUsd + invoiceIgtfUsd) * 100) / 100
      : effectiveTotalUsd;
    const newTotalBs = invoiceIgtfUsd > 0
      ? Math.round((effectiveTotalBs + invoiceIgtfBs) * 100) / 100
      : effectiveTotalBs;

    // Calculate total paid in USD from divisa methods
    const totalPaidDivisaUsd = dto.payments
      .filter(p => methodMap.get(p.methodId)?.isDivisa)
      .reduce((s, p) => s + p.amountUsd, 0);
    const totalPaidAllUsd = dto.payments.reduce((s, p) => s + p.amountUsd, 0);
    const nonDivisaPaidUsdAll = dto.payments
      .filter(p => !methodMap.get(p.methodId)?.isDivisa)
      .reduce((s, p) => s + p.amountUsd, 0);
    // Hay vuelto cuando lo pagado en total supera el total de la factura Y el excedente
    // proviene de la divisa (los metodos no-divisa por si solos no superan el total). Esto
    // cubre pagos MIXTOS: p.ej. Cashea/Crediagro financian el resto (no-divisa) y el cliente
    // paga la inicial en efectivo dando de mas. El sobrepago se mide contra lo que queda por
    // cobrar (total - lo cubierto por otros metodos), NO contra el total completo; de lo
    // contrario el excedente de la inicial en divisa nunca se detectaba como vuelto.
    const hasOverpayment =
      totalPaidAllUsd > newTotalUsd + 0.01 &&
      nonDivisaPaidUsdAll <= newTotalUsd + 0.01 &&
      totalPaidDivisaUsd > 0.01;

    // Adjust last payment so USD and Bs sums match invoice totals exactly
    // Skip adjustment when there's an overpayment (change scenario)
    if (dto.payments.length >= 1 && !hasOverpayment) {
      const lastIdx = dto.payments.length - 1;
      const prevUsd = dto.payments.slice(0, lastIdx).reduce((s, p) => s + p.amountUsd, 0);
      const prevBs = dto.payments.slice(0, lastIdx).reduce((s, p) => s + p.amountBs, 0);
      const adjustedUsd = Math.round((newTotalUsd - prevUsd) * 100) / 100;
      const adjustedBs = Math.round((newTotalBs - prevBs) * 100) / 100;
      if (adjustedUsd >= 0 && adjustedBs >= 0) {
        dto.payments[lastIdx].amountUsd = adjustedUsd;
        dto.payments[lastIdx].amountBs = adjustedBs;
      }
    }

    // Change (vuelto) calculation
    let changeUsd = 0;
    let changeBs = 0;
    if (hasOverpayment) {
      // El excedente = todo lo pagado - total. Como los no-divisa no superan el total,
      // este excedente proviene integramente de la divisa (queda topado a totalPaidDivisaUsd).
      changeUsd = Math.round((totalPaidAllUsd - newTotalUsd) * 100) / 100;
      changeBs = Math.round(changeUsd * invoice.exchangeRate * 100) / 100;
      if (!dto.changeMethodId) {
        throw new BadRequestException('Debe seleccionar un metodo de vuelto cuando el pago en USD excede el total');
      }
      const changeMethod = await this.prisma.paymentMethod.findUnique({ where: { id: dto.changeMethodId } });
      if (!changeMethod) {
        throw new BadRequestException('Metodo de vuelto no encontrado');
      }
      if (changeMethod.isDivisa) {
        throw new BadRequestException('El metodo de vuelto no puede ser en divisas');
      }
    }

    // Execute everything in transaction
    const result = await this.prisma.$transaction(async (tx) => {
      // Consumo atómico de cupo global (usedCount) por cada combo único aplicado (una sola vez por comboId)
      const comboAppsById = new Map<string, number>();
      for (const item of invoice.items) {
        if (item.comboId && item.comboRole === 'REWARD' && !comboAppsById.has(item.comboId)) {
          comboAppsById.set(item.comboId, item.comboApplications || 1);
        }
      }
      const sortedComboApps = [...comboAppsById.entries()].sort(([a], [b]) => a.localeCompare(b));
      for (const [comboId, apps] of sortedComboApps) {
        const updated = await tx.$executeRaw`
          UPDATE "Combo"
          SET "usedCount" = "usedCount" + ${apps}, "updatedAt" = NOW()
          WHERE id = ${comboId}
            AND ("maxTotalUses" IS NULL OR "usedCount" + ${apps} <= "maxTotalUses")
        `;
        if (updated === 0) {
          throw new BadRequestException(
            'Uno de los combos de esta pre-factura alcanzó su cupo máximo. Edita la pre-factura para recalcular precios.',
          );
        }
      }

      // Generate correlative number with SELECT FOR UPDATE on Serie
      // Las facturas usan su propio contador (lastInvoiceNumber), independiente de las notas
      const seriesRows = await tx.$queryRaw<any[]>`
        SELECT "id", "lastInvoiceNumber", "prefix" FROM "Serie"
        WHERE id = ${paymentSerie.id} FOR UPDATE
      `;
      const s = seriesRows[0];
      const nextNumber = s.lastInvoiceNumber + 1;

      await tx.serie.update({
        where: { id: paymentSerie.id },
        data: { lastInvoiceNumber: nextNumber },
      });

      const year = new Date().getFullYear().toString().slice(-2);
      const correlativo = nextNumber.toString().padStart(8, '0');
      const invoiceNumber = `${s.prefix}-${year}-${correlativo}`;

      // If the payment serie is VAT exempt, update item records to EXEMPT
      if (paymentSerie.isVatExempt) {
        for (const item of invoice.items) {
          const lineSubtotal = item.unitPrice * item.quantity;
          const lineTotalBs = Math.round(lineSubtotal * invoice.exchangeRate * 100) / 100;

          await tx.invoiceItem.update({
            where: { id: item.id },
            data: {
              ivaType: 'EXEMPT',
              ivaAmount: 0,
              totalUsd: lineSubtotal,
              ivaAmountBs: 0,
              totalBs: lineTotalBs,
            },
          });
        }
      }

      // Flag del módulo de bancos (gatea el espejo en el libro banco; apagado = no hace nada)
      const bankCfg = await tx.companyConfig.findFirst({ select: { bancosEnabled: true } });
      const bancosEnabled = !!bankCfg?.bancosEnabled;

      // Create payments
      let igtfAssigned = false;
      for (const payment of dto.payments) {
        const paymentMethod = methodMap.get(payment.methodId)!;
        let paymentIgtfUsd = 0;
        let paymentIgtfBs = 0;

        if (!igtfAssigned && invoiceIgtfUsd > 0 && paymentMethod.isDivisa) {
          paymentIgtfUsd = invoiceIgtfUsd;
          paymentIgtfBs = invoiceIgtfBs;
          igtfAssigned = true;
        }

        const payRow = await tx.payment.create({
          data: {
            invoiceId: id,
            methodId: payment.methodId,
            amountUsd: payment.amountUsd,
            amountBs: payment.amountBs,
            exchangeRate: invoice.exchangeRate,
            reference: payment.reference,
            igtfUsd: paymentIgtfUsd,
            igtfBs: paymentIgtfBs,
          },
        });

        // Fila del ledger (tabla madre): pago de venta. isCash/moneda del metodo. La sesion
        // es la caja abierta al cobrar (adios ventana de tiempo). Cashea/Crediagro = no efectivo.
        await writeCashLedger(tx, {
          cashSessionId: openSession.id,
          direction: 'IN',
          amountUsd: payment.amountUsd, amountBs: payment.amountBs,
          currency: paymentMethod.isDivisa ? 'USD' : 'BS', exchangeRate: invoice.exchangeRate,
          methodId: payment.methodId, isCash: paymentMethod.isCash,
          sourceType: 'SALE_PAYMENT', sourceId: id, reason: `Pago factura`, createdById: user.id,
        });

        // Espejo en el libro banco (solo métodos con cuenta bancaria y si el módulo está activo).
        await recordPaymentToBank(tx, {
          bancosEnabled,
          method: { bankAccountId: (paymentMethod as any).bankAccountId ?? null },
          direction: 'IN',
          amountUsd: payment.amountUsd, amountBs: payment.amountBs,
          exchangeRate: invoice.exchangeRate,
          date: new Date(), type: 'COBRO',
          sourceType: 'SALE_PAYMENT', sourceId: id,
          reference: payment.reference ?? null, description: `Factura ${invoiceNumber}`,
          createdById: user.id,
        });
        void payRow;

        // Create Receivable for financing platforms (Cashea, Crediagro, etc.)
        if (paymentMethod.createsReceivable) {
          await tx.receivable.create({
            data: {
              type: 'FINANCING_PLATFORM',
              platformName: paymentMethod.name,
              reference: payment.reference || null,
              invoiceId: id,
              amountUsd: payment.amountUsd,
              amountBs: payment.amountBs,
              exchangeRate: invoice.exchangeRate,
            },
          });
        }

        // Handle SALDO_A_FAVOR: consume advances first, then NCV notes
        if (payment.methodId === 'pm_saldo_favor' && invoice.customerId) {
          // 1. Get available advances (FIFO by createdAt)
          const advances = await tx.customerAdvance.findMany({
            where: {
              customerId: invoice.customerId,
              status: { in: ['AVAILABLE', 'PARTIAL'] },
            },
            orderBy: { createdAt: 'asc' },
          });

          // 2. Get available NCV credit notes
          const customerInvoices = await tx.invoice.findMany({
            where: { customerId: invoice.customerId },
            select: { id: true },
          });
          const invIds = customerInvoices.map((i) => i.id);
          let creditNotes: any[] = [];
          if (invIds.length > 0) {
            creditNotes = await tx.creditDebitNote.findMany({
              where: {
                invoiceId: { in: invIds },
                type: 'NCV',
                status: 'POSTED',
                appliedAt: null,
              },
              orderBy: { createdAt: 'asc' },
            });
          }

          // 3. Validate total balance
          const advanceBalance = advances.reduce(
            (sum, a) => sum + (a.amountUsd - a.paidAmountUsd), 0,
          );
          const ncvBalance = creditNotes.reduce(
            (sum, n) => sum + (n.totalUsd - n.paidAmountUsd), 0,
          );
          const availableBalance = advanceBalance + ncvBalance;

          if (payment.amountUsd > availableBalance + 0.01) {
            throw new BadRequestException(
              `El monto excede el saldo a favor disponible del cliente ($${availableBalance.toFixed(2)})`,
            );
          }

          let remaining = payment.amountUsd;

          // 4. Consume advances first (FIFO)
          for (const advance of advances) {
            if (remaining <= 0) break;
            const advRemaining = advance.amountUsd - advance.paidAmountUsd;
            if (advRemaining <= 0) continue;
            const used = Math.min(remaining, advRemaining);
            remaining -= used;
            const newPaidUsd = Math.round((advance.paidAmountUsd + used) * 100) / 100;
            const newPaidBs = Math.round(newPaidUsd * advance.exchangeRate * 100) / 100;
            const fullyConsumed = newPaidUsd >= advance.amountUsd - 0.01;
            await tx.customerAdvance.update({
              where: { id: advance.id },
              data: {
                paidAmountUsd: newPaidUsd,
                paidAmountBs: newPaidBs,
                status: fullyConsumed ? 'CONSUMED' : 'PARTIAL',
              },
            });
          }

          // 5. Then consume NCVs
          for (const note of creditNotes) {
            if (remaining <= 0) break;
            const noteRemaining = note.totalUsd - note.paidAmountUsd;
            if (noteRemaining <= 0) continue;
            const used = Math.min(remaining, noteRemaining);
            remaining -= used;
            const newPaid = Math.round((note.paidAmountUsd + used) * 100) / 100;
            const fullyConsumed = newPaid >= note.totalUsd - 0.01;
            await tx.creditDebitNote.update({
              where: { id: note.id },
              data: {
                paidAmountUsd: newPaid,
                appliedAt: fullyConsumed ? new Date() : null,
              },
            });
          }
        }
      }

      // Dias de credito efectivos: los definidos por administracion en el cliente son la
      // fuente de verdad; pero si el cliente tiene 0 dias fijos, el cajero pudo fijarlos
      // manualmente en el POS (dto.creditDays) para que la factura no venza el mismo dia.
      const effectiveCreditDays = (invoice.customer?.creditDays || 0) > 0
        ? (invoice.customer!.creditDays as number)
        : (dto.creditDays ?? 0);

      // Create credit receivable (uses totals with IGTF included)
      if (dto.isCredit && invoice.customerId) {
        const creditDays = effectiveCreditDays;
        const dueDate = new Date();
        dueDate.setDate(dueDate.getDate() + creditDays);

        await tx.receivable.create({
          data: {
            type: 'CUSTOMER_CREDIT',
            customerId: invoice.customerId,
            invoiceId: id,
            amountUsd: newTotalUsd,
            amountBs: newTotalBs,
            exchangeRate: invoice.exchangeRate,
            dueDate,
          },
        });

        // Auto-crear retención de IVA si el cliente es contribuyente especial
        // (solo serie fiscal, no exenta, con IVA > 0)
        if (
          invoice.customer?.isSpecialTaxpayer &&
          paymentSerie.isFiscal &&
          !paymentSerie.isVatExempt &&
          (invoice.ivaBs || 0) > 0
        ) {
          const retPct = config?.ivaRetentionPct || 75;
          const retBs = Math.round(invoice.ivaBs * (retPct / 100) * 100) / 100;
          const retUsd = invoice.exchangeRate > 0
            ? Math.round((retBs / invoice.exchangeRate) * 100) / 100
            : 0;
          let retBaseUsd = 0;
          for (const item of invoice.items) {
            if (item.ivaType !== 'EXEMPT') retBaseUsd += item.unitPrice * item.quantity;
          }
          retBaseUsd = Math.round(retBaseUsd * 100) / 100;

          const lastRet = await tx.customerIvaRetention.findFirst({
            where: { number: { startsWith: 'RVC-' } },
            orderBy: { createdAt: 'desc' },
            select: { number: true },
          });
          let nextRetNum = 1;
          if (lastRet) {
            const n = parseInt(lastRet.number.split('-')[1], 10);
            if (!isNaN(n)) nextRetNum = n + 1;
          }

          await tx.customerIvaRetention.create({
            data: {
              number: `RVC-${String(nextRetNum).padStart(4, '0')}`,
              invoiceId: id,
              customerId: invoice.customerId,
              taxableBaseUsd: retBaseUsd,
              taxableBaseBs: Math.round(retBaseUsd * invoice.exchangeRate * 100) / 100,
              ivaAmountUsd: invoice.ivaUsd || 0,
              ivaAmountBs: invoice.ivaBs || 0,
              retentionPct: retPct,
              retentionUsd: retUsd,
              retentionBs: retBs,
              exchangeRate: invoice.exchangeRate,
              notes: 'Generada automáticamente (cliente contribuyente especial)',
              createdById: user.id,
            },
          });
        }
      }

      // Deduct stock and create movements
      for (const item of invoice.items) {
        await tx.stock.upsert({
          where: {
            productId_warehouseId: {
              productId: item.productId,
              warehouseId: warehouseId!,
            },
          },
          create: {
            productId: item.productId,
            warehouseId: warehouseId!,
            quantity: -item.quantity,
          },
          update: {
            quantity: { decrement: item.quantity },
          },
        });

        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            warehouseId: warehouseId!,
            type: 'SALE',
            quantity: -item.quantity,
            reason: `Venta factura ${invoiceNumber}`,
            reference: invoiceNumber,
            sourceType: 'SALE_INVOICE',
            sourceId: id,
            serieId: paymentSerie.id,
            createdById: user.id,
          },
        });

        // Retiro automático de vitrina si la venta dejó la existencia por debajo de lo exhibido.
        await syncExhibitionAfterSale(tx, { productId: item.productId, userId: user.id });
      }

      // Record change (vuelto) on the first divisa payment
      if (changeBs > 0 && dto.changeMethodId) {
        const firstDivisaPayment = await tx.payment.findFirst({
          where: { invoiceId: id },
          orderBy: { createdAt: 'asc' },
        });
        if (firstDivisaPayment) {
          await tx.payment.update({
            where: { id: firstDivisaPayment.id },
            data: {
              changeAmountBs: changeBs,
              changeMethodId: dto.changeMethodId,
            },
          });
        }
        // Fila del ledger: vuelto (sale de caja). El metodo de vuelto es no-divisa (Bs).
        // El vuelto en efectivo USD ya viene neteado de los pagos en divisa (POS).
        const chMethod = await tx.paymentMethod.findUnique({
          where: { id: dto.changeMethodId }, select: { isCash: true },
        });
        await writeCashLedger(tx, {
          cashSessionId: openSession.id,
          direction: 'OUT',
          amountUsd: changeUsd, amountBs: changeBs, currency: 'BS',
          exchangeRate: invoice.exchangeRate,
          methodId: dto.changeMethodId, isCash: !!chMethod?.isCash,
          sourceType: 'CHANGE', sourceId: id, reason: `Vuelto factura`, createdById: user.id,
        });
      }

      // Update invoice: assign number, serie, status, IGTF, cashier, release lock
      const updatedInvoice = await tx.invoice.update({
        where: { id },
        data: {
          number: invoiceNumber,
          serieId: paymentSerie.id,
          cashRegisterId: serieCashRegisterId,
          status: 'PAID',
          paymentType: dto.isCredit ? 'CREDIT' : 'CASH',
          isCredit: dto.isCredit || false,
          creditDays: dto.isCredit ? effectiveCreditDays : 0,
          dueDate: dto.isCredit
            ? new Date(Date.now() + effectiveCreditDays * 86400000)
            : null,
          paidAt: new Date(),
          cashierId: user.id,
          lockedById: null,
          lockedAt: null,
          igtfUsd: invoiceIgtfUsd,
          igtfBs: invoiceIgtfBs,
          subtotalUsd: effectiveSubtotalUsd,
          subtotalBs: effectiveSubtotalBs,
          ivaUsd: paymentSerie.isVatExempt ? 0 : invoice.ivaUsd,
          ivaBs: paymentSerie.isVatExempt ? 0 : invoice.ivaBs,
          totalUsd: newTotalUsd,
          totalBs: newTotalBs,
          totalPaidUsd: hasOverpayment ? Math.round(totalPaidDivisaUsd * 100) / 100 : 0,
          changeBs: changeBs,
        },
        include: {
          items: true,
          payments: { include: { method: true, changeMethod: true } },
          customer: true,
          receivables: true,
          seller: { select: { id: true, code: true, name: true } },
          cashier: { select: { id: true, name: true } },
          cashRegister: { select: { id: true, code: true, name: true } },
          serie: { select: { id: true, name: true, prefix: true, isFiscal: true, comPort: true } },
        },
      });

      // Autoconsumo empresa del grupo: si el cliente tiene isGroupCompany, la venta no es
      // ingreso real sino consumo interno. Se registra un GASTO al COSTO efectivo del
      // inventario (costo + brecha, ya guardado en item.costUsd/costBs), NO al monto de la
      // factura. No mueve caja (es solo reconocimiento contable del inventario consumido).
      // Opt-in por empresa: CompanyConfig.groupAutoConsumptionExpense (solo la grande).
      if (invoice.customer?.isGroupCompany && config?.groupAutoConsumptionExpense) {
        const costTotalUsd = Math.round(
          invoice.items.reduce((s, it) => s + it.costUsd * it.quantity, 0) * 100,
        ) / 100;
        const costTotalBs = Math.round(
          invoice.items.reduce((s, it) => s + it.costBs * it.quantity, 0) * 100,
        ) / 100;
        if (costTotalUsd > 0) {
          const categoryId = await this.getAutoConsumoCategoryId(tx);
          await tx.expense.create({
            data: {
              categoryId,
              description: `Autoconsumo ${invoiceNumber} - ${invoice.customer.name}`,
              reference: invoiceNumber,
              amountUsd: costTotalUsd,
              amountBs: costTotalBs,
              exchangeRate: invoice.exchangeRate,
              date: caracasDayStart(),
              notes: 'Generado automáticamente: venta a empresa del grupo (al costo).',
              createdById: user.id,
              invoiceId: id,
            },
          });
        }
      }

      // Create PrintJobs grouped by print area (con fallback al área por defecto)
      const printGroups = await buildPrintAreaGroups(
        tx,
        invoice.items.map((i) => ({
          productId: i.productId,
          productName: i.productName,
          quantity: i.quantity,
        })),
      );
      for (const group of printGroups) {
        await tx.printJob.create({
          data: {
            invoiceId: id,
            printAreaId: group.printAreaId,
            items: group.items,
          },
        });
      }

      return updatedInvoice;
    });

    // Auto-create SalesBookEntry for fiscal invoices
    if (result.serie?.isFiscal) {
      try {
        const exchangeRate = result.exchangeRate || 1;
        let exemptBs = 0;
        let taxableBaseBs = 0;
        let ivaBs = 0;

        for (const item of result.items) {
          const base = item.unitPrice * item.quantity;
          const baseBs = base * exchangeRate;
          if (item.ivaType === 'EXEMPT') {
            exemptBs += baseBs;
          } else {
            taxableBaseBs += baseBs;
            ivaBs += item.ivaAmountBs || (item.ivaAmount * exchangeRate);
          }
        }

        await this.prisma.salesBookEntry.create({
          data: {
            invoiceId: result.id,
            entryDate: result.paidAt || new Date(),
            invoiceNumber: result.number!,
            controlNumber: result.controlNumber || null,
            customerName: result.customer?.name || 'Cliente General',
            customerRif: result.customer?.rif
              ? `${result.customer.documentType || ''}${result.customer.documentType ? '-' : ''}${result.customer.rif}`
              : null,
            exemptAmountBs: Math.round(exemptBs * 100) / 100,
            taxableBaseBs: Math.round(taxableBaseBs * 100) / 100,
            ivaAmountBs: Math.round(ivaBs * 100) / 100,
            igtfAmountBs: Math.round((result.igtfBs || 0) * 100) / 100,
            totalBs: Math.round((result.totalBs || 0) * 100) / 100,
            isManual: false,
            documentType: 'FACTURA',
            createdById: user.id,
          },
        });
      } catch (err) {
        // Don't fail the payment if SalesBookEntry creation fails
        console.error('[InvoicesService] Error creating SalesBookEntry:', err);
      }
    }

    return result;
  }

  async retake(id: string, user: { id: string; role: UserRole }) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      include: {
        items: true,
        customer: true,
        seller: { select: { id: true, code: true, name: true } },
        intendedPaymentMethod: { select: { id: true, name: true } },
      },
    });
    if (!invoice) throw new NotFoundException('Factura no encontrada');
    if (invoice.status !== 'PENDING') {
      throw new BadRequestException('Solo se pueden retomar facturas en espera');
    }

    // Check if locked by someone else (and not expired)
    if (invoice.lockedById && invoice.lockedById !== user.id) {
      const lockAge = Date.now() - (invoice.lockedAt?.getTime() || 0);
      if (lockAge < LOCK_EXPIRY_MS) {
        const locker = await this.prisma.user.findUnique({
          where: { id: invoice.lockedById },
          select: { name: true },
        });
        throw new ConflictException(
          `Esta factura está siendo editada por ${locker?.name || 'otro usuario'}`,
        );
      }
    }

    // Lock it
    await this.prisma.invoice.update({
      where: { id },
      data: {
        lockedById: user.id,
        lockedAt: new Date(),
        // Pedido del portal: retomarlo en el POS cuenta como "visto" por la empresa.
        ...(invoice.fromPortal ? { staffSeenAt: new Date() } : {}),
      },
    });

    // Enrich items with product's current priceDetal, priceMayor, code, supplierRef, catalog ivaType and brecha
    // metadata so the POS can reconstruct/revert both "Sin IVA" and "Agregar brecha" cleanly.
    const productIds = invoice.items.map((i) => i.productId);
    const products = await this.prisma.product.findMany({
      where: { id: { in: productIds } },
      select: {
        id: true,
        code: true,
        supplierRef: true,
        priceDetal: true,
        priceMayor: true,
        ivaType: true,
        bregaApplies: true,
        costUsd: true,
        gananciaPct: true,
        gananciaMayorPct: true,
        manualPrice: true,
        isService: true,
        categoryId: true,
      },
    });
    const prodById = new Map(products.map((p) => [p.id, p]));

    // Si la factura proviene de un pedido de la tienda online, adjuntar sus datos para el
    // banner del cajero (Ref. Pago Movil + captura del comprobante).
    const onlineOrder = await this.prisma.onlineOrder.findFirst({
      where: { invoiceId: id },
      select: { number: true, paymentRef: true, paymentProofUrl: true },
    });

    return {
      ...invoice,
      onlineOrder: onlineOrder ?? null,
      items: invoice.items.map((item) => {
        const prod = prodById.get(item.productId);
        return {
          ...item,
          productCode: prod?.code || null,
          supplierRef: prod?.supplierRef || null,
          priceDetal: prod?.priceDetal ?? null,
          priceMayor: prod?.priceMayor ?? null,
          productIvaType: prod?.ivaType ?? item.ivaType,
          productBregaApplies: prod?.bregaApplies ?? true,
          productCostUsd: prod?.costUsd ?? 0,
          productGananciaPct: prod?.gananciaPct ?? 0,
          productGananciaMayorPct: prod?.gananciaMayorPct ?? 0,
          productManualPrice: prod?.manualPrice ?? false,
          productIsService: prod?.isService ?? false,
          productCategoryId: prod?.categoryId ?? null,
        };
      }),
    };
  }

  async updateItems(
    id: string,
    dto: CreateInvoiceDto,
    user: { id: string; role: UserRole },
    opts?: { extra?: PortalInvoiceExtra; rejectIfLocked?: boolean },
  ) {
    const invoice = await this.prisma.invoice.findUnique({ where: { id } });
    if (!invoice) throw new NotFoundException('Factura no encontrada');
    if (invoice.status !== 'PENDING') {
      throw new BadRequestException('Solo se pueden editar facturas en espera');
    }

    // Get today's exchange rate
    const today = caracasDateKey();
    const rate = await this.prisma.exchangeRate.findUnique({ where: { date: today } });
    if (!rate) {
      throw new BadRequestException('No hay tasa BCV registrada para hoy');
    }

    // Get company config for brega calculation
    const config = await this.prisma.companyConfig.findFirst();
    const bregaGlobalPct = config?.bregaGlobalPct || 0;
    const catBregaMap = await buildCategoryBregaMap(this.prisma);

    // Cliente: MISMO criterio que create() — si no llega customerId, cae al cliente por
    // defecto de la empresa (NO a null). Sin esto, retomar/editar una venta a "Cliente Final"
    // (el POS manda customerId undefined) borraba el cliente y dejaba la factura SIN cliente.
    let customerId = dto.customerId || null;
    if (!customerId && config?.defaultCustomerId) {
      customerId = config.defaultCustomerId;
    }
    if (customerId) {
      const customerExists = await this.prisma.customer.findUnique({
        where: { id: customerId },
        select: { id: true },
      });
      if (!customerExists) {
        throw new BadRequestException(
          `Cliente con ID ${customerId} no existe. Verifique que el cliente no haya sido eliminado.`,
        );
      }
    }

    // Usar la caja que envía el cajero en el POS si viene informada (ej. vendedor aparcó en una caja
    // por defecto y cajero retoma desde una caja no fiscal para quitar IVA).
    const effectiveCashRegisterId = dto.cashRegisterId || invoice.cashRegisterId;

    // Get serie for VAT exempt / fiscal check
    const invoiceSerie = await this.prisma.serie.findUnique({
      where: { cashRegisterId: effectiveCashRegisterId },
    });

    const nextExcludeIva =
      dto.excludeIva !== undefined ? !!dto.excludeIva : invoice.excludeIva;
    const nextApplyBrecha =
      dto.applyBrecha !== undefined ? !!dto.applyBrecha : invoice.applyBrecha;
    if (nextExcludeIva) {
      this.assertCanExcludeIva(config, user, invoiceSerie);
    }
    if (nextApplyBrecha) {
      this.assertCanApplyBrecha(config, user, invoiceSerie, nextExcludeIva);
    }
    this.assertMandatoryPosPriceMode(config, user, invoiceSerie, nextExcludeIva, nextApplyBrecha);

    // Fetch products and calculate totals
    const productIds = dto.items.map((i) => i.productId);
    const products = await this.prisma.product.findMany({
      where: { id: { in: productIds } },
    });
    const productMap = new Map(products.map((p) => [p.id, p]));

    for (const item of dto.items) {
      const product = productMap.get(item.productId);
      if (!product) throw new BadRequestException(`Producto ${item.productId} no encontrado`);
      if (!product.isActive) throw new BadRequestException(`El producto "${product.name}" esta desactivado y no se puede facturar`);
      if (product.saleBlocked) throw new BadRequestException(`El producto "${product.name}" esta bloqueado para la venta`);
    }

    const itemsForCombos = nextApplyBrecha
      ? this.applyForcedBregaToDtoItems(dto.items, productMap, catBregaMap, bregaGlobalPct)
      : dto.items;

    const resolvedItems = await this.resolveInvoiceItemsWithCombos(
      itemsForCombos,
      productMap,
      config,
      customerId,
    );

    let subtotalUsd = 0;
    let subtotalBsAccum = 0;
    let ivaBsAccum = 0;
    const ivaBreakdown: Record<string, number> = {};
    const itemsData: any[] = [];

    for (const resolved of resolvedItems) {
      const product = productMap.get(resolved.productId)!;

      // priceDetal already includes IVA — extract base price using original product rate
      const priceWithIva = resolved.unitPrice ?? product.priceDetal;
      // La maquina fiscal rechaza lineas en 0 -> no permitir precio 0 en la factura
      if (priceWithIva == null || priceWithIva <= 0) {
        throw new BadRequestException(`El articulo "${product.name}" no puede facturarse con precio 0 (la maquina fiscal lo rechaza). Configurale un precio.`);
      }

      // Apply line discount
      const discountPct = resolved.discountPct || 0;
      // Descuento maximo permitido: 90%
      if (discountPct > 90) {
        throw new BadRequestException(`El descuento maximo permitido es 90% (articulo "${product.name}").`);
      }

      const lineCalc = computeInvoiceLineTotals({
        priceWithIva,
        productIvaType: product.ivaType,
        quantity: resolved.quantity,
        discountPct,
        exchangeRate: rate.rate,
        excludeIva: nextExcludeIva,
        serieIsVatExempt: !!invoiceSerie?.isVatExempt,
      });

      const bregaPct = resolveBregaPct({
        bregaApplies: product.bregaApplies || (nextApplyBrecha && !product.isService),
        categoryBregaPct: product.categoryId ? (catBregaMap.get(product.categoryId) ?? 0) : 0,
        bregaGlobalPct,
      });
      const costUsd = effectiveCost(product.costUsd, bregaPct);
      const costBs = Math.round(costUsd * rate.rate * 100) / 100;
      const comboOriginalPriceBs =
        resolved.comboOriginalPriceUsd != null
          ? Math.round(resolved.comboOriginalPriceUsd * rate.rate * 100) / 100
          : null;

      subtotalUsd += lineCalc.lineSubtotal;
      subtotalBsAccum += lineCalc.lineSubtotalBs;
      ivaBsAccum += lineCalc.lineIvaBs;
      ivaBreakdown[lineCalc.effectiveIvaType] =
        (ivaBreakdown[lineCalc.effectiveIvaType] || 0) + lineCalc.ivaAmount;

      itemsData.push({
        productId: product.id,
        productName: product.name,
        quantity: resolved.quantity,
        unitPrice: lineCalc.baseUnitPrice,
        ivaType: lineCalc.effectiveIvaType,
        ivaAmount: lineCalc.ivaAmount,
        totalUsd: lineCalc.totalUsd,
        unitPriceBs: lineCalc.unitPriceBs,
        ivaAmountBs: lineCalc.lineIvaBs,
        totalBs: lineCalc.lineTotalBs,
        unitPriceWithoutIva: lineCalc.unitPriceWithoutIva,
        unitPriceWithoutIvaBs: lineCalc.unitPriceWithoutIvaBs,
        discountPct,
        costUsd,
        costBs,
        bregaPct,
        priceOverridden: resolved.comboRole === 'REWARD' ? false : resolved.priceOverridden,
        wasOnSale: product.isOnSale, // snapshot: el reporte de ofertas vendidas no depende de la marca actual
        comboId: resolved.comboId,
        comboName: resolved.comboName,
        comboRole: resolved.comboRole,
        comboApplications: resolved.comboApplications,
        comboOriginalPriceUsd: resolved.comboOriginalPriceUsd,
        comboOriginalPriceBs,
      });
    }

    const totalIva = Object.values(ivaBreakdown).reduce((s, v) => s + v, 0);
    const totalUsd = subtotalUsd + totalIva;

    // Update in transaction: delete old items, create new, update totals, release lock
    const updated = await this.prisma.$transaction(async (tx) => {
      // Portal: re-chequear con la fila BLOQUEADA (FOR UPDATE) que nadie de la empresa la
      // haya tomado ni cobrado entre la validacion y el guardado.
      if (opts?.rejectIfLocked) {
        const rows = await tx.$queryRaw<{ status: string; lockedById: string | null; lockedAt: Date | null }[]>`
          SELECT status::text AS status, "lockedById", "lockedAt" FROM "Invoice" WHERE id = ${id} FOR UPDATE`;
        const row = rows[0];
        if (!row || row.status !== 'PENDING') {
          throw new ConflictException('Este pedido ya fue procesado por la empresa.');
        }
        if (isLockActive(row.lockedById, row.lockedAt)) {
          throw new ConflictException('El pedido está siendo procesado por la empresa y no se puede modificar.');
        }
      }

      await tx.invoiceItem.deleteMany({ where: { invoiceId: id } });

      return tx.invoice.update({
        where: { id },
        data: {
          customerId,
          cashRegisterId: effectiveCashRegisterId,
          sellerId: dto.sellerId || invoice.sellerId,
          excludeIva: nextExcludeIva,
          applyBrecha: nextApplyBrecha,
          subtotalUsd: Math.round(subtotalUsd * 100) / 100,
          ivaUsd: Math.round(totalIva * 100) / 100,
          totalUsd: Math.round(totalUsd * 100) / 100,
          subtotalBs: Math.round(subtotalBsAccum * 100) / 100,
          ivaBs: Math.round(ivaBsAccum * 100) / 100,
          totalBs: Math.round((subtotalBsAccum + ivaBsAccum) * 100) / 100,
          exchangeRate: rate.rate,
          notes: dto.notes,
          intendedPaymentMethodId: dto.intendedPaymentMethodId ?? invoice.intendedPaymentMethodId,
          lockedById: null,
          lockedAt: null,
          ...(opts?.extra ?? {}),
          items: { create: itemsData },
        },
        include: {
          items: true,
          customer: true,
          seller: { select: { id: true, code: true, name: true } },
          cashRegister: { select: { id: true, code: true, name: true } },
        },
      });
    });

    return updated;
  }

  async updateControlNumber(
    id: string,
    controlNumber: string,
    user: { id: string; role: UserRole },
  ) {
    if (user.role !== 'ADMIN') {
      throw new ForbiddenException('Solo ADMIN puede actualizar el numero de control');
    }
    const invoice = await this.prisma.invoice.findUnique({ where: { id } });
    if (!invoice) throw new NotFoundException('Factura no encontrada');

    return this.prisma.invoice.update({
      where: { id },
      data: { controlNumber },
    });
  }

  // Corregir el METODO de pago (y referencia) de los pagos de una factura, sin tocar
  // montos/IGTF/CxC. Solo permite intercambiar por metodos del MISMO tipo (isDivisa,
  // isCash, createsReceivable iguales) para no alterar el IGTF ni la cuenta por cobrar.
  // El uso tipico: el cajero eligio el punto / pago movil equivocado (mismo tipo).
  // Restringido a ADMIN/SUPERVISOR en el controller.
  async updatePaymentMethods(id: string, dto: UpdatePaymentMethodsDto) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      include: { payments: { include: { method: true } } },
    });
    if (!invoice) throw new NotFoundException('Factura no encontrada');

    const newMethodIds = [...new Set(dto.payments.map((p) => p.methodId))];
    const methods = await this.prisma.paymentMethod.findMany({
      where: { id: { in: newMethodIds } },
    });
    const methodMap = new Map(methods.map((m) => [m.id, m]));

    await this.prisma.$transaction(async (tx) => {
      // Filas del libro mayor ya reasignadas en esta transaccion (para no mover dos veces
      // la misma cuando hay pagos identicos del mismo metodo en la factura).
      const claimedLedgerIds: string[] = [];
      // Idem para las cuentas por cobrar (Receivable) de plataformas de financiamiento.
      const claimedReceivableIds: string[] = [];
      for (const edit of dto.payments) {
        const payment = invoice.payments.find((p) => p.id === edit.paymentId);
        if (!payment) {
          throw new BadRequestException('Un pago no pertenece a esta factura');
        }
        const newMethod = methodMap.get(edit.methodId);
        if (!newMethod) throw new BadRequestException('Metodo de pago no encontrado');
        const cur = payment.method;
        // Se permite corregir el metodo aunque cambie createsReceivable (financiamiento
        // Cashea/Crediagro <-> metodo normal): mas abajo se crea o elimina la cuenta por
        // cobrar segun corresponda. Lo que NO se puede alterar por aqui es isDivisa
        // (cambiaria el IGTF 3%) ni isCash (cambiaria el arqueo de caja): eso exige
        // recalcular impuestos/caja y tocar el libro fiscal, y debe hacerse con una nota
        // de credito.
        if (
          newMethod.id !== cur.id &&
          (newMethod.isDivisa !== cur.isDivisa || newMethod.isCash !== cur.isCash)
        ) {
          throw new BadRequestException(
            `No se puede cambiar "${cur.name}" por "${newMethod.name}": cambiar entre ` +
              `divisa/bolivares o efectivo/no-efectivo alteraria el IGTF o el arqueo de caja. ` +
              `Para ese caso emite una nota de credito.`,
          );
        }
        await tx.payment.update({
          where: { id: edit.paymentId },
          data: {
            methodId: edit.methodId,
            ...(edit.reference !== undefined
              ? { reference: edit.reference || null }
              : {}),
          },
        });

        // Localiza la CxC de financiamiento (Cashea/Crediagro) de este pago si existe.
        // Se reusa para sincronizar su referencia y para renombrar/crear/eliminar la CxC.
        // Match como el del ledger: por invoice, plataforma vieja y montos, excluyendo las
        // ya reasignadas en esta transaccion.
        const findCurReceivable = () =>
          tx.receivable.findFirst({
            where: {
              type: 'FINANCING_PLATFORM',
              invoiceId: id,
              platformName: cur.name,
              amountUsd: payment.amountUsd,
              amountBs: payment.amountBs,
              ...(claimedReceivableIds.length
                ? { id: { notIn: claimedReceivableIds } }
                : {}),
            },
          });

        // El libro mayor de caja (CashLedgerEntry) congelo el metodo con que se cobro.
        // Si aqui se corrige el metodo del pago, hay que mover tambien su fila del ledger
        // o el reporte por metodo queda desincronizado (el pago aparece bajo el metodo viejo).
        // sameType garantiza que isCash/isDivisa NO cambian -> solo se mueve el methodId.
        if (edit.methodId !== cur.id) {
          const ledgerRow = await tx.cashLedgerEntry.findFirst({
            where: {
              sourceType: 'SALE_PAYMENT',
              sourceId: id,
              methodId: cur.id,
              amountUsd: payment.amountUsd,
              amountBs: payment.amountBs,
              ...(claimedLedgerIds.length ? { id: { notIn: claimedLedgerIds } } : {}),
            },
          });
          if (ledgerRow) {
            await tx.cashLedgerEntry.update({
              where: { id: ledgerRow.id },
              data: { methodId: edit.methodId },
            });
            claimedLedgerIds.push(ledgerRow.id);
          }

          // Cuenta por cobrar (Receivable) de una plataforma de financiamiento
          // (Cashea/Crediagro): platformName congela el metodo con que se cobro. Segun
          // como cambie createsReceivable entre el metodo viejo y el nuevo:
          //   - ambos generan CxC        -> renombrar la plataforma (o la CxC queda bajo
          //                                 el metodo viejo, en la cobranza equivocada);
          //   - financiamiento -> normal -> el dinero entro de una vez: se ELIMINA la CxC;
          //   - normal -> financiamiento -> se CREA la CxC.
          if (cur.createsReceivable && newMethod.createsReceivable) {
            const receivable = await findCurReceivable();
            if (receivable) {
              await tx.receivable.update({
                where: { id: receivable.id },
                data: {
                  platformName: newMethod.name,
                  ...(edit.reference !== undefined
                    ? { reference: edit.reference || null }
                    : {}),
                },
              });
              claimedReceivableIds.push(receivable.id);
            }
          } else if (cur.createsReceivable && !newMethod.createsReceivable) {
            // Cashea/Crediagro -> metodo normal: ya no hay financiamiento, se borra la CxC.
            const receivable = await findCurReceivable();
            if (receivable) {
              if (Number(receivable.paidAmountUsd) > 0) {
                throw new BadRequestException(
                  `La cuenta por cobrar de "${cur.name}" (Bs ${payment.amountBs}) ya tiene ` +
                    `cobros registrados; no se puede cambiar el metodo. Reversa el cobro primero.`,
                );
              }
              await tx.receivable.delete({ where: { id: receivable.id } });
              claimedReceivableIds.push(receivable.id);
            }
          } else if (!cur.createsReceivable && newMethod.createsReceivable) {
            // Metodo normal -> Cashea/Crediagro: nace la CxC del financiamiento.
            const created = await tx.receivable.create({
              data: {
                type: 'FINANCING_PLATFORM',
                platformName: newMethod.name,
                reference:
                  edit.reference !== undefined
                    ? edit.reference || null
                    : payment.reference || null,
                invoiceId: id,
                amountUsd: payment.amountUsd,
                amountBs: payment.amountBs,
                exchangeRate: invoice.exchangeRate,
              },
            });
            claimedReceivableIds.push(created.id);
          }
        } else if (cur.createsReceivable && edit.reference !== undefined) {
          // No cambio el metodo pero es una plataforma de financiamiento y se corrigio la
          // referencia: hay que sincronizarla en la CxC (que la congelo al cobrar), o la
          // cobranza sigue mostrando la referencia vieja.
          const receivable = await findCurReceivable();
          if (receivable) {
            await tx.receivable.update({
              where: { id: receivable.id },
              data: { reference: edit.reference || null },
            });
            claimedReceivableIds.push(receivable.id);
          }
        }
      }

      // --- Sincronizar libro banco tras editar métodos ---
      // Borra y recrea los movimientos de banco NO conciliados de esta factura, para que la
      // cuenta refleje el nuevo conjunto de métodos (efectivo<->transferencia, Banesco<->Mercantil).
      const cfgBank = await tx.companyConfig.findFirst({ select: { bancosEnabled: true } });
      if (cfgBank?.bancosEnabled) {
        await tx.bankMovement.deleteMany({
          where: { sourceType: 'SALE_PAYMENT', sourceId: id, reconciled: false },
        });
        const finalPayments = await tx.payment.findMany({ where: { invoiceId: id } });
        const finalMethodIds = [...new Set(finalPayments.map((p) => p.methodId))];
        const finalMethods = await tx.paymentMethod.findMany({
          where: { id: { in: finalMethodIds } },
          select: { id: true, bankAccountId: true },
        });
        const finalMap = new Map(finalMethods.map((m) => [m.id, m]));
        for (const p of finalPayments) {
          const fm = finalMap.get(p.methodId);
          if (!fm) continue;
          await recordPaymentToBank(tx, {
            bancosEnabled: true,
            method: { bankAccountId: fm.bankAccountId ?? null },
            direction: 'IN',
            amountUsd: p.amountUsd, amountBs: p.amountBs, exchangeRate: p.exchangeRate,
            date: new Date(), type: 'COBRO',
            sourceType: 'SALE_PAYMENT', sourceId: id,
            reference: p.reference ?? null, description: `Factura (método editado)`,
            createdById: invoice.createdById,
          });
        }
      }
    });

    return this.findOne(id);
  }

  async cancel(id: string, user: { id: string; role: UserRole }) {
    if (!['ADMIN', 'SUPERVISOR'].includes(user.role)) {
      throw new ForbiddenException('Solo ADMIN o SUPERVISOR pueden cancelar facturas');
    }

    const invoice = await this.prisma.invoice.findUnique({ where: { id } });
    if (!invoice) throw new NotFoundException('Factura no encontrada');

    if (invoice.status === 'PAID') {
      throw new BadRequestException(
        'Las facturas pagadas no pueden cancelarse. Emite una nota de credito.',
      );
    }

    if (invoice.status !== 'PENDING') {
      throw new BadRequestException('Solo se pueden cancelar facturas en espera');
    }

    return this.prisma.invoice.update({
      where: { id },
      data: { status: 'CANCELLED', lockedById: null, lockedAt: null },
    });
  }

  async updateFiscalInfo(
    id: string,
    data: { fiscalNumber: string; machineSerial: string },
  ) {
    const invoice = await this.prisma.invoice.findUnique({ where: { id } });
    if (!invoice) throw new NotFoundException('Factura no encontrada');

    return this.prisma.invoice.update({
      where: { id },
      data: {
        fiscalNumber: data.fiscalNumber,
        fiscalMachineSerial: data.machineSerial,
        fiscalPrinted: true,
      },
    });
  }

  async updateFiscalStatus(
    id: string,
    data: {
      fiscalPrinted?: boolean;
      fiscalNumber?: string | null;
      fiscalMachineSerial?: string | null;
    },
    user: { id: string; role: UserRole },
  ) {
    if (user.role !== 'ADMIN') {
      throw new ForbiddenException('Solo ADMIN puede modificar el estado fiscal');
    }

    const invoice = await this.prisma.invoice.findUnique({ where: { id } });
    if (!invoice) throw new NotFoundException('Factura no encontrada');

    const updateData: any = {};
    if (data.fiscalPrinted !== undefined) updateData.fiscalPrinted = data.fiscalPrinted;
    if (data.fiscalNumber !== undefined) updateData.fiscalNumber = data.fiscalNumber;
    if (data.fiscalMachineSerial !== undefined) updateData.fiscalMachineSerial = data.fiscalMachineSerial;

    return this.prisma.invoice.update({
      where: { id },
      data: updateData,
    });
  }

  async delete(id: string, user: { id: string; role: UserRole }) {
    const invoice = await this.prisma.invoice.findUnique({ where: { id } });
    if (!invoice) throw new NotFoundException('Factura no encontrada');

    if (invoice.status !== 'PENDING') {
      throw new BadRequestException('Solo se pueden eliminar facturas en espera');
    }

    // Hard delete: items, payments, receivables cascade via Prisma schema
    await this.prisma.$transaction(async (tx) => {
      // Borrar movimientos de banco por si la factura llego a tener pagos (aborta si conciliado)
      await removeBankMovements(tx, 'SALE_PAYMENT', id);
      await tx.invoiceItem.deleteMany({ where: { invoiceId: id } });
      await tx.payment.deleteMany({ where: { invoiceId: id } });
      await tx.invoice.delete({ where: { id } });
    });

    return { deleted: true };
  }
}
