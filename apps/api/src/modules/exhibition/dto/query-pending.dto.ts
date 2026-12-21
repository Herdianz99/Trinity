import { IsOptional, IsString, IsIn, IsInt, Min, Max } from 'class-validator';
import { Transform } from 'class-transformer';

export class QueryPendingDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  categoryId?: string;

  @IsOptional()
  @IsString()
  brandId?: string;

  // IDs de PrintArea a excluir, separados por coma.
  @IsOptional()
  @IsString()
  excludePrintAreaIds?: string;

  // Si es 'true', excluye automaticamente zonas tipo "Despacho Externo" (util en descargas/llamadas directas).
  @IsOptional()
  @IsString()
  @IsIn(['true', 'false'])
  excludeDefaultAreas?: string;

  @IsOptional()
  @IsString()
  @IsIn(['since_purchase', '30d', '60d', '90d'])
  salesWindow?: 'since_purchase' | '30d' | '60d' | '90d';

  @IsOptional()
  @IsString()
  @IsIn(['priority', 'oldest', 'least_sold'])
  sort?: 'priority' | 'oldest' | 'least_sold';

  @IsOptional()
  @IsString()
  @IsIn(['true', 'false'])
  zeroSalesOnly?: string;

  @IsOptional()
  @Transform(({ value }) => (value === '' || value === undefined ? undefined : parseInt(value, 10)))
  @IsInt()
  @Min(0)
  @Max(3650)
  minDays?: number;

  @IsOptional()
  @IsString()
  @IsIn(['true', 'false'])
  includeWithoutPurchase?: string;

  @IsOptional()
  @Transform(({ value }) => (value === '' || value === undefined ? undefined : parseInt(value, 10)))
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Transform(({ value }) => (value === '' || value === undefined ? undefined : parseInt(value, 10)))
  @IsInt()
  @Min(1)
  @Max(200)
  limit?: number;
}
