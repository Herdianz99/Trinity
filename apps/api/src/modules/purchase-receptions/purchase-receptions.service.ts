import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { SpacesService } from '../product-images/spaces.service';
import { processDocumentImage, parseDataUri } from '../product-images/image-processing';
import { PurchaseAiService } from '../purchase-ai/purchase-ai.service';
import { caracasDayStart, caracasDayEnd, caracasToday } from '../../common/timezone';
import {
  computeReceptionMetrics,
  aggregatePerformance,
  type SlaConfig,
  type ReceptionMetricInput,
} from './purchase-receptions.rules';
import {
  CreatePurchaseReceptionDto,
  UpdatePurchaseReceptionDto,
  AddReceptionPhotosDto,
  CertifyReceptionDto,
  ResolveClaimDto,
  LinkPurchaseOrderDto,
  CancelReceptionDto,
  ExtractReceptionPhotoAiDto,
  QueryReceptionsDto,
  QueryPerformanceDto,
} from './dto/purchase-reception.dto';

const MAX_PHOTOS_PER_RECEPTION = 10;

const RECEPTION_INCLUDE = {
  supplier: { select: { id: true, name: true, rif: true } },
  receivedBy: { select: { id: true, name: true } },
  certifiedBy: { select: { id: true, name: true } },
  enteredBy: { select: { id: true, name: true } },
  claimResolvedBy: { select: { id: true, name: true } },
  cancelledBy: { select: { id: true, name: true } },
  purchaseOrder: {
    select: {
      id: true,
      number: true,
      status: true,
      supplierInvoiceNumber: true,
      totalUsd: true,
      processedAt: true,
    },
  },
  photos: {
    orderBy: { createdAt: 'asc' as const },
    include: { uploadedBy: { select: { id: true, name: true } } },
  },
} as const;

type UploadedPhotoMeta = {
  kind: 'INVOICE' | 'ISSUE';
  thumbKey: string;
  fullKey: string;
  mimeType: string;
  bytes: number;
};

@Injectable()
export class PurchaseReceptionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly spaces: SpacesService,
    private readonly purchaseAi: PurchaseAiService,
  ) {}

  private async getSlaConfig(): Promise<SlaConfig & { enabled: boolean; companyName: string }> {
    const cfg = await this.prisma.companyConfig.findUnique({
      where: { id: 'singleton' },
      select: {
        companyName: true,
        purchaseReceptionEnabled: true,
        warehouseCertSlaHours: true,
        purchaseEntrySlaHours: true,
      },
    });
    return {
      enabled: !!cfg?.purchaseReceptionEnabled,
      companyName: cfg?.companyName || 'Trinity ERP',
      warehouseCertSlaHours: cfg?.warehouseCertSlaHours || 72,
      purchaseEntrySlaHours: cfg?.purchaseEntrySlaHours || 24,
    };
  }

  private async generateNumber(tx: Prisma.TransactionClient): Promise<string> {
    const result = await tx.$queryRaw<{ max: number | null }[]>`
      SELECT MAX(CAST(SPLIT_PART("number", '-', 2) AS INTEGER)) as max FROM (
        SELECT "number" FROM "PurchaseReception" FOR UPDATE
      ) sub
    `;
    const next = (result[0]?.max || 0) + 1;
    return `RCP-${next.toString().padStart(4, '0')}`;
  }

  private toMetricInput(rec: any): ReceptionMetricInput {
    return {
      id: rec.id,
      status: rec.status,
      supplierId: rec.supplierId,
      supplierName: rec.supplier?.name || 'Proveedor',
      arrivedAt: rec.arrivedAt,
      receivedById: rec.receivedById,
      receivedByName: rec.receivedBy?.name || 'Sin nombre',
      certifiedAt: rec.certifiedAt,
      certifiedById: rec.certifiedById,
      certifiedByName: rec.certifiedBy?.name || null,
      enteredAt: rec.enteredAt,
      enteredById: rec.enteredById,
      enteredByName: rec.enteredBy?.name || null,
      issueTypes: rec.issueTypes || [],
      claimStatus: rec.claimStatus,
      claimResolvedAt: rec.claimResolvedAt,
    };
  }

  private serialize(rec: any, sla: SlaConfig, now: Date = new Date()) {
    const photos = (rec.photos || []).map((p: any) => ({
      ...p,
      thumbUrl: this.spaces.cdnUrl(p.thumbKey),
      fullUrl: this.spaces.cdnUrl(p.fullKey),
    }));
    const metrics = computeReceptionMetrics(this.toMetricInput(rec), sla, now);
    return {
      ...rec,
      photos,
      metrics,
    };
  }

  private async uploadDataUris(
    dataUris: string[],
    kind: 'INVOICE' | 'ISSUE',
  ): Promise<{ items: UploadedPhotoMeta[]; keysToCleanup: string[] }> {
    const items: UploadedPhotoMeta[] = [];
    const keysToCleanup: string[] = [];

    try {
      for (const raw of dataUris) {
        let parsed;
        try {
          parsed = parseDataUri(raw);
        } catch {
          throw new BadRequestException('Uno de los archivos no es un formato válido (imagen o PDF)');
        }

        const stamp = Date.now().toString(36);
        const rand = Math.random().toString(36).slice(2, 8);
        const base = `purchase-receptions/${stamp}-${rand}`;

        if (parsed.mime === 'application/pdf') {
          const pdfKey = `${base}.pdf`;
          await this.spaces.uploadPublic(pdfKey, parsed.buffer, 'application/pdf');
          keysToCleanup.push(pdfKey);
          items.push({
            kind,
            thumbKey: pdfKey,
            fullKey: pdfKey,
            mimeType: 'application/pdf',
            bytes: parsed.buffer.length,
          });
          continue;
        }

        if (!parsed.mime.startsWith('image/')) {
          throw new BadRequestException('Solo se permiten imágenes o archivos PDF');
        }

        let processed;
        try {
          processed = await processDocumentImage(parsed.buffer);
        } catch {
          throw new BadRequestException('Una de las fotos no es una imagen válida');
        }

        const thumbKey = `${base}-thumb.webp`;
        const fullKey = `${base}-full.webp`;
        await Promise.all([
          this.spaces.uploadPublic(thumbKey, processed.thumb, 'image/webp'),
          this.spaces.uploadPublic(fullKey, processed.full, 'image/webp'),
        ]);
        keysToCleanup.push(thumbKey, fullKey);
        items.push({
          kind,
          thumbKey,
          fullKey,
          mimeType: 'image/webp',
          bytes: processed.bytes,
        });
      }
      return { items, keysToCleanup };
    } catch (err) {
      await Promise.all(keysToCleanup.map((k) => this.spaces.delete(k)));
      throw err;
    }
  }

  async create(dto: CreatePurchaseReceptionDto, userId: string) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { id: dto.supplierId },
      select: { id: true, name: true },
    });
    if (!supplier) throw new BadRequestException('Proveedor no encontrado');

    if (!dto.photos || dto.photos.length === 0) {
      throw new BadRequestException('Debe adjuntar al menos una foto o PDF de la factura');
    }
    if (dto.photos.length > MAX_PHOTOS_PER_RECEPTION) {
      throw new BadRequestException(`Máximo ${MAX_PHOTOS_PER_RECEPTION} archivos por recepción`);
    }

    const { items: uploaded, keysToCleanup } = await this.uploadDataUris(dto.photos, 'INVOICE');
    const sla = await this.getSlaConfig();
    const now = new Date();

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const number = await this.generateNumber(tx);
        return tx.purchaseReception.create({
          data: {
            number,
            status: 'IN_REVIEW',
            supplierId: supplier.id,
            supplierInvoiceNumber: dto.supplierInvoiceNumber?.trim() || null,
            packagesCount: dto.packagesCount ?? null,
            arrivalNotes: dto.arrivalNotes?.trim() || null,
            arrivedAt: now,
            receivedById: userId,
            photos: {
              create: uploaded.map((u) => ({
                kind: u.kind,
                thumbKey: u.thumbKey,
                fullKey: u.fullKey,
                mimeType: u.mimeType,
                bytes: u.bytes,
                uploadedById: userId,
              })),
            },
          },
          include: RECEPTION_INCLUDE,
        });
      });

      return this.serialize(created, sla, now);
    } catch (err) {
      await Promise.all(keysToCleanup.map((k) => this.spaces.delete(k)));
      throw err;
    }
  }

  async findAll(query: QueryReceptionsDto) {
    const sla = await this.getSlaConfig();
    const now = new Date();
    const page = query.page || 1;
    const limit = query.limit || 30;
    const skip = (page - 1) * limit;
    const tab = query.tab || 'in_review';

    const baseWhere: Prisma.PurchaseReceptionWhereInput = {};
    if (query.supplierId) baseWhere.supplierId = query.supplierId;
    if (query.from || query.to) {
      baseWhere.arrivedAt = {};
      if (query.from) baseWhere.arrivedAt.gte = caracasDayStart(query.from);
      if (query.to) baseWhere.arrivedAt.lte = caracasDayEnd(query.to);
    }
    if (query.search?.trim()) {
      const term = query.search.trim();
      baseWhere.OR = [
        { number: { contains: term, mode: 'insensitive' } },
        { supplierInvoiceNumber: { contains: term, mode: 'insensitive' } },
        { arrivalNotes: { contains: term, mode: 'insensitive' } },
        { issueNotes: { contains: term, mode: 'insensitive' } },
        { supplier: { name: { contains: term, mode: 'insensitive' } } },
        { purchaseOrder: { number: { contains: term, mode: 'insensitive' } } },
      ];
    }

    const tabWhere: Prisma.PurchaseReceptionWhereInput = { ...baseWhere };
    if (tab === 'in_review') {
      tabWhere.status = 'IN_REVIEW';
    } else if (tab === 'ready_for_entry') {
      tabWhere.status = { in: ['CERTIFIED_OK', 'CERTIFIED_ISSUE'] };
    } else if (tab === 'open_claims') {
      tabWhere.claimStatus = 'OPEN';
      tabWhere.status = { not: 'CANCELLED' };
    } else if (tab === 'entered') {
      tabWhere.status = 'ENTERED';
    } else if (tab === 'cancelled') {
      tabWhere.status = 'CANCELLED';
    }

    let orderBy: Prisma.PurchaseReceptionOrderByWithRelationInput = { arrivedAt: 'desc' };
    if (tab === 'in_review') orderBy = { arrivedAt: 'asc' };
    else if (tab === 'ready_for_entry' || tab === 'open_claims') orderBy = { certifiedAt: 'asc' };
    else if (tab === 'entered') orderBy = { enteredAt: 'desc' };

    const [
      rows,
      total,
      inReviewCount,
      readyForEntryCount,
      openClaimsCount,
      enteredCount,
      cancelledCount,
      allCount,
      openForAlerts,
    ] = await Promise.all([
      this.prisma.purchaseReception.findMany({
        where: tabWhere,
        orderBy,
        skip,
        take: limit,
        include: RECEPTION_INCLUDE,
      }),
      this.prisma.purchaseReception.count({ where: tabWhere }),
      this.prisma.purchaseReception.count({ where: { ...baseWhere, status: 'IN_REVIEW' } }),
      this.prisma.purchaseReception.count({
        where: { ...baseWhere, status: { in: ['CERTIFIED_OK', 'CERTIFIED_ISSUE'] } },
      }),
      this.prisma.purchaseReception.count({
        where: { ...baseWhere, claimStatus: 'OPEN', status: { not: 'CANCELLED' } },
      }),
      this.prisma.purchaseReception.count({ where: { ...baseWhere, status: 'ENTERED' } }),
      this.prisma.purchaseReception.count({ where: { ...baseWhere, status: 'CANCELLED' } }),
      this.prisma.purchaseReception.count({ where: baseWhere }),
      this.prisma.purchaseReception.findMany({
        where: { status: { in: ['IN_REVIEW', 'CERTIFIED_OK', 'CERTIFIED_ISSUE'] } },
        select: {
          id: true,
          status: true,
          arrivedAt: true,
          certifiedAt: true,
        },
      }),
    ]);

    let urgentWarehouseCount = 0;
    let overdueWarehouseCount = 0;
    let overduePurchaseCount = 0;

    for (const r of openForAlerts) {
      if (r.status === 'IN_REVIEW') {
        const hrs = (now.getTime() - r.arrivedAt.getTime()) / 3600000;
        if (hrs > sla.warehouseCertSlaHours) overdueWarehouseCount++;
        else if (hrs >= sla.warehouseCertSlaHours * 0.65) urgentWarehouseCount++;
      } else if (r.certifiedAt) {
        const hrs = (now.getTime() - r.certifiedAt.getTime()) / 3600000;
        if (hrs > sla.purchaseEntrySlaHours) overduePurchaseCount++;
      }
    }

    return {
      data: rows.map((r) => this.serialize(r, sla, now)),
      meta: {
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      counts: {
        inReview: inReviewCount,
        readyForEntry: readyForEntryCount,
        openClaims: openClaimsCount,
        entered: enteredCount,
        cancelled: cancelledCount,
        all: allCount,
      },
      alerts: {
        urgentWarehouseCount,
        overdueWarehouseCount,
        overduePurchaseCount,
      },
      slaConfig: {
        warehouseCertSlaHours: sla.warehouseCertSlaHours,
        purchaseEntrySlaHours: sla.purchaseEntrySlaHours,
      },
    };
  }

  async getSummaryBadges() {
    const sla = await this.getSlaConfig();
    if (!sla.enabled) {
      return {
        enabled: false,
        inReview: 0,
        readyForEntry: 0,
        urgentWarehouse: 0,
        overdueWarehouse: 0,
        overduePurchase: 0,
        openClaims: 0,
        totalAlert: 0,
      };
    }

    const now = new Date();
    const [openItems, openClaims] = await Promise.all([
      this.prisma.purchaseReception.findMany({
        where: { status: { in: ['IN_REVIEW', 'CERTIFIED_OK', 'CERTIFIED_ISSUE'] } },
        select: { status: true, arrivedAt: true, certifiedAt: true },
      }),
      this.prisma.purchaseReception.count({
        where: { claimStatus: 'OPEN', status: { not: 'CANCELLED' } },
      }),
    ]);

    let inReview = 0;
    let readyForEntry = 0;
    let urgentWarehouse = 0;
    let overdueWarehouse = 0;
    let overduePurchase = 0;

    for (const r of openItems) {
      if (r.status === 'IN_REVIEW') {
        inReview++;
        const hrs = (now.getTime() - r.arrivedAt.getTime()) / 3600000;
        if (hrs > sla.warehouseCertSlaHours) overdueWarehouse++;
        else if (hrs >= sla.warehouseCertSlaHours * 0.65) urgentWarehouse++;
      } else {
        readyForEntry++;
        if (r.certifiedAt) {
          const hrs = (now.getTime() - r.certifiedAt.getTime()) / 3600000;
          if (hrs > sla.purchaseEntrySlaHours) overduePurchase++;
        }
      }
    }

    const totalAlert = overdueWarehouse + urgentWarehouse + overduePurchase;
    return {
      enabled: true,
      inReview,
      readyForEntry,
      urgentWarehouse,
      overdueWarehouse,
      overduePurchase,
      openClaims,
      totalAlert,
    };
  }

  async findOne(id: string) {
    const rec = await this.prisma.purchaseReception.findUnique({
      where: { id },
      include: RECEPTION_INCLUDE,
    });
    if (!rec) throw new NotFoundException('Recepción de compra no encontrada');
    const sla = await this.getSlaConfig();
    return this.serialize(rec, sla, new Date());
  }

  async updateOptionalFields(id: string, dto: UpdatePurchaseReceptionDto) {
    const rec = await this.prisma.purchaseReception.findUnique({
      where: { id },
      select: { id: true, status: true },
    });
    if (!rec) throw new NotFoundException('Recepción de compra no encontrada');
    if (rec.status !== 'IN_REVIEW') {
      throw new BadRequestException('Solo se pueden editar datos mientras la recepción está en revisión');
    }

    const updated = await this.prisma.purchaseReception.update({
      where: { id },
      data: {
        ...(dto.supplierInvoiceNumber !== undefined
          ? { supplierInvoiceNumber: dto.supplierInvoiceNumber.trim() || null }
          : {}),
        ...(dto.packagesCount !== undefined ? { packagesCount: dto.packagesCount } : {}),
        ...(dto.arrivalNotes !== undefined ? { arrivalNotes: dto.arrivalNotes.trim() || null } : {}),
      },
      include: RECEPTION_INCLUDE,
    });
    const sla = await this.getSlaConfig();
    return this.serialize(updated, sla, new Date());
  }

  async addPhotos(id: string, dto: AddReceptionPhotosDto, userId: string) {
    const rec = await this.prisma.purchaseReception.findUnique({
      where: { id },
      include: { _count: { select: { photos: true } } },
    });
    if (!rec) throw new NotFoundException('Recepción de compra no encontrada');
    if (rec.status === 'CANCELLED') {
      throw new BadRequestException('No se pueden agregar fotos a una recepción anulada');
    }

    const kind = dto.kind || 'INVOICE';
    if (kind === 'INVOICE' && rec.status !== 'IN_REVIEW') {
      throw new BadRequestException('Solo se pueden agregar fotos de factura mientras está en revisión');
    }

    const currentCount = rec._count.photos;
    if (currentCount + dto.photos.length > MAX_PHOTOS_PER_RECEPTION) {
      throw new BadRequestException(
        `Máximo ${MAX_PHOTOS_PER_RECEPTION} archivos por recepción (actualmente tiene ${currentCount})`,
      );
    }

    const { items: uploaded, keysToCleanup } = await this.uploadDataUris(dto.photos, kind);
    try {
      await this.prisma.purchaseReceptionPhoto.createMany({
        data: uploaded.map((u) => ({
          receptionId: id,
          kind: u.kind,
          thumbKey: u.thumbKey,
          fullKey: u.fullKey,
          mimeType: u.mimeType,
          bytes: u.bytes,
          uploadedById: userId,
        })),
      });
      return this.findOne(id);
    } catch (err) {
      await Promise.all(keysToCleanup.map((k) => this.spaces.delete(k)));
      throw err;
    }
  }

  async certify(id: string, dto: CertifyReceptionDto, userId: string) {
    const rec = await this.prisma.purchaseReception.findUnique({
      where: { id },
      include: { _count: { select: { photos: true } } },
    });
    if (!rec) throw new NotFoundException('Recepción de compra no encontrada');
    if (rec.status !== 'IN_REVIEW') {
      throw new BadRequestException('Esta recepción ya fue certificada o cerrada');
    }

    if (dto.hasIssue) {
      if (!dto.issueTypes || dto.issueTypes.length === 0) {
        throw new BadRequestException('Seleccione al menos un tipo de novedad');
      }
      if (!dto.issueNotes?.trim()) {
        throw new BadRequestException('Describa brevemente la novedad detectada');
      }
    }

    const issuePhotos = dto.hasIssue ? dto.photos || [] : [];
    if (rec._count.photos + issuePhotos.length > MAX_PHOTOS_PER_RECEPTION) {
      throw new BadRequestException(
        `Se excede el límite de ${MAX_PHOTOS_PER_RECEPTION} archivos por recepción`,
      );
    }

    const { items: uploaded, keysToCleanup } =
      issuePhotos.length > 0
        ? await this.uploadDataUris(issuePhotos, 'ISSUE')
        : { items: [], keysToCleanup: [] };

    const now = new Date();
    const sla = await this.getSlaConfig();

    try {
      const updated = await this.prisma.$transaction(async (tx) => {
        const res = await tx.purchaseReception.updateMany({
          where: { id, status: 'IN_REVIEW' },
          data: {
            status: dto.hasIssue ? 'CERTIFIED_ISSUE' : 'CERTIFIED_OK',
            certifiedAt: now,
            certifiedById: userId,
            issueTypes: dto.hasIssue ? Array.from(new Set(dto.issueTypes || [])) : [],
            issueNotes: dto.hasIssue ? dto.issueNotes!.trim() : null,
            claimStatus: dto.hasIssue ? 'OPEN' : 'NONE',
          },
        });
        if (res.count === 0) {
          throw new BadRequestException('La recepción ya fue certificada por otro usuario');
        }

        if (uploaded.length > 0) {
          await tx.purchaseReceptionPhoto.createMany({
            data: uploaded.map((u) => ({
              receptionId: id,
              kind: 'ISSUE',
              thumbKey: u.thumbKey,
              fullKey: u.fullKey,
              mimeType: u.mimeType,
              bytes: u.bytes,
              uploadedById: userId,
            })),
          });
        }

        return tx.purchaseReception.findUniqueOrThrow({
          where: { id },
          include: RECEPTION_INCLUDE,
        });
      });

      return this.serialize(updated, sla, now);
    } catch (err) {
      await Promise.all(keysToCleanup.map((k) => this.spaces.delete(k)));
      throw err;
    }
  }

  async resolveClaim(id: string, dto: ResolveClaimDto, userId: string) {
    const rec = await this.prisma.purchaseReception.findUnique({
      where: { id },
      select: { id: true, status: true, claimStatus: true },
    });
    if (!rec) throw new NotFoundException('Recepción de compra no encontrada');
    if (rec.status === 'CANCELLED') {
      throw new BadRequestException('No se puede resolver el reclamo de una recepción anulada');
    }
    if (rec.claimStatus !== 'OPEN') {
      throw new BadRequestException('Esta recepción no tiene un reclamo abierto');
    }

    const updated = await this.prisma.purchaseReception.update({
      where: { id },
      data: {
        claimStatus: 'RESOLVED',
        claimResolvedAt: new Date(),
        claimResolvedById: userId,
        claimResolutionNote: dto.resolutionNote.trim(),
      },
      include: RECEPTION_INCLUDE,
    });
    const sla = await this.getSlaConfig();
    return this.serialize(updated, sla, new Date());
  }

  async linkPurchaseOrder(id: string, dto: LinkPurchaseOrderDto, userId: string) {
    const [rec, po] = await Promise.all([
      this.prisma.purchaseReception.findUnique({
        where: { id },
        select: { id: true, status: true, supplierId: true, purchaseOrderId: true },
      }),
      this.prisma.purchaseOrder.findUnique({
        where: { id: dto.purchaseOrderId },
        select: {
          id: true,
          number: true,
          status: true,
          supplierId: true,
          processedAt: true,
          responsibleId: true,
          reception: { select: { id: true, number: true } },
        },
      }),
    ]);

    if (!rec) throw new NotFoundException('Recepción de compra no encontrada');
    if (rec.status !== 'CERTIFIED_OK' && rec.status !== 'CERTIFIED_ISSUE') {
      throw new BadRequestException('Solo se puede vincular una factura a recepciones certificadas pendientes de ingreso');
    }
    if (rec.purchaseOrderId) {
      throw new BadRequestException('Esta recepción ya tiene una factura de compra vinculada');
    }
    if (!po) throw new NotFoundException('Factura de compra no encontrada');
    if (po.status === 'CANCELLED') {
      throw new BadRequestException('No se puede vincular una factura de compra anulada');
    }
    if (po.supplierId !== rec.supplierId) {
      throw new BadRequestException('La factura de compra pertenece a otro proveedor');
    }
    if (po.reception) {
      throw new BadRequestException(
        `La factura ${po.number} ya está vinculada a la recepción ${po.reception.number}`,
      );
    }

    const isProcessed = po.status === 'PROCESSED';
    const updated = await this.prisma.purchaseReception.update({
      where: { id },
      data: {
        purchaseOrderId: po.id,
        ...(isProcessed
          ? {
              status: 'ENTERED',
              enteredAt: po.processedAt ?? new Date(),
              enteredById: po.responsibleId ?? userId,
            }
          : {}),
      },
      include: RECEPTION_INCLUDE,
    });

    const sla = await this.getSlaConfig();
    return this.serialize(updated, sla, new Date());
  }

  async extractPhotoWithAi(id: string, photoId: string, dto: ExtractReceptionPhotoAiDto) {
    const rec = await this.prisma.purchaseReception.findUnique({
      where: { id },
      select: {
        id: true,
        supplierId: true,
        photos: { where: { id: photoId }, select: { id: true, fullKey: true, mimeType: true } },
      },
    });
    if (!rec) throw new NotFoundException('Recepción de compra no encontrada');
    const photo = rec.photos[0];
    if (!photo) throw new NotFoundException('Archivo no encontrado en esta recepción');

    let buffer: Buffer;
    try {
      buffer = await this.spaces.getBuffer(photo.fullKey);
    } catch {
      throw new BadRequestException('No se pudo descargar el archivo desde el almacenamiento para lectura IA');
    }

    const dataUri = `data:${photo.mimeType};base64,${buffer.toString('base64')}`;
    return this.purchaseAi.extractAndMatch({
      file: dataUri,
      supplierId: rec.supplierId,
      instructions: dto.instructions,
      preciseModel: dto.preciseModel,
    });
  }

  async cancel(id: string, dto: CancelReceptionDto, userId: string) {
    const rec = await this.prisma.purchaseReception.findUnique({
      where: { id },
      select: { id: true, status: true },
    });
    if (!rec) throw new NotFoundException('Recepción de compra no encontrada');
    if (rec.status === 'ENTERED') {
      throw new BadRequestException('No se puede anular una recepción cuya factura ya fue ingresada');
    }
    if (rec.status === 'CANCELLED') {
      throw new BadRequestException('Esta recepción ya está anulada');
    }

    const updated = await this.prisma.purchaseReception.update({
      where: { id },
      data: {
        status: 'CANCELLED',
        cancelledAt: new Date(),
        cancelledById: userId,
        cancelReason: dto.reason.trim(),
        purchaseOrderId: null,
      },
      include: RECEPTION_INCLUDE,
    });
    const sla = await this.getSlaConfig();
    return this.serialize(updated, sla, new Date());
  }

  async getPerformance(query: QueryPerformanceDto) {
    const sla = await this.getSlaConfig();
    const now = new Date();
    const todayYmd = caracasToday(now);

    const toYmd = query.to || todayYmd;
    let fromYmd = query.from;
    if (!fromYmd) {
      const base = new Date(`${toYmd}T12:00:00Z`);
      base.setUTCDate(base.getUTCDate() - 29);
      fromYmd = base.toISOString().slice(0, 10);
    }

    const where: Prisma.PurchaseReceptionWhereInput = {
      arrivedAt: {
        gte: caracasDayStart(fromYmd),
        lte: caracasDayEnd(toYmd),
      },
      ...(query.supplierId ? { supplierId: query.supplierId } : {}),
    };

    const rows = await this.prisma.purchaseReception.findMany({
      where,
      orderBy: { arrivedAt: 'desc' },
      include: RECEPTION_INCLUDE,
    });

    // Cruce automatico con /pedidos (SupplierOrderItem) para medir tiempo de entrega del proveedor
    const poIds = rows
      .map((r) => r.purchaseOrderId)
      .filter((id): id is string => Boolean(id));

    const supplierLeadDaysByReceptionId = new Map<string, number>();
    if (poIds.length > 0) {
      const orderItems = await this.prisma.supplierOrderItem.findMany({
        where: { receivedPurchaseOrderId: { in: poIds } },
        select: { receivedPurchaseOrderId: true, orderedAt: true },
      });

      const orderedByPo = new Map<string, Date[]>();
      for (const it of orderItems) {
        if (!it.receivedPurchaseOrderId) continue;
        const arr = orderedByPo.get(it.receivedPurchaseOrderId) || [];
        arr.push(it.orderedAt);
        orderedByPo.set(it.receivedPurchaseOrderId, arr);
      }

      for (const r of rows) {
        if (!r.purchaseOrderId) continue;
        const dates = orderedByPo.get(r.purchaseOrderId);
        if (!dates || dates.length === 0) continue;
        const avgDays =
          dates.reduce(
            (sum, od) => sum + Math.max(0, (r.arrivedAt.getTime() - od.getTime()) / 86400000),
            0,
          ) / dates.length;
        supplierLeadDaysByReceptionId.set(r.id, Math.round(avgDays * 10) / 10);
      }
    }

    const metricInputs = rows.map((r) => this.toMetricInput(r));
    const agg = aggregatePerformance(metricInputs, supplierLeadDaysByReceptionId, sla, now);

    return {
      companyName: sla.companyName,
      period: { from: fromYmd, to: toYmd },
      slaConfig: {
        warehouseCertSlaHours: sla.warehouseCertSlaHours,
        purchaseEntrySlaHours: sla.purchaseEntrySlaHours,
      },
      ...agg,
      details: rows
        .filter((r) => r.status !== 'CANCELLED')
        .map((r) => ({
          ...this.serialize(r, sla, now),
          supplierLeadDays: supplierLeadDaysByReceptionId.get(r.id) ?? null,
        })),
    };
  }
}
