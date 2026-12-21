import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import * as PDFDocument from 'pdfkit';
import * as XLSX from 'xlsx';
import { caracasDayStart, caracasDayEnd } from '../../common/timezone';

const IVA_LABELS: Record<string, string> = {
  EXEMPT: 'Exento',
  REDUCED: 'Reducido 8%',
  GENERAL: 'General 16%',
  SPECIAL: 'Especial 31%',
};

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pendiente',
  PAID: 'Pagada',
  PARTIAL_RETURN: 'Dev. Parcial',
  RETURNED: 'Devuelta',
  CANCELLED: 'Cancelada',
};

const PAYMENT_TYPE_LABELS: Record<string, string> = {
  CASH: 'Contado',
  CREDIT: 'Crédito',
};

const round2 = (n: number) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export interface InvoiceReportFilters {
  status?: string;
  paymentType?: string;
  sellerId?: string;
  search?: string;
  from?: string;
  to?: string;
  groupOnly?: string;
}

// Payment method labels now come from the PaymentMethod table via relation

@Injectable()
export class InvoicePdfService {
  constructor(private readonly prisma: PrismaService) {}

  // Formatea kg sin decimales innecesarios: 37 -> "37", 37.5 -> "37,5", 3.75 -> "3,75".
  private fmtWeight(kg: number): string {
    return kg.toLocaleString('es-VE', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }

  private buildReportWhere(filters: InvoiceReportFilters): any {
    const where: any = { type: 'SALE' };
    // Si no se filtra por estado, incluir solo ventas concretadas (no PENDING/CANCELLED).
    if (filters.status) where.status = filters.status;
    else where.status = { in: ['PAID', 'PARTIAL_RETURN', 'RETURNED'] };
    if (filters.paymentType) where.paymentType = filters.paymentType;
    if (filters.sellerId) where.sellerId = filters.sellerId;
    if (filters.groupOnly === 'true') where.customer = { isGroupCompany: true };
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
      if (filters.from) where.createdAt.gte = caracasDayStart(filters.from);
      if (filters.to) where.createdAt.lte = caracasDayEnd(filters.to);
    }
    return where;
  }

  // Reporte en Excel de ventas SIN detalle de artículos (1 fila por factura).
  // Respeta los mismos filtros activos del listado /sales/invoices.
  // Usa una sola consulta SQL con LEFT JOINs para evitar el límite de 32.767 bind variables
  // de PostgreSQL que alcanza Prisma cuando hay decenas de miles de facturas sin filtro de fecha.
  async generateSalesSummaryXlsx(filters: InvoiceReportFilters): Promise<Buffer> {
    const validStatuses = new Set(['PENDING', 'PAID', 'PARTIAL_RETURN', 'RETURNED', 'CANCELLED']);
    const validPaymentTypes = new Set(['CASH', 'CREDIT']);
    const statusFilter = filters.status && validStatuses.has(filters.status) ? filters.status : null;
    const paymentTypeFilter =
      filters.paymentType && validPaymentTypes.has(filters.paymentType) ? filters.paymentType : null;
    const search = filters.search?.trim();
    const like = search ? `%${search}%` : null;
    const fromDate = filters.from ? caracasDayStart(filters.from) : null;
    const toDate = filters.to ? caracasDayEnd(filters.to) : null;

    type SummaryRow = {
      createdAt: Date;
      number: string | null;
      fiscalNumber: string | null;
      serieName: string | null;
      cashRegisterName: string | null;
      customerName: string | null;
      customerRif: string | null;
      sellerName: string | null;
      paymentType: string;
      status: string;
      itemsCount: number;
      subtotalUsd: number;
      ivaUsd: number;
      igtfUsd: number;
      totalUsd: number;
      returnedUsd: number;
      exchangeRate: number;
      totalBs: number;
      returnedBs: number;
    };

    const invoices = await this.prisma.$queryRaw<SummaryRow[]>(Prisma.sql`
      SELECT
        i."createdAt",
        i.number,
        i."fiscalNumber",
        se.name AS "serieName",
        cr.name AS "cashRegisterName",
        c.name AS "customerName",
        c.rif AS "customerRif",
        s.name AS "sellerName",
        i."paymentType"::text AS "paymentType",
        i.status::text AS status,
        COALESCE(ic."itemsCount", 0)::int AS "itemsCount",
        COALESCE(i."subtotalUsd", 0)::double precision AS "subtotalUsd",
        COALESCE(i."ivaUsd", 0)::double precision AS "ivaUsd",
        COALESCE(i."igtfUsd", 0)::double precision AS "igtfUsd",
        COALESCE(i."totalUsd", 0)::double precision AS "totalUsd",
        COALESCE(ncv."returnedUsd", 0)::double precision AS "returnedUsd",
        COALESCE(i."exchangeRate", 0)::double precision AS "exchangeRate",
        COALESCE(i."totalBs", 0)::double precision AS "totalBs",
        COALESCE(ncv."returnedBs", 0)::double precision AS "returnedBs"
      FROM "Invoice" i
      LEFT JOIN "Customer" c ON c.id = i."customerId"
      LEFT JOIN "Seller" s ON s.id = i."sellerId"
      LEFT JOIN "CashRegister" cr ON cr.id = i."cashRegisterId"
      LEFT JOIN "Serie" se ON se.id = i."serieId"
      LEFT JOIN (
        SELECT "invoiceId", COUNT(*)::int AS "itemsCount"
        FROM "InvoiceItem"
        GROUP BY "invoiceId"
      ) ic ON ic."invoiceId" = i.id
      LEFT JOIN (
        SELECT
          "invoiceId",
          COALESCE(SUM("totalUsd"), 0)::double precision AS "returnedUsd",
          COALESCE(SUM("totalBs"), 0)::double precision AS "returnedBs"
        FROM "CreditDebitNote"
        WHERE type = 'NCV' AND status = 'POSTED' AND "invoiceId" IS NOT NULL
        GROUP BY "invoiceId"
      ) ncv ON ncv."invoiceId" = i.id
      WHERE i.type = 'SALE'
        ${statusFilter
          ? Prisma.sql`AND i.status = ${statusFilter}::"InvoiceStatus"`
          : Prisma.sql`AND i.status IN ('PAID', 'PARTIAL_RETURN', 'RETURNED')`}
        ${paymentTypeFilter
          ? Prisma.sql`AND i."paymentType" = ${paymentTypeFilter}::"InvoicePaymentType"`
          : Prisma.empty}
        ${filters.sellerId ? Prisma.sql`AND i."sellerId" = ${filters.sellerId}` : Prisma.empty}
        ${filters.groupOnly === 'true' ? Prisma.sql`AND c."isGroupCompany" = true` : Prisma.empty}
        ${like
          ? Prisma.sql`AND (i.number ILIKE ${like} OR i."fiscalNumber" ILIKE ${like} OR c.name ILIKE ${like} OR c.rif ILIKE ${like})`
          : Prisma.empty}
        ${fromDate ? Prisma.sql`AND i."createdAt" >= ${fromDate}` : Prisma.empty}
        ${toDate ? Prisma.sql`AND i."createdAt" <= ${toDate}` : Prisma.empty}
      ORDER BY i."createdAt" ASC
    `);

    const fmtDateVe = (d: Date) =>
      new Intl.DateTimeFormat('es-VE', {
        timeZone: 'America/Caracas',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).format(d);

    const fmtTimeVe = (d: Date) =>
      new Intl.DateTimeFormat('es-VE', {
        timeZone: 'America/Caracas',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(d);

    let sumItems = 0;
    let sumSubtotalUsd = 0;
    let sumIvaUsd = 0;
    let sumIgtfUsd = 0;
    let sumTotalUsd = 0;
    let sumReturnedUsd = 0;
    let sumNetUsd = 0;
    let sumTotalBs = 0;
    let sumNetBs = 0;

    const rows: Record<string, string | number>[] = invoices.map((inv) => {
      const createdAt = new Date(inv.createdAt);
      const returnedUsd = round2(inv.returnedUsd || 0);
      const returnedBs = round2(inv.returnedBs || 0);
      const subtotalUsd = round2(inv.subtotalUsd || 0);
      const ivaUsd = round2(inv.ivaUsd || 0);
      const igtfUsd = round2(inv.igtfUsd || 0);
      const totalUsd = round2(inv.totalUsd || 0);
      const netUsd = round2(totalUsd - returnedUsd);
      const totalBs = round2(inv.totalBs || 0);
      const netBs = round2(totalBs - returnedBs);
      const itemsCount = Number(inv.itemsCount) || 0;

      sumItems += itemsCount;
      sumSubtotalUsd += subtotalUsd;
      sumIvaUsd += ivaUsd;
      sumIgtfUsd += igtfUsd;
      sumTotalUsd += totalUsd;
      sumReturnedUsd += returnedUsd;
      sumNetUsd += netUsd;
      sumTotalBs += totalBs;
      sumNetBs += netBs;

      return {
        'Fecha': fmtDateVe(createdAt),
        'Hora': fmtTimeVe(createdAt),
        'N° Factura': inv.number || '',
        'N° Fiscal': inv.fiscalNumber || '',
        'Serie': inv.serieName || '',
        'Caja': inv.cashRegisterName || '',
        'Cliente': inv.customerName || 'Cliente de Contado',
        'RIF / Cédula': inv.customerRif || '',
        'Vendedor': inv.sellerName || 'Sin vendedor',
        'Tipo Pago': PAYMENT_TYPE_LABELS[inv.paymentType] || inv.paymentType,
        'Estado': STATUS_LABELS[inv.status] || inv.status,
        'Ítems': itemsCount,
        'Subtotal USD': subtotalUsd,
        'IVA USD': ivaUsd,
        'IGTF USD': igtfUsd,
        'Total USD': totalUsd,
        'Devuelto USD': returnedUsd,
        'Neto USD': netUsd,
        'Tasa BCV': round2(inv.exchangeRate || 0),
        'Total Bs': totalBs,
        'Neto Bs': netBs,
      };
    });

    // Fila resumen de totales al final
    if (rows.length > 0) {
      rows.push({
        'Fecha': 'TOTALES',
        'Hora': '',
        'N° Factura': `${invoices.length} factura(s)`,
        'N° Fiscal': '',
        'Serie': '',
        'Caja': '',
        'Cliente': '',
        'RIF / Cédula': '',
        'Vendedor': '',
        'Tipo Pago': '',
        'Estado': '',
        'Ítems': sumItems,
        'Subtotal USD': round2(sumSubtotalUsd),
        'IVA USD': round2(sumIvaUsd),
        'IGTF USD': round2(sumIgtfUsd),
        'Total USD': round2(sumTotalUsd),
        'Devuelto USD': round2(sumReturnedUsd),
        'Neto USD': round2(sumNetUsd),
        'Tasa BCV': '',
        'Total Bs': round2(sumTotalBs),
        'Neto Bs': round2(sumNetBs),
      });
    } else {
      rows.push({
        'Fecha': 'Sin facturas para los filtros seleccionados',
        'Hora': '',
        'N° Factura': '',
        'N° Fiscal': '',
        'Serie': '',
        'Caja': '',
        'Cliente': '',
        'RIF / Cédula': '',
        'Vendedor': '',
        'Tipo Pago': '',
        'Estado': '',
        'Ítems': 0,
        'Subtotal USD': 0,
        'IVA USD': 0,
        'IGTF USD': 0,
        'Total USD': 0,
        'Devuelto USD': 0,
        'Neto USD': 0,
        'Tasa BCV': 0,
        'Total Bs': 0,
        'Neto Bs': 0,
      });
    }

    const ws = XLSX.utils.json_to_sheet(rows);
    ws['!cols'] = [
      { wch: 12 }, // Fecha
      { wch: 7 },  // Hora
      { wch: 18 }, // N° Factura
      { wch: 14 }, // N° Fiscal
      { wch: 18 }, // Serie
      { wch: 16 }, // Caja
      { wch: 34 }, // Cliente
      { wch: 15 }, // RIF
      { wch: 22 }, // Vendedor
      { wch: 11 }, // Tipo Pago
      { wch: 13 }, // Estado
      { wch: 8 },  // Ítems
      { wch: 14 }, // Subtotal USD
      { wch: 12 }, // IVA USD
      { wch: 12 }, // IGTF USD
      { wch: 14 }, // Total USD
      { wch: 14 }, // Devuelto USD
      { wch: 14 }, // Neto USD
      { wch: 12 }, // Tasa BCV
      { wch: 16 }, // Total Bs
      { wch: 16 }, // Neto Bs
    ];
    if (invoices.length > 0) {
      ws['!autofilter'] = { ref: `A1:U${invoices.length + 1}` };
    }

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Ventas sin detalle');
    return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  }

  // Reporte de ventas agrupado por vendedor: por factura (correlativo - cliente)
  // y debajo los items (descripcion, cantidad, precio, descuento). Respeta los
  // mismos filtros que el listado de facturas.
  async generateSellerReport(filters: InvoiceReportFilters): Promise<Buffer> {
    const where = this.buildReportWhere(filters);

    const invoices = await this.prisma.invoice.findMany({
      where,
      include: {
        customer: { select: { name: true } },
        seller: { select: { name: true } },
        items: { select: { productId: true, productName: true, quantity: true, totalUsd: true, discountPct: true } },
        // Devoluciones de venta = Notas de Credito (NCV) POSTED enlazadas a la factura.
        creditDebitNotes: { where: { type: 'NCV', status: 'POSTED' }, select: { totalUsd: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    // Codigos de producto (InvoiceItem no tiene relacion a Product; se mapea aparte)
    const productIds = [...new Set(invoices.flatMap((inv) => inv.items.map((it) => it.productId)))];
    const products = productIds.length
      ? await this.prisma.product.findMany({ where: { id: { in: productIds } }, select: { id: true, code: true } })
      : [];
    const codeMap = new Map(products.map((p) => [p.id, p.code]));

    // Agrupar por vendedor
    const groups = new Map<string, typeof invoices>();
    for (const inv of invoices) {
      const key = inv.seller?.name || 'SIN VENDEDOR';
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(inv);
    }
    const sortedGroups = [...groups.entries()].sort((a, b) => a[0].localeCompare(b[0]));

    const config = await this.prisma.companyConfig.findFirst();

    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'LETTER', margin: 40 });
      const buffers: Buffer[] = [];
      doc.on('data', (c: Buffer) => buffers.push(c));
      doc.on('end', () => resolve(Buffer.concat(buffers)));
      doc.on('error', reject);

      const left = 40;
      const right = doc.page.width - 40;
      const bottom = doc.page.height - 40;
      const fmt = (n: number) => n.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      const C = { art: 40, cant: 350, precio: 408, desc: 478, total: 522 };
      const W = { art: 300, cant: 52, precio: 62, desc: 40, total: 50 };

      let y = 40;
      doc.fontSize(15).font('Helvetica-Bold').fillColor('#000').text(config?.companyName || 'Trinity ERP', left, y);
      y += 19;
      doc.fontSize(12).font('Helvetica-Bold').text('Reporte de Ventas por Vendedor', left, y);
      y += 15;
      const period = (filters.from || filters.to) ? `${filters.from || '…'} al ${filters.to || '…'}` : 'Todas las fechas';
      doc.fontSize(8).font('Helvetica').fillColor('#555')
        .text(`Periodo: ${period}     Generado: ${new Date().toLocaleDateString('es-VE')}`, left, y);
      y += 13;
      doc.moveTo(left, y).lineTo(right, y).strokeColor('#94a3b8').stroke();
      y += 10;

      const ensure = (need: number) => { if (y + need > bottom) { doc.addPage(); y = 40; } };
      const itemHeader = () => {
        doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#64748b');
        doc.text('Articulo', C.art, y, { width: W.art });
        doc.text('Cant', C.cant, y, { width: W.cant, align: 'right' });
        doc.text('Precio', C.precio, y, { width: W.precio, align: 'right' });
        doc.text('Desc%', C.desc, y, { width: W.desc, align: 'right' });
        doc.text('Total', C.total, y, { width: W.total, align: 'right' });
        y += 11;
      };

      if (sortedGroups.length === 0) {
        doc.fontSize(10).font('Helvetica').fillColor('#555')
          .text('No hay facturas para los filtros seleccionados.', left, y);
        doc.end();
        return;
      }

      let grandTotal = 0;
      let grandReturned = 0;
      for (const [sellerName, sellerInvoices] of sortedGroups) {
        ensure(46);
        doc.rect(left, y, right - left, 16).fill('#1e293b');
        doc.fontSize(9.5).font('Helvetica-Bold').fillColor('#fff')
          .text(`VENDEDOR: ${sellerName}   (${sellerInvoices.length} factura${sellerInvoices.length === 1 ? '' : 's'})`, left + 6, y + 4);
        y += 22;
        doc.fillColor('#000');

        let sellerTotal = 0;
        let sellerReturned = 0;
        for (const inv of sellerInvoices) {
          ensure(50);
          sellerTotal += inv.totalUsd;
          const returnedUsd = inv.creditDebitNotes.reduce((s, n) => s + (n.totalUsd || 0), 0);
          sellerReturned += returnedUsd;
          doc.fontSize(8.5).font('Helvetica-Bold').fillColor('#0f766e')
            .text(`${inv.number || 'S/N'}  —  ${inv.customer?.name || 'Cliente Final'}`, C.art, y, { width: 360 });
          doc.fontSize(7.5).font('Helvetica').fillColor('#555')
            .text(`${new Date(inv.createdAt).toLocaleDateString('es-VE')}    Total: $${fmt(inv.totalUsd)}`, 400, y + 1, { width: right - 400, align: 'right' });
          y += 13;
          // Facturas devueltas o parcialmente devueltas: monto devuelto (NCV) y neto.
          if (returnedUsd > 0) {
            doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#b91c1c')
              .text(`Devuelto: -$${fmt(returnedUsd)}    Neto: $${fmt(inv.totalUsd - returnedUsd)}`, 400, y - 1, { width: right - 400, align: 'right' });
            y += 11;
          }
          doc.fillColor('#000');
          itemHeader();
          for (const it of inv.items) {
            ensure(14);
            const disc = it.discountPct || 0;
            const denom = it.quantity * (1 - disc / 100);
            const precio = denom > 0 ? it.totalUsd / denom : it.totalUsd;
            const code = codeMap.get(it.productId);
            let label = code ? `${code} - ${it.productName}` : it.productName;
            if (label.length > 58) label = label.slice(0, 57) + '…';
            doc.fontSize(8).font('Helvetica').fillColor('#1e293b');
            doc.text(label, C.art, y, { width: W.art, lineBreak: false });
            doc.text(String(it.quantity), C.cant, y, { width: W.cant, align: 'right' });
            doc.text(`$${fmt(precio)}`, C.precio, y, { width: W.precio, align: 'right' });
            doc.text(disc ? fmt(disc) : '—', C.desc, y, { width: W.desc, align: 'right' });
            doc.text(`$${fmt(it.totalUsd)}`, C.total, y, { width: W.total, align: 'right' });
            y += 12;
          }
          y += 5;
        }

        ensure(20);
        doc.moveTo(left, y).lineTo(right, y).strokeColor('#cbd5e1').stroke();
        y += 3;
        doc.fontSize(8.5).font('Helvetica-Bold').fillColor('#000')
          .text(`Total ${sellerName}: $${fmt(sellerTotal)}`, left, y, { width: right - left, align: 'right' });
        y += 12;
        if (sellerReturned > 0) {
          doc.fontSize(8).font('Helvetica-Bold').fillColor('#b91c1c')
            .text(`Devuelto: -$${fmt(sellerReturned)}     Neto: $${fmt(sellerTotal - sellerReturned)}`, left, y, { width: right - left, align: 'right' });
          y += 12;
          doc.fillColor('#000');
        }
        y += 6;
        grandTotal += sellerTotal;
        grandReturned += sellerReturned;
      }

      ensure(38);
      doc.moveTo(left, y).lineTo(right, y).strokeColor('#94a3b8').stroke();
      y += 4;
      doc.fontSize(10).font('Helvetica-Bold').fillColor('#000')
        .text(`TOTAL GENERAL: $${fmt(grandTotal)}`, left, y, { width: right - left, align: 'right' });
      if (grandReturned > 0) {
        y += 14;
        doc.fontSize(9).font('Helvetica-Bold').fillColor('#b91c1c')
          .text(`Devuelto general: -$${fmt(grandReturned)}     Neto general: $${fmt(grandTotal - grandReturned)}`, left, y, { width: right - left, align: 'right' });
        doc.fillColor('#000');
      }

      doc.end();
    });
  }

  async generatePdf(invoiceId: string): Promise<Buffer> {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        customer: true,
        cashRegister: true,
        items: true,
        payments: { include: { method: true } },
        serie: true,
        seller: { select: { name: true } },
      },
    });

    if (!invoice) throw new NotFoundException('Factura no encontrada');

    const config = await this.prisma.companyConfig.findFirst();

    // Series fiscales -> "FACTURA" con desglose de IVA. Series no fiscales
    // (notas de entrega, ej. aceros) -> "NOTA DE ENTREGA" sin ninguna referencia a IVA.
    const isFiscal = invoice.serie?.isFiscal === true;
    const docTitle = isFiscal ? 'FACTURA' : 'NOTA DE ENTREGA';

    // Peso por articulo (kg): el InvoiceItem no lo guarda, se lee del producto actual.
    // Solo se muestra la columna de peso si algun articulo de la factura tiene peso
    // configurado (asi las empresas que no manejan peso ven la factura igual que siempre).
    const weightProductIds = [...new Set(invoice.items.map((it) => it.productId))];
    const weightProducts = weightProductIds.length
      ? await this.prisma.product.findMany({ where: { id: { in: weightProductIds } }, select: { id: true, weight: true, code: true, supplierRef: true } })
      : [];
    const weightMap = new Map(weightProducts.map((p) => [p.id, p.weight || 0]));
    // Codigo real del producto (Product.code). El InvoiceItem solo guarda el
    // productId (CUID interno), asi que sin este mapa la columna "Codigo" mostraba
    // un pedazo del id de la BD en vez del codigo del producto.
    const codeMap = new Map(weightProducts.map((p) => [p.id, p.code]));
    // Referencia del proveedor (Product.supplierRef) para la columna "Ref. Prov".
    const refMap = new Map(weightProducts.map((p) => [p.id, p.supplierRef || '']));
    const hasWeight = invoice.items.some((it) => (weightMap.get(it.productId) || 0) > 0);
    let totalWeight = 0;

    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'LETTER', margin: 40 });
      const buffers: Buffer[] = [];

      doc.on('data', (chunk: Buffer) => buffers.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(buffers)));
      doc.on('error', reject);

      const pageWidth = doc.page.width - 80;
      let y = 40;

      // Header - Company logo or text
      if (config?.logo) {
        try {
          const base64Data = config.logo.replace(/^data:image\/\w+;base64,/, '');
          const logoBuffer = Buffer.from(base64Data, 'base64');
          doc.image(logoBuffer, 40, y, { height: 50 });
          y += 55;
        } catch {
          doc.fontSize(16).font('Helvetica-Bold').text(config?.companyName || 'Trinity ERP', 40, y);
          y += 20;
        }
      } else {
        doc.fontSize(16).font('Helvetica-Bold').text(config?.companyName || 'Trinity ERP', 40, y);
        y += 20;
        doc.fontSize(9).font('Helvetica');
        if (config?.rif) { doc.text(`RIF: ${config.rif}`, 40, y); y += 12; }
        if (config?.address) { doc.text(config.address, 40, y); y += 12; }
        if (config?.phone) { doc.text(`Tel: ${config.phone}`, 40, y); y += 12; }
      }

      // Invoice info (right side)
      const rightX = 350;
      let ry = 40;
      doc.fontSize(12).font('Helvetica-Bold').text(docTitle, rightX, ry, { width: pageWidth - rightX + 40, align: 'right' });
      ry += 18;
      doc.fontSize(9).font('Helvetica');
      doc.text(`No: ${invoice.number || 'S/N'}`, rightX, ry, { width: pageWidth - rightX + 40, align: 'right' }); ry += 12;
      if (invoice.controlNumber) { doc.text(`Control: ${invoice.controlNumber}`, rightX, ry, { width: pageWidth - rightX + 40, align: 'right' }); ry += 12; }
      doc.text(`Fecha: ${new Date(invoice.createdAt).toLocaleDateString('es-VE')}`, rightX, ry, { width: pageWidth - rightX + 40, align: 'right' }); ry += 12;
      doc.text(`Estado: ${invoice.status}`, rightX, ry, { width: pageWidth - rightX + 40, align: 'right' });

      y = Math.max(y, ry) + 20;

      // Separator
      doc.moveTo(40, y).lineTo(40 + pageWidth, y).stroke('#cccccc');
      y += 10;

      // Customer info
      doc.fontSize(10).font('Helvetica-Bold').text('CLIENTE', 40, y);
      y += 14;
      doc.fontSize(9).font('Helvetica');
      if (invoice.customer) {
        doc.text(`Nombre: ${invoice.customer.name}`, 40, y); y += 12;
        if (invoice.customer.rif) { doc.text(`RIF: ${invoice.customer.rif}`, 40, y); y += 12; }
        if (invoice.customer.address) {
          // La direccion puede ser larga y envolver en 2+ lineas: avanzamos y por el alto REAL
          // del texto (heightOfString) para que "Vendedor" no se monte encima. Ancho fijo para
          // que el calculo del alto coincida con el render.
          const addrText = `Direccion: ${invoice.customer.address}`;
          const addrH = doc.heightOfString(addrText, { width: pageWidth });
          doc.text(addrText, 40, y, { width: pageWidth });
          y += Math.max(12, Math.ceil(addrH));
        }
      } else {
        doc.text('Cliente: General / Consumidor Final', 40, y); y += 12;
      }
      if (invoice.seller?.name) { doc.text(`Vendedor: ${invoice.seller.name}`, 40, y); y += 12; }

      y += 10;

      // Items table header. Con peso, se comprimen las columnas para encajar "Peso"
      // (guia de carga); sin peso, el layout es identico al de siempre.
      // La columna "% IVA" solo existe en series fiscales. En notas de entrega
      // se elimina y su espacio se reparte a descripcion / demas columnas.
      // Se agrega una columna "Ref. Prov" (Product.supplierRef) entre Codigo y
      // Descripcion. Para encajarla sin desbordar la pagina (LETTER, tabla 40..572)
      // se reduce el ancho de Descripcion; las demas columnas conservan su posicion.
      const cols = isFiscal
        ? (hasWeight
            ? {
                code: { x: 40, w: 42 }, ref: { x: 84, w: 66 }, desc: { x: 152, w: 156 }, qty: { x: 312, w: 34 },
                price: { x: 350, w: 46 }, iva: { x: 398, w: 52 }, peso: { x: 454, w: 44 }, total: { x: 502, w: 70 },
              }
            : {
                code: { x: 40, w: 42 }, ref: { x: 84, w: 68 }, desc: { x: 154, w: 161 }, qty: { x: 320, w: 40 },
                price: { x: 370, w: 50 }, iva: { x: 430, w: 50 }, peso: null, total: { x: 490, w: 70 },
              })
        : (hasWeight
            ? {
                code: { x: 40, w: 46 }, ref: { x: 88, w: 72 }, desc: { x: 162, w: 184 }, qty: { x: 350, w: 40 },
                price: { x: 398, w: 52 }, iva: null, peso: { x: 456, w: 46 }, total: { x: 506, w: 66 },
              }
            : {
                code: { x: 40, w: 46 }, ref: { x: 88, w: 74 }, desc: { x: 166, w: 194 }, qty: { x: 366, w: 44 },
                price: { x: 416, w: 60 }, iva: null, peso: null, total: { x: 482, w: 90 },
              });
      doc.moveTo(40, y).lineTo(40 + pageWidth, y).stroke('#cccccc');
      y += 5;
      doc.fontSize(8).font('Helvetica-Bold');
      doc.text('Codigo', cols.code.x, y, { width: cols.code.w, lineBreak: false });
      doc.text('Ref. Prov', cols.ref.x, y, { width: cols.ref.w, lineBreak: false });
      doc.text('Descripcion', cols.desc.x, y);
      doc.text('Cant.', cols.qty.x, y, { width: cols.qty.w, align: 'right' });
      doc.text('P. Unit.', cols.price.x, y, { width: cols.price.w, align: 'right' });
      if (cols.iva) doc.text('% IVA', cols.iva.x, y, { width: cols.iva.w, align: 'right' });
      if (cols.peso) doc.text('Peso', cols.peso.x, y, { width: cols.peso.w, align: 'right' });
      doc.text('Total USD', cols.total.x, y, { width: cols.total.w, align: 'right' });
      y += 14;
      doc.moveTo(40, y).lineTo(40 + pageWidth, y).stroke('#cccccc');
      y += 5;

      // Items
      doc.fontSize(8).font('Helvetica');
      for (const item of invoice.items) {
        // Altura dinamica: la descripcion puede ocupar 2 lineas. Si el articulo
        // tuvo descuento, se agrega una linea extra "-X% desc." bajo el nombre.
        doc.fontSize(8).font('Helvetica');
        const discPct = item.discountPct || 0;
        const discLabel = discPct > 0 ? `-${parseFloat(discPct.toFixed(2))}% desc.` : '';
        const descH = doc.heightOfString(item.productName, { width: cols.desc.w });
        const rowH = Math.max(14, descH + 2 + (discLabel ? 9 : 0));
        if (y + rowH > 720) {
          doc.addPage();
          y = 40;
        }
        doc.text(codeMap.get(item.productId) || item.productId.slice(0, 8), cols.code.x, y, { width: cols.code.w, lineBreak: false });
        doc.text(refMap.get(item.productId) || '—', cols.ref.x, y, { width: cols.ref.w, lineBreak: false });
        doc.text(item.productName, cols.desc.x, y, { width: cols.desc.w });
        if (discLabel) {
          doc.fontSize(7).fillColor('#2563eb')
            .text(discLabel, cols.desc.x, y + descH + 1, { width: cols.desc.w, lineBreak: false });
          doc.fontSize(8).fillColor('#000');
        }
        doc.text(item.quantity.toString(), cols.qty.x, y, { width: cols.qty.w, align: 'right', lineBreak: false });
        // En notas de entrega (no fiscal) el P. Unit se muestra CON IVA incluido y
        // se DERIVA del total de la linea (item.totalUsd ya trae descuento + IVA),
        // para que P.Unit x Cant SIEMPRE cuadre con el Total aunque haya descuento.
        // En facturas fiscales el P. Unit va sin IVA (el IVA se desglosa aparte).
        const unitPriceShown = isFiscal
          ? item.unitPrice
          : (item.quantity > 0 ? item.totalUsd / item.quantity : item.totalUsd);
        doc.text(`$${unitPriceShown.toFixed(2)}`, cols.price.x, y, { width: cols.price.w, align: 'right', lineBreak: false });
        if (cols.iva) doc.text(IVA_LABELS[item.ivaType] || item.ivaType, cols.iva.x, y, { width: cols.iva.w, align: 'right', lineBreak: false });
        if (cols.peso) {
          const lineWeight = item.quantity * (weightMap.get(item.productId) || 0);
          totalWeight += lineWeight;
          doc.text(lineWeight > 0 ? `${this.fmtWeight(lineWeight)} kg` : '—', cols.peso.x, y, { width: cols.peso.w, align: 'right', lineBreak: false });
        }
        doc.text(`$${item.totalUsd.toFixed(2)}`, cols.total.x, y, { width: cols.total.w, align: 'right', lineBreak: false });
        y += rowH;
      }

      y += 5;
      doc.moveTo(40, y).lineTo(40 + pageWidth, y).stroke('#cccccc');
      y += 10;

      const totalsX = 380;
      const amtX = cols.total.x;
      const amtW = cols.total.w;
      doc.fontSize(9).font('Helvetica');
      // Subtotal: solo en series fiscales. Las notas de entrega van directo al TOTAL.
      if (isFiscal) {
        doc.text('Subtotal:', totalsX, y); doc.text(`$${invoice.subtotalUsd.toFixed(2)}`, amtX, y, { width: amtW, align: 'right' }); y += 14;
      }

      // Desglose de IVA: solo en series fiscales. Las notas de entrega no muestran IVA.
      if (isFiscal) {
        const ivaByType: Record<string, number> = {};
        for (const item of invoice.items) {
          ivaByType[item.ivaType] = (ivaByType[item.ivaType] || 0) + item.ivaAmount;
        }
        for (const [type, amount] of Object.entries(ivaByType)) {
          if (amount > 0) {
            doc.text(`IVA ${IVA_LABELS[type] || type}:`, totalsX, y); doc.text(`$${amount.toFixed(2)}`, amtX, y, { width: amtW, align: 'right' }); y += 14;
          }
        }
      }

      // IGTF line (if applicable)
      if (invoice.igtfUsd > 0) {
        doc.text(`IGTF (3%):`, totalsX, y); doc.text(`$${invoice.igtfUsd.toFixed(2)}`, amtX, y, { width: amtW, align: 'right' }); y += 14;
      }

      y += 2;
      doc.moveTo(totalsX, y).lineTo(40 + pageWidth, y).stroke('#333333');
      y += 5;
      doc.fontSize(11).font('Helvetica-Bold');
      doc.text('TOTAL USD:', totalsX, y); doc.text(`$${invoice.totalUsd.toFixed(2)}`, amtX, y, { width: amtW, align: 'right' }); y += 16;
      doc.fontSize(9).font('Helvetica');
      // TOTAL Bs: solo en series fiscales (requisito legal). Las notas de entrega no lo muestran.
      if (isFiscal) {
        doc.text('TOTAL Bs:', totalsX, y); doc.text(`Bs ${invoice.totalBs.toFixed(2)}`, amtX, y, { width: amtW, align: 'right' }); y += 20;
      } else {
        y += 4;
      }

      // Peso total (guia de carga para el camion) — solo si hay pesos configurados.
      if (hasWeight && totalWeight > 0) {
        doc.moveTo(40, y - 6).lineTo(40 + pageWidth, y - 6).stroke('#cccccc');
        doc.fontSize(10).font('Helvetica-Bold').fillColor('#000');
        doc.text('PESO TOTAL DE LA CARGA:  ', 40, y, { continued: true });
        doc.text(`${this.fmtWeight(totalWeight)} kg`);
        y += 20;
        doc.fontSize(9).font('Helvetica');
      }

      // Payments
      if (invoice.payments.length > 0) {
        doc.fontSize(10).font('Helvetica-Bold').text('METODOS DE PAGO', 40, y);
        y += 14;
        doc.fontSize(9).font('Helvetica');
        for (const p of invoice.payments) {
          const label = (p as any).method?.name || 'Metodo';
          doc.text(`${label}: $${p.amountUsd.toFixed(2)} / Bs ${p.amountBs.toFixed(2)}${p.reference ? ` (Ref: ${p.reference})` : ''}`, 40, y);
          y += 12;
        }
      }

      // Footer
      y += 20;
      doc.moveTo(40, y).lineTo(40 + pageWidth, y).stroke('#cccccc');
      y += 8;
      doc.fontSize(7).font('Helvetica').fillColor('#888888');
      doc.text(`${config?.companyName || 'Trinity ERP'} - Generado el ${new Date().toLocaleString('es-VE')}`, 40, y, { width: pageWidth, align: 'center' });

      doc.end();
    });
  }
}
