import { Injectable, NotFoundException } from '@nestjs/common';
import * as PDFDocument from 'pdfkit';
import { PrismaService } from '../../prisma/prisma.service';
import { FleetService } from './fleet.service';

const REASON_LABEL: Record<string, string> = {
  VENTA_MAYOR: 'Venta del mayor',
  BUSQUEDA_MATERIALES: 'Búsqueda materiales',
  CASA_JALIL: 'Casa Jalil',
  DESPACHO_SAN_RAFAEL: 'Despacho a San Rafael',
};

const CARGO_LABEL: Record<string, string> = {
  ESCOMBROS: 'Escombros',
  CEMENTO: 'Cemento',
  MATERIAL_HIERRO: 'Material Hierro',
  OTROS: 'Otros',
  VACIO: 'Vacío',
};

const STATUS_LABEL: Record<string, string> = {
  IN_ROUTE: 'EN RUTA',
  COMPLETED: 'COMPLETADO',
  CANCELLED: 'ANULADO',
};

const FUEL_LABEL: Record<string, string> = {
  GASOIL: 'Gasoil (Diésel)',
  GASOLINA: 'Gasolina',
};

export interface TripPdfData {
  number: string;
  reportDate: Date | string;
  destination: string;
  reason: string;
  cargoType: string;
  description: string | null;
  fueledAtDeparture: boolean;
  departureFuelLiters: number | null;
  departureAt: Date | string;
  arrivalAt: Date | string | null;
  fueledAtArrival: boolean;
  arrivalFuelLiters: number | null;
  arrivalNotes: string | null;
  status: string;
  driver: {
    name: string;
    document: string | null;
    phone: string | null;
  };
  truck: {
    plate: string;
    name: string;
    brand: string | null;
    model: string | null;
    fuelType: string | null;
  };
  createdBy: { name: string } | null;
  closedBy: { name: string } | null;
}

export interface TripPdfCompany {
  companyName: string;
  rif?: string | null;
}

function fmtReportDate(raw: Date | string): string {
  const d = raw instanceof Date ? raw : new Date(raw);
  if (Number.isNaN(d.getTime())) return '—';
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = d.getUTCFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function fmtCaracasDateTime(raw: Date | string | null | undefined): string {
  if (!raw) return '—';
  const d = raw instanceof Date ? raw : new Date(raw);
  if (Number.isNaN(d.getTime())) return '—';
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Caracas',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value || '';
  const period = get('dayPeriod').toLowerCase();
  return `${get('day')}/${get('month')}/${get('year')} ${get('hour')}:${get('minute')} ${period}`;
}

function fmtDuration(depRaw: Date | string, arrRaw: Date | string | null): string | null {
  if (!arrRaw) return null;
  const dep = depRaw instanceof Date ? depRaw : new Date(depRaw);
  const arr = arrRaw instanceof Date ? arrRaw : new Date(arrRaw);
  const diffMs = arr.getTime() - dep.getTime();
  if (!Number.isFinite(diffMs) || diffMs < 0) return null;
  const totalMin = Math.round(diffMs / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function fmtLiters(val: number | null | undefined): string {
  if (val === null || val === undefined) return '0';
  return Number(val).toLocaleString('es-VE', { maximumFractionDigits: 2 });
}

/**
 * Renderiza la Hoja de Ruta y Control de Viaje en PDF (1 página carta vertical)
 * con bloque amplio de líneas rayadas para observaciones escritas a mano por el chofer.
 */
export function renderTripPdfBuffer(
  trip: TripPdfData,
  company: TripPdfCompany,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'LETTER',
      layout: 'portrait',
      margins: { top: 36, bottom: 36, left: 36, right: 36 },
    });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const left = 36;
    const pageW = doc.page.width - 72; // 540
    const right = left + pageW;
    const pageH = doc.page.height; // 792
    const bottomLimit = pageH - 36; // 756

    const drawBox = (
      x: number,
      y: number,
      w: number,
      h: number,
      fill?: string,
      stroke = '#cbd5e1',
    ) => {
      doc.save();
      if (fill) {
        doc.roundedRect(x, y, w, h, 4).fillAndStroke(fill, stroke);
      } else {
        doc.roundedRect(x, y, w, h, 4).stroke(stroke);
      }
      doc.restore();
    };

    const drawCheckbox = (x: number, y: number, size = 8.5) => {
      doc.save();
      doc.rect(x, y, size, size).lineWidth(0.8).stroke('#334155');
      doc.restore();
    };

    // ==================== 1. ENCABEZADO ====================
    let y = 36;
    const badgeW = 162;
    const badgeH = 54;
    const badgeX = right - badgeW;

    // Empresa y título (izquierda)
    doc
      .font('Helvetica-Bold')
      .fontSize(13)
      .fillColor('#0f172a')
      .text(company.companyName || 'Trinity ERP', left, y, {
        width: pageW - badgeW - 12,
      });

    let leftY = doc.y + 1;
    if (company.rif) {
      doc
        .font('Helvetica')
        .fontSize(8.5)
        .fillColor('#475569')
        .text(`RIF: ${company.rif}`, left, leftY, { width: pageW - badgeW - 12 });
      leftY = doc.y + 3;
    } else {
      leftY += 2;
    }

    doc
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .fillColor('#1e293b')
      .text('HOJA DE RUTA Y CONTROL DE VIAJE', left, leftY, {
        width: pageW - badgeW - 12,
      });
    leftY = doc.y;

    // Recuadro de correlativo y estado (derecha)
    drawBox(badgeX, y, badgeW, badgeH, '#f8fafc', '#94a3b8');
    doc
      .font('Helvetica-Bold')
      .fontSize(14)
      .fillColor('#0f172a')
      .text(trip.number, badgeX + 8, y + 6, { width: badgeW - 16, align: 'right' });

    const statusText = STATUS_LABEL[trip.status] || trip.status;
    const statusFill =
      trip.status === 'COMPLETED'
        ? '#dcfce7'
        : trip.status === 'IN_ROUTE'
          ? '#fef3c7'
          : '#f1f5f9';
    const statusTextColor =
      trip.status === 'COMPLETED'
        ? '#166534'
        : trip.status === 'IN_ROUTE'
          ? '#92400e'
          : '#475569';
    const pillW = 74;
    const pillX = right - 8 - pillW;
    doc.save();
    doc.roundedRect(pillX, y + 25, pillW, 13, 3).fill(statusFill);
    doc.restore();
    doc
      .font('Helvetica-Bold')
      .fontSize(7.5)
      .fillColor(statusTextColor)
      .text(statusText, pillX, y + 28, { width: pillW, align: 'center' });

    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor('#475569')
      .text(`Fecha reporte: ${fmtReportDate(trip.reportDate)}`, badgeX + 8, y + 41, {
        width: badgeW - 16,
        align: 'right',
      });

    y = Math.max(leftY + 6, y + badgeH + 8);
    doc
      .save()
      .moveTo(left, y)
      .lineTo(right, y)
      .lineWidth(1.2)
      .stroke('#0f172a')
      .restore();
    y += 10;

    // ==================== 2. CHOFER Y CAMIÓN ====================
    const gap = 10;
    const halfW = (pageW - gap) / 2;
    const infoH = 66;

    // Tarjeta Chofer
    drawBox(left, y, halfW, infoH, '#ffffff', '#cbd5e1');
    doc
      .font('Helvetica-Bold')
      .fontSize(7.5)
      .fillColor('#64748b')
      .text('CHOFER ASIGNADO', left + 10, y + 7);
    doc
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .fillColor('#0f172a')
      .text(trip.driver.name, left + 10, y + 20, { width: halfW - 20, ellipsis: true, lineBreak: false });
    doc
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor('#334155')
      .text(`Cédula / Doc.: ${trip.driver.document || 'No registrada'}`, left + 10, y + 36, {
        width: halfW - 20,
      })
      .text(`Teléfono: ${trip.driver.phone || 'No registrado'}`, left + 10, y + 49, {
        width: halfW - 20,
      });

    // Tarjeta Camión
    const truckX = left + halfW + gap;
    drawBox(truckX, y, halfW, infoH, '#ffffff', '#cbd5e1');
    doc
      .font('Helvetica-Bold')
      .fontSize(7.5)
      .fillColor('#64748b')
      .text('VEHÍCULO / CAMIÓN', truckX + 10, y + 7);

    // Badge de placa
    doc.save();
    doc.roundedRect(truckX + 10, y + 19, 72, 16, 3).fill('#0f172a');
    doc.restore();
    doc
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .fillColor('#ffffff')
      .text(trip.truck.plate, truckX + 10, y + 22.5, { width: 72, align: 'center' });

    doc
      .font('Helvetica-Bold')
      .fontSize(9.5)
      .fillColor('#0f172a')
      .text(trip.truck.name, truckX + 88, y + 22, {
        width: halfW - 98,
        ellipsis: true,
        lineBreak: false,
      });

    const vehicleMeta = [trip.truck.brand, trip.truck.model].filter(Boolean).join(' ') || '—';
    const fuelTypeLabel = trip.truck.fuelType
      ? FUEL_LABEL[trip.truck.fuelType] || trip.truck.fuelType
      : '—';
    doc
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor('#334155')
      .text(`Marca / Modelo: ${vehicleMeta}`, truckX + 10, y + 39, { width: halfW - 20 })
      .text(`Combustible: ${fuelTypeLabel}`, truckX + 10, y + 51, { width: halfW - 20 });

    y += infoH + 10;

    // ==================== 3. RUTA, MOTIVO Y CARGA ====================
    const descText = trip.description?.trim() || '';
    doc.font('Helvetica').fontSize(8.5);
    const descH = descText
      ? Math.min(doc.heightOfString(descText, { width: pageW - 20 }), 60)
      : 0;
    const routeH = 50 + (descText ? descH + 22 : 0);

    drawBox(left, y, pageW, routeH, '#f8fafc', '#cbd5e1');

    const destW = 246;
    const reasonW = 148;
    const cargoW = pageW - 20 - destW - reasonW;

    doc
      .font('Helvetica-Bold')
      .fontSize(7.5)
      .fillColor('#64748b')
      .text('DESTINO', left + 10, y + 8, { width: destW })
      .text('MOTIVO DE VIAJE', left + 10 + destW, y + 8, { width: reasonW })
      .text('TIPO DE CARGA', left + 10 + destW + reasonW, y + 8, { width: cargoW });

    doc
      .font('Helvetica-Bold')
      .fontSize(10)
      .fillColor('#0f172a')
      .text(trip.destination, left + 10, y + 20, { width: destW - 8, height: 26, ellipsis: true })
      .fontSize(9.5)
      .text(REASON_LABEL[trip.reason] || trip.reason, left + 10 + destW, y + 20, {
        width: reasonW - 8,
      })
      .text(CARGO_LABEL[trip.cargoType] || trip.cargoType, left + 10 + destW + reasonW, y + 20, {
        width: cargoW,
      });

    if (descText) {
      const descTop = y + 48;
      doc
        .save()
        .moveTo(left + 10, descTop)
        .lineTo(right - 10, descTop)
        .lineWidth(0.5)
        .stroke('#cbd5e1')
        .restore();
      doc
        .font('Helvetica-Bold')
        .fontSize(7.5)
        .fillColor('#64748b')
        .text('DESCRIPCIÓN Y OBSERVACIONES INICIALES', left + 10, descTop + 5);
      doc
        .font('Helvetica')
        .fontSize(8.5)
        .fillColor('#1e293b')
        .text(descText, left + 10, descTop + 16, {
          width: pageW - 20,
          height: descH + 4,
          ellipsis: true,
        });
    }

    y += routeH + 10;

    // ==================== 4. SALIDA Y LLEGADA ====================
    const stageH = 88;
    const totalLiters =
      Math.round(((trip.departureFuelLiters ?? 0) + (trip.arrivalFuelLiters ?? 0)) * 100) / 100;
    const duration = fmtDuration(trip.departureAt, trip.arrivalAt);

    // Salida (izquierda)
    drawBox(left, y, halfW, stageH, '#ffffff', '#cbd5e1');
    doc.save();
    doc.roundedRect(left, y, halfW, 18, 4).fill('#fef3c7');
    doc.rect(left, y + 12, halfW, 6).fill('#fef3c7');
    doc.restore();
    doc
      .font('Helvetica-Bold')
      .fontSize(8)
      .fillColor('#92400e')
      .text('CONTROL DE SALIDA', left + 10, y + 5);

    doc
      .font('Helvetica-Bold')
      .fontSize(8.5)
      .fillColor('#475569')
      .text('Fecha y hora:', left + 10, y + 25)
      .font('Helvetica')
      .fillColor('#0f172a')
      .text(fmtCaracasDateTime(trip.departureAt), left + 76, y + 25, { width: halfW - 86 });

    doc
      .font('Helvetica-Bold')
      .fillColor('#475569')
      .text('Combustible:', left + 10, y + 41)
      .font('Helvetica')
      .fillColor('#0f172a')
      .text(
        trip.fueledAtDeparture
          ? `Sí surtió — ${fmtLiters(trip.departureFuelLiters)} L`
          : 'No surtió al salir',
        left + 76,
        y + 41,
        { width: halfW - 86 },
      );

    doc
      .font('Helvetica-Bold')
      .fillColor('#475569')
      .text('Registró:', left + 10, y + 57)
      .font('Helvetica')
      .fillColor('#0f172a')
      .text(trip.createdBy?.name || '—', left + 76, y + 57, { width: halfW - 86 });

    if (trip.arrivalAt) {
      doc
        .font('Helvetica-Bold')
        .fillColor('#475569')
        .text('Total comb.:', left + 10, y + 71)
        .font('Helvetica-Bold')
        .fillColor('#0f172a')
        .text(`${fmtLiters(totalLiters)} L`, left + 76, y + 71);
    }

    // Llegada (derecha)
    drawBox(truckX, y, halfW, stageH, '#ffffff', '#cbd5e1');
    doc.save();
    doc.roundedRect(truckX, y, halfW, 18, 4).fill('#dcfce7');
    doc.rect(truckX, y + 12, halfW, 6).fill('#dcfce7');
    doc.restore();
    doc
      .font('Helvetica-Bold')
      .fontSize(8)
      .fillColor('#166534')
      .text(
        trip.arrivalAt ? 'CONTROL DE LLEGADA' : 'CONTROL DE LLEGADA (LLENAR AL REGRESAR)',
        truckX + 10,
        y + 5,
      );

    if (trip.arrivalAt) {
      doc
        .font('Helvetica-Bold')
        .fontSize(8.5)
        .fillColor('#475569')
        .text('Fecha y hora:', truckX + 10, y + 25)
        .font('Helvetica')
        .fillColor('#0f172a')
        .text(fmtCaracasDateTime(trip.arrivalAt), truckX + 76, y + 25, { width: halfW - 86 });

      doc
        .font('Helvetica-Bold')
        .fillColor('#475569')
        .text('Duración:', truckX + 10, y + 41)
        .font('Helvetica')
        .fillColor('#0f172a')
        .text(duration || '—', truckX + 76, y + 41);

      doc
        .font('Helvetica-Bold')
        .fillColor('#475569')
        .text('Combustible:', truckX + 10, y + 57)
        .font('Helvetica')
        .fillColor('#0f172a')
        .text(
          trip.fueledAtArrival
            ? `Sí surtió — ${fmtLiters(trip.arrivalFuelLiters)} L`
            : 'No surtió al llegar',
          truckX + 76,
          y + 57,
          { width: halfW - 86 },
        );

      doc
        .font('Helvetica-Bold')
        .fillColor('#475569')
        .text('Cerró:', truckX + 10, y + 71)
        .font('Helvetica')
        .fillColor('#0f172a')
        .text(trip.closedBy?.name || '—', truckX + 76, y + 71, { width: halfW - 86 });
    } else {
      // Campos en blanco listos para anotar a mano al regresar
      doc
        .font('Helvetica')
        .fontSize(8.5)
        .fillColor('#334155')
        .text('Fecha llegada:  ____ / ____ / ______', truckX + 10, y + 26);

      doc.text('Hora llegada:    ____ : ____', truckX + 10, y + 43);
      drawCheckbox(truckX + 140, y + 42.5);
      doc.text('am', truckX + 152, y + 43);
      drawCheckbox(truckX + 174, y + 42.5);
      doc.text('pm', truckX + 186, y + 43);

      doc.text('¿Surtió al llegar?', truckX + 10, y + 61);
      drawCheckbox(truckX + 86, y + 60.5);
      doc.text('Sí', truckX + 98, y + 61);
      drawCheckbox(truckX + 116, y + 60.5);
      doc.text('No', truckX + 128, y + 61);
      doc.text('Litros: ________ L', truckX + 150, y + 61);

      doc
        .fontSize(7.5)
        .fillColor('#64748b')
        .text('(Entregar esta hoja firmada al departamento para carga en sistema)', truckX + 10, y + 75);
    }

    y += stageH + 12;

    // ==================== 5. OBSERVACIONES DEL CHOFER (A MANO) ====================
    // Reserva espacio fijo al pie para firmas (74pt) + pie de página (16pt)
    const signaturesBlockH = 74;
    const footerH = 16;
    const obsBoxBottom = bottomLimit - signaturesBlockH - footerH - 8;
    const obsBoxH = Math.max(170, obsBoxBottom - y);

    drawBox(left, y, pageW, obsBoxH, '#ffffff', '#64748b');

    // Cabecera oscura del bloque de observaciones
    doc.save();
    doc.roundedRect(left, y, pageW, 22, 4).fill('#1e293b');
    doc.rect(left, y + 14, pageW, 8).fill('#1e293b');
    doc.restore();
    doc
      .font('Helvetica-Bold')
      .fontSize(9)
      .fillColor('#ffffff')
      .text(
        'OBSERVACIONES DEL CHOFER  —  ESCRIBIR A MANO PARA CARGAR EN EL SISTEMA',
        left + 10,
        y + 7,
        { width: pageW - 20 },
      );

    let cursorY = y + 29;
    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor('#475569')
      .text(
        'Indique novedades en vía, tiempos de espera, entrega/recepción de carga, peajes, gastos, combustible o incidencias del vehículo:',
        left + 10,
        cursorY,
        { width: pageW - 20 },
      );
    cursorY = doc.y + 8;

    const existingNotes = trip.arrivalNotes?.trim() || '';
    if (existingNotes) {
      doc.font('Helvetica').fontSize(8.5);
      const maxNotesH = Math.min(obsBoxH * 0.4, 110);
      const notesTextH = Math.min(
        doc.heightOfString(existingNotes, { width: pageW - 32 }),
        maxNotesH,
      );
      const savedBoxH = notesTextH + 22;
      drawBox(left + 10, cursorY, pageW - 20, savedBoxH, '#f8fafc', '#cbd5e1');
      doc
        .font('Helvetica-Bold')
        .fontSize(7.5)
        .fillColor('#475569')
        .text('OBSERVACIONES YA CARGADAS EN EL SISTEMA:', left + 16, cursorY + 5);
      doc
        .font('Helvetica')
        .fontSize(8.5)
        .fillColor('#0f172a')
        .text(existingNotes, left + 16, cursorY + 16, {
          width: pageW - 32,
          height: notesTextH + 2,
          ellipsis: true,
        });
      cursorY += savedBoxH + 10;

      doc
        .font('Helvetica-Bold')
        .fontSize(7.5)
        .fillColor('#64748b')
        .text('NOTAS ADICIONALES A MANO:', left + 10, cursorY);
      cursorY += 16;
    } else {
      cursorY += 14;
    }

    // Líneas rayadas amplias (24 pt de separación) para escribir cómodamente con bolígrafo
    const lineStep = 24;
    const maxLineY = y + obsBoxH - 12;
    doc.save().lineWidth(0.6).strokeColor('#94a3b8');
    while (cursorY <= maxLineY) {
      doc.moveTo(left + 12, cursorY).lineTo(right - 12, cursorY).stroke();
      cursorY += lineStep;
    }
    doc.restore();

    // ==================== 6. FIRMAS Y PIE DE PÁGINA ====================
    const sigTop = obsBoxBottom + 14;
    const sigColW = (pageW - 36) / 3;
    const sigLineY = sigTop + 34;

    const sigs = [
      {
        title: 'Firma del Chofer',
        sub: trip.driver.document
          ? `${trip.driver.name} · CI: ${trip.driver.document}`
          : trip.driver.name,
      },
      {
        title: 'Despacho / Salida',
        sub: trip.createdBy?.name || 'Responsable de despacho',
      },
      {
        title: 'Recepción / Carga en Sistema',
        sub: trip.closedBy?.name || 'Nombre y firma',
      },
    ];

    sigs.forEach((s, idx) => {
      const sx = left + idx * (sigColW + 18);
      doc
        .save()
        .moveTo(sx, sigLineY)
        .lineTo(sx + sigColW, sigLineY)
        .lineWidth(0.8)
        .stroke('#334155')
        .restore();
      doc
        .font('Helvetica-Bold')
        .fontSize(8)
        .fillColor('#0f172a')
        .text(s.title, sx, sigLineY + 4, { width: sigColW, align: 'center' });
      doc
        .font('Helvetica')
        .fontSize(7.5)
        .fillColor('#475569')
        .text(s.sub, sx, sigLineY + 15, {
          width: sigColW,
          align: 'center',
          ellipsis: true,
          lineBreak: false,
        });
    });

    const footerY = bottomLimit - 10;
    doc
      .save()
      .moveTo(left, footerY - 4)
      .lineTo(right, footerY - 4)
      .lineWidth(0.4)
      .stroke('#cbd5e1')
      .restore();
    doc
      .font('Helvetica')
      .fontSize(7.5)
      .fillColor('#64748b')
      .text(`Impreso: ${fmtCaracasDateTime(new Date())} (Hora Caracas)`, left, footerY, {
        width: pageW / 2,
      })
      .text(`Trinity ERP · Control de Camiones · ${trip.number}`, left + pageW / 2, footerY, {
        width: pageW / 2,
        align: 'right',
      });

    doc.end();
  });
}

@Injectable()
export class FleetTripPdfService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly fleetService: FleetService,
  ) {}

  async generateTripPdf(id: string): Promise<{ buffer: Buffer; number: string }> {
    const [trip, config] = await Promise.all([
      this.fleetService.findOneTrip(id),
      this.prisma.companyConfig.findUnique({
        where: { id: 'singleton' },
        select: { companyName: true, rif: true },
      }),
    ]);

    if (!trip) {
      throw new NotFoundException('Viaje no encontrado');
    }

    const buffer = await renderTripPdfBuffer(trip, {
      companyName: config?.companyName || 'Trinity ERP',
      rif: config?.rif || null,
    });

    return { buffer, number: trip.number };
  }
}
