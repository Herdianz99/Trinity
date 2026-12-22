import { IsArray, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class ResolveInTransitDto {
  @IsIn(['REMOVE_ORDER', 'REMOVE_ORDER_AND_DEACTIVATE'])
  action: 'REMOVE_ORDER' | 'REMOVE_ORDER_AND_DEACTIVATE';

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  orderIds?: string[];

  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;
}
