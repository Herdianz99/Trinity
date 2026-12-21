import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  CreateSupplierOrderItemDto,
  UpdateSupplierOrderItemDto,
  ReceiveSupplierOrderItemDto,
  UploadSupplierOrderDto,
  ConfirmUploadSupplierOrderDto,
  SupplierOrderRowDto,
} from './dto/purchase-request.dto';

export interface PedidoSupplierFilterOption {
  value: string; // supplierId real, "legacy:<nombre>", o "__NONE__"
  label: string;
  rif?: string | null;
  isLegacy?: boolean;
  count: number;
}

@Injectable()
export class PurchaseRequestsService {
  constructor(private readonly prisma: PrismaService) {}

  // Resuelve el producto de un "CODIGO" del Excel: primero por ref. proveedor
  // (supplierRef), luego por codigo interno (code). Devuelve nulls si no matchea.
  private async resolveProduct(
    supplierRef: string,
  ): Promise<{ productId: string | null; productCode: string | null }> {
    const ref = (supplierRef || '').trim();
    if (!ref) return { productId: null, productCode: null };

    const byRef = await this.prisma.product.findFirst({
      where: { supplierRef: ref },
      select: { id: true, code: true },
    });
    if (byRef) return { productId: byRef.id, productCode: byRef.code };

    const byCode = await this.prisma.product.findUnique({
      where: { code: ref },
      select: { id: true, code: true },
    });
    if (byCode) return { productId: byCode.id, productCode: byCode.code };

    return { productId: null, productCode: null };
  }

  private async resolveSupplier(
    supplierId?: string | null,
    fallbackName?: string | null,
  ): Promise<{ supplierId: string | null; supplierName: string | null }> {
    const id = supplierId?.trim();
    if (id) {
      const supplier = await this.prisma.supplier.findUnique({
        where: { id },
        select: { id: true, name: true },
      });
      if (!supplier) {
        throw new BadRequestException('El proveedor seleccionado no existe en el sistema');
      }
      return { supplierId: supplier.id, supplierName: supplier.name };
    }
    return { supplierId: null, supplierName: fallbackName?.trim() || null };
  }

  private async buildSupplierFilterClause(
    supplierId?: string,
  ): Promise<Prisma.SupplierOrderItemWhereInput | null> {
    const raw = supplierId?.trim();
    if (!raw) return null;

    if (raw === '__NONE__') {
      return {
        supplierId: null,
        OR: [{ supplierName: null }, { supplierName: '' }],
      };
    }

    if (raw.startsWith('legacy:')) {
      const legacyName = raw.slice('legacy:'.length).trim();
      if (!legacyName) return null;
      return {
        supplierId: null,
        supplierName: { equals: legacyName, mode: 'insensitive' },
      };
    }

    const supplier = await this.prisma.supplier.findUnique({
      where: { id: raw },
      select: { id: true, name: true },
    });
    if (supplier) {
      return {
        OR: [
          { supplierId: supplier.id },
          { supplierId: null, supplierName: { equals: supplier.name, mode: 'insensitive' } },
        ],
      };
    }
    return { supplierId: raw };
  }

  private async listUsedSuppliers(): Promise<PedidoSupplierFilterOption[]> {
    const rows = await this.prisma.supplierOrderItem.findMany({
      select: {
        supplierId: true,
        supplierName: true,
        supplier: { select: { id: true, name: true, rif: true } },
      },
    });

    const byRealId = new Map<string, PedidoSupplierFilterOption>();
    const realNameToId = new Map<string, string>();
    for (const r of rows) {
      if (r.supplierId && r.supplier) {
        realNameToId.set(r.supplier.name.trim().toLowerCase(), r.supplierId);
        const existing = byRealId.get(r.supplierId);
        if (existing) existing.count++;
        else {
          byRealId.set(r.supplierId, {
            value: r.supplierId,
            label: r.supplier.name,
            rif: r.supplier.rif,
            count: 1,
          });
        }
      }
    }

    const byLegacy = new Map<string, PedidoSupplierFilterOption>();
    let noneCount = 0;

    for (const r of rows) {
      if (r.supplierId) continue;
      const name = r.supplierName?.trim();
      if (!name) {
        noneCount++;
        continue;
      }
      // Si el texto legado coincide exactamente con un proveedor real ya listado, sumarlo ahi
      const matchedRealId = realNameToId.get(name.toLowerCase());
      if (matchedRealId) {
        const realOpt = byRealId.get(matchedRealId);
        if (realOpt) realOpt.count++;
        continue;
      }
      const key = name.toLowerCase();
      const prev = byLegacy.get(key);
      if (prev) prev.count++;
      else {
        byLegacy.set(key, {
          value: `legacy:${name}`,
          label: name,
          isLegacy: true,
          count: 1,
        });
      }
    }

    const options = [
      ...Array.from(byRealId.values()).sort((a, b) => a.label.localeCompare(b.label, 'es')),
      ...Array.from(byLegacy.values()).sort((a, b) => a.label.localeCompare(b.label, 'es')),
    ];

    if (noneCount > 0) {
      options.push({
        value: '__NONE__',
        label: 'Sin proveedor',
        count: noneCount,
      });
    }

    return options;
  }

  async findAll(params: {
    status?: 'PENDING' | 'RECEIVED' | 'ALL';
    search?: string;
    supplierId?: string;
    page?: number;
    limit?: number;
  }) {
    const { status = 'ALL', search, supplierId, page = 1, limit = 50 } = params;
    const andClauses: Prisma.SupplierOrderItemWhereInput[] = [];

    const supplierClause = await this.buildSupplierFilterClause(supplierId);
    if (supplierClause) andClauses.push(supplierClause);

    if (search && search.trim()) {
      const q = search.trim();
      andClauses.push({
        OR: [
          { supplierRef: { contains: q, mode: 'insensitive' } },
          { description: { contains: q, mode: 'insensitive' } },
          { productCode: { contains: q, mode: 'insensitive' } },
          { supplierName: { contains: q, mode: 'insensitive' } },
          { supplier: { name: { contains: q, mode: 'insensitive' } } },
        ],
      });
    }

    const baseWhere: Prisma.SupplierOrderItemWhereInput =
      andClauses.length > 0 ? { AND: andClauses } : {};
    const where: Prisma.SupplierOrderItemWhereInput =
      status === 'PENDING' || status === 'RECEIVED'
        ? { ...baseWhere, status }
        : baseWhere;

    // Contadores de pestañas respetan el proveedor filtrado (sin filtrar por texto libre para no marear)
    const countBase: Prisma.SupplierOrderItemWhereInput = supplierClause ? supplierClause : {};

    const [items, total, pendingCount, receivedCount, suppliers] = await Promise.all([
      this.prisma.supplierOrderItem.findMany({
        where,
        // Pendientes primero, y dentro de cada grupo lo mas reciente arriba.
        orderBy: [{ status: 'asc' }, { orderedAt: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        include: {
          product: { select: { id: true, code: true, name: true } },
          supplier: { select: { id: true, name: true, rif: true } },
          createdBy: { select: { id: true, name: true } },
        },
      }),
      this.prisma.supplierOrderItem.count({ where }),
      this.prisma.supplierOrderItem.count({ where: { ...countBase, status: 'PENDING' } }),
      this.prisma.supplierOrderItem.count({ where: { ...countBase, status: 'RECEIVED' } }),
      this.listUsedSuppliers(),
    ]);

    return {
      items,
      total,
      page,
      limit,
      counts: { pending: pendingCount, received: receivedCount },
      suppliers,
    };
  }

  async create(dto: CreateSupplierOrderItemDto, userId: string) {
    const [{ productId, productCode }, resolvedSupplier] = await Promise.all([
      this.resolveProduct(dto.supplierRef),
      this.resolveSupplier(dto.supplierId, dto.supplierName),
    ]);
    return this.prisma.supplierOrderItem.create({
      data: {
        supplierRef: dto.supplierRef.trim(),
        description: dto.description.trim(),
        quantityOrdered: dto.quantityOrdered,
        unitCost: dto.unitCost ?? null,
        supplierId: resolvedSupplier.supplierId,
        supplierName: resolvedSupplier.supplierName,
        observation: dto.observation?.trim() || null,
        productId,
        productCode,
        createdById: userId,
      },
      include: {
        product: { select: { id: true, code: true, name: true } },
        supplier: { select: { id: true, name: true, rif: true } },
      },
    });
  }

  async update(id: string, dto: UpdateSupplierOrderItemDto) {
    const existing = await this.prisma.supplierOrderItem.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Pedido no encontrado');

    const data: Prisma.SupplierOrderItemUpdateInput = {};
    if (dto.supplierRef !== undefined) data.supplierRef = dto.supplierRef.trim();
    if (dto.description !== undefined) data.description = dto.description.trim();
    if (dto.quantityOrdered !== undefined) data.quantityOrdered = dto.quantityOrdered;
    if (dto.unitCost !== undefined) data.unitCost = dto.unitCost;
    if (dto.observation !== undefined) data.observation = dto.observation?.trim() || null;

    if (dto.supplierId !== undefined) {
      if (dto.supplierId.trim() === '') {
        data.supplier = { disconnect: true };
        data.supplierName = dto.supplierName !== undefined ? dto.supplierName.trim() || null : null;
      } else {
        const resolved = await this.resolveSupplier(dto.supplierId);
        data.supplier = { connect: { id: resolved.supplierId! } };
        data.supplierName = resolved.supplierName;
      }
    } else if (dto.supplierName !== undefined) {
      data.supplierName = dto.supplierName?.trim() || null;
    }

    // Si cambio la ref, re-resolver el producto enlazado.
    if (dto.supplierRef !== undefined && dto.supplierRef.trim() !== existing.supplierRef) {
      const { productId, productCode } = await this.resolveProduct(dto.supplierRef);
      data.product = productId ? { connect: { id: productId } } : { disconnect: true };
      data.productCode = productCode;
    }

    return this.prisma.supplierOrderItem.update({
      where: { id },
      data,
      include: {
        product: { select: { id: true, code: true, name: true } },
        supplier: { select: { id: true, name: true, rif: true } },
      },
    });
  }

  // Marcado manual de recibido (algo que llego pero no se cargo como compra).
  async receiveManual(id: string, dto: ReceiveSupplierOrderItemDto) {
    const existing = await this.prisma.supplierOrderItem.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Pedido no encontrado');
    return this.prisma.supplierOrderItem.update({
      where: { id },
      data: {
        status: 'RECEIVED',
        receivedAt: new Date(),
        // Si no envian cantidad, se asume que llego lo pedido.
        quantityReceived: dto.quantityReceived ?? existing.quantityOrdered,
      },
    });
  }

  // Revertir a pendiente (por si se marco recibido por error).
  async unreceive(id: string) {
    const existing = await this.prisma.supplierOrderItem.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Pedido no encontrado');
    return this.prisma.supplierOrderItem.update({
      where: { id },
      data: {
        status: 'PENDING',
        receivedAt: null,
        quantityReceived: null,
        receivedPurchaseOrderId: null,
      },
    });
  }

  async remove(id: string) {
    const existing = await this.prisma.supplierOrderItem.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Pedido no encontrado');
    await this.prisma.supplierOrderItem.delete({ where: { id } });
    return { ok: true };
  }

  // Normaliza las filas del Excel: descarta las que no tienen codigo o descripcion.
  private normalizeRows(rows: SupplierOrderRowDto[]) {
    const valid: SupplierOrderRowDto[] = [];
    let discarded = 0;
    for (const r of rows || []) {
      const ref = (r.supplierRef ?? '').toString().trim();
      const desc = (r.description ?? '').toString().trim();
      const qty = Number(r.quantityOrdered);
      if (!ref || !desc || !Number.isFinite(qty)) {
        discarded++;
        continue;
      }
      valid.push({
        supplierRef: ref,
        description: desc,
        quantityOrdered: qty,
        unitCost: r.unitCost != null && Number.isFinite(Number(r.unitCost)) ? Number(r.unitCost) : undefined,
      });
    }
    return { valid, discarded };
  }

  // Preview de la carga: resuelve enlaces a producto pero NO escribe nada.
  async uploadPreview(dto: UploadSupplierOrderDto) {
    const { valid, discarded } = this.normalizeRows(dto.rows);
    let linked = 0;
    const preview = [];
    for (const row of valid) {
      const { productId, productCode } = await this.resolveProduct(row.supplierRef);
      if (productId) linked++;
      preview.push({ ...row, productId, productCode, linked: !!productId });
    }
    return {
      totalRows: valid.length,
      linked,
      unlinked: valid.length - linked,
      discarded,
      rows: preview,
    };
  }

  // Confirmar la carga: valida proveedor real obligatorio, re-resuelve producto e inserta en transaccion.
  async uploadConfirm(dto: ConfirmUploadSupplierOrderDto, userId: string) {
    if (!dto.supplierId?.trim()) {
      throw new BadRequestException('Debe seleccionar el proveedor del pedido');
    }
    const supplier = await this.resolveSupplier(dto.supplierId);
    const { valid } = this.normalizeRows(dto.rows);
    if (valid.length === 0) {
      throw new BadRequestException('No hay filas válidas para cargar');
    }

    const orderedAt = new Date(); // fecha del pedido = dia de la carga
    const resolvedRows = await Promise.all(
      valid.map(async (row) => {
        const { productId, productCode } = await this.resolveProduct(row.supplierRef);
        return {
          supplierRef: row.supplierRef,
          description: row.description,
          quantityOrdered: row.quantityOrdered,
          unitCost: row.unitCost ?? null,
          supplierId: supplier.supplierId,
          supplierName: supplier.supplierName,
          orderedAt,
          productId,
          productCode,
          createdById: userId,
        };
      }),
    );

    const res = await this.prisma.$transaction(async (tx) => {
      return tx.supplierOrderItem.createMany({ data: resolvedRows });
    });

    return { created: res.count, supplierName: supplier.supplierName };
  }

  // ==========================================================================
  // HOOK: al procesar una factura de compra, marcar recibido el pedido pendiente
  // mas antiguo (FIFO) que coincida con cada articulo de la factura.
  // Prioriza pedidos del mismo proveedor de la factura (respaldo a pedidos legados sin supplierId).
  // Se invoca DESPUES del commit de la compra y envuelto en try/catch por el
  // llamador, para que NUNCA pueda romper el procesamiento de la factura.
  // ==========================================================================
  async markReceivedFromBill(order: {
    id: string;
    supplierId?: string | null;
    processedAt?: Date | null;
    items?: Array<{
      quantity: number;
      product?: { id: string; code: string; supplierRef: string | null } | null;
    }>;
  }): Promise<{ matched: number }> {
    const receivedAt = order.processedAt || new Date();
    let matched = 0;

    for (const item of order.items || []) {
      const product = item.product;
      if (!product) continue;

      // Prioridad: productId enlazado > ref. proveedor > codigo interno.
      const or: Prisma.SupplierOrderItemWhereInput[] = [{ productId: product.id }];
      if (product.supplierRef) or.push({ supplierRef: product.supplierRef });
      or.push({ supplierRef: product.code });

      let pending = null;
      if (order.supplierId) {
        // 1) Primero buscar pedido pendiente del mismo proveedor de la factura
        pending = await this.prisma.supplierOrderItem.findFirst({
          where: { status: 'PENDING', supplierId: order.supplierId, OR: or },
          orderBy: { orderedAt: 'asc' },
        });
        // 2) Respaldo: pedidos historicos sin supplierId asignado
        if (!pending) {
          pending = await this.prisma.supplierOrderItem.findFirst({
            where: { status: 'PENDING', supplierId: null, OR: or },
            orderBy: { orderedAt: 'asc' },
          });
        }
      } else {
        pending = await this.prisma.supplierOrderItem.findFirst({
          where: { status: 'PENDING', OR: or },
          orderBy: { orderedAt: 'asc' },
        });
      }

      if (!pending) continue;

      await this.prisma.supplierOrderItem.update({
        where: { id: pending.id },
        data: {
          status: 'RECEIVED',
          receivedAt,
          quantityReceived: item.quantity,
          receivedPurchaseOrderId: order.id,
        },
      });
      matched++;
    }

    return { matched };
  }
}
