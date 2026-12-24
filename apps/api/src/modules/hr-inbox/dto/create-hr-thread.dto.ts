import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { HR_INBOX_MAX_BODY, HR_INBOX_MAX_SUBJECT } from '../hr-inbox.rules';

export class CreateHrThreadDto {
  @IsString()
  @IsNotEmpty()
  employeeId: string;

  @IsOptional()
  @IsIn(['SUGERENCIA', 'CONSULTA', 'REPORTE', 'OTRO'])
  category?: 'SUGERENCIA' | 'CONSULTA' | 'REPORTE' | 'OTRO';

  @IsString()
  @IsNotEmpty()
  @MaxLength(HR_INBOX_MAX_SUBJECT)
  subject: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(HR_INBOX_MAX_BODY)
  body: string;
}
