# Diseño: Módulo de Combos y Promociones Emparejadas

**Fecha:** 2026-12-13  
**Estado:** Aprobado en diseño — pendiente de revisión del documento antes de planificar la implementación

---

## 1. Objetivo y alcance

Implementar un sistema de **combos / promociones emparejadas** en Trinity ERP que permita configurar reglas comerciales del tipo *"por la compra de X cantidad de [detonante], llévate hasta Y cantidad de [beneficio] a precio promocional \$Z (o con W% de descuento)"* — por ejemplo: *"Compra 1 pintura de \$9,99 y llévate 1 brocha de \$3,00 por \$1,00"* o *"Compra 1 taladro y llévate hasta 3 mechas por \$1,00 c/u"*.

El sistema aplica y revierte los combos automáticamente en el POS (vendedores y cajeros), sugiere combos disponibles en tiempo real al vendedor para impulsar la venta cruzada, valida todas las reglas en el backend (fuente única de verdad), divide líneas limpiamente cuando el cliente lleva unidades extra por encima del cupo del combo, protege la operación fiscal venezolana y blinda las devoluciones parciales (NCV).

### Alcance de v1
- Configuración y administración de combos (`/sales/combos`) con simulador y semáforo de rentabilidad combinada (respetando brecha e IVA).
- Motor de evaluación puro y determinista compartido en lógica entre POS (tiempo real) y API (`create`, `updateItems`, `pay`).
- Sugerencias en vivo en el POS cuando el carrito cumple un detonante.
- Trazabilidad completa en `InvoiceItem` (snapshot de combo, rol y precio original en USD y Bs).
- Blindaje de cobro (`cashOnly`, validación de stock agrupada por producto, cupo global atómico).
- Blindaje de devoluciones parciales (NCV) con `invoiceItemId` y bloqueo suave autorizable por clave dinámica (`OVERRIDE_COMBO_RETURN`).
- Activación opt-in por empresa (`CompanyConfig.combosEnabled`, default `false`).

### Fuera de alcance en v1 (listo para Fase 2)
- Aplicación automática en Cotizaciones, Portal de Clientes, Tienda Online (`trebol-shop`) y Chatbot Clover.
- Combos de 3 o más grupos distintos en una sola regla (ej. A + B → C) o paquetes cerrados con precio global único.
- Artículos en \$0,00 ("gratis"): la máquina fiscal venezolana rechaza líneas con precio `<= 0`; el mínimo en v1 es `\$0,01`.

---

## 2. Arquitectura y permisos

### Activación por empresa (opt-in)
- Campo `CompanyConfig.combosEnabled Boolean @default(false)` editable en `/settings` (solo `ADMIN`).
- Cuando `combosEnabled === false`: el módulo se oculta del sidebar, el POS no consulta ni evalúa combos y las demás empresas del grupo no perciben ningún cambio.

### Permiso de módulo independiente: `'combos'`
- Agregado a `VALID_MODULES` en `apps/api/src/modules/role-permissions/role-permissions.service.ts`.
- Agregado a `MODULE_GROUPS` (grupo `Acceso a Modulos`) en `apps/web/src/lib/module-groups.ts` con etiqueta `"Combos y promociones emparejadas"`.
- Agregado a `ROUTE_PERMISSION_MAP` en `apps/web/src/middleware.ts`:
  - `['/sales/combos', ['combos']]` ubicado **antes** de `['/sales', ['sales']]`.
- **Asignación flexible:** `ADMIN` tiene acceso automático (`*`). Cualquier otro rol puede recibir `'combos'` en *Configuración → Permisos por rol*, y cualquier usuario puntual puede recibirlo en *Módulos extra* (`User.extraModules`).
- **Consumo en POS sin permiso de gestión:** el endpoint de solo lectura `GET /combos/active` acepta `@RequireModule('sales', 'combos')` para que vendedores y cajeros puedan aplicar combos en el POS sin poder crear, editar ni pausar reglas. Todos los demás endpoints del CRUD exigen `@RequireModule('combos')`.

### Clave dinámica nueva
- Nuevo valor en enum `DynamicKeyPerm`: `OVERRIDE_COMBO_RETURN` (*"Autorizar devolución parcial de combo sin devolver artículo promocional"*).
- Expuesto en el mantenedor de claves dinámicas (`/settings/dynamic-keys` y API `dynamic-keys`) para asignarlo a las claves de supervisor/gerencia que correspondan.

### Módulo NestJS autocontenido
- `apps/api/src/modules/combos/` importado en `AppModule` e inyectado en `InvoicesModule`:
  - `combo-engine.ts` — motor puro (sin dependencias de Prisma ni NestJS) + `combo-engine.check.ts` (pruebas unitarias).
  - `combos.service.ts` — CRUD, métricas de uso, cálculo de rentabilidad/semáforo con brecha e IVA, y consulta de combos activos para POS/Invoices.
  - `combos.controller.ts` — endpoints REST protegidos por `AuthGuard('jwt')` + `ModuleGuard`.
  - `dto/create-combo.dto.ts`, `dto/update-combo.dto.ts`, `dto/query-combos.dto.ts`.

---

## 3. Modelo de datos (Prisma + PostgreSQL)

Migración idempotente `packages/database/prisma/migrations/<timestamp>_combos_module/migration.sql` (usando `DO $$ ... EXCEPTION WHEN duplicate_object THEN NULL; END $$;` para enums, `CREATE TABLE IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` y `CREATE INDEX IF NOT EXISTS`). Todos los cambios se espejan en `deploy/fix-schema.sql`.

### Enums nuevos y extendidos

```prisma
enum ComboBenefitType {
  FIXED_PRICE   // Precio unitario final con IVA en USD (debe ser >= 0.01)
  DISCOUNT_PCT  // % de descuento sobre priceDetal (0 < valor <= 90)
}

enum ComboItemRole {
  TRIGGER // Línea que disparó el combo (precio normal)
  REWARD  // Línea que recibió el precio/descuento promocional
}
```

Extensión de `DynamicKeyPerm`:
```prisma
enum DynamicKeyPerm {
  // ... valores existentes ...
  OVERRIDE_COMBO_RETURN
}
```

### Modelo `Combo`

```prisma
model Combo {
  id                        String           @id @default(cuid())
  name                      String           // Ej. "Pintura 1 Gal + Brocha 2\" a $1"
  promoText                 String?          // Texto breve para el vendedor en el POS
  isActive                  Boolean          @default(true)

  // Detonante (Trigger): lista de productos O filtro por categoría y/o marca
  triggerProductIds         String[]         @default([])
  triggerCategoryId         String?
  triggerCategory           Category?        @relation("ComboTriggerCategory", fields: [triggerCategoryId], references: [id], onDelete: SetNull)
  triggerBrandId            String?
  triggerBrand              Brand?           @relation("ComboTriggerBrand", fields: [triggerBrandId], references: [id], onDelete: SetNull)
  triggerMinQty             Float            @default(1) // Cantidad mínima del detonante por aplicación

  // Beneficio (Reward): lista de productos O filtro por categoría y/o marca
  rewardProductIds          String[]         @default([])
  rewardCategoryId          String?
  rewardCategory            Category?        @relation("ComboRewardCategory", fields: [rewardCategoryId], references: [id], onDelete: SetNull)
  rewardBrandId             String?
  rewardBrand               Brand?           @relation("ComboRewardBrand", fields: [rewardBrandId], references: [id], onDelete: SetNull)
  rewardQty                 Float            @default(1) // Unidades máximas con beneficio por aplicación (ej. 3 mechas)
  benefitType               ComboBenefitType @default(FIXED_PRICE)
  benefitValue              Float            // Precio final con IVA en USD (>= 0.01) o % descuento (> 0 y <= 90)

  // Vigencia (date-only a medianoche UTC: YYYY-MM-DDT00:00:00.000Z, comparada contra caracasDateKey())
  startsAt                  DateTime?
  endsAt                    DateTime?

  // Prioridad, cupos y restricciones comerciales
  priority                  Int              @default(0) // Mayor valor gana si dos combos compiten
  maxApplicationsPerInvoice Int?             // null = sin tope proporcional; ej. 1 = máx 1 vez por factura
  maxTotalUses              Int?             // Cupo global de aplicaciones vendidas; null = ilimitado
  usedCount                 Int              @default(0) // Aplicaciones vendidas en facturas PAID
  cashOnly                  Boolean          @default(false) // true = no aplica en crédito ni Cashea/Crediagro
  excludeGroupCompanies     Boolean          @default(true)  // true = no aplica a Customer.isGroupCompany

  invoiceItems              InvoiceItem[]
  createdById               String
  createdBy                 User             @relation("ComboCreator", fields: [createdById], references: [id])
  createdAt                 DateTime         @default(now())
  updatedAt                 DateTime         @updatedAt

  @@index([isActive, priority])
}
```

**Validación de definición al crear/editar:**
- El detonante debe tener al menos un criterio (`triggerProductIds.length > 0` o `triggerCategoryId` o `triggerBrandId`).
- El beneficio debe tener al menos un criterio (`rewardProductIds.length > 0` o `rewardCategoryId` o `rewardBrandId`).
- Si un lado define `ProductIds` no vacío, ese criterio manda sobre categoría/marca (los campos no usados se limpian a `null` para evitar ambigüedades).
- `triggerMinQty > 0` y `rewardQty > 0`.
- Si `benefitType === 'FIXED_PRICE'`: `benefitValue >= 0.01`.
- Si `benefitType === 'DISCOUNT_PCT'`: `benefitValue > 0 && benefitValue <= 90`.
- Si ambos `startsAt` y `endsAt` están definidos: `endsAt >= startsAt`.

### Cambios en modelos existentes

- **`CompanyConfig`**:
  - `combosEnabled Boolean @default(false)`
- **`InvoiceItem`** (snapshot inmutable, siempre USD + Bs):
  - `comboId String?` (`@relation(fields: [comboId], references: [id], onDelete: SetNull)`)
  - `comboName String?`
  - `comboRole ComboItemRole?` (`TRIGGER` | `REWARD`)
  - `comboApplications Int?` (cantidad de aplicaciones del combo asociadas a esa factura/regla, útil para incrementar `usedCount` exacto en `pay()` y validar proporción en NCV)
  - `comboOriginalPriceUsd Float?` (precio detal con IVA antes del combo, solo en líneas `REWARD`)
  - `comboOriginalPriceBs Float?` (equivalente en Bs a la tasa de la factura, solo en líneas `REWARD`)
  - `@@index([comboId])`
- **`CreditDebitNoteItem`**:
  - `invoiceItemId String?` (ID exacto del `InvoiceItem` devuelto; nullable para compatibilidad con notas históricas; `@@index([invoiceItemId])`).

---

## 4. Motor de evaluación puro (`combo-engine.ts`)

El motor recibe:
- `items`: lista de ítems del carrito/factura (con `productId`, `categoryId`, `brandId`, `priceDetal`, `quantity`, `unitPrice?`, `discountPct`, `priceOverridden`).
- `combos`: combos activos vigentes.
- `context`: `{ todayKey: Date, isGroupCompany: boolean }`.

Y devuelve:
- `resolvedItems`: lista final de líneas (con divisiones aplicadas, precios promo calculados y metadatos `comboId`, `comboName`, `comboRole`, `comboApplications`, `comboOriginalPriceUsd`).
- `appliedCombos`: resumen de combos aplicados (`comboId`, `comboName`, `applications`, `totalSavingsUsd`, `cashOnly`).
- `suggestions`: combos cuyo detonante se cumplió pero cuyas unidades de beneficio todavía no se han cubierto por completo (`comboId`, `comboName`, `promoText`, `remainingRewardQty`, criterio del beneficio para agregar o filtrar en el POS).

### Reglas deterministas de ejecución

1. **Filtrado de combos elegibles:**
   - `combo.isActive === true`.
   - `startsAt == null || todayKey >= startsAt` y `endsAt == null || todayKey <= endsAt` (usando `caracasDateKey()`, evitando desfase UTC a las 8 PM Caracas).
   - `maxTotalUses == null || usedCount < maxTotalUses`.
   - Si `context.isGroupCompany && combo.excludeGroupCompanies`, se descarta.
2. **Pre-agrupación limpia (normalización):**
   - Antes de evaluar, las líneas del mismo `productId` que NO tengan `priceOverridden` ni `discountPct > 0` se consolidan en cantidad (evita que una factura ya dividida al re-editarse se fragmente infinitamente).
   - Las líneas con `priceOverridden === true` o `discountPct > 0` pasan intactas, **nunca** reciben beneficio de combo (cero doble descuento) y tampoco actúan como beneficio.
3. **Orden y consumo sin doble uso:**
   - Combos ordenados por `priority DESC`, desempate por `createdAt ASC`.
   - Cada unidad física de un producto normal mantiene un contador de `remainingFreeQty` (unidades aún no consumidas por ningún combo).
   - **Coincidencia por criterio:** una línea coincide con trigger/reward si:
     - `productIds.length > 0` → `productIds.includes(item.productId)`.
     - Si no → `(categoryId == null || item.categoryId === categoryId)` **Y** `(brandId == null || item.brandId === brandId)`.
     - *Nota sobre subcategorías:* si `triggerCategoryId` / `rewardCategoryId` es una categoría padre, el motor recibe el mapa de ancestros (`categoryParentMap`) y acepta también sus subcategorías hijas.
   - **Orden de selección cuando hay varios productos elegibles como beneficio:** si el beneficio es por categoría/marca y el cliente lleva 2 brochas elegibles distintas, se beneficia primero la de **menor precio `priceDetal`** (estándar comercial de retail para evitar arbitraje).
   - **Auto-emparejamiento válido (ej. "lleva 1 y la 2da a \$1"):** si un mismo producto coincide como trigger y como reward, el motor consume primero `triggerMinQty` unidades como detonante y solo usa las **unidades restantes** como beneficio. Así 1 unidad sola nunca se auto-descuenta, y 2 unidades producen `1 normal (TRIGGER) + 1 promo (REWARD)`.
4. **Cálculo de aplicaciones y beneficio:**
   - Con `totalTriggerQty` disponible que no se necesita reservar, calcula:
     - Si trigger y reward son conjuntos disjuntos: `rawApps = Math.floor(availableTriggerQty / combo.triggerMinQty)`.
     - Si comparten producto(s): `rawApps = Math.floor(totalSharedQty / (combo.triggerMinQty + combo.rewardQty))` para los ítems compartidos (combinado con triggers exclusivos si existen).
   - Aplica topes: `maxApplicationsPerInvoice` y `maxTotalUses - usedCount`.
   - Si `applications === 0`, el combo no aplica.
   - **Consumo efectivo solo si hay beneficio en el carrito:** si hay `applications > 0` pero **0 unidades elegibles de beneficio** presentes en el carrito, el combo **no consume** las unidades del detonante (así otro combo con menor prioridad que sí tenga su beneficio en el carrito puede aplicarse); en su lugar pasa a evaluarse en la fase de `suggestions[]` sobre las unidades detonantes que queden libres.
   - Si sí hay al menos 1 unidad de beneficio elegible en el carrito, se asigna hasta `eligibleRewardQty = applications * combo.rewardQty`, y se consumen únicamente las aplicaciones efectivas (`effectiveApps = Math.ceil(assignedRewardQty / combo.rewardQty)` → consume `effectiveApps * combo.triggerMinQty` del detonante).
   - Precio promocional unitario (con IVA):
     - `FIXED_PRICE`: `promoPrice = round2(combo.benefitValue)`. Si `promoPrice >= item.priceDetal`, ese ítem **no** se incluye en el combo (nunca encarece un producto).
     - `DISCOUNT_PCT`: `promoPrice = round2(item.priceDetal * (1 - combo.benefitValue / 100))`.
     - Piso fiscal: `promoPrice = Math.max(0.01, promoPrice)`.
5. **División automática de líneas:**
   - Si una línea del carrito tiene `quantity = 5` y solo recibe `3` unidades con beneficio, se emiten **2 líneas**:
     - `3` unidades con `unitPrice = promoPrice`, `discountPct = 0`, `priceOverridden = false`, `comboId`, `comboName`, `comboRole = 'REWARD'`, `comboApplications = applications`, `comboOriginalPriceUsd = item.priceDetal`.
     - `2` unidades con `unitPrice = item.priceDetal`, `comboId = null`.
   - Las unidades detonantes se marcan con `comboId`, `comboName`, `comboRole = 'TRIGGER'`, `comboApplications = applications` (manteniendo su `priceDetal` normal). Si sobran unidades del detonante más allá de `applications * triggerMinQty`, las sobrantes quedan libres para otros combos o sin marca.
6. **Sugerencias al vendedor:**
   - Si un combo tiene `applications > 0` pero las unidades `REWARD` presentes en el carrito son menores a `eligibleRewardQty`, se emite una sugerencia con `remainingRewardQty = eligibleRewardQty - assignedRewardQty` y los datos del beneficio (productos exactos o categoría/marca) para mostrar el aviso en el POS.

---

## 5. Integración con POS, Facturación y Devoluciones (NCV)

### POS (`apps/web/src/app/(dashboard)/sales/pos/page.tsx`)
- Al cargar el POS, si `companyConfig.combosEnabled === true`, llama a `GET /combos/active` (devuelve los combos activos con los nombres/códigos/precios básicos de sus productos beneficio y mapa de categorías).
- Al agregar, quitar o cambiar cantidad en el carrito, corre el motor espejo (`apps/web/src/lib/combo-engine.ts`) en **0 ms**:
  - Las líneas `REWARD` se muestran con un badge claro (`COMBO: <nombre>`), precio original tachado (`\$3,00`) y precio promo (`\$1,00`), con controles de descuento manual y edición de precio deshabilitados en esa línea.
  - Las líneas `TRIGGER` muestran un indicador sutil (`Activa combo`).
  - Debajo del buscador / sobre el carrito aparece una franja compacta de **Sugerencias de combo** cuando hay un detonante en el carrito sin su beneficio completo:
    - Si el beneficio tiene 1 producto específico: botón directo **`+ Agregar [producto] a \$1,00`**.
    - Si tiene varios productos o categoría/marca: botón **`Ver artículos del combo`** que filtra/lista los candidatos elegibles con stock disponible para agregar en 1 clic.
  - Si el cajero/vendedor retira el detonante (o baja la cantidad por debajo de `triggerMinQty`), las líneas `REWARD` vuelven al instante a su precio normal (`priceDetal`).
  - En el modal de cobro, si hay un combo aplicado con `cashOnly = true`, se muestra un aviso visible y se advierte al intentar elegir Crédito o un método con `createsReceivable` (Cashea/Crediagro).

### Backend de Facturas (`apps/api/src/modules/invoices/invoices.service.ts`)
1. **`create()` y `updateItems()`:**
   - Si `config?.combosEnabled === true`, antes de calcular subtotales/IVA/Bs, carga combos activos vigentes y pasa los ítems del DTO por `evaluateCombos()`.
   - El servidor **ignora** cualquier `comboId` o precio combo enviado desde el cliente: siempre calcula el resultado oficial en el backend.
   - Persiste en `InvoiceItem` `comboId`, `comboName`, `comboRole`, `comboApplications`, `comboOriginalPriceUsd` y `comboOriginalPriceBs = round2(comboOriginalPriceUsd * rate.rate)`.
   - `priceOverridden` queda `false` en líneas `REWARD` (el precio viene de una regla aprobada de combo, no de un override manual).
   - `duplicate()` reutiliza `create()` sin `unitPrice`, por lo que aplica automáticamente los combos **vigentes hoy** (nunca copia promos vencidas).
2. **`pay()`:**
   - **Validación `cashOnly`:** verifica si algún `InvoiceItem` tiene `comboId` cuyo combo sea `cashOnly = true`. Si `dto.isCredit === true` o algún pago usa un método con `createsReceivable === true`, lanza `BadRequestException` con el nombre del combo indicando que solo aplica para pagos de contado.
   - **Validación de stock agrupada por `productId`:** cuando `allowNegativeStock === false && !dto.negativeStockAuthorized`, agrupa y suma `item.quantity` por `productId` antes de comparar contra `stock.quantity`. Esto corrige el caso de líneas divididas del mismo producto en la misma factura.
   - **Consumo atómico de cupo (`usedCount`):** dentro del `$transaction` de `pay()`, agrupa las líneas `REWARD` por `comboId` único y toma una sola vez su `comboApplications` por `comboId` (sin duplicar si un combo se repartió en varias líneas de beneficio) para incrementar `Combo.usedCount`:
     - Si el combo tiene `maxTotalUses != null`, usa un `UPDATE ... WHERE "usedCount" + apps <= "maxTotalUses"` (o verifica con `FOR UPDATE`) para impedir sobreventa por cobros concurrentes. Si el cupo se agotó mientras la pre-factura estaba en espera, rechaza el cobro indicando que debe re-editarse la pre-factura (lo que la recalcula sin el combo vencido/agotado).

### Devoluciones / NCV (`apps/api/src/modules/credit-debit-notes/`)
1. **Control exacto por línea (`invoiceItemId`):**
   - Al crear una NCV de mercancía (`origin === 'MERCHANDISE'`), `CreditDebitNoteItem` persiste `invoiceItemId: invItem.id`.
   - El cálculo de `alreadyReturned` consulta primero por `invoiceItemId: invItem.id` (y mantiene el fallback por `productId` cuando existen notas históricas con `invoiceItemId: null`), evitando colisiones cuando una factura tiene 2 líneas del mismo producto (promo + normal).
2. **Validación de devolución parcial de combo (bloqueo suave):**
   - Por cada `comboId` presente en la factura original, calcula cuántas unidades `TRIGGER` y `REWARD` quedarían **vigentes (no devueltas)** después de sumar las devoluciones previas (`POSTED`) + las de la NCV actual.
   - Con `remainingTriggerQty` y la configuración del combo (`triggerMinQty`, `rewardQty`, o fallback `1:1` si el combo fue eliminado), determina `maxAllowedRemainingReward = floor(remainingTriggerQty / triggerMinQty) * rewardQty`.
   - Si `remainingRewardQty > maxAllowedRemainingReward`:
     - Calcula `excessRewardQty = remainingRewardQty - maxAllowedRemainingReward` y `unjustifiedSavingsUsd = excessRewardQty * (comboOriginalPriceUsd - promoPriceWithIva)`.
     - Si el DTO **no** trae `comboReturnAuthorized: true`, lanza `BadRequestException({ code: 'COMBO_PARTIAL_RETURN', message, details: [...] })`.
     - Si trae `comboReturnAuthorized: true`, permite crear la NCV y anota en `notes` (si no estaba) la autorización de devolución parcial de combo.
3. **UI de nueva NCV (`apps/web/src/app/(dashboard)/sales/credit-debit-notes/new/page.tsx`):**
   - Muestra badge `Combo` en las líneas `TRIGGER` y `REWARD` de la factura origen.
   - Si el usuario selecciona devolver un `TRIGGER` sin incluir las unidades `REWARD` correspondientes, muestra un banner rojo preventivo con la diferencia en USD (ej. *"Esta devolución deja 1 Brocha en precio combo (\$1,00 vs \$3,00; diferencia \$2,00)"*) y botón rápido **"Incluir artículos del combo"**.
   - Si intenta guardar de todas formas (o el backend responde `COMBO_PARTIAL_RETURN`), abre `DynamicKeyModal` pidiendo permiso `OVERRIDE_COMBO_RETURN` y reintenta enviando `comboReturnAuthorized: true`.

---

## 6. Pantalla de administración (`/sales/combos`) y Rentabilidad

### Endpoints del API (`/combos`)
- `GET /combos/active` (`@RequireModule('sales', 'combos')`) — combos activos vigentes + catálogo mínimo de productos beneficio y mapa de categorías para el POS.
- `GET /combos` (`@RequireModule('combos')`) — listado filtrable por estado calculado (`ALL` | `ACTIVE` | `SCHEDULED` | `EXPIRED` | `PAUSED`), búsqueda por nombre, más métricas agregadas (`usedCount`, `totalRevenueUsd`, `totalSavingsUsd`, estado del semáforo de margen).
- `GET /combos/:id` (`@RequireModule('combos')`) — detalle completo + estadísticas + productos de muestra para editar.
- `POST /combos/preview-margin` (`@RequireModule('combos')`) — calcula en vivo la rentabilidad combinada de una configuración (usando costos efectivos con brecha por categoría/global e IVA de Trinity).
- `POST /combos` (`@RequireModule('combos')`) — crear combo.
- `PATCH /combos/:id` (`@RequireModule('combos')`) — editar combo.
- `PATCH /combos/:id/toggle` (`@RequireModule('combos')`) — activar/pausar en 1 clic.
- `DELETE /combos/:id` (`@RequireModule('combos')`) — eliminar solo si no tiene `InvoiceItem` asociados (si ya se facturó al menos una vez, devuelve error indicando pausarlo para preservar el historial).

### Semáforo de margen combinado (reglas de negocio Trinity)
Respetando `CLAUDE.md` (*Cálculo de ganancias y márgenes*):
- Costo efectivo de cada artículo = `effectiveCost(product.costUsd, resolveBregaPct(...))` (brecha de categoría raíz o global si `bregaApplies`).
- **Serie fiscal:** ingreso neto = precios sin IVA; ganancia = `(detonanteSinIva × triggerMinQty + beneficioPromoSinIva × rewardQty) - (costoEfectivoDetonante × triggerMinQty + costoEfectivoBeneficio × rewardQty)`.
- **Serie no fiscal:** el IVA cuenta como parte de la ganancia (ingreso = precios con IVA).
- Cuando un combo usa categoría o marca, el semáforo evalúa el **peor caso** (producto activo más económico/de menor margen del grupo) para alertar de forma conservadora:
  - **Rojo (`LOSS`):** margen combinado fiscal `< 0%` (vendiendo a pérdida tras subida de costos).
  - **Ámbar (`LOW`):** margen combinado fiscal entre `0%` y `10%`.
  - **Verde (`OK`):** margen combinado fiscal `>= 10%`.

### Interfaz web
- **Sidebar (`apps/web/src/components/sidebar.tsx`):** ítem **Combos** (`/sales/combos`) dentro de la sección `VENTAS`, visible solo si `combosEnabled === true` y el usuario tiene permiso `'combos'`.
- **Páginas:**
  - `/sales/combos` (`document.title = 'Combos | Trinity ERP'`): KPIs resumen (combos activos, usos acumulados, ahorro otorgado, combos con alerta de margen), tabs de estado, tabla con semáforo de rentabilidad, toggle rápido y acciones.
  - Modal o subpágina `/sales/combos/new` y `/sales/combos/[id]` (`document.title = 'Nuevo Combo | Trinity ERP'` / `${combo.name} | Trinity ERP`): formulario claro en 3 bloques (1. Detonante, 2. Beneficio, 3. Vigencia y restricciones) + panel lateral **Simulador de rentabilidad en vivo** (precio normal conjunto vs precio combo, ahorro del cliente, costo efectivo con brecha y margen fiscal / no fiscal).
- **Configuración (`/settings`):** toggle **"Combos y promociones emparejadas"** en la sección de funcionalidades opcionales de la empresa.

---

## 7. Plan de verificación y pruebas

1. **Pruebas unitarias puras (`apps/api/src/modules/combos/combo-engine.check.ts`):**
   - Combo 1:1 exacto (`FIXED_PRICE` y `DISCOUNT_PCT`).
   - Combo 1:3 (`triggerMinQty = 1`, `rewardQty = 3`) con 1 taladro + 5 mechas → divide en 2 líneas (`3` a \$1 + `2` a \$3).
   - Quitar detonante / bajar cantidad → revierte líneas a precio normal.
   - Emparejamiento por categoría (incluyendo subcategoría hija) + marca; selección del beneficio más económico cuando hay múltiples candidatos.
   - Auto-emparejamiento del mismo producto (*lleva 1, la 2da a \$1*): 1 unidad no aplica; 2 unidades → 1 normal + 1 promo.
   - Competencia entre 2 combos sobre el mismo detonante: gana mayor `priority`, sin doble consumo.
   - No acumulación sobre líneas con `priceOverridden` o `discountPct > 0`.
   - Protección fiscal: nunca baja de `\$0,01` ni encarece un producto (`promoPrice >= priceDetal`).
   - Topes `maxApplicationsPerInvoice`, `maxTotalUses - usedCount`, vigencia `startsAt`/`endsAt` en fecha Caracas, y exclusión `isGroupCompany`.
   - Generación de `suggestions[]` cuando el detonante está completo y falta el beneficio.
   - Helper puro de validación NCV parcial (`validateComboPartialReturn`): devolver solo trigger → bloquea con monto de ahorro; devolver trigger + reward proporcional → pasa; devolver solo unidades normales (no combo) → pasa.
2. **Verificación de build e integración:**
   - `npx prisma generate` tras actualizar schema y migración.
   - Compilación sin errores de API (`pnpm --filter api build`) y Web (`pnpm --filter web build`).
   - Revisión del pre-deploy checklist de `CLAUDE.md` (migración idempotente + `deploy/fix-schema.sql`, `AppModule`, `VALID_MODULES`, `MODULE_GROUPS`, `middleware.ts`).
