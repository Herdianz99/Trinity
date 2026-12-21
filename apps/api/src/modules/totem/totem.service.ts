import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, TotemAd, TotemMedia, UserRole } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { caracasDateKey } from '../../common/timezone';
import { InvoicesService } from '../invoices/invoices.service';
import { CustomersService } from '../customers/customers.service';
import { ChatbotService } from '../chatbot/chatbot.service';
import { TotemCallsService } from '../chatbot/totem-calls.service';
import { TotemMediaService } from './totem-media.service';
import { CreateTotemAdDto, CreateTotemOrderDto, UpdateTotemAdDto, UpdateTotemConfigDto } from './dto/totem.dto';

type AdWithRels = TotemAd & {
  media: TotemMedia | null;
  product: {
    id: string; code: string; name: string; priceDetal: number; isActive: boolean; saleBlocked: boolean;
    isService: boolean; primaryImageMediumUrl: string | null; primaryImageThumbUrl: string | null;
  } | null;
};

export type AdStatus = 'ACTIVE' | 'PAUSED' | 'SCHEDULED' | 'EXPIRED' | 'PROCESSING' | 'FAILED' | 'SOLD_OUT' | 'NO_MEDIA';

const PRODUCT_SELECT = {
  id: true, code: true, name: true, priceDetal: true, isActive: true, saleBlocked: true, isService: true,
  primaryImageMediumUrl: true, primaryImageThumbUrl: true,
} as const;

const ymd = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);
const dateOrNull = (s: string | null | undefined) => (s ? new Date(`${s}T00:00:00.000Z`) : null);
const priceLabel = (usd: number) => `$${(Math.round(usd * 100) / 100).toFixed(2)}`;

@Injectable()
export class TotemService {
  constructor(
    private prisma: PrismaService,
    private invoices: InvoicesService,
    private customers: CustomersService,
    private chatbot: ChatbotService,
    private totemCalls: TotemCallsService,
    private media: TotemMediaService,
  ) {}

  // ---------- Conversaciones del totem (solo canal KIOSK, solo las propias) ----------

  createConversation(userId: string) {
    return this.chatbot.createConversation(userId, 'KIOSK');
  }

  private async assertOwnKiosk(id: string, userId: string) {
    const conv = await this.prisma.chatbotConversation.findUnique({ where: { id }, select: { channel: true, createdById: true } });
    if (!conv) throw new NotFoundException('Conversación no encontrada');
    if (conv.channel !== 'KIOSK' || conv.createdById !== userId) throw new ForbiddenException('Conversación no permitida');
  }

  async reply(id: string, userId: string, text: string) {
    await this.assertOwnKiosk(id, userId);
    return this.chatbot.reply(id, text, []);
  }

  async callSeller(id: string, userId: string) {
    await this.assertOwnKiosk(id, userId);
    return this.chatbot.callSeller(id);
  }

  async callStatus(id: string, userId: string) {
    await this.assertOwnKiosk(id, userId);
    return this.totemCalls.statusForTotem(id);
  }

  // ---------- Configuracion ----------

  private async getConfig() {
    return this.prisma.totemConfig.upsert({
      where: { id: 'default' },
      update: {},
      create: { id: 'default' },
      include: {
        introMedia: true,
        orderSeller: { select: { id: true, code: true, name: true, isActive: true } },
      },
    });
  }

  async configView() {
    const c = await this.getConfig();
    return {
      idleSeconds: c.idleSeconds,
      showCallToAction: c.showCallToAction,
      introMediaId: c.introMediaId,
      introMedia: c.introMedia,
      allowOrdering: c.allowOrdering,
      orderSellerId: c.orderSellerId,
      orderSeller: c.orderSeller,
    };
  }

  async listActiveSellers() {
    return this.prisma.seller.findMany({
      where: { isActive: true },
      select: { id: true, code: true, name: true },
      orderBy: { name: 'asc' },
    });
  }

  async updateConfig(dto: UpdateTotemConfigDto) {
    const prev = await this.getConfig();
    if (dto.introMediaId) {
      const m = await this.prisma.totemMedia.findUnique({ where: { id: dto.introMediaId } });
      if (!m || m.kind !== 'VIDEO') throw new BadRequestException('La presentación debe ser un video subido al tótem.');
    }
    if (dto.orderSellerId) {
      const s = await this.prisma.seller.findUnique({ where: { id: dto.orderSellerId }, select: { id: true, isActive: true } });
      if (!s || !s.isActive) throw new BadRequestException('El vendedor seleccionado no existe o está inactivo.');
    }
    await this.prisma.totemConfig.update({
      where: { id: 'default' },
      data: {
        ...(dto.idleSeconds !== undefined ? { idleSeconds: dto.idleSeconds } : {}),
        ...(dto.showCallToAction !== undefined ? { showCallToAction: dto.showCallToAction } : {}),
        ...(dto.introMediaId !== undefined ? { introMediaId: dto.introMediaId } : {}),
        ...(dto.allowOrdering !== undefined ? { allowOrdering: dto.allowOrdering } : {}),
        ...(dto.orderSellerId !== undefined ? { orderSellerId: dto.orderSellerId } : {}),
      },
    });
    // La presentacion anterior queda sin uso: se borra para no acumular espacio.
    if (dto.introMediaId !== undefined && prev.introMediaId && prev.introMediaId !== dto.introMediaId) {
      await this.deleteMediaIfUnused(prev.introMediaId);
    }
    return this.configView();
  }

  // ---------- Anuncios ----------

  private async freeStock(productIds: string[]): Promise<Record<string, number>> {
    if (!productIds.length) return {};
    const rows = await this.prisma.stock.groupBy({
      by: ['productId'],
      where: { productId: { in: productIds }, warehouse: { countsForSale: true } },
      _sum: { quantity: true },
    });
    const reserved = await this.invoices.getReservedStock();
    const out: Record<string, number> = {};
    for (const id of productIds) out[id] = 0;
    for (const r of rows) out[r.productId] = Number(r._sum.quantity || 0) - (reserved[r.productId] || 0);
    return out;
  }

  private productAvailable(p: AdWithRels['product'], free: Record<string, number>) {
    return !!p && p.isActive && !p.saleBlocked && p.priceDetal > 0 && (p.isService || (free[p.id] ?? 0) > 0);
  }

  private adStatus(ad: AdWithRels, today: Date, free: Record<string, number>): AdStatus {
    if (ad.endDate && ad.endDate < today) return 'EXPIRED';
    if (ad.type !== 'PRODUCT') {
      if (!ad.media) return 'NO_MEDIA';
      if (ad.media.status === 'PROCESSING') return 'PROCESSING';
      if (ad.media.status === 'FAILED') return 'FAILED';
    } else if (ad.media?.status === 'PROCESSING') {
      return 'PROCESSING';
    }
    if (!ad.isActive) return 'PAUSED';
    if (ad.startDate && ad.startDate > today) return 'SCHEDULED';
    if (ad.type === 'PRODUCT' && !this.productAvailable(ad.product, free)) return 'SOLD_OUT';
    return 'ACTIVE';
  }

  private async loadAds(where: Prisma.TotemAdWhereInput = {}) {
    return this.prisma.totemAd.findMany({
      where,
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: { media: true, product: { select: PRODUCT_SELECT } },
    }) as Promise<AdWithRels[]>;
  }

  async listAds() {
    const today = caracasDateKey();
    const ads = await this.loadAds();
    const free = await this.freeStock(ads.filter((a) => a.productId).map((a) => a.productId!));
    return ads.map((a) => ({
      id: a.id, type: a.type, title: a.title, isActive: a.isActive, sortOrder: a.sortOrder,
      startDate: ymd(a.startDate), endDate: ymd(a.endDate), durationSec: a.durationSec,
      status: this.adStatus(a, today, free),
      media: a.media,
      product: a.product ? {
        id: a.product.id, code: a.product.code, name: a.product.name, price: priceLabel(a.product.priceDetal),
        imageUrl: a.product.primaryImageMediumUrl || a.product.primaryImageThumbUrl,
      } : null,
    }));
  }

  private async validateRefs(type: string, mediaId: string | null | undefined, productId: string | null | undefined) {
    if (mediaId) {
      const m = await this.prisma.totemMedia.findUnique({ where: { id: mediaId } });
      if (!m) throw new BadRequestException('El archivo no existe');
      if (type === 'VIDEO' && m.kind !== 'VIDEO') throw new BadRequestException('Este anuncio necesita un video');
      if ((type === 'IMAGE' || type === 'PRODUCT') && m.kind !== 'IMAGE') throw new BadRequestException('Este anuncio necesita una imagen');
    }
    if (productId) {
      const p = await this.prisma.product.findUnique({ where: { id: productId }, select: { name: true } });
      if (!p) throw new BadRequestException('El producto no existe');
      return p.name;
    }
    return null;
  }

  async createAd(dto: CreateTotemAdDto, userId: string) {
    if (dto.type === 'PRODUCT' && !dto.productId) throw new BadRequestException('Elige un producto');
    if (dto.type !== 'PRODUCT' && !dto.mediaId) throw new BadRequestException('Sube el archivo del anuncio');
    if (dto.startDate && dto.endDate && dto.endDate < dto.startDate) throw new BadRequestException('La fecha de fin es antes del inicio');
    const productName = await this.validateRefs(dto.type, dto.mediaId, dto.type === 'PRODUCT' ? dto.productId : null);
    let title = dto.title?.trim();
    if (!title) {
      if (productName) title = productName;
      else {
        const m = await this.prisma.totemMedia.findUnique({ where: { id: dto.mediaId! }, select: { originalName: true } });
        title = (m?.originalName || 'Anuncio').replace(/\.[a-z0-9]+$/i, '');
      }
    }
    const last = await this.prisma.totemAd.aggregate({ _max: { sortOrder: true } });
    await this.prisma.totemAd.create({
      data: {
        type: dto.type, title: title.slice(0, 120), mediaId: dto.mediaId ?? null,
        productId: dto.type === 'PRODUCT' ? dto.productId! : null,
        isActive: dto.isActive ?? true, startDate: dateOrNull(dto.startDate), endDate: dateOrNull(dto.endDate),
        durationSec: dto.durationSec ?? 8, sortOrder: (last._max.sortOrder ?? 0) + 1, createdById: userId,
      },
    });
    return this.listAds();
  }

  async updateAd(id: string, dto: UpdateTotemAdDto) {
    const ad = await this.prisma.totemAd.findUnique({ where: { id } });
    if (!ad) throw new NotFoundException('Anuncio no encontrado');
    if (ad.type !== 'PRODUCT' && dto.mediaId === null) throw new BadRequestException('Este anuncio necesita su archivo');
    if (ad.type === 'PRODUCT' && dto.productId === null) throw new BadRequestException('Elige un producto');
    await this.validateRefs(ad.type, dto.mediaId, ad.type === 'PRODUCT' ? dto.productId : null);
    const start = dto.startDate !== undefined ? dto.startDate : ymd(ad.startDate);
    const end = dto.endDate !== undefined ? dto.endDate : ymd(ad.endDate);
    if (start && end && end < start) throw new BadRequestException('La fecha de fin es antes del inicio');
    await this.prisma.totemAd.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim().slice(0, 120) || ad.title } : {}),
        ...(dto.mediaId !== undefined ? { mediaId: dto.mediaId } : {}),
        ...(ad.type === 'PRODUCT' && dto.productId !== undefined ? { productId: dto.productId } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        ...(dto.startDate !== undefined ? { startDate: dateOrNull(dto.startDate) } : {}),
        ...(dto.endDate !== undefined ? { endDate: dateOrNull(dto.endDate) } : {}),
        ...(dto.durationSec !== undefined ? { durationSec: dto.durationSec } : {}),
      },
    });
    if (dto.mediaId !== undefined && ad.mediaId && ad.mediaId !== dto.mediaId) await this.deleteMediaIfUnused(ad.mediaId);
    return this.listAds();
  }

  async reorder(ids: string[]) {
    await this.prisma.$transaction(ids.map((id, i) => this.prisma.totemAd.updateMany({ where: { id }, data: { sortOrder: i + 1 } })));
    return this.listAds();
  }

  async deleteAd(id: string) {
    const ad = await this.prisma.totemAd.findUnique({ where: { id } });
    if (!ad) throw new NotFoundException('Anuncio no encontrado');
    await this.prisma.totemAd.delete({ where: { id } });
    if (ad.mediaId) await this.deleteMediaIfUnused(ad.mediaId);
    return this.listAds();
  }

  // ---------- Archivos ----------

  private async deleteMediaIfUnused(mediaId: string) {
    const m = await this.prisma.totemMedia.findUnique({
      where: { id: mediaId }, include: { _count: { select: { ads: true, introOf: true } } },
    });
    if (!m || m._count.ads > 0 || m._count.introOf > 0) return 0;
    await this.prisma.totemMedia.delete({ where: { id: mediaId } });
    await this.media.deleteMediaFiles(m);
    return m.bytes;
  }

  async listMedia() {
    const today = caracasDateKey();
    const rows = await this.prisma.totemMedia.findMany({
      orderBy: { createdAt: 'desc' },
      include: { ads: { select: { id: true, title: true, isActive: true, endDate: true } }, introOf: { select: { id: true } } },
    });
    const files = rows.map(({ ads, introOf, ...m }) => {
      const isIntro = introOf.length > 0;
      const expired = ads.length > 0 && !isIntro && ads.every((a) => a.endDate && a.endDate < today);
      return {
        ...m,
        isIntro,
        ads: ads.map((a) => ({ id: a.id, title: a.title, isActive: a.isActive, expired: !!a.endDate && a.endDate < today })),
        usage: isIntro ? 'INTRO' : ads.length === 0 ? 'UNUSED' : expired ? 'EXPIRED' : 'IN_USE',
      };
    });
    const sum = (list: typeof files) => list.reduce((s, f) => s + f.bytes, 0);
    const expiredAds = await this.prisma.totemAd.count({ where: { endDate: { lt: today } } });
    return {
      files,
      totalBytes: sum(files),
      expired: { ads: expiredAds, bytes: sum(files.filter((f) => f.usage === 'EXPIRED')) },
      unused: { files: files.filter((f) => f.usage === 'UNUSED').length, bytes: sum(files.filter((f) => f.usage === 'UNUSED')) },
    };
  }

  /** Borra archivos: los anuncios de imagen/video que los usan se borran tambien (sin archivo no sirven). */
  async deleteMedia(ids: string[]) {
    let bytes = 0;
    let deleted = 0;
    for (const id of ids) {
      const m = await this.prisma.totemMedia.findUnique({ where: { id } });
      if (!m) continue;
      if (m.status === 'PROCESSING') throw new ConflictException('Hay un video procesándose; espera a que termine.');
      await this.prisma.$transaction([
        this.prisma.totemAd.deleteMany({ where: { mediaId: id, type: { in: ['IMAGE', 'VIDEO'] } } }),
        this.prisma.totemConfig.updateMany({ where: { introMediaId: id }, data: { introMediaId: null } }),
        this.prisma.totemMedia.delete({ where: { id } }),
      ]);
      await this.media.deleteMediaFiles(m);
      bytes += m.bytes;
      deleted += 1;
    }
    return { deleted, bytes };
  }

  /** Borra los anuncios vencidos y los archivos que se quedan sin uso. */
  async cleanupExpired() {
    const today = caracasDateKey();
    const ads = await this.prisma.totemAd.findMany({ where: { endDate: { lt: today } }, select: { id: true, mediaId: true } });
    await this.prisma.totemAd.deleteMany({ where: { id: { in: ads.map((a) => a.id) } } });
    let bytes = 0;
    for (const mediaId of new Set(ads.map((a) => a.mediaId).filter((x): x is string => !!x))) {
      bytes += await this.deleteMediaIfUnused(mediaId);
    }
    return { ads: ads.length, bytes };
  }

  // ---------- Lo que pasa el totem en espera ----------

  async playlist() {
    const today = caracasDateKey();
    const cfg = await this.getConfig();
    const ads = await this.loadAds({
      isActive: true,
      OR: [{ startDate: null }, { startDate: { lte: today } }],
      AND: [{ OR: [{ endDate: null }, { endDate: { gte: today } }] }],
    });
    const free = await this.freeStock(ads.filter((a) => a.productId).map((a) => a.productId!));
    const items = ads
      .filter((a) => this.adStatus(a, today, free) === 'ACTIVE')
      .map((a) => {
        const own = a.media?.status === 'READY' ? a.media : null;
        if (a.type === 'PRODUCT') {
          const p = a.product!;
          return {
            id: a.id, type: a.type, durationSec: a.durationSec,
            url: own?.url || p.primaryImageMediumUrl || p.primaryImageThumbUrl || null,
            product: { code: p.code, name: p.name, price: priceLabel(p.priceDetal) },
          };
        }
        return {
          id: a.id, type: a.type, durationSec: a.durationSec, url: own!.url, thumbUrl: own!.thumbUrl,
          width: own!.width, height: own!.height,
        };
      });
    const intro = cfg.introMedia?.status === 'READY'
      ? { url: cfg.introMedia.url, thumbUrl: cfg.introMedia.thumbUrl, width: cfg.introMedia.width, height: cfg.introMedia.height }
      : null;
    const todayRate = await this.prisma.exchangeRate.findUnique({
      where: { date: today },
      select: { rate: true },
    });
    return {
      idleSeconds: cfg.idleSeconds,
      showCallToAction: cfg.showCallToAction,
      allowOrdering: cfg.allowOrdering,
      exchangeRate: todayRate?.rate ?? null,
      intro,
      items,
    };
  }

  /**
   * Busca un producto por codigo de barras / codigo interno / ref. proveedor / otro codigo
   * para el lector fisico del totem. Respuesta directa en ms (sin IA ni costos).
   */
  async scanProduct(rawCode: string) {
    const code = String(rawCode ?? '').trim();
    if (code.length < 2) {
      return { found: false as const, code };
    }

    const baseWhere: Prisma.ProductWhereInput = {
      isActive: true,
      saleBlocked: false,
      isService: false,
      priceDetal: { gt: 0 },
    };
    const select = {
      id: true,
      code: true,
      name: true,
      barcode: true,
      priceDetal: true,
      primaryImageMediumUrl: true,
      primaryImageThumbUrl: true,
    } as const;

    // Prioridad exacta: barcode -> code -> supplierRef -> otherCode (y barcode sin ceros a la izquierda).
    let product = await this.prisma.product.findFirst({
      where: { ...baseWhere, barcode: { equals: code, mode: 'insensitive' } },
      select,
    });
    if (!product && /^0+\d+$/.test(code)) {
      const stripped = code.replace(/^0+/, '');
      if (stripped.length >= 2) {
        product = await this.prisma.product.findFirst({
          where: { ...baseWhere, barcode: { equals: stripped, mode: 'insensitive' } },
          select,
        });
      }
    }
    if (!product) {
      product = await this.prisma.product.findFirst({
        where: { ...baseWhere, code: { equals: code, mode: 'insensitive' } },
        select,
      });
    }
    if (!product) {
      product = await this.prisma.product.findFirst({
        where: { ...baseWhere, supplierRef: { equals: code, mode: 'insensitive' } },
        select,
      });
    }
    if (!product) {
      product = await this.prisma.product.findFirst({
        where: { ...baseWhere, otherCode: { equals: code, mode: 'insensitive' } },
        select,
      });
    }

    if (!product) {
      return { found: false as const, code };
    }

    const today = caracasDateKey();
    const [free, todayRate] = await Promise.all([
      this.freeStock([product.id]),
      this.prisma.exchangeRate.findUnique({ where: { date: today }, select: { rate: true } }),
    ]);

    const rate = todayRate?.rate ?? null;
    const priceUsd = Math.round(Number(product.priceDetal) * 100) / 100;
    const priceBs = rate ? Math.round(priceUsd * rate * 100) / 100 : null;
    const availableQty = Math.max(0, Math.floor(free[product.id] ?? 0));

    return {
      found: true as const,
      exchangeRate: rate,
      product: {
        productId: product.id,
        code: product.code,
        name: product.name,
        price: `${priceUsd.toFixed(2)}$ bcv`,
        priceUsd,
        priceBs,
        available: availableQty > 0,
        availableQty,
        imageUrl: product.primaryImageMediumUrl || product.primaryImageThumbUrl || null,
      },
    };
  }

  // ---------- Toma de pedidos en el totem (Pre-facturas PENDING a caja) ----------

  private normalizeDocAndRif(rawDocType?: string, rawRif?: string) {
    const allowed = new Set(['V', 'E', 'J', 'G', 'C', 'P']);
    const docType = (rawDocType || 'V').trim().toUpperCase();
    const documentType = (allowed.has(docType) ? docType : 'V') as 'V' | 'E' | 'J' | 'G' | 'C' | 'P';
    let cleanRif = String(rawRif ?? '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
    // Si el usuario escribio "V-12345678" teniendo V seleccionado, quitar la letra repetida.
    if (cleanRif.length > 5 && cleanRif.startsWith(documentType) && /^\d+$/.test(cleanRif.slice(1))) {
      cleanRif = cleanRif.slice(1);
    }
    if (cleanRif.length < 4) {
      throw new BadRequestException('Ingresa una cédula o RIF válido (mínimo 4 dígitos).');
    }
    return { documentType, cleanRif };
  }

  private async findCustomerByDoc(documentType: string, cleanRif: string) {
    const rows = await this.prisma.$queryRaw<{ id: string; name: string; documentType: string; rif: string | null }[]>`
      SELECT id, name, "documentType", rif
      FROM "Customer"
      WHERE "isActive" = true
        AND "documentType" = ${documentType}
        AND REGEXP_REPLACE(UPPER(COALESCE(rif, '')), '[^A-Z0-9]', '', 'g') = ${cleanRif}
      ORDER BY "createdAt" ASC
      LIMIT 1
    `;
    return rows[0] ?? null;
  }

  /**
   * Busca si existe un cliente por tipo de documento y cedula/RIF.
   * Privacidad en pantalla publica: devuelve SOLO id y nombre (sin telefono, direccion ni deuda).
   */
  async lookupCustomer(rawDocType?: string, rawRif?: string) {
    const cfg = await this.getConfig();
    if (!cfg.allowOrdering) {
      throw new ForbiddenException('La toma de pedidos en el tótem está desactivada.');
    }
    const { documentType, cleanRif } = this.normalizeDocAndRif(rawDocType, rawRif);
    const match = await this.findCustomerByDoc(documentType, cleanRif);
    if (!match) {
      return { found: false as const, documentType, rif: cleanRif };
    }
    return {
      found: true as const,
      id: match.id,
      name: match.name,
      documentType: match.documentType,
      rif: cleanRif,
    };
  }

  /**
   * Crea una pre-factura en estado PENDING (sin serie ni correlativo) para que caja la cobre.
   * Si la cedula/RIF no existe en clientes, registra al cliente automaticamente (mayusculas sin acentos).
   */
  async createOrder(dto: CreateTotemOrderDto, user: { id: string; role: UserRole }) {
    const cfg = await this.getConfig();
    if (!cfg.allowOrdering) {
      throw new ForbiddenException('La toma de pedidos en el tótem está desactivada.');
    }
    const { documentType, cleanRif } = this.normalizeDocAndRif(dto.documentType, dto.rif);

    // Consolidar cantidades si viene el mismo producto repetido
    const qtyByProduct = new Map<string, number>();
    for (const it of dto.items) {
      const q = Math.round(Number(it.quantity) * 100) / 100;
      if (!Number.isFinite(q) || q <= 0) {
        throw new BadRequestException('Todas las cantidades deben ser mayores a 0.');
      }
      qtyByProduct.set(it.productId, Math.round(((qtyByProduct.get(it.productId) ?? 0) + q) * 100) / 100);
    }

    const productIds = Array.from(qtyByProduct.keys());
    const [products, free] = await Promise.all([
      this.prisma.product.findMany({
        where: { id: { in: productIds } },
        select: { id: true, name: true, isActive: true, saleBlocked: true, isService: true, priceDetal: true },
      }),
      this.freeStock(productIds),
    ]);
    const prodMap = new Map(products.map((p) => [p.id, p]));

    for (const [productId, qty] of qtyByProduct) {
      const p = prodMap.get(productId);
      if (!p || !p.isActive || p.saleBlocked || p.priceDetal <= 0) {
        throw new BadRequestException(`El producto "${p?.name ?? productId}" ya no está disponible para la venta.`);
      }
      if (!p.isService) {
        const available = Math.max(0, Math.floor(free[productId] ?? 0));
        if (qty > available) {
          throw new BadRequestException(
            available === 0
              ? `"${p.name}" se agotó. Quítalo del pedido para continuar.`
              : `Solo quedan ${available} unidad(es) disponibles de "${p.name}".`,
          );
        }
      }
    }

    // Identificar o registrar cliente
    let customer = await this.findCustomerByDoc(documentType, cleanRif);
    if (!customer) {
      const rawName = (dto.customerName ?? '').trim();
      if (rawName.length < 2) {
        throw new BadRequestException('Ingresa tu nombre y apellido para registrarte.');
      }
      const created = await this.customers.create(
        {
          documentType,
          rif: cleanRif,
          name: rawName,
          phone: dto.phone?.trim() || undefined,
        },
        user.id,
      );
      customer = {
        id: created.id,
        name: created.name,
        documentType: created.documentType,
        rif: created.rif,
      };
    }

    // Crear pre-factura PENDING (sin serie ni numero; caja asigna serie fiscal/nota y aplica divisas)
    const invoice = await this.invoices.create(
      {
        customerId: customer.id,
        sellerId: cfg.orderSellerId || undefined,
        notes: 'Pedido desde Tótem Clover',
        items: Array.from(qtyByProduct.entries()).map(([productId, quantity]) => ({
          productId,
          quantity,
        })),
      },
      user,
    );

    return {
      invoiceId: invoice.id,
      customerId: customer.id,
      customerName: customer.name,
      totalUsd: invoice.totalUsd,
      totalBs: invoice.totalBs,
      exchangeRate: invoice.exchangeRate,
      itemCount: invoice.items.length,
    };
  }
}
