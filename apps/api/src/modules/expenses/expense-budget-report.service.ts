import { Injectable } from '@nestjs/common';
import * as PDFDocument from 'pdfkit';
import * as XLSX from 'xlsx';
import { PrismaService } from '../../prisma/prisma.service';
import { ExpenseBudgetService } from './expense-budget.service';

const MONTHS_ES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

function formatYearMonth(ym: string): string {
  const [y, m] = ym.split('-');
  return `${MONTHS_ES[Number(m) - 1] || m} ${y}`;
}

function fmtUsd(n: number): string {
  return `$${(Number.isFinite(n) ? n : 0).toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtPct(n: number): string {
  return `${(Number.isFinite(n) ? n : 0).toLocaleString('es-VE', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  })}%`;
}

const ALERT_LABELS: Record<string, string> = {
  OK: 'Dentro del presupuesto',
  NEAR_BUDGET: 'Cerca del limite (>= 80%)',
  OVER_BUDGET: 'ALERTA 1: Presupuesto de gastos excedido',
  OVER_PROFIT: 'ALERTA 2 CRITICA: Ganancia del mes anterior agotada',
};

const CAT_STATUS_LABELS: Record<string, string> = {
  OK: 'OK',
  WARNING: 'Alerta >=80%',
  EXCEEDED: 'Excedida',
};

@Injectable()
export class ExpenseBudgetReportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly budgetService: ExpenseBudgetService,
  ) {}

  async generatePdf(month?: string): Promise<Buffer> {
    const [view, config] = await Promise.all([
      this.budgetService.getMonthBudget(month),
      this.prisma.companyConfig.findUnique({ where: { id: 'singleton' }, select: { companyName: true, rif: true } }),
    ]);

    const b = view.budget;
    const companyName = config?.companyName || 'Trinity ERP';
    const monthLabel = formatYearMonth(b.yearMonth);
    const prevLabel = formatYearMonth(b.prevYearMonth);
    const generatedAt = new Intl.DateTimeFormat('es-VE', {
      timeZone: 'America/Caracas',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date());

    return new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ size: 'LETTER', margin: 36, bufferPages: true });
      const chunks: Buffer[] = [];
      doc.on('data', (c: Buffer) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      const left = 36;
      const right = doc.page.width - 36;
      const width = right - left;
      let y = 36;

      // Header
      doc.font('Helvetica-Bold').fontSize(14).fillColor('#0f172a').text(companyName, left, y);
      doc.font('Helvetica').fontSize(8.5).fillColor('#475569').text(
        `Generado: ${generatedAt} (Caracas)`,
        left,
        y + 3,
        { width, align: 'right' },
      );
      y += 18;
      doc.font('Helvetica-Bold').fontSize(12).fillColor('#0f766e').text(
        `Control de Presupuesto Mensual de Gastos — ${monthLabel}`,
        left,
        y,
      );
      y += 15;
      doc.font('Helvetica').fontSize(8.5).fillColor('#475569').text(
        `Base: ${prevLabel} · Modo: ${view.isLocked ? `Fijado${view.lockedByName ? ` por ${view.lockedByName}` : ''}` : 'Automatico en vivo'}${b.manualBudgetUsd !== null ? ' (Presupuesto manual)' : ''}`,
        left,
        y,
      );
      y += 16;

      // Status banner
      const bannerColor =
        b.alertLevel === 'OVER_PROFIT'
          ? '#b91c1c'
          : b.alertLevel === 'OVER_BUDGET'
          ? '#c2410c'
          : b.alertLevel === 'NEAR_BUDGET'
          ? '#b45309'
          : '#047857';
      const bannerBg =
        b.alertLevel === 'OVER_PROFIT'
          ? '#fee2e2'
          : b.alertLevel === 'OVER_BUDGET'
          ? '#ffedd5'
          : b.alertLevel === 'NEAR_BUDGET'
          ? '#fef3c7'
          : '#d1fae5';

      doc.save().roundedRect(left, y, width, 26, 4).fill(bannerBg).restore();
      doc.font('Helvetica-Bold').fontSize(9.5).fillColor(bannerColor).text(
        `${ALERT_LABELS[b.alertLevel] || b.alertLevel}  ·  Consumido: ${fmtUsd(b.spentUsd)} (${fmtPct(b.usedBudgetPct)} del presupuesto / ${fmtPct(b.usedProfitPct)} de ganancia ant.)`,
        left + 10,
        y + 8,
        { width: width - 20 },
      );
      y += 34;

      // 4 KPI formula boxes
      const gap = 8;
      const boxW = (width - gap * 3) / 4;
      const cards = [
        { title: `Ventas netas (${prevLabel})`, value: fmtUsd(b.prevNetSalesUsd), sub: `Base crecimiento` },
        { title: `Crecimiento (${fmtPct(b.growthPct)})`, value: fmtUsd(b.growthReserveUsd), sub: `Remanente: ${fmtUsd(b.growthRemainingUsd)}` },
        { title: `Ganancia (${prevLabel})`, value: fmtUsd(b.profitCeilingUsd), sub: `Techo Alerta 2` },
        { title: `Presupuesto gastos`, value: fmtUsd(b.budgetUsd), sub: b.overBudgetUsd > 0 ? `Excedido: ${fmtUsd(b.overBudgetUsd)}` : `Disponible: ${fmtUsd(b.remainingBudgetUsd)}` },
      ];
      cards.forEach((c, idx) => {
        const x = left + idx * (boxW + gap);
        doc.save().roundedRect(x, y, boxW, 48, 4).fillAndStroke('#f8fafc', '#cbd5e1').restore();
        doc.font('Helvetica').fontSize(7.5).fillColor('#475569').text(c.title, x + 7, y + 7, { width: boxW - 14 });
        doc.font('Helvetica-Bold').fontSize(11).fillColor('#0f172a').text(c.value, x + 7, y + 19, { width: boxW - 14 });
        doc.font('Helvetica').fontSize(7.5).fillColor('#64748b').text(c.sub, x + 7, y + 34, { width: boxW - 14 });
      });
      y += 58;

      if (b.excludedSpentUsd > 0) {
        doc.font('Helvetica').fontSize(8).fillColor('#475569').text(
          `Gastos excluidos del presupuesto en ${monthLabel}: ${fmtUsd(b.excludedSpentUsd)} (${b.excludedExpenseCount} reg.) · Total general con excluidos: ${fmtUsd(b.totalWithExcludedUsd)}`,
          left,
          y,
        );
        y += 14;
      }

      // Table header
      const cols = {
        name: { x: left, w: 185 },
        pct: { x: left + 188, w: 46 },
        alloc: { x: left + 236, w: 76 },
        spent: { x: left + 314, w: 76 },
        diff: { x: left + 392, w: 76 },
        used: { x: left + 470, w: 70 },
      };

      const drawTableHeader = () => {
        doc.save().rect(left, y, width, 18).fill('#0f172a').restore();
        doc.font('Helvetica-Bold').fontSize(8).fillColor('#ffffff');
        doc.text('Categoría', cols.name.x + 4, y + 5, { width: cols.name.w - 4 });
        doc.text('%', cols.pct.x, y + 5, { width: cols.pct.w, align: 'right' });
        doc.text('Presupuesto', cols.alloc.x, y + 5, { width: cols.alloc.w, align: 'right' });
        doc.text('Gastado', cols.spent.x, y + 5, { width: cols.spent.w, align: 'right' });
        doc.text('Rest./Exc.', cols.diff.x, y + 5, { width: cols.diff.w, align: 'right' });
        doc.text('Avance', cols.used.x, y + 5, { width: cols.used.w - 4, align: 'right' });
        y += 20;
      };

      const ensureSpace = (needed: number) => {
        if (y + needed > doc.page.height - 46) {
          doc.addPage();
          y = 36;
          drawTableHeader();
        }
      };

      drawTableHeader();

      const allRows = [
        ...b.assignedCategories.map((c) => ({
          name: c.categoryName,
          pct: c.pct,
          alloc: c.allocatedUsd,
          spent: c.spentUsd,
          diff: c.overrunUsd > 0 ? -c.overrunUsd : c.remainingUsd,
          usedPct: c.usedPct,
          status: c.status,
          bold: false,
        })),
        {
          name: `Otros / Sin asignar (${b.unassignedPool.breakdown.length} cat. con gasto)`,
          pct: b.unassignedPool.pct,
          alloc: b.unassignedPool.allocatedUsd,
          spent: b.unassignedPool.spentUsd,
          diff: b.unassignedPool.overrunUsd > 0 ? -b.unassignedPool.overrunUsd : b.unassignedPool.remainingUsd,
          usedPct: b.unassignedPool.usedPct,
          status: b.unassignedPool.status,
          bold: true,
        },
      ];

      allRows.forEach((row, idx) => {
        ensureSpace(18);
        if (idx % 2 === 1) {
          doc.save().rect(left, y - 2, width, 16).fill('#f8fafc').restore();
        }
        const statusColor =
          row.status === 'EXCEEDED' ? '#b91c1c' : row.status === 'WARNING' ? '#b45309' : '#0f172a';
        doc.font(row.bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(8).fillColor('#0f172a');
        doc.text(row.name, cols.name.x + 4, y + 2, { width: cols.name.w - 6, ellipsis: true, lineBreak: false });
        doc.text(fmtPct(row.pct), cols.pct.x, y + 2, { width: cols.pct.w, align: 'right', lineBreak: false });
        doc.text(fmtUsd(row.alloc), cols.alloc.x, y + 2, { width: cols.alloc.w, align: 'right', lineBreak: false });
        doc.text(fmtUsd(row.spent), cols.spent.x, y + 2, { width: cols.spent.w, align: 'right', lineBreak: false });
        doc.fillColor(row.diff < 0 ? '#b91c1c' : '#047857').text(
          row.diff < 0 ? `-${fmtUsd(Math.abs(row.diff))}` : fmtUsd(row.diff),
          cols.diff.x,
          y + 2,
          { width: cols.diff.w, align: 'right', lineBreak: false },
        );
        doc.font('Helvetica-Bold').fillColor(statusColor).text(
          `${fmtPct(row.usedPct)}`,
          cols.used.x,
          y + 2,
          { width: cols.used.w - 4, align: 'right', lineBreak: false },
        );
        y += 16;
      });

      // Totals row
      ensureSpace(24);
      y += 3;
      doc.save().rect(left, y, width, 18).fill('#e2e8f0').restore();
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#0f172a');
      doc.text('TOTAL PRESUPUESTO', cols.name.x + 4, y + 5, { width: cols.name.w - 4 });
      doc.text('100,0%', cols.pct.x, y + 5, { width: cols.pct.w, align: 'right' });
      doc.text(fmtUsd(b.budgetUsd), cols.alloc.x, y + 5, { width: cols.alloc.w, align: 'right' });
      doc.text(fmtUsd(b.spentUsd), cols.spent.x, y + 5, { width: cols.spent.w, align: 'right' });
      doc.fillColor(b.overBudgetUsd > 0 ? '#b91c1c' : '#047857').text(
        b.overBudgetUsd > 0 ? `-${fmtUsd(b.overBudgetUsd)}` : fmtUsd(b.remainingBudgetUsd),
        cols.diff.x,
        y + 5,
        { width: cols.diff.w, align: 'right' },
      );
      doc.fillColor('#0f172a').text(fmtPct(b.usedBudgetPct), cols.used.x, y + 5, { width: cols.used.w - 4, align: 'right' });
      y += 26;

      // Breakdown of "Otros" if any
      if (b.unassignedPool.breakdown.length > 0) {
        ensureSpace(34);
        doc.font('Helvetica-Bold').fontSize(9).fillColor('#334155').text('Desglose de "Otros / Sin asignar"', left, y);
        y += 13;
        for (const item of b.unassignedPool.breakdown) {
          ensureSpace(14);
          doc.font('Helvetica').fontSize(8).fillColor('#334155');
          doc.text(`• ${item.categoryName} (${item.expenseCount} reg.)`, left + 6, y, { width: 320 });
          doc.text(fmtUsd(item.spentUsd), cols.spent.x, y, { width: cols.spent.w, align: 'right' });
          y += 12;
        }
        y += 8;
      }

      // Excluded categories if any with spend
      const excludedWithSpend = b.excludedCategories.filter((c) => c.spentUsd > 0);
      if (excludedWithSpend.length > 0) {
        ensureSpace(34);
        doc.font('Helvetica-Bold').fontSize(9).fillColor('#475569').text('Categorías excluidas del presupuesto (informativo)', left, y);
        y += 13;
        for (const item of excludedWithSpend) {
          ensureSpace(14);
          doc.font('Helvetica').fontSize(8).fillColor('#64748b');
          doc.text(`• ${item.categoryName} (${item.expenseCount} reg.)`, left + 6, y, { width: 320 });
          doc.text(fmtUsd(item.spentUsd), cols.spent.x, y, { width: cols.spent.w, align: 'right' });
          y += 12;
        }
      }

      doc.end();
    });
  }

  async generateXlsx(month?: string): Promise<Buffer> {
    const view = await this.budgetService.getMonthBudget(month);
    const b = view.budget;

    const wb = XLSX.utils.book_new();

    const summaryRows = [
      { Concepto: 'Mes del presupuesto', Valor: formatYearMonth(b.yearMonth) },
      { Concepto: 'Mes base (anterior)', Valor: formatYearMonth(b.prevYearMonth) },
      { Concepto: 'Modo', Valor: view.isLocked ? 'Fijado' : 'Automatico en vivo' },
      { Concepto: 'Estado / Alerta', Valor: ALERT_LABELS[b.alertLevel] || b.alertLevel },
      { Concepto: 'Ventas netas mes anterior (USD)', Valor: b.prevNetSalesUsd },
      { Concepto: '% Crecimiento', Valor: b.growthPct },
      { Concepto: 'Reserva crecimiento (USD)', Valor: b.growthReserveUsd },
      { Concepto: 'Ganancia mes anterior / Techo Alerta 2 (USD)', Valor: b.profitCeilingUsd },
      { Concepto: 'Presupuesto calculado (USD)', Valor: b.calculatedBudgetUsd },
      { Concepto: 'Presupuesto manual (USD)', Valor: b.manualBudgetUsd ?? '' },
      { Concepto: 'Presupuesto vigente / Techo Alerta 1 (USD)', Valor: b.budgetUsd },
      { Concepto: 'Gastos computables del mes (USD)', Valor: b.spentUsd },
      { Concepto: 'Disponible en presupuesto (USD)', Valor: b.remainingBudgetUsd },
      { Concepto: 'Excedido sobre presupuesto (USD)', Valor: b.overBudgetUsd },
      { Concepto: 'Remanente reserva crecimiento (USD)', Valor: b.growthRemainingUsd },
      { Concepto: 'Deficit sobre ganancia anterior (USD)', Valor: b.overProfitUsd },
      { Concepto: '% Consumido del presupuesto', Valor: b.usedBudgetPct },
      { Concepto: '% Consumido de ganancia anterior', Valor: b.usedProfitPct },
      { Concepto: 'Gastos excluidos del presupuesto (USD)', Valor: b.excludedSpentUsd },
      { Concepto: 'Total gastos con excluidos (USD)', Valor: b.totalWithExcludedUsd },
    ];
    const wsSummary = XLSX.utils.json_to_sheet(summaryRows);
    wsSummary['!cols'] = [{ wch: 44 }, { wch: 24 }];
    XLSX.utils.book_append_sheet(wb, wsSummary, 'Resumen Presupuesto');

    const catRows: any[] = [
      ...b.assignedCategories.map((c) => ({
        Tipo: 'Asignada',
        Categoria: c.categoryName,
        '% Presupuesto': c.pct,
        'Presupuesto USD': c.allocatedUsd,
        'Gastado USD': c.spentUsd,
        'Disponible USD': c.remainingUsd,
        'Excedido USD': c.overrunUsd,
        '% Usado': c.usedPct,
        Registros: c.expenseCount,
        Estado: CAT_STATUS_LABELS[c.status] || c.status,
      })),
      {
        Tipo: 'Bolsa libre',
        Categoria: 'Otros / Sin asignar',
        '% Presupuesto': b.unassignedPool.pct,
        'Presupuesto USD': b.unassignedPool.allocatedUsd,
        'Gastado USD': b.unassignedPool.spentUsd,
        'Disponible USD': b.unassignedPool.remainingUsd,
        'Excedido USD': b.unassignedPool.overrunUsd,
        '% Usado': b.unassignedPool.usedPct,
        Registros: b.unassignedPool.expenseCount,
        Estado: CAT_STATUS_LABELS[b.unassignedPool.status] || b.unassignedPool.status,
      },
      ...b.unassignedPool.breakdown.map((u) => ({
        Tipo: 'Detalle Otros',
        Categoria: `  ${u.categoryName}`,
        '% Presupuesto': 0,
        'Presupuesto USD': 0,
        'Gastado USD': u.spentUsd,
        'Disponible USD': 0,
        'Excedido USD': 0,
        '% Usado': 0,
        Registros: u.expenseCount,
        Estado: 'En Otros',
      })),
      ...b.excludedCategories
        .filter((e) => e.spentUsd > 0)
        .map((e) => ({
          Tipo: 'Excluida',
          Categoria: e.categoryName,
          '% Presupuesto': 0,
          'Presupuesto USD': 0,
          'Gastado USD': e.spentUsd,
          'Disponible USD': 0,
          'Excedido USD': 0,
          '% Usado': 0,
          Registros: e.expenseCount,
          Estado: 'Excluida',
        })),
    ];
    const wsCats = XLSX.utils.json_to_sheet(catRows);
    wsCats['!cols'] = [
      { wch: 15 }, { wch: 36 }, { wch: 14 }, { wch: 16 }, { wch: 15 },
      { wch: 15 }, { wch: 14 }, { wch: 11 }, { wch: 11 }, { wch: 14 },
    ];
    XLSX.utils.book_append_sheet(wb, wsCats, 'Por Categoria');

    return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  }
}
