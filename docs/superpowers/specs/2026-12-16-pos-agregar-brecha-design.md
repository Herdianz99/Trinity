# Diseño: Opción "Agregar brecha" en el POS (cajas fiscales, misma config que Quitar IVA)

**Fecha:** 2026-12-16
**Estado:** Aprobado

---

## 1. Objetivo

Permitir que las empresas que tengan habilitada la opción de ajustes de precio en el POS (`CompanyConfig.allowPosExcludeIva`) dispongan, además de **"Quitar IVA"** en cajas no fiscales, de un interruptor **"Agregar brecha"** cuando operan en una **caja fiscal** (`serie.isFiscal === true`).

Al activar **"Agregar brecha"**, todos los artículos del carrito que **no** tienen brecha activada en su ficha (`product.bregaApplies === false`) se calculan como si sí la tuvieran (usando la brecha de su categoría raíz si es `> 0`, o la brecha global `CompanyConfig.bregaGlobalPct`). Los artículos que **ya** tienen brecha (`bregaApplies === true`) conservan su precio actual sin duplicar brecha.

La función es **100% opt-in por empresa**, controlada por el mismo checkbox en `/config` (`CompanyConfig.allowPosExcludeIva`, apagado por defecto), de modo que si está activado funcionan tanto **Quitar IVA** (en cajas no fiscales) como **Agregar brecha** (en cajas fiscales), y si está apagado no cambia nada en ninguna otra empresa.

---

## 2. Reglas de negocio

1. **Activación compartida por empresa:** Reutiliza `CompanyConfig.allowPosExcludeIva` (`Boolean @default(false)`), sin agregar nueva columna a `CompanyConfig`. En `/config` (sección *Ventas*) se actualiza el texto del checkbox a:
   - Etiqueta: *"Permitir quitar IVA (cajas no fiscales) y agregar brecha (cajas fiscales) en el POS"*
   - Descripción: *"Habilita un interruptor en el POS (solo para cajeros, supervisores y administradores): en cajas no fiscales permite quitar el IVA y en cajas fiscales permite agregar brecha a los artículos que no la tienen."*
2. **Roles permitidos:** Únicamente `ADMIN`, `SUPERVISOR` y `CASHIER`. Los usuarios con rol `SELLER` no ven el interruptor en el POS y el backend rechaza cualquier intento con `403 Forbidden`.
3. **Solo cajas fiscales (`serie.isFiscal === true`):**
   - En el POS, si `allowPosExcludeIva && canRoleExcludeIva(role)`:
     - Cuando la caja seleccionada es **fiscal** (`serie.isFiscal === true`): se muestra el interruptor **"Agregar brecha"** / **"Brecha activa"** (apagado por defecto).
     - Cuando la caja seleccionada es **no fiscal** (`!serie.isFiscal` y `!serie.isVatExempt`): se muestra el interruptor **"Quitar IVA"** / **"Sin IVA activo"** (comportamiento actual).
   - **Cambio automático al cambiar de caja:**
     - Si `applyBrecha` está activo y el usuario cambia a una caja **no fiscal**, se apaga automáticamente y muestra aviso.
     - Si `excludeIva` está activo y el usuario cambia a una caja **fiscal**, se apaga automáticamente y muestra aviso (comportamiento existente).
   - **Validación estricta en backend (`create`, `updateItems`, `pay`):**
     - Rechaza con `400 Bad Request` si `applyBrecha === true` y `!config?.allowPosExcludeIva`.
     - Rechaza con `403 Forbidden` si `applyBrecha === true` y el rol no es `ADMIN | SUPERVISOR | CASHIER`.
     - Rechaza con `400 Bad Request` si `applyBrecha === true` y `excludeIva === true` simultáneamente.
     - Rechaza con `400 Bad Request` si `applyBrecha === true` sobre una caja/serie **no fiscal** (`!serie?.isFiscal`).
4. **Fórmula de cálculo con brecha (motor puro compartido `pricing.ts`):**
   - Para cada línea de producto:
     - **Si `product.bregaApplies === true`** → ya tiene brecha en su ficha: el precio **no cambia** (`appliedExtraBregaPct = 0`).
     - **Si `product.isService === true`** → los servicios no llevan brecha: el precio **no cambia** (`appliedExtraBregaPct = 0`).
     - **Si `product.bregaApplies === false` y `!product.isService`:**
       - Porcentaje de brecha a forzar:
         ```ts
         forcedBregaPct = resolveBregaPct({
           bregaApplies: true,
           categoryBregaPct, // brecha de la categoría raíz del producto (0 si no tiene)
           bregaGlobalPct,
         });
         ```
       - Si `forcedBregaPct <= 0`: el precio no cambia.
       - Si `forcedBregaPct > 0`:
         - **Producto por fórmula (`!product.manualPrice && product.costUsd > 0`):** se recalcula con `computeSellingPrices` usando `bregaPct = forcedBregaPct` y el margen correspondiente al `priceType` elegido (`DETAL` → `gananciaPct`, `MAYOR` → `gananciaMayorPct`) e `ivaMultiplier` del producto:
           $$\text{precioConBrecha} = \operatorname{round2}\!\left(\text{costUsd} \times \left(1 + \frac{\text{forcedBregaPct}}{100}\right) \times \left(1 + \frac{\text{ganancia}\%}{100}\right) \times (1 + \text{iva})\right)$$
         - **Producto con precio manual (`product.manualPrice === true` o `product.costUsd <= 0`):** se escala el precio base del producto:
           $$\text{precioConBrecha} = \operatorname{round2}\!\left(\text{precioBase} \times \left(1 + \frac{\text{forcedBregaPct}}{100}\right)\right)$$
   - **Nota sobre IVA:** A diferencia de "Quitar IVA", en caja fiscal el IVA del producto se calcula normalmente sobre el precio ya con brecha (base imponible + IVA normal en impresora fiscal y libro de ventas).
5. **Costo efectivo (`InvoiceItem.costUsd`) para reportes de margen:**
   - Cuando `applyBrecha === true` y la línea no tenía brecha (`!product.bregaApplies && !product.isService`), el costo efectivo guardado en `InvoiceItem.costUsd` se calcula con `effectiveCost(product.costUsd, forcedBregaPct)` para que `/reports/profit-margin` refleje la rentabilidad real del producto descontando la brecha cambiaria (y no una ganancia ficticia inflada).
6. **Persistencia en la factura:**
   - Nueva columna `Invoice.applyBrecha Boolean @default(false)` (migración idempotente + `deploy/fix-schema.sql`).
   - Cada `InvoiceItem` guarda el `unitPrice` resultante (sin IVA, como siempre en Trinity), `ivaAmount`, `totalUsd`, `totalBs`, `costUsd` y `costBs` calculados server-side.
7. **Interacción con otras funciones del POS:**
   - **Descuentos por línea y en lote:** se aplican sobre el precio ya con brecha (`precioConBrecha × (1 - desc%)`).
   - **Combos:** el motor de combos evalúa sus reglas normalmente; si una línea `REWARD` de combo tiene descuento porcentual (`DISCOUNT_PCT`) sobre un artículo sin brecha, el descuento aplica sobre el precio con brecha; si tiene precio fijo promocional (`FIXED_PRICE`), se respeta el precio promocional fijo configurado en el combo.
   - **Edición manual de precio (`OVERRIDE_PRICE`):** si el cajero sobreescribe manualmente el precio de una línea mientras "Agregar brecha" está activo (`priceOverridden === true`), se respeta exactamente el monto ingresado por el cajero sin volver a sumarle brecha.
   - **Cambio de tipo de precio (Detal ↔ Mayor):** si el POS cambia entre precio Detal y Mayor, el cálculo con brecha recalcula automáticamente usando `priceDetal` / `gananciaPct` o `priceMayor` / `gananciaMayorPct`.
   - **Aparcar y retomar pre-factura:** `Invoice.applyBrecha` persiste en BD; `findOne()` y `retake()` enriquecen cada ítem con los campos de catálogo del producto (`productBregaApplies`, `productForcedBregaPct`, `productCatalogPriceDetal`, `productCatalogPriceMayor`, `productCostUsd`, `productGananciaPct`, `productGananciaMayorPct`, `productManualPrice`, `productIsService`) para restaurar el interruptor y revertir limpiamente a los precios originales sin brecha si el cajero lo desactiva o cambia a una caja no fiscal.
   - **Cotizaciones desde el POS:** `POST /quotations` acepta `applyBrecha?: boolean` (mutuamente excluyente con `excludeIva`, mismas validaciones de config y rol) y recalcula precios y costos con la misma función pura.
   - **Reset automático:** al cobrar, aparcar o limpiar el carrito, `applyBrecha` vuelve a `false`.

---

## 3. Arquitectura y archivos afectados

### Base de datos (`packages/database` + `deploy/fix-schema.sql`)
- `packages/database/prisma/schema.prisma`:
  - `Invoice.applyBrecha Boolean @default(false)` (junto a `Invoice.excludeIva`).
- Migración idempotente `packages/database/prisma/migrations/20261216160000_pos_apply_brecha/migration.sql`:
  ```sql
  ALTER TABLE "Invoice" ADD COLUMN IF NOT EXISTS "applyBrecha" BOOLEAN NOT NULL DEFAULT false;
  ```
- Espejo idempotente al final de `deploy/fix-schema.sql`.

### Motor puro compartido y pruebas
- `apps/api/src/common/pricing.ts`:
  - `computePriceWithForcedBrega(args)`: función pura determinística que recibe `{ basePrice, costUsd, gananciaPct, gananciaMayorPct, priceType, ivaType, manualPrice, isService, bregaApplies, categoryBregaPct, bregaGlobalPct }` y retorna `{ priceWithBrega, appliedExtraBregaPct, effectiveBregaPct }`.
- `apps/api/src/common/pricing.check.ts`: nuevas pruebas unitarias cubriendo:
  - Producto sin brecha por fórmula (Detal y Mayor) con brecha global y con brecha de categoría raíz.
  - Producto que YA tiene brecha (`bregaApplies: true`) → precio sin cambio, no duplica brecha.
  - Producto con precio manual (`manualPrice: true`) sin brecha → `round2(basePrice × (1 + brecha%))`.
  - Servicio (`isService: true`) → precio sin cambio.
  - Brecha 0% → precio sin cambio.
- `apps/web/src/lib/pos-iva.ts`: agregar helpers espejo livianos (`computePosForcedBregaPrice`, `buildCategoryBregaLookup`) para cálculo 0 ms en vivo en el POS.

### Backend (`apps/api`)
- `apps/api/src/modules/invoices/dto/create-invoice.dto.ts`: agregar `applyBrecha?: boolean` (y `priceOverridden?: boolean` en `CreateInvoiceItemDto` para distinguir precio editado manualmente por el cajero de precio de catálogo).
- `apps/api/src/modules/invoices/invoices.service.ts`:
  - Helper `assertCanApplyBrecha(config, user, serie, excludeIva)` para `create`, `updateItems` y `pay`.
  - En `create()` y `updateItems()`: cuando `applyBrecha === true` y la línea no tiene override manual ni combo de precio fijo, aplicar `computePriceWithForcedBrega()` al precio y usar `effectiveBregaPct` en `effectiveCost()` para `InvoiceItem.costUsd`; persistir `applyBrecha` en `Invoice`.
  - En `pay()`: bloquear si `invoice.applyBrecha && (!paymentSerie?.isFiscal || !config?.allowPosExcludeIva)`.
  - En `findOne()` y `retake()`: incluir `applyBrecha` y metadatos del producto necesarios para restaurar y revertir precios en el POS al retomar pre-facturas.
- `apps/api/src/modules/quotations/dto/create-quotation.dto.ts` y `quotations.service.ts`: aceptar y validar `applyBrecha?: boolean` (rechazando si `excludeIva && applyBrecha`, si `!config?.allowPosExcludeIva` o rol no autorizado), aplicando `computePriceWithForcedBrega()`.

### Frontend (`apps/web`)
- `apps/web/src/app/(dashboard)/config/page.tsx`: actualizar etiqueta y descripción del checkbox `allowPosExcludeIva`.
- `apps/web/src/app/(dashboard)/sales/pos/page.tsx`:
  - Leer `bregaGlobalPct` de `/api/proxy/config` y cargar `/api/proxy/categories` cuando `allowPosExcludeIva` esté activo para construir el mapa `categoryId → rootCategoryBregaPct`.
  - Agregar campos de brecha a `CartItem` (`bregaApplies`, `costUsd`, `gananciaPct`, `gananciaMayorPct`, `manualPrice`) al agregar productos desde búsqueda, código de barras, combos o retomar pre-factura.
  - Estado `applyBrecha` con reset automático al cambiar a caja no fiscal, al cobrar o al aparcar.
  - Interruptor contextual en cabecera del carrito (escritorio y móvil):
    - En caja no fiscal (no exenta): **"Quitar IVA"** / **"Sin IVA activo"**.
    - En caja fiscal: **"Agregar brecha"** / **"Brecha activa"** (mostrando aviso claro si el producto afectado lleva badge `Brecha +X%` y precio original tachado → precio con brecha).
  - Enviar `applyBrecha` en `POST /invoices`, `PUT /invoices/:id/items`, cobro y `POST /quotations`.

---

## 4. Plan de verificación

1. `npx prisma@5.22.0 validate` y `npx prisma@5.22.0 generate` en `packages/database`.
2. `node apps/api/src/common/pricing.check.ts` — todas las pruebas unitarias (existentes + nuevas de brecha forzada) pasando al 100%.
3. `tsc --noEmit` en `apps/api` y `apps/web` — 0 errores.
4. `pnpm --filter api build` y `pnpm --filter web build` — 0 errores.
5. Revisión completa de `git status` y pre-deploy checklist de `CLAUDE.md`.
