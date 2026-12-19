# Diseño: Fondo diferencial (Acumulador de brecha y ajuste de descuentos por pago en divisa)

**Fecha:** 2026-12-19
**Estado:** Aprobado

---

## 1. Objetivo

Corregir la distorsión del KPI de **Ganancia** en el Dashboard gerencial (y del Reporte de **Margen de Ganancia**) cuando se otorgan descuentos comerciales por pago en divisas (actualmente 10% en la empresa grande).

Hoy Trinity guarda en cada renglón facturado (`InvoiceItem.costUsd`) el costo efectivo **con la brecha completa cargada** (`costBase × (1 + bregaPct/100)`). Cuando un cliente paga en divisas y recibe 10% de descuento, el ingreso disminuye pero el costo guardado mantiene toda la brecha intacta, descargando el 100% del descuento contra la utilidad reportada aunque la empresa recibió divisas y no necesita cubrir ese diferencial cambiario.

Este diseño incorpora un **Fondo diferencial** (acumulador de brecha del período) 100% **opt-in por empresa**, controlado por `CompanyConfig.divisaDiscountPct` (`0` = apagado):
1. Acumula toda la brecha generada por las ventas del período (neto de devoluciones).
2. Descuenta de ese fondo únicamente la porción del descuento que corresponde al **descuento por pago en divisa** configurado (hasta `divisaDiscountPct`, proporcional al % pagado en divisa, incluso en artículos sin brecha), devolviendo ese monto a la **Ganancia**.
3. Mantiene cualquier exceso de descuento (ej. 3% de cashback dentro de un 13% total) y cualquier descuento pagado en bolívares/crédito rebajando directamente la **Ganancia**.

---

## 2. Reglas de negocio

1. **Opt-in por empresa (`CompanyConfig.divisaDiscountPct`):**
   - Nueva columna `CompanyConfig.divisaDiscountPct Float @default(0)`.
   - Valor permitido: `0` a `90` (porcentaje, ej. `10` para 10%).
   - Cuando `divisaDiscountPct <= 0`: el comportamiento del Dashboard, el Reporte de Margen, los queries y la UI permanecen **100% idénticos a hoy** (cero impacto visual ni de rendimiento en las demás empresas del grupo).
2. **Snapshot de brecha al facturar (`InvoiceItem.bregaPct`):**
   - Nueva columna `InvoiceItem.bregaPct Float?` (nullable).
   - Al crear o actualizar ítems de factura (`InvoicesService.create()` y `updateItems()`), se guarda el porcentaje de brecha efectiva exacto aplicado a esa línea (`bregaPct` ya calculado por `resolveBregaPct(...)`: `0` para artículos sin brecha o servicios; ej. `20` para artículos con brecha o con `applyBrecha: true`).
   - Esto congela la brecha histórica de cada línea: futuros cambios en `CompanyConfig.bregaGlobalPct` o `Category.bregaPct` **no** alteran retroactivamente el Fondo diferencial de ventas ya facturadas.
   - **Respaldo para facturas anteriores al deploy (`bregaPct === null`):** se infiere usando `resolveBregaPct` con el `bregaApplies` (o `invoice.applyBrecha`), categoría raíz y `bregaGlobalPct` vigentes (mismo patrón de fallback que `DashboardService.getProfit()` ya usa para costos).
3. **Brecha generada por línea:**
   - Para cada línea con `costUsd > 0` y `bregaPct > 0`:
     $$\text{baseCostUnit} = \frac{\text{costUsd}}{1 + \text{bregaPct} / 100}$$
     $$\text{brechaUsd} = (\text{costUsd} - \text{baseCostUnit}) \times \text{quantity}$$
   - Si `bregaPct <= 0` o `costUsd <= 0`: `brechaUsd = 0`.
4. **Fracción pagada en divisa de una factura (`divisaShare`):**
   - Usa la misma lógica oficial de IGTF en `InvoicesService.pay()`:
     - `divisaRaw`: suma de `Payment.amountUsd` cuyos métodos tienen `PaymentMethod.isDivisa === true`.
     - `nonDivisaRaw`: suma de `Payment.amountUsd` cuyos métodos tienen `PaymentMethod.isDivisa === false`.
     - `effectiveTotal = max(0, invoice.totalUsd - invoice.igtfUsd)`.
     - `divisaApplied = max(0, min(divisaRaw, effectiveTotal - nonDivisaRaw))` *(descuenta automáticamente cualquier vuelto entregado cuando el cliente paga con un billete mayor)*.
     - `divisaShare = effectiveTotal > 0.01 ? clamp(divisaApplied / effectiveTotal, 0, 1) : 0`.
   - Si pagó 100% en divisa → `divisaShare = 1.0`.
   - Si pagó mixto (ej. 60% divisa, 40% Bs) → `divisaShare = 0.60`.
   - Si pagó 0% en divisa (solo Bs, crédito sin pago en divisa, Cashea, etc.) → `divisaShare = 0`.
5. **Descuento por divisa absorbido por el Fondo diferencial:**
   - Aplica sobre cualquier línea de factura con `discountPct > 0` y `divisaShare > 0`, **incluidos artículos sin brecha** (`bregaPct = 0`), ya que el Fondo diferencial opera como una bolsa común de brecha del período:
     $$\text{revenueNet} = \text{totalUsd} - \text{ivaAmount}$$
     $$\text{revenueBeforeDisc} = \frac{\text{revenueNet}}{1 - \text{discountPct} / 100} \quad (\text{si } \text{discountPct} < 100)$$
     $$\text{absorbedPct} = \min(\text{discountPct}, \text{divisaDiscountPct})$$
     $$\text{divisaDiscountAbsorbedUsd} = \text{revenueBeforeDisc} \times \frac{\text{absorbedPct}}{100} \times \text{divisaShare}$$
   - **Separación de cashback u otros descuentos extra:** si `divisaDiscountPct = 10` y la línea tiene `discountPct = 13` (10% divisa + 3% cashback) pagada 100% en divisa:
     - `absorbedPct = min(13, 10) = 10%` → se resta del Fondo diferencial y se devuelve a la Ganancia.
     - El `3%` restante queda descontado de la Ganancia.
   - **Descuento menor al tope:** si `discountPct = 5` y `divisaDiscountPct = 10` en pago 100% divisa → `absorbedPct = 5%`.
6. **Devoluciones (NCV `POSTED`):**
   - Ancladas al período de la factura original (mismo criterio que `Ventas (neto)` y `Ganancia` en el Dashboard).
   - Para cada línea de NCV (`CreditDebitNoteItem`):
     - Localiza la línea original de factura por `invoiceItemId` primero y, como respaldo para NCV históricas, por `productId`.
     - Revierte la **brecha generada** con la misma `bregaPct` y costo unitario histórico de la línea original (`(unitCost - baseCostUnit) × ncv.quantity`).
     - Revierte el **descuento por divisa absorbido** usando el `discountPct` de la línea de NCV (o de la línea de factura si faltara) y el mismo `divisaShare` de la factura original.
   - **Garantía de cuadre:** una factura devuelta al 100% (`RETURNED`) se cancela exactamente a `$0.00` tanto en **Ganancia** como en **Fondo diferencial** (`brechaGenerada = 0`, `descDivisa = 0`). Una devolución parcial (`PARTIAL_RETURN`) deja únicamente la porción conservada por el cliente.
7. **Fórmulas finales del período y cuadre contable:**
   - `baseProfit = Σ(revenueNet - costUsd × qty) - devoluciones` *(cálculo histórico actual)*.
   - `adjustedProfit = baseProfit + netDivisaDiscountAbsorbed`.
   - `profitWithNoteIva = adjustedProfit + netNoteIva` *(“Otros ingresos” también refleja la ganancia corregida)*.
   - `marginPct = netRevenue > 0 ? (adjustedProfit / netRevenue) × 100 : 0`.
   - `differentialFund`:
     - `generatedUsd = salesBrechaGenerated - returnsBrechaGenerated`
     - `divisaDiscountUsd = salesDivisaDiscountAbsorbed - returnsDivisaDiscountAbsorbed`
     - `netUsd = generatedUsd - divisaDiscountUsd`
   - **Identidad contable cerrada (al centavo):**
     $$\text{CostoBase} + \text{FondoDiferencialNeto} + \text{GananciaAjustada} = \text{VentasNetasSinIVA}$$
8. **Rendimiento en el Dashboard (optimización de queries):**
   - `getProfit()` ya recorre las facturas e ítems del período.
   - Para evitar cargar `Payment` de todas las facturas (~97% no tienen descuento), los pagos se consultan en **1 sola query filtrada** únicamente para los `invoiceId` del período que tengan al menos un ítem con `discountPct > 0` (en la empresa grande ~3% de las facturas, ~150/mes).
   - El fallback de `Product` para `bregaPct` solo consulta productos de ítems donde `bregaPct === null`; para facturas nuevas el overhead en BD es **cero consultas adicionales** a `Product`.
   - Cuando `divisaDiscountPct <= 0`, no ejecuta ninguna de estas consultas adicionales.

---

## 3. Arquitectura y archivos afectados

### Base de datos (`packages/database` + `deploy/fix-schema.sql`)
- `packages/database/prisma/schema.prisma`:
  - `CompanyConfig.divisaDiscountPct Float @default(0)` (junto a `bregaGlobalPct`).
  - `InvoiceItem.bregaPct Float?` (junto a `costUsd`).
- Migración idempotente `packages/database/prisma/migrations/20261219180000_differential_fund_divisa_discount/migration.sql`:
  ```sql
  ALTER TABLE "CompanyConfig" ADD COLUMN IF NOT EXISTS "divisaDiscountPct" DOUBLE PRECISION NOT NULL DEFAULT 0;
  ALTER TABLE "InvoiceItem" ADD COLUMN IF NOT EXISTS "bregaPct" DOUBLE PRECISION;
  ```
- Espejo idempotente al final de `deploy/fix-schema.sql`.

### Motor puro compartido y pruebas unitarias
- `apps/api/src/common/brecha-fund.ts` *(nuevo)*:
  - `computeInvoiceDivisaShare({ totalUsd, igtfUsd, payments })`: calcula `divisaShare` (`0..1`).
  - `computeLineBrechaUsd({ costUsd, quantity, bregaPct })`: calcula la brecha en USD contenida en el costo de la línea.
  - `computeLineDivisaDiscountAbsorbedUsd({ revenueNet, discountPct, divisaDiscountPct, divisaShare })`: calcula el monto en USD (sin IVA) absorbido por el Fondo diferencial.
  - `computeBrechaFundSummary(...)`: helper de agregación reutilizable y determinístico.
- `apps/api/src/common/brecha-fund.check.ts` *(nuevo)*: pruebas unitarias cubriendo:
  - Ejemplo canónico (`$100`, brecha `20%`, ganancia `40%`) en: pago Bs sin descuento, pago divisa 10% (cuadre exacto `\$48` ganancia + `\$3.20` fondo), pago divisa 13% (10% fondo + 3% cashback en utilidad → `\$42.96` ganancia + `\$3.20` fondo), pago Bs 10% (fondo intacto `\$20`, utilidad `\$31.20`).
  - Pago mixto 60% divisa / 40% Bs (absorción proporcional 60%).
  - Pago en divisa con vuelto (billete mayor que el total → `divisaShare = 1.0`, no > 1).
  - Artículo sin brecha (`bregaPct = 0`) pagado en divisa con 10% → `brecha = 0`, absorción de 10% del fondo global.
  - Descuento menor al tope (`5%` con tope `10%`) → absorbe solo `5%`.
  - Devolución parcial (50%) y devolución total (100% → `$0.00` en ganancia y fondo).
  - Feature apagada (`divisaDiscountPct = 0`) → absorción `0` en todos los casos.

### Backend (`apps/api`)
- `apps/api/src/modules/company-config/dto/update-company-config.dto.ts` (y servicio): aceptar y validar `divisaDiscountPct` (`@IsOptional() @IsNumber() @Min(0) @Max(90)`).
- `apps/api/src/modules/invoices/invoices.service.ts`:
  - En `create()` y `updateItems()`: persistir `bregaPct` en cada `InvoiceItem` (el valor ya resuelto por `resolveBregaPct(...)`).
- `apps/api/src/modules/dashboard/dashboard.service.ts`:
  - Actualizar `getProfit(dateRange)` para usar `brecha-fund.ts` cuando `config.divisaDiscountPct > 0`:
    - Cargar `payments` solo para `discountedInvoiceIds` (incluyendo facturas de NCV con descuento).
    - Cargar respaldo de `bregaApplies`/`categoryId` solo para `productId` de ítems con `bregaPct === null`.
    - Retornar dentro de `profit`:
      - `totalUsd` (ganancia ajustada), `marginPct`, `withNoteIvaUsd`, `vsLastPeriod` (compara período actual vs anterior con el mismo criterio ajustado).
      - `differentialFund: { generatedUsd, divisaDiscountUsd, netUsd } | null` (`null` cuando `divisaDiscountPct <= 0`).
- `apps/api/src/modules/reports/reports.service.ts`:
  - Actualizar `profitMargin(fromStr, toStr, categoryId?)` con exactamente el mismo cálculo de `brecha-fund.ts`:
    - Por producto (`rows`): suma el ajuste `divisaDiscountAbsorbedUsd` a `profitUsd` y recalcula `marginPct`, de modo que `Σ rows.profitUsd === totals.totalProfitUsd === Dashboard.profit.totalUsd`.
    - Retorna `differentialFund: { generatedUsd, divisaDiscountUsd, netUsd, divisaDiscountPct } | null` en la respuesta (cuando `divisaDiscountPct > 0`).
- `apps/api/src/modules/reports/reports-pdf.service.ts`:
  - En `generateProfitMarginPdf()`: si `data.differentialFund` está presente, agrega una línea discreta en el encabezado con `Fondo Diferencial: $X (Generado $Y - Desc. divisa $Z)`.

### Frontend (`apps/web`)
- `apps/web/src/app/(dashboard)/config/page.tsx`:
  - Nuevo campo `Descuento por pago en divisa (%)` (`divisaDiscountPct`) en la sección de precios/brecha junto a `Brecha global (%)`, con texto explicativo claro (`0 = desactivado`).
- `apps/web/src/app/(dashboard)/dashboard/gerencial-client.tsx`:
  - En la tarjeta KPI **Ganancia**, cuando `data.profit.differentialFund` no es `null`:
    - Muestra una línea discreta debajo de `Otros ingresos` con el mismo estilo visual:
      `Fondo diferencial: $XX,XXX.XX`
    - Con atributo `title` (tooltip) detallando: `Generado: $XX,XXX.XX · Desc. divisa: -$X,XXX.XX`.
- `apps/web/src/app/(dashboard)/reports/profit-margin/page.tsx`:
  - Cuando el reporte trae `differentialFund`, muestra un bloque/tarjeta discreta de **Fondo diferencial** con el saldo neto y el desglose (`Generado` y `Desc. divisa`), manteniendo el cuadre 1:1 con el Dashboard.
- `apps/web/src/lib/metrics-help.ts`:
  - Actualizar `dashGanancia` y `PROFIT_MARGIN_HELP` para explicar el **Fondo diferencial** y el descuento por pago en divisa configurable.

---

## 4. Plan de verificación

1. `npx prisma@5.22.0 validate` y `npx prisma@5.22.0 generate` en `packages/database`.
2. `node apps/api/src/common/brecha-fund.check.ts` — todas las pruebas unitarias pasando al 100%.
3. `tsc --noEmit` en `apps/api` y `apps/web` — 0 errores.
4. Validación cruzada de consistencia: verificar que el total de ganancia y el Fondo diferencial devueltos por `DashboardService.getProfit()` coinciden al centavo con `ReportsService.profitMargin()` para el mismo rango de fechas.
