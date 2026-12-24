import { Injectable } from '@nestjs/common';
import * as PDFDocument from 'pdfkit';
import { PrismaService } from '../../prisma/prisma.service';
import { caracasParts } from '../../common/timezone';
import type {
  ArrivalType,
  RecentArrivalItem,
  RecentArrivalsFilter,
  RecentArrivalsSummary,
} from './recent-arrivals.rules';

const TYPE_LABEL: Record<ArrivalType, string> = {
  NEW: 'Nuevo',
  RESTOCKED_OUT: 'Volvio',
  RESTOCK: 'Reposicion',
};

const TYPE_COLOR: Record<ArrivalType, string> = {
  NEW: '#0284c7',          // sky-600
  RESTOCKED_OUT: '#d97706', // amber-600
  RESTOCK: '#475569',       // slate-600
};

@Injectable()
export class RecentArrivalsPdfService {
  constructor(private readonly prisma: PrismaService) {}

  private async getCompanyName(): Promise<string> {
    const config = await this.prisma.companyConfig.findFirst({ select: { companyName: true } });
    return config?.companyName || 'Trinity ERP';
  }

  private fmtDateYmd(ymd: string): string {
    const [y, m, d] = ymd.slice(0, 10).split('-');
    return y && m && d ? `${d}/${m}/${y}` : ymd;
  }

  private fmtIsoShortCaracas(iso: string): string {
    const { ymd } = caracasParts(new Date(iso));
    const [, m, d] = ymd.split('-');
    return `${d}/${m}`;
  }

  private fmtNowCaracas(): string {
    const now = new Date();
    const { ymd, hour } = caracasParts(now);
    const [y, m, d] = ymd.split('-');
    const min = String(now.getUTCMinutes()).padStart(2, '0');
    return `${d}/${m}/${y} ${String(hour).padStart(2, '0')}:${min}`;
  }

  private fmtUsd(n: number): string {
    return (n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  private fmtQty(n: number): string {
    const rounded = Math.round((n || 0) * 100) / 100;
    return rounded.toLocaleString('es-VE', { maximumFractionDigits: 2 });
  }

  private buildFilterDesc(filter: RecentArrivalsFilter, categoryName?: string): string {
    const parts: string[] = [];
    if (filter.type && filter.type !== 'ALL') {
      parts.push(`Tipo: ${TYPE_LABEL[filter.type]}`);
    }
    if (filter.exhibited === 'true') parts.push('Solo exhibidos');
    else if (filter.exhibited === 'false') parts.push('Solo sin exhibir');
    else if (filter.exhibited === 'not_exhibitable') parts.push('Solo no exhibibles');
    if (categoryName) parts.push(`Categoria: ${categoryName}`);
    if (filter.search?.trim()) parts.push(`Busqueda: "${filter.search.trim()}"`);
    return parts.length ? parts.join('  |  ') : 'Todos los articulos ingresados';
  }

  async generate(args: {
    from: string;
    to: string;
    filter: RecentArrivalsFilter;
    summary: RecentArrivalsSummary;
    items: RecentArrivalItem[];
    categoryName?: string;
  }): Promise<Buffer> {
    const company = await this.getCompanyName();
    const doc = new PDFDocument({
      size: 'LETTER',
      layout: 'portrait',
      margins: { top: 36, bottom: 38, left: 36, right: 36 },
      bufferPages: true,
    });

    const left = 36;
    const right = doc.page.width - 36; // 576
    const usableW = right - left;      // 540
    const bottomLimit = doc.page.height - 46;

    // Columnas exactas solicitadas (sin ubicacion ni costos):
    // Codigo | Producto | Tipo | Fecha | Stock | Precio $ | Exhibido
    const cols = [
      { label: 'Codigo', x: left, w: 66, align: 'left' as const },
      { label: 'Producto', x: left + 68, w: 222, align: 'left' as const },
      { label: 'Tipo', x: left + 292, w: 56, align: 'center' as const },
      { label: 'Fecha', x: left + 350, w: 38, align: 'center' as const },
      { label: 'Stock', x: left + 390, w: 42, align: 'right' as const },
      { label: 'Precio $', x: left + 434, w: 54, align: 'right' as const },
      { label: 'Exhibido', x: left + 490, w: 50, align: 'center' as const },
    ];

    // ── Cabecera pagina 1 ──
    doc.fontSize(14).font('Helvetica-Bold').fillColor('#0f172a').text(company, left, 36);
    doc.fontSize(11).font('Helvetica-Bold').fillColor('#1e293b')
      .text('Mercancia recien llegada (Ventas y Exhibicion)', left, 54);
    doc.fontSize(8.5).font('Helvetica').fillColor('#475569')
      .text(
        `Periodo: ${this.fmtDateYmd(args.from)} al ${this.fmtDateYmd(args.to)}   |   Generado: ${this.fmtNowCaracas()}`,
        left,
        70,
      );
    doc.fontSize(8).font('Helvetica').fillColor('#64748b')
      .text(`Filtros: ${this.buildFilterDesc(args.filter, args.categoryName)}`, left, 82);

    // Cinta resumen KPIs
    const s = args.summary;
    const barY = 96;
    doc.save().roundedRect(left, barY, usableW, 22, 4).fill('#f1f5f9').restore();
    doc.fontSize(7.6).font('Helvetica-Bold').fillColor('#0f172a').text(
      `Total: ${s.total}   |   Nuevos: ${s.nuevos}   |   Volvieron: ${s.volvieron}   |   Reposic.: ${s.reposiciones}   |   Exhib.: ${s.exhibidos}   |   Sin exhib.: ${s.sinExhibir}${s.noExhibibles > 0 ? `   |   No exh.: ${s.noExhibibles}` : ''}`,
      left + 8,
      barY + 7,
      { width: usableW - 16, align: 'center' },
    );

    const drawTableHeader = (yPos: number): number => {
      doc.save().rect(left, yPos, usableW, 15).fill('#1e293b').restore();
      doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#f8fafc');
      for (const c of cols) {
        doc.text(c.label, c.x + 2, yPos + 4, { width: c.w - 4, align: c.align, lineBreak: false });
      }
      doc.fillColor('#0f172a');
      return yPos + 17;
    };

    let y = drawTableHeader(barY + 28);

    if (args.items.length === 0) {
      doc.fontSize(10).font('Helvetica').fillColor('#64748b')
        .text('No hay articulos que coincidan con los filtros en este periodo.', left, y + 20, {
          width: usableW,
          align: 'center',
        });
    } else {
      // Agrupar por categoria (los items ya vienen ordenados por categoria)
      const groups = new Map<string, RecentArrivalItem[]>();
      for (const it of args.items) {
        const list = groups.get(it.categoryName);
        if (list) list.push(it);
        else groups.set(it.categoryName, [it]);
      }

      for (const [catName, list] of groups.entries()) {
        // Evitar titulo de categoria huerfano al final de la pagina
        if (y + 34 > bottomLimit) {
          doc.addPage();
          y = drawTableHeader(36);
        }

        const catNotExh = list.filter((x) => !x.isExhibited && !x.notExhibitable).length;
        doc.save().rect(left, y, usableW, 15).fill('#e2e8f0').restore();
        doc.fontSize(8).font('Helvetica-Bold').fillColor('#0f172a')
          .text(
            `${catName}  (${list.length} art.${catNotExh > 0 ? ` · ${catNotExh} sin exhibir` : ''})`,
            left + 5,
            y + 3.5,
            { width: usableW - 10, lineBreak: false },
          );
        y += 16;

        let zebra = false;
        for (const it of list) {
          doc.fontSize(7.5).font('Helvetica');
          const nameH = doc.heightOfString(it.name, { width: cols[1].w - 4 });
          const rowH = Math.max(14, Math.min(28, nameH + 4));

          if (y + rowH > bottomLimit) {
            doc.addPage();
            y = drawTableHeader(36);
            doc.save().rect(left, y, usableW, 14).fill('#f1f5f9').restore();
            doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#334155')
              .text(`${catName} (cont.)`, left + 5, y + 3, { width: usableW - 10, lineBreak: false });
            y += 15;
            zebra = false;
          }

          if (zebra) {
            doc.save().rect(left, y, usableW, rowH).fill('#f8fafc').restore();
          }
          zebra = !zebra;

          const textY = y + 3;
          doc.fontSize(7.5).font('Helvetica').fillColor('#334155')
            .text(it.code, cols[0].x + 2, textY, { width: cols[0].w - 4, lineBreak: false });

          doc.fontSize(7.5).font('Helvetica').fillColor('#0f172a')
            .text(it.name, cols[1].x + 2, textY, { width: cols[1].w - 4, height: rowH - 2, ellipsis: true });

          doc.fontSize(7.2).font('Helvetica-Bold').fillColor(TYPE_COLOR[it.arrivalType])
            .text(TYPE_LABEL[it.arrivalType], cols[2].x + 2, textY, { width: cols[2].w - 4, align: 'center', lineBreak: false });

          doc.fontSize(7.5).font('Helvetica').fillColor('#475569')
            .text(this.fmtIsoShortCaracas(it.lastEntryAt), cols[3].x + 2, textY, { width: cols[3].w - 4, align: 'center', lineBreak: false });

          doc.fontSize(7.5).font('Helvetica').fillColor(it.currentStock > 0 ? '#0f172a' : '#dc2626')
            .text(this.fmtQty(it.currentStock), cols[4].x + 2, textY, { width: cols[4].w - 4, align: 'right', lineBreak: false });

          doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#0f172a')
            .text(`$${this.fmtUsd(it.priceDetal)}`, cols[5].x + 2, textY, { width: cols[5].w - 4, align: 'right', lineBreak: false });

          if (it.isExhibited) {
            doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#059669')
              .text('Si', cols[6].x + 2, textY, { width: cols[6].w - 4, align: 'center', lineBreak: false });
          } else if (it.notExhibitable) {
            doc.fontSize(6.8).font('Helvetica-Bold').fillColor('#b45309')
              .text('NO EXH.', cols[6].x + 2, textY + 0.5, { width: cols[6].w - 4, align: 'center', lineBreak: false });
          } else {
            doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#dc2626')
              .text('NO', cols[6].x + 2, textY, { width: cols[6].w - 4, align: 'center', lineBreak: false });
          }

          doc.moveTo(left, y + rowH).lineTo(right, y + rowH).lineWidth(0.3).stroke('#e2e8f0');
          y += rowH;
        }
        y += 5;
      }
    }

    // Pie de pagina con numeracion
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      doc.fontSize(7.5).font('Helvetica').fillColor('#64748b').text(
        `Pagina ${i + 1} de ${range.count}`,
        left,
        doc.page.height - 26,
        { width: usableW, align: 'right' },
      );
    }

    return new Promise((resolve, reject) => {
      const chunks: Buffer[] = [];
      doc.on('data', (c: Buffer) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      doc.end();
    });
  }
}
