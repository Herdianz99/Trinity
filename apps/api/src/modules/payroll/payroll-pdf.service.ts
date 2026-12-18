import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import * as PDFDocument from 'pdfkit';
import { computePayrollLine, buildEngineParams, DEFAULT_PAYROLL_PARAM, PayrollParams } from './payroll-calc';
import { PayrollRunsSummary } from './payroll-summary';

const r2 = (n: number) => Math.round(n * 100) / 100;
const fmt = (n: number) => (n ?? 0).toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fmtDate = (d: Date) => new Date(d).toLocaleDateString('es-VE', { timeZone: 'UTC' });
const TYPE_LABEL: Record<string, string> = { WEEKLY: 'Semanal', BIWEEKLY: 'Quincenal' };

type RunWithLines = Awaited<ReturnType<PayrollPdfService['loadRun']>>;
type Line = RunWithLines['lines'][number];

@Injectable()
export class PayrollPdfService {
  constructor(private readonly prisma: PrismaService) {}

  private async loadRun(id: string) {
    const run = await this.prisma.payrollRun.findUnique({
      where: { id },
      include: {
        lines: {
          include: {
            employee: {
              include: {
                customer: { select: { name: true, documentType: true, rif: true } },
                department: { select: { name: true } },
                position: { select: { name: true } },
              },
            },
          },
          orderBy: [{ employee: { code: 'asc' } }],
        },
      },
    });
    if (!run) throw new NotFoundException('Corrida no encontrada');
    return run;
  }

  private async company() {
    const c = await this.prisma.companyConfig.findUnique({ where: { id: 'singleton' }, select: { companyName: true, rif: true } });
    return { name: c?.companyName || 'Trinity', rif: c?.rif || '' };
  }

  // Parámetros del motor para la frecuencia y versión de la corrida (para desglosar cada concepto).
  private async engineFor(type: string, calcVersion = 1): Promise<PayrollParams> {
    const param = (await this.prisma.payrollParam.findUnique({ where: { id: 'singleton' } })) ?? DEFAULT_PAYROLL_PARAM;
    return buildEngineParams(type, param, calcVersion);
  }

  // ------- Recibo de pago (un empleado por página) -------

  private drawReceipt(doc: PDFKit.PDFDocument, run: RunWithLines, line: Line, company: { name: string; rif: string }, top: number, eng: PayrollParams, includeOvertime: boolean): number {
    const L = 40, W = doc.page.width - 80; // 532
    let y = top;

    // Encabezado empresa
    doc.fontSize(12).font('Helvetica-Bold').fillColor('#000').text(company.name, L, y, { width: W, align: 'center' });
    y += 15;
    if (company.rif) { doc.fontSize(8).font('Helvetica').fillColor('#333').text(`RIF: ${company.rif}`, L, y, { width: W, align: 'center' }); y += 12; }
    doc.fontSize(11).font('Helvetica-Bold').fillColor('#000').text('RECIBO DE PAGO DE NOMINA', L, y, { width: W, align: 'center' });
    y += 16;
    doc.moveTo(L, y).lineTo(L + W, y).stroke('#999'); y += 8;

    // Datos empleado + período
    const cust = line.employee.customer;
    doc.fontSize(9).font('Helvetica').fillColor('#333');
    const rowL = (label: string, value: string, yy: number) => { doc.font('Helvetica-Bold').text(label, L, yy, { width: 90 }); doc.font('Helvetica').text(value, L + 92, yy, { width: 174 }); };
    const rowR = (label: string, value: string, yy: number) => { doc.font('Helvetica-Bold').text(label, L + 280, yy, { width: 90 }); doc.font('Helvetica').text(value, L + 372, yy, { width: 160 }); };
    rowL('Empleado:', cust.name, y); rowR('Recibo:', run.number || '-', y); y += 13;
    rowL('C.I./RIF:', `${cust.documentType || ''}${cust.rif ? '-' + cust.rif : ''}`, y); rowR('Codigo:', line.employee.code || '-', y); y += 13;
    rowL('Departamento:', line.employee.department?.name || '-', y); rowR('Frecuencia:', TYPE_LABEL[run.type] || run.type, y); y += 13;
    rowL('Cargo:', line.employee.position?.name || '-', y); rowR('Periodo:', `${fmtDate(run.periodFrom)} - ${fmtDate(run.periodTo)}`, y); y += 13;
    rowL('', '', y); rowR('Tasa BCV:', `${fmt(run.exchangeRate)} Bs/$`, y); y += 16;

    // Devengado
    const box = (title: string, yy: number) => { doc.fontSize(9).font('Helvetica-Bold').fillColor('#000').text(title, L, yy); return yy + 13; };
    const money = (label: string, value: number, yy: number, bold = false) => {
      doc.fontSize(9).font(bold ? 'Helvetica-Bold' : 'Helvetica').fillColor('#000');
      doc.text(label, L + 10, yy, { width: 380 });
      doc.text(`${fmt(value)} Bs`, L + 390, yy, { width: 142, align: 'right' });
      return yy + 13;
    };

    // Desglose por concepto: cada entrada editable en su propia línea (nunca agrupada).
    const isV2 = (run.calcVersion ?? 1) >= 2;
    const c = computePayrollLine({
      salaryBaseUsd: line.salaryBaseUsd,
      daysWorked: line.daysWorked,
      daysRest: line.daysRest,
      sundayHolidayDays: line.sundayHolidayDays,
      overtimeDayHours: line.overtimeDayHours,
      overtimeNightHours: line.overtimeNightHours,
      bonusUsd: line.bonusUsd,
      manualDeductionUsd: line.manualDeductionUsd,
      creditDeductionBs: line.creditDeductionBs,
      rate: run.exchangeRate,
    }, eng);

    // Sin horas extra:
    // - v1: total/neto solo con salario (trabajados + descanso) − deducciones.
    // - v2 (Opción B): incluye Domingo/Feriado y conserva el mismo Días de descanso (promediado si aplica) de la corrida.
    const baseSinHE = isV2 ? r2(c.salaryBs + c.sundayHolidayBs) : c.salaryBs;
    const grossBs = includeOvertime ? c.grossBs : baseSinHE;
    const netBs = includeOvertime ? c.netBs : r2(baseSinHE - c.totalDeductionsBs);
    const netUsd = run.exchangeRate > 0 ? r2(netBs / run.exchangeRate) : 0;

    y = box('ASIGNACIONES', y);
    let assignRows = 0;
    if (isV2) {
      y = money(`Dias trabajados (${line.daysWorked})`, c.workedBs, y); assignRows++;
      if (line.sundayHolidayDays > 0) {
        y = money(`Domingo / Feriado (${line.sundayHolidayDays})`, c.sundayHolidayBs, y); assignRows++;
      }
      if (includeOvertime && line.overtimeDayHours > 0) {
        y = money(`Horas extra diurnas (${line.overtimeDayHours})`, c.otDayTotalBs, y); assignRows++;
      }
      if (includeOvertime && line.overtimeNightHours > 0) {
        y = money(`Horas extra nocturnas (${line.overtimeNightHours})`, c.otNightTotalBs, y); assignRows++;
      }
      const restLabel = c.restAveraged
        ? `Dias de descanso promediado (${line.daysRest})`
        : `Dias de descanso (${line.daysRest})`;
      y = money(restLabel, c.restBs, y); assignRows++;
      // Bonificación siempre de última (solo en el recibo "con horas extra").
      if (includeOvertime && line.bonusUsd > 0) {
        y = money(`Bonificacion ($${fmt(line.bonusUsd)})`, c.bonusBs, y); assignRows++;
      }
    } else {
      y = money(`Dias trabajados (${line.daysWorked})`, c.workedBs, y); assignRows++;
      y = money(`Dias de descanso (${line.daysRest})`, c.restBs, y); assignRows++;
      if (includeOvertime && line.overtimeDayHours > 0) {
        y = money(`Horas extra diurnas (${line.overtimeDayHours})`, c.otDayTotalBs, y); assignRows++;
      }
      if (includeOvertime && line.overtimeNightHours > 0) {
        y = money(`Horas extra nocturnas (${line.overtimeNightHours})`, c.otNightTotalBs, y); assignRows++;
      }
      // Bonificación: solo en el recibo "con horas extra" (el "sin horas extra" no la incluye).
      if (includeOvertime && line.bonusUsd > 0) {
        y = money(`Bonificacion ($${fmt(line.bonusUsd)})`, c.bonusBs, y); assignRows++;
      }
    }
    y = money('Total asignaciones', grossBs, y, true);
    y += 6;

    y = box('DEDUCCIONES', y);
    if (c.ivssBs > 0) y = money('IVSS', c.ivssBs, y);
    if (c.faovBs > 0) y = money('FAOV', c.faovBs, y);
    if (c.incesBs > 0) y = money('INCES', c.incesBs, y);
    if (c.manualDeductionBs > 0) y = money('Deduccion manual', c.manualDeductionBs, y);
    if (c.creditDeductionBs > 0) y = money('Deduccion de credito (CxC)', c.creditDeductionBs, y);
    y = money('Total deducciones', isV2 ? c.totalDeductionsBs : line.totalDeductionsBs, y, true);
    y += 6;

    doc.moveTo(L, y).lineTo(L + W, y).stroke('#999'); y += 8;
    doc.fontSize(11).font('Helvetica-Bold').fillColor('#000');
    doc.text(includeOvertime ? 'NETO A PAGAR' : 'NETO A PAGAR (sin horas extra)', L + 10, y, { width: 300 });
    doc.text(`${fmt(netBs)} Bs`, L + 310, y, { width: 222, align: 'right' });
    y += 15;
    doc.fontSize(9).font('Helvetica').fillColor('#333').text(`Equivalente: $${fmt(netUsd)}`, L + 260, y, { width: 272, align: 'right' });
    y += assignRows >= 6 ? 26 : 38;

    // Firmas
    doc.fontSize(8).fillColor('#000');
    doc.moveTo(L + 20, y).lineTo(L + 200, y).stroke('#333');
    doc.moveTo(L + 330, y).lineTo(L + 510, y).stroke('#333');
    y += 4;
    doc.text('Recibi conforme', L + 20, y, { width: 180, align: 'center' });
    doc.text('Por la empresa', L + 330, y, { width: 180, align: 'center' });
    y += 20;
    return y;
  }

  async generateReceipt(runId: string, lineId: string, includeOvertime = true): Promise<Buffer> {
    const run = await this.loadRun(runId);
    const line = run.lines.find((l) => l.id === lineId);
    if (!line) throw new NotFoundException('Línea no encontrada en esta corrida');
    const company = await this.company();
    const eng = await this.engineFor(run.type, run.calcVersion);
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'LETTER', margin: 40 });
      const buffers: Buffer[] = [];
      doc.on('data', (c: Buffer) => buffers.push(c));
      doc.on('end', () => resolve(Buffer.concat(buffers)));
      doc.on('error', reject);
      this.drawReceipt(doc, run, line, company, 40, eng, includeOvertime);
      doc.end();
    });
  }

  // Todos los recibos de la corrida, 2 por página.
  async generateAllReceipts(runId: string, includeOvertime = true): Promise<Buffer> {
    const run = await this.loadRun(runId);
    const company = await this.company();
    const eng = await this.engineFor(run.type, run.calcVersion);
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'LETTER', margin: 40 });
      const buffers: Buffer[] = [];
      doc.on('data', (c: Buffer) => buffers.push(c));
      doc.on('end', () => resolve(Buffer.concat(buffers)));
      doc.on('error', reject);
      const half = doc.page.height / 2;
      run.lines.forEach((line, i) => {
        if (i > 0 && i % 2 === 0) doc.addPage();
        const top = i % 2 === 0 ? 40 : half + 10;
        if (i % 2 === 1) doc.moveTo(40, half).lineTo(doc.page.width - 40, half).dash(3, { space: 3 }).stroke('#bbb').undash();
        this.drawReceipt(doc, run, line, company, top, eng, includeOvertime);
      });
      doc.end();
    });
  }

  // ------- Relación por departamento -------

  // opts.totalNetPlusHE: variante donde la columna "Total" = Total neto (salario [+ dom/fer] − deducciones)
  // + Total HE, en vez del gross (salario [+ dom/fer] + HE sin deducciones). Pedido por RRHH.
  async generateRelation(runId: string, opts?: { totalNetPlusHE?: boolean }): Promise<Buffer> {
    const run = await this.loadRun(runId);
    const company = await this.company();
    const isV2 = (run.calcVersion ?? 1) >= 2;
    const eng = await this.engineFor(run.type, run.calcVersion);

    // Agrupar por departamento
    const groups = new Map<string, Line[]>();
    for (const l of run.lines) {
      const k = l.employee.department?.name || '(sin departamento)';
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k)!.push(l);
    }

    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'LETTER', layout: 'landscape', margin: 36 });
      const buffers: Buffer[] = [];
      doc.on('data', (c: Buffer) => buffers.push(c));
      doc.on('end', () => resolve(Buffer.concat(buffers)));
      doc.on('error', reject);

      const L = 36, W = doc.page.width - 72; // 720
      const pageH = doc.page.height;

      // Modelo de columnas:
      // - v1: emp + 9 numéricas (Salario, IVSS, FAOV, Otras, Total neto, HE Diurna, HE Noct., Total HE, Total)
      // - v2: emp + 10 numéricas (agrega Dom./Fer. junto a Salario; Total neto incluye Dom./Fer.)
      const NUM_W: Record<string, number> = isV2
        ? { sal: 60, domFer: 54, ivss: 44, faov: 44, otras: 50, neto: 66, heDia: 54, heNoc: 54, heTot: 56, total: 66 }
        : { sal: 66, ivss: 48, faov: 48, otras: 54, neto: 72, heDia: 58, heNoc: 58, heTot: 62, total: 72 };
      const NUM_KEYS: readonly string[] = isV2
        ? ['sal', 'domFer', 'ivss', 'faov', 'otras', 'neto', 'heDia', 'heNoc', 'heTot', 'total']
        : ['sal', 'ivss', 'faov', 'otras', 'neto', 'heDia', 'heNoc', 'heTot', 'total'];
      const NUM_HEAD: Record<string, string> = {
        sal: 'Salario',
        domFer: 'Dom./Fer.',
        ivss: 'IVSS',
        faov: 'FAOV',
        otras: 'Otras',
        neto: 'Total neto',
        heDia: 'HE Diurna',
        heNoc: 'HE Noct.',
        heTot: 'Total HE',
        total: opts?.totalNetPlusHE ? 'Total (Neto+HE)' : 'Total',
      };
      const empW = W - NUM_KEYS.reduce((s, k) => s + NUM_W[k], 0); // ancho de la columna empleado
      const colX: Record<string, number> = {};
      let acc = L + empW;
      for (const k of NUM_KEYS) { colX[k] = acc; acc += NUM_W[k]; }
      const colEnd = L + W;
      const numCells = (vals: Record<string, number>, y: number) => {
        for (const k of NUM_KEYS) doc.text(fmt(vals[k] ?? 0), colX[k], y, { width: NUM_W[k], align: 'right' });
      };

      const header = (y: number): number => {
        doc.fontSize(12).font('Helvetica-Bold').fillColor('#000').text(company.name, L, y, { width: W, align: 'center' }); y += 15;
        doc.fontSize(10).font('Helvetica-Bold').text(opts?.totalNetPlusHE ? 'RELACION DE NOMINA (NETO + HE)' : 'RELACION DE NOMINA', L, y, { width: W, align: 'center' }); y += 14;
        doc.fontSize(8).font('Helvetica').fillColor('#333');
        doc.text(`${run.number || ''}  ·  ${TYPE_LABEL[run.type]}  ·  Periodo ${fmtDate(run.periodFrom)} - ${fmtDate(run.periodTo)}  ·  Tasa ${fmt(run.exchangeRate)} Bs/$`, L, y, { width: W, align: 'center' });
        y += 16;
        return y;
      };
      const tableHead = (y: number): number => {
        doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#000');
        doc.text('Empleado', L, y, { width: empW - 4 });
        for (const k of NUM_KEYS) doc.text(NUM_HEAD[k], colX[k], y, { width: NUM_W[k], align: 'right' });
        y += 11;
        doc.moveTo(L, y).lineTo(colEnd, y).stroke('#999'); y += 3;
        return y;
      };

      let y = header(40);
      y = tableHead(y);

      const makeTotals = (): Record<string, number> => ({
        sal: 0, domFer: 0, ivss: 0, faov: 0, otras: 0, neto: 0, heDia: 0, heNoc: 0, heTot: 0, total: 0,
      });
      const g = makeTotals();

      for (const [dept, lines] of groups) {
        if (y > pageH - 70) { doc.addPage(); y = tableHead(40); }
        doc.fontSize(8).font('Helvetica-Bold').fillColor('#1a4d2e').text(dept.toUpperCase(), L, y); y += 12;

        const s = makeTotals();
        doc.fontSize(7.5).font('Helvetica').fillColor('#000');
        for (const l of lines) {
          if (y > pageH - 60) { doc.addPage(); y = tableHead(40); }
          const otras = Math.round((l.totalDeductionsBs - l.ivssBs - l.faovBs) * 100) / 100;
          const domFerBs = isV2 ? l.sundayHolidayBs : 0;
          // Total neto = salario (+ dom/fer en v2) − deducciones (SIN horas extra).
          const netoSinHE = Math.round((l.salaryBs + domFerBs - l.totalDeductionsBs) * 100) / 100;
          const c = computePayrollLine({
            salaryBaseUsd: l.salaryBaseUsd, daysWorked: l.daysWorked, daysRest: l.daysRest,
            sundayHolidayDays: l.sundayHolidayDays,
            overtimeDayHours: l.overtimeDayHours, overtimeNightHours: l.overtimeNightHours,
            bonusUsd: l.bonusUsd,
            manualDeductionUsd: l.manualDeductionUsd, creditDeductionBs: l.creditDeductionBs,
            rate: run.exchangeRate,
          }, eng);
          // Total: por defecto el gross; en la variante Neto+HE = Total neto + Total HE.
          const totalCol = opts?.totalNetPlusHE
            ? Math.round((netoSinHE + c.overtimeBs) * 100) / 100
            : l.grossBs;
          const vals: Record<string, number> = {
            sal: l.salaryBs, domFer: domFerBs, ivss: l.ivssBs, faov: l.faovBs, otras, neto: netoSinHE,
            heDia: c.otDayTotalBs, heNoc: c.otNightTotalBs, heTot: c.overtimeBs, total: totalCol,
          };
          doc.font('Helvetica').fillColor('#000');
          doc.text(`${l.employee.code || ''} ${l.employee.customer.name}`.trim(), L, y, { width: empW - 4, ellipsis: true, lineBreak: false });
          numCells(vals, y);
          y += 11;
          for (const k of NUM_KEYS) s[k] += vals[k];
        }
        // Subtotal departamento
        doc.moveTo(colX.sal, y).lineTo(colEnd, y).stroke('#ccc'); y += 2;
        doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#333');
        doc.text(`Subtotal ${dept} (${lines.length})`, L, y, { width: empW - 4 });
        numCells(s, y);
        y += 16;
        for (const k of NUM_KEYS) g[k] += s[k];
      }

      // Total general
      if (y > pageH - 50) { doc.addPage(); y = 40; }
      doc.moveTo(L, y).lineTo(colEnd, y).stroke('#000'); y += 4;
      doc.fontSize(8.5).font('Helvetica-Bold').fillColor('#000');
      doc.text(`TOTAL GENERAL (${run.lines.length})`, L, y, { width: empW - 4 });
      numCells(g, y);

      doc.end();
    });
  }

  // ------- Relación consolidada por rango de fechas (todas las corridas del período) -------

  async generatePeriodSummary(
    data: PayrollRunsSummary & { from: string; to: string; type: string; status: string },
  ): Promise<Buffer> {
    const company = await this.company();
    const fmtShortDate = (iso: string) => {
      const d = new Date(iso);
      const dd = String(d.getUTCDate()).padStart(2, '0');
      const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
      return `${dd}/${mm}`;
    };
    const fmtYmd = (ymd: string) => {
      const [y, m, d] = ymd.split('-');
      return `${d}/${m}/${y}`;
    };
    const statusLabel = data.status === 'CLOSED' ? 'Cerradas' : data.status === 'DRAFT' ? 'Borrador' : 'Todas';
    const typeLabel = data.type === 'WEEKLY' ? 'Semanal' : data.type === 'BIWEEKLY' ? 'Quincenal' : 'Todas';

    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'LETTER', layout: 'landscape', margin: 36 });
      const buffers: Buffer[] = [];
      doc.on('data', (c: Buffer) => buffers.push(c));
      doc.on('end', () => resolve(Buffer.concat(buffers)));
      doc.on('error', reject);

      const L = 36;
      const W = doc.page.width - 72; // 720
      const pageH = doc.page.height;
      const colEnd = L + W;

      const drawHeader = (y: number): number => {
        doc.fontSize(12).font('Helvetica-Bold').fillColor('#000').text(company.name, L, y, { width: W, align: 'center' });
        y += 15;
        doc.fontSize(10).font('Helvetica-Bold').text('RELACION CONSOLIDADA DE NOMINA', L, y, { width: W, align: 'center' });
        y += 14;
        doc.fontSize(8).font('Helvetica').fillColor('#333');
        doc.text(
          `Periodo ${fmtYmd(data.from)} - ${fmtYmd(data.to)}  ·  ${data.runs.length} corrida(s)  ·  Frecuencia: ${typeLabel}  ·  Estado: ${statusLabel}  ·  Montos en Bs`,
          L,
          y,
          { width: W, align: 'center' },
        );
        return y + 16;
      };

      let y = drawHeader(38);

      if (data.runs.length === 0 || data.departments.length === 0) {
        doc.fontSize(9.5).font('Helvetica').fillColor('#555').text(
          'No se encontraron corridas de nomina con empleados en el rango de fechas seleccionado.',
          L,
          y + 20,
          { width: W, align: 'center' },
        );
        doc.end();
        return;
      }

      const runs = data.runs;
      const showHoliday = runs.some((r) => (r.calcVersion ?? 1) >= 2 || r.totalSundayHolidayBs > 0);

      if (runs.length <= 7) {
        // Layout matriz: Empleado | Corrida 1 ... Corrida N | Salario | [Dom./Fer.] | Total HE | Total
        const salW = showHoliday ? 62 : 68;
        const holW = showHoliday ? 56 : 0;
        const heW = showHoliday ? 56 : 62;
        const totW = showHoliday ? 66 : 72;
        const fixedRight = salW + holW + heW + totW;
        const runW = Math.min(72, Math.floor((W - 155 - fixedRight) / runs.length));
        const empW = W - fixedRight - runW * runs.length;

        const runXs: number[] = [];
        let acc = L + empW;
        for (let i = 0; i < runs.length; i++) {
          runXs.push(acc);
          acc += runW;
        }
        const salX = acc;
        const holX = salX + salW;
        const heX = holX + holW;
        const totX = heX + heW;
        const bodyFontSize = runs.length >= 6 || (showHoliday && runs.length >= 5) ? 6.8 : 7.5;

        const drawTableHead = (yy: number): number => {
          doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#000');
          doc.text('Empleado', L, yy + 4, { width: empW - 4 });
          runs.forEach((r, i) => {
            doc.fontSize(7).font('Helvetica-Bold').fillColor('#000')
              .text(r.number || `C${i + 1}`, runXs[i], yy, { width: runW, align: 'right' });
            doc.fontSize(6).font('Helvetica').fillColor('#555')
              .text(`${fmtShortDate(r.periodFrom)}-${fmtShortDate(r.periodTo)}`, runXs[i], yy + 9, { width: runW, align: 'right' });
          });
          doc.fontSize(7.5).font('Helvetica-Bold').fillColor('#000');
          doc.text('Salario', salX, yy + 4, { width: salW, align: 'right' });
          if (showHoliday) doc.text('Dom./Fer.', holX, yy + 4, { width: holW, align: 'right' });
          doc.text('Total HE', heX, yy + 4, { width: heW, align: 'right' });
          doc.text('Total', totX, yy + 4, { width: totW, align: 'right' });
          yy += 19;
          doc.moveTo(L, yy).lineTo(colEnd, yy).stroke('#999');
          return yy + 4;
        };

        const drawNumericRow = (
          perRun: Record<string, { totalBs: number }>,
          salaryBs: number,
          sundayHolidayBs: number,
          overtimeBs: number,
          totalBs: number,
          yy: number,
          bold = false,
        ) => {
          doc.fontSize(bodyFontSize).font(bold ? 'Helvetica-Bold' : 'Helvetica');
          runs.forEach((r, i) => {
            const cell = perRun[r.id];
            doc.text(cell ? fmt(cell.totalBs) : '—', runXs[i], yy, { width: runW, align: 'right' });
          });
          doc.text(fmt(salaryBs), salX, yy, { width: salW, align: 'right' });
          if (showHoliday) doc.text(fmt(sundayHolidayBs), holX, yy, { width: holW, align: 'right' });
          doc.text(fmt(overtimeBs), heX, yy, { width: heW, align: 'right' });
          doc.font('Helvetica-Bold').text(fmt(totalBs), totX, yy, { width: totW, align: 'right' });
        };

        y = drawTableHead(y);

        for (const group of data.departments) {
          if (y > pageH - 72) { doc.addPage(); y = drawTableHead(38); }
          doc.fontSize(8).font('Helvetica-Bold').fillColor('#1a4d2e').text(group.department.toUpperCase(), L, y);
          y += 12;

          for (const emp of group.employees) {
            if (y > pageH - 58) { doc.addPage(); y = drawTableHead(38); }
            doc.fontSize(bodyFontSize).font('Helvetica').fillColor('#000');
            doc.text(`${emp.employeeCode} ${emp.employeeName}`.trim(), L, y, {
              width: empW - 4,
              ellipsis: true,
              lineBreak: false,
            });
            drawNumericRow(emp.perRun, emp.salaryBs, emp.sundayHolidayBs, emp.overtimeBs, emp.totalBs, y, false);
            y += 11.5;
          }

          // Subtotal departamento
          doc.moveTo(runXs[0], y).lineTo(colEnd, y).stroke('#ccc');
          y += 2;
          doc.fontSize(bodyFontSize).font('Helvetica-Bold').fillColor('#333');
          doc.text(`Subtotal ${group.department} (${group.employees.length})`, L, y, { width: empW - 4, ellipsis: true, lineBreak: false });
          drawNumericRow(group.subtotal.perRun, group.subtotal.salaryBs, group.subtotal.sundayHolidayBs, group.subtotal.overtimeBs, group.subtotal.totalBs, y, true);
          y += 16;
        }

        // Total general
        if (y > pageH - 50) { doc.addPage(); y = 38; }
        doc.moveTo(L, y).lineTo(colEnd, y).stroke('#000');
        y += 4;
        doc.fontSize(8).font('Helvetica-Bold').fillColor('#000');
        doc.text(`TOTAL GENERAL (${data.grandTotal.employeeCount})`, L, y, { width: empW - 4 });
        drawNumericRow(data.grandTotal.perRun, data.grandTotal.salaryBs, data.grandTotal.sundayHolidayBs, data.grandTotal.overtimeBs, data.grandTotal.totalBs, y, true);
      } else {
        // Layout desglosado cuando hay > 7 corridas (evita solapamiento de columnas)
        const periodW = 130;
        const salW = showHoliday ? 84 : 100;
        const holW = showHoliday ? 78 : 0;
        const heW = showHoliday ? 78 : 90;
        const totW = showHoliday ? 90 : 105;
        const empW = W - periodW - salW - holW - heW - totW;
        const periodX = L + empW;
        const salX = periodX + periodW;
        const holX = salX + salW;
        const heX = holX + holW;
        const totX = heX + heW;
        const runById = new Map(runs.map((r) => [r.id, r]));

        const drawTableHead = (yy: number): number => {
          doc.fontSize(8).font('Helvetica-Bold').fillColor('#000');
          doc.text('Empleado / Corrida', L, yy, { width: empW - 4 });
          doc.text('Periodo', periodX, yy, { width: periodW });
          doc.text('Salario', salX, yy, { width: salW, align: 'right' });
          if (showHoliday) doc.text('Dom./Fer.', holX, yy, { width: holW, align: 'right' });
          doc.text('Total HE', heX, yy, { width: heW, align: 'right' });
          doc.text('Total', totX, yy, { width: totW, align: 'right' });
          yy += 12;
          doc.moveTo(L, yy).lineTo(colEnd, yy).stroke('#999');
          return yy + 4;
        };

        y = drawTableHead(y);

        for (const group of data.departments) {
          if (y > pageH - 72) { doc.addPage(); y = drawTableHead(38); }
          doc.fontSize(8.5).font('Helvetica-Bold').fillColor('#1a4d2e').text(group.department.toUpperCase(), L, y);
          y += 13;

          for (const emp of group.employees) {
            if (y > pageH - 64) { doc.addPage(); y = drawTableHead(38); }
            doc.fontSize(8).font('Helvetica-Bold').fillColor('#000');
            doc.text(`${emp.employeeCode} ${emp.employeeName}`.trim(), L, y, { width: empW - 4, ellipsis: true, lineBreak: false });
            doc.text(`${Object.keys(emp.perRun).length} corrida(s)`, periodX, y, { width: periodW });
            doc.text(fmt(emp.salaryBs), salX, y, { width: salW, align: 'right' });
            if (showHoliday) doc.text(fmt(emp.sundayHolidayBs), holX, y, { width: holW, align: 'right' });
            doc.text(fmt(emp.overtimeBs), heX, y, { width: heW, align: 'right' });
            doc.text(fmt(emp.totalBs), totX, y, { width: totW, align: 'right' });
            y += 11.5;

            doc.fontSize(7.2).font('Helvetica').fillColor('#444');
            for (const r of runs) {
              const cell = emp.perRun[r.id];
              if (!cell) continue;
              if (y > pageH - 52) { doc.addPage(); y = drawTableHead(38); }
              const runMeta = runById.get(r.id)!;
              doc.text(`    ${runMeta.number || r.id} (${TYPE_LABEL[runMeta.type] || runMeta.type})`, L, y, { width: empW - 4, ellipsis: true, lineBreak: false });
              doc.text(`${fmtDate(new Date(runMeta.periodFrom))} - ${fmtDate(new Date(runMeta.periodTo))}`, periodX, y, { width: periodW });
              doc.text(fmt(cell.salaryBs), salX, y, { width: salW, align: 'right' });
              if (showHoliday) doc.text(fmt(cell.sundayHolidayBs), holX, y, { width: holW, align: 'right' });
              doc.text(fmt(cell.overtimeBs), heX, y, { width: heW, align: 'right' });
              doc.text(fmt(cell.totalBs), totX, y, { width: totW, align: 'right' });
              y += 10.5;
            }
            y += 3;
          }

          doc.moveTo(salX, y).lineTo(colEnd, y).stroke('#ccc');
          y += 2;
          doc.fontSize(8).font('Helvetica-Bold').fillColor('#333');
          doc.text(`Subtotal ${group.department} (${group.employees.length})`, L, y, { width: empW + periodW - 4 });
          doc.text(fmt(group.subtotal.salaryBs), salX, y, { width: salW, align: 'right' });
          if (showHoliday) doc.text(fmt(group.subtotal.sundayHolidayBs), holX, y, { width: holW, align: 'right' });
          doc.text(fmt(group.subtotal.overtimeBs), heX, y, { width: heW, align: 'right' });
          doc.text(fmt(group.subtotal.totalBs), totX, y, { width: totW, align: 'right' });
          y += 16;
        }

        if (y > pageH - 50) { doc.addPage(); y = 38; }
        doc.moveTo(L, y).lineTo(colEnd, y).stroke('#000');
        y += 4;
        doc.fontSize(8.5).font('Helvetica-Bold').fillColor('#000');
        doc.text(`TOTAL GENERAL (${data.grandTotal.employeeCount})`, L, y, { width: empW + periodW - 4 });
        doc.text(fmt(data.grandTotal.salaryBs), salX, y, { width: salW, align: 'right' });
        if (showHoliday) doc.text(fmt(data.grandTotal.sundayHolidayBs), holX, y, { width: holW, align: 'right' });
        doc.text(fmt(data.grandTotal.overtimeBs), heX, y, { width: heW, align: 'right' });
        doc.text(fmt(data.grandTotal.totalBs), totX, y, { width: totW, align: 'right' });
      }

      doc.end();
    });
  }
}
