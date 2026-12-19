# Diseño: Modo automático obligatorio de "Quitar IVA" / "Agregar brecha" en el POS (solo Admin puede desactivar)

**Fecha:** 2026-12-19
**Estado:** Aprobado

---

## 1. Objetivo

Eliminar errores humanos en las empresas que tienen activo `CompanyConfig.allowPosExcludeIva` haciendo que, de forma **automática y obligatoria**:
- En **cajas no fiscales** (no exentas): **"Quitar IVA"** esté siempre activo por defecto.
- En **cajas fiscales**: **"Agregar brecha"** esté siempre activo por defecto.
- Aplica para **todos los roles del POS** (`ADMIN`, `SUPERVISOR`, `CASHIER` y `SELLER` en pre-facturas/cotizaciones).
- **Únicamente un usuario con rol `ADMIN`** puede desactivarlo manualmente para una factura puntual; los demás roles ven el ajuste siempre activo y bloqueado (con candado) tanto en el POS como en el backend.

No requiere migraciones de base de datos: reutiliza la columna existente `CompanyConfig.allowPosExcludeIva` (`default false`), por lo que las empresas donde está apagado no ven ningún cambio.

---

## 2. Reglas de negocio

1. **Activación automática por tipo de caja (cuando `CompanyConfig.allowPosExcludeIva === true`):**
   - Caja **no fiscal** y **no exenta** (`!serie.isFiscal && !serie.isVatExempt`): `excludeIva = true`, `applyBrecha = false`.
   - Caja **fiscal** (`serie.isFiscal === true`): `applyBrecha = true`, `excludeIva = false`.
   - Caja con serie **exenta** (`serie.isVatExempt === true`): `excludeIva = false`, `applyBrecha = false` (la serie ya exenta el IVA).
2. **Roles autorizados:**
   - **Uso automático:** `ADMIN`, `SUPERVISOR`, `CASHIER` y `SELLER` (incluyendo pre-facturas y cotizaciones creadas por vendedores desde el POS).
   - **Desactivación (excepción puntual):** exclusivamente `ADMIN`.
   - **Portal de clientes (`CLIENT`) y Tótem (`TOTEM`):** excluidos de la validación obligatoria al crear pedidos en espera (no eligen caja); cuando un cajero retoma el pedido en el POS, el modo automático se aplica según la caja del cajero.
3. **Blindaje en backend (`InvoicesService` y `QuotationsService`):**
   - `assertCanExcludeIva` y `assertCanApplyBrecha`: ahora permiten `ADMIN | SUPERVISOR | CASHIER | SELLER`.
   - Nueva validación `assertMandatoryPosPriceMode(config, user, serie, excludeIva, applyBrecha)` en `create()`, `updateItems()` y `pay()`:
     - Solo actúa si `config?.allowPosExcludeIva === true`, la serie existe, el usuario tiene rol de POS no-ADMIN (`CASHIER | SUPERVISOR | SELLER`).
     - Si `!serie.isFiscal && !serie.isVatExempt && !excludeIva` → rechaza con `403 Forbidden`.
     - Si `serie.isFiscal && !applyBrecha` → rechaza con `403 Forbidden`.
   - En `create()` cuando `!dto.cashRegisterId` (ej. `SELLER` montando pre-factura sin caja seleccionada): si `excludeIva === true` prioriza una caja activa con serie no fiscal; si `applyBrecha === true` prioriza una caja activa con serie fiscal.
4. **Comportamiento en el POS (`sales/pos/page.tsx`):**
   - Estado derivado sin desincronizaciones mediante `adminDisabledPriceMode` (`false` por defecto; solo `ADMIN` puede alternarlo).
   - Al seleccionar/cambiar caja, limpiar carrito, aparcar o cobrar: `adminDisabledPriceMode` vuelve a `false` (modo automático activo).
   - Al retomar pre-factura:
     - Si `userRole !== 'ADMIN'`: mantiene `adminDisabledPriceMode = false` (fuerza el modo automático de la caja seleccionada).
     - Si `userRole === 'ADMIN'`: si la pre-factura venía con el modo desactivado para el tipo de caja actual, conserva la excepción (`adminDisabledPriceMode = true`); si cambió el tipo de caja, reactiva el modo automático.
   - UI del control en cabecera del carrito:
     - Para no-`ADMIN`: botón bloqueado (`disabled`), muestra icono de candado (`Lock`), badge de activo y texto *"Activo automáticamente · Solo Admin puede desactivar"*.
     - Para `ADMIN`: switch interactivo que arranca encendido, permitiendo apagarlo para una factura puntual.
5. **Configuración (`/config`):**
   - Actualizar texto y descripción del checkbox `allowPosExcludeIva` reflejando el modo automático y restricción de desactivación exclusiva para `ADMIN`.

---

## 3. Verificación
1. `tsc --noEmit` en `apps/api` y `apps/web` — 0 errores.
2. `node apps/api/src/common/pricing.check.ts` y `node apps/api/src/common/brecha-fund.check.ts` — 100% PASS.
3. Recompilar y reiniciar el API local (`:4000`) para probar en vivo.
