import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateTransferDto } from './dto/create-transfer.dto';

@Injectable()
export class TransfersService {
  constructor(private readonly prisma: PrismaService) {}

  /** Correlativo TRF-0001 con SELECT FOR UPDATE (regla de correlativos). */
  private async generateNumber(tx: any): Promise<string> {
    const result = await tx.$queryRaw<{ max: number | null }[]>`
      SELECT MAX(CAST(SPLIT_PART("number", '-', 2) AS INTEGER)) as max FROM (
        SELECT "number" FROM "Transfer" WHERE "number" IS NOT NULL FOR UPDATE
      ) sub
    `;
    const next = (result[0]?.max || 0) + 1;
    return `TRF-${next.toString().padStart(4, '0')}`;
  }

  async create(dto: CreateTransferDto, userId: string) {
    for (const item of dto.items) {
      const stock = await this.prisma.stock.findUnique({
        where: {
          productId_warehouseId: {
            productId: item.productId,
            warehouseId: dto.fromWarehouseId,
          },
        },
      });

      if (!stock || stock.quantity < item.quantity) {
        const p = await this.prisma.product.findUnique({
          where: { id: item.productId },
          select: { code: true, name: true },
        });
        const label = p ? `${p.code} - ${p.name}` : item.productId;
        throw new BadRequestException(
          `Stock insuficiente de "${label}" en el almacen origen (disponible ${stock?.quantity ?? 0}, requiere ${item.quantity})`,
        );
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const number = await this.generateNumber(tx);
      return tx.transfer.create({
        data: {
          number,
          fromWarehouseId: dto.fromWarehouseId,
          toWarehouseId: dto.toWarehouseId,
          notes: dto.notes,
          status: 'PENDING',
          createdById: userId,
          items: {
            create: dto.items.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
            })),
          },
        },
        include: {
          items: { include: { product: true } },
          fromWarehouse: true,
          toWarehouse: true,
        },
      });
    });
  }

  async findAll(filters: { status?: string; warehouseId?: string }) {
    const where: any = {};

    if (filters.status) {
      where.status = filters.status;
    }

    if (filters.warehouseId) {
      where.OR = [
        { fromWarehouseId: filters.warehouseId },
        { toWarehouseId: filters.warehouseId },
      ];
    }

    return this.prisma.transfer.findMany({
      where,
      include: {
        items: { include: { product: true } },
        fromWarehouse: true,
        toWarehouse: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const transfer = await this.prisma.transfer.findUnique({
      where: { id },
      include: {
        items: {
          include: {
            product: {
              include: {
                stock: {
                  select: {
                    quantity: true,
                    warehouse: { select: { id: true } },
                  },
                },
              },
            },
          },
        },
        fromWarehouse: true,
        toWarehouse: true,
      },
    });

    if (!transfer) {
      throw new NotFoundException(`Transferencia con id ${id} no encontrada`);
    }

    return transfer;
  }

  async update(id: string, dto: CreateTransferDto) {
    const existing = await this.prisma.transfer.findUnique({
      where: { id },
      select: { id: true, status: true },
    });

    if (!existing) {
      throw new NotFoundException(`Transferencia con id ${id} no encontrada`);
    }
    if (existing.status !== 'PENDING') {
      throw new BadRequestException(
        'Solo se pueden editar transferencias en estado pendiente (PENDING)',
      );
    }
    if (!dto.fromWarehouseId || !dto.toWarehouseId) {
      throw new BadRequestException('Debe indicar almacén origen y destino');
    }
    if (dto.fromWarehouseId === dto.toWarehouseId) {
      throw new BadRequestException('El almacén origen y destino no pueden ser iguales');
    }
    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException('La transferencia debe tener al menos un artículo');
    }

    // Consolidar duplicados por productId y validar cantidades positivas
    const qtyByProduct = new Map<string, number>();
    for (const item of dto.items) {
      if (!item.quantity || item.quantity <= 0) {
        throw new BadRequestException('Todas las cantidades deben ser mayores a 0');
      }
      qtyByProduct.set(item.productId, (qtyByProduct.get(item.productId) || 0) + item.quantity);
    }
    const normalizedItems = Array.from(qtyByProduct.entries()).map(([productId, quantity]) => ({
      productId,
      quantity,
    }));

    // Validar stock disponible en el almacén origen
    for (const item of normalizedItems) {
      const stock = await this.prisma.stock.findUnique({
        where: {
          productId_warehouseId: {
            productId: item.productId,
            warehouseId: dto.fromWarehouseId,
          },
        },
      });

      if (!stock || stock.quantity < item.quantity) {
        const p = await this.prisma.product.findUnique({
          where: { id: item.productId },
          select: { code: true, name: true },
        });
        const label = p ? `${p.code} - ${p.name}` : item.productId;
        throw new BadRequestException(
          `Stock insuficiente de "${label}" en el almacen origen (disponible ${stock?.quantity ?? 0}, requiere ${item.quantity})`,
        );
      }
    }

    return this.prisma.$transaction(async (tx) => {
      // Re-verificar estado dentro de la transacción para evitar condición de carrera con approve/cancel
      const fresh = await tx.transfer.findUnique({
        where: { id },
        select: { status: true },
      });
      if (!fresh || fresh.status !== 'PENDING') {
        throw new BadRequestException(
          'La transferencia ya no está pendiente y no puede editarse',
        );
      }

      await tx.transferItem.deleteMany({ where: { transferId: id } });

      return tx.transfer.update({
        where: { id },
        data: {
          fromWarehouseId: dto.fromWarehouseId,
          toWarehouseId: dto.toWarehouseId,
          notes: dto.notes ?? null,
          items: {
            create: normalizedItems.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
            })),
          },
        },
        include: {
          items: {
            include: {
              product: {
                include: {
                  stock: {
                    select: {
                      quantity: true,
                      warehouse: { select: { id: true } },
                    },
                  },
                },
              },
            },
          },
          fromWarehouse: true,
          toWarehouse: true,
        },
      });
    });
  }

  async approve(id: string, userId: string) {
    const transfer = await this.prisma.transfer.findUnique({
      where: { id },
      include: { items: { include: { product: { select: { code: true, name: true } } } } },
    });

    if (!transfer) {
      throw new NotFoundException(`Transferencia con id ${id} no encontrada`);
    }

    if (transfer.status !== 'PENDING') {
      throw new BadRequestException('Solo se pueden aprobar transferencias PENDING');
    }

    const ref = transfer.number || `TRF-${transfer.id.slice(0, 8)}`;

    return this.prisma.$transaction(async (tx) => {
      for (const item of transfer.items) {
        // Deduct from source
        const sourceStock = await tx.stock.update({
          where: {
            productId_warehouseId: {
              productId: item.productId,
              warehouseId: transfer.fromWarehouseId,
            },
          },
          data: {
            quantity: { decrement: item.quantity },
          },
        });

        if (sourceStock.quantity < 0) {
          const label = item.product ? `${item.product.code} - ${item.product.name}` : item.productId;
          throw new BadRequestException(
            `Stock insuficiente de "${label}" en el almacen origen`,
          );
        }

        // Add to destination
        await tx.stock.upsert({
          where: {
            productId_warehouseId: {
              productId: item.productId,
              warehouseId: transfer.toWarehouseId,
            },
          },
          create: {
            productId: item.productId,
            warehouseId: transfer.toWarehouseId,
            quantity: item.quantity,
          },
          update: {
            quantity: { increment: item.quantity },
          },
        });

        // TRANSFER_OUT movement
        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            warehouseId: transfer.fromWarehouseId,
            type: 'TRANSFER_OUT',
            quantity: -item.quantity,
            reason: `Transferencia ${ref} (salida)`,
            reference: ref,
            sourceType: 'TRANSFER',
            sourceId: transfer.id,
            createdById: userId,
          },
        });

        // TRANSFER_IN movement
        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            warehouseId: transfer.toWarehouseId,
            type: 'TRANSFER_IN',
            quantity: item.quantity,
            reason: `Transferencia ${ref} (entrada)`,
            reference: ref,
            sourceType: 'TRANSFER',
            sourceId: transfer.id,
            createdById: userId,
          },
        });
      }

      return tx.transfer.update({
        where: { id },
        data: {
          status: 'APPROVED',
          approvedById: userId,
        },
        include: {
          items: { include: { product: true } },
          fromWarehouse: true,
          toWarehouse: true,
        },
      });
    });
  }

  async cancel(id: string) {
    const transfer = await this.prisma.transfer.findUnique({
      where: { id },
    });

    if (!transfer) {
      throw new NotFoundException(`Transferencia con id ${id} no encontrada`);
    }

    if (transfer.status !== 'PENDING') {
      throw new BadRequestException('Solo se pueden cancelar transferencias PENDING');
    }

    return this.prisma.transfer.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });
  }
}
