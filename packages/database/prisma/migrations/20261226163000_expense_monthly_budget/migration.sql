-- Presupuesto mensual de gastos (opt-in por empresa, basado en ventas netas y ganancia del mes anterior)
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "expenseBudgetEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "expenseBudgetGrowthPct" DOUBLE PRECISION NOT NULL DEFAULT 8;

ALTER TABLE "ExpenseCategory" ADD COLUMN IF NOT EXISTS "excludeFromBudget" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ExpenseCategory" ADD COLUMN IF NOT EXISTS "defaultBudgetPct" DOUBLE PRECISION NOT NULL DEFAULT 0;

-- Excluir automaticamente "Autoconsumo Grupo" por defecto si no fue configurado previamente
UPDATE "ExpenseCategory"
SET "excludeFromBudget" = true
WHERE lower(trim(name)) = 'autoconsumo grupo'
  AND "excludeFromBudget" = false
  AND "defaultBudgetPct" = 0;

CREATE TABLE IF NOT EXISTS "ExpenseMonthlyBudget" (
    "id" TEXT NOT NULL,
    "yearMonth" TEXT NOT NULL,
    "prevYearMonth" TEXT NOT NULL,
    "prevNetSalesUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "prevProfitUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "growthPct" DOUBLE PRECISION NOT NULL DEFAULT 8,
    "growthReserveUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "calculatedBudgetUsd" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "manualBudgetUsd" DOUBLE PRECISION,
    "notes" TEXT,
    "lockedById" TEXT,
    "lockedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ExpenseMonthlyBudget_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "ExpenseMonthlyBudgetItem" (
    "id" TEXT NOT NULL,
    "budgetId" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "pct" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "excludeFromBudget" BOOLEAN NOT NULL DEFAULT false,
    CONSTRAINT "ExpenseMonthlyBudgetItem_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "ExpenseMonthlyBudget_yearMonth_key" ON "ExpenseMonthlyBudget"("yearMonth");
CREATE INDEX IF NOT EXISTS "ExpenseMonthlyBudget_yearMonth_idx" ON "ExpenseMonthlyBudget"("yearMonth");
CREATE UNIQUE INDEX IF NOT EXISTS "ExpenseMonthlyBudgetItem_budgetId_categoryId_key" ON "ExpenseMonthlyBudgetItem"("budgetId", "categoryId");
CREATE INDEX IF NOT EXISTS "ExpenseMonthlyBudgetItem_budgetId_idx" ON "ExpenseMonthlyBudgetItem"("budgetId");

DO $$ BEGIN
    ALTER TABLE "ExpenseMonthlyBudget" ADD CONSTRAINT "ExpenseMonthlyBudget_lockedById_fkey" FOREIGN KEY ("lockedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE "ExpenseMonthlyBudgetItem" ADD CONSTRAINT "ExpenseMonthlyBudgetItem_budgetId_fkey" FOREIGN KEY ("budgetId") REFERENCES "ExpenseMonthlyBudget"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    ALTER TABLE "ExpenseMonthlyBudgetItem" ADD CONSTRAINT "ExpenseMonthlyBudgetItem_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "ExpenseCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
