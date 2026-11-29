import {
  IsString,
  IsOptional,
  IsBoolean,
  IsEnum,
  IsNumber,
  IsDateString,
  MinLength,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  TruckTripReason,
  TruckCargoType,
  TruckTripStatus,
  TruckFuelType,
} from '@prisma/client';

// ==================== CHOFERES ====================

export class CreateDriverDto {
  @IsString()
  @MinLength(2, { message: 'El nombre del chofer debe tener al menos 2 caracteres' })
  @MaxLength(120)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  document?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class UpdateDriverDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  document?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

// ==================== CAMIONES ====================

export class CreateTruckDto {
  @IsString()
  @MinLength(2, { message: 'La placa es obligatoria' })
  @MaxLength(30)
  plate: string;

  @IsString()
  @MinLength(2, { message: 'La descripción o alias del camión es obligatoria' })
  @MaxLength(120)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  brand?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  model?: string;

  @IsOptional()
  @IsEnum(TruckFuelType)
  fuelType?: TruckFuelType | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}

export class UpdateTruckDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(30)
  plate?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  brand?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  model?: string | null;

  @IsOptional()
  @IsEnum(TruckFuelType)
  fuelType?: TruckFuelType | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

// ==================== VIAJES ====================

export class CreateTripDto {
  @IsOptional()
  @IsString()
  reportDate?: string; // YYYY-MM-DD (default hoy en Caracas)

  @IsString()
  driverId: string;

  @IsString()
  truckId: string;

  @IsString()
  @MinLength(2, { message: 'El destino es obligatorio' })
  @MaxLength(200)
  destination: string;

  @IsEnum(TruckTripReason)
  reason: TruckTripReason;

  @IsEnum(TruckCargoType)
  cargoType: TruckCargoType;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @IsOptional()
  @IsBoolean()
  fueledAtDeparture?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  departureFuelLiters?: number | null;

  @IsDateString({}, { message: 'La fecha/hora de salida debe ser válida' })
  departureAt: string;

  @IsOptional()
  @IsDateString({}, { message: 'La fecha/hora de llegada debe ser válida' })
  arrivalAt?: string | null;

  @IsOptional()
  @IsBoolean()
  fueledAtArrival?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  arrivalFuelLiters?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  arrivalNotes?: string;
}

export class UpdateTripDto {
  @IsOptional()
  @IsString()
  reportDate?: string;

  @IsOptional()
  @IsString()
  driverId?: string;

  @IsOptional()
  @IsString()
  truckId?: string;

  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  destination?: string;

  @IsOptional()
  @IsEnum(TruckTripReason)
  reason?: TruckTripReason;

  @IsOptional()
  @IsEnum(TruckCargoType)
  cargoType?: TruckCargoType;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string | null;

  @IsOptional()
  @IsBoolean()
  fueledAtDeparture?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  departureFuelLiters?: number | null;

  @IsOptional()
  @IsDateString()
  departureAt?: string;

  @IsOptional()
  @IsDateString()
  arrivalAt?: string | null;

  @IsOptional()
  @IsBoolean()
  fueledAtArrival?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  arrivalFuelLiters?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  arrivalNotes?: string | null;
}

export class ArriveTripDto {
  @IsDateString({}, { message: 'La fecha/hora de llegada es obligatoria' })
  arrivalAt: string;

  @IsOptional()
  @IsBoolean()
  fueledAtArrival?: boolean;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  arrivalFuelLiters?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  arrivalNotes?: string | null;
}

export class QueryTripsDto {
  @IsOptional()
  @IsString()
  dateFrom?: string;

  @IsOptional()
  @IsString()
  dateTo?: string;

  @IsOptional()
  @IsString()
  driverId?: string;

  @IsOptional()
  @IsString()
  truckId?: string;

  @IsOptional()
  @IsEnum(TruckTripReason)
  reason?: TruckTripReason;

  @IsOptional()
  @IsEnum(TruckCargoType)
  cargoType?: TruckCargoType;

  @IsOptional()
  @IsEnum(TruckTripStatus)
  status?: TruckTripStatus;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  page?: string;

  @IsOptional()
  @IsString()
  limit?: string;

  @IsOptional()
  @IsString()
  all?: string;
}
