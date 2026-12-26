import { IsString, IsOptional, IsIn, IsBoolean, IsNumber, Min, Max } from 'class-validator';

export class CreateExpenseCategoryDto {
  @IsString()
  name: string;

  @IsOptional()
  @IsString()
  description?: string;

  // Fijo (recurrente) o Extraordinario (eventual). Default EXTRAORDINARY si no se envia.
  @IsOptional()
  @IsIn(['FIXED', 'EXTRAORDINARY'])
  expenseType?: string;

  // Presupuesto mensual: excluir del computo (ej. Autoconsumo Grupo) o % asignado por defecto
  @IsOptional()
  @IsBoolean()
  excludeFromBudget?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  defaultBudgetPct?: number;
}
