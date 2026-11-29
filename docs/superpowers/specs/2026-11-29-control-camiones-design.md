# Diseño: Módulo de Control de Camiones

**Fecha:** 2026-11-29  
**Sesión:** 199  
**Estado:** Aprobado en diseño — pendiente de revisión del documento antes de planificar la implementación

---

## 1. Objetivo y alcance

Crear un módulo independiente en Trinity ERP para controlar los viajes diarios de los camiones de la empresa, con maestros propios de **Choferes** y **Camiones**, flujo operativo en **2 pasos** (*En ruta* → *Completado*, con opción de registrar el viaje completo en una sola carga), control de combustible (salida y llegada), filtros y desglose por **motivo de viaje** (usado directamente para calcular la paga de los choferes) y exportación a Excel.

### Fuera de alcance en esta versión
- Catálogos editables de motivos de viaje o tipos de carga (son listas fijas de 4 opciones cada una).
- Tarifario de pago por motivo o generación automática de recibos/gastos/nómina.
- Integración con inventario, despachos de facturas, kilometraje/odómetro o gastos de mantenimiento.
- Exportación PDF (en esta versión se entrega exportación a Excel con 2 hojas).

---

## 2. Arquitectura y permisos

- **Sección en menú lateral:** `CAMIONES` con 3 páginas:
  - `/camiones` — Viajes (pantalla operativa principal)
  - `/camiones/choferes` — Maestro de choferes
  - `/camiones/camiones` — Maestro de camiones
- **Permiso de módulo:** `camiones`
  - Agregado a `VALID_MODULES` en `apps/api/src/modules/role-permissions/role-permissions.service.ts`.
  - Agregado a `MODULE_GROUPS` en `apps/web/src/lib/module-groups.ts` con etiqueta `"Control de camiones (viajes, choferes y camiones)"`.
  - Agregado a `ROUTE_PERMISSION_MAP` en `apps/web/src/middleware.ts` (`['/camiones', ['camiones']]`).
  - `ADMIN` tiene acceso automático (`*`); cualquier otro rol o usuario puede recibirlo desde *Permisos por rol* o *Módulos extra*.
- **Módulo NestJS autocontenido:** `apps/api/src/modules/fleet/` importado en `AppModule`, con todos sus endpoints protegidos por `@UseGuards(AuthGuard('jwt'), ModuleGuard)` y `@RequireModule('camiones')`.

---

## 3. Modelo de datos (Prisma + PostgreSQL)

Migración idempotente `packages/database/prisma/migrations/<timestamp>_fleet_truck_control/migration.sql` usando `CREATE TYPE ...` con bloque `DO $$ ... EXCEPTION WHEN duplicate_object THEN NULL; END $$;`, `CREATE TABLE IF NOT EXISTS` y `CREATE INDEX IF NOT EXISTS`. Todos los cambios se espejan además en `deploy/fix-schema.sql`.

### Enums

```prisma
enum TruckTripReason {
  VENTA_MAYOR          // Venta del mayor
  BUSQUEDA_MATERIALES  // Búsqueda materiales
  CASA_JALIL           // Casa Jalil
  DESPACHO_SAN_RAFAEL  // Despacho a San Rafael
}

enum TruckCargoType {
  ESCOMBROS // Escombros
  CEMENTO   // Cemento
  OTROS     // Otros
  VACIO     // Vacío
}

enum TruckTripStatus {
  IN_ROUTE   // En ruta
  COMPLETED  // Completado
  CANCELLED  // Anulado
}

enum TruckFuelType {
  GASOLINA
  GASOIL
}
```

### Modelos

```prisma
model Driver {
  id        String      @id @default(cuid())
  name      String
  document  String?     // Cédula (opcional)
  phone     String?
  notes     String?     // Licencia u observaciones
  isActive  Boolean     @default(true)
  trips     TruckTrip[]
  createdAt DateTime    @default(now())
  updatedAt DateTime    @updatedAt

  @@index([isActive, name])
}

model Truck {
  id        String         @id @default(cuid())
  plate     String         @unique // Normalizada en MAYÚSCULAS sin espacios sobrantes
  name      String         // Descripción o alias (ej. "NPR Blanco")
  brand     String?
  model     String?
  fuelType  TruckFuelType?
  notes     String?
  isActive  Boolean        @default(true)
  trips     TruckTrip[]
  createdAt DateTime       @default(now())
  updatedAt DateTime       @updatedAt

  @@index([isActive, plate])
}

model TruckTrip {
  id                  String          @id @default(cuid())
  number              String          @unique // Correlativo VJE-0001
  reportDate          DateTime        // Fecha del reporte (date-only a medianoche UTC: YYYY-MM-DDT00:00:00.000Z)
  driverId            String
  driver              Driver          @relation(fields: [driverId], references: [id])
  truckId             String
  truck               Truck           @relation(fields: [truckId], references: [id])
  destination         String
  reason              TruckTripReason
  cargoType           TruckCargoType
  description         String?         // Descripción y observaciones iniciales
  fueledAtDeparture   Boolean         @default(false)
  departureFuelLiters Float?
  departureAt         DateTime        // Timestamp real de salida
  arrivalAt           DateTime?       // Timestamp real de llegada (null mientras está IN_ROUTE)
  fueledAtArrival     Boolean         @default(false)
  arrivalFuelLiters   Float?
  arrivalNotes        String?         // Observaciones adicionales / de llegada
  status              TruckTripStatus @default(IN_ROUTE)
  createdById         String?
  createdBy           User?           @relation("TruckTripCreatedBy", fields: [createdById], references: [id])
  closedById          String?
  closedBy            User?           @relation("TruckTripClosedBy", fields: [closedById], references: [id])
  createdAt           DateTime        @default(now())
  updatedAt           DateTime        @updatedAt

  @@index([reportDate])
  @@index([driverId, reportDate])
  @@index([truckId, reportDate])
  @@index([reason, reportDate])
  @@index([status])
}
```

### Reglas de fechas y timezone (Caracas vs UTC)
- **`reportDate`** es un campo **date-only** elegido por el usuario (igual que `reportDate`/`voucherDate` en el resto de Trinity): se guarda a medianoche UTC (`YYYY-MM-DDT00:00:00.000Z`).
  - Por defecto en backend usa `caracasDateKey()` y en frontend la fecha local del navegador (`getFullYear()/getMonth()/getDate()`, nunca `toISOString()`).
  - Los filtros `dateFrom` y `dateTo` comparan contra `YYYY-MM-DDT00:00:00.000Z` y `YYYY-MM-DDT23:59:59.999Z` (timezone-independiente sobre `reportDate`).
- **`departureAt` y `arrivalAt`** son **timestamps reales**: el frontend envía fecha/hora local del navegador convertida explícitamente a ISO con offset o UTC real (`new Date(localInput).toISOString()`), y se muestran en la hora local del usuario (`America/Caracas`).

---

## 4. Reglas de negocio y validaciones

Encapsuladas en un helper puro `apps/api/src/modules/fleet/fleet.rules.ts` (testeable sin base de datos):

1. **Placa de camión:** `normalizePlate(raw)` limpia espacios extremos, colapsa espacios internos y convierte a mayúsculas. Si ya existe otro camión con la misma placa, el API responde `409 Conflict` con mensaje claro.
2. **Maestros activos al crear:** Al crear un viaje (`POST /fleet/trips`), tanto `driver` como `truck` deben existir y tener `isActive = true`. Al editar (`PATCH /fleet/trips/:id`), se permite conservar el chofer o camión ya asignado aunque luego se haya desactivado; si se cambia por otro, el nuevo sí debe estar activo.
3. **Combustible:**
   - Si `fueledAtDeparture === true`: `departureFuelLiters` es obligatorio y debe ser `> 0`. Si es `false`, se guarda `null` automáticamente.
   - Si `fueledAtArrival === true`: `arrivalFuelLiters` es obligatorio y debe ser `> 0`. Si es `false`, se guarda `null` automáticamente.
   - Si el viaje aún no tiene `arrivalAt` (está `IN_ROUTE`), `fueledAtArrival` se fuerza a `false` y `arrivalFuelLiters` a `null`.
4. **Coherencia salida/llegada y estado:**
   - Si `arrivalAt` viene presente, debe cumplirse `arrivalAt >= departureAt` (si no, `400 Bad Request`).
   - En creación: con `arrivalAt` → `status = COMPLETED` (y `closedById = currentUser.id`); sin `arrivalAt` → `status = IN_ROUTE` (`closedById = null`).
   - En `PATCH /fleet/trips/:id/arrive`: solo válido para viajes en estado `IN_ROUTE` (si está `CANCELLED` o ya `COMPLETED`, responde `400 Bad Request`). Pasa a `COMPLETED` y registra `closedById`.
   - En edición (`PATCH /fleet/trips/:id`): no se permite editar un viaje `CANCELLED`. Si a un viaje `IN_ROUTE` se le agrega `arrivalAt`, pasa a `COMPLETED` y guarda `closedById`; si a un `COMPLETED` se le quita `arrivalAt`, vuelve a `IN_ROUTE` y limpia `closedById`, `fueledAtArrival` y `arrivalFuelLiters`.
   - En anulación (`PATCH /fleet/trips/:id/cancel`): pasa el viaje a `CANCELLED`. Es irreversible desde la UI para mantener trazabilidad.
5. **Correlativo atómico:** `VJE-0001`, `VJE-0002`, etc., generado dentro de una transacción Prisma con `pg_advisory_xact_lock` sobre una constante propia del módulo de flota para evitar duplicados bajo concurrencia.
6. **Agregaciones y resumen para paga:**
   - Los viajes `CANCELLED` **nunca** suman en litros, total de viajes ni conteo por motivo.
   - `GET /fleet/trips` devuelve un objeto `summary` calculado sobre **todos** los registros que cumplen los filtros activos (no solo la página actual):
     - `inRouteNow`: total global de viajes actualmente en estado `IN_ROUTE` (sin filtro de fecha, para que nunca pase desapercibido un camión que salió el día anterior y no ha regresado)
     - `inRouteCount`: viajes `IN_ROUTE` dentro de los filtros activos
     - `completedCount`: viajes `COMPLETED` dentro de los filtros activos
     - `totalTrips`: viajes válidos (`IN_ROUTE` + `COMPLETED`) dentro de los filtros activos
     - `departureFuelLiters`, `arrivalFuelLiters`, `totalFuelLiters` (redondeados a 2 decimales)
     - `byReason`: `{ VENTA_MAYOR, BUSQUEDA_MATERIALES, CASA_JALIL, DESPACHO_SAN_RAFAEL }` (conteo de viajes válidos por cada motivo bajo los filtros activos)
   - Para la exportación Excel, el frontend solicita `GET /fleet/trips?all=1` con los filtros activos y arma en cliente las dos hojas (`Viajes` y `Resumen por chofer`) con `xlsx`.

---

## 5. Endpoints API (`/fleet`)

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/fleet/drivers` | Lista choferes (`?activeOnly=true`, `?search=`) con conteo de viajes (`_count.trips`) |
| `POST` | `/fleet/drivers` | Crea chofer (`name`, `document?`, `phone?`, `notes?`) |
| `PATCH` | `/fleet/drivers/:id` | Actualiza chofer o cambia `isActive` |
| `GET` | `/fleet/trucks` | Lista camiones (`?activeOnly=true`, `?search=`) con conteo de viajes (`_count.trips`) |
| `POST` | `/fleet/trucks` | Crea camión (`plate`, `name`, `brand?`, `model?`, `fuelType?`, `notes?`) |
| `PATCH` | `/fleet/trucks/:id` | Actualiza camión o cambia `isActive` |
| `GET` | `/fleet/trips` | Listado paginado (`page`, `limit`, máx 200; o `all=1` hasta 5000 para Excel) + objeto `summary` con KPIs y `byReason`. Filtros: `dateFrom`, `dateTo`, `driverId`, `truckId`, `reason`, `cargoType`, `status`, `search` |
| `GET` | `/fleet/trips/:id` | Detalle completo de un viaje (incluye `driver`, `truck`, `createdBy.name`, `closedBy.name`) |
| `POST` | `/fleet/trips` | Registra salida o viaje completo |
| `PATCH` | `/fleet/trips/:id` | Edita un viaje existente (no anulado) |
| `PATCH` | `/fleet/trips/:id/arrive` | Registra llegada rápida de un viaje `IN_ROUTE` |
| `PATCH` | `/fleet/trips/:id/cancel` | Anula un viaje (`status = CANCELLED`) |

---

## 6. Diseño de Interfaz (Frontend Web)

### Títulos de pestaña (`useEffect` con `[]`)
- `/camiones` → `'Control de camiones | Trinity ERP'`
- `/camiones/choferes` → `'Choferes | Trinity ERP'`
- `/camiones/camiones` → `'Camiones | Trinity ERP'`

### Estructura de componentes (`apps/web/src/app/(dashboard)/camiones/`)
- `fleet-constants.ts` — Etiquetas, colores de badges y utilidades puras (formato de fecha/hora local, cálculo de duración `Xh Ym`, construcción del libro Excel con `xlsx`).
- `page.tsx` — Pantalla principal **Control de viajes**:
  - Encabezado con título, subtítulo breve y botones **`Excel`** y **`+ Nuevo viaje`**.
  - **Fila de KPIs (3 tarjetas + barra de motivos):**
    - *En ruta ahora* (muestra `summary.inRouteNow` global; clic filtra `status=IN_ROUTE` limpiando rango de fechas para ver todos los camiones abiertos)
    - *Viajes del período* (total válidos + completados / en ruta)
    - *Combustible total* (`X,XX L` con desglose `Salida · Llegada`)
  - **Barra de conteo por motivo de viaje (paga):** 4 tarjetas/pills interactivas (`Venta del mayor`, `Búsqueda materiales`, `Casa Jalil`, `Despacho a San Rafael`) mostrando el conteo filtrado en vivo. Clic en una filtra por ese motivo; clic de nuevo limpia el filtro.
  - **Barra de filtros:** Fecha reporte Desde / Hasta + botones rápidos (`Hoy`, `Semana`, `Mes`), Chofer, Camión, Motivo de viaje, Tipo de carga, Estado, y buscador de texto (destino / N° / descripción).
  - **Tabla responsiva:** columnas `N° / Fecha`, `Estado`, `Chofer / Camión`, `Destino / Motivo`, `Carga`, `Salida → Llegada (Duración)`, `Combustible`, `Acciones` (`Registrar llegada` destacado en viajes `IN_ROUTE`, `Ver`, `Editar`, `Anular`).
- `trip-form-modal.tsx` — Modal reutilizable para crear y editar viajes:
  - Sección **Viaje**: Fecha del reporte, Chofer, Camión, Destino, Motivo de viaje, Tipo de carga, Descripción y observaciones.
  - Sección **Salida**: Fecha/hora de salida (`datetime-local`), toggle *"¿Surtió combustible?"* + `Litros de salida`.
  - Sección **Llegada**: toggle *"¿El viaje ya llegó?"* (desactivado por defecto al crear; activado automáticamente si se edita un viaje `COMPLETED`). Muestra Fecha/hora de llegada, toggle *"¿Surtió combustible al llegar?"* + `Litros de llegada`, Observaciones adicionales.
- `trip-arrival-modal.tsx` — Modal rápido para cerrar llegada desde el botón **`Registrar llegada`** en la tabla: resumen del viaje + Fecha/hora de llegada (default ahora), combustible al llegar + litros, observaciones adicionales.
- `trip-detail-modal.tsx` — Vista de solo lectura con todos los campos del viaje, duración, litros totales y auditoría (quién registró salida y quién registró llegada).
- `choferes/page.tsx` — Maestro de Choferes (buscador, filtro Activos/Todos, tabla con N° de viajes, modal Crear/Editar, activar/desactivar).
- `camiones/page.tsx` — Maestro de Camiones (buscador, filtro Activos/Todos, tabla con placa/alias/marca-modelo/combustible/N° viajes, modal Crear/Editar, activar/desactivar).

### Exportación a Excel (`exportTripsExcel`)
Consulta `/fleet/trips?all=1&...filtrosActuales` y genera `control-camiones-YYYY-MM-DD.xlsx` con 2 hojas:
1. **`Viajes`** (con autofiltro): N°, Fecha reporte, Estado, Chofer, Cédula, Placa, Camión, Destino, Motivo de viaje, Tipo de carga, Descripción y observaciones, Salida, Surtió salida (Sí/No), Litros salida, Llegada, Duración, Surtió llegada (Sí/No), Litros llegada, Litros totales, Observaciones adicionales, Registrado por, Cerrado por.
2. **`Resumen por chofer`** (excluye anulados, ordenado por chofer, con fila de totales al final): Chofer, Cédula, Venta del mayor, Búsqueda materiales, Casa Jalil, Despacho a San Rafael, Total viajes, Litros salida, Litros llegada, Litros totales.

---

## 7. Verificación y pruebas

1. **Pruebas unitarias (`apps/api/src/modules/fleet/fleet.rules.check.ts`):**
   - Normalización de placa (`" ab 123 cd "` → `"AB 123 CD"`).
   - Validación de combustible salida/llegada (Sí sin litros → error; Sí con 0 o negativo → error; No con litros → limpia a `null`).
   - Validación de fechas (`arrivalAt < departureAt` → error) y derivación de estado (`IN_ROUTE` ↔ `COMPLETED`).
   - Cálculo de resumen (`byReason`, litros totales y exclusión de viajes `CANCELLED`) y agrupación por chofer para la paga.
2. **Validación de migración SQL:** comprobar que es idempotente (ejecutable dos veces sin error) y consistente con `schema.prisma` y `deploy/fix-schema.sql`.
3. **Verificación de compilación:**
   - `npx prisma generate`
   - `tsc --noEmit` en `apps/api` y `apps/web`
   - `nest build` (API) y `next build` (Web) sin errores.
