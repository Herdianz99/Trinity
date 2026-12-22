import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import * as PDFDocument from 'pdfkit';

type AlertItem = {
  productCode: string;
  productName: string;
  supplierRef: string;
  currentStock: number;
  minStock: number;
  periodSales: number;
  daysSinceEntry: number;
  daysOfInventory: number;
  lastEntryDate: string;
  outOfStockDate: string | null;
  daysOutOfStock: number | null;
  costoConBrechaUsd: number;
  inventoryValueBregaUsd: number;
  inTransit?: {
    orderCount: number;
    totalQtyOrdered: number;
    oldestOrderedAt: string;
    daysInTransit: number;
    isOverdue: boolean;
    supplierName: string;
    observation: string | null;
  } | null;
  alerts: {
    agotado: boolean;
    agotadoSinPedir?: boolean;
    enTransito?: boolean;
    negativo: boolean;
    bajoMinimo: boolean;
    sinRotacion: string | null;
    exceso: boolean;
  };
};

const REPORT_TITLES: Record<string, string> = {
  agotados: 'Articulos Agotados (Sin Pedir)',
  'en-transito': 'Articulos Agotados en Transito',
  negativos: 'Articulos en Negativo (Sobrevendidos)',
  'bajo-minimo': 'Articulos Bajo Minimo',
  'sin-rotacion': 'Articulos Sin Rotacion',
  exceso: 'Exceso de Stock',
  todos: 'Alertas de Inventario',
};

const NIVEL_LABEL: Record<string, string> = {
  RECIEN_INGRESADO: 'Recien ingresado',
  NUEVO_SIN_ROTACION: 'Nuevo sin rotacion',
  STOCK_MUERTO: 'Stock muerto',
};

@Injectable()
export class InventoryAlertsPdfService {
  constructor(private readonly prisma: PrismaService) {}

  private async getCompanyName(): Promise<string> {
    const config = await this.prisma.companyConfig.findFirst();
    return config?.companyName || 'Trinity ERP';
  }

  private fmtDate(iso: string): string {
    return new Date(iso).toLocaleDateString('es-VE');
  }

  private fmtUsd(n: number): string {
    return (n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  async generate(report: string, items: AlertItem[], period: string): Promise<Buffer> {
    const company = await this.getCompanyName();
    const title = REPORT_TITLES[report] || 'Alertas de Inventario';
    const doc = new PDFDocument({ size: 'LETTER', layout: 'portrait', margins: { top: 40, bottom: 40, left: 40, right: 40 }, bufferPages: true });

    // Header
    const showTransit = report === 'en-transito';
    const overdueCount = showTransit ? items.filter((i) => i.inTransit?.isOverdue).length : 0;
    doc.fontSize(16).font('Helvetica-Bold').text(company, 40, 40);
    doc.fontSize(12).font('Helvetica-Bold').text(title, 40, 60);
    doc.fontSize(9).font('Helvetica').text(
      showTransit
        ? (period || 'Todos los proveedores')
        : (period ? `Periodo (ventas / exceso): ${period}` : ''),
      40,
      76,
    );
    const countLine = showTransit
      ? `Generado: ${new Date().toLocaleDateString('es-VE')}  |  ${items.length} articulos  |  ${overdueCount} con +30 dias`
      : `Generado: ${new Date().toLocaleDateString('es-VE')}  |  ${items.length} articulos`;
    doc.text(countLine, 40, 88);
    doc.moveTo(40, 104).lineTo(doc.page.width - 40, 104).stroke('#94a3b8');

    // El valor del stock parado (costo + brecha) solo aplica a Exceso y Sin rotacion.
    const showValor = report === 'exceso' || report === 'sin-rotacion';
    // En Agotados/Negativos, las columnas de fecha muestran "cuando quedo agotado".
    const showOutOfStock = report === 'agotados' || report === 'negativos';

    // Carta vertical: ancho util ~532 (x de 40 a 572).
    const columns = showTransit
      ? [
          { label: 'Codigo / Ref.', x: 40, width: 78 },
          { label: 'Producto', x: 120, width: 136 },
          { label: 'Proveedor', x: 258, width: 84 },
          { label: 'Stock', x: 344, width: 28, align: 'right' as const },
          { label: 'Ped.', x: 374, width: 32, align: 'right' as const },
          { label: 'Fecha ped.', x: 410, width: 54 },
          { label: 'Dias', x: 466, width: 30, align: 'right' as const },
          { label: 'Observacion', x: 500, width: 72 },
        ]
      : showValor
      ? [
          { label: 'Codigo / Ref.', x: 40, width: 84 },
          { label: 'Producto', x: 126, width: 118 },
          { label: 'Stock', x: 246, width: 30, align: 'right' as const },
          { label: 'Min', x: 278, width: 26, align: 'right' as const },
          { label: 'Ventas', x: 306, width: 32, align: 'right' as const },
          { label: 'Ult. entrada', x: 340, width: 58 },
          { label: 'Dias', x: 400, width: 22, align: 'right' as const },
          { label: 'Costo+br.', x: 424, width: 44, align: 'right' as const },
          { label: 'Valor', x: 470, width: 50, align: 'right' as const },
          { label: 'Estado', x: 522, width: 50 },
        ]
      : [
          { label: 'Codigo / Ref.', x: 40, width: 90 },
          { label: 'Producto', x: 132, width: 146 },
          { label: 'Stock', x: 280, width: 36, align: 'right' as const },
          { label: 'Min', x: 318, width: 30, align: 'right' as const },
          { label: 'Ventas', x: 350, width: 40, align: 'right' as const },
          { label: showOutOfStock ? 'Agotado' : 'Ult. entrada', x: 392, width: 66 },
          { label: showOutOfStock ? 'D. agot.' : 'Dias', x: 460, width: 26, align: 'right' as const },
          { label: 'Estado', x: 488, width: 84 },
        ];

    let y = 114;
    doc.fontSize(8).font('Helvetica-Bold').fillColor('#334155');
    for (const c of columns) doc.text(c.label, c.x, y, { width: c.width, align: c.align });
    doc.fillColor('#000');
    y += 14;
    doc.moveTo(40, y).lineTo(doc.page.width - 40, y).stroke('#e2e8f0');
    y += 4;

    doc.fontSize(8).font('Helvetica');
    for (const it of items) {
      let estado = '';
      if (it.alerts.negativo) estado = it.alerts.enTransito ? 'Negativo (Trans.)' : 'Negativo';
      else if (it.alerts.enTransito) estado = `En transito (${it.inTransit?.daysInTransit ?? 0}d)`;
      else if (it.alerts.agotado) estado = 'Agotado';
      else if (it.alerts.sinRotacion) estado = NIVEL_LABEL[it.alerts.sinRotacion] || '';
      else if (it.alerts.exceso) estado = `Exceso (${it.daysOfInventory} d)`;
      else if (it.alerts.bajoMinimo) estado = 'Bajo minimo';

      const codigoCell = it.supplierRef ? `${it.productCode}\nRef: ${it.supplierRef}` : it.productCode;
      const values = showTransit
        ? [
            codigoCell,
            it.productName,
            it.inTransit?.supplierName || 'Sin proveedor',
            String(it.currentStock),
            it.inTransit
              ? (it.inTransit.orderCount > 1
                  ? `${it.inTransit.totalQtyOrdered}\n(${it.inTransit.orderCount} ped.)`
                  : String(it.inTransit.totalQtyOrdered))
              : '-',
            it.inTransit ? this.fmtDate(it.inTransit.oldestOrderedAt) : '-',
            it.inTransit ? `${it.inTransit.daysInTransit}d${it.inTransit.isOverdue ? ' !' : ''}` : '-',
            it.inTransit?.observation || '-',
          ]
        : showValor
        ? [
            codigoCell,
            it.productName,
            String(it.currentStock),
            String(it.minStock),
            String(it.periodSales),
            this.fmtDate(it.lastEntryDate),
            String(it.daysSinceEntry),
            this.fmtUsd(it.costoConBrechaUsd),
            this.fmtUsd(it.inventoryValueBregaUsd),
            estado,
          ]
        : [
            codigoCell,
            it.productName,
            String(it.currentStock),
            String(it.minStock),
            String(it.periodSales),
            showOutOfStock ? (it.outOfStockDate ? this.fmtDate(it.outOfStockDate) : '-') : this.fmtDate(it.lastEntryDate),
            showOutOfStock ? (it.daysOutOfStock != null ? String(it.daysOutOfStock) : '-') : String(it.daysSinceEntry),
            estado,
          ];

      // Altura real de la fila = la celda mas alta (el nombre/proveedor pueden ocupar 2+ lineas)
      let rowHeight = 12;
      for (let i = 0; i < columns.length; i++) {
        const h = doc.heightOfString(values[i] || '', { width: columns[i].width });
        if (h > rowHeight) rowHeight = h;
      }
      rowHeight += 4; // padding inferior

      if (y + rowHeight > doc.page.height - doc.page.margins.bottom) {
        doc.addPage();
        y = 40;
      }

      for (let i = 0; i < columns.length; i++) {
        const isOverdueDaysCell = showTransit && i === 6 && !!it.inTransit?.isOverdue;
        doc
          .font(isOverdueDaysCell ? 'Helvetica-Bold' : 'Helvetica')
          .fillColor(isOverdueDaysCell ? '#b91c1c' : '#1e293b')
          .text(values[i] || '', columns[i].x, y, { width: columns[i].width, align: columns[i].align, lineBreak: true });
      }
      doc.font('Helvetica').fillColor('#000');
      y += rowHeight;
    }

    // Total del valor parado (costo + brecha) para Exceso / Sin rotacion.
    if (showValor) {
      const total = items.reduce((s, it) => s + (it.inventoryValueBregaUsd || 0), 0);
      if (y + 24 > doc.page.height - doc.page.margins.bottom) {
        doc.addPage();
        y = 40;
      }
      y += 4;
      doc.moveTo(40, y).lineTo(doc.page.width - 40, y).stroke('#94a3b8');
      y += 6;
      const valorCol = columns[columns.length - 2]; // columna "Valor"
      doc.fontSize(9).font('Helvetica-Bold').fillColor('#b45309');
      doc.text('Valor total (con brecha):', 40, y, { width: valorCol.x - 40 - 6, align: 'right' });
      doc.text(`$${this.fmtUsd(total)}`, valorCol.x, y, { width: valorCol.width, align: 'right' });
      doc.fillColor('#000');
    }

    // Paginacion: "Pagina X de Y" centrada al pie de cada pagina.
    const range = doc.bufferedPageRange();
    for (let i = 0; i < range.count; i++) {
      doc.switchToPage(range.start + i);
      const oldBottom = doc.page.margins.bottom;
      doc.page.margins.bottom = 0; // evita que pdfkit agregue una pagina al escribir en el margen inferior
      doc
        .fontSize(8)
        .font('Helvetica')
        .fillColor('#64748b')
        .text(`Pagina ${i + 1} de ${range.count}`, 40, doc.page.height - 28, {
          align: 'center',
          width: doc.page.width - 80,
        });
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
