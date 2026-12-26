import {
  IsArray,
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class BudgetCategoryAllocationDto {
  @IsString()
  categoryId: string;

  @IsNumber()
  @Min(0)
  @Max(100)
  pct: number;

  @IsBoolean()
  excludeFromBudget: boolean;
}

export class UpdateBudgetTemplateDto {
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsNumber()
  @Min(0)
  @Max(100)
  growthPct: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BudgetCategoryAllocationDto)
  categories?: BudgetCategoryAllocationDto[];
}

export class LockMonthlyBudgetDto {
  @IsNumber()
  @Min(0)
  @Max(100)
  growthPct: number;

  // Si se envia un numero >= 0, reemplaza el presupuesto calculado (ganancia - crecimiento) para ese mes.
  // Si se envia null o se omite, se usa el presupuesto calculado.
  @IsOptional()
  @IsNumber()
  @Min(0)
  manualBudgetUsd?: number | null;

  // true = recalcula prevNetSalesUsd y prevProfitUsd en vivo del mes anterior antes de guardar el snapshot.
  // false (default si ya estaba fijado) = conserva la base congelada del snapshot previo.
  @IsOptional()
  @IsBoolean()
  refreshPreviousMonth?: boolean;

  @IsOptional()
  @IsString()
  notes?: string | null;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => BudgetCategoryAllocationDto)
  categories: BudgetCategoryAllocationDto[];
}
