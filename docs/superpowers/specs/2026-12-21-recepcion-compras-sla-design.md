# Control de Recepción de Compras y Rendimiento SLA (Almacén ↔ Compras) — Diseño

**Fecha:** 2026-12-21
**Sesión:** 212
**Estado:** Borrador para revisión

---

## 1. Objetivo y problema de negocio

Actualmente el procedimiento real de ingreso de mercancía en ferretería sigue esta cadena:

1. **Compras** realiza el pedido al proveedor (registrable en `/pedidos`).
2. Días después, el proveedor entrega la mercancía y la **factura/nota en papel llega con el camión**.
3. **Almacén** recibe la mercancía y dispone de **72 horas** (plazo del proveedor) para revisar físicamente y certificar que todo está conforme; si hay faltante, sobrante, daño o artículo trocado, debe reportarse antes de vencer esas 72 horas.
4. Una vez certificada, Almacén sube la factura a **Compras** para que le dé ingreso al sistema (`PurchaseOrder` → `PROCESSED`), sumando stock y actualizando costos/precios.

Hoy ese traspaso no se registra en Trinity, lo que genera tres problemas:
- No existe una **cuenta regresiva auditable de las 72 horas** para evitar perder reclamos con el proveedor.
- No es posible medir de forma justa y objetiva el rendimiento de **Almacén** (certificación) ni de **Compras** (ingreso al sistema y actualización de precios).
- Cualquier demora o pérdida de documento genera fricción entre departamentos sin trazabilidad real.

### Principio de diseño: cero carga para Almacén
Almacén **registra el documento (factura/guía), NO los artículos**. El flujo normal toma menos de 30 segundos en 2 pasos (foto al llegar + 1 clic al certificar). Solo cuando hay una novedad se anota brevemente el problema y se adjunta foto de evidencia de la falla.

---

## 2. Reglas de negocio

### 2.1 Entidad y alcance
- Nueva entidad independiente **`PurchaseReception`** (correlativo `RCP-0001`), separada de `GoodsReceipt` (que responde a otra operativa ítem-por-ítem de patio en `useAlmacenOps`).
- **1 recepción = 1 factura/nota de entrega física** recibida con el camión (si un camión trae 2 facturas, se crean 2 recepciones para que cada una tenga su propio reloj y relación 1-a-1 con su `PurchaseOrder`).
- **Opt-in por empresa** en `CompanyConfig`:
  - `purchaseReceptionEnabled` (`Boolean`, default `false`): cuando está apagado, ninguna empresa existente ve cambios en menú ni flujos.
  - `warehouseCertSlaHours` (`Int`, default `72`): meta en **horas corridas** para certificación de Almacén.
  - `purchaseEntrySlaHours` (`Int`, default `24`): meta en **horas corridas** para ingreso al sistema por Compras.
- Las facturas de servicios o compras menores sin recepción previa pueden seguir creándose libremente en `/purchases/new` sin bloqueo.

### 2.2 Máquina de estados y relojes auditables (horas corridas)

Todos los timestamps de transición los sella exclusivamente el servidor (`new Date()`) y **no son editables por el usuario**:

```
Almacén registra llegada          Almacén certifica                    Compras procesa FC
          │                               │                                    │
          ▼                               ▼                                    ▼
    [ IN_REVIEW ] ──────────────▶ [ CERTIFIED_OK ] ────────────────────▶ [ ENTERED ]
          │       (si hubo falla)         │                             (stock + precios)
          │                               ▼                                    ▲
          │                      [ CERTIFIED_ISSUE ] ──────────────────────────┘
          │                        └─ Reclamo paralelo: OPEN ──▶ RESOLVED
          ▼
    [ CANCELLED ] (anulada por error de carga; excluida de KPIs)
```

1. **Reloj 1 — Almacén (`arrivedAt` → `certifiedAt`):**
   - **Arranca:** al registrar la llegada (`IN_REVIEW`, sella `arrivedAt` y `receivedById`).
   - **Se detiene:** al presionar **"Certificar conforme"** (`CERTIFIED_OK`) o **"Certificar con novedad"** (`CERTIFIED_ISSUE`), sellando `certifiedAt` y `certifiedById`.
   - **Cálculo:** `warehouseHours = (certifiedAt ?? now) - arrivedAt` en horas corridas (con 1 decimal).
   - **Cumplimiento:** `warehouseHours <= warehouseCertSlaHours` (default `72h`).

2. **Reloj 2 — Compras (`certifiedAt` → `enteredAt`):**
   - **Arranca:** en el mismo instante en que Almacén certifica (`certifiedAt`), tanto en `CERTIFIED_OK` como en `CERTIFIED_ISSUE` (la mercancía buena entra al inventario sin frenar por el reclamo).
   - **Se detiene:** automáticamente cuando la `PurchaseOrder` vinculada pasa a estado **`PROCESSED`** (`enteredAt = purchaseOrder.processedAt`, `enteredById = userId` que procesó).
   - **Importante:** crear la factura en borrador (`PENDING`) vincula la recepción (`purchaseOrderId`) para trazabilidad, **pero NO detiene el reloj de Compras** porque el stock y los precios aún no han ingresado.
   - **Cálculo:** `purchaseHours = (enteredAt ?? now) - certifiedAt` en horas corridas (con 1 decimal).
   - **Cumplimiento:** `purchaseHours <= purchaseEntrySlaHours` (default `24h`).

3. **Lead Time Total Interno (`arrivedAt` → `enteredAt`):**
   - `totalHours = enteredAt - arrivedAt` (mide cuánto demora la mercancía desde que pisa el almacén hasta estar disponible para la venta con precio actualizado).

4. **Semáforo en vivo (para recepciones abiertas `IN_REVIEW` o `CERTIFIED_*`):**
   - Dado `ratio = elapsedHours / slaHours`:
     - `OK` (verde): `ratio < 0.65` (ej. `< 46.8h` en SLA de 72h).
     - `WARNING` (ámbar): `0.65 <= ratio < 0.90` (ej. `46.8h – 64.7h`).
     - `CRITICAL` (rojo): `0.90 <= ratio <= 1.00` (ej. `64.8h – 72.0h`).
     - `OVERDUE` (rojo vencido): `ratio > 1.00` (`> 72h`).

### 2.3 Novedades y reclamo paralelo al proveedor
- Al certificar con novedad (`CERTIFIED_ISSUE`):
  - **Obligatorio:** al menos 1 tipo de novedad (`FALTANTE`, `DANADO`, `SOBRANTE`, `TROCADO`, `OTRO`) y una nota breve (`issueNotes`).
  - **Opcional:** 1 o más fotos de evidencia (tipo `ISSUE`), procesadas con `processDocumentImage` en Spaces.
  - Se activa `claimStatus = 'OPEN'` de forma paralela.
- Compras ingresa la factura por la mercancía buena (o con la nota de crédito correspondiente) y, cuando el proveedor responde (reposición, nota de crédito, cambio, etc.), Compras marca **`Reclamo resuelto`** (`claimStatus = 'RESOLVED'`, `claimResolvedAt`, `claimResolvedById`, `claimResolutionNote`).
- La resolución del reclamo es independiente del estado `ENTERED` (puede resolverse antes o después de procesar la factura).

### 2.4 Datos mínimos en llegada (Almacén)
- **Obligatorios:**
  - `supplierId` (selector buscable por nombre o RIF).
  - Al menos **1 archivo** (`INVOICE`): foto tomada con cámara o imagen/PDF de la factura/guía física.
- **Opcionales:**
  - `supplierInvoiceNumber` (N° de factura o nota de entrega).
  - `packagesCount` (cantidad de bultos, entero `>= 1`).
  - `arrivalNotes` (observación breve).
- Mientras la recepción está en `IN_REVIEW`, Almacén puede agregar fotos adicionales (ej. si faltó una página de la factura) o corregir los campos opcionales (`supplierInvoiceNumber`, `packagesCount`, `arrivalNotes`), pero **nunca** `arrivedAt`.

### 2.5 Anulación y desvinculación segura
- **Anular (`CANCELLED`):** solo permitido por **`ADMIN` o `SUPERVISOR`** (con motivo obligatorio `cancelReason`) y únicamente si la recepción **no** está en estado `ENTERED`. Esto impide que un usuario borre recepciones vencidas para alterar los KPIs.
- Si una `PurchaseOrder` en borrador (`PENDING`) vinculada a una recepción es **eliminada o anulada**, `PurchaseReception.purchaseOrderId` se limpia a `null` automáticamente dentro de la misma transacción, dejando la recepción nuevamente disponible para vincular otra factura sin perder sus marcas de tiempo originales.

### 2.6 Permisos y separación de responsabilidades
- Nuevo módulo/permiso: **`recepciones-compra`** (registrado en `VALID_MODULES`, `MODULE_GROUPS`, `ROLE_PERMISSIONS` por defecto para `ADMIN`, `SUPERVISOR`, `WAREHOUSE`, `BUYER`, `AUDITOR`, y protegido en `middleware.ts`).
- Control por acción en backend (`RolesGuard` + `ModuleGuard`):
  - **Listar / ver detalle / ver fotos:** cualquier usuario con permiso `'recepciones-compra'`.
  - **Registrar llegada / agregar fotos / editar datos opcionales / certificar (`CERTIFIED_OK` o `CERTIFIED_ISSUE`):** roles `WAREHOUSE`, `SUPERVISOR`, `ADMIN`.
  - **Vincular factura / leer foto con IA / resolver reclamo:** roles `BUYER`, `SUPERVISOR`, `ADMIN`.
  - **Anular recepción (`CANCELLED`):** solo `SUPERVISOR`, `ADMIN`.
  - **Ver Tablero de Rendimiento (KPIs) y exportar Excel/PDF:** `ADMIN`, `SUPERVISOR`, `BUYER`, `AUDITOR`.

---

## 3. Arquitectura y diseño técnico

### 3.1 Base de datos (`packages/database/prisma/schema.prisma`)

Migración idempotente (`IF NOT EXISTS`) replicada en `deploy/fix-schema.sql`:

1. **Campos en `CompanyConfig`:**
   - `purchaseReceptionEnabled Boolean @default(false)`
   - `warehouseCertSlaHours Int @default(72)`
   - `purchaseEntrySlaHours Int @default(24)`

2. **Enums nuevos:**
   - `PurchaseReceptionStatus`: `IN_REVIEW`, `CERTIFIED_OK`, `CERTIFIED_ISSUE`, `ENTERED`, `CANCELLED`
   - `PurchaseClaimStatus`: `NONE`, `OPEN`, `RESOLVED`
   - `PurchaseReceptionPhotoKind`: `INVOICE`, `ISSUE`

3. **Modelo `PurchaseReception`:**
   - `id String @id @default(cuid())`
   - `number String @unique` (`RCP-0001`, correlativo con `SELECT ... FOR UPDATE`)
   - `status PurchaseReceptionStatus @default(IN_REVIEW)`
   - `supplierId String` → `Supplier`
   - `supplierInvoiceNumber String?`
   - `packagesCount Int?`
   - `arrivalNotes String?`
   - `arrivedAt DateTime @default(now())`
   - `receivedById String` → `User` (`PurchaseReceptionReceiver`)
   - `certifiedAt DateTime?`
   - `certifiedById String?` → `User` (`PurchaseReceptionCertifier`)
   - `issueTypes String[] @default([])` (`FALTANTE | DANADO | SOBRANTE | TROCADO | OTRO`)
   - `issueNotes String?`
   - `claimStatus PurchaseClaimStatus @default(NONE)`
   - `claimResolvedAt DateTime?`
   - `claimResolvedById String?` → `User` (`PurchaseReceptionClaimResolver`)
   - `claimResolutionNote String?`
   - `purchaseOrderId String? @unique` → `PurchaseOrder` (`onDelete: SetNull`)
   - `enteredAt DateTime?`
   - `enteredById String?` → `User` (`PurchaseReceptionEnterer`)
   - `cancelledAt DateTime?`
   - `cancelledById String?` → `User` (`PurchaseReceptionCanceller`)
   - `cancelReason String?`
   - `photos PurchaseReceptionPhoto[]`
   - `createdAt DateTime @default(now())`, `updatedAt DateTime @updatedAt`
   - Índices: `[status, arrivedAt]`, `[supplierId, arrivedAt]`, `[claimStatus]`, `[certifiedAt]`, `[enteredAt]`.

4. **Modelo `PurchaseReceptionPhoto`:**
   - `id String @id @default(cuid())`
   - `receptionId String` → `PurchaseReception` (`onDelete: Cascade`)
   - `kind PurchaseReceptionPhotoKind @default(INVOICE)`
   - `thumbKey String`
   - `fullKey String`
   - `mimeType String @default("image/webp")` (`image/webp` o `application/pdf`)
   - `bytes Int @default(0)`
   - `uploadedById String` → `User` (`PurchaseReceptionPhotoUploader`)
   - `createdAt DateTime @default(now())`
   - Índice: `[receptionId, kind]`.

### 3.2 Backend (`apps/api/src/modules/purchase-receptions/`)

1. **Motor puro (`purchase-receptions.rules.ts` + `purchase-receptions.rules.check.ts`):**
   - `diffHours(from: Date, to: Date): number` (horas corridas con 1 decimal, mínimo `0`).
   - `classifySlaStatus(elapsedHours: number, slaHours: number): 'OK' | 'WARNING' | 'CRITICAL' | 'OVERDUE'`.
   - `computeReceptionMetrics(reception, slaConfig, now)` → devuelve `warehouseHours`, `warehouseSlaStatus`, `warehouseMetSla`, `purchaseHours`, `purchaseSlaStatus`, `purchaseMetSla`, `totalHours`, `remainingHours`.
   - `aggregatePerformance(receptions, supplierLeadDaysByReceptionId, slaConfig, now)` → produce:
     - `kpis`: totales y promedios de Almacén, Compras, Lead Time Total y Novedades/Reclamos (las recepciones `IN_REVIEW` ya vencidas cuentan en `warehouseOverdueCount` en tiempo real; las `CANCELLED` se excluyen).
     - `byWarehouseUser`: agrupado por `certifiedById` (recibidas/certificadas, promedio h, % a tiempo, vencidas, con novedad).
     - `byBuyerUser`: agrupado por `enteredById` (ingresadas, promedio h, % a tiempo, atrasadas).
     - `bySupplier`: recepciones, % con novedad, reclamos abiertos, tiempo promedio de entrega desde `/pedidos` (`arrivedAt - SupplierOrderItem.orderedAt` en días cuando la `PurchaseOrder` surtió pedidos).
   - Pruebas unitarias ejecutables con `node apps/api/src/modules/purchase-receptions/purchase-receptions.rules.check.ts`.

2. **Servicio (`PurchaseReceptionsService`) y Controlador (`PurchaseReceptionsController` — `/purchase-receptions`):**
   - `GET /purchase-receptions`: listado paginado con filtros (`tab`: `in_review | ready_for_entry | open_claims | entered | cancelled | all`, `supplierId`, `search`, `from`, `to` en rango Caracas con `caracasDayStart`/`caracasDayEnd`), contadores por pestaña y alertas activas (`urgentWarehouseCount`, `overdueWarehouseCount`, `overduePurchaseCount`).
   - `GET /purchase-receptions/summary-badges`: conteos ligeros para el badge del menú lateral (solo cuando `purchaseReceptionEnabled` está activo).
   - `GET /purchase-receptions/:id`: detalle completo con URLs CDN de fotos (`INVOICE` e `ISSUE`), línea de tiempo de auditoría, datos de `PurchaseOrder` vinculada y métricas calculadas.
   - `POST /purchase-receptions`: crea `RCP-XXXX` (`IN_REVIEW`), sube foto(s)/PDF a Spaces (`purchase-receptions/${id}/...`) reutilizando `processDocumentImage` y `parseDataUri` (con limpieza de huérfanos si falla la BD).
   - `PATCH /purchase-receptions/:id`: edita campos opcionales (`supplierInvoiceNumber`, `packagesCount`, `arrivalNotes`) mientras esté `IN_REVIEW`.
   - `POST /purchase-receptions/:id/photos`: agrega foto(s)/PDF (`INVOICE` en `IN_REVIEW`, o `ISSUE` si tiene novedad).
   - `POST /purchase-receptions/:id/certify`: pasa `IN_REVIEW` → `CERTIFIED_OK` o `CERTIFIED_ISSUE` (si `hasIssue = true`, exige `issueTypes.length >= 1` e `issueNotes`, sube fotos opcionales `ISSUE` y abre `claimStatus = 'OPEN'`).
   - `POST /purchase-receptions/:id/resolve-claim`: cierra `claimStatus = 'OPEN'` → `'RESOLVED'` con nota obligatoria.
   - `POST /purchase-receptions/:id/link-purchase`: vincula una `PurchaseOrder` existente del mismo proveedor (si la FC ya está `PROCESSED`, cierra automáticamente la recepción como `ENTERED` usando `purchaseOrder.processedAt` como `enteredAt`).
   - `POST /purchase-receptions/:id/photos/:photoId/extract-ai`: descarga el archivo de Spaces en backend y lo envía directo a `PurchaseAiService.extractAndMatch()` con `supplierId: reception.supplierId`, evitando problemas de CORS y doble subida.
   - `POST /purchase-receptions/:id/cancel`: anula (`CANCELLED`, solo `ADMIN`/`SUPERVISOR`, con `cancelReason` obligatorio, prohibido si ya está `ENTERED`).
   - `GET /purchase-receptions/performance`: retorna KPIs y tablas del tablero de rendimiento para el rango de fechas Caracas y proveedor seleccionado (roles `ADMIN`, `SUPERVISOR`, `BUYER`, `AUDITOR`).
   - `GET /purchase-receptions/performance/xlsx` y `GET /purchase-receptions/performance/pdf`: exportaciones gerenciales (`PurchaseReceptionsReportService`, Excel con 3 hojas `Resumen KPIs`, `Detalle Recepciones`, `Por Proveedor`; PDF ejecutivo con PDFKit).

3. **Integración en `PurchaseOrdersService` (`apps/api/src/modules/purchase-orders/`):**
   - `CreatePurchaseOrderDto`: acepta campo opcional `receptionId?: string`.
   - `create()`: si viene `receptionId`, valida que exista, esté en `CERTIFIED_OK` o `CERTIFIED_ISSUE`, no tenga otra FC vinculada y coincida con el proveedor, y enlaza `PurchaseReception.purchaseOrderId = created.id` dentro de la misma transacción.
   - `process()`: dentro de la transacción que marca `PurchaseOrder.status = 'PROCESSED'`, si existe una `PurchaseReception` vinculada (`purchaseOrderId = id`) en `CERTIFIED_OK` o `CERTIFIED_ISSUE`, la actualiza atómicamente a `status = 'ENTERED'`, `enteredAt = processedAt`, `enteredById = userId`.
   - `cancel()` y `remove()` (cuando la FC aún estaba `PENDING`): limpian `PurchaseReception.purchaseOrderId = null` para liberar la recepción.
   - `findOne()`: incluye `reception` (id, number, status, claimStatus, issueTypes, issueNotes y sus fotos `INVOICE`) para que desde el detalle de la factura de compra (`/purchases/[id]`) se vean directamente las fotos subidas por Almacén y cualquier novedad reportada.

### 3.3 Frontend (`apps/web/`)

1. **Configuración (`/config`):**
   - En sección *Compras*: interruptor **"Control de recepción de compras y SLA (Almacén ↔ Compras)"** (`purchaseReceptionEnabled`), junto con los dos campos numéricos `Meta Almacén (horas)` (default `72`) y `Meta Compras (horas)` (default `24`).

2. **Navegación y permisos:**
   - `apps/web/src/components/sidebar.tsx`: entrada **`Recepción y SLA`** → `/purchases/receptions` bajo la sección **`COMPRAS`** (visible cuando `purchaseReceptionEnabled === true` y el usuario tiene permiso `'recepciones-compra'`), y acceso espejo bajo **`INVENTARIO`** para el personal de Almacén que no tiene acceso a todo el módulo de Compras. Incluye badge numérico discreto si hay recepciones vencidas o críticas.
   - `apps/web/src/middleware.ts`: agregar `['/purchases/receptions', ['recepciones-compra']]` **antes** de `['/purchases', ['purchases']]`.
   - `apps/web/src/lib/module-groups.ts`: agregar `{ key: 'recepciones-compra', label: 'Recepción de compras y SLA (Almacén ↔ Compras)' }`.

3. **Pantalla principal (`/purchases/receptions/page.tsx`):**
   - `document.title = 'Recepción de Compras y SLA | Trinity ERP'`.
   - Botón destacado **`+ Registrar llegada`** (abre modal rápido optimizado para móvil/PC con `SupplierCombobox`, captura directa de cámara / múltiples fotos o PDF, y campos opcionales compactos).
   - Pestañas operativas con contadores:
     - **`En revisión`** (Almacén — ordenadas por más urgentes primero, con barra/pill de cuenta regresiva de 72h y botones `Certificar OK` / `Con novedad`).
     - **`Listas para ingresar`** (Compras — ordenadas por más antiguas primero, con reloj de Compras, badge de novedad si aplica y botón `Ingresar factura` o `Ver borrador FC-XXXXX`).
     - **`Reclamos abiertos`** (seguimiento de novedades con proveedor + botón `Marcar resuelto`).
     - **`Ingresadas`** (historial cerrado con columnas `T. Almacén`, `T. Compras`, `Total`, y link a `FC-XXXXX`).
     - **`Rendimiento`** (visible para `ADMIN`, `SUPERVISOR`, `BUYER`, `AUDITOR`): filtros de fecha/proveedor, 4 tarjetas KPI, tablas *Por Usuario (Almacén / Compras)* y *Por Proveedor*, y botones **Excel** / **PDF**.
   - **Modal/Drawer de detalle auditable** al hacer clic en cualquier `RCP-XXXX`: línea de tiempo completa con hora Caracas y usuarios, galería lightbox de fotos de factura y fotos de novedad, acción de vincular factura existente y (solo Admin/Supervisor) anular con motivo.

4. **Integración en `/purchases/new` (y `/purchases/[id]`):**
   - Al entrar a `/purchases/new?receptionId=...`:
     - Prellena `supplierId` y `supplierInvoiceNumber` automáticamente.
     - Muestra una franja superior colapsable **"Recepción RCP-XXXX (certificada por ...)"** con las miniaturas ampliables de la factura que tomó Almacén, aviso si hubo novedad, y botón **"Leer con IA"** sobre cada foto/PDF (usa el nuevo endpoint `extract-ai` y carga el borrador exactamente como el lector IA actual).
     - Envía `receptionId` al crear la factura.
   - En `/purchases/[id]`: muestra una tarjeta compacta con el enlace a `RCP-XXXX`, sus tiempos de Almacén/Compras, estado del reclamo (si hubo novedad) y las fotos de factura tomadas al recibir el camión.

---

## 4. Preparación para Exhibición (Fase 2 futura)

Esta primera entrega no modifica el módulo de Exhibición. Al quedar ya construida la cola `/exhibition/pendientes` (Sesión 211) que calcula tiempo desde la última compra (`PURCHASE`), en una Fase 2 solo se necesitará definir qué categorías/artículos son exhibibles para añadir la tercera etapa de medición (`enteredAt → exhibitedSince`) sobre el mismo tablero.

---

## 5. Casos borde y manejo de errores

- **Factura de varios folios:** se permiten hasta 10 fotos/PDF por recepción (`INVOICE` + `ISSUE`).
- **Mismo camión con varias facturas:** el formulario permite registrar una tras otra rápidamente; cada factura tiene su `RCP-XXXX` independiente.
- **Doble clic al certificar o procesar:** la API valida el estado actual dentro de la transacción Prisma y rechaza con `409/400` cualquier transición inválida (ej. certificar una ya certificada).
- **Recepción abierta que ya venció 72h:** se contabiliza inmediatamente como vencida tanto en los badges como en el tablero de Rendimiento (no espera a que alguien la certifique para aparecer en rojo).
- **Error al subir foto a Spaces:** si falla la escritura en BD se eliminan los objetos huérfanos en Spaces (mismo patrón de `PurchaseAttachmentsService`).
- **Proveedor sin pedidos previos en `/pedidos`:** en la tabla *Por Proveedor*, la columna *Entrega proveedor* muestra `—` sin romper el promedio de los demás proveedores.

---

## 6. Verificación prevista

1. Pruebas unitarias del motor puro: `node apps/api/src/modules/purchase-receptions/purchase-receptions.rules.check.ts` (horas corridas, semáforos, SLA cumplido/vencido, recepciones abiertas vencidas, exclusión de anuladas, agregación por usuario y proveedor).
2. Type-check y compilación: `npx tsc --noEmit` en `apps/api` y `apps/web`, más `pnpm --filter @trinity/api build`.
3. Verificación de migración idempotente (`prisma migrate` + sincronización en `deploy/fix-schema.sql`).
4. Prueba funcional completa del flujo: registrar llegada (`IN_REVIEW`) → certificar OK y con novedad (`CERTIFIED_OK`/`CERTIFIED_ISSUE`) → crear borrador en `/purchases/new?receptionId=...` (confirmando que el reloj de Compras sigue corriendo) → procesar FC (`ENTERED`, reloj detenido) → resolver reclamo → verificar KPIs, Excel y PDF.
