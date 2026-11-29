import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { caracasDateKey } from '../../common/timezone';
import {
  normalizePlate,
  summarizeTrips,
  validateTripTimingAndFuel,
} from './fleet.rules';
import {
  CreateDriverDto,
  UpdateDriverDto,
  CreateTruckDto,
  UpdateTruckDto,
  CreateTripDto,
  UpdateTripDto,
  ArriveTripDto,
  QueryTripsDto,
} from './dto/fleet.dto';

const TRIP_CORRELATIVE_LOCK_ID = 7819901;

const TRIP_INCLUDE = {
  driver: { select: { id: true, name: true, document: true, phone: true, isActive: true } },
  truck: {
    select: {
      id: true,
      plate: true,
      name: true,
      brand: true,
      model: true,
      fuelType: true,
      isActive: true,
    },
  },
  createdBy: { select: { id: true, name: true } },
  closedBy: { select: { id: true, name: true } },
} satisfies Prisma.TruckTripInclude;

function cleanOptionalText(value: string | null | undefined): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function parseReportDate(raw?: string): Date {
  if (!raw) return caracasDateKey();
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return new Date(`${trimmed}T00:00:00.000Z`);
  }
  const d = new Date(trimmed);
  if (Number.isNaN(d.getTime())) {
    throw new BadRequestException('Fecha del reporte inválida');
  }
  return caracasDateKey(d);
}

@Injectable()
export class FleetService {
  constructor(private readonly prisma: PrismaService) {}

  // ==================== CHOFERES ====================

  async findAllDrivers(activeOnly?: boolean, search?: string) {
    const where: Prisma.DriverWhereInput = {};
    if (activeOnly) where.isActive = true;
    const q = search?.trim();
    if (q) {
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { document: { contains: q, mode: 'insensitive' } },
        { phone: { contains: q, mode: 'insensitive' } },
      ];
    }

    return this.prisma.driver.findMany({
      where,
      include: { _count: { select: { trips: true } } },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    });
  }

  async createDriver(dto: CreateDriverDto) {
    const name = dto.name.trim();
    if (name.length < 2) {
      throw new BadRequestException('El nombre del chofer es obligatorio');
    }
    return this.prisma.driver.create({
      data: {
        name,
        document: cleanOptionalText(dto.document) ?? null,
        phone: cleanOptionalText(dto.phone) ?? null,
        notes: cleanOptionalText(dto.notes) ?? null,
      },
      include: { _count: { select: { trips: true } } },
    });
  }

  async updateDriver(id: string, dto: UpdateDriverDto) {
    const existing = await this.prisma.driver.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Chofer no encontrado');

    const data: Prisma.DriverUpdateInput = {};
    if (dto.name !== undefined) {
      const name = dto.name.trim();
      if (name.length < 2) {
        throw new BadRequestException('El nombre del chofer debe tener al menos 2 caracteres');
      }
      data.name = name;
    }
    if (dto.document !== undefined) data.document = cleanOptionalText(dto.document) ?? null;
    if (dto.phone !== undefined) data.phone = cleanOptionalText(dto.phone) ?? null;
    if (dto.notes !== undefined) data.notes = cleanOptionalText(dto.notes) ?? null;
    if (dto.isActive !== undefined) data.isActive = dto.isActive;

    return this.prisma.driver.update({
      where: { id },
      data,
      include: { _count: { select: { trips: true } } },
    });
  }

  // ==================== CAMIONES ====================

  async findAllTrucks(activeOnly?: boolean, search?: string) {
    const where: Prisma.TruckWhereInput = {};
    if (activeOnly) where.isActive = true;
    const q = search?.trim();
    if (q) {
      where.OR = [
        { plate: { contains: q, mode: 'insensitive' } },
        { name: { contains: q, mode: 'insensitive' } },
        { brand: { contains: q, mode: 'insensitive' } },
        { model: { contains: q, mode: 'insensitive' } },
      ];
    }

    return this.prisma.truck.findMany({
      where,
      include: { _count: { select: { trips: true } } },
      orderBy: [{ isActive: 'desc' }, { plate: 'asc' }],
    });
  }

  async createTruck(dto: CreateTruckDto) {
    const plate = normalizePlate(dto.plate);
    if (plate.length < 2) {
      throw new BadRequestException('La placa es obligatoria');
    }
    const name = dto.name.trim();
    if (name.length < 2) {
      throw new BadRequestException('La descripción del camión es obligatoria');
    }

    const dup = await this.prisma.truck.findUnique({ where: { plate } });
    if (dup) {
      throw new ConflictException(`Ya existe un camión registrado con la placa ${plate}`);
    }

    return this.prisma.truck.create({
      data: {
        plate,
        name,
        brand: cleanOptionalText(dto.brand) ?? null,
        model: cleanOptionalText(dto.model) ?? null,
        fuelType: dto.fuelType ?? null,
        notes: cleanOptionalText(dto.notes) ?? null,
      },
      include: { _count: { select: { trips: true } } },
    });
  }

  async updateTruck(id: string, dto: UpdateTruckDto) {
    const existing = await this.prisma.truck.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Camión no encontrado');

    const data: Prisma.TruckUpdateInput = {};
    if (dto.plate !== undefined) {
      const plate = normalizePlate(dto.plate);
      if (plate.length < 2) {
        throw new BadRequestException('La placa es obligatoria');
      }
      if (plate !== existing.plate) {
        const dup = await this.prisma.truck.findUnique({ where: { plate } });
        if (dup) {
          throw new ConflictException(`Ya existe un camión registrado con la placa ${plate}`);
        }
      }
      data.plate = plate;
    }
    if (dto.name !== undefined) {
      const name = dto.name.trim();
      if (name.length < 2) {
        throw new BadRequestException('La descripción del camión es obligatoria');
      }
      data.name = name;
    }
    if (dto.brand !== undefined) data.brand = cleanOptionalText(dto.brand) ?? null;
    if (dto.model !== undefined) data.model = cleanOptionalText(dto.model) ?? null;
    if (dto.fuelType !== undefined) data.fuelType = dto.fuelType ?? null;
    if (dto.notes !== undefined) data.notes = cleanOptionalText(dto.notes) ?? null;
    if (dto.isActive !== undefined) data.isActive = dto.isActive;

    return this.prisma.truck.update({
      where: { id },
      data,
      include: { _count: { select: { trips: true } } },
    });
  }

  // ==================== VIAJES ====================

  async findAllTrips(query: QueryTripsDto) {
    const where: Prisma.TruckTripWhereInput = {};

    if (query.dateFrom || query.dateTo) {
      where.reportDate = {};
      if (query.dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(query.dateFrom)) {
        where.reportDate.gte = new Date(`${query.dateFrom}T00:00:00.000Z`);
      }
      if (query.dateTo && /^\d{4}-\d{2}-\d{2}$/.test(query.dateTo)) {
        where.reportDate.lte = new Date(`${query.dateTo}T23:59:59.999Z`);
      }
    }

    if (query.driverId) where.driverId = query.driverId;
    if (query.truckId) where.truckId = query.truckId;
    if (query.reason) where.reason = query.reason;
    if (query.cargoType) where.cargoType = query.cargoType;
    if (query.status) where.status = query.status;

    const q = query.search?.trim();
    if (q) {
      where.OR = [
        { number: { contains: q, mode: 'insensitive' } },
        { destination: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
        { arrivalNotes: { contains: q, mode: 'insensitive' } },
        { driver: { name: { contains: q, mode: 'insensitive' } } },
        { truck: { plate: { contains: q, mode: 'insensitive' } } },
        { truck: { name: { contains: q, mode: 'insensitive' } } },
      ];
    }

    const fetchAll = query.all === '1' || query.all === 'true';
    const page = Math.max(1, parseInt(query.page || '1', 10) || 1);
    const limit = fetchAll
      ? 5000
      : Math.min(200, Math.max(1, parseInt(query.limit || '50', 10) || 50));

    const [items, total, inRouteNow, summaryRows] = await Promise.all([
      this.prisma.truckTrip.findMany({
        where,
        include: TRIP_INCLUDE,
        orderBy: [{ reportDate: 'desc' }, { departureAt: 'desc' }, { createdAt: 'desc' }],
        skip: fetchAll ? 0 : (page - 1) * limit,
        take: limit,
      }),
      this.prisma.truckTrip.count({ where }),
      this.prisma.truckTrip.count({ where: { status: 'IN_ROUTE' } }),
      this.prisma.truckTrip.findMany({
        where,
        select: {
          status: true,
          reason: true,
          departureFuelLiters: true,
          arrivalFuelLiters: true,
        },
      }),
    ]);

    return {
      items,
      total,
      page: fetchAll ? 1 : page,
      limit,
      totalPages: fetchAll ? 1 : Math.max(1, Math.ceil(total / limit)),
      summary: summarizeTrips(summaryRows, inRouteNow),
    };
  }

  async findOneTrip(id: string) {
    const trip = await this.prisma.truckTrip.findUnique({
      where: { id },
      include: TRIP_INCLUDE,
    });
    if (!trip) throw new NotFoundException('Viaje no encontrado');
    return trip;
  }

  async createTrip(dto: CreateTripDto, userId: string) {
    const destination = dto.destination.trim();
    if (destination.length < 2) {
      throw new BadRequestException('El destino es obligatorio');
    }

    const [driver, truck] = await Promise.all([
      this.prisma.driver.findUnique({ where: { id: dto.driverId } }),
      this.prisma.truck.findUnique({ where: { id: dto.truckId } }),
    ]);
    if (!driver || !driver.isActive) {
      throw new BadRequestException('El chofer seleccionado no existe o está inactivo');
    }
    if (!truck || !truck.isActive) {
      throw new BadRequestException('El camión seleccionado no existe o está inactivo');
    }

    const reportDate = parseReportDate(dto.reportDate);
    const departureAt = new Date(dto.departureAt);
    const arrivalAt = dto.arrivalAt ? new Date(dto.arrivalAt) : null;

    const checked = validateTripTimingAndFuel({
      departureAt,
      arrivalAt,
      fueledAtDeparture: Boolean(dto.fueledAtDeparture),
      departureFuelLiters: dto.departureFuelLiters ?? null,
      fueledAtArrival: Boolean(dto.fueledAtArrival),
      arrivalFuelLiters: dto.arrivalFuelLiters ?? null,
    });
    if (!checked.ok) {
      throw new BadRequestException(checked.error);
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${TRIP_CORRELATIVE_LOCK_ID})`;
      const last = await tx.truckTrip.findFirst({
        orderBy: { number: 'desc' },
        select: { number: true },
      });
      const lastNum = last?.number ? parseInt(last.number.replace(/^VJE-/, ''), 10) || 0 : 0;
      const number = `VJE-${String(lastNum + 1).padStart(4, '0')}`;

      return tx.truckTrip.create({
        data: {
          number,
          reportDate,
          driverId: driver.id,
          truckId: truck.id,
          destination,
          reason: dto.reason,
          cargoType: dto.cargoType,
          description: cleanOptionalText(dto.description) ?? null,
          fueledAtDeparture: checked.fueledAtDeparture,
          departureFuelLiters: checked.departureFuelLiters,
          departureAt,
          arrivalAt,
          fueledAtArrival: checked.fueledAtArrival,
          arrivalFuelLiters: checked.arrivalFuelLiters,
          arrivalNotes: arrivalAt ? cleanOptionalText(dto.arrivalNotes) ?? null : null,
          status: checked.status,
          createdById: userId || null,
          closedById: checked.status === 'COMPLETED' ? userId || null : null,
        },
        include: TRIP_INCLUDE,
      });
    });
  }

  async updateTrip(id: string, dto: UpdateTripDto, userId: string) {
    const existing = await this.prisma.truckTrip.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Viaje no encontrado');
    if (existing.status === 'CANCELLED') {
      throw new BadRequestException('No se puede editar un viaje anulado');
    }

    if (dto.driverId && dto.driverId !== existing.driverId) {
      const driver = await this.prisma.driver.findUnique({ where: { id: dto.driverId } });
      if (!driver || !driver.isActive) {
        throw new BadRequestException('El chofer seleccionado no existe o está inactivo');
      }
    }
    if (dto.truckId && dto.truckId !== existing.truckId) {
      const truck = await this.prisma.truck.findUnique({ where: { id: dto.truckId } });
      if (!truck || !truck.isActive) {
        throw new BadRequestException('El camión seleccionado no existe o está inactivo');
      }
    }

    const destination =
      dto.destination !== undefined ? dto.destination.trim() : existing.destination;
    if (destination.length < 2) {
      throw new BadRequestException('El destino es obligatorio');
    }

    const reportDate =
      dto.reportDate !== undefined ? parseReportDate(dto.reportDate) : existing.reportDate;
    const departureAt =
      dto.departureAt !== undefined ? new Date(dto.departureAt) : existing.departureAt;
    const arrivalAt =
      dto.arrivalAt === undefined
        ? existing.arrivalAt
        : dto.arrivalAt === null || dto.arrivalAt === ''
          ? null
          : new Date(dto.arrivalAt);

    const fueledAtDeparture =
      dto.fueledAtDeparture !== undefined ? dto.fueledAtDeparture : existing.fueledAtDeparture;
    const departureFuelLiters =
      dto.departureFuelLiters !== undefined
        ? dto.departureFuelLiters
        : existing.departureFuelLiters;
    const fueledAtArrival =
      dto.fueledAtArrival !== undefined ? dto.fueledAtArrival : existing.fueledAtArrival;
    const arrivalFuelLiters =
      dto.arrivalFuelLiters !== undefined ? dto.arrivalFuelLiters : existing.arrivalFuelLiters;

    const checked = validateTripTimingAndFuel({
      departureAt,
      arrivalAt,
      fueledAtDeparture,
      departureFuelLiters,
      fueledAtArrival,
      arrivalFuelLiters,
    });
    if (!checked.ok) {
      throw new BadRequestException(checked.error);
    }

    let closedById = existing.closedById;
    if (checked.status === 'IN_ROUTE') {
      closedById = null;
    } else if (!closedById) {
      closedById = userId || null;
    }

    return this.prisma.truckTrip.update({
      where: { id },
      data: {
        reportDate,
        driverId: dto.driverId ?? existing.driverId,
        truckId: dto.truckId ?? existing.truckId,
        destination,
        reason: dto.reason ?? existing.reason,
        cargoType: dto.cargoType ?? existing.cargoType,
        description:
          dto.description !== undefined
            ? cleanOptionalText(dto.description) ?? null
            : existing.description,
        fueledAtDeparture: checked.fueledAtDeparture,
        departureFuelLiters: checked.departureFuelLiters,
        departureAt,
        arrivalAt,
        fueledAtArrival: checked.fueledAtArrival,
        arrivalFuelLiters: checked.arrivalFuelLiters,
        arrivalNotes:
          dto.arrivalNotes !== undefined
            ? cleanOptionalText(dto.arrivalNotes) ?? null
            : existing.arrivalNotes,
        status: checked.status,
        closedById,
      },
      include: TRIP_INCLUDE,
    });
  }

  async arriveTrip(id: string, dto: ArriveTripDto, userId: string) {
    const existing = await this.prisma.truckTrip.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Viaje no encontrado');
    if (existing.status !== 'IN_ROUTE') {
      throw new BadRequestException('Solo se puede registrar llegada en viajes que estén En ruta');
    }

    const arrivalAt = new Date(dto.arrivalAt);
    const checked = validateTripTimingAndFuel({
      departureAt: existing.departureAt,
      arrivalAt,
      fueledAtDeparture: existing.fueledAtDeparture,
      departureFuelLiters: existing.departureFuelLiters,
      fueledAtArrival: Boolean(dto.fueledAtArrival),
      arrivalFuelLiters: dto.arrivalFuelLiters ?? null,
    });
    if (!checked.ok) {
      throw new BadRequestException(checked.error);
    }

    return this.prisma.truckTrip.update({
      where: { id },
      data: {
        arrivalAt,
        fueledAtArrival: checked.fueledAtArrival,
        arrivalFuelLiters: checked.arrivalFuelLiters,
        arrivalNotes: cleanOptionalText(dto.arrivalNotes) ?? existing.arrivalNotes,
        status: 'COMPLETED',
        closedById: userId || null,
      },
      include: TRIP_INCLUDE,
    });
  }

  async cancelTrip(id: string) {
    const existing = await this.prisma.truckTrip.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Viaje no encontrado');
    if (existing.status === 'CANCELLED') {
      throw new BadRequestException('El viaje ya está anulado');
    }

    return this.prisma.truckTrip.update({
      where: { id },
      data: { status: 'CANCELLED' },
      include: TRIP_INCLUDE,
    });
  }
}
