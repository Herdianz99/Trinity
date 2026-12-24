import { IsOptional, IsString, IsIn, IsDateString } from 'class-validator';

export class QueryActivityDto {
  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;

  @IsOptional()
  @IsIn(['PLACED', 'REMOVED', 'MARKED_NOT_EXHIBITABLE', 'UNMARKED_NOT_EXHIBITABLE'])
  action?: 'PLACED' | 'REMOVED' | 'MARKED_NOT_EXHIBITABLE' | 'UNMARKED_NOT_EXHIBITABLE';

  @IsOptional()
  @IsString()
  categoryId?: string;

  @IsOptional()
  @IsString()
  brandId?: string;
}
