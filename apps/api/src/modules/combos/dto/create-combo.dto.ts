import {
  IsString,
  IsOptional,
  IsBoolean,
  IsArray,
  IsNumber,
  IsInt,
  IsEnum,
  Min,
  MinLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { ComboBenefitType } from '@prisma/client';

const emptyToNull = ({ value }: { value: unknown }) =>
  value === '' ? null : value;

const emptyToNullNumber = ({ value }: { value: unknown }) => {
  if (value === '') return null;
  if (value === null || value === undefined) return value;
  return Number(value);
};

export class CreateComboDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  name: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  promoText?: string | null;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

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

  @ApiPropertyOptional({ nullable: true, description: 'Fecha inicio YYYY-MM-DD' })
  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  startsAt?: string | null;

  @ApiPropertyOptional({ nullable: true, description: 'Fecha fin YYYY-MM-DD' })
  @IsOptional()
  @Transform(emptyToNull)
  @IsString()
  endsAt?: string | null;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @IsInt()
  priority?: number;

  @ApiPropertyOptional({ nullable: true, minimum: 1 })
  @IsOptional()
  @Transform(emptyToNullNumber)
  @IsInt()
  @Min(1)
  maxApplicationsPerInvoice?: number | null;

  @ApiPropertyOptional({ nullable: true, minimum: 1 })
  @IsOptional()
  @Transform(emptyToNullNumber)
  @IsInt()
  @Min(1)
  maxTotalUses?: number | null;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  cashOnly?: boolean;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  excludeGroupCompanies?: boolean;
}
