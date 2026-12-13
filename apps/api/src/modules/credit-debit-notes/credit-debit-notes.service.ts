import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateNoteDto } from './dto/create-note.dto';
import { QueryNotesDto } from './dto/query-notes.dto';
import { caracasDayStart, caracasDayEnd, caracasDateKey } from '../../common/timezone';
import { buildPrintAreaGroups } from '../print-jobs/print-area-grouping';
import { validateComboPartialReturn } from '../combos/combo-engine';

@Injectable()
export class CreditDebitNotesService {
  constructor(private prisma: PrismaService) {}

  private round2(n: number) {
    return Math.round(n * 100) / 100;
  }

  // Atribuye cantidades devueltas a cada InvoiceItem: primero las que tienen invoiceItemId exacto
  // (soporta líneas divididas del mismo producto por combos) y luego asigna secuencialmente las
  // históricas (invoiceItemId === null) por productId sin exceder invItem.quantity.
  private attributeReturnedByInvoiceItemId(
    invoiceItems: Array<{ id: string; productId: string; quantity: number }>,
    returnedItems: Array<{ invoiceItemId?: string | null; productId?: string | null; quantity: number }>,
  ): Map<string, number> {
    const result = new Map<string, number>();
    for (const invItem of invoiceItems) {
      result.set(invItem.id, 0);
    }

    const legacyByProduct = new Map<string, number>();
    for (const r of returnedItems) {
      const qty = r.quantity || 0;
      if (qty <= 0) continue;
      if (r.invoiceItemId) {
        if (result.has(r.invoiceItemId)) {
          result.set(r.invoiceItemId, this.round2((result.get(r.invoiceItemId) || 0) + qty));
        }
      } else if (r.productId) {
        legacyByProduct.set(r.productId, this.round2((legacyByProduct.get(r.productId) || 0) + qty));
      }
    }

    for (const invItem of invoiceItems) {
      const legacyRemaining = legacyByProduct.get(invItem.productId) || 0;
      if (legacyRemaining <= 0) continue;
      const already = result.get(invItem.id) || 0;
      const capacity = Math.max(0, this.round2(invItem.quantity - already));
      if (capacity <= 0) continue;
      const assign = Math.min(capacity, legacyRemaining);
      result.set(invItem.id, this.round2(already + assign));
      legacyByProduct.set(invItem.productId, this.round2(legacyRemaining - assign));
    }

    return result;
  }

  private async computeReturnedByInvoiceItemId(
    invoiceId: string,
    invoiceItems: Array<{ id: string; productId: string; quantity: number }>,
  ): Promise<Map<string, number>> {
    const returnedItems = await this.prisma.creditDebitNoteItem.findMany({
      where: {
        note: {
          invoiceId,
          type: 'NCV',
          status: 'POSTED',
          origin: 'MERCHANDISE',
        },
      },
      select: {
        invoiceItemId: true,
        productId: true,
        quantity: true,
      },
    });
    return this.attributeReturnedByInvoiceItemId(invoiceItems, returnedItems);
  }

  // Recalcula PurchaseOrder.returnStatus (NONE | PARTIAL | TOTAL) segun las NCC de mercancia
  // CONFIRMADAS de la compra. Se llama dentro de la transaccion despues de confirmar o
  // eliminar una NCC. No toca "status" (PROCESSED lo exigen retenciones y validaciones).
  private async recalcPurchaseReturnStatus(tx: any, purchaseOrderId: string) {
    const po = await tx.purchaseOrder.findUnique({
      where: { id: purchaseOrderId },
      include: { items: { select: { productId: true, quantity: true } } },
    });
    if (!po) return;
    const returned = await tx.creditDebitNoteItem.groupBy({
      by: ['productId'],
      where: { note: { purchaseOrderId, type: 'NCC', origin: 'MERCHANDISE', status: 'POSTED' } },
      _sum: { quantity: true },
    });
    const retByProduct: Record<string, number> = {};
    for (const r of returned) if (r.productId) retByProduct[r.productId] = r._sum.quantity || 0;
    const boughtByProduct: Record<string, number> = {};
    for (const it of po.items) boughtByProduct[it.productId] = (boughtByProduct[it.productId] || 0) + it.quantity;
    const productIds = Object.keys(boughtByProduct);
    const anyRet = productIds.some((p) => (retByProduct[p] || 0) > 0);
    const allRet = productIds.length > 0 && productIds.every((p) => (retByProduct[p] || 0) >= boughtByProduct[p]);
    const returnStatus = allRet ? 'TOTAL' : anyRet ? 'PARTIAL' : 'NONE';
    if (po.returnStatus !== returnStatus) {
      await tx.purchaseOrder.update({ where: { id: purchaseOrderId }, data: { returnStatus } });
    }
  }

  private getIvaRate(ivaType: string): number {
    switch (ivaType) {
      case 'GENERAL':
        return 0.16;
      case 'REDUCED':
        return 0.08;
      case 'SPECIAL':
        return 0.31;
      default:
        return 0;
    }
  }

  // Filtros compartidos por el listado y los reportes: aseguran que el reporte
  // (agrupado por vendedor) opere sobre EXACTAMENTE el mismo conjunto que la tabla.
  private buildNotesWhere(query: QueryNotesDto) {
    const where: any = {};
    if (query.type) where.type = query.type;
    else if (query.scope === 'sale') where.type = { in: ['NCV', 'NDV'] };
    else if (query.scope === 'purchase') where.type = { in: ['NCC', 'NDC'] };
    if (query.status) where.status = query.status;
    if (query.motivo) where.motivo = query.motivo;
    if (query.invoiceId) where.invoiceId = query.invoiceId;
    if (query.purchaseOrderId) where.purchaseOrderId = query.purchaseOrderId;

    if (query.search) {
      where.number = { contains: query.search, mode: 'insensitive' };
    }

    if (query.from || query.to) {
      where.createdAt = {};
      if (query.from) {
        where.createdAt.gte = caracasDayStart(query.from);
      }
      if (query.to) {
        where.createdAt.lte = caracasDayEnd(query.to);
      }
    }
    return where;
  }

  async findAll(query: QueryNotesDto) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const where = this.buildNotesWhere(query);

    const [data, total] = await Promise.all([
      this.prisma.creditDebitNote.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          invoice: {
            select: {
              id: true, number: true,
              customer: { select: { id: true, name: true } },
            },
          },
          purchaseOrder: { select: { id: true, number: true, supplier: { select: { id: true, name: true } } } },
          serie: { select: { id: true, name: true, prefix: true, isFiscal: true } },
        },
      }),
      this.prisma.creditDebitNote.count({ where }),
    ]);

    return { data: await this.withCreatedBy(data), total, page, totalPages: Math.ceil(total / limit) };
  }

  // createdById no tiene relacion con User en el schema: se resuelve el nombre aparte para
  // mostrar en pantalla quien hizo la nota/devolucion (una sola consulta por pagina).
  private async withCreatedBy<T extends { createdById: string }>(notes: T[]) {
    const ids = [...new Set(notes.map((n) => n.createdById).filter(Boolean))];
    const users = ids.length
      ? await this.prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } })
      : [];
    const byId = new Map(users.map((u) => [u.id, u]));
    return notes.map((n) => ({ ...n, createdBy: byId.get(n.createdById) ?? null }));
  }

  // Datos para el reporte PDF de DEVOLUCIONES por vendedor. Solo notas de crédito de
  // venta (NCV = devoluciones); las notas de débito (NDV) quedan EXCLUIDAS a propósito.
  // Respeta los demás filtros del listado (estado, rango de fechas, búsqueda). Agrupa
  // por el vendedor de la factura origen, con el detalle de cada devolución y subtotal
  // por vendedor + gran total.
  async reportBySellerDetailed(query: QueryNotesDto) {
    const where = this.buildNotesWhere(query);
    // Forzar solo devoluciones (NCV), sin importar el filtro de tipo/scope entrante.
    where.type = 'NCV';

    const notes = await this.prisma.creditDebitNote.findMany({
      where,
      orderBy: { documentDate: 'asc' },
      select: {
        number: true,
        documentDate: true,
        createdAt: true,
        motivo: true,
        origin: true,
        status: true,
        totalUsd: true,
        totalBs: true,
        invoice: {
          select: {
            number: true,
            customer: { select: { name: true } },
            seller: { select: { id: true, code: true, name: true } },
          },
        },
      },
    });

    type Group = {
      sellerId: string | null;
      sellerCode: string | null;
      sellerName: string;
      notes: {
        number: string;
        date: Date;
        invoiceNumber: string | null;
        customerName: string;
        motivo: string | null;
        origin: string;
        status: string;
        totalUsd: number;
        totalBs: number;
      }[];
      subtotalUsd: number;
      subtotalBs: number;
    };
    const NONE = '__none__';
    const map = new Map<string, Group>();

    for (const n of notes) {
      const seller = n.invoice?.seller || null;
      const key = seller?.id || NONE;
      let g = map.get(key);
      if (!g) {
        g = {
          sellerId: seller?.id || null,
          sellerCode: seller?.code || null,
          sellerName: seller?.name || 'Sin vendedor',
          notes: [],
          subtotalUsd: 0,
          subtotalBs: 0,
        };
        map.set(key, g);
      }
      g.notes.push({
        number: n.number,
        date: n.documentDate || n.createdAt,
        invoiceNumber: n.invoice?.number || null,
        customerName: n.invoice?.customer?.name || 'Cliente General',
        motivo: n.motivo || null,
        origin: n.origin,
        status: n.status,
        totalUsd: n.totalUsd || 0,
        totalBs: n.totalBs || 0,
      });
      g.subtotalUsd += n.totalUsd || 0;
      g.subtotalBs += n.totalBs || 0;
    }

    const groups = Array.from(map.values())
      .map((g) => ({
        ...g,
        subtotalUsd: this.round2(g.subtotalUsd),
        subtotalBs: this.round2(g.subtotalBs),
      }))
      // "Sin vendedor" al final; el resto por monto devuelto (USD) desc.
      .sort((a, b) => {
        if (!a.sellerId && b.sellerId) return 1;
        if (a.sellerId && !b.sellerId) return -1;
        return b.subtotalUsd - a.subtotalUsd;
      });

    const grandTotal = groups.reduce(
      (acc, g) => {
        acc.count += g.notes.length;
        acc.totalUsd += g.subtotalUsd;
        acc.totalBs += g.subtotalBs;
        return acc;
      },
      { count: 0, totalUsd: 0, totalBs: 0 },
    );
    grandTotal.totalUsd = this.round2(grandTotal.totalUsd);
    grandTotal.totalBs = this.round2(grandTotal.totalBs);

    return {
      filters: {
        from: query.from || null,
        to: query.to || null,
        status: query.status || null,
      },
      groups,
      grandTotal,
    };
  }

  // Datos para el reporte PDF de ARTICULOS DEVUELTOS. Solo notas de crédito de venta
  // (NCV = devoluciones); respeta los demás filtros del listado (estado, motivo, rango de
  // fechas, búsqueda) igual que reportBySellerDetailed. Devuelve el detalle por renglón
  // (cada artículo dentro de cada nota) + un consolidado por producto. Pensado para el
  // caso "artículos devueltos por motivo Faltante en almacén", pero sirve para cualquier
  // motivo (o todos) según el filtro activo en la pantalla.
  async reportItemsDetailed(query: QueryNotesDto) {
    const where = this.buildNotesWhere(query);
    // Forzar solo devoluciones (NCV), sin importar el filtro de tipo/scope entrante.
    where.type = 'NCV';

    const notes = await this.prisma.creditDebitNote.findMany({
      where,
      orderBy: [{ number: 'asc' }],
      select: {
        number: true,
        documentDate: true,
        createdAt: true,
        motivo: true,
        status: true,
        invoice: {
          select: {
            number: true,
            customer: { select: { name: true } },
            seller: { select: { code: true, name: true } },
          },
        },
        items: {
          select: {
            productCode: true,
            productName: true,
            quantity: true,
            unitPriceUsd: true,
            totalUsd: true,
          },
        },
      },
    });

    // Detalle: un renglón por artículo dentro de cada nota (aplana las notas).
    const rows: {
      number: string;
      date: Date;
      invoiceNumber: string | null;
      customerName: string;
      sellerName: string | null;
      motivo: string | null;
      status: string;
      productCode: string;
      productName: string;
      quantity: number;
      unitPriceUsd: number;
      totalUsd: number;
    }[] = [];

    // Consolidado por producto (código): suma cantidades y montos.
    type Prod = { productCode: string; productName: string; quantity: number; totalUsd: number };
    const prodMap = new Map<string, Prod>();

    let notesWithItems = 0;
    for (const n of notes) {
      if (n.items.length > 0) notesWithItems += 1;
      for (const it of n.items) {
        rows.push({
          number: n.number,
          date: n.documentDate || n.createdAt,
          invoiceNumber: n.invoice?.number || null,
          customerName: n.invoice?.customer?.name || 'Cliente General',
          sellerName: n.invoice?.seller?.name || null,
          motivo: n.motivo || null,
          status: n.status,
          productCode: it.productCode,
          productName: it.productName,
          quantity: it.quantity || 0,
          unitPriceUsd: it.unitPriceUsd || 0,
          totalUsd: it.totalUsd || 0,
        });

        const key = it.productCode || it.productName;
        let p = prodMap.get(key);
        if (!p) {
          p = { productCode: it.productCode, productName: it.productName, quantity: 0, totalUsd: 0 };
          prodMap.set(key, p);
        }
        p.quantity += it.quantity || 0;
        p.totalUsd += it.totalUsd || 0;
      }
    }

    const products = Array.from(prodMap.values())
      .map((p) => ({ ...p, quantity: this.round2(p.quantity), totalUsd: this.round2(p.totalUsd) }))
      .sort((a, b) => b.totalUsd - a.totalUsd);

    const grandTotal = {
      notesCount: notesWithItems,
      itemsCount: rows.length,
      productsCount: products.length,
      totalUsd: this.round2(rows.reduce((acc, r) => acc + r.totalUsd, 0)),
    };

    return {
      filters: {
        from: query.from || null,
        to: query.to || null,
        status: query.status || null,
        motivo: query.motivo || null,
      },
      rows,
      products,
      grandTotal,
    };
  }

  async findOne(id: string) {
    const note = await this.prisma.creditDebitNote.findUnique({
      where: { id },
      include: {
        invoice: {
          select: {
            id: true, number: true, fiscalNumber: true, fiscalMachineSerial: true, createdAt: true,
            totalUsd: true, totalBs: true, exchangeRate: true, igtfUsd: true,
            customer: { select: { id: true, name: true, rif: true, documentType: true, address: true, phone: true } },
            cashRegister: { select: { id: true, code: true, name: true } },
            payments: { select: { amountUsd: true, amountBs: true, method: { select: { fiscalCode: true } } } },
          },
        },
        serie: { select: { id: true, name: true, prefix: true, isFiscal: true, comPort: true } },
        cashRegister: {
          select: { id: true, code: true, name: true },
        },
        purchaseOrder: {
          select: {
            id: true, number: true, totalUsd: true, totalBs: true, exchangeRate: true,
            supplier: { select: { id: true, name: true, rif: true } },
          },
        },
        items: true,
      },
    });
    if (!note) throw new NotFoundException('Nota no encontrada');
    const [withUser] = await this.withCreatedBy([note]);
    return withUser;
  }

  // Numeracion secuencial por tipo cuando la nota no hereda serie (padre sin serie asignada)
  private async nextSequentialNoteNumber(type: string): Promise<string> {
    const lastNote = await this.prisma.creditDebitNote.findFirst({
      where: { type: type as any },
      orderBy: { number: 'desc' },
      select: { number: true },
    });
    let seq = 1;
    if (lastNote) {
      const parts = lastNote.number.split('-');
      seq = parseInt(parts[parts.length - 1] || '0', 10) + 1;
    }
    return `${type}-${String(seq).padStart(4, '0')}`;
  }

  async create(dto: CreateNoteDto, userId: string) {
    // Validate parent document
    if (['NCV', 'NDV'].includes(dto.type) && !dto.invoiceId) {
      throw new BadRequestException('invoiceId es requerido para notas de venta');
    }
    if (['NCC', 'NDC'].includes(dto.type) && !dto.purchaseOrderId) {
      throw new BadRequestException('purchaseOrderId es requerido para notas de compra');
    }
    // Motivo obligatorio SOLO en la devolución de mercancía (NCV con origin MERCHANDISE).
    // La nota de crédito por MONTO (origin MANUAL) no devuelve mercancía → no exige motivo.
    if (dto.type === 'NCV' && dto.origin === 'MERCHANDISE' && !dto.motivo) {
      throw new BadRequestException('Debe seleccionar el motivo de la devolución');
    }

    // Validate invoice status for sales notes
    if (['NCV', 'NDV'].includes(dto.type) && dto.invoiceId) {
      const invoice = await this.prisma.invoice.findUnique({
        where: { id: dto.invoiceId },
        select: { status: true, paymentType: true },
      });
      if (!invoice) throw new NotFoundException('Factura no encontrada');

      // Fully returned invoices cannot have more notes
      if (invoice.status === 'RETURNED') {
        throw new BadRequestException('La factura ya fue devuelta completamente');
      }
      // Las notas de credito/debito manuales (por ajuste de monto) aplican a cualquier
      // factura, sea de contado o a credito. Antes se limitaban solo a las de credito.
      // NCV MERCHANDISE: allows PAID or PARTIAL_RETURN
      if (dto.type === 'NCV' && dto.origin === 'MERCHANDISE') {
        if (!['PAID', 'PARTIAL_RETURN'].includes(invoice.status)) {
          throw new BadRequestException('Solo se pueden devolver facturas procesadas');
        }
      }
    }

    // Fecha del documento (editable). Si no viene, hoy.
    // OJO: pasar el STRING crudo 'YYYY-MM-DD' a caracasDayStart, NO new Date(dto.date):
    // envolverlo en Date lo vuelve un instante (medianoche UTC = 8 PM del dia anterior en
    // Caracas), y los reportes diarios que filtran documentDate con caracasDayStart/End
    // (dashboard KPIs) lo contarian en el dia equivocado. caracasDayStart ancla a medianoche
    // de Caracas (04:00 UTC), dentro del rango correcto y sin cambiar la fecha fiscal.
    const docDate = dto.date ? caracasDayStart(dto.date) : new Date();
    // Tasa de cambio:
    //  - Devolución de VENTA por mercancía (NCV/NDV): la NC es COPIA de la factura, así que
    //    usa la tasa ORIGINAL de la factura (se asigna dentro de la rama) para que los Bs sean
    //    espejo exacto (libro de ventas y máquina fiscal). No depende de la tasa del día de la
    //    devolución → ya no falla si no hay tasa cargada para ese día.
    //  - Manuales y compras (NCC/NDC): tasa del día del documento. OJO: pasar el STRING crudo
    //    'YYYY-MM-DD' a caracasDateKey, no new Date(dto.date) (medianoche UTC = 8 PM del día
    //    anterior en Caracas → tomaría la tasa del día equivocado).
    const isSalesMerchandise = dto.origin === 'MERCHANDISE' && ['NCV', 'NDV'].includes(dto.type);
    let exchangeRate = 0;
    if (!isSalesMerchandise) {
      const rateDay = caracasDateKey(dto.date || new Date());
      const rateRecord = await this.prisma.exchangeRate.findFirst({ where: { date: rateDay } });
      if (!rateRecord) throw new BadRequestException('No hay tasa de cambio registrada para la fecha seleccionada');
      exchangeRate = rateRecord.rate;
    }

    let subtotalUsd = 0;
    let ivaUsd = 0;
    let igtfUsd = 0;
    let igtfBs = 0;
    let totalUsd = 0;
    let subtotalBs = 0;
    let ivaBs = 0;
    let totalBs = 0;
    let noteItems: any[] = [];
    let finalNotes = dto.notes || '';

    if (dto.origin === 'MERCHANDISE') {
      if (!dto.items || dto.items.length === 0) {
        throw new BadRequestException('Debe incluir al menos un item para devolución de mercancía');
      }

      if (['NCV', 'NDV'].includes(dto.type)) {
        // Sales note - fetch invoice items
        const invoice = await this.prisma.invoice.findUnique({
          where: { id: dto.invoiceId },
          include: { items: true },
        });
        if (!invoice) throw new NotFoundException('Factura no encontrada');

        // Espejo de la factura: la NC usa la tasa ORIGINAL de la factura para los Bs.
        exchangeRate = invoice.exchangeRate;

        // Fetch product codes for all items
        const productIds = invoice.items.map((i) => i.productId);
        const products = await this.prisma.product.findMany({
          where: { id: { in: productIds } },
          select: { id: true, code: true },
        });
        const productCodeMap = new Map(products.map((p) => [p.id, p.code]));

        // IGTF invoices require full return — all items at full quantities
        if (invoice.igtfUsd > 0) {
          const dtoItemMap = new Map(dto.items.map((i) => [i.invoiceItemId, i.quantity]));
          for (const invItem of invoice.items) {
            const dtoQty = dtoItemMap.get(invItem.id);
            if (dtoQty === undefined || dtoQty < invItem.quantity) {
              throw new BadRequestException(
                'Esta factura tiene IGTF. La devolución debe ser completa — se deben incluir todos los productos en sus cantidades originales',
              );
            }
          }
        }

        const alreadyReturnedByItemId = await this.computeReturnedByInvoiceItemId(
          dto.invoiceId!,
          invoice.items,
        );
        const returningByItemId = new Map<string, number>();

        for (const dtoItem of dto.items) {
          const invItem = invoice.items.find((i) => i.id === dtoItem.invoiceItemId);
          if (!invItem) throw new BadRequestException(`Item ${dtoItem.invoiceItemId} no encontrado en factura`);

          const returnedQty = alreadyReturnedByItemId.get(invItem.id) || 0;
          const alreadySelected = returningByItemId.get(invItem.id) || 0;
          const availableQty = this.round2(invItem.quantity - returnedQty - alreadySelected);

          if (availableQty <= 0) {
            throw new BadRequestException(`El producto '${invItem.productName}' ya fue devuelto completamente`);
          }
          if (dtoItem.quantity > availableQty + 0.0001) {
            throw new BadRequestException(`Solo puedes devolver ${availableQty} unidades de '${invItem.productName}'. Ya se devolvieron ${returnedQty}`);
          }

          returningByItemId.set(invItem.id, this.round2(alreadySelected + dtoItem.quantity));

          // La NC es COPIA de la línea de factura: mismo precio BASE (sin IVA, sin descuento) y
          // mismo descuento. Los montos netos se calculan IGUAL que la factura
          // (base × (1−desc) × cant, luego +IVA), redondeando al FINAL → sin la deriva de
          // decimales que había al reconstruir. Bs con la tasa ORIGINAL de la factura
          // (unitPriceBs de la factura) → la NC es espejo exacto en el libro y en la máquina.
          const ivaRate = this.getIvaRate(invItem.ivaType);
          const discountPct = invItem.discountPct || 0;
          const discountMul = 1 - discountPct / 100;
          const baseUnitPriceUsd = invItem.unitPriceWithoutIva || invItem.unitPrice / (1 + ivaRate);
          const baseUnitPriceBs = invItem.unitPriceBs || this.round2(baseUnitPriceUsd * exchangeRate);

          // IVA y total se derivan del subtotal SIN redondear (igual que la factura), y solo
          // se redondea al final → la NC calza al céntimo con la línea de la factura.
          const rawSubtotalUsd = baseUnitPriceUsd * discountMul * dtoItem.quantity;
          const lineSubtotal = this.round2(rawSubtotalUsd);
          const lineIva = this.round2(rawSubtotalUsd * ivaRate);
          const lineTotal = this.round2(rawSubtotalUsd * (1 + ivaRate));
          const rawSubtotalBs = baseUnitPriceBs * discountMul * dtoItem.quantity;
          const lineSubtotalBs = this.round2(rawSubtotalBs);
          const lineIvaBs = this.round2(rawSubtotalBs * ivaRate);
          const lineTotalBs = this.round2(rawSubtotalBs * (1 + ivaRate));

          subtotalUsd += lineSubtotal;
          ivaUsd += lineIva;
          totalUsd += lineTotal;
          subtotalBs += lineSubtotalBs;
          ivaBs += lineIvaBs;
          totalBs += lineTotalBs;

          noteItems.push({
            invoiceItemId: invItem.id,
            productId: invItem.productId,
            productName: invItem.productName,
            productCode: productCodeMap.get(invItem.productId) || '',
            quantity: dtoItem.quantity,
            // Precio BASE (pre-descuento), igual que InvoiceItem → el fiscal manda base + p-desc
            unitPriceUsd: this.round2(baseUnitPriceUsd),
            unitPriceBs: this.round2(baseUnitPriceBs),
            discountPct,
            ivaType: invItem.ivaType,
            ivaAmount: lineIva,
            ivaAmountBs: lineIvaBs,
            totalUsd: lineTotal,
            totalBs: lineTotalBs,
          });
        }

        // Validación de devolución parcial que rompe un combo (bloqueo suave con clave dinámica)
        if (dto.type === 'NCV') {
          const comboIds = [
            ...new Set(
              invoice.items
                .map((i) => i.comboId)
                .filter((id): id is string => Boolean(id)),
            ),
          ];
          if (comboIds.length > 0) {
            const combos = await this.prisma.combo.findMany({
              where: { id: { in: comboIds } },
              select: { id: true, triggerMinQty: true, rewardQty: true },
            });
            const comboMeta = new Map(
              combos.map((c) => [c.id, { triggerMinQty: c.triggerMinQty, rewardQty: c.rewardQty }]),
            );
            const check = validateComboPartialReturn({
              invoiceItems: invoice.items.map((invItem) => {
                const ivaRate = this.getIvaRate(invItem.ivaType);
                const unitPriceWithIva = this.round2(
                  (invItem.unitPriceWithoutIva || invItem.unitPrice) *
                    (1 - (invItem.discountPct || 0) / 100) *
                    (1 + ivaRate),
                );
                return {
                  id: invItem.id,
                  productName: invItem.productName,
                  quantity: invItem.quantity,
                  unitPriceWithIva,
                  comboId: invItem.comboId,
                  comboName: invItem.comboName,
                  comboRole: invItem.comboRole,
                  comboOriginalPriceUsd: invItem.comboOriginalPriceUsd,
                };
              }),
              alreadyReturnedByItemId,
              returningByItemId,
              comboMeta,
            });

            if (!check.ok) {
              if (!dto.comboReturnAuthorized) {
                const v = check.violations[0];
                throw new BadRequestException({
                  code: 'COMBO_PARTIAL_RETURN',
                  message: `Esta devolución rompe el combo "${v.comboName}": deja ${v.excessRewardQty} und. promocional(es) sin devolver (diferencia $${v.unjustifiedSavingsUsd.toFixed(2)}). Incluye los artículos del combo o autoriza con clave dinámica.`,
                  violations: check.violations,
                });
              }
              const tag = '[Autorizada devolución parcial de combo]';
              if (!finalNotes.includes(tag)) {
                finalNotes = finalNotes.trim() ? `${finalNotes.trim()} ${tag}` : tag;
              }
            }
          }
        }
      } else {
        // Purchase note - fetch PO items
        const po = await this.prisma.purchaseOrder.findUnique({
          where: { id: dto.purchaseOrderId },
          include: { items: { include: { product: true } } },
        });
        if (!po) throw new NotFoundException('Orden de compra no encontrada');

        for (const dtoItem of dto.items) {
          const poItem = po.items.find((i) => i.id === dtoItem.invoiceItemId);
          if (!poItem) throw new BadRequestException(`Item ${dtoItem.invoiceItemId} no encontrado en OC`);

          // Check already returned quantities from previous POSTED notes
          const alreadyReturned = await this.prisma.creditDebitNoteItem.aggregate({
            where: {
              note: {
                purchaseOrderId: dto.purchaseOrderId,
                type: 'NCC',
                status: 'POSTED',
                origin: 'MERCHANDISE',
              },
              productId: poItem.productId,
            },
            _sum: { quantity: true },
          });
          const returnedQty = alreadyReturned._sum.quantity || 0;
          const availableQty = poItem.quantity - returnedQty;

          if (availableQty <= 0) {
            throw new BadRequestException(`El producto '${poItem.product.name}' ya fue devuelto completamente`);
          }
          if (dtoItem.quantity > availableQty) {
            throw new BadRequestException(`Solo puedes devolver ${availableQty} unidades de '${poItem.product.name}'. Ya se devolvieron ${returnedQty}`);
          }

          // La nota es un ESPEJO de la factura de compra: se muestra el precio unitario
          // BRUTO y el descuento de la linea tal cual la factura, pero el subtotal se
          // calcula con el costo NETO (lo que realmente se pago). Asi la devolucion queda
          // identica a la compra, solo que en reverso. Fallback al bruto si no hay neto.
          const grossUnitUsd = poItem.costUsd;
          const netUnitUsd = poItem.netCostUsd > 0 ? poItem.netCostUsd : poItem.costUsd;
          const discountPct = poItem.discountPct || 0;
          // El IVA de la devolucion solo aplica si la compra original llevo IVA. Si la
          // compra se registro sin IVA (totalIvaUsd = 0, p.ej. proveedor no fiscal), la
          // devolucion tampoco lleva IVA: no se puede acreditar un IVA que nunca se pago.
          const purchaseHadIva = (po.totalIvaUsd || 0) > 0;
          const effectiveIvaType = purchaseHadIva ? poItem.product.ivaType : 'EXEMPT';
          const ivaRate = this.getIvaRate(effectiveIvaType);
          const lineSubtotal = this.round2(netUnitUsd * dtoItem.quantity);
          const lineIva = this.round2(lineSubtotal * ivaRate);
          const lineTotal = this.round2(lineSubtotal + lineIva);

          const unitPriceBs = this.round2(grossUnitUsd * exchangeRate);
          const lineIvaBs = this.round2(lineIva * exchangeRate);
          const lineTotalBs = this.round2(lineTotal * exchangeRate);

          subtotalUsd += lineSubtotal;
          ivaUsd += lineIva;
          totalUsd += lineTotal;
          subtotalBs += this.round2(lineSubtotal * exchangeRate);
          ivaBs += lineIvaBs;
          totalBs += lineTotalBs;

          noteItems.push({
            productId: poItem.productId,
            productName: poItem.product.name,
            productCode: poItem.product.code,
            quantity: dtoItem.quantity,
            unitPriceUsd: this.round2(grossUnitUsd),
            unitPriceBs,
            ivaType: effectiveIvaType,
            ivaAmount: lineIva,
            ivaAmountBs: lineIvaBs,
            totalUsd: lineTotal,
            totalBs: lineTotalBs,
            discountPct,
          });
        }
      }
    } else {
      // MANUAL origin
      let parentDoc: any = null;
      if (dto.invoiceId) {
        parentDoc = await this.prisma.invoice.findUnique({ where: { id: dto.invoiceId } });
        if (!parentDoc) throw new NotFoundException('Factura no encontrada');
      } else if (dto.purchaseOrderId) {
        parentDoc = await this.prisma.purchaseOrder.findUnique({ where: { id: dto.purchaseOrderId } });
        if (!parentDoc) throw new NotFoundException('Orden de compra no encontrada');
      }

      if (dto.manualAmountUsd) {
        totalUsd = this.round2(dto.manualAmountUsd);
      } else if (dto.manualPct && parentDoc) {
        totalUsd = this.round2(parentDoc.totalUsd * (dto.manualPct / 100));
      } else {
        throw new BadRequestException('Debe indicar monto manual o porcentaje');
      }

      // Calculate IVA proportionally from parent document
      if (parentDoc) {
        const ivaProportion = parentDoc.ivaUsd
          ? parentDoc.ivaUsd / (parentDoc.subtotalUsd + parentDoc.ivaUsd)
          : 0;
        ivaUsd = this.round2(totalUsd * ivaProportion);
        subtotalUsd = this.round2(totalUsd - ivaUsd);
      } else {
        subtotalUsd = totalUsd;
        ivaUsd = 0;
      }

      subtotalBs = this.round2(subtotalUsd * exchangeRate);
      ivaBs = this.round2(ivaUsd * exchangeRate);
      totalBs = this.round2(totalUsd * exchangeRate);
    }

    // IGTF: copy from invoice when it's a full merchandise return with IGTF
    if (dto.origin === 'MERCHANDISE' && ['NCV', 'NDV'].includes(dto.type) && dto.invoiceId) {
      const invForIgtf = await this.prisma.invoice.findUnique({
        where: { id: dto.invoiceId },
        select: { igtfUsd: true, igtfBs: true },
      });
      if (invForIgtf && invForIgtf.igtfUsd > 0) {
        igtfUsd = this.round2(invForIgtf.igtfUsd);
        igtfBs = this.round2(invForIgtf.igtfBs);
        totalUsd = this.round2(totalUsd + igtfUsd);
        totalBs = this.round2(totalBs + igtfBs);
      }
    }

    // Hereda la serie del documento padre: factura (NCV/NDV) u orden de compra (NCC/NDC).
    // La serie fiscal es la que determina si la nota entra al libro (ventas o compras).
    let serieId: string | null = null;
    if (dto.invoiceId) {
      const parentInvoice = await this.prisma.invoice.findUnique({
        where: { id: dto.invoiceId },
        select: { serieId: true },
      });
      serieId = parentInvoice?.serieId || null;
    } else if (dto.purchaseOrderId) {
      const parentPo = await this.prisma.purchaseOrder.findUnique({
        where: { id: dto.purchaseOrderId },
        select: { serieId: true },
      });
      serieId = parentPo?.serieId || null;
    }

    // Token y contador segun tipo: NC = credito (NCV/NCC), ND = debito (NDV/NDC).
    // Cada tipo lleva su propio correlativo dentro de la serie (independiente de las facturas).
    const isCreditNote = dto.type === 'NCV' || dto.type === 'NCC';
    const typeToken = isCreditNote ? 'NC' : 'ND';
    const yearToken = docDate.getFullYear().toString().slice(-2);

    let number: string;
    if (serieId) {
      const serie = await this.prisma.serie.findUnique({ where: { id: serieId } });
      if (serie) {
        number = await this.prisma.$transaction(async (tx) => {
          const series = await tx.$queryRaw<any[]>`
            SELECT "id", "prefix", "lastCreditNoteNumber", "lastDebitNoteNumber" FROM "Serie"
            WHERE id = ${serieId} FOR UPDATE
          `;
          const s = series[0];
          const nextNumber = (isCreditNote ? s.lastCreditNoteNumber : s.lastDebitNoteNumber) + 1;
          await tx.serie.update({
            where: { id: serieId! },
            data: isCreditNote
              ? { lastCreditNoteNumber: nextNumber }
              : { lastDebitNoteNumber: nextNumber },
          });
          const correlativo = nextNumber.toString().padStart(8, '0');
          // Formato: {prefijoSerie}-{NC|ND}-{año}-{correlativo8}  ej. VF-NC-26-00000001
          return `${s.prefix}-${typeToken}-${yearToken}-${correlativo}`;
        });
      } else {
        number = await this.nextSequentialNoteNumber(dto.type);
      }
    } else {
      // Sin serie (documento padre sin serie asignada) — numeracion secuencial por tipo
      number = await this.nextSequentialNoteNumber(dto.type);
    }

    const note = await this.prisma.creditDebitNote.create({
      data: {
        number,
        type: dto.type as any,
        origin: dto.origin as any,
        status: 'DRAFT',
        invoiceId: dto.invoiceId || null,
        serieId,
        purchaseOrderId: dto.purchaseOrderId || null,
        cashRegisterId: dto.cashRegisterId || null,
        subtotalUsd: this.round2(subtotalUsd),
        ivaUsd: this.round2(ivaUsd),
        igtfUsd: this.round2(igtfUsd),
        igtfBs: this.round2(igtfBs),
        totalUsd: this.round2(totalUsd),
        subtotalBs: this.round2(subtotalBs),
        ivaBs: this.round2(ivaBs),
        totalBs: this.round2(totalBs),
        exchangeRate,
        manualAmountUsd: dto.manualAmountUsd || null,
        manualPct: dto.manualPct || null,
        documentDate: docDate,
        supplierDocNumber: dto.supplierDocNumber || null,
        motivo: dto.type === 'NCV' ? dto.motivo || null : null,
        notes: finalNotes || null,
        createdById: userId,
        items: noteItems.length > 0 ? { create: noteItems } : undefined,
      },
      include: { items: true, serie: { select: { id: true, name: true, prefix: true, isFiscal: true } } },
    });

    return note;
  }

  async post(id: string, userId: string) {
    const note = await this.prisma.creditDebitNote.findUnique({
      where: { id },
      include: {
        items: true,
        serie: { select: { isFiscal: true } },
        invoice: { select: { number: true } },
        purchaseOrder: { select: { number: true } },
      },
    });
    if (!note) throw new NotFoundException('Nota no encontrada');
    if (note.status !== 'DRAFT') throw new BadRequestException('Solo se pueden confirmar notas en borrador');

    // Get default warehouse for inventory movements
    const config = await this.prisma.companyConfig.findFirst();
    const defaultWarehouse = await this.prisma.warehouse.findFirst({
      where: { isDefault: true },
    });
    const warehouseId = config?.defaultWarehouseId || defaultWarehouse?.id;

    await this.prisma.$transaction(async (tx) => {
      // NCV with MERCHANDISE: return items to inventory
      if (note.type === 'NCV' && note.origin === 'MERCHANDISE' && warehouseId) {
        for (const item of note.items) {
          if (!item.productId) continue;
          await tx.stockMovement.create({
            data: {
              productId: item.productId,
              warehouseId,
              type: 'RETURN_IN',
              quantity: item.quantity,
              costUsd: item.unitPriceUsd,
              reason: `NC Venta ${note.number}`,
              reference: note.number,
              sourceType: 'CREDIT_DEBIT_NOTE',
              sourceId: note.id,
              serieId: note.serieId || null,
              createdById: userId,
            },
          });
          await tx.stock.upsert({
            where: { productId_warehouseId: { productId: item.productId, warehouseId } },
            update: { quantity: { increment: item.quantity } },
            create: { productId: item.productId, warehouseId, quantity: item.quantity },
          });
        }

        // Update invoice status: RETURNED or PARTIAL_RETURN
        if (note.invoiceId) {
          const invoice = await tx.invoice.findUnique({
            where: { id: note.invoiceId },
            include: { items: true, customer: { select: { isGroupCompany: true } } },
          });
          if (invoice) {
            const allPostedNotes = await tx.creditDebitNote.findMany({
              where: { invoiceId: note.invoiceId, type: 'NCV', origin: 'MERCHANDISE', status: 'POSTED' },
              include: { items: true },
            });
            const returnedByItemId = this.attributeReturnedByInvoiceItemId(invoice.items, [
              ...allPostedNotes.flatMap((n) => n.items),
              ...note.items,
            ]);
            const allReturned = invoice.items.every(
              (invItem) => (returnedByItemId.get(invItem.id) || 0) >= invItem.quantity - 0.0001,
            );
            await tx.invoice.update({
              where: { id: note.invoiceId },
              data: { status: allReturned ? 'RETURNED' : 'PARTIAL_RETURN' },
            });

            // Update returnedQty on each InvoiceItem for inventory analysis
            for (const invItem of invoice.items) {
              const returned = returnedByItemId.get(invItem.id) || 0;
              if (returned > 0) {
                await tx.invoiceItem.update({
                  where: { id: invItem.id },
                  data: { returnedQty: returned },
                });
              }
            }

            // Autoconsumo empresa del grupo: si la factura generó un gasto de autoconsumo
            // (al costo), al devolver mercancía hay que recalcularlo sobre la cantidad que
            // el grupo REALMENTE se quedó (cantidad facturada − devuelta). Idempotente ante
            // devoluciones parciales sucesivas. Si ya no queda nada, se elimina el gasto.
            if (invoice.customer?.isGroupCompany) {
              const autoExpense = await tx.expense.findFirst({
                where: { invoiceId: note.invoiceId },
              });
              if (autoExpense) {
                let keptCostUsd = 0;
                let keptCostBs = 0;
                for (const invItem of invoice.items) {
                  const returned = returnedByItemId.get(invItem.id) || 0;
                  const kept = Math.max(0, invItem.quantity - returned);
                  keptCostUsd += invItem.costUsd * kept;
                  keptCostBs += invItem.costBs * kept;
                }
                keptCostUsd = this.round2(keptCostUsd);
                keptCostBs = this.round2(keptCostBs);
                if (keptCostUsd <= 0.01) {
                  await tx.expense.delete({ where: { id: autoExpense.id } });
                } else {
                  await tx.expense.update({
                    where: { id: autoExpense.id },
                    data: { amountUsd: keptCostUsd, amountBs: keptCostBs },
                  });
                }
              }
            }
          }
        }
      }

      // NCC with MERCHANDISE: remove items from inventory
      if (note.type === 'NCC' && note.origin === 'MERCHANDISE' && warehouseId) {
        for (const item of note.items) {
          if (!item.productId) continue;
          await tx.stockMovement.create({
            data: {
              productId: item.productId,
              warehouseId,
              type: 'RETURN_OUT',
              // Salida de mercancia hacia el proveedor: cantidad NEGATIVA (convenio
              // del sistema: entrada = +, salida = -). El Stock se descuenta abajo.
              quantity: -item.quantity,
              costUsd: item.unitPriceUsd,
              reason: `NC Compra ${note.number}`,
              reference: note.number,
              sourceType: 'CREDIT_DEBIT_NOTE',
              sourceId: note.id,
              serieId: note.serieId || null,
              createdById: userId,
            },
          });
          await tx.stock.update({
            where: { productId_warehouseId: { productId: item.productId, warehouseId } },
            data: { quantity: { decrement: item.quantity } },
          });
        }
      }

      // Libro de ventas: NCV (resta) / NDV (suma) fiscales
      if ((note.type === 'NCV' || note.type === 'NDV') && note.serie?.isFiscal) {
        const sign = note.type === 'NCV' ? -1 : 1;
        const r2 = (n: number) => Math.round(n * 100) / 100;
        const inv = note.invoiceId
          ? await tx.invoice.findUnique({ where: { id: note.invoiceId }, select: { customer: { select: { name: true, rif: true, documentType: true } } } })
          : null;
        await tx.salesBookEntry.create({
          data: {
            entryDate: note.documentDate || note.createdAt,
            invoiceNumber: note.number,
            controlNumber: note.fiscalNumber || null,
            customerName: inv?.customer?.name || 'Cliente General',
            customerRif: inv?.customer?.rif
              ? `${inv.customer.documentType || ''}${inv.customer.documentType ? '-' : ''}${inv.customer.rif}`
              : null,
            exemptAmountBs: 0,
            taxableBaseBs: r2(sign * (note.subtotalBs || 0)),
            ivaAmountBs: r2(sign * (note.ivaBs || 0)),
            igtfAmountBs: r2(sign * (note.igtfBs || 0)),
            totalBs: r2(sign * (note.totalBs || 0)),
            isManual: false,
            documentType: note.type,
            affectedDocNumber: note.invoice?.number || null,
            createdById: userId,
          },
        });
      }

      // Libro de compras: NCC (resta) / NDC (suma) fiscales
      if ((note.type === 'NCC' || note.type === 'NDC') && note.serie?.isFiscal) {
        const sign = note.type === 'NCC' ? -1 : 1;
        const r2 = (n: number) => Math.round(n * 100) / 100;
        const po = note.purchaseOrderId
          ? await tx.purchaseOrder.findUnique({ where: { id: note.purchaseOrderId }, select: { supplierInvoiceNumber: true, supplier: { select: { name: true, rif: true } } } })
          : null;
        await tx.purchaseBookEntry.create({
          data: {
            entryDate: note.documentDate || note.createdAt,
            supplierControlNumber: note.fiscalNumber || null,
            // N° de la nota del proveedor (cae al N° del sistema si no se capturo)
            supplierInvoiceNumber: note.supplierDocNumber || note.number,
            supplierName: po?.supplier?.name || 'Proveedor',
            supplierRif: po?.supplier?.rif || 'S/R',
            exemptAmountBs: 0,
            taxableBaseBs: r2(sign * (note.subtotalBs || 0)),
            ivaAmountBs: r2(sign * (note.ivaBs || 0)),
            totalBs: r2(sign * (note.totalBs || 0)),
            isManual: false,
            isRetentionLine: false,
            documentType: note.type,
            creditDebitNoteId: note.id,
            // En el libro de compras, "Factura Afectada" = N° de factura del proveedor (no el FC-XXXXX interno)
            affectedDocNumber: po?.supplierInvoiceNumber || note.purchaseOrder?.number || null,
            createdById: userId,
          },
        });
      }

      // Update note status to POSTED (no CxC/CxP effects — applied via receipts)
      await tx.creditDebitNote.update({
        where: { id },
        data: { status: 'POSTED' },
      });

      // Estado de devolucion de la compra (ya con esta nota en POSTED)
      if (note.type === 'NCC' && note.origin === 'MERCHANDISE' && note.purchaseOrderId) {
        await this.recalcPurchaseReturnStatus(tx, note.purchaseOrderId);
      }
    });

    return this.findOne(id);
  }

  // Encola comandas de despacho de una devolución de venta (NCV mercancía) por área.
  // NO imprime ni toca lo fiscal: solo crea PrintJobs que las PCs de despacho levantan
  // por su zona. Idempotente: si ya se procesaron, rechaza. Marca la nota para bloquear
  // su eliminación.
  async processComandas(id: string, userId: string) {
    const note = await this.prisma.creditDebitNote.findUnique({
      where: { id },
      include: { items: true },
    });
    if (!note) throw new NotFoundException('Nota no encontrada');
    if (note.type !== 'NCV' || note.origin !== 'MERCHANDISE') {
      throw new BadRequestException(
        'Solo las devoluciones de venta de mercancía generan comandas',
      );
    }
    if (note.status !== 'POSTED') {
      throw new BadRequestException('Confirma la nota antes de procesar las comandas');
    }
    if (note.comandasProcessedAt) {
      throw new BadRequestException('Las comandas de esta nota ya fueron procesadas');
    }

    const zones = await this.prisma.$transaction(async (tx) => {
      const groups = await buildPrintAreaGroups(
        tx,
        note.items
          .filter((i) => i.productId)
          .map((i) => ({
            productId: i.productId as string,
            productName: i.productName,
            quantity: i.quantity,
          })),
      );
      for (const group of groups) {
        await tx.printJob.create({
          data: {
            creditDebitNoteId: id,
            printAreaId: group.printAreaId,
            items: group.items,
          },
        });
      }
      // Solo se marca procesada (y se bloquea el borrado) si de verdad salió algo.
      if (groups.length > 0) {
        await tx.creditDebitNote.update({
          where: { id },
          data: { comandasProcessedAt: new Date(), comandasProcessedById: userId },
        });
      }
      return groups.length;
    });

    return { zones };
  }

  async getInvoiceReturnSummary(invoiceId: string) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: { items: true },
    });
    if (!invoice) throw new NotFoundException('Factura no encontrada');

    const returnedMap = await this.computeReturnedByInvoiceItemId(invoiceId, invoice.items);

    return invoice.items.map((item) => {
      const returnedQty = returnedMap.get(item.id) || 0;
      return {
        itemId: item.id,
        productId: item.productId,
        productName: item.productName,
        originalQty: item.quantity,
        returnedQty,
        availableQty: Math.max(0, this.round2(item.quantity - returnedQty)),
      };
    });
  }

  async getPurchaseReturnSummary(purchaseOrderId: string) {
    const po = await this.prisma.purchaseOrder.findUnique({
      where: { id: purchaseOrderId },
      include: { items: { include: { product: true } } },
    });
    if (!po) throw new NotFoundException('Orden de compra no encontrada');

    const returnedItems = await this.prisma.creditDebitNoteItem.groupBy({
      by: ['productId'],
      where: {
        note: {
          purchaseOrderId,
          type: 'NCC',
          status: 'POSTED',
          origin: 'MERCHANDISE',
        },
      },
      _sum: { quantity: true },
    });
    const returnedMap = new Map(
      returnedItems.map((r) => [r.productId, r._sum.quantity || 0]),
    );

    return po.items.map((item) => {
      const returnedQty = returnedMap.get(item.productId) || 0;
      return {
        itemId: item.id,
        productId: item.productId,
        productName: item.product.name,
        originalQty: item.quantity,
        returnedQty,
        availableQty: Math.max(0, item.quantity - returnedQty),
      };
    });
  }

  async cancel(id: string) {
    const note = await this.prisma.creditDebitNote.findUnique({ where: { id } });
    if (!note) throw new NotFoundException('Nota no encontrada');
    if (note.status !== 'DRAFT') throw new BadRequestException('Solo se pueden cancelar notas en borrador');

    await this.prisma.creditDebitNote.update({
      where: { id },
      data: { status: 'CANCELLED' },
    });

    return { message: 'Nota cancelada' };
  }

  // Eliminar una nota (borrador o confirmada) con resguardos:
  // - NO si ya se imprimio por la maquina fiscal
  // - NO si ya fue cruzada/aplicada en un recibo (appliedAt, pagos o ReceiptItem)
  // Revierte stock (mercancia), estado/devoluciones de la factura y lineas del libro.
  async remove(id: string) {
    const note = await this.prisma.creditDebitNote.findUnique({
      where: { id },
      include: { items: true, serie: { select: { isFiscal: true } } },
    });
    if (!note) throw new NotFoundException('Nota no encontrada');
    if (note.fiscalPrinted) {
      throw new BadRequestException('No se puede eliminar: la nota ya fue impresa por la maquina fiscal');
    }
    if (note.comandasProcessedAt) {
      throw new BadRequestException('No se puede eliminar: ya se procesaron las comandas de despacho');
    }
    if (note.appliedAt || (note.paidAmountUsd || 0) > 0) {
      throw new BadRequestException('No se puede eliminar: la nota ya fue cruzada/aplicada en un recibo');
    }
    const inReceipt = await this.prisma.receiptItem.count({ where: { creditDebitNoteId: id } });
    if (inReceipt > 0) {
      throw new BadRequestException('No se puede eliminar: la nota esta cruzada en un recibo');
    }

    const config = await this.prisma.companyConfig.findFirst();
    const defaultWarehouse = await this.prisma.warehouse.findFirst({ where: { isDefault: true } });
    const warehouseId = config?.defaultWarehouseId || defaultWarehouse?.id;

    await this.prisma.$transaction(async (tx) => {
      if (note.status === 'POSTED') {
        // Revertir movimientos de stock de mercancia. La cantidad ya viene con signo
        // (RETURN_IN = +, RETURN_OUT = -), asi que revertir es simplemente negarla.
        if (note.origin === 'MERCHANDISE' && warehouseId) {
          const movements = await tx.stockMovement.findMany({
            where: { reference: note.number, type: { in: ['RETURN_IN', 'RETURN_OUT'] } },
          });
          for (const m of movements) {
            const delta = -m.quantity;
            await tx.stock.update({
              where: { productId_warehouseId: { productId: m.productId, warehouseId: m.warehouseId } },
              data: { quantity: { increment: delta } },
            });
          }
          await tx.stockMovement.deleteMany({
            where: { reference: note.number, type: { in: ['RETURN_IN', 'RETURN_OUT'] } },
          });

          // Recalcular devoluciones y estado de la factura (NCV de mercancia)
          if (note.type === 'NCV' && note.invoiceId) {
            const remaining = await tx.creditDebitNote.findMany({
              where: { invoiceId: note.invoiceId, type: 'NCV', origin: 'MERCHANDISE', status: 'POSTED', id: { not: id } },
              include: { items: true },
            });
            const invoice = await tx.invoice.findUnique({ where: { id: note.invoiceId }, include: { items: true } });
            if (invoice) {
              const returnedByItemId = this.attributeReturnedByInvoiceItemId(
                invoice.items,
                remaining.flatMap((n) => n.items),
              );
              const anyRet = invoice.items.some((i) => (returnedByItemId.get(i.id) || 0) > 0);
              const allRet = invoice.items.every((i) => (returnedByItemId.get(i.id) || 0) >= i.quantity - 0.0001);
              await tx.invoice.update({
                where: { id: note.invoiceId },
                data: { status: allRet ? 'RETURNED' : anyRet ? 'PARTIAL_RETURN' : 'PAID' },
              });
              for (const invItem of invoice.items) {
                await tx.invoiceItem.update({
                  where: { id: invItem.id },
                  data: { returnedQty: returnedByItemId.get(invItem.id) || 0 },
                });
              }
            }
          }
        }
        // Borrar la(s) linea(s) del libro generadas por la nota
        if (note.type === 'NCV' || note.type === 'NDV') {
          await tx.salesBookEntry.deleteMany({ where: { invoiceNumber: note.number, documentType: note.type, isManual: false } });
        } else {
          await tx.purchaseBookEntry.deleteMany({ where: { creditDebitNoteId: id } });
        }
      }
      await tx.creditDebitNoteItem.deleteMany({ where: { noteId: id } });
      await tx.creditDebitNote.delete({ where: { id } });

      // Estado de devolucion de la compra (ya sin esta nota)
      if (note.status === 'POSTED' && note.type === 'NCC' && note.origin === 'MERCHANDISE' && note.purchaseOrderId) {
        await this.recalcPurchaseReturnStatus(tx, note.purchaseOrderId);
      }
    });

    return { message: 'Nota eliminada' };
  }

  // Permite colocar/corregir el N° de la nota del proveedor despues de creada (NCC/NDC).
  // Si la nota ya esta confirmada, actualiza tambien su linea en el libro de compras.
  async updateSupplierDocNumber(id: string, supplierDocNumber: string) {
    const note = await this.prisma.creditDebitNote.findUnique({ where: { id } });
    if (!note) throw new NotFoundException('Nota no encontrada');
    if (note.type !== 'NCC' && note.type !== 'NDC') {
      throw new BadRequestException('El N° del proveedor solo aplica a notas de compra (NCC/NDC)');
    }
    const value = (supplierDocNumber || '').trim() || null;

    await this.prisma.creditDebitNote.update({
      where: { id },
      data: { supplierDocNumber: value },
    });

    // Si ya esta en el libro, actualizar la columna Nota Deb/Cred de esa linea
    if (note.status === 'POSTED') {
      await this.prisma.purchaseBookEntry.updateMany({
        where: { creditDebitNoteId: id },
        data: { supplierInvoiceNumber: value || note.number },
      });
    }

    return { message: 'N° del proveedor actualizado', supplierDocNumber: value };
  }

  async markFiscalPrinted(
    id: string,
    body?: { fiscalNumber?: string; machineSerial?: string },
  ) {
    const note = await this.prisma.creditDebitNote.findUnique({ where: { id } });
    if (!note) throw new NotFoundException('Nota no encontrada');
    if (note.fiscalPrinted) throw new BadRequestException('Esta nota ya fue impresa fiscalmente');

    await this.prisma.creditDebitNote.update({
      where: { id },
      data: {
        fiscalPrinted: true,
        ...(body?.fiscalNumber && { fiscalNumber: body.fiscalNumber }),
        ...(body?.machineSerial && { machineSerial: body.machineSerial }),
      },
    });

    return { message: 'Nota marcada como impresa fiscalmente' };
  }
}
