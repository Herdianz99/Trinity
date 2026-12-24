import { IsOptional, IsString, IsIn, IsDateString } from 'class-validator';
import { Transform } from 'class-transformer';
import type {
  ExhibitionImpactFilterOutcome,
  ExhibitionImpactSortMode,
} from '../exhibition-impact.rules';

export class QueryImpactDto {
  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;

  @IsOptional()
  @IsString()
  @IsIn(['true', 'false'])
  zeroSalesBeforeOnly?: string;

  @IsOptional()
  @Transform(({ value }) => (value === '' || value === undefined ? undefined : parseInt(value, 10)))
  minDaysBefore?: number;

  @IsOptional()
  @IsIn(['ALL', 'REACTIVATED', 'SOLD_OUT', 'TOOK_OFF', 'SOLD', 'NO_SALES'])
  outcome?: ExhibitionImpactFilterOutcome;

  @IsOptional()
  @IsString()
  categoryId?: string;

  @IsOptional()
  @IsString()
  placedById?: string;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsIn(['impact', 'sales_desc', 'placed_desc', 'days_before_desc'])
  sort?: ExhibitionImpactSortMode;
}
