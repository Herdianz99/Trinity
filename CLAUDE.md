# Instrucciones del proyecto

## Skills disponibles

Antes de programar, consulta las skills disponibles en `.agents/skills/` y aplícalas
proactivamente según el contexto:

- **frontend-design** (.agents/skills/frontend-design/SKILL.md) - Usar al crear o modificar UI/componentes
- **vercel-react-best-practices** (.agents/skills/vercel-react-best-practices/SKILL.md) - Usar siempre al escribir código React/Next.js
- **systematic-debugging** (.agents/skills/systematic-debugging/SKILL.md) - Usar al investigar y resolver bugs
- **brainstorming** (.agents/skills/brainstorming/SKILL.md) - Usar al planificar features o arquitectura
- **writing-plans** (.agents/skills/writing-plans/SKILL.md) - Usar al diseñar planes de implementación
- **executing-plans** (.agents/skills/executing-plans/SKILL.md) - Usar al ejecutar planes existentes

Lee el SKILL.md correspondiente antes de aplicar cada skill. No esperes a que te lo pida,
úsalas por iniciativa propia cuando el contexto lo requiera.

## Gestión de procesos — IMPORTANTE
- NUNCA usar `taskkill //F //IM node.exe` — mata el propio proceso de Claude Code
- Para liberar puertos usar: `npx kill-port 4000 3000`
- Para detener un proceso específico usar: `npx kill-port {puerto}`

## Antes de cada sesión
- **PRIMERO sincronizar con GitHub**: el usuario trabaja desde DOS PCs distintas, así que esta copia puede estar desactualizada.
  Antes de leer o tocar cualquier código ejecutar `git fetch origin` y `git status`; si hay commits nuevos en `origin/main`,
  hacer `git pull origin main` (si hay cambios locales sin commitear, avisar al usuario antes de hacer pull).
  Hacerlo aunque el usuario no lo pida.
- Leer PROJECT.md y PROGRESS.md antes de escribir cualquier código
- Consultar skills en /mnt/skills/public/ especialmente frontend-design

## Commits
- Formato: `tipo: Session X - descripción`
- Siempre hacer push a GitHub después del commit
- Siempre actualizar PROGRESS.md y PROJECT.md al terminar

## Titulos de pestaña del navegador
- Toda página nueva debe tener `document.title` con el patrón `'Título | Trinity ERP'`
- Páginas de listado/formulario: título estático (ej: `document.title = 'Clientes | Trinity ERP'`)
- Páginas de detalle con datos dinámicos: título con datos del registro (ej: `document.title = \`${product.code} - ${product.name} | Trinity ERP\``)
- Usar un `useEffect` para setear el título: estático con `[]`, dinámico con `[entity]`

## Fechas y timezone — REGLA CRITICA (UTC vs Caracas)
El servidor corre en **UTC** pero el negocio opera en **Caracas (America/Caracas, UTC-4, sin horario de verano)**.
NUNCA calcular "hoy" ni rangos de fecha con `new Date()` + `setUTCHours(0/23)`: a las 8 PM de Caracas
ya es medianoche UTC, asi que todo lo de la noche cae en el dia siguiente (ventas mezcladas,
"tasa de hoy" que falla de noche). Este bug se arreglo en toda la API en la Sesion 65.

- **PROHIBIDO** `const d = new Date(); d.setUTCHours(0,0,0,0)` para fechas de negocio. Si ves este patron, es un bug.
- **Usar SIEMPRE el helper** `apps/api/src/common/timezone.ts`:
  - `caracasToday()` → 'YYYY-MM-DD' de hoy en Caracas
  - `caracasDayStart(input?)` / `caracasDayEnd(input?)` → limites UTC de un dia-calendario Caracas, para rangos
    sobre campos **TIMESTAMP** (`createdAt`, `paidAt`, `openedAt`, `postedAt`, `documentDate`)
  - `caracasDateKey(input?)` → medianoche UTC de la fecha-Caracas, para lookups de **`ExchangeRate.date`**
    y comparaciones "hoy" contra campos date-only (`dueDate` en vencidos, etc.)
  - `caracasParts(date)` → `{ymd, hour}` en Caracas, para agrupar timelines por hora/dia
- **EXCEPCION — NO tocar** rangos sobre campos **date-only** guardados a medianoche UTC: libros fiscales (`date`
  en sales-book/purchase-book/fiscal), `invoiceDate`, `dueDate` (en rangos), `reportDate`, `voucherDate`.
  Son timezone-independientes (fecha elegida por el usuario) y anclarlos a Caracas ROMPE los reportes contables.
  El unico campo `@db.Date` real del schema es `ExchangeRate.date`.
- Para fechas locales en **frontend** usar getFullYear()/getMonth()/getDate() (que es la hora local del navegador
  = Caracas para el usuario), nunca toISOString().

## Deploy al servidor (empresa grande / inversiones)
- Servidor: `134.209.164.59` (root)
- Ruta del proyecto: `/opt/Trinity`
- SIEMPRE usar este comando para hacer deploy:
  `ssh root@134.209.164.59 "cd /opt/Trinity && git pull origin main && bash deploy.sh"`
- NUNCA usar solo `bash deploy.sh` sin hacer `git pull` primero — el script se actualiza a sí mismo y la versión vieja en memoria no refleja los cambios
- El script `deploy.sh` ejecuta: pnpm install, prisma migrate, prisma generate, build API + Web, restart PM2, health check
- PM2 procesos: `trinity-api` (puerto 4000), `trinity-web` (puerto 3000)
- Prisma en servidor usa v5: `npx prisma@5.22.0`

### Empresa MAYORISTA (trebolmayor) — co-locada en el MISMO servidor, aislada
- Mismo droplet `134.209.164.59`, pero instancia separada — NO tocar con el deploy de arriba
- Web `https://mayor.eltrebol.app` (:3001) · API `https://api.mayor.eltrebol.app` (:4001)
- DB `trebolmayor_db`, clon `/opt/Trinity-mayor`, PM2 `trinity-api-mayor` / `trinity-web-mayor`
- Deploy propio (NO el deploy.sh del repo, ese reinicia la grande):
  `ssh root@134.209.164.59 "bash /opt/deploy-trinity-mayor.sh"`

### Empresa AGROTRAC (`agrotrac`) — servidor dedicado independiente (marca blanca `mitrinity.com`)
- Servidor dedicado: `134.122.117.186` (`root`, DigitalOcean NYC3, 4 GB RAM / 2 vCPU + 2 GB swap, Ubuntu 24.04)
- Web `https://agrotrac.mitrinity.com` (:3000) · API `https://api.agrotrac.mitrinity.com` (:4000)
- DB `agrotrac_db` (usuario `trinity`), clon `/opt/Trinity`, PM2 `trinity-api` / `trinity-web`, Nginx + Let's Encrypt automático
- Marca blanca: `COMPANY_BRAND_NAME="AgroTrac"`, `COMPANY_SWITCHER=none` (sin referencias a El Trébol)
- Respaldos diarios: `/root/backups/agrotrac_db-*.dump` (cron `/etc/cron.d/backup-agrotrac`, 3:00 AM Caracas, retención 14 días)
- Deploy: `ssh root@134.122.117.186 "cd /opt/Trinity && git pull origin main && bash deploy.sh"`

### Servidor Chatwoot (Chatbot / canales Web, Instagram y WhatsApp)
- Servidor dedicado: `159.203.109.57` (`root`, DigitalOcean NYC3, 4 GB RAM / 2 vCPU, Ubuntu 24.04)
- URL: `https://chat.ferreteriaeltrebol.com` (Caddy HTTPS automático)
- Ruta: `/opt/chatwoot` (Docker Compose: `chatwoot/chatwoot:latest-ce`, `pgvector:pg16`, `redis:7-alpine`, `caddy:2-alpine`)
- Respaldos diarios: `/root/backups/chatwoot/` (cron `/etc/cron.d/backup-chatwoot`, retención 14 días)

### Pre-deploy checklist — CRITICO
ANTES de hacer deploy o decirle al usuario que haga deploy, ejecutar SIEMPRE:
1. `git status` — verificar que NO haya archivos modificados (`M`) o sin trackear (`??`) que sean necesarios para el código desplegado
2. Si el frontend usa endpoints nuevos del API, verificar que los archivos del backend (controller, service, DTO, module) estén **commiteados y pusheados**, no solo escritos localmente
3. Si hay cambios de schema Prisma, verificar que la migración correspondiente esté commiteada
4. Si `app.module.ts` importa módulos nuevos, verificar que esos módulos estén commiteados
5. NUNCA asumir que "funciona en local" = "funcionará en producción". El servidor solo tiene lo que está en git

## Base de datos
- Siempre usar transacciones Prisma para operaciones que afecten múltiples tablas
- Usar SELECT FOR UPDATE para correlativos (facturas, códigos de productos)
- Todo campo monetario en USD debe tener su campo equivalente en Bs en el mismo modelo. Los montos en Bs se calculan y guardan al momento de crear/actualizar el registro usando la tasa del día. Nunca calcular Bs en tiempo de ejecución.

## Importación de inventario desde Excel (Wensoft u otra empresa) — CHECKLIST

Cuando el usuario pida analizar/importar un Excel de inventario de una nueva empresa, seguir estos pasos ANTES de importar:

1. **Buscar productos duplicados por nombre**: Agrupar filas por `descripcion` y listar los que aparecen más de una vez
2. **Comparar datos de duplicados**: Para cada grupo de duplicados, mostrar en tabla:
   - Código (Referencia)
   - Stock (Cantidad de inventario)
   - Costo (Coste divisa)
   - % Ganancia
   - Precio de venta calculado
3. **Generar reporte para el cliente**: Presentar la tabla de duplicados al encargado de la empresa para que:
   - Confirme si el stock real es la suma de ambos registros
   - Indique cuál es el costo y precio correcto
   - Decida cuál registro desactivar en Wensoft
4. **Buscar proveedores problemáticos**: Verificar proveedores con nombre vacío, muy corto, solo guiones, o duplicados con nombres ligeramente distintos (ej: con/sin punto final)
5. **Buscar productos desactivados**: Filtrar `Desactivado = "Si"` y confirmar que se deben omitir
6. **Re-exportar Excel corregido**: Una vez el cliente corrija los duplicados en Wensoft, pedir nuevo Excel y volver a importar

Este flujo evita importar datos incorrectos y asegura que stocks, costos y precios sean los reales.

## Cálculo de ganancias y márgenes — REGLAS DE NEGOCIO
- Si la serie de factura **NO es fiscal**, el IVA se cuenta como parte de la ganancia (no descontar IVA del precio para calcular margen). Si la serie **es fiscal**, el IVA NO es ganancia (se debe al SENIAT)
- Si el producto lleva **brecha**, la brecha se suma al costo (reduce el margen real). Ejemplo: si costo es $0.50 y brecha es 10%, costo efectivo = $0.50 + brecha
- Estas reglas aplican en cualquier pantalla donde se calculen márgenes o rentabilidad (análisis de inventario, reportes, etc.)

## Migraciones Prisma — CRITICO
- NUNCA usar `prisma migrate resolve --applied` sin verificar que las columnas existen en la BD
- Toda migración debe usar `IF NOT EXISTS` en ALTER TABLE y CREATE TABLE
- Si una migración falla en deploy, NO marcarla como aplicada — revisar el error real y corregirlo
- Si es necesario resolver manualmente: primero ejecutar el SQL, LUEGO usar resolve --applied
- El script `deploy/fix-schema.sql` se ejecuta automáticamente en cada deploy como red de seguridad

## Conciliación de Cashea (Excels → Recibos en Borrador) — PROCEDIMIENTO RECURRENTE
Proceso periódico donde el usuario pasa 1 o 2 archivos Excel/CSV y dice en qué empresa correrlo. **Script único y permanente:** `scripts/conciliar-cashea.cjs` (soporta `.xlsx`, `.xls` y `.csv`).

- **Dos modos en el mismo script:**
  - **Modo 1 (2 Excels: Cashea + Banco):** `node scripts/conciliar-cashea.cjs --empresa <empresa> --cashea "<cashea>" --banco "<banco>" --out "reportes-cashea/incidencias-cashea-<empresa>-<rango>.xlsx"`
    1. Cruza por `Referencia`, `Monto en Bs` (`Monto pagado en VES` vs `Haber`, tol. 0,01) y **Fecha exacta** (soporta **BNC** y **Bancaribe** sin encabezados con prefijos `94`/`310` en columna B; para Bancaribe que liquida fines de semana/feriados el día hábil siguiente usar `--tolerar-fecha-banco 3`, conservando fecha de Cashea por defecto o `--fecha-recibo banco`).
    2. Cualquier diferencia en referencia, monto o fecha (`NO_ENCONTRADO_EN_BANCO`, `MONTO_DIFERENTE_BANCO`, `FECHA_DIFERENTE_BANCO`) **no** entra a recibo y va al Excel de incidencias para revisión del encargado.
  - **Modo 2 (1 Excel ya validado por el usuario):** omitir `--banco`; salta el cruce bancario y cruza directo contra Trinity por `Orden` / `Id Orden` (soporta formatos de pagos normales, **Recompras / Factoring** con columna `Total factoring` y **Desembolsos en bloque** con columna `Monto financiado`). Para consolidar todo el lote en **1 solo recibo** con una fecha y tasa BCV específica (ej. desembolso semanal), usar `--fecha-fija YYYY-MM-DD`.
  - **Multi-empresa sin columna `Sucursal`:** pasar varias empresas separadas por coma (`--empresa total,totalturen`); el script enruta cada `Orden` automáticamente a la empresa donde existe sin generar falsos `NO_ENCONTRADO_EN_SISTEMA`.
  - **Ajuste al saldo pendiente (`--ajustar-al-saldo` / `--ajustar-max-diff <USD>`):** opcional; solo cuando el usuario lo pida explícitamente, si el monto del Excel supera el saldo pendiente de la CxC en Trinity (ej. factoring con cuotas ya cobradas o redondeos de cuota final), aplica el saldo pendiente en vez de enviarla a incidencia y lo deja anotado en la columna `Observación` de `Cruzados OK`. Con `--ajustar-max-diff <USD>` (ej. `0.05`) solo ajusta diferencias menores o iguales al tope y deja las mayores en incidencias para revisión.
- **Reglas de negocio obligatorias:**
  1. **Siempre crear recibos en BORRADOR (`DRAFT`)**, nunca contabilizar (`POSTED`), para que el usuario pueda editarlos/procesarlos en Trinity.
  2. **1 recibo de cobro por fecha** (agrupa todas las CxC Cashea válidas pagadas ese día).
  3. **Misma `Orden` pagada varias veces el mismo día:** sumar los USD y ponerla en **1 sola línea** dentro del recibo de esa fecha.
  4. **Columna `Sucursal`:** separa empresas cuando comparten cuenta bancaria (`Total Acarigua` → `total` en `161.35.52.221:/opt/total`; `Total Turen` → `totalturen` en `161.35.52.221:/opt/totalturen`). El script filtra automáticamente por empresa (o `--sucursal "<texto>"` / `--todas-sucursales`) y excluye ambas sucursales de la hoja `Solo en Banco`.
  5. **Tasa de cambio:** usar siempre la **tasa del día guardada en Trinity** (`ExchangeRate` para esa `documentDate`).
  6. **Siempre generar el Excel de incidencias** en `reportes-cashea/` (ignorado en `.gitignore`) con las 4 hojas (`Resumen`, `Incidencias` con columna `Tipo de Incidencia` + `Detalle`, `Cruzados OK` y `Solo en Banco`). Tipos Trinity: `NO_ENCONTRADO_EN_SISTEMA` (con pista por factura), `YA_PAGADO_EN_SISTEMA`, `YA_EN_BORRADOR`, `MONTO_SUPERA_SALDO` (tolerancia de redondeo \$0,01), `ORDEN_DUPLICADA_EN_SISTEMA`, `SIN_TASA_EN_SISTEMA`.
  7. **Seguridad:** sin `--apply` el script corre en **simulación solo lectura**. Correr siempre primero la simulación para verificar cifras e incidencias y luego ejecutar con `--apply` cuando el usuario confirme crear los borradores.
