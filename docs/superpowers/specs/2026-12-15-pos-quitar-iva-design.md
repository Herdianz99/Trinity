# Diseño: Opción "Quitar IVA" en el POS (opt-in por empresa)

**Fecha:** 2026-12-15
**Estado:** Aprobado

---

## 1. Objetivo

Permitir que empresas mayoristas que activen la opción puedan quitar el IVA a todos los artículos de una venta directamente en el POS antes de facturar, dejando los precios unitarios y totales de la factura netos sin IVA (ej. un artículo de \$9,40 con IVA 16% pasa a \$8,10, con Base \$8,10 + IVA \$0,00 = Total \$8,10).

La función es **100% opt-in por empresa** (apagada por defecto para no alterar ninguna otra instalación de Trinity).

---

## 2. Reglas de negocio

1. **Activación por empresa:** Nuevo flag booleano `CompanyConfig.allowPosExcludeIva` (`DEFAULT false`), administrable desde `/config` (sección *Ventas*).
2. **Roles permitidos:** Únicamente `ADMIN`, `SUPERVISOR` y `CASHIER`. Los usuarios con rol `SELLER` no ven el interruptor en el POS y el backend rechaza cualquier intento con `403 Forbidden`.
3. **Solo cajas no fiscales (Notas de Entrega):**
   - En el POS, si la caja seleccionada tiene `serie.isFiscal === true`, el interruptor queda deshabilitado con indicación clara (*"Solo cajas no fiscales"*).
   - Si el usuario activa "Quitar IVA" y luego cambia a una caja fiscal, el interruptor se apaga automáticamente y muestra aviso.
   - Si la caja ya tiene `serie.isVatExempt === true`, el interruptor no se muestra porque la serie ya cobra sin IVA por definición.
   - En el backend (`create`, `updateItems` y `pay`), se rechaza con `400 Bad Request` cualquier factura con `excludeIva: true` sobre una caja/serie fiscal (`serie.isFiscal === true`).
4. **Alcance de carrito completo:** Un único interruptor **"Quitar IVA"** afecta a todas las líneas del carrito y a cualquier artículo nuevo que se agregue mientras esté activo. Al desactivarlo, todas las líneas regresan a su precio con IVA y alícuota original del catálogo.
5. **Fórmula de cálculo Sin IVA (exacta al centavo):**
   - Para artículos con alícuota `r > 0` (`REDUCED` 8%, `GENERAL` 16%, `SPECIAL` 31%):
     $$\text{precioSinIva} = \operatorname{round2}\!\left(\frac{\text{precioConIva}}{1 + r}\right)$$
     Ejemplo: `9.40 / 1.16 = 8.103448... → 8.10`.
   - Para artículos `EXEMPT` (`r = 0`): el precio no cambia.
   - Redondear el precio unitario neto a 2 decimales garantiza que `precioUnitarioMostrado × cantidad` coincida exactamente con el total de línea y el subtotal (ej. `10 × $8,10 = $81,00`).
6. **Persistencia en la factura:**
   - `Invoice.excludeIva = true`.
   - Cada `InvoiceItem` se guarda con `ivaType = 'EXEMPT'`, `ivaAmount = 0`, `ivaAmountBs = 0`, `unitPrice = precioSinIva`, `unitPriceWithoutIva = precioSinIva`, `totalUsd = lineSubtotal`, `totalBs = lineSubtotalBs`.
   - En `Invoice`: `ivaUsd = 0`, `ivaBs = 0`, `totalUsd = subtotalUsd`, `totalBs = subtotalBs`.
   - No genera retención de IVA (`ivaBs = 0`).
7. **Interacción con otras funciones del POS:**
   - **Descuentos por línea y en lote:** se aplican sobre el precio sin IVA (`precioSinIva × (1 - desc%)`).
   - **Combos:** el motor de combos evalúa sus reglas normalmente y, si `excludeIva` está activo, al precio promocional resultante también se le quita el IVA con la misma fórmula.
   - **Edición manual de precio (`OVERRIDE_PRICE`):** si se edita una línea mientras "Quitar IVA" está activo, el monto ingresado por el usuario se interpreta como el precio neto sin IVA (se almacena internamente escalado por `1 + r` con 6 decimales para que `stripIvaUnitPrice` devuelva el monto exacto y al desactivar el switch refleje su equivalente con IVA).
   - **Aparcar y retomar pre-factura:** `Invoice.excludeIva` persiste el estado; `retake()` y `findOne()` devuelven `productIvaType` (del catálogo `Product.ivaType`) en cada ítem para que el POS pueda restaurar el estado "Sin IVA" y revertirlo a las alícuotas reales si el cajero desmarca el interruptor. Además `updateItems()` respeta `dto.cashRegisterId` para permitir que un cajero en caja no fiscal retome una pre-factura creada por un vendedor y active "Quitar IVA".
   - **Cotizaciones desde el POS:** `POST /quotations` acepta `excludeIva?: boolean` (con las mismas validaciones de config y rol) para que las cotizaciones guardadas con el interruptor activo salgan también sin IVA.
   - **Reset automático:** al cobrar o aparcar una factura y limpiar el carrito, `excludeIva` vuelve a `false`.

---

## 3. Arquitectura y archivos afectados

### Base de datos (`packages/database` + `deploy/fix-schema.sql`)
- `packages/database/prisma/schema.prisma`:
  - `CompanyConfig.allowPosExcludeIva Boolean @default(false)`
  - `Invoice.excludeIva Boolean @default(false)`
- Migración idempotente `packages/database/prisma/migrations/20261215120000_pos_exclude_iva/migration.sql` con `ADD COLUMN IF NOT EXISTS`.
- Espejo idempotente al final de `deploy/fix-schema.sql`.

### Motor puro compartido y pruebas
- `apps/api/src/common/pricing.ts`:
  - `IVA_RATE_BY_TYPE` (`EXEMPT: 0`, `REDUCED: 0.08`, `GENERAL: 0.16`, `SPECIAL: 0.31`).
  - `stripIvaUnitPrice(priceWithIva: number, ivaType: string): number`
  - `computeInvoiceLineTotals(args)` (cálculo determinístico con y sin `excludeIva`).
- `apps/api/src/common/pricing.check.ts`: pruebas unitarias cubriendo `GEN00003` (`9.40 → 8.10`), múltiples unidades (`10 × 8.10 = 81.00`), descuentos, tasas 0%/8%/16%/31% y modo normal sin regresión.
- `apps/web/src/lib/pos-iva.ts`: helper espejo liviano para el POS (`stripIvaUnitPrice`, `canUsePosExcludeIva`).

### Backend (`apps/api`)
- `apps/api/src/modules/company-config/dto/update-company-config.dto.ts`: agregar `allowPosExcludeIva?: boolean`.
- `apps/api/src/modules/invoices/dto/create-invoice.dto.ts`: agregar `excludeIva?: boolean`.
- `apps/api/src/modules/invoices/invoices.service.ts`:
  - Helper `validateExcludeIva(excludeIva, config, user, serie)` para `create`, `updateItems` y `pay`.
  - `create()` y `updateItems()`: aplicar `stripIvaUnitPrice` y `ivaType: 'EXEMPT'` cuando `effectiveExcludeIva`, guardar `excludeIva` en `Invoice`, y en `updateItems()` usar `dto.cashRegisterId || invoice.cashRegisterId`.
  - `pay()`: bloquear si `invoice.excludeIva && paymentSerie.isFiscal` o `!config?.allowPosExcludeIva`.
  - `findOne()` y `retake()`: enriquecer ítems con `productIvaType` (el `Product.ivaType` real del catálogo).
- `apps/api/src/modules/quotations/dto/create-quotation.dto.ts` y `quotations.service.ts`: aceptar y validar `excludeIva?: boolean`.

### Frontend (`apps/web`)
- `apps/web/src/app/(dashboard)/config/page.tsx`: checkbox **"Permitir quitar IVA en el POS (solo cajas no fiscales)"** en la tarjeta *Ventas*.
- `apps/web/src/app/(dashboard)/sales/pos/page.tsx`:
  - Leer `allowPosExcludeIva` de `companyConfig`.
  - Estado `excludeIva` con reset automático al cambiar a caja fiscal, al cobrar o al aparcar.
  - Interruptor visual **"Quitar IVA"** / **"Sin IVA activo"** en vista escritorio y móvil, visible solo cuando `allowPosExcludeIva && !isSeller && !serieIsVatExempt`.
  - Precios unitarios y totales de línea/carrito calculados en vivo mostrando precio tachado (`$9.40`) → precio neto (`$8.10`) y badge `Sin IVA`.
  - Manejo de edición manual de precio, retomar pre-factura (`excludeIva` + `productIvaType`), aparcar, cobrar contado/crédito y cotización.

---

## 4. Plan de verificación

1. `npx prisma@5.22.0 validate` y `npx prisma@5.22.0 generate` en `packages/database`.
2. `node apps/api/src/common/pricing.check.ts` — todas las pruebas unitarias pasando.
3. `tsc --noEmit` en `apps/api` y `apps/web` — 0 errores.
4. `pnpm --filter api build` (NestJS build) — 0 errores.
5. Revisión de `git status` y pre-deploy checklist de `CLAUDE.md`.
