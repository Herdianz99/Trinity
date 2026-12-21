import { Injectable } from '@nestjs/common';
import * as PDFDocument from 'pdfkit';
import * as XLSX from 'xlsx';

const STATUS_LABEL: Record<string, string> = {
  IN_REVIEW: 'En revisión',
  CERTIFIED_OK: 'Certificada OK',
  CERTIFIED_ISSUE: 'Certificada c/novedad',
  ENTERED: 'Ingresada',
  CANCELLED: 'Anulada',
};

const CLAIM_LABEL: Record<string, string> = {
  NONE: '—',
  OPEN: 'Abierto',
  RESOLVED: 'Resuelto',
};

function fmtCaracas(d?: Date | string | null): string {
  if (!d) return '—';
  return new Date(d).toLocaleString('es-VE', {
    timeZone: 'America/Caracas',
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function fmtNum(n?: number | null, suffix = ''): string {
  if (n === null || n === undefined) return '—';
  return `${n.toFixed(1)}${suffix}`;
}

@Injectable()
export class PurchaseReceptionsReportService {
  buildPerformanceXlsx(report: any): Buffer {
    const wb = XLSX.utils.book_new();
    const { kpis, slaConfig, period, companyName } = report;

    // Hoja 1: Resumen KPIs + por usuario
    const summaryRows: any[][] = [
      [`${companyName} — Rendimiento Control de Recepción`],
      [`Período: ${period.from} al ${period.to} | Metas: Almacén <= ${slaConfig.warehouseCertSlaHours}h, Compras <= ${slaConfig.purchaseEntrySlaHours}h`],
      [],
      ['Métrica', 'Valor'],
      ['Total recepciones válidas', kpis.totalReceptions],
      ['Almacén — Certificadas', kpis.warehouse.certifiedCount],
      ['Almacén — En revisión actual', kpis.warehouse.inReviewCount],
      ['Almacén — Tiempo promedio (h)', kpis.warehouse.avgHours ?? '—'],
      ['Almacén — % Cumplimiento plazo', kpis.warehouse.compliancePct !== null ? `${kpis.warehouse.compliancePct}%` : '—'],
      ['Almacén — Vencidas (> meta)', kpis.warehouse.overdueCount],
      ['Compras — Ingresadas', kpis.purchase.enteredCount],
      ['Compras — Pendientes de ingreso', kpis.purchase.pendingEntryCount],
      ['Compras — Tiempo promedio (h)', kpis.purchase.avgHours ?? '—'],
      ['Compras — % Cumplimiento plazo', kpis.purchase.compliancePct !== null ? `${kpis.purchase.compliancePct}%` : '—'],
      ['Compras — Atrasadas (> meta)', kpis.purchase.overdueCount],
      ['Lead Time Total interno prom. (h)', kpis.totalLeadTimeAvgHours ?? '—'],
      ['Entregas con novedad', `${kpis.claims.withIssueCount} (${kpis.claims.issueRatePct}%)`],
      ['Reclamos abiertos', kpis.claims.openCount],
      ['Reclamos resueltos', kpis.claims.resolvedCount],
      ['Tiempo prom. resolución reclamo (h)', kpis.claims.avgResolutionHours ?? '—'],
      [],
      ['ALMACÉN — POR USUARIO'],
      ['Usuario', 'Certificadas', 'Prom. (h)', 'A tiempo', 'Vencidas', '% Cumplimiento', 'Novedades'],
      ...(report.byWarehouseUser || []).map((u: any) => [
        u.userName,
        u.certifiedCount,
        u.avgHours,
        u.metSlaCount,
        u.overdueCount,
        `${u.compliancePct}%`,
        u.issueCount,
      ]),
      [],
      ['COMPRAS — POR USUARIO'],
      ['Usuario', 'Ingresadas', 'Prom. (h)', 'A tiempo', 'Atrasadas', '% Cumplimiento'],
      ...(report.byBuyerUser || []).map((u: any) => [
        u.userName,
        u.enteredCount,
        u.avgHours,
        u.metSlaCount,
        u.overdueCount,
        `${u.compliancePct}%`,
      ]),
    ];

    const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
    wsSummary['!cols'] = [
      { wch: 36 },
      { wch: 16 },
      { wch: 12 },
      { wch: 12 },
      { wch: 12 },
      { wch: 16 },
      { wch: 12 },
    ];
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Resumen KPIs');

    // Hoja 2: Detalle Recepciones
    const detailHeader = [
      'Recepción',
      'Estado',
      'Proveedor',
      'N° Factura Prov.',
      'Llegada (Caracas)',
      'Recibió',
      'Certificación',
      'Certificó',
      'T. Almacén (h)',
      'Plazo Almacén',
      'Novedades',
      'Reclamo',
      'Factura Trinity',
      'Ingreso (Caracas)',
      'Ingresó',
      'T. Compras (h)',
      'Plazo Compras',
      'T. Total (h)',
      'Entrega Prov. (días)',
    ];
    const detailRows = (report.details || []).map((r: any) => [
      r.number,
      STATUS_LABEL[r.status] || r.status,
      r.supplier?.name || '',
      r.supplierInvoiceNumber || '',
      fmtCaracas(r.arrivedAt),
      r.receivedBy?.name || '',
      fmtCaracas(r.certifiedAt),
      r.certifiedBy?.name || '',
      r.metrics?.warehouseHours ?? '',
      r.metrics?.warehouseMetSla ? 'OK' : 'VENCIDO',
      (r.issueTypes || []).join(', '),
      CLAIM_LABEL[r.claimStatus] || r.claimStatus,
      r.purchaseOrder?.number || '',
      fmtCaracas(r.enteredAt),
      r.enteredBy?.name || '',
      r.metrics?.purchaseHours ?? '',
      r.metrics?.purchaseMetSla === null
        ? ''
        : r.metrics?.purchaseMetSla
          ? 'OK'
          : 'ATRASADO',
      r.metrics?.totalHours ?? '',
      r.supplierLeadDays ?? '',
    ]);
    const wsDetail = XLSX.utils.aoa_to_sheet([detailHeader, ...detailRows]);
    wsDetail['!autofilter'] = {
      ref: `A1:S${Math.max(1, detailRows.length + 1)}`,
    };
    wsDetail['!cols'] = [
      { wch: 12 },
      { wch: 20 },
      { wch: 28 },
      { wch: 16 },
      { wch: 18 },
      { wch: 18 },
      { wch: 18 },
      { wch: 18 },
      { wch: 14 },
      { wch: 12 },
      { wch: 22 },
      { wch: 12 },
      { wch: 14 },
      { wch: 18 },
      { wch: 18 },
      { wch: 14 },
      { wch: 12 },
      { wch: 12 },
      { wch: 16 },
    ];
    XLSX.utils.book_append_sheet(wb, wsDetail, 'Detalle Recepciones');

    // Hoja 3: Por Proveedor
    const supHeader = [
      'Proveedor',
      'Recepciones',
      'Con novedad',
      '% Novedad',
      'Reclamos abiertos',
      'Entrega prom. desde pedido (días)',
    ];
    const supRows = (report.bySupplier || []).map((s: any) => [
      s.supplierName,
      s.totalReceptions,
      s.withIssueCount,
      `${s.issueRatePct}%`,
      s.openClaimsCount,
      s.avgSupplierLeadDays ?? '—',
    ]);
    const wsSup = XLSX.utils.aoa_to_sheet([supHeader, ...supRows]);
    wsSup['!autofilter'] = { ref: `A1:F${Math.max(1, supRows.length + 1)}` };
    wsSup['!cols'] = [
      { wch: 32 },
      { wch: 14 },
      { wch: 14 },
      { wch: 12 },
      { wch: 18 },
      { wch: 30 },
    ];
    XLSX.utils.book_append_sheet(wb, wsSup, 'Por Proveedor');

    return Buffer.from(XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));
  }

  buildPerformancePdf(report: any): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'LETTER', margin: 40 });
      const chunks: Buffer[] = [];
      doc.on('data', (c: Buffer) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const { kpis, slaConfig, period, companyName } = report;

      // Encabezado
      doc.rect(0, 0, 612, 74).fill('#0f172a');
      doc
        .fillColor('#ffffff')
        .font('Helvetica-Bold')
        .fontSize(15)
        .text(`${companyName} — Rendimiento Control de Recepción`, 40, 20);
      doc
        .fillColor('#cbd5e1')
        .font('Helvetica')
        .fontSize(9.5)
        .text(
          `Período: ${period.from} al ${period.to}  ·  Metas: Almacén <= ${slaConfig.warehouseCertSlaHours}h | Compras <= ${slaConfig.purchaseEntrySlaHours}h  ·  Generado: ${fmtCaracas(new Date())}`,
          40,
          44,
        );

      let y = 92;

      // 4 cajas KPI
      const cards = [
        {
          title: 'ALMACÉN (CERTIFICACIÓN)',
          big: fmtNum(kpis.warehouse.avgHours, 'h'),
          sub: `Cumpl.: ${fmtNum(kpis.warehouse.compliancePct, '%')} · Vencidas: ${kpis.warehouse.overdueCount}`,
        },
        {
          title: 'COMPRAS (INGRESO FC)',
          big: fmtNum(kpis.purchase.avgHours, 'h'),
          sub: `Cumpl.: ${fmtNum(kpis.purchase.compliancePct, '%')} · Atrasadas: ${kpis.purchase.overdueCount}`,
        },
        {
          title: 'LEAD TIME INTERNO',
          big: fmtNum(kpis.totalLeadTimeAvgHours, 'h'),
          sub: `Total recepciones: ${kpis.totalReceptions} (${kpis.purchase.enteredCount} ingresadas)`,
        },
        {
          title: 'NOVEDADES / RECLAMOS',
          big: `${kpis.claims.issueRatePct}%`,
          sub: `Abiertos: ${kpis.claims.openCount} · Resueltos: ${kpis.claims.resolvedCount}`,
        },
      ];

      const cardW = 127;
      cards.forEach((c, idx) => {
        const x = 40 + idx * (cardW + 8);
        doc.roundedRect(x, y, cardW, 56, 5).fillAndStroke('#f8fafc', '#cbd5e1');
        doc.fillColor('#475569').font('Helvetica-Bold').fontSize(7).text(c.title, x + 8, y + 8, { width: cardW - 16 });
        doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(14).text(c.big, x + 8, y + 20, { width: cardW - 16 });
        doc.fillColor('#64748b').font('Helvetica').fontSize(7).text(c.sub, x + 8, y + 39, { width: cardW - 16 });
      });

      y += 74;

      const ensureSpace = (needed: number) => {
        if (y + needed > 740) {
          doc.addPage();
          y = 44;
        }
      };

      const drawSectionTitle = (title: string) => {
        ensureSpace(34);
        doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(10.5).text(title, 40, y);
        y += 16;
      };

      // Tabla Almacén por usuario
      drawSectionTitle('Desempeño Almacén por usuario');
      doc.rect(40, y, 532, 16).fill('#e2e8f0');
      doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(8);
      doc.text('Usuario', 46, y + 4);
      doc.text('Certif.', 220, y + 4);
      doc.text('Prom. (h)', 275, y + 4);
      doc.text('A tiempo', 340, y + 4);
      doc.text('Vencidas', 405, y + 4);
      doc.text('Cumpl.', 465, y + 4);
      doc.text('Noved.', 525, y + 4);
      y += 18;

      if (!report.byWarehouseUser?.length) {
        doc.fillColor('#64748b').font('Helvetica').fontSize(8).text('Sin certificaciones en el período.', 46, y + 2);
        y += 16;
      } else {
        for (const u of report.byWarehouseUser) {
          ensureSpace(16);
          doc.fillColor('#1e293b').font('Helvetica').fontSize(8);
          doc.text(u.userName, 46, y, { width: 170, ellipsis: true });
          doc.text(String(u.certifiedCount), 220, y);
          doc.text(`${u.avgHours}h`, 275, y);
          doc.text(String(u.metSlaCount), 340, y);
          doc.text(String(u.overdueCount), 405, y);
          doc.text(`${u.compliancePct}%`, 465, y);
          doc.text(String(u.issueCount), 525, y);
          y += 14;
        }
      }

      y += 10;

      // Tabla Compras por usuario
      drawSectionTitle('Desempeño Compras por usuario');
      doc.rect(40, y, 532, 16).fill('#e2e8f0');
      doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(8);
      doc.text('Usuario', 46, y + 4);
      doc.text('Ingresadas', 240, y + 4);
      doc.text('Prom. (h)', 315, y + 4);
      doc.text('A tiempo', 385, y + 4);
      doc.text('Atrasadas', 450, y + 4);
      doc.text('Cumpl.', 520, y + 4);
      y += 18;

      if (!report.byBuyerUser?.length) {
        doc.fillColor('#64748b').font('Helvetica').fontSize(8).text('Sin facturas ingresadas en el período.', 46, y + 2);
        y += 16;
      } else {
        for (const u of report.byBuyerUser) {
          ensureSpace(16);
          doc.fillColor('#1e293b').font('Helvetica').fontSize(8);
          doc.text(u.userName, 46, y, { width: 185, ellipsis: true });
          doc.text(String(u.enteredCount), 240, y);
          doc.text(`${u.avgHours}h`, 315, y);
          doc.text(String(u.metSlaCount), 385, y);
          doc.text(String(u.overdueCount), 450, y);
          doc.text(`${u.compliancePct}%`, 520, y);
          y += 14;
        }
      }

      y += 10;

      // Alertas: vencidas o reclamos abiertos
      const alertsList = (report.details || []).filter(
        (r: any) =>
          !r.metrics?.warehouseMetSla ||
          r.metrics?.purchaseMetSla === false ||
          r.claimStatus === 'OPEN',
      );
      drawSectionTitle(`Recepciones vencidas o con reclamo abierto (${alertsList.length})`);
      doc.rect(40, y, 532, 16).fill('#fee2e2');
      doc.fillColor('#7f1d1d').font('Helvetica-Bold').fontSize(7.5);
      doc.text('RCP', 46, y + 4);
      doc.text('Proveedor', 102, y + 4);
      doc.text('Estado', 265, y + 4);
      doc.text('Almacén', 355, y + 4);
      doc.text('Compras', 415, y + 4);
      doc.text('Reclamo / Novedad', 470, y + 4);
      y += 18;

      if (alertsList.length === 0) {
        doc.fillColor('#166534').font('Helvetica').fontSize(8).text('Excelente: sin recepciones vencidas ni reclamos abiertos en el período.', 46, y + 2);
      } else {
        for (const r of alertsList.slice(0, 40)) {
          ensureSpace(15);
          doc.fillColor('#1e293b').font('Helvetica').fontSize(7.5);
          doc.text(r.number, 46, y);
          doc.text(r.supplier?.name || '', 102, y, { width: 158, ellipsis: true });
          doc.text(STATUS_LABEL[r.status] || r.status, 265, y, { width: 85, ellipsis: true });
          doc.text(`${r.metrics?.warehouseHours ?? 0}h`, 355, y);
          doc.text(r.metrics?.purchaseHours !== null ? `${r.metrics.purchaseHours}h` : '—', 415, y);
          const issueText =
            r.claimStatus === 'OPEN'
              ? `ABIERTO (${(r.issueTypes || []).join('/')})`
              : (r.issueTypes || []).join('/') || '—';
          doc.text(issueText, 470, y, { width: 100, ellipsis: true });
          y += 14;
        }
      }

      doc.end();
    });
  }
}
