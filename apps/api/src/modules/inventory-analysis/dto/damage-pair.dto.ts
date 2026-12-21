import { IsString, IsNotEmpty, IsOptional, IsNumber, Min, Max, ValidateIf } from 'class-validator';
import { Type } from 'class-transformer';

export class CreateDamagePairDto {
  @IsString()
  @IsNotEmpty({ message: 'Debe seleccionar el artículo bueno' })
  goodProductId: string;

  @IsString()
  @IsNotEmpty({ message: 'Debe seleccionar el artículo dañado/partido' })
  damagedProductId: string;

  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Type(() => Number)
  @IsNumber()
  @Min(0.1)
  @Max(100)
  maxDamagePct?: number | null;
}

export class UpdateDamagePairDto {
  @IsOptional()
  @ValidateIf((_, v) => v !== null)
  @Type(() => Number)
  @IsNumber()
  @Min(0.1)
  @Max(100)
  maxDamagePct?: number | null;
}
