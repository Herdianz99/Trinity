import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ListPrintJobsDto } from './dto/list-print-jobs.dto';
import { caracasDayStart, caracasDayEnd } from '../../common/timezone';

@Injectable()
export class PrintJobsService {
  constructor(private readonly prisma: PrismaService) {}

  async findPending(printAreaId: string) {
    const jobs = await this.prisma.printJob.findMany({
      where: {
        printAreaId,
        status: 'PENDING',
      },
      include: {
        invoice: {
          select: {
            id: true,
            number: true,
            customer: { select: { name: true, documentType: true, rif: true } },
            seller: { select: { name: true } },
          },
        },
        creditDebitNote: {
          select: {
            id: true,
            number: true,
            invoice: {
              select: {
                number: true,
                customer: { select: { name: true, documentType: true, rif: true } },
                seller: { select: { name: true } },
              },
            },
          },
        },
        printArea: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    // Compatibilidad con reimpresiones de comandas creadas antes de guardar `location`:
    // si algún ítem no trae la propiedad `location`, la completamos por código de producto.
    const missingCodes = new Set<string>();
    for (const job of jobs) {
      if (!Array.isArray(job.items)) continue;
      for (const raw of job.items as any[]) {
        if (raw && raw.location === undefined && typeof raw.code === 'string' && raw.code) {
          missingCodes.add(raw.code);
        }
      }
    }
    if (missingCodes.size === 0) return jobs;

    const products = await this.prisma.product.findMany({
      where: { code: { in: Array.from(missingCodes) } },
      select: { code: true, location: true },
    });
    const locByCode = new Map(products.map((p) => [p.code, p.location?.trim() ?? '']));

    return jobs.map((job) => ({
      ...job,
      items: Array.isArray(job.items)
        ? (job.items as any[]).map((raw) =>
            raw && raw.location === undefined
              ? { ...raw, location: locByCode.get(raw.code) ?? '' }
              : raw,
          )
        : job.items,
    }));
  }

  async markPrinted(id: string) {
    const job = await this.prisma.printJob.findUnique({ where: { id } });
    if (!job) throw new NotFoundException('Trabajo de impresion no encontrado');

    return this.prisma.printJob.update({
      where: { id },
      data: { status: 'PRINTED' },
    });
  }

  async markFailed(id: string, reason?: string) {
    const job = await this.prisma.printJob.findUnique({ where: { id } });
    if (!job) throw new NotFoundException('Trabajo de impresion no encontrado');

    return this.prisma.printJob.update({
      where: { id },
      data: {
        status: 'FAILED',
        failureReason: reason?.slice(0, 500) ?? null,
      },
    });
  }

  /**
   * Reserva atomica de una comanda: solo tiene exito si seguia PENDING.
   * Pasa la comanda a PRINTING. Si varias pestanas/PCs de la misma zona
   * consultan a la vez, solo UNA obtiene count === 1; las demas reciben
   * false y no imprimen. Asi se evita la impresion duplicada.
   */
  async claim(id: string): Promise<{ claimed: boolean }> {
    const result = await this.prisma.printJob.updateMany({
      where: { id, status: 'PENDING' },
      data: { status: 'PRINTING' },
    });
    return { claimed: result.count === 1 };
  }

  async findAll(query: ListPrintJobsDto) {
    const where: any = {};

    if (query.from || query.to) {
      where.createdAt = {};
      if (query.from) {
        where.createdAt.gte = caracasDayStart(query.from);
      }
      if (query.to) {
        where.createdAt.lte = caracasDayEnd(query.to);
      }
    }

    if (query.printAreaId) where.printAreaId = query.printAreaId;
    if (query.status) where.status = query.status;
    if (query.invoiceNumber) {
      where.invoice = {
        number: { contains: query.invoiceNumber, mode: 'insensitive' },
      };
    }

    return this.prisma.printJob.findMany({
      where,
      include: {
        invoice: { select: { id: true, number: true } },
        creditDebitNote: { select: { id: true, number: true } },
        printArea: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });
  }

  /**
   * Reimprime TODAS las comandas de una factura. Por cada zona toma la comanda
   * mas reciente y crea un clon nuevo (isReprint=true, status=PENDING) que la
   * PC de esa zona imprimira en su siguiente poll. Devuelve cuantas zonas se
   * reencolaron. Multi-tabla -> transaccion.
   */
  async reprintByInvoice(invoiceId: string): Promise<{ zones: number }> {
    const jobs = await this.prisma.printJob.findMany({
      where: { invoiceId },
      orderBy: { createdAt: 'desc' },
    });

    if (jobs.length === 0) {
      throw new NotFoundException('Esta factura no tiene comandas');
    }

    // Una comanda (la mas reciente) por zona
    const byArea = new Map<string, (typeof jobs)[number]>();
    for (const job of jobs) {
      if (!byArea.has(job.printAreaId)) byArea.set(job.printAreaId, job);
    }

    const originals = Array.from(byArea.values());

    await this.prisma.$transaction(
      originals.map((job) =>
        this.prisma.printJob.create({
          data: {
            invoiceId: job.invoiceId,
            printAreaId: job.printAreaId,
            items: job.items as any,
            isReprint: true,
            reprintOfId: job.id,
            status: 'PENDING',
          },
        }),
      ),
    );

    return { zones: originals.length };
  }

  /**
   * Reimprime TODAS las comandas de una nota de crédito (devolución). Igual que
   * reprintByInvoice pero por `creditDebitNoteId`: por cada zona toma la comanda
   * más reciente y crea un clon nuevo (isReprint=true, status=PENDING).
   */
  async reprintByNote(creditDebitNoteId: string): Promise<{ zones: number }> {
    const jobs = await this.prisma.printJob.findMany({
      where: { creditDebitNoteId },
      orderBy: { createdAt: 'desc' },
    });

    if (jobs.length === 0) {
      throw new NotFoundException('Esta nota no tiene comandas');
    }

    // Una comanda (la más reciente) por zona
    const byArea = new Map<string, (typeof jobs)[number]>();
    for (const job of jobs) {
      if (!byArea.has(job.printAreaId)) byArea.set(job.printAreaId, job);
    }

    const originals = Array.from(byArea.values());

    await this.prisma.$transaction(
      originals.map((job) =>
        this.prisma.printJob.create({
          data: {
            creditDebitNoteId: job.creditDebitNoteId,
            printAreaId: job.printAreaId,
            items: job.items as any,
            isReprint: true,
            reprintOfId: job.id,
            status: 'PENDING',
          },
        }),
      ),
    );

    return { zones: originals.length };
  }
}
