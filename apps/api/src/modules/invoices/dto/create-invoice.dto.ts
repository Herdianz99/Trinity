import {
  IsString,
  IsOptional,
  IsArray,
  ValidateNested,
  IsNumber,
  IsBoolean,
  Min,
  Max,
  IsEnum,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';
import { IvaType } from '@prisma/client';

export class CreateInvoiceItemDto {
  @ApiProperty()
  @IsString()
  productId: string;

  @ApiProperty()
  @IsNumber()
  @Min(0.01)
  quantity: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(0)
  unitPrice?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  discountPct?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsBoolean()
  priceOverridden?: boolean;
}

export class CreateInvoiceDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  customerId?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  cashRegisterId?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  sellerId?: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  notes?: string;

  @ApiProperty({ required: false, description: 'Método de pago previsto por el vendedor (Cashea/Crediagro)' })
  @IsOptional()
  @IsString()
  intendedPaymentMethodId?: string;

  @ApiProperty({ required: false, description: 'Quitar IVA a los artículos desde el POS (opt-in por empresa, solo cajas no fiscales)' })
  @IsOptional()
  @IsBoolean()
  excludeIva?: boolean;

  @ApiProperty({ required: false, description: 'Agregar brecha a artículos sin brecha desde el POS (opt-in por empresa, solo cajas fiscales)' })
  @IsOptional()
  @IsBoolean()
  applyBrecha?: boolean;

  @ApiProperty({ type: [CreateInvoiceItemDto] })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CreateInvoiceItemDto)
  items: CreateInvoiceItemDto[];
}
