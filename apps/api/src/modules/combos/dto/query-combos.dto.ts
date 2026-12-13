import {
  IsOptional,
  IsString,
  IsIn,
  IsArray,
  IsNumber,
  IsEnum,
  Min,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ComboBenefitType } from '@prisma/client';

const emptyToNull = ({ value }: { value: unknown }) =>
  value === '' ? null : value;

export class QueryCombosDto {
  @ApiPropertyOptional({ enum: ['ALL', 'ACTIVE', 'SCHEDULED', 'EXPIRED', 'PAUSED'] })
  @IsOptional()
  @IsIn(['ALL', 'ACTIVE', 'SCHEDULED', 'EXPIRED', 'PAUSED'])
  status?: 'ALL' | 'ACTIVE' | 'SCHEDULED' | 'EXPIRED' | 'PAUSED';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  search?: string;
}

export class PreviewComboMarginDto {
  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  triggerProductIds?: string[];

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  triggerCategoryId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  triggerBrandId?: string | null;

  @ApiProperty({ minimum: 0.01 })
  @IsNumber()
  @Min(0.01)
  triggerMinQty: number;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  rewardProductIds?: string[];

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  rewardCategoryId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  rewardBrandId?: string | null;

  @ApiProperty({ minimum: 0.01 })
  @IsNumber()
  @Min(0.01)
  rewardQty: number;

  @ApiProperty({ enum: ComboBenefitType })
  @IsEnum(ComboBenefitType)
  benefitType: ComboBenefitType;

  @ApiProperty({ minimum: 0.01 })
  @IsNumber()
  @Min(0.01)
  benefitValue: number;
}
