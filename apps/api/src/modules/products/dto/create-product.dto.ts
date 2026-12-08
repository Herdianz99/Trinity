import { IsString, IsOptional, IsNumber, IsBoolean, IsEnum, MinLength, MaxLength, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { IvaType } from '@prisma/client';

export class CreateProductDto {
  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  code?: string;

  @ApiProperty({ required: false, nullable: true })
  @IsOptional()
  @IsString()
  barcode?: string | null;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  supplierRef?: string | null;

  @ApiProperty({ required: false, description: 'Otro codigo (codigo alterno, sin uso funcional aun)' })
  @IsOptional()
  @IsString()
  otherCode?: string | null;

  @ApiProperty({ required: false, nullable: true, description: 'Ubicacion fisica del producto en tienda o almacen' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  location?: string | null;

  @ApiProperty()
  @IsString()
  @MinLength(2)
  name: string;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  categoryId?: string | null;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  brandId?: string | null;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsString()
  supplierId?: string | null;

  @ApiProperty({ required: false, default: 'UNIT' })
  @IsOptional()
  @IsString()
  purchaseUnit?: string;

  @ApiProperty({ required: false, default: 'UNIT' })
  @IsOptional()
  @IsString()
  saleUnit?: string;

  @ApiProperty({ required: false, default: 1 })
  @IsOptional()
  @IsNumber()
  @Min(0.001)
  conversionFactor?: number;

  @ApiProperty({ required: false, default: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  costUsd?: number;

  @ApiProperty({ required: false, default: false, description: 'Costo manual: no se actualiza con compras ni reemplazos' })
  @IsOptional()
  @IsBoolean()
  manualCost?: boolean;

  @ApiProperty({ required: false, default: true })
  @IsOptional()
  @IsBoolean()
  bregaApplies?: boolean;

  @ApiProperty({ required: false, default: false })
  @IsOptional()
  @IsBoolean()
  manualPrice?: boolean;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(0)
  priceDetal?: number;

  @ApiProperty({ required: false })
  @IsOptional()
  @IsNumber()
  @Min(0)
  priceMayor?: number;

  // Puede ser NEGATIVO a propósito (vender con pérdida): el frontend pide confirmación.
  @ApiProperty({ required: false, default: 0 })
  @IsOptional()
  @IsNumber()
  gananciaPct?: number;

  @ApiProperty({ required: false, default: 0 })
  @IsOptional()
  @IsNumber()
  gananciaMayorPct?: number;

  @ApiProperty({ required: false, default: 'GENERAL', enum: IvaType })
  @IsOptional()
  @IsEnum(IvaType)
  ivaType?: IvaType;

  @ApiProperty({ required: false, default: 0, description: 'Peso unitario en kg (para la guia de carga del PDF de factura)' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  weight?: number;

  @ApiProperty({ required: false, default: 0 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  minStock?: number;

  @ApiProperty({ required: false, default: false })
  @IsOptional()
  @IsBoolean()
  isService?: boolean;

  @ApiProperty({ required: false, default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiProperty({ required: false, description: 'Motivo de desactivacion: obligatorio al pasar el producto de activo a inactivo' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  deactivationReason?: string;

  @ApiProperty({ required: false, description: 'Motivo del bloqueo para la venta: obligatorio al bloquear' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  saleBlockReason?: string;

  @ApiProperty({ required: false, default: false, description: 'Bloqueado para la venta: se muestra en POS pero no se puede facturar' })
  @IsOptional()
  @IsBoolean()
  saleBlocked?: boolean;

  @ApiProperty({ required: false, default: false, description: 'Oferta: marcador visual; en el POS sale de primero y resaltado' })
  @IsOptional()
  @IsBoolean()
  isOnSale?: boolean;

  @ApiProperty({ required: false, default: false, description: 'Aplica 5%: por ahora solo marca (filtro del catalogo), sin efecto en calculos' })
  @IsOptional()
  @IsBoolean()
  applies5Pct?: boolean;

  @ApiProperty({ required: false, default: false, description: 'Mostrar en la tienda online' })
  @IsOptional()
  @IsBoolean()
  showInStore?: boolean;

  @ApiProperty({ required: false, default: false, description: 'Destacado en la tienda online' })
  @IsOptional()
  @IsBoolean()
  storeFeatured?: boolean;
}
