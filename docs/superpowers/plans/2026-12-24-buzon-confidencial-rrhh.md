# Buzón Confidencial RRHH — Plan de Implementación

> **For agentic workers:** Ejecutar tarea por tarea verificando migración Prisma idempotente, pruebas unitarias puras (`hr-inbox.rules.check.ts`), `tsc --noEmit` en API y Web, `nest build` y aislamiento estricto contra `SUPERVISOR`.

**Goal:** Habilitar una línea segura de comunicación 2 vías entre empleados (`/mi-perfil` → pestaña `Buzón RRHH`) y Recursos Humanos (`/rrhh/buzon`) completamente invisible para supervisores.

**Architecture:** Modelos `HrInboxThread` (`BZN-0001`) y `HrInboxMessage` con contadores independientes `employeeUnreadCount` y `hrUnreadCount`; módulo NestJS `hr-inbox` con rutas `/hr-inbox/me/*` (scoped por JWT `employeeId`) y `/hr-inbox/admin/*` (`@Roles(ADMIN, RRHH)`); guards de rol en `middleware.ts` y `sidebar.tsx`; integración con `GET /me/resumen` y badges de no leídos.

**Tech Stack:** Prisma 5.22 + PostgreSQL, NestJS, Next.js 14 App Router + Tailwind + Lucide.

---

### Task 1: Schema Prisma, migración idempotente y espejo `deploy/fix-schema.sql`
- [ ] Agregar enums `HrInboxCategory`, `HrInboxStatus`, `HrInboxSenderType` y modelos `HrInboxThread` y `HrInboxMessage` en `packages/database/prisma/schema.prisma`, con relaciones inversas en `Employee` y `User`.
- [ ] Crear migración idempotente `packages/database/prisma/migrations/20261224171500_hr_confidential_inbox/migration.sql` y espejar al final de `deploy/fix-schema.sql`.
- [ ] Ejecutar `prisma generate` (v5.22.0).

### Task 2: Motor puro `hr-inbox.rules.ts` + pruebas unitarias
- [ ] Crear `apps/api/src/modules/hr-inbox/hr-inbox.rules.ts` y `apps/api/src/modules/hr-inbox/hr-inbox.rules.check.ts`.
- [ ] Correr `node apps/api/src/modules/hr-inbox/hr-inbox.rules.check.ts` y confirmar todos los grupos OK.

### Task 3: Módulo API `hr-inbox` + `AppModule` + `MeService`
- [ ] Crear DTOs (`create-employee-thread.dto.ts`, `create-hr-thread.dto.ts`, `create-message.dto.ts`, `update-status.dto.ts`, `query-threads.dto.ts`), `hr-inbox.service.ts`, `hr-inbox.controller.ts` y `hr-inbox.module.ts`.
- [ ] Registrar `HrInboxModule` en `apps/api/src/app.module.ts`.
- [ ] Extender `MeService.getResumen()` con `buzonPendientes`.

### Task 4: Middleware y Sidebar
- [ ] Bloquear `/rrhh/buzon` en `apps/web/src/middleware.ts` para cualquier rol distinto de `ADMIN` y `RRHH`.
- [ ] Agregar ítem `Buzón RRHH` en `NOMINA` dentro de `apps/web/src/components/sidebar.tsx` visible solo para `ADMIN`/`RRHH` con badge rojo de `/api/proxy/hr-inbox/admin/unread-count`, y sumar `buzonPendientes` en la campanita de `MI PERFIL`.

### Task 5: Pestaña `Buzón RRHH` en `/mi-perfil`
- [ ] Crear `apps/web/src/app/(dashboard)/mi-perfil/_components/hr-inbox-tab.tsx` (banner de confidencialidad, modal `Nuevo mensaje a RRHH`, lista de hilos y chat 2 vías).
- [ ] Integrar la pestaña `Buzón RRHH` en `apps/web/src/app/(dashboard)/mi-perfil/page.tsx` con badge de respuestas sin leer y sincronización con la campanita del sidebar.

### Task 6: Bandeja exclusiva `/rrhh/buzon`
- [ ] Crear `apps/web/src/app/(dashboard)/rrhh/buzon/page.tsx` con KPIs clicables, filtros (estado, categoría, departamento, sin leer, búsqueda), vista maestro-detalle 2 vías, cambio de estado, ficha del empleado y modal `Nuevo mensaje a empleado`.

### Task 7: Verificación, docs y push
- [ ] Correr `hr-inbox.rules.check.ts`, `tsc --noEmit` en `apps/api` y `apps/web`, y `nest build`.
- [ ] Actualizar `PROGRESS.md` y `PROJECT.md`, hacer commit (`Session 214`) y `git push origin main`.
