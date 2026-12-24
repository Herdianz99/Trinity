# Diseño: Buzón Confidencial RRHH (Línea Segura Empleado ↔ Recursos Humanos)

**Fecha:** 2026-12-24  
**Sesión:** 214  
**Módulos:** `hr-inbox` (nuevo), `me`, `database`, `web` (`/mi-perfil`, `/rrhh/buzon`, `sidebar`, `middleware`)  
**Enfoque elegido:** Enfoque A — Hilos de conversación 2 vías con categorías y estado, pestaña **`Buzón RRHH`** en `/mi-perfil` y bandeja exclusiva **`/rrhh/buzon`** bloqueada estrictamente para cualquier rol distinto de `RRHH` y `ADMIN`.

---

## 1. Objetivo y principio de confidencialidad

Crear una línea directa y confidencial dentro de Trinity para que cualquier empleado con perfil vinculado pueda enviar sugerencias, consultas o reportes directamente a **Recursos Humanos** y recibir respuesta en 2 vías **sin exponerse ante su supervisor** ni tener que acercarse físicamente.

### Regla inviolable de aislamiento (`SUPERVISOR` bloqueado)
- **Empleado (`/hr-inbox/me/*`):** Solo requiere sesión JWT válida y tener un `employeeId` vinculado (`403` si no). Todas las consultas filtran obligatoriamente por `employeeId` del token; un empleado jamás puede listar, leer ni escribir en hilos de otro empleado.
- **Recursos Humanos (`/hr-inbox/admin/*`):** Protegido estrictamente con `@UseGuards(AuthGuard('jwt'), RolesGuard)` y `@Roles(UserRole.ADMIN, UserRole.RRHH)`. Cualquier otro rol —especialmente **`SUPERVISOR`** aunque tenga acceso a Nómina o Notificaciones— recibe `403 Forbidden`.
- **Navegación y middleware (`apps/web`):**
  - `middleware.ts`: cualquier acceso a `/rrhh/buzon` de un rol distinto a `ADMIN` o `RRHH` redirige a `/403`.
  - `sidebar.tsx`: el ítem `NOMINA → Buzón RRHH` solo se renderiza si `user.role === 'ADMIN' || user.role === 'RRHH'`.
- **Identidad:** Siempre identificada (sin anonimato) para permitir seguimiento laboral directo y seguro entre el empleado y RRHH/ADMIN.

---

## 2. Base de Datos

Migración idempotente `packages/database/prisma/migrations/20261224171500_hr_confidential_inbox/migration.sql`, espejada al final de `deploy/fix-schema.sql`.

### 2.1 Enums
- `HrInboxCategory`: `SUGERENCIA`, `CONSULTA`, `REPORTE`, `OTRO`
- `HrInboxStatus`: `OPEN`, `IN_REVIEW`, `CLOSED`
- `HrInboxSenderType`: `EMPLOYEE`, `HR`

### 2.2 Modelo `HrInboxThread`
- `id String @id @default(cuid())`
- `code String @unique` — correlativo `BZN-0001` generado de forma segura dentro de transacción con lock (`SELECT ... FOR UPDATE` / advisory lock).
- `employeeId String` → FK `Employee` (`onDelete: Cascade`)
- `category HrInboxCategory @default(SUGERENCIA)`
- `subject String` (máx. 160 caracteres)
- `status HrInboxStatus @default(OPEN)`
- `lastMessageAt DateTime @default(now())`
- `employeeUnreadCount Int @default(0)` (mensajes enviados por RRHH que el empleado aún no ha leído)
- `hrUnreadCount Int @default(0)` (mensajes enviados por el empleado que RRHH aún no ha leído)
- `closedAt DateTime?`
- `closedById String?` → FK `User` (`onDelete: SetNull`)
- `createdAt DateTime @default(now())`
- `updatedAt DateTime @updatedAt`
- Relación: `messages HrInboxMessage[]`
- Índices: `@@index([employeeId, lastMessageAt])`, `@@index([status, lastMessageAt])`, `@@index([hrUnreadCount])`.

### 2.3 Modelo `HrInboxMessage`
- `id String @id @default(cuid())`
- `threadId String` → FK `HrInboxThread` (`onDelete: Cascade`)
- `senderType HrInboxSenderType` (`EMPLOYEE` | `HR`)
- `senderUserId String` → FK `User` (`onDelete: Restrict`)
- `body String` (texto limpio, 1..4000 caracteres; sin adjuntos por ahora)
- `createdAt DateTime @default(now())`
- Índice: `@@index([threadId, createdAt])`.

Relaciones inversas en `Employee` (`hrInboxThreads HrInboxThread[]`) y `User` (`hrInboxMessagesSent HrInboxMessage[]`, `hrInboxThreadsClosed HrInboxThread[]`).

---

## 3. Motor puro y API (`apps/api/src/modules/hr-inbox/`)

### 3.1 Motor puro (`hr-inbox.rules.ts` + `hr-inbox.rules.check.ts`)
- Validación de transiciones de estado (`OPEN ↔ IN_REVIEW ↔ CLOSED`), cálculo de correlativo `BZN-XXXX`, conteos de resumen (`unreadThreads`, `open`, `inReview`, `closed`, `total`) y normalización/saneamiento de `subject` y `body`.

### 3.2 Endpoints del Empleado (`/hr-inbox/me`, `@UseGuards(AuthGuard('jwt'))`)
1. `GET /hr-inbox/me/threads`: lista los hilos del empleado ordenados por `lastMessageAt DESC`, con último mensaje (preview), estado y `employeeUnreadCount`.
2. `POST /hr-inbox/me/threads`: crea un nuevo hilo (`category`, `subject`, `body`) en `$transaction` con correlativo `BZN-XXXX`, estado `OPEN`, `hrUnreadCount: 1`, `employeeUnreadCount: 0`.
3. `GET /hr-inbox/me/threads/:id`: devuelve el detalle y todos los mensajes ordenados cronológicamente (`createdAt ASC`) validando propiedad (`thread.employeeId === employeeId`) y **marca `employeeUnreadCount = 0`** automáticamente.
4. `POST /hr-inbox/me/threads/:id/messages`: envía un nuevo mensaje del empleado (`body`) en `$transaction`; si el hilo estaba `CLOSED` lo reabre automáticamente a `OPEN` (limpiando `closedAt`/`closedById`), actualiza `lastMessageAt`, incrementa `hrUnreadCount` y deja `employeeUnreadCount = 0`.

### 3.3 Endpoints de RRHH (`/hr-inbox/admin`, `@UseGuards(AuthGuard('jwt'), RolesGuard)` + `@Roles(UserRole.ADMIN, UserRole.RRHH)`)
1. `GET /hr-inbox/admin/unread-count`: devuelve `{ count }` (cantidad de hilos con `hrUnreadCount > 0`) para el badge del menú lateral.
2. `GET /hr-inbox/admin/employees`: lista empleados activos con su cargo y departamento para el modal *"Nuevo mensaje a empleado"*.
3. `GET /hr-inbox/admin/threads`: lista hilos con filtros (`status`, `category`, `departmentId`, `unreadOnly`, `search`), devolviendo además `summary` (`total`, `unreadThreads`, `open`, `inReview`, `closed`) y `departments`.
4. `POST /hr-inbox/admin/threads`: permite a RRHH/ADMIN iniciar una conversación confidencial con un empleado específico (`employeeId`, `category`, `subject`, `body`), creando el hilo con `status: 'OPEN'`, `employeeUnreadCount: 1`, `hrUnreadCount: 0`.
5. `GET /hr-inbox/admin/threads/:id`: devuelve detalle del hilo, ficha resumida del empleado (nombre, código, cargo, departamento) y mensajes ordenados cronológicamente; **marca `hrUnreadCount = 0`** automáticamente.
6. `POST /hr-inbox/admin/threads/:id/messages`: RRHH responde en el hilo (`body`) en `$transaction`; si el hilo estaba `OPEN`, opcionalmente pasa a `IN_REVIEW` (o conserva estado si ya estaba `IN_REVIEW`, y reabre a `IN_REVIEW` si estaba `CLOSED`), actualiza `lastMessageAt`, incrementa `employeeUnreadCount` y deja `hrUnreadCount = 0`.
7. `PATCH /hr-inbox/admin/threads/:id/status`: cambia estado (`OPEN` | `IN_REVIEW` | `CLOSED`); al pasar a `CLOSED` registra `closedAt = new Date()` y `closedById = userId`; al reabrir limpia ambos campos.

### 3.4 Integración con `MeService.getResumen()`
- `GET /me/resumen` agrega `buzonPendientes` (conteo de hilos del empleado con `employeeUnreadCount > 0`) para alimentar la campanita y badge de `MI PERFIL` en `sidebar.tsx` junto con `notificacionesPendientes`.

---

## 4. Interfaz Web (`apps/web`)

### 4.1 Empleado — Pestaña `Buzón RRHH` en `/mi-perfil`
- Nuevo componente modular `apps/web/src/app/(dashboard)/mi-perfil/_components/hr-inbox-tab.tsx` integrado como pestaña **`Buzón RRHH`** en `/mi-perfil/page.tsx` (con badge numérico de respuestas sin leer y actualización del contador del sidebar vía evento `window.dispatchEvent(new Event('trinity-mi-perfil-changed'))`).
- **Encabezado de confianza:** franja visual con escudo/candado indicando claramente: *"Línea confidencial con Recursos Humanos · Solo RRHH y Dirección pueden ver esta conversación (no visible para supervisores)."*
- **Botón `Nuevo mensaje a RRHH`:** modal limpio con selector de categoría (`Sugerencia`, `Consulta`, `Situación laboral / Reporte`, `Otro`), asunto y mensaje.
- **Vista de conversaciones:** tarjetas/lista de hilos con código `BZN-XXXX`, categoría, estado, preview y badge *"Nueva respuesta"* si `employeeUnreadCount > 0`; al abrir un hilo muestra el chat 2 vías (burbujas diferenciadas Empleado vs. RRHH) con caja para seguir respondiendo directamente.

### 4.2 RRHH / ADMIN — Pantalla exclusiva `/rrhh/buzon`
- `apps/web/src/app/(dashboard)/rrhh/buzon/page.tsx` (`document.title = 'Buzón RRHH | Trinity ERP'`).
- **4 KPIs clicables:** Sin leer · Abiertos · En revisión · Resueltos.
- **Botón `Nuevo mensaje a empleado`:** selector buscable de empleado activo + categoría + asunto + mensaje.
- **Layout maestro-detalle responsive** (en desktop 2 paneles lado a lado; en móvil alterna lista ↔ conversación con botón Volver):
  - **Panel izquierdo:** buscador, filtros por estado, categoría, departamento y toggle *"Solo sin leer"*; lista de hilos resaltando los no leídos con punto/badge rojo, nombre del empleado, departamento y hora del último mensaje.
  - **Panel derecho:** cabecera con ficha del empleado (nombre, código, cargo, departamento), selector rápido de estado (`Abierto` / `En revisión` / `Resuelto`), historial cronológico de burbujas (indicando qué usuario de RRHH respondió cada mensaje) y caja de respuesta rápida (`Ctrl+Enter` o botón Enviar).
- **Menú lateral (`sidebar.tsx`):**
  - Nueva entrada **`Buzón RRHH`** en `NOMINA` con marca `hrInboxOnly: true` (renderizada únicamente para `role === 'ADMIN' || role === 'RRHH'`), mostrando badge rojo con el conteo de `/api/proxy/hr-inbox/admin/unread-count` (refrescado cada 60 s, al navegar y con el evento `trinity-hr-inbox-changed`).
  - La campanita de `MI PERFIL` suma `notificacionesPendientes + buzonPendientes` y escucha `trinity-mi-perfil-changed`.

---

## 5. Estrategia de Verificación

1. **Pruebas unitarias puras:** `node apps/api/src/modules/hr-inbox/hr-inbox.rules.check.ts` (correlativo `BZN-XXXX`, validaciones, resumen de contadores, transiciones de estado).
2. **Migración y Prisma:** `npx prisma@5.22.0 generate` y validación de SQL idempotente en migración y `deploy/fix-schema.sql`.
3. **Compilación y tipos:** `tsc --noEmit` en `apps/api` y `apps/web`, más `nest build` en `apps/api` (0 errores).
4. **Checklist de seguridad:** verificar en código que `/hr-inbox/admin/*` exige `@Roles(UserRole.ADMIN, UserRole.RRHH)` sin `SUPERVISOR`, que `middleware.ts` redirige a `/403` para cualquier otro rol en `/rrhh/buzon`, que `sidebar.tsx` oculta el ítem a `SUPERVISOR`, y que `/hr-inbox/me/*` filtra estrictamente por `employeeId` del JWT.
