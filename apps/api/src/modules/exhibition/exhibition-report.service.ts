import { Injectable } from '@nestjs/common';
import * as PDFDocument from 'pdfkit';
import * as XLSX from 'xlsx';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  PendingExhibitionItem,
  PendingSalesWindow,
  PendingSortMode,
} from './exhibition-pending.rules';
import type {
  ExhibitionImpactItem,
  ExhibitionImpactOutcome,
  ExhibitionImpactSummary,
} from './exhibition-impact.rules';

export interface NotExhibitableReportItem {
  id: string;
  code: string;
  name: string;
  supplierRef: string | null;
  warehouseLocation: string | null;
  priceDetal: number;
  totalStock: number;
  categoryName: string | null;
  brandName: string | null;
  notExhibitableAt: string | null;
  notExhibitableByName: string | null;
}

export interface NotExhibitableUserStat {
  userId: string;
  userName: string;
  count: number;
  inStockCount: number;
}

const IMPACT_OUTCOME_LABEL: Record<ExhibitionImpactOutcome, string> = {
  SOLD_OUT: 'Se agotó',
  TOOK_OFF: 'Despegó',
  SOLD: 'Vendió',
  NO_SALES: 'Sin ventas',
};

const IMPACT_COLS = [
  { label: 'Código', x: 40, width: 48 },
  { label: 'Artículo', x: 90, width: 148 },
  { label: 'Exhibido', x: 240, width: 52 },
  { label: 'Días ant.', x: 294, width: 34 },
  { label: 'V. ant.', x: 330, width: 32 },
  { label: 'Días exh.', x: 364, width: 34 },
  { label: 'V. desp.', x: 400, width: 34 },
  { label: 'USD desp.', x: 436, width: 48 },
  { label: 'Stock', x: 486, width: 32 },
  { label: 'Resultado', x: 520, width: 52 },
] as const;

const NOT_EXH_COLS = [
  { label: 'Código', x: 40, width: 52 },
  { label: 'Artículo', x: 94, width: 162 },
  { label: 'Categoría', x: 258, width: 76 },
  { label: 'Ubicación', x: 336, width: 56 },
  { label: 'Stock', x: 394, width: 34 },
  { label: 'Precio $', x: 430, width: 44 },
  { label: 'Marcado por', x: 476, width: 52 },
  { label: 'Fecha', x: 530, width: 42 },
] as const;

const SALES_WINDOW_LABEL: Record<PendingSalesWindow, string> = {
  since_purchase: 'Desde últ. compra',
  '30d': 'Últimos 30 días',
  '60d': 'Últimos 60 días',
  '90d': 'Últimos 90 días',
};

const SORT_LABEL: Record<PendingSortMode, string> = {
  priority: 'Prioridad (0 ventas + más antiguos)',
  oldest: 'Más días desde compra',
  least_sold: 'Menos vendidos primero',
};

// Carta vertical, area util 40..572 (532pt) para hoja de trabajo en piso.
const PENDING_COLS = [
  { label: '[ ]', x: 40, width: 18 },
  { label: 'Código', x: 60, width: 52 },
  { label: 'Artículo', x: 114, width: 162 },
  { label: 'Ubicación', x: 278, width: 70 },
  { label: 'Últ. compra', x: 350, width: 64 },
  { label: 'Días', x: 416, width: 32 },
  { label: 'Ventas', x: 450, width: 36 },
  { label: 'Stock', x: 488, width: 36 },
  { label: 'Precio $', x: 526, width: 46 },
] as const;

export interface PendingReportMeta {
  salesWindow: PendingSalesWindow;
  sort: PendingSortMode;
  excludedAreaNames: string[];
  zeroSalesOnly: boolean;
  minDays: number;
  includeWithoutPurchase: boolean;
  search?: string;
}

type ActivityRow = {
  createdAt: Date;
  action: 'PLACED' | 'REMOVED' | 'MARKED_NOT_EXHIBITABLE' | 'UNMARKED_NOT_EXHIBITABLE';
  quantity: number;
  isAutomatic: boolean;
  location: string | null;
  reason: string | null;
  createdBy: { name: string } | null;
  product: { code: string; name: string; category: { name: string } | null } | null;
};

type ActivityQuery = { from?: string; to?: string; action?: string };

const ACTION_LABEL: Record<string, string> = {
  PLACED: 'Puesto',
  REMOVED: 'Retirado',
  MARKED_NOT_EXHIBITABLE: 'No exhibible',
  UNMARKED_NOT_EXHIBITABLE: 'Habilitado',
};
const REASON_LABEL: Record<string, string> = {
  SOLD: 'Vendido',
  DAMAGED: 'Dañado',
  ROTATION: 'Rotación',
  OTHER: 'Otro',
};

// Carta vertical, area util 40..572.
const COLS = [
  { label: 'Fecha', x: 40, width: 70 },
  { label: 'Código', x: 112, width: 44 },
  { label: 'Artículo', x: 158, width: 118 },
  { label: 'Cant', x: 278, width: 26 },
  { label: 'Acción', x: 306, width: 44 },
  { label: 'Ubicación', x: 352, width: 58 },
  { label: 'Motivo', x: 412, width: 74 },
  { label: 'Usuario', x: 488, width: 84 },
] as const;
const RIGHT = 572;

@Injectable()
export class ExhibitionReportService {
  constructor(private readonly prisma: PrismaService) {}

  private fmtDate(d: Date): string {
    return new Date(d).toLocaleString('es-VE', {
      timeZone: 'America/Caracas',
      day: '2-digit',
      month: '2-digit',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
  }

  // Trunca midiendo el ancho REAL (con la fuente/tamaño actual) hasta que quepa en una
  // sola linea. Necesario porque lineBreak:false no siempre evita el wrap en pdfkit.
  private fit(doc: any, text: string, width: number): string {
    if (doc.widthOfString(text) <= width) return text;
    let s = text;
    while (s.length > 1 && doc.widthOfString(s + '…') > width) s = s.slice(0, -1);
    return s + '…';
  }

  buildXlsx(rows: ActivityRow[]): Buffer {
    const data = rows.map((r) => ({
      'Fecha': this.fmtDate(r.createdAt),
      'Código': r.product?.code ?? '',
      'Artículo': r.product?.name ?? '',
      'Categoría': r.product?.category?.name ?? '',
      'Cant.': r.quantity ?? '',
      'Acción': ACTION_LABEL[r.action] ?? r.action,
      'Automático': r.isAutomatic ? 'Sí' : '',
      'Ubicación': r.location ?? '',
      'Motivo': r.reason ? (REASON_LABEL[r.reason] ?? r.reason) : '',
      'Usuario': r.createdBy?.name ?? '',
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    ws['!cols'] = [
      { wch: 18 }, { wch: 12 }, { wch: 40 }, { wch: 18 }, { wch: 6 },
      { wch: 10 }, { wch: 11 }, { wch: 18 }, { wch: 12 }, { wch: 20 },
    ];
    if (data.length) ws['!autofilter'] = { ref: `A1:J${data.length + 1}` };
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Exhibición');
    return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  }

  private drawHeaderRow(doc: any, y: number): number {
    // Barra de encabezado con color (oscuro + texto blanco), estilo de los reportes del sistema.
    doc.rect(40, y - 2, RIGHT - 40, 15).fill('#0f172a');
    doc.fontSize(8).font('Helvetica-Bold').fillColor('#ffffff');
    for (const c of COLS) {
      doc.text(c.label, c.x + 2, y + 1.5, { width: c.width, lineBreak: false });
    }
    doc.fillColor('#000');
    return y + 17;
  }

  async buildPdf(rows: ActivityRow[], query: ActivityQuery = {}): Promise<Buffer> {
    const config = await this.prisma.companyConfig.findFirst();
    const company = config?.companyName || 'Trinity ERP';

    const doc = new PDFDocument({
      size: 'LETTER',
      layout: 'portrait',
      margins: { top: 40, bottom: 40, left: 40, right: 40 },
      bufferPages: true,
    });

    // Encabezado
    doc.fontSize(15).font('Helvetica-Bold').fillColor('#000').text(company, 40, 40);
    doc.fontSize(12).font('Helvetica-Bold').text('Reporte de Exhibición', 40, 60);

    const filtros: string[] = [];
    if (query.from || query.to) filtros.push(`Rango: ${query.from || '...'} a ${query.to || '...'}`);
    else filtros.push('Rango: Todas las fechas');
    if (query.action) filtros.push(`Acción: ${ACTION_LABEL[query.action] || query.action}`);
    doc.fontSize(9).font('Helvetica').fillColor('#334155');
    doc.text(filtros.join('     '), 40, 80, { width: RIGHT - 40 });

    const placed = rows.filter((r) => r.action === 'PLACED').length;
    const removed = rows.filter((r) => r.action === 'REMOVED').length;
    doc.text(
      `Generado: ${new Date().toLocaleString('es-VE', { timeZone: 'America/Caracas' })}   |   ${rows.length} movimientos  (Puestas: ${placed}  ·  Retiros: ${removed})`,
      40, 94, { width: RIGHT - 40 },
    );
    doc.fillColor('#000');
    doc.moveTo(40, 110).lineTo(RIGHT, 110).stroke('#94a3b8');
    let y = 118;

    y = this.drawHeaderRow(doc, y);

    doc.fontSize(8).font('Helvetica');
    for (const r of rows) {
      if (y > doc.page.height - doc.page.margins.bottom - 24) {
        doc.addPage();
        y = 40;
        y = this.drawHeaderRow(doc, y);
        doc.fontSize(8).font('Helvetica');
      }
      const motivo = r.reason ? (REASON_LABEL[r.reason] ?? r.reason) : '—';
      const values = [
        this.fmtDate(r.createdAt),
        r.product?.code ?? '',
        r.product?.name ?? '',
        String(r.quantity ?? ''),
        ACTION_LABEL[r.action] ?? r.action,
        r.location ?? '—',
        r.isAutomatic ? `${motivo} (auto)` : motivo,
        r.createdBy?.name ?? '',
      ];
      // La accion resalta: verde puesto, rojo retirado. El motivo automatico va en ambar.
      for (let i = 0; i < COLS.length; i++) {
        if (i === 4) doc.fillColor(r.action === 'PLACED' ? '#16a34a' : '#dc2626');
        else if (i === 6 && r.isAutomatic) doc.fillColor('#b45309');
        else doc.fillColor('#1e293b');
        const text = this.fit(doc, String(values[i] ?? ''), COLS[i].width - 3);
        doc.text(text, COLS[i].x, y, { width: COLS[i].width, lineBreak: false });
      }
      doc.fillColor('#000');
      y += 13;
    }

    if (rows.length === 0) {
      doc.fontSize(9).font('Helvetica').fillColor('#64748b')
        .text('Sin actividad de exhibición en el rango seleccionado.', 40, y + 6, { width: RIGHT - 40 });
      doc.fillColor('#000');
    }

    // Paginacion
    const range = doc.bufferedPageRange();
    for (let i = 0; i < range.count; i++) {
      doc.switchToPage(range.start + i);
      const oldBottom = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;
      doc.fontSize(8).font('Helvetica').fillColor('#64748b')
        .text(`Página ${i + 1} de ${range.count}`, 40, doc.page.height - 28, { align: 'center', width: doc.page.width - 80 });
      doc.fillColor('#000');
      doc.page.margins.bottom = oldBottom;
    }

    doc.end();
    return new Promise((resolve) => {
      const chunks: Buffer[] = [];
      doc.on('data', (c: Buffer) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
    });
  }

  private fmtYmdShort(ymd: string | null): string {
    if (!ymd) return 'Sin compra';
    const [y, m, d] = ymd.split('-');
    return `${d}/${m}/${y.slice(-2)}`;
  }

  private drawPendingHeaderRow(doc: any, y: number): number {
    doc.rect(40, y - 2, RIGHT - 40, 15).fill('#0f172a');
    doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#ffffff');
    for (const c of PENDING_COLS) {
      const align = c.label === 'Días' || c.label === 'Ventas' || c.label === 'Stock' || c.label === 'Precio $'
        ? 'right'
        : 'left';
      doc.text(c.label, c.x + 1, y + 1.5, { width: c.width - 2, align, lineBreak: false });
    }
    doc.fillColor('#000');
    return y + 17;
  }

  buildPendingXlsx(items: PendingExhibitionItem[], meta: PendingReportMeta): Buffer {
    const windowLabel = SALES_WINDOW_LABEL[meta.salesWindow] ?? meta.salesWindow;
    const data = items.map((item) => ({
      'Código': item.code,
      'Artículo': item.name,
      'Categoría': item.categoryName ?? '',
      'Marca': item.brandName ?? '',
      'Zona despacho': item.printAreaName ?? '',
      'Ubicación almacén': item.warehouseLocation ?? '',
      'Historial exhibición': item.everExhibited ? 'Estuvo antes' : 'Nunca exhibido',
      'Última compra': item.lastPurchaseYmd ? this.fmtYmdShort(item.lastPurchaseYmd) : 'Sin compra',
      'Ref. compra': item.lastPurchaseRef ?? '',
      'Días sin exhibir': item.daysSincePurchase ?? '',
      [`Ventas (${windowLabel})`]: item.unitsSold,
      'Existencia': item.totalStock,
      'Precio Detal ($)': item.priceDetal,
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    ws['!cols'] = [
      { wch: 13 }, { wch: 42 }, { wch: 22 }, { wch: 16 }, { wch: 18 },
      { wch: 18 }, { wch: 16 }, { wch: 13 }, { wch: 13 }, { wch: 15 },
      { wch: 20 }, { wch: 11 }, { wch: 14 },
    ];
    if (data.length) ws['!autofilter'] = { ref: `A1:M${data.length + 1}` };

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Pendientes exhibir');
    return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  }

  async buildPendingPdf(items: PendingExhibitionItem[], meta: PendingReportMeta): Promise<Buffer> {
    const config = await this.prisma.companyConfig.findFirst();
    const company = config?.companyName || 'Trinity ERP';

    const doc = new PDFDocument({
      size: 'LETTER',
      layout: 'portrait',
      margins: { top: 40, bottom: 40, left: 40, right: 40 },
      bufferPages: true,
    });

    doc.fontSize(15).font('Helvetica-Bold').fillColor('#000').text(company, 40, 40);
    doc.fontSize(12).font('Helvetica-Bold').text('Artículos Pendientes por Exhibir', 40, 58);

    const filtros: string[] = [
      `Orden: ${SORT_LABEL[meta.sort] ?? meta.sort}`,
      `Ventas: ${SALES_WINDOW_LABEL[meta.salesWindow] ?? meta.salesWindow}`,
    ];
    if (meta.excludedAreaNames.length > 0) {
      filtros.push(`Excluidas: ${meta.excludedAreaNames.join(', ')}`);
    }
    if (meta.zeroSalesOnly) filtros.push('Solo 0 ventas');
    if (meta.minDays > 0) filtros.push(`+${meta.minDays} días`);
    if (meta.includeWithoutPurchase) filtros.push('Incluye sin compra');
    if (meta.search) filtros.push(`Búsqueda: "${meta.search}"`);

    doc.fontSize(8.5).font('Helvetica').fillColor('#334155');
    doc.text(filtros.join('   |   '), 40, 76, { width: RIGHT - 40 });

    const zeroSales = items.filter((i) => i.unitsSold <= 0).length;
    const over30 = items.filter((i) => i.daysSincePurchase !== null && i.daysSincePurchase >= 30).length;
    doc.text(
      `Generado: ${new Date().toLocaleString('es-VE', { timeZone: 'America/Caracas' })}   |   ${items.length} artículos  (0 ventas: ${zeroSales}  ·  +30 días: ${over30})`,
      40,
      98,
      { width: RIGHT - 40 },
    );
    doc.fillColor('#000');
    doc.moveTo(40, 112).lineTo(RIGHT, 112).stroke('#94a3b8');

    let y = 120;
    y = this.drawPendingHeaderRow(doc, y);
    doc.fontSize(7.5).font('Helvetica');

    for (const item of items) {
      if (y > doc.page.height - doc.page.margins.bottom - 24) {
        doc.addPage();
        y = 40;
        y = this.drawPendingHeaderRow(doc, y);
        doc.fontSize(7.5).font('Helvetica');
      }

      // Casilla [ ] dibujada limpia para tachar en piso
      doc.rect(43, y + 1, 7, 7).lineWidth(0.6).stroke('#64748b');

      const values = [
        '',
        item.code,
        item.name,
        item.warehouseLocation || '—',
        this.fmtYmdShort(item.lastPurchaseYmd),
        item.daysSincePurchase !== null ? `${item.daysSincePurchase}d` : '—',
        String(item.unitsSold),
        String(item.totalStock),
        `$${item.priceDetal.toFixed(2)}`,
      ];

      for (let i = 1; i < PENDING_COLS.length; i++) {
        const col = PENDING_COLS[i];
        const align = i >= 5 ? 'right' : 'left';
        if (i === 5) {
          if (item.urgency === 'critical') doc.fillColor('#dc2626');
          else if (item.urgency === 'warning') doc.fillColor('#b45309');
          else doc.fillColor('#475569');
        } else if (i === 6 && item.unitsSold <= 0) {
          doc.fillColor('#dc2626');
        } else {
          doc.fillColor('#1e293b');
        }
        const text = this.fit(doc, values[i], col.width - 3);
        doc.text(text, col.x + 1, y, { width: col.width - 2, align, lineBreak: false });
      }
      doc.fillColor('#000');
      y += 13;
    }

    if (items.length === 0) {
      doc.fontSize(9).font('Helvetica').fillColor('#64748b')
        .text('No hay artículos pendientes por exhibir con los filtros seleccionados.', 40, y + 6, { width: RIGHT - 40 });
      doc.fillColor('#000');
    }

    const range = doc.bufferedPageRange();
    for (let i = 0; i < range.count; i++) {
      doc.switchToPage(range.start + i);
      const oldBottom = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;
      doc.fontSize(8).font('Helvetica').fillColor('#64748b')
        .text(`Página ${i + 1} de ${range.count}`, 40, doc.page.height - 28, { align: 'center', width: doc.page.width - 80 });
      doc.fillColor('#000');
      doc.page.margins.bottom = oldBottom;
    }

    doc.end();
    return new Promise((resolve) => {
      const chunks: Buffer[] = [];
      doc.on('data', (c: Buffer) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
    });
  }

  // ==================== IMPACTO EN VENTAS POST-EXHIBICION ====================

  buildImpactXlsx(items: ExhibitionImpactItem[]): Buffer {
    const data = items.map((it) => ({
      'Código': it.code,
      'Ref. proveedor': it.supplierRef ?? '',
      'Artículo': it.name,
      'Categoría': it.categoryName ?? '',
      'Marca': it.brandName ?? '',
      'Exhibido el': this.fmtYmdShort(it.placedYmd),
      'Exhibido por': it.placedByName ?? '',
      'Ubicación vitrina': it.exhibitionLocation ?? '',
      'Últ. compra previa': this.fmtYmdShort(it.lastPurchaseBeforeYmd),
      'Días guardado antes': it.daysBeforeExhibition ?? '',
      'Unid. vendidas antes': it.unitsSoldBefore,
      'Días exhibido': it.daysAfterExhibition,
      'Unid. vendidas después': it.unitsSoldAfter,
      'Ventas USD después': it.salesUsdAfter,
      'Stock actual': it.currentStock,
      'Precio Detal USD': it.priceDetal,
      'Resultado': IMPACT_OUTCOME_LABEL[it.outcome] ?? it.outcome,
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    ws['!cols'] = [
      { wch: 12 }, { wch: 15 }, { wch: 38 }, { wch: 20 }, { wch: 16 },
      { wch: 12 }, { wch: 20 }, { wch: 18 }, { wch: 16 }, { wch: 16 },
      { wch: 16 }, { wch: 13 }, { wch: 18 }, { wch: 16 }, { wch: 12 },
      { wch: 15 }, { wch: 13 },
    ];
    if (data.length) ws['!autofilter'] = { ref: `A1:Q${data.length + 1}` };
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Impacto exhibición');
    return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  }

  private drawImpactHeaderRow(doc: any, y: number): number {
    doc.rect(40, y - 2, RIGHT - 40, 15).fill('#0f172a');
    doc.fontSize(7.3).font('Helvetica-Bold').fillColor('#ffffff');
    for (let i = 0; i < IMPACT_COLS.length; i++) {
      const c = IMPACT_COLS[i];
      const align = i >= 3 && i <= 8 ? 'right' : i === 9 ? 'center' : 'left';
      doc.text(c.label, c.x + 1, y + 1.5, { width: c.width - 2, align, lineBreak: false });
    }
    doc.fillColor('#000');
    return y + 17;
  }

  async buildImpactPdf(
    items: ExhibitionImpactItem[],
    meta: {
      from: string;
      to: string;
      summary: ExhibitionImpactSummary;
      zeroSalesBeforeOnly?: boolean;
      minDaysBefore?: number;
      outcome?: string;
      placedByName?: string;
      search?: string;
    },
  ): Promise<Buffer> {
    const config = await this.prisma.companyConfig.findFirst();
    const company = config?.companyName || 'Trinity ERP';

    const doc = new PDFDocument({
      size: 'LETTER',
      layout: 'portrait',
      margins: { top: 40, bottom: 40, left: 40, right: 40 },
      bufferPages: true,
    });

    doc.fontSize(15).font('Helvetica-Bold').fillColor('#000').text(company, 40, 40);
    doc.fontSize(12).font('Helvetica-Bold').text('Impacto en Ventas Post-Exhibición', 40, 58);

    const filtros: string[] = [`Exhibidos del ${this.fmtYmdShort(meta.from)} al ${this.fmtYmdShort(meta.to)}`];
    if (meta.zeroSalesBeforeOnly) filtros.push('Solo 0 ventas antes');
    if (meta.minDaysBefore && meta.minDaysBefore > 0) filtros.push(`+${meta.minDaysBefore}d guardados`);
    if (meta.outcome && meta.outcome !== 'ALL') filtros.push(`Resultado: ${meta.outcome}`);
    if (meta.placedByName) filtros.push(`Exhibidor: ${meta.placedByName}`);
    if (meta.search) filtros.push(`Búsqueda: "${meta.search}"`);

    doc.fontSize(8.5).font('Helvetica').fillColor('#334155');
    doc.text(filtros.join('   |   '), 40, 76, { width: RIGHT - 40 });

    const s = meta.summary;
    doc.text(
      `Artículos: ${s.total}   |   Reactivados (0→vendió): ${s.zeroBeforeReactivated}/${s.zeroBeforeTotal} (${s.reactivationRatePct}%)   |   Unid. desp.: ${s.totalUnitsSoldAfter}   |   Ventas desp.: $${s.totalSalesUsdAfter.toFixed(2)}`,
      40,
      92,
      { width: RIGHT - 40 },
    );
    doc.text(
      `Generado: ${new Date().toLocaleString('es-VE', { timeZone: 'America/Caracas' })}`,
      40,
      105,
      { width: RIGHT - 40 },
    );
    doc.fillColor('#000');
    doc.moveTo(40, 118).lineTo(RIGHT, 118).stroke('#94a3b8');

    let y = 125;
    y = this.drawImpactHeaderRow(doc, y);
    doc.fontSize(7.2).font('Helvetica');

    for (const it of items) {
      if (y > doc.page.height - doc.page.margins.bottom - 24) {
        doc.addPage();
        y = 40;
        y = this.drawImpactHeaderRow(doc, y);
        doc.fontSize(7.2).font('Helvetica');
      }

      const values = [
        it.code,
        it.name,
        this.fmtYmdShort(it.placedYmd),
        it.daysBeforeExhibition !== null ? `${it.daysBeforeExhibition}d` : '—',
        String(it.unitsSoldBefore),
        `${it.daysAfterExhibition}d`,
        String(it.unitsSoldAfter),
        `$${it.salesUsdAfter.toFixed(2)}`,
        String(it.currentStock),
        IMPACT_OUTCOME_LABEL[it.outcome] ?? it.outcome,
      ];

      for (let i = 0; i < IMPACT_COLS.length; i++) {
        const col = IMPACT_COLS[i];
        const align = i >= 3 && i <= 8 ? 'right' : i === 9 ? 'center' : 'left';
        if (i === 9) {
          if (it.outcome === 'SOLD_OUT') doc.fillColor('#059669');
          else if (it.outcome === 'TOOK_OFF') doc.fillColor('#0284c7');
          else if (it.outcome === 'SOLD') doc.fillColor('#4f46e5');
          else doc.fillColor('#b45309');
        } else if (i === 6 && it.unitsSoldAfter > 0) {
          doc.fillColor('#059669');
        } else {
          doc.fillColor('#1e293b');
        }
        const text = this.fit(doc, values[i], col.width - 3);
        doc.text(text, col.x + 1, y, { width: col.width - 2, align, lineBreak: false });
      }
      doc.fillColor('#000');
      y += 13;
    }

    if (items.length === 0) {
      doc.fontSize(9).font('Helvetica').fillColor('#64748b')
        .text('No hay artículos exhibidos en el rango seleccionado.', 40, y + 6, { width: RIGHT - 40 });
      doc.fillColor('#000');
    }

    const range = doc.bufferedPageRange();
    for (let i = 0; i < range.count; i++) {
      doc.switchToPage(range.start + i);
      const oldBottom = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;
      doc.fontSize(8).font('Helvetica').fillColor('#64748b')
        .text(`Página ${i + 1} de ${range.count}`, 40, doc.page.height - 28, { align: 'center', width: doc.page.width - 80 });
      doc.fillColor('#000');
      doc.page.margins.bottom = oldBottom;
    }

    doc.end();
    return new Promise((resolve) => {
      const chunks: Buffer[] = [];
      doc.on('data', (c: Buffer) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
    });
  }

  // ==================== AUDITORIA DE "NO EXHIBIBLES" ====================

  buildNotExhibitableXlsx(items: NotExhibitableReportItem[], byUser: NotExhibitableUserStat[]): Buffer {
    const data = items.map((it) => ({
      'Código': it.code,
      'Ref. proveedor': it.supplierRef ?? '',
      'Artículo': it.name,
      'Categoría': it.categoryName ?? '',
      'Marca': it.brandName ?? '',
      'Ubicación almacén': it.warehouseLocation ?? '',
      'Existencia': it.totalStock,
      'Precio Detal USD': it.priceDetal,
      'Marcado por': it.notExhibitableByName ?? 'Sin registro',
      'Fecha marcado': it.notExhibitableAt ? this.fmtDate(new Date(it.notExhibitableAt)) : '—',
    }));

    const ws = XLSX.utils.json_to_sheet(data);
    ws['!cols'] = [
      { wch: 12 }, { wch: 16 }, { wch: 40 }, { wch: 20 }, { wch: 16 },
      { wch: 18 }, { wch: 11 }, { wch: 15 }, { wch: 22 }, { wch: 18 },
    ];
    if (data.length) ws['!autofilter'] = { ref: `A1:J${data.length + 1}` };

    const summaryRows = byUser.map((u) => ({
      'Exhibidor / Usuario': u.userName,
      'Artículos marcados': u.count,
      'Con existencia (>0)': u.inStockCount,
      'Sin existencia': u.count - u.inStockCount,
    }));
    const wsUsers = XLSX.utils.json_to_sheet(summaryRows);
    wsUsers['!cols'] = [{ wch: 26 }, { wch: 20 }, { wch: 20 }, { wch: 16 }];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'No exhibibles');
    XLSX.utils.book_append_sheet(wb, wsUsers, 'Por exhibidor');
    return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  }

  private drawNotExhibitableHeaderRow(doc: any, y: number): number {
    doc.rect(40, y - 2, RIGHT - 40, 15).fill('#0f172a');
    doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#ffffff');
    for (let i = 0; i < NOT_EXH_COLS.length; i++) {
      const c = NOT_EXH_COLS[i];
      const align = i === 4 || i === 5 ? 'right' : 'left';
      doc.text(c.label, c.x + 1, y + 1.5, { width: c.width - 2, align, lineBreak: false });
    }
    doc.fillColor('#000');
    return y + 17;
  }

  async buildNotExhibitablePdf(
    items: NotExhibitableReportItem[],
    meta: {
      byUser: NotExhibitableUserStat[];
      markedByName?: string;
      inStockOnly?: boolean;
      search?: string;
    },
  ): Promise<Buffer> {
    const config = await this.prisma.companyConfig.findFirst();
    const company = config?.companyName || 'Trinity ERP';

    const doc = new PDFDocument({
      size: 'LETTER',
      layout: 'portrait',
      margins: { top: 40, bottom: 40, left: 40, right: 40 },
      bufferPages: true,
    });

    doc.fontSize(15).font('Helvetica-Bold').fillColor('#000').text(company, 40, 40);
    doc.fontSize(12).font('Helvetica-Bold').text('Auditoría de Artículos "No Exhibibles"', 40, 58);

    const filtros: string[] = [];
    if (meta.markedByName) filtros.push(`Marcado por: ${meta.markedByName}`);
    if (meta.inStockOnly) filtros.push('Solo con existencia > 0');
    if (meta.search) filtros.push(`Búsqueda: "${meta.search}"`);
    if (filtros.length === 0) filtros.push('Todos los artículos marcados como no exhibibles');

    doc.fontSize(8.5).font('Helvetica').fillColor('#334155');
    doc.text(filtros.join('   |   '), 40, 76, { width: RIGHT - 40 });

    const topUsers = meta.byUser
      .slice(0, 6)
      .map((u) => `${u.userName}: ${u.count}`)
      .join('  ·  ');
    doc.text(
      `Total: ${items.length} artículos${topUsers ? `   |   Por usuario: ${topUsers}` : ''}`,
      40,
      91,
      { width: RIGHT - 40 },
    );
    doc.text(
      `Generado: ${new Date().toLocaleString('es-VE', { timeZone: 'America/Caracas' })}`,
      40,
      104,
      { width: RIGHT - 40 },
    );
    doc.fillColor('#000');
    doc.moveTo(40, 117).lineTo(RIGHT, 117).stroke('#94a3b8');

    let y = 124;
    y = this.drawNotExhibitableHeaderRow(doc, y);
    doc.fontSize(7.4).font('Helvetica');

    for (const it of items) {
      if (y > doc.page.height - doc.page.margins.bottom - 24) {
        doc.addPage();
        y = 40;
        y = this.drawNotExhibitableHeaderRow(doc, y);
        doc.fontSize(7.4).font('Helvetica');
      }

      const dateStr = it.notExhibitableAt
        ? new Date(it.notExhibitableAt).toLocaleDateString('es-VE', {
            timeZone: 'America/Caracas',
            day: '2-digit',
            month: '2-digit',
            year: '2-digit',
          })
        : '—';

      const values = [
        it.code,
        it.name,
        it.categoryName || '—',
        it.warehouseLocation || '—',
        String(it.totalStock),
        `$${it.priceDetal.toFixed(2)}`,
        it.notExhibitableByName || 'Sin reg.',
        dateStr,
      ];

      for (let i = 0; i < NOT_EXH_COLS.length; i++) {
        const col = NOT_EXH_COLS[i];
        const align = i === 4 || i === 5 ? 'right' : 'left';
        doc.fillColor(i === 4 && it.totalStock > 0 ? '#059669' : '#1e293b');
        const text = this.fit(doc, values[i], col.width - 3);
        doc.text(text, col.x + 1, y, { width: col.width - 2, align, lineBreak: false });
      }
      doc.fillColor('#000');
      y += 13;
    }

    if (items.length === 0) {
      doc.fontSize(9).font('Helvetica').fillColor('#64748b')
        .text('No hay artículos marcados como no exhibibles con los filtros seleccionados.', 40, y + 6, { width: RIGHT - 40 });
      doc.fillColor('#000');
    }

    const range = doc.bufferedPageRange();
    for (let i = 0; i < range.count; i++) {
      doc.switchToPage(range.start + i);
      const oldBottom = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;
      doc.fontSize(8).font('Helvetica').fillColor('#64748b')
        .text(`Página ${i + 1} de ${range.count}`, 40, doc.page.height - 28, { align: 'center', width: doc.page.width - 80 });
      doc.fillColor('#000');
      doc.page.margins.bottom = oldBottom;
    }

    doc.end();
    return new Promise((resolve) => {
      const chunks: Buffer[] = [];
      doc.on('data', (c: Buffer) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
    });
  }
}
