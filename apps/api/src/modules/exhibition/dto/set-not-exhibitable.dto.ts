import { IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class SetNotExhibitableDto {
  @IsString()
  @IsNotEmpty()
  productId: string;

  @IsBoolean()
  notExhibitable: boolean;

  @IsOptional()
  @IsString()
  note?: string;
}
