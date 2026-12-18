import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsNumber, IsInt, IsIn, Min, IsDateString } from 'class-validator';

// Editar la cabecera de una corrida (solo en BORRADOR): fecha de la tasa, tasa y/o versión de cálculo.
export class UpdatePayrollRunDto {
  @ApiProperty({ required: false, description: 'Fecha-Caracas de la tasa (YYYY-MM-DD)' })
  @IsOptional()
  @IsDateString()
  rateDate?: string;

  @ApiProperty({ required: false, description: 'Tasa de cambio (Bs/$). Editable aunque no exista tasa registrada de ese dia.' })
  @IsOptional()
  @IsNumber()
  @Min(0.0001)
  exchangeRate?: number;

  @ApiProperty({ required: false, description: 'Versión de cálculo (1 = clásica, 2 = descanso promediado + dom/feriado). Recalcula todas las líneas.' })
  @IsOptional()
  @IsInt()
  @IsIn([1, 2])
  calcVersion?: number;
}
