import { IsIn, IsOptional, IsString } from 'class-validator';

export class QueryThreadsDto {
  @IsOptional()
  @IsIn(['ALL', 'OPEN', 'IN_REVIEW', 'CLOSED'])
  status?: 'ALL' | 'OPEN' | 'IN_REVIEW' | 'CLOSED';

  @IsOptional()
  @IsIn(['ALL', 'SUGERENCIA', 'CONSULTA', 'REPORTE', 'OTRO'])
  category?: 'ALL' | 'SUGERENCIA' | 'CONSULTA' | 'REPORTE' | 'OTRO';

  @IsOptional()
  @IsString()
  departmentId?: string;

  @IsOptional()
  @IsIn(['true', 'false'])
  unreadOnly?: string;

  @IsOptional()
  @IsString()
  search?: string;
}
