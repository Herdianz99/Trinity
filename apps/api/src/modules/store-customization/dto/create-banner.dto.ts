import { IsBoolean, IsIn, IsInt, IsOptional, IsString } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class CreateBannerDto {
  @ApiPropertyOptional({ enum: ['HERO', 'PROMO'], default: 'HERO' })
  @IsOptional()
  @IsIn(['HERO', 'PROMO'])
  placement?: string;

  @ApiPropertyOptional({ description: 'Título visible (o nombre interno opcional si imageOnly es true)' })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  subtitle?: string;

  @ApiPropertyOptional({ description: 'Etiqueta pequeña sobre el título (ej. "Oferta del mes")' })
  @IsOptional()
  @IsString()
  tag?: string;

  @ApiPropertyOptional({ description: 'Si es true, la tienda muestra solo la imagen limpia (sin textos, botones ni overlay oscuro)', default: false })
  @IsOptional()
  @IsBoolean()
  imageOnly?: boolean;

  @ApiPropertyOptional({ description: 'A dónde va el botón de acción (o el clic en toda la imagen si imageOnly)' })
  @IsOptional()
  @IsString()
  linkUrl?: string;

  @ApiPropertyOptional({ description: 'Texto del botón de acción' })
  @IsOptional()
  @IsString()
  linkLabel?: string;

  @ApiPropertyOptional({ default: 0 })
  @IsOptional()
  @IsInt()
  sortOrder?: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
