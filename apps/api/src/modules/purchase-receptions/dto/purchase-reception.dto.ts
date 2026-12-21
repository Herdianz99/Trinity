import {
  IsString,
  IsNotEmpty,
  IsOptional,
  IsArray,
  ArrayMinSize,
  ArrayMaxSize,
  IsInt,
  Min,
  Max,
  MaxLength,
  IsBoolean,
  IsIn,
} from 'class-validator';
import { Type } from 'class-transformer';

export const RECEPTION_ISSUE_TYPES = [
  'FALTANTE',
  'DANADO',
  'SOBRANTE',
  'TROCADO',
  'OTRO',
] as const;

export type ReceptionIssueType = (typeof RECEPTION_ISSUE_TYPES)[number];

export class CreatePurchaseReceptionDto {
  @IsString()
  @IsNotEmpty()
  supplierId: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'Debe adjuntar al menos una foto o PDF de la factura' })
  @ArrayMaxSize(10, { message: 'Máximo 10 archivos por recepción' })
  @IsString({ each: true })
  photos: string[];

  @IsOptional()
  @IsString()
  @MaxLength(80)
  supplierInvoiceNumber?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(99999)
  packagesCount?: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  arrivalNotes?: string;
}

export class UpdatePurchaseReceptionDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  supplierInvoiceNumber?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(99999)
  packagesCount?: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  arrivalNotes?: string;
}

export class AddReceptionPhotosDto {
  @IsOptional()
  @IsIn(['INVOICE', 'ISSUE'])
  kind?: 'INVOICE' | 'ISSUE';

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(10)
  @IsString({ each: true })
  photos: string[];
}

export class CertifyReceptionDto {
  @IsBoolean()
  hasIssue: boolean;

  @IsOptional()
  @IsArray()
  @IsIn(RECEPTION_ISSUE_TYPES, { each: true })
  issueTypes?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  issueNotes?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10)
  @IsString({ each: true })
  photos?: string[];
}

export class ResolveClaimDto {
  @IsString()
  @IsNotEmpty({ message: 'Debe indicar cómo se resolvió el reclamo' })
  @MaxLength(2000)
  resolutionNote: string;
}

export class LinkPurchaseOrderDto {
  @IsString()
  @IsNotEmpty()
  purchaseOrderId: string;
}

export class CancelReceptionDto {
  @IsString()
  @IsNotEmpty({ message: 'Debe indicar el motivo de anulación' })
  @MaxLength(500)
  reason: string;
}

export class ExtractReceptionPhotoAiDto {
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  instructions?: string;

  @IsOptional()
  @IsBoolean()
  preciseModel?: boolean;
}

export class QueryReceptionsDto {
  @IsOptional()
  @IsIn(['in_review', 'ready_for_entry', 'open_claims', 'entered', 'cancelled', 'all'])
  tab?: 'in_review' | 'ready_for_entry' | 'open_claims' | 'entered' | 'cancelled' | 'all';

  @IsOptional()
  @IsString()
  supplierId?: string;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  from?: string;

  @IsOptional()
  @IsString()
  to?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class QueryPerformanceDto {
  @IsOptional()
  @IsString()
  from?: string;

  @IsOptional()
  @IsString()
  to?: string;

  @IsOptional()
  @IsString()
  supplierId?: string;
}
