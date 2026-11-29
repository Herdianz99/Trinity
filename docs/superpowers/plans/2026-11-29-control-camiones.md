# Plan de Implementación: Módulo de Control de Camiones

> **Referencia de diseño:** `docs/superpowers/specs/2026-11-29-control-camiones-design.md`

**Objetivo:** Implementar el módulo completo de Control de Camiones (maestros de Choferes y Camiones, registro de viajes en 2 pasos *En ruta → Completado*, control de combustible salida/llegada, resumen y filtro por motivo de viaje para cálculo de paga, y exportación a Excel con 2 hojas).

**Arquitectura:** Módulo NestJS autocontenido `apps/api/src/modules/fleet/` con helper puro `fleet.rules.ts` + pruebas unitarias en `fleet.rules.check.ts`, 3 modelos Prisma (`Driver`, `Truck`, `TruckTrip`) con migración idempotente + espejo en `deploy/fix-schema.sql`, permiso `'camiones'` en `VALID_MODULES` / `module-groups.ts` / `middleware.ts`, y sección `CAMIONES` en el sidebar con 3 rutas (`/camiones`, `/camiones/choferes`, `/camiones/camiones`).

**Stack:** NestJS, Prisma 5 (PostgreSQL), Next.js 14 App Router, Tailwind CSS, Lucide icons, SheetJS (`xlsx`).

---

## Mapa de archivos

### Base de datos
- Modificar: `packages/database/prisma/schema.prisma` (enums `TruckTripReason`, `TruckCargoType`, `TruckTripStatus`, `TruckFuelType`; modelos `Driver`, `Truck`, `TruckTrip`; relaciones en `User`)
- Crear: `packages/database/prisma/migrations/20261129140000_fleet_truck_control/migration.sql` (idempotente con `IF NOT EXISTS`)
- Modificar: `deploy/fix-schema.sql` (espejo idempotente)

### Backend (`apps/api`)
- Crear: `apps/api/src/modules/fleet/fleet.rules.ts` (lógica pura: normalización de placa, validación combustible/fechas, derivación de estado, cálculo de resumen y `byReason`)
- Crear: `apps/api/src/modules/fleet/fleet.rules.check.ts` (pruebas unitarias con `node:assert/strict`)
- Crear: `apps/api/src/modules/fleet/dto/fleet.dto.ts` (DTOs con `class-validator`: `CreateDriverDto`, `UpdateDriverDto`, `CreateTruckDto`, `UpdateTruckDto`, `CreateTripDto`, `UpdateTripDto`, `ArriveTripDto`, `QueryTripsDto`)
- Crear: `apps/api/src/modules/fleet/fleet.service.ts` (CRUD drivers/trucks, correlativo atómico `VJE-0001` con `pg_advisory_xact_lock`, listado paginado + `all=1` + `summary`, crear/editar/llegar/anular)
- Crear: `apps/api/src/modules/fleet/fleet.controller.ts` (`@RequireModule('camiones')`, endpoints `/fleet/*`)
- Crear: `apps/api/src/modules/fleet/fleet.module.ts`
- Modificar: `apps/api/src/app.module.ts` (importar `FleetModule`)
- Modificar: `apps/api/src/modules/role-permissions/role-permissions.service.ts` (agregar `'camiones'` a `VALID_MODULES`)

### Frontend (`apps/web`)
- Modificar: `apps/web/src/lib/module-groups.ts` (agregar `{ key: 'camiones', label: 'Control de camiones (viajes, choferes y camiones)' }`)
- Modificar: `apps/web/src/middleware.ts` (agregar `['/camiones', ['camiones']]` a `ROUTE_PERMISSION_MAP`)
- Modificar: `apps/web/src/components/sidebar.tsx` (agregar sección `CAMIONES` con Viajes, Choferes y Camiones)
- Crear: `apps/web/src/app/(dashboard)/camiones/fleet-constants.ts` (tipos TS, etiquetas, colores, formato fecha/hora local, cálculo duración, exportador Excel de 2 hojas `Viajes` + `Resumen por chofer`)
- Crear: `apps/web/src/app/(dashboard)/camiones/trip-form-modal.tsx` (modal crear/editar viaje con bloque Salida + bloque Llegada opcional)
- Crear: `apps/web/src/app/(dashboard)/camiones/trip-arrival-modal.tsx` (modal rápido Registrar llegada)
- Crear: `apps/web/src/app/(dashboard)/camiones/trip-detail-modal.tsx` (modal vista detalle)
- Crear: `apps/web/src/app/(dashboard)/camiones/page.tsx` (Control de viajes: KPIs + barra interactiva de motivos para paga + filtros + tabla + acciones + Excel)
- Crear: `apps/web/src/app/(dashboard)/camiones/choferes/page.tsx` (Maestro CRUD Choferes)
- Crear: `apps/web/src/app/(dashboard)/camiones/camiones/page.tsx` (Maestro CRUD Camiones)

---

## Tareas paso a paso

- [ ] **Tarea 1: Schema Prisma, migración SQL idempotente y espejo en `fix-schema.sql`**
  - Agregar enums y modelos a `schema.prisma` + relaciones `truckTripsCreated` / `truckTripsClosed` en `User`.
  - Escribir migración idempotente `20261129140000_fleet_truck_control/migration.sql` y espejarla al final de `deploy/fix-schema.sql`.
  - Ejecutar `npx prisma generate` (y validar schema con `npx prisma validate`).

- [ ] **Tarea 2: Reglas puras `fleet.rules.ts` + pruebas TDD (`fleet.rules.check.ts`)**
  - Escribir `fleet.rules.check.ts` cubriendo normalización de placa, reglas de combustible salida/llegada, validación de `arrivalAt >= departureAt`, derivación de estado y agregación `summarizeTrips` (`inRouteNow`, `byReason`, litros totales, exclusión de anulados).
  - Implementar `fleet.rules.ts` y correr `node apps/api/src/modules/fleet/fleet.rules.check.ts` hasta pasar al 100%.

- [ ] **Tarea 3: DTOs, `FleetService`, `FleetController`, `FleetModule` y registro en `AppModule` + `VALID_MODULES`**
  - Implementar CRUD choferes/camiones con manejo de placa duplicada (`409`) y desactivación segura.
  - Implementar viajes con correlativo `VJE-0001` atómico (`pg_advisory_xact_lock`), validaciones de negocio, `reportDate` date-only con `caracasDateKey()`, listado paginado/`all=1`, `summary` completo, `arrive` y `cancel`.
  - Registrar `FleetModule` en `AppModule` y `'camiones'` en `VALID_MODULES`.

- [ ] **Tarea 4: Permisos, middleware y sección `CAMIONES` en sidebar**
  - Actualizar `module-groups.ts`, `middleware.ts` y `sidebar.tsx`.

- [ ] **Tarea 5: Frontend de Control de Camiones (Viajes + Modales + Excel + Maestros Choferes y Camiones)**
  - Crear `fleet-constants.ts` (incluyendo `exportTripsExcel` con 2 hojas: `Viajes` y `Resumen por chofer`).
  - Crear `trip-form-modal.tsx`, `trip-arrival-modal.tsx`, `trip-detail-modal.tsx` y `page.tsx` con `document.title = 'Control de camiones | Trinity ERP'`, KPIs, chips interactivos de conteo por motivo para paga, filtros rápidos de fecha (Hoy / Semana / Mes) y tabla responsiva.
  - Crear `choferes/page.tsx` (`'Choferes | Trinity ERP'`) y `camiones/page.tsx` (`'Camiones | Trinity ERP'`).

- [ ] **Tarea 6: Verificación integral**
  - Ejecutar `node apps/api/src/modules/fleet/fleet.rules.check.ts`
  - Ejecutar `tsc --noEmit` en `apps/api` y `apps/web`
  - Ejecutar `nest build` (API) y `next build` (Web)
  - Revisar `git status` (pre-deploy checklist de `CLAUDE.md`)

- [ ] **Tarea 7: Documentación y Git**
  - Actualizar `PROGRESS.md` y `PROJECT.md` con Sesión 199.
  - Commitear con formato `feat: Session 199 - ...` y hacer `git push origin main`.
