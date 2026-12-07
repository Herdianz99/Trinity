# Trinity ERP — Progreso

## 📋 PROPUESTA — POR HACER (⏳ esperando luz verde del jefe, NO iniciado)

### 🔒 Restringir fuga de precios de venta + stock a la competencia (IP-lock por usuario + bloqueo de exportación masiva)

> **Estado: candado 1 (IP-lock) ✅ DESPLEGADO EN LAS 6 EMPRESAS 2026-09-03 (inerte; ver Sesión 110 abajo). Falta ACTIVARLO por empresa (confirmar IP fija del local + cargarla en /config). Candado 2 (bloquear exportación masiva) aún sin diseñar.** Idea acordada con Diego 2026-08-31. El **candado 1 (IP-lock)** se implementó siguiendo spec `docs/superpowers/specs/2026-09-01-ip-lock-onsite-design.md` + plan `docs/superpowers/plans/2026-09-01-ip-lock-onsite.md`: **inerte por defecto** (flag `User.restrictToOnSiteIp` opt-in + `CompanyConfig.allowedIps`; bloquea solo si flag + whitelist + IP fuera; **ADMIN exento**); `trust proxy` para la IP real; `IpAccessService` (regla fail-safe + caché + CIDR) aplicado en login y por-request (`jwt.strategy`). Bloqueante operacional para ACTIVAR: **confirmar que el local tenga IP fija**. El **candado 2 (bloquear exportación masiva Excel/PDF)** sigue sin diseñar — plan aparte.

**Problema del negocio:** el dueño teme que un empleado molesto (u otra causa) le pase a la competencia la **lista de precios de venta y el stock**. Esos datos **NO se pueden ocultar por rol** porque los vendedores están **obligados a verlos** para trabajar. Hoy los ven sin restricción de lugar/hora.

**Enfoque acordado (2 candados que se complementan):**
1. **IP-lock por usuario (lo que pidió el jefe).** Marcar ciertos usuarios como "solo en sitio": solo pueden entrar cuando su IP pública coincide con la del local (WiFi del negocio). Fuera del local, acceso denegado. Idea de implementación: lista blanca de IP/CIDR en `CompanyConfig` + flag por `User` (ej. `restrictToOnSiteIp`) + guard en el API que compara la IP real (de `X-Forwarded-For`) contra la lista. **Per-usuario / opt-in** (no bloquear a dueño/contador/admin, que sí necesitan acceso remoto).
2. **Bloquear la exportación masiva** (Excel/PDF de catálogo/inventario completo) para esos roles. La fuga fácil es el botón de "exportar todo" (roba la lista completa en un clic). Consultar producto por producto en pantalla sigue permitido (lo necesitan); bajar la lista entera de golpe, no.

**Caveats a advertirle al jefe (NO prometer sin esto):**
- **IP dinámica:** si el internet del local tiene IP dinámica, cambia sola y tumba el acceso a todos → hay que pedir **IP fija** al proveedor, o usar **DDNS** y resolver periódicamente. **Falta confirmar con Diego si el local tiene IP fija.**
- **WiFi sí, datos móviles no:** "estar en el local" = estar en el **WiFi** del local. Con datos móviles (4G/5G) la IP es de la operadora y NO coincide (normalmente es lo deseado, pero hay que decirlo).
- **Riesgo residual inevitable:** mientras el vendedor pueda VER precios/stock para trabajar, siempre podrá sacarle **foto** a la pantalla. Ningún software lo evita. Los 2 candados suben mucho el esfuerzo y matan la fuga fácil (lista completa / acceso remoto), pero no es hermético.

### 🤖 Chatbot de ventas para WhatsApp/redes — 📍 DÓNDE QUEDAMOS (actualizado 2026-10-19)

> Detalle: `docs/CHATBOT-WHATSAPP-FACTIBILIDAD.md` (factibilidad) · Sesiones 157 y 157b abajo · specs `docs/superpowers/specs/2026-10-11-sinonimos-busqueda-design.md` y `2026-10-11-chatbot-bot-trinity-design.md`.

| Fase | Estado |
|---|---|
| 1. Sinónimos de búsqueda | ✅ **Desplegada en las 7.** En la grande: 98 reglas activas (3.433 productos), 8 pendientes con nota CONFIRMAR. |
| 2. Bot dentro de Trinity | ✅ **Código en las 7 (2026-10-19, `0fc9e113`).** **ENCENDIDO en la grande y en Total** (cada una con su `ANTHROPIC_API_KEY` en el `.env` del servidor; Total: clave puesta por el usuario el 19-10, descuento divisas 13%). En las otras 5: apagado y sin clave (inerte). |
| 2b. Piloto "modo sugerencia manual" | ⏳ **En curso en la grande desde 2026-10-12** (copiar/pegar desde Chatbot → Probar bot). **12–19 oct: 89% 👍 (305 de 343 calificadas)**, 9 escaladas, ~USD 0,56. Ojo: 88% de las conversaciones fueron de 1 pregunta. |
| 2d. Control de precios + conversaciones largas | ✅ **Desplegado en las 7 (Sesión 165).** Ver la sección de Sesión 165 abajo: todo $ debe salir de una herramienta (reescribe o escala), probado con 8 conversaciones largas con IA real. |
| 2b'. Cantidad insuficiente | ✅ **Desplegado en la grande** (Sesión 158, 2026-10-12, `352cc8d`). |
| 2c. Venta cruzada | ✅ **Desplegada en la grande (Sesión 159, 2026-10-12, `352cc8d`).** Reglas por palabras ("si cotiza esmeril → ofrecer disco de corte") en Chatbot → Venta cruzada; el bot ofrece el complemento con precio al cotizar 1 producto. Análisis semanal (lunes 3 AM) PROPONE reglas; el usuario activa. **2026-10-13: 16 reglas ACTIVAS** (elegidas con análisis de 90 días de facturas; ver "Piloto día 2"), taladro y cabilla en pausa. La pregunta "¿qué estás construyendo?" del cemento quedó fuera (decisión del usuario). |
| 3. Chatwoot + tienda online / Instagram / WhatsApp | ✅ **Versión 1 EN VIVO en la grande (2026-11-25, Sesión 195, `0085825b` — ver `docs/CHATBOT-FASE3-PLAN.md`)**: Chatwoot CE `4.20.1` en `https://chat.ferreteriaeltrebol.com` (`159.203.109.57`, 4 GB RAM), Agent Bot `Clover` + webhook + formulario previo (Nombre/Teléfono, sin pedir correo) + asesor Wilbaldo Zabaleta activos; widget + `/privacidad` publicados en `https://ferreteriaeltrebol.com` (`trebol-shop` `bc90edc`) y probado en vivo con Clover respondiendo OK. Verificación empresarial de Meta **en revisión** (siguientes: Instagram → WhatsApp → campañas automáticas). |

**Decisiones vigentes:** API directa de Anthropic (no OpenRouter; OpenRouter sigue solo para lectura de facturas con Gemini), modelo `claude-haiku-5-5` esfuerzo `low`. Los **USD 100/mes en créditos de API del plan Max** del usuario (org "Diego's Individual Org") pagan el bot (~$0.0005 por conversación); vencen cada mes y no cubren Claude Code. Número de WhatsApp: el actual (WhatsApp Business) por **coexistencia**; si no se puede, migrar ese número a la API (no hace falta comprar línea). Excepciones al −10% en divisas → "lo confirma un asesor". Bs solo si los piden. Foto automática si cotiza 1 producto. Cada respuesta cierra con una pregunta.

**⏳ PENDIENTES (en orden):**
1. **Usuario (2026-10-12):** en la grande → Chatbot → Configuración: encender el bot, llenar dirección/horario/delivery/pagos/aliados/info extra, agregar el **CEMENTO GRIS (42.5KG) SELLADO (B)/(D)** como producto de excepción en divisas (no está en la categoría CEMENTO). Probar él mismo en Probar bot.
   - **Estado 2026-10-19:** grande encendida con horario y dirección, pero **sin texto de delivery ni de formas de pago** → toda pregunta de delivery escala (necesario antes del modo automático). **Total:** encendido, pero **sin ningún texto de la tienda** (dirección, horario, delivery, pagos, info extra): el usuario los pasa o los llena (la pantalla ya guarda tras el deploy). Total tampoco tiene excepciones de divisas (el 13% aplica a todo).
2. **Usuario:** Configuración → Permisos por rol → marcar **"Chatbot de ventas (probar y conversaciones)"** en el rol de quien atiende el WhatsApp (NO "Chatbot: configuración"). Enseñarle: **"Nueva conversación" por cada cliente**, Copiar/Copiar foto, 👍/👎.
3. **Ventas:** revisar los 8 sinónimos pendientes (CONFIRMAR) y explicar qué son los productos con **(B)** y **(D)** (ej. el cemento que más se vende es "SELLADO (B)").
4. ~~Programar venta cruzada~~ ✅ Sesión 159, desplegada en la grande. ~~Activar reglas~~ ✅ 2026-10-13 (16 activas). **Falta:** revisar el 2026-10-14 cuántas veces ofreció cada regla y los 👍/👎 de esas respuestas, y revisar las Sugeridas (el primer análisis automático corre el lunes 3 AM, o "Recalcular ahora").
   - **Piloto día 3 (2026-10-14, revisado el 15):** 35 conversaciones (usuario Marketing), 28 👍 / 4 👎, 1 escalada (delivery), $0.044. Venta cruzada ofrecida 3 veces (pega PVC, amarre techo ×2). 45 de 115 búsquedas en 0, casi todas recuperadas con una variante. 2 👎 por una nota interna en inglés ("Let me try one more search…") que llegó al cliente → corregido abajo. Sinónimos nuevos ACTIVOS en la grande (cargados por BD, sin deploy): "pistola pintura / pistola de pintura" → `pistola pintar` (28 prod.) y "general electric" → `breaker general` (4 breakers con el nombre cortado "GENERAL ELEC/E"). Quedan sin cubrir: zinc prepintado/colores, láminas PVC por espesor (3mm, 9mm…).
   - **Fix nota interna (Sesión 163, ✅ desplegado en la grande 2026-10-17):** `chatbot.service.ts` solo conserva el texto de las vueltas intermedias que llaman a `enviar_foto` o `escalar_a_asesor` (`REPLY_TOOLS`); el de vueltas de búsqueda/cálculo se descarta. + una línea en el prompt ("no narres lo que vas a hacer, siempre en español"). Probado con IA real en copia `grande_test`: 27 respuestas (puertas ×5, inox ×3, bisagras ×3, carretilla ×3, compra→escala ×3, esmeril con foto ×3, lista→elegir→foto ×2): 0 en inglés, 0 vacías, cotización intacta en las 7 con foto; el filtro descartó 1 nota ("Probemos con variantes más cortas."). Visto aparte (ya pasaba antes): 1 de 3 respuestas con foto repitió el cierre ("Te acabo de enviar la foto… ¿quieres ver opciones?").
5. **Fase 3 → ver `docs/CHATBOT-FASE3-PLAN.md` (reemplaza este punto; el servidor quedó en USD 12 / 2 GB).** Original: iniciar ya la **verificación de Meta Business** (lo que más tarda); crear servidor DigitalOcean para Chatwoot (~$24/mes, 4 GB, aparte de Trinity); instalar Chatwoot; webhook Chatwoot ↔ Trinity (canal ya previsto en `ChatbotConversation.channel`); conectar WhatsApp por coexistencia (verificar que Venezuela y Chatwoot la soporten); luego Instagram/Facebook.
6. Al pasar a WhatsApp real: subir el tope mensual del bot si hace falta (hoy $20) y poner límite de gasto en la consola de Anthropic. La clave local `trinity-local-pruebas` vence a los 90 días (~2027-01-09).

## 🏷️ Marca blanca y selector de empresas escalable por grupo (2026-12-07, Sesión 201) — ⏳ PENDIENTE DEPLOY
- **Selector de empresas multi-grupo del lado del servidor (`apps/web/src/lib/companies-server.ts` + `GET /api/tenant-info`):**
  - El listado de empresas del Grupo El Trébol ya **no viaja en el bundle JS del navegador** (`companies.ts` ahora solo expone tipos + caché `fetchTenantInfo()`).
  - Nueva ruta pública `GET /api/tenant-info` (`force-dynamic`, registrada en `publicPaths` de `middleware.ts`): lee el `Host` real (`x-forwarded-host`/`host`) y las variables opcionales de entorno en runtime (sin rebuild):
    - `COMPANY_SWITCHER` (`"Sucursal 1|https://s1.dom.com;Sucursal 2|https://s2.dom.com"`, o `"none"` para forzar apagado) / `COMPANY_SWITCHER_JSON`.
    - `COMPANY_BRAND_NAME` (nombre visible en login y tótem).
    - `COMPANY_RULES_PDF_URL` / `COMPANY_RULES_PDF_NAME` (PDF de reglamento interno en `/mi-perfil`).
    - `ZELLE_REPORT_COMPANY_NAME` / `_RIF` / `_ADDRESS` / `_PHONE` (cabecera opcional de "Reporte Zelle").
  - **Regla de visibilidad:** si el dominio pertenece a los 7 hosts oficiales del Grupo El Trébol y no hay `COMPANY_SWITCHER` configurado, mantiene el comportamiento actual sin tocar ningún `.env`. En cualquier otro dominio sin grupo (o cuando un cliente externo empieza con 1 sola empresa), `CompanySwitcher` retorna `null` y **no se muestra ni en `/login` ni en el sidebar**. Cuando el cliente externo agrega una 2da empresa en `COMPANY_SWITCHER`, el selector aparece automáticamente mostrando solo sus empresas.
  - Pruebas unitarias en `apps/web/src/lib/companies-server.check.ts` (`ALL PASSED`).
- **Limpieza de marcas fijas de El Trébol (white-label):**
  - `layout.tsx` y `manifest.ts`: nombre PWA/app por defecto `Trinity ERP` (configurable con `NEXT_PUBLIC_APP_NAME`) y descripción genérica `"Trinity ERP — Sistema de gestión empresarial"`.
  - `/mi-perfil`: botón "Reglamento interno" solo aparece si `reglamentoUrl` aplica al grupo/instalación (mantiene el PDF actual en las 7 empresas El Trébol; oculto en clientes externos).
  - `/sales/invoices/[id]`: "Reporte Zelle" solo aparece y usa los datos resueltos desde `/api/tenant-info` (sin hardcodear `INVERSIONES EL TREBOL 2017, C.A` en el bundle cliente).
  - `/totem`: etiqueta dinámica `Clover · {brandName}` o `Clover · Asistente virtual`.
  - `/chatbot/config`: placeholders genéricos sin mencionar El Trébol ni Aceros.
  - Backend `products-catalog-photos-report.service.ts`: pie de contraportada usa `CATALOG_SOCIAL_HANDLE` o `@inversioneseltrebol` solo si el nombre de la empresa contiene "Trébol", y si no el nombre de la empresa en mayúsculas.
- **Intervenciones directas en producción hoy (2026-12-07, solo datos):**
  - **Aceros (`aceros_db`):** factura `VTA-26-00004683` y su `SalesBookEntry` cambiados de `CLI-015395` (`*** CLIENTE FINAL ***`) a `CLI-001937` (`CARLOS RATIA`, `V-20644692`).
  - **Grande (`trinity_db`):** eliminada línea `HRA124821` (cant. 3, `$28,38`) de `FC-00915`; recalculados totales de `FC-00915` y su `Payable` (`PENDING`) a `$1.148,18` (`Bs 1.030.535,53`), stock `HRA124821` `3→0` y eliminado el `StockMovement` `PURCHASE` asociado.
  - **Total Turén (`totalturen_db`):** reasignada línea de compra `FC-00049` (cant. 2), `StockMovement` y stock (`2`) de `THKID12221L` → `THKISD12221L`; ficha vieja `THKID12221L` desactivada con stock `0`.

## 🚛 Control de Camiones: Material Hierro + pantalla detalle de viaje + PDF imprimible con observaciones a mano (2026-12-02, Sesión 200) — ✅ DESPLEGADO EN LAS 7 EMPRESAS (2026-12-02, `24b8589b`)
- **BD (migración idempotente `20261202153000_fleet_cargo_material_hierro`, espejada en `deploy/fix-schema.sql`):**
  - Agregado `MATERIAL_HIERRO` al enum `TruckCargoType` (`ALTER TYPE "TruckCargoType" ADD VALUE IF NOT EXISTS 'MATERIAL_HIERRO'`).
- **Backend (`apps/api/src/modules/fleet/`):**
  - `fleet.rules.ts`: añadido `'MATERIAL_HIERRO'` a `FleetCargoType`.
  - Nuevo `FleetTripPdfService` (`fleet-trip-pdf.service.ts`) + endpoint `GET /fleet/trips/:id/pdf` en `FleetController`: genera **Hoja de Ruta y Control de Viaje** en PDF tamaño carta vertical (1 hoja), con encabezado corporativo + RIF, correlativo y estado, datos de chofer y camión (placa destacada), ruta/motivo/carga (`Material Hierro`), control de salida y llegada en hora Caracas (`America/Caracas`, con campos y casillas en blanco para llenar al regresar cuando el viaje está `IN_ROUTE`), amplia sección **"OBSERVACIONES DEL CHOFER — ESCRIBIR A MANO PARA CARGAR EN EL SISTEMA"** con líneas rayadas cómodas para escribir con bolígrafo (y mostrando las observaciones ya cargadas si existen) y bloque de 3 firmas al pie.
- **Frontend (`apps/web/src/app/(dashboard)/camiones/`):**
  - `fleet-constants.ts`: agregado `MATERIAL_HIERRO` (`"Material Hierro"`, badge índigo) en el select de tipo de carga, filtros y exportación Excel.
  - Nueva pantalla dedicada de detalle `/camiones/[id]` (`apps/web/src/app/(dashboard)/camiones/[id]/page.tsx`, con `document.title` dinámico): muestra ruta/motivo/carga, tarjetas de salida → llegada con duración y combustible, chofer, camión, auditoría, botón **`Imprimir PDF`**, acciones directas (*Registrar llegada*, *Editar*, *Anular*) y tarjeta **"Observaciones del chofer (hoja de ruta)"** con guardado rápido directo (`PATCH /fleet/trips/:id`) para transcribir al sistema lo que anotó el chofer en la hoja impresa.
  - Nuevas pantallas dedicadas de creación `/camiones/new` y edición `/camiones/[id]/edit` compartiendo el componente `trip-form.tsx` (al guardar redirige al detalle `/camiones/[id]` listo para imprimir PDF); eliminados los modales obsoletos `trip-form-modal.tsx` y `trip-detail-modal.tsx`.
  - `/camiones` (`page.tsx`): botón **`Nuevo viaje`** navega a `/camiones/new`, número de viaje y *Ver detalle* a `/camiones/[id]`, *Editar* a `/camiones/[id]/edit`, y cada fila incluye acceso rápido **`Imprimir PDF`** (`<Printer />`).
- **Facturas de compra (`/purchases/new` y `/purchases/[id]/edit`):** agregada alerta visual no bloqueante en color ámbar (borde/fondo resaltado + aviso con `AlertTriangle`) cuando la **Fecha recepción** ingresada es posterior al día actual local (`receivedDate > todayStr()`), evitando errores de tipeo de mes/año sin impedir guardar.
- **Clientes — normalización automática de nombres (`apps/api/src/common/normalize-text.ts` + `normalize-text.check.ts`):** nuevo helper `normalizeCustomerName()` aplicado automáticamente al guardar/editar en `CustomersService`, pedidos online (`InvoicesService`), alta de empleados (`EmployeesService`) y traslados entre socios (`PartnerTransfersService`). Quita tildes/diéresis, conserva `Ñ`, colapsa espacios y guarda en **MAYÚSCULAS** (ej. `"Diego Hernández"` → `"DIEGO HERNANDEZ"`, `"José Peña"` → `"JOSE PEÑA"`) sin bloquear al usuario; además `CustomersService.findAll()` busca tanto el texto original como el normalizado para que buscar con tildes encuentre clientes ya normalizados.
- **Tótem Clover — Toma de pedidos configurable (pre-facturas `PENDING` a caja) (2026-12-02, Sesión 200) — ✅ DESPLEGADO EN LAS 7 EMPRESAS (`24b8589b`, inerte `allowOrdering = false` por defecto):**
  - **BD (migración idempotente `20261202171000_totem_ordering`, espejada en `deploy/fix-schema.sql`):** columnas `TotemConfig.allowOrdering` (`BOOLEAN DEFAULT false`, inerte por defecto) y `TotemConfig.orderSellerId` (FK opcional a `Seller`). No se configura serie: el cajero elige serie fiscal o nota al procesar en caja.
  - **Backend (`apps/api/src/modules/totem/` y `chatbot/`):**
    - `GET /totem/playlist` devuelve `allowOrdering` y `exchangeRate` del día (Caracas); `kioskCards()` enriquece cada tarjeta del carrusel con `productId`, `priceUsd`, `priceBs` y `availableQty` (stock vendible libre descontando `PENDING`).
    - `adaptPromptForKiosk(base, allowOrdering)` cambia dinámicamente la instrucción de cierre: apagado llama a un asesor como antes; encendido invita a tocar el producto en pantalla para agregarlo al pedido y enviarlo directo a caja.
    - Nuevos endpoints: `GET /totem/customer` (búsqueda por cédula/RIF devolviendo solo nombre/documento por privacidad en pantalla pública), `POST /totem/order` (valida `allowOrdering`, existencia real libre, crea cliente con `normalizeCustomerName()` si no existe y genera factura `PENDING` sin número ni serie vía `InvoicesService.create()` con `sellerId = orderSellerId`, reservando stock de inmediato y apareciendo en `/sales/pending`), y `GET /totem/admin/sellers` (vendedores activos para `/chatbot/totem`).
  - **Admin (`/chatbot/totem`):** pestaña **Ajustes** incluye tarjeta **"Toma de pedidos (Pre-facturas a caja)"** con interruptor activar/desactivar y selector de vendedor por defecto (sin serie).
  - **Kiosco (`/totem`):** `product-carousel.tsx` muestra precios en `$ BCV` y `Bs.`, badge de cantidad en el pedido y selector táctil `+ / −` + botón **"Agregar al pedido"** en el modal ampliado (solo cuando `allowOrdering = true`); barra flotante de pedido y nuevo flujo táctil de 3 pasos `order-sheet.tsx` (1. Revisar pedido → 2. Identificarse con cédula/RIF o registro rápido → 3. Confirmación visual y hablada indicando pasar por caja y dar su nombre y apellido, con reinicio automático).
- **POS (`/sales/pos`) — lista de artículos en 1 columna en teléfonos:** en la vista móvil (`< 768px`), la grilla de resultados pasó de `grid-cols-2` fijo a `grid-cols-1 min-[520px]:grid-cols-2`, con diseño horizontal (foto a la izquierda + nombre completo sin truncar a la derecha) en teléfonos (`< 520px`) y manteniendo las 2 columnas por línea en tablets verticales (`520px–767px`).
- **Deploy 2026-12-02 (noche) en las 7 empresas (`24b8589b`), 1 empresa a la vez por servidor:** `chica` (`134.209.220.233`, `NODE_OPTIONS=--max-old-space-size=1536` + swap 2 GB), `mayor` → `grande` (`134.209.164.59`, grande de segunda), `total` → `totalturen` (`161.35.52.221`), `aceros` → `acerosmayor` (`147.182.130.6`). Verificado en las 7: `HEAD=24b8589b`, migraciones `20261129140000_fleet_truck_control` (en las 5 que faltaban), `20261202153000_fleet_cargo_material_hierro` y `20261202171000_totem_ordering` aplicadas sin errores, `/health` `database: ok`, Web `/login` HTTP `200`, rutas `/totem/customer` y `/fleet/trips` respondiendo `401` (activas).
- **Verificado en local:** `prisma generate`, `prisma migrate deploy` (local `grande_db`), `node apps/api/src/modules/fleet/fleet.rules.check.ts`, `node apps/api/src/modules/chatbot/kiosk.check.ts`, `node apps/api/src/common/normalize-text.check.ts`, `tsc --noEmit` (API + Web) y `nest build` con 0 errores.
- **Intervenciones directas en producción hoy (2026-12-01/02, solo datos):**
  - **Grande (`trinity_db`):** `FC-01050` (`receivedDate` `26/12/2026 → 26/11/2026`); revertido y eliminado `REP-0427` (`PLO35120` `0→1`, `PLO04007` `1→0`); generado reporte PDF `reportes/articulos-sin-foto-con-existencias-empresa-grande-2026-12-01.pdf` (1.800 artículos); `FC-01074` + su `Payable` cambiados de `JADEVER CORP, C.A` (`sg7`) a `(PROMAKER) HERRAMIENTAS SBDK, C.A.` (`sg18`).
  - **Chica (`trebol_db`):** retención `20261100000568` (CxP `CXP/26-000079`) corregida a `20261000000568` y `createdAt` `2026-10-30` en `RetentionVoucher`, `RetentionVoucherLine` y `PurchaseBookEntry`.
  - **Mayorista (`trebolmayor_db`):** copiados usuarios `gehyssiesv@gmail.com` y `yvana@gmail.com` (`RRHH`, hash bcrypt idéntico, `mustChangePassword = false`) desde empresa grande.

## 🚛 Módulo Control de Camiones: viajes, choferes, camiones, combustible y paga por motivo (2026-11-29, Sesión 199) — ✅ DESPLEGADO EN LAS 7 EMPRESAS (`aceros`/`acerosmayor` 2026-11-29 `b86b3d83`; resto 2026-12-02 `24b8589b`)
- **Diseño y plan:** `docs/superpowers/specs/2026-11-29-control-camiones-design.md` y `docs/superpowers/plans/2026-11-29-control-camiones.md`.
- **BD (migración idempotente `20261129140000_fleet_truck_control`, espejada en `deploy/fix-schema.sql`):**
  - Enums `TruckTripReason` (`VENTA_MAYOR`, `BUSQUEDA_MATERIALES`, `CASA_JALIL`, `DESPACHO_SAN_RAFAEL`), `TruckCargoType` (`ESCOMBROS`, `CEMENTO`, `OTROS`, `VACIO`), `TruckTripStatus` (`IN_ROUTE`, `COMPLETED`, `CANCELLED`) y `TruckFuelType` (`GASOLINA`, `GASOIL`).
  - Modelos `Driver` (maestro independiente de choferes), `Truck` (maestro de camiones con placa única normalizada en mayúsculas) y `TruckTrip` (correlativo `VJE-0001`, `reportDate` date-only medianoche UTC, chofer, camión, destino, motivo, tipo de carga, descripción/observaciones, combustible salida Sí/No + litros, `departureAt`, `arrivalAt`, combustible llegada Sí/No + litros, `arrivalNotes`, estado, auditoría `createdById`/`closedById`).
- **Backend (`apps/api/src/modules/fleet/`):**
  - `fleet.rules.ts` + pruebas unitarias `fleet.rules.check.ts`: normalización de placa, validación de combustible salida/llegada, `arrivalAt >= departureAt`, derivación de estado (`IN_ROUTE` ↔ `COMPLETED`) y resumen `summarizeTrips` (excluye anulados, cuenta `byReason` y litros).
  - `FleetService` + `FleetController` (`@RequireModule('camiones')`): CRUD choferes y camiones (`/fleet/drivers`, `/fleet/trucks`), viajes (`/fleet/trips`, `/:id`, `/:id/arrive`, `/:id/cancel`) con correlativo atómico vía `pg_advisory_xact_lock`, filtros por rango de `reportDate`, chofer, camión, **motivo de viaje**, tipo de carga, estado y buscador, + resumen agregado en vivo (`inRouteNow`, totales y `byReason`).
  - Permiso `'camiones'` registrado en `VALID_MODULES`, `module-groups.ts` y `middleware.ts`.
- **Frontend (`apps/web/src/app/(dashboard)/camiones/` + `sidebar.tsx`):**
  - Nueva sección **CAMIONES** en el sidebar: **Viajes** (`/camiones`), **Choferes** (`/camiones/choferes`) y **Camiones** (`/camiones/camiones`).
  - Pantalla `/camiones`: KPIs (En ruta ahora global, Viajes del período, Combustible surtido), **barra interactiva de conteo por motivo de viaje** (para calcular la paga del chofer), filtros rápidos de fecha (*Hoy/Semana/Mes/Todo*), modal de creación/edición en 2 pasos (o viaje completo de una vez), modal rápido **Registrar llegada**, vista de detalle y exportación a **Excel** con 2 hojas (`Viajes` con autofiltro + `Resumen por chofer` por motivo y litros, con carga dinámica de `xlsx`).
- **Verificado en local:** `node apps/api/src/modules/fleet/fleet.rules.check.ts` (ALL PASSED), `prisma generate`, `tsc --noEmit` (API + Web), `nest build` y `next build` con 0 errores.

## ⏰ Chatbot: horario de asesores + permiso Tienda online + Excel Agotados ABC (2026-11-27/28, Sesión 198) — ✅ DESPLEGADO EN LAS 7 EMPRESAS (2026-11-28, `96640598`)
- **BD:** columna opcional `ChatbotConfig.advisorSchedule` (`Json?`, migración idempotente `20261127160000_chatbot_advisor_schedule` con `IF NOT EXISTS`, espejada en `deploy/fix-schema.sql`). Inerte si está en `null` o `enabled: false`.
- **Backend (`apps/api/src/modules/chatbot/`):**
  - Nuevo helper puro `advisor-schedule.ts` (hora/día real en `America/Caracas`, validación por día `mon`–`sun`, resumen natural en español, cálculo de próximo horario de atención —ej. `"hoy a las 8:00 am"`, `"mañana a las 8:00 am"`, `"el lunes a las 8:00 am"`— y mensajes fuera de horario para escalados sin IA) + pruebas unitarias `advisor-schedule.check.ts`.
  - `chatbot.service.ts` + `chatbot-prompt.ts`: `escalar_a_asesor` evalúa la disponibilidad en Caracas sin romper el caché del system prompt; fuera de horario (excepto `KIOSK`/tótem), instruye a Clover para NO decir *"en breve"*, avisar cuándo vuelven los asesores y confirmar que dejó la consulta registrada. Los escalados sin IA (tope mensual, lista larga, error IA) y adjuntos no soportados en `chatwoot.service.ts` también adaptan su respuesta, y la nota interna en Chatwoot marca `🤖 Escalado por el bot (fuera de horario)` dejando la conversación en `open`.
  - `dto/chatbot.dto.ts`: soporte para `advisorSchedule` en `PATCH /chatbot/config`.
- **Web (`apps/web/src/app/(dashboard)/chatbot/config/page.tsx`):** nueva tarjeta **"Horario de asesores (escalado en chat)"** con toggle de activación, botón rápido *"Aplicar Lun–Sáb 8:00 am – 5:00 pm"*, configuración día por día (Lunes a Domingo) y mensaje personalizado opcional fuera de horario.
- **Permiso `store` (Tienda online / `/store/orders`) asignable por rol y por usuario (`Módulos extra`):**
  - Agregado `{ key: 'store', label: 'Tienda online (pedidos online)' }` en `apps/web/src/lib/module-groups.ts` (fuente única para **Permisos por rol** y **Usuarios → Módulos extra**; el backend `VALID_MODULES`, `ModuleGuard`, `OnlineOrdersController`, push y `OnlineOrdersAlert` ya soportaban `'store'`).
  - `/store/personalizacion` marcado `adminOnly: true` en `sidebar.tsx` y restringido a `ADMIN` en `middleware.ts` (sus endpoints `store-banners` y `store-settings/payment` son solo ADMIN), para que usuarios con `'store'` solo accedan a `/store/orders`. Sin cambios de BD.
- **Análisis de inventario (`/purchases/analysis`):** agregado botón compacto **`Excel`** junto a **`Agotados / por agotarse (N)`** en la pestaña ABC (`apps/web/src/app/(dashboard)/purchases/analysis/page.tsx` + `supplierRef` en `getAbcClassification` de `inventory-analysis.service.ts`) que exporta esos artículos urgentes (respetando el filtro de clase activo) en hoja plana con **autofiltro**, columnas **`Clase`**, **`Urgencia`**, `Código`, **`Ref. proveedor`**, `Producto`, `Categoría`, `Stock`, `Mínimo`, `Cobertura (días)`, `Venta diaria`, `Uds. vendidas`, `Ventas USD`, `% total`, `Costo USD`, `Precio detal USD` y `Margen teórico (%)`. Sin cambios de BD.
- **Intervenciones directas en producción hoy (solo datos, sin deploy):**
  - **Grande (`trinity_db`):** corregida factura de compra `FC-00998` (serie `NEC` no fiscal, 1 ítem `FER12729` cant. 12, desc. 21%): costo `$0 → $9.292` (neto `$7.34068`), factura y CxP `PENDING` → `$88.09` (`Bs 81.268,64`), movimiento de stock → `$7.34068`, producto `FER12729` → costo `$7.34068`, detal `$14.61`, mayor `$12.26` (con sello `PURCHASE` en bitácora). Respaldo `/root/backups/fc-00998-antes-20261127.json`.
  - **Aceros (`aceros_db`):** `CXP/26-000161` (`CESTATICKET SERVICES C.A.`, factura `4444035`): `Payable.serieProveedor` y sus 3 filas de `PurchaseBookEntry.supplierSerie` actualizados a `'A'`. Respaldo `/root/backups/aceros-cxp161-antes-20261127.json`.

## 💳 Conciliación Cashea: script unificado + 34 recibos borrador en Total y Total Turén (2026-11-27, Sesión 197) — ✅ SCRIPT EN REPO + DATOS APLICADOS EN `total` Y `totalturen`
- **Script permanente:** `scripts/conciliar-cashea.cjs` (documentado también en `CLAUDE.md` para uso recurrente desde ambas PCs).
  - Un solo script con **2 modos**: (1) Cashea + Banco (cruza `Referencia`, `Monto Bs` y `Fecha` exacta; cualquier diferencia va al Excel de incidencias) y (2) 1 solo Excel ya validado.
  - Mapeo automático de `Sucursal` (`Total Acarigua` → `total`, `Total Turen` → `totalturen`), consolidación de múltiples pagos de una misma `Orden` en el mismo día en 1 sola línea, tasa BCV exacta desde `ExchangeRate` de Trinity, control de saldo acumulado entre fechas + borradores existentes (`YA_EN_BORRADOR`), tolerancia de redondeo \$0,01, creación atómica de recibos en **BORRADOR (`DRAFT`)** (1 por fecha, solo con `--apply`, con `pg_advisory_xact_lock` y `createdAt` escalonado) y generación de Excel de incidencias (`Resumen`, `Incidencias`, `Cruzados OK`, `Solo en Banco`) en `reportes-cashea/` (agregado a `.gitignore`).
- **Corrida real 01-11-2026 al 17-11-2026 (BNC ***8547 + Cashea Total Acarigua y Turén):**
  - **`total` (`total_db`):** **17 recibos `DRAFT`** creados (`RCB-0398` al `RCB-0414`, 232 CxC, **\$5.678,99**, creador Diego Hernandez) + **10 incidencias** (2 `FECHA_DIFERENTE_BANCO`, 1 `YA_PAGADO_EN_SISTEMA`, 7 `MONTO_SUPERA_SALDO`) + 27 movimientos solo en banco.
  - **`totalturen` (`totalturen_db`):** **17 recibos `DRAFT`** creados (`RCB-0165` al `RCB-0181`, 71 CxC, **\$1.651,75**, creador Diego Hernandez) · **0 incidencias**.
- **Corrida real Recompras y Factoring 05-06-2026 al 01-11-2026 (Modo 2 multi-empresa sin `Sucursal`, con `--ajustar-al-saldo`, 2026-11-28):**
  - Mejorado `scripts/conciliar-cashea.cjs` para soportar columna `Total factoring`, enrutamiento automático multi-empresa (`--empresa total,totalturen`), y opción `--ajustar-al-saldo` (con registro en columna `Observación` de `Cruzados OK`).
  - **`total` (`total_db`):** **57 recibos `DRAFT`** creados (`RCB-0416` al `RCB-0472`, 116 CxC, **\$4.585,22**, incluye 50 ajustadas al saldo pendiente) + 21 `YA_PAGADO_EN_SISTEMA`.
  - **`totalturen` (`totalturen_db`):** **15 recibos `DRAFT`** creados (`RCB-0182` al `RCB-0196`, 18 CxC, **\$912,23**, incluye 5 ajustadas al saldo pendiente) · **0 incidencias**.
  - Sin empresa (`NO_ENCONTRADO_EN_SISTEMA`): 218 (217 pre-Trinity jun–ago 2026 + 1 de Trinity: `NE-26-00003644` con `ref="00003643 "` en vez de `226580663`). Reporte en `reportes-cashea/incidencias-cashea-total-totalturen-factoring-APLICADO-2026-06-05_a_2026-11-01.xlsx`.
- **Corrida real Recompras y Factoring 04-09-2026 al 01-11-2026 en `chica` (`trebol_db`, Modo 2 con `--ajustar-al-saldo`, 2026-11-28):**
  - **51 recibos `DRAFT`** creados (`RCB-0244` al `RCB-0294`, 149 CxC, **\$4.505,99**, creador Diego Hernandez; incluye 2 ajustadas al saldo pendiente por diferencia de \$0,02 y \$0,04) + 1 incidencia (`YA_PAGADO_EN_SISTEMA`: `VTA-26-00000778`). Reporte en `reportes-cashea/incidencias-cashea-chica-factoring-APLICADO-2026-09-04_a_2026-11-01.xlsx`.
- **Corrida real Cashea + Bancaribe 13-11-2026 al 25-11-2026 en `grande` (`trinity_db`, Modo 1 con `--tolerar-fecha-banco 3 --ajustar-al-saldo`, 2026-11-28):**
  - Mejorado `scripts/conciliar-cashea.cjs` para bancos sin encabezados (**Bancaribe**: Col A Fecha, Col B Ref con prefijos `94`/`310`, Col C Tipo, Col D Bs), `--tolerar-fecha-banco <N>` y `--fecha-recibo <cashea|banco>`.
  - **13 recibos `DRAFT`** creados (`RCB-1681` al `RCB-1693`, 634 CxC, **\$16.909,93**, creador Diego Hernandez; 670/670 validados en Bancaribe, 77 cuotas finales ajustadas al saldo por \$4,92 total) + 11 `YA_PAGADO_EN_SISTEMA` + 14 movimientos solo en Bancaribe. Reporte en `reportes-cashea/incidencias-cashea-grande-APLICADO-2026-11-13_a_2026-11-25.xlsx`.

## 🃏 Chatbot web (tarjetas) + Tótem (carrusel continuo hasta 12 productos y vista ampliada) + Banners de marcas y `/ofertas` (2026-11-26, Sesión 196) — ✅ DESPLEGADO EN LAS 7 EMPRESAS (grande 2026-11-26 `dae187cb`; las otras 6 el 2026-11-28 `96640598`)
- **Chat web — tarjetas interactivas (`apps/api/src/modules/chatbot/`):**
  - `chatwoot-helpers.ts`: nuevos helpers puros `buildStoreProductSlug` / `buildStoreProductUrl` (URL directa `/productos/<slug>` idéntica a `store-export.builder.ts`), `collectWebCandidateProducts` (combina y deduplica `productImages` + `pickMentionedProducts` hasta 4 productos, con costo \$0 extra de IA), `buildChatwootProductCards` (payload `content_type: 'cards'` con foto `media_url`, nombre, precio BCV + disponibilidad y botón `"Ver en la tienda"` → `/productos/<slug>`) y `appendWebProductLinks` (respaldo de enlace directo en texto para productos publicados sin foto).
  - `chatwoot.service.ts`: en canal `WEB`, valida los productos cotizados contra Prisma (`isActive: true, showInStore: true, saleBlocked: false, priceDetal > 0`), evita duplicar la foto del adjunto cuando el producto ya se envía en tarjeta interactiva, envía las tarjetas vía `POST /messages` (`content_type: 'cards'`, `Authorization: Bearer`) con texto legible de respaldo para el panel de asesores y fallback automático a mensaje de texto si Chatwoot rechaza la tarjeta. Los canales WhatsApp/Instagram/Facebook quedan intactos.
  - `chatwoot.check.ts`: ampliado con pruebas unitarias de slugs, URLs directas, deduplicación/tope de 4 candidatos, tarjetas simples/múltiples y respaldo de productos sin foto.
- **Tótem Clover — carrusel horizontal continuo lento + modal ampliado:**
  - **API (`kiosk.ts`, `chatbot-tools.service.ts`, `chatbot.service.ts`, `kiosk.check.ts`):** `buscar_productos` devuelve hasta **12 resultados** solo en canal `KIOSK` (`MAX_KIOSK_CARDS = 12`); nuevo `pickKioskProducts()` pone primero los productos que Clover nombró en voz alta (misma voz corta de 3 opciones, con mención breve de ver más en pantalla) y agrega a continuación el resto de productos **disponibles** de esas mismas búsquedas (hasta 12), resolviendo todas las URLs de foto en una sola consulta `productImageUrls()`.
  - **Web (`apps/web/src/app/(kiosk)/totem/product-carousel.tsx` + `page.tsx`):** nuevo componente `ProductCarousel` horizontal con deslizamiento automático continuo lento (`~34 px/s` vía `requestAnimationFrame` con acumulador sub-píxel para fluidez en Android Chrome), altura fija responsiva en imagen (`dvh` + `absolute inset-0 object-contain` para que ninguna foto estire la tarjeta), pausa inmediata al tocar/arrastrar (retoma a los 5 s), degradados laterales + pista *"Desliza o toca uno"* + barra de progreso discreta, y **modal ampliado** al tocar cualquier tarjeta (foto grande, disponibilidad, código, nombre completo y precio BCV; mantiene pausado el auto-scroll y el modo espera mientras está abierto).
- **Tienda online — banners panorámicos por marca + nuevo banner `/ofertas` + delivery + fix UTF-8 Chatwoot:**
  - **Chatwoot (`159.203.109.57`, ✅ EN VIVO):** corregida codificación UTF-8 en `channel_web_widgets.pre_chat_form_options` (`¡Hola! Déjanos tu nombre y teléfono/WhatsApp para atenderte mejor.`, `Teléfono / WhatsApp`, `Correo electrónico`).
  - **Delivery en checkout (`trebol-shop` `222e967`, ✅ EN VIVO en Vercel):** activada opción **Delivery** con dirección obligatoria en `CheckoutClient.tsx` y reenvío de `address` en `/api/orders`.
  - **Banners de marca en Trinity (`Brand.bannerKey`, migración `20261126120000_brand_banner_key` + `deploy/fix-schema.sql`, ✅ desplegado en la grande):** nuevos endpoints `POST/DELETE /brands/:id/banner` (`processBannerImage` WebP en Spaces), export de `banner` en `meta.json` (`store-export.service.ts` / `store-export.builder.ts`) y cargador panorámico en `/catalog/brands/[id]`.
  - **Tienda (`trebol-shop` `92335ad`, ✅ EN VIVO en Vercel):** soporte de `brand.banner` en `/marcas/[slug]` (`object-left sm:object-right`, texto blanco automático, `unoptimized`, sin oscurecer el lado derecho en escritorio) + nuevo banner en `/ofertas` (`public/images/ofertas-banner.webp`, 1440×224 `nearLossless` desde `fondo-oferta.png`).
- **Verificado en local:** `node apps/api/src/modules/chatbot/chatwoot.check.ts`, `node apps/api/src/modules/chatbot/kiosk.check.ts`, `tsc --noEmit` (API + Web), `nest build` y `next build` (`trebol-shop`) con 0 errores.

## 🤖 Chatbot Fase 3: Chatwoot en producción + conector Trinity antiráfagas (2026-11-25, Sesión 195) — ✅ DESPLEGADO EN LA GRANDE (2026-11-25 20:45 Caracas, `0085825b`; falta en las otras 6)
- **Infraestructura Chatwoot (`159.203.109.57`, DigitalOcean NYC3, 4 GB RAM / 2 vCPU, Ubuntu 24.04):**
  - Instalado **Chatwoot Community Edition `v4.20.1`** (`chatwoot/chatwoot:latest-ce`) + `pgvector/pgvector:pg16` + `redis:7-alpine` + `caddy:2-alpine` (HTTPS automático Let's Encrypt) en **`https://chat.ferreteriaeltrebol.com`**.
  - Swap 2 GB, UFW (22/80/443), respaldo diario PostgreSQL 11:30 PM Caracas (`/root/backups/chatwoot/`, 14 días), `ENABLE_ACCOUNT_SIGNUP=false` (registro público bloqueado).
  - Cuenta `Inversiones el trebol` (ID 1), admin Diego Hernandez + asesor **Wilbaldo Zabaleta** (`wilbaldoz09@gmail.com`, activo), bandeja web **`Tienda online`** (ID 1, `Channel::WebWidget`, formulario previo Nombre + Teléfono activado, `continuity_via_email=false` y `enable_email_collect=false` para no pedir correo), Agent Bot **`Clover`** (ID 1) + Account Webhook (`conversation_status_changed`, `message_created`) apuntando a `https://api.inversiones.eltrebol.app/chatbot/chatwoot/webhook`.
  - Variables `CHATWOOT_URL`, `CHATWOOT_BOT_TOKEN`, `CHATWOOT_WEBHOOK_SECRET`, `STORE_URL=https://ferreteriaeltrebol.com` y `CORS_ORIGIN` (+ `ferreteriaeltrebol.com` y `www.ferreteriaeltrebol.com`) en `/opt/Trinity/apps/api/.env` de la grande (respaldo `.env.bak-chatwoot-202611252046`).
  - **Fix `401` con Chatwoot `4.20.1` (`0085825b`):** Puma filtra cabeceras con guion bajo (`api_access_token`); cambiado cliente de Trinity a `Authorization: Bearer` + regla de compatibilidad en `Caddyfile`. Probado en vivo desde `https://ferreteriaeltrebol.com` — Clover respondiendo OK.
- **Tienda online (`trebol-shop` `bc90edc`, publicado en Vercel):** `ChatwootWidget` (`8fhDCF1ZCFPRJePJSQVyR7L5`), nueva página `/privacidad` (+ enlace en footer) y `metadataBase: https://ferreteriaeltrebol.com`.
- **Meta & dominio tienda:** `ferreteriaeltrebol.com` conectado en Namecheap + Vercel, verificado vía TXT en Meta Business (`1119502271246611`), app `Clover` (`1681422680304278`) con WhatsApp, verificación empresarial de `INVERSIONES EL TREBOL 2017, CA.` enviada (**en revisión**). Delivery y Garantías cargados en Trinity → Chatbot → Configuración.
- **Conector Chatwoot ↔ Trinity (API, sin migración de BD):**
  - `apps/api/src/modules/chatbot/chatwoot-helpers.ts`: mapeo de canales (`WEB`, `WHATSAPP`, `INSTAGRAM`, `FACEBOOK`), parseo de webhooks, protección SSRF en adjuntos, partición ≤ 980 caracteres para Instagram, enlace al producto en `ferreteriaeltrebol.com/productos?q=...` en chat web y horario humano opcional en Caracas (`CHATWOOT_WA_HUMAN_HOURS`).
  - `apps/api/src/modules/chatbot/chatwoot-queue.ts`: cola antiráfagas (`4.5 s` web / `8 s` redes) + bloqueo serial por conversación + `epoch` de cancelación inmediata si un asesor interviene durante un turno.
  - `apps/api/src/modules/chatbot/chatwoot.service.ts` + `chatwoot-webhook.controller.ts` (`POST /chatbot/chatwoot/webhook`, validado en tiempo constante con `CHATWOOT_WEBHOOK_SECRET`, deduplicación por `messageId`): foto + texto como pie de foto, descarga de fotos del cliente, escalada automática de notas de voz/archivos, nota privada interna + `toggle_status: open` al escalar o si el bot está apagado en Trinity.
- **Web:** `/chatbot/conversations` (`conversations/page.tsx`) ahora muestra etiquetas legibles (`Tienda web`, `WhatsApp`, `Instagram`, `Facebook`, `Tótem`) junto al nombre del contacto.
- **Verificado en local:** `node apps/api/src/modules/chatbot/chatwoot.check.ts` (9 pruebas OK), `nest build` (API) y `tsc --noEmit` (API + Web) con 0 errores.
- **Intervenciones directas en producción (solo datos, 2026-11-25):**
  - **Grande (`trinity_db`):** factura de compra `FC-00942` (\$1.739,87, no fiscal) y su CxP pendiente (`cmwv1g4lg0h99gpbmw7ao7p96`) cambiadas de proveedor `INVERSIONES FERREMED` (`sg33`) → **`INVERSIONES LA FUENTE, C.A.`** (`sg4`).
  - **Total (`total_db`):** 6 facturas de venta (`NE-26-00006055`, `6057`, `6059`, `6061`, `6067`, `6071`) cambiadas de vendedor `VEN-001` (Jonathan Segovia) → **`VEN-004` (Eylin Hernandez)**.

## 🍀 Chatbot y Tótem: nuevo avatar oficial de Clover (2026-11-24, Sesión 194) — ✅ DESPLEGADO EN LA GRANDE (2026-11-25 20:24 Caracas, `93af5c54`; falta en las otras 6)
- **Assets:** extraído fotograma de alta resolución del video oficial de Clover (gorra verde con trébol blanco, polo verde con `CLOVER` e `INVERSIONES EL TREBOL`, cinturón de herramientas), recortado con canal alfa sin logos de marcas de fondo y compuesto sobre el degradado azul marino del tótem (`#1e4b8f` → `#0d2550` → `#06132b`).
  - `apps/web/public/clover/clover-v2.webp` (1088×1456, 153 KB — retrato principal con cache-busting para `/totem`)
  - `apps/web/public/clover/clover-avatar.webp` (512×512, 29 KB — encuadre rostro/hombros para avatares circulares)
  - `apps/web/public/clover/clover.png` (reemplazado por la nueva versión, 476 KB vs 1,9 MB anterior)
- **Web:**
  - `/totem` (`clover-avatar.tsx`): ahora carga `/clover/clover-v2.webp`.
  - `/totem` modo espera (`attract-loop.tsx`): CTA circular ahora usa `/clover/clover-avatar.webp`.
  - `/chatbot` ("Probar bot", `chatbot/page.tsx`): nuevo avatar de Clover en encabezado, estado vacío inicial, junto a cada respuesta del bot y en el indicador de escritura.
  - `/chatbot/conversations` (`chatbot/conversations/page.tsx`): avatar de Clover junto a los mensajes del bot en el panel lateral de detalle.
- **Verificado:** `tsc --noEmit` en `apps/web` con 0 errores. Puro frontend, sin cambios en API ni BD.

## 🔔 Tótem: llamados push a vendedores + auto-reanudación de video + voz natural IA (2026-11-22, Sesión 193) — ✅ DESPLEGADO EN LA GRANDE (2026-11-22 18:21 Caracas, `7656bdbf`; falta en las otras 6)
- **Llamados del tótem + Web Push (VAPID):**
  - Nuevo módulo global `apps/api/src/modules/push/` (`web-push`, tabla `PushSubscription`) y `TotemCallsController` / `TotemCallsService` (`/totem-calls/pending`, `/totem-calls/:id/attend`, `GET /totem/conversations/:id/status`). Migración `20261120120000_push_totem_calls` (con `IF NOT EXISTS`, espejada en `deploy/fix-schema.sql`).
  - Cuando un cliente pide vendedor en `/totem` (o el bot escala), se envía Web Push a todos los vendedores activos (rol `SELLER` o con ficha de Vendedor activa) con botón **"✋ Voy yo"**; el primero que toca gana (UPDATE atómico), a los demás se les reemplaza el aviso en silencio (`Lo atiende X`) y el tótem anuncia `"X ya va para allá"`. También avisa por push los pedidos nuevos de la tienda online (`PublicService.notifyNewOrder` para usuarios con módulo `store`).
  - **Web:** nueva pantalla `/llamados`, `TotemCallsAlert` en el sidebar (timbre + tarjeta flotante + invitación a activar push), `apps/web/src/lib/push.ts`, Service Worker `apps/web/public/sw.js` (maneja `push` y `notificationclick` con acción `attend-totem` renovando sesión si hace falta).
  - **Bugs corregidos en prueba real (PC + teléfono vía Cloudflare Tunnel):** `totem-calls-alert.tsx` no reseteaba `alive.current = true` al montar (React 18 Strict Mode mataba el polling/timbre/prompt) y `push.ts` ahora siempre espera `navigator.serviceWorker.ready`. Probado end-to-end PC↔teléfono con éxito.
  - **Nota de deploy:** agregar `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` y `VAPID_SUBJECT` al `.env` del servidor donde se active push; en las demás empresas queda inerte sin errores.
- **Diagnóstico real del video pausado en producción (`TotemDiag` 20–21 nov):**
  - El 20-11 (`Chrome 157`) el video corrió **256 veces seguidas (6 h 36 min)** con decodificación 100% por hardware (`ok/smooth/hw: true`) y 0 congelamientos → descartados decodificador, formato vertical, red y temperatura.
  - El 21-11 (`Chrome 158`, 11:15 y 11:17 AM Caracas) pasó a `paused: true` a los 10.3 s y 7.8 s con `bufferedEnd: 15.1`, `readyState: 4` y 0 cuadros perdidos (pausa externa de Android Audio Focus / Chrome).
  - **Arreglo en `attract-loop.tsx` (100% invisible):** manejador `onPause` inesperado que reporta `unexpected_pause` (con foco/visibilidad) y reanuda automáticamente en 200 ms (si vuelve a pausarse, sigue en silencio para no congelarse), más reanudación en `visibilitychange`.
- **Voz masculina natural IA para Clover (Gemini TTS):**
  - Nuevo `TotemTtsService` (`GET /totem/tts/voices`, `POST /totem/tts`) con `gemini-3.8-flash-lite-tts` (respaldo `gemini-2.5-flash-preview-tts`), `speechMetadata.style` (sin prefijos leídos en voz alta), conversión PCM→WAV defensiva y caché LRU en memoria (60 clips / 24 h). Sin `GEMINI_API_KEY` en `.env` queda inerte.
  - Proxy de Next (`api/proxy/[...path]/route.ts`): agregado `audio/` a respuestas binarias.
  - `use-voice.ts` y `/totem`: usa voz masculina **`Orus`** por defecto (con desbloqueo de `<audio>` en toque y respaldo automático en `speechSynthesis` local); el selector oculto (mantener 2 s **"Clover · Asistente El Trébol"**) permite probar y elegir entre 6 voces masculinas IA (`Orus`, `Charon`, `Fenrir`, `Puck`, `Alnilam`, `Enceladus`). Probado en local OK.
- **Verificado:** `tsc --noEmit` en API y Web con 0 errores.
- **Deploy 2026-11-22 (grande, `7656bdbf`):** configuradas llaves `VAPID_*` propias de producción + `GEMINI_API_KEY` en `/opt/Trinity/apps/api/.env` (respaldo `.env.bak-20261122`), migración `20261120120000_push_totem_calls` aplicada, API/Web 200, rutas `/push/public-key`, `/totem-calls/pending` y `/totem/tts/voices` respondiendo 401 sin sesión, `mayor` intacta (6d uptime). **Siguiente paso en tienda:** recargar `/totem` en el TV (para tomar el JS nuevo con auto-reanudación y voz `Orus`), y que cada vendedor active avisos en su teléfono/tablet en **Llamados del tótem** (`/llamados`).

## 🩺 Tótem: diagnóstico invisible del video congelado (2026-11-18, Sesión 192) — ✅ DESPLEGADO EN LA GRANDE (2026-11-18 20:41 Caracas, `fe8e3bfd`)
- **Síntoma 2026-11-18:** el video de presentación se volvió a **congelar**. Cargado 11:46, quitado a las 11:59 (Caracas). Ya era el video re-subido con la conversión nueva (subido 10:58 PM del 17-11, 10 min después del deploy de la Sesión 190) → lo de la Sesión 190 (un solo `<video>`, soltar decodificador) está bien, pero no bastó. La placa es **Android 10** (Chrome 157).
- **Sospecha principal (sin confirmar):** el decodificador por hardware de la placa solo acepta hasta 1920×1088 *horizontal*; el video vertical 1080×1906 caería a decodificación por software → se calienta y se congela. Solución si se confirma: guardar el video acostado (1920×1080) y girarlo con CSS.
- **Diagnóstico (nada visible en pantalla):** `totem-diagnostics.ts` manda a `POST /totem/diagnostics` (rol TOTEM; solo escribe una línea en el log del API con contexto `TotemDiag`, no toca BD). Eventos: `boot` (UA, RAM, núcleos, pantalla, red), `caps` (mediaCapabilities del video real vertical vs acostado vs 720p: `ok/smooth/hw`), `play` (por reproducción: cómo terminó `ended/touch/stall/error/timeout/switch/exit`, segundo, cuadros, perdidos, esperas, memoria), `stall` (no avanza 10 s; con readyState/buffer), `frozen` (el tiempo avanza pero no salen cuadros: solo se reporta), `error`, `heartbeat` (memoria cada 10 min). Tope 2000 eventos por carga.
- **Leer en el servidor:** `grep TotemDiag /root/.pm2/logs/trinity-api-out*.log`.
- **Probado en local** (Next dev + API simulada con puppeteer, con el video del usuario): reportes correctos, 0 texto visible, 0 errores de página, 1 solo `<video>`; con video cortado a la mitad reporta `error` code 4 y el bucle sigue. Arreglado de paso: el toque para salir se perdía (React suelta el ref antes del cleanup) → se registra en el mismo toque (`touch`).
- **Deploy 2026-11-18 (grande):** migración `notification_attachments` aplicada, `/totem/diagnostics` y `/notifications/:id/attachments` mapeadas (401 sin sesión), mayor intacta. **Siguiente paso (19-11):** recargar /totem en la placa (si no, sigue con el JS viejo), volver a subir el video de presentación (el anterior se borró), dejarlo correr y leer `grep TotemDiag /root/.pm2/logs/trinity-api-out*.log`.

## 📎 Notificaciones de RRHH con fotos y PDF (2026-11-18, Sesión 191) — ✅ DESPLEGADO SOLO EN LA GRANDE (`fe8e3bfd`; falta en las otras 6)
- **Pedido:** adjuntar invitaciones a eventos, afiches, etc. a las notificaciones de RRHH. **No son documentos privados** (el usuario lo aclaró: para eso usan otros canales), así que se usan URLs públicas de Spaces igual que los adjuntos de compras.
- **BD:** tabla `NotificationAttachment` (migración `20261118120000_notification_attachments`, con IF NOT EXISTS; probada 2 veces seguidas con ROLLBACK en `totalturen_db`). Un juego de archivos por notificación, no por destinatario. Se borra en cascada con la notificación.
- **API:** `POST /notifications/:id/attachments` (`{ file: dataURI, fileName }`) y `DELETE /notifications/:id/attachments/:attId` (ADMIN/RRHH/SUPERVISOR). Fotos → thumb + grande WebP; PDF tal cual (máx. 10 MB). Máx. 10 archivos por notificación. Los adjuntos vienen con `thumbUrl/fullUrl` en el detalle del emisor y en `me/inbox`; el listado trae `attachmentCount`.
- **Web:** en "Nueva notificación", botón "Adjuntar fotos o PDF" (varios a la vez, vista previa, quitar). La notificación se crea primero y luego se suben los archivos; si alguno falla se avisa y se puede agregar desde el detalle. En el detalle: sección Archivos con agregar/eliminar. En el listado, clip con la cantidad. En **Mi Perfil → Notificaciones**, el empleado ve las miniaturas (toca para zoom) y los PDF con su nombre. Componente compartido `components/notification-attachments.tsx`.
- **Verificado:** `tsc` de API y web sin errores. **Falta:** probar subida real en una empresa tras el deploy.

## 🛠️ Correcciones de datos por SQL (2026-11-16/17, pedidas por el usuario)
- **2026-11-18 · TotalTuren (`totalturen_db`):** usuario **fabiana bullones** (ADMIN, fabianabullones747@gmail.com) copiado desde `total_db` con la misma clave (md5 del hash igual) y `mustChangePassword=false`.
- **2026-11-18 · TotalTuren:** compra **FC-00039** tenía TAC451301 dos veces; la línea de cantidad 5 ($3,289044 neto) pasó a **TAC451301-1**: ítem, StockMovement (stockAfter 5) y existencias (TAC451301 9→4, TAC451301-1 0→5). Costos/precios recalculados como al procesar (brecha 20%): TAC451301 $2,661863 / detal 4,20 / mayor 5,30; TAC451301-1 $3,289044 / 6,55 / 6,55. Log de precios con referencia "FC-00039 (corrección línea)". Ojo: TAC451301 tiene ganancia detal 13,36% (edición manual previa del 17-11).
- **Total (`total_db`):** borradas las compras **FC-00142** ($307,89) y **FC-00144** ($43,35) (serie no fiscal, sin pagos) con sus CxP, ítems y movimientos; stock restado (productos con costo manual: costos/precios no cambiaron). Respaldo en `/root/backups/fc-00142-00144_2026-11-17/`.
- **Acerosmayor (`acerosmayor_db`):** compra **FC-00019** pasada de Almacén Principal a **Almacén San Rafael** (factura, 11 movimientos y existencias). San Rafael tiene `countsForSale=false`. Respaldo en `/root/backups/acerosmayor-fc-00019_2026-11-17/`.
- **Aceros (`aceros_db`):** retención IVA **20261100000232** (VENCEMENT C.A., emitida 13-11-2026, línea manual con CxP CXP/26-000145): factura `026267` → número real **`A025267`**. La CxP ya tenía `serieProveedor = 'A'` y el PDF imprime serie + número, así que se guardó `025267` (primer intento con `A025267` salía `AA025267`). Cambiado en `RetentionVoucherLine.supplierInvoiceNumber`, `Payable.documentNumber` y las 2 filas de `PurchaseBookEntry` (compra y retención). Control `00-00295467` sin tocar. **Ojo:** el número viejo tenía 6 donde el nuevo tiene 5 (`026267` → `025267`), tal como lo pidió el usuario.
- **Grande (`trinity_db`):** factura **NE3-26-00006479** (PAID, $6,94, 16-11-2026) no tenía vendedor → **MARKETING (VEN-006)** en `Invoice.sellerId`. No hay tabla de comisiones aparte.

## 📺 Tótem: el video de presentación se pausaba (2026-11-17, Sesión 190) — ⏳ SIN DESPLEGAR
- **Síntoma:** el video de presentación (15 s, 1088×1920 H.264 High, 4,7 Mbps) iba bien al principio y luego se trababa en el tótem (pantalla vertical tipo TV de 32" con placa Android y Chrome/PWA). El usuario lo quitó (hoy `TotemConfig.introMediaId` está vacío).
- **Causas probables (en código):** (1) se creaba un `<video>` nuevo en cada vuelta sin soltar el anterior → las placas de cartelera tienen pocos decodificadores y se agotan; (2) fondo desenfocado a pantalla completa y anuncio animado encima del video → GPU; (3) si se trababa, el bucle esperaba hasta 150 s; (4) H.264 High sin tope de bitrate y con solo 2 cuadros clave en 15 s.
- **Arreglo:** `attract-loop.tsx`: un solo `<video>` siempre montado (se le cambia el src; en imágenes se suelta con `removeAttribute(src)+load()`), vigilancia que salta el video si no avanza en 10 s (si es el único, lo reinicia), sin fondo desenfocado ni animación del anuncio sobre videos, `poster` con la miniatura, precalentado de la caché HTTP con `fetch(no-cors, force-cache)` en serie (Spaces no manda CORS; sirve con cache de 1 año). `totem-media.service.ts`: ffmpeg Main 4.0, CRF 22 con `-maxrate 5M -bufsize 10M`, `-g 60`, `-fpsmax 30` (no inventa cuadros), AAC 48 kHz, preset fast. Probado con el video del usuario en el servidor: Main 4.0, 1080×1906, 24 fps, cuadro clave cada 2,5 s, 7,3 MB, ~38 s de conversión.
- **Probado en local** (Chrome, 5 vueltas video↔producto): 1 solo `<video>`, 0 cuadros perdidos, sin re-descargas, video congelado saltado a los 11 s. Calidad medida vs original: SSIM 0,9925 / PSNR 45,7 dB (antes 0,9912 / 44,5). **Falta:** el usuario debe **volver a subir el video** (los ya subidos no se reconvierten). Pendiente saber el chip/RAM/Android de la placa del tótem.

## 📺 Tótem Clover: rol TOTEM + publicidad cuando no se usa (2026-11-16, Sesión 189) — ✅ DESPLEGADO EN LA GRANDE (2026-11-17, `704ce5ca`)
- **Pedido:** el TV táctil de 32" vertical (Android, Chrome) entra con su propio usuario directo a `/totem`, sin menú ni acceso a nada más; cuando nadie lo usa pasa el video de presentación de Clover y publicidad (fotos, videos y productos con precio en vivo), configurable en **Chatbot → Tótem** (permiso "Chatbot: configuración"). Solo la grande.
- **Acordado:** con sonido; presentación → anuncios → presentación…; producto con su foto del catálogo o una propia; precio solo en $ BCV; la sesión no se cierra sola; fechas inicio/fin por anuncio; mensaje "¡Toca la pantalla y pregúntale a Clover!"; videos comprimidos en el servidor (1080×1920, se borra el original); pestaña Archivos con total, vencidas y sin usar para borrar. **Descartado por el usuario:** indicador encendido/apagado, estadísticas, salida oculta.
- **Plan:** `docs/superpowers/plans/2026-11-16-totem-publicidad.md`. Detalle técnico en PROJECT.md (Sesión 189).
- **Bucket `trinity-inversiones` (grande + mayor) el 2026-11-16:** 520 MB en 22.455 archivos (incidencias 233 MB, productos 143 MB, compras 125 MB). El plan de Spaces trae 250 GB: el espacio no es problema.
- **Probado en local:** candado del rol (TOTEM: playlist 200; conversaciones de chatbot, productos y admin del tótem 403; mensaje en conversación ajena 403); subida por pedazos de imagen (→ WebP 1080×1920, 16 KB) y video horizontal 1920×1080 (→ 1080×608, ffmpeg); anuncios imagen/video/producto + uno vencido (marcado Vencido, no sale); TOTEM en `/dashboard` y `/settings/users` → `/totem`; modo espera a 1080×1920 con puppeteer (video → imagen → producto, el toque lo cierra). Los archivos de prueba se borraron del bucket.
- **Fix de paso:** la imagen de Clover (`/clover/clover.png`) daba 400 en el optimizador de next/image porque el middleware la mandaba al login (el optimizador no lleva cookies) → `/clover/` es ruta pública.
- **Deploy 2026-11-17 (solo la grande, `704ce5ca`):** ffmpeg 6.1.1 instalado con apt (148 paquetes nuevos, ninguno actualizado ni quitado; los 4 procesos PM2 siguieron en línea); migración aplicada; videos en calidad alta (CRF 22, pedido del usuario). Usuario **totem@trinity.com** (rol TOTEM, sin cambio de clave obligatorio; la clave la tiene el usuario): login OK, playlist 200, chatbot 403. La imagen de Clover ya carga en producción.
- **Pendiente (usuario):** iniciar sesión en el TV y permitir el micrófono; subir anuncios (el video de presentación es opcional: sin él pasan solo los anuncios); probar en el TV que los videos suenen y que la pantalla no se apague.

## 🚀 Deploy 2026-11-08 en las 7 (`039f1597`) — Sesiones 178 a 182
- **Orden:** chica → aceros → acerosmayor → mayor → Turen → Total → grande. Verificado en las 7: HEAD `039f1597`, web 200, `/health` ok, `/transfers/:id/pdf` y `/incidents/departments` responden 401 (ruta existe). Migraciones aplicadas: `online_order_delivered`, `purchase_return_status`, `incident_departments`, `product_deactivation_reason`, `chatbot_kiosk_channel`.
- **Lleva el tótem Clover (Sesión 181)** a las 7 (solo visible en `/totem` con permiso `chatbot`); el usuario pidió desplegar todo.
- **Chica:** `next build` de la web murió por memoria dentro de `deploy.sh` ("Build failed because of webpack errors", sin `.next`) y el script igual dijo "sin errores" → **web caída ~12 min**. Se recuperó corriendo a mano `cd /opt/Trinity/apps/web && NODE_OPTIONS=--max-old-space-size=1536 pnpm build` + `pm2 restart trinity-web`. El swap `/swapfile-deploy` seguía activo. **Próximo deploy en la chica: revisar que la web responda 200 al terminar, no fiarse del mensaje final.**
- **Pendiente de configurar en las otras 6 empresas (incidencias):** crear Auditoría/Infraestructura y sus tipos, y dar el módulo `incidents` a los auditores que correspondan.
- **Grande — departamento Auditoría configurado (2026-11-08, por SQL en `trinity_db`):**
  - `IncidentDepartment` id `incdept_auditoria`, **sin roles** (`roles = {}`): miembros asignados a mano con `User.incidentDepartmentId` → **DANA RIVAS, JOSE ALEXANDER RODRIGUEZ, RONALDO LINAREZ**. El usuario pidió dejar fuera a **Angelimar Diaz** y **MARKETING** (los dos tienen rol AUDITOR), por eso NO se usa el rol como membresía: un AUDITOR nuevo no entra solo, hay que agregarlo en Incidencias → Departamentos.
  - Módulo `incidents`: **NO está en el rol AUDITOR** (`RolePermission` sin cambios netos); se dio por usuario en `User.extraModules` solo a los 3 miembros.
  - **Seguridad ve las de Auditoría solo lectura:** `viewerDepartmentIds = {incdept_seguridad}` en Auditoría. Auditoría NO ve las de Seguridad.
  - Tipos de Auditoría: **"Mercancía dañada o vencida"** y **"Transferencia sin soporte"**. Otras ideas propuestas y aún no creadas: Faltante/Sobrante en conteo, Diferencia de caja, Precio mal cargado, Documento sin soporte, Incumplimiento de procedimiento, Recepción con diferencias, Despacho sin factura, Devolución/NC irregular, Pago mal registrado, Crédito fuera de política, Exhibición incompleta.
  - Infraestructura NO se creó en producción (solo existe en la BD local como muestra).

## 🚀 Deploy Sesión 186 — estado (2026-11-12)
- **Chica ✅ `92b2ad18`** (incluye Sesiones 184-186 y la migración `store_pago_movil`). El usuario lanzó por error 3 `deploy.sh` a la vez (3 `next build` en la misma `.next`, RAM casi llena): se mataron los 3 + 3 `jest-worker` huérfanos y se relanzó UNO con `NODE_OPTIONS=--max-old-space-size=1536 nohup bash deploy.sh > /root/deploy-20261112.log`. Verificado: `BUILD_ID` nuevo, web 200, API /health 200.
- **Grande ✅ y Mayor ✅ `92b2ad18`** (desplegadas por el usuario ~8:25-8:35 pm; verificado: builds nuevos, web+API 200, migración `store_pago_movil` aplicada en `trebolmayor_db`).
- ~~Pendientes: total, totalturen, aceros, acerosmayor~~ → desplegadas el 2026-11-13 con `a816504c` (ver Deploy Sesión 187).

## 🐛 Compras → Cargar con IA fallaba en facturas largas (2026-11-14, Sesión 188) — ⏳ SIN DESPLEGAR
- **Síntoma:** "La IA no devolvió un JSON válido tras 3 intentos (respuesta no-JSON o truncada (finish_reason=length))" con la factura ILUMINAK S32456 (106 líneas, 3-4 páginas). En el log de la grande se repetía todo el 14-11.
- **Causa:** `max_tokens: 8000` en `llm-extraction.service.ts`. El JSON de 106 líneas pide ~8.800 tokens (~80/línea), así que se cortaba siempre; reintentar no ayudaba. Probado directo contra OpenRouter desde el servidor con el PDF: 8000 → `length`; 32000 → `stop`, 106 líneas, ~32 s, ~USD 0,02.
- **Arreglo:** `max_tokens: 32000` (Gemini 2.5 Flash admite 65k; se cobra solo lo generado).
- **Deploy 2026-11-15:** las 7 en paralelo por servidor (chica · grande→mayor · total→totalturen · aceros→acerosmayor), scripts sin errores, `max_tokens: 32000` verificado en el `dist` de las 7, webs respondiendo. Verificado además con el prompt real: ambos PDFs ILUMINAK salen con 106 líneas idénticas al PDF (código, cantidad, precio, 15 % desc.).
- **Correcciones por BD en la grande ese día (sin código):** FC-00878 línea HRRLIV00109→HRRLIV00012 (135 u, stock/movimiento/costo; respaldo en tablas `bk_fc00878_*`), FC-00873 N. factura proveedor TR00001→63083.

## 🚀 Deploy Sesión 187 — ✅ LAS 7 EMPRESAS (2026-11-13 noche, `a816504c`)
- chica, grande, mayor, total, totalturen, aceros y acerosmayor: scripts sin errores, HEAD `a816504c`, web y API 200, columna `isExtraConcept` en las 7 BD (migración `20261113120000_islr_extra_concept`). Chica con `NODE_OPTIONS=--max-old-space-size=1536` y swap activo: BUILD_ID y dist nuevos.
- Total, totalturen, aceros y acerosmayor estaban en `1cd39845`: con este deploy recibieron también todo lo de las Sesiones 184-186 (incluida la migración `store_pago_movil`). **Desde aquí, TODO `main` hasta `a816504c` está en las 7**: cualquier "SIN DESPLEGAR" de secciones viejas más abajo quedó obsoleto.
- Hecho en paralelo por servidor (chica · aceros→acerosmayor · totalturen→total · mayor→grande); ~6 min en total.

## ✨ Análisis de inventario: ver agotados / por agotarse (2026-11-13, Sesión 187) — ✅ DESPLEGADO
- **Pedido:** en `/purchases/analysis` poder ver los productos que rotan (ej. clase A) y están agotados o por agotarse, para comprarlos a tiempo. **El usuario pidió mantener el orden de siempre** (ABC por ventas, rotación por días de inventario, sugerencias por monto del proveedor): se probó ordenar por urgencia y bloque "Comprar ya", y se revirtió a pedido.
- **Causa de fondo:** la sugerencia de compra usaba `stock <= minStock`, pero solo 32 de 7.322 productos (grande local) tienen mínimo → salía todo lo que estaba en 0 aunque no se vendiera, y los que se estaban acabando no salían.
- **Ahora:** urgencia por COBERTURA = stock ÷ venta diaria del período: Agotado (stock ≤ 0 y se vende), Crítico (≤ 7 días), Bajo (≤ 15 días o bajo su mínimo). Si estuvo agotado todo el período, la venta diaria se toma de los últimos 180 días (marcado con *). Constantes en `inventory-analysis.service.ts`. Productos desactivados y servicios no se marcan.
- **Pantalla:** ABC con columna Cobertura + etiqueta y botón **"Agotados / por agotarse (N)"**; Rotación con etiqueta y clase; Sugerencias solo con productos que rotan y se acaban, con clase/urgencia/vta-día, filtro por clase y "N agotados" por proveedor; sugerido = venta diaria × 30 − stock (antes no restaba el stock). Tarjeta "Agotados / por agotarse". Excel/PDF con clase y urgencia.
- **Efecto colateral:** el Resumen gerencial de inventario ("Bajo mínimo / quiebre") usa la misma alerta → cuenta productos que rotan y se acaban, no todo lo que está en 0.
- **Rendimiento:** el resumen calculaba el ABC dos veces (17 s → 8 s en local); el export reusa el ABC.

## ✨ Retención ISLR con varios conceptos en un comprobante (2026-11-13, Sesión 187) — ✅ DESPLEGADO
- **Pedido:** como Wensoft (comprobante Nº 10 de CESTATICKET: factura 4330400, "contratistas PJD" 2% sobre Bs 3.744,58 = 74,89 + "fletes PJD" 3% sobre Bs 1.188,75 = 35,66, total 110,55). En Wensoft se hacen 2 retenciones con el mismo correlativo; aquí es un solo comprobante con varias líneas.
- **Cómo se usa:** Compras > Retenciones ISLR > detalle > **"Agregar concepto"**: se elige la factura (si hay varias), el concepto y la base imponible en Bs, y se calcula base × %base × %ret − sustraendo (solo P.N. residente). La papelera quita el concepto; el de la factura no se puede quitar.
- **Reglas acordadas con el usuario:** el concepto pertenece a la MISMA factura (se descuenta junto con la CxP en el recibo, porque se aplica el total del comprobante); la suma de bases es libre (no se valida contra la factura); la base va en Bs (USD = Bs / tasa de la factura); editable si está PENDIENTE o EMITIDO sin estar en un recibo (los de la CxP nacen emitidos).
- **Técnico:** campo `IslrRetentionVoucherLine.isExtraConcept` (migración `20261113120000_islr_extra_concept` + `fix-schema.sql`). Libro de compras: una fila ISLR por factura con la suma de sus conceptos (también al emitir). PDF: la fila adicional sale debajo de su factura, solo con concepto y montos. El total ya decía "Total retenido".
- **Accesos al botón:** detalle del comprobante; en la lista `/purchases/islr-retentions` un icono por fila y un botón en el modal del ojo (llevan al detalle con `?concepto=1`, que abre el modal solo); y desde la CxP un enlace "Retención ISLR N (…) · ver / agregar concepto" (`payables.findOne` ahora incluye `islrRetentionVoucherLines`).
- **Probado en local (grande_db):** CxP CXP/26-000467 (base 16% Bs 3.744,58 + exento 1.188,75 = 5.532,46) → ISLR Nº 82 con 74,89; + fletes 3% sobre 1.188,75 = 35,66 → total **110,55** y una sola fila del libro con 110,55. Igual al comprobante 10 de Wensoft.
- **Arreglos de paso:** (1) buscador de proveedores de Nueva CxP ignora guiones/puntos/espacios ("003274445" encuentra "J-00327444-5"). (2) 4 pantallas pedían `/api/proxy/company-config` (404 desde la Sesión 31) en vez de `/api/proxy/config`: Nueva CxP, Nueva CxC, Nueva retención IVA y Nueva retención ISLR. Usaban siempre 75% / UT 43 por defecto.
- **Desplegado** en las 7 (ver Deploy Sesión 187).

## 🐛 Eliminar una CxP dejaba huérfana su retención ISLR (2026-11-12, Sesión 186) — ✅ DESPLEGADO (las 7, 2026-11-13)
- **Total:** comprobantes ISLR 48 y 49 (CESTATICKET, factura 4439451, Bs 732,60 c/u) quedaron sin CxP ni línea en el libro y gastaron los números. El usuario pidió borrarlos y reusar los números → borrados por SQL en `total_db`, `islrRetentionNextNumber` 50 → 48.
- **Causa:** `payables.service.remove()` borraba el comprobante de IVA de la CxP pero no el de ISLR (la línea quedaba con `payableId = NULL`, y `purchaseBookEntry.deleteMany({payableId})` se llevaba la línea del libro).
- **Fix:** `remove()` ahora borra el comprobante ISLR creado con la CxP (si todas sus líneas son de esa CxP) con su línea del libro, y devuelve el correlativo si eran los últimos. Si el comprobante tiene líneas de otras facturas, quita solo la línea y recalcula el total. Si la retención ya está aplicada en un recibo, no deja eliminar la CxP. Probado en `grande_test` (2 CxP con ISLR: contador 84 → 83 → 82, sin comprobantes ni libro huérfanos).
- **Grande, mismo día:** se borró a pedido el ISLR Nº 85 (CESTATICKET, CXP/26-000485, Bs 122,10) y el contador volvió a 85. Ese sí estaba ligado a su CxP.
- **NE3-26-00006237 (grande):** pago CASHEA partido en 2 (49,90 + 21,39, misma ref.) unido en 1 de $71,29: Payment, CashLedgerEntry y CxC Cashea (una borrada, sin recibos).

## 🐛 Facturas a crédito: el papel decía 30 días y en el sistema vencían el mismo día (2026-11-12, Sesión 186) — ✅ DESPLEGADO (las 7, 2026-11-13)
- Caso: VF4-26-00000486 y VF4-26-00000499 (CONSTRUCTORA MENECON, CLI-007740). Se guardaron con `creditDays = 0`: al facturar el cliente tenía 0 días fijos (administración le puso 15 después, a las 2:10 pm), y con 0 días fijos el POS deja la casilla en 0 para que el cajero los escriba. El cajero no los escribió.
- **Bug:** `fiscal-printer.ts` imprimía `invoice.creditDays || 30` → con 0 días el papel decía "30 dias" mientras la CxC vencía ese mismo día. Ahora imprime los días reales (`?? 0`).
- No se bloquea el crédito a 0 días: desde agosto hay ~416 facturas a crédito con 0 días y 212 se cobraron el mismo día (se usa a propósito).
- **Datos (por SQL en `trinity_db`, pedido del usuario):** las 3 abiertas con 0 días (VF4-486, VF4-499, VF5-26-00000470 de APROSCELLO) → primero 30 días (como el papel) y luego, a pedido del usuario, **15 días** (los de la ficha de MENECON): factura y CxC vencen el 27-11-2026. APROSCELLO tiene 0 días en su ficha pero también quedó en 15.

## 🐛 Tótem Clover en iPhone: solo funcionaba la 1ra búsqueda y no hablaba (2026-11-12, Sesión 186) — ✅ DESPLEGADO (las 7, 2026-11-13)
- Reporte del usuario: en un iPhone el tótem busca la primera vez, después el botón no hace nada y Clover nunca habla. Sin iPhone para reproducir; causas conocidas de WebKit (Safari y Chrome de iOS):
  1. **Reusar el mismo `webkitSpeechRecognition`:** el 2do `start()` no graba ni dispara `onend` → `stopListening()` nunca resolvía y el botón quedaba en "Buscando…" (deshabilitado). Ahora se crea un reconocedor nuevo en cada pulsación, se ignoran avisos de reconocedores viejos, se maneja `onerror` y hay respaldo de 1,5 s si `onend` no llega.
  2. **La voz solo suena si el primer `speak()` ocurre dentro de un toque:** la respuesta llega tras un `fetch` y iOS la descartaba. `unlockSpeech()` dice una frase muda (volumen 0) al presionar el botón o "Llamar a un vendedor". `speak()` llama `resume()` y tiene respaldo por tiempo si `onend` no llega.
  3. Botón con `select-none` + `-webkit-touch-callout: none` para que la pulsación larga no abra el menú de iOS.
- Archivos: `app/(kiosk)/totem/use-voice.ts`, `page.tsx`. `tsc` OK. **Falta probarlo en el iPhone después del deploy.**

## ✨ Compras → Cargar con IA: crear los artículos que no existen (2026-11-11, Sesión 185) — ✅ DESPLEGADO (las 7, 2026-11-13)
- En la revisión, cada línea sin producto tiene "Crear producto nuevo" (formulario prellenado: nombre, Ref. proveedor, costo USD; se elige categoría, marca e IVA) y arriba "Crear los N sin producto" en lote. Usa `POST /products` (código por categoría, precios con la ganancia por defecto).
- **Probado en local (copia `grande_test`) con factura Iluminak S33422 (62 líneas, Odoo):** lectura 62/62 correcta; "Crear los 62" → ELE14096.. con Ref. proveedor limpia, costo neto del 30% y precios con 43%/20%; subtotal cuadra 234,48 vs 234,49; carga al formulario OK.
- **Fixes salidos de la prueba:** (1) la IA tomaba el RIF del CLIENTE (El Trébol) como RIF del proveedor y emparejaba "CABLE CLOVER INVERSIONES EL TREBOL"/"EL TREBOL MAYORISTA" → prompt aclara emisor vs cliente + `purchase-ai.service` descarta el RIF si es el de `CompanyConfig.rif`; el modal muestra el nombre del proveedor emparejado. (2) Códigos `[HYVZ10WR]` → se quitan corchetes (prompt + `tryParse`). (3) Las sugerencias por nombre ya NO se asignan ni marcan solas (las 10 de esta factura eran incorrectas): se muestran como "¿Es alguno de estos?" para elegir con un clic.
- La clave de OpenRouter ya está puesta en la grande (2026-11-11, `/opt/Trinity/apps/api/.env`, respaldo `.env.bak-20261111205659`), así que el botón ya lee facturas allí.

## 🏖️ Nómina: empleados en Vacaciones no entran en las corridas (2026-11-11, Sesión 185) — ✅ DESPLEGADO (las 7, 2026-11-13)
- `PAYROLL_RUN_EXCLUDED_STATUSES = ['VACATION']` en `employee-status.ts`; `payroll-runs.service.ts` lo filtra (`status notIn`) al **crear** la corrida y en **sincronizar empleados**. `isActive` NO cambia (siguen como empleados activos en listados/notificaciones). Corridas ya creadas no se tocan: si alguien ya estaba en un borrador, se quita a mano.
- Web (Empleados → cambiar estado): el aviso de Vacaciones ahora dice que no entrará en las corridas.

## 🛒 Tienda online: Pago Móvil desde Trinity + dos formas de pago en el checkout (2026-11-10, Sesión 184) — ✅ DESPLEGADO (las 7, 2026-11-13; tienda ya publicada)
- **Trinity:** `CompanyConfig.storePagoMovilBank/Rif/Phone` (migración `20261110120000_store_pago_movil` + `fix-schema.sql`). `GET/PATCH /store-settings/payment` (ADMIN, `StorePaymentController` en store-customization; al guardar dispara `scheduleExport`). `store-export` publica `meta.payment = { pagoMovil: {bank,rif,phone} | null }` (null si falta alguno de los tres). Web: sección "Pago Móvil" en Tienda > Personalización.
- **Tienda (trebol-shop `80613c8`, ya en Vercel):** checkout con "¿Cómo quieres pagar?": **Pagar ahora** (muestra banco/RIF/teléfono/monto Bs con copiar; referencia y captura OBLIGATORIAS) o **Confirmar primero** (sin pago; se envía sin `paymentRef`/`paymentProof`). Mientras Trinity no publique `meta.payment`, usa `DEFAULT_PAGO_MOVIL` de `lib/payment.ts` (Banesco 0134 · J409907600 · 0424-557.35.45).
- **Al desplegar la grande:** cargar los datos en Tienda > Personalización > Pago Móvil (si no, la tienda sigue con los de por defecto, que son los mismos). En Trinity el cajero distingue los pedidos por si traen referencia o no (no hay etiqueta nueva).
- Misma sesión, solo tienda: inicio sin categorías, 8 marcas fijas + "Ver más marcas", `/marcas` con las tarjetas del inicio (`components/brands/BrandCard.tsx`), filtros de `/productos` con scroll, carrusel/franja por defecto con enlaces reales, "¿Cómo hacer tu pedido?" con Pago Móvil y retiro. En BD de la grande: 2.441 artículos con foto pasados a `showInStore` y 8 `storeFeatured` (más facturados 90 d).

## 🔗 Dashboard: vendedor de "Ventas por Vendedor" enlaza a sus facturas (2026-11-09, Sesión 183) — ✅ DESPLEGADO EN LAS 7 (2026-11-09; grande `ed491767`, resto `1cd39845`)
- **Pedido:** clic en un vendedor de "Ventas por Vendedor" (`/dashboard`, `gerencial-client.tsx`) → `/sales/invoices` filtrado.
- **Cambio:** cada fila es un `Link` a `/sales/invoices?sellerId=<id>&from=<desde>&to=<hasta>` con el período elegido en el dashboard (la lista ya leía esos parámetros de la URL). "Sin vendedor" (`__no_seller__`) queda sin enlace: el filtro de facturas no soporta "sin vendedor". Solo frontend; typecheck Web OK.
- **Nota:** la lista muestra todos los estados (también pendientes/anuladas), así que puede tener más facturas que el "N fact." del dashboard (que cuenta solo cobradas).

## 🐛 Ficha de producto: vaciar ref. proveedor / marca no se guardaba (2026-11-09, Sesión 183) — ✅ DESPLEGADO EN LAS 7 (2026-11-09; grande `ed491767`, resto `1cd39845`)
- **Reporte (grande):** en `ELE00503` (ref. `C340401`, marca BOSCH) quitar ref. proveedor y marca decía "Producto actualizado" pero al volver a entrar seguían.
- **Causa:** `catalog/products/[code]/page.tsx` mandaba `campo || undefined`; un campo vacío no viajaba en el JSON y el PATCH lo dejaba igual. Afectaba ref. proveedor, otro código, descripción, categoría, marca y proveedor.
- **Fix:** el frontend manda `null` al vaciar (texto con `trim`); DTO acepta `| null` en esos 6 campos; en `update()` la categoría `null` ya no cae a la existente para la brecha (`!== undefined`). Typecheck API y Web OK. Sin migración.

## 📣 Campaña WhatsApp: fecha de compra en Resultados + promo Cashea/cemento (2026-11-09, Sesión 183) — ✅ DESPLEGADO EN LAS 7 (2026-11-09; grande `ed491767`, resto `1cd39845`)
- **Problema:** en Resultados el conteo de compradores subía (15 → 16) y parecía venir de días anteriores. Causa: la lista mostraba la fecha del **mensaje**, no la de la compra (las del 09-11 eran NE4-26-00004466 y NE1-26-00005242, de mensajes del 06-11 y 03-11, dentro de la ventana de 7 días). No hay facturas cobradas en un día distinto al de su creación.
- **Cambio (`c173c004`):** cada factura del comprador muestra su fecha/hora de compra; columnas "Mensaje enviado" y "Facturas (fecha de compra)"; la lista se ordena por la compra más reciente (backend `results()`). Typecheck API y Web OK. Sin migración. Desplegado en la grande (única con la campaña).
- **Plantillas (solo datos, en `trinity_db`, sin código):** `CASHEA` y `COTIZACION` con baja de inicial Cashea hasta el 15/11 (N6/N5 20%, N4 25%, N3 30%, N2 50%, N1 60%, 3 cuotas) + cemento gris 42,5 kg a 18,50 $ BCV. Después del 15/11 hay que editarlas o "Restaurar original".

## 📄 PDF de transferencias entre almacenes (2026-11-08, Sesión 182) — ✅ DESPLEGADO EN LAS 7 (2026-11-08)
- **Pedido:** en el detalle de `/inventory/transfers/[id]` un reporte PDF con los artículos transferidos de un almacén a otro, como el de `/catalog/partner-transfers`.
- **Backend:** `TransferPdfService` (`apps/api/src/modules/transfers/transfer-pdf.service.ts`, pdfkit, carta vertical) + `GET /transfers/:id/pdf` (mismo guard que el módulo: `inventory`). Encabezado con origen → destino, estado, creada (fecha Caracas + usuario), aprobada por, notas. Tabla # / Código / Ref. proveedor / Artículo / Cantidad ordenada por código; los nombres largos parten en 2 líneas (alto de fila variable). Totales (artículos y unidades), aviso si está CANCELADA, firmas "Entregado por" / "Recibido por", paginación. **Sin costos** (la transferencia no guarda costo histórico).
- **Frontend:** botón **PDF** en el encabezado del detalle, visible en cualquier estado.
- **Probado en local:** transferencia de 70 artículos (2 páginas) por API y por el proxy web (`%PDF-`), render revisado. Typecheck API y Web 0 errores. Sin migración.
- **Datos de prueba en la BD LOCAL:** `TRF-0001` pendiente (18 artículos) y "Almacen Secundario" activado para poder crearla; incidencias de muestra de Auditoría (INC-1949..1953) e Infraestructura (INC-1954..1956) y factura `NE1-26-00005214` de la prueba del POS. Nada de esto va a producción.

## 🗣️ Tótem de voz "Clover" en el piso de venta (2026-11-06, Sesión 181) — ✅ DESPLEGADO EN LAS 7 (2026-11-08, con el resto de main)
- **Pedido:** pantalla con un avatar que escucha y habla con el cliente en la tienda (solo la grande). Piloto: tablet existente con Chrome, un solo punto de la tienda, 1–2 semanas.
- **Diseño y plan:** `docs/superpowers/specs/2026-11-06-totem-clover-design.md` · `docs/superpowers/plans/2026-11-06-totem-clover.md`.
- **Avatar:** imagen generada con IA en Canva (media `MAHaKo0Nzmk`): muchacho animado, casco "CLOVER", chaleco amarillo, trébol verde. Archivo `apps/web/public/clover/clover.png`. Se llama **Clover**.
- **Cómo funciona:** `/totem` (grupo `app/(kiosk)`, sin menú, permiso `chatbot`). Botón "Mantén presionado para hablar" → reconocimiento de voz de Chrome (`es-VE`, gratis) → mismo bot del chatbot (canal `KIOSK`) → respuesta leída con la voz del navegador + tarjetas (foto, nombre, precio). "Llamar a un vendedor" escala la conversación. A los 60 s sin uso se reinicia.
- **Precios:** el bot los sigue escribiendo `12.50$ bcv` (los verifica `price-guard`); solo la voz los dice "12 dólares con 50 a tasa BCV" (`apps/web/src/lib/kiosk-speech.ts`).
- **Prompt del tótem:** `kiosk.ts → adaptPromptForKiosk` reemplaza líneas del prompt de WhatsApp (máx 3 opciones en una frase, divisas solo si las piden, sin enviar_foto, "vendedor" en vez de asesor) y agrega reglas de voz (no dar dirección ni pasillos, no delivery). Sin esto, en la prueba listaba 7 productos.
- **Probado en local (IA real):** cemento, codos, tubos, "dónde lo consigo", "en qué pasillo", divisas, "me lo llevo" (escala), llamar vendedor, 409 tras escalar (la pantalla abre conversación nueva). Navegador con puppeteer + reconocimiento simulado: flujo completo con tarjetas. Costo ~USD 0,0003–0,001 por respuesta.
- **Pendiente:** (1) deploy cuando el usuario diga; (2) crear usuario "Tótem Clover" con rol que tenga módulo `chatbot` y NO `chatbot-config`; (3) en la tablet: Chrome → login → `/totem` → permitir micrófono → fijar pantalla. La sesión dura hasta 7 días (refresh token): habrá que volver a entrar una vez por semana; (4) piloto: revisar a diario conversaciones `channel='KIOSK'` (qué no entendió, búsquedas sin resultado → sinónimos); (5) etapa 2 si funciona: voz natural de pago, micrófono USB.

## 🚫 Productos: motivo obligatorio al desactivar y al bloquear para la venta (2026-11-05, Sesión 180) — ✅ DESPLEGADO (ya estaba en las 7 desde el deploy de `1cd39845`, 2026-11-09)
- **Pedido:** al desactivar un producto hay que poner el motivo, y guardar la fecha para verla luego. Obligatorio salvo cuando lo hacemos nosotros por BD. Luego: lo mismo al **bloquear para la venta** (maestro de artículos e Inventario → Buscar artículo), guardando también quién lo hizo.
- **Bloqueo para la venta:** `Product.saleBlockReason` / `saleBlockedAt` / `saleBlockedById` (→ User) / `saleBlockAuthorizedBy` (nombre de la clave dinámica, solo vía Inventario) en la misma migración. `ProductsService.saleBlockChange()`: al bloquear exige motivo 5+ (PATCH `saleBlockReason` desde la ficha/modal; `PATCH /products/:id/sale-block` con `reason` desde Inventario, validado ANTES de gastar la clave); al desbloquear limpia todo. Web: mismo modal (`DeactivateProductModal` con textos de bloqueo) + `formatSaleBlock`; en Inventario el orden es motivo → clave; la ficha muestra aviso naranja y la lista el tooltip en "Bloq. venta". El listado `/products` ahora incluye `deactivatedBy`/`saleBlockedBy`.
- **Probado en local** (copia `grande_test`, borrada): migración 2 veces sin error; 16 llamadas a la API OK (400 sin motivo / motivo corto, 200 guarda motivo+fecha+usuario, ya inactivo no pide, reactivar limpia, DELETE con/sin motivo, sale-block sin motivo no gasta clave, clave mala 401, guarda nombre de la clave, listado trae `saleBlockedBy`). **Pantallas no revisadas en el navegador.**
- **Schema:** `Product.deactivationReason` / `deactivatedAt` / `deactivatedById` (→ User, SET NULL). Migración `20261105120000_product_deactivation_reason` (idempotente). Los productos ya inactivos quedan sin motivo (se muestran como "sin motivo registrado").
- **API:** `ProductsService.deactivationChange()`: al pasar de activo a inactivo (PATCH `isActive:false` o `DELETE /products/:id` con body `{reason}`) exige motivo de 5+ caracteres (400 si falta) y guarda fecha y usuario; al reactivar los limpia. Si ya estaba inactivo no pide nada. Un UPDATE directo por BD no pasa por la validación. `findOne`/`findByCode`/`update` devuelven `deactivatedBy {id,name}`.
- **Web:** `components/deactivate-product-modal.tsx` (motivo obligatorio + `formatDeactivation`). Lista de artículos: el botón de desactivar abre el modal (deshabilitado si ya está inactivo), el badge "Inactivo" muestra el motivo y la fecha al pasar el mouse. Ficha `/catalog/products/[code]` y `product-form-modal`: apagar "Producto activo" abre el modal; la ficha muestra un aviso "Desactivado el dd/mm/aaaa por X: motivo".
- **Verificado:** `tsc` api/web limpios.

## 🗂️ Incidencias por departamento (2026-11-04, Sesión 179) — ✅ DESPLEGADO (ya estaba en las 7 desde el deploy de `1cd39845`, 2026-11-09)

- **Pedido:** auditores e infraestructura también registran incidencias. Lo de Auditoría lo ve también Seguridad; los auditores NO ven lo de Seguridad; Infraestructura solo su empleado por ahora (rol SELLER, factura autoconsumo); ADMIN ve todo. Cada departamento ve todo lo suyo; Seguridad solo lee lo de Auditoría (no registra ahí).
- **Hecho (schema):** `IncidentDepartment` (name único, `isActive`, `roles[]` = roles miembros, `viewerDepartmentIds[]` = departamentos que también lo ven) + `User.incidentDepartmentId` (miembro asignado a mano) + `departmentId` obligatorio en `Incident` e `IncidentType`. Nombre del tipo único **por departamento**. Migración `20261104150000_incident_departments` (idempotente): crea **Seguridad** (`incdept_seguridad`, roles `[SEGURIDAD]`) y le pasa todas las incidencias y tipos existentes. `deploy/fix-schema.sql`: el seed de tipos por defecto ahora va al departamento Seguridad (`ON CONFLICT DO NOTHING`), ya no recrea `IncidentType_name_key` y lo borra si quedó (el seed viejo con `ON CONFLICT ("name")` habría tumbado el deploy).
- **API:** `IncidentsService.getScope(user)`: ADMIN todo; miembro = rol en `roles` o `incidentDepartmentId`; ve sus departamentos + los que lo listan como viewer. Listado, resumen, PDF y Excel filtran por ese alcance (`?departmentId=` opcional). Registrar: en su departamento (si tiene varios o es ADMIN, debe elegirlo) y el tipo debe ser de ese departamento. Tipos: cada miembro gestiona los de su departamento. `GET /incidents/scope`; `GET|POST|PATCH /incidents/departments` + `GET /incidents/departments/users` solo ADMIN. Correlativo INC-XXXX sigue siendo uno solo.
- **Web:** `/incidents/departments` (solo ADMIN, en el menú INCIDENCIAS): tarjetas con quién registra / quién más lo ve; modal con roles miembros, usuarios miembros (buscador, avisa si ya está en otro), "También lo ven" y activo. `/incidents`: filtro y columna Departamento si ve más de uno, título con el departamento si ve uno solo, selector de departamento al registrar si tiene varios, tipos según el departamento, botón Registrar oculto si no puede registrar en ninguno y aviso si no pertenece a ninguno. `/incidents/types`: columna y selector de departamento. Menú SEGURIDAD → INCIDENCIAS (`adminOnly` nuevo en items del sidebar).
- **Probado en local** (copia `grande_test`, borrada): migración 2 veces + fix-schema 2 veces sin error; 1779 incidencias y 10 tipos a Seguridad. 26 comprobaciones del servicio OK (quién ve/registra/gestiona tipos por departamento, admin, sin departamento, filtro, resumen, Excel/PDF, sacar miembro, departamento inactivo). `tsc` api/web limpios. **No se revisaron las pantallas en el navegador.**
- **Al desplegar en la grande (pendiente):** crear **Auditoría** (rol Auditor, la ve también Seguridad) e **Infraestructura** (miembro: el empleado) en Incidencias → Departamentos; dar el módulo **incidents** al rol AUDITOR (Permisos por rol) y al empleado de infraestructura (módulos extra del usuario); crear los tipos de cada departamento. Ojo en las otras 6 empresas: el próximo deploy general también lleva esto (todo queda en Seguridad, sin cambio visible salvo el nombre del menú).

## ↩️ Compras: estado "Dev. Parcial" / "Devuelta" (2026-11-04, Sesión 179) — ✅ DESPLEGADO (ya estaba en las 7 desde el deploy de `1cd39845`, 2026-11-09)

- **Pedido:** al devolver una compra con NCC, la factura de compra seguía diciendo "Procesada" (las ventas sí muestran Dev. Parcial / Devuelta).
- **Hecho:** `PurchaseOrder.returnStatus` TEXT `NONE | PARTIAL | TOTAL`, **aparte de `status`** (retenciones IVA/ISLR y validaciones exigen `PROCESSED`, por eso no se cambia). Migración `20261104120000_purchase_return_status` (`ADD COLUMN IF NOT EXISTS` + backfill por producto: comprado vs devuelto en NCC de mercancía POSTED; también en `deploy/fix-schema.sql`). `CreditDebitNotesService.recalcPurchaseReturnStatus(tx, poId)` se llama dentro de la transacción al **confirmar** (`post`) y al **eliminar** (`remove`) una NCC de mercancía. NCC de monto/manual no cambian el estado.
- **Web:** listado y detalle de compras muestran **Dev. Parcial** (naranja) / **Devuelta** (rojo) en vez de Procesada (`displayStatus`); el filtro de estados del listado tiene las dos opciones nuevas (API: `status=PARTIAL_RETURN|RETURNED` filtra por `returnStatus`). El filtro "Procesada" sigue trayendo también las devueltas.
- **Probado en local** (copia `grande_test`, borrada): backfill marcó 10 compras (2 parciales FC-00037/FC-00522, 8 totales), migración corrida 2 veces sin error; eliminar la NCC de FC-00487 → TOTAL a NONE; confirmar la NCC de FC-00522 → NONE a PARTIAL. `tsc` api/web limpios.

## 🧾 Total: gasto "Bono de Alimentacion" enlazado a la CxP 4428763 (2026-11-03, datos, sin código)

- `total_db` (161.35.52.221): la CxP **CXP/26-000016** (doc. 4428763, CESTATICKET SERVICES, "BONO DE ALIMENTACION", Bs 545.070,55 / $620,88 a 877,9023, 14-10-2026, PAGADA, fiscal) no tenía gasto. Se creó el `Expense` a crédito igual que lo hace `ExpensesService` (misma descripción, `reference`=4428763, `date` = medianoche Caracas del 14-10, `isCredit`, mismo proveedor y creador Marielys Rodriguez, categoría **Bono de Alimentacion**, nota "Enlazado a la CxP CXP/26-000016…") y se enlazó con `Payable.expenseId`, en una transacción que verificaba que la CxP siguiera sin gasto.

## 📦 Pedidos online: estado "Entregado" (2026-11-03, Sesión 178) — ✅ DESPLEGADO (ya estaba en las 7 desde el deploy de `1cd39845`, 2026-11-09)

- **Pedido:** después de cobrar, el pedido se quedaba en FACTURADO y no se distinguía lo retirado de lo pendiente.
- **Hecho:** `OnlineOrderStatus.ENTREGADO` + `OnlineOrder.deliveredAt` / `deliveredById` (migración `20261103120000_online_order_delivered` con `ADD VALUE IF NOT EXISTS` / `ADD COLUMN IF NOT EXISTS`, también en `deploy/fix-schema.sql`). `PATCH /online-orders/:id/deliver` solo desde FACTURADO y con la factura PAID o PARTIAL_RETURN ("cóbrala en el POS antes de entregar"). `GET /online-orders/:id` ahora es `findDetail`: agrega `invoice {id, number, status}` y `deliveredByName`. Un pedido ENTREGADO no se edita ni se cancela.
- **Web:** detalle → con la factura cobrada aparece "Factura NE… cobrada" + botón **Marcar entregado** (pide confirmación); sin cobrar, el aviso de ir al POS. Entregado muestra fecha y quién. Plantilla de WhatsApp "Gracias por su compra" (por defecto en ENTREGADO). Lista: estado Entregado y pestaña **Por entregar** (= FACTURADO).
- **Probado en local** (copia `grande_test`, borrada; migración corrida 2 veces sin error): entregar sin facturar → rechazado; facturado sin cobrar → rechazado y sin botón; tras cobrar → "Marcar entregado" → "Pedido entregado el … por Jalil khir"; cancelar entregado → rechazado. `tsc` api/web limpios.

## 🛡️ Tienda online: límite por cliente real + validación de existencia (2026-11-03, Sesión 178) — ✅ DESPLEGADO (ya estaba en las 7 desde el deploy de `1cd39845`, 2026-11-09)

- **Límite (punto 3):** `modules/public/store-throttler.guard.ts` (`StoreThrottlerGuard extends ThrottlerGuard`, reemplaza al `ThrottlerGuard` del `PublicController`). Si la petición trae `x-store-key` = env **`STORE_ORDERS_KEY`** (comparación de tiempo constante) y `x-store-client-ip`, el cupo de 10 pedidos/min se cuenta por esa IP; si no, por `req.ip` como antes (compatible con la tienda vieja y con servidores sin la variable). La tienda (`trebol-shop`, commit local `4245dd3`, SIN subir) manda las dos cabeceras desde `/api/orders` con la IP de `x-real-ip`/`x-forwarded-for` de Vercel, y tiene una trampa para bots (campo oculto `website`: responde OK sin crear pedido).
- **Existencia (punto 4):** `PublicService.createOrder` rechaza `saleBlocked` y valida existencia libre = almacenes `countsForSale` − apartado en facturas PENDING (misma regla del snapshot), sumando renglones repetidos. Error 400 `{ message, outOfStock: [codes] }` sin revelar cantidades ("No tenemos suficiente existencia de …"). Los pedidos online abiertos NO apartan existencia.
- **Número de pedido (punto 5):** la confirmación de la tienda muestra el WEB-000N (ya venía en la respuesta).
- **Probado en local** (copia `grande_test`, borrada): 12 clientes firmados → ninguno 429; mismo cliente → 429 desde el 11.º; clave falsa → cuenta por IP del servidor; pedido de 50 uds con 7 libres → mensaje + marca roja en el artículo; 1 ud → "Tu número de pedido WEB-0005"; trampa → 200 sin pedido.
- **Para activar al desplegar:** generar una clave larga y ponerla como `STORE_ORDERS_KEY` en el `.env` de la API de la grande y en las variables de Vercel de la tienda (las dos iguales). Orden seguro: primero Trinity, luego la tienda.

## 🧹 Tienda online: pedidos de prueba borrados + ciclo completo probado (2026-11-03, Sesión 178, datos + prueba local, sin código)

- **Producción (grande, `trinity_db`):** borrados WEB-0001..0004 (pruebas de jul–ago: Diego Hernandez ×3 y Miguelon, refs tipo 123456, ninguno facturado). Respaldo `pg_dump --data-only --inserts` de `OnlineOrder` + `OnlineOrderItem` (4 + 8 filas) en el scratchpad de la sesión. El correlativo es `MAX+1`, así que el primer pedido real será **WEB-0001**. Las 2 capturas de pago de esas pruebas siguen en Spaces (`orders/proof/…`), sin borrar.
- **Ciclo probado en local** (copia `grande_test` de `grande_db`, ya borrada; tasa de hoy insertada en la copia): tienda local (`trebol-shop`, catálogo real del CDN, `TRINITY_API_URL=localhost:4000`) → checkout con referencia (sin captura, para no subir a Spaces de producción) → aviso en Trinity (tarjeta "Nuevo pedido online WEB-0005") → Confirmar pago → Facturar pedido (factura PENDING, cliente nuevo V-99887766, nota "Pedido tienda online WEB-0005 · Pago Movil: 00123456") → cobro con `PATCH /invoices/:id/pay` (el mismo endpoint del POS) en Caja Notas 1 con P. MOVIL MERCANTIL → NE1-26-00004923 PAID, `StockMovement` SALE −1, `CashLedgerEntry` IN SALE_PAYMENT. El cobro no se hizo clic a clic en la pantalla del POS (el admin primero elige caja).
- **Hallazgos:** no existe estado "Entregado": el pedido queda en FACTURADO después de cobrar, así que no se distingue lo cobrado/retirado de lo pendiente. `createFromOnlineOrder` crea la factura y luego marca el pedido FUERA de una transacción (si lo segundo falla, un reintento podría duplicar la factura).

## 🔔 Tienda online: aviso de pedido nuevo + botón "Avisar al cliente" (2026-11-03, Sesión 178) — ✅ DESPLEGADO (ya estaba en las 7 desde el deploy de `1cd39845`, 2026-11-09)

- **Pedido:** que alguien se entere cuando llega un pedido de la tienda online (los 4 que hay en la grande llevaban meses "Por verificar") y poder avisarle al cliente, **sin gastar WhatsApp de la API** (se reserva para el chatbot).
- **Aviso en Trinity** (gratis): `components/online-orders-alert.tsx`, montado una vez desde el sidebar para quien tenga el módulo `store`. Cada 30 s consulta `GET /online-orders/pending-count` (ahora devuelve `{ count, latest[10] }`). Si aparece un id que este navegador no avisó (`localStorage` `trinity-online-orders-notified`, compartido entre pestañas; la primera vez solo siembra, no avisa lo viejo): timbre con Web Audio, notificación de Windows (si se dio permiso) y tarjeta abajo a la derecha con "Ver pedido". Contador rojo en "Pedidos online" y punto en TIENDA. Evento `trinity-online-orders-changed` al confirmar/cancelar refresca el contador.
- `/store/orders`: banner "Activar avisos" (pide el permiso de notificaciones tras un clic; si está bloqueado, explica cómo desbloquearlo).
- **Avisar al cliente** (`/store/orders/[id]`): botón verde que abre un modal con 4 mensajes (Pedido recibido, Falta el pago, Listo para retirar, Pedido cancelado; elige uno según el estado), teléfono y texto editables, y abre el WhatsApp del empleado (wa.me / WhatsApp Web). Helpers compartidos `lib/whatsapp.ts` (`waPhone`, `openWhatsAppChat`) y `components/whatsapp-icon.tsx`; la cotización ahora los usa (mismo comportamiento).
- **Probado en local** con Chrome (puppeteer) y un pedido real por `POST /public/orders`: sonó/notificó "Nuevo pedido online WEB-0005", contador 5, "Ver pedido" abre el detalle, el modal arma el enlace `web.whatsapp.com/send?phone=58414…`, al cancelar el contador bajó a 4 y la tarjeta se fue. Pedido de prueba borrado de la BD local. `tsc` api y web limpios.
- Pendiente para usarlo: deploy (cuando el usuario diga) y que quien atienda los pedidos tenga el módulo **Tienda** en su rol y pulse "Activar avisos" una vez en su PC. El timbre solo suena si se ha hecho al menos un clic en Trinity desde que se abrió la pestaña (regla del navegador). Correo de respaldo: falta configurar `MAIL_USER`/`MAIL_PASS` en el servidor (decisión del usuario).

## 👥 Nómina: estados de empleado, filtro y reportes Excel/PDF (2026-11-02, Sesión 177) — ✅ DESPLEGADO EN LAS 7 (2026-11-02, `6f18027e`)

- **Deploy 2026-11-02 (noche) en las 7, en este orden: chica → aceros → acerosmayor → mayor → Turen → Total → grande**, todas sin errores (health OK). Lleva también el fix de anticipos/pago de compras (Sesión 174, `3b559bff`) a grande, Total, Turen y acerosmayor, y el del catálogo (Sesión 176) a todas. Migración aplicada: grande 87 activos/18 inactivos, chica 9/2, Total 13, Turen 3, aceros 19; mayor y acerosmayor sin empleados.

- **Pedido:** en `/payroll/employees`, además de Activo/Inactivo: Vacaciones, Reposo, Retiro voluntario, Despido justificado y Permiso especial; filtro por estado; reporte en Excel y en PDF.
- **Decisiones del usuario:** Vacaciones, Reposo y Permiso especial **siguen entrando en la nómina**; Inactivo, Retiro y Despido no. Cada cambio guarda **desde / hasta (opcional) y una observación**, que salen en los reportes.
- **Hecho:** `Employee.status/statusFrom/statusTo/statusNote` (migración `20261102200000_employee_status` + fix-schema); `isActive` queda derivado del estado, así la nómina y las notificaciones no se tocan. Endpoint `PATCH /employees/:id/status`, filtro `?status=`, `GET /employees/report/pdf|xlsx`. Pantalla: chips por estado con conteo, badge clicable → modal de estado, botones Excel/PDF con los filtros actuales. Detalle en PROJECT.md.
- **Probado:** `tsc` API y web limpios; PDF y Excel generados con datos de ejemplo (bundle esbuild + prisma simulado) y revisados a ojo (nombres largos en 2 líneas, observación multilínea, subtotales y total). No probado contra una BD real ni en el navegador.
- **Al desplegar:** la migración pasa los empleados inactivos a estado "Inactivo"; no cambia quién entra en la nómina.

## 💬 Cotización: botón "Enviar por WhatsApp" (2026-11-02, Sesión 177) — ✅ DESPLEGADO EN LAS 7 (2026-11-02, `6f18027e`)

- **Pedido:** desde la cotización, enviarla por WhatsApp al teléfono del cliente; si no tiene número, pedirlo en un modal. El usuario eligió: mensaje con la cotización escrita + saludo, y el PDF se adjunta al enviar.
- **Hecho** (`quotations/[id]/page.tsx`, solo frontend, sin cambios de API): botón verde **Enviar por WhatsApp**. Abre el chat (wa.me en teléfono, WhatsApp Web en PC) con saludo (cliente, vendedor y empresa de `/config`), ítems `cant x producto — $total` (máx. 40, el resto "ver PDF"), subtotal/IVA/total y vigencia. A la vez descarga `Cotizacion-<num>.pdf` (USD con IVA) para arrastrarlo al chat. Sin teléfono válido → modal que lo pide (formato VE → 58…) y lo guarda en la ficha del cliente (casilla, marcada por defecto). WhatsApp se abre antes de guardar para que el navegador no lo bloquee como ventana emergente.
- Límite: un enlace de WhatsApp no puede adjuntar archivos (solo texto); adjuntar solo es posible con la API oficial de WhatsApp Business (ver Fase 3 del chatbot).
- `tsc` web limpio; no probado en el navegador ni en el teléfono.

## 📤 Catálogo con fotos: compartir con TODAS las categorías en el teléfono (2026-11-02, Sesión 176) — ✅ DESPLEGADO EN LAS 7 (2026-11-02, `6f18027e`)

- **Problema (mayor):** con todas las categorías tildadas el menú de compartir del teléfono no salía; con una sola sí. **Causa:** el navegador solo deja llamar `navigator.share()` unos segundos después del toque. Con todas las categorías el PDF pesa **~14,1 MB** (una sola: 0,4 MB) y tarda más que ese permiso → `NotAllowedError` → Trinity caía al fallback y abría el PDF en otra pestaña (nginx mostraba cada intento bajado 2 veces).
- **Arreglo** (`catalog/products/page.tsx`): si `share()` falla con `NotAllowedError`, el modal no se cierra, guarda el `File` ya descargado y muestra "Catálogo listo (X MB)" + botón **Compartir catálogo**; ese toque nuevo abre el menú. Con una categoría sigue directo. `tsc` web limpio; no probado en teléfono.
- **Desplegado solo en la mayor** (`/opt/deploy-trinity-mayor.sh`). La grande y las demás lo reciben en su próximo deploy.
- Pendiente opcional: aligerar las fotos del catálogo (14 MB pesa para WhatsApp).

**Otros de la misma sesión (sin código):**
- **Acerosmayor — precios nuevos (Excel `Downloads/NUEVOS-PRECIOS-CATALOGO-ACP-NOV02.xlsx`):** 218 productos con `priceDetal = priceMayor = PRECIO NUEVO C` redondeado a 2 decimales y `manualPrice = true` (bitácora `IMPORT`, ref del Excel; respaldo `/tmp/acp-respaldo-precios.tsv` en 147.182.130.6). ⏳ **Pendientes que decide el usuario:** EST00006 repetido (fila 56 lámina 3 mm $79; fila 61 lámina 6 mm $238,28 = en el sistema EST00005) y HRR02542 repetido (fila 184 perfil puerta $15,78; fila 186 perfil ventana $13,73 → ¿HRR02502 o HRR25384?), ninguno tocado; TEC00023 y HRR00307 sin precio en el Excel.
- **Campaña WhatsApp (grande):** plantillas `CASHEA` (enfriándose/inactivos) y `COTIZACION` editadas **en la BD** (`WhatsappCampaignTemplate`, sin deploy) con la promo Cashea de baja de inicial (N1 60 · N2 50 · N3 30 · N4 25 · N5-6 20 %) **válida hasta el domingo 08-11-2026**. ⏳ **El 09-11 tocar "Restaurar original" en las dos.**
- **ISLR (grande):** eliminada la retención **N° 77** (GERARDO GIANCARLOS FALABELLA SCUTARO, $24,30 / Bs 21.616,79, factura 143) a pedido del usuario. Estaba huérfana (la CxP CXP/26-000444 ya no existía), sin recibo ni libro. `CompanyConfig.islrRetentionNextNumber` devuelto de 78 a **77**.
- **Impresora fiscal (grande) — en análisis:** facturas que quedan a la mitad y hay que destrabar. El código de impresión fiscal no cambia desde el 25-07 (`fiscal-printer.ts`: corta si un comando tarda >5 s o la máquina no responde "lista" en 10 s). El volumen fiscal subió (≈40/día a fines de sept → 127/día la semana del 26-10; series Fiscal 4 y 5 nuevas desde el 19/20-10), pero la semana del 31-08 tuvo más carga por máquina. Falta que el usuario diga en qué caja pasa y mande captura del error; opción: subir los tiempos de espera.

## 📊 Chatbot: balance de octubre (grande y Total) (2026-11-01, solo lectura, sin código ni datos) · Sesión 175

- **Grande (12–31 oct):** 1.122 conversaciones, 1.300 preguntas, USD 1,55 (~$0,0014 por conversación, casi 3 veces lo estimado de $0,0005, igual insignificante). 92% 👍 (768 de 834 calificadas; 466 sin calificar). Por semana: 90% (12-18), 90% (19-25), 96% (26-31, 428 conversaciones en 6 días, récord). 34 escaladas (3%): cantidad insuficiente 10, cerrar compra 6, técnica 4. Todo en canal TEST (copiar/pegar): Marketing 999, Diego 122.
- **Total (19–31 oct):** 124 conversaciones, USD 0,12, 97% 👍 (85 de 88), 3 escaladas. **Sigue sin dirección, horario, delivery ni pagos en Configuración.** Grande sin delivery ni info extra (tope de gasto ya en $60).
- **Fallos:** ninguno desde el 25-10. Los que hubo son de antes de cada arreglo: inglés 14-10 (2), `stop_max_tokens` 21-10 (3). 2 listas largas escaladas el 25-10 como se diseñó. 0 escaladas `precio_no_verificado`.
- **Punto débil, "no encontré":** ~36% de las respuestas (filtro por texto, aproximado) y ~71% de los 👎 (47 de 66). 35% de búsquedas en cero, pero solo 37 de 1.102 conversaciones se quedaron sin ningún resultado.
- **Total, hidrojet:** 18 de 124 conversaciones (el más pedido). Clientes escriben hidroyet/hidroye/idroye; en 5 el bot dijo "no encontré" teniendo 10 productos con stock, y en 3 Marketing lo arregló a mano repitiendo con "hidrojet". Sin revisión humana se pierde. ✅ **Sinónimo cargado en Total (2026-11-01, `syn20261101a`):** hidroyet, hidroye, idroye, idroyet, hidrojed → `hidrojet` (9 productos activos; "PISTOLA PARA HIDROJETS" no entra porque el nombre va en plural, y tampoco salía con "hidrojet").
- **Otros errores de búsqueda (grande):** "butillo" dijo no encontrar (existe MANTO ADHESIVO BUTILO, 4 con stock, y su búsqueda "cinta butilo" dio 1). ✅ Sinónimo cargado en la grande (2026-11-01, `syn20261101b`): butillo, butiyo → `butilo` (6 activos). "cable 10 doble" respondió "sí lo tenemos" con un cable de seguridad, probablemente querían cable eléctrico.
- **Pedido sin inventario (dato para Compras):** grande: machihembrado, regulador de voltaje, geotextil, polisombra, cortagrama/desbrozadora, tubo semi estructural. Total: fumigadora, mascarilla/respirador, ruteadora, dremel, pinza amperimétrica.
- **Venta cruzada (grande):** 123 ofertas en 91 conversaciones (pega PVC 54, pego 18, teipe 12). Solo 7 tuvieron otra pregunta después: no se puede saber si vende. 249 reglas SUGGESTED sin revisar.
- **Límites:** 88% de las conversaciones son de 1 pregunta (solo 1 con 5+): multi-turno casi sin probar. No hay enlace bot → factura, no se pueden medir ventas. El 👍 de Marketing no es perfecto: el 30-10 hay 👎 por decir cemento 42.5 agotado (hoy stock 0 en SELLADO B y D, cuadra) y un 👍 con "no encontré hidroyet".

## 💵 Grande: vuelto no registrado en NE3-26-00005925 (2026-10-31, datos, sin código)
- Total $37,99, recibió $50: vuelto $11 en billetes USD + $1,01 en Efectivo Bs (Bs 898,47). El usuario dictó $0,99, pero no cuadra con el total; se aplicó $1,01, a confirmar contra lo entregado por la cajera.
- Corregidos `Payment` (DOLAR neto $39 / Bs 34.693,44 + vuelto), `CashLedgerEntry` (IN neto + OUT `CHANGE`), `BankMovement` y `Invoice` (`totalPaidUsd`, `changeBs`), igual que el POS. Sesión de Caja Notas 3 abierta. Respaldo: `/root/backups/ne3-00005925-antes.json` (134.209.164.59).

## 💳 Aceros: grupo "Divisa" en métodos de pago (2026-10-31, Sesión 174) — ✅ DESPLEGADO y aplicado solo en aceros
- Código `3b559bff` desplegado en aceros; las demás empresas lo reciben en su próximo deploy. Datos aplicados en `aceros_db`. Respaldo: `/root/backups/aceros-payment-methods-20261031.csv` (147.182.130.6).
- Orden tras Divisa: Efectivo Bs, Divisa (Dolares, Zelle, BINANCE, Panamá), Puntos de venta, P.MOVIL BANESCO, Biopago, Transferencia, Cashea, Crediagro, Desc. y reten, Saldo a Favor.
- **Después, el mismo día (solo datos, sin deploy):** grupos `pm_grupo_pago_movil` "Pago movil" (fiscal 04) y `pm_grupo_transferencias` "Transferencias" (fiscal 03), con Activo, Banesco, Bancaribe, Bancrecer, Venezuela, BNC 1 y Activo Jalil. `pm_pago_movil` se movió al grupo y se renombró "P.Movil Banesco" (mismo id, conserva sus 800 pagos). Luego, a pedido del usuario: Biopago pasó al 4.º lugar (después de Puntos de venta) y "Transferencia" (`pm_transferencia`) quedó desactivado, con su historial intacto (respaldo `...-20261031-c.csv`). Los métodos nuevos no tienen cuenta bancaria asignada (no entran al libro banco). Respaldo previo: `/root/backups/aceros-payment-methods-20261031-b.csv`.
- Pedido: agrupar Dolares, Zelle, BINANCE y Panamá en un grupo "Divisa"; orden Efectivo Bs → Divisa → Puntos de venta → resto.
- Solo `aceros_db`. Grupo `pm_divisa` (padre sin pagos propios). No cambian los ids, `isDivisa`, `isCash`, `fiscalCode` ni `bankAccountId` de los hijos, así que caja, cierres y reportes siguen por método.
- **Fix de código necesario:** anticipos en CxC y CxP y el pago de compras leían `/payment-methods` (árbol) sin abrir los grupos. Con el grupo, compras perdía los 4 métodos y los anticipos habrían ofrecido "Divisa" como método. Ahora usan `/payment-methods/flat`, igual que las facturas. En esas pantallas también aparecen ahora los P.V individuales en lugar del grupo.
- El usuario enviará más cambios de métodos de pago después.

## 📊 Movimientos de stock: Excel con una fila por movimiento (2026-10-30, Sesión 173) — ✅ DESPLEGADO en 6 (todas menos la chica)
- En `/inventory/movements`, menú Reportes → sección **Excel** → "Lista de movimientos" → `GET /stock-movements/report/excel`, con los mismos filtros del listado (fechas, tipo, almacén, proveedor, búsqueda y serie).
- **24 columnas:** Fecha (fecha real de Excel), Hora, Tipo, **Entrada/Salida**, Código, Producto, **Categoría**, Marca, Proveedor (ficha), Almacén, Cantidad (con signo), Existencia después, Documento, Serie, Fiscal, **Cliente / Proveedor** del documento, **Vendedor**, Usuario, Motivo, Costo unitario y total, y en ventas Precio de venta unitario, Descuento % y Total de la venta. Lista plana con autofiltro en los encabezados.
- **De dónde sale cada dato:** Cliente/Proveedor y Vendedor vienen del documento de origen: factura (cliente y vendedor), NC/ND (cliente y vendedor de su factura, o proveedor de su compra), compra (proveedor) y ajuste (cliente o proveedor). Transferencias, reemplazos y conteos no tienen. El costo sigue el mismo criterio que el PDF de costos.
- **Código:** `StockMovementsService.getExcelRows()` + `StockMovementsExcelService`. El cálculo del costo se sacó a `unitCostResolver()`, que ahora también usa `getCostReport` (mismo resultado). Los `IN` van en lotes de 5000 con `chunk()`. El Excel usa `compression` + `bookSST`: sin eso, 15 mil filas pesaban 15,6 MB y ahora 4,6 MB.
- **Probado en la grande (solo lectura):** un día 0,2 MB en 0,8 s; octubre (15 mil movimientos) 5,1 MB en 8 s; todo el historial (77 mil) 23 MB en 38 s. En local: vendedor en 13.485 de 13.489 ventas y precio en todas.

## 📦 Ajustes de inventario: buscar por descripción + reporte agrupado en Excel (2026-10-30, Sesión 173) — ✅ DESPLEGADO en 6 (todas menos la chica)
- **Búsqueda en `/inventory/adjustments`:** el buscador ahora también busca en la **descripción**, sin importar mayúsculas y aunque sea solo una parte (ej. "san rafael" encuentra "PARA ENVIAR A SAN RAFAEL"). Antes solo buscaba por correlativo y destinatario. Aplica igual al listado, al PDF y al Excel.
- **Excel agrupado:** botón "Exportar Excel" junto a "Exportar PDF" → `GET /inventory-adjustments/report/grouped-excel` (mismos filtros que el PDF). Columnas: Destinatario, RIF, Fecha, Traslado, Tipo, Estado, **Descripción**, Ítems y Monto USD. Los montos son los mismos del PDF. **A pedido del usuario es una lista plana: sin subtotales ni total, con autofiltro en los encabezados** para filtrar por columna. La Fecha es una fecha real de Excel: se escribe como número de serie, porque pasarle un `Date` a SheetJS la corría un día según la zona horaria (13/07 salía 12/07).
- **Código:** el WHERE vive en un solo lugar, `inventory-adjustments/adjustment-filters.ts` (`buildAdjustmentWhere`), y lo usan el listado, el PDF y el Excel. En `InventoryAdjustmentsPdfService`, `loadGroupedReport()` arma los grupos que usan tanto `generateGroupedReport` (PDF) como `generateGroupedExcel`.
- **Probado contra la grande (solo lectura, bundle esbuild en el server):** "san rafael" encuentra 42 ajustes en el listado; el Excel (procesados) sale agrupado en (B) y (D) con sus descripciones, y el PDF se genera. `tsc` del API y de la web sin errores.

## 🚀 Deploy Sesiones 172 + 173 (2026-10-30) — 6 empresas, la chica NO
- `b98c3d3c` en la grande, la mayor, total, totalturen, aceros y acerosmayor; los 6 scripts de deploy salieron sin errores. Verificado: HEAD `b98c3d3c` en las 6, PM2 online y `GET /stock-movements/report/excel` e `/inventory-adjustments/report/grouped-excel` responden 401 sin token (existen; una ruta inexistente da 404). Sin migraciones.
- **La chica (134.209.220.233):** se quedó en `3c2e0165` hasta el 2026-11-01, cuando se desplegó `75154f89` (ya tiene RIF obligatorio, búsqueda por descripción, Excel y el fix de Anticipos/Pago de compras de la Sesión 174). El deploy tumbó la API unos 20 min: el build de la API murió por falta de memoria (2 GB sin swap), Nest ya había borrado `dist` y `fail` en `deploy.sh` no detiene el script. Se recuperó con swap temporal de 2 GB en `/swapfile-deploy` (no está en fstab) y recompilando la API aparte. Por eso `deploy.sh` terminó con "1 error", pero health y web quedaron OK. Ojo: el próximo deploy en la chica puede repetir esto si no hay swap activo.

## 🪪 Cliente: RIF / Documento obligatorio (2026-10-28, Sesión 172) — ✅ DESPLEGADO en 6 (todas menos la chica)
- La máquina fiscal da error al imprimir si el cliente no tiene RIF, y el sistema dejaba crear clientes sin él.
- **API:** en `CreateCustomerDto`, `rif` ahora es obligatorio (se le quitan los espacios de los extremos y debe quedar con algo; mensaje "El RIF / Documento del cliente es obligatorio"). `UpdateCustomerDto` hereda por `PartialType`: se puede omitir, pero no mandarlo vacío.
- **Web:** "RIF / Documento *" se valida antes de guardar en Nuevo cliente, en el detalle/edición del cliente y en el alta/edición rápida del POS.
- Los clientes viejos sin RIF no se tocaron, pero **al editarlos ahora piden el RIF**. Quedan sin validar los clientes que se crean por dentro sin pasar por el DTO: pedidos de la tienda online (`invoices.service`), empleados→cliente, cliente por defecto de la importación y traslados entre socios.

## 💵 Grande: VF3-26-00002975 pago EFECTIVO $10 → DOLAR, sin IGTF (2026-10-27, datos, sin código)
- Factura fiscal ya impresa (n.º fiscal 00003458), con la caja Fiscal 3 ya cerrada. El usuario eligió **cambiar solo el método sin agregar IGTF**, sabiendo que el documento fiscal impreso queda como estaba (efectivo Bs, sin IGTF). La alternativa era una nota de crédito y una factura nueva con IGTF.
- El sistema bloquea ese cambio a propósito (`updatePaymentMethods` no deja cambiar `isDivisa`/`isCash`), así que se hizo por SQL en una sola transacción:
  - `Payment.methodId` pasa a DOLAR.
  - En `CashLedgerEntry`, `methodId` pasa a DOLAR y `currency` a USD.
  - Se creó el `BankMovement` COBRO de $10 en "Principal Divisa", con la fecha del cobro, como el resto de los cobros en DOLAR.
- El total ($38,76) y el IGTF (0) no cambiaron. Los campos del cierre ya guardados en la sesión (`expectedUsd`/`Bs`, `difference*`) no se recalcularon.

## 💲 Aceros: ganancia detal 37 % en ÁNGULO / ALAMBRÓN / TUBO CUAD / TUBO REC (2026-10-27, datos, sin código)
- Solo `aceros_db`, sobre 139 artículos activos cuyo nombre **empieza** por esas palabras: ALAMBRON 14, ANGULO 11, TUBO CUAD 47, TUBO REC 67.
- **Excluidos:** los de SEGUNDA/2DA (decisión del usuario: se quedan con su 0–5 %) y FER00104/FER00105 "RUEDA ANGULO".
- Se aplicó con el endpoint del sistema `POST /products/price-adjustment` (REPLACE, `gananciaPct: 37`, `productIds`), así que el precio detal se recalcula con brecha e IVA, queda en la bitácora `PRICE_ADJUSTMENT` y se republica la tienda. La ganancia y el precio mayor no cambian.
- Resultado: 116 suben, 5 bajan (tenían 38–43 %), 8 ya tenían 37 % y 10 tienen costo 0.
- Respaldo en `/root/backups/aceros-ganancia-37-20261027.csv` (147.182.130.6). Excel para el usuario: `Desktop/Aceros ganancia 37% 27-10-2026.xlsx`.
- **Después, el mismo día:** el usuario pidió poner **toda la categoría ESTRUCTURAL en 25 %** (69 activos, mismo endpoint). Así, **50 tubos grandes (H.N, 80×40 en adelante) de la lista de 37 % quedaron en 25 %**; los otros 89 siguen en 37 %. De los 69, 46 bajan de precio, 23 no cambian y 4 tienen costo 0. Respaldo en `/root/backups/aceros-estructural-25-20261027.csv`. Excel: `Desktop/Aceros ESTRUCTURAL 25% 27-10-2026.xlsx`.

## 🧩 POS cajas en el teléfono · "Aplica 5%" · Quién hizo la devolución (2026-10-27, Sesión 171) — ✅ DESPLEGADO
- **POS, modal "Elige una caja" en el teléfono:** el admin ve todas las cajas y la lista no cabía. El modal era `fixed` y estaba centrado sin scroll, así que tapaba la X y "Entrar sin caja". Ahora tiene scroll propio, la X queda fija arriba a la derecha y las tarjetas se apilan en pantallas angostas.
- **Productos: campo nuevo `applies5Pct` ("Aplica 5%"):**
  - Migración `20261027120000_product_applies_5pct`, también agregada a `deploy/fix-schema.sql`.
  - **Por ahora no hace nada.** Hay un toggle en crear y editar producto, un badge "Aplica 5%" en la lista y el filtro "Solo aplica 5%" (`?applies5Pct=true` en `buildListWhere`). Los reportes PDF y Excel de la lista respetan el filtro.
- **Notas de crédito/débito (devoluciones de venta):** se muestra quién la hizo. `createdById` no tiene relación con User, así que `findAll` y `findOne` le agregan `createdBy {id,name}` con una sola consulta (`withCreatedBy`). En el listado aparece debajo de la fecha ("Fecha / Hecha por") y en el detalle hay un recuadro "Hecha por". No hubo cambios en la BD.

## ⏸️ Nómina: gasto automático APAGADO (2026-10-27, Sesión 171) — ✅ DESPLEGADO
- Pedido del usuario: el gasto automático al cerrar la corrida (Sesión 155) estaba confundiendo a quienes llevan la nómina ("al parecer el gasto no se genera por completo"). Se apaga por ahora y **vuelven a cargar el gasto de nómina a mano en Gastos**. No se investigó el problema del gasto incompleto.
- API: constante `PAYROLL_AUTO_EXPENSE = false` en `payroll-runs.service.ts`. El cierre sigue recalculando y aplicando las deducciones de crédito a las CxC, pero ya no crea el `Expense`.
- Web: `PAYROLL_AUTO_EXPENSE = false` en `close-run-modal.tsx`. El modal de cierre ya no pide caja, crédito ni sin caja: muestra el bruto, avisa que el gasto se carga a mano y tiene el botón "Cerrar corrida".
- Para reactivarlo, poner las DOS constantes en true. Todavía no es una configuración por empresa (decisión del usuario: "quitarlo por el momento y luego ver").
- **Deploy:** ✅ las 7 empresas el 2026-10-27 en `3c2e0165` (grande, mayor, chica, total, totalturen, aceros, acerosmayor). Health OK y migración `applies5Pct` verificada en las 7 BD. Avisar que el gasto de nómina vuelve a cargarse a mano.

## 💲 Aceros: ganancia detal ESTRUCTURAL 25 % / CERRAJERIA 48 % (2026-10-26, datos, sin código)

- Solo `aceros_db` (no acerosmayor). Activos: ESTRUCTURAL 69, CERRAJERIA 148 (el usuario pidió "cerradura" → confirmó toda CERRAJERIA). Solo `gananciaPct` + `priceDetal` (la ganancia/precio mayor quedan igual), recalculado como `applyPriceAdjustment`: costo × (1+brecha 20 % global si `bregaApplies`) × ganancia × IVA. Bitácora: 216 filas PRICE_ADJUSTMENT con un solo token (usuario Diego Hernandez). Algunos precios bajan (tenían >48 %). Respaldo: `/root/backups/aceros-ganancia-estructural-cerrajeria-20261026.csv` (en 147.182.130.6).

## 🗃️ Grande: 899 artículos agotados desactivados (2026-10-26, datos, sin código)

- Origen: Excel `alertas-agotados (9).xlsx` (956 códigos, todos activos). Cruce: ninguno con stock positivo, compras/traslados/facturas en espera pendientes. Detalle por código en `Downloads/revision-agotados-grande.csv`.
- Desactivados (`isActive=false`) 879 limpios + 20 que estaban marcados en vitrina con stock 0. A esos 20 se les quitó la exhibición (`isExhibited=false`, qty 0, sin ubicación/fecha) con `ExhibitionEntry` REMOVED razón OTHER (usuario Diego Hernandez). Re-verificado al aplicar: 0 con stock, 0 con pendientes.
- NO desactivados: 18 con despachos pendientes (DSP-0122..0916), HRA13315 con stock −1 (Almacén Principal) y 38 con cotizaciones aprobadas. Respaldo previo: `/root/backups/grande-desact-agotados-20261026.csv`. La tienda online los saca en el próximo export (cron cada 10 min).

## 🧾 Grande: renglón agregado a FC-00710 ya procesada (2026-10-26, datos, sin código)

- ELE13539 (BOMBILLO LED RECARGABLE 20W RUN) × 20 a 4,20 $ con 45 % = 2,31 $ neto, 46,20 $ (insertado con los mismos cálculos de `calculateItemValues`, tasa 880,1159). Stock +20 (1→21) con `StockMovement` PURCHASE ref FC-00710 (fecha del ajuste). Factura y CxP (PENDING, sin pagos) 469,16→515,36 $ / 453.576,53 Bs. Costo y precio del producto sin cambio (el neto coincide con su costo actual).

## 🧾 Acerosmayor: FC-00001..00003 sin serie y con IVA → Nota de entrega compras (2026-10-26, datos, sin código)

- Las 3 primeras compras se crearon sin serie (no existía aún) y quedaron gravadas al 16 %. Se les puso la serie "Nota de entrega compras" (`isFiscal=false`) y se recalcularon como exentas: FC-00001 13.172,72→11.355,79 $; FC-00002 16.382,45→14.122,79 $; FC-00003 45.242,88→39.002,48 $ (Bs = subtotal Bs). CxP igual (Bs = USD × tasa de la CxP); FC-00003 sigue PARTIAL (pagado 15.218,30 $). Sin retenciones, libro ni notas. Costo de productos sin cambio (nunca llevó IVA).
- Respaldo: `/root/backups/am-fc-sinserie-{po,cxp}-20261026.csv` (147.182.130.6).
- La serie NEC de acerosmayor estaba con `Serie.isFiscal=true` por error: se puso en `false` (igual que en aceros). El libro de compras de acerosmayor estaba vacío, no hubo que borrar nada.

## 🔁 Aceros/acerosmayor: al recibir traslados de socio no salía la pantalla de costos (2026-10-26)

- **Causa:** la pantalla "tomar costos del socio" (Sesión 154) solo estaba en el detalle del traslado (`/catalog/partner-transfers/[id]`). El botón **Recibir del listado** llamaba directo a `receive` sin pedir `cost-preview`, y ahí es donde reciben (nginx: todos los `receive` del 23–26 oct vienen con referer del listado). Por eso el costo se quedaba el viejo: en la BD no hay ningún cambio de costo `PARTNER_TRANSFER` desde el 20-10, aunque muchos traslados llegaron con costo base distinto (ej. HRR00347: socio 6,0384 vs aceros 5,056).
- El backend estaba bien: ambas instancias en `85a4067b` (con Sesión 154) y todos los traslados traen `baseCost`.
- **Fix:** el modal se movió a `components/partner-transfer-cost-modal.tsx` y lo usan el detalle y el listado; Recibir en el listado ahora pide la vista previa y, si hay costos distintos, abre la pantalla (Sí, tomar costos / No, solo recibir).
- Los traslados ya recibidos con costo distinto **no se corrigieron** (queda a decisión del usuario).
- **Deploy:** ✅ acerosmayor 2026-10-26 (`0099d8e3`, health OK, chunks del listado y detalle con `cost-preview`). ✅ Las otras 6 (grande, trebolmayor, total, totalturen, aceros, chica) 2026-10-26 en `f311ff78`, health OK; incluye también el fix del recargo al editar compras (FC-00720). En la chica el `nest build` murió por memoria (exit 137, 2 GB); se rehízo a mano (`NODE_OPTIONS=--max-old-space-size=1200 npx nest build` + `pm2 restart trinity-api`) y quedó OK.

## 🧾 Grande: FC-00720 sin recargo pese a la línea "RECUPERACION DE GASTOS" (2026-10-26)

- **Causa:** la compra se creó y luego se editó (2 PATCH desde `/purchases/[id]/edit`) antes de procesarla. El formulario de edición marcaba `surchargeTouched=true` al cargar, lo que apaga el auto-rellenado de "Recargo $" desde las líneas de servicio; la línea de servicio (código `0`, $256) quedó en la factura pero `surchargeUsd=0`, y al procesar los 9 tubos tomaron el costo de factura sin recargo.
- **Fix código:** en edición solo se considera "editado a mano" si el recargo guardado difiere de la suma de las líneas de servicio (flete externo). Si coincide o es 0, el auto-rellenado sigue activo.
- **Datos corregidos en producción:** recargo 256 $ proporcional (+4,39 %), `landedCost*` de los 9 renglones, `StockMovement.costUsd` de la compra, y costo + precios de los 9 productos (brecha 20 %, IVA 16 %; ej. PLO03035 2,84→2,96 $, detal 5,26→5,49). Bitácora de precios: 9 filas `PURCHASE FC-00720`. Totales de la factura y CxP sin cambio (el recargo no los afecta).
- Otras compras recientes con línea de servicio y recargo 0 (FC-00653, FC-00636, FC-00630) **no se tocaron**: revisar con el usuario si también debían llevar recargo.

## 🧾 Total: FC-00052 seguía con IVA tras pasarla a nota de entrega (2026-10-24, datos en producción, sin código)

- Al cambiarla de fiscal a "Nota de entrega compras" (ver Correcciones de datos en `total`, más abajo) se cambió la serie pero **no se recalcularon los totales**: seguía con base imponible 156,08 $ + IVA 24,97 $ = 181,05 $, y su CxP (sin pagar, vencida) por 181,05 $. Única NEC de Total con IVA.
- Corregido como lo calcula el sistema con serie `isVatExempt` (todo exento): exento 156,08 $ / 122.915,74 Bs, base 0, IVA 0, total 156,08 $ / 122.915,74 Bs; CxP 156,08 $ / 122.916,06 Bs (tasa 787,5196, igual que la original). Costo del producto y stock no cambian (el costo nunca llevó IVA). Respaldo de las 2 filas en `/root/backups/fc00052-*-20261024.json` (161.35.52.221).
- **Lección:** al pasar una compra de fiscal a nota de entrega por BD, además de serie/retención/libro hay que recalcular exento/base/IVA/total de la OC y el monto de su CxP.

## 📊 Chatbot: semana 18–24 oct en la grande (2026-10-24, solo lectura, sin código)

- **Volumen:** 367 conversaciones (semana anterior 310), 434 preguntas, USD 0,51 (antes 0,47). Pico el 19-10 (105) y 21-10 (91). 87% de conversaciones siguen siendo de 1 pregunta. Todo en canal TEST (piloto copiar/pegar): Marketing 251, Diego Hernandez 116.
- **Calidad:** 90% 👍 (198 de 220 calificadas; antes 90%, 268/299). Marketing califica ~85% de las respuestas; Diego casi nunca (21-10: 130 respuestas, 0 calificadas). 0 respuestas vacías, 0 en inglés; el "12.43$… perdón" fue el 18-10, antes del control de precios (19-10), no se repitió.
- **Escaladas:** 11 (8 el 21-10): cerrar compra ×4 (Cashea, facturar, buscar en tienda), pregunta técnica ×2 (ancho Acerolit, reducción 4"→2" hierro negro), cantidad insuficiente ×2, financiamiento ×1 (nivel Cashea), no entendido ×1.
- **Bug:** lista larga de materiales (56 renglones, 21-10) → `stop_max_tokens` 3 veces seguidas (4096 tokens de salida) y el bot respondió "no puedo responderte". Corregido abajo.
- **Búsquedas:** 1288, 450 en cero (35%); 15 conversaciones sin ningún resultado. Venta cruzada ofrecida 52 veces (antes 22): pega PVC 27, pego 10, lavamanos/amarre techo/teipe/ekoprimer 3 c/u.
- **Fix listas largas (Sesión 170, ✅ desplegado en la grande 2026-10-25, commit de1d8b0e):** causa confirmada reproduciendo con la IA real: con la lista de 56 renglones Haiku pide una `buscar_productos` por renglón en la MISMA vuelta (47 llamadas) y se queda sin tokens antes de terminar; los reintentos con 10 y 5 renglones fallaron porque la lista completa seguía en el historial. En el piloto, listas de hasta 27 renglones sí se cotizaron bien (👍). Fix: `list-guard.ts` (puro, 3 tests en `_list-guard.test.ts`): más de 30 renglones con texto → sin llamar a la IA, escala con motivo "lista de materiales" y responde "¡Gracias por enviarnos tu lista…! un asesor te lo prepara completo". De todos los mensajes del piloto solo corta el de 56.
- **Sinónimos cargados en la grande (2026-10-24, notes `Analisis semanal del chatbot 2026-10-24`, 8 reglas, 58 productos):** puñete→cuñete (16), litros→tanques de agua (23, "tanque 1000 litros" ya encuentra los 4 de 1000LTS), "bloque 15"→perfil marco 150 (5), ángulos H.N por pulgada: 3/4→20x20, 1 pulgada→25x25, 1-1/4→30x30, 1-1/2→40x40, 2 pulgadas→50x50. "bloque 10"→perfil 100 se descartó: la palabra "bloque" hacía salir los de 100 al buscar "bloque 15".
- **👎 (22):** casi todos "no lo encontré". Sí los tenemos y falló la búsqueda (✅ ahora cubiertos con sinónimos, ver arriba): `puñete`→cuñete, `tanque agua 1000 litros`→TANQUE D/AGUA 1000LTS, `perfil marco puerta bloque 15`→PERFIL MARCO P/PUERTA 150, `ángulo 1 1/2`→ANGULO H.N 40X40 (el bot lo tomó como llave angular). No se venden: tubo 3x2, Protex 220, metilan, mil tejas PVC, guaraña, papel decorativo, multifuerza, tapa zinc, mezcla lista.

## 🤖 Piloto del chatbot 19–20 oct + permiso en Total (2026-10-20, sin código)

- **Grande:** 19-10: 106 conversaciones, 89% 👍 (80 de 90 calificadas), $0,12. 20-10 (hasta ~6 pm): 36 conversaciones, 93% 👍 (28 de 30), $0,05. 1 escalada (cerrar compra con Cashea). Todo lo usa el usuario Marketing. Los 👎 son casi todos "no encontré": Protex 220, metilan (no los tenemos); "malla Tucson" ya cubierta por el sinónimo creado el 19-10 a las 12:10.
- **Sinónimos nuevos activos en la grande (por API):** `mil tejas / mil teja / miltejas / lamina mil tejas` → `milteja` (LAMINA MILTEJA 1.07 X 6.0MTS) y `manto ipa / manto asfaltico ipa` → `manto asfaltico` (3 mantos CINDU; IPA es otra marca). Ojo: "laminas pvc mil tejas" sigue sin resultado porque el nombre no dice PVC.
- **Total:** el usuario Marketing (SELLER) tenía como módulo extra solo `chatbot-config` (veía Venta cruzada/Configuración pero no Probar bot). Cambiado a solo `chatbot` (`User.extraModules`), sin configuración. Debe cerrar sesión y volver a entrar para ver el menú.

## 📸 Fondo blanco a fotos de productos, por lotes en la PC del usuario (2026-10-20, sin código en Trinity)

> ⏳ **Prueba hecha, arranca en producción el 2026-10-21.** El usuario no quiere pagar servicios (Photoroom ~$0,02/foto, Gemini ~$0,04/foto) ni cargar el servidor de la grande.

- **Flujo acordado:** los chicos toman fotos como siempre en Catálogo → Sesión de fotos (grande). Cuando el usuario avisa, se descargan las fotos nuevas, se les pone fondo blanco **en la PC del usuario** y se arma una página **antes / después**. El usuario aprueba y se suben las aprobadas por la API del server (`POST /products/:id/images`), borrando la vieja (`DELETE`, que también la quita de Spaces). Las no aprobadas quedan con la original.
- **Herramienta:** `rembg` (licencia libre) en un venv aislado (uv + Python 3.12), sin instalar nada en el sistema ni en el servidor. **Modelo elegido: `birefnet-general`** (~33 s/foto en esta PC, bordes limpios). Alternativa rápida: `isnet-general-use` (~2,4 s/foto, a veces deja restos en el borde). Salida: recorte al producto, lienzo cuadrado blanco con 8% de margen.
- **Prueba:** 5 fotos reales (interruptores y tomas Zaxon/Vert sostenidos con la mano): quita mano y pared sin alterar etiqueta ni código de barras. Las 5 fotos se **borraron** después a pedido del usuario (productos en su bolsa: se ven feos). Consejo a los chicos: sacar el producto del empaque, buena luz, que llene la foto.
- Descartado: modelo en el servidor de la grande (riesgo bajo pero CPU compartida con el POS) y mini app con túnel (depende de que la PC esté prendida mientras toman fotos).

## 📝 Campaña WhatsApp: segmento "Cotizaciones sin comprar" (2026-10-23) · Sesión 169

> ✅ **Desplegado en la grande (2026-10-23, `26f9e6bf`)**, health check OK, API online. Sin migración ni flag nuevo: entra en la campaña que ya está activa. Medir contra inactivos ~2 semanas en Resultados (estado `Cotización`).

- **Por qué:** análisis del 23-10 en la grande. Los clientes nuevos que nunca compran son ~6% (101 de 1.539 en octubre, unos 3-4 por día). Un tercio de ellos pidió cotización (promedio $400-860). En los últimos 30 días vencieron 339 cotizaciones por ~$257k: 268 de clientes existentes ($222k) y 71 de clientes nuevos ($35k). Las que se convierten lo hacen el mismo día (p95 < 24 h). Decisión: **no reemplazar** la campaña de inactivos, sumar este segmento con prioridad.
- **Pestaña nueva "Cotizaciones sin comprar"** (es la que abre por defecto). Por cliente, su última cotización de **hace 1 a 7 días** (DRAFT/SENT/EXPIRED, sin `convertedToInvoiceId`) **sin factura cobrada desde entonces**. Las del día no entran. Incluye clientes **nuevos** (estado `Nuevo`, no están en la clasificación) y existentes. Se calcula en vivo, fuera del cache de 30 min. "Ya enviado" = mensaje **posterior** a la cotización. Mientras la cotización esté pendiente y sin mensaje, el cliente **no sale** en Activos/Enfriándose (se le escribe por la cotización). Los nuevos también aparecen en Todos/Contactados/Sin WhatsApp.
- **Plantilla `COTIZACION`** ("Cotización sin comprar"), con variables `{fecha}` ("ayer" / "martes 21-10"), `{productos}` (2 de mayor monto + "y N productos más"), `{monto}` y `{cotizacion}`. Pide confirmar precio y disponibilidad (la cotización pudo vencer) y menciona Cashea. El envío valida en el server que la cotización siga pendiente y guarda `snapshot.cotizacion`.
- **Resultados:** los envíos de cotización van al grupo `Cotización` (en "Por estado") con **control propio**: el día D, clientes con WhatsApp y cotización de D-7..D-1 sin compra hasta D y sin mensaje posterior a la cotización (hasta el fin de la ventana); compró = factura cobrada de D a D+W.
- Vista previa del 23-10 (SQL): ~39 cotizaciones pendientes de 16 al 22-10 antes de filtrar teléfonos; luego 3-9 por día, cabe en el tope de 40.

## 🏢 Gasto de autoconsumo del grupo: opción por empresa (2026-10-22) · Sesión 168

> ✅ **Desplegado y ACTIVADO en la grande (2026-10-22, `d893bde8`)**: el flag se puso en true apenas la migración creó la columna, antes de reiniciar la API (sin ventana sin gasto). Otras 6: desplegadas 2026-10-22 (`85a4067b`), apagado (verificado en las 6 BDs). Pendiente decidir qué hacer con sus gastos de autoconsumo existentes (mayor 4, Total 3, Aceros 63). Nota original: al desplegar queda **apagado en las 7**: activarlo **en la grande** (Configuración → "Gasto de autoconsumo para empresas del grupo", o `UPDATE "CompanyConfig" SET "groupAutoConsumptionExpense"=true;` en `trinity_db`) **justo después del deploy**, para que no queden facturas al grupo sin su gasto.

- Flag `CompanyConfig.groupAutoConsumptionExpense` (default false, migración `20261022200000_group_autoconsumption_flag`). `invoices.pay()` solo crea el gasto "Autoconsumo Grupo" si el cliente es `isGroupCompany` **y** el flag está activo. El recálculo al devolver mercancía (NCV) se dejó sin flag: solo actúa si la factura ya tiene gasto, así los gastos viejos siguen cuadrando.
- Gastos de autoconsumo ya existentes al 22-10 (no se tocaron): grande 478 ($25.013,89), mayor 4 ($572,74), Total 3 ($61,43), Aceros 63 ($3.409,79), chica/Total Turén/Aceros mayor 0.

## 💬 Campaña de WhatsApp dentro de Trinity (2026-10-22) · Sesión 168

> ✅ **Desplegada y ACTIVADA en la grande (2026-10-22, `d893bde8`)**: `whatsappCampaignEnabled=true` en `trinity_db`; probado en prod (13.684 clientes, 1,8 s la 1a vez, 0,05 s después). Historial local importado (export del 22-10: 161 envíos 17-20/10, 7 sin WhatsApp, 0 duplicados) y tope diario puesto en 40 como en la página local. Primer corte de Resultados (ventana 7 d, aún abierta): 8 de 161 compraron (5%) vs 3% del grupo control → ≈ +3 compras atribuibles, $935,07, 3 con Cashea. Pendiente: asignar el módulo a los usuarios. Otras 6: desplegadas 2026-10-22 (`85a4067b`), apagada. Nota original: después del deploy hay que **activarla solo en la grande**: `UPDATE "CompanyConfig" SET "whatsappCampaignEnabled"=true;` en `trinity_db` (o el check en Configuración). Luego asignar el módulo "Campaña de WhatsApp" a los usuarios (Usuarios → Módulos extra). Opcional: importar el historial de la página local (Ajustes → Cargar archivo .json con el último "Exportar envíos").

- Reemplaza la página local `Desktop/campana-whatsapp` (ya no hace falta exportar CSV ni `gen-data.js`). **Ventas → Campaña WhatsApp** (`/sales/campana-whatsapp`), pestañas **Clientes** y **Resultados**.
- **Acceso:** módulo `campana-whatsapp` (strictPermission: ni con `sales` se ve; ADMIN lo ve por `*`) + flag de empresa `CompanyConfig.whatsappCampaignEnabled` (default false → oculto en las otras 6 aunque se despliegue). El API devuelve 403 si el flag está apagado.
- **Backend** `modules/whatsapp-campaign`: `segmentation.ts` = port exacto de `seg.js` V2 + `gen-data.js` (validado: mismos 13.396 clientes y 0 diferencias campo por campo con el data.js del 20-10). Clasificación en memoria 30 min (≈1-6 s la primera vez) con botón "Recalcular ahora". Endpoints: `GET clientes` (filtros/pestañas/paginado server-side, 50 por página), `POST envios` (guarda foto del cliente en `snapshot`), `PATCH contactos/:id/respondio|sin-whatsapp`, `GET/PUT/DELETE plantillas`, `PATCH ajustes` (nombre de tienda, tope diario), `GET resultados`, `POST importar` (JSON de la página local, sin duplicar).
- **Tablas** (migración `20261022190000_whatsapp_campaign`): `WhatsappCampaignSend`, `WhatsappCampaignContact` (respondió / sin WhatsApp), `WhatsappCampaignTemplate` (solo las editadas; plantillas originales en `templates.ts`). Plantilla de enfriándose/inactivos = la de reactivación sin promo (clave `CASHEA` por historia).
- **Resultados:** primer envío de cada cliente en el rango; compró = factura SALE PAID/PARTIAL_RETURN creada después del envío dentro de la ventana (3/7/14/30 días). **Grupo control** = clientes nunca contactados (hasta cerrar la ventana) que ese día estaban en el mismo estado; su % de compra en la misma ventana → "habrían comprado sin mensaje" y "compras atribuibles". Desglose por plantilla, estado, usuario y día; lista de compradores con facturas, métodos y marca Cashea.
- Abrir WhatsApp: preferencia por dispositivo (localStorage): WhatsApp Web en PC, app (wa.me) en teléfono.
- Probado en local contra copia de la BD (borrada después): endpoints, importación del export del 21-10 (160 envíos, re-importar = 0), atribución con envíos sintéticos (ventana 7 d → 20/20, 2 d → 2/20), capturas escritorio/teléfono sin errores de consola. `tsc` API y web limpios.

## ⚡ Dashboard gerencial lento: KPI "Clientes nuevos" (2026-10-22) · Sesión 168

> ✅ **ANALYZE hecho en las 7 BDs (2026-10-22).** ✅ **Índices desplegados en la grande (2026-10-22, `d893bde8`)**; **otras 6 desplegadas 2026-10-22 (`85a4067b`)**.

**Tiempos de `GET /dashboard/gerencial` en la grande** (medido en el server con curl a localhost:4000, sin red):

| Período | Antes (22-10 mañana) | Tras ANALYZE (antes del deploy) | Tras deploy con índices (22-10 6:48 pm, 3 corridas) |
|---|---|---|---|
| Hoy | 2,8 s | 0,34 s | 0,32–0,52 s |
| Esta semana | 8,9 s | 0,64 s | 0,72–0,83 s |
| Este mes | 44 s | 2,5 s | 1,8–2,6 s |

El salto grande lo dio el ANALYZE; los índices evitan que vuelva a pasar cuando las stats envejezcan. El mes sigue en ~2 s por las demás consultas (ganancia, categorías, top productos, caja).

- Síntoma: el usuario lo notaba lento "en los teléfonos". Medido en el server: `GET /dashboard/gerencial` tardaba **2,8 s hoy / 8,9 s semana / 44 s mes** (igual para PC). Perfilando cada sub-consulta: **`getNewCustomers` = ~45 s** de 47 s; el resto ~3 s.
- Causa: stats de `Customer` sin actualizar desde 2026-09-04 (autoanalyze salta cada ~5.500 cambios y se crean ~1.400 clientes/mes) → Postgres estimaba 1 cliente nuevo en octubre (había 1.414) → nested loop con seq scan de `Invoice` por cliente (35 M comparaciones; `Invoice.customerId` sin índice). Se repetiría cada mes.
- Arreglo inmediato: `ANALYZE "Customer"; ANALYZE "Invoice";` en las 7 BDs → grande: **0,34 s hoy / 0,64 s semana / 2,5 s mes**.
- Arreglo permanente: migración `20261022180000_dashboard_customer_indexes` (`Customer(createdAt)`, `Invoice(customerId)`, `IF NOT EXISTS`). Con el índice el plan es rápido aunque las stats vuelvan a quedar viejas.
- Pendiente opcional: el mes sigue en ~2,5 s por las demás consultas (`getProfit`, `getSalesByCategory`, `getTopProducts`, `getCashSummary`… ~2,5–2,9 s cada una en paralelo).

## 👤 Reporte de movimientos: Ventas por vendedor (2026-10-20) · Sesión 167

> ✅ **Desplegado en la grande (2026-10-22, `d893bde8`)**; **otras 6 desplegadas 2026-10-22 (`85a4067b`)**. El reporte "Por categoria" quedó igual.

- **Reporte nuevo** en Inventario → Movimientos → Reportes: **"Ventas por vendedor"** y **"Ventas por vendedor (detalle)"** (`GET stock-movements/report/by-seller`, `detail=1` para el detalle). Solo movimientos de **venta** (fuerza `type=SALE`, ignora el filtro de tipo); respeta fechas, almacén, proveedor, búsqueda, producto y serie.
- Agrupa **vendedor → categoría**. Vendedor = el de la factura/nota origen (`sourceId` → `Invoice.sellerId`); sin vendedor → "Sin vendedor". Resumen: tabla de vendedores (docs, movs, unidades, monto, %) y por vendedor sus categorías ordenadas por monto con % del vendedor. Detalle: cada línea (fecha, documento, código, producto, cant., precio, monto) con subtotales. **Monto = cantidad × precio detal actual** (mismo criterio que "Por categoria").
- Origen: pedido del usuario del 1–15 oct en la grande filtrado por **CINDU DE VENEZUELA, S.A.** (sacado primero a mano: 212 movs, 175 docs, $26.156,87; el PDF nuevo da los mismos totales). `tsc` API y web limpios; PDF probado con esos datos, no probado en navegador.

## 📍 Ubicación GPS del cliente en el POS, opción por empresa (2026-10-19) · Sesión 166

> ✅ **Desplegado en las 7 (2026-10-19, `0fc9e113`, por el usuario).** Opción **activada solo en la mayor** (`trebolmayor_db`); en las demás apagada. Mayor: agregado `STORE_SNAPSHOT_PREFIX=store-mayor` a `/opt/Trinity-mayor/apps/api/.env` (respaldo `.env.bak-20261019`) + restart de `trinity-api-mayor`.

- **Opción nueva** `CompanyConfig.customerLocationInPos` (default false; migración aditiva `20261019180000_customer_location_in_pos` + `fix-schema.sql`; DTO `update-company-config`). Configuración → junto a "Dirección del cliente obligatoria": **"Ubicación GPS en el cliente del POS"**.
- **POS:** con la opción activa, el modal de nuevo/editar cliente muestra el mismo `CustomerLocationField` de la ficha del cliente ("Tomar ubicación actual", precisión, ver en Google Maps, quitar). Estado aparte (`clientLocation`); las coordenadas **solo se envían si la opción está activa** → en las demás empresas nunca se borra una ubicación tomada desde la ficha. La API ya aceptaba `latitude/longitude/locationAccuracyM` (fecha la pone el servidor, solo si cambió). `tsc` API y web limpios; no probado en navegador.
- **Bug encontrado (export de tienda):** la mayor comparte el bucket `trinity-inversiones` y **no tiene `STORE_SNAPSHOT_PREFIX`** → su cron subía un catálogo **vacío** a `store/` cada 10 min, a la misma hora que la grande (la grande termina ~0,5 s después y casi siempre gana; si fallaba, o al editar un producto en la mayor, la tienda quedaba vacía hasta 10 min). Fix en código: `exportCatalog` **no sube si hay 0 productos**. ✅ Y en la mayor se puso `STORE_SNAPSHOT_PREFIX=store-mayor` (2026-10-19, ver arriba).

## 🤖 Chatbot: control de precios antes de enviar + sinónimos del piloto (2026-10-19) · Sesión 165

> Preparación para el bot automático (sin nadie que revise antes de enviar). ✅ **Desplegado en las 7 (2026-10-19, `0fc9e113`)**: verificado en la grande `dist/modules/chatbot/price-guard.js` y su uso en `chatbot.service.js`. Sinónimos: ✅ cargados en producción (son datos).

- **Bug del piloto (18-10):** "Está en 12.43$ bcv... perdón, en 206.56$". 12.43 no salió de ninguna herramienta: era el **número del ejemplo** del prompt (`formato "12.43$ bcv"`). Fix en `chatbot-prompt.ts`: ejemplo sin número + "revisa cada precio antes de escribirlo, nunca te corrijas dentro del mensaje".
- **Control de precios (`price-guard.ts`, puro, 6 tests en `_price-guard.test.ts`):** todo monto en $ de la respuesta final debe salir de un resultado de herramienta de la conversación (o de los textos de Configuración), de cantidad × precio con una cantidad mencionada, o de la suma de montos ya validados (total general). Si falla: una reescritura con `tool_choice: none` y nota "[Revisión automática…]" (no se guarda en el historial); si vuelve a fallar → `precio_no_verificado`, no se envía y escala. **Replay sobre las 429 respuestas reales del piloto: marca 1 (la de la malla), 0 falsos positivos** (las cotizaciones con totales de 10 cabillas, 200 bloques, etc. pasan; se verificaron las 18 multiplicaciones). **Reescritura probada con la IA real** sobre esa conversación: 3 de 3 corregidas (206.56$/185.90$) y pasan el control.
- **Prueba de conversaciones largas (IA real, API local sobre copia desechable de la grande `grande_bot_test`, ya borrada):** 8 guiones de 3-7 mensajes (esmeril → foto → discos → total → bolívares → "me lo llevo"; cotización que cambia de cantidad y total en divisas; plomería varios pasos; aclarar y elegir pintura + brocha; 500 sacos; regateo; cambio de tema), 2 corridas c/u + 2ª ronda tras ajustes, ~75 mensajes, ~USD 0,07, ~3,6 s por respuesta. Todos los totales correctos (verificados a mano), 0 en inglés/vacías/autocorrecciones, no revela existencias, escala bien al cerrar compra, regateo, cantidad insuficiente y "2 kilos" de algo que va por paquete; los resúmenes al asesor traen productos, códigos y precios. **Ajustes:** (1) el control de precios no veía "$14.44" (signo antes; Haiku lo escribe así a veces) → regex con ambos formatos + test; replay sigue en 1/429 en el piloto y 0/91 en la prueba; (2) prompt: reenviar la foto si la pide otra vez (una corrida decía "ya te la envié"); decir claramente cuando lo ofrecido no es lo pedido (ofreció tubo Pavco AC de 3 m a quien pidió agua blanca) y no darlo por aceptado en totales → en la 2ª ronda 2/2 lo dijo ("Ojo: es de 3 metros (no de 6) y es AC, no AF"); (3) sinónimo tornillo(s) zinc/techo/para lámina → amarre techo. **Pendiente para el modo automático:** la grande no tiene texto de delivery en Configuración → toda pregunta de delivery escala.
- **Sinónimos (grande, notes `Revision busquedas sin resultado del chatbot 2026-10-19`, 13 reglas, 914 productos):** tucson/trukson→malla truckson, paco/pacco→pavco, breker→breaker, protex→protector (ELECTRICIDAD), agua(s) blanca(s)→pvc af, pluma→llave chorro/lavamano/fregadero, encendedor→interruptor (ELECTRICIDAD), pistola de impacto→llave impacto, válvula compuerta→llave compuerta, hidroye→hidrojet, losa cero→losacero. No se venden (sin sinónimo): machihembrado, vibrador de concreto, Sensacolor, metilan.

## 🛍️ Tienda online: lo nuevo del chatbot llevado a la tienda (2026-10-19) · Sesión 165

> Dos repos: **Trinity** (export del snapshot) y **trebol-shop** (`Desktop/trebol-shop`, clonado en esta PC). La tienda es compatible con el snapshot viejo (campos nuevos opcionales) y el export nuevo es compatible con la tienda vieja, así que se pueden desplegar en cualquier orden. ✅ **Trinity desplegado 2026-10-19 (`0fc9e113`)**: catálogo en vivo con 2.867 productos (sin bloqueados), `sold90` en todos y 219 con "También te puede servir". ✅ **trebol-shop publicada 2026-10-19 (`a4f2010`, Vercel `trebol-shop.vercel.app`)**: verificado en vivo desarmador 49, flexómetro 20, "tee de media" 5. Más vendidos y "También te puede servir" se activan solos al desplegar Trinity.

- **Datos (hecho en producción, grande):** 1.578 artículos activos con foto, stock, precio y sin bloqueo pasados a `showInStore=true` (tienda 1.302 → 2.880). Lista de códigos en el scratchpad de la sesión por si hay que revertir. El usuario seguirá marcando el resto a medida que se suban fotos.
- **Export (`store-export`):** no publica bloqueados para la venta; `stockStatus` con existencia de almacenes `countsForSale` menos lo apartado en facturas en espera (mismo criterio del bot); `sold90` (facturas 90 días, como el "más vendido" del bot); `complements` = "También te puede servir" desde las reglas ACTIVAS de venta cruzada (`store-complements.ts`, puro, 7 tests en `_store-complements.test.ts`). Las palabras de la regla no bastan (el tsquery español junta "pego"/"pega" → pega PVC para cerámica; "disco de corte" trae el de desmalezadora): solo se muestra lo vendido JUNTO con productos de la regla en ≥2 facturas de 180 días, ordenado por eso; con `useMeasure`, misma medida incluyendo pulgadas enteras (9", 7"), y sin medida igual no se ofrece. Probado contra la grande (túnel SSH, conexión solo lectura, sin subir): 2.866 productos, 227 con complementos, ~9 s.
- **Tienda:** buscador usa los sinónimos (`keywords`), quita relleno y entiende medidas habladas con medida exacta (copia de `parseBotQuery`/`spokenMeasures` en `lib/search.ts`, mantener iguales); orden por defecto en toda la tienda = disponibles + más vendidos ("Más vendidos" en /productos); ficha con "También te puede servir" (no se repite en relacionados). Comparado con el buscador viejo sobre el catálogo real: desarmador 0→48, flexómetro 0→20, "tee de media" 1→5 (solo 1/2"), "precio del cemento" 0→15, "tripa de pollo" 0→2. `tsc` y `next build` limpios; ficha revisada en local con captura.
- **Pendiente:** precio en divisas en la tienda (el usuario quiere pensarlo para no confundir al cliente); botón de chat con el bot (espera Fase 3 / WhatsApp). Los 4 pedidos online (jul–ago) siguen "Por verificar".

## 🤖 Chatbot en Total + fix "crossSellAnalyzedAt should not exist" (2026-10-19) · Sesión 165

- **Total preparada para el chatbot (solo datos, por SQL en `total_db`):** análisis de facturas propio (tienda de herramientas). 12 reglas de venta cruzada ACTIVE (esmeril→disco de corte/flap, litio→cargador, cargador→batería de litio, inalámbrico→batería/cargador, ratchet→barra de extensión, dado→ratchet, guantes↔lentes, martillo↔cincel, rodillo→brocha, paleta→nivel/palustra), 4 PAUSED (taladro, máquina de soldar, compresor, hidrojet), sugeridas y semillas de la grande en DISMISSED (no borrar las semillas: `fix-schema.sql` las re-siembra). 38 sinónimos activos (notes `Analisis Total 2026-10-19 (chatbot)`). Total desplegada en `7204bfd6` y luego en `0fc9e113`.
- **Bot de Total ENCENDIDO (2026-10-19):** el usuario puso la clave en `/opt/total/apps/api/.env` y reinició; como la pantalla de Configuración no guardaba (bug de abajo), se encendió por BD (`ChatbotConfig.enabled=true`) y se puso `divisaDiscountPct=13` (el descuento de Total). Probado con IA real: esmeril 4-1/2 → precios BCV/divisas correctos (63,00 $ / 54,81 $ = −13%) y venta cruzada de discos de corte/flap 4-1/2. **Falta:** textos de la tienda en Configuración y dar el permiso "Chatbot de ventas" a quien atienda el WhatsApp de Total. Las 2 conversaciones de prueba quedaron en Conversaciones.
- **Bug:** Chatbot → Configuración → Guardar fallaba con `property crossSellAnalyzedAt should not exist` en cuanto corre el análisis de venta cruzada (cron lunes 3 AM o "Recalcular ahora"): `GET /chatbot/config` devolvía la columna, la pantalla reenvía todo en el PATCH y el DTO (`forbidNonWhitelisted`) la rechaza. Afecta a la grande desde el 2026-10-19 07:00 UTC y a Total. **Fix:** `getConfigView` ya no devuelve `crossSellAnalyzedAt` (la pantalla de venta cruzada usa `analyzedAt` de `GET /chatbot/cross-sell/rules`). ✅ Desplegado 2026-10-19 (`0fc9e113`): verificado en grande y Total que `GET /chatbot/config` ya no lo trae.

## 🗄️ Operaciones por BD (2026-10-19, sin código)

- **Usuario MARKETING (`g.e.t.marketing03@gmail.com`, rol AUDITOR) copiado de la grande a Total y Aceros** con la misma contraseña (md5 del hash igual en las 3 BD), activo, `restrictToOnSiteIp=true`, sin empleado (igual que en la grande). No confundir con "Marketing" `marketing@gmail.com` (vendedor VEN-006). **Pendiente de decisión del usuario:** (1) con `restrictToOnSiteIp` cada empresa usa su propia lista de IPs → desde el local de la grande lo bloquearían en Total/Aceros; (2) el rol AUDITOR en Total/Aceros no tiene Ventas, Cotizaciones ni Exhibición (en la grande sí): igualar `RolePermission` afectaría a todos los auditores de esas empresas.
- **Revisión Total y Total Turén:** 0 artículos desactivados con existencia (1.367 y 1.578 desactivados, todos en 0).
- **Ventas del vendedor Marketing por mes** (consulta a pedido): grande 469 facturas / USD 57.474,62 (jul 81, ago 184, sep 137, oct hasta el 19: 67); Total 17 / USD 1.902,76 (ago–sep); chica 3 / USD 347,87 (jul); Aceros 0.
- **Fotos de artículos (grande):** semana 12–18 oct = 499 artículos (506 fotos, todas del usuario MARKETING; lun 171, mar 111, mié 43, jue 80, vie 94). Quedaban 3.896 artículos con stock sin foto; lista priorizada por más vendidos entregada en `Downloads/articulos-sin-foto-por-prioridad.xlsx`. Meta del usuario: terminar antes del 15-nov (~195 por día hábil). **Actualizada 2026-10-21** (mismos criterios, 90 días desde 23-07): 3.667 sin foto con stock (894 con ventas en 90 días) → `Downloads/articulos-sin-foto-por-prioridad-21oct.xlsx`.

## 🔑 Módulos extra por usuario (2026-10-17) · Sesión 164

- **Pedido:** darle el Chatbot a UN vendedor sin abrirle nada más. Los módulos eran solo por rol; como solución temporal se le había cambiado el rol a uno con muchos más accesos (ve información sensible). Al desplegar, devolverle su rol de Vendedor y marcarle solo "Chatbot de ventas".
- **Cambio:** campo `User.extraModules` (migración aditiva `20261017180000_user_extra_modules` + fix-schema). `RolePermissionsService.getModulesForUser` = módulos del rol + extra (caché Redis 5 min, se invalida al editar). Reemplaza a `getModulesForRole` en `ModuleGuard`, login, refresh, `/auth/me`, crédito de clientes y tasa de cambio. DTO/servicio de usuarios aceptan `extraModules` (filtrados contra `VALID_MODULES`, sin duplicados). UI: Usuarios → Editar → sección plegable "Módulos extra solo para este usuario" + etiqueta "+N extra" en la lista. Lista de módulos movida a `apps/web/src/lib/module-groups.ts` (la usan Permisos por rol y Usuarios).
- **Aplica:** el API (guards) al instante; el menú/rutas web en el próximo inicio de sesión o refresco del token del usuario.
- **Verificado en local (copia desechable `grande_test`, ya borrada):** vendedor A con `chatbot` extra → `/chatbot/stats` 200; vendedor B → 403; A no puede `PATCH /chatbot/config` (`chatbot-config` no dado) → 403; login/`/auth/me`/refresh de A traen `chatbot`; módulo inventado se descarta; quitar el extra → 403 inmediato; editar solo el nombre conserva los extra. Capturas de la lista y del modal OK. `tsc` API y web limpios.
- ✅ **Desplegado SOLO en la grande (2026-10-17, `59799b9b`)**, junto con el fix de nota interna del chatbot (Sesión 163). Las otras 6 lo reciben en su próximo deploy (migración aditiva, inerte). Usuario **Marketing** (marketing@gmail.com, vendedor VEN-006): de SUPERVISOR → **SELLER + extra `chatbot`**; verificado en producción: `/chatbot/stats` 200, `PATCH /chatbot/config` 403, permisos = los de Vendedor + chatbot. Debe cerrar sesión y volver a entrar para ver el menú nuevo.

## 🧾 Bitácora de costos y precios (2026-10-14) · Sesión 162

- **Pedido del usuario:** saber quién cambió costos y precios de los artículos. Decidió: registrar **todos** los cambios (manuales y automáticos) y verlos en la **ficha** y en un **reporte general**.
- **Cómo funciona:** trigger `product_price_log_trg` (AFTER INSERT/UPDATE en `Product`) escribe `ProductPriceLog` si cambia costo, detal, mayor, % ganancia detal/mayor o precio manual (ignora ruido < 0,0001). Atribución por "sello" en 4 columnas nuevas de `Product` (`auditToken/auditUserId/auditSource/auditRef`) que la API llena con `priceAudit()` (`common/price-audit.ts`); si el token no cambió → `DIRECT_DB` sin usuario. Guarda tasa del día y Bs.
- **Caminos sellados:** ficha (MANUAL_EDIT), creación, importación (2 caminos), ajuste masivo (lote), compra procesada y "actualizar precios" de la FC (ref = número FC), brecha global y de categoría (lote), integración con socio, traslado entre empresas, reemplazo de inventario.
- **Pantallas:** `/inventory/price-log` (filtros fecha/usuario/origen/producto o FC/solo manuales, lotes plegados, Excel) y pestaña **"Historial de precios"** en la ficha. Permiso nuevo `bitacora-precios` (SUPERVISOR por migración; ADMIN por `*`).
- **Migración** `20261014180000_product_price_log`. Test SQL `apps/api/_price-log.test.sql` (7 casos OK). Probado en local: edición en ficha, brecha de categoría (lote), Excel, cajero → 403, capturas de ambas pantallas.
- **Pruebas de punta a punta (2026-10-14, copia desechable `grande_test`, ya borrada):** crear producto → CREATE con usuario; procesar FC con cambio de % → 2 registros PURCHASE (costo 10→12 y % 30→35) con usuario y número FC, sin ningún DIRECT_DB; "actualizar precios" de la FC → mismo lote; ajuste masivo de 3 productos → 1 lote; brecha global ±1 → 2 eventos de 7.435 productos (~58 s c/u, es el bucle de siempre; el trigger suma ~0,15 ms por producto); buscador de compras: desactivado sale con la alerta y Enter/clic no lo agrega. El usuario probó un cambio manual de precio en la ficha. Sin probar: importación de inventario, integración/traslados con socio, reemplazo de inventario (revisados en código).
- ✅ **Desplegado en las 7 empresas** (verificado 2026-10-15: todas en `82797ca6`).

## 🛒 Compras: alerta de productos desactivados (2026-10-14) · Sesión 162

- **Pedido (total):** tras desactivar en total los 280 productos activos sin movimiento ni existencia (backup `/root/backup-desactivados-total-2026-10-14.csv` en 161.35.52.221), el usuario quiere que en la compra salgan igual, con alerta, para saber que existen y activarlos en vez de crearlos de nuevo.
- **Cambio:** `GET /products/search?includeInactive=1` devuelve también inactivos (ordenados al final, campo `isActive`). Solo lo usan `purchases/new` y `purchases/[id]/edit`: el inactivo sale en gris con ⚠ "DESACTIVADO · existe en el sistema, actívalo para poder comprarlo" y no se puede seleccionar. POS, bot e importación IA sin cambios. Sin migraciones. ✅ **Desplegado en las 7** (`82797ca6`).

## 📊 Piloto del chatbot — día 1 en la grande (2026-10-12, solo lectura)

- **Uso:** 59 conversaciones, 74 mensajes de clientes (todas del usuario "Marketing"), 7 con foto; picos 10-11 AM y 4-5 PM. Respuesta promedio 7,9 s. Costo del día **$0,11** (~$0,002 por conversación). Solo 1 escalada (foto no reconocida).
- **Acierto:** 56 👍 / 9 👎 / 9 sin calificar → **86%** de las calificadas.
- **Búsquedas:** 332, de ellas **124 sin resultado (37%)**, 111 distintas.
- **Causas de los 👎 / sin resultado:** (1) **nombres distintos** a los del inventario: "poseta" (existen 118 POCETA → el bot dijo "no tenemos posetas"), "sercha" (CERCHA), "tubo cuadrado" (TUBO CUAD.), "tubo 2x1" (nombres con "2 X 1"); (2) **palabras de relleno** que rompen la búsqueda (todas las palabras son obligatorias): "cable **nro** 12", "clavo 2 **pulgadas**", "**saco** estuco gris", "electrodos **kilo**", "manguera 3/4 **100mts**"; (3) el bot **cambió la palabra** del cliente: "pegó" → pegamento, "epgo" → epoxi, "sercha" → serrucho; (4) **no lo vendemos**: alfajor, melamina, manto flex, lipotex, suncho, lámina "prepintada", curva PVC.
- **Corrección (Sesión 160, mismo día):** el usuario aclaró que casi todo lo "no vendido" era ortografía (alfajol, zunchos…). (1) **Sinónimos activados en PRODUCCIÓN (grande)**: poseta/posetas→poceta (117 productos), sercha→cercha, ticino→bticino, alfajor→alfajol, suncho→zuncho. (2) **Buscador** (migración `20261012200000_search_dimensions`): "2x1", "2 x 1" y "2 X 1" son lo mismo — el índice guarda "2 1 2x1" (como las fracciones) y `productSearchTsQuery` arma el token exacto "2x1"; beneficia también al POS. (3) **Bot**: relleno nro/numero/pulgada(s)/saco(s)/kilo(s)/unidad(es); "3 por 3" → "3x3"; el prompt exige buscar primero la palabra exacta del cliente (no pegó→pegamento). Verificado con los mensajes reales del día 1 (posetas, "3 sercha de 15… 4 pegó", "tubos de 3 por 3"). Tests `apps/api/_product-search.test.ts`. ✅ **Desplegado en la grande** (2026-10-12, commit `a45f961`): verificado en producción tubo 2x1 → 7, tubo cuadrado 2x2 → 6, 3x3 → 1, breaker ticino 2x20 → 2, poseta → 117. **Pendiente del usuario (preguntará el 2026-10-13):** cómo se llaman en el inventario "curva PVC" (¿codo PVC?), "manto flex", "melamina"; "lámina prepintada" ya existe como sinónimo de lámina arquitectónica.

## 🧾 Retención ISLR sobre CxP 100% exenta (2026-10-13) · Sesión 161

- **Problema (grande):** la `CXP/26-000376` (GERARDO GIANCARLOS FALABELLA SCUTARO, doc 131, Compras Fiscales, $4.600 todo exento: persona natural no contribuyente de IVA) no aparecía para retención ISLR: la base ISLR de una CxP era solo la suma de bases gravables (el exento se excluye por los tickets de alimentación) → base 0 → filtrada.
- **Cambio:** si la CxP no tiene base gravable, la base ISLR es el exento. Helper `payableIslrBase` en `islr-retention-vouchers.service.ts` (lista de disponibles + creación del comprobante) y la misma regla en la retención inline de `payables.service.ts`. Si hay base gravable, igual que antes (tickets de alimentación no cambian). ✅ Probado OK en local por el usuario. ✅ **Desplegado en la grande** (2026-10-13, `f3af756`, junto con el código del bot de la Sesión 161). Las otras 6 lo reciben en su próximo deploy.

## 📊 Piloto del chatbot — día 2 en la grande (2026-10-13) · Sesión 161

- **Uso hasta las 3:05 PM** (vs ayer a la misma hora): 51 conversaciones (39), 63 mensajes de clientes (48), acierto **81%** (95%; 43 👍 / 10 👎), búsquedas sin resultado 42% (39%), 1 escalada correcta (60 m de cable), respuesta 7,5 s, costo $0,09. Bajó el acierto porque llegaron pedidos más largos de construcción con nombres que no reconoce.
- **Sinónimos activados en PRODUCCIÓN (grande, por la API, sin deploy):** cercha += selcha/selchas; losacero += "loza acero"/"losa acero"/lozacero; 3 reglas nuevas `disco ultrad` / `disco ultradelgado` / `disco ultrafino` → extrafino/extrafinos/"extra fino" (+ ultrafino/ultrafinos/"ultra fino" en las 2 de ultradelgado); acerolit += acerolic (13); `breaker 3` → triple/triples (22); `autotaladrante` → talandrante/autotalandrante/"auto taladrante" (9); `tubo red` → redondo (10); `ekoprimer` → primer (2); `bituplast` → vituplas/vituplast/bitublast (11). Verificado: selchas → 4, loza acero → 11, discos extrafinos → 27.
- **Bot (código, ✅ desplegado en la grande 2026-10-13 `f3af756`):** relleno metro/metros/mts/mt/mtrs y "100mts" → "100 mts" en `cleanBotQuery`. Se quita la palabra pero se deja el número (los nombres dicen "6 MTS"/"6MTS": "tubo 2x1 6" → 7 en producción). Tests `apps/api/_bot-query.test.ts` (correr con tsx: `node <tsx>/dist/cli.mjs --test _bot-query.test.ts`).
- **Bot: medidas dichas con palabras (código, ✅ desplegado en la grande 2026-10-13 `f3af756`):** `spokenMeasures`/`parseBotQuery` en `chatbot-tools.service.ts` (SOLO el bot; el POS no pasa por ahí). "media"/"media pulgada" → 1/2, "tres cuartos" → 3/4, "tres/cinco octavos" → 3/8, 5/8, "cuarto de pulgada" → 1/4, "pulgada y media"/"dos y media"/"pulgada y cuarto" → 1-1/2, 2-1/2, 1-1/4. Lo convertido es EXACTO (`exactFractionRegex` sobre nombre + searchKeywords): "tee de media" no trae 1-1/2" y "pulgada y media" no trae 1/2" (el "1:*" del tsquery traía todo lo de 1/2"). NO se tocan: "cuarto" solo (cuarto de galón), "media caña/docena/caja…", "medio" (pelo/azul medio, medio pliego), fracciones escritas por el cliente. Se descartó hacerlo con sinónimos: "1/2" también está en los 421 nombres con 1-1/2"/2-1/2" ("clavo de media" ofrecería un clavo de 1-1/2"). **Pruebas:** 17 tests (`_bot-query.test.ts`, 45 frases); comparación en el servidor con conexión SOLO LECTURA (`default_transaction_read_only=on`) de `searchProducts` de producción (a45f961) vs nuevo con las 456 búsquedas reales del piloto + 55 frases: 453 idénticas, 38 pasan de 0 a resultados correctos, 0 pierden resultados.
- **Bot: pulgadas escritas + "no lo tenemos" con resultados parciales (código, ✅ desplegado en la grande 2026-10-13 `f3af756`):** (A) `6"`, `6 pulgadas`, `1/2"`, `7 1/4"`, `4.1/2"` → medida EXACTA. Pulgadas enteras: el número solo, sin cifra pegada (60, 6.10, 6-1/2) ni unidad detrás (6MTS, 60MM, 6 PZAS, 6V, 24 DIENTES), porque los nombres a veces no traen la marca ("DISCO SIERRA MADERA 7 PROMAKER"). Ojo: "GR"/"G" en discos es grano, "12 M/PLASTICO" es mango, "(6",7",8")" es lista. "tubo pvc 6"" pasa de 56 (con 1/2", 3/4"… por el "6MTS") a los 18 de 6". (B) `buscar_productos` devuelve `nota` cuando hay más resultados de los 10 que ve el bot, y el prompt le prohíbe decir "no lo tenemos" en ese caso: debe buscar con más detalle o preguntar; además pasa las medidas con su marca de pulgadas. **Pruebas:** 19 tests; regex verificadas en Postgres (24 casos); comparación en el servidor en SOLO LECTURA (543 búsquedas: ninguna sin medidas cambió, 40 pasan de 0 a resultados; "tubo 3 1/2"" pasa de 33 a 0 y es correcto: no hay tubos 3-1/2"); IA real (Haiku) en una copia desechable `grande_test`, 14 escenarios ×2: tubo pvc 6" con y sin comillas, tee/adaptador de media, clavo de media (pregunta la medida), pulgada y media, esmalte cuarto, disco 7", caucho marfil (84 → vuelve a buscar "caucho marfil"), llave de bola 1" (nunca dice "no lo tenemos"). Hallazgo aparte: LIMA MEDIA CAÑA 8" COVO tiene precio 0 → el bot no la muestra.
- **Sinónimo `amp` → amperios/amperio (196 productos, eléctricos/soldadura) en PRODUCCIÓN.** POS comparado antes/después con su misma consulta en 532 búsquedas: 525 idénticas, 7 cambian (todas de amperios) y solo ganan resultados.
- **Cierre del día 13 (todo con el bot viejo: último mensaje 5:24 PM, deploy ~7:15 PM):** 65 conversaciones (59 ayer), 78 respuestas, acierto 79% de las calificadas (86% ayer; 50 👍 / 13 👎 / 15 sin calificar), 3 escaladas correctas, búsquedas sin resultado 42% (37%), $0,11. De las 120 búsquedas en 0 del día, 20 ya traen resultados con lo de hoy (tee/adaptador de media, loza acero, selchas, vituplas, breaker triple, extrafino, manto flex, "6 metros").
- **Sinónimos de la noche (PRODUCCIÓN, sin deploy):** `cuarto` → 1/4 (7 productos CUARTO: Ekocemento, Ekoadhesivo, Maxiesmalte, Maxifondo; el bot ofrecía Bituplast 1/4 agotado en vez del Ekocemento cuarto); `wall panel` → walpanel/wallpanel (80); `pletina` → platina/platinas (12); `amarre techo` → "amarres de zinc"/zinc (1); `sika` → zica (11); `galvanizada`/`galvanizado` → garbanizada/garbanizado. "prepintadas" NO (decisión del usuario). POS 546 búsquedas antes/después: 538 idénticas, 8 cambian (solo esas palabras) y solo ganan.
- **Venta cruzada ACTIVADA (16 reglas, PRODUCCIÓN):** análisis de 23.009 facturas de 90 días (% que lleva ambos y "lift") + "Probar regla" de cada una. Activas: poceta → lavamanos, canilla (31%, ×94; excluye herraje/asiento/balancín/desagüe…); cerámica → pego (54%; excluye pego/pega…); porcelanato → pego; codo pvc / tee pvc → pega pvc (excluyen rosca/conduit); electrodo → disco de corte/desbaste (39%); esmeril → discos con medida; cable → teipe (excluye usb/hdmi/utp…); manto → ekoprimer; caucho → brocha, rodillo (era la regla "pintura", que casi no disparaba: las pinturas se llaman CAUCHO/ESMALTE); esmalte → brocha; lámina zinc → amarre techo; acerolit → tornillo autotaladrante; wall panel → silicon; fregadero → sifón, canilla; llave paso → teflón. **En pausa:** taladro → mecha (2%; ya excluye autotaladrante/tornillo) y cabilla → alambre dulce (1 solo disponible). Descartadas: tubo→lámina, cemento→alambre (listas de obra), regadera/tanque (sin oferta encontrable). Máx 10 exclusiones por regla. Revisar mañana "Veces ofrecida" y 👍/👎 de esas respuestas.
- **Pendiente:** "laminas zinc prepintadas" (6 búsquedas), "flanche", "clavo de media", "fondo negro anticorrosivo" (¿fondo de herrería negro?), "manto flex" (ya trae 12 impermeabilizantes; confirmar qué es), LIMA MEDIA CAÑA 8" COVO con precio 0; ~~bot dice "no lo tenemos" cuando la búsqueda trae muchos~~ ✅ desplegado; copió mal un precio en divisas (Novacapa 2.70).

## 🗓️ Sesión 159 (2026-10-12) — Chatbot: venta cruzada

> **Estado: ✅ DESPLEGADA EN LA GRANDE (2026-10-12, commit `352cc8d`)**; 5 reglas iniciales en PAUSED en producción (el usuario las activa en Chatbot → Venta cruzada). Spec `docs/superpowers/specs/2026-10-12-chatbot-venta-cruzada-design.md` · plan `docs/superpowers/plans/2026-10-12-chatbot-venta-cruzada.md`. Migración `20261012160000_chatbot_cross_sell` (aditiva; en `fix-schema.sql`; siembra 5 reglas PAUSED: esmeril, taladro, pintura, cabilla, poceta).

- **Decisiones del usuario:** ofrecer CON precio en la misma respuesta; reglas por PALABRAS (no producto por producto); el análisis de facturas SOLO propone (el usuario activa); cemento "¿qué estás construyendo?" fuera de esta versión.
- **Cómo funciona:** `buscar_productos` agrega `ofrecer_tambien` a TODOS los productos disponibles del resultado (`ChatbotCrossSellService.suggestFor`, con memo por regla/término/medida; antes eran los 3 primeros y fallaba cuando esos venían agotados — lo detectó el usuario probando): regla ACTIVE cuyo trigger coincide con el producto (mismo tsquery/sinónimos del POS) y ningún "no aplicar si dice"; por término a ofrecer elige un producto disponible, no bloqueado, no variante, de la MISMA MEDIDA si la hay (4-1/2, 1/2, 10mm) y si no el más vendido; máx 2 por producto. El prompt lo ofrece solo al cotizar UN producto. `recordOffered` marca lo que el texto realmente mencionó (≥50% de las palabras; mira también búsquedas de mensajes anteriores) → no se repite en la conversación y suma "Veces ofrecida".
- **Análisis** (`ChatbotCrossSellAnalysisService`, cron lunes 3 AM Caracas + "Recalcular ahora"): 90 días de facturas, agrupa por primera palabra del producto, propone A→B con ≥20 facturas, ≥15% y lift ≥2 (máx 3 por A); no duplica reglas existentes (compara sin plural y por primera palabra).
- **Cambio pedido por el usuario (mismo día): se ofrece el TIPO, no un producto.** "Para aplicarlo también tenemos brochas y rodillos. ¿Quieres ver opciones?" / "discos de corte para 4-1/2"" — sin marca ni precio (había muchos tamaños y el bot elegía uno arbitrario, ej. brocha de 1-1/2" muy pequeña). `termAvailability` solo verifica que haya existencia del tipo (y de la misma medida); si el cliente dice que sí, el bot busca y lista. `ChatbotCrossSellOffer.term` reemplaza a `productId` (migración editada: nunca se desplegó).
- **Interruptor por regla "Usar la medida del producto"** (`useMeasure`, default true): encendido = "discos de corte para 4-1/2""; apagado en la regla de taladro (el 1/2" es la capacidad del mandril, sirven mechas de cualquier medida) → "también tenemos mechas".
- **También al enviar la foto:** `enviar_foto` devuelve el `ofrecer_tambien` del producto (con una nota), porque cuando el cliente elige de una lista el bot no vuelve a buscar y en conversaciones largas no ofrecía (detectado por el usuario). Verificado 3/3 + conversación vieja.
- **Conversaciones → botón "Continuar"**: abre una conversación de prueba en Probar bot para seguirla (cliente A vuelve a escribir después del cliente B).
- **Pantalla** `/chatbot/cross-sell` (permiso `chatbot-config`): pestañas Reglas (interruptor, editar, "Probar regla" con ejemplos reales) y Sugeridas (ordenadas por facturas juntos; Activar/Descartar).
- **Verificado en local (grande_db):** 8 tests puros (`apps/api/_cross-sell.test.ts`); análisis de 20.111 facturas → 249 sugerencias con sentido (paral→riel, poceta→lavamano, rodillo→camisa, socate→bombillo; cemento casi no aparece); bot con IA (2 corridas c/u): elige taladro de una lista → ofrece mecha ½" 1,40$; esmeril 4-1/2 → disco de corte 4½" 0,80$; pintura Pinteko → brocha; segundo taladro en la misma conversación → NO repite; listas y cemento → no ofrece. Discos de desbaste no se ofrecen porque están en stock 0.

## 🗓️ Sesión 158c (2026-10-12) — Dashboard: tarjeta Devoluciones y Ventas por vendedor solo con NC de mercancía

> **Estado: ✅ desplegado en la grande (2026-10-12, `352cc8d`).**

- Las NCV tienen dos orígenes: `MERCHANDISE` (devuelve productos, con renglones) y `MANUAL` (rebaja un monto/% de la factura, SIN renglones). El dashboard no los distinguía.
- Ahora la tarjeta **Devoluciones** (`getReturns`) y el "− $X devol." de **Ventas por vendedor** (`getSalesBySeller`) cuentan solo `origin=MERCHANDISE`. En la grande las NC por monto fueron $3,96 (jul), $283,54 (ago), $5,51 (sep) y $205,92 (oct a la fecha).
- **Pendiente (el usuario dijo "por ahora no"):** la NC por monto NO se resta de la Ganancia ni de Ventas con/sin brecha (esas tarjetas trabajan por renglón y la MANUAL no tiene renglones) → la ganancia sale inflada por ese monto. Ventas (neto), contado/crédito, grupo, fiscal y el dashboard del vendedor sí restan ambas (usan el total de la nota).

## 🗓️ Sesión 158b (2026-10-12) — Mayor: pedido mínimo, ubicación GPS del cliente y "Condiciones BCV" en el catálogo

> **Estado: ✅ DESPLEGADO EN EL MAYOR (2026-10-12, commit `bd05a93`)**, migración aplicada en `trebolmayor_db`. La grande y las demás NO lo tienen todavía (lo reciben inerte en su próximo deploy: mínimo 0 = sin mínimo). Migración `20261012120000_customer_min_order_location` (aditiva, IF NOT EXISTS, también en `fix-schema.sql`). Pensado para el mayor (portal de pedidos), pero el código viaja a todas las instancias inerte (mínimo 0 = sin mínimo).

- **Pedido mínimo** (`Customer.minOrderUsd`, 0 = sin mínimo). Decisión: **bloquear en el portal, no ocultar a compras** (ocultarlo haría que el cliente crea que lo envió y nadie lo despache). El portal muestra en la barra inferior "Mínimo $X · faltan $Y" y al guardar avisa; el servidor también rechaza (400) en `PortalService.createOrder/updateOrder` comparando contra el total a precio de lista (lo mismo que suma el portal). Borrar el pedido sí se permite. Los pedidos/facturas que monta el personal NO tienen mínimo. Se edita en la ficha del cliente (nuevo y detalle).
- **Ubicación GPS** (`latitude`, `longitude`, `locationAccuracyM`, `locationUpdatedAt`): componente `components/customer-location-field.tsx` con botón "Tomar ubicación actual" (`navigator.geolocation`, alta precisión; requiere HTTPS, avisa si la precisión es > 100 m), enlace a Google Maps y "Quitar". El servidor valida lat/lng juntas y rangos, y sella `locationUpdatedAt` solo si cambian las coordenadas. En **Pedidos de clientes** (detalle) sale "Ver ubicación para el despacho".
- **Catálogo con fotos**: el checkbox "Condiciones" pasó a radio **Sin condiciones / Condiciones $ (-10% / -5%) / Condiciones BCV (-6% / -3%)**; parámetro `conditions=usd|bcv` (`withConditions=true` sigue valiendo como $). La contraportada BCV es idéntica salvo los porcentajes y la banda inferior: "PRECIOS A TASA BCV" (la de $ sigue con "PRECIOS A TASA BINANCE, ZELLE O EFECTIVO"), confirmado por el usuario.

## 🗓️ Sesión 158 (2026-10-12) — Chatbot: cliente pide más cantidad de la que hay

> **Estado: probado con IA real en local, NO desplegado** (el usuario pidió no hacer deploy). Va con el próximo deploy de la grande.

- **Decisión:** el bot NUNCA dice cuántas hay (stock del sistema ≠ físico, no regalarle el inventario a la competencia, el asesor puede ofrecer otro almacén/lo que viene/equivalentes). Si no alcanza: "en este momento no tengo esa cantidad, un asesor te confirma cuántas se pueden apartar" + escala.
- `buscar_productos` acepta `cantidad` opcional → cada producto trae `alcanza` (vendible − apartado ≥ cantidad). Solo el booleano, nunca el número.
- `escalar_a_asesor` acepta `codigo` + `cantidad`; el servidor agrega al resumen del asesor `[Stock en sistema, NO se le dijo al cliente] CODE NOMBRE: pidió N, hay X disponibles, Y apartadas en facturas en espera` (`ChatbotToolsService.stockNote`).
- Unidades: en la grande los 10.100 productos tienen `saleUnit = UNIT` (incluso cable por metro o cemento por kilo), así que no se usa; el prompt le dice al bot que si la medida pedida no es claramente la misma en que se vende, escale.
- **Bug corregido (ya existía):** `reply()` solo guardaba el texto de la ÚLTIMA vuelta con la IA; si el bot escribía la cotización y en la misma vuelta llamaba a `enviar_foto`/`escalar_a_asesor`, el cliente recibía solo "Te envié la foto" sin precio. Ahora junta el texto de todas las vueltas.
- **Probado (local, grande_db):** 2000 sacos de cemento (hay 1260 libres) → explica y escala con nota; 10 sacos → cotiza normal + foto; 300 m de cable #12 (hay 15.35) → escala; "cuánto cuesta el cemento" y luego "dame 1500" → escala con codigo/cantidad.

## 🗓️ Sesión 157b (2026-10-11) — Chatbot Fase 2: el bot dentro de Trinity (piloto desplegado en la grande, bot apagado hasta configurarlo)

> **Estado: programado y PROBADO CON IA REAL en local (2026-10-11)**: 17 conversaciones de la prueba de factibilidad, 0 datos inventados, escaladas correctas (horario, regateo, técnica), resistió la manipulación del precio, reconoció la foto del pego Maplex. ~3–4 s por respuesta, **~$0.0005 por conversación** (17 conv = $0.009). Créditos: el plan Max del usuario trae **USD 100/mes en créditos de API** (organización "Diego's Individual Org"; vencen cada mes; no cubren Claude Code) → cubren el bot de sobra. Clave local `trinity-local-pruebas` (90 días) en `apps/api/.env`. NO desplegar a propósito: si se despliega otra cosa, el bot viaja **apagado** (`ChatbotConfig.enabled=false`) y **sin clave** (`ANTHROPIC_API_KEY` no existe en los servidores) → no hace nada; solo ADMIN ve el menú CHATBOT. Spec `docs/superpowers/specs/2026-10-11-chatbot-bot-trinity-design.md` · plan `docs/superpowers/plans/2026-10-11-chatbot-bot-trinity.md`. Migración `20261011150000_chatbot` (aditiva; en `fix-schema.sql`). Dependencia nueva `@anthropic-ai/sdk` en el API.

- **Decisiones:** API directa de Anthropic (no OpenRouter; OpenRouter sigue para la lectura de facturas con Gemini), modelo `claude-haiku-5-5`, esfuerzo `low`. Excepciones al −10% en divisas (cemento, etc.) → "lo confirma un asesor". Bs solo si lo piden (tasa guardada del día). Foto siempre si cotiza 1 producto. Textos fijos editables.
- **API `modules/chatbot/`** (permiso nuevo `chatbot`, solo ADMIN por defecto): bucle manual de herramientas (máx. 6 vueltas) con `buscar_productos`, `enviar_foto`, `calcular_bolivares`, `escalar_a_asesor`; historial append-only (`ChatbotMessage.apiContent`, los bloques de razonamiento se reenvían intactos); tope de gasto mensual; error de IA / refusal / max_tokens → mensaje "te paso con un asesor" + conversación ESCALATED. Fotos del cliente → JPEG ≤1200px en Spaces `chatbot/<conv>/` y a la IA por URL.
- **Buscador del bot** (mismo motor del POS + sinónimos): quita relleno ("precio del cemento" → "cemento"), 200 candidatos, orden: nombre que empieza por lo buscado → normal antes que (ROTO)/(SEGUNDA) → **más vendido** (nº de facturas 90 días) → disponible → relevancia. **(B) y (D) NO son variantes**: el cemento que se vende en la grande es "CEMENTO GRIS (42.5KG) SELLADO (B)" (3.801 facturas/90 días). Disponible = vendible − apartado en facturas en espera; nunca cantidades.
- **Pantallas:** Chatbot → Probar bot (`/chatbot`: chat con fotos + panel "qué hizo el bot" con búsquedas/costo + buscador sin IA), Conversaciones, Búsquedas sin resultado (botón "Crear sinónimo" → `/catalog/synonyms?nuevo=`), Configuración.
- Bloqueados para la venta: el bot los ve como "no disponible" y sin precio (no dice "no lo tenemos" ni manda a los aliados). Trato de "tú" siempre.
- **Verificado en local:** typecheck API/Web; buscador con consultas reales (cemento, pego, plantas, cable); bot apagado → 409; clave inválida → 401 manejado (escala con `error_ia_401`, no se rompe el historial); navegador sin errores en las 4 pantallas.

**🧪 PILOTO (modo sugerencia manual) — ✅ DESPLEGADO SOLO EN LA GRANDE (2026-10-11, HEAD `5e97c27`)**: migraciones `20261011150000_chatbot` + `20261011170000_chatbot_rating` aplicadas; sin `ANTHROPIC_API_KEY` en el servidor todavía (el bot no responde hasta que se cargue). Las otras 6 instancias recibirán el código en su próximo deploy (inerte: apagado, sin clave). Flujo: quien atiende el WhatsApp copia la pregunta del cliente en **Chatbot → Probar bot**, revisa la respuesta, usa **Copiar / Copiar foto** y la pega en WhatsApp, y califica 👍 (la usó tal cual) / 👎 (la corrigió). El % de acierto sale en **Chatbot → Conversaciones**. Permisos: `chatbot` (usar el bot) se le da al rol de quien atiende; `chatbot-config` (precios/textos/tope) solo ADMIN.
- Ajustes por la prueba: el bot cierra cada respuesta con una pregunta ("¿Buscas algún otro producto?"); con 1 producto manda la foto sin preguntar; no escala por preguntas de precio; **se ignora un `escalar_a_asesor` que venga en paralelo con otras herramientas** (Haiku lo mandaba basura: motivo "prueba", resumen "PLACEHOLDER"). Regresión de 19 conversaciones: escaladas solo las correctas, ~$0.01 en total.
- Siguiente: **venta cruzada por datos de facturas** (qué se compra junto, con "lift" para que cemento/tubo no salgan siempre; lista de exclusión; "¿qué estás construyendo?" para el cemento).

**⏳ Pendientes:**
1. ~~API key + prueba con IA real~~ ✅. **Producción (grande):** clave `trinity-produccion` en `/opt/Trinity/apps/api/.env` + `pm2 restart trinity-api`; llenar Chatbot → Configuración (encender, textos, excepción cemento); ~~activar sinónimos~~ ✅ (2026-10-11: 98 activas en la grande, 3.433 productos con sinónimos; quedan 8 pendientes con nota CONFIRMAR); dar el permiso `chatbot` al rol de quien atiende el WhatsApp. Para producción: clave aparte `trinity-produccion` (solo en el `.env` del servidor) + límite de gasto en la consola.
2. Cargar en Configuración los textos fijos (dirección, horario, delivery, pagos, aliados) y las excepciones (categoría CEMENTO, etc.).
3. Luego Fase 3: Chatwoot + WhatsApp (coexistencia con el número de WhatsApp Business actual).

## 🗓️ Sesión 157 (2026-10-11) — Sinónimos de búsqueda (Fase 1 del chatbot)

> **✅ DESPLEGADO Y VERIFICADO EN LAS 7 INSTANCIAS (2026-10-11, HEAD `b61698b`)**: migración aplicada y `searchVector` completo en las 7 BD. **106 reglas cargadas como PENDIENTES solo en la grande** (en las demás no hay reglas: el buscador solo cambia en las fracciones). Spec `docs/superpowers/specs/2026-10-11-sinonimos-busqueda-design.md`. Migración `20261011120000_search_synonyms` (aditiva; en `fix-schema.sql`).

- Pantalla **Catálogo → Sinónimos de búsqueda** (`/catalog/synonyms`, permiso `catalog` = ADMIN/SUPERVISOR/COMPRADOR): reglas "el cliente escribe X → productos cuyo nombre dice Y (en estas categorías)", vista previa en vivo de los productos afectados, pendientes/activas, activar en lote.
- Las palabras se agregan al índice de búsqueda: funciona en POS, artículos, compras, ajustes, conteos, exhibición y portal sin tocar esas búsquedas. La ficha del producto muestra "También se encuentra como".
- Fracciones exactas: "llave 1/2" ya no trae "2 X 1" ni "12".
- Verificado en copia de la grande: 137 búsquedas antes/después, **ningún resultado perdido** (salvo el ruido de fracciones, revisado a mano). "cabilla 3/8" → BARRA CON RESALTE 10MM; "cabilla media" → 12MM.
- Tienda: el snapshot exporta `keywords` por producto (falta que el buscador de la tienda lo use).

**⏳ Pendientes:**
1. ~~Desplegar~~ ✅ · ~~Cargar las reglas en la grande~~ ✅. Para cargarlas en otra empresa (las categorías se resuelven por nombre):
   `node deploy/synonyms/build-synonyms-sql.js > /tmp/synonyms.sql` y `psql <db> -v ON_ERROR_STOP=1 -f /tmp/synonyms.sql`.
3. **Encargado de ventas revisa y activa** las reglas. Las marcadas "CONFIRMAR" (3/8 = 9 mm, H.P = hierro pulido, malla ciclón = alfajol, alambre de amarre, taco = breaker, tobo = batea, aguarrás) solo si ventas lo confirma.
4. Siguiente: Fase 2 (bot en Trinity), con su propio diseño.

## 🗓️ Sesión 156 (2026-10-10) — Portal de pedidos para clientes (mayorista) · Catálogo con fotos: checkbox "Condiciones" + compartir en móvil · Reglamento en Mi Perfil

### 🛒 Portal de pedidos para clientes — ✅ DESPLEGADO Y VERIFICADO EN LAS 7 INSTANCIAS (2026-10-10, por el usuario)
> Verificado por SSH: grande, mayor, chica, total, turen, aceros y acerosmayor en HEAD `3d73524`; PM2 API+Web online; `/health` 200; rutas `/portal/*` y `/client-orders/*` mapeadas (401 sin token); migración `portal_pedidos_clientes` aplicada en las 7 BD (8 columnas, enum `CLIENT`, módulo `pedidos-clientes` en ADMIN/SUPERVISOR/CASHIER/SELLER); flags apagados en todas (el portal no se ve en ninguna empresa hasta activarlo); sin errores nuevos en los logs.
> Spec `docs/superpowers/specs/2026-10-10-portal-pedidos-clientes-design.md` · plan `docs/superpowers/plans/2026-10-10-portal-pedidos-clientes.md` (19 tareas, todas hechas). Migración `20261010120000_portal_pedidos_clientes` (aditiva, también en `fix-schema.sql`).

**⏳ Pendientes (los hace el usuario en la MAYORISTA, `mayor.eltrebol.app`):**
1. `/config` → activar **"Pedidos de clientes en línea"** y **"Conservar facturas en espera"**.
2. Ficha de cada cliente seleccionado → elegir **"Vendedor asignado"** y tocar **"Crear acceso"** (correo; si no tiene, uno inventado tipo `rif@mayor.eltrebol.app`). La clave temporal sale **una sola vez**; el cliente la cambia en su primer ingreso y cae en `/portal`.
3. Cobrar con calma el **primer pedido real** del portal en caja: el cobro de punta a punta no se pudo probar en local (usa el flujo de cobro existente sin cambios).
4. (Opcional) Ajustar en Configuración → Permisos por rol quién ve "Pedidos de clientes" (por defecto ADMIN/SUPERVISOR/CAJERO/VENDEDOR).
- Rol nuevo **CLIENT** vinculado a su ficha (`User.customerId`). Pantalla propia `/portal` (no el POS): "Mis pedidos" (varios abiertos, nota por pedido, borrar si está abierto) y "Mi cuenta" (estado de cuenta CxC + facturas con PDF). Editor `/portal/pedido/[id]`: misma búsqueda del POS (500 resultados, ofertas primero, mismo motor), foto, precio USD/Bs, stock y disponible, aviso suave al superar el disponible, `QtyInput` compartido.
- **Seguridad:** `ClientPortalGuard` global = lista blanca (un CLIENT solo llama `@PortalAllowed()`: `/portal/*` + auth); el cliente sale de la BD, nunca del body. `/portal/products` no devuelve costo/margen/proveedor/precio mayor. El DTO del pedido no acepta precio ni descuento (400). Portal apagado → 403 y login rechazado.
- Pedido = factura en espera normal (`fromPortal`, `portalNote`, `clientUpdatedAt`, `staffSeenAt`), con el **vendedor asignado** del cliente (`Customer.sellerId`, nuevo campo en la ficha). Si la empresa lo retoma en el POS queda "En proceso" para el cliente (409 al guardar, re-chequeo `FOR UPDATE`). Se factura al precio/tasa del día del despacho (el POS ya recalcula al retomar).
- Empresa: pantalla **Ventas → Pedidos de clientes** (permiso `pedidos-clientes`, por defecto ADMIN/SUPERVISOR/CAJERO/VENDEDOR; el vendedor arranca en "Mis clientes"), contador en el menú (nuevos/modificados sin ver), "Abrir en el POS" (`/sales/pos?retake=`, bloquea). En el cajón de facturas en espera: etiquetas "Cliente · nota" y "Modificado".
- `/config`: **"Conservar facturas en espera"** → el cron de medianoche no borra y el cajón del POS muestra todos los días.
- Huecos cerrados (todas las empresas): `GET /config` ya no entrega `creditAuthPassword`/`allowedIps` a no-ADMIN; límite de login 10 fallos por **IP+correo** cada 15 min (429); el refresh del token conserva el IP-lock. `QtyInput` del POS ahora acepta coma.
- Verificado en local (API con curl + navegador con puppeteer): lista blanca 403, búsqueda = POS (474 − 13 bloqueados/sin precio = 461), sin tasa → mensaje amigable, bloqueo EN_USO, contador, PDF propio sí / ajeno 403, conservar en espera, 429 al intento 11, coma en POS y portal. **No probado:** cobrar un pedido del portal hasta el final (usa el flujo de cobro existente sin cambios).
- Huecos A (cualquiera borra facturas en espera ajenas) y B (el servidor no valida precio editado del POS) se dejaron como están, por decisión del usuario.

### Catálogo con fotos y Mi Perfil

> ✅ **Desplegado en las 7 instancias** (primero en mayor con `7d97180`; luego en todas junto con el portal, HEAD `3d73524`). El reglamento de Mi Perfil es el mismo PDF en todas las empresas.
- Modal del catálogo con fotos: checkbox **"Condiciones"**; si está tildado sale la contraportada (condiciones de pago), si no, no. Backend: nuevo param `withConditions` en `QueryProductsDto`; la paginación al pie ya no descuenta la contraportada cuando no se incluye.
- **Mi Perfil:** botón "Reglamento interno" (tarjeta "Mis datos") que descarga `REGLAMENTO INTERNO GRUPO TREBOL.pdf`, servido estático desde `apps/web/public/docs/reglamento-interno-grupo-trebol.pdf` (pasa por el middleware → requiere sesión). Para cambiarlo, reemplazar ese archivo y redeployar.
- En teléfonos, "Generar PDF" baja el PDF y abre el menú de compartir del sistema (WhatsApp, correo…), igual que en cotizaciones. Botón con spinner "Generando..." mientras se arma.

## 🗓️ Sesión 155 (2026-10-09) — Ofertas vendidas · Gasto automático de nómina · Catálogo con fotos por categorías y stock · Editar recibos en borrador · RIF en el POS · Fix reporte Ventas por producto · Fotos Vencerámica en mayor

> ### ✅ DESPLEGADO Y VERIFICADO (2026-10-09, por el usuario) en las 7 instancias: grande, mayor, chica, total, turen, aceros y acerosmayor. Todas en HEAD `642d678`, migración aplicada, `/health` 200. **Avisar en cada empresa que dejen de cargar la nómina a mano en Gastos** (ahora se genera sola al cerrar la corrida).
> - Probado antes en local contra una copia de la BD de la grande. Trae una migración (`20261009120000_offer_sales_payroll_expense`, aditiva e idempotente; también en `deploy/fix-schema.sql`).

- **Fix `/reports/sales-product` ("Application error" al generar):** la pantalla leía campos con nombres distintos a los que devuelve la API (`totals.units`/`row.name`/`marginPct`… vs `totalUnits`/`productName`/`grossMarginPct`…). Se alineó la pantalla con la API, que ya usaba el PDF.
- **Artículos en oferta vendidos:**
  - Nuevo campo `InvoiceItem.wasOnSale`: copia de `Product.isOnSale` al facturar.
  - Filtro **"Solo artículos en oferta"** en `/reports/sales-product`, en pantalla y en el PDF (título "Articulos en Oferta Vendidos").
  - Solo cuenta ventas desde el deploy (decisión del usuario: guardar desde hoy).
  - El PDF de Ventas por producto (normal y de ofertas) pasó a **carta vertical** y **sin la columna Categoría**. Se agregó el parámetro `size` a `createDoc`; los demás reportes siguen en A4.
  - La columna de costo se llama **"Costo + brecha"** (PDF y tabla en pantalla).
    - El costo ya incluía la brecha: es el `InvoiceItem.costUsd` histórico, que guarda `effectiveCost` desde la Sesión 17. Solo cambió el título.
    - Verificado con datos reales: ELE14028 $458,32 → $549,99 en la factura (+20% global).
- **Gasto automático al cerrar la nómina:**
  - Se crea por el **total bruto**, sin restar deducciones, en la categoría "Nomina", dentro de la misma transacción que el cierre.
  - Modal de cierre nuevo para elegir de dónde sale el dinero: caja abierta + método, a crédito o sin caja.
  - Después de cerrar, la corrida muestra el gasto registrado.
  - `ExpensesService.create` se separó en `createInTx` para reutilizarlo.
  - Contexto: las 3 empresas ya cargaban la nómina a mano en "Nomina", la mayoría saliendo de caja. **Al desplegar, avisar que dejen de cargarla a mano**, porque si no se duplica.
- **Catálogo con fotos:**
  - El modal ahora lista todas las categorías tildadas, más "Sin categoria", con "Marcar/Desmarcar todas". Las destildadas no salen.
  - La selección se recuerda en el navegador. Parámetro nuevo `excludeCategoryIds`.
  - El catálogo en tabla no cambia (decisión del usuario).
  - Cada tarjeta muestra **"Stock: N"** (suma de almacenes) a la derecha del precio. Los productos agotados siguen mostrando "AGOTADO" sin precio ni stock.
- **Editar recibos (cobro/pago) en BORRADOR:**
  - Nuevo `PATCH /receipts/:id` (`ReceiptsService.update`).
    - Usa el mismo cálculo que crear (lógica extraída a `buildDraft` / `draftData`).
    - Bloquea la fila con `FOR UPDATE` como el `post`.
    - Solo DRAFT, sin cambiar el tipo; conserva número y creador; reemplaza los items y recalcula totales y diferencial.
  - `pending-documents` acepta `excludeReceiptId` para que el borrador editado no oculte sus propios documentos.
  - Front:
    - `/receipts/new?type=…&draftId=<id>` abre el formulario en modo edición, precargado con cliente/plataforma/proveedor, vendedor, notas, fecha, tasa y documentos con sus montos.
    - "Guardar cambios" y "Procesar recibo" actualizan ESE borrador (PATCH) en vez de crear otro.
    - Botón **Editar** en el detalle del borrador e ícono de lápiz en las listas de cobro y pago.
  - Probado en local (API + Chrome) con borradores de prueba, ya eliminados.
- **POS, modal "Cobrar Factura":**
  - El RIF/cédula del cliente sale en blanco, negrita y más grande, con su letra (`V-`/`J-`/`E-`, helper `fmtCustomerRif`); también en la cabecera del POS.
  - Fix: al quitar el cliente o limpiar la venta ahora también se borra el RIF (antes podía quedar el del cliente anterior).
- **Operaciones en BD de producción (sin código):**
  - **Usuarios de seguridad iguales a la grande:**
    - Total: HERBERT pasó a `hebert@gmail.com` con la clave de la grande, y se corrigió el nombre a **HEBERT** en el usuario y la ficha.
    - Aceros: LUIS ALEJO (`luis@gmail.com`) recibió la clave de la grande; se emparejó por cédula 18731773.
    - En ambos no se tocó el rol.
  - **Fotos Vencerámica en mayor:**
    - Se extrajeron fotos de 9 PDFs de listas de precios Vencerámica con `mupdf`.
    - Se cruzaron por ref. proveedor: modelo de 8 caracteres + terminación, ignorando el color.
    - Se subieron por `POST /products/:id/images` desde el propio servidor.
    - **Quedaron 29 de 35** productos Vencerámica con foto. Las 6 variantes de color usan la foto blanca de referencia.
    - Las 2 fotos recortadas a mano (Llave temporizada PLO00026 y Urinario Sidney PLO00042) se borraron porque al usuario no le gustaron.
    - Sin foto: esas 2 y los 4 combos "Poceta c/accesorio", que no tienen ref. proveedor.
    - Procedimiento en memoria (`fotos-desde-pdf-proveedor`).
- **⏳ Pendiente (detectado, NO corregido):**
  - En el detalle de un recibo en borrador (`receipts/[id]/page.tsx`), el botón **"Procesar"** no envía `cashSessionId`, así que el cobro no queda en la caja ni en el arqueo, solo en el banco.
  - Además, calcula los Bs con la **tasa de hoy** y no con `receipt.exchangeRate`.
  - El "Procesar recibo" del formulario de edición sí lo hace bien. Esperando decisión del usuario.
- **Deploy:**
  - Mayor se desplegó primero (≈3:03 PM, HEAD `7460ac8`, fuera de esta conversación).
  - Luego el usuario desplegó las 7 instancias a `642d678`.
- **Verificado en local** (copia `grande_test`, ya borrada):
  - El reporte con y sin filtro de oferta cuadra contra SQL.
  - Una factura nueva guarda `wasOnSale` true/false según el producto.
  - Cierre de nómina con caja (crea gasto, movimiento de caja y libro de caja), a crédito (gasto + CxP), sin caja, y con caja inválida (se revierte todo y la corrida queda en borrador).
  - Los gastos manuales siguen funcionando igual por sus 3 caminos.
  - El catálogo excluye categorías: 1.110 → 878 páginas al quitar la más grande, y 1 categoría sola sale correcta.
  - Las 3 pantallas probadas con Chrome sin errores de consola.

## 🗓️ Sesión 154 (2026-10-06) — Plataformas: KPIs · Selector de empleados en notificaciones · Traslados: tomar costo base del socio · Etiquetas de cajas por cliente

> ### ⏳ Commiteado y pusheado; FALTA DEPLOY.

- **`/receivables/platforms` (vista de análisis):** cada tarjeta de Cashea/Crediagro ahora muestra 4 KPIs que siguen el filtro Desde/Hasta:
  - **Facturado total:** el valor completo de las facturas.
  - **Facturas con la plataforma:** "N de M" y el % sobre el total de facturas de la empresa.
  - **Financiado por la plataforma:** el $ y el % ponderado de la venta.
  - **Cuota inicial pagada por el cliente:** el $ y el % promedio.
- Estos KPIs reemplazan el número grande de la cabecera, que era el financiado aunque decía "ventas", y los 2 recuadros que solo mostraban porcentajes.
- **Backend** (`receivables.service.platformAnalytics`, consulta G): ahora agrupa por factura y devuelve `initialUsd`/`initialBs` = Σ(total de la factura − CxC de la plataforma en esa factura).
- **Verificado contra la BD de la grande, septiembre 2026:**
  - Cashea: 2.099 facturas de 7.389, $283.541 facturado, $211.182 financiado, $73.620 de cuota inicial.
  - Crediagro: 40 facturas, $7.772 facturado, $2.499 financiado, $5.273 de cuota inicial.
- **Fix (reportado por el usuario en local):** Financiado + Cuota inicial no daba el Facturado (Cashea, 12 meses local: −$2.437,86).
  - **Causa:** 29 CxC de facturas RETURNED (cambios de producto) contaban en el financiado pero no en el facturado ni en la cuota inicial, que filtraban solo facturas vigentes.
  - **Solución:** la consulta G usa el MISMO conjunto que el financiado (CxC por `createdAt`, factura en cualquier estado). Ahora cuadra al centavo; verificado vía API en 12 meses, septiembre y octubre.
  - **Porcentajes:** financiado% e inicial% ahora son sobre el facturado (suman 100%, antes "promedio" no cuadraba) y se muestran en etiquetas de color.
  - **Ojo:** las cifras de septiembre de arriba eran con el criterio anterior; el facturado y la cuota inicial de Cashea ahora suben un poco al incluir las facturas devueltas.
- **`/rrhh/notificaciones` — selector de empleados nuevo** (reemplaza el `<select multiple>` nativo, que obligaba a usar Ctrl y era inusable en el teléfono):
  - Componente `EmployeePicker`: buscador sin tildes por nombre o código, chips de departamento, "Marcar/Desmarcar los N visibles", filas tocables completas y los elegidos arriba como etiquetas con ✕.
  - También se usa en "A un empleado", con selección única.
  - El modal es full-screen en el teléfono, con cabecera y botones Cancelar/"Enviar a N" fijos.
  - Valida que haya destinatario o departamento antes de enviar.
  - Probado en local con Chrome automatizado, en escritorio y a 390 px (con datos de la grande). La prueba detectó que varios toques rápidos se pisaban; se corrigió con un updater funcional.
- **Traslados entre empresas — tomar el costo base del socio al recibir:**
  - **Al enviar** (send/approve), cada ítem lleva además `baseCost`, el `costUsd` puro (sin brecha) del que envía.
  - **Al recibir**, si hay productos con costo distinto, se abre una pantalla estilo "procesar compra": costo anterior → nuevo, brecha, % de ganancia y precio detal/mayor actual → nuevo, en rojo si sube y verde si baja, con el % de cambio. Es tabla en PC y tarjetas en el teléfono.
  - **"Sí, tomar costos y recibir"** actualiza el costo y recalcula los precios manteniendo el % de ganancia (decisión del usuario). Costo manual = no se toca; precio manual = cambia el costo y conserva el precio.
  - **"No, solo recibir"** = comportamiento anterior.
  - **Probado en local** sobre una copia desechable de la BD (grande_test) con 6 casos: sube, baja, mismo costo, costo manual, precio manual y sin baseCost. Lo guardado coincidió exactamente con la vista previa; la CxP y los movimientos quedaron igual que antes.
  - **No probado:** el envío real entre dos instancias (no hay socio en local).
  - **Deploy:** hace falta en ambos lados (total+totalturen, aceros+acerosmayor). Si solo se actualiza el que recibe, no aparece la pantalla porque no llega `baseCost`.
- **Etiquetas — pestaña nueva "Cajas por cliente"** en `/inventory/etiquetas`:
  - **Para qué:** marcar las cajas de las ventas al mayor que van en un mismo camión para varios clientes (ej. "FERREAGRO LA SABANITA, C.A. · 24 UND").
  - **Cómo:** se busca por factura o cliente (autocompleta nombre, RIF y dirección) o se escribe a mano. Las cajas se cargan como filas de contenido × cantidad, y sale una etiqueta por caja con "CAJA n/N", factura y fecha. Hay vista previa en vivo.
  - **Endpoint:** `POST labels/boxes/pdf` (DTO `GenerateBoxLabelsDto`).
  - **Probado en local:** búsqueda de factura real, PDF de 4 cajas y casos límite (nombre y contenido muy largos, sin contenido ni numeración, etiqueta de 100×75 mm, cliente vacío → 400). Los PDF se renderizaron a imagen para revisarlos, y la pantalla se probó en PC y en teléfono.
- **Etiquetas de cajas — fixes reportados por el usuario en local:**
  - **Vista previa ≠ PDF:** el preview HTML aproximaba el auto-ajuste con otro interlineado y otro reparto de alto, así que mostraba el nombre en 1 línea y el PDF en 2. Ahora el preview ES el PDF real (endpoint con `previewOnly`, dibujado con pdf.js); verificado idéntico en PC y teléfono con "AGROINDUSTRIAS EL INTENTO, C.A".
  - **Build:** el worker de pdf.js va en `public/pdfjs/` (empaquetado rompía `next build`) y se agregó `pdfjs` al `matcher` del middleware. `next build` OK y probado con `next start`: el worker responde 200 `application/javascript` y la vista previa se dibuja.
  - **PDF:** la dirección ahora sí ocupa hasta 2 líneas (antes se cortaba en 1 por calcular el tope sin interlineado). Una palabra larga ya no se parte (`fit` revisa el ancho de la palabra más larga). La línea de factura/fecha ya no salta de línea en etiquetas angostas.
  - **Letra según el largo del nombre** (reportado con "CENTRAL AZUCARERO PORTUGUESA, C.A."): sin contenido, un nombre largo se estiraba a 4 líneas y llenaba la etiqueta. `fit` ahora limita el nombre a 2 líneas (3 si ni al mínimo cabe) y el contenido a 3: los nombres cortos quedan grandes y los largos se achican. Sin contenido, nombre + RIF van juntos y centrados. Verificado con 7 variantes (corto/largo/muy largo, con y sin RIF, contenido y dirección).
  - **Lista "Cliente destino":** quedaba DETRÁS de la tarjeta "Cajas" (el `backdrop-blur` de `.card` crea su propio contexto de apilado; se arregló con `relative z-30`). Ahora muestra el nombre completo con N° de factura + fecha debajo (antes se cortaba en el teléfono), se cierra al tocar fuera o con Escape, y avisa "Sin resultados".
- **Regla de negocio aclarada con el usuario:** las CxC de plataforma de facturas RETURNED se dejan abiertas a propósito (es un cambio de producto que se re-factura con el saldo a favor). Se cuentan como financiado y pendiente. Ver PROJECT.md.

## 🗓️ Sesión 153 (2026-10-05) — PDF de factura de compra: textos largos ya no se montan · operaciones en BD

> ### ✅ DESPLEGADO Y VERIFICADO (2026-10-05 ~20:10 Caracas) en las 7 instancias: grande, mayor, chica, total, turen, aceros, acerosmayor — todas en HEAD `0238021`, PM2 online, `/health` ok con BD, web responde. Sin errores nuevos en logs post-deploy (incluye también la Sesión 152).

### 1) Fix PDF factura de compra (`purchase-orders-pdf.service.ts`)
- **Problema (reportado en mayor, FC-00129):** nombre/dirección del proveedor largos se partían y la 2da línea se montaba sobre el campo de abajo / se salía del recuadro.
- **Causa:** en pdfkit `lineBreak: false` **NO evita el salto si se pasa `width`** (solo omite el ancho por defecto). `labelValue` pasaba `width` → wrap con Y fija.
- **Fix:** helper `fitText()` (1 línea: reduce fuente hasta `minSize` y si no cabe recorta con "..."). `labelValue` lo usa (proveedor + cuadro de info). **Dirección del proveedor** hasta 2 líneas con elipsis y el recuadro crece. También código/descripción de ítems, nombre/RIF/dirección de la empresa (sin logo) y Observaciones (ahora wrap real sumando su alto).
- Verificado renderizando con datos reales de FC-00129 y un caso extremo (nombre 90 car., dirección 160 car., nota larga).
- **Pendiente:** `islr-retention-vouchers-pdf` y `retention-vouchers-pdf` tienen el mismo `labelValue` con el mismo bug.

### Operaciones por BD (sin código)
- **Usuario `trebolnk@gmail.com`:** clave de la grande copiada (hash) a chica, total y aceros (totalturen ya la tenía; mayor y acerosmayor no tienen el usuario). En chica `mustChangePassword` → false.
- **grande:** eliminada la factura de compra **FC-00573** (VENCERAMICA, $16.853,72, crédito, no fiscal, PROCESSED): stock revertido en Almacén Principal, borrados sus 4 `StockMovement`, la CxP (sin pagos), ítems y la factura. Costos/precios de los 4 productos se dejaron como los puso la FC (pedido del usuario). Queda hueco en el correlativo.

## 🗓️ Sesión 152 (2026-10-02) — Reporte "Margen de ganancia" cuadra con el KPI Ganancia del dashboard + botón "¿Cómo se calcula?"

> ### ✅ DESPLEGADO junto con la Sesión 153 (2026-10-05) en las 7 instancias.

### 1) Fix cálculo del reporte `/reports/profit-margin` (no cuadraba con el dashboard)
- **Problema (reportado por el usuario):** el total de ganancia del reporte no coincidía con el KPI "Ganancia" del dashboard para el mismo rango.
- **Causa:** `reports.service.profitMargin()` calculaba distinto a `dashboard.service.getProfit()`: (1) sumaba el IVA a las ventas en vez de restarlo, (2) no restaba las devoluciones (NCV), (3) no excluía ventas a empresas del grupo.
- **Fix:** se reescribió `profitMargin()` replicando `getProfit()`: ingreso **neto de IVA** (`totalUsd − ivaAmount`) siempre; **resta las NCV POSTED** de las facturas del período al **costo histórico** de la factura original (o costo efectivo con brecha como respaldo vía `resolveBregaPct`/`effectiveCost`/`buildCategoryBregaMap`); **excluye** `isGroupCompany`; totales desde valores crudos (redondeo único) para cuadrar al centavo. Corrige también el **PDF** (reutiliza el mismo método).
- **Verificado en local** (grande_db): script que replica ambas fórmulas → `dashboard.profitUsd == report.totalProfitUsd` con **diff 0** en todas las fechas con datos (14/09 $4.335,18, 15/09 $3.901,71, 16/09 $210,16, 28/09 $0,22). Typecheck API OK.
- Columnas por producto (Ventas/Costo USD) ahora también netas de IVA y de devoluciones.

### 2) Botón "¿Cómo se calcula?" en el reporte
- Reutiliza `MetricsHelpButton` (Sesión 151) en la cabecera de `/reports/profit-margin`.
- `lib/metrics-help.ts`: sección nueva "Reporte de margen de ganancia" con `pmVentas`, `pmCosto`, `pmGanancia`, `pmMargen` (fórmulas + viñetas: IVA siempre descontado, excluye grupo, resta devoluciones, costo histórico/brecha) + export `PROFIT_MARGIN_METRIC_KEYS`.
- **Regla:** si cambia `reports.service.profitMargin()`, actualizar el texto en `PROFIT_MARGIN_HELP`.
- Web compila (`✓ Compiled`), typecheck de los 2 archivos tocados sin errores.

### Operaciones por BD en esta sesión (sin código)
- **mayor (trebolmayor_db):** reactivada la cotización **COT-0002** (EXPIRED → APPROVED, `expiresAt` +15 días) para poder facturarla. OJO: al convertir, los Bs se recalculan con la tasa BCV de hoy.
- **grande (trinity_db):** CxP **CXP/26-000340** y **CXP/26-000342** → campo "Serie (factura proveedor)" = **"A"** (`Payable.serieProveedor` + sincronizado `PurchaseBookEntry.supplierSerie` del libro de compras, en una transacción).
- **grande (trinity_db):** factura **NE1-26-00003588** (serie "Caja Notas 1", no fiscal, sin IGTF), el cajero registró $20 en **EFECTIVO** en vez de **DOLAR** (mismos montos: $20 = Bs 17.331,22 @ 866,5612). Se cambió: `Payment.methodId` → DOLAR; `CashLedgerEntry` (sesión aún OPEN) → método DOLAR y `currency` BS→USD; y se **creó el `BankMovement`** IN/COBRO de $20 en **"Principal Divisa"** (DOLAR tiene `bankAccountId`; EFECTIVO no, así que no había movimiento que borrar), fecha = `paidAt`, mismo formato que un cobro normal. **GOTCHA:** al cambiar el método a mano hay que revisar los 3 registros (pago, caja, banco). El endpoint `PATCH /invoices/:id/payments` sincroniza el banco solo, pero a propósito NO permite cambiar `isDivisa`/`isCash` (por el IGTF y el arqueo), por eso este caso fue por BD. Trinity no tiene libro mayor contable.

### Hallazgo pendiente — NC por monto (`origin MANUAL`) no restan de la Ganancia
- Las NCV por monto/porcentaje **no crean `CreditDebitNoteItem`** (solo totales). "Ventas (neto)" y "Devoluciones" sí las restan (usan `totalUsd` de la nota), pero `dashboard.getProfit()` y `reports.profitMargin()` recorren `note.items` → **las ignoran** y la ganancia sale inflada.
- Fix propuesto (sin hacer): restar `subtotalUsd` (sin IVA) de esas notas al ingreso y a la ganancia, con costo 0, en ambos métodos (+ actualizar `PROFIT_MARGIN_HELP` y la ayuda del dashboard).
- **Local:** la BD del API la decide el **`.env` de la RAÍZ** del repo (no apps/api/.env ni packages/database/.env) — estaba en `trebolmayor_db` (4 facturas); se alinearon los 3 `.env` a `grande_db`. Además `grande_db` (restore de agosto) estaba atrasado en migraciones → se aplicaron todas (incl. bancaribe) + `fix-schema.sql`; se resolvió el 500 de product-detail/suppliers por `Supplier.bankAccount` faltante.

## 🗓️ Sesión 151 (2026-10-01) — Dashboard: ayuda "¿Cómo se calcula?" + fix KPI Ganancia · Reporte de costos: total del grupo · Proveedores inactivos fuera de compras/gastos/CxP · Clientes de mayor (Excel Confía)

> ### ✅ DESPLEGADO EN LAS 7 INSTANCIAS (2026-10-01, deploy de Diego, HEAD `b1876b0`): inversiones, trebolmayor, eltrebol/ferre, total, totalturen, aceros, acerosmayor. Verificado por SSH: las 7 en `b1876b0` = `origin/main`; PM2 api+web `online` en los 4 droplets; `/health` ok (database ok) en :4000 y :4001 de cada droplet; `/suppliers?isActive=true` responde `401` (ruta OK); el `dist` compilado de cada API trae el fix de Ganancia (`RETURNED` en getProfit), `totalGroupCost` y el filtro `isActive` de proveedores, y los chunks web traen la ayuda del dashboard y el "— inactivo"; builds de hoy. Logs de error limpios desde el arranque. **Sin migraciones** en esta sesión.

### 1) Dashboard gerencial — botón "¿Cómo se calcula?"
- **Motivo:** el usuario no lograba cuadrar "Ventas (neto)" restando Devoluciones al bruto. Causa: el Neto resta las NC **de las facturas del período** (sin importar la fecha de la NC), mientras la tarjeta "Devoluciones" suma las NC **hechas en el período** (de cualquier factura). Son criterios distintos a propósito; se documentó para no olvidarlo.
- **Botón (?)** al lado de Hoy / Esta semana / Este mes / Personalizado en `/dashboard`. Reutiliza `MetricsHelpButton` (Sesión 69b) con variante `small`: solo el ícono con tooltip, mismo estilo que el botón de refrescar.
- `lib/metrics-help.ts`: `MetricHelp` gana campos opcionales `seccion`, `incluye[]` y `ojo`; bloque `DASHBOARD_HELP` + `DASHBOARD_METRIC_KEYS` con los 21 KPI en 5 secciones (Reglas generales, Ventas, Inventario, Cuentas y caja, Gráficas): período y %, fecha de la venta (paidAt; crédito cuenta al emitir), por qué Bruto − Devoluciones ≠ Neto, Ventas neto, Ganancia/margen/Prom./Otros ingresos, contado (resta Cashea/Crediagro), crédito, grupo, Cashea/Crediagro, Devoluciones, Clientes nuevos, Quiebre, Precisión de conteo, CxC/CxP, Resumen de caja, Gastos, timeline, vendedores, top/categorías, fiscal, brecha.
- `components/metrics-help-modal.tsx`: renderiza encabezados de sección, viñetas y la advertencia (ámbar). Alertas de inventario y Análisis de compras siguen igual.
- **Regla:** si se cambia un cálculo en `dashboard.service.ts`, actualizar también el texto en `DASHBOARD_HELP`.
- Probado en local con Chrome headless (desktop + móvil): 5 secciones, 21 KPI, sin errores JS.

### 2) Fix KPI Ganancia (devolución total restaba dos veces)
- **Bug** (código del 2026-07-31, `dashboard.service.getProfit`): excluía las facturas `RETURNED` de las ventas pero igual restaba la ganancia de sus NC (filtradas por `documentDate`) → una factura devuelta completa en el mismo período **restaba dos veces**.
- **Ahora** usa el mismo criterio que "Ventas (neto)": facturas `PAID/PARTIAL_RETURN/RETURNED` del período (sin grupo) y a cada una se le resta la ganancia de **sus propias** NCV, sin importar la fecha de la NC (costo histórico de la factura). Devuelta completa → 0; parcial → ganancia de lo no devuelto. Una devolución de una factura vieja baja la ganancia del mes de la factura, no del actual (igual que el Neto).
- **Impacto real en inversiones, septiembre** (calculado en prod, solo lectura): de **$84.409,89 → $86.583,77** (+$2.173,88): +$1.998,97 por 53 facturas devueltas completas que restaban dos veces y +$174,91 por anclar las devoluciones a la factura. Margen 18,10% → 18,11%.
- **Verificado en local** (copia de inversiones, 1–29 sep): API $79.538,56 = cálculo SQL independiente al centavo (criterio viejo daba $77.562,11); las 56 devueltas completas quedan en $0; fiscal+no fiscal y contado+Cashea+Crediagro+crédito+grupo = Ventas (neto).
- **Margen (explicado al usuario):** Ganancia ÷ ventas sin IVA, sin grupo, netas de devoluciones (sep local: $79.538,56 ÷ $440.823,63 = 18,04%). No es sobre la Ventas (neto) de la tarjeta (15,11%, trae IVA y grupo) ni sobre el costo (22,02% = recargo).

### 3) KPI "Costo de lo vendido" + "Inventario actual" — hecho y REVERTIDO
- Se implementó (`66d3b41`, verificado: costo $361.285,07 = Ventas sin IVA − Ganancia; inventario con brecha $769.237,68 en 6.331 artículos) y se revirtió (`cb3f5b5`) a pedido del usuario: no lo quiere en el dashboard que todos ven. El código queda en el historial por si se retoma.

### 4) Reporte "Costo de movimientos de stock" — Total del grupo
- `/stock-movements/report/costs` (PDF desde `/inventory/movements`): debajo del COSTO TOTAL muestra **"Total del grupo"** = costo de los movimientos cuyo documento origen es de un cliente empresa del grupo (`isGroupCompany`): facturas de venta (`SALE_INVOICE`) y NC de venta (`CREDIT_DEBIT_NOTE`, por el cliente de su factura original), con el mismo costo con brecha de cada línea. `getCostReport` devuelve `totalGroupCost`.
- Verificado en local (sep): filtrado por Venta → total $382.129,40, grupo $11.104,98 (= costo de las facturas al grupo calculado aparte); sin filtro → $910.350,13 / grupo $11.583,52.
- "El grupo" = clientes con la casilla **Empresa del grupo** (en inversiones: 17, p. ej. Inversiones El Trébol 2017, Aceros Portuguesa (B/D), Ferre Construcciones El Trébol (B/D), Total Tools, Jalil Khir, Autoconsumo, Galpón…).

### 5) Proveedores desactivados ya no salen para crear documentos
- **Bug:** compras/gastos pedían `/suppliers?isActive=true` pero `SuppliersService.findAll` ignoraba el parámetro (desactivar solo cambiaba la etiqueta y liberaba el RIF para otro proveedor). Ahora `findAll` respeta `isActive=true|false` (sin el parámetro devuelve todos).
- **Solo activos:** Nueva compra, Editar compra (lista para cambiar), Nueva CxP (`/payables/new`, pedido del usuario).
- **Activos + el ya asignado (marcado "— inactivo"):** Editar compra muestra el proveedor de la factura aunque esté inactivo (`billSupplier`); Gastos (al editar un gasto a crédito); fichas de producto (nuevo, editar, modal rápido) — así un producto viejo no aparenta perder su proveedor.
- **Todos:** filtro del listado de compras (para encontrar compras viejas de un proveedor inactivo) y el listado de proveedores (para reactivar).
- Importar factura con IA (`purchase-ai.service`): el auto-match por RIF/nombre solo considera proveedores activos.
- Sin tocar (siguen mostrando todos, a propósito): recibos de pago, retenciones IVA/ISLR, programación de pagos, recepciones, etiquetas, ajustes — trabajan sobre deudas/documentos existentes o son filtros.
- API y web compilan. No probado en ejecución local (la BD local no tiene proveedores inactivos); verificado en el `dist` desplegado.

### 6) Clientes de MAYOR (trebolmayor) desde Excel de Confía — datos en PRODUCCIÓN (sin código)
- Archivo `CONFIA CLIENTES MAYOR.xlsx` (35 filas). Las 2 columnas "DIRECCION" eran la misma dirección partida en 2 renglones → se unieron en `address`.
- **30 clientes creados** (CLI-000005 a CLI-000034) con script Prisma en el server: dry-run + una sola transacción, mismo control de RIF duplicado y correlativo `lastCustomerNumber` que `CustomersService.create`; `createdBy` = Diego Hernandez (ADMIN). Nombres tal cual el Excel; sin crédito ni "empresa del grupo" (el usuario pidió montarlos tal cual).
- **Saltados (5):** 4 ya existían (Moto Cars, El Trébol 2017, Ferre Lubricantes Acarigua, Amplia Lanza) y TOTAL TOOLS LLANO (mismo RIF que TOTAL TOOLS LOS LLANOS CA).
- **Formato RIF:** letra en `documentType`, `rif` **solo dígitos, sin guion** (convención de Trinity, ~99% de la grande). Primero se cargaron con guion (`41155343-3`) y se corrigió por UPDATE; también se limpiaron CLI-000002 (`J-406336220`) y CLI-000003 (`J408720876`), que tenían la letra dentro del RIF. Mayor queda con 35 clientes activos, correlativo en 34.

### Pendientes
- **RIF `888888`** de FERRE CONSTRUCCIONES EL TREBOL (CLI-000026) en mayor: inválido, venía así del Excel.
- **"Ventas sin IVA"** (base del margen) a la vista, y **alinear el reporte `/reports/profit-margin`**: hoy calcula con IVA, con grupo y sin restar devoluciones (~29% vs 18,04% del dashboard en sep).
- **"Total sin brecha"** en el reporte de costos: `InvoiceItem.costUsd` guarda el costo con brecha pero no el % usado → habría que derivarlo con el % actual (aproximado) o empezar a guardar el costo sin brecha.
- Reporte de costos **sin filtro de tipo** suma todos los movimientos en positivo (entradas y salidas), así que las devoluciones se suman en vez de restarse; para "costo de lo vendido" filtrar por tipo Venta.
- Menor: el modal de ayuda no cierra con Escape.

## 🗓️ Sesión 150 (2026-09-30) — Exportar pagos a Bancaribe (Excel para la plantilla del banco) · vistas móviles · fixes varios

> ### ✅ DESPLEGADO EN LAS 7 INSTANCIAS (2026-09-30, deploy de Diego, HEAD `a94bb83`, junto con la Sesión 149): inversiones, trebolmayor, eltrebol/ferre, total, totalturen, aceros, acerosmayor. Verificado por SSH: las 7 en `a94bb83` = `origin/main`; migración `20260930120000_bancaribe_export` aplicada y las 5 columnas presentes en las 7 BDs; PM2 api+web `online` en los 4 droplets; `/health` ok (database ok) y `GET`/`POST /payment-schedules/:id/bank-export` responden `401` (ruta existe) en las 7 APIs, revisadas en su puerto real (:4000 / :4001 en los co-locados). Sin errores de schema en los logs.
> Trae **1 migración aditiva** `20260930120000_bancaribe_export` (`Supplier.bankAccount`, `Supplier.bankDocType`, `PaymentScheduleItem.bankExportedAt/bankExportRate/bankExportAmountBs`), con `IF NOT EXISTS` y replicada en `deploy/fix-schema.sql`. Probada en BD local (migrate deploy OK). API y web compilan (`tsc --noEmit`).

### 1) Programación de pagos → Excel para "Generador de TXT Bancaribe"
- **Contexto:** la empresa paga a proveedores subiendo al banco un TXT que genera la plantilla oficial de Bancaribe (`Generador de TXT Bancaribe ... .xlsm`, macros VBA). Se analizaron sus macros: línea `PAP/<cta débito>//<banco>/<cuenta>/<CTE|AHO>//<monto>/<documento>/<nombre>/<ref>/<correo>/<teléfono>//`, validación módulo 11 de cuenta y RIF. **Decisión:** en vez de generar el TXT desde Trinity (riesgo de formato, p. ej. separador decimal según configuración regional), Trinity arma un **Excel con las columnas en el orden de la plantilla** y el usuario lo pega en la celda **C14** de la hoja Pagos; la plantilla del banco sigue siendo el último filtro. (También se analizó `Macro Pago Proveedores.xls` de Provincial/BBVA, ancho fijo; se descartó porque solo usan Bancaribe.)
- **Proveedor:** campos nuevos **Cuenta bancaria (20 dígitos)** y **Tipo de documento (R/C/P)** en `/catalog/suppliers/new` y `/catalog/suppliers/[id]`. El API guarda solo dígitos y **rechaza cuentas con dígito verificador inválido** (mismo algoritmo de la macro). Una cuenta por proveedor.
- **Helper** `apps/api/src/common/bancaribe.ts`: `isValidVeAccount`, `isValidRif`, `cleanBankName` (mayúsculas, sin acentos, Ñ→N, &→Y, máx 64), `cleanBankRef`, `bankDocument`, `supplierBankIssues`. Verificado contra cuentas/RIF reales que la macro marcó OK.
- **Botón "Exportar a Bancaribe"** en `/payment-schedules/[id]` (no en canceladas) → modal para **elegir las facturas que se pagan HOY** (casilla por proveedor para marcar todas). Muestra neto USD, Bs a la tasa de hoy y total seleccionado.
- **Reglas:** Bs = **neto USD del ítem (con el descuento de la programación) × tasa BCV de HOY** para todas las facturas (aunque se hayan registrado en Bs, la deuda vive en USD). **Una fila por proveedor** (suma de sus facturas). Referencia = número de la programación sin símbolos (`PSC-0006`→`PSC0006`). Sin tasa de hoy → no deja exportar. No seleccionables: NDC, ítems pagados y proveedores sin cuenta/doc o con cuenta/RIF inválido (con motivo y enlace "Completar datos").
- **Excel** (`POST /payment-schedules/:id/bank-export`): hojas **Pagos** (Nombre, Monto, Referencia, Cuenta, Tipo, Documento, Teléfono, E-Mail; cuenta/documento como texto), **Afiliacion** (formato del Directorio de la plantilla, para afiliar proveedores nuevos) y **Detalle** (factura, neto USD, tasa, Bs). Preview en `GET /payment-schedules/:id/bank-export`.
- **Anti doble pago:** al exportar se guarda por ítem `bankExportedAt/bankExportRate/bankExportAmountBs` → badge **"Exportado dd/mm"** en el detalle y confirmación al re-exportar. **Exportar NO marca pagado.**
- Plan: `docs/superpowers/plans/2026-09-30-exportar-pagos-bancaribe.md`.
- **Pendiente detectado (no tocado):** la programación **suma** las NDC al total del proveedor en vez de restarlas.

### 2) Vistas móviles (solo diseño, sin cambios de funcionamiento)
- `/rrhh/notificaciones`, `/bancos`, `/bancos/cuentas`, `/bancos/[id]` y `/settings/users`: tabla en desktop (`hidden md:table`) y **tarjetas en móvil** (`md:hidden`); encabezados y botones apilados; modales con scroll (`max-h-[90vh]`), padding reducido y botones apilados; montos largos con `break-all`. En `/bancos/[id]` y `/settings/users` las acciones por fila se extrajeron a funciones de render compartidas entre tabla y tarjetas.

### 3) Fixes y ajustes
- **Ajustes de inventario** (`/inventory/adjustments/[id]`): el campo **Cantidad** era `type="number"` + `Number()` por tecla → con locale es-VE el **punto** vaciaba el valor (se borraba todo) y no se podía borrar el **0**. Ahora es texto crudo (como el campo Costo) que acepta punto o coma y se parsea con `qtyOf()` al calcular/guardar/procesar.
- **Detalle de cotización** (`/quotations/[id]`): el botón Imprimir ahora es igual al del listado — elige **moneda USD/Bs** además de con/sin IVA, y en móvil **comparte el PDF** con el menú nativo (WhatsApp, correo).
- **Dashboard gerencial, KPI Ganancia:** el texto secundario "Con IVA de notas" ahora dice **"Otros ingresos"** (solo texto; el cálculo no cambia).

## 🗓️ Sesión 149 (2026-09-30) — Columna "Código / Ref. Prov" en notas de crédito/débito

> ### ✅ DESPLEGADO EN LAS 7 INSTANCIAS (2026-09-30, junto con la Sesión 150, HEAD `a94bb83`). Hecho desde la otra PC (commit `640609f`). Sin migraciones.
- `invoices.service` expone `supplierRef` en los ítems de la factura.
- `/credit-debit-notes/new`: nueva columna **Código / Ref. Prov** en las tablas de ítems de factura y de orden de compra (devoluciones).

## 🗓️ Sesión 148 (2026-09-29) — NCV motivo "Error de despacho" · KPI Ganancia sin IVA de notas · Aprobación de traspasos bancarios

> ### ✅ DESPLEGADO EN LAS 7 INSTANCIAS (2026-09-29, deploy de Diego, HEAD `ad06a7f`): inversiones, trebolmayor, eltrebol/ferre, total, totalturen, aceros, acerosmayor. Verificado por SSH: las 7 en `ad06a7f` = `origin/main`; `migrate status = up to date` en las 7 BDs; PM2 api+web `online` en los 4 droplets; `/health` ok (database ok) y `/bancos/summary` + `POST /bancos/movements/:id/approve` responden `401` (ruta existe, no `404`/`500`) en las 7 APIs. Sin errores de schema en los logs.
> 2 migraciones aditivas con `IF NOT EXISTS`: `20260929160000_return_reason_error_despacho` (enum `SalesReturnReason` + `ERROR_DESPACHO`) y `20260929170000_bank_transfer_approval` (enum `DynamicKeyPerm` + `APPROVE_BANK_TRANSFER`, `BankAccount.requiresTransferApproval`, `BankMovement.approvalStatus/approvedAt/approvedById/approvalKeyName/approvalNote`). También añadidas a `deploy/fix-schema.sql`. No se probaron contra una BD local (no había Postgres corriendo); API y web compilan (`tsc --noEmit`) y `prisma validate` OK.

### 1) Nuevo motivo de devolución de ventas (NCV): "Error de despacho"
- Enum `SalesReturnReason.ERROR_DESPACHO`; agregado al selector de `/credit-debit-notes/new`, al filtro del listado, al detalle y al PDF (`MOTIVO_LABELS`), y al `@IsIn` del query DTO.

### 2) Dashboard gerencial — KPI "Ganancia"
- El monto grande ahora **descuenta SIEMPRE el IVA**, incluso el de las notas de entrega (series no fiscales). El margen % y la variación vs. periodo anterior usan esa cifra.
- Debajo, texto pequeño **"Con IVA de notas: $X"** = la cifra anterior (IVA de notas contado como ganancia, regla de CLAUDE.md). `getProfit` devuelve `profitUsd` + `profitWithNoteIvaUsd` (neto de devoluciones, también separando su IVA de nota).

### 3) Bancos — aceptación de traspasos entrantes
- Checkbox **"Requiere aceptar los traspasos entrantes"** en la ficha de cuenta (`/bancos/cuentas`, icono escudo en la lista).
- Traspaso hacia esa cuenta: la pata IN nace `PENDING` y **no suma al saldo** hasta aceptarla (aviso en el modal de traspaso y en `/bancos`, con cantidad y monto por aceptar).
- En el libro banco (`/bancos/[id]`) botones **Aceptar / Rechazar** → piden **clave dinámica** con el permiso nuevo **"Aceptar/rechazar traspasos bancarios"** (hay que asignarlo a una clave en `/settings/dynamic-keys`). Queda registrado usuario, fecha, nombre de la clave (y motivo si rechaza) y se muestra bajo la descripción. También queda en `DynamicKeyLog`.
- **Rechazar** marca ambas patas `REJECTED` (tachadas, fuera del saldo) → el dinero vuelve a la cuenta origen sin borrar el rastro.
- Legs pendientes/rechazados no se concilian ni se borran; tampoco se puede borrar la salida de un traspaso cuyo ingreso está pendiente.
- `transferGroupId` ahora incluye `Date.now()` (antes dos traspasos iguales el mismo día compartían grupo).
- Formulario de traspaso: "Entra" se autorrellena con "Sale" mientras no se edite a mano (antes se quedaba con el primer dígito).

## 🗓️ Sesión 147 (2026-09-29) — Tienda online: mapa + datos de contacto · sección /ofertas · Módulo "Personalización de tienda" (banners autoadministrables)

> ### ⚠️ SIN DESPLEGAR — abarca DOS repos: **Trinity** (este) y **trebol-shop** (la tienda online, `Desktop/trebol-shop`). Todo en `main` y pusheado. Trinity trae **2 migraciones aditivas**: `20260929120000_store_banner` (tabla `StoreBanner`) y `20260929140000_store_icon_logo` (`Category.icon` + `Brand.logoKey`), ambas con `IF NOT EXISTS`. La tienda necesita su propio deploy (Vercel). **Ambos repos deben desplegarse para que la feature funcione end-to-end.**

### Tienda (trebol-shop): retoques + sección de ofertas
- **Footer:** mapa de Google (iframe→JSX) con "Cómo llegar"; dirección real (Calle 31 con av. 35 y 36, Acarigua 3303), teléfono +58 424-5731353, WhatsApp, correo `ventas@ferreteriaeltrebol.com`, horario Lun–Sáb 8am–8pm / Dom 9am–4pm, "más de 6 años". Mismo teléfono/correo en el Header.
- **Sección `/ofertas`:** muestra los productos con el flag "Oferta" (`Product.isOnSale`) activo. Se agregó `isOnSale` al **export del snapshot** (builder + service) como `offer`; la tienda lo lee (`getOfferProducts`), badge "Oferta" en `ProductCard`, link en el menú y footer. Es SOLO marcador (no cambia precio).

### Módulo "Personalización de tienda" (banners hero + franja de oferta, autoadministrable)
- **DB:** modelo `StoreBanner` (`placement` HERO/PROMO, título, subtítulo, tag, `imageKey`, link, orden, activo) + migración `20260929120000_store_banner`.
- **API:** módulo nuevo `store-customization` (`/store-banners`, CRUD **solo ADMIN** + subida de imagen a Spaces reutilizando `product-images`; `processBannerImage` WebP 1600px). Cada cambio dispara `scheduleExport()`. Los banners se exportan en `meta.json` (`fetchBanners` → URLs de CDN).
- **Web:** página `/store/personalizacion` (menú TIENDA) con secciones Hero y Promo: crear/editar/eliminar, subir imagen con preview, toggle visible, orden.
- **Tienda:** `HeroSection` y `PromoSection` ahora dinámicos con fallback; `getActiveBanners`/`getPromoBanner` leen de `meta.json`.
- **Aislamiento local↔prod:** ruta del snapshot configurable por env — `STORE_SNAPSHOT_PREFIX` (API) y `NEXT_PUBLIC_STORE_PREFIX` (tienda); en local = `store-local` para NO pisar el `store/` de producción. En prod queda `store` (default).

### Iconos de categoría (emoji) + logos de marca (imagen) autoadministrables
- **DB:** `Category.icon` (emoji) + `Brand.logoKey` (key de Spaces) + migración `20260929140000_store_icon_logo`.
- **API:** la ficha de categoría guarda el icono (dispara re-export); la de marca sube/quita logo a Spaces (`processLogoImage` WebP 512px, conserva alpha) vía `POST/DELETE /brands/:id/logo`; `findAll/findOne` de marcas devuelven `logoUrl`. El export incluye `icon` por categoría y `logo` por marca en `meta.json` (`fetchChrome`).
- **Web:** ficha de categoría con campo emoji + selector rápido; ficha de marca con subida de logo y preview; la **lista de marcas** ahora tiene columna de logo y el lápiz/nombre/miniatura abren la ficha (se quitó la edición de nombre en línea que confundía).
- **Tienda:** `getAllCategories`/`getAllBrands`/`getBrandBySlug` y `mapProduct` prefieren el icono/logo del snapshot; `store-config.ts` queda como fallback. Al tener logo, la marca deja de mostrarse como recuadro gris.
- **Local:** emojis cargados a las 30 categorías de `total_db`; `showInStore=true` en todos los productos para probar (9.516 visibles). Solo datos locales — producción intacta.

### Fix: RRHH no veía las respuestas de las notificaciones
- **Síntoma:** el empleado responde una notificación (acuse + comentario), pero RRHH (quien la creó) no veía la respuesta.
- **Causa:** la respuesta SÍ se guardaba (`NotificationRecipient.comment/ackState/ackAt`) y ya existía `GET /notifications/:id` (`detailForSender`) que la devuelve, pero la pantalla `/rrhh/notificaciones` solo mostraba contadores y no abría el detalle.
- **Fix (solo frontend):** filas de la tabla ahora clicables → modal de detalle que consume el endpoint existente y muestra por empleado: estado (Enterado/En desacuerdo/Pendiente), fecha del acuse y **el comentario/respuesta**. Sin backend ni migración.

### Mi Perfil: "Cuentas por cobrar" solo muestra las pendientes
- `GET /me/cxc` (`me.service.ts`) ahora filtra `status in [PENDING, PARTIAL, OVERDUE]` (antes `not CANCELLED`, así que salían también las `PAID`). Es el mismo filtro que ya usaba el KPI "Saldo por cobrar", así lista, contador de la pestaña y saldo cuadran. Solo API, sin migración.

---

## 🗓️ Sesión 145–146 (2026-09-28) — Buscador en compras · Mejoras al PDF de factura · Mi Perfil (abrir facturas + estados en español) · Clonar usuario a la grande · 2ª PC de desarrollo

> ### ✅ DESPLEGADO Y VERIFICADO EN LAS 7 EMPRESAS (2026-09-28, noche Caracas) — HEAD `10310f4` en inversiones, trebolmayor, eltrebol, total, totalturen, aceros y acerosmayor
> Commits `fb776be9`, `40b889a6`, `d0591aec`, `6d02c04b`, `1f12c0db` (+ docs `10310f4`). Web + API, sin migraciones nuevas (chica e inversiones estaban en `48ef631`, que ya tenía aplicada la de Sesión 141 `20260924120000_portal_empleado`).
> - **Orden:** primero la **chica** (eltrebol) como prueba; verificada OK → luego las demás.
> - **Respaldo pre-deploy (chica):** `/root/backups/predeploy-trebol_db-20260929-0034.dump` (`pg_dump -Fc`, 110 tablas; prefijo `predeploy-` para que la retención de 7 días de `/root/backup-db.sh` no lo borre) + commit previo `48ef631` en `/root/backups/predeploy-commit-20260929-0034.txt`. **Gotcha:** en la chica Postgres corre en **Docker** (no existe usuario `postgres` en el host) → el dump se hace con `pg_dump "$DATABASE_URL"` leyendo `/opt/Trinity/packages/database/.env`, igual que `backup-db.sh`.
> - **Verificación post-deploy (las 7):** PM2 `online` sin reinicios en bucle, `GET /health` → `status ok, database ok` en :4000/:4001 de cada server, sin migraciones fallidas. Los errores `digest` de Next.js en `trinity-web-error.log` de la chica son **anteriores** al deploy (log sin escribir desde 17:37 UTC). El health es `/health` (no `/api/health`, da 404).

### 🔎 Buscador unificado en `/purchases` (Sesión 145 · commit `fb776be9`)
- Barra de búsqueda estilo `/sales/invoices` (con debounce de 400 ms). Nuevo query param `search` en el endpoint `GET /purchases` que hace un `OR` case-insensitive sobre: **N° de documento** (`number`), **N° de factura del proveedor** (`supplierInvoiceNumber`), **nombre del proveedor** (`supplier.name`) y **RIF** (`supplier.rif`). Backend en `purchase-orders` (controller + service). Incluido en "Limpiar filtros".

### 🧾 PDF de factura — dos mejoras (`invoice-pdf.service.ts`)
- **Columna "Ref. Prov" más ancha** (commit `40b889a6`): antes el código del proveedor saltaba a la segunda línea. Se ensanchó ~14 px en las **4 variantes** de layout (fiscal/no-fiscal × con-peso/sin-peso), tomando el espacio de la columna Descripción, sin mover el resto. Reportado en factura del **mayor**.
- **Marca de descuento por artículo** (commit `6d02c04b`): cuando un ítem tuvo descuento (`InvoiceItem.discountPct > 0`) ahora se muestra "**-X% desc.**" en azul bajo el nombre del producto, igual que el badge de la página de detalle. Altura de fila ajustada para que no se encime.

### 👤 Portal "Mi Perfil" — dos mejoras (`me` module + `/mi-perfil`)
- **Abrir el PDF de las facturas propias** (commit `d0591aec`): nuevo endpoint `GET /me/facturas/:id/pdf` que **valida pertenencia** (`invoice.customerId === customerId` del empleado → 403 si no es suya) y reusa `InvoicePdfService.generatePdf`. Se exportó `InvoicePdfService` desde su módulo y se importó `InvoicesModule` en `me.module`. Botón "PDF" en la tabla de facturas (mismo patrón que recibos).
- **Estados en español** (commit `1f12c0db`): las pestañas Facturas y CxC mostraban los estados crudos en inglés (PENDING, PAID…). Se agregó mapa de etiquetas (Pendiente, Pagada, Parcial, Vencido, Dev. Parcial, Devuelta, Cancelada) + los colores que faltaban, reusando las traducciones de `/sales/invoices`.

### 🗄️ Clonar usuario chica → grande (producción, SIN código)
- Se copió el usuario **`angelimar@gmail.com`** (Angelimar Diaz, rol **AUDITOR**) de la **chica** (`trebol_db`, Docker en `134.209.220.233`) a la **grande** (`trinity_db`, `134.209.164.59`) **con su contraseña intacta** (hash bcrypt portable; `md5(password)` verificado idéntico en ambas BD). `id` nuevo (`gen_random_uuid()`), `employeeId=NULL`, `updatedAt=now()`, `ON CONFLICT (email)`. Sin filas en `UserPermission` (AUDITOR usa el set fijo del código). Método documentado en memoria [[clonar-usuario-entre-empresas]].

### 💻 Segunda PC de desarrollo (infra, fuera del repo)
- Diego configuró una segunda computadora para poder programar cuando no esté en la principal. Instalado a mano: **Node.js 24, Claude Code, Git, Docker Desktop** + copiados los **3 archivos `.env`** (secretos, no van a git) y la **llave SSH**. Se armó una carpeta de traspaso en el escritorio (`Trinity-config-nueva-pc`, con estructura de rutas + `LEEME.txt`) — **borrar tras usar** (contiene secretos). **La 2ª PC ya quedó operativa.**

## 🗓️ Sesión 141 (2026-09-24) — Portal del empleado ("Mi Perfil") + Notificaciones

> ### ✅ DESPLEGADO en las 7 empresas (confirmado 2026-09-28, todas en `10310f4`). Venía de la rama `feat/portal-empleado-mi-perfil` (fusionada a `main` al cerrar la sesión). Cambio **web + API CON migración** (`20260924120000_portal_empleado`, aditiva/idempotente + reflejada en `deploy/fix-schema.sql`). Verificado e2e en local contra `grande_db` (83 empleados) con usuarios de prueba (ya borrados). Diego despliega cuando quiera.

Spec: `docs/superpowers/specs/2026-09-24-portal-empleado-mi-perfil-design.md` · Plan: `docs/superpowers/plans/2026-09-24-portal-empleado-mi-perfil.md`

Portal de autoservicio para que cada empleado (con su propio login) vea SOLO su información. La mayoría del dato ya existía (Employee↔Customer, nómina, amonestaciones, CxC, facturas, límite de crédito); lo nuevo fue el **ancla** y las **notificaciones**.

### Ancla y rol
- **`User.employeeId`** (FK nullable única a Employee) — el vínculo login↔empleado. Se asigna al crear/editar un usuario (selector nuevo en Configuración → Usuarios).
- **Rol nuevo `EMPLOYEE`** con permiso único `mi-perfil`: aterriza en `/mi-perfil` (redirect en login) y el sidebar solo le muestra esa sección. Los usuarios con rol existente + empleado vinculado también ven "Mi Perfil". **GOTCHA:** el usuario compartido de almacén NO debe vincularse (expondría datos de una persona a todos); Diego creará login individual por persona.

### Backend
- **Módulo `me`** (`apps/api/src/modules/me`), todo scoped por `@CurrentUser` (imposible ver ajeno): `GET /me/perfil|cxc|facturas|recibos|amonestaciones|resumen` + `GET /me/recibos/:lineId/pdf` (valida propiedad → reusa `PayrollPdfService.generateReceipt`). `me/recibos` solo muestra corridas **CLOSED** e incluye `creditDeductionBs` (abono a deuda del período).
- **Módulo `notifications`**: emisor (`@Roles ADMIN/RRHH/SUPERVISOR`) `POST /notifications` con expansión de destino (INDIVIDUAL/MULTIPLE/DEPARTMENT/ALL → `NotificationRecipient` por empleado), `GET /notifications` (con conteos de acuse), `GET /notifications/:id`, `GET /notifications/targets` (empleados+departamentos activos, para que SUPERVISOR arme la notif sin necesitar el módulo `payroll`). Empleado: `GET /notifications/me/inbox` + `PATCH /notifications/me/:recipientId/ack` (**acuse inmutable**: RECIBIDO/RECHAZADO + comentario; re-acuse → 400).
- **Amonestación → notificación automática**: `disciplinary.service.create` crea, en la MISMA tx, una `Notification` tipo AMONESTACION enlazada (`disciplinaryActionId` único, `onDelete Cascade` → al borrar la amonestación se borra su notificación).

### Frontend
- Sección "MI PERFIL" en el sidebar (7 páginas: resumen, datos+límite de crédito, CxC, facturas, recibos+PDF+abono, amonestaciones, buzón de notificaciones con botones Enterado/En desacuerdo + comentario).
- Pantalla emisor en `/rrhh/notificaciones` (crear + tablero de acuse) bajo el grupo NOMINA.

### Modelos nuevos (schema)
`Notification` (title, body, type INFORMATIVA|REUNION|AMONESTACION, disciplinaryActionId?, createdBy) + `NotificationRecipient` (employeeId, ackState PENDIENTE|RECIBIDO|RECHAZADO, comment, ackAt; `@@unique(notificationId, employeeId)`). Enum `UserRole += EMPLOYEE`.

### Fuera de v1 (YAGNI)
Evaluaciones individuales / "ver su progreso", edición de datos personales (v1 solo lectura), notificaciones por correo/push.

### E2E verificado (grande_db)
Login EMPLOYEE → `/me/perfil` (datos+creditLimit), `/me/cxc` (1), `/me/facturas` (1), `/me/resumen`, `/me/recibos` (con corrida cerrada: netBs + abono), PDF propio 200 / **ajeno 403**; notificaciones crear→inbox→ack→re-ack **400**→conteos; amonestación LA-0003 → notificación AMONESTACION automática en el inbox. Datos de prueba (2 usuarios `@trinity.test`, la amonestación y las notifs) **borrados** tras la prueba.

## 🗓️ Sesión 140 (2026-09-24) — Módulo Bancos: editar cuenta desde la UI + al eliminar documentos se revierte el movimiento del banco

> ### ⚠️ SIN DESPLEGAR (todo en `main`). Cambio **web + API, SIN migración** (no toca schema). Diego lo despliega cuando quiera. Verificado: typecheck API y web limpios; sistema levantado en local (API :4000 0 errores, Web :3000).

Dos arreglos al módulo de Bancos (Ses.126) reportados por Diego:

### 1) Editar cuenta bancaria desde `/bancos/cuentas`
El endpoint `PATCH /bancos/accounts/:id` **ya existía** en el backend, pero la página solo permitía crear. Se agregó la UI:
- Botón **editar (lápiz)** por fila (nueva columna "Acciones") que abre el mismo modal precargado.
- En edición se corrigen los **datos básicos** (nombre/alias, banco, N° de cuenta, tipo, moneda) + toggle **Cuenta activa** → hace `PATCH`.
- El **saldo inicial / fecha de corte** se ocultan en edición (con nota) a propósito, para no descuadrar el libro banco. Crear sigue igual (`POST`).
- `apps/web/src/app/(dashboard)/bancos/cuentas/page.tsx`.

### 2) Eliminar documentos ahora revierte el `BankMovement` (bug de movimientos huérfanos)
El bug: al eliminar recibos/gastos/anticipos se borraba el asiento de caja (`cashLedgerEntry`) pero **NO** el `BankMovement`, dejando movimientos huérfanos que descuadraban el saldo de la cuenta bancaria.
- Nuevo helper **`removeBankMovements(tx, sourceType|sourceTypes, sourceId)`** en `apps/api/src/common/bank-ledger.ts`. Borra los movimientos del documento origen y **aborta con `BadRequestException` si alguno ya fue CONCILIADO** (mismo criterio que el borrado de movimientos manuales: hay que desconciliar primero para no romper el cuadre contra el estado de cuenta).
- Enganchado en:
  - `receipts.service.ts` (`remove` POSTED) → `RECEIPT_COLLECTION` / `RECEIPT_PAYMENT`.
  - `expenses.service.ts` (`delete`) → `EXPENSE`. **Además** se envolvió en transacción y ahora también limpia `cashMovement` (por `expenseId`) y `cashLedgerEntry` (`sourceType EXPENSE`), que antes tampoco se borraban (quedaban en el arqueo/ledger). El retorno pasó de la fila `expense` a `{ deleted: true }` (el front solo mira `res.ok`).
  - `customer-advances.service.ts` (`remove`) y `supplier-advances.service.ts` (`remove`) → `ADVANCE`.
  - `invoices.service.ts` (`delete`) → `SALE_PAYMENT` (defensivo; solo borra facturas PENDING que normalmente no tienen pagos en banco).
- **GOTCHA sourceType:** los pagos de factura usan `SALE_PAYMENT`; recibos `RECEIPT_COLLECTION`/`RECEIPT_PAYMENT`; gastos `EXPENSE`; ambos anticipos (cliente/proveedor) usan `ADVANCE` con su propio `advance.id` (sin colisión). El `sourceId` siempre es el id del documento.

**Pendiente/idea:** revisar si notas de crédito/débito y compras (CxP) deberían revertir movimientos de banco al eliminarse (no tocado esta sesión).

## 🗓️ Sesión 139 (2026-09-23) — Empresa MAYOR: precios (quitar IVA + 5%), categorización completa de 300 productos + reporte catálogo con fotos (modal, segmentado, AGOTADO, contraportada)

> ### ⚠️ DOS NIVELES DISTINTOS — leer con cuidado:
> - **CÓDIGO (reporte catálogo con fotos):** commiteado en `main` (`6751964e` + `6c828cae`), **SIN DESPLEGAR**. Solo API, sin migración. En producción del mayor las mejoras del PDF (modal, segmentado, AGOTADO, contraportada) **corren recién cuando se despliegue** (`/opt/deploy-trinity-mayor.sh`). Diego pidió explícitamente NO desplegar hoy.
> - **DATOS (BD del mayor):** aplicados por SQL directo **en local (`trebolmayor_db` Docker) Y en producción (`134.209.164.59:trebolmayor_db`)**, SIN deploy ni código. Precios, categorización, códigos de subcategoría y borrado de categorías vacías **YA están vivos en prod**. Backups completos en el server (`/root/_mayor-backup-precat-*.sql.gz`, `/root/_mayor-backup-preprecio2-*.sql.gz`).

Toda la sesión giró en torno a la empresa **trebolmayor** (mayorista, `mayor.eltrebol.app`, co-locada en la grande; identidad = inversiones). El dump de prod se restauró en local (`_mayor.sql.gz`) para trabajar.

### Datos aplicados en el mayor (LOCAL + PROD)

- **Precios "quitar IVA + 5%"** a los artículos con `priceMayor > 10`. Fórmula: `precio ÷ 1.16 × 1.05` (redondeo 2 dec) sobre `priceMayor` y `priceDetal`. **GOTCHA CLAVE (lo detectó Diego):** al inicio lo apliqué cambiando el **precio final** directo, pero como los productos tienen `manualPrice=false` y la fórmula es `precio = costo × (1+brecha) × (1+ganancia) × multIVA` (`common/pricing.ts`), **cualquier recálculo/reimportación lo revierte** (recomputa `costo × 1.5 × 1.16`). De hecho una reimportación del catálogo en prod (2026-09-23 21:01) borró el cambio y agregó 6 productos. **Fix correcto = ajustar la GANANCIA, no el precio:** `ganancia_new = (1+ganancia_old) × 1.05/1.16 − 1` (50% → **35.7759%**), manteniendo `ivaType=GENERAL`. Es **a prueba de recálculos** porque la base/brecha se cancela: `costo × (1+ganancia_new) × 1.16 = precio_deseado` exacto. Aplicado a los **92** del catálogo original (ganancia 50%, `priceMayor>10`). Multiplicadores IVA: `EXEMPT=1, REDUCED=1.08, GENERAL=1.16, SPECIAL=1.31` (`company-config.service.ts`). Ej. GEN00077: costo 191.70 → priceMayor **301.93**. **Pendiente decisión de Diego:** los 5 cables nuevos `CAB00002–06` (priceMayor>10, márgenes propios mayor=20%) NO se tocaron.
- **Categorización de los 300 productos** (estaban todos en GENERAL). Se reutilizó el árbol seed + se crearon **9 categorías nuevas** (ids `mayorcat_*`): subcats Sanitarios, Duchas y Regaderas, Válvulas y Llaves de Paso, Mallas y Alambres, Ruedas y Garruchas, Estantería y Organización, Revestimientos Decorativos; raíces Seguridad Industrial (SEG) y Hogar y Electrodomésticos (HOG). Clasificación producto a producto por nombre.
- **Fregaderos → Grifería y Llaves:** los 10 productos `FREGADERO%` se movieron de Sanitarios a Grifería (queda en 34). El filtro excluye los "GRIFO/GIFRO FREGADERO" (ya estaban en Grifería).
- **Borrar categorías vacías:** de 39 → **34** (se borraron 5 hojas seed sin productos: Herramientas de Medición, Pinturas Interior/Exterior, Solventes, Herramientas de Jardín). **GENERAL se preservó a propósito** (aunque quedó vacía) por ser la categoría estructural que genera los códigos `GEN####`. Regla: borrar solo categorías sin productos NI hijas, excepto GENERAL.
- **Letras de código a las subcategorías:** las subcats tenían `code=NULL` → al crear un artículo en una subcategoría el API lanzaba *"La categoria no tiene codigo asignado"* (`generateCodeFromCategory` usa el code de la categoría seleccionada, sin fallback al padre). Diego eligió "cada subcategoría con su letra". Se asignó un code único a las **24 subcategorías** (GRI, SAN, VAL, TUB, INT, TAB, CAB, ABR, ADH, CER, EST, MAL, RUE, TOR, HEL, HMA, ILU, IMP, RIE, APT, RDE, ABA, DUC, CEM) — sin chocar con las raíces (HER, PIN, ELE, PLO, FER, CON, JAR, SEG, HOG, GEN). Nuevo artículo en Grifería → `GRI00001`.

### Código — reporte "Catálogo con fotos" (commiteado, SIN deploy)

`products-catalog-photos-report.service.ts` + `products.service.ts` (`catalogReportList`) + `apps/web/.../catalog/products/page.tsx`:

- **Modal para elegir categoría** al pulsar "Catalogo": si eliges una, sale filtrada; si no, sale **todo segmentado por categoría** (banda de encabezado por sección con nombre+cantidad, repite "(cont.)" al cruzar página; ordena por categoría y "Sin categoria" al final).
- **`catalogReportList` expande la categoría raíz a sus subcategorías** (vía `category.parentId`) SOLO en los reportes de catálogo. **GOTCHA:** `buildListWhere` filtra por `categoryId` EXACTO (no incluye subcategorías) — por eso filtrar por una raíz en la tabla/POS trae 0; los reportes de catálogo lo expanden, la tabla y el POS siguen exactos.
- **Excluye desactivados:** el catálogo con fotos fuerza solo-activos en el backend (ignora `includeInactive`).
- **Leyenda "AGOTADO"** en rojo (en vez del precio) cuando `stock ≤ 0` (al reponer puede llegar más caro).
- **Contraportada** a toda la página (condiciones de crédito, promociones de cables por bulto, formas de pago/descuentos, tasa Binance/Zelle/Efectivo, @inversioneseltrebol). Colores en el **verde del logo** (`#009b36`, extraído de `favicon.png`). **GOTCHA PDFKit:** el texto del pie desbordaba el margen inferior y generaba una página en blanco → se ponen los márgenes de esa página en 0 (`doc.page.margins = {0,0,0,0}`) para dibujar al borde sin auto-paginar; la contraportada va sin número de página (paginación numera solo las páginas de producto). Verificado renderizando el PDF a PNG (pdf-to-img) y leyendo la imagen.

**Commits:** `6751964e` (modal + segmentado + excluye desactivados), `6c828cae` (AGOTADO + contraportada + verde del logo).

### Infra/local
- **GOTCHA:** la base a la que se conecta el API local la controla **`packages/database/.env`** (Prisma lo carga junto al schema), NO `apps/api/.env` — gana sobre los demás. Apuntaba a `grande_db`; se cambió a `trebolmayor_db`. Verificar la BD real con `pg_stat_activity`.

## 🗓️ Sesión 135 (2026-09-22) — Movimientos de stock: filtro por serie (fiscal / nota de entrega) + dropdown de reportes + reporte "entradas y salidas"

> ### ⚠️ SIN DESPLEGAR (todo en `main`). Cambio **web + API CON migración** (`20260922160000_stock_movement_serie`, aditiva/idempotente con backfill histórico + respaldo en `deploy/fix-schema.sql`). Diego lo despliega cuando quiera. Verificado e2e en local (grande_db) con JWT firmado.

En `/inventory/movements`:

- **Filtro por serie del documento origen** (fiscal vs nota de entrega). Como el `StockMovement` referencia el documento de forma polimórfica (`sourceType`+`sourceId`, sin relación Prisma), se **denormalizó** `StockMovement.serieId` (FK a `Serie`, nullable, indexado): se llena al crear el movimiento con la serie de su factura de venta (`paymentSerie.id`), factura de compra (`order.serieId`) o nota de crédito/débito (`note.serieId`) — 3 servicios, 4 call-sites. Migración con **backfill** de los movimientos históricos (join por sourceType/sourceId a Invoice/PurchaseOrder/CreditDebitNote). Filtro en `buildWhere`: `where.serie = { isFiscal }` (fiscal=true, nota_entrega=false); ambas opciones excluyen naturalmente ajustes/conteos/transferencias/reemplazos (sin serie). El listado muestra un tag "Fiscal"/"Nota entrega" por fila. En local: 43.863 movimientos con serie (17.285 fiscal · 26.578 nota de entrega).
- **Dropdown de reportes**: los 2 reportes PDF que estaban como botones sueltos (Por categoría, De costos) ahora viven en un solo menú "Reportes ▾", más uno nuevo.
- **Reporte nuevo "Entradas y salidas"** (`GET report/by-direction`): agrupa los movimientos filtrados en solo 2 grupos (Entradas = cantidad ≥ 0, Salidas = cantidad < 0) con detalle, subtotales y total general. Reutiliza el motor PDF del reporte por categoría (se le agregó parámetro `title`); cálculo de subtotales extraído a helper compartido `summarizeGroup`. Todos los reportes respetan el filtro de serie (aparece en el encabezado del PDF).

## 🗓️ Sesión 134 (2026-09-22) — Cliente: quién lo creó + análisis de crédito (puntualidad de pago)

> ### ⚠️ SIN DESPLEGAR (todo en `main`). Cambio **web + API CON migración** (`20260922130000_customer_created_by`, aditiva/idempotente con `IF NOT EXISTS` + respaldo en `deploy/fix-schema.sql`). Diego lo despliega cuando quiera. Verificado e2e en local (grande_db) con JWT firmado.

Dos añadidos a la pantalla de detalle de cliente (`/sales/customers/[id]`):

- **Quién registró el cliente**: nuevo campo `Customer.createdById` (FK a `User`, nullable). Se setea en `customers.service.create` con el userId autenticado; `findOne` incluye `createdBy {id,name}`. En la pestaña **Información General** se muestra un bloque "Registrado por" + fecha de registro. Los clientes previos al cambio quedan en `null` → la UI muestra *"No registrado"* (no hay log histórico para backfillear el autor; de aquí en adelante sí queda). Migración + red de seguridad en `fix-schema.sql`.
- **Análisis de crédito** (tarjeta en la pestaña **Cuentas por cobrar**): `receivables.service.findByCustomer` ahora devuelve `analysis` (helper `buildCreditAnalysis`). Mide puntualidad = saldar en/antes del `dueDate`. **Excluye `FINANCING_PLATFORM`** (Cashea/Crediagro los cobra la plataforma, no reflejan al cliente). Métricas: rating (SIN_HISTORIAL / EN_MORA (vencido >30d) / EXCELENTE ≥90% / BUENO ≥70% / REGULAR ≥40% / LENTO), % pagos a tiempo, días promedio en pagar (issue→saldo vía `paidAt`/último abono), atraso promedio y peor atraso, vencido hoy + días, totales a crédito/pagado. Fechas ancladas con `caracasDateKey`. Verificado con JALIL CASA → **En mora**, 50% puntual, 13d prom, $6.280 vencido.

**Aparte (operación de datos, sin código):** se cargaron **300 productos** a la empresa **trebolmayor** (`mayor.eltrebol.app`) desde `PROGRAMACION.xlsx` — categoría genérica GEN, Referencia→`supplierRef`, Código→`otherCode`, precio = costo×1.5×1.16, sin brecha, stock inicial con kardex.

## 🗓️ Sesión 133 (2026-09-21) — Exhibición: cantidad exhibida + retiro automático al vender

> ### ✅ DESPLEGADO EN LAS 7 INSTANCIAS (2026-09-21, deploy manual de Diego, commit `8381bf2c`): eltrebol/ferre, inversiones, trebolmayor, total, totalturen, aceros, acerosmayor. Cambio **web + API CON migración** (`20260921120000_exhibicion_cantidad`, aditiva/idempotente). Verificado por SSH: las 7 en HEAD `8381bf2` = `origin/main`; `migrate status = up to date` en las 7 BDs (columna `exhibitedQuantity` presente); PM2 api+web `online` en los 4 droplets; health `200` y `/products` `401` (no `500`) en las 7 APIs. Nota: la migración ya se había aplicado también en local (grande_db) — antes de correrla, el API reventaba con `500` en `/products` (`column Product.exhibitedQuantity does not exist`) y POS + `/catalog/products` salían vacíos.

Evolución del módulo `/exhibition` (antes binario exhibido sí/no, aparte de ventas) para llevar **cantidad exhibida** por artículo y **retirar automáticamente de la vitrina al vender**. Revierte a propósito 2 decisiones del diseño original (`docs/superpowers/specs/2026-09-14-modulo-exhibicion-design.md`): "sin cantidades" y "no se cruza con ventas".

- **Regla acordada = "tope contra existencia" (Opción A):** la cantidad exhibida nunca supera la existencia física TOTAL (suma de todos los depósitos). Tras cada venta: `exhibida = mín(exhibida, existencia)`. Solo baja cuando la existencia cae por debajo de lo exhibido; con existencia de sobra vender NO toca la vitrina. Nunca sube sola (una devolución NO re-exhibe).
- **Schema:** `Product.exhibitedQuantity Int @default(0)`; `ExhibitionEntry.quantity Int @default(1)` + `isAutomatic Boolean @default(false)`. Migración con backfill (exhibidos previos → 1 unidad).
- **Retiro automático:** helper `apps/api/src/common/exhibition-sync.ts` (`syncExhibitionAfterSale`), llamado DENTRO del `$transaction` de venta en `invoices.service.ts` (tras el decremento de stock, por ítem). Registra `ExhibitionEntry` REMOVED / reason SOLD / `isAutomatic=true`. Patrón como `writeCashLedger`.
- **Backend:** `place` suma unidades (tope = existencia), `remove` acepta cantidad parcial (default = todas). `summary` agrega KPI `autoRemovedCount`. `findProducts` devuelve `exhibitedQuantity` + `totalStock`.
- **Reporte (`/exhibition/reporte`):** columna Cant., tag ámbar **"Auto · existencia"** en retiros automáticos, filtro por acción (Todas/Puestos/Quitados — el backend ya soportaba `action`), KPI "Retiros auto". PDF/Excel con columna Cant. + marca `(auto)`.
- **Control (`/exhibition`):** al exhibir se pide cantidad (tope existencia), botón "Añadir" a lo ya exhibido, retiro parcial; la lista muestra `Exhib. / Exist.`.

## 🗓️ Sesión 131 (2026-09-19) — Vendedor en PDF de factura · Referencia en métodos de pago (Excel detallado de cobranzas)

> ### ✅ DESPLEGADO EN LAS 7 INSTANCIAS (2026-09-21, deploy manual de Diego, incluido en `8381bf2c`). Cambio **solo API sin migración** (rebuild). Verificado por SSH: las 7 instancias en HEAD `8381bf2` = `origin/main`.

- **Vendedor en el PDF de factura** (`invoice-pdf.service.ts`, endpoint `/invoices/:id/pdf`). Se agregó la relación `seller` al query y se muestra `Vendedor: <nombre>` justo debajo de los datos del cliente (fiscal y nota de entrega). Condicional: si la factura no tiene vendedor, no aparece la línea.
- **Referencia en la columna "Metodos de pago" del Excel detallado de cobranzas** (`receipts-report-excel.service.ts`, `generateDetailed`, pantalla `/receipts/collection`). Ahora cada método muestra su referencia bancaria: `P.V BANCARIBE P $50,00 - 478512`. Condicional (sin referencia se ve igual que antes); varios métodos se separan con `·`. Se ensanchó la columna (34→50). El campo `ReceiptPayment.reference` ya venía en el query (usa `include`).
- **Data prod (aceros):** se eliminó la factura de venta `VTA-26-00002282` (nota de entrega a crédito) y todos sus documentos derivados (CxC `CUSTOMER_CREDIT`, asiento del libro de ventas, print job, movimiento de stock) en una transacción; se repuso +300 al stock de CON00003 (−253→47). Correlativo con hueco a propósito. Respaldo en el server `/root/backup-aceros-VTA2282-*.sql.gz`.

## 🗓️ Sesión 130 (2026-09-19) — Notas de crédito/débito de venta en cualquier factura

> ### ✅ DESPLEGADO EN LAS 6 EMPRESAS (2026-09-19, commit `f23dfc11`). Verificado por SSH: las 6 instancias (eltrebol/ferre, inversiones, total, totalturen, aceros, acerosmayor) en HEAD `f23dfc1` = `origin/main`. Cambio **web + API sin migración** (solo rebuild).

- **Notas de crédito/débito de venta disponibles en cualquier factura (contado o crédito), no solo a crédito.** Antes solo se podían emitir sobre facturas a crédito; se eliminó esa restricción en `credit-debit-notes.service.ts` y se ajustó la UI del detalle de factura (`sales/invoices/[id]/page.tsx`) para ofrecer la opción en facturas de contado también.

## 🗓️ Sesión 129 (2026-09-18) — Alerta de límite de crédito al crear CxC · Libro mayor de caja con referencia real

> ### ✅ DESPLEGADO EN LAS 6 EMPRESAS (2026-09-19, commits `44c0449a` + `f32379f1`). Verificado por SSH: las 6 instancias en HEAD `f23dfc1` (incluye estos commits). Cambio **web + API sin migración** (solo rebuild).

- **Alerta de límite de crédito al crear CxC (`/receivables/new`).** Al seleccionar cliente se consulta su `creditLimit` y deuda actual (`GET /receivables/customer/:id`). Si deuda + esta CxC supera el límite, muestra un banner de aviso (límite, deuda actual, monto, excedente). **Solo avisa, NO bloquea** el guardado. Con límite 0 alerta ante cualquier monto. CxC en Bs se convierte a USD por la tasa para comparar contra la deuda (USD).
- **Fix — Libro mayor de caja muestra la referencia real** (no la palabra genérica). En `enrichLedgerRows` la columna "Referencia" estaba hardcodeada por tipo de movimiento (Cobro/Pago/Reintegro/Anticipo/categoría), ignorando la referencia bancaria/comprobante que sí se guarda. Ahora: Cobro/Pago/Reintegro usan `ReceiptPayment.reference` (match por método + monto Bs, respaldo a la etiqueta si es efectivo/sin ref); Anticipo cliente/proveedor muestra su `reference`; Gasto usa comprobante/reference. Afecta tabla y PDF (comparten la función). Sin migraciones.

## 🗓️ 2026-09-14 — Módulo de Exhibición + "Resumen de Caja" por caja + métodos "F" + varios fixes

> ### ✅ DESPLEGADO EN LAS 6 EMPRESAS (2026-09-14, HEAD `0086667`)
> Todo lo de abajo quedó desplegado y verificado: módulo de **Exhibición**, fixes de **OVERDUE** (programación de pagos), **permiso Bancos** en la UI, **filtro "Solo vencidas"** de /payables, **UX de programación de pagos**, y el fix de **"Resumen de Caja" + campo `includeInDashboard`** de cajas. PM2 online en los 4 droplets; migraciones aditivas/idempotentes OK (`20260914170000_modulo_exhibicion`, `20260914180000_caja_include_in_dashboard`).
> **Único pendiente de deploy:** commit `0bd89f4c` (toggle "Contar en dashboard" editable en la **página de DETALLE** de la caja `/settings/cash-registers/[id]`) salió justo después del deploy → falta un `git pull + deploy` para esa pantalla. Mientras tanto el toggle sí está en el **formulario del LISTADO** de cajas (ya desplegado).
> **Nota auto-exclusión de cajas:** la migración marcó `includeInDashboard=false` a las cajas con `showInPos=false`. Resultado: eltrebol/inversiones/totalturen → excluida su "Caja administración" ✅; **total** y **acerosmayor** → ninguna (si tienen caja admin, apagar el toggle a mano); **aceros** → excluyó "Caja mayor" (revisar: si debe contar, reactivar el toggle).

> ### 🆕 Módulo de Exhibición (nuevo) — ✅ DESPLEGADO
> Módulo independiente para controlar qué artículos están exhibidos y cuáles no, con bitácora y reporte por rango de fechas. Spec: `docs/superpowers/specs/2026-09-14-modulo-exhibicion-design.md`; plan: `docs/superpowers/plans/2026-09-14-modulo-exhibicion.md`.
> - **Datos:** estado en `Product` (`isExhibited`, `exhibitedSince`, `exhibitionLocation`) + tabla append-only `ExhibitionEntry` (action PLACED/REMOVED, reason, location, note, createdBy). Migración `20260914170000_modulo_exhibicion` **aditiva e idempotente**. NO toca stock/ventas.
> - **API** `apps/api/src/modules/exhibition` (patrón damage-reports, `@RequireModule('exhibicion')`): `GET products` (con filtros + estado + días en vitrina), `POST place`, `POST remove` (con motivo), `GET activity` (reporte por rango, helpers Caracas), `GET summary` (KPIs), `GET products/:id/history`, `GET activity/pdf` y `/xlsx`.
> - **Web** `/exhibition` (control: buscar + escaneo de barras reusando `BarcodeScanner`, filtros, poner/retirar con modales, historial por artículo) y `/exhibition/reporte` (rango hoy/semana/mes/personalizado, KPIs, tabla de toda la actividad, export PDF/Excel).
> - **Permiso** `exhibicion` (VALID_MODULES + defaults ADMIN/SUPERVISOR/WAREHOUSE + checkbox en Permisos por rol + sección en el sidebar).
> - **Extras incluidos:** export PDF/Excel, KPIs + tiempo en vitrina, motivo al retirar. NO incluye foto (diferido). El módulo queda invisible hasta asignar el permiso `exhibicion` (los almacenistas lo tienen por defecto).
> - **Refinamientos (mismo día):** filtro "no exhibidos" arreglado (`exhibited` como string, no boolean); pantalla `/exhibition` adaptada a **mobile** (tarjetas); **paginación + contador** filtro-aware; **búsqueda por palabras** igual a `/catalog/products` (`to_tsquery` sobre `searchVector` + ILIKE de códigos/ref. proveedor, sin Enter); exhibir/retirar con **actualización optimista** (no recarga ni salta el scroll); **reporte PDF con formato del sistema** (encabezado empresa/filtros, columnas con barra de color, acción verde/rojo, paginación) y Excel con anchos/autofiltro; **KPIs en el dashboard del almacenista** (`/dashboard/home`: Exhibidos ahora / Puestas hoy / Retiros hoy / Días prom.).
> - **"Top artículos más exhibidos":** lo calcula el backend (`summary.top`) pero aún NO se muestra en ninguna pantalla (pendiente si se quiere).

**1) Chequeo de despliegue:** las 6 empresas (eltrebol/ferre, inversiones, total, totalturen, aceros, acerosmayor) verificadas en HEAD `00ae7086` = `origin/main`. Todo al día.

**2) Grupos "F" de métodos de pago replicados en PROD grande** (inversiones, `trinity_db`) — solo datos, sin código. Se hizo en local en la Ses.126 (ver memoria `grupos-f-metodos-pago-grande`) y hoy se pasó a prod en pasos:
- Creados 2 grupos padre: **PUNTO V. F** (`pm_pdv_f`) y **PAGO MOVIL F** (`pm_pmovil_f`), al tope del orden; se reordenó el resto del top-level para replicar el orden de local.
- **7 puntos de venta con "F"** movidos a PUNTO V. F (cambio de `parentId`, conservan `id` → **historial intacto**): BANCARIBE F, BANCO ACTIVO F, BANESCO F (primero) + MERCANTIL F, BICENTENARIO F, PROVINCIAL F, VENEZUELA F (renombrados por Diego en la UI, movidos después).
- **8 pago móviles duplicados** con `INSERT...SELECT` dentro de PAGO MOVIL F (`id||'_f'`, `nombre||' F'`); los originales quedan intactos, los nuevos arrancan en 0 historial. `bankAccountId` heredado NULL (las cuentas de local no existen en prod).

**3) Grupo TRANSFERENCIA F en PROD grande** — duplicado del grupo TRANSFERENCIA (`pm_transf_f`) + sus 8 hijos (`id||'_f'`, `nombre||' F'`). Reordenado el top-level para que en el POS (grid de 4 por fila) la **fila 2** quede: **TRANSFERENCIA F · EFECTIVO · DIVISA · TRANSFERENCIA**, empujando **BIOPAGO** a la fila 3. Verificado contra la lógica del POS (`sales/pos/page.tsx` grid-cols-4, ordena por `sortOrder` del API `payment-methods.findAll`).

> Respaldos previos de la tabla `PaymentMethod` en el server grande: `/root/backup-PaymentMethod-20260914-105344.sql` y `-135821.sql`.

> ### 🐛 Fix (código, commit `ba521bd4`) — Programación de pagos no traía las CxP **vencidas** (`OVERDUE`)
> El panel "Agregar documentos" de `/payment-schedules/:id` omitía las CxP vencidas: el cron nocturno (`payables-cron.service.ts`) marca como `OVERDUE` toda CxP pasada de fecha, pero `payment-schedules.service.ts` era el único módulo que filtraba solo `['PENDING','PARTIAL']` (el resto del sistema —recibos, listado CxP, KPIs— usa `['PENDING','PARTIAL','OVERDUE']`). Justo las vencidas (las que más se quieren programar) faltaban. Fix en 2 puntos: `getPendingPayables` (filtro de la lista) y `addItem` (validación al agregar, que si no rechazaba la OVERDUE). Solo backend, aditivo, sin migración. Typecheck API 0. ✅ **DESPLEGADO (2026-09-14) en las 6 empresas.**

> ### 🐛 Fix (frontend) — el módulo **Bancos** faltaba en "Permisos por rol"
> La pantalla `/settings/role-permissions` tenía la lista de módulos hardcodeada (`MODULE_GROUPS`) y **no incluía `bancos`** (ni `store`), aunque el backend sí lo acepta (`VALID_MODULES`). Por eso no se podía asignar el permiso de Bancos a ningún rol desde la UI. Se agregó el checkbox **Bancos**. Solo frontend, sin migración. Typecheck web 0. ✅ **DESPLEGADO**. Nota sobre cómo funciona el permiso: el acceso al módulo Bancos depende **solo** del permiso `bancos` del rol (no de `CompanyConfig.bancosEnabled`, que solo controla los movimientos automáticos). Mientras tanto se asignó `bancos` al rol **Contador (ACCOUNTANT)** directo en la BD de la **grande** (`array_append` + `DEL role-permissions:ACCOUNTANT` en Redis); el contador debe re-loguear para ver el menú.

> ### 🐛 Fix (backend) — `/payables` filtro "Solo vencidas" no filtraba nada
> El checkbox "Solo vencidas" (`overdue=true`) devolvía la lista completa sin filtrar. Causa: el `ValidationPipe` global usa `transform: true` + `enableImplicitConversion: true`, que convierte el query `"true"` → `true` (boolean) por el tipo del campo **antes** del `@Transform(({value}) => value === 'true')`, así que evaluaba `true === 'true'` → **false** y `overdue` quedaba siempre `false`. Fix: `@Transform(({value}) => value === true || value === 'true')` (mismo patrón que ya tenía `query-receivables.dto.ts`, que no sufría el bug). Verificado e2e en local: `overdue=true` pasó de devolver 609 (todo) a 130 (solo vencidas). Solo backend, sin migración. Typecheck API 0. ✅ **DESPLEGADO**.

> ### 💅 UX (frontend) — Programación de pagos: agregar documentos sin "tirón"
> En `/payment-schedules/:id`, al agregar un documento con "+" la página saltaba hacia arriba. Causa: tras `POST` se hacía `fetchSchedule()` **y** `fetchPendingPayables()`; el segundo activaba un spinner que colapsaba la lista de disponibles (donde está el cursor) → salto de scroll. Es redundante: el doc agregado ya se quita solo de la lista vía el filtro cliente `filteredPending`. Se eliminó ese refetch. Además se **subió el panel "Agregar documentos" arriba de la lista** de documentos usando `flex flex-col` + `order-1/order-2` (reordena visual sin mover el DOM), para que al agregar la lista crezca por debajo y la vista no se mueva. Solo frontend, sin migración. Typecheck web 0. ✅ **DESPLEGADO**. (El panel también se hizo más llamativo con acento azul.)

> ### 🐛 Fix + feat — "Resumen de Caja" del dashboard: excluir caja administración + neto por método
> **Problema (detectado en prod grande):** el dashboard mostraba "DOLAR $5.063" pero físicamente había $2.511. Dos causas: (1) "Por método" solo sumaba **ingresos (IN)**, ignorando los **egresos (OUT)** del mismo método; (2) mezclaba la **"caja administración"** (caja chica de arriba: gastos/CxP) con la caja real de mostrador. Un movimiento de −$5.330 hecho por administración inflaba la vista.
> **Solución:**
> - **Campo nuevo `CashRegister.includeInDashboard`** (migración `20260914180000_caja_include_in_dashboard`, aditiva; **auto-marca `false` a las cajas con `showInPos=false`**). Toggle **"Contar en dashboard"** en `/settings/cash-registers` (listado y —tras deploy pendiente `0bd89f4c`— también en la página de detalle).
> - **`dashboard.service.getCashSummary`:** ahora filtra a `cashSession.cashRegister.includeInDashboard = true` y **"Por método" pasa a NETO (IN − OUT)**; métodos con neto negativo se muestran en rojo en el frontend.
> - **Verificado (read-only en prod grande):** con la nueva lógica DOLAR = **$2.511,00** exacto (vs −$2.819 contando todas las cajas). Solo el "Resumen de Caja" (y su gráfico Ingresos vs Egresos) lee `CashLedgerEntry`; ningún otro KPI de caja se afecta. ✅ **DESPLEGADO** (menos el toggle de la pág. de detalle, ver banner arriba).

## 🗓️ Sesión 128 (2026-09-17) — Dashboard: KPI Ventas con brecha vs sin brecha · dropdown de reportes en Sesión de códigos de barras · Recepción de mercancía (módulo Almacén)

> ### ✅ DESPLEGADO en las 6 empresas (2026-09-17, commit `960806d`). Verificado en los 4 servidores: commit al día, tabla `GoodsReceipt` creada (migración `20260917140000_goods_receipt`), PM2 online, APIs arriba. Incluyó **1 migración aditiva** (`CREATE TABLE IF NOT EXISTS`, respaldada en `deploy/fix-schema.sql`).
>
> **⚠️ Recepción de mercancía GATED por `useAlmacenOps` (todo el módulo Almacén es `almacenOpsOnly`).** Revisado post-deploy: **aceros y acerosmayor tienen `useAlmacenOps=false`** → no ven el menú ALMACÉN todavía. Para activarlo: `UPDATE "CompanyConfig" SET "useAlmacenOps"=true` en la BD de cada empresa (también surface Auditoría 5S, Reporte de daños, Resumen gerencial y Alertas). PENDIENTE decidir/activar en las empresas que usarán la recepción.

- **Nuevo KPI en el dashboard gerencial: "Ventas con Brecha vs sin Brecha"** (dona + monto USD/Bs + %). "Con brecha" = producto con flag `bregaApplies=true` (lleva brecha), sin importar el % efectivo. Monto = ventas NETAS a nivel de línea (`InvoiceItem.totalUsd`, incluye IVA) de las facturas cobradas del período, menos lo devuelto.
  - **Reconciliación con Ventas NETO:** las devoluciones (NCV POSTED) se atan al **mismo criterio** que `getNetInvoiceRows` (por `paidAt` de la factura ORIGINAL, no por `documentDate` de la NCV) para que `con+sin` cuadre con el KPI "Ventas". Queda un residual de pocos $ (IGTF va en `Invoice.totalUsd` pero no en las líneas; + piso a 0 por factura de Ventas NETO), inherente a un split por producto e imposible de atribuir a "con/sin brecha".
  - Backend: `dashboard.service.getSalesByBrecha()` (2 queries SQL agrupadas por `bregaApplies`), agregado a `getGerencial`. Frontend: tarjeta en `gerencial-client.tsx` (verde=con, gris=sin), antes de "Gastos del Período".
- **`/catalog/barcode-session`: dropdown con 2 reportes** de artículos sin código de barras: "Todos (por categoría)" y "Solo con existencias (por categoría)". Backend: `report/no-barcode/pdf?withStock=1` → `noBarcodeReportList(onlyWithStock)` filtra `stock>0`; título/subtítulo del PDF reflejan el filtro.
- **Recepción de mercancía (módulo Almacén, opt-in `useAlmacenOps`):** ficha DOCUMENTAL (NO mueve stock ni kardex) para que los almacenistas registren lo recibido: chofer, placa del camión, proveedor (del catálogo), renglones con cantidad recibida/devuelta + motivo, fotos generales de la ficha + fotos por renglón devuelto. Correlativo `REC-0001`, fotos en Spaces (patrón daños). Estados REGISTRADO/ANULADO.
  - Modelos `GoodsReceipt`/`GoodsReceiptItem`/`GoodsReceiptPhoto` (foto con doble FK: `receiptId` general o `itemId` por renglón). Migración `20260917140000_goods_receipt` + fix-schema. Módulo `apps/api/src/modules/goods-receipts/` (`@RequireModule('almacen')`): `GET/POST /goods-receipts`, `GET /:id`, `POST /:id/cancel`.
  - Frontend `/inventory/goods-receipts` (listado, nuevo, detalle) + ítem en sidebar ALMACÉN (`almacenOpsOnly`) + ruta en middleware con permiso `almacen`. Verificado round-trip contra BD local (crea/lee/borra en cascada).

## 🗓️ Sesión 127 (2026-09-16) — Varios: devoluciones/caja/retención IVA · recibo de pago · CxC (Excel fecha emisión + Recordatorios WhatsApp) · programación de pagos (vencidos + descuento x documento) · despacho verificado (barcode en comanda + cámara) · rol consultor (sesiones + reporte sin barcode) · `/exhibition/reporte` móvil

> ### ⚠️ SIN DESPLEGAR (todo en `main`) — arranca INOFENSIVO. Incluye **3 migraciones aditivas**: `20260916120000_return_reason_cambio_fiscal`, `20260916130000_payment_schedule_item_discount`, `20260916150000_customer_reminder` (todas respaldadas en `deploy/fix-schema.sql`). El deploy estándar (`git pull && bash deploy.sh`) corre `migrate deploy` + `prisma generate` + `fix-schema.sql`, así que quedan cubiertas.
>
> **⚠️ Rollout aparte del agente (NO va por deploy web):** el barcode en la comanda necesita el **agente v1.1.6** (`apps/agent/trinity-agent.exe`, artefacto NO commiteado) instalado en las PCs de comandas. La grande (INVERSIONES) tiene `useScanDispatch=ON`, así que sus PCs deben actualizarse a v1.1.6 **antes** de desplegar el web (o apagar el flag, desplegar, actualizar agentes, reactivar) — si no, imprimen el tag `{{BARCODE:...}}` como texto. Las otras 5 empresas tienen el flag OFF (verificado): sin cambios para ellas.

- **Nuevo motivo de devolución de ventas (NCV): "Cambio de nota a fiscal"** (`CAMBIO_NOTA_A_FISCAL`). Agregado al enum `SalesReturnReason` (schema + migración + fix-schema), a la validación `IsIn` del query DTO, y a las etiquetas en el formulario nuevo, el filtro del listado, el detalle y el PDF del comprobante. Cliente Prisma regenerado (para `@IsEnum` del DTO create-note).
- **Resumen de Caja (dashboard gerencial): montos en Bs en "Por método".** Los totales (Ingresos/Egresos/Neto) ya mostraban Bs; faltaba el desglose por método, que solo mostraba USD. Se agregó la línea en Bs bajo cada método (el backend ya enviaba `totalBs` en `byMethod`).
- **Comprobante de retención de IVA en compras: dirección completa.** En `retention-vouchers-pdf.service.ts` la dirección del agente de retención y del proveedor se truncaba a 60 caracteres (`.substring(0, 60)`). Se quitó el truncado: el helper `labelValue` ya ajusta el texto en varias líneas y la caja crece con la altura del más alto.
- **Recibo de pago — búsqueda de documentos pendientes por N° de factura del proveedor.** El buscador de `pending-documents` (PAYMENT) no encontraba documentos por el número que se muestra en la lista (ej. `419433` de FERCOVEN) porque ese número es `purchaseOrder.supplierInvoiceNumber` y el `OR` de búsqueda solo miraba `purchaseOrder.number`, `documentNumber` (vacío en CxP de compra) y `description`. Se agregó `supplierInvoiceNumber` al `OR` en `receipts.service.ts`. Confirmado en BD: los CxP de compra traen su número solo en `supplierInvoiceNumber`. Solo API, sin migración.
- **`/exhibition/reporte` adaptada a móvil.** La tabla de actividad (7 columnas) se cortaba en móvil por el `overflow-hidden`; ahora en `<md` se renderiza como **tarjetas** (nombre+código, badge de acción, fecha, ubicación/motivo/usuario en grid) y en `md+` sigue como tabla dentro de `overflow-x-auto`. Los controles (presets/fechas/export) apilan en grid 2 columnas en móvil. Solo frontend.
- **Rol solo-consultor: sesiones de fotos/códigos en el menú Inventario + reporte "sin código de barras" por categoría.**
  - El menú **Inventario** reducido que ve un rol con `inventory-consult` ahora incluye **Sesión de fotos** (`/catalog/photo-session`) y **Sesión de códigos de barras** (`/catalog/barcode-session`), gateadas por `inventory-consult` (siguen también en el menú Catálogo). Middleware: reglas específicas antes de `/catalog` que permiten esas 2 rutas a `catalog`/`inventory`/`inventory-consult`.
  - **API — punto clave:** esos endpoints exigían el módulo `catalog` vía `ModuleGuard`; se amplió `@RequireModule('catalog','inventory','inventory-consult')` en `products.setBarcode` y en `product-images` (subir/primaria/borrar), si no el consultor abría la página pero el API le rechazaba guardar (403). Verificado e2e: `PATCH /products/:id/barcode` como rol WAREHOUSE (tiene `inventory-consult`, no `catalog`) → 200.
  - **Reporte nuevo en `/catalog/barcode-session`:** `GET /products/report/no-barcode/pdf` (JWT) lista los artículos **activos SIN código de barras** agrupados por **categoría** (ordenados por existencia desc), nuevo `ProductsNoBarcodeReportPdfService`. Botón en la página. Verificado: 9115 artículos sin barcode / 29 categorías, PDF 200. Sin migración.
- **CxC → Recordatorios por WhatsApp (`/receivables/recordatorios`).** Pantalla nueva para recordarle a los clientes sus facturas por cobrar vía WhatsApp (solo link `wa.me`, sin API de WhatsApp).
  - Lista de clientes con facturas **vencidas** y **próximas a vencer** (holgura de 3 días, `windowDays` del backend). Clasificación por fecha-calendario Caracas: vencimiento **hoy o antes** = vencida ("vence hoy" cuenta como vencida); 1–3 días adelante = próxima (muestra "faltan N días"). Excluye plataformas (solo CxC con `customerId`). Montos en USD.
  - **Drill-down** por cliente: sub-tablas "Vencidas" y "Próximas a vencer".
  - **Botón WhatsApp** (logo SVG) → modal con **mensaje corporativo editable** (secciones de vencidas + próximas, saludo con nombre de empresa). "Abrir WhatsApp" abre `wa.me/<tel>` (teléfono normalizado a Venezuela +58: quita símbolos, quita 0 inicial, antepone 58); botón deshabilitado si el cliente no tiene teléfono.
  - **Tabs con contador**: Todos / Clientes / Empleados / Empresas del grupo (excluyentes: empleado > grupo > cliente). Los contadores respetan la búsqueda.
  - **Fecha del último mensaje**: como el botón solo ABRE WhatsApp (no envía), tras abrirlo el modal pregunta "¿Enviaste el mensaje?"; al confirmar sella `lastReminderAt` (se muestra en hora Caracas en la fila).
  - **Observación de cobranza** persistente por cliente (`reminderNote`), editable en el drill-down (ej. "recordar mañana AM"); ícono 📝 en la fila si tiene nota.
  - **Backend:** `GET /receivables/overdue-by-customer` (vencidas + próximas por cliente) y `PATCH /receivables/reminder/:customerId` (`markSent`/`note`). 2 campos nuevos en `Customer` (`lastReminderAt`, `reminderNote`), migración aditiva `20260916150000_customer_reminder` + fix-schema. Verificado e2e local (49 clientes; 35 clientes/11 empleados/3 grupo; markSent+note persisten).
- **Despacho verificado — código de barras del N° de factura en la comanda + botón de cámara en `/dispatch/scan`.** Para arrancar el flujo de escaneo:
  - **Barcode en la comanda:** el agente (`apps/agent/src/escpos.ts`) ahora entiende un tag nuevo `{{BARCODE:...}}` que emite **CODE128 (`GS k` 73, prefijo `{B`)** con alto/ancho/número-legible; se amplió el regex de tags para aceptar valores alfanuméricos (antes solo `:[0-9]+`). `print-monitor.tsx` agrega `{{BARCODE:<N° factura>}}` bajo "Factura:", **gateado por `useScanDispatch`** (las empresas sin el flag no imprimen nada nuevo). Agente **v1.1.5 → v1.1.6**. Verificado a nivel de bytes (el parser codifica el N° exacto) y el `.exe` recompilado responde `/health` v1.1.6.
  - **Botón "Escanear" (cámara) en la búsqueda de factura de `/dispatch/scan`:** reusa el componente `<BarcodeScanner>` (mismo motor del POS/catálogo: BarcodeDetector nativo + ZXing, CODE128/EAN/UPC), para abrir la comanda escaneando el barcode de la factura. (El paso de verificar artículos ya tenía su escáner de cámara continuo.)
  - **⚠️ Rollout (agente-por-PC):** la grande (INVERSIONES) YA tiene `useScanDispatch=ON`, así que hay que **actualizar el `.exe` a v1.1.6 en sus PCs de comandas ANTES** del deploy del web (o apagar el flag, deployar, actualizar agentes, reactivar) — si no, los agentes viejos imprimen el tag como texto literal. El `.exe` (`apps/agent/trinity-agent.exe`, 39 MB) es artefacto de build, NO commiteado. Solo web + agente-fuente; sin migración.
- **Programación de pagos (`/payment-schedules/[id]`) — reporte de vencidos + descuento por documento.** Dos ajustes:
  - **Dropdown "Reportes"** (reemplaza el botón único de PDF): **Completo** (el existente) y **Documentos vencidos** (`GET :id/pdf?type=overdue`). El de vencidos lista solo CxP con `dueDate <= hoy (Caracas, caracasDateKey)`, **excluye las ya pagadas en el sistema** (`status=PAID` o saldo `netPayable−pagado ≤ 0`) aunque sigan en la programación, y muestra el **saldo real pendiente** (soporta abonos parciales). Agrupado por proveedor; las notas quedan fuera. Motivación: el empleado de pagos revisa este reporte a diario y paga; los documentos que ya pagó (y registró en recibo de pago) no deben reaparecer.
  - **Descuento % por documento (override):** nueva columna `PaymentScheduleItem.discountPct` (nullable; null = hereda el del proveedor, un valor incluso 0 = override). El neto se calcula **por ítem** (`item.discountPct ?? descuentoProveedor`) y se agrega por proveedor/total, conviviendo con el descuento por proveedor existente. Endpoint `PATCH :id/items/:itemId/discount`. Cálculo centralizado en `payment-schedule-discount.ts` (usado por findOne y ambos PDF). Migración aditiva `20260916130000_payment_schedule_item_discount` + fix-schema. Verificado e2e local (PDFs 200 OK, exclusión del pagado confirmada 23/28, override compone con 27.998% del proveedor).
- **Reporte Excel de `/receivables` — columna "Fecha de emisión" vacía.** La columna usaba solo `originalDate || receptionDate`, campos que **solo se llenan en ciertos flujos**: confirmado en BD que el 100% de los CxC de tipo `FINANCING_PLATFORM` (5237) y `CUSTOMER_CREDIT` (1102) los tienen nulos → columna vacía. Esos CxC nacen de factura (`invoiceId`) y `receivable.createdAt` = fecha de la factura (`Invoice` no tiene `issueDate`, su emisión es `createdAt`). Fix en `receivables-pdf.service.ts` + `findAllForReport`: la columna cae en cascada `originalDate → receptionDate → invoice.createdAt → receivable.createdAt`. Timezone: `originalDate`/`receptionDate` son date-only (formato UTC), pero `createdAt` es timestamp real → nuevo helper `timestampDate` que formatea en Caracas (para no correr el día en ventas de la noche). Solo API, sin migración.

## 🗓️ Sesión 126 (2026-09-11) — Módulo de Bancos + Programación de pagos (descuentos/observación/Nro. doc) + filtro "Clientes reales" + fix nota de crédito + correcciones de datos en total

> ### ⚠️ SIN DESPLEGAR — arranca INOFENSIVO. El módulo de bancos está gateado por `CompanyConfig.bancosEnabled` (default **false** en las 6 empresas): con el flag apagado el menú no aparece, las rutas requieren el permiso de rol `'bancos'`, y **los enganches automáticos no hacen nada**. Migración **idempotente** (`20260911150000_bancos_module`, `IF NOT EXISTS`) y aditiva. Typecheck API+Web limpio. Falta prueba end-to-end en la UI (cobrar por transferencia y ver el movimiento) y el deploy. Spec: `docs/superpowers/specs/2026-09-11-modulo-bancos-design.md`; plan: `docs/superpowers/plans/2026-09-11-modulo-bancos.md`.

**Fix previo (mismo día):** el botón **"Imprimir Fiscal"** de las notas de crédito de venta no se deshabilitaba al hacer clic ni tenía candado de re-entrada → un doble-clic mandaba 2 veces la orden a la máquina fiscal (2 devoluciones de la misma factura, riesgo SENIAT). Se agregó candado sincrónico (`useRef`) + estado `disabled`/spinner replicando el botón "Confirmar cobro" del POS. **NO se tocó ningún comando enviado a la impresora.** Commit `f515fef1`.

**Módulo de Bancos** (gestiona el dinero que NO está en caja física):
- **Modelos:** `BankAccount` (multi-moneda VES/USD/Zelle, saldo inicial + equivalentes) y `BankMovement` (libro banco: IN/OUT, tipo COBRO/PAGO/COMISION/IGTF/INTERES/NOTA_*/TRASPASO/AJUSTE, `sourceType`/`sourceId`, flags de conciliación). `PaymentMethod.bankAccountId` (mapeo método electrónico → cuenta fija). `CompanyConfig.bancosEnabled`.
- **Movimientos automáticos** vía helper central idempotente `common/bank-ledger.ts` (`writeBankMovement` + `recordPaymentToBank`, espejo de `writeCashLedger`), enganchado junto a cada `writeCashLedger`: cobro POS (`SALE_PAYMENT`), recibos cobro/pago (`RECEIPT_COLLECTION/PAYMENT`), gastos y anticipos electrónicos. Idempotencia por `(sourceType, sourceId, cuenta, monto)`. Solo métodos con cuenta asignada (efectivo sigue a caja). Los movimientos de banco NO dependen de sesiones de caja.
- **Sync al editar método de factura procesada:** en `updatePaymentMethods` se borran/recrean los movimientos de banco NO conciliados de la factura (efectivo↔transferencia, Banesco↔Mercantil), en la misma tx que el cash ledger (fix Ses.70).
- **Manuales + traspasos:** comisiones/IGTF/intereses/notas a mano; traspaso entre cuentas propias crea las 2 patas (`transferGroupId`).
- **Conciliación check-off:** marcar movimientos que ya salen en el estado de cuenta; saldo según libro vs conciliado vs partidas conciliatorias (en vivo). Borrado de manuales solo si no están conciliados.
- **Fuera de alcance (decisión de Diego):** reversas por devolución (el negocio hace cambio de producto, no reembolso), importación de estados de cuenta (fase 2 futura), recarga histórica (arranca desde saldo inicial). Independiente del módulo divisas.
- **UI:** `/bancos` (resumen con avisos de métodos sin cuenta), `/bancos/cuentas` (CRUD), `/bancos/[id]` (libro banco + manual + traspaso + conciliar), selector de cuenta en `/settings/payment-methods`. Menú "Bancos" gateado por permiso de rol.
- **Toggle en `/config`:** switch "Activar módulo de bancos" (`bancosEnabled` desde la UI, sin tocar BD) en la pantalla de Configuración de empresa (`UpdateCompanyConfigDto` + página config). Commit `b7f001e7`.
- **Conciliación uno-por-uno:** además del modo por lotes, cada fila tiene checkbox que concilia/desconcilia al instante (guardado inmediato). 
- **Fix campos de monto:** los inputs de monto/tasa eran `type="number"` con estado numérico en 0 → no dejaban borrar el "0" y con locale es-VE forzaban la coma (rechazaban el punto). Se pasaron a `type="text"` + `inputMode="decimal"` con estado string y parseo que acepta coma **y** punto (`0,50`/`0.50`/`8.399,81`/`8399.81`). Commit `df4bb75f`.

### Programación de pagos (`/payment-schedules/[id]`) — observación, descuento por proveedor, método de pago, Nro. documento
Commits `bc919976` (+ migración `20260911160000_payment_schedule_supplier_discount`) y `0609e6e3`.
- **Observación global** editable (reusa `notes`), con endpoint `PATCH /:id/notes`.
- **Descuento % por proveedor:** tabla nueva `PaymentScheduleSupplierDiscount` (scheduleId+supplierName+%, unique). Totaliza el grupo y aplica el descuento mostrando **bruto → descuento → neto** (no altera los montos guardados; se calcula al vuelo en detalle y PDF). Endpoint `PATCH /:id/supplier-discount`. Muestra también neto total.
- **Método de pago por proveedor:** tomado de `Supplier.paymentMethod` (texto libre) vía CxP→OC→proveedor.
- **Columna "Referencia" → "Nro. documento":** mismo contenido que `/payables` (`documentNumber` ó `purchaseOrder.supplierInvoiceNumber`), en el detalle, el PDF **y** el panel "Agregar documentos" (que además ahora filtra por ese número).

### Filtro "Clientes reales" en `/receivables`
Commit `d05a999e`. Checkbox que excluye **empresas del grupo** (`isGroupCompany`), **empleados** (`isEmployee`) y **plataformas** de financiamiento (`type=FINANCING_PLATFORM`). Parámetro `realCustomers` en DTO + `buildWhere`; mutuamente excluyente con "Solo empleados"; aplica también al PDF.

### Correcciones de datos en PRODUCCIÓN (empresa `total`, 161.35.52.221) — todas con `pg_dump` previo
- **FC-00052** cargada por error como fiscal siendo nota de entrega: cambiada a serie "Nota de entrega compras" (`isFiscal=false`), **eliminada su retención IVA** `20260900000038`, borrado su asiento del **libro de compras** (las NEC no llevan asiento), y **renumeradas** las 2 retenciones siguientes (39→38, 40→39) para tapar el hueco + contador `retentionNextNumber` a 40. Método reusable guardado en memoria [[fix-compra-fiscal-a-nota-entrega]].
- **Nº de factura** de esas 2 retenciones: se dejó solo lo posterior al "/" (`41651`/`41650`) en los 3 lugares (línea retención, OC, libro).
- **Emisión** de esas 2 retenciones: quitada la letra "B" de la serie (`supplierSerialNumber`/`supplierSerie`), estado → ISSUED, fecha 2026-08-21, y creadas sus líneas de retención en el libro (réplica fiel de `retention-vouchers.issue`).
- **NE-26-00002560:** método de pago "Efectivo USD" → "P.V ACTIVO" (Payment + sincronización de la fila del cash ledger: `isCash=false`, currency BS).

> **Estado de deploy:** TODO el código de la Sesión 126 está en `main` pero **SIN desplegar**. Incluye **2 migraciones** aditivas (`bancos_module`, `payment_schedule_supplier_discount`). El módulo de bancos arranca apagado (`bancosEnabled=false`). Falta prueba end-to-end de bancos y el deploy a los servidores.

## 🗓️ Sesión 125 (2026-09-10) — Dashboard: KPI "Clientes nuevos" con drill-down (compraron / sin comprar)

> ### ✅ DESPLEGADO EN LAS 6 EMPRESAS (2026-09-10) — HEAD `8ae5062`. Verificado por SSH: las 6 en `8ae5062` con PM2 `online` y API health `database:ok` (grande/inversiones, chica/ferre, total, totalturen, aceros, acerosmayor). Cambio **web + API sin migración** (solo rebuild). Typecheck API+Web limpio. Verificado end-to-end en local antes del deploy (grande): `/dashboard/gerencial` 200 OK y conteos que reconcilian (52.299 nuevos = 9.587 compraron + 42.712 sin comprar). Dos commits: `43aadbbe` (KPI + drill-down + sub-filtro Todos/Compraron/Sin comprar) y `8ae5062` (panel ancho `col-span-full` con barra de conversión clickeable).

Diego pidió agregar al dashboard el **número de clientes nuevos** ingresados en el período, y luego la posibilidad de ver **quiénes no han comprado**.

- **Nuevo KPI "Clientes nuevos"** en el dashboard gerencial (`dashboard.service.ts` `getNewCustomers` + `gerencial-client.tsx`): cuenta clientes creados en el rango del tablero (**excluye empresas del grupo**; `createdAt` es TIMESTAMP → usa el rango ya anclado a día-Caracas, como el resto de KPIs). Desglose en la tarjeta: **"X compraron (%) · Y sin comprar"** (comprado = ≥1 factura en `PAID/PARTIAL_RETURN/RETURNED`). Con comparativo vs período anterior.
- **Robustez (bug atrapado en la prueba local):** la 1ra versión usaba `groupBy` con `customerId: { in: [...ids] }` y **reventaba el límite de 32.767 bind-vars de Postgres** con muchos clientes (52k en la grande). Reescrito con **filtro de relación** `some`/`none` (se traduce a `EXISTS`/`NOT EXISTS`, sin materializar IDs → escala a cualquier volumen).
- **Drill-down clickeable:** la tarjeta enlaza a `/sales/customers` filtrado. La lista de clientes (`customers.service.findAll` + controller + `sales/customers/page.tsx`) ahora acepta `createdFrom`/`createdTo` (anclados a Caracas con `caracasDayStart/End`, y excluye grupo para cuadrar con el KPI) y `purchased=true|false`. En la UI: chip con el rango + botón para quitarlo, y **sub-filtro Todos / Ya compraron / Sin comprar** para revisar quiénes no han comprado (seguimiento comercial). Los conteos reconcilian: compraron + sin comprar = total nuevos.
- **Layout:** como quedaban 9 tarjetas en grilla de 4 (última sola con huecos), la de "Clientes nuevos" se rehízo como **panel ancho `col-span-full`**: número grande + barra de conversión compraron/sin comprar con **cada segmento clickeable** a la lista filtrada (`purchased=true|false`). Así se llena la fila y el "sin comprar" queda a un clic desde el dashboard.

## 🗓️ Sesión 124 (2026-09-08) — Activar/bloquear producto para la venta protegido con clave dinámica

> ### ⏳ SIN DESPLEGAR. Cambio **API + Web + migración de enum**. Typecheck API+Web limpio. Local: aplicado el `ADD VALUE` al enum en la BD + `prisma generate` a mano (en prod lo hace `deploy.sh` solo).

Diego pidió que la función **"Activo para la venta"** de `/inventory/articulos` quede **protegida por permiso**: en el almacén varios usuarios comparten el rol de almacenista pero solo algunos deben poder activar/bloquear productos. Se evaluó permiso-por-usuario vs **clave dinámica**; se eligió la **clave dinámica** porque el sistema ya está 100% construido (modal + validación + log de auditoría + página admin), trae auditoría gratis y se le entrega la clave solo a los almaceneros autorizados. Decisión: **solo se blinda `/inventory/articulos`**; el toggle equivalente del formulario de catálogo (`/catalog/products`) se deja sin clave porque a ese módulo solo entran ADMIN/encargados.

- **Nuevo permiso** `TOGGLE_PRODUCT_SALE` en el enum `DynamicKeyPerm` (schema + migración `20260908120000_dynamic_key_toggle_product_sale` con `ALTER TYPE ... ADD VALUE IF NOT EXISTS`, idempotente; + red de seguridad en `deploy/fix-schema.sql`). Etiqueta "Activar/bloquear producto para la venta" en `/settings/dynamic-keys`.
- **Backend**: endpoint dedicado `PATCH /products/:id/sale-block` (`SetSaleBlockDto` con `{ saleBlocked, dynamicKey }`) que **valida la clave** vía `DynamicKeysService`, deja **log de auditoría** (producto + acción) y republica el snapshot de la tienda; si el estado no cambia, es no-op sin pedir clave. `ProductsModule` importa `DynamicKeysModule`; el service inyecta `DynamicKeysService`. El `PATCH /products/:id` genérico se dejó igual (el catálogo sigue usándolo).
- **Frontend** (`inventory/articulos/page.tsx`): el toggle ya no guarda directo; abre el `DynamicKeyModal` reutilizable y el guardado real ocurre al autorizar. Toggle controlado → no se mueve hasta autorizar y vuelve a su estado real si se cancela.
- **Pendiente en cada empresa tras deploy**: crear una clave dinámica (como ADMIN) con el permiso "Activar/bloquear producto para la venta" y entregarla solo a los almaceneros autorizados.

## 🗓️ Sesión 123 (2026-09-08) — Gastos a Excel + fix PDF monto Bs · correo en POS · búsqueda por texto en movimientos · cobrado/pagado del periodo en dashboard

> ### ✅ DESPLEGADO EN LAS 6 EMPRESAS (2026-09-08) — HEAD `dd03888`. Verificado por SSH: las 6 en `dd03888` con PM2 `online` y el código nuevo presente (grande/inversiones, chica/ferre, total, totalturen, aceros, acerosmayor). Cambio **web + API sin migración** (solo rebuild). Typecheck API+Web limpio. Dos commits: `742da45` (Excel gastos + fix PDF) y `dd03888` (correo POS + búsqueda movimientos + cobrado/pagado dashboard).

Cuatro pedidos sueltos de Diego en la misma sesión:

- **Reporte de Gastos en Excel + fix del PDF con montos en Bs grandes** (`/expenses`). En `total` un reporte del mes pasado no mostraba el monto en Bs (el número se partía dejando solo "Bs" o invadía la columna vecina). (1) **Nuevo Excel**: servicio `expense-report-excel.service.ts` + endpoint `GET /expenses/report-excel` + opción "Exportar a Excel" en el menú Reportes; una fila por gasto (Fecha, Clasificación Fijo/Extraordinario, Categoría, Descripción, Referencia, Proveedor, Origen, Tasa, USD, Bs, ¿viene de CxP?), montos como **números reales con formato `#,##0.00`** (Excel maneja cualquier magnitud) + total general y desglose Gastos propios vs CxP. (2) **Fix PDF** (`expense-report-pdf.service.ts`): helper `money()` que **encoge la fuente** hasta que el monto quepa en su columna (nunca se parte ni invade la vecina); aplicado a filas, bandas, subtotales y total de ambos reportes PDF (detallado y Fijo/Extraordinario).
- **Campo "Correo" en el formulario de cliente del POS** (`sales/pos/page.tsx`). El backend (`CreateCustomerDto`/`UpdateCustomerDto` + `Customer.email`) ya lo soportaba; solo faltaba el input. Se añadió `email` al estado `clientForm` (inicial, crear y editar) y el input debajo de Teléfono. No obligatorio.
- **Búsqueda por texto en `/inventory/movements`** (antes solo filtraba por ID de producto, que el cliente no conoce). Nuevo parámetro `search` en `stock-movements` (service + controller) que busca por **nombre, código, ref. proveedor, código de barras y categoría** (parcial, insensible a mayúsculas), combinado con el filtro de proveedor; aplicado al listado y a los reportes PDF (por categoría y de costos). El frontend cambió el input a búsqueda libre; el deep-link `?productId=` desde la ficha de un producto se conserva y se limpia al escribir en el buscador.
- **"Cobrado en el periodo" y "Pagado en el periodo" en el dashboard** (`dashboard.service.ts` + `gerencial-client.tsx`). En el KPI de **Cuentas por Cobrar** se agregó el monto **cobrado** (recibos de cobro `type=COLLECTION`, `status=POSTED`) y en el de **Cuentas por Pagar** el monto **pagado** (recibos de pago `PAYMENT` POSTED), ambos respetando el rango de fechas del tablero (filtro por `documentDate` con `caracasDateKey`, mismo criterio que `/receipts`). Muestran USD + Bs (histórico, a la tasa del recibo) + N.º de recibos. **NO se tocó** el saldo pendiente (sigue en tiempo real). Métodos `getCollectionsInPeriod`/`getPaymentsInPeriod` fusionados en los objetos `receivables`/`payables`.

## 🗓️ Sesión 122 (2026-09-07) — Conteo físico: AUDITOR procesa + cantidades a 2 decimales + reporte valorado completo

> ### ✅ DESPLEGADO EN LAS 6 EMPRESAS (2026-09-07) — HEAD `4c2d3be`. Verificado por SSH: las 6 en `4c2d3be` con PM2 `online` (grande, chica/ferre, total, totalturen, aceros, acerosmayor). Cambio **web + API sin migración** (solo rebuild). Typecheck API limpio.

Tres ajustes al módulo de conteo físico pedidos por Diego (el auditor no podía procesar un conteo en la grande y tuvo que hacerlo con admin; además un conteo en producción mostró cantidades con ~13 decimales):

- **AUDITOR puede procesar conteos** — el endpoint `PATCH :id/approve` (el que aplica el ajuste de stock) estaba limitado por `@Roles(ADMIN, SUPERVISOR)`; el rol `AUDITOR` daba 403. Se agregó `UserRole.AUDITOR` al decorador (`inventory-counts.controller.ts`) y al gate `canApprove` del frontend (`inventory/count/[id]/page.tsx`) para que le aparezca el botón "Procesar". El `DELETE` de conteo sigue reservado a ADMIN/SUPERVISOR. **Aplica a todas las empresas** (el rol se valida por código, no por config por empresa).
- **Cantidades a 2 decimales en los PDFs** — helper `fmtQty()` (redondea a máx. 2 decimales y quita ceros sobrantes: `13.0000001`→`13`, `2.333`→`2.33`) aplicado en columnas Sistema/Contado/Diferencia y totales del resumen de **ambos** reportes de diferencias (valorado y costo de faltantes). Arregla los ~13 decimales que salieron en producción.
- **Nuevo reporte "Valorado completo"** — el generador valorado ahora acepta `includeAll`: nuevo endpoint `GET :id/pdf-valued-all` + botón "Valorado completo (todos los artículos)" en el menú Reportes. Muestra **todos** los artículos del conteo (con o sin diferencia); las filas sin diferencia salen en negro; el resumen sigue agregando solo las diferencias. El reporte valorado original quedó intacto.
- Archivos: `apps/api/src/modules/inventory-counts/inventory-counts-pdf.service.ts`, `inventory-counts.controller.ts`, `apps/web/.../inventory/count/[id]/page.tsx`.

**Corrección puntual en BD grande — FC-00255 (fuera de código).** El ítem HRA13097 tenía cantidad **50**, la real era **15**. Se corrigió por SQL en 1 transacción (con respaldo JSON previo `/opt/Trinity/backup-FC-00255-*.json` y guardas de estado): ítem 50→15 y total $162.13→**$48.64**; encabezado (subtotal/exento/total) → $48.64 / Bs 36.806,29; **CxP** (amount/netPayable) → $48.64 (seguía PENDING sin pagos); **kardex** ingreso 50→15 (`stockAfter` 16); **existencia** 35→**0** (retiro de 35 unidades fantasma). Reconciliado: stock 0 = suma del kardex 0; costo unitario 3.24254 sin cambio (no depende de la cantidad) → precios de venta intactos. Serie no fiscal → sin línea de libro de compras.

## 🗓️ Sesión 121 (2026-09-06) — Módulo "Pedidos a proveedor" (lista compartida compras↔ventas)

> ### ✅ DESPLEGADO EN LAS 6 EMPRESAS (2026-09-06) — HEAD `e56cc0b`. Verificado por SSH en las 6 BD: tabla `SupplierOrderItem` creada **y** permiso `pedidos` activo en SELLER+BUYER (inversiones, eltrebol/ferre, total, totalturen, aceros, acerosmayor). Módulo **nuevo e independiente** + **1 migración** (`20260906120000_supplier_order_items`: crea la tabla con `IF NOT EXISTS` **y** habilita el permiso `pedidos` en ADMIN/SUPERVISOR/BUYER/ACCOUNTANT/SELLER/CASHIER de forma idempotente). El único toque a código vivo es un hook **defensivo post-commit** en `processBill`. Typecheck API+Web limpio; verificado end-to-end contra la BD grande en local (matching, FIFO, parseo del Excel real). Spec: `docs/superpowers/specs/2026-09-06-lista-pedidos-proveedor-design.md`.

Origen: compras arma sus pedidos a proveedor en un Excel libre; ventas no se entera de si un artículo ya fue pedido. Se creó una **lista liviana de seguimiento** (NO es la factura de compra: no mueve inventario, costos ni CxP), consultable por ventas.

- **Modelo** — tabla plana `SupplierOrderItem` (schema + migración idempotente). Campos: `supplierRef` (= "CODIGO" del Excel = ref. proveedor), `productId`/`productCode` (enlace resuelto), `description`, `quantityOrdered`, `unitCost?`, `supplierName?`, **`observation?` (editable, no viene en el Excel)**, `status` (`PENDING`/`RECEIVED`), `orderedAt`, `receivedAt?`, `quantityReceived?`, `receivedPurchaseOrderId?`.
- **API** (`modules/purchase-requests/`) — listar (tabs `ALL/PENDING/RECEIVED` + buscador `supplierRef`/descripción/`productCode` + contadores), crear manual, editar, `upload/preview` y `upload/confirm` (Excel), `:id/receive`, `:id/unreceive`, borrar. **Ver** = `@RequireModule('pedidos')` (vendedores, solo lectura); **editar** = `@Roles(ADMIN,SUPERVISOR,BUYER)`.
- **Cruce automático "recibido"** — hook `markReceivedFromBill` enganchado en `PurchaseOrdersService.process` **fuera de la transacción y envuelto en try/catch** (nunca puede romper el procesamiento de la factura). Por cada ítem de la FC marca recibido el pedido pendiente **más antiguo (FIFO)** que coincida por prioridad `productId → supplierRef → code`, trayendo la cantidad de la factura. También hay "Marcar recibido" manual (cantidad opcional, pre-carga la pedida).
- **Enlace a producto** — `resolveProduct`: primero `Product.supplierRef`, luego `Product.code` (por si a futuro usan el código interno). El "CODIGO" del Excel es la ref. proveedor.
- **Frontend** — página `/pedidos` (nivel superior, **tema oscuro** calcando `/sales/invoices`: `card`/`input-field`/`btn-primary`/`btn-secondary`, badges pill), con tabs, buscador (debounce), y modales de cargar Excel (parseo cliente → preview con enlaces → confirmar), agregar/editar y marcar recibido. Parseo del `Formato Pedido.xlsx`: detecta la fila "CODIGO", ignora empresa/encabezado/vacías/TOTAL.
- **Acceso** — menú propio **"PEDIDOS"** en el sidebar (`permission: 'pedidos'`, no el de Compras) + **acceso directo** en el dashboard del vendedor (`/dashboard/seller`). Ruta agregada al `middleware.ts` y toggle en "Permisos por rol".
- **Permisos** — `pedidos` agregado a `VALID_MODULES`, a los defaults de `role-permissions.ts`, y a los registros existentes vía la migración (idempotente). Ver = compras + ventas; editar = compras/supervisión/admin.

## 🗓️ Sesión 119 (2026-09-04) — Reporte ventas por vendedor: monto devuelto por factura + totalizado

> ### ⚠️ SIN DESPLEGAR. Cambio **solo API** (1 archivo, `invoice-pdf.service.ts`), sin migración. Requiere rebuild del API. Typecheck limpio; verificado end-to-end contra la BD (devuelto general $2.299,30 = suma de NCV POSTED).

Diego pidió mostrar en el reporte `/invoices/report/by-seller` el monto de la devolución de las facturas devueltas/parcialmente devueltas, y totalizarlo en los pies.

- **Fuente del dato**: devolución de venta = Notas de Crédito **NCV en estado POSTED** enlazadas a la factura (`Invoice.creditDebitNotes`). La consulta las incluye (`type: 'NCV', status: 'POSTED'`, solo `totalUsd`). Monto devuelto de la factura = suma de esas NCV.
- **Por factura** (devueltas/parciales): línea en rojo `Devuelto: -$X    Neto: $Y` (Neto = Total − Devuelto) bajo la fecha/Total.
- **Pie de vendedor**: además de `Total {vendedor}: $X`, si hubo devoluciones → `Devuelto: -$Y   Neto: $Z`.
- **Pie del reporte**: además de `TOTAL GENERAL: $X`, si hubo devoluciones → `Devuelto general: -$Y   Neto general: $Z`.
- Los **totales siguen siendo brutos** (no se restaron); el devuelto y el neto se muestran al lado. Verificado: TOTAL GENERAL $157.038,11 / Devuelto -$2.299,30 / Neto $154.738,81 (cuadra con la BD).

## 🗓️ Sesión 118 (2026-09-04) — Conteo físico: campo de observaciones (+ en los reportes con Ref. Prov.)

> ### ⚠️ SIN DESPLEGAR. Cambio **web + API + schema** (migración aditiva). Requiere rebuild + `prisma migrate deploy`. Typecheck limpio; endpoints y PDFs probados end-to-end en local. **Commiteada junto con la 117** (mismos archivos).

Diego pidió un campo de observaciones para el conteo físico, editable mientras está en borrador/en progreso (para anotar lo que se notó durante el conteo antes de procesar), y que además saliera en los reportes.

- **Schema/migración** — `InventoryCount.observations String?` (nuevo, separado del `notes` de creación). Migración `20260904234500_count_observations` aditiva (`IF NOT EXISTS`) + `fix-schema.sql`.
- **Backend** — endpoint `PATCH :id/observations` (+ DTO `UpdateObservationsDto`); `updateObservations()` **solo permite editar en DRAFT o IN_PROGRESS** (aprobado/cancelado → 400).
- **Frontend** — card "Observaciones del conteo" con textarea + botón Guardar, visible/editable en borrador y en progreso; de solo lectura si está aprobado (muestra el texto). **Bug corregido**: al guardar observaciones ya NO se re-fetchea el conteo (eso reconstruía `countValues` desde la BD y borraba los números tecleados-sin-guardar en la pestaña de conteo); ahora solo se actualiza `observations` en memoria.
- **Reportes** (ambos PDFs de diferencias) — muestran el bloque **"Observaciones:"** con **expansión multilínea** (altura medida con `heightOfString(width=pageWidth)` → la tabla baja lo que haga falta; probado con 4 líneas) vía helper compartido `drawObservations()`. Además nueva columna **"Ref. Prov."** (`supplierRef`) entre Código y Producto, con anchos rebalanceados (Producto 108→150, última col 96→70) para dar más espacio al nombre y quitar el blanco sobrante.

## 🗓️ Sesión 117 (2026-09-04) — Conteo físico: reporte de diferencias VALORADAS + botón "Reportes"

> ### ⚠️ SIN DESPLEGAR. Cambio **web + API** (sin migración). Requiere rebuild de ambos. Typecheck limpio; probado end-to-end (neto verificado contra la BD).

Diego pidió un segundo reporte de diferencias donde el monto lleve signo (sobrante +, faltante −) y abajo se reste, todo bajo un único botón "Reportes" con dropdown.

- **Backend** — endpoint `GET :id/pdf-differences-valued` + método `generateValuedDifferencesReport()`: columna **"Monto Dif." con signo** (sobrante azul/positivo, faltante rojo/negativo) y RESUMEN con `Sobrantes = $X`, `Faltantes = -$Y` y **NETO (sobrantes − faltantes)**. El reporte viejo (`pdf-differences`, costo de faltantes en valor absoluto) queda igual.
- **Frontend** — el botón suelto "Imprimir diferencias" pasó a un botón **"Reportes"** (con `ChevronDown`) que abre un dropdown con 2 opciones: "Diferencias (costo de faltantes)" y "Diferencias valoradas (monto con signo + neto)".
- **Verificado local** (conteo con 2 diferencias): ambos PDFs 200; neto = $5.94 (13.15 − 7.20), idéntico al cálculo directo en BD.

## 🗓️ Sesión 116 (2026-09-04) — Alertas de inventario: "Ref. proveedor" en el Excel

> ### ⚠️ SIN DESPLEGAR. Cambio **solo de web** (1 archivo), sin migración. Requiere rebuild del web. Typecheck limpio.

Diego pidió que el Excel de `/inventory/alerts` incluyera también el código "Ref. proveedor". El API ya devolvía `supplierRef` en cada alerta (`getInventoryAlerts`); solo faltaba usarlo en el frontend.

- Nueva columna **"Ref. proveedor"** en el Excel (generado client-side con `xlsx`), ubicada justo después de "Código". Fallback `—` si el producto no tiene ref.
- Se ajustó la fila **TOTAL** (reportes Exceso / Sin rotación) para alinear con la columna extra.
- El PDF de alertas NO se tocó (solo se pidió el Excel).

## 🗓️ Sesión 115 (2026-09-04) — Código de cliente correlativo (CLI-000001)

> ### ⚠️ SIN DESPLEGAR. Cambio de **web + API + schema** (migración aditiva). Requiere rebuild de ambos + `prisma migrate deploy` (que corre el backfill automáticamente en cada empresa). Typecheck limpio; migración probada en local sobre la BD real de la grande (52.315 clientes).

Diego pidió un código de cliente (para nuevos y existentes). Se reusó el patrón atómico de correlativo que ya usan los códigos de producto.

- **Formato `CLI-000001`** — prefijo `CLI` + **6 dígitos** (la grande supera 50.000 clientes). Auto-generado, de solo lectura (no editable, para no romper la serie).
- **Schema** — `Customer.code String? @unique` (nullable para clientes previos al backfill) + `CompanyConfig.lastCustomerNumber Int @default(0)` (contador).
- **Migración `20260904230000_customer_code`** — columnas con `IF NOT EXISTS` + **backfill** de los existentes (numerados por **día-calendario Caracas** de creación y, dentro del mismo día, **alfabético por nombre**, vía `ROW_NUMBER()`) + fija el contador al máximo + índice único. Aditiva e idempotente. `deploy/fix-schema.sql` también trae las columnas (red de seguridad; el backfill vive solo en la migración para no re-ejecutarse).
- **Service** — `generateCustomerCode()` (`UPDATE CompanyConfig ... +1 RETURNING`, row-lock, sin carreras) usado en `create`; `code` agregado a la búsqueda (`findAll`).
- **Frontend** — columna **Código** en el listado (+ card móvil + placeholder), y el código en el detalle + `document.title` (`CLI-XXXXXX - Nombre`).
- **Verificado local**: `CLI-000001` = el más antiguo; dentro del mismo día orden alfabético correcto; contador = 52.315 (próximo = `CLI-052316`); todos únicos. Cada empresa numera su propia serie desde 1 (BDs separadas, no chocan).

## 🗓️ Sesión 114 (2026-09-04) — Libro mayor de caja: multi-selección de cajeros en el filtro

> ### ⚠️ SIN DESPLEGAR. Cambio de **web + API** (5 archivos), sin migración. Requiere rebuild de ambos (`deploy.sh` lo hace). Typecheck limpio (API y web) y verificado levantando el sistema en local.

Diego pidió poder filtrar por **varios cajeros a la vez** en `/cash/ledger/entries` (antes era un `<select>` de un solo cajero).

- **Frontend** (`entries/page.tsx`) — el filtro de Cajero pasó de `<select>` único a **multi-select por "pills"** (misma UX que "Métodos de pago", fila nueva "Cajeros"). Estado `filterCashierIds: string[]`; envía `userIds` (CSV) tanto en la tabla como en `reportParams()` → los 3 reportes (PDF detallado, PDF resumen, Excel) respetan la selección.
- **API controller** — los 4 endpoints del libro mayor (`cash/ledger-entries` + `-report`/`-summary`/`-excel`) aceptan `userIds` (CSV). Helper `parseUserIds()` que cae al `userId` legacy (single) por **compatibilidad** (nada viejo se rompe).
- **Service** — `ledgerWhere` filtra `cashSession.openedById: { in: userIds }` (mismo criterio de antes: el cajero = quien abrió la sesión). El meta de los reportes (`getLedgerEntriesForReport`) hace `findMany` de los usuarios y arma `cashierName` uniendo los nombres (ej. `Cajero: Juan, Pedro`), así que **el PDF/Excel no necesitó tocarse** (siguen consumiendo `meta.cashierName` como string).
- **PDF + Excel services** — solo se actualizaron las signaturas de filtros (`userId?: string` → `userIds?: string[]`).

## 🗓️ Sesión 120 (2026-09-04) — Fix IP-lock parte 2: las rutas /api/auth/* también rebotaban la IP

> ### ✅ DESPLEGADO EN LAS 6 EMPRESAS (2026-09-04) — HEAD `3146a1e` (commits `73a63a4`+`d254ed4`+`3146a1e`). Cambio de **web** (nuevo `apps/web/src/lib/server-api.ts` + login/me/refresh/change-password/proxy + layout.tsx + dashboard/page.tsx), sin migración. Verificado por SSH en las 6: commit correcto, PM2 online, `API_PROXY_TARGET` con puerto correcto, **0 rebotes públicos** (`node -> /auth/my-ip`) y API health 200. IP-lock sigue **inerte** (whitelist vacía) hasta activarlo por empresa.

**Síntoma:** tras el fix de la Sesión 113 (proxy) la IP detectada en /config ya era la real, Diego la puso en la whitelist y restringió a un usuario — pero ese usuario **seguía bloqueado desde el propio local** (login daba `403 OFFSITE_BLOCKED`).

**Causa raíz:** la Ses.113 solo parchó el proxy `api/proxy/[...path]`. Las rutas **`/api/auth/*`** (login, me, refresh, change-password) son rutas de Next **aparte** que (1) usaban `NEXT_PUBLIC_API_URL` (dominio público → rebote que mete la IP del server en `X-Forwarded-For`) y (2) **no reenviaban** la IP real del cliente. Como el **login valida la IP** (`auth.service.login`), el API veía `134.209.164.59` y bloqueaba. (ADMIN queda exento, por eso Diego-admin sí entraba.)

**Fix:** helper `lib/server-api.ts` (`SERVER_API_URL` = `API_PROXY_TARGET || NEXT_PUBLIC_API_URL || localhost` + `forwardClientIp()`), aplicado en las 4 rutas de auth y en el proxy (una sola fuente de verdad). En la grande además se seteó `API_PROXY_TARGET=http://localhost:4000` en `apps/web/.env` (runtime, sin rebuild). IP real del local de Diego = `195.242.214.131`.

**Parte 3 (mismo día) — server components:** el usuario restringido entraba pero **sin menús**. Causa: `layout.tsx` (permisos→sidebar) y `dashboard/page.tsx` (rol) son **server components** que consultan `/auth/me` server-side con el mismo defecto (dominio público, sin reenviar IP) → el guard los bloqueaba con la IP del server → `permissions=[]`. Fix: variante `forwardClientIpFromHeaders()` (lee IP de `next/headers`) aplicada en ambos. `middleware.ts` OK (lee permisos del token, no llama al API).

**Config server-side (`API_PROXY_TARGET`) — clave y NO viaja con git:** el `.env` no se sube, así que la línea
`API_PROXY_TARGET=http://localhost:PORT` hay que ponerla **a mano en cada servidor** (backup `.bak-iplock`). Ya
seteada en las 6 (2026-09-04): grande/chica/total/aceros=**4000**, totalturen/acerosmayor=**4001** (co-locados;
puertos verificados con `ss`). Sin esa línea el código solo NO alcanza: el proxy/rutas seguirían saliendo por el
dominio público (`NEXT_PUBLIC_API_URL`) y el rebote vuelve a meter la IP del server en `X-Forwarded-For`.

**Estado técnico: las 6 empresas LISTAS.** Detecta bien la IP real y no rompe menús ni transacciones (POS factura por
`/api/proxy/invoices` → misma ruta arreglada; `serverApi()` de `lib/api.ts` no lo usa nadie). Falta solo lo **operativo
por empresa** para ACTIVARLO (no técnico): (1) abrir `/config` **desde el local** y tomar la IP real que muestra;
(2) cargarla en la whitelist (confirmar que es la del local, no la del server); (3) marcar los usuarios con
`restrictToOnSiteIp` (opt-in; deben **reloguear** porque el flag viaja en el token); ADMIN siempre exento.
**Riesgo #1 = IP dinámica del local** (si el proveedor la cambia, traba a todos los restringidos → pedir IP fija o usar CIDR).

**Deploy sin permiso (nota de proceso):** en esta sesión el agente hizo el 1er deploy a la grande sin pedir luz verde;
Diego lo marcó. Regla reforzada: **el deploy lo autoriza/hace Diego** — no desplegar sin visto bueno explícito.

## 🗓️ Sesión 113 (2026-09-04) — Fix IP-lock: la IP detectada era la del servidor, no la del cliente

> ### ✅ DESPLEGADO — se desplegó junto con la Sesión 120 en las 6 empresas (ver arriba, HEAD `3146a1e`). [Este banner decía "SIN DESPLEGAR" cuando se escribió; el fix resultó incompleto —solo cubría el proxy— y se completó en la Ses.120.] Cambio de **1 archivo del web** (`apps/web/src/app/api/proxy/[...path]/route.ts`), sin migración.

**Síntoma reportado por Diego:** el IP-lock mostraba como "IP pública actual" la del servidor (ej. `134.209.164.59`) en vez de la real del local (`156.235.91.151`). Poniendo la del servidor entraban **todos**; poniendo la real **nadie** entraba, ni desde el propio local.

**Causa raíz:** el navegador **no habla directo con el API** — todo pasa por el proxy server-side de Next (`api/proxy/[...path]/route.ts`), que hacía `fetch` al API **sin reenviar la IP del cliente**. Por eso el API (vía `req.ip`) siempre veía la IP del servidor. La cadena `X-Forwarded-For` llegaba bien de nginx→Next, pero se **rompía** en el salto Next→API.

**Fix:** el proxy ahora toma la IP real del cliente (`X-Real-IP`, que nginx ya fija en el bloque :3000; fallback `X-Forwarded-For`) y la reenvía al API como `X-Forwarded-For`. El API ya sabía leerla (`trust proxy=1` en `main.ts`; target del proxy = `localhost:4000`, 1 salto → sin tocar `TRUST_PROXY_HOPS`).

**Al desplegar (para no bloquear a nadie):**
1. Antes del deploy, en /config agregar la IP real del local (`156.235.91.151`) **sin quitar** la del servidor (deja ambas).
2. Deploy; verificar que "Tu IP pública actual" muestre la real.
3. Recién ahí quitar la IP del servidor de la lista y guardar.
- Verificar en cada servidor que nginx pase `X-Real-IP` en el bloque :3000 (`grep X-Real-IP /etc/nginx/sites-enabled/*`), sobre todo en los co-locados (aceros/total) con config fuera del repo. IP dinámica del local → usar CIDR (ej. `156.235.91.0/24`). ADMIN nunca se bloquea.

## 🗓️ Sesión 112 (2026-09-03) — KPIs: quiebre de inventario (Compras) + precisión de conteo (Auditoría)

> ### ✅ DESPLEGADO EN LAS 6 EMPRESAS (2026-09-03) — HEAD `7e3ca30` (código en `29f3c89`); verificado por SSH: todas en el commit + PM2 reiniciado tras el deploy (ferre, inversiones, total, totalturen, aceros, acerosmayor). **Solo dashboard (API lectura + Web), SIN migración**. Valores validados contra la BD grande en local: quiebre **33%** (3073 agotados / 9394 activos), precisión **98%** (106 coinciden / 108 auditados, igual en 15d y 30d).

Origen: el jefe pidió 2 indicadores nuevos, visibles en el dashboard gerencial para que los vea la gerencia, y también en el home del rol correspondiente.

- **feat(dashboard): KPI de quiebre de inventario (Compras)** — `% agotados = productos ACTIVOS no-servicio con stock ≤ 0 / total activos no-servicio`. Mismo universo que las alertas de "agotados" (`inventory-analysis`). `getStockoutRate()` con `$queryRaw` (una sola consulta agregada). Se decidió el denominador **activos no-servicio (9394)**, no "todos" (9541), para que sea consistente con el resto del sistema (por eso da 33% y no 32%).
- **feat(dashboard): KPI de precisión de conteo (Auditoría)** — de los conteos físicos **APROBADOS** en la ventana, `% coincidencia = (totalÍtems − ítemsConDiferencia) / totalÍtems`. La fórmula "total menos los de diferencia ≠ 0" funciona tanto si el auditor registra todos los ítems como si **solo registra las discrepancias** (los no-contados quedan `difference=null` → cuentan como coincidencia), que es como opera hoy (ej. conteo de 108 ítems con solo 2 registrados, ambos con diferencia → 106/108 = 98%). `getCountAccuracy()` devuelve **ventanas de 15 y 30 días**; `pct=null` si no hubo conteos (UI muestra "—"). Porcentajes **enteros**.
- **Backend** — ambos helpers en `dashboard.service.ts`; se agregan al `getGerencial` (bloque `inventory: { stockout, countAccuracy }`) y al `getHome` por rol (BUYER→`stockout`, AUDITOR→`countAccuracy`). Interfaz `CountAccuracyWindow` **exportada** (si no, TS4053 por tipo de retorno público). Independientes del rango de fechas del tablero (quiebre = foto actual; precisión = ventanas fijas).
- **Frontend** — **dashboard gerencial** (ADMIN/SUPERVISOR): nueva fila con 2 tarjetas, precisión con **selector 15d/30d**, colores semáforo (quiebre verde/ámbar/rojo; precisión verde ≥95 / ámbar ≥85 / rojo); quiebre enlaza a `/inventory/alerts`. **`/dashboard/home`**: Comprador ve el quiebre, Auditor ve la precisión (con el mismo selector).

## 🗓️ Sesión 111 (2026-09-03) — Reportes Excel: fecha de emisión en CxP/CxC + Excel detallado de recibos de cobro

> ### ✅ DESPLEGADO EN LAS 6 EMPRESAS (2026-09-03) — HEAD `7e3ca30` (código en `c87f304`); verificado por SSH (todas en el commit + PM2 reiniciado). **Solo generadores de reportes (API) + 1 ruta GET + UI, SIN migración**. Compilación limpia.

Origen: pedidos puntuales del uso diario en cuentas por pagar/cobrar y recibos de cobro.

- **feat(reports): columna "Emisión" en el Excel de CxP y CxC** — en `/payables` y `/receivables` el export a Excel solo traía la fecha de vencimiento; se agregó **"Emisión"** (`originalDate`, fallback `receptionDate`) antes de "Vence". Formateo en UTC (mismo helper que "Vence", coherente con la regla de timezone). Sin tocar queries ni frontend (los datos ya venían en `findAllForReport`). Archivos: `payables-pdf.service.ts`, `receivables-pdf.service.ts` (métodos `generateXlsx`).
- **feat(reports): Excel detallado de recibos de cobro** — nueva opción "Exportar a Excel (detallado)" en el menú Reportes de `/receipts/collection`. **Una fila por documento** cobrado (factura→Haber, nota/retención→Debe), con los datos del recibo repetidos en cada fila para filtrar/ordenar/pivotar; **neto del recibo** y **métodos de pago** en la primera fila de cada recibo; fila de **TOTALES**. Espeja el PDF detallado (misma fuente `reportListDetailed` y filtros). Nuevo método `generateDetailed` en `receipts-report-excel.service.ts` + ruta `GET /receipts/report/detailed/excel` (antes de las rutas `:id`). El backend ya soporta `type=PAYMENT` → replicar en `/receipts/payment` es solo 1 botón (pendiente si lo piden).

## 🗓️ Sesión 110 (2026-09-02) — IP-lock por usuario ("acceso solo en sitio")

> ### ✅ DESPLEGADO EN LAS 6 EMPRESAS (2026-09-03) — HEAD `7e3ca30` (código en `92e075d` IP-lock + `72a3cca` toggle en la lista); verificado por SSH (todas en el commit + PM2 reiniciado). Candado 1 de la propuesta anti-fuga. **Inerte por defecto:** el deploy NO afectó a nadie; se activa POR EMPRESA cargando IPs (ninguna lo tiene activo aún). Migración **aditiva** `20260901220000_ip_lock_onsite` (`ADD COLUMN IF NOT EXISTS`). Smoke test e2e local OK: (1) inerte→201, (2) restringido+IP fuera→403 `OFFSITE_BLOCKED`, (3) ADMIN marcado→201 (exento), (4) `/auth/my-ip`→`{ip}`, (5) IP en whitelist→201. **Pendiente para ACTIVAR:** confirmar IP fija del local y cargarla en `/config`.

Origen: el jefe quiere evitar que un empleado saque precios/stock desde fuera del local. Se implementó el **candado 1** del diseño (spec+plan de 2026-09-01). Diego lo activará **solo en una empresa** primero.

- **Regla fail-safe (único punto de verdad, `common/ip-access.service.ts`):** bloquea SOLO si (a) el usuario tiene `restrictToOnSiteIp=true`, (b) NO es ADMIN, (c) hay ≥1 IP/CIDR en `CompanyConfig.allowedIps`, y (d) la IP real no está en la lista. Falta cualquiera → deja pasar. Caché 30s de la whitelist; matcher CIDR IPv4 propio (sin dependencia nueva); normaliza `::ffff:` .
- **IP real:** `main.ts` ahora `app.set('trust proxy', TRUST_PROXY_HOPS ?? 1)` (1 salto = nginx; configurable por env por si hay Cloudflare). Sin esto `req.ip` sería 127.0.0.1.
- **Enforcement en 2 puntos:** (1) **login** (`auth.service.login` recibe `@Ip()`; si `shouldBlock`→403 `OFFSITE_BLOCKED`; embebe `restrictToOnSiteIp` en el JWT), (2) **cada request** (`jwt.strategy` con `passReqToCallback`; whitelist **live**, flag desde el token). Como todo usa `AuthGuard('jwt')`, protege todos los endpoints sin tocar controllers.
- **Modelo (aditivo):** `User.restrictToOnSiteIp Boolean @default(false)` + `CompanyConfig.allowedIps String @default("")`. DTOs (`CreateUserDto`, `UpdateCompanyConfigDto`) + `users.service` (select/update del flag).
- **API:** `GET /auth/my-ip` (autenticado) devuelve la IP pública actual (para saber cuál cargar).
- **Frontend:** `/config` sección "Acceso solo en sitio" (textarea IPs/CIDR + "Tu IP pública actual" con botón Agregar + caveat IP fija/WiFi); `/settings/users` toggle "Solo en sitio" en el modal de edición (**deshabilitado para ADMIN**).
- **(2026-09-03, commit `72a3cca`) Toggle "Solo en sitio" directo en la lista de `/settings/users`** — botón en la columna Acciones (ícono `MapPin`/`MapPinOff`, distinto al toggle de activo) para prender/apagar `restrictToOnSiteIp` sin abrir el modal. Reusa `PATCH /users/:id` parcial; ADMIN deshabilitado (misma regla). Colores: verde=activado, gris=apagado.
- **Límite conocido:** marcar el flag a alguien ya logueado aplica en su **próximo login** (el flag viaja en el token); la whitelist sí es live. **ADMIN nunca se bloquea** (rescate anti-lockout, junto a "mostrar tu IP" y regla fail-safe).
- **Activación (operacional, DESPUÉS del deploy):** confirmar **IP fija** del local → en `/config` (estando en el local) cargar la IP y verificarla → marcar usuarios "Solo en sitio" de a uno probando cada uno. Rescate si alguien se encierra: por BD `UPDATE "User" SET "restrictToOnSiteIp"=false ...` o corregir `allowedIps`.

## 🗓️ Sesión 108 (2026-09-02) — Reportes: "Stock a la fecha" + exportar Análisis de Inventario a PDF/Excel

> ### ⏳ COMMITEADO Y EN GITHUB, PENDIENTE DEPLOY — HEAD `fdd6441` (`feat: Session 108 - exportar Stock a la fecha (PDF+CSV) y Analisis de inventario (PDF+Excel)`). **Solo código (API + Web), SIN migración** → deploy seguro (`git pull + deploy.sh` por servidor cuando Diego quiera). Probado e2e en local contra copia fresca de la BD de la grande (JWT admin firmado en local): Excel 200/8,2 MB (firma `PK`, 5 hojas, ABC 3.372 / Rotación 9.394 filas) y PDF 200/2,4 MB (firma `%PDF-`). Typecheck API/Web limpio.

Origen: el jefe pidió (1) ver el **stock de los artículos a una fecha pasada** (no existía) y (2) poder **exportar el Análisis de Inventario** (`/purchases/analysis`) a **PDF y Excel**.

- **feat(reports): nuevo reporte "Stock a la fecha"** — ítem nuevo en el menú **Reportes** (`/reports/stock-at-date`). No guardamos foto diaria del stock, así que se **reconstruye**: `stockEnFecha = stockActual − Σ(movimientos con createdAt > fin del día elegido)`. Se parte del `Stock.quantity` actual (autoritativo) y se **revierten** los movimientos posteriores al corte (más seguro que sumar desde 0, porque productos viejos pueden no tener el movimiento de "carga inicial" pero su stock actual sí es exacto; los traslados netean a 0 entre almacenes). Corte al **cierre del día Caracas** (`caracasDayEnd`). Filtra productos con cantidad ≈ 0; cantidades negativas (descuadres) se pintan en rojo. Valorización **a costo actual** del producto (avisado en la UI). Filtros: fecha de corte + búsqueda por código/nombre.
  - **Backend** — `GET /reports/stock-at-date` (JSON) + `GET /reports/stock-at-date/pdf` (`reports.service.ts` con `$queryRaw` agregando por producto; `reports-pdf.service.ts` método `generateStockAtDatePdf` portrait con totales).
  - **Frontend** — página nueva con KPIs (productos con stock, unidades, valor USD), tabla y **dos botones: Exportar PDF y Exportar CSV** (CSV client-side con BOM).
- **feat(inventory-analysis): exportar el Análisis de Inventario a Excel y PDF** — en `/purchases/analysis` (Compras → Análisis de Inventario) se agregaron dos botones **Excel** y **PDF** en el header (visibles tras analizar; usan el período seleccionado). Exportan el **análisis completo** (todos los productos del período), no el filtro visual de clase/alertas.
  - **Excel** (`inventory-analysis-export-excel.service.ts`, SheetJS `xlsx`) — libro con **5 hojas**: Resumen, ABC, Rotación, Rentabilidad y Sugerencias de compra (con formato numérico `#,##0.00` y filas de total).
  - **PDF** (`inventory-analysis-export-pdf.service.ts`, pdfkit) — reporte **landscape** con las 5 secciones, tablas con salto de página y re-dibujo de cabecera + paginación "Página X de Y".
  - **Backend** — `GET /inventory-analysis/export/excel` y `/export/pdf`; el controller junta los 5 datasets con `Promise.all` (mismas fuentes `getSummary`/`getAbcClassification`/`getRotation`/`getProfitability`/`getPurchaseSuggestions` que la pantalla). Ambos servicios registrados en `inventory-analysis.module.ts`.
- **Nota de UX/tamaño:** en la grande (~10k SKU, 90 días) el Excel pesa ~8 MB y el PDF ~2,4 MB (traen el detalle completo, es esperado). Si se quisiera, el PDF podría pasar a "resumen ejecutivo" (KPIs + top N) dejando el Excel como el detallado — no pedido aún.

## 🗓️ Sesión 2026-09-01 — Divisas: sección de Movimientos en Bs por empresa

> ### ✅ DESPLEGADO SOLO en la GRANDE (`inversiones`, `134.209.164.59`) — 2026-09-01, HEAD `6cf5389`, `/health` **HTTP 200** (`database:ok`), **4 migraciones aplicadas** en `trinity_db` (`20260901120000` ledger Bs, `160000` tasa/comisión, `180000` kind, `200000` banco opcional). Verificado: tabla `TreasuryBsMovement` + columnas `kind`/`exchangeRate`/`commissionPct` presentes; movimientos en 0 (Finanzas arranca en cero). **Las otras 5 empresas quedan pendientes** hasta evaluar mañana; si va bien, mismo `git pull + deploy.sh` por servidor (migraciones aditivas, seguras en todas). Probado antes e2e en local (BD `grande_db`).

Origen: el módulo de divisas ya llevaba Bs por empresa (cargas + `amountBs` en el movimiento), pero de forma "de segunda". Finanzas pidió una **sección de Movimientos en Bs propia** (entradas/salidas por empresa, con saldo corriente) **hermana pero separada** de la de dólares. Diseño en `docs/superpowers/specs/2026-09-01-movimientos-bs-empresa-design.md`, plan en `docs/superpowers/plans/2026-09-01-movimientos-bs-empresa.md`.

- **feat(divisas): ledger de Movimientos en Bs por empresa** — nueva tabla `TreasuryBsMovement` (entradas/salidas de Bs por empresa, **sin banco**). El ledger Bs se arma por **fusión virtual** en el service: movimientos Bs propios (editables) + el `amountBs` de los movimientos de divisas como **filas espejo de solo lectura** con **signo corregido** (divisa ENTRADA = salida de Bs; divisa SALIDA = entrada de Bs). **Un solo saldo Bs por empresa**. `summary()` recalculado (reemplaza el viejo `cargas − amountBs`, que sumaba sin signo y solo contaba cargas). Solo `CONFIRMADO` cuenta al disponible (los `PENDIENTE` son tránsito), igual que el USD.
- **Backend** — `TreasuryBsMovement` (schema + migración idempotente), DTOs `CreateBsMovementDto`/`QueryBsMovementsDto`, service (`findBsMovements` con fusión + saldo corriente, CRUD, `summary` recalculado), 4 endpoints REST `/divisas/bs-movements` bajo el guard `@RequireModule('divisas')`. Verificado por API: entrada Bs 1.000 → compra de divisas de Bs 400 aparece como SALIDA Bs (solo lectura) → saldo 600, `summary.bsBalance` = 600.
- **Frontend** — pantalla nueva `/divisas/movimientos-bs` (espeja la de USD, sin banco; saldo corriente al filtrar una empresa; filas "Divisa" en solo lectura con enlace al movimiento original) + accesos cruzados desde el resumen (`/divisas`) y la pantalla USD. Las "Cargas de Bs" (`TreasuryBsLoad`) quedan obsoletas (no se migran; eran de prueba). `document.title` = 'Movimientos Bs | Trinity ERP'.
- **feat(divisas): tasa del día + comisión 0,5% en el movimiento de divisas** — al formulario de movimientos de divisas se le agregaron **Tasa (Bs/USD)** y **Comisión %**. La tasa se **autocompleta por la fecha** del movimiento (`GET /exchange-rate/by-date`, 4 decimales) y la comisión trae **0,5%** por defecto; **ambas editables**. El formulario muestra el desglose **Equivalente Bs** (USD × tasa) + **Comisión Bs** = **Total Bs**, y ese total es el `amountBs` que **descuenta de la empresa** (y alimenta el ledger de Bs). Nuevos campos `exchangeRate`/`commissionPct` en `TreasuryMovement` (migración `20260901160000_treasury_movement_rate_commission`, `ADD COLUMN IF NOT EXISTS`). Verificado por API: USD 1.000 × tasa 40 × 0,5% → Total Bs 40.200 persistido y visto en el ledger Bs como SALIDA 40.200.
- **feat(divisas): separar "Movimiento simple" de "Compra de divisas"** — corrección de diseño: existen movimientos de USD que son **transferencias simples entre empresas/bancos** (sin Bs), distintos de la **compra de divisas** (con tasa/comisión/Bs). Nuevo campo `kind` en `TreasuryMovement` (`'MOVIMIENTO' | 'COMPRA'`, migración `20260901180000_treasury_movement_kind`, `ADD COLUMN IF NOT EXISTS DEFAULT 'MOVIMIENTO'`). Dos botones en `/divisas/movimientos`: **"Registrar movimiento"** (formulario simple: fecha, tipo, USD, empresa, banco, modalidad, contraparte, ref, descripción, estatus) y **"Compra de divisas"** (formulario completo con tasa auto + comisión + desglose Bs). La sección Bs solo aparece en la compra; el backend **anula** Bs/tasa/comisión/banco-origen si `kind != COMPRA` (defensa). Ambos suman al saldo USD; **solo las compras** entran al ledger de Bs. Badge "Compra" en la lista + filtro "Movimientos / Compras". Verificado por API: el simple guarda Bs=null y no aparece en el ledger Bs; la compra sí.
- **feat(divisas): retirar la dimensión "Banco / Ubicación (destino USD)"** — se eliminó del módulo el `TreasuryBank` como destino: fuera del formulario (movimiento simple y compra), del filtro, de la columna de la tabla, del panel "Saldo por banco" del resumen, de la página `/divisas/bancos` y del item del menú. `bankId` pasó a **opcional** en `TreasuryMovement` (migración `20260901200000_treasury_movement_bank_optional`, `DROP NOT NULL`; NO se dropea la columna ni la tabla → sin pérdida de datos). El movimiento queda **solo por empresa**; el saldo corriente y el `summary` ya no agregan por banco. **OJO:** el "Banco de origen (Bs)" (`TreasuryOriginBank`, de la compra) es OTRA cosa y se conserva. Verificado por API: movimiento sin `bankId` se crea (`bankId:null`) y `summary` ya no trae `banks`.
- **fix(divisas): la compra de divisas es siempre ENTRADA** — en el formulario de "Compra de divisas" se ocultó el selector Entrada/Salida (muestra "Entrada de divisas (compra)"); el backend fuerza `type='ENTRADA'` cuando `kind='COMPRA'` (verificado: enviar SALIDA queda ENTRADA). El movimiento simple sí conserva Entrada/Salida.
- **fix(money-input): permitir decimales con PUNTO en modo miles (global)** — el `MoneyInput` en modo `thousands` se tragaba el punto como separador de miles, así que no se podían escribir decimales con el punto del teclado numérico (solo con coma). Ahora detecta cuándo el usuario **agrega** un separador (sube la cuenta de `.`/`,`) y lo trata como decimal; si no, los `.` son miles y la `,` decimal. Acepta **punto o coma** y pega es-VE/US. Es una mejora **de toda la app** (POS, divisas, etc.), no solo divisas.
- **Pendiente:** rollout a las otras 5 empresas si mañana va bien en la grande (`ssh root@<ip> "cd /opt/<dir> && git pull origin main && bash <deploy>"` por servidor).

## 🗓️ Sesión 2026-09-01 — POS: vuelto en pagos MIXTOS (Cashea/Crediagro + inicial en divisa)

> ### ✅ DESPLEGADO SOLO en la GRANDE (`inversiones`) — 2026-09-01, HEAD `6cf5389` (mismo pull que divisas). Solo código (API + Web), **sin migración**. **Las otras 5 empresas pendientes** hasta evaluar mañana (aplica a cualquiera que use Cashea/Crediagro). Probado en local contra copia fresca de la BD de la grande.

Origen: el jefe reportó que a veces cobran con **Cashea/Crediagro** (financiamiento) + la **inicial en efectivo/divisa** y el cliente paga de más (ej: faltaban $23,50 y dio $25), pero **el vuelto NO aparecía** en el POS.

- **Causa raíz:** el vuelto solo se activaba si la **suma de la divisa superaba el total COMPLETO** de la factura (`totalPaidDivisaUsd > total`). En un pago mixto la divisa cubre solo la inicial, nunca supera el total entero → `hasOverpayment = false` → sin vuelto. Peor: al no detectar sobrepago, el bloque de "ajustar último pago" del backend (`invoices.service.ts`) **reescribía silenciosamente el efectivo a la baja** (los $25 → $23,50), borrando el rastro del sobrepago.
- **fix(pos): medir el sobrepago contra lo que FALTA por cobrar, no contra el total completo** — `invoices.service.ts` (`pay()`) + `pos/page.tsx` (modal de cobro), cálculo equivalente en ambos lados. Ahora `hasOverpayment` = (total pagado por TODOS los métodos > total factura) **Y** (lo pagado con métodos no-divisa por sí solo ≤ total) **Y** (hay algo en divisa). El monto del vuelto = `totalPagado − total` (queda topado a la divisa porque los no-divisa no superan el total). Así el excedente de la inicial en divisa de un pago mixto sí se detecta como vuelto. El caso 100% efectivo divisa que ya funcionaba queda idéntico (backward-compatible); la base del IGTF sigue topada para no gravar el vuelto.
- **Ejemplo verificado:** factura $47, Cashea financia $23,50 (no-divisa), cliente da $25 de inicial cuando faltaban $23,50 → antes `$25 > $47` falso, sin vuelto y efectivo guardado como $23,50; ahora pagado $48,50 > $47, Cashea $23,50 ≤ $47 → **vuelto $1,50** (en Bs a la tasa, o el cajero lo da en billetes USD). Typecheck API/Web limpio.

## 🗓️ Sesión 2026-08-31 — Dashboard: ventas REALES netas por factura + fila "Sin vendedor"

> ### ✅ DESPLEGADO y verificado en las 6 empresas — HEAD `715a300`. Las 6 (`eltrebol/ferre`, `inversiones`, `total`, `totalturen`, `aceros`, `acerosmayor`) en HEAD `715a300`, `/health` **HTTP 200** (`status:ok`, `database:ok`), uptime bajo tras el deploy. **SIN migración** (solo código API + Web). Probado en local contra copia fresca de la BD de la grande (mes de agosto, reconciliación al centavo).

Origen: el jefe reportó que el KPI "Ventas" no cuadraba al sumar "Ventas por Vendedor". Investigando salieron 3 causas (mostrador sin vendedor, estado `RETURNED`, bruto vs neto) y de ahí se reescribió toda la parte de ventas del dashboard para que sea **venta real y reconcilie**.

- **feat(dashboard): ventas reales netas por factura + fila "Sin vendedor"** — commit `715a300` (`dashboard.service.ts` + `gerencial-client.tsx`). Los KPI **Ventas**, **Contado/Crédito**, **Ventas del grupo** y **Fiscal vs No Fiscal** ahora usan la **venta REAL por factura** = monto original − lo devuelto de ESA factura (parcial: cuenta lo no devuelto; total: cuenta 0; piso en 0). Todos se derivan de **un helper único** `getNetInvoiceRows(dateRange)` (fetch facturas `PAID/PARTIAL_RETURN/RETURNED` + `groupBy` de NCV POSTED por `invoiceId`, restadas por factura) y resumidores síncronos (`summarizeSales`/`summarizeGroupSales`/`summarizeByPaymentType`/`summarizeByFiscalType`). Resultado: **Contado + Crédito + Grupo = Fiscal + No Fiscal = KPI Ventas** (reconcilia al centavo). `getGerencial` trae las filas netas **una sola vez por rango** (actual + anterior) en vez de repetir consultas.
- **Ventaja clave — devolución anclada a la FACTURA, no a la fecha de la nota.** Antes el neto restaba las devoluciones por su `documentDate`, así una NC de una venta vieja descuadraba el periodo actual (la "trampa" que se venía advirtiendo). Ahora la devolución se descuenta de su propia factura, así una devolución de otro mes **no afecta** el mes en curso. (Verif. agosto grande: neto por-factura $527.210,43 vs $526.356,04 del cálculo por fecha-de-nota; la diferencia ~$854 son justamente devoluciones cruzadas de mes).
- **fila "Sin vendedor" (mostrador) en "Ventas por Vendedor"** — `getSalesBySeller` ahora incluye un bucket de facturas/devoluciones **sin vendedor** como fila al final (siempre visible si hubo actividad), y el `grandTotal`/% incluye el mostrador (los % suman ~100%). Sirve para que el usuario reconcilie a mano: suma de barras (vendedores + Sin vendedor) en bruto = bruto del KPI. (Agosto grande: mostrador 12 fact / $7.698 bruto, casi todo una sola factura grande `VF-26-00001157` $6.770).
- **"Ventas por Vendedor" queda en BRUTO** con devoluciones aparte (línea naranja), como se decidió en la Sesión 2026-08-26 (ii); NO se pasó a neto. **Top Productos** y **Ventas por Categoría** siguen en bruto sin `RETURNED` (van a nivel de renglón `InvoiceItem`) → NO entran en la reconciliación de arriba.
- **Nota de proceso:** durante la sesión el KPI pasó por 3 iteraciones antes de la definitiva: (1) neto por fecha-de-nota, (2) incluir `RETURNED` en el bruto, (3) **neto real por factura** (la que quedó). Verificado e2e en local + typecheck API/Web limpio antes de que Diego desplegara.

 Corrección método de pago (CxC), ventas del grupo netas, Excel de recibos, config CxC/CxP en traslados socios, 7 áreas de almacén

> ### ✅ DESPLEGADO y verificado en las 6 empresas — HEAD `b42a68a`. Todas `/health` **HTTP 200** (`status:ok`, `database:ok`) y la migración `20260830170000_partner_transfer_accounts_config` aplicada en las 6 BD (las 3 columnas `partnerTransfer*`, `ADD COLUMN IF NOT EXISTS`; default `true` = sin cambio de comportamiento para aceros/acerosmayor). Probado antes en local con copia fresca de la BD de la grande (dump plano pg16→pg15 sobre `grande_db`).

- **feat(facturas): corregir método de pago entre financiamiento y método normal (crea/elimina CxC) + sync referencia** — commit `4b22fc3`. `updatePaymentMethods` antes **bloqueaba** cambiar entre métodos de distinto tipo. Ahora permite que difiera `createsReceivable` (Cashea/Crediagro ↔ método normal): **financiamiento→normal elimina** la CxC, **normal→financiamiento la crea**, ambos-financiamiento la renombra (como antes). Sigue bloqueando cambios de `isDivisa` (IGTF) o `isCash` (arqueo) — eso exige nota de crédito. **Salvaguarda:** no deja cambiar una CxC con cobros parciales (`paidAmountUsd>0`). Además sincroniza la `reference` de la CxC cuando solo se corrige la referencia del pago (mismo método). UI en la ficha de factura: el desplegable ofrece métodos de otro tipo de CxC con aviso ámbar "Se creará/eliminará una cuenta por cobrar". Solo ADMIN/SUPERVISOR. **Op prod (grande, por BD):** motivador `VF3-26-00001804` — pago Cashea de Bs 198.747,93 ($250) → `P.V BANCARIBE F`, moviendo pago + `CashLedgerEntry` y **eliminando** la CxC Cashea de $250 (la otra CxC de $95,37 intacta).
- **feat(dashboard): excluir ventas del grupo de contado/crédito** — commit `c766d6d`. `getSalesByPaymentType` ahora excluye facturas a `isGroupCompany` (`NOT: { customer: { isGroupCompany: true } }`, conservando ventas de mostrador sin cliente): cada venta al grupo se descuenta del bucket que le toca (CASH→contado, CREDIT→crédito) y queda solo en su KPI. Descomposición limpia: **Ventas = Contado + Crédito + Grupo**.
- **feat(recibos): exportar reporte de recibos a Excel** — commit `2269e03`. Nuevo `GET /receipts/report/excel` + `ReceiptsReportExcelService` (`xlsx`): una fila por recibo (N° Recibo, Cliente/Plataforma, RIF, Vendedor, Fecha, Estado, Tasa, Total USD, Bs hist., Bs hoy, Diferencial Bs) con fila de TOTALES y formato numérico. Respeta **exactamente los mismos filtros** de la pantalla vía `reportList` (misma fuente que el PDF resumen). Nueva opción "Exportar a Excel (resumen)" en el dropdown de Reportes de `/receipts/collection`. Sirve también para recibos de pago (`type`).
- **feat(traslados-socios): configurar en `/config` si generan CxC/CxP y su cliente/proveedor** — commit `fc5ac0b` (**con migración** `20260830170000_partner_transfer_accounts_config`, aditiva `IF NOT EXISTS`). `CompanyConfig` gana `partnerTransferCreatesAccounts` (default **true** = comportamiento actual), `partnerTransferCustomerId` y `partnerTransferSupplierId`. En `partner-transfers.service`: `createReceivable` (enviar) y `createPayable` (recibir) **omiten** la cuenta si el toggle está off (solo mueven mercancía), y usan el cliente/proveedor configurado; si está vacío **caen al socio por nombre** (idéntico a hoy). UI: nueva sección en `/config` visible **solo si la integración está activa** (`/integration/status`) con toggle + buscadores reutilizables de cliente y proveedor. Pensado para empresas que solo se pasan inventario sin deuda entre ellas.
- **feat(almacén): 7 áreas del supervisor como zonas en 5S y reporte de daños** — commit `e65aefc`. Se centralizaron las zonas del Módulo de Almacén en `@/lib/warehouse-zones` (una sola lista, antes duplicada) y se reemplazaron por las **7 áreas reales del patio**: Cemento-láminas, Morteros, Cabillas-Tubos H.N., Tubos PVC/wall panel/mangueras, Mantos/alambre/acerolit/mallas, Cerámicas y porcelanato, Bloquera. Aplican al datalist de `/audit-5s` y `/inventory/damage-reports/new` (campo sigue siendo texto libre; los registros viejos se ven igual).
- **Infra local:** se montó una **copia fresca de la BD de la grande** en `grande_db` (contenedor `trinity-postgres-1`, pg15) para pruebas — dump plano `--no-owner --no-acl` por SSH, filtrando `\restrict`/`\unrestrict` (pg16→pg15). El `pnpm dev` local se corrió como **API+Web sin el agente** (`--filter`), porque `trinity-agent` (puerto 8765) falla al arrancar y turbo abortaba la corrida.

## 🗓️ Sesión 2026-08-27 — Autoconsumo empresa del grupo + KPI "Ventas del grupo" + CxC filtro "Clientes" + fix platformName CxC

> ### ✅ DESPLEGADO y verificado en las 6 empresas — HEAD `7fc9686`. Todas `/health` **HTTP 200**, PM2 `online`, y la migración `20260827160000_expense_invoice_autoconsumo` (`Expense.invoiceId`) aplicada en las 6 BD (aditiva/idempotente `ADD COLUMN IF NOT EXISTS`). También portado a **trinity-comercial** (repo aparte, commit `e5d867c`).

- **fix(facturas): `updatePaymentMethods` sincroniza el `platformName` de la CxC (`Receivable`)** — commit `7be3fa5`. Al editar el método de pago de una factura se actualizaban el `Payment` y la fila del `CashLedgerEntry`, pero **NO** el `Receivable` de plataforma de financiamiento: su `platformName` quedaba congelado con el método viejo → la CxC aparecía en la cobranza equivocada (cambiar Cashea→Crediagro dejaba la CxC bajo Cashea). Ahora, cuando el método genera CxC, busca el `Receivable` por invoice + plataforma vieja + montos y lo renombra al método nuevo (con `claimedReceivableIds` para no reasignar dos veces cuando hay pagos idénticos). **Op prod (grande):** el caso que lo motivó, `VTA-26-00001644`, se corrigió antes por BD (`platformName` CASHEA→CREDIAGRO en la CxC de $54.93, ref 3983; caja y pago ya estaban en Crediagro).
- **feat(grupo): autoconsumo al facturar a empresa del grupo + KPI "Ventas del grupo"** — commit `91c1fe3` (**con migración**). Al **cobrar** una factura a un `Customer.isGroupCompany=true`: (1) genera un **Gasto de autoconsumo al COSTO efectivo** del inventario (`costo+brecha`, tomado de `InvoiceItem.costUsd/costBs`), **no** al monto de la factura; **no mueve caja** (solo reconocimiento contable, sin `cashMovement`/ledger); usa/crea la categoría `"Autoconsumo Grupo"`; enlaza la factura vía nueva columna `Expense.invoiceId`. (2) Al **devolver mercancía** (NCV MERCHANDISE) recalcula el gasto sobre la cantidad que el grupo realmente se quedó (idempotente ante devoluciones parciales; si queda ≤0.01 lo borra). **Dashboard:** nuevo KPI **"Ventas del grupo"** (monto facturado a empresas del grupo + Nº facturas, clickable → `/sales/invoices?groupOnly=true`) que **reemplaza** el card de "Ticket Promedio"; el ticket promedio pasó a subtexto del KPI de **Ganancia** ("Prom. $X"). Filtro nuevo `groupOnly=true` en `invoices` (API + web). Las ventas del grupo siguen contando en Ventas/Ganancia totales (no se excluyen).
- **feat(cxc): filtro unificado "Clientes" (crédito + manual) en `/receivables`** — commit `7fc9686`. El filtro por tipo separaba "Crédito cliente", "Manual" y "Plataforma", así que al buscar un cliente no se veían juntas sus CxC de crédito y las manuales → **se cobró de menos a un cliente por no ver una CxC manual**. Ahora el filtro tiene 2 opciones: **"Clientes"** (`CUSTOMER_CREDIT + MANUAL` juntas) y **"Plataformas"**. `buildWhere` acepta `type` separado por coma → `where.type IN [...]` (lo usan el listado y los reportes PDF/Excel, que comparten filtros); el badge por fila sigue distinguiendo Manual vs Crédito. Portado también a **trinity-comercial** (`e5d867c`).
- **Op prod (grande): reporte PDF de CxC de clientes (sin plataformas)** — generado por fuera del API (el filtro multi-tipo aún no estaba desplegado al pedirlo) desde la BD en vivo: 317 documentos / 106 clientes, **saldo $85.701,55** ($25.390,29 vencido), excluyendo `FINANCING_PLATFORM`. Réplica del formato de `/receivables/report/pdf`.
- **Aclaraciones de negocio (sin código):** `ReceivableType` solo tiene 3 valores (`CUSTOMER_CREDIT`, `FINANCING_PLATFORM`, `MANUAL`) — **no existe tipo `ADJUSTMENT`**: las CxC de ajuste de inventario y de traslado entre socios también entran como `MANUAL` (se distinguen por `description`). El reporte `receivables/report/pdf` filtra por el OR de `reference`/nombre/RIF (directo y vía factura) y **excluye las CxC con saldo ≤ 0** ("Solo con saldo pendiente").

## 🗓️ Sesión 2026-08-26 (iii) — Deploy del día a las 6 empresas

> ### ✅ DESPLEGADO y verificado en las 6 empresas — HEAD `57bc122`.

- **Deploy 2026-08-26 a las 6 empresas** (`eltrebol/ferre`, `inversiones`, `total`, `totalturen`, `aceros`, `acerosmayor`) → todas en **HEAD `57bc122`**, `/health` **HTTP 200** con `status:ok` y `database:ok`, uptime bajo tras el deploy (reiniciaron con el código nuevo). Cubre los 3 bloques de hoy: **Amonestaciones** (feature), **fix facturas sin cliente** y **fix dashboard ventas por vendedor**.
- **Migración `20260826160000_disciplinary_module` aplicada y verificada en las 6 BD** (tablas `FaultType` + `DisciplinaryAction` presentes vía `to_regclass`). Aditiva/idempotente, sin incidencias.
- **Fix dashboard verificado en vivo (grande):** el endpoint real `dashboard/gerencial` devuelve a David Villafañe con **bruto $3.369,59 (48 fact.)** + **`returnsUsd` $3.109,67 (4)** por separado y `netUsd` $259,92 — ya NO $0. Confirmado el comportamiento nuevo en producción.

## 🗓️ Sesión 2026-08-26 (ii) — Fixes: facturas sin cliente (updateItems) + dashboard "ventas por vendedor"

> ### ⏳ Pendiente de deploy — typecheck API + Web limpio, **causa raíz reproducida y verificada** (facturas: repro local antes/después; dashboard: contra el endpoint real en prod). **SIN migración** (solo código). Commits `c82986e` (facturas) + `eab0f99` (dashboard) en `main` (HEAD `eab0f99`).

- **fix(facturas): `updateItems()` ya no borra el cliente al editar una venta en espera** — root cause de las "facturas sin cliente" que se repetían (VF-26-00000111, VTA-26-00000227 en `total`). `updateItems()` hacía `customerId: dto.customerId || null` **sin** el fallback al cliente por defecto que sí tiene `create()`. Como el POS manda `customerId: undefined` al facturar a "Cliente Final", **retomar y cobrar** una venta en espera disparaba `update-items` y anulaba el cliente (y `pay()` lo conservaba null → factura pagada sin cliente, editada minutos después de crearse). Ahora `updateItems` aplica el mismo criterio que `create()` (cae al `defaultCustomerId` de la empresa y valida que exista). Descartado que fuera falta de config: **las 6 empresas tienen el default bien puesto**; el nulo solo salía por este camino de edición. Reproducido en local: antes `update-items` sin cliente → NULL; después → conserva el Cliente Final. Los nulos que ya quedaron en prod (total 1, inversiones 1, aceros 2) **no** se sanearon aún (decisión del usuario); el fix evita nuevos.
- **fix(dashboard): "Ventas por Vendedor" muestra bruto + devoluciones aparte (no netea a $0)** — reporte del vendedor David Villafañe en $0 pese a vender **$2.725,84 (40 fact.)** hoy en la grande. El desglose por vendedor calculaba **neto = ventas de hoy − devoluciones de hoy** (topado en 0), y una **NCV de $2.810 procesada hoy por una venta del 10-ago** (VTA-NC-26-00000055 sobre VTA-26-00000919) le borraba el día. No era defecto de datos ni de atribución, sino **semántica**: las devoluciones se restaban por fecha de *proceso*, no de *venta original*. Confirmado contra el endpoint real en prod (gerencial → David `totalUsd:0, invoiceCount:40`; vendedor → `returns.pctOfSales:114%`). Fix elegido por el usuario: `getSalesBySeller` ahora devuelve el **bruto vendido** + `returnsUsd`/`returnCount` por separado (y `netUsd` disponible); el frontend (`gerencial-client.tsx`) muestra el bruto con las devoluciones en una línea naranja `− $X devol. (n)`. Queda consistente con los KPIs "Ventas"/"Devoluciones" de arriba (que ya iban brutos por separado).

## 🗓️ Sesión 2026-08-26 — Nómina: Amonestaciones / llamados de atención (3 niveles por tipo de falta)

> ### ⏳ Pendiente de deploy — typecheck API + Web limpio, **verificado end-to-end en local (grande): 13/13 checks contra el API en vivo**. **CON migración** (aditiva/idempotente: `FaultType`, `DisciplinaryAction`, `DisciplinaryAttachment`; también en `deploy/fix-schema.sql`). Mergeado a `main` (HEAD `1d81c25`). Diseño+plan en `docs/superpowers/{specs,plans}/2026-08-26-amonestaciones-nomina*`.

Nuevo módulo `disciplinary` dentro de **Nómina** (permiso `payroll`) para llevar el control disciplinario del personal:
- **Escalado POR TIPO DE FALTA (no global):** cada tipo de falta es un hilo independiente por empleado. El nivel lo decide el conteo del hilo (empleado+falta): **1º = Llamado de atención, 2º = Notificación, 3º en adelante = Amonestación** (topa ahí, no reinicia). Un mismo empleado puede tener a la vez, p.ej., un Llamado en "Puntualidad" y una Amonestación en "Procedimiento".
- **Modelo:** `FaultType` (catálogo administrable por cualquiera con módulo Nómina, no requiere ADMIN) + `DisciplinaryAction` (correlativo `LA-0001`, `sequence`/`level` persistidos, `occurredAt`, `reason`) + `DisciplinaryAttachment` (fotos del acta firmada, reusa Spaces/`processProductImage` como `incidents`). Migración `20260826160000_disciplinary_module`.
- **Regla de borrado:** solo se puede eliminar el **último** de cada hilo (mayor `sequence`) → baja un escalón de forma coherente sin recálculos. Sin edición/anulación en medio, sin override manual de nivel (decisiones del brainstorming).
- **Acta PDF** imprimible (datos empresa/empleado/cargo/departamento, nivel, motivo, fecha, `LA-XXXX` + espacios de firma) vía `disciplinary-pdf.service` (patrón `payroll-pdf`).
- **Frontend (bajo `/payroll`):** lista con filtros (empleado/tipo/nivel/fecha) + modal de registro con **preview del nivel en vivo** ("este será el 2º → Notificación"); **vista por empleado tipo stepper** (`/payroll/disciplinary/employee/[id]`) con un semáforo de 3 pasos por tipo de falta y botón de eliminar solo en el último; catálogo `/payroll/fault-types`. 2 ítems nuevos en el sidebar de NOMINA.
- **No afecta el cálculo/pago de nómina** (es puramente registro disciplinario). Endpoints todos con `@RequireModule('payroll')`.
- **Verificación e2e (JWT real, `localhost:4000`):** escalado LA-0001→LA-0004 (Llamado/Notif/Amonest/Amonest), hilo independiente arranca en Llamado, `by-employee` con maxLevel/count correctos, acta PDF 200 `application/pdf`, borrar no-último → 400 y borrar último → 200. Datos de prueba limpiados.

**Op prod (total): corrección de cliente en factura `VF-26-00000111`** — la factura fiscal quedó sin cliente (`customerId` NULL, libro de ventas con "Cliente General"). Se enlazó al cliente **Harry Zapata** (`V-12251925`, guardado sin prefijo + `documentType='V'`) y se actualizó el `SalesBookEntry` (`customerName`/`customerRif='V-12251925'`, formato del libro) en una transacción. Backup previo en el server total (`/root/backup-VF111-fix-*.sql.gz`).

## 🗓️ Sesión 2026-08-25 (iii) — Deploy del día a las 6 empresas

> ### ✅ DESPLEGADO y verificado en las 6 empresas — HEAD `7603c26`.

- **Deploy 2026-08-25 a las 6 empresas** (`eltrebol/ferre`, `inversiones`, `total`, `totalturen`, `aceros`, `acerosmayor`) → todas responden `/health` **HTTP 200** con `status:ok` y `database:ok`, y los frontends web devuelven 307 (redirect a login) → API + BD + Web arriba en las 6 instancias. Uptime bajo tras el deploy confirma que reiniciaron con el código nuevo.
- **Cubre los commits** `5df2e60` (fix trigger redondeo `Stock.quantity`), `f9e1b5d` + `39bcd99` + `1cc6135` (menú Reportes NCV / saldo-vencido en buscador de recibos / fix fecha PDF de cobros) y `5d54726` (adjuntos PDF en facturas de compra, **con migración** aditiva `PurchaseAttachment.mimeType`). Migración idempotente aplicada y verificada por el `/health` `database:ok`.

## 🗓️ Sesión 2026-08-25 (ii) — Adjuntos PDF en facturas de compra + op prod: borrado retención 20260800000532 (chica)

> ### ⏳ Pendiente de deploy — typecheck API + Web limpio, **probado end-to-end en local (grande)**. **CON migración** (aditiva/idempotente: `PurchaseAttachment.mimeType`). Commit `5d54726` en `main` (HEAD `5d54726`).

- **feat(compras): el tab "Archivos" ahora acepta PDF además de imágenes** — para respaldar facturas que algunos proveedores mandan digitalizadas en PDF. Nueva columna `PurchaseAttachment.mimeType` (default `image/webp`; las filas viejas quedan como imagen). Migración `20260825140000_purchase_attachment_mimetype` (aditiva, `ADD COLUMN IF NOT EXISTS`). **Backend:** `parseDataUri()` genérico (cualquier mime) en `image-processing.ts`; `add()` bifurca por mime → si es `application/pdf` sube el archivo **tal cual** a Spaces (sin `sharp`) y guarda `mimeType`, si es imagen conserva el flujo actual (thumb+full WebP), rechaza otros tipos. **Frontend** (`purchases/[id]`): input `accept="image/*,application/pdf"`, el PDF se lee sin comprimir; en la galería un PDF se muestra como tarjeta con **ícono** que **abre en pestaña nueva**, las imágenes siguen con miniatura + lightbox. Límite PDF 10 MB (body del API = 15 MB), imagen 25 MB. Verificado e2e contra el API: POST PDF (201) / imagen (201) / txt (400), list, CDN sirve `Content-Type: application/pdf`, delete limpia Spaces.
- **Op prod (chica): borrado de la retención `20260800000532`** — comprobante (`RetentionVoucher`) que quedó tras que el usuario borró su recibo de pago (RPG-0067). Backup previo (`/opt/Trinity/backup-ret532-*.sql.gz`). En una transacción: borrado de la línea de retención del libro de compras (`PurchaseBookEntry`), del voucher (cascada su `RetentionVoucherLine`) y `CompanyConfig.retentionNextNumber = 532`. La línea normal de la factura 00025214 y la CxP (PENDING) quedan intactas. Resultado: el próximo comprobante emitido será `20260800000532` (helper auto-sanable: `max(532, 531+1)=532`).

## 🗓️ Sesión 2026-08-25 — Menú Reportes en Notas Cr/Db + saldo/vencido en buscador de recibos + fix fecha reporte cobros

> ### ⏳ Pendiente de deploy — typecheck API + Web limpio, **probado end-to-end en local (grande)**. **SIN migración** (solo código API + Web). Commits `f9e1b5d` + `39bcd99` + `1cc6135` en `main` (HEAD `1cc6135`).

- **feat(reportes): menú "Reportes" en `/credit-debit-notes?scope=sale` + nuevo PDF "Artículos devueltos"** — el botón único "PDF Devoluciones por vendedor" se volvió un menú desplegable (`DropdownMenu`) con dos opciones: la existente (por vendedor) y una nueva **"Artículos devueltos"**. Nuevo endpoint `GET credit-debit-notes/report/items/pdf` (fuerza `type=NCV`, respeta los filtros del listado: **motivo**/estado/fechas/búsqueda) → `reportItemsDetailed()` en el service + `generateItemsReport()` (PDFKit) con **consolidado por artículo** (código, nombre, cantidad, total $) + **detalle por nota**. Pensado para "artículos devueltos por motivo **Faltante en almacén**" (basta seleccionar ese motivo en el filtro), pero sirve para cualquier motivo. Verificado: 200 + PDF válido, conteos exactos vs BD.
- **feat(recibos): saldo + vencido del cliente/proveedor en el buscador al crear un recibo** — en `/receipts/new` (cobro y pago), el dropdown de resultados ahora muestra, además de nombre y RIF, el **Saldo** (ámbar) y, si aplica, **Vencido** (rojo) de esa entidad. Endpoints batch `GET receivables/balances?ids=` y `GET payables/balances?ids=` (2 `groupBy` eficientes; ids por coma). **Mismo criterio que CxC/CxP**: saldo = Σ(monto − pagado) de docs PENDING/PARTIAL/OVERDUE; vencido = igual con `dueDate < hoy` (Caracas, `caracasDateKey`). El frontend trae los balances de los resultados mostrados en una sola llamada tras la búsqueda. Verificado: 6/6 exactos vs cálculo directo.
- **fix(recibos): la fecha del reporte PDF de cobros no coincidía con la lista** — `receipts/report/pdf` (summary) mostraba `createdAt` formateado en la zona del servidor (**UTC en prod**), mientras que la lista `/receipts/collection` muestra `documentDate` (la fecha que eligió el usuario) en UTC. Recibos procesados de noche o con fecha elegida distinta al día de captura salían con fecha corrida. Ahora el PDF usa `documentDate ?? createdAt` formateado en UTC → misma fecha de negocio que la lista y el reporte detallado (que ya estaba bien). Bug de timezone Caracas (Sesión 65). Verificado: de 272 recibos, 25 fallaban y **25/25 ahora cuadran** con la pantalla.

## 🗓️ Sesión 2026-08-24 (i) — Deploy del día a las 6 empresas + borrado de DMG-0001 (grande)

> ### ✅ DESPLEGADO y verificado en las 6 empresas — HEAD `eb13521`.

- **Deploy 2026-08-24 a las 6 empresas** (`eltrebol/ferre`, `inversiones`, `total`, `totalturen`, `aceros`, `acerosmayor`) → todas en **HEAD `eb13521`**, PM2 `online`, `/health` 200 `database:ok`. **2 migraciones** aplicadas y verificadas en BD (una por cada tipo de script de deploy): `Supplier.paymentMethod`, y `TreasuryOriginBank` + `TreasuryBsLoad` + `TreasuryMovement.amountBs/originBankId` (divisas). Cubre todos los bloques (b)–(h) de hoy más el fix 403/ISLR/`almacen`.
- **Op prod (grande): borrado físico de `DMG-0001`** — reporte de daños en estado **PENDIENTE** (2 ítems, 0 fotos, **sin `StockMovement`** y **sin reemplazo** enlazado → sin efectos que revertir). Se respaldaron las filas antes de borrar (`/root/dmg0001-report-*.tsv` + `-items-*.tsv` en `inversiones`) y se borró en transacción (fotos/ítems en cascada + reporte). Verificado: `count(DMG-0001)=0`. **Ojo:** borrado físico (no "Anular"); el correlativo `DMG-0001` queda como hueco (el próximo no lo reutiliza).

## 🗓️ Sesión 2026-08-24 (h) — Divisas: Bs por empresa + banco de origen + Tránsito/Disponible + separador de miles + Confirmar/refresh

> ### ✅ DESPLEGADO 2026-08-24 en las 6 empresas (HEAD `eb13521`) — typecheck API + Web limpio, probado en local (grande). **CON migración** (aditiva/idempotente: `TreasuryOriginBank`, `TreasuryBsLoad`, `TreasuryMovement.amountBs/originBankId`; también en `deploy/fix-schema.sql`).

Correcciones al módulo de divisas (antes USD-nativo):
- **Bs por empresa (cargas que se acumulan):** nuevo modelo `TreasuryBsLoad`. En Empresas cada una muestra su saldo Bs y un ícono para **cargar Bs** (monto + nota). Saldo Bs = Σ cargas − Σ Bs gastados en movimientos.
- **"Pendiente" ya no suma:** `summary()` separa **Confirmado = Disponible** vs **Pendiente = Tránsito** (por empresa y por banco). El saldo corriente del detalle acumula solo confirmados.
- **Formulario de movimientos, 2 campos nuevos:** `Monto Bs` (descuenta del saldo Bs de la empresa) y `Banco de origen (Bs)` — nuevo maestro `TreasuryOriginBank` con su página `/divisas/bancos-origen` (en el menú).
- **Separador de miles en vivo:** `MoneyInput` ganó flag opcional `thousands` (es-VE "1.234,56"), apagado por defecto (POS/nómina/recibos sin cambio); prendido en los montos USD/Bs de divisas.
- **Botón Confirmar:** en Movimientos, acción "Confirmar" (✓) solo en pendientes → pasa a CONFIRMADO/Disponible.
- **Botón refresh** en `/divisas` (Resumen) y en Movimientos.
- Endpoints nuevos: `origin-banks` (CRUD) y `bs-loads` (crear/listar/borrar). `create-movement.dto` acepta `amountBs`/`originBankId`.

## 🗓️ Sesión 2026-08-24 (g) — Recibo de cobro: número de orden (Ref) en "Documentos a cancelar"

> ### ✅ DESPLEGADO 2026-08-24 en las 6 empresas (HEAD `eb13521`) — solo frontend, probado en local (grande). **SIN migración**.

- **feat(recibos): mostrar el número de orden (Ref) en "Documentos a cancelar"** — en `/receipts/new` (recibo de cobro plataforma financiera), la lista de documentos seleccionados ahora muestra `Ref: {reference}` bajo el documento, igual que ya se veía en "Documentos pendientes". El dato ya venía en `SelectedDoc` (extends `PendingDoc`, y `addDoc` hace `{...doc}`); solo faltaba renderizarlo.

## 🗓️ Sesión 2026-08-24 (f) — Notas Cr/Db: filtro por motivo + motivo en detalle + fix back con scope

> ### ✅ DESPLEGADO 2026-08-24 en las 6 empresas (HEAD `eb13521`) — typecheck API limpio, probado en local (grande). **SIN migración** (solo código API + Web).

- **feat(notas Cr/Db): filtro por "Motivo"** — en `/credit-debit-notes` nuevo select de motivo (Asesoría / Cliente / Faltante en almacén / Producto defectuoso), visible cuando el scope no es compra (el motivo solo aplica a devoluciones de venta NCV). DTO `query-notes.dto.ts` (+`motivo` validado contra `SalesReturnReason`) y `buildNotesWhere` (filtra `where.motivo`) → aplica igual a la tabla y al reporte PDF por vendedor. Deep-link por URL `?motivo=`.
- **feat(notas Cr/Db): motivo en el detalle** — se muestra el "Motivo" arriba, junto a "Serie", en la grilla de datos (solo aparece cuando la nota tiene motivo, o sea NCV). El detalle y el listado ya devolvían `motivo` (usan `include`).
- **fix(notas Cr/Db): la flecha de volver perdía el scope** — el back del detalle hacía `router.push('/credit-debit-notes')` sin scope, así que el botón "PDF Devoluciones por vendedor" (solo con `scope=sale`) desaparecía. Ahora vuelve con `?scope=sale` (NCV/NDV) o `?scope=purchase` (NCC/NDC) según el tipo.

## 🗓️ Sesión 2026-08-24 (e) — Columna Existencia al aprobar una solicitud de traslado entre socios

> ### ✅ DESPLEGADO 2026-08-24 en las 6 empresas (HEAD `eb13521`) — typecheck API limpio, probado en local (grande). **SIN migración** (solo código API + Web).

- **feat(traslados socios): columna "Existencia" al aprobar una solicitud recibida** — en el detalle del traslado (`/catalog/partner-transfers/[id]`), cuando llega una solicitud (`REQUEST`/`INCOMING`/`REQUESTED`) el que va a enviar ya no está a ciegas: nueva columna **Existencia** con lo que tiene en su inventario (suma de **todos los almacenes**), cargada de inmediato sin depender del almacén origen, y coloreada (rojo=0, ámbar=menos de lo pedido, verde=alcanza). Se mantiene el "disponible: X" del almacén origen elegido como tope al enviar. Backend: `availability(id, warehouseId?)` ahora acepta `warehouseId` opcional y devuelve `{ code, available, totalStock }` (`totalStock` = suma de todos los almacenes; `available` = null si no se eligió almacén).

## 🗓️ Sesión 2026-08-24 (d) — Método de pago del proveedor (texto libre) + en reporte CxP PDF

> ### ✅ DESPLEGADO 2026-08-24 en las 6 empresas (HEAD `eb13521`) — typecheck API limpio, probado en local (grande). **CON migración** (aditiva e idempotente: `Supplier.paymentMethod`; también en `deploy/fix-schema.sql`).

- **feat(proveedores): campo "Método de pago" (texto libre)** — nuevo `Supplier.paymentMethod String?` para anotar cómo se le paga a cada proveedor. Migración `20260824170000_supplier_payment_method` (`ADD COLUMN IF NOT EXISTS`) + red de seguridad en `fix-schema.sql`. `create-supplier.dto.ts` (+`paymentMethod`); el servicio ya guarda con `data: dto`. UI en `/catalog/suppliers/new` y `/catalog/suppliers/[id]` (input + nota de que sale en el reporte de CxP).
- **feat(CxP/reporte PDF): método de pago junto al proveedor** — en `payables/report/pdf`, el query incluye `supplier.paymentMethod` y la barra de encabezado de cada proveedor muestra una **2da línea pequeña** `Pago: …` bajo el nombre. Además se **ensanchó a 330px** la línea nombre+RIF (antes ~268) compactando el bloque Saldo/Vencido hacia la derecha, para que el RIF no se corte con nombres largos; y se corrigió el tamaño del Saldo/Vencido (8.5pt).

## 🗓️ Sesión 2026-08-24 (c) — Filtros en Ajustes de inventario (búsqueda + fechas + estatus)

> ### ✅ DESPLEGADO 2026-08-24 en las 6 empresas (HEAD `eb13521`) — typecheck API limpio, probado en local (grande). **SIN migración** (solo código API + Web).

- **feat(inventario/ajustes): filtros en `/inventory/adjustments`** — barra de filtros con: **búsqueda única** por correlativo o destinatario (`OR` con `contains` insensitive sobre `number`, `customer.name` y `supplier.name`), **rango de fechas Desde/Hasta** sobre `createdAt` (límites del día-calendario Caracas con `caracasDayStart`/`caracasDayEnd`), y los botones de **estatus** ya existentes reubicados en la barra. Botón "Limpiar filtros". `inventory-adjustments.controller.ts` + `.service.ts` (`findAll` acepta `search`, `from`, `to`); UI en `adjustments/page.tsx` con debounce de 350 ms en el texto. Todo server-side.

## 🗓️ Sesión 2026-08-24 (b) — Filtro por artículo en Análisis de compra + fecha de agotamiento en Alertas

> ### ✅ DESPLEGADO 2026-08-24 en las 6 empresas (HEAD `eb13521`) — typecheck API limpio, probado en local (grande). **SIN migración** (solo código API + Web).

- **feat(compras/análisis): filtro "Artículo" (código, nombre, ref. proveedor o cód. de barras)** — en `/purchases/purchase-analysis` se agregó un buscador de un solo campo que hace `OR` con `contains` insensitive sobre `code / name / supplierRef / barcode`. DTO `purchase-analysis.dto.ts` (+`search`), `products.service.ts` (arma el `where.OR`), UI en `page.tsx` (input con lupa, Enter para analizar) y el buscador se combina (AND) con categoría/marca/proveedor/período. Aplica también al export Excel (usa las filas ya filtradas) y al PDF (encabezado muestra `Búsqueda: "…"`).
- **feat(inventario/alertas): fecha de "Agotado desde" en Agotados y Negativos** — en `/inventory/alerts`, reportes Agotados/Negativos, nueva columna con la fecha en que el artículo quedó agotado + días transcurridos. Se calcula como la fecha del **último movimiento de stock** del producto (en un artículo con stock ≤ 0, ese movimiento es justo el que lo dejó agotado). `inventory-analysis.service.ts`: nuevo `groupBy` del último `StockMovement` por producto → campos `outOfStockDate` + `daysOutOfStock`. UI (`alerts/page.tsx`) + Excel + PDF (en Agotados/Negativos las columnas de fecha pasan a "Agotado / D. agot.", misma geometría).

## 🗓️ Sesión 2026-08-24 — Fix 403 en Reporte de daños (WAREHOUSE) + serie en Nº factura del ISLR + permiso `almacen` no persistía

> ### ✅ DESPLEGADO 2026-08-24 en las 6 empresas (HEAD `eb13521`) — typecheck API limpio, probado en local (grande). **SIN migración** (código API + Web). Commits `f3ad07d` (API) + `fea6ae1` (Web) en `main`. El deploy debe reconstruir **API + Web** (el fix del 403 es frontend).

- **fix(web/almacen): 403 al entrar a "Reporte de daños" con rol WAREHOUSE** *(el bloqueo real que reportó el usuario)* — el `middleware.ts` mapea rutas→permisos por prefijo y corta en la primera coincidencia; `/inventory/damage-reports` no tenía entrada propia, así que caía en la regla genérica `['/inventory', ['inventory']]` y exigía el permiso `inventory` (que WAREHOUSE no tiene, solo `inventory-consult` + `almacen`) → redirigía a `/403` **antes de llamar al API** (el API respondía 200; por eso confundía). Al crear el módulo se actualizaron `summary` y `alerts` en el middleware pero se olvidó `damage-reports`. Se agregó `['/inventory/damage-reports', ['inventory', 'almacen']]` antes de la regla genérica. Auditoría 5S (`/audit-5s`) no estaba afectada (fuera de `/inventory`). Verificado en local (login `almacen@gmail.com`).
- **fix(retención ISLR): concatenar la serie del proveedor al "Nº factura" del PDF** — el comprobante de retención de ISLR imprimía solo `supplierInvoiceNumber` en la columna "Nº factura", a diferencia del de IVA que ya anteponía la serie. Se replicó la misma lógica en `islr-retention-vouchers-pdf.service.ts`: el query incluye `payable.serieProveedor` y `purchaseOrder.supplierSerialNumber`, y la celda ahora imprime `` `${serieFactura}${supplierInvoiceNumber}` `` (misma prioridad payable→purchaseOrder que IVA).
- **fix(permisos): `almacen` no estaba en `VALID_MODULES`** — al guardar permisos de un rol desde la UI, `role-permissions.service.ts` filtraba `almacen` (no estaba en la lista blanca) y lo descartaba en silencio, por lo que no se podía (re)activar el módulo de Almacén a ningún rol. Se agregó `'almacen'` a `VALID_MODULES`.
- **BD prod (por SSH): reactivación del permiso `almacen` en WAREHOUSE de la grande** — el usuario lo había desactivado y no podía reactivarlo por la UI (por el bug de `VALID_MODULES` de arriba). Se agregó `almacen` a WAREHOUSE en `inversiones` + se invalidó el cache Redis del rol. **Auditoría de las 6 empresas:** WAREHOUSE y AUDITOR ya tienen `almacen` en grande, aceros, acerosmayor, ferre y total (turen sin usuarios WAREHOUSE). `useAlmacenOps`: **ON solo en la grande**; OFF en aceros/acerosmayor/ferre/total (el menú de Almacén no se muestra ahí hasta encender el flag en `/config`).

## 🗓️ Sesión 2026-08-23 — Valor del stock parado (Alertas) + campo "Oferta" en productos

> ### ✅ DESPLEGADO y verificado en las 6 empresas (2026-08-24) — HEAD `2cd8207`. **CON migración** (aditiva e idempotente: `Product.isOnSale`). Las 6 en `2cd8207`, PM2 `online`, `/health` 200 `database:ok`.

- **feat(inventario): valor del stock parado (costo + brecha) en `/inventory/alerts`** — en los reportes **Exceso** y **Sin rotación** se agregó el valor del inventario detenido usando el **costo real (costo + brecha)** con la fórmula centralizada (`resolveBregaPct` + `effectiveCost` + `buildCategoryBregaMap`). El API (`getInventoryAlerts`) devuelve `bregaPct`, `costoConBrechaUsd` e `inventoryValueBregaUsd` por ítem. En la pantalla: banner con el **total en $** del dinero parado + columnas **Costo+brecha** y **Valor stock**; la lista se **ordena por Valor stock desc** (dónde hay más dinero detenido). Excel y **PDF** incluyen columnas + total. Sin cambios en otros reportes.
- **feat(catalogo/pos): campo "Oferta" (`Product.isOnSale`)** — marcador visual (no afecta precio). (1) **Producto**: toggle "Oferta" en alta y edición. (2) **POS**: las ofertas salen **de primero** (solo el POS, vía parámetro `onSaleFirst=true` en `findAll`; el catálogo sigue alfabético) y se muestran **resaltadas** (borde/fondo ámbar + badge 🏷️ Oferta) en los dos renderizadores. (3) **Catálogo `/catalog/products`**: filtro **"Solo en oferta"** (`isOnSale` en el query DTO) + badge de oferta en la columna Estado.
- **Migración** `20260823120000_product_is_on_sale` (`ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "isOnSale" BOOLEAN NOT NULL DEFAULT false`). Replicada en `deploy/fix-schema.sql`. Aplicada en la BD local (`grande_db`). **CON migración.**

## 🗓️ Sesión 2026-08-22 — Módulo de Almacén: Auditoría 5S + Reporte de Daños de inventario (aislado, opt-in aceros/acerosmayor)

> ### ✅ DESPLEGADO en las 6 empresas (2026-08-24) — HEAD `2cd8207` (`a677753` módulo + `fffce07` resumen gerencial). **CON migración** (aditiva e idempotente). Solo se enciende en **aceros/acerosmayor** (flag `useAlmacenOps`).
> Spec `docs/superpowers/specs/2026-08-22-modulo-almacen-5s-danos-design.md` · Plan `docs/superpowers/plans/2026-08-22-modulo-almacen-5s-danos.md`. Origen: `Especificacion_App_Despacho_Almacen.pdf` (app de control operativo de almacén de acero). De las 3 funciones del PDF se implementaron **2**; la validación de despachos/OTIF se difirió (ya existe `dispatch` + `useScanDispatch`).

- **feat(almacen): Auditoría 5S de cierre de turno** — mini-módulo aislado (permiso propio `almacen`, `@RequireModule('almacen')`) para que el líder de zona haga un checklist rápido (<2 min) al cerrar turno: 3 puntajes de estrellas 1–5 (limpieza / orden / seguridad de apilamiento) + observación + zona (combobox con las zonas del PDF: Cantiléver-Perfiles, Tubos-PVC, Mantas, Cemento, Tanques, o texto libre). Calcula el **Índice 5S %** = (suma/15)×100 con semáforo (>90 verde · 75–89 amarillo · <75 rojo). Backend `modules/audit-5s` (service+controller+dtos, correlativo `AUD-XXXX` con SELECT FOR UPDATE, fecha date-only Caracas). Frontend `/audit-5s` (estrellas + historial con fecha, fila clicable, página de **detalle** `/audit-5s/[id]` con la observación; responsive: tabla en desktop / tarjetas en móvil). Solo informativo, **no toca inventario**.
- **feat(almacen): Reporte de Daños de inventario** — **separado del módulo de Seguridad/Incidencias a propósito** (seguridad es privado). Despacho registra, **tipo POS** (lista de varios artículos distintos), la mercancía dañada: producto + cantidad + **nota del porqué** + **foto(s) de evidencia por ítem** (opcionales; reutiliza la infra de Spaces de incidencias). Buscador de artículos legible en móvil (estilo POS: código·ref + nombre + badge de existencia). Estatus `PENDIENTE → PROCESADO` (o `ANULADO`). **El reporte NO mueve stock**; el auditor lo resuelve de dos formas que sí mueven el kardex: **(1) "Generar reemplazo"** → crea un `InventoryReplacement` DRAFT enlazado y pone el reporte **`EN_PROCESO`** (el auditor arma el swap en el editor existente); pasa a **PROCESADO/REEMPLAZO solo cuando el reemplazo se procesa de verdad** (enganche en `inventory-replacements.service`: process→PROCESADO, cancel/remove→vuelve a PENDIENTE); botón **"Deshacer reemplazo"** para volver a PENDIENTE. **(2) "Procesar como merma"** → `ADJUSTMENT_OUT` (baja pura, valida stock suficiente) y marca PROCESADO/MERMA. Estados `PENDIENTE→EN_PROCESO→PROCESADO`/`ANULADO`. Listas y detalle **responsive** (tabla en desktop con filas clicables, tarjetas en móvil). **Precarga del reemplazo:** al generar el reemplazo, el editor muestra los artículos del reporte como chips que llenan el lado "que sale" al tocarlos (el modelo de reemplazo exige el artículo que entra, que elige el auditor). **PDF del reporte** (`GET /damage-reports/:id/pdf`, PDFKit) con los artículos dañados + la **solución** (tabla salida→entrada del reemplazo, o "merma / ajuste de salida"). Backend `modules/damage-reports` (correlativo `DMG-XXXX`, warehouse = config.defaultWarehouseId con fallback a isDefault). Frontend `/inventory/damage-reports` (lista + `new` POS-like + detalle con lightbox y botones de resolución).
- **feat(inventario): página "Resumen gerencial" de inventario** (`/inventory/summary`, ítem en el menú **ALMACEN**) — panorama para gerentes en una sola llamada `GET /inventory-analysis/manager-summary?from&to` (selector Hoy/7 días/Este mes). 3 bloques elegidos por Diego: **(1) Salud operativa** — Índice 5S promedio + por zona (semáforo), reportes de daño (nº, unidades, **costo de merma $**, merma vs reemplazo); **(2) Alertas y rotación** — nº bajo mínimo/quiebre, nº stock muerto, top listas (reusa `getRotation`) — *el "valor de inventario" se quitó a pedido de Diego (el dato sigue en el API, no se muestra)*; **(3) Exactitud** — diferencias del último conteo físico aprobado (faltantes/sobrantes en unidades y $, neto). Endpoint agregador server-side (mezcla datos de módulos con permisos distintos), gateado como el resto de `inventory-analysis` (AuthGuard). Además el menú ALMACEN incluye **"Alertas de inventario"** y el **middleware** permite `inventory` **O** `almacen` en `/inventory/summary` y `/inventory/alerts` (para que el personal de almacén sin permiso `inventory` las vea). Verificado contra la grande local. **Sin migración.**
- **Aislamiento / opt-in:** flag `CompanyConfig.useAlmacenOps` (default false) con interruptor en `/config`; el grupo "ALMACEN" del sidebar aparece solo si el flag está encendido y el rol tiene `almacen`. Permiso `almacen` sembrado a `WAREHOUSE` (crea) y `AUDITOR` (procesa) en `role-permissions.ts` + `array_append` en la migración; listado en "Permisos por rol".
- **Migración** `20260822120000_almacen_module` (4 tablas: `Audit5S`, `DamageReport`, `DamageReportItem`, `DamageReportPhoto` + columna `useAlmacenOps`; `IF NOT EXISTS`, FKs con `DO $$ duplicate_object`). Replicado en `deploy/fix-schema.sql`. **e2e local verificado** (grande): 5S índice 87%, reporte con fotos, generar reemplazo (enlace REP + PROCESADO), merma (stock 5→4 con `ADJUSTMENT_OUT`), guard de reproceso, y stock restaurado tras la limpieza. **CON migración.**

## 🗓️ Sesión 2026-08-21 — Módulo aislado de Compra de Divisas (Tesorería) + fixes de ventas netas y fusión de fichas empleado/cliente

> ### ✅ DESPLEGADO en las 6 empresas (2026-08-24) — HEAD `2cd8207`. **CON migración** (aditiva y segura). Solo aplica a la empresa **grande**.
> Spec en `docs/superpowers/specs/2026-08-21-modulo-divisas-design.md`. La migración crea 3 tablas nuevas y habilita el permiso `divisas` a ADMIN (idempotente). Aislado como Incidencias: no toca ventas/inventario/fiscal.

- **feat(divisas): módulo aislado de Compra de Divisas / Tesorería** — mini-módulo para Finanzas (permiso propio `divisas`, gateado con `@RequireModule('divisas')` igual que Incidencias) que lleva un **ledger simple en USD** de entradas/salidas de dólares cruzado por **Empresa lógica** (etiquetas del módulo: Inversiones, Aceros Portuguesa, Ferreconstrucciones, Total…) y **Banco/Ubicación** (Banesco Panamá, Bank of America, efectivo…). Los **saldos por empresa y por banco** y el **saldo corriente** (según la vista: banco o empresa) se **calculan al vuelo**. **3 tablas nuevas** `TreasuryCompany` / `TreasuryBank` / `TreasuryMovement` (migración `20260821140000_divisas_module`, `IF NOT EXISTS`). Backend NestJS `modules/divisas` (service+controller+dtos, CRUD catálogos + movimientos + `summary`). Frontend `/divisas` (Resumen con saldos clicables), `/divisas/movimientos` (ledger con filtros + saldo corriente + modal alta/edición), `/divisas/empresas` y `/divisas/bancos` (catálogos, `CatalogManager` reutilizable). Ítem de sidebar "DIVISAS" + registrado en role-permissions. **Moneda:** solo USD (excepción consciente a la regla Bs, es USD-nativo). Probado e2e en local (grande): saldos y saldo corriente correctos en ambas vistas. **CON migración.**
- **fix(dashboards ventas): meta del vendedor y venta por vendedor se miden sobre ventas NETAS** — el % de avance de meta del vendedor y el ranking del dashboard gerencial + reporte "Ventas por Vendedor" contaban ventas **brutas** (incluían facturas devueltas por su total original) sin restar devoluciones (NCV parciales y completas), inflando los números (Emin veía 53% cuando el neto real era 49%). Ahora `getVendedor` (meta, timeline, vsLastPeriod) y `getSalesBySeller` + reporte restan las notas de crédito. El reporte muestra columna **Neto** (bruto − devoluciones). Commits `cd025cd`, `e99e1b0`. **Sin migración.**
- **fix(nómina): el alta de empleado reutiliza la ficha de cliente por cédula** — causa raíz de fichas duplicadas empleado/cliente: al crear empleado con "cliente nuevo" no se validaba la cédula (a diferencia del alta de cliente normal). Ahora busca y reutiliza la ficha existente por cédula (o rechaza si ya es empleado); `normalizeRif` reforzado en customers+payroll (ignora todo separador). Commit `2a9bc7f`. **Sin migración.** (En la grande de prod se fusionaron a mano las 6 cédulas duplicadas empleado/cliente, conservando crédito + CxC.)

## 🗓️ Sesión 2026-08-20 — Stock del POS suma todos los almacenes vendibles (flag `countsForSale`)

> ### ⏳ Desplegado y verificado SOLO en `total` (2026-08-20) — commit `f6a0b53` · **CON migración** (aditiva y segura)
> Falta desplegar en las otras 5 (grande, chica, totalturen, aceros, acerosmayor). **Deploy inofensivo en las 5**: ninguna tiene stock repartido en 2+ almacenes (todo vive en "Almacén Principal"), así que ningún número del POS cambia y **no hay que desmarcar nada**. Solo `total` tenía un almacén no vendible con stock ("Artículos dañados": 20 prod / 21 u) y **ya quedó desmarcado**. En cada empresa la casilla arranca **tildada** (`countsForSale=true` por defecto) → sin cambio de comportamiento salvo el arreglo del bug `stock[0]`.

- **`f6a0b53` feat(pos): el stock del POS suma TODOS los almacenes vendibles y excluye los no vendibles** — el POS leía `product.stock[0].quantity`, es decir **solo el primer registro del array de almacenes** (orden por `id`), así que un producto con stock repartido en varios almacenes mostraba el almacén equivocado. **Caso reportado:** `UTT5006` en `total` decía **1** (el de "Artículos dañados", cuyo id UUID ordena antes que el cuid del Principal) en vez de **8** del "Almacén Principal". **Fix:** nuevo flag por almacén **`Warehouse.countsForSale`** (`Boolean @default(true)`) + helper **`sellableStock(product)`** en `sales/pos/page.tsx` que **suma todos los almacenes con `countsForSale != false`**, reemplazando los **5** puntos que leían `stock[0]` (doAddToCart, addToCart, pickProduct, grid móvil, lista desktop). Los almacenes no vendibles (dañados, merma) **quedan fuera de la existencia del POS pero siguen contando** en inventario físico / kardex / reportes. UI de **Almacenes** (`inventory/warehouses/page.tsx`): checkbox *"Cuenta como disponible para la venta"* (tildado por defecto) + badge **"No vendible"** en la tabla. API: `products.service.ts` (findAll incluye `countsForSale` en el `select` del almacén), `warehouses.service.ts` + `create-warehouse.dto.ts` (persisten el flag; el `update` ya pasaba `dto` directo). **CON migración** `20260820120000_add_warehouse_counts_for_sale` (`ADD COLUMN IF NOT EXISTS`, aditiva) + misma columna en `deploy/fix-schema.sql`. Verificado en `total` post-deploy: la migración se aplicó sola, columna creada (default `true`), "Artículos dañados" marcado no vendible, y el cálculo del POS para `UTT5006` = **8** vendible / **9** físico. Typecheck API+Web limpio.

## 🗓️ Sesión 2026-08-19 — Visor con zoom para la foto de la factura de compra

> ### ⏳ Pendiente de deploy — typecheck Web limpio
> Solo frontend (+ una constante de imagen en el API), **sin migración**. Commits `d379faa` · `24705bc` · `e15334b`.

- **fix/feat(compras): la foto de la factura física se ve a pantalla completa CON ZOOM** — en `/purchases/[id]` (pestaña **Archivos**) el clic en la foto abría un lightbox que se veía pequeño por dos motivos que se corrigieron: **(1)** el `position:fixed` quedaba **atrapado** dentro del rectángulo de la galería porque un padre tiene `transform`/`backdrop-blur` (containing block) → ahora el modal se renderiza con **`createPortal` a `document.body`** y ocupa la pantalla completa de verdad; **(2)** solo tenía un tope de tamaño y no crecía → nuevo **componente reutilizable `components/image-zoom-lightbox.tsx`** (`ImageZoomLightbox`) con **zoom real**: rueda del mouse (hacia el cursor), botones **+/−** con **%** y restablecer, **arrastrar** para moverse, **doble clic** y **pellizco (pinch)** en táctil, cierre con ESC/fondo. Además la versión "grande" del documento subió de **1600→2000px** en `image-processing.ts` (`processDocumentImage`, que solo usa la factura de compra) para que se lea nítida al máximo zoom (solo subidas nuevas). **Sin migración.**

## 🗓️ Sesión 2026-08-19 — Facturar pedido de tienda online + banner al cajero

> ### ⏳ Pendiente de deploy — typecheck API+Web limpio + probado e2e en local (revertido)
> Feature nueva (backend + frontend), **sin migración** (reusa `OnlineOrder.invoiceId`). Falta deploy a las 6 empresas.

- **feat(tienda): facturar un pedido online + aviso al cajero en el POS** — en el detalle del pedido (`/store/orders/[id]`) un botón **"Facturar pedido"** (solo cuando el pedido está **CONFIRMADO**) crea una **factura de venta PENDIENTE** con los artículos del pedido al **precio que pagó el cliente**, **creando el cliente si no existe** (dedup por cédula/RIF normalizado; la cédula de la tienda llega como `V-12345678` y se separa tipo+número) o reusando el existente. Enlaza `OnlineOrder.invoiceId` y marca el pedido **FACTURADO**; los artículos inexistentes/inactivos/bloqueados se **omiten y se reportan**. Cuando el cajero **retoma** esa factura en el POS aparece un **banner cian** en el modal de cobro: *"Esta factura viene de la tienda online (WEB-XXXX)"* con la **Ref. Pago Móvil** y la **foto del comprobante** (clic = lightbox), al estilo del banner de Cashea/Crediagro (`intendedPaymentMethod`). El cajón de "facturas en espera" muestra un **badge "Tienda online · WEB-XXXX"**. Archivos: `invoices.service.ts` (`createFromOnlineOrder` + `resolveOnlineOrderCustomer`; `retake` y `findPending` enriquecidos con el pedido online), `invoices.controller.ts` (`POST /invoices/from-online-order/:orderId`), `store/orders/[id]/page.tsx` (botón + resultado), `sales/pos/page.tsx` (banner + lightbox + badge + reset del estado en cada venta/cobro). Probado e2e local con WEB-0003 (factura PENDING $46.96 = total del pedido, dedup de cliente por cédula, `pending`/`retake` alimentan el banner) y **revertido**. **Sin migración.**

## 🗓️ Sesión 2026-08-19 — Reporte PDF de artículos sin foto (sesión de fotos)

> ### ⏳ Pendiente de deploy — typecheck API+Web limpio en local
> Feature nueva (backend PDFKit + frontend), **sin migración**. Falta commit/push + deploy a las 6 empresas.

- **feat(sesión-fotos): botón "Imprimir reporte" de artículos sin foto** — en `/catalog/photo-session` un botón **"Imprimir reporte"** en el encabezado abre un **modal** que pregunta la **marca** (dropdown cargado de `GET /brands`, opción **"Todas las marcas"** por defecto). Al imprimir abre un **PDF carta vertical** en pestaña nueva. El reporte lista los artículos **sin foto** (sin ninguna fila en `ProductImage` — fuente de verdad, no el cache `primaryImageThumbUrl`), **solo activos**, **agrupado por marca** (barra de encabezado por marca con su conteo, se repite al saltar de página) y **ordenado por existencia de mayor a menor** dentro de cada marca (a un artículo sin stock no se le pueden tomar fotos). Columnas: **Código, Ref. Proveedor, Nombre, Existencias**. Filtro opcional por marca. Archivos: `products-no-photo-report-pdf.service.ts` (nuevo, mimetiza `products-report-pdf.service.ts`), `products.service.ts` (+`noPhotoReportList`), `products.controller.ts` (+`GET /products/report/no-photo/pdf?brandId=`), `products.module.ts` (+provider), `photo-session/page.tsx` (botón + modal + fetch de marcas). **Sin migración.**

## 🗓️ Sesión 2026-08-18 — Reporte PDF de traslado socio + bloqueo de productos desactivados en traslados

> ### ✅ DESPLEGADO y verificado en las 6 empresas (2026-08-18) — HEAD `daff7b4` (sobre `ff0301a`)
> Todo el lote `ff0301a..daff7b4` (2 features backend + 3 ajustes frontend/service, **sin migración**). Verificado tras el deploy en las 6 instancias (eltrebol, inversiones, total, totalturen, aceros, acerosmayor): `git HEAD` = **`daff7b4`**, git limpio, PM2 `online`, API `/health` **200 `database:ok`** y web **307** en todas. (En el mismo lote entró también `62cfdea` fix de barcode nullable de una sesión previa.)

- **`daff7b4` fix(productos): normalizar barcode vacío a null en service + formularios** — completa el fix `62cfdea` (que solo relajó el DTO). El `update()` de `products.service.ts` ahora convierte `barcode` `""`/espacios a **`null`**; la ficha de producto (`catalog/products/[code]/page.tsx`) y el modal de crear/editar (`product-form-modal.tsx`) mandan **`null` explícito** en vez de `undefined` al guardar. Sin esto, un producto sin código guardaba `""` y chocaba contra el índice **`@unique`** del barcode. **Sin migración.**

- **`a7a3cfb` fix(buscador): subir límite de resultados de `ProductSearch` de 15 → 100** — el buscador de artículos reutilizable (`components/product-search.tsx`) topaba la lista en **15** resultados ordenados por nombre (A→Z), ocultando coincidencias que quedaban más adelante en el abecedario. El caso reportado: en **`/catalog/partner-transfers/new`** no aparecían algunos artículos. Se sube el **default del componente** a **100**, así se corrige en todas las pantallas que lo usan sin `limit` explícito: **traslados socio, traslados internos, reemplazos y ajustes de inventario** (el POS usa su propio buscador, no cambia). El backend ya devolvía todos los ids que hacen match y recorta con `take: limit`, así que solo faltaba subir el tope del front. Un solo archivo. **Sin migración.** (Análogo al `ffe20d6` que ya subió el buscador **de compras** a 100.)

- **Operación puntual en producción (empresa `inversiones`/grande, no es código):** se corrigió por BD el **descuento del producto `PIN01627` en la factura de compra `FC-00241`** (estaba 14%, debía ser 30%). La factura está `PROCESSED` (la app no deja editarla), así que se recalculó el renglón + encabezado + CxP en **1 transacción** replicando las fórmulas de `purchase-orders.service.ts`: descuento unit. $3.636752 → **$7.79304**, costo neto $22.340048 → **$18.18376**, total factura y CxP $670.20 → **$545.51** (Bs 501.836,65 → 408.470,47 a tasa 748.7864). Factura **no fiscal** (todo a exento, IVA 0), CxP `PENDING` sin pagos (update guardado con `paidAmountUsd=0 AND status='PENDING'`). **No** se tocó `Product.costUsd`/`Stock`/kardex (alcance mínimo, igual que FC-00223). Backup previo en `/root/backup-FC00241-20260818-142333.json`.

- **Operación puntual en producción (empresa `total`, no es código):** se asignó el **vendedor** de la factura de venta **`NE-26-00001307`** a **"Jonathan Stiguar Segovia Paredes"** (`Seller` `cms254nnu0005rif18xuljsgw`) por BD — la factura estaba sin vendedor. `Invoice.sellerId` referencia la tabla `Seller` (no `User`) y no hay tabla de comisiones que congele el vendedor por factura → cambio directo y seguro (mismo precedente que `NE-26-00001136`).

- **Operación puntual en producción (empresa `eltrebol`/chica, no es código):** se corrigió el **método de pago** de la factura **`NE-26-00001714`** de **Efectivo USD → Efectivo Bs** por BD (la app no lo permite porque exige mismo `isDivisa`). Se movió `Payment.methodId` **y** `CashLedgerEntry.methodId` (`pm_cash_usd`→`pm_cash_bs`) en 1 transacción para no desincronizar el reporte por método (bug Ses.70). El total **no cambió** ($2.02 / Bs 1562.09): serie no fiscal → IGTF ya era 0. Chequeo de descuadres ledger-vs-pago = **0**. Backup en `/root/backup-NE00001714-20260818-222952.json`.

- **`bcc9219` feat(traslados): reporte PDF de traslado entre empresas** — en el detalle de `/catalog/partner-transfers/[id]` un botón **"Imprimir reporte"** abre un PDF con lo que se trasladó. Endpoint `GET /integration/transfers/:key/pdf` (JWT; acepta **id o número**) genera con **PDFKit** (mismo estilo que los reportes de CxC): encabezado con nombre de la empresa + Nº del traslado, ficha (**tipo**, **estado**, **empresa socia**, **almacén origen/destino**, **fecha**, **notas** y **nota del envío**), tabla de ítems (**código, artículo, solicitado, enviado, costo unit. $, subtotal $**) y fila de **TOTALES** (cantidades solicitada/enviada + total USD **a costo** = misma base que la CxC/CxP que genera el traslado). Archivos nuevos/tocados: `partner-transfer-pdf.service.ts` (nuevo), `integration.controller.ts` (+ruta), `integration.module.ts` (+provider), `partner-transfers/[id]/page.tsx` (botón). Verificado local end-to-end (token forjado): **HTTP 200**, `application/pdf`, 1 página. **Sin migración.**

- **`d08b9f6` fix(traslados): bloquear traslado de productos desactivados** — `resolveItems` (punto común de **enviar** / **aprobar solicitud** / **solicitar**) ahora rechaza con **400** los productos con `isActive=false`, con mensaje *"El producto … está desactivado y no se puede trasladar"* (mismo patrón que la facturación). Cierra la brecha por la que un producto desactivado podía moverse a la empresa socia y quedar como stock invendible del otro lado. **No** se tocó `receive()` a propósito: si el socio ya envió la mercancía (su stock ya descontado + CxC creada), debe poder recibirse aunque el producto esté inactivo localmente. Verificado local: envío de producto desactivado → **400**; reactivado tras la prueba. **Sin migración.**

## 🗓️ Sesión 2026-08-17 — Gráficas dashboard (categoría + fiscal) + análisis de plataformas + filtro vendedor SELLER + pendiente Bs POS + filtro retenciones + cotización Bs + traslado→factura

> ### ✅ DESPLEGADO y verificado en las 6 empresas (2026-08-17) — HEAD `ff0301a` (sobre `6783a7d`)
> Todo el lote `b238743..ff0301a` (features frontend + backend, **sin migración**). Probado en local (typecheck API+Web limpio, páginas/endpoints 200, validado contra `grande_db`) y verificado tras el deploy en las 6 instancias (eltrebol, inversiones, total, totalturen, aceros, acerosmayor): `git HEAD` = `ff0301a`, PM2 `online`, `/health` **200** y el endpoint `/dashboard/gerencial` devuelve los campos nuevos (`salesByCategory` + `salesByFiscalType`) con datos reales en las 6.

- **`ff0301a` feat(dashboard): gráficas de ventas por categoría y fiscal vs no fiscal** — dos gráficas nuevas en el **dashboard gerencial** (`/dashboard`, rol ADMIN/SUPERVISOR). **(1) Ventas por Categoría:** barras horizontales con el **top 8** de categorías por USD; todo lo que queda fuera del top 8 se agrupa en un renglón **"Otras"** que es **clickeable** → abre un **modal** con el desglose completo (cada categoría con su USD y % del total, barras escaladas al mayor). **(2) Ventas Fiscales vs No Fiscales:** gráfica de **dona** (clasifica por `Invoice.serie.isFiscal`; sin serie = no fiscal) + tarjetas con monto **USD y Bs**, nº de facturas y **%** de cada grupo. Los **tooltips** de ambas usan texto **blanco** (legibilidad sobre fondo oscuro). Backend: 2 métodos nuevos en `dashboard.service.ts` — `getSalesByCategory` (agrupa `InvoiceItem.totalUsd` por categoría del producto, adjunta `breakdown` en "Otras") y `getSalesByFiscalType` (USD/Bs/conteo/% por fiscalidad) — cableados a `getGerencial` (mismo rango Caracas y filtro `PAID`/`PARTIAL_RETURN`). Frontend: `gerencial-client.tsx` (interface + 2 gráficas recharts + modal). Verificado end-to-end (token forjado) contra las 6 BD: montos fiscal+no-fiscal = KPI de ventas; categorías suman 100%. **Sin migración.**

- **`b238743` feat(traslados): convertir un traslado socio en factura de venta pendiente** — en el detalle de `/catalog/partner-transfers` un botón **"Convertir a factura pendiente"** crea una factura de venta **PENDING** con los artículos y cantidades del traslado, a **precio de venta de la empresa** (`priceDetal`), para retomarla en el POS y asignarle vendedor/caja. Cliente por defecto, **sin vendedor** preseleccionado (`sellerId` null). Reusa `invoices.create()` (sin `unitPrice` → precio vigente). Endpoint `POST /invoices/from-partner-transfer/:transferId` (método `createFromPartnerTransfer` en invoices.service): matchea items del JSON del traslado por `code`, omite y reporta los que no existan/estén inactivos/bloqueados/sin precio; error si ninguno matchea. Verificado local con traslado sintético: PENDING sin número, precios=priceDetal, cantidades correctas, skip de códigos inexistentes. **Sin migración.**

- **`e6290ed` feat(retenciones): filtro de búsqueda en `/purchases/retentions`** — buscador libre que filtra por **Nº de retención**, **nombre del proveedor** o **Nº de factura del proveedor** (N° de la orden de compra, N° factura/control del proveedor, o `documentNumber` de la CxP). Backend: `OR` sobre `RetentionVoucher.number` + `supplier.name` + `lines.some` (supplierInvoiceNumber/controlNumber, purchaseOrder.number/supplierInvoiceNumber, payable.documentNumber). Verificado local: las 3 vías filtran. **Sin migración.**
- **`5049892` feat(cotizaciones): reporte PDF en USD o Bs** — el modal de impresión de `/quotations` ahora pregunta la **moneda** (Dólares/Bolívares, **USD por defecto** como antes) además de con/sin IVA. En **Bs** el PDF convierte a la **tasa del día** (`ExchangeRate` por `caracasDateKey`, fallback a la tasa de la cotización), cambia encabezados/totales a Bs y la nota del pie pasa a "precios referenciados en divisas… pueden variar sin previo aviso según la tasa vigente al facturar". Verificado local: PDF USD/Bs (con y sin IVA) → 200. **Sin migración.**

- **`3eeaadc`+`18439ff` feat(receivables): análisis de plataformas de financiamiento (Cashea/Crediagro)** — nueva vista **"Análisis"** en `/receivables/platforms` con un switch **Análisis / Listado** (el listado existente queda intacto). Endpoint de **solo lectura** `GET /receivables/platforms/analytics?from=&to=` que deriva TODO de las CxC `type=FINANCING_PLATFORM` y su factura de origen — **sin datos nuevos ni migración**. Por plataforma, filtrable por período (rango Caracas sobre `createdAt`): **ventas** (nº, USD, Bs), **cobrado/pendiente + ratio de cobranza**, **% financiado promedio y ponderado + % cuota inicial** (financiado = monto de la CxC; cuota inicial = resto de la factura), **días promedio al 1er abono y a saldar**, **aging por antigüedad** (0-30/31-60/61-90/+90 — estas CxC no tienen `dueDate`, se mide desde `createdAt`; snapshot actual) y **tendencia mensual** (gráfico de barras recharts). **Peso en las ventas de la empresa** (`18439ff`): share de cada plataforma vs el total de ventas de la empresa, **por cantidad de facturas** y **por monto $** (universo = ventas reales PAID/PARTIAL_RETURN/RETURNED por `invoice.createdAt`). Verificado en local contra `grande_db`: Cashea **55.8% financiado** (2320 ventas); peso **24.8% por cantidad / 41.8% por monto** (tickets más grandes); empresa 9358 facturas / $607.483. Archivos: `receivables.service.ts` (+método `platformAnalytics`, 7 `$queryRaw`), `receivables.controller.ts` (+ruta antes de `@Get(':id')`), `receivables/platforms/page.tsx` (vista Análisis + switch). **Sin migración.**

- **`9607134` feat(sales-invoices): ocultar el filtro de vendedor al rol SELLER** — en `/sales/invoices` el selector "Todos los vendedores" permitía a un vendedor filtrar y ver cuánto vendieron sus compañeros. Ahora ese `<select>` **se le oculta al rol SELLER** (los demás roles lo siguen viendo). El SELLER **sigue viendo todas las facturas**, solo pierde la herramienta de filtrar por vendedor. **Blindado también contra `?sellerId=` forzado por URL** (`fetchInvoices` ignora el `sellerId` si el rol es SELLER; `userRole` agregado a las deps). El botón "Reporte por vendedor" ya estaba oculto para SELLER desde antes. Un solo archivo (`sales/invoices/page.tsx`). **Sin migración.**
- **`de2f475` feat(pos): pendiente por cobrar en Bs además de USD** — en el modal de **Cobrar** del POS la línea "Pendiente por cobrar" mostraba solo dólares; ahora muestra **las dos monedas** (USD grande arriba, **Bs debajo**) para que el cajero sepa cuánto falta en ambas tasas. El Bs usa `remainingBs` (`totalBs − pagadoBs`), que es el pendiente **exacto** en bolívares con pagos mixtos, no `pendiente × tasa`. Color según estado (ámbar si falta, verde si completo). Un solo archivo (`sales/pos/page.tsx`). **Sin migración.**
- **Operación puntual en producción (empresa `total`, no es código):** se cambió el **vendedor de la factura `NE-26-00001136`** de "Jonathan Stiguar Segovia Paredes" a **"Eylin Hernandez"** por BD (el `sellerId` referencia la tabla `Seller`, no `User`; no hay tabla de comisiones que guarde el vendedor por factura → cambio directo y seguro).

## 🗓️ Sesión 2026-08-14 — Serie del proveedor en el N° Factura del comprobante de retención de IVA

> ### ✅ DESPLEGADO y verificado en las 6 empresas (2026-08-14) — HEAD `6783a7d` (sobre `2c4d2cc`)
> Las 6 instancias (eltrebol, inversiones, total, totalturen, aceros, acerosmayor) en `6783a7d`, `/health` **200**. **Sin migración** (deploy code-only, 1 archivo). Verificado: `git rev-parse HEAD` = `6783a7d` en los 4 servidores.

- **`6783a7d` feat(retenciones-iva): serie del proveedor en la columna "Nº Factura"** del PDF del comprobante de retención de IVA de compras. La columna ahora **antepone la serie** de la factura del proveedor al número: `serieProveedor` de la **CxP** (`payable.serieProveedor`) o, si no hay, `supplierSerialNumber` de la **orden de compra**. Ej: serie `A` + `020643` → `A020643`. Si no hay serie, se muestra solo el número (comportamiento previo). Un solo archivo (`retention-vouchers-pdf.service.ts`): se agregan `supplierSerialNumber` y `payable.serieProveedor` al `select` y se concatena `${serieFactura}${supplierInvoiceNumber}`. **Sin migración.**

## 🗓️ Sesión 2026-08-13 — Stock paginado, columna Caja, XML ISLR, anti-doble referencia, franja cliente POS, buscador compras, reporte gastos, recibos (anticipo por sobrepago + anti-duplicados + N° real de CxC)

> ### ✅ DESPLEGADO y verificado en las 6 empresas (2026-08-13) — HEAD `2c4d2cc` (código hasta `44fe4e6`, sobre `166fff2`)
> Las 6 APIs (eltrebol, inversiones, total, totalturen, aceros, acerosmayor) responden `/health` **200 `database:ok`**, reiniciadas por el deploy; **migración `checkDuplicateRef` aplicada en las 6**. Verificado en local antes (typecheck API+Web limpio + varios e2e con JWT/clave dinámica forjados).
>
> **Detalle del backfill de etiquetas de recibo (`CxC-`/`CxP-` → número real):** corrió en total/totalturen/aceros/acerosmayor (0 pendientes); en **eltrebol (1) e inversiones (4) NO corrió** → quedan esas pocas etiquetas viejas `CxC-xxx` (cosmético, sin impacto financiero; se dejó así por decisión del usuario). **Causa/lección:** `deploy.sh` (eltrebol/inversiones) ejecuta `fix-schema.sql` **solo si `check-schema.sql` detecta "MISSING"** (drift); como la migración aplicó la columna limpiamente, no hubo drift → se saltó el `fix-schema.sql` y con él el backfill. Los co-locados (`deploy-trinity.sh`) lo corren **siempre**. Para backfills de DATOS en eltrebol/inversiones: correrlos a mano por SSH (no basta meterlos en `fix-schema.sql`). Recordatorio: la **alerta de referencia duplicada** es opt-in por empresa (marcar métodos en Ajustes de cada una).

- **`919ad76` perf(inventario): stock paginado server-side + búsqueda** — `/inventory/stock` traía las ~9.4k filas con el producto completo y las pintaba de golpe → la pestaña se **congelaba** (alerta del navegador). Ahora `/stock/global` y `/stock/by-warehouse` **paginan (50/pág)** con búsqueda por código/nombre y filtro de brecha (agregado por `SUM` en SQL); `/stock/valuation-summary` calcula los KPIs (productos, unidades, valor USD/Bs) de **todo** el inventario con `SUM` sin traer filas; `/stock/low-count` reemplaza el barrido completo de `/stock/low` por un `COUNT`. Front: buscador con debounce + controles de paginación + KPIs desde el resumen. **Sin migración.**
- **`b7ac3f2` feat(pagos): columna "Caja"** en los pagos de **factura de venta**, **recibo de cobro** y **recibo de pago** — para saber a qué caja quedó asociado cada pago (o "—" si no afectó ninguna). Facturas: el `Payment` no guarda `cashSessionId`, se resuelve por el **libro mayor de caja** (`CashLedgerEntry` `SALE_PAYMENT`, mapeando por `methodId`); recibos: por `Receipt.cashSessionId` (fetch aparte, **sin migración**). Verificado: 11.590 filas `SALE_PAYMENT` y 315/432 recibos con caja en local.
- **`d02d9b1` fix(islr): XML SENIAT** (`/purchases/islr-retentions`) — `<FechaOperacion>` ahora con **ceros delante** en día y mes (`4/8/2026` → `04/08/2026`) y `<MontoOperacion>` con **exactamente 2 decimales** (`toFixed(2)` en vez del recorte variable de `trimNum`). Así lo valida la plataforma del SENIAT. **Sin migración.**
- **`24c12bf` feat(pagos): alerta de referencia duplicada al cobrar** (anti cobro doble de Pago Móvil/transferencia) — nuevo campo **opt-in** `PaymentMethod.checkDuplicateRef` (default `false`, **CON migración**). Al cobrar con un método marcado, si la referencia ya se registró en un pago **reciente (últimos 3 días-calendario Caracas)** se **alerta** al cajero con los pagos previos (documento, monto, hora). Endpoint `GET /payment-methods/check-reference` busca en **`Payment`, `ReceiptPayment` y `ReceivablePayment`** por método + referencia normalizada (sin espacios, mayúsculas). **No bloquea**, el cajero decide. Chequeo en vivo (onBlur) en **POS** y en el **cobro de recibos** (`receipts/new` y `receipts/[id]`); reconsulta en cada blur (no cachea vacío) para detectar duplicados entre documentos consecutivos. Toggle por método en Settings → Métodos de Pago (padres e hijos) + badge "Anti-doble ref". **El flag es por-empresa: hay que marcar los métodos en cada BD tras el deploy.**
- **`3a141de` feat(pos): franja con RIF + nombre del cliente** en el modal de **Cobrar** del POS (ej. `V-27860712 - Diego Hernandez`). El RIF va fijo (lo que importa) y el nombre se **trunca** para no ocupar 2 líneas. **Sin migración.**
- **`ffe20d6` feat(compras): buscador de artículos de 20 → 100 resultados** — el endpoint `/products/search` (usado **solo en compras**: crear/editar factura + "Cargar con IA") estaba topado a `LIMIT 20`; al buscar un término amplio no se veían los demás. Subido a 100. **Sin migración.**
- **`8ccef66` feat(gastos): reporte PDF `/expenses/report-pdf` detallado agrupado por categoría** — por cada categoría una banda con **nombre + total** (USD/Bs) y debajo **todos sus gastos** (fecha, descripción, ref, USD, Bs); categorías de mayor a menor gasto + total general. Respeta `from/to/categoryId`. De paso: filtro de fecha corregido al **helper de Caracas** (antes `setUTCHours`, que cruzaba los gastos de la noche al día siguiente) y, si no hay gastos, genera un PDF con aviso en vez de un 400. Verificado con JWT local: PDF de 11 págs (311 gastos jul–ago). **Sin migración.**
- **`b9abda8` feat(recibos): 3 mejoras** (cobro y pago). **Sin migración.**
  - **Anticipo por sobrepago:** si los pagos exceden el saldo (ej. debe $484.69, paga $500), el excedente se registra como **anticipo** (`CustomerAdvance` en cobro / `SupplierAdvance` en pago), `AVAILABLE` para aplicar después. Se agrega una línea `*_ADVANCE` al recibo (queda cuadrado y **documentado**) y **NO** se escribe ledger extra (el efectivo ya entró por el pago → sin doble conteo; de hecho corrige el descuadre latente del sobrepago). Requiere **checkbox** explícito del cajero; el método del anticipo es la línea de pago que **cruza** el saldo. DTO `registerExcessAsAdvance`. Verificado e2e.
  - **Anti recibos duplicados:** **candado de fila** (`SELECT … FOR UPDATE`) + re-chequeo de estado dentro de la tx de `post()` → imposible procesar el mismo recibo 2 veces (verificado: 2 posteos concurrentes → 1 OK, 1 rechazado, 1 solo pago). Front: guard síncrono (`useRef`) contra doble-clic en guardar/cobrar/procesar + **reutilización del borrador** al reabrir el modal (se invalida solo si cambia la selección) para no dejar borradores huérfanos.
  - **N° real de CxC/CxP en la etiqueta "Documento":** `create()` y `getPendingDocuments` (CxC y CxP) omitían el correlativo propio (`receivable.number`/`payable.number`), así que una CxC manual sin N° de documento salía como `CxC-xxxxxx`. Ahora la cadena lo incluye (`factura → documento → correlativo → id`). **Backfill idempotente** en `deploy/fix-schema.sql` reescribe las descripciones ya guardadas (`CxC-%`/`CxP-%`) al número real → los recibos viejos se corrigen solos en el deploy.
- **`44fe4e6` fix(recibos): borrar el anticipo al eliminar el recibo que lo generó** — el anticipo por sobrepago quedaba huérfano al eliminar su recibo. Ahora `remove()`: si el recibo **generó** el anticipo (item sign +1) y sigue intacto → se **borra** con el recibo (revierte CxC/CxP + caja); si ya se **aplicó** a otro doc → **bloquea** la eliminación (mensaje claro); si solo lo **consumió** (sign −1) → devuelve el crédito (lógica previa intacta). Verificado e2e con clave dinámica real (ambos caminos). **Sin migración.**

> ### ✅ DESPLEGADO en las 6 empresas (2026-08-12) — HEAD `166fff2`
> Desplegado y verificado en las 6 instancias (total, totalturen, aceros, acerosmayor, grande, eltrebol): PM2 online, API `/health` OK, ambas migraciones aplicadas. **Precios intactos**: comparé precio guardado vs fórmula nueva en las 6 → **0 diferencias** (>20.900 productos). Backup certificado antes del primer deploy (acerosmayor).
> - **Brecha por categoría (raíz)** + refactor central de pricing (~14 call-sites) — CON migración `category_brega` (aditiva). Inofensivo (todas las categorías en 0).
> - **Incidencias: foto opcional** (miniatura + lightbox) — CON migración `incident_photo` (aditiva).
> - **POS: fix del aviso de stock en móvil** (el modal no salía) — `2018229`.
> - **Recibos: cobros a plataformas (Cashea/Crediagro) ahora visibles** — derivado de la CxC, sin migración ni backfill — `5726d87`.
> - **Inventario: hoja de inventario físico (PDF) por almacén** en `/inventory/stock` — `b7dd3ee`.
> - **Ajustes de inventario: items en orden de inserción** (no alfabético) — `166fff2`.
>
> **Pendiente (a propósito, NO desplegado a las otras 5):** `9fd2636` — **compresión de foto de incidencias en el navegador** (redimensiona a 1600px + JPEG q0.82 → ~300-500 KB) + manejo de error robusto. **Solo desplegado en `grande`** porque es la única empresa que usa el módulo de incidencias. También en grande: ajuste de nginx web a `client_max_body_size 20M` (el bloque web usaba 1MB por defecto → 413 al subir fotos). Los otros servidores siguen en 1MB (solo importaría si subieran fotos de producto grandes desde la UI).

## 🗓️ Sesión 2026-08-11 — Brecha por categoría (raíz), con helper central de pricing

> **✅ DESPLEGADO en las 6 empresas (2026-08-12, HEAD `166fff2`).** Trae **1 migración** (`20260811183000_category_brega`, `ADD COLUMN IF NOT EXISTS "bregaPct"` en `Category`, aditiva e idempotente) + red en `deploy/fix-schema.sql`. **Despliegue inofensivo confirmado:** todas las categorías quedaron en `bregaPct=0` en las 6 → 0 precios cambiaron (verificado con checksum/comparación de fórmula). Verificado en local (`total_db` + copia de `grande`): typecheck limpio; **prueba end-to-end real** (token forjado) de los 5 escenarios OK.

- **Feature (pedido del usuario):** cada **categoría RAÍZ** puede tener su **brecha propia**; sus productos (y los de sus subcategorías) la usan en vez de la global. Regla fijada por Diego: `bregaEfectiva = bregaApplies ? (rootCat>0 ? rootCat : global) : 0`. Decisiones: **solo raíz** (subcategorías heredan, como `commissionPct`) + **auto-recálculo** al cambiar la brecha (scoped a esa raíz + subcategorías, `manualPrice:false`).
- **Arquitectura — se centralizó la fórmula (antes duplicada en ~14 puntos):**
  - `apps/api/src/common/pricing.ts` → `resolveBregaPct` / `effectiveCost` / `computeSellingPrices` / `round2`.
  - `apps/api/src/common/category-brega.ts` → `buildCategoryBregaMap` (mapa `categoryId → brecha de la raíz`, camina `parentId`).
  - Los ~14 call-sites enrutados por ahí (products calc/create/update/ajuste-masivo/utilidad, company-config recalc, invoices create+update, purchase-orders ×4, dashboard, stock-movements, quotations, inventory-adjustments +pdf, inventory-replacements, partner-transfers, import). **Con brecha 0 el resultado es idéntico al de hoy** → refactor seguro.
- **Schema:** `Category.bregaPct Float @default(0)`. **Backend:** endpoint de categorías acepta `bregaPct` (solo raíz; **400** en subcategoría) y dispara `CompanyConfigService.recalculateCategoryPrices(rootId)` al cambiar. **Frontend:** input "%br" en alta/edición de categorías raíz + badge morado "X% brecha" en `/catalog/categories`.
- **Pruebas end-to-end (local, token forjado):** subir "Herramientas Manuales" a 20% → sus productos recalculan exacto (ej. $3.49→$3.64), otra categoría intacta ✓; brecha en subcategoría → 400 (update y create) ✓; revert a 0 → precios vuelven a la global ✓; `bregaApplies=false` → 0 por el helper ✓.
- **Plan:** `docs/superpowers/plans/2026-08-11-brecha-por-categoria.md`. **Para desplegar (Diego):** todas las empresas, deploy normal (la migración corre sola / la respalda `fix-schema.sql`). Inofensivo hasta que se configure una brecha.

## 🗓️ Sesión 2026-08-11 — Incidencias: foto (una sola) con miniatura en lista + lightbox

> **✅ DESPLEGADO en las 6 empresas (2026-08-12, HEAD `166fff2`); la foto solo se usa en `grande`.** Trae **1 migración** (`20260811120000_incident_photo`, dos `ADD COLUMN IF NOT EXISTS` en `Incident`, aditiva e idempotente) + red en `deploy/fix-schema.sql`. **Follow-up (`9fd2636`, solo grande):** la foto ahora se **comprime en el navegador** antes de subir (~300-500 KB) — ver banner arriba. También se subió el `client_max_body_size` de nginx-web a 20M en grande (usaba 1MB → 413). Verificado end-to-end en grande (subida real OK).

- **Feature (pedido del usuario):** poder adjuntar **una foto opcional** a la incidencia al registrarla, y verla desde el **listado** (miniatura → **lightbox** al hacer click). **Sin página de detalle** (la lista ya muestra toda la info).
- **Decisiones del usuario:** (1) **una sola** foto; (2) solo en **grande**; (3) **NO** página aparte → miniatura en la lista + lightbox.
- **Schema:** 2 columnas nuevas en `Incident` (`photoThumbKey`, `photoMediumKey`) — sin tabla nueva. Reutiliza toda la infra de fotos de producto.
- **Backend (`incidents`):** el módulo importa `ProductImagesModule` para reusar `SpacesService`; `IncidentsService.create` procesa la foto con `processProductImage` (thumb 150px + medium 800px webp) y la sube a Spaces con key `incidents/...` **antes** de crear la fila (compensa borrando si la BD falla, igual patrón que product-images). `findAll` mapea las keys → URLs de CDN (`photoThumbUrl`/`photoMediumUrl`). DTO: campo `photo?` (data URI, opcional).
- **Frontend (`incidents/page.tsx`, único archivo):** en el modal "Nueva incidencia" un selector "Agregar foto" con vista previa y quitar; miniatura en la tabla (col. "Foto") y en la tarjeta móvil; **lightbox** a pantalla (medium) al hacer click. Límite 12 MB / solo imágenes en el cliente (el body del API admite 15 MB).
- **Requisito:** `grande` ya sube fotos de producto → sus env vars de Spaces ya están configuradas (no hay que tocar nada). Otras empresas no se afectan (la foto es opcional; sin ella, todo igual que antes).
- **Para desplegar (Diego):** empresa **grande**, deploy normal (`git pull` + `deploy.sh`); la migración corre sola (o la respalda `fix-schema.sql`).

> ### ✅ DESPLEGADO en las 6 empresas (2026-08-10) — 5 commits, HEAD `e4f1c81`
> Verificado: las 6 instancias (total, totalturen, aceros, acerosmayor, grande, chica) en `e4f1c81`, PM2 online, la migración `CANCELLED` aplicada en todas las BD.
> 1. `0ad1850` — Anular ajustes de inventario procesados (revierte stock + cancela CxC/CxP) — **CON migración** (`CANCELLED` en `ReceivableStatus`/`PayableStatus`).
> 2. `565ca11` — Editar fondo de apertura de caja abierta (clave dinámica) — sin migración.
> 3. `afc838f` — Permitir ganancia negativa (venta con pérdida) con confirmación — sin migración.
> 4. `ee5e6d9` — Fix P. Unit. del PDF de nota de entrega (cuadra con descuento) — sin migración.
> 5. `f498ad5` — POS: aviso suave al vender sin/superando existencia — sin migración.

## 🗓️ Sesión 2026-08-10 (cont.) — POS: aviso suave al vender sin/superando existencia

> **✅ DESPLEGADO Y VERIFICADO en las 6 instancias (2026-08-10, HEAD `e4f1c81`): PM2 online.** **Solo frontend, sin migración.** Verificado en local: typecheck Web limpio; `/sales/pos` compila sin errores.

- **Feature (pedido del usuario):** un **modal de aviso suave** en el POS cuando el cajero (1) selecciona un artículo **sin existencia** o (2) pone una **cantidad que supera lo disponible** (ej.: hay 10, coloca 15). **No bloquea** — el usuario decide ("Sí, agregar igual" / "No, cancelar").
- **Decisiones del usuario:** (1) aviso **suave**, solo avisa y deja continuar; (2) valida contra el **disponible = stock − reservado** (no el stock bruto); (3) **no aplica a servicios** (flete/mano de obra).
- **Frontend (`sales/pos/page.tsx`, único archivo):** `addToCart` se dividió en `doAddToCart` (agrega de verdad, marca `isService` en la línea) + guarda con el aviso; `setQuantity`/`updateQuantity` se refactorizaron con `applyQuantity` + guarda (solo avisa al **aumentar**, no al bajar). Nuevo estado `stockWarn` + modal (icono `PackageX`, ámbar). El aviso corre **independiente del flag** `allowNegativeStock` (aparece aun en empresas que permiten negativo, que es el caso común donde antes no avisaba nada). No toca el flujo estricto existente (clave `SELL_NEGATIVE_STOCK`) ni la validación transaccional del backend al cobrar.
- **Nota de diseño:** el aviso usa el **snapshot** de stock del momento en que se agregó el artículo (no hace consulta fresca al validar); el reservado se refresca cada 30s. La autoridad real sigue siendo el backend al cobrar (solo bloquea si `allowNegativeStock = false`). Decidido dejarlo así por ahora.
- **Para desplegar (Diego):** las **6 empresas**, deploy **code-only** (sin migración).

## 🗓️ Sesión 2026-08-10 (cont.) — Fix PDF nota de entrega: P. Unit. no cuadraba con descuento

> **✅ DESPLEGADO Y VERIFICADO en las 6 instancias (2026-08-10, HEAD `e4f1c81`): PM2 online.** Solo presentación de 1 PDF, **sin migración ni cambios de datos**. Verificado en local (`total_db`): typecheck API limpio; PDF real regenerado (NE-26-00000657) → ahora P. Unit. × Cant. = Total.

- **Problema:** en el PDF de una **nota de entrega (serie no fiscal)** con **descuento de línea** (`InvoiceItem.discountPct`), la columna **P. Unit. × Cant. no cuadraba con el Total**. Caso reportado NE-26-00000657: mostraba P. Unit. $117.83 × 2 = $235.66 ≠ Total $215.06 (desfasado justo por el 10% de descuento = $20.60). Los totales del pie SIEMPRE estuvieron bien; era solo la columna de precio unitario.
- **Causa raíz (`invoice-pdf.service.ts`):** para no-fiscales el P. Unit. se calculaba como `unitPrice + ivaAmount/qty` (precio de lista + IVA), **sin restar el descuento** de la línea → no multiplicaba al `item.totalUsd` (que sí trae descuento + IVA).
- **Fix:** para notas **no fiscales** el P. Unit. ahora se **deriva del total de la línea**: `item.totalUsd / item.quantity` (ya incluye descuento + IVA) → **P. Unit. × Cant. = Total siempre**, aunque haya descuento. Facturas **fiscales** sin cambios (P. Unit. sin IVA, IVA desglosado aparte).
- **Alcance:** afecta a **todas las notas de entrega no fiscales con descuento** (antes todas mostraban un unitario inflado). Ningún dato estaba mal. **Sin migración.**

## 🗓️ Sesión 2026-08-10 (cont.) — Ganancia negativa: permitir vender con pérdida (con confirmación)

> **✅ DESPLEGADO Y VERIFICADO en las 6 instancias (2026-08-10, HEAD `e4f1c81`): PM2 online.** **Solo código, SIN migración.** Verificado en local (`total_db`): typecheck API+Web limpio; probado que el backend acepta ganancia negativa (`PATCH` producto con `gananciaPct:-15` → HTTP 200, `priceDetal` recalcula bajo costo; antes daba 400).

- **Problema:** al editar precios de un producto (`/catalog/products/[code]`) con **ganancia detal o mayor en negativo**, el backend lo rechazaba con `"gananciaPct must not be less than 0,gananciaMayorPct must not be less than 0"` (validación `@Min(0)`). El negocio a veces necesita vender **con pérdida** a propósito (liquidación, producto dañado, etc.).
- **Backend (`create-product.dto.ts`, cubre crear y editar vía `PartialType`):** se quitó `@Min(0)` de `gananciaPct` y `gananciaMayorPct` (se mantiene `@IsNumber`). Ahora acepta márgenes negativos.
- **Frontend (`catalog/products/[code]/page.tsx`):** al guardar precios, si `priceGananciaPct < 0` o `priceGananciaMayorPct < 0`, **no guarda directo** — abre un **modal de confirmación en español** ("Ganancia en negativo": explica que se vendería por debajo del costo, muestra los % negativos en rojo, botones "No, corregir" / "Sí, guardar con pérdida"). Cubre tanto editar la ganancia % como teclear un **precio manual** < costo (en ambos casos las ganancias quedan negativas y se envían). El guardado real se movió a `doSavePrices()`.
- **Alcance:** la confirmación está en la página de edición de producto (donde se reportó). Los otros formularios (crear nuevo, modal rápido, ajuste masivo) ahora también aceptan negativos en el backend pero **sin** el modal (follow-up si se quiere el mismo aviso ahí).
- **Para desplegar (Diego):** las **6 empresas**, deploy **code-only** (sin migración).

## 🗓️ Sesión 2026-08-10 (cont.) — Editar el fondo de apertura de una caja abierta (con clave dinámica)

> **✅ DESPLEGADO Y VERIFICADO en las 6 instancias (2026-08-10, HEAD `e4f1c81`): PM2 online.** **Solo código, SIN migración** (reutiliza un permiso ya existente). Verificado en local (`total_db`): typecheck API+Web limpio; probado **end-to-end** contra el endpoint real con token forjado.

- **Feature:** ícono de lápiz junto al título **"Fondos de apertura"** en la sesión abierta de una caja (`/cash/[id]`). Al darle clic pide una **clave de autorización** y luego permite editar el **Fondo USD / Bs** de apertura (antes solo se podía por SQL). El arqueo de cierre recalcula el esperado sobre el fondo nuevo (el fondo vive solo en la sesión; sin fila de ledger de apertura).
- **Permiso reutilizado:** `CANCEL_CASH_SESSION` **estaba sin uso** (solo lo otorgaba el seed de la Clave Maestra; nadie lo validaba, no existe "anular sesión"). Se **relabeló** en el frontend de `"Anular sesion caja"` → **"Editar fondo de caja"** (en `/settings/dynamic-keys` y en los logs). **Sin migración**: el valor interno del enum `DynamicKeyPerm` queda igual, solo cambia el nombre visible. La Clave Maestra de cada empresa ya trae ese permiso.
- **Backend (`cash-registers`):** nuevo `PATCH /cash-sessions/:id/opening-balance` (`editOpeningBalance()` + DTO `EditOpeningBalanceDto` + inyecta `DynamicKeysService`, import de `DynamicKeysModule`). Solo sobre sesiones `OPEN`, valida no-negativos, valida la clave (`CANCEL_CASH_SESSION`) y registra en `DynamicKeyLog` (`entityType='CashSession'`, action con caja + montos).
- **Frontend (`cash/[id]/page.tsx`):** botón lápiz → `DynamicKeyModal` (permiso `CANCEL_CASH_SESSION`) → al autorizar, modal con inputs Fondo USD / Fondo Bs (precargados) → `PATCH` con la clave → refresca.
- **Pruebas end-to-end (local, `total_db`):** editar Caja Notas con clave correcta → USD 404→500, Bs 39.460→41.350 + log de auditoría ✓; clave incorrecta → 401; sesión cerrada → 400 "Solo se puede editar el fondo de una sesión abierta" ✓.
- **Para desplegar (Diego):** las **6 empresas**, deploy **code-only** (sin migración). Tras desplegar, el permiso aparece como "Editar fondo de caja" en `/settings/dynamic-keys`; la Clave Maestra ya lo tiene (o se crea una clave aparte).

## 🗓️ Sesión 2026-08-10 — Anulación de ajustes de inventario procesados (revierte stock + cancela CxC/CxP)

> **✅ DESPLEGADO Y VERIFICADO en las 6 instancias (2026-08-10, HEAD `e4f1c81`): PM2 online.** Trae **1 migración** (`20260810160000_receivable_payable_cancelled`, `ALTER TYPE ... ADD VALUE IF NOT EXISTS 'CANCELLED'` para `ReceivableStatus` y `PayableStatus`, aditiva e idempotente) + red en `deploy/fix-schema.sql`. Verificado en local (`total_db`): typecheck API+Web limpio; probado **end-to-end** contra el endpoint real con token forjado.

- **Feature:** poder **anular un ajuste de inventario YA PROCESADO** — revierte el stock que movió (entrada o salida), **cancela** la CxC/CxP que generó (conserva el número) y marca el ajuste `CANCELLED`. Gateado por **clave dinámica** reutilizando el permiso **"Ajuste inventario"** (`MANUAL_STOCK_ADJUSTMENT`, que estaba sin uso: solo lo otorgaba el seed de la Clave Maestra, nadie lo validaba).
- **Decisiones de negocio (del usuario):** (1) el stock **puede quedar negativo** al revertir (si la mercancía ya se movió); (2) **bloquea** la anulación si la cuenta generada ya tiene pagos / está en un recibo o programación de pago; (3) la cuenta se **cancela** (status `CANCELLED`), no se borra → conserva el número para auditoría; (4) **reutiliza** el permiso existente (sin permiso nuevo).
- **Backend (`inventory-adjustments`):** nuevo `PATCH /inventory-adjustments/:id/void` (`voidAdjustment()` + inyecta `DynamicKeysService`, import de `DynamicKeysModule`). Solo sobre `PROCESSED`. Localiza la CxC/CxP **por la descripción** `"...- ADJ-XXXX"` (no hay FK; `Receivable`→`Invoice`, `Payable`→`PurchaseOrder`), con fallback al id para ajustes legacy sin número. Chequea pagos (`ReceivablePayment`/`PayablePayment`), recibos (`ReceiptItem`) y programación (`PaymentScheduleItem`) → bloquea. Reversa atómica: por ítem aplica el delta opuesto (sin `Math.max`, permite negativo) + crea un `StockMovement` **compensatorio** (`reason="Anulación de ajuste ADJ-XXXX"`, no borra el original → auditoría). Valida la clave dinámica y registra en `DynamicKeyLog` (`entityType='InventoryAdjustment'`).
- **`remove()` endurecido:** ya no permite borrar un ajuste **anulado** (`CANCELLED` con `processedAt`) — el registro debe conservarse. Solo se borra un **borrador cancelado** (nunca procesado).
- **Schema:** `CANCELLED` agregado a los enums `ReceivableStatus` y `PayableStatus`. **Seguro:** todas las agregaciones de CxC/CxP y el selector de cobros/pagos ya filtran `status: { in: ['PENDING','PARTIAL','OVERDUE'] }` → un `CANCELLED` nuevo se excluye solo (no ensucia balances ni vencidos); no hay filtros `not: 'PAID'`.
- **Frontend (`inventory/adjustments/[id]/page.tsx`):** botón **"Anular ajuste"** en la vista de un ajuste procesado → abre el `DynamicKeyModal` (permiso `MANUAL_STOCK_ADJUSTMENT`). La vista de un ajuste **anulado** ahora **muestra la tabla de artículos** que tenía (código/producto/categoría/cantidad revertida, tachada) para saber qué se anuló, y **oculta el botón de eliminar** (solo queda para borradores cancelados).
- **Pruebas end-to-end (local, `total_db`):** anular ADJ-0031 (salida −5×4) → stock **+5** a los 4 productos, ajuste→CANCELLED, `CXC/26-000002`→CANCELLED, 4 movimientos compensatorios + log de auditoría ✓; re-anular→400; clave incorrecta→401; cuenta con pagos (status PARTIAL)→400 sin tocar el ajuste ✓; `DELETE` de anulado→400 "el registro debe conservarse", ítems intactos ✓.
- **Para desplegar (Diego):** las **6 empresas**, deploy normal (`prisma migrate deploy` aplica el `ADD VALUE` + `fix-schema.sql` de red). Sin flag nuevo. La "Clave Maestra" ya tiene el permiso `MANUAL_STOCK_ADJUSTMENT`; si alguna empresa quiere una clave aparte para anular, se crea en `/settings/dynamic-keys`.

## 🗓️ Sesión 2026-08-08 — Fix POS: input de montos acepta punto decimal y el cursor no salta

> **✅ DESPLEGADO Y VERIFICADO en las 6 instancias (2026-08-08): HEAD `05404d6`, PM2 online, health 307 (redirect a login = sano). Solo frontend, sin migraciones ni cambios de datos.**

- **Bug (reportado por cajeros):** al cobrar en el POS, los campos de monto (USD/Bs) **no aceptaban el `.`** del teclado numérico y, al teclear `,`, **el cursor saltaba antes de la coma**, impidiendo escribir los decimales.
- **Causa raíz (un solo origen):** el componente `MoneyInput` (`apps/web/.../sales/pos/page.tsx`) agrupaba miles con `.` **en vivo**, lo que obligaba a (a) limpiar la entrada con `replace(/[^0-9,]/g,'')` → borraba cualquier `.` tecleado, y (b) recolocar el cursor a mano contando **solo dígitos** → lo dejaba tras el último dígito = antes de la coma.
- **Fix:** el input ahora acepta **`.` y `,`** como decimal (último separador = decimal, previos = miles descartados; también tolera pegar `1.234,56`), **no agrupa miles mientras se escribe** (se reformatea agrupado al salir del campo vía `fmtBs`) y **elimina el reposicionamiento manual del cursor** (lo mantiene el navegador). Se borró el helper `groupInt`, ya sin uso. Verificado: typecheck Web limpio (`tsc --noEmit` exit 0), sistema levantado en local (`total_db`).
- **Nota:** los inputs de **Anticipo** y **vuelto en efectivo** usan `type="number"` nativo (no este componente) → no tenían el problema, no se tocaron.

## 🗓️ Sesión 2026-08-08 — Corrección de datos (grande): factura NE3-26-00001188 BIOPAGO→CASHEA + CxC

> **✅ APLICADO EN PRODUCCIÓN (empresa grande / inversiones). Cambio de DATOS, no de código.** Respaldo previo de `Payment`/`CashLedgerEntry`/`Receivable` en el server: `/root/backup-cashea-fix-20260808-221545.sql.gz`.

- **Problema:** el cajero registró un pago como **BIOPAGO** ($101.07 / Bs 76 564,62, ref 199581032) cuando en realidad era **CASHEA**. Faltaba además la CxC de Cashea.
- **Por qué fue seguro:** en grande BIOPAGO y CASHEA son idénticos salvo `createsReceivable` (BIOPAGO=f, CASHEA=t); ambos `isDivisa=f`, `isCash=f` → el cambio **no** alteró IGTF (sigue 0), ni la moneda del ledger (sigue BS), ni la gaveta física.
- **Qué se hizo (script Prisma transaccional, ya borrado del server):** `Payment.methodId` BIOPAGO→CASHEA; se movió la fila del `CashLedgerEntry` al método CASHEA (para que el arqueo/reporte por método cuadre); se creó la **CxC** `FINANCING_PLATFORM` (platformName `CASHEA`, $101.07 / Bs 76 564,62, ref 199581032, status PENDING) — idéntica a como la crea la app al facturar con Cashea. El otro pago (P.V mercantil, $67.38) quedó intacto; la factura sigue en $168.45 / PAID.
- **Detalle de UI (para futuro):** el módulo "editar método de pago" **no** permite BIOPAGO↔CASHEA (distinto `createsReceivable`) ni crea la CxC → por eso se corrigió por script directo.

## 🗓️ Sesión 2026-08-07 (cont.) — Libro mayor: export a Excel + botón "Reportes"

> **⏳ CÓDIGO COMPLETO Y PUSHEADO a `main`, PENDIENTE DE DEPLOY. Solo lee (no toca BD) → deploy solo de código.** Verificado en local (`total_db`): typecheck API+Web limpio; endpoint probado end-to-end (xlsx válido de 1057 filas, encabezado + columnas + totales correctos).

- **Excel editable del libro mayor** (`/cash/ledger/entries`): nuevo `CashLedgerExcelService` (usa `getLedgerEntriesForReport`, misma fuente y **mismos filtros** que los PDF) + endpoint `GET /cash/ledger-entries-excel`. Tabla PLANA de una fila por movimiento: Fecha (Caracas), Caja, Cajero, Origen, Documento, Tercero, Referencia, Método, Tipo, Moneda, Monto USD, Monto Bs. Montos **con signo** (egreso negativo) en la columna de su moneda → suman el neto; bloque de totales al final (Ingresos/Egresos/Neto/Neto efectivo gaveta). Librería `xlsx` (ya en el repo).
- **Botón "Reportes" desplegable:** los 3 botones sueltos (Resumen PDF, Reporte detallado PDF, Excel) se agruparon en un dropdown único "Reportes" (cierra al elegir o al clic afuera). Solo frontend.
- **Deploy (Diego):** las 6 empresas, solo código (sin migración). Junto con el movimiento manual de más abajo.

## 🗓️ Sesión 2026-08-07 (cont.) — Movimiento manual de caja con método de pago

> **✅ DESPLEGADO Y VERIFICADO en las 6 instancias (2026-08-10, HEAD `e4f1c81`): PM2 online.** Cambio de caja, retrocompatible y aditivo. Verificado en local (BD `total_db`): typecheck API+Web limpio, sistema levantado (API :4000 / Web :3000 OK). Migración aplicada también al `total_db` local.

- **Problema:** el "Movimiento manual" de caja solo permitía efectivo (forzaba `isCash:true` y no guardaba método). El cliente necesita que el cajero **elija cualquier método de pago** (Pago Móvil, Zelle, Transferencia, Punto de Venta, etc.) y que ese movimiento **salga en el libro mayor** bajo su método real (no atado a documento).
- **Modelo:** nueva columna **`methodId`** en `CashMovement` (migración `20260807140000` aditiva `IF NOT EXISTS` + red en `fix-schema.sql`). Compatible con movimientos viejos (`methodId` null = efectivo).
- **Backend (`cash-movements.service.ts`):** el `create()` resuelve el método elegido y **deriva de él** la moneda (`isDivisa`→USD, resto→Bs) y si afecta la gaveta (`isCash`). Bloquea métodos `createsReceivable` (Cashea/Crediagro) y Saldo a Favor. Escribe `methodId`/`isCash` en el `CashMovement` **y** en la fila del `CashLedgerEntry` (que ya se creaba) → el libro mayor lo agrupa bajo su método. El arqueo ya respeta `isCash`, así que un método electrónico suma al total pero no a la gaveta.
- **Frontend (`cash/[id]/page.tsx`):** selector **Método de pago** en el modal (todos los activos menos crédito/financiamiento); la moneda la fija el método (indicador bloqueado); nueva columna **Método** en la tabla de movimientos.
- **Deploy (Diego):** en las **6** empresas (`prisma migrate deploy` agrega `methodId` + `fix-schema.sql`). Sin flag nuevo. Probar: en una caja abierta, Movimiento manual → elegir Pago Móvil → aparece en el libro mayor bajo "Pago Móvil" sin mover el efectivo de la gaveta.

## 🗓️ Sesión 2026-08-07 (cont.) — Traslados entre socios: el que envía edita las cantidades

> **⏳ CÓDIGO COMPLETO Y PUSHEADO a `main` (HEAD `781b80a`), PENDIENTE DE DEPLOY en el par integrado (aceros/acerosmayor).** Feature del módulo `integration` (traslados entre socios), **opt-in** por la integración ya activa; no afecta a otras empresas. Verificado en local (`grande_db`): typecheck API+Web limpio; backend probado end-to-end con token forjado (piden 10, apruebo enviando **5** → stock −5, snapshot `quantity:5`/`requestedQuantity:10`, `sendNote` guardada; `availability` devuelve el stock por línea). El sync completo A↔B se prueba al desplegar. Spec: `docs/superpowers/specs/2026-08-07-editar-cantidades-traslado-socio-design.md`; Plan: `docs/superpowers/plans/2026-08-07-editar-cantidades-traslado-socio.md`.

- **Problema:** al aprobar una solicitud de traslado, el que envía solo podía Aprobar/Rechazar y mandaba **exactamente lo pedido** (si tenía menos, fallaba; si tenía de sobra, igual mandaba solo lo pedido). El negocio real: **el que tiene la mercancía decide cuánto suelta** (menos para no quedarse pelado, o más para evitar traslados futuros).
- **Modelo:** cada línea de `items` (JSON) ahora lleva **`requestedQuantity`** (pedido) + **`quantity`** (enviado). Nueva columna **`sendNote`** en `PartnerTransfer` (migración `20260807130000` aditiva + red en `fix-schema.sql`). Compatible con traslados viejos (`requestedQuantity ?? quantity`).
- **Backend (`partner-transfers.service.ts`):** `approve()` acepta `{ items:[{code,sendQuantity}], sendNote }`: valida **≤ stock disponible** por línea, **0 = no envía** esa línea, todas-en-0 → error; descuenta y crea la CxC **sobre lo enviado**; guarda snapshot completo (incluye líneas en 0 para el "Solicitaste X / Enviaste Y"). `receive()` ignora líneas en 0. `sendNote` viaja al socio por `pushIncoming`/`receiveIncoming`. Nuevo `GET /integration/transfers/:id/availability?warehouseId=` para el "disponible: N".
- **Frontend (`partner-transfers/[id]/page.tsx`):** al aprobar, la tabla es **editable** por línea (precargada con lo solicitado, con "disponible: N" y topada al stock) + campo de **nota**. En el detalle, columnas **Solicitado vs Enviado/Recibido** (resalta diferencias) + la nota del envío.
- **Deploy (Diego):** en **ambas** empresas del par (`bash /opt/deploy-trinity.sh aceros` y `... acerosmayor`, git pull antes). Corre `prisma migrate deploy` (agrega `sendNote`) + `fix-schema.sql`. Sin flag nuevo (ya es opt-in por la integración). Probar: A pide 10, B aprueba enviando 5 → A recibe 5 y ve "Solicitaste 10 · Recibiste 5" + nota.

## 🗓️ Sesión 2026-08-07 — Despacho Verificado por Escaneo (opt-in por empresa)

> **⏳ CÓDIGO COMPLETO Y PUSHEADO a `main` (HEAD `e157aeb`), PENDIENTE DE DEPLOY.** Feature nueva, **opt-in por empresa** (flag `useScanDispatch`, default OFF) → las 6 instancias siguen igual hasta que se active. Verificado en local (BD `grande_db`): typecheck API+Web limpio; backend probado end-to-end con token forjado (`resolve` find-or-create ✓, `deliver` parcial → PARCIAL ✓, registro compartido ✓, tope duro rechaza exceso ✓). **Falta: prueba visual en navegador (escaneo/beep/modales) + deploy + activar flag SOLO en la empresa que lo usará.** Spec: `docs/superpowers/specs/2026-08-07-despacho-verificado-escaneo-design.md`; Plan: `docs/superpowers/plans/2026-08-07-despacho-verificado-escaneo.md`.

- **Problema:** los despachadores se equivocan al entregar (pasan de más, o un artículo por otro) → pérdida de mercancía. Se pidió una **pantalla nueva e independiente** que verifique el despacho escaneando cada artículo contra la factura.
- **Diseño (decisiones del brainstorming):** pantalla aparte `/dispatch/scan` que **NO toca `/dispatch`** (cada empresa le da otro uso); se monta **sobre el modelo `Dispatch` existente** (registro compartido, una sola verdad de "cuánto se despachó"); entrada por N° de factura pagada (find-or-create de la comanda por detrás); **Fase 1 sin barcode en el ticket** (se teclea/busca el número); escaneo **1 a 1** con opción de **teclear cantidad** para bultos; **tope duro** por línea.
- **Backend:** flag `useScanDispatch` en `CompanyConfig` (migración `20260807120000` aditiva + red en `fix-schema.sql` + DTO). `dispatch.service.create()` ahora **netea `returnedQty`** (`quantity − returnedQty`; fuera las líneas devueltas por completo). Nuevo `POST /dispatches/resolve` (find-or-create + líneas con `barcode`+`code`+`remaining`). El cierre **reutiliza** `POST /dispatches/:id/deliver` (ya valida el tope y calcula `PARCIAL/COMPLETADO`).
- **Frontend:** pantalla `apps/web/.../dispatch/scan/page.tsx` — **mobile-first**, validación instantánea en cliente (índice por barcode/código), **beep verde/rojo** (WebAudio), progreso `x/total` por línea (verde al completar), modales grandes **"SON SOLO N"** y **"⛔ NO ESTÁ EN LA FACTURA"** (con lo que escaneó), cantidad manual para bultos, cierre completo/parcial (modal de faltantes → "Despachar parcial" deja la comanda **abierta/PARCIAL**). **Botón "Escanear" por cámara** (reutiliza el patrón del POS: BarcodeDetector nativo + fallback ZXing, `facingMode:environment`, escaneo continuo con cooldown de 1.5s por código). **Autocomplete de factura** al escribir (debounce 250ms → `GET /invoices?search=&status=PAID`, busca por **número, N° fiscal, cliente y RIF/cédula**, igual que `/dispatch`). **Lista "Comandas de hoy"** en la misma pantalla (entregadas/parciales/pendientes con badge de estado; tocar una PARCIAL/PENDIENTE la **reabre para seguir escaneando**, las ENTREGADAS como consulta) — reutiliza `GET /dispatches` con nuevo filtro aditivo `today=1` (día-calendario Caracas vía `caracasDayStart`). Al abrir una comanda **ya entregada/cancelada** se muestra en **modo consulta** (aviso grande "✓ YA ENTREGADA", solo lectura, sin campo de escaneo) para no confundirla con una en curso; botón **"← Volver"** visible arriba. El detalle muestra **"Entregado por"** (quién despachó + fecha/hora + unidades, de `DispatchDelivery`; el `resolve` ahora devuelve `deliveries`). Ítem de menú **"Despacho verificado"** (sección COMANDAS) gateado por el flag (mismo patrón que `integrationOnly`).
- **Para desplegar (lo corre Diego):** deploy normal en la instancia de esa empresa (`prisma migrate deploy` aplica el flag; `fix-schema.sql` de red). Luego **activar solo ahí**: como ADMIN `PATCH /config {"useScanDispatch":true}` (o `UPDATE "CompanyConfig" SET "useScanDispatch"=true WHERE id='singleton';`). Las demás quedan en `false`.
- **Fase 2 (futuro):** barcode del N° de factura impreso en el ticket de la comanda (requiere soporte ESC/POS en el agente `.exe` + redespliegue por PC); toggle del flag en `/config`; constancia impresa.

## 🗓️ Sesión 2026-08-06 (cont.) — Fix: N° Documento se encimaba en el reporte detallado de recibos

> **✅ DESPLEGADO Y VERIFICADO en las 6 instancias (2026-08-06): HEAD `3a1e7f4`, PM2 online, health 200, migraciones aplicadas.** Solo presentación de 1 PDF, sin cambios de datos ni migraciones.

- **Bug:** en el reporte **detallado de recibos** (`receipts/report/detailed/pdf`, `ReceiptsReportPdfService.generateDetailed`), la columna **N° DOCUMENTO** se montaba una fila sobre otra y no se leía. Causa raíz: en esa versión de PDFKit, `text(..., { width, lineBreak: false, ellipsis: true })` **ignora `lineBreak:false` cuando hay `width`** y parte el texto largo en 2 líneas (las descripciones de notas/retenciones son `"NE1-NC-26-00000021 (NE1-26-00000811)"` ≈ 228px en una columna de 104px). La 2ª línea caía a +9px y chocaba con la fila siguiente (que avanza 12px).
- **Fix:** se agregó `height: LINE_H` (9.5) a los 4 `text()` con ellipsis del reporte (nombre del cliente, Tipo, N° Documento y línea de métodos de pago). Con `height` acotado, PDFKit fuerza **una sola línea** y recorta el sobrante con "…". Verificado extrayendo posiciones del PDF: antes había líneas a dY≈2.8 (encimadas); ahora todas las filas de ítems quedan a dY=12 exacto, sin desborde horizontal (anchos ≤84px < 104). Decisión del usuario: se deja vertical con recorte (la factura afectada entre paréntesis puede recortarse; el N° de la nota/retención siempre se ve).

## 🗓️ Sesión 2026-08-06 (cont.) — Comprobantes de retención (IVA e ISLR) en horizontal

> **✅ DESPLEGADO Y VERIFICADO en las 6 instancias (2026-08-06): HEAD `3a1e7f4`, PM2 online, health 200, migraciones aplicadas.** Solo presentación de 2 PDFs, sin cambios de datos/cálculo ni migraciones. Verificado en local: typecheck API limpio, ambos PDFs renderizan con MediaBox `[0 0 792 612]` (landscape), probado con un comprobante real de 14.877.809 Bs sin desbordes.

- **Problema:** en el comprobante de **retención de IVA** (`/retention-vouchers/:id/pdf`), cuando el campo Exento (o base) pasaba de 1.000.000, los decimales caían debajo y algunas columnas se montaban (LETTER vertical, ancho útil solo 532pt).
- **Fix:** ambos comprobantes individuales (**IVA** `retention-vouchers-pdf.service` e **ISLR** `islr-retention-vouchers-pdf.service`) pasaron a **LETTER horizontal (landscape)** → ancho útil **712pt**. Ese espacio extra se repartió a las columnas de montos en Bs (IVA: Exento 38→66, IVA Retenido 59→84, etc.; ISLR: Monto/Base/Sustraendo/Retenido y Concepto ensanchadas) y se subió la fuente medio punto. **Mismo contenido, mismas columnas/orden, mismos cálculos** — solo orientación + anchos + fuente.

## 🗓️ Sesión 2026-08-06 (cont.) — Nuevo rol SEGURIDAD (solo módulo de Incidencias)

> **✅ DESPLEGADO Y VERIFICADO en las 6 instancias (2026-08-06): HEAD `3a1e7f4`, PM2 online, health 200, migraciones aplicadas.** Aditivo. Trae **1 migración** (`20260806200000_role_seguridad`, `ALTER TYPE "UserRole" ADD VALUE IF NOT EXISTS 'SEGURIDAD'`, idéntica al patrón del RRHH ya desplegado) + red en `deploy/fix-schema.sql`. Verificado en local contra `grande_db`: migración aplicada (enum `... RRHH, SEGURIDAD`), typecheck API+Web limpio, login del rol devuelve `permissions:["incidents"]` + `mustChangePassword:false`.

- **Requerimiento:** un rol de "seguridad" con acceso **solo** al módulo de Incidencias (creado esta sesión), que funcione como rol normal (extensible después desde `/settings/role-permissions`). Cajeros/vendedores ya no tenían acceso a incidencias (su default no lo incluye).
- **Backend:** `SEGURIDAD` agregado al enum `UserRole` (`schema.prisma`) + migración + `fix-schema.sql`. `auth/role-permissions.ts`: `SEGURIDAD: ['incidents']` (default). El backend de incidencias ya se gatea por `@RequireModule('incidents')` (por módulo, no por rol) → acceso completo con solo tener el módulo.
- **Frontend:** `dashboard/page.tsx` redirige `SEGURIDAD → /incidents` (no tiene `dashboard`, no pasa por el landing gerencial/home). `sidebar.tsx` label "Seguridad" (el sidebar ya gatea por módulo → solo ve la sección Incidencias). `mobile-bottom-nav.tsx` nav móvil propio (Incidencias/Tipos, es mobile-first). `settings/users` y `settings/role-permissions`: color + label + orden del rol. **Además** se agregó `incidents` a la lista de módulos togglables de `/settings/role-permissions` (faltaba desde que se creó el módulo hoy → ahora se puede dar/quitar a cualquier rol desde la UI).
- **Usuario de prueba (solo BD local):** `seguridad@trinity.com` / `seguridad10`, rol Seguridad, sin forzar cambio de clave. En prod se crea desde `/settings/users`.

## 🗓️ Sesión 2026-08-06 — CxP igualado a CxC + Exportar Excel en CxC/CxP + Reporte detallado de recibos

> **✅ DESPLEGADO Y VERIFICADO en las 6 instancias (2026-08-06): HEAD `3a1e7f4`, PM2 online, health 200, migraciones aplicadas.** Aditivo. Los puntos 1-3 son solo backend+frontend (sin migraciones). El **punto 4 SÍ trae una migración** (`expense_category_type`, `ADD COLUMN IF NOT EXISTS` + red en `fix-schema.sql`). Verificado en local contra `grande_db` (typecheck API+Web limpio, PDFs/Excel con data real, migración aplicada). Para desplegar: `git pull` + `bash deploy.sh` (chica/grande) o `bash /opt/deploy-trinity.sh <inst>` (co-locadas) — `deploy.sh` corre `prisma migrate deploy` solo.

### 1) Reporte PDF de CxP igualado al de CxC (`payables/report/pdf`)
- El reporte de **Cuentas por Pagar** pasó a **agruparse por proveedor** (espejo del de CxC agrupado por cliente): el proveedor es ahora un **encabezado de grupo** (barra con nombre + RIF + N° docs) en vez de columna; subtotal por proveedor `Saldo / Vencido` (vencido en rojo, criterio `dueDate < hoy-Caracas`), columnas Documento · Vence · Neto USD · Saldo USD · Estado, y **TOTAL** global. Solo con saldo pendiente (>0), como CxC.
- **Nombre de proveedor a 2 líneas sin solaparse**: `drawSupplierBar` mide el ancho del nombre y **crece el alto de la barra** a 2 líneas (con `…` si aún se pasa); el encabezado de columnas se dibuja debajo del fondo → no se monta sobre la fila. (`payables-pdf.service.ts` + `rif` agregado al select de `findAllForReport`.)

### 2) Exportar a Excel en CxC y CxP (lista plana, mismos filtros)
- Nuevos endpoints `GET /receivables/report/xlsx` y `GET /payables/report/xlsx` (`generateXlsx` en cada `*-pdf.service`, reusan la librería `xlsx` como el reporte de utilidad). Lista **plana, sin agrupar**, tal como se ve en pantalla, respetando los filtros (sin paginación). Montos como **números** (para sumar), autofiltro, `Content-Disposition: attachment` (el proxy ya reenvía octet-stream como bytes crudos → descarga directa).
  - CxC: Tipo · Cliente · Cédula/RIF · Factura · Ref/Orden · Vendedor · Monto/Cobrado/Saldo USD · Vence · Estado. (Se agregó `documentType` + `invoice.customer` al select de `findAllForReport`.)
  - CxP: Proveedor · RIF · Orden · Nro. documento · Monto/Neto/Pagado/Saldo USD · Vence · Estado.
- **Botón `Reportes ▾`** (dropdown, reusa `@/components/ui/dropdown-menu`) en ambas pantallas, agrupando los reportes; afuera quedan **Registrar anticipo** y **Registrar documento**. CxC: Reporte PDF · PDF por vendedor · Exportar Excel. CxP: Reporte PDF · Exportar Excel.

### 3) Reporte DETALLADO de recibos (cobro y pago) — tipo "Listado de recibo de ingreso" (WenSoft)
- Nuevo `GET /receipts/report/detailed/pdf` (`ReceiptsReportPdfService.generateDetailed` + `receipts.service.reportListDetailed` que incluye `items` + `payments`). Un **bloque por recibo** con los documentos cobrados/pagados: facturas (sign +1) → **HABER**, notas de crédito/débito y retenciones (sign −1) → **DEBE**, línea de totales **DEBE / HABER / TOTAL** (neto = `receipt.totalUsd`) por recibo, y **TOTAL GENERAL**. Respeta los filtros de la pantalla; más reciente primero.
- Columnas: **Tipo** (Factura / Nota de Crédito / Nota de Débito / Retención IVA·ISLR / Anticipo / Diferencial) · N° Documento · Debe · Haber. Cabecera del recibo con **fecha · N° recibo · cliente/proveedor · RIF · Estado** (coloreado). Línea de **métodos de pago** del recibo (cómo se cobró/pagó). **Fondo zebra** alternado por recibo (alto del bloque precalculado para el salto de página y la zebra).
- **Frontend:** el botón "Reporte PDF" de `/receipts/collection` y `/receipts/payment` pasó a dropdown **`Reportes ▾`** con **Reporte resumen** (el existente) + **Reporte detallado (documentos)**.
- Verificado con data real: NETO por recibo cuadra con `receipt.totalUsd`; cobro (118 recibos) y pago (191) generan sin errores.

### 4) Gastos: clasificación Fijo/Extraordinario en categorías + reporte agrupado (CON migración)
- Nuevo campo **`ExpenseCategory.expenseType`** (`FIXED` | `EXTRAORDINARY`, default `EXTRAORDINARY`). Migración **`20260806120000_expense_category_type`** (`ADD COLUMN IF NOT EXISTS`) + red en `deploy/fix-schema.sql`. Categorías existentes quedan Extraordinario (se marcan las fijas a mano). DTO (`@IsIn`) + `createCategory`/`updateCategory` lo persisten.
- **Reporte PDF agrupado en 2 niveles** (`ExpenseReportPdfService.generateGroupedReport` + `GET /expenses/report-grouped-pdf`): nivel 1 = Fijo/Extraordinario (barra de color), nivel 2 = categoría (Cant · Total USD · Total Bs), con **subtotal por tipo** y **TOTAL GENERAL**. Rango de fechas sobre `Expense.date` **anclado a Caracas** (`caracasDayStart/End`, como el dashboard — corrige el `setUTCHours` del reporte viejo).
- **Frontend:** `/expenses/categories` con columna Tipo (badge) + selector en el modal; `/expenses` con el botón de reporte convertido en dropdown **`Reportes ▾`** (Reporte detallado + Fijo/Extraordinario por categoría).
- Verificado con data real (marcando 2 categorías FIXED y revirtiendo): agrupa EXTRAORDINARY (34 cats/$112.286,72) y FIXED (2 cats/$9.363,06) sin errores.

### 5) Cambios chicos: contado neto en dashboard + nombre de empresa en el sidebar (sin migración)
- **Dashboard `/dashboard`:** el KPI **"Ventas de contado"** ahora resta los montos de **Cashea + Crediagro** (que se contabilizan como CASH pero se muestran en sus propios KPIs). Hecho en `dashboard.service` (ensamblado de `getGerencial`): `contadoUsd/Bs = contado − cashea − crediagro`, y el **% vs período anterior** usa el mismo neto en ambos períodos. El conteo de facturas se dejó igual (la resta es solo de montos). Validado con data real (julio): neto $250.962,62 = bruto $340.556,27 − cashea $88.617,67 − crediagro $975,98.
- **Sidebar:** debajo del menú, sobre el nombre/rol del usuario, se muestra el **nombre de la empresa activa** (franja verde con ícono, de `/config` `companyName`) para que el usuario sepa siempre en qué empresa está (varios operan varias empresas por subdominio). Envuelve a 2+ líneas mostrando el nombre completo (sin truncar).

### 6) POS: días de crédito editables cuando el cliente tiene 0 días fijos (sin migración)
- **Bug:** el backend usaba `invoice.customer?.creditDays ?? dto.creditDays` — un cliente con `0` días (no `null`) ganaba con `??` e ignoraba el valor manual → la factura a crédito vencía **el mismo día**.
- **Backend (`invoices.service.pay`):** nuevo `effectiveCreditDays` — si el cliente tiene días fijos **> 0** se usan esos (fuente de verdad, no editable); si tiene **0**, se usa el valor **manual** del cajero (`dto.creditDays`). Aplicado en los 2 cálculos de vencimiento (el `Receivable` de la CxC y el `Invoice.dueDate`/`creditDays`).
- **Frontend POS:** estado `adminCreditDays`; el campo "Días de crédito" se **desbloquea solo si `adminCreditDays === 0`** (si el cliente tiene días fijos, sigue de solo lectura). Label/aviso ámbar cuando es editable, y el cobro a crédito envía `creditDays` en el payload (el backend solo lo aplica si el cliente tiene 0). `creditDays` ya estaba decorado en `pay-invoice.dto` (pasa el whitelist).

### 7) Nota de crédito por MONTO no debe exigir "motivo" (solo la devolución) (sin migración)
- El campo **"motivo"** (lista `SalesReturnReason`) se pensó para la **devolución de mercancía** (NCV origin `MERCHANDISE`, que reingresa stock), pero el código lo exigía para **cualquier NCV**, incluso la nota por **monto** (origin `MANUAL`, que solo baja el total sin devolver mercancía).
- **Fix:** motivo se pide/valida **solo si `origin === 'MERCHANDISE'`**. Frontend (`credit-debit-notes/new`): `isSalesReturn = noteType === 'NCV' && origin === 'MERCHANDISE'` (afecta render del select, validación y envío). Backend (`credit-debit-notes.service`): `if (dto.type === 'NCV' && dto.origin === 'MERCHANDISE' && !dto.motivo)`. En la nota por monto queda "Observaciones" (texto libre, opcional).

### 8) Anticipos CxC/CxP: igualados + campo de FECHA y TASA editable (CON migración)
- **Bug hallado ("no funcionan igual"):** la página de **CxP** traía la tasa de `/exchange-rate` (historial → lista) y leía `data.rate` = `undefined` → tasa **0** → la conversión USD↔Bs del modal de CxP estaba rota. CxC usaba `/exchange-rate/today`. Arreglado (CxP ahora usa `/today`).
- **Feature (aplicada a AMBOS para que queden iguales):** campo **Fecha** (default hoy) + **Tasa (Bs/$) editable**; al cambiar la fecha se carga la tasa de ese día vía `exchange-rate/by-date` y queda editable; la conversión usa la tasa del form.
- **Schema:** `documentDate` en `CustomerAdvance` + `SupplierAdvance`. Migración **`20260806140000_advance_document_date`** (`ADD COLUMN IF NOT EXISTS`) + red en `fix-schema.sql`. DTOs: `date?` + `exchangeRate?`. Services (`customer-advances`/`supplier-advances`): tasa = editable → tasa de la fecha → hoy; guarda `documentDate`; usa la tasa en `amountBs`, `CashMovement` y ledger. Las listas muestran `documentDate`.
- Verificado E2E contra `grande_db`: anticipo con `date=2026-07-15` + `tasa=99.99` → guardó `documentDate=2026-07-15`, `exchangeRate=99.99`, `amountBs=999.90` (10×99.99); prueba limpiada.

### 9) Fix: validación de cupo de crédito ignoraba los abonos (sin migración)
- **Bug (detectado en prod, grande):** al facturar a crédito, `invoices.service.ts` calculaba la deuda del cliente con `receivable.aggregate _sum: amountUsd` = **monto ORIGINAL**, sin restar `paidAmountUsd`. Para receivables PARTIAL contaba como deuda todo, ignorando lo abonado → bloqueaba con "excede el cupo" aunque hubiera cupo real. Además el modal de clave de supervisor no aparecía porque el frontend (que usa `receivables.service`, correcto) sí veía cupo y no seteaba `overrideCreditBlockAuthorized` → discrepancia que trababa la venta.
- **Fix:** `currentDebt` ahora es la suma del **saldo pendiente** (`amountUsd − paidAmountUsd`), trayendo los receivables y sumando en JS (mismo criterio que `receivables.service.ts`, la fuente que consume el frontend). Backend y frontend quedan alineados. No se tocó la lógica de vencidos ni `receivables.service`.
- Verificado contra la data real de prod (restaurada a local): cliente Khaldun Ssaeb, 5 receivables, original $2980.85, abonado $714.48, saldo real $2266.37 → con cupo $4000 el disponible correcto es **$1733.63** (el buggy daba $1019.15).
- **Pendiente tras deploy:** el cupo de ese cliente se subió temporalmente a $4000 como parche; bajarlo a $3000 si ese era el valor correcto.

### 10) Menú de empresas (salto entre subdominios) + nombre de empresa en el login (sin migración, sin endpoint)
- **Problema:** usuarios que operan varias empresas no distinguen en qué empresa entran (no entienden de subdominios); además el login tenía "Inversiones El Trebol" **hardcodeado para TODAS** (mismo código) → todos los logins mentían.
- **Solución (100% frontend, hardcodeada, sin endpoint = sin superficie de seguridad):**
  - Nuevo `apps/web/src/lib/companies.ts`: directorio de las 6 empresas (`key`, `name`, `host`, `url`) + `findCompanyByHost(hostname)`. Nombres: Inversiones El Trébol · Ferreconstrucciones El Trébol · Total Tools · Total Tools Turén · Aceros Portuguesa · Aceros Mayor.
  - Nuevo `components/company-switcher.tsx`: dropdown que detecta la empresa actual por `window.location.hostname`, la marca (✓ actual) y en las demás abre su URL en **pestaña nueva**.
  - **Login** (`(auth)/login`): muestra el nombre de la empresa en grande (badge, por hostname) + el selector + footer corregido (antes decía "Inversiones El Trebol" en todas).
  - **Sidebar**: badge con el nombre (de `/config`) + botón "Cambiar empresa" con el mismo selector.
- En **localhost** el login muestra el fallback genérico (el hostname no matchea ningún subdominio); en producción cada subdominio muestra su empresa. Sin backend/migraciones.

### 11) Módulo de INCIDENCIAS (seguridad) — nuevo, mobile-first (CON migración)
- Log de incidencias para el personal de seguridad. Núcleo pedido (tipo + observación + fecha) + agregados: **hora** (`occurredAt`), **gravedad** (Baja/Media/Alta), **involucrado**, **correlativo INC-XXXX**, **registrado por**. Histórico puro (sin estado abierto/resuelto), sección **SEGURIDAD**, tipos **configurables por cualquiera con el módulo** (NO solo ADMIN).
- **Schema + migración `20260806160000_incidents_module`**: `IncidentType` + `Incident` (+ relación en `User`). CREATE TABLE `IF NOT EXISTS` + FKs en `DO $$`, **7 tipos por defecto** sembrados, y habilita el módulo `incidents` a ADMIN/SUPERVISOR existentes (`array_append` idempotente). Red en `fix-schema.sql`. `'incidents'` agregado a `VALID_MODULES` + defaults de rol.
- **Backend** (`modules/incidents/`, gateado `@RequireModule('incidents')`): CRUD de tipos (sin check ADMIN), listar/crear incidencias, `summary` (KPIs + datos de gráfica), reporte **PDF agrupado por tipo** y **Excel**. `occurredAt` se manda con offset `-04:00` (hora Caracas).
- **Frontend**: `/incidents` (KPIs, **gráfica de barras por tipo** con recharts, filtros, tabla/**tarjetas móviles**, modal Registrar, dropdown Reportes) + `/incidents/types` (gestión). Sección **SEGURIDAD** en sidebar + ruta en middleware. **Adaptado mobile-first** (seguridad registra desde el teléfono): header sin amontonarse, lista en tarjetas en móvil, modal con campos apilados, filtros a lo ancho.
- Verificado E2E contra `grande_db`: INC-0001 con hora Caracas correcta, summary por tipo/gravedad, PDF+Excel válidos; prueba eliminada. Typecheck API+Web limpio; endpoints 401 (gated); ADMIN/SUPERVISOR ya tienen el módulo.
- **Deploy:** trae migración (la corre `deploy.sh`). Para dar acceso a seguridad (no admin): marcar el módulo SEGURIDAD al rol correspondiente en `/settings/role-permissions`. Tras desplegar, los usuarios logueados quizá deban re-entrar para ver la sección.

### 12) Recibo de cobro: campo "Vendedor" (opcional) + creado por + filtro por vendedor (CON migración)
- **Schema + migración `20260806180000_receipt_seller`:** `Receipt.sellerId` (opcional, FK a `Seller` `ON DELETE SET NULL`) + índice. Aditiva/idempotente + red en `fix-schema.sql`. Relación `receipts` agregada a `Seller`.
- **Backend:** DTO create + query con `sellerId`; `create` guarda el vendedor **solo en cobro** (`type === 'COLLECTION'`); `buildWhere` filtra por `sellerId`; `findAll`/`findOne` incluyen `seller`; `findOne` resuelve además **createdBy** (lookup por `createdById`, que no es relación Prisma).
- **Frontend:** `/receipts/new` (solo cobro) selector **Vendedor** en el encabezado junto a Fecha/Tasa (se envía en ambos flujos); `/receipts/[id]` muestra **Vendedor** y **Creado por**; `/receipts/collection` **filtro por vendedor** + columna Vendedor (respeta los reportes y "Limpiar filtros").
- Verificado E2E contra `grande_db`: detalle con vendedor+creador, filtro por vendedor OK (prueba revertida). Typecheck API+Web limpio.

## 🗓️ Sesión 2026-08-05 (cont.) — Fix descarga XML SENIAT + Reportes de CxC + etiqueta POS

> **✅ DESPLEGADO Y VERIFICADO EN LAS 6 INSTANCIAS** (2026-08-05, `main` @ `c87b898`/`5f582bf`): grande, chica, total, totalturen, aceros, acerosmayor. En todas: PM2 online, `/health` 200 `database:ok`, endpoint `report/by-seller/pdf` 401 (vivo), web/login 200. Todo aditivo, sin migraciones ni schema. (grande/total/totalturen en `c87b898`; chica/aceros/acerosmayor en `5f582bf` = mismo código + doc PROGRESS.)

### 1) Fix: exportar XML SENIAT de retenciones ISLR no descargaba (`/purchases/islr-retentions`)
- **Causa:** el proxy de Next (`apps/web/src/app/api/proxy/[...path]/route.ts`) solo reenviaba `Content-Disposition` para PDF/octet-stream; el XML (`application/xml`) caía en la rama de texto que **descartaba el header** → el navegador lo mostraba en vez de descargarlo, y `res.text()` habría **corrompido** el windows-1252.
- **Fix:** el proxy reenvía como **bytes crudos** (ArrayBuffer) cualquier respuesta con `Content-Disposition` o de tipo xml/text-plain/spreadsheet/office/imagen → preserva header y codificación. Beneficia también a otros exports (TXT SENIAT, xlsx). En la página ISLR el botón pasó de `window.open` a un anchor `download` (sin pestaña en blanco). Verificado: proxy entrega `attachment` y bytes idénticos al API directo.

### 2) Reporte PDF de CxC "por vendedor" (nuevo) + ajustes al reporte original
- **Nuevo botón "PDF por vendedor"** en `/receivables` (junto al "Reporte PDF"): endpoint `GET /receivables/report/by-seller/pdf`. Agrupa en **2 niveles: vendedor → cliente** (vía `Receivable.invoice.seller`), ordenado por **mayor saldo**, con subtotal por cliente, por vendedor y **TOTAL GENERAL**. CxC manuales (sin factura) caen en "Sin vendedor".
- **Excluye CxC de plataformas** (Cashea/Crediagro = `FINANCING_PLATFORM`) — solo en el por-vendedor.
- **Empresas del grupo** (`Customer.isGroupCompany`) marcadas en **rojo** con etiqueta `[EMPRESA DEL GRUPO]`.
- **Ambos reportes:** solo **CxC reales** (saldo pendiente > 0; se ocultan las pagadas). Y el **encabezado de cliente/vendedor/subtotales/total** ahora muestra **"Saldo" + "Vencido"** (antes Monto/Saldo); *Vencido* en rojo si > 0. "Vencido" = `dueDate < hoy-Caracas` (mismo criterio que las tarjetas de CxC).
- **Backend:** `receivables.service.findAllForReport` ahora incluye `invoice.seller` + `customer.isGroupCompany` (aditivo, reusado por ambos). Lógica en `receivables-pdf.service` (`generate` + nuevo `generateBySeller`, helpers de barras/subtotal compartidos).

### 3) POS: etiqueta "Disponible / en espera" en rojo y más grande (commit `c87b898`)
- La etiqueta de disponibilidad de los artículos reservados por facturas en espera (`sales/pos/page.tsx`, 2 vistas) pasó de azul/10px a **roja siempre, 12px, negrita**. Puro frontend.

## 🗓️ Sesión 2026-08-05 — Reporte PDF de Devoluciones por vendedor

> **✅ DESPLEGADO Y VERIFICADO EN LAS 6 INSTANCIAS** (`main` @ `c87b898`, 2026-08-05). Solo frontend + backend (sin migraciones ni schema). Verificado en local contra `grande_db`: PDF real (155 devoluciones, $11.213,39), typecheck limpio, endpoint mapeado.

- **Qué:** en `/credit-debit-notes?scope=sale`, botón **"PDF Devoluciones por vendedor"** que descarga un PDF con las **devoluciones (solo NCV — se excluyen a propósito las notas de débito NDV)** agrupadas por el **vendedor de la factura origen**. Por vendedor: barra con nombre + conteo, tabla de sus devoluciones (**N° Nota, Fecha, Factura, Cliente, Motivo, Total $**), subtotal, y **TOTAL GENERAL** al final. Respeta los filtros activos de la pantalla (rango de fechas, estado, búsqueda). Notas no confirmadas se marcan en ámbar con su estado.
- **Backend** (`credit-debit-notes`): helper compartido `buildNotesWhere` (extraído de `findAll`); `reportBySellerDetailed(query)` fuerza `type=NCV`, agrupa por `note.invoice.seller` ("Sin vendedor" al final, resto por monto USD desc); `CreditDebitNotesPdfService.generateBySellerReport()` (PDFKit, carta). Endpoint `GET /credit-debit-notes/report/by-seller/pdf`.
- **Frontend** (`credit-debit-notes/page.tsx`): botón en el header (solo `scope=sale`) → `window.open` del PDF por el proxy con los filtros; sin modal.
- **PARA DESPLEGAR:** `git pull` + `bash deploy.sh` (chica/grande) o `bash /opt/deploy-trinity.sh <inst>` (co-locadas). Aditivo, sin migraciones.

## 🗓️ Sesión 2026-08-03 — Fix columna "Base USD" en reporte de comisiones + Reporte de costos de movimientos

> **✅ DESPLEGADO Y VERIFICADO EN LAS 6 INSTANCIAS** (2026-08-03, `main` @ `8daae39`): chica, grande, total, totalturen, aceros, acerosmayor. En todas: git HEAD=`8daae39`, PM2 online, API `/health` 200, web 307, las **3 migraciones** aplicadas (`partner_transfer`, `product_weight`, `require_customer_address`) y columna `Product.weight` presente, endpoints nuevos (`report/costs`, `commission-report-all/pdf`) vivos (401). **Integración socio:** confirmada **DORMIDA** en chica/grande (sin env vars de socio) y **ACTIVA** en total/totalturen y aceros/acerosmayor (env `PARTNER_API_URL` intactas tras el deploy).

### 1) Reporte de comisiones: "Base USD" del reporte de TODOS ahora cuadra con el individual — ✅ commiteado
- **Bug:** en `/reports/commissions`, el PDF de **todos los vendedores** (`commission-report-all/pdf`) ponía en la columna **"Base USD"** el `totalSoldUsd` (venta **CON IVA**), mientras que el PDF **individual** (`:id/commission-report/pdf`) ponía la suma de bases por categoría (**SIN IVA**). Resultado: el mismo vendedor daba un número mayor en el reporte de todos, y encima el subtotal **no cuadraba** con las filas de categoría de arriba.
- **Fix** (`reports-pdf.service.ts` → `generateCommissionAllPdf`): el subtotal por vendedor y el **TOTAL GENERAL** ahora usan la **suma de `baseUsd` sin IVA** (`sBase`/`grandBase`), igual que el individual. La **comisión** ya coincidía en ambos (no se tocó). El `totalSoldUsd` con IVA sigue saliendo solo como KPI "Total vendido" arriba del reporte individual (correcto).
- **Verificado** con data real de inversiones restaurada en local: TOTAL GENERAL Base = $49.477,08 (suma de bases), no $56.520,70 (con IVA); VEN-004 = $9.609,69 idéntico en ambos PDFs.

### 2) Reporte de COSTOS de movimientos de stock — ✅ commiteado (venía de sesión previa, sin commitear)
- Nuevo botón **"Reporte de costos"** en `/inventory/movements` → endpoint `GET /stock-movements/report/costs` (respeta los mismos filtros del listado: producto, almacén, tipo, proveedor, fechas).
- PDF carta con Fecha / Código / Producto / Tipo / Cantidad / Costo unit. / Costo total + **COSTO TOTAL** al final. El costo unitario incluye **brecha**: ventas usan el **costo histórico del `InvoiceItem`** (capturado al facturar); el resto usa costo actual + brecha global (si `bregaApplies`).

---

## 🗓️ Sesión 2026-08-02 — Campo de PESO en factura + 3er server co-locado NUEVO (aceros/acerosmayor) montado y con datos cargados

> Server nuevo `147.182.130.6` (aceros + acerosmayor co-locadas). Detalle de accesos en memoria `servidores-produccion`; montaje/cargas en `aceros-acerosmayor-servidor`.

### 1) Campo de PESO por producto + columna en el PDF de factura — ✅ EN `main` (commit `3cd3684`), desplegado en el server nuevo
- Nuevo `Product.weight` (kg, migración `20260802120000_product_weight` con `IF NOT EXISTS` + red en `fix-schema.sql`). Editable en el modal y la ficha de producto (input texto con `sanitizeDecimal`, acepta `.` y `,`).
- En el **PDF carta de la factura** (`invoice-pdf.service`): columna **"Peso"** (cantidad × peso unitario por línea) + fila **"PESO TOTAL DE LA CARGA"** (guía para el camión). **Auto-activable:** solo aparece si algún producto de la factura tiene peso > 0 → las otras empresas ven la factura idéntica. Peso "en vivo" (no se congela). Verificado con render real (positivos, dash para 0, total).

### 2) Servidor NUEVO aceros + acerosmayor (2 empresas de acero, RIF distinto) — ✅ MONTADO Y OPERATIVO (`147.182.130.6`)
- **Infra** (calcada de total/totalturen): Ubuntu 24.04, 2vCPU/4GB + 2GB swap, Node 20/pnpm/PM2, Postgres 16, Redis, nginx, certbot, firewall. Rol PG único `trebol`, secretos en `/root/trinity-secrets.txt`.
- **aceros** (detal): `aceros.eltrebol.app`/`api.aceros...` (3000/4000), DB `aceros_db`, RedisDB 0, `/opt/aceros`, PM2 `trinity-api-aceros`/`trinity-web-aceros`, SELF_CODE `ACE`. **acerosmayor** (crédito mayor): `acerosmayor.eltrebol.app` (3001/4001), DB `acerosmayor_db`, RedisDB 1, SELF_CODE `ACM`.
- **SSL** en los 4 subdominios (certbot), **integración** traslados/precios por localhost (tokens cruzados, ping verificado), **backup certificado** 3AM/7días (`/root/backup-trinity.sh`, probado), pm2 startup enabled. `deploy-trinity.sh aceros|acerosmayor` parametrizado. Login E2E OK en ambas.

### 3) Carga de datos (ambas empresas) — ✅
- **Clientes:** 14.025 desde `aceros_limpios.csv` (parseo RIF→documentType V/J/E/C=consejos comunales/G) en cada BD.
- **Catálogo:** 1.819 productos (se omitieron 8 "DISPONIBLE"), 14 categorías / 32 marcas / 32 proveedores. **Seed demo limpiado** (49 prod + categorías/marcas/proveedores + 10 clientes ficticios) — 0 transacciones, seguro. Gotcha PrintArea default resuelto (como turen). Marcas/proveedores enlazados donde el Excel los traía (360 con marca / 892 con proveedor).
- **Stock:** aceros con existencias reales incl. **52 negativas** + kardex "Carga inicial"; acerosmayor **todo en 0**. **Pesos:** 150 productos en ambas.
- **Permisos por rol:** copiados en vivo de `inversiones` (`pg_dump` de `RolePermission`) a las 2 empresas (9 roles idénticos).

### 4) Precios — ✅ (método: despejar ganancia, NO precio manual; brecha por grupo)
- **Fórmula:** `ganancia% = (PVP_sinIVA/(costo×B)−1)×100`, precio = `costo×B×(1+gan)×IVA` (= PVP con IVA, no cambia). **B = 1.15 (brecha 15%) para DIVISA/vacío; B = 1.0 (sin brecha) para grupo BCV** (columna `Grupo` del Excel de artículos → `bregaApplies=false` en los 119 BCV, en ambas empresas).
- **aceros (detal, `precio-detal.xlsx`, tarifas COSTO2/PVP2):** 1.660 con ganancia calculada + 12 con precio manual (margen negativo / costo malo) → `priceDetal`. 147 sin precio (venían en 0; de esos ~13 con stock).
- **acerosmayor (`precio-mayor.xlsx`, tarifas COSTO2/CREDITO MAYOR):** **filtro** = solo los que tienen ambas líneas con valores>0 → **990 preciados** (979 calc + 11 manual), 829 sin precio (no los vende). CREDITO MAYOR → `priceDetal` (el POS cobra ese campo). El crédito mayor es más alto que el detal (recargo por crédito) — normal.

### 5) Factura: PDF carta y ticket siempre en "Más acciones" — ⏳ EN `main` (commits `1d2e450`, `203a8b5`), desplegándose en aceros/acerosmayor
- Antes el ítem era dual (fiscal→PDF carta, no fiscal→ticket) → el PDF carta (con la guía de carga/pesos) solo salía en fiscales. Se separó: **"Imprimir PDF (carta)"** y **"Imprimir ticket"** ahora salen **siempre** (ambos condicionados solo a `canPrintPdf`). Cambio aditivo, aplica a todas las empresas al desplegar.

### Pendiente go-live aceros/acerosmayor
- **Datos legales** (nombre/RIF/dirección/teléfono) de cada empresa en Ajustes — ahora imprimen el placeholder del seed (crítico).
- Los ~13 productos de aceros con stock sin precio; fotos (opcional, sin Spaces día 1); precio-mayor-por-cantidad en POS (diferido).

---

## ✅ DESPLEGADO EN LAS 2 EMPRESAS — sesión 2026-07-24 (`main` en HEAD `17b2837`)

Los dos bloques de hoy quedaron **desplegados y verificados en ambas empresas** — GRANDE (`inversiones`) y CHICA (`eltrebol`) el **2026-07-24** en HEAD `17b2837` (PM2 `trinity-api`/`trinity-web` online, health 200, ruta nueva `/products/report/pdf` responde 401 = viva, sin migraciones):
- **Búsqueda libre** en Recibos (cobro/pago) y Cuentas por Pagar (commit `ae14f45`).
- **Reporte PDF de existencias + toggle "solo con existencia"** en Consultar Artículos (commit `17b2837`).

**⏳ Config de correo — BLOQUEADA por DigitalOcean, NO por la clave.** Se creó la App Password de Gmail (`rrhhgrupotrebol@gmail.com`) pero el droplet **bloquea los puertos SMTP salientes** (25/465/587 → timeout), así que Gmail directo no funcionará nunca desde el server. Puertos **2525 y 443 SÍ salen**. Plan: usar **Brevo** (gratis, SMTP por 2525); el `MailService` ya soporta host/puerto por env, solo falta agregar una `MAIL_FROM` (el `from` con Brevo ≠ user auth) y crear la cuenta. Credenciales y detalle en memoria `config-mail-produccion-pendiente`. La config Gmail que se probó en prod ya se **revirtió** (estado limpio para no colgar los recibos con el timeout).

**Nota — consulta 2 empresas nuevas (RIF distinto):** decidida la arquitectura (dos instancias separadas + puente API de precios/traslados), **sin programar aún**; ver memoria `dos-empresas-integracion-precios-traslados`. Plan del cliente: instalar 1ra empresa el lunes 2026-07-27, luego la 2da, y al final la integración.

---

## 🗓️ Sesión 2026-08-01 — Utilidad temporal AGOSTO + Reporte de utilidad exportable + Integración total↔totalturen (4 fases)

> **OJO estado de despliegue:** el único cambio **aplicado en producción** hoy fue el ajuste de utilidad de agosto (operación de datos en la grande). El **código nuevo** (reporte de utilidad + integración) está **commiteado y pusheado a `main` pero NO desplegado**. Cada uno indica su estado abajo.

### 1) Utilidad temporal de AGOSTO en la grande — ✅ APLICADO EN PRODUCCIÓN (operación de datos, sin código)
- El cliente pidió cambiar la utilidad de **1745 productos** (marcas INGCO/JADEVER/WADFOW/PROMAKER) según `~/Downloads/utilidad-marcas-AGOSTO COSTO.xlsx`, **solo por agosto**. Nueva utilidad varía por producto (18/25/33/43/60%).
- **Método:** copia de prod grande (`trinity_db`) → local `grande_db` (PG16→PG15 dump plano), validado por el cliente en la app local, y **solo con OK** aplicado a prod por SQL directo (dry-run BEGIN..ROLLBACK, luego COMMIT). Solo se cambió `gananciaPct` (detal) + `priceDetal`; **mayor intacto**. Fórmula del sistema (brecha 15% + IVA por producto). Impacto real: 195 prod cambiaron de precio (90 bajan, 105 suben); los demás ya estaban en esa utilidad.
- **Respaldos + REVERSIÓN A FIN DE AGOSTO:** `_backup-utilidad-PROD-2026-08-01.json` (estado previo) + `_grande-prod-PREUTIL-2026-08-01.sql.gz` (dump). Script de reversión listo: `_util-agosto-restore-body.sql` (restaura `gananciaPct` previo, recalcula con costo vigente). Ver memoria `utilidad-agosto-temporal-grande`.

### 2) Reporte de utilidad exportable (Excel + PDF) — ⏳ CÓDIGO EN `main`, SIN DESPLEGAR (commit `db48e2c`)
- Botones **Excel/PDF** en `/catalog/price-adjustment` que descargan un reporte de utilidad respetando los filtros activos (categoría, subcategoría, marca, proveedor, brecha, costo min/max); sin filtros = todos.
- Backend: `products.service.utilidadReportList` (reusa `buildPriceAdjustmentWhere`, incluye existencia + costo+brecha + precio s/IVA), `products-utilidad-report.service` (xlsx 13 cols con autofiltro / PDF landscape), endpoints `GET /products/price-adjustment/report/{xlsx,pdf}`.

### 3) Integración total ↔ totalturen — ⏳ CÓDIGO EN `main`, SIN DESPLEGAR — 4 FASES COMPLETAS
> Módulo `integration` **aditivo y opt-in**: dormido sin las 5 env vars → cero efecto en eltrebol/inversiones/empresa nueva aunque reciban el código. Puente 1-a-1 por localhost (co-locadas), guard por `X-Integration-Token`, `PartnerClient` con fallo seguro (el socio caído nunca rompe nada). Spec y planes en `docs/superpowers/{specs,plans}/2026-08-01-integracion-*`.
- **Fase 1 (commits `875a022`/`72b9e9b`)** — Consulta de existencia: panel "En {socio}" en la ficha de producto (stock/precio del mismo `code` en la otra empresa). Endpoints `integration/{ping,products/lookup,partner/product/:code,status}`.
- **Fase 2 (commits `a6e80bb`/`8c8e3ef`)** — Copiar precios: `GET products/prices` (entrante), `partner/prices/{preview,apply}`; aplica el precio del socio como **precio manual** (log + re-export tienda). Página `/catalog/partner-prices` + botón condicional en Ajuste de precios.
- **Fase 3 (commit `38816c2`)** — Sync de altas: al crear un producto se **empuja async** al socio (fire-and-forget, no bloquea); `receiveUpsert` crea-si-falta por `code` (copia costo+precio, marca por nombre/categoría por code-nombre, barcode sin choque); endpoints `products/{upsert,catalog}` + `partner/sync/reconcile` (ADMIN); **cron cada 30 min** de reconciliación (red de seguridad).
- **Fase 4 (commit `33c904a`)** — Traslados bidireccionales: tabla **`PartnerTransfer`** (migración `20260801170000_partner_transfer` con `IF NOT EXISTS` + red en `deploy/fix-schema.sql`). Flujos **enviar** (push, descuenta stock) / **solicitar** / **aprobar** / **rechazar** / **recibir** con movimiento de stock + kardex (`TRANSFER_OUT/IN`, `sourceType PARTNER_TRANSFER`). Idempotente por `number` (prefijo `SELF_CODE`), cron reintenta envíos no notificados. UI `/catalog/partner-transfers` + botón "Solicitar traslado" en ficha de producto.
- **Menú (commit `e8c14d5`)** — "Precios socio" y "Traslados socio" en el sidebar (CATÁLOGO), **solo visibles si la integración está activa**.
- **Verificación:** typecheck API+web 0 errores; probado E2E en local (loopback / socio-inalcanzable contra `grande_db`): consulta, precios (preview 9241 / apply), upsert (create/exists), y los 5 flujos de traslado con efecto real de stock. Datos de prueba revertidos.
- **PARA DESPLEGAR:** `git pull` + `bash /opt/deploy-trinity.sh total` y `... totalturen` (la migración corre sola) **+ setear 5 env vars por instancia**: `PARTNER_API_URL` (total→`http://localhost:4001`, turen→`http://localhost:4000`), `PARTNER_API_TOKEN`, `INTEGRATION_TOKEN` (tokens cruzados), `PARTNER_NAME`, `SELF_CODE` (TOT/TUR). Ver memoria `dos-empresas-integracion-precios-traslados`.

### 4) Integración — refinamientos de UI, detalle de traslado, CxC/CxP y valuación — ✅ DESPLEGADO EN total/totalturen (2026-08-01)
> **Deploy 2026-08-01:** `bash /opt/deploy-trinity.sh total` y `... totalturen` en 161.35.52.221 (migración `PartnerTransfer` aplicada en ambas BD, respaldo pre-deploy en `/root/backups/predeploy-integration-*`, health OK). Las **5 env vars configuradas** en cada `apps/api/.env` (tokens cruzados openssl, localhost 4000/4001, SELF_CODE TOT/TUR). Verificado ping cruzado + bridge real total→turen. Ya aparecen "Precios socio"/"Traslados socio" en el menú de ambas. **eltrebol/inversiones NO tocadas.** El reporte de utilidad (Excel/PDF) también viajó en este deploy (aparece en total/totalturen).
- **Reporte de utilidad:** buscador con autocompletado en traslados; el reporte respeta filtros. (`db48e2c` ya arriba.)
- **Traslados — página aparte para crear** (`c6a48c5`): Enviar/Solicitar en `/catalog/partner-transfers/new` (pantalla completa con `ProductSearch`, lista de items, almacén, notas). La lista quedó con modales chicos de recibir/aprobar.
- **Proxy web configurable en runtime** (`3ab3129`): `API_PROXY_TARGET` (antes de `NEXT_PUBLIC_API_URL`), para correr varias instancias desde un mismo build.
- **Detalle de traslado** (`48fdf48`, `c887b99`): página `/catalog/partner-transfers/[id]` (endpoint `GET /integration/transfers/:key` por id o número). Muestra items/costos/totales y **acciones recibir/aprobar/rechazar**. La **fila de la lista es clickeable** al detalle. Los movimientos de traslado guardan `sourceId` y `PARTNER_TRANSFER` se agregó al mapa de orígenes → en la pestaña Movimientos del producto sale **"Ver traslado"**.
- **CxC/CxP automáticas** (`c887b99`): al **enviar/aprobar** la empresa que envía genera **Cuenta por Cobrar** contra el socio (cliente del grupo, se crea si no existe); al **recibir** la que recibe genera **Cuenta por Pagar** al socio (proveedor). Monto = costo que viaja, USD+Bs a tasa del día, enlazadas por número.
- **Valuación Costo / Costo+brecha** (`005aa59`): al enviar/aprobar se elige la base (`COST` o `COST_BREGA`, respeta `bregaApplies` + brecha global), define el `unitCost` que viaja y por ende kardex + CxC/CxP. Toggle en página nueva, detalle (aprobar) y modal de lista.
- **Fix** (`df86acb`): CxC/CxP ya no revientan (FK `createdById`) si el usuario no existe en esa BD (artefacto de la prueba local con cookie compartida entre :3000/:3001); se guarda `createdById=null`. En prod no aplica (dominios/usuarios separados) pero blinda la operación.
- **Menú lateral** (`e8c14d5`): "Precios socio" y "Traslados socio" bajo CATÁLOGO, solo visibles si la integración está activa.
- **Prueba local con datos REALES:** se clonaron de producción `total_db` y `totalturen_db` a local; se levantaron 2 instancias cruzadas (TOTAL :3000 / TOTAL TUREN :3001) desde un build único (`node dist/main` + `next start`, `API_PROXY_TARGET`), y se validaron consulta, precios (8 diffs reales), sync de altas y los 5 flujos de traslado con CxC/CxP y kardex. Copias locales: `grande_db`/`grande_db_b`/`total_db`/`totalturen_db`.
- **DECISIÓN DE ALCANCE (2026-08-01): la integración queda desplegada SOLO en total/totalturen; se observa cómo se comporta en uso real antes de considerar activarla en otros pares.** El resto de empresas (eltrebol/inversiones y futuras) tienen el código pero dormido (sin las 5 env vars). Nada que revertir para ellas.
- **DECISIÓN (Feature C — copiar precios): se mantiene como PRECIO MANUAL.** Se evaluó aplicarlo como % de ganancia (recalculado desde el costo propio) pero se descartó: con costos distintos entre empresas, un % calculado haría que el precio de venta cambie al entrar el producto a un nuevo costo; manual mantiene el mismo precio de venta pase lo que pase con el costo. (Confirmado por Diego.)

---

## 🗓️ Sesión 2026-07-31 — Fecha del recibo (`documentDate`) + Dashboard por rol (server-side) + KPIs con deep-link

> **✅ DESPLEGADO Y VERIFICADO EN LAS 4 EMPRESAS — commit `fc124e3`.** Desplegado el 2026-07-31 (noche Caracas) en grande (`inversiones`), chica (`eltrebol`/`ferre`), `total` y `totalturen`. Las 4 con HEAD `fc124e3`, PM2 `online`, health `database:ok`, `/auth/me`→401 (gate por rol vivo). **Migración `20260729180000_receipt_document_date` aplicada en las 4** + backfill sin huecos: grande 285/285, chica 75/75, total 3/3, totalturen 0/0. **Respaldo pre-deploy de las 4 BD** en `/root/backups/predeploy-documentdate-<db>-20260731-*.sql.gz` (SQL plano gzip, verificados con `gzip -t` + conteo de tablas 82/80/81/80).

### 1) `Receipt.documentDate` — fecha del recibo elegida por el usuario
- Antes el recibo solo tenía `createdAt` (día de carga). Se agregó **`documentDate` (TIMESTAMP, nullable)** = fecha del recibo que elige el usuario; en **cobro** es además la fecha de la tasa del día.
- **Schema** (`schema.prisma`) + **migración** `20260729180000_receipt_document_date` (con `IF NOT EXISTS` y **backfill** de existentes: `createdAt` → su día-calendario Caracas a medianoche UTC) + **`deploy/fix-schema.sql`** actualizado con el mismo `ALTER`/`UPDATE` como red de seguridad.
- **API**: DTO `create-receipt` acepta `date?` (`YYYY-MM-DD`, `IsDateString`, default hoy-Caracas). `receipts.service` guarda `documentDate` con `caracasDateKey`, **filtra por rango** `from/to` sobre `documentDate` con `caracasDateKey` (date-only a medianoche UTC — respeta la regla TZ) y ordena `documentDate desc, createdAt desc`. `receipt-pdf.service` imprime la fecha del recibo (`documentDate ?? createdAt`, `timeZone: 'UTC'`).
- **Web**: `receipts/new` envía `date`; `collection`/`payment`/`[id]` muestran `documentDate ?? createdAt`.

### 2) Dashboard decidido por ROL en el servidor (anti-fuga de totales)
- `dashboard/page.tsx` pasó de client component (655 líneas) a **server component** (35 líneas): lee el rol vía `/auth/me` con la cookie y **redirige antes de mandar HTML** — `SELLER`→`/dashboard/seller`, no-admin/supervisor→`/dashboard/home`, solo `ADMIN`/`SUPERVISOR` reciben el gerencial. Antes el gate era en cliente (fetch + `router.replace`), lo que dejaba una ventana de segundos donde vendedores/cajeros/auditores alcanzaban a ver el total vendido.
- El código gerencial completo se movió tal cual a **`dashboard/gerencial-client.tsx`** (archivo NUEVO — imprescindible para el build).

### 3) KPIs del dashboard con deep-link a listados filtrados
- Los KPIs ahora enlazan a listados ya filtrados. `receivables`, `sales/invoices`, `credit-debit-notes` y `reports/profit-margin` leen sus **filtros iniciales desde la URL** (`useSearchParams`: `type`/`status`/`paymentType`/`sellerId`/`from`/`to`). `dashboard.service` amplió KPIs (incluye NCV/Devoluciones por `documentDate`).
- **PDF profit-margin** (`reports-pdf.service`): pasado a **portrait** con columnas reajustadas al ancho; la página normaliza los nombres de campo que devuelve el API (`productName`/`totalProfitUsd`…) para evitar `undefined`.

---

## 🗓️ Sesión 2026-07-29 (cont.) — Existencias totalturen + sync de precios y barcodes entre empresas + rama de checkpoints estables

> **Operaciones de DATOS en producción (sin deploy de código, sin migraciones).** Todas con respaldo previo y reversibles.

### 1) Carga de existencias en `totalturen` (Excel `existencias-turen.xlsx`)
- Del Excel (863 filas: Referencia/Artículo/Existencias) se cargaron las **501 con existencia > 0** (se omitieron 362 en 0, igual que en `total`). Suma = **3695.75 uds**. Match 862/863 por `code`.
- El único sin match, `TSP2604` "CASCO ROJO 380G", era un **typo del sistema anterior** → remapeado al código real **`TSP8604`** (ya existía en el catálogo clonado).
- Método (idéntico a `total`): por cada producto `Stock` (almacén `Almacen Principal`) + `StockMovement` `ADJUSTMENT_IN` "Carga inicial", `costUsd` = costo del producto, `stockAfter` = qty. Verificado: 501 Stock + 501 movimientos, ambos suman 3695.75. Respaldo `/root/totalturen-preStock-20260729-192618.dump`.

### 2) Sincronización de precios `total` → `totalturen`
- Al revisar precios se detectó que `turen` quedó **~26% por debajo** de `total` pese a tener costo y ganancia% idénticos. **Causa:** el precio real = `costo × (1+ganancia%) × 1.16 (IVA) × BRECHA`, y la **brecha global de +35%** (factor 1.35 en 1918/1936 productos) se perdió en el clon. NO vive en costo ni ganancia%.
- **Fix correcto = ajustar la brecha en la config de la empresa** (Diego la puso a 35%), NO copiar precios a mano. Tras la brecha, `priceDetal`/`priceMayor` de turen quedaron **idénticos** a total (0 diffs en detal/mayor/costo). Sin precios manuales (`manualPrice`=0 en ambas). Memoria `totalturen-catalogo-clonado-de-total`.

### 3) Traspaso de códigos de barra `total` → `ferre` (empresa chica) por match de `code`
- `ferre` comparte ~1931 de los 1972 artículos de `total` con el **mismo `code`** (productos Total Tools). Se copiaron los barcodes de `total` donde ferre tenía `barcode` NULL: **1752 productos** llenados; ferre pasó de **522 → 2274** con barcode.
- Rename previo `TSP2604 → TSP8604` en ferre (mismo typo). Verificado antes: **0 colisiones, 0 duplicados en el lote, 0 sobrescrituras** (índice `unique` de barcode intacto). Respaldo `/root/ferre-preBarcode-20260729-235612.dump`. Memoria `ferre-total-barcodes-sync`.

### 4) Rama de checkpoints estables + tag
- Nueva rama **`versiones-estables`** (Git no admite espacios en el nombre) + tag anotado **`estable-2026-07-27`**, ambos apuntando al commit **`3d82deb`** = la versión **probada y corriendo en la nube de la GRANDE** (`inversiones`, working tree del server limpio).
- **Convención:** la rama/tags son **checkpoints de rescate** de versiones ya validadas en la nube, NO para trabajar encima. Se sigue desarrollando en `main`. Cuando se despliegue y valide una versión nueva, se mueve/crea otro tag `estable-YYYY-MM-DD`.

---

## 🗓️ Sesión 2026-07-29 — Lectura de facturas de compra con IA (OCR vía OpenRouter) + clon de catálogo total→totalturen

> **⏳ SIN DESPLEGAR (feature IA).** Construido y **validado end-to-end en local** contra la data real de `total`. Falta: deploy a la instancia `total` + agregar `OPENROUTER_*` al `.env` de prod. **Sin migraciones ni cambios de schema.** Plan completo en `docs/PLAN-LECTURA-FACTURAS-IA.md`, detalle en memoria `lectura-facturas-ia-purchase-ai`.

### 1) Feature "Cargar factura con IA" — leer factura (PDF/foto) y pre-llenar la factura de compra
- **Backend** — módulo nuevo `apps/api/src/modules/purchase-ai/`: `POST /purchases/ai/extract` `{ file (dataURI base64 img/pdf), instructions?, supplierId?, preciseModel? }`. `LlmExtractionService` llama a **OpenRouter** (`fetch`, formato OpenAI: imagen `image_url`, PDF `file/file_data`), `response_format: json_object`, **reintentos (3)** ante truncado intermitente, `max_tokens: 8000`, `normalizeDate` a YYYY-MM-DD. `PurchaseAiService`: **match por línea** (`supplierRef`/`code` acotado al proveedor → fuzzy por nombre → nuevo), sugiere proveedor por RIF/nombre, guarda el archivo en Spaces best-effort. `main.ts`: body **2mb → 15mb** (para PDFs). Registrado en `app.module.ts`.
- **Frontend** — botón **"Cargar con IA"** en `purchases/new/page.tsx` + `components/purchase-ai-import-modal.tsx` (tema oscuro): sube y **reduce la imagen en el navegador** (2000px), caja de instrucciones en lenguaje natural, toggle **"Factura difícil"** (usa modelo Pro), panel de revisión con match (auto/enlazar/crear) + **semáforo de cuadre**; "Cargar al formulario" rellena encabezado + `items` del flujo normal.
- **Modelo** vía `.env` (agnóstico): default `google/gemini-2.5-flash`; `preciseModel:true` → `google/gemini-2.5-pro`.
- **Hallazgos de la prueba real (2 facturas de total):** factura limpia → Flash casi perfecta CON códigos (~$0.002); factura densa/foto mala → Flash falla, **Pro** la lee bien (~$0.14). Los códigos que lee bien matchean directo (en `total` el `supplierRef` = `code`); los mal leídos (OCR) caen a sugerencia por nombre. Prueba end-to-end contra `total_db` local: **1 exacto + 2 sugeridos + 0 nuevos** ✓.
- **Deploy pendiente:** commit + push (hecho esta sesión), luego en `total`: agregar `OPENROUTER_BASE_URL`/`OPENROUTER_API_KEY`/`OPENROUTER_MODEL` al `.env` y `bash /opt/deploy-trinity.sh total`.

### 2) Catálogo clonado total → totalturen (sucursal)
- Se borró el seed de `totalturen` (49 prod) y se **clonó verbatim** el catálogo de `total` (1972 prod + 1134 fotos, costos/precios, categorías/marcas/proveedores; mismos ids). **Fotos compartidas** del bucket `trinity-total` en solo-lectura (`SPACES_CDN_BASE` en el `.env` de turen). Stock en 0 (pendiente Excel de existencias). En `total`/`totalturen` se backfilleó `supplierRef = code` (1972/1972). Detalle en memoria `totalturen-catalogo-clonado-de-total`.

### 3) Fix IGTF en métodos que generan CxC (Cashea/Crediagro) — total y totalturen
- **Bug de config (no código):** el IGTF se dispara por `PaymentMethod.isDivisa` (+ empresa contribuyente + caja fiscal), **no** por `createsReceivable`. En `total`/`totalturen` los métodos **Cashea** y **Crediagro** (que generan CxC) estaban en `isDivisa=true` → cobrarían IGTF indebido. En grande (`inversiones`) y chica (`eltrebol`) ya estaban en `isDivisa=false` (correcto).
- **Fix aplicado** en prod (161.35.52.221, sin deploy, aplica en vivo): `UPDATE "PaymentMethod" SET "isDivisa"=false WHERE "createsReceivable"=true AND "isDivisa"=true;` en `total_db` (2 filas) y `totalturen_db` (2 filas).
- **Impacto histórico: NINGUNO** — total tiene **0 facturas con `igtfUsd>0`** (Cashea usado 22×, Crediagro 2×, ninguno cobró IGTF; lo que se veía era la vista previa del POS). Memoria `igtf-metodos-cxc-isdivisa`.

---

## 🗓️ Sesión 2026-07-28 — Factura de compra: columna "Costo ant. $" junto a Precio USD

**✅ DESPLEGADO Y VERIFICADO SOLO EN `total` — commit `7383d48`.** El usuario solo hizo deploy en la empresa `total` (161.35.52.221, dir `/opt/total`) porque es donde se necesitaba: HEAD `7383d48`, PM2 `trinity-api-total`/`trinity-web-total` online, health `database:ok`, build fresco 07:31 (BUILD_ID `fY8titbxNTlXPLxyuQ3p7`) con el label "Costo ant. $" y `previousCostUsd` presentes en los chunks compilados de ambas páginas. **Sin migraciones, cambio 100% frontend.**

**⏳ DEPLOY PENDIENTE en las otras 3 instancias:** GRANDE (`inversiones`), CHICA (`eltrebol`) y `totalturen` — el commit ya está en `main`, solo falta correr el deploy en cada una cuando se decida:
- grande/chica: `ssh root@<ip> "cd /opt/Trinity && git pull origin main && bash deploy.sh"`
- totalturen: `ssh root@161.35.52.221 "bash /opt/deploy-trinity.sh totalturen"`

### Qué se agregó
- Nueva columna **"Costo ant. $"** en la tabla de ítems de la factura de compra, **a la derecha de "Precio USD"**, tanto en **crear** (`purchases/new/page.tsx`) como en **editar** (`purchases/[id]/edit/page.tsx`).
- Muestra el **costo actual del producto en dólares** (`product.costUsd`) — el costo *antes* de esa compra —, siempre en USD aunque la factura esté en Bs. Es de **solo lectura** (referencia para comparar contra el precio nuevo que se carga); `-` cuando aún no hay producto en la fila.
- Implementación: campo `previousCostUsd` agregado a la interface `FormItem`, poblado al seleccionar producto (búsqueda), al crear/editar producto desde el modal, y en fila vacía (0). En **editar** se toma de `item.product.costUsd` del detalle de la factura (ya venía en el `includeDetail` del `purchase-orders.service.ts` → **no hizo falta tocar backend**).
- **Sin cambios de API ni de base de datos.**

---

## 🗓️ Sesión 2026-07-27 — Retenciones IVA: monto exento + Reporte PDF de recibos + POS cédula/RIF + endurecer deploy/respaldos de total

**✅ DESPLEGADO Y VERIFICADO EN LAS 3 (4 instancias) — commit `3d82deb`.** GRANDE (`inversiones`), CHICA (`eltrebol`), `total` y `totalturen`: HEAD `3d82deb`, PM2 online, health `database:ok`, endpoint nuevo `/receipts/report/pdf` responde 401 (vivo). Sin migraciones. **Backfill del exento corrido en prod:** grande 25 líneas, chica 6 líneas (total/turen 0 retenciones → no aplica); verificado que `base + IVA + exento = total` en cada línea.

### 1) Retenciones de IVA — el monto exento ahora se refleja
- **Bug de fondo:** al crear la retención la base imponible se calculaba como `total − IVA`, lo que **metía el monto exento dentro de la base**. Como el PDF deriva el exento por resta (`total − base − IVA`), siempre daba 0.
- **Fix** (`retention-vouchers.service.ts`): base = `total − IVA − exento`, tomando el exento de la CxP (`exemptBaseBs/Usd`) o de la factura de compra (`exemptAmountBs/Usd`). Corregidos los **dos paths**: creación (`resolved`) y auto-generación desde facturas de compra (con su `select`).
- **PDF del comprobante** (`retention-vouchers-pdf.service.ts`): la columna "Compras sin der." se renombró a **"Exento"**.
- **Detalle web** (`purchases/retentions/[id]`): nueva columna **"Exento Bs"** (Total → Exento → Base imp. → IVA → % → Ret.) con su total; helper `exentoBs()`. Además se quitó el `max-w-5xl` para que la página use **todo el ancho**.
- **Backfill:** `UPDATE` idempotente (base = total − IVA − exento, todas de CxP) corrido en LOCAL (23 líneas) y en PROD: **grande 25 líneas, chica 6 líneas** — verificado con muestras. Total/turen: 0 retenciones, no aplica.

### 2) Reporte PDF de recibos (respeta los filtros de la lista)
- **Backend** (`receipts/`): `receipts.service.ts` extrae `buildWhere()` (compartido con el listado) + `reportList()` (sin paginar); nuevo `receipts-report-pdf.service.ts` (pdfkit); endpoint `GET /receipts/report/pdf` (registrado ANTES de `:id/pdf` para que 'report' no se tome como id); provider en el módulo.
- **PDF vertical** con encabezado (empresa, título, filtros aplicados, fecha, cantidad) + fila de **TOTALES** (Total USD, Bs hist.). Columnas: **N° Recibo · Cliente/Proveedor · Fecha · Estado · Tasa · Total USD · Bs hist.** (anchos ajustados al contenido; el nombre toma el espacio restante).
- **Frontend:** botón **"Reporte PDF"** en `/receipts/collection` y `/receipts/payment`, abre el PDF con los mismos filtros activos (type, status, from, to, search).

### 3) POS — cédula/RIF junto al nombre del cliente
- Se guarda el RIF del cliente (`customerRif`, poblado en los 5 caminos de selección) y en el panel de cobro de **escritorio** (bloque `RIGHT: Cart`, no el móvil) se antepone al nombre cuando el panel supera **480px**: `V-27860712 - Diego Hernandez`. Gate `isLg && checkoutWidth >= 480`. Nota: hubo un primer intento en el bloque móvil (líneas ~2120) que no se veía en escritorio; corregido al bloque real (~3506).

### 4) Infra del server de `total` (161.35.52.221) — endurecido (cambios FUERA del repo, por SSH)
- **Deploy endurecido** (`/opt/deploy-trinity.sh`): se le agregaron las defensas que ya tenía el `deploy.sh` del repo — guard de `DATABASE_URL` vacío, verificación de estado PM2 `online` (aborta si no), y health check con reintentos que **falla ruidosamente** (antes terminaba en silencio). Ya tenía: `pnpm install` incondicional, `rm tsbuildinfo`, verificar `dist/main.js`, `fix-schema.sql`, `pm2 save`. Con `set -e` un fallo aborta ANTES del `pm2 restart` → queda corriendo la versión anterior. Backup del original en `/opt/deploy-trinity.sh.bak-20260728`.
- **⚠️ Los 2 scripts de deploy NO están en git-sync:** `deploy.sh` (repo, eltrebol/inversiones) vs `/opt/deploy-trinity.sh` (server total, fuera del repo). **Todo cambio futuro en `deploy.sh` debe replicarse a mano en el de total.** (memoria `deploy-scripts-sync`).
- **Respaldos CON certificación automática** (`/root/backup-trinity.sh`, cron 3 AM, ambas BD, retención 7 días): por cada BD hace `pg_dump -Fc` y luego **certifica** restaurando el dump en una BD temporal (`cert_verify_<db>`) y verificando que trae tablas; `CERT OK/FAIL` en log + `exit 1` si falla. Gotcha resuelto: el dump vive en `/root` (`drwx------`), inaccesible para el usuario `postgres`, así que se copia a `/tmp` solo para el restore. Probado: total_db 81 tablas, totalturen_db 80 tablas. **Hallazgo:** grande/chica NO re-certifican por corrida (su cron es `pg_dump` + retención; la certificación fue manual única el 2026-07-05). Total quedó como el más robusto. Pendiente opcional: llevar la misma certificación por-corrida a grande/chica.

---

## 🗓️ Sesión 2026-07-26 — Fix vendedor en cotización POS + catálogo (2 toggles, Ref. proveedor, reporte Excel/PDF) + PDFs CxP/CxC a vertical

> **⏳ SIN DESPLEGAR.** Verificado todo en local (dev con la copia de la grande). **1 dependencia nueva en el API** (`xlsx` para el Excel del catálogo) → el `deploy.sh` la instala solo con su `pnpm install` (no hay paso manual, pero el `pnpm-lock.yaml` va commiteado). **Sin migraciones ni cambios de schema.** Bloques de la sesión: (1) fix vendedor cotización POS, (2) filtros del catálogo + fix `enableImplicitConversion`, (3) reporte del catálogo Excel/PDF, (4) PDFs de CxP/CxC a vertical.

### (1) Fix POS: al convertir a cotización no se llevaba el vendedor seleccionado manualmente (admin sin vendedor)

> Cambio 100% frontend/web. Un usuario **admin sin vendedor asignado** ahora selecciona un vendedor a mano y "convertir a cotización" **sí lo lleva**. Confirmado que **NO hay regresión** para usuarios con vendedor asignado (ver lógica abajo).

**Bug:** en el POS, `handleSaveQuotation()` (`apps/web/src/app/(dashboard)/sales/pos/page.tsx`) armaba el payload a `POST /quotations` **sin** el campo `sellerId`. El backend (`quotations.service.ts`) usa el fallback: `dto.sellerId ?? seller vinculado al userId en sesión`. Como un admin no tiene `Seller` vinculado, el vendedor quedaba en `null` aunque lo hubiera elegido en la interfaz. Solo "funcionaba" cuando el usuario ya tenía vendedor propio (porque el backend lo resolvía por su cuenta, no por lo seleccionado).

**Fix:** agregar `sellerId: selectedSellerId || undefined` al payload de `handleSaveQuotation()` — mismo patrón que ya usaban `doSaveInvoice` y `syncExistingInvoiceItems`.

**Por qué no rompe a los vendedores:** al cargar el POS, si el usuario tiene `Seller` vinculado se ejecuta `setSelectedSellerId(data.seller.id)` (línea ~496), así que `selectedSellerId` **ya arranca con su propio vendedor** → el payload manda su ID (comportamiento idéntico al previo). Para el admin sin vendedor, `selectedSellerId` queda en `null` hasta que elige uno manualmente, que es justo el caso que se arregló.

### (2) Catálogo `/catalog/products`: 2 toggles nuevos + columna "Ref. proveedor" + fix `enableImplicitConversion`

- **Toggle "Solo desactivados"** → envía `isActive=false`; **Toggle "Solo desactivados para la venta"** → envía `saleBlocked=true` (campo nuevo en `QueryProductsDto` + `if (saleBlocked) where.saleBlocked = true`).
- **Columna "Otro codigo" → "Ref. proveedor"** (muestra `product.supplierRef`, que ya venía en la respuesta).
- **BUG DE FONDO ENCONTRADO Y ARREGLADO:** el `ValidationPipe` global corre con `enableImplicitConversion: true`, que convertía el string `'false'` a booleano con `Boolean('false') = true` **antes** de que corriera el `@Transform`. Por eso "solo desactivados" (`isActive=false`) se invertía y mostraba los activos, mientras `saleBlocked=true` sí funcionaba (siempre recibe `'true'`). **Fix:** el `@Transform` de todos los booleanos de `QueryProductsDto` ahora lee el valor CRUDO del querystring (`obj[key]`) vía un helper `toBool`, no `value` (ya convertido). Verificado en vivo: `isActive=false` → 149 inactivos (antes devolvía 9214 activos).

### (3) Reporte del catálogo en Excel y PDF (respeta los filtros)

- 2 botones en el encabezado de `/catalog/products` (**Excel** y **PDF**) que arman el querystring con los filtros ACTUALES (sin paginar) y abren el endpoint por el proxy.
- Backend nuevo: `catalogReportList()` en `products.service.ts` (reusa `buildListWhere`, incluye código, ref. proveedor, nombre, categoría, marca, proveedor, **costo USD**, precio USD/mayor, precio Bs con tasa del día, stock y estado) + servicio `products-catalog-report.service.ts` (PDF con `pdfkit`, Excel con `xlsx`) + endpoints `GET /products/report/catalog/pdf` y `/products/report/catalog/xlsx`.
- El Excel se sirve como `application/octet-stream` para que el proxy del web (`api/proxy/[...path]`) lo reenvíe como binario intacto (solo trata como binario `pdf` y `octet-stream`).
- **PDF del catálogo** (por pedido del usuario): **vertical**, columnas `Código | Ref. Prov. | Nombre | Costo $ | Precio USD | Stock` (se quitaron Marca, Categoría, Estado y Precio Bs). El **Excel** sí trae todas las columnas + Costo USD.
- Verificado en vivo: PDF firma `%PDF`, XLSX firma `PK` (zip), y ambos respetan los filtros (solo desactivados → 149; bloqueados venta → 5).

### (4) PDFs de `/payables` (CxP) y `/receivables` (CxC) a vertical

- Ambos pasaron de `landscape` a `portrait`. Se recalcularon anchos/posiciones de columna para el ancho útil vertical (532px vs 712px), y se reubicaron las filas de TOTAL y (en CxC) la barra de encabezado por cliente. Los nombres largos siguen recortándose con "…".
- Verificado vía MediaBox `612x792` (= carta vertical) en ambos; responden 200 con PDF válido y respetan sus filtros (vencidas, estado, fechas).

**Pendiente:** desplegar en ambas empresas (`git pull` + `bash deploy.sh`; el `pnpm install` del script instala `xlsx`; sin migraciones).

---

## 🗓️ Sesión 2026-07-25 — Impresora fiscal: botón "Destrabar" (comando 7) + fix puerto COM que se desincronizaba + botón "Vincular impresora"

> **✅ DESPLEGADO en la GRANDE (`inversiones`) el 2026-07-25** (HEAD `87d88f6`, PM2 `trinity-api`/`trinity-web` online y estables, health API `/docs` 200, web 307; sin migraciones). **⏳ CHICA (`eltrebol`) PENDIENTE** — se despliega tras validar la máquina fiscal en la grande mañana (2026-07-26). Commits: `93c31c7` destrabar + `d7efadd` fix COM + `3528e86` vincular. Cambio 100% frontend/web (no toca schema ni migraciones → deploy seguro). **NO toca los comandos de facturación/NC** (siguen idénticos). Verificado `tsc --noEmit` OK en el web. **Las 2 empresas en prod NO necesitan re-configurar la impresora tras el deploy** — el permiso del COM vive en el navegador (por origen), no en el código.
>
> **A validar mañana en la grande (2026-07-26):** (1) vincular impresora una vez en Ajustes→Series→serie fiscal; (2) facturar normal (debe imprimir igual); (3) probar botón "Destrabar impresora" ante un trabado; (4) confirmar que NO vuelve a pedir el puerto COM en el día; (5) si sale la "alerta" desconocida, capturar texto/foto. Si todo OK → desplegar la chica.

**Problema reportado:** las facturas fiscales a veces se quedan **trabadas a mitad**; el comando 7 (anular) para reintentar **no funcionaba desde Trinity** y había que ir a "el otro sistema" (utilitario del fabricante) a destrabar y luego volver a Trinity a imprimir la original. Además una "alerta" que el usuario no reconoce.

**Diagnóstico (código + manual The Factory HKA V8.5.0):**
- **Por qué se traba:** el POS manda los comandos fiscales uno por uno; si cualquiera falla a mitad (NAK/timeout/puerto), el bucle se corta con el **documento fiscal abierto** en la impresora (status `0x61`, Tabla 7). La máquina cree que sigue facturando y no deja abrir otra.
- **Por qué el 7 no destrababa (Causa B, bug nuestro):** `sendRawFiscalCommand`/`withFiscalPrinter` hacían **antes** del 7 un `flush` + **detección de modelo con `SV`** (comando de lectura) + `waitForReady`. Con un documento abierto la HKA **rechaza el `SV`**, así que todo el setup fallaba **antes** de enviar el 7 → el 7 nunca llegaba. El utilitario del fabricante funciona porque manda el 7 crudo.
- **Causa A (por diseño de la HKA, manual Tabla 16):** si el documento ya recibió **uno o más pagos parciales**, el 7 **no anula** — la impresora "sigue totalizando". Ese caso (multi-pago trabado) requiere **cerrar** el documento, no anularlo → **queda pendiente**.
- **La "alerta":** `showFiscalCommands()` hace un `alert()` con el volcado crudo de comandos (`iR*…`, `!00000…`) en cualquier fallo fiscal. El usuario dijo que la suya es **otro** mensaje → **pendiente** de identificar (falta el texto/foto exactos).

**Implementado:**
- Nueva función **`unstickFiscalPrinter()`** (`apps/web/src/lib/fiscal-printer.ts`): refactoricé la apertura de puerto a **`openFiscalConnection()`** (sin flush/SV/waitForReady) y la reutilizo para mandar el **`7` CRUDO** — solo un `ENQ` de sincronización (siempre válido incluso con documento abierto, Tabla 6) y luego el 7; después relee S1 best-effort para confirmar que volvió a espera (`0x40/0x60`).
- Botón rojo **"Destrabar impresora"** (ícono ↺) en el detalle de la factura, **junto al naranja "Imprimir Fiscal"**, con las mismas condiciones (fiscal + por imprimir + no anulada). Pide confirmación. Flujo: **Destrabar** → luego **Imprimir Fiscal** para reenviar, sin salir a otro sistema.

**Fix adicional — el PC se "desincronizaba" y volvía a pedir el puerto COM (commit `d7efadd`):**
- **Causa:** `openFiscalConnection()` hacía **`port.forget()`** (revoca el permiso de Web Serial) a cada puerto guardado que no respondiera al `ENQ` en 2s. Como eso pasa por causas **pasajeras** (impresora ocupada imprimiendo el recibo anterior con el **DTR abajo**, puerto bloqueado un instante por otra pestaña, timeout corto), terminaba **borrando el permiso del puerto bueno** → reaparecía el diálogo de selección de COM. Era el propio Trinity el que lo borraba, no Windows/Chrome.
- **Fix:** se eliminó el `forget()` automático — un puerto que no responde **ahora** se **salta** (puede estar solo ocupado) y se reintenta la próxima vez **conservando el permiso**. Además el `ENQ` de verificación **reintenta 3× (2.5s c/u)** para no descartar una impresora ocupada.
- **Otras causas posibles a vigilar** (no las tocaba este bug): entrar a Trinity por **orígenes distintos** (los permisos Web Serial son por origen exacto: `https://…eltrebol.app` vs IP vs `http://`), limpiar datos del navegador, o reconectar el adaptador USB-serial en otro puerto.

**Botón "Vincular impresora fiscal" en la serie (commit `3528e86`):**
- Nueva función **`pairFiscalPrinter()`** (`fiscal-printer.ts`): abre el selector de puerto **una sola vez** (acción del admin, requiere gesto), **verifica con ENQ** que sea la fiscal (si eliges mal, avisa y no guarda), lee modelo+serial+RIF, guarda el serial en la serie, y **limpia (`forget`) todos los demás puertos** dejando solo el elegido.
- **Es el ÚNICO `forget()` del sistema** y solo por esta acción explícita — la operación normal nunca revoca permisos. Complementa al fix `d7efadd`: "configúralo una vez y no vuelve a pedir el COM".
- UI: botón **"Vincular / cambiar impresora"** en `/settings/series/[id]`, sobre "Comprobar impresora". Mismo botón sirve para cambiar de impresora en el futuro.
- **Aclaración Web Serial (limitación del navegador, no de Trinity):** no se puede "fijar" un COM por número desde el código; el navegador obliga a elegir con su diálogo tras un gesto del usuario. El campo `comPort` de la serie es decorativo (el navegador lo ignora); el pareo real es este permiso guardado.

**Pendiente:** (1) identificar la "alerta" real que ve el usuario; (2) recuperación del caso **multi-pago trabado** (cerrar documento en vez de anular).

---

## 🗓️ Sesión 2026-07-24 (2) — Reporte PDF de existencias + filtro "solo con existencia" en Consultar Artículos

> **✅ Desplegado en AMBAS empresas el 2026-07-24** (HEAD `17b2837`, sin migraciones, PM2 online, health 200, ruta `/products/report/pdf` responde 401). Verificado end-to-end en **local** contra la copia de la grande: los 3 variantes del PDF (todos / solo-con-existencia / con búsqueda) devuelven HTTP 200 y PDF válido; conteos cuadran con la BD (9.217 activos → 6.463 con existencia). `tsc --noEmit` OK API+web.

- **Toggle "Solo con existencia"** en `/inventory/articulos`: activado → solo artículos con **suma de stock > 0** (filtra en el **backend**, no client-side, para no romper paginación/conteos); desactivado → todos.
- **Botón "Exportar PDF"** → reporte **vertical** (Carta) con columnas **Código · Ref. Proveedor · Nombre · Existencias**, que **respeta los filtros activos** (búsqueda + toggle). El encabezado deja constancia de los filtros y el total.
- **Backend:** nuevo filtro `inStock` en `QueryProductsDto`; se refactorizó el armado del `where` de `findAll` a un helper compartido **`buildListWhere`** (sin cambiar comportamiento existente) + método **`reportList`** (sin paginar); nuevo **`ProductsReportPdfService`** (pdfkit, mismo patrón que los demás reportes) y endpoint **`GET /products/report/pdf`**.
- **Frontend:** `Toggle` + botón `Exportar PDF` (abre el endpoint vía `window.open`).

---

## 🗓️ Sesión 2026-07-24 (1) — Búsqueda libre en Recibos (cobro/pago) y Cuentas por Pagar

> **✅ Desplegado en AMBAS empresas el 2026-07-24** (commit `ae14f45`, sin migraciones). Trabajo que había quedado sin commitear de una sesión previa del día; se revisó, commiteó y desplegó.

- **Recibos (cobro y pago):** caja de búsqueda que filtra por **N° de recibo** y **nombre de cliente/proveedor** (filtro `search` con `OR` en Prisma; el filtro por `type` ya acota a cobro/pago).
- **Cuentas por Pagar (CxP):** búsqueda por **nombre de proveedor, N° de documento, N° de factura de compra y correlativos** (CXP-/FC-).
- Backend (DTO + service) + frontend (las 3 páginas con el input) commiteados juntos.

---

## 🗓️ Sesión 2026-07-23 (3) — Fixes: cotización con cantidad fraccionaria + modal de artículo en compras a paridad

> **✅ Desplegado en la GRANDE (`inversiones`) el 2026-07-23** (HEAD `fdacd25`, PM2 online, health 200). **✅ Desplegado también en la CHICA (`eltrebol`) el 2026-07-24** (commit `8ed6306`): migración `20260723150000_payroll_line_bonus` aplicada (columnas `bonusUsd`/`bonusBs`/`receiptSentAt` verificadas vía contenedor `trinity-postgres-1`, BD `trebol_db`), `nodemailer` instalado, PM2 online, health OK. **Ambas empresas a la par.** (Falta config `MAIL_*` real en cada `.env` para activar el envío de recibos.) Verificado en local: `tsc --noEmit` OK en API y web.

**1) Cotización — permitir cantidad < 1 (productos por kilo):**
- Reportado: guardar como cotización con un artículo por kilo (ej. `0.50` kg de electrodos) fallaba con `items.0.quantity must not be less than 1`.
- Causa: `create-quotation.dto.ts` tenía `@Min(1)` en `quantity`, mientras la facturación del POS usa `@Min(0.01)`.
- Fix: `QuotationItemDto.quantity` → `@Min(0.01)` (consistente con `create-invoice.dto.ts`). Es el único DTO de cotización (no hay update).

**2) Modal de artículo en la factura de compras — a paridad con la ficha del artículo:**
- Reportado: al crear/editar un artículo desde la compra, el modal no tenía todos los campos del formulario principal → los vendedores salían a la ficha del artículo para fijar el precio.
- El modal (`product-form-modal.tsx`, usado en `/purchases/new` y `/purchases/[id]/edit`) ya tenía todos los datos básicos; solo le faltaba la lógica de la pestaña **"Precios"** de la ficha:
  - **Precio de dos vías**: escribir ganancia % → precio, o escribir el **precio final (con IVA)** → deriva la ganancia (antes solo tenía vista previa de solo lectura).
  - **Precio manual** (fijar Detal/Mayor final a mano) + **Costo manual 🔒** (congelar costo ante compras/reemplazos).
  - Equivalente en Bs bajo cada precio + desglose de la fórmula.
- El backend ya aceptaba `manualCost`/`manualPrice`/`priceDetal`/`priceMayor` (create/update DTO) → cambio 100% frontend.

---

## 🗓️ Sesión 2026-07-23 (2) — Nómina: bonificación por línea + envío de recibos por correo

> **✅ Desplegado en la GRANDE (`inversiones`) el 2026-07-23** (HEAD `fdacd25`): migración `20260723150000_payroll_line_bonus` aplicada (columnas `bonusUsd`/`bonusBs`/`receiptSentAt` verificadas), `nodemailer` instalado, PM2 online, health 200. **✅ Desplegado también en la CHICA (`eltrebol`) el 2026-07-24** (commit `8ed6306`): migración `20260723150000_payroll_line_bonus` aplicada (columnas `bonusUsd`/`bonusBs`/`receiptSentAt` verificadas vía contenedor `trinity-postgres-1`, BD `trebol_db`), `nodemailer` instalado, PM2 online, health OK. **Ambas empresas a la par.** (Falta config `MAIL_*` real en cada `.env` para activar el envío de recibos.) Verificado end-to-end en local. **Correo probado en local** con App Password de prueba (`legoadh@gmail.com`, `smtp.gmail.com:465 SSL`) + envío real con PDF OK. **FALTA en la grande:** agregar `MAIL_USER`/`MAIL_PASS`/`MAIL_FROM_NAME` reales (los da el cliente) al `apps/api/.env` (`trinity_db`, BD real = `trinity_db` no `inversiones`) + reiniciar PM2; sin eso el botón "Enviar recibos" responde "correo no configurado" y el resto funciona igual.

**1) Bonificación por línea (asignación que se paga, como las HE):**
- Nuevo campo **`bonusUsd`** (snapshot del `Employee.bonusUsd` al crear/sincronizar, editable por corrida) + **`bonusBs`** (calculado = `bonusUsd × tasa`). El motor (`payroll-calc.ts`) la suma al bruto/neto.
- **Recibo PDF "con horas extra"**: muestra el concepto **"Bonificación"**. El recibo **"sin horas extra"** la excluye (igual que las HE).
- **Pantalla `/payroll/runs/[id]`**: columna editable **"Bonif. USD"** + calculada **"Bonif. Bs"**, reflejada en bruto/neto/totales.
- Verificado: bonusBs = 50×736.9339 = 36.846,70; Δneto = +36.846,70; PDF con HE 2377 bytes vs sin HE 2313 (concepto ausente). `tsc --noEmit` OK API+web.
- **PENDIENTE decisión:** la Relación PDF incluye la bonificación en su "Total" (vía bruto); decidir si se deja, se le agrega columna, o se excluye.

**2) Envío de recibos PDF por correo (nodemailer):**
- Nuevo **`MailModule` global** (`modules/mail/`) con `MailService` (SMTP configurable por env; defaults de Gmail). `isConfigured()` = hay `MAIL_USER`+`MAIL_PASS`.
- Endpoint **`POST /payroll-runs/:id/send-receipts`** (`{ includeOvertime?, lineIds? }`): recorre empleados con email, adjunta su recibo PDF, marca `receiptSentAt`, devuelve resumen `sent/noEmail/failed`. Sin config → 400 con mensaje claro.
- **Frontend**: botón **"Enviar recibos"** (modal con-HE/sin-HE + resumen) y **reenvío por fila** (icono correo + ✓ si ya se envió, tooltip con fecha).
- Verificado con cuenta **Ethereal**: `sentCount:1, noEmail:1, failed:0`, `receiptSentAt` marcado. Todo lo temporal revertido.
- **FALTA para producción**: agregar al **`apps/api/.env` del server** las variables `MAIL_USER` (correo Gmail), `MAIL_PASS` (**App Password**, requiere 2FA), `MAIL_FROM_NAME`. (Opcionales: `MAIL_HOST`/`MAIL_PORT`/`MAIL_SECURE`; por defecto Gmail 465 SSL.) Reiniciar PM2 tras editar el `.env`.

**Dependencia nueva:** `nodemailer` + `@types/nodemailer` en `apps/api` (correr `pnpm install` en el deploy).

---

## 🗓️ Sesión 2026-07-23 (1) — Retenciones en el libro de compras con su FECHA DE RECEPCIÓN (= "Fecha emisión")

> Cambios de código en `main` (**pendiente de deploy — solo código, SIN migración**). Además, corrección de datos ya aplicada en **producción grande** (con respaldo previo). Verificado en local contra la copia de la grande.

**Problema:** en el libro de compras las líneas de retención (IVA/ISLR) creadas desde una **CxP con retención inline** salían con la **fecha de la factura** en vez de su **fecha de recepción** (= `issueDate` del comprobante = "Fecha emisión" de `/purchases/retentions`). Se veían coladas en el mes de la factura en lugar de su fecha de declaración.

**Causa raíz:** `payables.service.ts` guardaba la línea del libro con `documentDate = originalDate` (fecha de la factura), mientras `entryDate`/`issueDate` sí usaban `receptionDate`. Como el libro muestra/ordena por `documentDate ?? entryDate`, la retención aparecía en la fecha de la factura.

**Arreglo por código (3 puntos):**
- `payables.service.ts` — línea de retención **IVA**: `documentDate` ahora = `receptionDate || originalDate || new Date()` (= `entryDate` = `issueDate`).
- `payables.service.ts` — línea de retención **ISLR**: igual.
- `purchase-book.service.ts` `update()`: al editar la fecha de una factura, la retención sigue la **fecha de declaración** (`entryDate`), y el `documentDate` de la retención se fija a esa fecha; editar solo el `documentDate` (display) de la factura ya **no** mueve la retención. (El path de emisión manual `retention-vouchers.service.ts` ya estaba bien: `documentDate` null → cae a `entryDate = issueDate`.)

**Datos en PRODUCCIÓN GRANDE (`inversiones`) — ya aplicado (respaldo `/root/backups/pre-retencion-fecha-libro-20260723-124351.sql.gz`):**
- `UPDATE 76` líneas de retención **IVA** + `UPDATE 2` **ISLR** → `documentDate = issueDate`. Verificado: **0 desalineadas** (IVA 85/85, ISLR 5/5).
- El mismo UPDATE se probó en **local** (copia de la grande): 76 IVA → 0 desalineadas.

**Pendiente:** desplegar el código (para que las retenciones NUEVAS nazcan con la fecha correcta; hasta entonces las nuevas desde CxP vuelven a nacer con la fecha de la factura). **Falta hacer lo mismo en la CHICA** si aplica (revisar diagnóstico allí). El comprobante **1356** (grande) sigue pendiente aparte (3 líneas con `entryDate` de declaración distinto a su `issueDate`).

---

## ✅ DESPLEGADO EN LAS 2 EMPRESAS — sesión 2026-07-21 (`main` en HEAD `e2df51c`)

Los 8 commits de la sesión **desplegados el 2026-07-21** en ambas (`git pull` + `bash deploy.sh`), con **3 migraciones aditivas** (`20260721120000`, `20260721140000`, `20260721160000`). Ambas en HEAD `e2df51c`, PM2 API+Web online, health 200, columnas verificadas (`CustomerIvaRetention.receivableId`, `PayrollRun.rateDate`, `CreditDebitNote.motivo`).

Commits: `12a8c36` retención CxC · `444ea6d` nómina fecha/tasa · `b0f40ee` POS admin/supervisor sin caja · `42fa0d1` POS teléfono+separadores · `19528cd` PDFs comisiones · `e0545cf` motivo devolución · `e669dbd` Reporte Zelle.

**Backfill retenciones CxC (ejecutado):**
- **Grande (`inversiones`):** 1 huérfana → creada **RVC-0009** (CxC `VF-CXC-26-00000001`, ADDBOX LLC, Bs 2.158,03). Idempotencia verificada.
- **Chica (`eltrebol`):** 0 líneas → no hizo falta.

**Extra (grande):** creada a mano **RVC-0010** para la CxC `VTA-CXC-26-00000001` de ADDBOX LLC (se había creado sin el checkbox de retención) — Bs 3.294,37 (75%), comprobante `20260600001528`, con su línea de libro. Se usó un script one-off que replica `createFromReceivableInTx` (ya borrado del server y de local).

**Nota:** el "Reporte Zelle" tiene la cabecera de la grande **hardcodeada** → en la CHICA también sale con los datos de la grande (es el requerimiento del cliente).

**▶ Continuamos mañana (2026-07-22).**

---

## 📌 Pendientes (actualizado 2026-07-19)

**[NUEVO 2026-08-07] Almacén "no vendible" (artículos dañados) — Opción C (a programar luego, EN PAUSA):**
- **Contexto:** `total` maneja los artículos dañados en un almacén aparte. El cliente ya creó el almacén **"Artículos dañados"** en esa empresa. Antes de usarlo hay que arreglar cómo el sistema maneja 2+ almacenes.
- **Problema de fondo (verificado en código):** el POS **suma el stock de TODOS los almacenes** para mostrar el "disponible" (`products.service.ts:415` → `SUM(s.quantity)` sin filtro de `warehouseId`; también líneas 261/279 y los `reduce` de reportes/análisis de compra), pero al facturar **descuenta SOLO del almacén default** (`invoices.service.ts:464-476` selecciona `config.defaultWarehouseId` → `isDefault` → primer activo; descuenta/crea movimiento en ese `warehouseId` en `993-1025`). O sea: meter dañados en un 2º almacén hoy los haría **contar como vendibles** (10 buenos + 2 dañados → POS muestra 12) y puede dejar el default en negativo. El kardex (`stock-movements.service.ts:304 getKardex`) trae **todos** los almacenes sin filtro (solo muestra el nombre del almacén por fila). El único módulo hoy multi-almacén de verdad es **Inventario/Stock** (tiene selector).
- **Opción elegida = C (excluir almacenes "no vendibles" del disponible, NO multi-almacén completo):**
  1. Nuevo campo en `Warehouse`, tipo `isSellable` (bool, default `true`) → migración aditiva `ADD COLUMN IF NOT EXISTS` + red en `fix-schema.sql`. "Artículos dañados" se marca `isSellable=false`. **Opt-in por dato: cero impacto para el resto de instancias.**
  2. **POS/disponible:** el `SUM` de stock del POS pasa de "todos los almacenes" a "solo almacenes vendibles" (`SUM ... JOIN Warehouse w ... WHERE w."isSellable"`). En el ejemplo mostraría **10**.
  3. **Bloqueo duro:** el backend rechaza facturar/descontar contra un almacén no vendible (blindaje además del filtro visual).
  4. **Inventario/detalle del artículo:** NO se filtra — se siguen viendo AMBOS almacenes con su existencia real (10 y 2).
  5. **Tab de movimientos (kardex):** agregar `warehouseId` opcional al endpoint (hoy solo filtra por `productId`) + en el frontend botones por almacén **generados dinámicamente** de los almacenes que tengan movimientos de ese producto (ej: Todos / Principal / Artículos Dañados) — escala solo si crean un 3er almacén.
- **Preguntas abiertas antes de programar (quedaron sin responder):**
  - ¿"No vendible" se excluye SOLO del disponible-para-vender del POS, o también de reportes de existencia / análisis de compra / valor de inventario? (Probable: el **valor de inventario contable** SÍ debe seguir contando los dañados como mercancía que se posee; el disponible-para-vender NO.)
  - **Flujo bueno→dañado:** ¿existe un "traslado entre almacenes" o se hará con 2 ajustes (OUT de principal + IN a dañados)? Definir el flujo del día a día, no solo la vista.
  - Extras opcionales: badge visual "No vendible" en Inventario; reporte simple de "qué hay en Artículos Dañados" (mermas).
- **Estado:** en fase de **brainstorming** (aplicando skill). Falta cerrar las preguntas → escribir spec en `docs/superpowers/specs/` → `writing-plans` → implementar → deploy en `total` (y disponible para todas por opt-in).

**Nómina — deploy de prueba con RRHH:**
- **✅ DESPLEGADO a la GRANDE (`inversiones`, 134.209.164.59) el 2026-07-19** (commit `aff4bc0`): módulo de nómina (Fases 0-5) + fix de sobrepago del POS (`9944790`) + Session 77 (recibo distingue origen del CxP). Verificado: 4 tablas payroll creadas (migración aplicada), PM2 `trinity-api`/`trinity-web` online. **PENDIENTE de desplegar en la CHICA (`eltrebol`, 134.209.220.233)** cuando se apruebe.
  - Para que RRHH lo vea: el rol de la cuenta necesita el módulo `payroll` habilitado (o admin `*`) en **Permisos por rol**.
  - Probar en **BORRADOR** (captura/cálculo/PDFs). **NO cerrar corridas reales** hasta confirmar la regla del neto — al cerrar se descuenta la deducción de crédito contra las CxC reales del empleado. Para probar el cierre, usar un empleado dummy.
- **⚠️ Confirmar con RRHH — regla del neto vs horas extra:** en el Excel la col "A cobrar" NO incluye las HE (van aparte); el motor calcula `neto = (salario + HE) − deducciones`. Confirmar cuál es el correcto antes de cerrar corridas reales.

**[NUEVO] Envío de recibos de nómina por correo (fast-follow, ~1 sesión, sin riesgo):**
- Al procesar/cerrar la corrida y tras chequear que todo esté bien, poder **enviar por correo a cada empleado su recibo de pago**.
- **Ya existe la parte pesada:** el recibo PDF individual (`payroll-pdf.service.ts` → `generateReceipt(id, lineId)`) y el campo `email` en la ficha del empleado (heredado de `Customer`).
- **Falta:** el proyecto NO tiene infraestructura de correo. Montar `nodemailer` + `MailService` (config por env) + endpoint `POST /:id/send-receipts` (solo si CLOSED: recorre empleados con email, adjunta su PDF, devuelve resumen enviados/sin-correo/fallidos) + botón "Enviar recibos por correo" en `/payroll/runs/[id]` (+ reenvío por fila; opcional `receiptSentAt` con mini-migración aditiva).
- **Decisión del cliente:** usarán **Gmail** por simplicidad → requiere **App Password** (necesita 2FA activada en la cuenta). El "de" saldría como la cuenta `@gmail.com`. (Alternativas $0 evaluadas: Resend free enviando desde el dominio de Namecheap, o Zoho Mail free con buzón real.) NO bloquea el deploy de prueba.

**2 cambios UI — ✅ commiteados a `main` el 2026-07-19 (entran en el próximo deploy):**
- **Guard "salir sin guardar" en edición de compras** (`purchases/[id]/edit/page.tsx`): extiende el NavGuard de la Session 76 al formulario de edición (detecta dirty por firma del payload vs. estado cargado; guarda con PATCH sin redirigir).
- **Tab "Galería" en detalle de producto** (`catalog/products/[code]/page.tsx`): tab nuevo con galería lazy (`/products/:id/images`) + lightbox.

**Backlog previo (sesiones anteriores):**
- **Fotos — scraping pausado:** PROMAKER/Belt-G/BELLOTA (marcas con más productos sin foto); la evaluación fue optimista (refs ≠ código de fábrica). Ver memoria `fotos-marcas-pendientes`.
- **Pedido online — tasa al facturar:** decisión del jefe (¿tasa del pedido o de emisión al facturar al día siguiente?). Ver memoria `pedido-online-tasa-facturacion`.
- **eltrebol (chica) — deploy pendiente:** próximo deploy trae tienda online + captura + cron tasa BCV. Ver memoria `eltrebol-deploy-pendiente-tienda-cron`.

## 🗓️ Sesión 2026-07-22 (3) — Cotizaciones: conversión en espera + vendedor + página de detalle, y clic-en-fila en maestros

> **✅ Desplegado 2026-07-22 en ambas empresas.** Verificados end-to-end en local contra la BD de la grande. **Trajo 1 migración aditiva** (`20260722180000_quotation_seller`) + red de seguridad en `deploy/fix-schema.sql`.

**Cotizaciones — conversión a factura EN ESPERA (bug bloqueante):**
- Reportado: "convertir a factura" fallaba con *"Esta caja no tiene serie configurada"* cuando el vendedor/supervisor/admin no tenía caja abierta. Causa: la conversión resolvía una caja de respaldo y exigía que tuviera serie.
- Fix (`quotations.service.ts` `convertToInvoice`): la factura nace **en espera** (`number: null`, sin serie), igual que el POS ("el número se asigna al cobrar para evitar huecos"). La caja/serie/número se fijan al cobrar. Ya no exige caja con serie.

**Cotizaciones — vendedor (`sellerId`):**
- `Quotation.sellerId` (schema + migración `20260722180000_quotation_seller` con `IF NOT EXISTS` + FK a Seller + índice; `Seller.phone` ya existía).
- Al **crear**: guarda el vendedor del usuario en sesión (o `dto.sellerId`). Al **convertir**: la factura hereda el vendedor **de la cotización** (preserva atribución para comisiones; fallback al que convierte). `create-quotation.dto.ts` acepta `sellerId?`.
- **PDF de cotización** (`quotation-pdf.service.ts`): nuevo bloque **VENDEDOR** con nombre + teléfono (para que el cliente lo contacte). `findOne` ahora incluye el vendedor.

**Cotizaciones — página de detalle + clic en fila:**
- Nueva página `quotations/[id]/page.tsx` (encabezado/estado/acciones: enviar/aprobar/rechazar/convertir/imprimir; cliente, **vendedor con teléfono**, items, totales, notas).
- El listado ahora **navega a la página** al hacer clic en la fila (tabla y tarjeta), con `stopPropagation` en los botones de acción.

**Maestros — clic en fila abre el modal existente:**
- En **vendedores** (`settings/sellers`), **empleados**, **departamentos** y **cargos** (`payroll/*`): clic en la fila abre el modal de edición (antes solo el botón de lápiz), con `cursor-pointer` y `stopPropagation` en los botones de acción para no disparar doble.

**Verificado en local:** crear cotización como vendedor → sellerId seteado; convertir → factura hereda vendedor y nace `number: null`; PDF 200; login de prueba de DAVID VILLAFAÑE (`David10`, solo local). `tsc --noEmit` OK en API y web.

**Pendiente:** ~~desplegar~~ (✅ desplegado 2026-07-22, migración incluida); opcional: selector de vendedor en el formulario de crear cotización (para admin/supervisor).

---

## 🗓️ Sesión 2026-07-22 (2) — Retenciones/libro: filtro por emisión, orden por fecha, serie no fiscal por defecto + operaciones fiscales en prod

> **✅ Desplegado 2026-07-22 en ambas empresas.** 3 cambios de código verificados en local contra la BD de la grande (endpoints en vivo). Además, varias correcciones de datos directo en producción (chica y grande) con respaldo previo cada una.

**Cambios de código (esta tanda):**
- **`retention-vouchers.service.ts` — filtro por `issueDate`** (igual que el libro): `generateRetentionTxt` (TXT SENIAT) pasó de filtrar por `line.invoiceDate` a `issueDate` del comprobante (incluye TODAS sus líneas); y la lista `findAll` de `createdAt` → `issueDate` (límites UTC de medianoche; se quitó `caracasDayStart/End`). Ahora libro/lista/TXT cuadran (50 comprobantes · 53 filas para 01–15/07 en la grande). OJO: la lista ya NO muestra PENDIENTES al filtrar por fecha (no tienen issueDate), igual que el libro.
- **`purchase-book.service.ts` — orden estricto por fecha**: se quitó el reordenamiento estilo SENIAT que pegaba cada retención debajo de su factura; ahora el libro respeta el orden cronológico por fecha mostrada (`documentDate ?? entryDate`). La retención aparece en su propia fecha de emisión.
- **`purchases/new/page.tsx` — serie NO fiscal por defecto**: al abrir /purchases/new se preselecciona la serie no fiscal (si existe; si no, cae a la fiscal). En la grande queda "Nota de entrega compras (NEC)".

**Operaciones fiscales directo en PRODUCCIÓN esta sesión (respaldo previo en `/root/backups` de cada server):**
- **Chica — retenciones de IVA:** renumerada 527→522; borrada la 523 duplicada + renumerada 528→523 (factura FEBECA 07042611 duplicada PO/payable) + `retentionNextNumber` bajado a 527; corregido monto del libro de la 523; `documentDate` de las 18 líneas de retención = `issueDate`; borrado el registro duplicado de 07042611 (el de la OC FC-00056). TXT de julio Q1 generado a mano en local (workaround previo al fix del filtro). Ver [[txt-retenciones-filtro-fecha]].
- **Grande — libro de compras:** eliminados los **18 registros que venían de facturas de compra (PO)**, dejando solo los de CxP (14 eran duplicados; 4 únicas quedaron fuera → recargar como CxP si aplica). Doble conteo quitado: base 19.623.227,69 / IVA 3.139.728,31 / total 22.870.330,64 Bs.
- **Grande — facturas NE1-26-00000100 y NE1-26-00000096:** vendedor DANIEL CEDEÑO → **EMIN KHIR** (afecta comisiones, se calculan en vivo).
- **Local:** BD local reemplazada por copia fresca de la grande de prod (dump plain SQL pg16→pg15, sin errores).

**Pendiente:** ~~desplegar estos 3 cambios~~ (✅ desplegado 2026-07-22); revisar el comprobante 1356 (grande, 4 líneas con fechas de declaración distintas en el libro); y las 4 facturas de compra únicas que salieron del libro de la grande.

---

## 🗓️ Sesión 2026-07-22 (1) — Reporte PDF de retenciones de IVA (compras) + operaciones en la grande

> **✅ Desplegado 2026-07-22 en ambas empresas.** Verificado en local contra la BD de la grande (el endpoint en vivo devuelve el PDF con HTTP 200).

**Feature: Reporte PDF del listado de retenciones** (`/purchases/retentions`)
- Nuevo botón **"Reporte PDF"** (junto a "Exportar TXT SENIAT") que genera un PDF **vertical (A4)** con el listado de comprobantes de retención de IVA y el **total retenido** ($ y Bs), conteos por estado, y proveedor+RIF con altura de fila dinámica (nombres largos no se cortan).
- **Filtra por fecha de EMISIÓN (`issueDate`)** — respeta la regla de fechas date-only del CLAUDE.md (NO ancla a Caracas). Usa el rango Desde/Hasta (y Estado) de la página.
- **API:** método `generateListReport({from,to,status})` en `retention-vouchers-pdf.service.ts` (pdfkit) + endpoint `GET /retention-vouchers/report/pdf?from&to&status` (declarado **antes** de `:id` para no colisionar).
- **Web:** handler `handleReportPdf` + botón en `retentions/page.tsx` (abre el PDF en pestaña nueva vía `/api/proxy`).
- **OJO — criterio de fecha:** el LISTADO en pantalla filtra por `createdAt`; el REPORTE PDF por `issueDate`. Con el mismo rango pueden diferir en casos borde. Pendiente decidir si se alinean.
- `tsc --noEmit` OK en API y web. Probado end-to-end (JWT firmado en local → `HTTP 200 application/pdf`, 2 págs, datos reales de la grande).

**Operaciones directas en producción GRANDE (`inversiones`) esta sesión — sin código (ver memorias):**
- **Nómina: cargados 61 empleados** desde `NOMINA INV 2026.xlsx` (sueldo/bono en **$0 a propósito**; enlazados a `Customer` por cédula: 51 existentes + 10 nuevos; se crearon 10 departamentos + 20 cargos; limpieza de datos de prueba). **Excluidos:** 4 aprendices INCES + "Luis Rueda". Cédulas resueltas: SAUL=16861625, GUILLEN=20812095, MARIA I FIGUEREDO=33349981. Respaldo previo en `/root/backups/pre-nomina-*.sql.gz`. Ver memoria `nomina-carga-grande-empleados`.
- **Caja "Caja Notas 3":** corregido el fondo de la sesión abierta (estaba en 0) → **$199 / Bs 56.500** (`openingBalanceUsd/Bs` de la `CashSession`).

---

## 🗓️ Sesión 2026-07-21 (7) — Detalle de factura: botón "Reporte Zelle" (ticket 80mm con cabecera grande hardcodeada)

> **✅ Desplegado 2026-07-22 en ambas empresas.** Solo frontend. Probado en local (idéntico al ticket normal).

- Nuevo ítem **"Reporte Zelle"** en el menú (⋯) de `/sales/invoices/[id]`: genera el **mismo ticket 80mm** que el de notas, pero **siempre disponible** (fiscal o nota, no ramifica a PDF) y con la **cabecera de la empresa grande HARDCODEADA**: `INVERSIONES EL TREBOL 2017, C.A` · RIF `J-40990760-0` · dirección `  Calle 31 con avenida 35, y 36, Acarigua 3303` (con espacios iniciales) · Telf `+58 424-5731353`. Reutiliza `printReceipt(invoice, empresaHardcodeada)` (agente térmico primero, HTML fallback).
- **Fix HTML del ticket** (`print-receipt.ts`): la dirección larga se partía en 2 líneas en el visor de print() (el HTML a 11px cabe ~40 car vs ~48 de la térmica). Ahora la línea de dirección va `white-space:nowrap` + fuente ajustada → 1 línea, idéntica a la térmica. Los 2 espacios iniciales los honra el agente (offset del centrado); en HTML centrado no afectan.

## 🗓️ Sesión 2026-07-21 (6) — Devolución de ventas (NCV): campo "Motivo" obligatorio

> **✅ Desplegado 2026-07-22 en ambas empresas.** Probado en local. Incluyó **migración aditiva** (enum + columna).

Se agregó un select **"Motivo de la devolución"** obligatorio al crear una **Nota de Crédito de Venta (NCV = devolución de ventas)**, con 4 opciones: **Asesoría, Cliente, Faltante en almacén, Producto defectuoso**.
- **Schema:** enum `SalesReturnReason` + `CreditDebitNote.motivo` (opcional en BD; obligatorio para NCV por lógica). Migración `20260721160000_note_sales_return_reason` (crea el TYPE con guard + `ADD COLUMN IF NOT EXISTS`) + red de seguridad en `fix-schema.sql`.
- **API:** `CreateNoteDto.motivo?` con `@IsEnum(SalesReturnReason)`; el service valida `type === 'NCV' && !motivo` → error y solo persiste el motivo en NCV.
- **Frontend** (`credit-debit-notes/new`): select visible solo para NCV, borde rojo si vacío, bloquea el guardado sin motivo; se envía en el body solo para NCV.
- **Pendiente opcional:** mostrar el motivo en el detalle/listado de notas y un reporte de devoluciones por motivo (por ahora solo se guarda).

## 🗓️ Sesión 2026-07-21 (5) — Reportes de comisiones (PDF): vertical, sin listado de facturas, "Vendido al grupo" en rojo

> Cambios en `main` (**sin desplegar aún**). Solo API (`reports-pdf.service.ts`, PDFKit). Probado en local.

- **PDF individual** (`/sellers/:id/commission-report/pdf`): se **quitó el listado "Facturas cobradas"** (gastaba muchas páginas, innecesario) y se pasó a **vertical** (KPIs en 2 columnas + tabla de categorías recomprimida al ancho A4 vertical).
- **PDF de todos** (`/sellers/commission-report-all/pdf`): también a **vertical**, columnas recomprimidas.
- En **ambos**, la línea **"Vendido al grupo (no comisiona)"** ahora en **rojo** (`#dc2626`) y al mismo tamaño que el resto (en el de todos subió de 7 oblicua marrón → 9 negrita roja).
- Verificado con render de prueba: orientación `MediaBox 595×842` (vertical); el individual con 12 categorías cabe en 1 página.

## 🗓️ Sesión 2026-07-21 (4) — POS: recordatorio de teléfono + separadores de miles en montos

> Cambios en `main` (**sin desplegar aún**). Solo frontend (`sales/pos/page.tsx`). Probado en local (PC y móvil).

1. **Recordatorio de teléfono al elegir cliente:** al seleccionar un cliente real (no el por defecto) **sin teléfono**, sale un aviso no bloqueante con botón **"Agregar teléfono"** que abre el modal de edición del cliente (`openEditClient`). El buscador ya devolvía `phone`. Se unificó la selección: el modal móvil "Seleccionar Cliente" asignaba el cliente inline (sin pasar por `pickCustomer`) → no avisaba; ahora ambas rutas (PC y móvil) usan `pickCustomer`. Aplica a todos los roles. **Pendiente opcional:** el reuso por match de RIF/SENIAT al crear cliente aún no dispara el aviso.
2. **Separadores de miles en montos del modal de cobrar:** el `MoneyInput` (campos editables USD/Bs) ahora formatea **en vivo** con "." de miles y "," decimal (ej. `17.859,68`), preservando el cursor; normaliza a 2 decimales al salir. Los montos de solo lectura del modal (Subtotal, IVA, IGTF, Total, Pendiente, Vuelto) usan `fmtBs` (antes `.toFixed(2)` sin agrupar). Ayuda visual para los cajeros.

## 🗓️ Sesión 2026-07-21 (3) — POS: ADMIN/SUPERVISOR entran sin caja (solo ver / cambiar precios)

> Cambios en `main` (**sin desplegar aún**). Probado en local. Sin migración (solo lógica).

**Problema:** al separar las cajas en producción (cada cajero su caja, no ve las de otros), los **ADMIN/SUPERVISOR** —que no tienen caja asignada y normalmente no cobran— quedaban **bloqueados al entrar al POS** (el modal exige caja abierta). Solo entran a ver facturas o cambiar un precio manual; no querían abrir una caja de mentira.

**Solución (opción elegida: entrar sin caja; al cobrar, elegir una caja abierta disponible):**
- **API `cash-registers` (`/available`)**: para ADMIN/SUPERVISOR devuelve **todas las cajas con sesión abierta** (no solo propias/compartidas) → pueden elegir la caja de un cajero para cobrar. El controller pasa `{id, role}`.
- **API `invoices.service` (cobro)**: ADMIN/SUPERVISOR pueden cobrar en **cualquier caja abierta** (antes exigía `openedById === user.id` en cajas no compartidas).
- **Frontend POS**: ADMIN/SUPERVISOR ya **no se les fuerza el modal** (entran como los vendedores, en modo ver/editar); `canOverridePrice` ahora incluye SUPERVISOR; al pulsar **Cobrar** sin caja se abre el **selector de cajas abiertas** (guard en `openPayModal`, cubre botón + F9); el modal de caja es **descartable** para ellos ("✕" + "Entrar sin caja").

**Sin tocar** el flujo de cajeros (siguen forzados a su caja). Backend ya protege el cobro, así que no se abre ningún hueco.

**Nota / posible fast-follow:** el botón "Facturar a crédito" sin caja aún cae al error del backend; se puede ponerle el mismo guard que a Cobrar (abrir el selector) si se pide. Y "cambiar precio directamente en la factura" se cubre en el **carrito del POS**; editar una factura ya emitida sería otro flujo.

## 🗓️ Sesión 2026-07-21 (2) — Nómina: editar fecha de la tasa + tasa en el detalle de la corrida

> Cambios en `main` (**sin desplegar aún**). Probado en local. Incluye **migración aditiva**.

**Pedido:** en `/payroll/runs/[id]` poder editar la **tasa de cambio**, porque a veces la tasa BCV se registra al día siguiente. Se pidió una **fecha editable** que, al cambiarla, traiga la tasa de ese día (fecha y tasa ambas editables).

**Solución (opción elegida: fecha de tasa aparte del período):**
- **Schema**: nuevo `PayrollRun.rateDate` (`DateTime?`, opcional). Migración `20260721140000_payroll_run_rate_date` (aditiva) + red de seguridad en `fix-schema.sql`.
- **API**: `PATCH /payroll-runs/:id` (solo BORRADOR) con `{ rateDate?, exchangeRate? }` (`UpdatePayrollRunDto`). Persiste `rateDate`+`exchangeRate` y llama `recompute()` → recalcula TODOS los Bs de las líneas + totales con la nueva tasa. Si viene solo `rateDate`, intenta resolver la tasa de ese día vía `ExchangeRate` (`caracasDateKey`); si viene `exchangeRate` explícita, manda esa.
- **Frontend**: tarjeta editable "Fecha de la tasa" + "Tasa (Bs/$)"; al cambiar la fecha hace `GET /exchange-rate/by-date` y autollena la tasa (editable después; si no hay tasa de ese día, avisa para escribirla a mano). Botón "Aplicar tasa" → PATCH y recálculo. En corridas cerradas, solo-lectura.

**Nota:** el período (Desde–Hasta) queda fijo; la fecha de tasa es un campo aparte solo para elegir de qué día tomar la tasa.

## 🗓️ Sesión 2026-07-21 — Retención de cliente desde CxC crea documento (RVC) + ajustes del Libro de Ventas

> Cambios en `main` (**sin desplegar aún**). Probado en local (restore de la grande). Incluye **migración de schema** aditiva y **backfill**.

**Bug reportado:** al crear una CxC fiscal con "Crear retención IVA" en producción, la retención **no aparecía** en `/sales/customer-retentions`.
**Causa raíz:** una sesión previa implementó la retención de CxC como un **camino aparte** que solo insertaba una línea suelta en el Libro de Ventas (`SalesBookEntry.isRetentionLine`), **sin crear el documento** `CustomerIvaRetention`. El módulo `/sales/customer-retentions` nunca se tocaba. La retención sí quedaba en el libro, pero no como documento.

**Arreglo — ahora es simétrico a la CxP (que crea su `RetentionVoucher`):**
- **Schema** (`CustomerIvaRetention`): `invoiceId` pasa a **opcional** + nuevo `receivableId` (origen: factura **o** CxC). Migración `20260721120000_customer_iva_retention_from_receivable` (aditiva, `IF NOT EXISTS`, validada en local) + red de seguridad en `deploy/fix-schema.sql`.
- **API**: nuevo `CustomerIvaRetentionsService.createFromReceivableInTx()` (crea el documento **RVC-XXXX** + su línea de libro en una sola transacción). `receivables.service.ts` reemplaza el bloque ad-hoc por esa llamada. `receivables.module.ts` importa el módulo de retenciones. `findAll` incluye `receivable` + `salesBookEntry.entryDate`.
- **Recibos** (`receipts.service.ts`): la retención de CxC ahora es **documento cruzable en el recibo de cobro** (netear al cobrar), mostrando el N° de la CxC. Los `retention.invoice?.number` ya usaban optional-chaining → no rompe con `invoice` null.
- **Frontend `/sales/customer-retentions`**: muestra retenciones de CxC (badge "CxC" cuando no hay factura).

**3 ajustes de detalle pedidos tras probar:**
1. **Fecha** en `/sales/customer-retentions` ahora = fecha del asiento del libro (`salesBookEntry.entryDate`), formateada en **UTC** para coincidir exacto con el Libro de Ventas (antes mostraba `createdAt`).
2. **Libro de Ventas** (`fiscal/libro-ventas`): en las retenciones la columna **"Número de Factura Afectada"** queda vacía (Detallado + Reporte Z, pantalla/Excel/PDF); el **Nro. Documento** de la CxC va a la columna **"Fiscal"** (vía `controlNumber`; la columna Fiscal cae a `affectedFiscalNumber || controlNumber`).
3. **N° RIF** en las líneas de libro creadas desde la CxC (línea CXC + retención) se guarda con **letra y guion** (`V-`, `J-`…).

**Backfill:** `apps/api/scripts/backfill-cxc-retentions.ts` (idempotente, dry-run por defecto; `--execute` aplica) — crea los documentos `CustomerIvaRetention` faltantes para las CxC que ya generaron retención con el camino viejo. Ojo: solo crea el documento; NO normaliza `controlNumber`/RIF de las líneas viejas del libro (esos ajustes 2/3 aplican a registros nuevos).

**Pendiente:** desplegar en las 2 empresas (el deploy corre la migración solo) y correr el backfill en cada servidor:
`cd /opt/Trinity/apps/api && npx tsx scripts/backfill-cxc-retentions.ts` (dry-run) → `--execute`.

## 🗓️ Sesión 2026-07-20 — Nómina (maestros + reportes), rol RRHH, CxP, Análisis de compra

> Todo **mergeado a `main` y pusheado** (varios merges no-ff). **✅ DESPLEGADO EN LAS 2 EMPRESAS el 2026-07-20** (grande `inversiones` 134.209.164.59 + chica `eltrebol` 134.209.220.233), ambas en HEAD `4b289d1`, PM2 API+Web online, health 200. Migraciones aplicadas y verificadas: en la grande `payroll_masters` + `role_rrhh` (backfill OK: 3 deptos/3 cargos, empleados enlazados, columnas viejas dropeadas, enum RRHH); en la chica **nómina por primera vez** (`payroll_module` + `payroll_masters` + `role_rrhh`; tablas creadas, 0 empleados, enum RRHH). **Continuamos mañana.**
>
> **Pendiente al retomar:** (1) crear usuarios rol **Recursos Humanos** en ambas; (2) en la chica, arrancar nómina desde cero (Departamentos → Cargos → Empleados → Parámetros); (3) idea planteada (sin implementar): **3 cajas de notas en la grande, una por cajero** — viable; lo único a cuidar es **una serie por caja con prefijo ÚNICO** (evitar colisión de correlativo `Invoice.number @unique`); el compartir una sola tickera física NO da problema (el printer lo decide el agente de cada PC, la nota no es fiscal). El filtro "cajero" en `/cash/ledger/entries` y `/cash/movements` es por **quien ABRIÓ la caja** (`cashSession.openedById`), no por quien cobró.

**Incidencias de datos en producción (grande) — resueltas por SQL directo:**
- **Factura VTA-26-00000407 (vendedor cambiado):** un usuario-vendedor (JOSE ARTILES) creó 3 facturas seguidas atribuidas a otro vendedor (José Alejandro). **Causa raíz:** `retakeInvoice` en el POS copiaba el `sellerId` de una factura en espera retomada y quedaba "pegado" (bypass del gate `canSelectSeller`), contaminando las siguientes ventas NUEVAS. Se corrigieron las 3 facturas + 2 históricas (Daniel Cedeño). **Fix de código:** `create()` fuerza el vendedor propio si el usuario es rol SELLER; el POS resetea `selectedSellerId` tras cobrar/guardar.
- **Retenciones IVA (grande):** se eliminaron 2 comprobantes PENDING duplicados (1395/1399 de PROARCA) y se renumeraron los reales de BRINK/EXPOIMCO a 1395/1399/1419/1420, se bajó `retentionNextNumber` a 1421 (correlativo sin huecos). Actualizado el número denormalizado en el libro de compras. Respaldo en `/root/ret-backup-*.txt`.
- **Factura NE-26-00001957 — método de pago mal (grande):** el usuario puso CASHEA dos veces; el pago de Bs 9.712,79 (ref 075678) en realidad era P.V BANCARIBE. En una transacción: cambio del `methodId` del pago, ajuste de la fila del `CashLedgerEntry` al método correcto, y **borrado de la CxC de financiamiento CASHEA** de ese pago (P.V Bancaribe no genera CxC; estaba PENDING, $0 abonado, sin `ReceivablePayment`). Sin cambios en total/IGTF/arqueo. Respaldo en `/root/fix-NE1957-pago-backup.txt`. (El endpoint seguro `updatePaymentMethods` no cubre este caso porque son métodos de distinto tipo.)

**Nómina — cargos y departamentos como MAESTROS + bonificaciones** (`feat/payroll-masters`):
- Nuevos modelos `Department` y `Position` (cargo con `defaultSalaryUsd` + `defaultBonusUsd`). `Employee`: `department`/`cargo` (texto) → `departmentId`/`positionId` (FK) + nuevo `bonusUsd`. Migración `20260720170000_payroll_masters` (aditiva, **backfill** de los textos existentes a maestros + drop de columnas viejas), red de seguridad en `fix-schema.sql`. Backend CRUD `departments`/`positions`, employees/payroll adaptados.
- Frontend: form de empleado con **selects** de depto/cargo; al elegir cargo se **autollenan** sueldo y bonificaciones (editables). Páginas maestras `/payroll/departments` y `/payroll/positions` + sidebar. **Nota:** la bonificación se guarda en el empleado pero **aún NO entra en el cálculo de la corrida** (pendiente, a definir con RRHH).

**Nómina — reportes (pedidos de RRHH)** (`feat/payroll-receipt-breakdown`):
- **Recibo individual:** cada concepto editable en su propia línea (Días trab./desc., HE diurnas/nocturnas, deducciones IVSS/FAOV/INCES/manual/crédito) — ya no agrupado.
- **Opción con/sin horas extra:** modal al generar el recibo; "sin HE" recalcula total y neto solo con salario + deducciones (las HE se pagan aparte).
- **Relación PDF reordenada:** Salario · IVSS · FAOV · Otras · **Total neto** (salario − deducciones) · HE Diurna · HE Noct. · **Total HE** · **Total** (salario + HE, sin deducciones).
- Se extrajeron `buildEngineParams` + `DEFAULT_PAYROLL_PARAM` a `payroll-calc.ts` (reusados por runs y pdf).

**Reporte de Cuentas por Pagar PDF** (`payables-pdf.service.ts`):
- Columna Documento muestra el **número real** del usuario (`documentNumber` o `purchaseOrder.supplierInvoiceNumber`), no el correlativo del sistema.
- Nombres largos ya **no se montan** sobre la columna siguiente (helper `clip` que trunca por ancho real con "…").
- Anchos de columna reajustados: más espacio a Proveedor (220→305), el resto ocupa lo necesario (posiciones calculadas).

**Nuevo rol RRHH (Recursos Humanos)** (`feat/rol-rrhh`):
- Enum `UserRole` + `RRHH` (migración `20260720190000_role_rrhh` con `ALTER TYPE ADD VALUE IF NOT EXISTS`, red de seguridad en `fix-schema.sql`). Default de permisos: `['dashboard', 'payroll']`.
- `getModulesForRole` cae al mapa por defecto (no solo `dashboard`) cuando el rol aún no tiene registro en BD → RRHH ve Nómina desde el primer login.
- Frontend: RRHH en Usuarios (crear/editar) y en Permisos por rol (color/etiqueta/orden).
- **Crédito de clientes** (`MANAGE_CUSTOMER_CREDIT`): ya era configurable por rol (toggle en Permisos por rol + enforcement en `customers.service`); ahora también aplicable a RRHH o cualquier rol.

**Nueva pantalla "Análisis de compra"** (`feat/analisis-compra`):
- `GET /products/purchase-analysis`: filtra productos por categoría/marca/proveedor y, en un período (30/60/90 días o rango), lista cada artículo con **existencia** y **total vendidas** (neto `quantity − returnedQty` de facturas PAID/PARTIAL_RETURN/RETURNED por `paidAt`, día-calendario Caracas). `onlyWithSales` filtra; por defecto lista **todos**.
- Frontend `/purchases/purchase-analysis` (sección Compras): selects de catálogo, presets de período + rango personalizado, toggle "solo con ventas", tabla + totales. Probado contra la BD local.
- **Export PDF + Excel** (`feat/analisis-compra-export`): botones en la barra de resultados que respetan el filtro aplicado. PDF en backend (`GET /products/purchase-analysis/pdf`, PDFKit, `PurchaseAnalysisPdfService`); Excel client-side con `xlsx` (ya dependencia del web) desde los datos cargados.
- **Columna "Ref. Proveedor"** (`supplierRef` del producto) agregada a la lista, el PDF y el Excel.
- **Gotcha de dev resuelto:** tras agregar el import de `xlsx` los botones no aparecían por una compilación viciada de Next → rebuild limpio (`rm -rf apps/web/.next`) + reinicio; al reiniciar el API cayó con `MODULE_NOT_FOUND` (no emitía `dist/main`) por `tsconfig.tsbuildinfo` viciado → borrar el `.tsbuildinfo` antes de arrancar (ver memoria del proyecto).

**`/sales/invoices` — ícono de impresora siempre imprime ticket 80mm** (`fix/invoices-print-thermal`):
- En la lista de facturas el ícono de impresora ya NO diferencia fiscal vs no fiscal: siempre reimprime el **ticket térmico de 80mm** (`handleReprintTicket`). Solo en esa pantalla (el PDF carta sigue disponible desde el detalle). Se eliminó `handlePrint` (PDF carta) que solo se usaba ahí.

**Otros:** todos los cambios probados en local (BD = copia de la grande); `tsc --noEmit` API+Web verde en cada paso; dev local levantado (`turbo dev`, API 4000 / Web 3000).

## 👷 Nómina — Fase 0 (rama `feature/nomina`, 2026-07-18) — Fundación de datos + motor validado

> Trabajo en rama aparte `feature/nomina` (NO tocar `main`, que queda desplegable). Plan: `docs/superpowers/plans/2026-07-17-nomina.md`.

- **Schema + migración aditiva** (`20260718100000_payroll_module`): 4 modelos nuevos `Employee` (reusa ficha `Customer` vía `customerId @unique`) · `PayrollParam` (singleton: IVSS/FAOV/INCES fijos, recargos HE, días base) · `PayrollRun` (corrida: período, tasa BCV snapshot, totales, DRAFT/CLOSED) · `PayrollRunLine` (una línea por empleado, entradas + calculados). Relación inversa `employee Employee?` en `Customer`. Espejado en `deploy/fix-schema.sql`. Migración aplicada en local + cliente Prisma regenerado + 4 tablas verificadas.
- **Motor de cálculo puro** (`apps/api/src/modules/payroll/payroll-calc.ts`): `computePayrollLine(input, params)` replica las fórmulas del Excel de RRHH (mensual/diario USD, salario Bs, valor-hora, HED×1.5 / HEN×1.3, deducciones fijas, neto = (salario+HE)−deducciones). No redondea intermedios, solo montos Bs finales.
- **Validado al centavo** contra filas reales del Excel (tasa BCV 563.29): CLEIDER (salario 28477.44, neto 28467.23), PEDRO (valor-hora 711.94, HED 1067.90, HEN 1388.28, total HED 14950.66), ANDREINA (19934.21). `TODO OK ✅` vía `apps/api/_payroll-validate.ts` (scratch, no trackeado).
- **⚠️ Regla a confirmar con RRHH:** el Excel muestra "A cobrar" (col V) SIN horas extra (aparecen aparte); el motor calcula neto = (salario+HE)−deducciones. Confirmar si el pago neto real incluye las HE o se pagan por separado. Documentado en la cabecera del motor.

**Fase 1 — Empleados (CRUD reusando `Customer`):**
- **Backend** `apps/api/src/modules/payroll/` (`PayrollModule`, registrado en `app.module`): `EmployeesController` (`/employees`, gateado por `@RequireModule('payroll')`) + `EmployeesService`. Endpoints: `POST /employees` (crea ficha nueva `Customer` con `isEmployee=true` **o** enlaza una existente, en transacción, correlativo `EMP-0001`), `GET /employees` (búsqueda por código/nombre/cargo/RIF), `GET /:id`, `PATCH /:id` (campos del empleado; la identidad se edita en la ficha Customer), `PATCH /:id/toggle-active`. Módulo `payroll` agregado a `VALID_MODULES` (role-permissions).
- **Frontend** `/payroll/employees` (CRUD por modales estilo vendedores): listado con búsqueda, alta con toggle "Cliente nuevo / Cliente existente" (buscador de clientes), campos departamento/cargo/frecuencia/sueldo base USD/banco, edición y activar/desactivar. Sección **NOMINA → Empleados** en el sidebar + etiqueta "Nómina" en Permisos por rol.
- **Verificado end-to-end** (JWT local firmado): create con ficha nueva → `EMP-0001` + `Customer.isEmployee=true`, list, edit (sueldo/cargo), toggle. Typecheck API+Web verde.

**Fase 2 — Parámetros (singleton `PayrollParam`):**
- **Backend** `PayrollParamsController` (`/payroll-params`, `@RequireModule('payroll')`) + `PayrollParamsService`: `GET` (devuelve el singleton, lo crea con defaults del schema si no existe) y `PATCH` (upsert, actualiza solo lo que venga). Registrados en `PayrollModule`.
- **Frontend** `/payroll/parameters`: form agrupado en 3 secciones — deducciones fijas de ley (IVSS/FAOV/INCES en Bs), recargos de horas extra (factor diurno/nocturno), bases de cálculo (días/mes, horas/semana). Ítem **NOMINA → Parametros** en el sidebar.
- **Verificado** (JWT): GET crea el singleton con defaults, PATCH actualiza IVSS/FAOV y persiste. Typecheck API+Web verde. Singleton reseteado en local.

**Fase 3 — Corrida (`PayrollRun`):**
- **Backend** `PayrollRunsController` (`/payroll-runs`, `@RequireModule('payroll')`) + `PayrollRunsService`. Integra el **motor de la Fase 0**: `POST` crea la corrida (snapshot de tasa BCV = la de hoy o una manual), **auto-carga los empleados activos de esa frecuencia** como líneas y recalcula; `GET` lista; `GET /:id` detalle con líneas (+empleado); `PATCH /:id/lines` (captura días/descanso/HED/HEN/deduc. USD/deduc. crédito Bs → recalcula TODO con el motor + totales); `POST /:id/sync-employees` (agrega activos que falten); `POST /:id/close` (recalcula y pasa a CLOSED); `DELETE /:id` (solo DRAFT). Correlativo `NOM-0001`. Mapeo motor: WEEKLY→52 períodos/40h, BIWEEKLY→24/80h.
- **Frontend** `/payroll/runs` (listado con modal de creación: frecuencia + rango + tasa manual opcional) y `/payroll/runs/[id]` (tabla editable: inputs por empleado + columnas calculadas + totales; botones Guardar y recalcular / Sincronizar / Cerrar; read-only si CLOSED). Ítem **NOMINA → Corridas** en el sidebar.
- **Verificado end-to-end** (JWT): corrida WEEKLY tasa 563.29 con 2 empleados reproduce los números de la Fase 0 al centavo — CLEIDER neto 28467.23, PEDRO bruto 43428.10 (HE 14950.66) neto 43417.89, totales OK, cierre CLOSED. Typecheck API+Web verde. Datos de prueba limpiados.

**Fase 4 — Recibo PDF + relación por departamento:**
- **Backend** `PayrollPdfService` (PDFKit) + endpoints en `PayrollRunsController`: `GET /:id/relation/pdf` (relación landscape agrupada por **departamento** con subtotales + total general), `GET /:id/receipts/pdf` (todos los recibos, 2 por página), `GET /:id/receipt/:lineId/pdf` (recibo individual). Encabezado con `companyName`/`rif` de `CompanyConfig`. "Otras deducciones" = total − IVSS − FAOV.
- **Frontend** `/payroll/runs/[id]`: botones **Relacion PDF** y **Recibos PDF** en el header (abren en pestaña nueva) + ícono de **recibo por fila** de empleado.
- **Verificado renderizando los PDFs reales** (leídos con visor): recibo individual (asignaciones/deducciones/neto/firmas) y relación por departamento se ven correctos, números al centavo (total asig 71.905,54, neto 69.068,67). Se corrigió un bug de ancho de la última columna de la relación (reescrito el modelo de columnas por array). Typecheck API+Web verde. Datos de prueba limpiados.

**Fase 5 — Deducción de crédito/CxC (MÓDULO COMPLETO):**
- **Backend** (`payroll-runs.service.ts`): `findOne` **adjunta la deuda CxC pendiente** de cada empleado (`employee.customerDebtUsd` = suma de saldos de sus `Receivable` PENDING/PARTIAL/OVERDUE). `close(id, userId)` ahora, dentro de la transacción, **aplica la `creditDeductionBs` de cada línea contra las CxC del empleado FIFO** (÷ tasa → USD): crea `ReceivablePayment` (sin recibo ni caja — `receiptId`/`methodId` null, ref "Nomina NOM-####") y baja `paidAmountUsd`/`status`. **Guard:** si la deducción supera la deuda, lanza error y NO cierra (rollback). No toca caja (según el alcance).
- **Frontend** `/payroll/runs/[id]`: bajo cada empleado se muestra **"Deuda CxC: $X"** con botones **todo** (descuenta el saldo completo) y **descontar…** (popover: chips 25/50/75/100% o % libre, con preview en $ y Bs, tope = deuda). El campo "Deduc. créd. Bs" sigue editable para afinar el monto exacto.
- **Verificado end-to-end** (JWT): empleado con CxC $30 → deducir $20 baja la CxC a PARTIAL ($10 restante) con `ReceivablePayment` de $20/11.265,80 Bs; deducir $50 sobre deuda $10 → error claro y corrida queda DRAFT. Typecheck API+Web verde. Datos de prueba limpiados.

**✅ MÓDULO DE NÓMINA COMPLETO (Fases 0-5)** — **mergeado a `main`** el 2026-07-19 (merge no-ff, sin conflictos; queda sobre el fix de sobrepago del POS). Pendientes en la sección **📌 Pendientes** de arriba: (1) push + deploy para prueba con RRHH; (2) confirmar la regla del neto vs horas extra; (3) [nuevo] envío de recibos por correo (fast-follow).

## 🧾 Session 77 (2026-07-18) — Recibo de pago: distinguir origen del CxP (factura de compra vs manual)

En **`/receipts/new?type=PAYMENT`**, la columna **"Tipo"** de Documentos pendientes ahora distingue el origen de cada CxP:
- **`F. Compra`** → el CxP viene de una **factura de compra** (tiene `purchaseOrder` asociada).
- **`CxP`** → **CxP manual** (gasto o cuenta por pagar creada a mano, sin orden de compra).

Backend (`receipts.service.ts` `getPendingDocuments`, rama PAYMENT): se agregó `fromPurchase: !!p.purchaseOrder` al doc del payable. Frontend (`receipts/new/page.tsx`): campo `fromPurchase?` en `PendingDoc` + label condicional en el badge. Resto de tipos (Ret. IVA/ISLR, Anticipo, notas) sin cambios; `documentType` sigue siendo `'CxP'` (no afecta signo/colores/selección). Typecheck API+Web verde, probado en local. **PENDIENTE DE DEPLOY (API+Web, ambas empresas).**

## 🧭 Session 76 (2026-07-17) — Features POS + evaluaciones (multisucursal / nómina) + plan nómina

> ✅ **DESPLEGADO a grande + chica el 2026-07-17** (hasta `ea7aeee`, con migración `intended_payment`). Todos los rótulos "PENDIENTE DE DEPLOY" de abajo **ya están en vivo**. En el deploy de la grande el build del API falló por un `.tsbuildinfo` viejo (tsc incremental no emitía con `deleteOutDir`) → arreglado a mano y de raíz en `deploy.sh` (`ea7aeee`: borra el tsbuildinfo + verifica `dist/main.js`).

**Hecho y commiteado:**
- **POS Feature 1 — USD editable en métodos Bs** (`9a395d2`): en el modal de cobro ambos campos USD y Bs son editables (el que se escribe maneja al otro con la tasa). Resuelve el caso Cashea (inicial en $, cliente paga en Bs). Solo frontend.
- **POS Feature 2 — pago previsto (Cashea/Crediagro)** (`9a395d2`): el vendedor marca el método previsto en la pre-factura (chips en vista de búsqueda móvil + carrito + escritorio); el cajero ve un pill en el drawer de pendientes y un banner al retomar/cobrar. Campo `Invoice.intendedPaymentMethodId` nullable/aditivo (migración `20260717150000` + `fix-schema.sql`). **PENDIENTE DE DEPLOY** (API+Web, ambas empresas).
- **Ops prod (grande):** eliminado ajuste `ADJ-0042` (reverso de stock + borrado, respaldo en `/root/backups/`).
- **Doc:** `docs/MULTISUCURSAL-FACTIBILIDAD.md` (`4859227`).

**Evaluaciones (sin ejecutar):**
- **Multisucursal:** factible ~11-13 sesiones; mismo RIF + precios compartidos + usuarios multi-sucursal; enfoque `branchId` nullable + flag; nubes intactas por DB separada + flag off. Ver doc.
- **Nómina básica:** ~8-10 sesiones; alcance día-a-día (sueldo indexado-USD pagado en Bs, HE + feriados, IVSS/FAOV montos fijos; SIN prestaciones/ISLR/vacaciones/cestaticket). Empleado reusa ficha `Customer` (`isEmployee` ya existe) para descontar su CxC por nómina. Se analizó el Excel real de RRHH (`nomina.xlsx`, hoja semanal, fórmulas verificadas).

**Planeado — Módulo de nómina** (plan completo en `docs/superpowers/plans/2026-07-17-nomina.md`):
- **Fase 0** — Schema (`Employee`/`PayrollParam`/`PayrollRun`/`PayrollRunLine`) + migración aditiva + **motor de cálculo (función pura) validado contra el Excel** al centavo. Detallada en el plan.
- **Fase 1** empleados (reusa `Customer`) · **2** parámetros · **3** corrida (captura días/HE/deducciones → calcula → cierra) · **4** recibo PDF + relación por depto · **5** deducción de CxC del empleado (reusa recibos).
- Regla a confirmar con RRHH: en el Excel "A cobrar" NO incluye horas extra (se muestran aparte); el motor calcula neto = (salario+HE) − deducciones.

**Fixes de código (PENDIENTE DE DEPLOY, API+Web):**
- **PDF de retención IVA** (`retention-vouchers-pdf.service.ts`): el nombre largo del proveedor (entes públicos, ej. SENCAMER) se envolvía en 3 líneas y se montaba sobre el RIF (recuadro de altura fija). Ahora `labelValue` ajusta el valor en varias líneas y devuelve la Y; el recuadro crece a la altura del más alto. Verificado renderizando el PDF real.
- **Lista `/purchases/retentions`** (`retention-vouchers.service.ts` `findAll`): ordena por **correlativo** (`number`) en vez de `createdAt` — tras renumerar quedaba revuelta. (El TXT SENIAT ya iba por `number`.)
- **`/settings/dynamic-keys`** (frontend): faltaban en `PERM_LABELS` los permisos `DELETE_SUPPLIER_ADVANCE` / `DELETE_CUSTOMER_ADVANCE` → no se podían asignar por UI (raíz del pendiente de la Session 71). Agregados.
- **Compras fiscales — sin retención automática** (`purchase-orders.service.ts` `process()`): se quitaron los 2 bloques que creaban `IvaRetention` + `RetentionVoucher` (consumían 2 correlativos por retención → origen de los saltos). Las retenciones ahora van **SOLO por CxP** (`payables` = 1 `RetentionVoucher` completo). `IvaRetention` ya no se crea en ninguna parte (queda solo de lectura). Registros existentes intactos; el libro de la factura de compra se sigue creando. Import `retention-number` removido de ese archivo.
- **Guard "salir sin guardar"** (`components/nav-guard.tsx` nuevo + `layout.tsx` + `purchases/new` + `sales/pos`): al intentar salir con una **factura de compra** o una **venta (POS)** cargada sin guardar (clic en menú/link, botón atrás, refrescar/cerrar), pregunta **Guardar y salir / Salir sin guardar / Cancelar**. "Guardar" aparca la pre-factura/compra. Reutilizable: el `NavGuardProvider` va montado en el layout (opt-in por página vía `useNavGuard().setBlocker`); intercepta clics de `<a>` a nivel documento (cubre el sidebar) + `beforeunload`; botón atrás del navegador best-effort.
- **Reporte por categoría de movimientos** (`stock-movements` service + `-pdf`): en `/inventory/movements` → "Reporte por categoría" se agregó el **monto a precio de venta** (cantidad × `priceDetal`): columna "Monto venta" por movimiento + línea de monto en el subtotal de cada categoría y en el total general.

**Ops prod (grande) — retenciones de IVA (aplicado en vivo, respaldos en `/root/backups/pre-rv*.sql.gz`):**
- **Diagnóstico de correlativos que "saltaban":** `IvaRetention` y `RetentionVoucher` son 2 tablas que modelan lo mismo y **comparten el contador** (`nextRetentionSeq` = max de ambas). En compras fiscales `process()` crea las DOS → una compra come 2 números. El camino de **CxP (`payables`) ya es de 1 sola tabla** (RetentionVoucher + libro + cruce en recibo). Decisión del cliente: **solo CxP en adelante** (no más compras fiscales) → el problema no reaparece.
- **Rellenado de huecos** (renumerando comprobante + su línea de libro juntos, en transacción): `1407→1361`, `1412→1394`, `1413→1396`, `1414→1398`, `1415→1407`. Contador bajado **1416→1412**. **Serie de comprobantes 1346–1411 continua, sin huecos.** El cruce en recibos se enlaza por id (no se rompe al renumerar).
- **Permisos:** `DELETE_SUPPLIER_ADVANCE`+`DELETE_CUSTOMER_ADVANCE` agregados a la clave dinámica "Clave Maestra" por BD (destraba borrar anticipos; el usuario borró el anticipo de PROARCA vía app).

**Local:** montada copia fresca de la grande en `trebol_db` (dump plano pg16→pg15, migración `intended_payment` + `fix-schema` aplicados) para pruebas.

**Ops prod (chica):** agregados los permisos `DELETE_SUPPLIER_ADVANCE` + `DELETE_CUSTOMER_ADVANCE` a la clave dinámica **"admi"** por BD (ya se pueden borrar anticipos desde la app; ambas empresas quedan parejas).

**Fotos — recon de scraping (PAUSADO):** se intentó arrancar por las 3 marcas "factibles" y las 3 dieron problemas → la evaluación previa fue optimista (asumió refs = código de modelo).
- **PROMAKER** (246): `promakertools.com` da connect-timeout desde esta máquina (geo/anti-bot); no se puede bajar local.
- **Belt-G** (400): tienda "Grifocentro" es **SPA Next.js** (client-render, sin API descubrible); requiere navegador real. Refs `FRE-/GRI-/COD-` = del distribuidor → match difuso por nombre.
- **BELLOTA** (170): fuentes accesibles (bellota.com, roymo, unionferretera SSR OK), pero **nuestras refs son ~1/3 códigos del distribuidor (100401, 103500BG), ~1/3 código real Bellota (104-22, 1778-20), ~1/3 otros**. El catálogo de unionferretera (130 prods de España) dio **0/170 match**.
- **Pendiente decidir:** tanteo de bellota.com para las ~49 refs con código real, o montar navegador (browser-use/cloud) para PROMAKER/Belt-G, o foto manual. `browser-use` NO está instalado en esta máquina (sin Python).

## ✅ Session 75 (cont. 2026-07-16) — Features UI (POS/despacho/caja) + fix agente + ops prod

**Código (commiteado; PENDIENTE DE DEPLOY a ambas empresas, salvo el agente que es .exe por PC):**
1. **Agente térmico v1.1.5** — las comandas se comían la Ñ/tildes: las térmicas 80mm de despacho traen `Chinese character: Yes` (tratan cada byte alto como carácter CJK de 2 bytes → se comen la Ñ **y la letra siguiente**). El agente ahora manda `FS .` (`1C 2E`, cancela modo chino) al inicio de cada ticket. Rebuild de `apps/agent/trinity-agent.exe`; hay que **reemplazar el .exe en cada PC de despacho** (no es deploy de servidor). Ver memoria `agente-tildes-modo-chino`. (commit `26b9226`)
2. **POS — descripción al ampliar la foto:** el lightbox muestra código + nombre + **descripción** (la data ya venía de `findAll`). Completa el pendiente que quedaba de la Session 75. (commit `a6a84d2`)
3. **/dispatch — filtro de estado:** "Pendientes" (PENDIENTE + PARCIAL) seleccionado por defecto / "Todas". Backend `dispatch.findAll` acepta `status=PENDIENTES` (agrupa ambos).
4. **/cash/ledger/entries:** se quitan las columnas **Origen** y **Tipo**; **Detalle** ahora es `N° doc · cliente` (como en `/cash/movements`); nueva columna **Referencia**. La lógica de resolver doc/cliente/ref se extrajo del PDF a un helper `enrichLedgerRows()` **compartido por la lista y el reporte**.

**Operaciones directas en prod (sin deploy, vía SSH — ya en vivo):**
- **Chica:** 1.932 productos de la marca **TotalTools** → sufijo `" TotalTools"` en el nombre (`searchVector` reindexado por trigger). Respaldo `backup-nombres-totaltools-*.csv`.
- **Chica:** serie fiscal **"FISCAL 2"** eliminada (estaba vacía, 0 documentos de cualquier tipo). Respaldo `backup-serie-fiscal2-*.csv`.
- **Grande:** factura **NE-26-00001083** — los cajeros cargaron mal el split de pagos; corregido a P.V BANESCO 99.98 / CASHEA 149.98 (métodos ya estaban bien), sincronizado **pago + ledger + CxC de Cashea**; total intacto (249.96). Respaldo `backup-NE1083-pagos.csv`.
- **Grande:** comanda **DSP-0009** despachada por error → revertida a PENDIENTE (borrado el `DispatchDelivery`, `quantityDelivered`→0, `completedAt`→null; `deliver()` no toca stock). Respaldo `backup-DSP0009-entrega.csv`.

**Local:** se montó la última copia de la grande en local para pruebas (dump **plain SQL**, porque el custom pg16 no restaura en el pg15 local). Gotcha del `tsconfig.tsbuildinfo` que tumba el API dev documentado en memoria `local-restore-grande-y-tsbuildinfo`.

## ✅ Session 75 (2026-07-15/16) — Backfill de fotos (grande) + migración de productos (chica)

Trabajo de datos directo sobre prod (aditivo, vía túnel SSH; **no** es deploy de código de app). Toolkit scratch en `apps/api/_*.ts` (sin trackear los que tienen rutas/creds).

**1. Backfill de fotos + descripciones a la GRANDE** (`134.209.164.59`, bucket Spaces `trinity-inversiones`):
- **INGCO 409 · WADFOW 418 · JADEVER 500 · FERCOVEN 124** → **~1.455 productos con foto** (de ~103 previos), `showInStore` activado, descripción en español.
- **Scraper TOTAL GROUP** (reusable, `--brand/--base/--dir`): INGCO/WADFOW/JADEVER se scrapean por HTML SSR (`/ve/` o `/hn/`, `productPicList` + `parameter-content`, guarda por `<title>` vacío). Lib + tests en `apps/api/_ingco-lib.ts`.
- **FERCOVEN** por su **API pública** `POST api.fercoven.com/api/web/search` (match `modelo`=`supplierRef`): galería (hasta 10 fotos/producto) + descripción + **401 códigos de barras** rellenados (EAN-13/UPC-A validados, guarda `@unique`).
- **VERT descartada** (códigos internos, no de fábrica). Faltantes (foto manual): `apps/api/_faltantes-fotos.csv` (597: INGCO 49, WADFOW 63, JADEVER 53, FERCOVEN 432).
- Flujo: scrape LOCAL (0 prod, artefacto + `review.html`) → apply a prod (Spaces + `ProductImage` + `Product`, idempotente, solo-faltantes) por túnel SSH.

**2. Migración de productos nuevos a la CHICA** (`134.209.220.233`, proveedor TotalTools):
- **1.932 productos nuevos** (TOTAL TOOLS VENEZUELA, C.A · J-40257414-2), aditivo, sin tocar los 2.407 existentes (14 refs ya existían → saltados). Fuentes Wensoft: `datos.xlsx` + `existencias.xlsx` + `precios-costos.xlsx`.
- **`code` = referencia del proveedor** (a pedido del cliente), **22 categorías nuevas** (códigos limpios HMA/AHE/INA…), precio = PVP exacto (deriva ganancia), costo/IVA/stock/brecha, marca+proveedor enlazados.
- **Kardex:** `StockMovement` de **"Carga inicial desde Wensoft"** (`ADJUSTMENT_IN`, 444 con stock>0) — ver memoria `wensoft-import-carga-inicial`. Se validó en copia local (`chica_db`) antes de subir; **backup previo** `_chica-backup-preimport.dump`.

**3. Operaciones puntuales en prod (grande):**
- **Eliminada factura fiscal `VF-26-00000345`** (PAID, no impresa) con reverso completo: stock repuesto (6), libro de ventas, libro mayor de caja, pago, print jobs, ítems — en transacción, con respaldo `_backup-VF345.json`. Deja hueco en el correlativo (asumido).
- **Vendedor de `NE-26-00001035`** cambiado a **José Alejandro Rodríguez (VEN-009)**.

**Pendientes (ver sección PENDIENTES):** validaciones POS (no facturar precio 0, no 100% descuento, mostrar descripción al ampliar foto).

## ✅ Session 71 (2026-07-13) — RESUMEN — **TODO DESPLEGADO A AMBAS EMPRESAS** (HEAD `d3794aa`)

**Tanda A** (10 commits `93cb375`..`40354e7`, sin migraciones) + **Tanda B** (5 commits `69a592b`..`e0b61f8`, con migración `20260713230000_anticipos_cruzables_receipt`) desplegadas a **grande** (`134.209.164.59`) y **chica** (`134.209.220.233`) el 2026-07-13. Verificado en ambas: API `/health` 200, PM2 online, migración `anticipos_cruzables_receipt` = OK, enums (`CUSTOMER_ADVANCE`/`SUPPLIER_ADVANCE`, 4 `DELETE_*` nuevos) y columnas `ReceiptItem.customerAdvanceId`/`supplierAdvanceId` presentes.

**Post-deploy — estado de permisos (clave dinámica activa en cada empresa):**
- ✅ `DELETE_RECEIPT_COLLECTION` + `DELETE_RECEIPT_PAYMENT` ya asignados (grande: "Clave Maestra"; chica: "admi") → **eliminar recibos procesados funciona en ambas**.
- ⏳ `DELETE_CUSTOMER_ADVANCE` + `DELETE_SUPPLIER_ADVANCE` **aún NO asignados en ninguna empresa** → **borrar anticipos todavía no funciona**. Diego los agregará mañana (2026-07-14) en `/settings/dynamic-keys` de cada empresa. Es lo ÚNICO que queda de la Session 71.

Detalle de cada cambio en los bloques de abajo (los rótulos "PENDIENTE DE DEPLOY" de la Tanda B ya están desplegados; se conservan como historia).

1. **Correlativo de retenciones auto-sanable** + validación de **factura de compra duplicada** por proveedor (`93cb375`). Fix de datos del contador ya aplicado en la grande (→1358). Ver memoria `correlativo-retencion-desync`.
2. **Tab "Negativos"** en Alertas de Inventario (existencia < 0) — con PDF/Excel (`a1c238f`).
3. **Buscador de artículos unificado** (`<ProductSearch>`: código + ref. proveedor + nombre + existencia) en ajustes/reemplazos/transferencias (`fe60018`).
4. **Aviso temprano** de factura de compra duplicada (al escribir N° / elegir proveedor) (`9d2c087`).
5. **Libro mayor de caja: reintegro por método** (no agrupado) — auditoría de los 7 servicios de caja; fix de datos de 2 reintegros en la grande (`4474da1`).
6. **Validación de CxP duplicada** por proveedor (solo contra CxP) (`17225c5`).
7. **Fix fechas de retención (UTC)** — se veían un día antes; frontend + PDF (`5ee4c28`).
8. **Recibos:** punto decimal (`MoneyInput`) + fecha de recepción en PDF de compra (`aa7d79e`); columna "Documento" muestra el **N° de documento del proveedor** en los 3 lugares (create, picker, preselect), gastos conservan su texto (`056cdc1`, `40354e7`). Fix de datos: 9 ReceiptItem de CxP recalculados en la grande.

**Fixes de datos ya aplicados en la grande** (no requieren deploy): contador de retención (1358), renumeración/consolidación de comprobantes de retención, reversa de 5 recibos de retención + borrado de 6 comprobantes, 2 reintegros del ledger por método, 9 descripciones de ReceiptItem de CxP. Respaldos en `/root/backups/`.

**Pendiente:** desplegar a la **chica** (`134.209.220.233`) — mismo `git pull + deploy.sh`, sin migración.

---

## 🐛 DESPLEGADO grande — Session 71 (2026-07-13) — correlativo retención + factura duplicada

Origen: en la **grande** no se podían procesar facturas ni crear CxP con retención. Diego creía que era por costo manual + recargo; **falso positivo**.

**Diagnóstico real (por logs del server):** el bloqueo era `PrismaClientKnownRequestError: Unique constraint failed on the fields: (number)` en `retentionVoucher.create`/`ivaRetention.create`. `IvaRetention` y `RetentionVoucher` son tablas distintas (cada una con UNIQUE sobre `number`) pero **comparten** el contador `CompanyConfig.retentionNextNumber` (formato `YYYYMM`+8díg). El contador quedó **por detrás** de un número ya emitido → regeneraba un `number` existente → colisión → rollback → contador nunca avanza (bucle). Nada que ver con costo manual/recargo (esas facturas eran fiscales de FEBECA con IVA, por eso disparaban la retención).

**Fix de datos ya aplicado en la grande (en vivo):** `retentionNextNumber = GREATEST(contador, max(IvaRetention), max(RetentionVoucher)) + 1` → quedó en **1358**. Producción destrabada al instante. Ver memoria `correlativo-retencion-desync`.

**Fix de código (por desplegar, sin migración):**
1. **Correlativo auto-sanable** — nuevo `apps/api/src/common/retention-number.ts` con `nextRetentionSeq(tx)` = `max(contador, max usado en ambas tablas)+1` + `formatRetentionNumber()`. Usado en `purchase-orders.service.ts` (bloques IvaRetention y RetentionVoucher de `process()`) y `payables.service.ts` (retención de CxP manual). Nunca vuelve a colisionar aunque el contador se desincronice.
2. **Validación de factura duplicada por proveedor** (`purchase-orders.service.ts` → `assertInvoiceNotDuplicated()` en `create()` y `update()`): si ya existe otra factura no cancelada con el mismo `supplierInvoiceNumber` + `supplierId`, lanza `BadRequestException` "Ya existe la factura N° X para este proveedor (cargada como FC-000XX)". El front la muestra en el banner rojo inline existente (sin cambios de UI). Esto evita el recargo doble que obligó a borrar FC-00027 a mano.

Typecheck API verde. **Aplica a AMBAS empresas** (mismo bug latente): tras deploy, correr el fix de datos del contador también en la chica si hiciera falta.

## 📦 DESPLEGADO grande — Session 71 (2026-07-13) — tab "Negativos" en Alertas de Inventario

Nuevo reporte/tab **Negativos** en `/inventory/alerts` para ver artículos con existencia total < 0 (sobrevendidos), aparte de Agotados/Bajo mínimo/Sin rotación/Exceso. El PDF y el Excel respetan el tab (el endpoint del PDF ya recibe `report` como parámetro).

- **Backend** `inventory-analysis.service.ts`: nueva bandera `negativo = currentStock < 0` en `alerts` (subconjunto de `agotado`, que sigue siendo `<= 0`).
- **Controller** `inventory-analysis.controller.ts`: `case 'negativos'` en `filterByReport` + doc del query param.
- **PDF** `inventory-alerts-pdf.service.ts`: título "Artículos en Negativo (Sobrevendidos)" + columna Estado muestra "Negativo".
- **Frontend** `inventory/alerts/page.tsx`: tab **Negativos** (entre Agotados y Bajo mínimo), filtro, badge rojo fuerte "Negativo", Excel y PDF por tab.
- **Decisión:** los negativos son subconjunto de agotados (un ítem en -5 sale en ambos tabs, con badge "Negativo"). El tab NO filtra servicios (igual que los otros tabs). Sin cambios de schema, sin endpoints nuevos.
- **Verificado en local** (restore de la grande) vía endpoint real: 29 negativos con la bandera correcta. En prod-live había 31 al momento de implementar. Typecheck API+web verde.

## 🔎 DESPLEGADO grande — Session 71 (2026-07-13) — buscador de artículos unificado (código + ref. prov. + nombre + existencia)

Los buscadores type-ahead de inventario mostraban campos distintos (unos categoría, otros nada). Ahora un **componente compartido** los unifica para mostrar: **código, ref. proveedor, nombre y existencia**.

- **Nuevo** `apps/web/src/components/product-search.tsx` (`<ProductSearch>`): input con debounce + dropdown. Cada fila = código (color por `accent`) + ref. proveedor + nombre + existencia. Props: `onSelect`, `warehouseId` (existencia de ese almacén; si no, total entre almacenes), `isAdded` (marca "Agregado"), `busy`, `accent`, `placeholder`. Pega a `/products?search=` (que ya devuelve `supplierRef` y `stock`).
- **Adoptado en 3 pantallas** (antes cada una tenía su buscador inline; se eliminó la duplicación):
  - `inventory/adjustments/[id]` — antes mostraba **categoría**, ahora ref. prov. + existencia del almacén del ajuste.
  - `inventory/replacements/[id]` — el `ProductPicker` quedó como envoltorio delgado (mantiene el chip de seleccionado, accent rojo/verde); existencia total.
  - `inventory/transfers/new` — ya mostraba existencia del origen; se le agregó la ref. proveedor.
- **Conteos** (`count/[id]`) se dejó como está: es una tabla con filtros/checkboxes (otra UI), no un dropdown.
- Verificado: typecheck web verde; endpoint devuelve `supplierRef` + `stock` con data real. Sin cambios de backend ni schema.

## ⚠️ DESPLEGADO grande — Session 71 (2026-07-13) — aviso TEMPRANO de factura de compra duplicada

Mejora de UX sobre la validación de factura duplicada por proveedor: antes solo saltaba al **Guardar** (el usuario cargaba toda la factura y perdía el tiempo). Ahora avisa **al elegir proveedor o escribir el N° de factura**.

- **Backend** `purchase-orders`: nuevo endpoint liviano `GET /purchases/check-duplicate?supplierId=&invoiceNumber=&excludeId=` → `{ duplicate, id, number, status }`, sin crear nada. Refactor: `findDuplicateInvoice()` compartido alimenta el chequeo Y el `assertInvoiceNotDuplicated` que sigue **bloqueando en create()/update()** (red de seguridad).
- **Frontend** `purchases/new`: `useEffect` con debounce 400ms sobre `[supplierId, supplierInvoiceNumber]` → aviso ámbar (borde + texto) bajo el campo N° factura: "Ya cargaste esta factura para este proveedor (cargada como FC-000XX)". No bloqueante (el backend igual rechaza al guardar).
- Verificado contra data local: existente → `duplicate:true` (FC-00008); inexistente → `duplicate:false`. Typecheck API+web verde. Sin cambios de schema.

## 🧾 DESPLEGADO grande — Session 71 (2026-07-13) — libro mayor de caja: reintegro por método (no agrupado)

Regla del libro mayor (`CashLedgerEntry`, tabla madre): **una fila por cada línea de pago, con su `methodId`/`isCash` reales, sin agrupar** (como `StockMovement`). Auditoría de los 7 servicios que escriben caja → el único con el bug era el **reintegro** (recibo de cobro con total negativo): en vez de una fila por método, escribía **UNA fila agrupada** con `methodId=null`, `isCash=true` y `currency='USD'` hardcodeados. Por eso no se veía "P.V BANESCO F" en el ledger.

- **Fix** `receipts.service.ts`: el loop de pagos escribe una fila `OUT` por método también para reintegro (`payment.methodId`, `isCash` real, moneda real, `sourceType='REINTEGRO'`); eliminado el bloque agrupado (ya no crea `cashMovement` ni fila única — queda igual que un recibo normal, que nunca creó `cashMovement`).
- **Fix** `cash-registers.service.ts` (backfill): reconstruye reintegros por método desde el recibo (sección 3) y **salta** los `cashMovement` de reintegro (sección 2) para no duplicar.
- **Fix** `expenses.service.ts`: al editar un gasto, sincroniza también la fila del `CashLedgerEntry` (antes solo el `cashMovement`).
- **Fix de datos (grande, ya aplicado):** RCB-0013 y RCB-0020 (los 2 reintegros con asiento agrupado en el ledger) reemplazados por filas por método; sus `cashMovement` de reintegro borrados. Los 6 reintegros viejos (sin ledger) los reconstruye el backfill corregido.
- Resto de flujos (ventas/POS incl. vuelto, recibos normales, gastos, anticipos, movimientos manuales) ya cumplían la regla. Typecheck API verde, sin cambios de schema.

## 🧾 DESPLEGADO grande — Session 71 (2026-07-13) — validación de CxP duplicada por proveedor

Réplica de la validación de factura de compra duplicada, pero para **CxP** (`Payable`) y **solo contra CxP** (a propósito: una factura de compra y una CxP pueden compartir número).
- **Backend** `payables`: `findDuplicatePayable()` (por `supplierId` + `documentNumber`, solo tabla `Payable`), assert en `create()`, y endpoint liviano `GET /payables/check-duplicate?supplierId=&documentNumber=`.
- **Frontend** `payables/new`: `useEffect` con debounce 400ms → aviso ámbar bajo "Nro. Documento" al elegir proveedor o escribir el número. Verificado contra data local. Typecheck API+web verde, sin cambios de schema.

## 🗓️ DESPLEGADO grande — Session 71 (2026-07-13) — fix fechas de retención (UTC, se veían 1 día antes)

Las fechas fiscales de retención (`issueDate` del comprobante, `invoiceDate` de la línea) se guardan a medianoche UTC (correcto), pero el `fmtDate` del frontend las formateaba con getters **locales** → en Caracas se veían **un día antes** (ej. comprobante del 01/07 se mostraba 30/06, cambiando de período fiscal). Solo display, datos intactos.
- **Fix frontend** (`purchases/retentions/page.tsx`, `[id]/page.tsx`, `new/page.tsx`): nuevo `fmtFiscalDate` que formatea desde el `YYYY-MM-DD` del ISO (sin conversión de zona), usado para issueDate/invoiceDate. `createdAt` (timestamp real) sigue en hora local con el `fmtDate` viejo.
- **PDF** `retention-vouchers-pdf.service.ts`: `fmtDate`/`fmtPeriodo` a `getUTC*` (explícito, independiente del TZ del proceso).
- **Libro de compras**: ya estaba bien (usa `fmtFiscalDate` con substring). Typecheck API+web verde.

## 🧾 DESPLEGADO grande — Session 71 (2026-07-13) — recibos (punto decimal + N° documento) + fecha recepción en PDF de compra

Tres arreglos:
1. **Punto decimal en recibos** (`receipts/new`): los inputs de monto eran `type="number"` con estado numérico → al escribir "1." se borraba el punto (y en locale es-VE el separador esperado podía ser coma). Nuevo componente `components/money-input.tsx` (texto + `inputMode="decimal"`, retiene el texto crudo, acepta coma o punto, devuelve el número). Aplicado a los 4 inputs decimales: tasa, monto del documento, y USD/Bs de cada pago.
2. **Columna "Documento" en recibos** muestra el **N° de documento del proveedor**, no el correlativo Trinity. En los **3 lugares** que arman el label (`receipts.service` `create()`, el picker `getPendingDocuments`, y el preselect de `receipts/new`), la CxP usa `documentNumber || purchaseOrder.supplierInvoiceNumber || purchaseOrder.number || description(texto libre, solo para CxP de gasto) || CxP-...`. Se agregó `supplierInvoiceNumber` al include del payable (create) y al `findOne` de payables. Revisados los otros tipos: CxC usa el N° de factura fiscal, notas y retenciones su propio N° → ya correctos; solo la CxP mostraba el N° interno. **Fix de datos (grande):** se recalcularon las descripciones de los ReceiptItem de CxP ya guardados (9 filas: "FACTURA"/"FC-000XX" → N° de documento real; los gastos conservan su texto).
3. **PDF de compra — fecha de recepción**: imprimía `receivedAt` (fecha de proceso = hoy) en vez de `receivedDate` (la que puso el usuario). Cambiado a `receivedDate || receivedAt`.

Typecheck API+web verde, sin cambios de schema.

## 🧩 PENDIENTE DE DEPLOY — Session 71 (2026-07-13) — anticipos cruzables en recibos + borrado con clave dinámica (CON MIGRACIÓN)

Feature grande. Los anticipos (de cliente y de proveedor) ahora se **cruzan en los recibos** como un crédito (igual que una nota de crédito, `sign=-1`): el saldo a favor del cliente baja lo que se cobra, y el anticipo al proveedor baja lo que se paga. Antes solo el anticipo de cliente se consumía dentro de la factura (`pm_saldo_favor`); el de proveedor no se podía usar.

- **Migración** `20260713230000_anticipos_cruzables_receipt` (aditiva, `IF NOT EXISTS`): `ReceiptItemType` += `CUSTOMER_ADVANCE`/`SUPPLIER_ADVANCE`; `DynamicKeyPerm` += `DELETE_CUSTOMER_ADVANCE`/`DELETE_SUPPLIER_ADVANCE`; `ReceiptItem` += `customerAdvanceId`/`supplierAdvanceId` (FK, ON DELETE SET NULL).
- **Backend recibos** (`receipts.service`): `create()` arma el item crédito del anticipo (clamp al saldo, Bs proporcional); `post()` lo consume (sube `paidAmount`, PARTIAL/CONSUMED) **sin tocar caja** (ya movió caja al crearse); `getPendingDocuments()` devuelve los anticipos AVAILABLE/PARTIAL como cruzables (cobro=cliente, pago=proveedor). DTO + tipos + create de ReceiptItem con los ids nuevos.
- **Borrado con clave dinámica**: endpoints `DELETE /customer-advances/:id` y `/supplier-advances/:id` — validan la clave (permiso nuevo), **bloquean si el anticipo ya se usó** (paidAmount>0), y **revierten caja+ledger** (borran el `CashLedgerEntry` por sourceId y el `CashMovement`). Módulos importan `DynamicKeysModule`.
- **Frontend**: recibos muestran los anticipos en la lista de cruzables (badge teal "Anticipo"); `/receivables` y `/payables` tienen botón borrar (solo si AVAILABLE) → `DynamicKeyModal` (modificado para pasar la clave al callback, compatible hacia atrás). 
- **Verificado**: typecheck API+web verde; migración aplicada en local; smoke-test: `getPendingDocuments` devuelve el anticipo (sign -1); DELETE bloquea consumidos (400) y rechaza clave incorrecta (401).
- **Post-deploy**: crear los permisos `DELETE_CUSTOMER_ADVANCE`/`DELETE_SUPPLIER_ADVANCE` en alguna clave dinámica activa (si no, nadie podrá borrar anticipos).

## 💱 PENDIENTE DE DEPLOY — Session 71 (2026-07-13) — diferencial cambiario por TASA (no por fecha) (`01b677a`)

Si una factura se cobra/paga a la **misma tasa** con la que se emitió, ya **no genera diferencial cambiario** (antes lo generaba siempre por decimales). Regla acordada con Diego: **solo importa la tasa, no la fecha** — si aunque sea un documento del recibo tiene tasa distinta a la del recibo, ese sí genera diferencial; los de igual tasa, no.

- **Backend** `receipts.service`: nuevo helper `bsToday(amountUsd, historicBs, docRate, effectiveRate)` — si `|docRate - effectiveRate| < 0.0001` devuelve el **Bs histórico** (diferencial 0 exacto), si no, `amountUsd * effectiveRate`. Aplicado a las 9 rutas de `amountBsToday` (RECEIVABLE, PAYABLE, notas, retenciones, anticipos). El diferencial sigue siendo `Σ amountBsToday − Σ amountBsHistoric`.
- **Verificado**: misma tasa → diferencial 0; tasa distinta (700 vs doc) → diferencial −1067.28. Typecheck API verde, sin migración.

## 🗓️ PENDIENTE DE DEPLOY — Session 71 (2026-07-13) — recibo de pago con selector de fecha + tasa del día (`36db119`)

El **recibo de pago** ahora deja **cambiar la fecha** y con ella trae la **tasa de ese día** (igual que el recibo de cobro, que ya lo tenía). Al cambiar la fecha se recalculan los Bs de hoy y el diferencial. Typecheck API+web verde, sin migración.

## 🗑️ PENDIENTE DE DEPLOY — Session 71 (2026-07-13) — eliminar recibo PROCESADO con clave dinámica (revierte los documentos) (`885b2af`, `e0b61f8`)

`/settings/dynamic-keys` tenía los permisos `DELETE_RECEIPT_COLLECTION`/`DELETE_RECEIPT_PAYMENT` pero **no estaban implementados**. Ahora se puede **eliminar un recibo ya POSTED** y deja los documentos exactamente como estaban.

- **Backend** `receipts.service.remove(id, dynamicKey?)`: si el recibo está POSTED, **valida la clave dinámica** (permiso según tipo) y **revierte todo en una transacción**: CxC/CxP (recalcula el pagado desde los pagos que quedan → PENDING/PARTIAL/PAID, tocando **solo** lo de ese recibo), notas (paidAmount + `appliedAt`), retenciones (`appliedAt`), anticipos (paidAmount/status → AVAILABLE/PARTIAL), borra las filas del libro mayor (`CashLedgerEntry` por `sourceId`) + el `CashMovement` de reintegro legacy, y borra el recibo/pagos/items. Si está DRAFT, borrado simple sin clave. Controller pasa `dynamicKey`; módulo importa `DynamicKeysModule`.
- **Frontend** detalle del recibo: botón **"Eliminar"** en recibos POSTED → `DynamicKeyModal`; tras borrar redirige a `/receipts/collection` o `/receipts/payment` según el tipo (la ruta `/receipts` no existe).
- **Sin migración** (los permisos ya estaban en el enum). **Verificado e2e**: posteé recibo de pago → CxP a PAID → DELETE con clave → CxP volvió a su estado previo exacto (respetando otros pagos) + ledger limpio. Typecheck API+web verde.
- **Post-deploy**: asignar `DELETE_RECEIPT_COLLECTION`/`DELETE_RECEIPT_PAYMENT` a alguna clave dinámica activa.

## ✅ DESPLEGADO — Session 70 (2026-07-12) — AMBAS empresas (HEAD `0f10217`)

Deploy completado a grande (`134.209.164.59`) y chica (`134.209.220.233`). Contenido:

1. `57f145e` — fix timezone: KPIs Devoluciones/Gastos del dashboard salían en 0 (`documentDate`/`Expense.date` a medianoche UTC).
2. `b3f8c39` — Resumen PDF del libro mayor de caja (solo neto por método).
3. `bec2bb4` — **Nota de crédito = copia fiel de la factura** (precio base + descuento + IVA + tasa original). Migración `20260712170000_creditnoteitem_discountpct` aplicada por `deploy.sh`.
4. `e3bf08f` — Reporte PDF de Cuentas por Cobrar agrupado por cliente.
5. `9409de2` — fix KPIs Cashea/Crediagro en 0 + `/receivables/platforms` vacío (case-insensitive).
6. `0f10217` — **Fix libro mayor: editar el método de un pago no movía la fila del `CashLedgerEntry`** → el reporte por método quedaba desincronizado (el pago aparecía bajo el método viejo). `updatePaymentMethods` ahora mueve también la fila del ledger en la misma transacción (`sameType` garantiza que `isCash`/`isDivisa` no cambian → solo se mueve el `methodId`). Descubierto por Diego comparando `/cash/movements` vs `/cash/ledger/entries` (grande: VTA-098/099/100). Ver memoria `ledger-sync-metodo-editado`.
7. `0f10217` — **`/cash/movements` y `/cash/ledger/entries` abren con la fecha de HOY** por defecto (helper `todayStr()` con hora local del navegador; "Limpiar" restablece a hoy).

**Post-deploy ejecutados:**
- ✅ Backfill idempotente del dashboard (`documentDate`/`Expense.date` + 4h donde `::time='00:00:00'`): **grande** 2 NCV + 0 gastos; **chica** 0 + 0.
- ✅ Reparación de filas del ledger desincronizadas por método editado: **grande** `UPDATE 3` (reales); **chica** el `UPDATE 2` fue un swap inofensivo (2 pagos de igual monto/distinto método en NE-26-00000720 → falso positivo del match por monto). **Verificación robusta por multiset de métodos (ledger vs pagos): 0 descuadres reales en AMBAS.** Detalle y query correcta en memoria `ledger-sync-metodo-editado`.

**Aún pendiente (no bloqueante):**
- **Prueba física** de la NC en la máquina fiscal (que la HKA acepte `d{iva}` + `p-{desc}` y quede como espejo de la factura).
- Prueba visual del **Resumen PDF** del libro mayor en la UI.
- Verificar la migración `discountPct` aplicada (`\d "CreditDebitNoteItem"`) — opcional, el deploy no reportó error.
- **Revisar si el mismo hueco existe al editar el método en recibos de cobro/pago** (mismo patrón que el fix del ledger, otro flujo). Retomar mañana.

## 🐛 Fix: KPIs de Cashea/Crediagro en 0 y /receivables/platforms vacío (mayúsculas) — 2026-07-12 (Session 70)

Los KPIs "Cashea/Crediagro pendiente" en `/receivables` salían en 0 y la página `/receivables/platforms` no listaba nada, aunque hay 168 CxC de CASHEA ($10.356) y 3 de CREDIAGRO PENDIENTES. Causa: **desajuste de mayúsculas**. El `platformName` de la CxC = nombre del método de pago (`'CASHEA'`/`'CREDIAGRO'` en mayúsculas), pero el frontend comparaba contra `'Cashea'`/`'Crediagro'` (capitalizado) → `.find()` fallaba y el filtro del listado (`platformName=Cashea`) no matcheaba nada.

- **Backend** (`receivables.service.buildWhere`): filtro `platformName` ahora **case-insensitive** (`{ equals, mode: 'insensitive' }`) → el listado de `/platforms` con `platformName=Cashea` matchea `CASHEA`. Verificado: 168 / 3.
- **Frontend** `/receivables`: los KPIs matchean `byPlatform` con `.toLowerCase().includes('cashea'|'crediagro')`.
- **Frontend** `/receivables/platforms`: el bucketeo del summary a las pestañas Cashea/Crediagro también es case-insensitive.
- El API `/receivables/summary` ya devolvía bien `byPlatform` (CASHEA/CREDIAGRO); era solo el consumo en el front + el filtro. Typecheck API+web verde.

## 🧾 Reporte PDF de Cuentas por Cobrar AGRUPADO POR CLIENTE — 2026-07-12 (Session 70)

`GET /receivables/report/pdf` ahora agrupa por cliente para ubicar las cuentas más fácil. Cada cliente es un **encabezado de grupo** (barra con nombre + RIF + N° de docs + subtotal Monto/Saldo); debajo, sus documentos ordenados por vencimiento (Documento · Vence · Monto · Saldo · Estado). Grupos ordenados alfabéticamente; total global al pie con conteo de clientes. Respeta los mismos filtros (vencidas, próximas a vencer, estado, tipo, fechas). En page-break se repite la barra del cliente ("— cont.") y el encabezado de columnas. Probado con data real de la grande (213 CxC en 16 clientes → PDF válido). Typecheck API verde.

## 🧾 Nota de crédito = COPIA FIEL de la factura (precio, descuento, IVA y tasa) — 2026-07-12 (Session 70)

Rework de fondo de la devolución (reemplaza el fix intermedio de más abajo). Problema real: la NC **reconstruía** los montos desde la base sumando el IVA, mientras la factura parte del precio con IVA y lo quita → generaba **diferencias de decimales**; y fiscalmente no quedaba como espejo de la factura. Ahora la NC **copia la línea de la factura**:

- **Backend** (`credit-debit-notes.service`, NCV/NDV mercancía): la línea usa el **precio BASE** y el **descuento** de la factura; IVA y total se derivan del subtotal **sin redondear** (igual que la factura) y se redondea al final → sin deriva de decimales. **Tasa = la ORIGINAL de la factura** (`invoice.exchangeRate`), no la del día de la devolución → los Bs son espejo exacto (libro de ventas y máquina fiscal), y ya no falla si no hay tasa cargada para el día.
- **Schema:** `CreditDebitNoteItem.discountPct` (migración `20260712170000_creditnoteitem_discountpct`, aditiva `IF NOT EXISTS` + `fix-schema.sql`).
- **Máquina fiscal** (`lib/fiscal-printer.ts`): manda el **precio base + `p-{descuento}`** tras la línea `d{iva}` — idéntico a la factura (Diego confirmó que la HKA acepta `p-` en la devolución). Antes mandaba el precio ya descontado sin `p-`.
- **PDF de la nota:** muestra el descuento junto al nombre (P.Unit base + desc → Total neto), como la factura.
- **Verificado en local con data real de la grande:** devolución total (GENERAL) calza **al céntimo en Bs** con la factura (ej. BOTAS: totalBs 10825.96 = 10825.96; tasa 721.3456; `unitPriceBs` 11665.9 idéntico; fiscal `d1…11665.90 + p-2000`); parcial (1 de 3) y exento (IVA 0) correctos. Typecheck API+web verde.
- **Notas viejas:** se dejan como están (decisión de Diego). **Pendiente:** desplegar (migración + código) a ambas empresas.

## 🐛 Fix: la devolución ignoraba el descuento del artículo (reembolsaba de más) — 2026-07-12 (Session 70)
> ⬆️ SUPERADO por el rework de arriba (NC = copia fiel). Se conserva como historia.

Al devolver un artículo, la nota de crédito reembolsaba el **precio pleno**, ignorando el `discountPct` que tenía la línea en la venta. Caso real (nota NE-NC-26-00000011, grande): taladro con 19.95% de descuento → el cliente pagó **$55.15** pero la nota devolvió **$68.89** ($13.74 de más). Causa: se usaba `unitPriceWithoutIva` (precio base **sin descuento**) sin aplicar `× (1 − discountPct/100)`.

- **Fix backend** (`credit-debit-notes.service`, rama MERCHANDISE NCV/NDV): `unitPriceUsd = round2(base × (1 − discountPct/100))` = lo que el cliente pagó. Subtotal/IVA/totales y el `CreditDebitNoteItem` se derivan de ahí (queda consistente; el item guarda el precio neto).
- **Fix frontend** (`credit-debit-notes/new`): mismo `× (1 − discountPct/100)` en la vista previa (`merchandiseTotal`) y en el total por fila; se agregó `discountPct` a la interfaz `ReturnItem` (el dato ya venía del API).
- **Decisión (Diego):** las notas viejas mal calculadas se **dejan como están** (ya se acreditaron; solo se corrige de aquí en adelante).
- **Verificado en runtime** (local): ítem base $5.06 + 20% desc. → devolución `unitPriceUsd 4.05 / total $4.70` (sin el fix daba $5.87). Typecheck API+web verde.

## 🧾 Resumen PDF del libro mayor de caja (solo neto por método) — 2026-07-12 (Session 70)

Segundo PDF del libro mayor, hermano del detallado que ya existía: NO lista cada movimiento, solo el **neto por método de pago** (ingresos − egresos = lo que debe haber en ese método, para el cuadre) + el neto de efectivo de gaveta. Mismo patrón/estilo que el detallado y misma fuente de datos.

- **Backend** (`cash-session-pdf.service`): `generateLedgerSummaryReport(filters)` reutiliza `getLedgerEntriesForReport` (misma data/filtros que el detallado), agrupa las filas por método (ingresos/egresos/neto USD+Bs) y las pinta en una tabla de una fila por método (Método · Movs · Ingresos $ · Egresos $ · Neto $ · Neto Bs) + cuadro-resumen arriba + barra de total global. A4 vertical. Endpoint `GET /cash/ledger-entries-summary` (mismos query params que `ledger-entries-report`).
- **Frontend** (`/cash/ledger/entries`): botón **"Resumen"** (icono FileBarChart2) junto a "Reporte detallado"; ambos comparten el helper `reportParams()` y respetan todos los filtros de la pantalla.
- Typecheck API + web verde. Pendiente: prueba visual en la UI tras deploy.

## 🐛 Fix timezone: KPIs de Devoluciones y Gastos del dashboard salían en 0 — 2026-07-12 (Session 70)

Diego reportó que el dashboard marcaba **0 devoluciones** aunque el 11-jul se hicieron 7 (empresa grande). **Mismo bug de timezone que el de la tasa (arreglado el 11-jul), pero en otro consumidor.** Causa raíz común: `const docDate = new Date(dto.date)` — el front manda `dto.date` como `'YYYY-MM-DD'`; `new Date()` lo vuelve **medianoche UTC = 8 PM Caracas del día anterior**. El lookup de tasa ya se había arreglado (usa `caracasDateKey(dto.date)`), pero `docDate` se dejó igual porque para el libro fiscal/`yearToken` la fecha-calendario sale bien. Lo que no se vio: el **dashboard** filtra `documentDate` con `caracasDayStart/End` (semántica de timestamp), y ahí medianoche UTC cae en el día equivocado → la devolución se contaba en el día anterior y "hoy" daba 0.

- **Auditoría del dashboard completo:** todas las demás queries filtran por `paidAt`/`createdAt` (timestamps reales del sistema) → correctas. El **mismo bug estaba en Gastos**: `Expense.date` (DateTime) se escribía con `new Date(dto.date)` y el dashboard lo filtra con `caracasDayStart/End` → el KPI de Gastos también subcontaba "hoy".
- **Fix (write):** `docDate = caracasDayStart(dto.date)` en `credit-debit-notes.service` y `date: caracasDayStart(dto.date)` en los 3 create + el update de `expenses.service`. `caracasDayStart` ancla a medianoche de Caracas (04:00 UTC) = cae dentro del rango correcto del día **y** no cambia la fecha fiscal (mismo día-calendario). NO se tocó el `dueDate` del gasto a crédito (es date-only de CxP, va a medianoche UTC por convención). Typecheck API verde.
- **Backfill en prod (ambas empresas):** `UPDATE ... SET date = date + interval '4 hours' WHERE date::time = '00:00:00'` (idempotente; solo toca las filas escritas con el bug; las mueve al mismo día-calendario). Grande: 21 NCV + 40 gastos. Chica: 7 NCV + 12 gastos. Verificado: las devoluciones del 11-jul en la grande ahora dan 7 ($317.40) en el rango del dashboard. Listas de IDs afectados guardadas en cada server (`backfill-{ncv,exp}-ids-<stamp>.txt`) como rollback exacto.
- **PENDIENTE:** desplegar el código (lo hace Diego). Como el backfill se corrió antes del deploy, re-correr el mismo UPDATE idempotente después del deploy para barrer cualquier nota/gasto creado en el intervalo.

## 🚀 Deploy a producción: libro mayor de caja en AMBAS empresas — 2026-07-11

Se desplegó todo el trabajo del libro mayor (Session 69) a las dos empresas (HEAD `8fce2a2`) y se reconstruyó el ledger histórico:

- **Grande** (`134.209.164.59`): deploy OK, migraciones aplicadas ("schema up to date"), tabla `CashLedgerEntry` creada. Backfill de las **10 sesiones cerradas** → **969 filas** (ventas 940, vueltos 17, manual 8, cobros CxC 4). Fechas verificadas con el filtro real de la app: hoy 2 BINANCE (Johanny), ayer 1 (Andreina) — el desfase de fechas quedó corregido.
- **Pequeña** (`134.209.220.233`): deploy OK, migraciones aplicadas, tabla creada. Backfill de las **48 sesiones cerradas** → **1.446 filas** (ventas 1.421, vueltos 14, cobros CxC 6, gastos 4, manual 1). `ledger.createdAt == invoice.paidAt` verificado.
- **Flag `useCashLedger` = OFF** en ambas (el arqueo de los cajeros NO cambió; el ledger es informativo/auditable hasta encenderlo).
- **El backfill en prod se ejecutó** vía el endpoint admin real (`POST /cash-sessions/:id/backfill-ledger`), con token firmado en el propio servidor; escribe solo filas de lectura, no toca snapshots ni arqueos. Idempotente.
- **Próximo paso (Diego, 2026-07-12):** cuadrar las cajas del día con el nuevo **Reporte por método** del Libro mayor y, si cuadra vs el método viejo (Cajas → Ledger), encender el flag.

## 🐛 Fix: el backfill del ledger guardaba la fecha de reconstrucción (no la real) — 2026-07-11

El filtro por fecha del Libro mayor mostraba de más: un pago de BINANCE de ayer (cajera Andreina, que no trabajó hoy) salía en "hoy". Causa: `writeCashLedger` no fijaba `createdAt`, así que el **backfill** escribía las filas con `now()` (la hora de reconstrucción) en vez de la fecha del movimiento; el filtro `caracasDayStart/End` sobre `createdAt` estaba bien, pero la data estaba mal fechada. Los movimientos **en vivo** no tenían el bug (createdAt = ahora = correcto).

- **Fix:** `CashLedgerInput.occurredAt?` opcional; si viene, el helper fija `createdAt: occurredAt`. El backfill lo pasa con la fecha real: ventas/vueltos→`invoice.paidAt` (o `payment.createdAt`), movimientos→`cashMovement.createdAt`, recibos→`receiptPayment.createdAt`/`postedAt`/`createdAt`. En vivo se omite (default `now()`). Idempotente: re-correr el backfill corrige las filas viejas.
- Validado local: `ledger.createdAt` == `invoice.paidAt` (ms de diferencia).

## ⏳ Pendientes
- (Opcional) Recalcular el snapshot de sesiones ya cerradas con arqueo malo — solo afecta reportes históricos, no la operación con el ledger hacia adelante.
- (Opcional) "Resumen PDF" del libro mayor (solo totales por método) como el de `/cash/movements`.

## 🧾 Reporte del libro mayor: columnas Factura/Cliente/Ref. (como movements-report) — 2026-07-11

El PDF del libro mayor (agrupado por método) ahora usa las **mismas columnas que `/cash/movements-report`**: Fecha/Hora · Caja · Cajero · Factura · Cliente · Ref. · USD · Bs (reutiliza `G_PAY_COLS`). Como la tabla madre solo guarda `sourceType`+`sourceId`, se **enriquece cada fila por lotes** desde su documento origen: venta/vuelto→factura+cliente (Ref = referencia del pago o "Vuelto"), cobro/pago→N° recibo+cliente/proveedor, gasto→ref+proveedor/desc+categoría, anticipos→ref+cliente/proveedor, manual→motivo. Validado con data real (VF-26-…/Tomas Rangel, RCB-0001/JESUS LANEVE, etc.).

## 🧾 Reporte por método: fusionar movimientos manuales al efectivo de su moneda — 2026-07-11

Los movimientos manuales de caja no tienen método de pago. En el reporte por método ahora **se fusionan con el método de efectivo físico de su moneda**: manual Bs → EFECTIVO, manual USD → DOLAR (los dos métodos con `isCash=true`, uno por `isDivisa`). Ya no aparece el grupo aparte "Efectivo (manual)". Se busca dinámicamente el método `isCash` de cada moneda (no hardcodeado). Validado: EFECTIVO pasa a incluir el manual Bs y DOLAR los 7 manuales USD; 0 filas huérfanas.

## 🧾 Reporte del libro mayor AGRUPADO POR MÉTODO DE PAGO (para el cuadre) — 2026-07-11

Se cambió el reporte del libro mayor: antes agrupaba por origen; ahora **agrupa por método de pago**. Junta en un solo grupo todo lo del mismo método sin importar de dónde venga (venta, vuelto, cobro CxC, pago CxP, gasto, anticipo, manual) y da el **total neto del método = ingresos − egresos**, que es lo que debe haber en ese método → sirve directo para el cuadre. Cada fila muestra su Origen como columna; si el método tuvo egresos (vueltos/gastos), se desglosa Ingresos/Egresos/Total. Los movimientos manuales (sin método) caen en su propio grupo "Efectivo (manual)". Validado contra la BD real (groupBy por methodId). Título del PDF: "Libro mayor de caja — por método de pago".

## 🧾 Reporte detallado (PDF) del libro mayor de caja + entrada en el menú lateral — 2026-07-11

- **Menú lateral**: CAJA → **Libro mayor** (`/cash/ledger/entries`).
- **Reporte detallado (PDF)** en `/cash/ledger/entries`, análogo al de `/cash/movements`: lista TODAS las filas del `CashLedgerEntry` **agrupadas por origen** (Ventas, Vueltos, Cobros CxC, Pagos CxP, Gastos, Anticipos cliente/proveedor, Movimientos manuales, Reintegros) con subtotal (neto) por grupo, cuadro-resumen arriba (ingresos/egresos/neto por moneda + neto efectivo de gaveta) y total global. Respeta todos los filtros de la pantalla (caja, cajero, origen, moneda, fechas, métodos, solo-efectivo).
- Backend: `GET /cash/ledger-entries-report` → `CashSessionPdfService.generateLedgerReport()` (usa `getLedgerEntriesForReport`, que trae todas las filas sin paginar + totales por `groupBy` + meta para el encabezado). Probado con data real: PDF de 924 filas OK.

## 🧾 UI de la tabla madre: /cash/ledger/entries (Libro mayor de caja) — 2026-07-11

Antes solo se veía el TOTAL del ledger (página de comparación). Ahora hay una vista que **lista las filas reales del `CashLedgerEntry`** — la tabla madre — de cualquier origen y cualquier método de pago, no una reconstrucción como `/cash/movements`.

- **Backend** `GET /cash/ledger-entries`: lee directo la tabla madre con joins (método, caja, cajero), paginado (50/pág), y **totales sobre todo el conjunto filtrado** vía `groupBy` (ingresos/egresos/neto por moneda + neto efectivo de gaveta). Filtros: caja, cajero, sesión, rango de fechas (Caracas), métodos (multi), origen (`sourceType`), moneda, solo-efectivo.
- **Frontend** `/cash/ledger/entries`: tabla con badges por origen (Venta, Vuelto, Cobro CxC, Pago CxP, Gasto, Anticipo cliente/proveedor, Mov. manual, Reintegro), icono efectivo/electrónico por método, ingreso/egreso con signo y color, 4 KPIs de totales. Enlazada desde **Cajas → Ledger → "Ver movimientos"** y desde **/cash/movements → "Libro mayor"**.
- Probado con data real: 924 filas, filtros por origen y por efectivo correctos (neto efectivo Bs 2.876.448,78).

## 🧾 /cash/movements: mostrar los vueltos (faltaban) + prueba del arqueo con el ledger — 2026-07-11

Probado con la data en vivo de la empresa grande (restaurada en local, pg16): con `useCashLedger=true` el arqueo oficial sale del `CashLedgerEntry` y da idéntico al método viejo (validado en las 10 sesiones, 0 descuadres). Y se detectó que **`/cash/movements` no mostraba los vueltos**: el ledger tenía 924 filas (896 ventas + 16 vueltos + 8 manuales + 4 cobros) pero la vista global mostraba 908 (le faltaban los 16 CHANGE).

- **Backend** (`getGlobalMovementsData`): el select de pagos ahora trae `changeAmountBs`/`changeMethod`/`exchangeRate`, y por cada pago con vuelto se agrega una fila `kind:'CHANGE'` (egreso, con su método y N° de factura). Respeta el filtro por método.
- **Frontend** (`cash/movements`): renderiza el `kind:'CHANGE'` como egreso rojo "Vuelto · {método}". Total pasa de 908 a 924.

## 🧾 Libro mayor de caja (CashLedger) — tabla madre del arqueo (detrás de flag) — 2026-07-11

Se construyó el **libro mayor único de caja** (`CashLedgerEntry`), la "tabla madre" del arqueo: cada línea de pago/movimiento que toca caja escribe UNA fila, y el arqueo suma esas filas por sesión (como `StockMovement` para el inventario). Objetivo: fuente única de verdad, sin los 3 orígenes + 2 mecanismos de atribución de antes. **Va detrás de un flag `CompanyConfig.useCashLedger` (default false)** para reversa instantánea sin redeploy. Plan completo en `docs/superpowers/plans/2026-07-11-ledger-unico-de-caja.md`.

- **Schema:** `CashLedgerEntry` (cashSessionId, direction IN/OUT, amountUsd/Bs, currency, methodId, isCash, sourceType, sourceId) + enum `CashDir` + `CompanyConfig.useCashLedger`. Migración `20260711220000_cash_ledger` (aditiva) + `fix-schema.sql`.
- **Helper** `common/cash-ledger.ts` → `writeCashLedger(tx, …)`: cada documento escribe su fila dentro de su propia transacción.
- **Puntos de escritura:** venta (`invoices.pay` — 1 fila por pago + vuelto; la sesión se estampa al cobrar, adiós ventana de tiempo), recibos (`receipts.post` — cobros/pagos + reintegro), gastos, anticipos cliente/proveedor, movimiento manual.
- **Arqueo desde el ledger** (`getSessionSalesData`): calcula el esperado desde `CashLedgerEntry` (apertura + Σ filas isCash por moneda con signo). Expone SIEMPRE ambos (`ledgerCashExpected*` y `cashExpected*Old`); si el flag está ON, el ledger ES el arqueo oficial (y `closeSession` lo usa).
- **Backfill** (`POST /cash-sessions/:id/backfill-ledger` y `/cash/backfill-ledger-open`, ADMIN): reconstruye el ledger desde los datos actuales (idempotente), reproduciendo el arqueo viejo por construcción, para poblar sesiones existentes antes de encender el flag.
- **Validado local** (script con rollback): el esperado del ledger == el viejo en las sesiones abiertas de la copia de prod (diff 0). Typecheck API verde.
- **Despliegue seguro:** con el flag en false, mañana solo se ESCRIBE el ledger (invisible, arqueo sin cambios). Se corre el backfill, se compara `ledgerCashExpected` vs `cashExpectedOld` en el resumen de cada sesión, y solo si cuadra se enciende `useCashLedger=true`. Si algo se ve raro, se apaga y vuelve al método viejo al instante.

## 🕐 Fix timezone: notas de crédito tomaban la tasa del día anterior — 2026-07-11

Una devolución (NC) creada de noche (después de las 8 PM Caracas) quedaba con la tasa del **día anterior** (verificado en prod: NC VF-NC-26-00000007 con `documentDate` 2026-07-11 pero `exchangeRate` 709.6935 del 10-jul en vez de 721.3456). Es el bug de timezone Caracas/UTC de CLAUDE.md.

- **Causa** (`credit-debit-notes.service.create`, ~línea 166-168): `const docDate = new Date(dto.date); const rateDay = caracasDateKey(docDate)`. El front manda `dto.date` como string `'YYYY-MM-DD'`; envolverlo en `new Date()` lo vuelve un **instante** (medianoche UTC = 8 PM del día anterior en Caracas), así que `caracasDateKey` resolvía el día equivocado. El helper YA respeta un string crudo `'YYYY-MM-DD'` (vía `toCaracasYmd`).
- **Fix:** `const rateDay = caracasDateKey(dto.date || new Date())` — pasar el **string crudo**, no el Date. `docDate` se mantiene (se usa en `documentDate` y `yearToken`), que siguen correctos.
- **Barrido de todo el API:** revisados todos los lookups de tasa (`exchangeRate.find*` + `caracasDateKey`). El único con el bug era este; **gastos** (`resolveExpenseRate`) y **exchange-rate** ya pasan el string bien; el resto usa "hoy" o la tasa editada; `purchase-orders.getRateForDate` es código muerto (no se llama). Typecheck API verde.

## 🏦 Caja de administración (no aparece en el POS) — 2026-07-11

Nueva opción para tener una **caja de administración** — de donde se pagan proveedores, gastos, etc. — que **no** aparece en el POS de los cajeros.
- **Schema:** `CashRegister.showInPos Boolean @default(true)` (migración `20260711210000_cashregister_showinpos`, aditiva + `fix-schema.sql`).
- **POS:** `findAvailable` filtra `showInPos: true` → las cajas admin no salen en el selector del POS. Se abren/cierran desde `/cash` (que lista todas).
- **Gastos/recibos:** ya usan `/cash-sessions?status=OPEN` (todas las sesiones abiertas), así que la sesión de la caja admin aparece automáticamente en sus selectores.
- **Settings** (`settings/cash-registers`): toggle **"Aparece en el POS"** (apagarlo = caja de administración). DTO + service `createRegister`/`updateRegister` aceptan `showInPos`. Typecheck API+web verde.

## 💵 Fix: movimientos electrónicos (gastos/anticipos por Zelle/transf.) ya no tocan la gaveta — 2026-07-11

El arqueo contaba **todo** `CashMovement` como efectivo físico (solo miraba `currency`), porque la tabla no sabía si el método era efectivo o electrónico. Un **anticipo por Zelle** sumaba efectivo fantasma a la gaveta; un **gasto por transferencia/Pago Móvil/Punto** restaba de la gaveta un dinero que salió del banco → descuadre.

- **Schema:** `CashMovement.isCash Boolean @default(true)` (migración `20260711200000_cashmovement_iscash`, aditiva + `fix-schema.sql`; backfill de gastos desde el método de su gasto). `default true` = comportamiento viejo para filas existentes.
- **Creación:** `isCash` se deriva del `method.isCash` en gastos (`expenses.service`), anticipos cliente/proveedor; manuales y reintegros quedan efectivo (default true).
- **Arqueo** (`cash-registers.service.getSessionSalesData`): solo los movimientos con `isCash` suman/restan de la gaveta esperada; los electrónicos entran al total pero **no** a la gaveta.
- Solo afecta cálculos **nuevos** (sesiones cerradas conservan su snapshot). Los recibos ya distinguían efectivo por método; esto lo alinea para gastos/anticipos. Typecheck API verde. Ver plan del ledger en `docs/superpowers/plans/2026-07-11-ledger-unico-de-caja.md`.

## 💸 Fix: gasto registraba la moneda del movimiento siempre en USD (descuadre de caja) — 2026-07-11

El movimiento de caja de un gasto usaba `currency: dto.amountUsd ? 'USD' : 'BS'` (`expenses.service.ts` create): la moneda salía del **campo de monto lleno**, no del **método de pago**. Como el formulario autocompleta el otro monto al escribir uno, siempre se mandaba `amountUsd` → **siempre quedaba 'USD'**, así que un gasto pagado en Bs restaba del efectivo **USD** del arqueo (descuadre en ambas monedas). Fix: la moneda del `CashMovement` ahora se deriva del **`method.isDivisa`** (Efectivo USD/Zelle → USD; Efectivo Bs/Punto/Pago Móvil → Bs), como los anticipos; fallback al monto solo si no hay método. Solo afecta gastos **nuevos** (los ya registrados quedan con la moneda vieja — se corregirán con el trabajo del ledger/sesiones cerradas). Typecheck API verde.

Análisis completo del descuadre de caja y plan del **libro mayor único (CashLedger)** en `docs/superpowers/plans/2026-07-11-ledger-unico-de-caja.md`.

## 🐛 Fix: selectores de cliente/proveedor cargaban con límite (empresa grande ~48k) — 2026-07-11

En la empresa grande (~48k clientes) el selector de Cliente de los ajustes solo mostraba los primeros 500 (alfabéticos → todos con "A") y no encontraba el resto ni escribiendo. Causa: cargaba `/customers?limit=500` en un `<select>` y filtraba en el front. Se corrigió y se generalizó a todos los selectores con el mismo patrón.

- **Componentes reutilizables** con **búsqueda server-side** (dropdown, limpiar, traen el nombre por id si viene preseleccionado; no cargan todos los registros):
  - `components/customer-search-select.tsx` → `/customers?search=&limit=20` (por nombre/cédula).
  - `components/supplier-search-select.tsx` → `/suppliers?search=&limit=20` (por nombre/RIF).
- **Ajustes de inventario** (`inventory/adjustments/new` y el modal de proceso de `inventory/adjustments/[id]`): **cliente Y proveedor** con buscador server-side; el vencimiento de la CxC/CxP se calcula de los días de crédito de la entidad elegida. Se quitaron las cargas `?limit=500` y la carga en bloque de proveedores.
- **Receivables** (`receivables/new` selector de cliente de la CxC —conserva Nuevo/Editar, refetch del nombre con `key` tras guardar—; `receivables/page` selector de cliente del modal de anticipo). Se quitaron las cargas `limit=1000`/`limit=500`.
- Ya no queda ningún selector de cliente/proveedor que cargue en bloque. Typecheck web verde.

## 🚚 Módulo "Por despachar": comandas de retiro con despacho parcial — 2026-07-11

Nuevo módulo para el problema de despacho: mercancía **pagada que el cliente retira después** (a veces por partes). Reemplaza el "folder de tickets térmicos que se borran" por una pantalla digital. **Idea y diseño acordados con Diego.**

- **Modelo (migración `20260711180000_dispatch_module`, con `fix-schema.sql`):** `Dispatch` (1 por factura, N° `DSP-XXXX`, status auto PENDIENTE/PARCIAL/COMPLETADO/CANCELADO, `scheduledDate` = fecha de despacho que dice el cliente, `contactName`/`contactPhone` editables, notas) · `DispatchItem` (producto + zona `printArea` + cant. facturada + **cant. despachada acumulada**) · `DispatchDelivery` (**historial de cada retiro**: fecha, quién, líneas con cantidades, nota). Relaciones inversas en `Invoice.dispatch` y `User`.
- **Regla clave:** NO toca inventario (el stock ya salió al **cobrar** la factura); el despacho es puramente logístico.
- **Backend `DispatchModule`** (gateado `@RequireModule('commands','inventory')`): `POST /dispatches` (por N° factura → valida pagada, dedup, copia ítems sin servicios, deriva zona por categoría→printArea con fallback), `GET /dispatches` (lista + búsqueda), `GET /dispatches/items` (**vista por artículos de la zona** para los tabs), `GET/PATCH /dispatches/:id`, `POST /:id/deliver` (registra despacho parcial: suma a `quantityDelivered`, valida ≤ facturado, crea `DispatchDelivery`, recalcula status), `PATCH /:id/cancel`.
- **Frontend `/dispatch`** ("Por despachar", en sidebar COMANDAS): botón "Crear comanda por retirar" (textbox N° factura), buscador (factura/cliente/cédula/tel), **tabs**: Comandas (lista de facturas por despachar, con progreso y rojo si vencida) · Todos los artículos · **una por zona** (artículos pendientes de esa zona). Al abrir una comanda navega a **`/dispatch/[id]` (página de detalle completa, no modal)**: resumen factura/cliente/despacho/progreso, edición de fecha/contacto/tel/notas, **despacho parcial** (input por línea + "despachar todo lo pendiente"), historial de retiros, cancelar. Helpers compartidos en `lib/dispatch.ts`.
- Typecheck API+web verde; migración aplicada y validada en BD (FKs/enum). **End-to-end pendiente de que Diego lo pruebe logueado.**

## 📊 Dashboard: KPIs de ventas de contado vs crédito — 2026-07-11

2 KPIs nuevos: **Ventas de contado** y **Ventas a crédito** (monto + N° de facturas + Bs, con comparación vs período anterior). Backend `getSalesByPaymentType(dateRange)` hace `groupBy` de facturas cobradas por `paymentType` (CASH/CREDIT); devuelto en `salesByType`. La grilla de KPIs pasó de 6 a **8** tarjetas (`lg:grid-cols-4`, 2 filas de 4). Sin schema ni migración. Typecheck API+web verde.

## 📊 Dashboard gerencial: KPIs Cashea/Crediagro + línea de N° de facturas en la gráfica — 2026-07-11

- **2 KPIs nuevos**: **Cashea** y **Crediagro** (monto facturado por cada plataforma en el período, con comparación vs período anterior). Backend `getFinancingSales(dateRange)` suma los `Payment` de facturas cobradas (`PAID`/`PARTIAL_RETURN`, `paidAt` en rango) cuyo método contiene "cashea"/"crediagro" (tolera variantes). Devuelto en `financing` de `/dashboard/gerencial`. La grilla de KPIs pasó de 4 a **6** tarjetas (`lg:grid-cols-3`).
- **Gráfica "Ventas por hora/día"**: ahora es un `ComposedChart` con una **segunda línea = cantidad de facturas** (eje derecho, ámbar) además del área de ventas USD (eje izquierdo). El backend ya devolvía `count` por bucket, así que la línea fue puro frontend + leyenda. Título actualizado a "Ventas (USD) y N° de facturas por hora/día".
- Sin schema ni migración. Typecheck API+web verde.

## 🏷️ Crear producto: sugerencia de nombre (plantilla) para estandarizar nomenclatura — 2026-07-11

Como en el sistema viejo del cliente: al **crear** un artículo, el campo **Nombre** ahora autocompleta desde los productos existentes. Escribes, aparece un dropdown con los nombres parecidos (`nombre · código`), eliges uno y **copia su nombre + atributos como plantilla**; el usuario solo cambia la medida. Esto mantiene los nombres de una misma familia consistentes y mejora la búsqueda.

- **Componente reutilizable** `components/product-name-suggest.tsx`: input de nombre con dropdown, reusa la búsqueda tolerante `/products?search=` (la de `P/`/tildes/orden), dedup por nombre exacto, navegación por teclado (↑/↓/Enter/Esc), foco al final tras elegir (para editar la medida), y no reabre justo tras elegir.
- **Al elegir** copia: **nombre + categoría, IVA, % ganancia detal/mayor, brecha y unidades** (compra/venta/factor). NO copia códigos/costo/existencia (propios del artículo). Todo sigue editable.
- Cableado en `product-form-modal.tsx` (solo modo **crear**; en editar es input normal) y en `catalog/products/new`. Puro frontend, sin backend ni schema. Typecheck web verde.

## 🔄 Recibo de cobro: permitir cruce a cero (factura ↔ su devolución) — 2026-07-11

Diego reportó que si devuelve una factura a crédito y la cruza con su nota (devolución) en `/receipts/new?type=COLLECTION`, el neto queda en **cero** y el recibo **no dejaba procesarlo** (exigía una línea de pago con método y monto > 0).

- **Causa**: el frontend exigía `validLines` (método + monto > 0) y el botón de procesar quedaba deshabilitado; además, en el backend `receivablePayment.methodId`/`payablePayment.methodId` eran **obligatorios** (FK), así que sin línea de pago fallaba el insert. El arqueo NO se ve afectado (lee `receiptPayment`, que queda vacío en un cruce a cero).
- **Fix backend**: `methodId` ahora **nullable** en `ReceivablePayment` y `PayablePayment` (un cruce por documento no tiene método de pago real). Migración `20260711160000_receipt_payment_method_nullable` (`DROP NOT NULL`, no destructiva) + `fix-schema.sql`. `post()` pasa `dto.payments[0]?.methodId || null`.
- **Fix frontend** (`receipts/new`): si el neto es **cero** (`< 0.01`), al procesar se crea el borrador y se postea **directo con `payments: []`** (sin modal ni pago, no toca caja) → cruza la factura (marca su CxC pagada) y aplica la nota. Los detalles de CxC/CxP ya mostraban `method?.name || 'Metodo'` (null-safe).
- Typecheck API+web verde; migración aplicada y verificada en local (columnas `nullable=YES`).

## 🧾 CxC nueva: generar retención de IVA sufrida (con N° de comprobante al libro) — 2026-07-11

En `/receivables/new` (Nueva CxC) se agregó, **solo para series fiscales**, la opción **"Crear retención IVA"** (retención sufrida: el cliente contribuyente especial retiene IVA de la venta), simétrica a la de la CxP. Campos: **% Retención** (default `ivaRetentionPct` de config, editable) y el **N° del comprobante** (documento que entrega el cliente) que Diego pidió.

- **Backend** (`receivables.service.create` + `create-receivable.dto`): nuevos `createRetention`/`retentionPct`/`retentionDocNumber`. Si es fiscal y hay IVA, tras la línea `CXC` del libro de ventas crea una **segunda línea `isRetentionLine` negativa** (`documentType: 'RETENCION'`, `retentionAmountBs = ivaBs × %`, `retentionVoucherNumber = N° del comprobante`, `affectedDocNumber = N° de la CxC`). **Sin cambio de schema** (el `SalesBookEntry` ya tenía esos campos + `receivableId`).
- **Frontend**: tarjeta de retención (naranja) en la columna derecha con % + N° comprobante + montos (IVA facturado / retenido / retenido Bs).
- **Campo "Nro. Documento"** (número de la factura, manual): se agregó a la columna 2 del form. El `Receivable` ya tenía la columna `documentNumber` (sin migración); se guarda en la CxC y **se usa como número de factura en el libro de ventas** (`SalesBookEntry.invoiceNumber` + `affectedDocNumber` de la retención), con fallback al correlativo `CXC` si no se ingresa.
- **Alcance/caveat honesto**: por ahora **solo declara la retención en el libro de ventas**; NO crea un `CustomerIvaRetention` neteable en el recibo de cobro (eso requeriría hacer `invoiceId` nullable + `receivableId` en ese modelo, con migración). Si Diego quiere también el neteo al cobrar, queda como follow-up. Typecheck API+web verde.

## 🏭 CxP nueva: crear/editar proveedores inline (como en la compra) — 2026-07-11

En `/payables/new` (Nueva Cuenta por Pagar) ahora se puede **crear y editar proveedores** sin salir del formulario, reutilizando el `SupplierFormModal` existente (el mismo de la compra). Botones **"Nuevo"/"Editar"** junto al selector de Proveedor ("Editar" habilitado solo con proveedor seleccionado); al guardar refresca la lista y selecciona. Los proveedores no tienen el gateo de permiso de crédito de los clientes (solo días de crédito + agente de retención), así que nada extra que restringir. Typecheck web verde. (Era lo que Diego realmente quería cuando pidió "proveedores"; el de clientes en `/receivables/new` quedó igual, bien.)

## 👥 CxC nueva: crear/editar clientes inline (como los proveedores en la compra) — 2026-07-11

En `/receivables/new` (Nueva Cuenta por Cobrar) ahora se puede **crear y editar clientes** sin salir del formulario, igual que la compra permite crear/editar proveedores. Se creó un **componente reutilizable** `components/customer-form-modal.tsx` (espejo de `supplier-form-modal.tsx`): nombre, tipo+número de documento con botón **SENIAT**, teléfono, email, dirección, cupo/días de crédito, toggles contribuyente especial y empresa del grupo, y **aviso de documento duplicado** (mismo tipo+número). Botones **"Nuevo"/"Editar"** junto al selector de Cliente; al guardar refresca la lista y selecciona el cliente. `POST/PATCH /customers`. Typecheck web verde. (El modal queda listo para reusar en el POS u otras pantallas si se quiere unificar más adelante.)

**Fix (permisos de crédito):** la primera versión del modal NO respetaba el control de crédito del formulario original. El backend igual bloqueaba (403 `MANAGE_CUSTOMER_CREDIT`, sin hueco de seguridad), pero el modal omitía el campo **"Autorizado por"** que el backend exige con cupo > 0 (→ ni un ADMIN podía crear cliente con crédito) y no deshabilitaba los campos para quien no tiene permiso. Ahora el modal calcula `canEditCredit` (ADMIN o `MANAGE_CUSTOMER_CREDIT`), **deshabilita** Cupo/Días/Autorizado-por si no tiene permiso (con el aviso "Solo administración puede editar el crédito"), agrega el campo **"Autorizado por"** y **valida** (cupo > 0 → días y autorizado obligatorios) — idéntico al form original (`sales/customers/new` y `[id]`) y al backend.

## 🏠 Fix: la raíz `/` con sesión abierta ya no bota al login — 2026-07-11

Entrar a `http://localhost:3000/` (o el dominio) teniendo sesión abierta mandaba al **login** en vez del dashboard, obligando a re-loguearse o buscar la página en el historial. Causa: `app/page.tsx` hacía `redirect('/login')` **incondicional** (el middleware sí dejaba pasar `/` con token válido, pero la página lo botaba igual).

Fix (`apps/web/src/app/page.tsx`): el root ahora hace `redirect('/dashboard')` y **el middleware decide según la sesión** — sin token → `/login`, `mustChangePassword` → `/change-password`, con token → dashboard (enruta por rol). Verificado con curl: `/` sin cookie → `/login`; `/` con token → `/dashboard`.

## ↔️ POS: divisor arrastrable entre productos y cobro (ancho ajustable) — 2026-07-11

Los cajeros se quejaban de que el panel de cobro (cliente + lista de artículos + botones) era muy chico (~30% fijo en `lg:w-[420px]`) y no veían bien lo que hacían. Ahora el POS de escritorio tiene un **divisor arrastrable** entre las dos secciones (`sales/pos/page.tsx`):
- El panel de cobro dejó de ser fijo: se arrastra la barra central (mover a la izquierda lo agranda) y el panel de productos ocupa el resto (`flex-1`). Usa **pointer events** (mouse + táctil).
- **Persistente** por PC en `localStorage` (`posCheckoutWidth`); **doble clic** en el divisor resetea al default (420px).
- **Límites**: mínimo 360px, máximo dejando ~380px al panel de productos; se reencuadra solo al achicar la ventana.
- **Solo escritorio (≥1024px)**. En tablet vertical (768–1024) y móvil los paneles siguen apilados a ancho completo (ahí no aplica el divisor). Typecheck web verde.

## ⚡ Mejoras de facturación: F9 cobra, duplicar factura, devolución completa/parcial — 2026-07-11

Tres mejoras chicas para agilizar el flujo de facturación (Session 69):

- **POS — F9 abre el cobro** (`sales/pos/page.tsx`): los cajeros ya están acostumbrados a esa tecla. Nuevo helper `openPayModal()` + listener global de teclado. **Guardas**: no aplica a vendedores (no cobran), ni con carrito vacío, ni con otro modal/proceso abierto (cobro, crédito, clave dinámica, caja, anticipo, cliente). Los dos botones "Cobrar" (móvil + escritorio) reusan `openPayModal`; el de escritorio muestra un badge **F9**.
- **Duplicar factura** (backend + `sales/invoices/[id]`): nuevo `POST /invoices/:id/duplicate` que reusa `create()` pasando los ítems **sin `unitPrice`** → toma el `priceDetal` **actual** de cada producto y nace **PENDING** (queda seleccionable en el POS), conservando cliente y vendedor. **No copia el descuento por línea** a propósito (precio actual limpio). Opción "Duplicar factura" al inicio del menú "Más acciones"; al duplicar redirige al detalle de la nueva pre-factura. Caveat: usa la tasa BCV de hoy (si no hay tasa da el error habitual); si un producto quedó inactivo/bloqueado, el duplicado falla nombrándolo (misma validación que crear factura).
- **Nota de crédito — devolver completa/parcial** (`credit-debit-notes/new`): toggle **Parcial** (default, como estaba) / **Completa**. En "Completa" autorellena cada línea con la cantidad disponible y bloquea los inputs (se generalizó el patrón que ya existía para el IGTF, que sigue forzando "Completa" y deshabilitando el toggle). Funciona para ventas y compras. Puro frontend.

Typecheck API + web verde. Levantado en local y verificado (ruta `/invoices/:id/duplicate` mapeada, responde 401 sin auth). Pendiente que Diego lo pruebe en la UI.

## 🧾 Ticket 80mm (no fiscal): métodos en divisa se muestran en USD — 2026-07-10

En el ticket de 80mm de la factura de venta (no fiscal, `lib/print-receipt.ts`), los métodos de pago con `method.isDivisa = true` (Zelle, efectivo $, etc.) ahora se muestran **siempre en USD**, aunque el resto del ticket vaya en Bs. Antes salían todos en Bs. El resto de métodos sigue la moneda del ticket. Aplicado en los 2 bloques de "Forma de pago" (versión HTML iframe + versión texto del agente térmico). **NO se tocó la factura fiscal** (va por `fiscal-printer.ts`, camino aparte). Pendiente: Diego lo prueba mañana (no tiene impresora en su máquina local).

## 🛒 Compra: columnas Ref. Proveedor + Precio c/Dto; ajuste: costo con decimales — 2026-07-10

- **Factura de compra (crear y editar)**: 2 columnas nuevas en la tabla de ítems — **Ref. Prov.** (después de Ref. Art., el `supplierRef` del artículo) y **Precio c/Dto** (después de % Dto, = precio × (1 − dto%)). `supplierRef` se toma del producto al seleccionarlo; en editar se incluyó `supplierRef` en el detalle de compra del backend (`purchase-orders.service` includeDetail).
- **Ajuste de inventario** (`/inventory/adjustments/[id]`): el campo "Costo+brecha $" era `type=number` con estado numérico → no dejaba escribir el punto decimal. Se pasó a texto crudo + sanitize (mismo fix que las otras cajas): `costValues` guarda string, `resolveItemCost` lo parsea.

## 🔓 Permiso inventory-consult: acceso también a Reemplazos — 2026-07-10

El rol con `inventory-consult` (solo Consultar artículos + Etiquetas) ahora también ve y usa **Reemplazos** (`/inventory/replacements`). 3 capas: menú (`sidebar.tsx`), ruta (`middleware.ts`) y API (`@RequireModule` ahora es variadic → acepta "cualquiera de estos"; el `ModuleGuard` chequea any-of; el controller de reemplazos quedó `@RequireModule('inventory','inventory-consult')`). Sigue viendo solo esas 3 opciones del módulo.

## 🔎 Búsqueda de artículos tolerante a "P/", tildes y orden — 2026-07-10

Los clientes no encontraban productos como "ASIENTO P/POCETA BLANCA" buscando "asiento poceta", ni "PERFIL MARCO P/PUERTA..." buscando "marco puerta". Causa raíz (probada): la `/` pegaba dos palabras en un solo token del índice (`p/poceta`), así "poceta" no existía como palabra; y el `ILIKE '%asiento poceta%'` exigía la cadena literal contigua.

- **Índice** (`searchVector`): el trigger ahora normaliza antes de indexar — reemplaza separadores `/ . -` (cualquier no-alfanumérico) por espacio, aplica `unaccent` (tildes/ñ) e incluye `otherCode`. Migración `20260710170000_product_search_normalize` (extensión unaccent + función + backfill de todos los productos) + réplica en `fix-schema.sql` (sin backfill).
- **Consulta**: helper compartido `common/product-search.ts` → `productSearchTsQuery()` construye `palabra:* & palabra:*` para `to_tsquery`: exige TODAS las palabras (AND), en cualquier orden y como prefijo, sin acentos/símbolos. El `ILIKE` sobre códigos queda de respaldo.
- **Unificado en las 5 búsquedas**: `products.service` (POS, /inventory/articulos, etiquetas, traslados, reemplazos vía `findAll`; compra vía `search()`) + `inventory-adjustments` e `inventory-counts` (agregar por filtro). Ya no queda ningún `plainto_tsquery` viejo. Ahora "asien poc", "poceta asiento", con o sin tildes, encuentran.

## 🔓 /inventory/articulos: activar/bloquear venta desde el panel — 2026-07-10

En el panel lateral del kardex (al hacer clic en un artículo) se agregó un **toggle "Activo para la venta"** que guarda al instante (PATCH al producto), con badge rojo "Bloqueado" y aviso si falla el guardado. Reutiliza `saleBlocked` y el componente `Toggle`.

## 🔒 Producto: bloqueo para venta + inactivo oculto + "otro código" + UI toggles — 2026-07-10

Tres cosas en `Product` (+ mejoras de UI en los formularios):
- **`saleBlocked`** (bool, default false): el artículo se muestra en el POS (badge rojo "Bloqueado", el vendedor ve precio/existencia) pero **no se puede facturar**. `invoices.service` (crear y editar) rechaza ítems bloqueados; el POS impide agregarlo al carrito. Sirve para "congelar" un producto durante un inventario sin ocultarlo.
- **`isActive`**: `products.service.findAll` ahora **por defecto solo devuelve activos** (antes no filtraba salvo que se pasara el flag) → los inactivos ya no salen en POS/ventas/ajustes. El único que los ve es `/catalog/products`, que pasa `includeInactive=true` (nuevo query param).
- **`otherCode`** (string, "Otro código"): campo/columna nuevo al lado de los códigos, sin lógica todavía (para uso futuro).
- **UI**: los formularios de producto (crear/editar/modal) muestran los 4 códigos en una fila (grid 4 col) y todos los checkboxes son ahora **toggles** (nuevo componente `components/toggle.tsx`).
- Schema + migración `IF NOT EXISTS` (`20260710160000_product_sale_blocked_other_code`) + `fix-schema.sql`. DTO create/update aceptan ambos campos. **Nota de bug corregido**: `saleBlocked` no se guardaba en las páginas crear/editar porque faltaba en el body del request (el modal sí lo mandaba).

## 📦 /inventory/articulos: kardex enriquecido + responsive + más filas — 2026-07-10

- **Kardex (panel lateral)**: 2 columnas nuevas — **Cliente/Proveedor** (cliente de la factura de venta, proveedor de la compra, o el de la NC/ND) y **Responsable** (vendedor de la factura / quien cargó la compra / usuario del movimiento en ajustes-conteos-transferencias-reemplazos). Enriquecido en `stock-movements.service.getKardex` con lookup por lote de los documentos origen (sin N+1). Se quitó la columna Almacén (no aportaba).
- **Límite**: la lista de artículos pasó de 25 a **500** (como el POS: se scrollea).
- **Responsive**: en móvil la tabla se oculta y se muestra **un card por artículo** con los mismos datos.

## 🔢 Reporte Z: comprobantes siempre a 8 dígitos (ceros a la izquierda) — 2026-07-10

Los "Comprobante Inicial/Final" del libro de ventas (campos `first/lastInvoiceNumber`, `first/lastCreditNoteNumber`, `first/lastDebitNoteNumber` de `ZReport`) son cadenas de 8 dígitos, pero se guardaban sin los ceros de relleno en dos casos: al **teclearlos a mano** en el modal (ej. `1508`) y en la **auto-derivación** del Z anterior (`String(prev + 1)` en `z-reports.service.ts` bota los ceros).

- **Datos históricos (grande, prod)**: se rellenaron los 24 Z existentes con `lpad(campo, 8, '0')` solo donde el valor era numérico puro de 1-7 dígitos (69 campos: 23 fact.ini + 22 fact.fin + 14 NC.ini + 10 NC.fin; ND=0). Backup previo en `/root/backups/zreport-before-pad-*.sql`. Idempotente.
- **Código (para que no recurra)**: nuevo helper `padDoc()` en `z-reports.service.ts` que normaliza a 8 dígitos (deja intacto null/vacío/no-numérico/ya-8). Aplicado en las 3 rutas de escritura: `create` (rama nueva + rama merge) y `update`. Typecheck API verde.

## 🧾 Reporte Z: "Comprobante final" de NC leía el campo equivocado — 2026-07-10

Los reportes Z fiscales ya se registran solos en el sistema (funcionando en la empresa grande en producción). Único fallo detectado: el **Comprobante final de notas de crédito** venía vacío/cero. Con el raw real de la HKA80 (Family A) que mandó Diego por consola se vio que el bloque de números de documento va **ND antes que NC** (igual que los acumulados de montos: bloque ND en `f[16..22]`, NC en `f[23..29]`), no NC-primero como decía el manual (Tabla 65):
- `f[6]`=últ. **ND** = `00000000` (esta empresa **no emite notas de débito**, confirmado por Diego)
- `f[7]`=últ. **NC** = `00000104` ← lo que debía mostrar el Comprobante final NC
- `f[8]`=últ. **DNF** = `00000212`

El parser leía la NC de `f[6]` (=0) y la ND de `f[7]` (que era en realidad la NC). Fix en `apps/web/src/lib/fiscal-printer.ts` (`extractAndPrintZReport`, Family A): swap → `lastCreditNoteNumber=f[7]`, `lastDebitNoteNumber=f[6]`. Cruce de montos confirma el layout (NC hoy: base `f[24]`=21.688,87 + IVA `f[25]`=3.470,22 = 16% exacto). Typecheck web verde. Family B sin tocar (las tiendas usan HKA80/Family A).

## 🧹 Caja abierta (/cash/[id]): layout consolidado (resumen + detalle con pestañas) — 2026-07-09

Diego reportó que la página de la caja abierta estaba "toda regada": el detalle repartido en 3 sitios (tabla de pagos a la derecha, tabla de movimientos suelta abajo, y bloques de cobros/pagos CxC en la columna izquierda) + el resumen en un cuarto lugar → "no sé dónde mirar".

Reorganizado (dirección elegida por Diego: **resumen a la izquierda + detalle con pestañas a la derecha**):
- **Izquierda = Resumen del turno**: apertura, ventas (+ por método), Cobros CxC / Pagos CxP como líneas compactas, movimientos, vueltos, y **Efectivo esperado en gaveta destacado al final** (la cifra que importa para cuadrar).
- **Derecha = Detalle con sub-pestañas**: `Ventas` (pagos de facturas + filtro/reporte), `Cobros CxC` (recibo por recibo), `Pagos CxP` (recibo por recibo), `Movimientos` (manuales + gastos). Todo el detalle en un solo lugar; las pestañas de cobros/pagos solo aparecen si hay datos.
- La tabla de movimientos que colgaba suelta al fondo ahora vive en su pestaña. Cobros/pagos **recibo por recibo** (Hora · N° recibo · cliente/proveedor · método · USD · Bs), como la tabla de ventas — Diego pidió verlos como las facturas. Requirió un pequeño añadido en `getSessionSalesData` (arrays `receiptCollections`/`receiptPayments` con cliente/proveedor). Typecheck API+web verde.
- **Replicado en sesiones cerradas (`/cash/sessions/[id]`) — 2026-07-10, a título de PRUEBA**: la columna derecha de la vista read-only ahora tiene las mismas sub-pestañas (`Ventas` · `Cobros CxC` · `Pagos CxP` · `Movimientos`) recibo por recibo, reusando el mismo endpoint `/summary`. **Queda marcado como prueba en esta nota** (sin ningún indicador visible en la UI) porque **aún no se sabe cómo lo va a pedir el cliente** — puede cambiar/revertirse más adelante. La columna izquierda (resumen + arqueo) quedó igual. Typecheck web verde.
- Pendiente/opcional: replicar el mismo layout en el **modal de cierre** (botón "Cerrar caja" en `/cash/[id]`) — se deja **como está por ahora** (cobros/pagos por método, compacto), a la espera de la decisión del cliente.

## 🧾 Gastos a crédito → CxP (se pagan con recibo, como una compra a crédito) — 2026-07-09

Tercer cambio de gastos: poder registrar un gasto **a crédito** que genera una **cuenta por pagar** y se paga después con un recibo de pago, igual que una compra a crédito. Decisión de Diego: el gasto a crédito **siempre se le debe a un proveedor** → se reutiliza todo el sistema de CxP/recibos existente (mínimo código nuevo).

- **Schema**: `Expense` gana `isCredit`, `creditDays`, `supplierId` (+ relación); `Payable` gana `expenseId` (único) + relación. `Payable.purchaseOrderId` ya era opcional → un CxP de gasto es un Payable con `expenseId` + proveedor, sin orden de compra. Migración `IF NOT EXISTS` + `fix-schema.sql`.
- **Backend `create`**: si `isCredit` → exige proveedor, **NO** crea movimiento de caja, y crea un `Payable` (PENDING, `dueDate = fecha + creditDays`, `netPayable = monto`, `description = "Gasto: …"`). El gasto queda registrado (cuenta como gasto al incurrirse, accrual); la deuda vive en la CxP.
- **Recibos/CxP**: sin cambios de fondo — el CxP del gasto aparece bajo su proveedor en documentos pendientes y se paga con el recibo de pago normal (que, atado a una caja, mueve la gaveta vía el arqueo que lee recibos, hecho antes en esta sesión). Se ajustó la etiqueta (`payable.description` → "Gasto: …") y la búsqueda de pendientes (por descripción/documento, no solo N° de orden).
- **Guards**: no se puede borrar un gasto con CxP asociada; no se pueden editar montos/tasa/fecha/proveedor de un gasto a crédito que ya generó CxP (se gestiona por la CxP).
- **Frontend**: toggle "A crédito" + selector de proveedor + días en el form (oculta el tab "pago desde caja"); badge **CRÉDITO** en el listado; el PDF del gasto muestra condición/proveedor/vencimiento/estado. Typecheck API+web verde.

## 💸 Gastos: tasa editable por día + PDF individual — 2026-07-09

Dos de los tres cambios pedidos para gastos (el tercero, gastos a crédito → recibo/CxP, queda para diseñar):

**1) Tasa a cobrar = la del día del gasto y editable.** Antes el gasto usaba SIEMPRE la tasa de HOY (create y update), y fallaba si hoy no había tasa.
- `create` (`expenses.service.ts`): nueva `resolveExpenseRate(edited, date)` → prioriza la tasa editada; si no, busca la del día de la FECHA del gasto (`caracasDateKey(date)`). DTO: nuevo `exchangeRate?`.
- `update`: recalcula con la tasa **editada o la ya guardada del gasto** (nunca la de hoy). Si tiene `CashMovement` vinculado, lo sincroniza en la misma transacción (arqueo no se descuadra).
- Frontend (`expenses/page.tsx`): input **editable** "Tasa a cobrar"; al cambiar la fecha trae la tasa de ese día (`/exchange-rate/by-date`); las conversiones USD↔Bs usan la tasa del form.

**2) PDF individual del gasto** (para archivar). Nuevo `ExpensePdfService.generateOne(id)` → comprobante de una página (logo/empresa, datos del gasto, caja de montos USD/tasa/Bs, notas, firmas). Endpoint `GET /expenses/:id/pdf`. Botón de descarga (📄) por fila en el listado. Typecheck API+web verde.

## 🛒 Form de EDICIÓN de compra a paridad con el de CREACIÓN — 2026-07-09

Diego reportó que `/purchases/[id]/edit` no era igual al de carga (`/purchases/new`): le faltaban teclas rápidas, poder crear/editar proveedores y productos inline, etc. El de edición era una versión simplificada. Se **regeneró usando el de creación como plantilla canónica**, conservando solo su lógica propia (cargar la factura PENDING + guardar con PATCH).

Lo que ahora tiene el de edición (antes solo estaba en creación):
- **Teclas rápidas**: F9 agrega línea (y enfoca su buscador); flechas ↑/↓ + Enter + Esc para navegar el dropdown de proveedores y los resultados de productos.
- **Proveedor**: botones "Nuevo"/"Editar" con `SupplierFormModal` inline + navegación con teclado y scroll al resaltado.
- **Productos**: botón "Nuevo articulo" y lápiz "Editar" por fila con `ProductFormModal` inline; auto-foco en la fila nueva.
- **Cálculo**: se incorporó `serieIsVatExempt` (serie exenta → ítems exentos), que faltaba en edición.
- **Omisión deliberada**: NO se portó el auto-relleno de condiciones de crédito por proveedor (keyed a `supplierId`), porque al cargar la factura sobreescribiría los días de crédito ya guardados. Se documentó en el código.
- Lógica de edición intacta: solo edita facturas `PENDING`, PATCH a `/purchases/:id`, vuelve al detalle. Typecheck web verde.

## 🔒 Costo manual por producto (no lo tocan compras ni reemplazos) — 2026-07-09

Diego pidió un flag por producto para **congelar el costo**: si está tildado, ninguna operación automática le cambia el `costUsd`. Replica el patrón existente de `manualPrice` pero para el costo.

- **Schema**: `Product.manualCost Boolean @default(false)` + migración `20260709160000_product_manual_cost` (`ADD COLUMN IF NOT EXISTS`) + añadido a `deploy/fix-schema.sql`.
- **Recepción de compra** (`purchase-orders.service.ts`): si `manualCost`, `costUsd` se congela (`newCost = product.costUsd`); el precio se recalcula sobre el costo viejo → no cambia. El **StockMovement sigue guardando el costo real de la factura** (histórico fiel).
- **Reemplazo de inventario** (`inventory-replacements.service.ts`): mismo guard en el producto que ENTRA; la línea histórica del reemplazo conserva el costo derivado real.
- **Importación de Excel**: NO respeta el flag a propósito (decisión de Diego) — una re-importación explícita sí sobreescribe el costo.
- **UI** (`catalog/products/[code]`): checkbox "Costo manual 🔒" junto al costo (habilita editarlo a mano; al editarlo el precio se recalcula solo). Candadito 🔒 junto al nombre en el listado de productos.
- Default `false` → comportamiento idéntico al actual. Typecheck API+web verde.

## 🧾 Fix crítico: parseo del reporte Z (campos corridos +1) — 2026-07-09

Diego reportó que el reporte Z **sí se guardaba pero con los datos corridos**: el N° Z traía una fecha (260708 en vez de 0023), ventas exentas traía la base imponible (28154.04 en vez de 140.04), la base traía el IVA (4504.65), el IVA quedaba en 0, el total salía mal (32658.69 en vez de 32798.73) y el "comprobante final" traía una fecha (260709).

Causa (confirmada con el **raw real** de una HKA80 que mandó Diego por consola): la respuesta `U0X` **no trae eco del comando** — `f[0]` ya es el primer dato (el N° Z), pero el parser asumía eco en `f[0]` y empezaba a leer en `f[1]`, corriendo **todos** los campos +1. El orden real coincide exacto con la Tabla 65 (U0Z) que ya estaba documentada en el código.

Fix (`apps/web/src/lib/fiscal-printer.ts`, `extractAndPrintZReport`, Family A):
- `zNumber` ← `f[0]`; ventas `f[9..15]`, ND `f[16..22]`, NC `f[23..29]`, IGTF `f[30..35]`.
- Comprobantes: últ. factura `f[3]`, últ. NC `f[6]`, últ. ND `f[7]`. `U0X` no trae "primer" número ni conteos → conteos en 0 (antes tomaban números/fechas erróneos).
- Family B: mismo desfase −1 aplicado por consistencia (mismo protocolo sin eco), **sin verificar** con printer B real (las tiendas usan HKA80/Family A).
- **Verificado** contra el raw real: `f[0]=0023→N°Z 23`, `f[9]=140.04 exentas`, `f[10]=28154.04 base`, `f[11]=4504.65 IVA`, total 32798.73 ✓. Todos los Z guardados ANTES del deploy quedan mal en BD pero conservan `rawResponse` → se pueden re-parsear (script pendiente si Diego quiere corregirlos).

## 💵 Reintegro parcial de nota de crédito — 2026-07-09

Diego reportó un 400 al reintegrar en efectivo el **saldo restante** de una nota de crédito: cliente devolvió una factura de $119 (nota de crédito de $119), luego usó $107.10 en una compra nueva (saldo a favor) y quería reintegrar los **$11.90** restantes en efectivo — no lo dejaba.

Causa: el recibo aplicaba la nota por su **total ($119)**, ignorando el `amountUsd` (restante) que el frontend ya mandaba, así que el pago exigía $119 y $11.90 < $119 → 400.

Fix (backend puro, `receipts.service.ts`):
- `create`: la nota se aplica por su **restante** (`totalUsd − paidAmountUsd`), aceptando monto parcial (Bs histórico proporcional).
- `post`: **suma a `paidAmountUsd`** de la nota (re-lee fresco + valida saldo) y marca `appliedAt` **solo al consumirse del todo**.
- El frontend ya mandaba el restante (`/pending-documents` lo calcula) → sin cambios de frontend, sin schema/migración. Recibos POSTED siguen inmutables (no hay reversa que descuadre).
- **Verificado E2E** en la copia: reintegro de $11.90 → nota saldada (107.10 compra + 11.90 efectivo) + egreso de caja. Alinea el reintegro con cómo el saldo a favor del POS ya consume la nota parcial.

## 🧾 Recibos CxC/CxP entran a la caja (arqueo + cierre + PDF + vista global) — 2026-07-09

Diego reportó que un cobro por recibo ($2000 en DÓLAR efectivo, RCB-0001) no aparecía en la caja. Causa: la función estaba **planificada** (`docs/.../2026-06-21-recibos-afectan-caja.md`) pero **nunca implementada** — `cash-registers.service` no leía `Receipt` en ningún lado. Se implementó la **Fase 1 completa** del plan (solo lectura, sin migración):

- **Arqueo** (`getSessionSalesData`): lee los `Receipt` POSTED de la sesión (excluye reintegros con total negativo, que ya crean su `CashMovement`). Los cobros CxC en **efectivo suman** a la gaveta y los pagos CxP en efectivo **restan** (`cashExpected = ... + collectionsCash − cxpCash`). Devuelve desglose por método.
- **Cierre**: automático (`closeSession`/`getSessionSummary` reusan el helper → snapshot persistido los incluye).
- **Vista global** (`getGlobalMovementsData`): filas `kind:'RECEIPT'`; los cobros CxC entran a `byMethod` (cotejo "todos los Zelle"); `summary` con `collection*`/`cxp*`.
- **PDFs**: cierre (`generate`) con secciones "COBROS CxC / PAGOS CxP"; global (`generateGlobalReport`) agrupa cobros por método + sección CxP.
- **Frontend**: bloques "Cobros CxC / Pagos CxP" en el modal de cierre, panel de sesión en vivo, detalle read-only de sesión; y filas + tarjetas en `/cash/movements`.
- Respeta método: efectivo mueve la gaveta, electrónico solo aparece en desglose. **Sin schema ni migración.**
- **Caveat:** sesiones ya cerradas usan snapshot persistido → no cambian retroactivamente (aplica a cierres futuros).
- **Verificado E2E** contra la copia de prod: RCB-0001 ($2000 DÓLAR) ya suma al `cashExpectedUsd` (3278) y aparece en el summary global (collectionUsd=2000); PDFs de cierre y global generan 200/%PDF. Typecheck API+web verde.

## 💳 Corregir método de pago de una factura + fix IGTF del saldo a favor — 2026-07-09

Dos cosas del POS/facturación:

### Corregir método de pago (ADMIN/SUPERVISOR)
Por la alta rotación de cajeros y la cantidad de puntos/pago móvil, a veces eligen el método equivocado. Se agregó, en el detalle de la factura (`sales/invoices/[id]`, pestaña Pagos), un botón **"Corregir métodos de pago"** (solo ADMIN/SUPERVISOR) que permite cambiar el **método + referencia** de cada pago.
- Backend: `PATCH /invoices/:id/payments` (guard de rol) → `updatePaymentMethods` valida **mismo tipo** (`isDivisa`/`isCash`/`createsReceivable` iguales); **no toca IGTF, totales ni CxC** — solo corrige el desglose del arqueo.
- El dropdown usa `/payment-methods/flat` (los **puntos hijos** seleccionables, no el grupo "Punto de venta").
- Aviso si la factura ya se imprimió fiscal (se corrige la BD, no el ticket físico; el libro fiscal no usa el método).

### Fix: el saldo a favor generaba IGTF en el POS
Bug: en el POS, usar "Saldo a favor" del cliente **generaba IGTF fantasma**. Causa: el pago se creaba con `isDivisa: true` (truco para que el input fuera en USD), y ese flag lo usa el cálculo de IGTF/vuelto → lo contaba como divisa. El backend ya estaba bien (usa el flag real de la BD, `isDivisa=false`), así que había descuadre POS vs factura guardada.
- Fix limpio (`sales/pos/page.tsx`): el pago de saldo a favor ahora es `isDivisa: false`; se agregó el predicado `usdInput` (`isDivisa || pm_saldo_favor`) para mantener el input en USD (Bs derivado) sin que cuente como divisa en IGTF ni vuelto.

Ambos frontend + (el de método) un endpoint backend. Sin schema ni migraciones. Typecheck API+web en verde.

## 💲 Ajuste de inventario: costo editable por ítem (reporte + CxC/CxP) — 2026-07-09

Diego pidió poder **editar el costo por ítem** en `/inventory/adjustments`, viendo el costo según el modo elegido (costo puro o costo+brecha), y que **el reporte y la CxC/CxP tomen ese costo**.

- **Modelo:** `InventoryAdjustmentItem.unitCostUsd Float?` (null = usar el costo calculado del producto; con valor = costo fijo del ajuste). Migración `20260709140000_adjustment_item_unit_cost` (aditiva, `ADD COLUMN IF NOT EXISTS`) + línea en `deploy/fix-schema.sql`.
- **Backend:** el DTO de items acepta `unitCostUsd`; `updateItems` lo persiste; el **total de la CxC/CxP** (proceso) y el **PDF** usan `costo = unitCostUsd ?? (costo producto + brecha si modo BREGA)`. El **movimiento de stock sigue con el costo base** del producto (decisión de Diego — el costo editado solo afecta reporte + cuenta).
- **Frontend (`adjustments/[id]`):** columna editable **"Costo $" / "Costo+brecha $"** (según `costMode`), pre-llena con el costo efectivo; el total y la CxC/CxP toman lo editado. Al guardar/procesar se persiste el costo de **todos** los ítems → **conservar lo editado** (la CxC no cambia sola aunque cambie el costo del producto después).
- Retrocompatible (ítems viejos `unitCostUsd=null` → calculan como antes). Verificado local: migración aplicada a `trebol_db`, cliente regenerado, typecheck API+web en verde, query real OK.

## 🔒 Candado fiscal: NC de venta debe imprimirse en la misma máquina que la factura — 2026-07-09

Riesgo detectado por Diego: se podía imprimir la **nota de crédito fiscal (devolución)** en una caja/máquina fiscal **distinta** a la que emitió la factura. Como la NC referencia la factura por máquina (`iI*`), imprimirla en otra máquina la registra en una memoria fiscal que **no tiene la factura** → descuadra el Z y el libro por máquina.

**Solución (frontend, verificación por serial físico):** `sendToFiscalPrinter` (`fiscal-printer.ts`) acepta un `guard` opcional; antes de imprimir lee el serial de la máquina conectada (comando **S1**) y lo compara con `invoice.fiscalMachineSerial`. La pantalla de la nota (`credit-debit-notes/[id]`) lo pasa en sus dos rutas (confirmar+imprimir y reimprimir).
- **Coinciden** → imprime normal. **Difieren** → **alerta grande** (a qué caja/máquina pertenece la factura vs. la conectada) con opción de **continuar** (por si el serial quedó mal configurado). **No se puede leer** → no bloquea.
- Elegido **avisar-no-bloquear** (no bloqueo duro) porque aún no hay impresora fiscal a mano para validar; si cancela, la nota queda confirmada pero sin imprimir → se reimprime desde la caja correcta.
- Frontend puro, retrocompatible (sin `guard` no cambia nada), y la nota ya guarda el `machineSerial` real → un override queda auditable. **Pendiente validar con la impresora fiscal real.**

## 🧾 PDFs (vertical + texto que se montaba) y 4 ajustes menores — 2026-07-09

Sesión de pulido tras el arranque de la grande.

### PDFs — orientación y solapamiento de texto
Diego notó PDFs en horizontal y que, cuando un nombre ocupa 2 líneas, se montaba sobre la fila siguiente. Se auditaron los **18 generadores** (excluidos los libros fiscales, que se exportan desde el front). **11 arreglados**:
- **Conteo físico** (hoja) y **Movimientos de caja detallado** (`generateGlobalReport`): de horizontal a **vertical**.
- **Altura dinámica** (se mide `heightOfString`, la fila crece, los montos quedan a la derecha en 1 línea) en: conteo físico (hoja + diferencias), movimientos de caja, **factura al cliente**, cotización, ajuste de inventario, los **7 reportes** de ventas/comisiones (un solo helper `drawTableRow`), programación de pagos, gastos, recibo cobro/pago y nota crédito/débito.
- Sanos (ya protegidos): payables, receivables, inventory-replacements, inventory-alerts, islr, retention-vouchers, purchase-orders, labels, reporte por vendedor.

### 4 ajustes menores
1. **Cédula del cliente en las comandas** (factura y devolución): `findPending` trae `documentType`+`rif`; `print-monitor.tsx` la muestra bajo "Cliente:" en las 2 rutas (agente ESC/POS + respaldo `window.print`). **No se tocó el agente** (la comanda se arma en el navegador).
2. **Columna Existencias** en el borrador del ajuste de inventario (`INCLUDE_DETAIL` trae stock por almacén; el front toma el del almacén del ajuste).
3. **Hoja de conteo con/sin columna de existencia**: el botón "Imprimir hoja de conteo" abre un mini-menú de 2 opciones; el PDF y el controller aceptan `?stock=1` (muestra `systemQuantity`).
4. **Búsqueda libre en /receivables**: el campo (antes "Ref / Orden") ahora hace **OR** por ref + nombre + cédula del cliente (directo y vía factura); aplica a la lista y al reporte PDF.

**Solo backend + frontend, sin cambios de schema ni migraciones. Agente intacto.** Typecheck de API y web en verde.

## 🚀 GO-LIVE empresa grande (inversiones): migración de datos reales a producción — 2026-07-08 (arranque 09-jul)

Se preparó y subió a producción (inversiones) la **data real definitiva** para el arranque del 09-jul. Todo se **ensayó y validó primero en una copia local** (contenedor `postgres:16-alpine` aislado en :5433), y solo al final se empujó a prod con freeze + respaldo de rollback + swap atómico.

### Qué se hizo (en este orden)
1. **Comparación respaldo base vs prod**: confirmado que restaurar el respaldo base NO servía (es anterior a las fotos/tienda → las perdía). Se optó por **borrado quirúrgico** de la data de prueba.
2. **Borrado quirúrgico** (transacción, con reposición de stock): se eliminaron 3 facturas de prueba + pagos + caja + 2 stock movements + 4 pedidos online + comandas. Conserva fotos, usuarios/claves, config, anticipo. Validado contra base (solo diferían fotos +3, tasas +2, esquema nuevo).
3. **Brecha 45 → 35** en CompanyConfig (hoy la cambiaron en Wensoft; los PVP del export ya venían con 35%).
4. **Migración desde `nueva-lista.xlsx`** (export Wensoft, 9.210 refs) con script `packages/database/prisma/_golive-migracion.ts` (dry-run + apply):
   - **SYNC 9.207** existentes: costo, precio, ganancia%, **nombre** (53 reordenados) y existencia.
   - **3 productos nuevos** creados (FER05119, PLO04371, CON03257).
   - **6.505 movimientos `ADJUSTMENT_IN` `reason='Carga inicial desde Wensoft'`** (uno por producto con stock>0) → **TRAZABILIDAD** (el error de cargas previas era meter existencia sin movimiento). Patrón calcado de la empresa chica.
   - 51 "solo en BD" (servicio `0` + cables desactivados) se dejaron como estaban; Diego luego los desactivó + categorizó.
   - 2 Excel de control: `REPORTE-nuevos-a-crear.xlsx`, `REPORTE-solo-en-BD.xlsx`.
   - Validado: 9.210 precios = PVP del Excel (0 descuadres), invariante stock=Σmovimientos (0 descuadres), match por code correcto (nombres 99.7% iguales).
5. **Push a prod (Opción A, reemplazo total)**: freeze (`pm2 stop trinity-api`) → respaldo rollback `/root/backups/pre-golive-20260709-0036.dump` → `DROP/CREATE trinity_db` + `pg_restore` de la copia validada → API arriba. Verificado en prod: 9.261 productos, 6.505 movimientos, 0 facturas, brecha 35, 3 fotos, precio 14111001=9.23, tasa hoy (8-jul) y mañana (9-jul).
6. **Usuarios almacenistas (WAREHOUSE)** para las comandas: `ander19029225@gmail.com` (Anderson Acosta) y `fmariagabriela@gmail.com` (Maria Ferrer) → clave **`Almacen10`**, `mustChangePassword=false`. Login verificado 201 contra la API de prod. Solo consultan.
7. **Migración de CLIENTES** desde `clientes_limpios.csv` (47.903 filas, export del sistema viejo ya limpio/dedup). Script `packages/database/prisma/_migrar-clientes.ts` (idempotente por `documentType+rif`, lotes con transacción + fallback fila-a-fila, dry-run por defecto, log de fallidos). Se corrió **en el server** (BD local al script) con respaldo previo `/root/backups/pre-clientes-20260709-0121.dump`. Flujo: inspección CSV → dry-run → muestra 100 → carga full. Resultado: **9 → 47.905 clientes** (47.797 creados, 106 actualizados, 0 saltados, 0 errores). Mapeo: RIF `J-003677949` → `documentType='J'` + `rif='003677949'` (texto, conserva ceros); tel/dir vacíos → `NULL`. Validado: 0 duplicados `(documentType,rif)`, encoding/acentos OK, CLIENTE FINAL (V-00000000) intacto. CSV con PII **borrado del server** tras la carga. **Hallazgos reportados (no corregidos):** conteo de vacíos del CSV difería levemente de lo indicado (tel 9.561 vs 9.664, dir 24.288 vs 24.443) y ~158 teléfonos no empiezan en 0 (100 con código país `58`, 106 con <10 dígitos) — ruido menor de la fuente, no bloqueó.

### Notas
- La clave real del admin la puso Diego en la copia antes del push (se preservó). Las claves de los otros 24 usuarios intactas.
- Respaldo de rollback en el server; borrar en unos días si todo va bien.
- La tasa BCV la cubre el cron 8/10pm + catch-up 7am + banner manual (código sin tocar).

## 🏷️ POS: descuento en lote a todas las líneas — 2026-07-08

Diego pidió poder aplicar el **mismo descuento a todos los ítems** de la factura de una sola vez (con 10+ ítems ponerlo uno por uno es fastidioso). Implementado en `sales/pos/page.tsx`.

- **Control "Descuento a todos"** en la cabecera del carrito (aparece con **2+ ítems**): input de % + botón **"Aplicar a todos"** (Enter también aplica en desktop) + botón **"Quitar"** (resetea a 0). En desktop y en la vista móvil del carrito.
- Como cada línea **sigue siendo editable**, el caso "seleccionable" queda cubierto: se aplica a todos y se pone 0 a las que no aplican.
- **100% frontend, sin backend ni migración.** Solo escribe el `discountPct` por línea que **ya viajaba** a todos los payloads. Sin tope ni clave dinámica (coherente con el descuento por línea existente).
- **Verificado end-to-end** que el descuento se refleja bien: el backend recalcula subtotal, IVA sobre la base descontada, montos en Bs y guarda `discountPct` + totales descontados en `InvoiceItem`; los reportes (período/vendedor/cliente/producto/margen), dashboard, libros y el PDF de factura leen esos totales guardados → todo con descuento.
- **⚠️ Excepción conocida y ACEPTADA por Diego (Opción A):** el **reporte de comisiones** calcula la base sobre `unitPriceWithoutIva` = precio **sin** descuento (`sellers.service.ts:210`), así que la comisión del vendedor **NO baja** al dar descuento (el descuento lo absorbe la empresa). El "Total vendido" de ese mismo reporte sí refleja el descuento. Comportamiento pre-existente, se deja así a propósito.

## 🛒 Tienda online: mejoras de checkout + captura de pago + plan de tasa BCV — 2026-07-08

Jornada sobre la tienda (`trebol-shop`, corre local en :3005 apuntando a **prod inversiones**). Diego revisó la tienda y pidió mejoras; se implementaron y la **captura de pago se desplegó a inversiones**.

**🚀 VITRINA PÚBLICA EN VERCEL (2026-07-08):** se hizo merge fast-forward `tienda-snapshot` → `main` (main tenía la tienda VIEJA con BD/NextAuth → reemplazada por la versión snapshot; se borraron `prisma/`, `next-auth`, etc.). **De aquí en adelante la tienda se trabaja en `main`** (Vercel despliega esa rama). Env vars en Vercel: `NEXT_PUBLIC_STORE_CDN` + `TRINITY_API_URL` (se limpiaron las 6 viejas de BD/NextAuth/Cloudinary). Deploy OK. **Falta solo:** conectar el dominio propio `tienda.eltrebol.app` (Vercel Domains + DNS) — hoy vive en la URL `*.vercel.app`.

### ✅ Mejoras de checkout (tienda — corren en local, PENDIENTE commitear a `tienda-snapshot`)
- **Cantidad editable** (`components/cart/QuantityStepper.tsx`): input numérico entre los +/- en carrito lateral y checkout (para cantidades altas tipo bloques). Mínimo 1; quitar con papelera.
- **Layout del form a 2 columnas** en escritorio (Nombre│Teléfono, Cédula│Email), apilado en móvil; comentarios a 3 líneas → menos scroll. Se ensanchó la columna del form.
- **Selector de entrega**: "Retiro en tienda" preseleccionado + "Delivery — Próximamente" deshabilitado. El backend ya soportaba `deliveryMethod`.

### ✅ Captura de Pago Móvil — DESPLEGADO a inversiones (commit `ebcdaa8`, verificado)
- **Backend Trinity:** `OnlineOrder.paymentProofUrl` (migración `20260708120000_online_order_payment_proof` + `fix-schema.sql`). `/public/orders` acepta `paymentProof` (base64), lo comprime en el navegador (WebP ≤1600px) y Trinity lo sube a **Spaces** (`orders/proof/<uuid>`, URL no adivinable) reusando `SpacesService`; compensación (borra el objeto) si la BD falla.
- **Frontend:** subida opcional en el checkout (con miniatura/quitar) + en Trinity `/store/orders/[id]` se ve la miniatura con **lightbox**.
- **Verificado en prod:** `/public/orders` ya acepta `paymentProof` (respondió "Producto no disponible", no error de whitelist). El deploy también arrastró el fix pendiente `a6974a6` (fila clickeable + ref editable).
- ⚠️ Privacidad MVP: la captura queda en Spaces con lectura pública pero URL impredecible; blindar tras login de Trinity si se quiere más adelante.

### 🔜 PRÓXIMO: precios en Bs en la tienda + tasa BCV automática (plan acordado con Diego)
Contexto: la tienda debe mostrar USD **y** Bs como Trinity, pero nadie puede actualizar la tasa a mano en la web → automatizar.
- **Ya existe** (no había que inventar): el snapshot ya trae `rate` + `priceBs` por producto (`store-export.builder`), y la tienda ya lee `priceBs`; solo falta mostrarlo. El **scraper BCV ya existe** (`exchange-rate.service.fetchFromBcv`, cheerio, resuelve el cert SSL del gobierno), pero **no hay cron** que lo dispare/guarde (hoy es 100% manual).
- **Entrega A ✅ (tienda, commit `b5f93c2` en `tienda-snapshot`):** "$X / Bs Y" en tarjeta, detalle, carrito y checkout (`formatBs`). Solo si `priceBs > 0`.
  - **FIX del carrito (commit `9c5de24`):** el carrito se persiste en localStorage con el producto (incl. `priceBs`) → mostraba la tasa del día en que se agregó el ítem (Diego lo cazó: $119 daba Bs 80.316 = tasa de ayer, cuando la de hoy es 685,94). Ahora `syncFromCatalog()` re-baja `catalog.json` (cache-bust 60s) y refresca precio/tasa/nombre/stock por `code` al montar, al abrir el carrito y al entrar al checkout. El listado/detalle ya estaban frescos; era solo el carrito.
- **Entrega B ✅ DESPLEGADA a inversiones (commit `f63d854`, sin migración):** cron diario **8pm y 10pm Caracas** (`timeZone:'America/Caracas'`) que scrapea BCV (`ExchangeRateService.fetchAndSave`) y hace `upsert` **bajo la fecha de MAÑANA**; + **7am** red de seguridad que guarda bajo HOY si faltara. Nunca pisa una tasa MANUAL; si el scrape es `null` no toca nada. Scraper verificado en vivo (`#dolar strong` → 685,94). Va **solo en inversiones** por ahora (eltrebol lo recibe en su próximo deploy; es seguro y le quita el error matutino "registra la tasa").
  - **✅ VERIFICADO (2026-07-08, después de 8pm):** el cron corrió y guardó la fila de **2026-07-09 = 700,2249 `source=BCV`** (`createdAt` 07-09 00:00 UTC = 8 PM Caracas del 08-jul). Cron de tasa automática **confirmado funcionando en inversiones**. (Comando de chequeo: `ssh root@134.209.164.59 "sudo -u postgres psql trinity_db -c 'SELECT date, rate, source FROM \"ExchangeRate\" ORDER BY date DESC LIMIT 3;'"`.)
- **Cambio clave:** las 2 consultas de tasa de la tienda (`store-export.fetchData` y `public.service.createOrder`) pasan de *"la más nueva por fecha"* (`findFirst desc`) a **"la última con fecha ≤ hoy"** → auto-cambia a medianoche, NO se adelanta con la fila de mañana pre-cargada, y si BCV se cae cae a la última buena (no muestra Bs 0). **El POS NO se toca** (ya usa fecha exacta = hoy; bonus: pre-cargar mañana elimina el error matutino "registra la tasa antes de facturar").
- **BCV/fines de semana (aclarado por Diego):** BCV publica el viernes la tasa del lunes y por ley aplica sáb/dom/lun; el cron corre TODOS los días llenando la fecha de mañana → no hay huecos. El único riesgo real es que la web se caiga → lo cubre "≤ hoy".
- **⚠️ Pendiente para el jefe** (memoria `pedido-online-tasa-facturacion`): el pedido ya congela su tasa al crearse (`exchangeRate`/`totalUsd`/`totalBs`/`priceBs`), así cuadra con lo que pagó el cliente aunque se procese al día siguiente. Falta decidir con el jefe qué tasa usa la **factura** al facturar el pedido al día siguiente (tasa del pedido vs tasa de emisión → diferencial cambiario fiscal).

## 🔜 PARA MAÑANA (2026-07-08 a primera hora) — Tienda online

Se cerró la jornada del 07-jul contento con el avance. La tienda quedó **funcionalmente completa** (A+B+C desplegadas a inversiones), corriendo en local. **Falta:** el punto #3 (facturar en POS) y publicar la vitrina en Vercel.

### 1. Facturar el pedido en el POS (#3 — pendiente de decisión + implementar)
Diego probó `/store/orders` y pidió: (✅ hechos) fila clickeable + referencia de Pago Móvil editable; (⏳ pendiente) **poder facturar el pedido en el POS**. Es "Fase 2", tiene decisión de diseño. Se le hicieron 2 preguntas pero **quería aclarar algo antes de decidir → retomar la conversación**:
- **Enfoque:** (recomendado) botón "Facturar en POS" crea una **pre-factura** con los items → aparece en "Facturas en espera" del POS → el cajero la cobra normal, pedido queda FACTURADO+enlazado. Alternativas: cargar items en el carrito del POS / dejarlo manual.
- **Cliente:** (recomendado) crear/reusar Cliente por cédula y enlazarlo a la factura. Alternativa: sin cliente (genérico).
- **⚠️ Caveat cron:** las pre-facturas PENDING de días anteriores se borran de madrugada → facturar el mismo día (que es lo normal). Al implementar: mapear `OnlineOrderItem.code` → `productId`; `CreateInvoiceDto` acepta `{customerId?, cashRegisterId?, sellerId?, items:[{productId,quantity,unitPrice?}]}`; marcar `OnlineOrder` FACTURADO + guardar `invoiceId`. Revisar `invoices.service.create` antes.

### 2. Desplegar los fixes #1+#2 a inversiones (rápido, bajo riesgo)
Commit `a6974a6` (fila clickeable + ref editable) está en `main` **pusheado pero SIN desplegar**. El `/store/orders` de prod todavía no tiene esos fixes. Comando (pedir OK a Diego): `ssh root@134.209.164.59 "cd /opt/Trinity && git pull origin main && bash deploy.sh"`. Solo código, sin migración.

### 3. Publicar la vitrina en Vercel (el gran final)
La tienda (`trebol-shop`, rama `tienda-snapshot`, pusheada a GitHub) solo corre local en `:3005`. Para hacerla pública:
- Conectar el repo `trebol-shop` a **Vercel** apuntando a la rama `tienda-snapshot` (o mergear a main primero). **Lo hace Diego** (su cuenta).
- Env vars en Vercel: `NEXT_PUBLIC_STORE_CDN="https://trinity-inversiones.nyc3.cdn.digitaloceanspaces.com"` + `TRINITY_API_URL="https://api.inversiones.eltrebol.app"`.
- Ajustar `CORS_ORIGIN` en el `.env` de inversiones agregando el dominio de la tienda (separado por coma).
- Dominio: `tienda.eltrebol.app` (subdominio gratis) o uno propio. DNS lo hace Diego.

### Estado y cosas a tener en cuenta
- **Trinity `main`** (GitHub al día): A+B+C desplegadas a inversiones hasta commit `8055651`; fixes #1/#2 (`a6974a6`) pendientes de deploy.
- **Store `trebol-shop` rama `tienda-snapshot`** (GitHub al día): Parte B + fixes + campo Pago Móvil en checkout. NO mergeada a main, NO en Vercel.
- **Reiniciar el dev de la tienda mañana:** `cd C:\Users\Diego\Desktop\trebol-shop && PORT=3005 npm run dev` (el `.env.local` ya existe; abre `localhost:3005`).
- **Deploy lo hace/autoriza Diego** (pedir OK para cada deploy, regla dura).
- **Config post-deploy:** asignar módulo `store` a roles no-ADMIN en Ajustes→Permisos por rol si se quiere (ADMIN ya lo tiene).
- **Sugerencia:** hacer un **pedido de prueba** desde la tienda local para ver el flujo end-to-end en `/store/orders` (cae real en prod; se puede cancelar).
- **Recordatorios técnicos:** export por evento (~1 min al editar precio) + cron 10min respaldo; CDN de Spaces cachea >60s → tienda lee con cache-bust 60s; `/public/orders` recalcula precios en Trinity; en prod hay 2 productos `showInStore` (CON00076, CON00934) y CON00934 tiene galería de 3 fotos.

## 📋 PENDIENTES

### Validaciones POS — ✅ DESPLEGADAS a ambas empresas (Session 75, commits `e58626c` + `b1a1b80`)
- **Precio 0 bloqueado** (la máquina fiscal rechaza líneas en 0): el POS (`sales/pos`) no deja agregar al carrito un producto con `priceDetal <= 0` ni sobrescribir el precio a 0; `invoices.service` (`create()` y `pay()`) rechaza cualquier línea con precio ≤ 0 (`BadRequestException`). **LIVE.**
- **Descuento máximo 90%**: el POS topa el descuento masivo y por línea a 90% (aviso + `max="90"`); backend rechaza `discountPct > 90` en `create()` y `pay()`. **LIVE.**
- **⚠️ Incidente de deploy (resuelto):** el primer deploy dejó `trinity-api` en crash-loop (`Cannot find module dist/main.js`). Causa: los scripts scratch `_*.ts` que se commitearon en `apps/api/` hacían que `nest build` (sin `include` en tsconfig) los compilara junto a `src/`, desviando el `rootDir` → `main.js` salía en `dist/src/`. **Fix `b1a1b80`:** `apps/api/tsconfig.json` con `rootDir:"./src"` + `include:["src/**/*"]` + `exclude:["_*.ts"]`. Prod restaurada en ambas (git pull + `rm -rf dist` + `nest build` + `pm2 restart trinity-api`). LECCIÓN: nunca commitear scratch `_*.ts` sin excluirlos del build.

### Otros pendientes de fotos (Fase 2)
- **POS: al ampliar la foto, mostrar la descripción** — 🚧 EN PROGRESO (Session 75, retomar mañana). **NO desplegado, NO commiteado.**
  - Backend a medias **SIN COMMIT** (solo working tree local): `products.service.ts` (búsqueda por SQL crudo, ~línea 230) — se le agregó `p.description` + `p."primaryImageMediumUrl"` al SELECT y al `.map()`. El otro path (findMany con `include`) ya los trae.
  - **FALTA:** frontend del lightbox en `sales/pos/page.tsx` — estado `lightboxUrl` (~L204, string), se abre en L1889/L3175 (`setLightboxUrl(...)`), se renderiza en ~L2252. Guardar también nombre+descripción del producto y mostrarlos junto a la imagen ampliada. Luego commit + deploy.
- Carga masiva por lote (Flujo C: cruzar por código/supplierRef), galería en la ficha del producto.
- Barrido de huérfanos en Spaces: solo-servidor con guardas (local comparte bucket con prod → peligroso).
- Script preservar fotos al restaurar el respaldo base (día de la migración).

## 🛒 TIENDA ONLINE — Partes A+B+C DESPLEGADAS (falta subir la vitrina a Vercel) — 2026-07-07

Arquitectura elegida con Diego: **Snapshot al CDN (Trinity = única fuente de verdad)**. Trinity exporta el catálogo como JSON a Spaces; la vitrina (repo aparte `trebol-shop`, rama `tienda-snapshot`) lo lee del mismo CDN → **cero carga al POS al navegar**. Descartado el enfoque "overlay/live-API". Spec: `docs/superpowers/specs/2026-07-07-tienda-snapshot-cdn-design.md`; plan: `docs/superpowers/plans/2026-07-07-tienda-snapshot-cdn.md`.

**Estado (todo en `main` de Trinity, desplegado a inversiones):**
- **Parte A** ✅ export al CDN (`showInStore`/`storeFeatured`, `StoreExportService`+builder, `/store-export/run`, cron 10min). Mejoras posteriores: **export por evento** (debounced 8s al crear/editar/ajustar precio → tienda en ~1 min), **galería** (el snapshot manda todas las fotos), **cache-bust** (el CDN de Spaces cachea >60s; la tienda lee con bucket de 60s).
- **Parte B** ✅ (repo `trebol-shop`, rama `tienda-snapshot`, corre local en :3005): `lib/db.ts` lee del snapshot, `store-config.ts` (curación rescatada del seed), stock 3 niveles, fotos de Spaces, **BD y admin de la tienda ELIMINADOS**. Slug descriptivo resuelto por código + redirect 308 canónico (SEO, rename-proof). Galería con miniaturas en el detalle.
- **Parte C** ✅ pedidos: modelo `OnlineOrder`/`OnlineOrderItem` (migración `20260708010000_online_orders`, NO es pre-factura), `POST /public/orders` (recalcula precios desde Trinity, correlativo `WEB-0001`, throttler 10/min + helmet + compression, CORS por lista), pantalla `/store/orders` (módulo `store`: lista con tabs + detalle Confirmar/Cancelar). Verificado en prod (tabla OK, endpoint vivo, guard 401).

**FALTA:** subir `trebol-shop` a **Vercel** (env `NEXT_PUBLIC_STORE_CDN` + `TRINITY_API_URL`) + ajustar `CORS_ORIGIN` con el dominio de la tienda. Config: asignar módulo `store` a roles no-ADMIN en Ajustes→Permisos por rol si se quiere. Fase 2 (futuro): conversión `OnlineOrder`→factura, verificación auto de Pago Móvil, revalidación on-demand (instantáneo), admin de banners.

**OJO eltrebol:** recibirá todo esto en su próximo deploy. Es seguro (aditivo): exporta un snapshot vacío a su propio bucket `trinity-eltrebol`, nadie lo lee (no tiene vitrina). Ver dudas resueltas: el refresco de 60s pega al CDN (no al POS); el export por evento solo corre al editar catálogo, no al vender.

## 📸 FOTOS DE PRODUCTO + CÓDIGOS DE BARRA — 2026-07-07 (DESPLEGADO a AMBAS empresas, verificado)

Jornada completa: se montó la **Fase 0/1 de fotos** (cimiento de la tienda online) y una pantalla de **captura de códigos de barra**, y se desplegó y verificó en **inversiones (grande)** y **eltrebol (chica)**. El equipo (rol MARKETING/AUDITOR) ya puede cargar fotos y barcodes en ambas.

### Infraestructura — DigitalOcean Spaces (object storage + CDN)
- **1 suscripción de $5/mes** (cuota por cuenta: 250 GiB + 1 TiB compartidos entre buckets) → **2 buckets nyc3 con CDN**: `trinity-inversiones` y `trinity-eltrebol`. Llave `trinity-erp` (Limited Access, Read/Write/Delete sobre ambos). Detalle y env vars en la memoria `spaces-fotos-infra`.
- **Env por server (OJO):** el API lee **`apps/api/.env`** (PM2 corre con cwd=`apps/api`), NO el `.env` raíz. Las `SPACES_*` van ahí en cada server (memoria `api-carga-env-cwd`).

### Feature de fotos (Fase 1) — modelo, backend, POS, móvil
- **Modelo:** `ProductImage` (thumbKey/mediumKey/isPrimary/sortOrder/bytes/w/h) + denormalización `Product.primaryImageThumbUrl/primaryImageMediumUrl`. Migración `20260705180000_product_images` + espejo en `fix-schema.sql`. Los binarios viven en Spaces (por `productId`), la BD solo guarda punteros → respaldos livianos.
- **Backend** (`apps/api/src/modules/product-images/`): `SpacesService` (cliente S3-compatible, upload público con `public-read`+CacheControl, delete, cdnUrl), pipeline `sharp` (thumb ~150px + medium ~800px WebP), transporte **base64→JSON** (el proxy de Next no reenvía multipart). Endpoints `POST/GET/DELETE /products/:id/images` + `PATCH /:imageId/primary`. `list()` devuelve las URLs del CDN.
- **POS:** miniatura junto al producto (desktop grid + móvil lista) vía `primaryImageThumbUrl` (sin query extra) + **lightbox** para mostrar la foto grande al cliente. Miniatura expuesta también en `/products/search`.
- **Pantalla móvil `/catalog/photo-session`:** buscar/**escanear** artículo → cámara (`capture=environment`) → downscale a 1600px en canvas → subir. **Galería gestionable:** ver todas las fotos, **borrar**, **marcar principal**, lightbox. Botón pasa a "Agregar otra foto".
- **Escáner en la Sesión de fotos:** reusa el motor del POS (BarcodeDetector nativo + ZXing). Resuelve el producto por **barcode, código O Ref. Proveedor** (supplierRef solo si es inequívoco). El buscador de texto ya cubría los 4 campos.
- **Subida sin huérfanos:** si la BD falla tras subir a Spaces, se borran los objetos (compensación). Nota: `products.remove` es **soft-delete** (no hard-delete) → no hay huérfanos por "borrar producto".

### Sesión de códigos de barras — pantalla nueva `/catalog/barcode-session`
- Flujo rápido: buscar artículo (código/nombre/Ref.Proveedor) → **escanear con cámara → confirmar escaneando de nuevo (deben coincidir)** → **guardar y siguiente**. Badge "Con código / Sin código" en resultados.
- Backend: `PATCH /products/:id/barcode` — valida **unicidad** (`barcode` es `@unique`); si el código ya es de otro producto, error claro ("Ese código ya está asignado a X - Y"); reemplaza con aviso si el producto ya tenía uno.

### Permisos — FIX del 403 (importante)
- Los endpoints de fotos/barcode estaban gateados por `@Roles(ADMIN, WAREHOUSE)`, pero el **menú** (sidebar, CATÁLOGO) los muestra por el **módulo `catalog`**. Resultado: roles con `catalog` (BUYER/SUPERVISOR/**AUDITOR**) veían el menú pero la API los rechazaba con **403** (el usuario MARKETING es rol AUDITOR → daba 403 en el entrenamiento).
- **Fix:** se gatean por **`@RequireModule('catalog')`** (mismo criterio que el menú, configurable en Ajustes → Permisos por rol). WAREHOUSE no tenía `catalog` (no veía el menú) → sin regresión práctica. Roles con catalog en prod: ADMIN, SUPERVISOR, BUYER, AUDITOR.

### Bugs encontrados en pruebas (y corregidos)
- **`sharp` no callable** con `import sharp from 'sharp'` bajo la config CommonJS del proyecto (`allowSyntheticDefaultImports` sin `esModuleInterop`) → `require('sharp')` + tipo del default. Tumbó el 1er intento de deploy hasta arreglarlo.
- **Lightbox no abría en POS móvil:** el móvil hace `return` anticipado con `renderMobileLayout()`; el modal estaba solo en el árbol de escritorio → se movió a `renderSharedModals()` (ambas ramas).
- **`deploy.sh` saltaba `pnpm install`:** compara `BEFORE..AFTER` pero como el comando hace `git pull` ANTES, el pull interno del script no ve cambios → install saltado → **API caído por `MODULE_NOT_FOUND`** (sharp/aws-sdk) en el 1er deploy a inversiones. Recuperado (`pnpm install` + restart) y **arreglado a install incondicional**. Receta de recuperación en memoria `deploy-install-y-recuperacion`.

### Infra / seguridad
- **Resiliencia a reboot:** eltrebol tenía postgres/redis en Docker con `restart=no` → tras un reinicio no volvían (API sin BD). Corregido a `restart=unless-stopped` (en vivo con `docker update` + reflejado en compose). inversiones usa **Postgres/Redis nativos (systemd, enabled)** → ya resiliente. (El bug de "API caída" en local durante la jornada fue el proxy de Docker Desktop/WSL2 colgado — exclusivo de Windows, NO puede pasar en prod.)
- **`docker-compose.yml`:** postgres/redis bindeados a **`127.0.0.1`** (no exponer BD/Redis a internet). eltrebol ya lo tenía a mano (chocaba con git al pullear) → codificado en el repo.

### Despliegues (los hizo Diego)
- **inversiones:** desplegado y verificado (subida real a `trinity-inversiones`, migración, health). Commit final `fcb16ab`.
- **eltrebol:** desplegado y verificado (subida real a `trinity-eltrebol`, migración, BD sigue en 127.0.0.1, health). Commit final `25ddad6`. Se resolvió el conflicto del compose con `git checkout -- docker-compose.yml` antes del pull.

## 🛒 PLAN Tienda online (empresa grande / inversiones) — 2026-07-06 (conversado, SIN codigo aun)

El jefe de la grande quiere **tienda online lo antes posible** (la grande va a produccion esta semana). Charla de arquitectura con Diego (solo diseño, nada implementado). Retomar por la **Fase 0 (fotos)** cuando la grande este en prod y este pago Spaces.

**Contexto que aporto Diego:** ya tiene la **vitrina hecha en Next.js, hospedada en Vercel (gratis)**; antes cargaba data por su propia BD via Excel (poco practico) pero **el diseño gusto** → se reusa. Pagos: al inicio **pedido + verificar Pago Movil a mano**; a futuro API de banco para verificar automatico. Fotos: aun no empiezan; algunos proveedores mandaran las suyas.

**Arquitectura decidida (principio: UNA fuente de verdad + proteger el POS del trafico publico):**
- **Datos:** la tienda NO tiene BD propia ni copia productos. Lee **en vivo** de Trinity (grande) via una **API publica nueva** (`/public/...`), solo-lectura, con CORS al dominio de la tienda + rate-limit + cache Redis. Asi precio/stock siempre al dia. Reemplaza el viejo "cargar por Excel".
- **Vitrina:** su Next.js en **Vercel** (aisla el trafico publico del droplet del ERP; CDN). Se reconecta al API de Trinity (mismo diseño).
- **Fotos:** **DigitalOcean Spaces (~$5/mes, CDN incluido)**. La MISMA foto sirve al POS (miniatura, guia del vendedor) y a la tienda — un solo lugar, un solo pago, dos usos.
- **Servidor:** se **reusa el droplet actual de la grande** (4vCPU/8GB, tiene margen) — $0 extra. Si la tienda crece mucho, recien ahi aislar/agrandar.

**Costos:** **~$5/mes** para lanzar (solo Spaces). Vercel gratis al inicio (OJO: Hobby es no-comercial en sus terminos → posible **$20/mes Pro** a futuro si crece/lo exigen). Dominio: **gratis** si es subdominio de `eltrebol.app` (ej. `tienda.eltrebol.app`); solo se paga (~$10-15/año) si quieren un dominio propio nuevo.

**Plan por fases:**
- **Fase 0 (cimientos):** funcion de **fotos** en Trinity (modelo `ProductImage` + subida a Spaces thumb/medium + flag **`mostrarEnTienda`** + UI para subir/marcar) — ya hay spec+plan (`docs/superpowers/.../2026-07-05-fotos-productos-*`) + **API publica** (catalogo/detalle/precio/**disponibilidad**/categorias).
- **Fase 1 (MVP vendible):** reconectar la vitrina Next.js al API; **checkout → pedido** que reserva stock y guarda contacto (nombre, **telefono** —ya obligatorio—, cedula) + retiro/delivery + "Pago Movil por verificar"; **pantalla de pedidos online** en Trinity para verificar el pago a mano y confirmar → despacho/facturacion normal.
- **Fase 2:** API de banco (Pago Movil auto), pagos online, cuentas de cliente, delivery.

**⚠️ Decisiones de diseño criticas (antes de codear la Fase 1):**
1. **El pedido online NO puede ser una pre-factura PENDING comun** → el cron nocturno (`quotations-cron`) BORRA las PENDING viejas, y un pedido esperando verificacion de pago se borraria de madrugada. Debe ser un **concepto/modelo aparte** (`Pedido`/`OrdenOnline`) con estado propio ("por verificar pago" → "confirmado").
2. Solo salen a la tienda los productos con flag `mostrarEnTienda` (y probablemente solo los que tengan foto).
3. Mostrar **"disponible / agotado"**, no el numero exacto de stock.
4. Definir categorias de la tienda (reusar las de Trinity vs taxonomia propia).

**Secuencia acordada:** grande a produccion esta semana → desplegar lo del 06-jul → **construir la funcion de fotos** (da valor al POS de una vez) → el personal **carga fotos en paralelo** (lo mas largo, es manual) → mientras, montar API publica + reconectar vitrina. **Proximo paso: Fase 0 (fotos).**

## 🧰 Jornada de mejoras (POS, CxC/CxP, ajustes, proveedores) — 2026-07-06 (✅ DESPLEGADO a AMBAS empresas)

Varias mejoras/correcciones pedidas por Diego. Commits `37f53ab`, `aeb1fef`, `f6a3db5` en `main`. Typechecks 0 (API+Web), probado en local. **✅ DESPLEGADO a AMBAS empresas (2026-07-07)** — incluyó las **2 migraciones** (`20260706120000_supplier_credit_days`, `20260706170000_inventory_adjustment_number`) y el reinicio del API.

### Proveedores / Compras
- **Proveedor gana `creditDays`** (dias de credito): campo en `/catalog/suppliers` (nuevo+edicion) y en el modal de proveedor del POS de compras. Migracion `20260706120000_supplier_credit_days` + fix-schema.
- **`/purchases/new`:** al elegir un proveedor con `creditDays > 0` se **marca "Credito" y autorellena los dias** (editable). Tecla **F9** para agregar linea nueva (enfoca la busqueda de la fila).

### Inventario
- **`/inventory/alerts`:** nueva columna **"Ventas (Nd)"** (unidades vendidas en el periodo) en vista, Excel y PDF. El periodo (30/60/90) controla ventas + exceso.
- **`/inventory/adjustments`:** al **procesar** se puede **generar CxC (salida) o CxP (entrada)** por el **costo total** (mismo calculo del reporte PDF: costo o costo+brecha), a un cliente/proveedor elegido en `/new` y confirmable/editable al procesar, con vencimiento por los dias de credito de la entidad (editable). CxC/CxP **MANUAL, no fiscal**, a la tasa del dia, **atomico** dentro de la transaccion del proceso. Ademas: **correlativo propio `ADJ-0001`** (campo `number`, `SELECT FOR UPDATE`; migracion `20260706170000_inventory_adjustment_number`), visible en listado/detalle/PDF; la descripcion de la CxC/CxP usa ese correlativo.

### Cuentas por Cobrar / Pagar
- **Filtro "Proximas a vencer"** con dias configurables (backend `dueWithinDays`, busca en TODA la data, no solo la pagina) en CxC y CxP.
- **Reporte PDF** que lista **todos** los registros del filtro actual (sin paginacion), en CxC y CxP (`receivables-pdf.service.ts` / `payables-pdf.service.ts`).
- **FIX definicion de "vencida":** la tarjeta "Vencidas" contaba por `status=OVERDUE` (marca del cron) y el filtro "Solo vencidas" por `dueDate<hoy AND status PENDING/PARTIAL` → **conjuntos disjuntos** (a Diego le daba $58.70 en la tarjeta y $7.90 en el filtro). Ahora AMBOS son **por fecha** (`dueDate<hoy`, sin depender del status del cron) y coinciden. Aplicado en summary + filtro + estado de cuenta, CxC y CxP.
- **`/receivables`:** en CxC de **plataforma (Cashea)** se muestra el **cliente + cedula** de la factura (antes solo "Cashea", que ya sale en la columna Tipo).

### Crons — zona horaria + comportamiento
- El server corre en **UTC**; sin `timeZone` los crons disparaban a las **8 PM Caracas del dia anterior** → marcaban con ~1 dia de retraso. Se les puso **`{ timeZone: 'America/Caracas' }`** a `receivables-cron` (00:01), `payables-cron` (00:02) y `quotations-cron` (limpieza diaria). Confirmado por logs que los crons **SI corren** en ambas empresas.
- **Limpieza nocturna (`quotations-cron`):** las pre-facturas **PENDING de dias anteriores** ahora se **ELIMINAN** (hard-delete: items+pagos+factura, en transaccion) en vez de cancelarse. Seguro: `status=PENDING` nunca toca pagadas y esas pre-facturas tienen `number=null` (no dejan hueco). Verificado end-to-end en local.

### Recibos
- **`/receipts/new` FIX:** al **filtrar** documentos ya **no se borra la seleccion** de la derecha (pasaba en cliente, plataforma y pago). Causa: el fetch de pendientes hacia `setSelectedDocs([])`; ahora excluye los ya seleccionados y solo se limpia al **cambiar de entidad**. Se unificaron los ids de la preseleccion con los del backend.

### Caja
- **`/cash/movements`:** nuevo **"Resumen PDF"** (totales por metodo de pago + por caja, con neto de movimientos manuales; sin listar cada movimiento), aparte del "Reporte detallado" existente.

### POS
- **Modal de cliente:** **telefono obligatorio** (label con `*` rojo, boton deshabilitado y validacion al guardar). Modal unico responsivo (movil full-screen / escritorio tarjeta).
- **Movil:** en la tira **"En esta factura"** se ve el **cliente** (tocable para cambiarlo) con el **"Cupo disponible"** al lado (verde/rojo segun alcance el total; misma logica del modal de credito).
- **"Facturas en espera":** **buscador por cliente o cedula** (la cedula matchea ignorando el prefijo V-/E-).
- **FIX venta sin stock al cobrar:** el flag de autorizacion en negativo vive solo en el navegador; al mover/recargar la factura de una PC/caja a otra se perdia y el cobro quedaba trancado. Ahora el backend marca el error con `code: NEGATIVE_STOCK` y el POS (contado y credito) **pide la clave `SELL_NEGATIVE_STOCK` al cobrar y reintenta** (reusa la MISMA factura, sin duplicar). Si el flag no se perdio, no molesta. (Nota: el add-time solo pide clave con stock ≤ 0; el paracaidas al cobrar cubre tambien stock positivo-insuficiente.)

### Operativo (produccion inversiones, sin codigo)
- Diego habia hecho **pruebas fiscales en produccion** (2 facturas + 2 cajas + 1 anticipo $10). Se limpio con **borrado quirurgico** (NO restore, para conservar usuarios reales creados ese dia + claves): se borraron facturas/pagos/libro/printjobs/mov-caja/2-cajas y se repuso el stock. Go-live **pospuesto** (era 07-06). Se dejo un **respaldo-base limpio** en `/root/snapshots/respaldo-base-20260706-1708.dump` (verificado) para restaurar antes de cargar la data real; los usuarios pueden probar mientras tanto.

## ✅ Credito pre-aprobado y blindado — 2026-07-05 (DESPLEGADO a produccion)

Rediseno del flujo de ventas a credito: el credito pasa a ser una **propiedad pre-aprobada del cliente** (administracion dicta cupo/dias por adelantado), la caja solo lo usa, y el **backend hace cumplir** las barreras. Spec: `docs/superpowers/specs/2026-07-05-credito-blindado-design.md`; plan: `docs/superpowers/plans/2026-07-05-credito-blindado.md`. Implementado en rama `desarrollo` -> merge a `main` (8 tareas + fixes). Typechecks 0, probado en local por Diego.

- **Modelo:** `Customer` gana `isEmployee`, `creditAuthorizedBy`, `creditReviewedAt` (auto-sellada al cambiar cupo/dias). Enums: `PermissionKey.MANAGE_CUSTOMER_CREDIT` + `DynamicKeyPerm.OVERRIDE_CREDIT_BLOCK`. Migracion `20260705200000_credito_blindado` + fix-schema.
- **Editar el credito del cliente** = accion controlada por el permiso **`MANAGE_CUSTOMER_CREDIT`**. OJO: los permisos son **por ROL** (`RolePermission.modules`, misma fuente que `/auth/me`), NO por `UserPermission` — el chequeo del backend usa `rolePermissions.getModulesForRole(role)`. Se agrego a `VALID_MODULES` (backend) y a la UI `/settings/role-permissions` (grupo Administracion). ADMIN siempre puede.
- **Validacion:** si `creditLimit > 0` -> `creditDays` (>0) y `creditAuthorizedBy` obligatorios (front + back).
- **POS:** dias **fijos** del cliente (no editables; se quito el `setCreditDays(30)` que los pisaba). Venta a credito normal **sin clave** (se elimino el gate por-venta `ALLOW_CREDIT_INVOICE` de la S99). `dueDate` de factura y CxC homologado desde `customer.creditDays`.
- **Blindaje backend (`invoices.service.pay`):** bloquea venta a credito si **excede el cupo** o el cliente **tiene facturas vencidas** (`OVERDUE` o `dueDate < caracasDateKey()`); solo se salta con la clave dinamica **`OVERRIDE_CREDIT_BLOCK`** (una sola clave para ambas excepciones; flag `overrideCreditBlockAuthorized`). Verificado en BD: las CxC se crean con los dias reales del cliente.
- **`isEmployee`:** toggle en el form de cliente + filtro "Solo empleados" en Cuentas por Cobrar.
- **FIX permisos por rol (durante la config):** algunos roles (SUPERVISOR/ACCOUNTANT/AUDITOR) tenian guardado un modulo legacy `reports` que ya no esta en `VALID_MODULES`; al guardar el rol, el backend rechazaba TODO con 400 ("Modulos invalidos: reports"). Se cambio `role-permissions.service.update` para **filtrar** los modulos desconocidos en vez de rechazar (se auto-corrige al guardar). Commit `7a92c13`.
- **DESPLEGADO 2026-07-05** (deploy.sh trae la migracion `20260705200000_credito_blindado`). **Config post-deploy en CADA empresa:** (1) en `/settings/role-permissions` marcar **"Gestionar credito de clientes"** a los roles de administracion; (2) en `/settings/dynamic-keys` crear una clave con **"Autorizar credito con vencidos / sobre cupo"** (`OVERRIDE_CREDIT_BLOCK`); (3) avisar al equipo que **ya no se pide clave por cada venta a credito** (solo en excepciones).
- **Futuro (fase aparte):** sistema de puntos/scoring por buen pago; endurecer los overrides a validacion de clave en el backend (hoy frontend-gated).

## ✅ MIGRACION existencias/costos/precios a PRODUCCION (inversiones grande) — 2026-07-05 noche

Migracion de inventario desde Wensoft a Trinity, la noche antes del go-live (lunes). Prod cerrado, 0 transaccional. **EXITOSA y en vivo.**

- **Datos:** de `nuevo-excel.xlsx` (Wensoft, 2 filas/ref: `ULTIMO COSTO DIVISA`=costo sin IVA / `PVP-2`=precio) + `nuevo-datos.xlsx` (proveedor/familia=categoria/marca/grupo/codigo alterno=Ref.Prov). **Cruce por `code`** (= Referencia Wensoft; 99.5% match; supplierRef solo 0.09% — NO se usa).
- **Qué se hizo:** 9.209 productos **actualizados** (existencia/costo/precio; el sync deriva ganancia del PVP usando la brecha existente, reproduce el PVP exacto) + **46 nuevos creados** (38 con categoria/marca/proveedor/Ref.Prov; 8 ausentes de nuevo-datos quedaron sin clasificar). Reconciliacion final Trinity vs Wensoft: **9.255 refs, 0 diferencias** en existencia/costo/precio. Los "sin costo" (391) quedan as-is (vienen asi de Wensoft). 3 productos en Trinity que no estan en el Excel (ELE12760/PLO04146/PLO00271) se dejan intactos (desactivados en Wensoft).
- **Metodo (clave):** TODO se monto y valido en una **copia local pg16** (restaurada del respaldo pre-migracion), y se subio a prod por **wholesale + rename-swap** (dump local -> restaurar en `trinity_db_migrado` en prod -> `pm2 stop trinity-api` -> `ALTER DATABASE trinity_db RENAME TO trinity_db_prev` + `trinity_db_migrado -> trinity_db` -> `pm2 restart`). ~10s downtime. Scripts scratch (untracked): `packages/database/prisma/_sync-nuevo.ts`, `_create-nuevos.ts`, `_enrich-apply.ts`, `_reconcile.ts`, `_check-grupo.ts`.
- **Prod (inversiones `134.209.164.59`):** `trinity_db` = 9.258 productos, 0 transaccional, health ok, dominio publico ok.
- **OJO infra:** el user `trinity` NO tiene CREATEDB -> crear/renombrar BD requiere `sudo -u postgres psql`.
- **Red de seguridad:** BD vieja como `trinity_db_prev` (rollback via rename) + respaldos `pre-migracion-...1735.dump` / `pre-swap-...1915.dump` (server y local). `migrado.dump` queda en `/root`.
- **PENDIENTE:** (1) completar los **8 nuevos sin datos** (categoria/proveedor + costo): FER04307-10, CON02727, ELE12624, HRA00241, PLO03215; (2) 2 productos con flag brecha desactualizado dejados as-is (ELE01939 BCV, PLO00736 DIVISA); (3) borrar `trinity_db_prev` + `migrado.dump` cuando Diego confirme (dia siguiente); (4) apagar/limpiar contenedor local `trinity-migracion`.

## 🔒 Respaldos certificados (ambos servers) + spec/plan de fotos de productos — 2026-07-05

Sesion de trabajo previa a la migracion de existencias/costos/precios de la 2da empresa. **Sin cambios de codigo desplegados**; solo infra de respaldos + documentos de diseño.

### Respaldos: certificados en AMBOS servers (antes NO existian en la chica)
- **inversiones (grande, pg16):** ya tenia cron 3AM Caracas + retencion 7 dias. Se **CERTIFICO** el restore del respaldo automatico de anoche: se bajo el dump a local, se restauro en contenedor `postgres:16-alpine` aislado (5433) → `pg_restore` 0 errores, 9.212 productos / 24 usuarios / transaccional en cero / 98 migraciones limpias, y **API + login vivo** contra la copia. 100% aislado, sin tocar prod.
- **ferre/eltrebol (chica, pg15):** ⚠️ **NO tenia NINGUN respaldo** pese a meses con transacciones reales. Se monto el mismo `backup-db.sh` + cron `0 7 * * *` (3AM Caracas) + retencion 7 dias (patron `trebol_db-*.dump`; los `baseline-ferre-*` quedan protegidos). Baseline manual bajado off-server a `Escritorio\respaldos-ferre`. Restore **CERTIFICADO** (0 errores, 2.381 productos + data real: 1.033 facturas/1.189 pagos/36 cajas, API+login vivo).
- **⚠️ GOTCHA de ferre:** la BD corre en Docker `postgres:15-alpine` (pg15) pero el HOST tiene cliente **pg16.14** → `pg_dump` genera formato **v1.15 que pg15 NO puede restaurar**. **El respaldo de ferre se restaura SOLO con herramientas pg16+**, nunca pg15. El host de ferre ya tiene pg16 → el runbook in-place funciona.
- **Runbook de recuperacion validado:** `DROP/CREATE DATABASE` (llamadas psql separadas) → `pg_restore --no-owner --no-acl` → `pm2 restart trinity-api`.

### Fotos de productos: spec + plan de Fase 1 (SIN implementar aun)
- Feature nueva a futuro: fotos para guia del vendedor en el POS (ver que vende + mostrar al cliente) y la web futura. Hoy Trinity no tiene fotos (`Product` sin campo imagen; solo `stampImage` base64, anti-patron a NO replicar).
- **Decision de arquitectura: DigitalOcean Spaces + CDN** (~$5/mes por empresa, plano y predecible). Se descarto Cloudinary (creditos que suspenden la cuenta) y nginx-en-droplet (compite con el API, engorda respaldo). Optimizacion automatica al subir con `sharp` (miniatura 150px + grande 800px WebP); binarios en Spaces, **nunca en Postgres** (respaldos livianos).
- **Spec:** `docs/superpowers/specs/2026-07-05-fotos-productos-design.md`. **Plan Fase 1 (MVP):** `docs/superpowers/plans/2026-07-05-fotos-productos-fase1.md` (10 tareas). Fase 1 = modelo `ProductImage` + denormalizacion `primaryImage(Thumb/Medium)Url` + pipeline Spaces + endpoints + miniatura en POS + lightbox + pantalla movil "sesion de fotos" (flujo B). **Fase 2 (plan aparte):** flujo C (carga masiva por code/supplierRef), flujo A (galeria en producto), multi-foto en UI, web.
- **Desviaciones del spec (por realidad del codigo):** transporte base64→JSON (el proxy de Next no reenvia multipart) pero el binario igual va a Spaces; gate por ROL (ADMIN+WAREHOUSE) en vez de permiso granular (no hay guard de permisos); downscale en cliente a 1600px antes de subir.
- **Prerrequisito antes de implementar:** crear el Space + CDN en DO por empresa y cargar `SPACES_*` en el `.env` de cada server. Sin eso el codigo se puede escribir pero NO probar end-to-end.

## 🚀 2da empresa (grande) EN PRODUCCION — 2026-07-04 — server nuevo desplegado (SIN cambios de codigo)

Se monto el **servidor de la empresa grande** y se dejo lista para el go-live del lunes. **NO hubo deploy de codigo** (no se toco el repo): fue provision de infraestructura + carga de datos directo en el server nuevo. Ambos servers corren el mismo codigo ya desplegado.

- **Server nuevo `inversiones`** (empresa grande): DigitalOcean Basic `134.209.164.59`, Ubuntu 24.04, 4vCPU/8GB/160GB + swap 4GB, ufw. Stack **identico** al de `ferre`/`eltrebol` (Node 20.20.2, pnpm 10.33.4, PM2 7.0.1, PostgreSQL 16.14, Redis 7, Nginx 1.24, Certbot 2.9). Proyecto en `/opt/Trinity`, BD **`trinity_db`** (usuario `trinity`).
- **Dominio:** `inversiones.eltrebol.app` + `api.inversiones.eltrebol.app` (DNS en Namecheap BasicDNS, 2 A-records -> IP; **SSL Let's Encrypt** auto-renovable). App en vivo: login HTTP 200, API `health: ok` (BD conectada). PM2 con autostart en boot.
- **Datos por dump/restore** del preview local (contenedor docker `trinity-postgres-1`, pg15 -> pg16): 9.212 productos + stock, 87 proveedores, 30 categorias, 38 metodos de pago; `CompanyConfig` = "INVERSIONES EL TREBOL 2017, C.A".
- **Datos refinados/verificados:** proveedores con **RIF 87/87** (sin duplicados; tipo/concepto-ISLR se llenan desde la app cuando haga falta — para servicios); **zonas de impresion 30/30 categorias** (Despacho Interno/Externo). Los **391 sin costo** se dejan **as-is** (decision del cliente, replican el otro sistema). Se limpiaron residuos de prueba (1 factura PENDING sin serie + 1 caja OPEN del preview) -> transaccional en **cero**.
- **Respaldos:** cron nocturno automatico (3AM Caracas, `/root/backups`, retiene 7 dias). **Snapshot de go-live** (final: `/root/snapshots/snapshot-final-golive-20260704-2242.dump`, + copia local verificada en el Escritorio). Estado limpio (0 transacciones, catalogo + usuarios + claves).
- **Estrategia go-live:** entrenan vendedores/cajeros sobre `inversiones` **solo en serie NE (no fiscal)**; al terminar, se **restaura el snapshot dorado** (drop+create `trinity_db`, pg_restore) para dejar la BD en cero sin perder catalogo/config/proveedores.
- **Nomenclatura de servers:** `ferre`/`eltrebol` = empresa chica (`134.209.220.233`, `trebol_db`); `inversiones` = empresa grande (`134.209.164.59`, `trinity_db`).
- **Usuarios reales creados:** 24 usuarios (22 de la lista + admin@trinity.com + José/VEN-009 agregado durante el entrenamiento); clave temporal = cedula (CI) con `mustChangePassword`; 9 vendedores con Seller `VEN-001..009`; usuario MARKETING (sin CI) con clave `marketing2026`; admin con la clave real de Diego.
- **BUG del agente de impresion ARREGLADO (v1.1.4):** el agente solo permitia CORS de `eltrebol.app` y bloqueaba `inversiones.eltrebol.app` -> `isAgentRunning()` daba false -> la factura caia al fallback `window.print()` (cuadro del navegador). Fix en `apps/agent/src/server.ts` (ahora permite cualquier `*.eltrebol.app`), recompilado (`tsc` + `pkg`) y distribuido por USB a TODAS las PC de `inversiones`. Ticket termico + comandas ya salen bien. Ver [[agente-cors-subdominios]]. **(Cambio de codigo del agente aun SIN commitear.)**
- **Entrenamiento + reset a cero (2026-07-04):** entrenaron en serie NE. En vez de restaurar el snapshot (que habria borrado a José y las claves que pusieron en el entrenamiento), se hizo **limpieza QUIRURGICA**: se restauro el respaldo previo (con claves + José) y se borraron SOLO las transacciones del entrenamiento (6 fac / 6 cotiz / 11 comandas / 6 pagos / 1 caja / 9 mov-stock / 1 lostSale), reponiendo el stock de los 5 productos movidos a su valor original (referencia: golden temporal). Estado final limpio y verificado. **Snapshot final** `snapshot-final-golive-20260704-2242.dump` (probado con restore en Docker: 0 errores, 24 usuarios, 9212 productos).
- **Clon prod -> local:** se reemplazo la BD local `trebol_db` por la data de `inversiones` (dump SQL portable pg16->pg15) para desarrollo/soporte; respaldo del local anterior guardado en el Escritorio.
- **PENDIENTE antes del lunes:** **PROBAR la maquina fiscal en cada caja** (NO se probo — hacer una factura fiscal real de prueba antes de vender en serie fiscal; las fiscales no se deshacen); cargar la **tasa del dia** de apertura. Lo demas (agente/ticket termico, comandas, usuarios, datos, respaldos) quedo OK.

## ✅ DEPLOY a PRODUCCION — 2026-07-03 — commits `fd83f43` → `d294fda`

Desplegada la **Sesion 107** (deploy hecho por Diego, sin incidentes). Solo codigo (sin migraciones de schema). Ademas se corrio en prod el script de datos `deploy/migracion-islr-pelado.sql` (con respaldo previo por SSH).

### Sesion 107 (2026-07-03) — Retenciones ISLR: base sin exento + numeracion "pelada" + PDF fecha UTC + lectura Z (DESPLEGADA 2026-07-03)

**Contexto:** revisando la CxP `CXP/26-000014` (Cestaticket) la retencion ISLR `20260700000028` salio inflada (14,42 en vez de 0,42).

- **Base imponible ISLR = solo bases gravables (sin exento ni IVA).** Tomaba exento+gravables, inflando la retencion en CxP con exento pass-through (ej. valor nominal de tickets de alimentacion). Corregido en los dos caminos: `payables.service.ts` (retencion inline al crear la CxP) e `islr-retention-vouchers.service.ts` (creacion aparte + preview de docs). Commit `fd83f43`.
- **Numeracion ISLR "pelada"** (24, 25, 26...): el comprobante ISLR NO usa el formato AAAAMM+consecutivo del SENIAT (eso es solo IVA). `generateNumber` emite solo la secuencia, en los dos caminos. Commit `8da208f`.
- **PDF retencion ISLR: fechas con getters UTC** (`getUTCDate/Month/FullYear`). invoiceDate/issueDate se guardan a medianoche UTC; en un server UTC-4 (dev local) mostraban el dia anterior. Prod (UTC) salia bien, se endurecio. Commit `2dcc6e3`.
- **Lectura reporte Z (U0Z/U0X): handshake ENQ/ACK + timeout por inactividad + diagnostico de bytes crudos.** Con impresora real (HKA80/Z7C) el U0Z respondia ENQ (0x05) esperando acuse y luego NAK (0x15). Ahora `readReportData` responde ACK al ENQ, acepta trama ETX ademas de ETB/EOT, e incluye el RAW en el error. Commit `d294fda`. **PENDIENTE PROBAR en caja** (Diego no tenia acceso a la PC).

**Datos en prod (via SSH, con respaldo):** anulado/regenerado el `20260700000028` con base correcta (0,42). El script renombro `20260700000027/028` -> `27`/`28` (pelado) y cargo el historico de junio (`24`, `25`, `26` = Cestaticket x2 + Grupo Cashea) declarado en el sistema anterior, **sin** asiento en libro de compras (junio queda declarado alla). Contador ISLR en 29.

## 🏗️ Preparacion 2da empresa (grande) — 2026-07-03 — PREVIEW LOCAL (go-live objetivo: lunes 2026-07-06)

El cliente quiere montar la empresa grande el lunes. Se preparo un **preview completo en local** (copia desechable) para validar la migracion de data ANTES de comprar el servidor. **Nada de esto esta en produccion aun.**

- **Infra recomendada:** droplet nueva **4 vCPU / 8 GB + swap** (~US$48/mes) para la grande; la chica se queda en su droplet actual. **Subdominio** (no dominio nuevo) + SSL Let's Encrypt. **Una instancia por empresa** (BD separada) — Trinity es mono-empresa; dos empresas a la vez = dos pestañas. Perfil: 3 cajas (->6), 20-40 usuarios, 10.000 SKUs, ~300 facturas/dia.
- **Import inventario (Wensoft):** 9.212 productos desde `datos-articulos.xlsx` + `precios.xlsx` (2 filas/tarifa: ULTIMO COSTO DIVISA / PVP-2) + `articulos exentos.xlsx`. Cruce por `N/ Referencia` al 99,96%.
  - **Precios CALCULADOS** (`manualPrice=false`): se deriva `gananciaPct` desde costo sin IVA + PVP con IVA. Formula Trinity: `precio = costo × (1+brecha) × (1+ganancia) × mult_IVA` (GENERAL 1.16 / EXEMPT 1). Reproduce el PVP real (dif max 0,005). 391 sin costo -> precio manual.
  - **Brecha 45%** (`CompanyConfig.bregaGlobalPct`) a GRUPO DIVISA + sin grupo; BCV sin brecha (7.532 con brecha). **IVA** 16% salvo 247 exentos. Desactivados (149) importados como inactivos.
  - **Categorias (30) con codigo** asignado. **Areas de impresion:** Despacho Externo (15 cat.) / Despacho Interno (15).
  - Limpieza de placeholders del seed (10 clientes, 5 proveedores, 29 categorias, 20 marcas). Quedan CLIENTE FINAL + 87 proveedores reales (sin RIF).
  - **Metodos de pago (33)** en grupos con codigo fiscal: **DIVISA**(20: BINANCE/DOLAR/ZELLE), **Punto de Venta**(02, 10 bancos), **Transferencia**(03, 7), **Pago Movil**(04, 8); sueltos EFECTIVO(01), BIOPAGO(05), DESC Y RETEN(07), CASHEA(08), CREDIAGRO(09).
- **Estrategia go-live:** entrenar en el sandbox local (serie NO fiscal, data desechable) — NUNCA en produccion (las facturas fiscales no se deshacen). Cargar data REAL final el **domingo PM** (sin movimientos), preservando la config. El import del domingo debe ser modo **"conserva config"** (upsert categorias/proveedores por nombre, recarga solo productos/stock).
- **Scripts de trabajo (untracked):** `packages/database/prisma/_import-grande.ts`, `_cat-codes.ts`, `_pay-methods.ts`, `_pm-*.ts`; `apps/api/_analyze-excel.js`, `_reports-excel.js`. Reportes: `REPORTE-duplicados.xlsx` (115 nombres), `REPORTE-sin-precio-huerfanos.xlsx`.
- **Pendiente:** usuarios reales (20-40); **arreglar bien los datos de los 87 proveedores** (hoy solo el nombre — falta RIF, telefono, direccion, tipo, agente de retencion, concepto ISLR); costo de 391 productos; revisar duplicados; agentes+impresoras fiscales por caja; tasa de cambio diaria; decidir/comprar servidor; dump local -> restore al servidor.

## ✅ DEPLOY a PRODUCCION — 2026-07-02 — commit `b9973c4`

Desplegadas las **Sesiones 103 a 106** (deploy hecho por Diego, sin incidentes). Migraciones aplicadas: `20260702170000_return_comandas` (comandas de devolucion) y `20260702190000_retenciones_cxp` (retenciones sobre CxP). Los **86 tipos de retencion ISLR** se cargaron en prod aparte (SQL upsert por SSH, la tabla estaba en 0).

- **Verificaciones del cliente en prod:** (S104) devolucion NCV -> "Procesar comandas" saca comandas a las areas + marcar un area por defecto en Config; (S105) recibo de venta del agente con encabezado centrado; (S106) CxP con retencion IVA+ISLR como documentos -> recibo de pago neteando los 3 documentos -> libro de compras; retenciones ISLR sobre CxP viejas por `/purchases/islr-retentions`.
- **Recordatorio de convivencia (S106):** las CxP **viejas** ya tienen el neto reducido por IVA (y su comprobante quedo marcado "aplicado" para no doble-descontar en el recibo); las **nuevas** van a monto completo con la retencion como documento aparte. Ambas netean bien al pagar.
- **Pendiente de probar (S103):** boton "Leer ultimo Z (U0Z)" en la caja fiscal (solo lectura) para calibrar el reporte Z.

## ✅ DEPLOY a PRODUCCION — 2026-07-01 — commit `f5ef0aa`

Desplegadas las **Sesiones 98 a 102** (deploy hecho por Diego). Verificado por SSH: health `ok` + `database: ok`, PM2 (`trinity-api`/`trinity-web`) online y estable, migracion `20260701170000_adjustment_cost_mode` aplicada y columna `InventoryAdjustment.costMode` presente (default 'BREGA'). **Clave de credito confirmada**: la clave dinamica "admi" (activa) tiene el permiso `ALLOW_CREDIT_INVOICE`, asi que la venta a credito (S99) sigue funcionando tras quitar la clave de Configuracion. Sin incidentes.

- **Pendiente de avisar al equipo:** la clave de Configuracion de crédito dejo de servir; los supervisores autorizan crédito con la clave dinamica "admi" (o la que definan en `/settings/dynamic-keys`).
- **Verificaciones rapidas del cliente en prod:** flete a una factura sin autorizacion (S98); credito con clave dinamica + log en `/settings/dynamic-keys` (S99); libro de compras PDF con retenciones numeradas sin huecos (S100); ajuste con toggle Costo/Brecha y su PDF (S101); modal de precios de compra con Brecha/Sin IVA + teclear decimales con punto (S102).

## Sesion 106 (2026-07-02) — Retenciones (IVA+ISLR) sobre CxP como documentos del recibo (DESPLEGADA 2026-07-02)

> Las cuentas por pagar (facturas "solo montos") ahora pueden tener retencion de IVA **e ISLR** como **documentos aparte** (comprobantes), no como un dato que resta el neto. El neteo se hace en el **recibo de pago** seleccionando la CxP (+) y las retenciones (−). Spec: `docs/superpowers/specs/2026-07-02-retenciones-cxp-design.md`; plan: `docs/superpowers/plans/2026-07-02-retenciones-cxp-backend.md`. **Este commit es solo BACKEND (Plan 1)**; el frontend (formularios/pantallas/recibo) es el Plan 2.

- **Schema** (`schema.prisma` + migracion `20260702190000_retenciones_cxp` + `fix-schema.sql`): `ReceiptItem` gana FKs `retentionVoucherId`/`islrRetentionVoucherId` + tipos de enum `PURCHASE_IVA_RETENTION`/`PURCHASE_ISLR_RETENTION`; `RetentionVoucher`/`IslrRetentionVoucher` ganan `appliedAt`; `IslrRetentionVoucherLine` gana `payableId`. **Migracion critica**: `UPDATE ... SET appliedAt = now()` a los comprobantes preexistentes (una sola vez, NO en fix-schema) para que solo los nuevos aparezcan en el recibo (evita doble descuento).
- **CxP** (`payables.service`): la retencion IVA inline **ya no reduce el neto** (queda = monto); se agrego retencion **ISLR inline** (`createIslrRetention` + `islrRetentionTypeId`) que crea el `IslrRetentionVoucher` (emitido) + linea de libro negativa. Base ISLR = exento + gravables (sin IVA).
- **Pantallas de retencion** (`retention-vouchers` IVA + `islr-retention-vouchers` ISLR): `create` acepta lineas por **factura de compra O CxP** (resolver); `getAvailableDocuments` devuelve **lista mezclada** FC+CxP sin retencion activa; `issue` mete la linea al libro con la FK correcta (`payableId`/`purchaseOrderId`).
- **Recibo de pago** (`receipts.service`): `create` acepta items `retentionVoucherId`/`islrRetentionVoucherId` (valida EMITIDO+no-aplicado, signo −1); `post` marca `appliedAt`; `getPendingDocuments` (pago) reemplaza el modelo muerto `IvaRetention` por los comprobantes `RetentionVoucher`/`IslrRetentionVoucher` emitidos y no aplicados. El total netea con `sign`.
- **Libro de compras**: sin cambios (ya era generico por `payableId`/`purchaseOrderId` y `isRetentionLine`/`isIslrRetentionLine`).
- **Desviaciones del plan**: `cancel` del recibo no revierte `appliedAt` (solo opera en borradores, que no aplican nada — igual que el codigo actual). El `update` de los comprobantes standalone aun no soporta lineas por CxP (el flujo primario es crear+emitir; editar un comprobante con CxP daria error, no corrompe).
- **Frontend (Plan 2) LISTO** (`docs/superpowers/plans/2026-07-02-retenciones-cxp-frontend.md`): pantallas `retentions/new` e `islr-retentions/new` listan FC+CxP mezcladas (badge FC/CxP, submit por `payableId`/`purchaseOrderId`); formulario `payables/new` con toggle "Crear retencion ISLR" + concepto (aclara que no reduce el neto); `receipts/new` pasa `retentionVoucherId`/`islrRetentionVoucherId` y etiqueta los tipos nuevos (Ret. IVA / Ret. ISLR); `receipts/[id]` etiqueta los itemTypes nuevos. El detalle de CxP ya degrada bien (retencion 0 -> no muestra, neto = monto). `receipts/payment` solo enlaza a `receipts/new`.
- API + Web typecheck 0 errores; API bootea con rutas `available-documents`. **Pendiente**: prueba funcional end-to-end en la UI y **deploy** (backend + frontend juntos).

## Sesion 105 (2026-07-02) — Recibo de venta del agente: centrar encabezado por espacios (DESPLEGADA 2026-07-02)

> Diego prefiere el recibo del navegador (window.print, centrado) sobre el del agente (ESC/POS, que salia TODO a la izquierda con el nombre de empresa gigante y partido). Foto real de produccion confirmo la causa: **la tickera obedece el comando de TAMAÑO (`GS !`) pero IGNORA el de ALINEACION (`ESC a`)** — por eso `{{BIG}}` funciona pero `{{CENTER}}` no hace nada. El codigo y el agente SI soportan CENTER; es la impresora la que lo ignora (comun en termicas economicas).
- **Fix** (`apps/web/src/lib/print-receipt.ts`, solo `buildReceiptText`): se centra el encabezado/pie **con espacios** (helper `center()` al ancho 42, el mismo que ya usa `pad()` para los totales de items — mecanismo ya probado en la misma tickera), en vez de depender de `{{CENTER}}`. Se quito `{{BIG}}` del nombre de la empresa (queda negrita tamaño normal, centra limpio y no se parte). Se centran: empresa, RIF, Telf, FACTURA, fecha, Caja, Tasa, "VENTA A CREDITO"/Plazo/Vence y el pie. Se quitaron los `{{CENTER}}` de esas lineas para no doble-centrar en impresoras que SI respeten ESC a.
- **Seguro y portable**: los espacios son caracteres normales (cero riesgo de firmware); funciona igual en impresoras que ignoran o respetan la alineacion. La direccion, si es >42, sigue a la izquierda/envuelta (no cabe centrada).
- **Sin tocar** la comanda (print-monitor) ni el recibo de devolucion — se puede aplicar el mismo centrado ahi si se quiere. Solo web, deploy normal (NO requiere reinstalar el agente). Web typecheck 0 errores. Preview en `recibo-nuevo-agente.pdf` (mockup); la prueba real es en la tickera tras deploy.

## Sesion 104 (2026-07-02) — Comandas de devolucion (NCV) (DESPLEGADA 2026-07-02 / probar en despacho)

> Pedido de Diego: que las devoluciones de cliente (NCV mercancia) generen comandas a las areas de despacho como soporte de lo que ENTRA, **aparte** de la impresion fiscal de la NC (que NO se toco). El vendedor crea la nota y se equivoca (borra/recrea); por eso las comandas NO salen al crear: hay un paso nuevo y separado **"Procesar comandas"** que exige la nota **confirmada (POSTED)** y que **bloquea el borrado** una vez procesada. Spec: `docs/superpowers/specs/2026-07-02-comandas-devoluciones-design.md`; plan: `docs/superpowers/plans/2026-07-02-comandas-devoluciones.md`.

- **Modelo** (`schema.prisma` + migracion `20260702170000_return_comandas` + `fix-schema.sql`): `PrintJob.invoiceId` pasa a **opcional** y se agrega `creditDebitNoteId` (una comanda cuelga de factura **o** de nota). `CreditDebitNote.comandasProcessedAt`/`ById` (auditoria + candado de borrado). `PrintArea.isDefault` (area por defecto).
- **Area por defecto** (`print-area-grouping.ts`, helper compartido): al agrupar items por `category.printArea`, los que no tienen area caen en la `isDefault` (o la primera existente). **Aplica a devoluciones Y facturas** (antes en facturas un item sin area no generaba comanda; ahora sale por la default). Nunca "cero comandas".
- **Backend**: `POST /credit-debit-notes/:id/process-comandas` (solo NCV/MERCHANDISE, exige POSTED, idempotente) crea un `PrintJob` por area con `creditDebitNoteId` y marca la nota. NO imprime ni toca lo fiscal. `remove()` bloquea si `comandasProcessedAt`. `print-jobs` (findPending/findAll) incluyen la nota. `print-areas` update marca `isDefault` (unica).
- **Frontend**: `PrintMonitor` dibuja variante **"DEVOLUCION"** (titulo, N° de nota, "Factura afectada", **Cliente + Vendedor de la factura original**, firma "Recibido por") en ambos caminos (agente ESC/POS + fallback `window.print()`). Mismo ticket 80mm/tokens ESC/POS que la comanda de venta (no se toco el agente). Pagina de la nota: boton "Procesar comandas" (POSTED + NCV + MERCHANDISE + no procesada) -> badge "Comandas procesadas" y desaparece "Eliminar". Configuracion -> Areas de Impresion: estrella para marcar la por defecto. Control de Comandas: muestra N° de nota + etiqueta "DEVOL.".
- **Reimpresion de comandas de devolucion**: `reprintByNote` (espejo de `reprintByInvoice` por `creditDebitNoteId`) + endpoint `POST /print-jobs/reprint-note/:noteId`; en Control de Comandas el boton "Reimprimir" ahora tambien sale para los jobs de devolucion.
- **Sin tocar**: impresion fiscal de la NC (`sendToFiscalPrinter`) ni recibo de devolucion al cliente (`printReturnReceipt`). Quedan afuera (deferidos): unificar el render agente vs navegador (Tema 1), comandas para NCC/compras.
- API + Web typecheck 0 errores; probado a nivel UI en local. **Pendiente**: (1) **deploy** (trae migracion `20260702170000_return_comandas` — el `deploy.sh` la aplica); (2) **marcar un area por defecto** (⭐ en Config → Areas de Impresion) tras desplegar — es lo que garantiza que toda comanda salga por algun lado; (3) prueba real de impresion en despacho (tickera 80mm).

## Sesion 103 (2026-07-02) — Maquina fiscal: boton de lectura U0Z (ultimo Z, solo lectura) para calibrar offsets (DESPLEGADA 2026-07-02 — PENDIENTE PROBAR en caja)

> El "Reporte Z + Libro" (S84) no guarda bien: lee `U0X` (acumuladores VIVOS) ANTES de cerrar con offsets **adivinados** (el codigo admite "require calibration with a real printer"). Idea de Diego: la factura/NC obtiene sus valores con una **lectura posterior** (`S1` despues de imprimir), no del comando de impresion. Analogia correcta -> mejor diseño: cerrar con `I0Z` (confiable) y **leer despues** el Z ya cerrado. Paso previo: poder **leer sin cerrar ni imprimir** para calibrar posiciones contra el manual.

- **Comando `U0Z`** (manual The Factory HKA V8.5.0 §21, **Tabla 65** = impresoras Familia A: SRP812, DT230, **HKA80**, P3100DL, PP9, **PP9-PLUS**, TD1140): extrae el **ultimo Z ya cerrado** de memoria. **Solo lectura** — no cierra ni imprime. (Distinto de `U0X`, que lee los acumuladores vivos.)
- **`readLastZReport()`** (`apps/web/src/lib/fiscal-printer.ts`): manda `U0Z` con el protocolo multi-paquete ETB/EOT ya existente y devuelve la respuesta **cruda** + dos interpretaciones para calibrar: (a) `slicedFields` por las posiciones fijas del manual ("Protocolo Directo", montos de 18 chars, mapeadas campo por campo: proximo Z, ult. factura/NC/ND, 30 acumulados de bases/impuestos/IGTF), y (b) `fieldsByNewline` (split por `\n`, como hace `S1`). Incluye `rawEscaped` (JSON.stringify) para ver separadores/control chars y el largo total.
- **Boton en el tab "Maquina fiscal"** (`settings/series/[id]/page.tsx`), debajo de "Enviar comando manual": **"Leer ultimo Z (U0Z)"**. Muestra modelo/serial/largo/#campos, una tabla con cada posicion del manual (crudo + entero + monto) y un textarea copiable con la respuesta cruda para validar el mapeo.
- **Por definir con datos reales** (lo resuelve el raw capturado): si la impresora antepone un eco del comando (`U0Z...`) y si usa ancho-fijo contiguo o separadores `\n`. Una vez validado -> reescribir el flujo del "Z + Libro" a `I0Z` (cerrar) + `U0Z` (leer). Solo frontend, sin schema/backend. Web typecheck 0 errores.

## Sesion 102 (2026-07-01) — Compras: modal de precios con Brecha/Sin IVA + fix del punto decimal (DESPLEGADA 2026-07-01)

> Dos pedidos de Diego sobre el modal "Actualizar precios" al procesar una compra (`purchases/[id]/page.tsx`, solo frontend).
- **Columnas Brecha y Sin IVA (solo lectura)**: se quitaron las 3 columnas de Mayor (*P. Actual Mayor · Gan.% Mayor · P. Nuevo Mayor*) y se agregaron **Brecha** (% aplicado al costo, `—` si no lleva) y **Sin IVA** (precio de venta sin IVA = `P. Nuevo Detal ÷ ivaMultiplier`), ordenadas en el orden de la formula: `Costo nuevo → Brecha → Gan.% Detal → Sin IVA → P. Nuevo Detal`. Se movio "P. Actual Detal" junto a "Costo ant." para que la cadena quede contigua. Usa datos que el backend ya enviaba (`bregaPct`, `ivaMultiplier`); sin backend ni schema. El precio **mayor** se sigue recalculando solo (con su ganancia actual) al procesar.
- **Fix punto decimal**: los inputs Gan.% Detal y P. Nuevo Detal eran `type=number` con valor numerico; al teclear "30." el navegador devolvia "" y `Number('')=0` borraba lo escrito. Ahora son `type=text` + `inputMode=decimal` con un estado `rawEdits` que guarda el texto crudo mientras se calcula el numero por detras (helper `sanitizeDecimal`: solo digitos y un punto). Editar un campo refresca el texto del otro; `rawEdits` se resetea al abrir el modal.

## Sesion 101 (2026-07-01) — Ajustes de inventario: elegir costo (Costo / Brecha) para el reporte (DESPLEGADA 2026-07-01)

> Pedido de Diego: al crear un ajuste en `/inventory/adjustments/new`, poder elegir con que costo salen los articulos en el reporte: costo puro o costo + brecha. Toggle con **Brecha preseleccionado**.
- **Schema**: `InventoryAdjustment.costMode String @default("BREGA")` ('COST' | 'BREGA'). Migracion `20260701170000_adjustment_cost_mode` + `fix-schema.sql`.
- **Backend**: `create-inventory-adjustment.dto` gana `costMode` (`IsIn(['COST','BREGA'])`); el service lo guarda (default 'BREGA'). El **reporte PDF** (`inventory-adjustments-pdf.service`) trae `bregaApplies` + `bregaGlobalPct` del config y calcula el costo efectivo: en 'BREGA', `costo × (1 + brecha%)` solo a productos con `bregaApplies` (misma formula que precios); en 'COST', costo puro. Afecta columna Costo, Importe y TOTAL; la cabecera muestra "Costo usado: Costo + Brecha (X%)" o "Costo".
- **Frontend** (`adjustments/new/page.tsx`): toggle Costo/Brecha (Brecha por defecto) + nota; envia `costMode`.
- **Alcance intencional**: solo afecta el **reporte**. El costo del StockMovement al procesar sigue siendo el costo puro (no altera valuacion de inventario). API + Web typecheck 0 errores.

## Sesion 100 (2026-07-01) — Libro de compras: numerar TODAS las filas del PDF (incl. retenciones IVA) (DESPLEGADA 2026-07-01)

> Bug reportado por Diego: en el PDF del libro de compras, la columna "Oper. Nro." dejaba **en blanco** las filas de retencion y la fila siguiente tomaba el numero que seguia. Cada fila del libro debe llevar su numero correlativo.
- **Causa raiz** (`fiscal/libro-compras/page.tsx`): `rowNum++` se hacia solo en las filas de factura; la rama de retencion IVA retornaba antes con la celda vacia.
- **Fix**: se movio `rowNum++` al inicio del loop para que **toda fila que se imprime** (factura + retencion IVA) reciba su numero. Se aplico lo mismo a la tabla en pantalla (preview) para que coincida con el PDF.
- **Respetado a proposito**: las lineas **ISLR** siguen sin numero (estan "fuera del libro por ahora", `return ''`, no generan fila ni consumen numero). Solo frontend, Web typecheck 0 errores.

## Sesion 99 (2026-07-01) — Venta a credito con clave dinamica + auditoria (y quitada de Configuracion) (DESPLEGADA 2026-07-01)

> Pedido de Diego (opcion B): que el credito use las claves dinamicas de `/settings/dynamic-keys` (con log de quien autorizo) en vez de la clave de Configuracion, y eliminar esa clave de la Configuracion de empresa. `ALLOW_CREDIT_INVOICE` existia en el enum y en la UI de claves pero **no estaba conectada a nada** (opcion muerta); ahora si.
- **Backend** (`invoices.service` pay): eliminada la validacion contra `config.creditAuthPassword`. El credito es ahora *frontend-gated* por la clave dinamica (mismo patron que `SELL_NEGATIVE_STOCK`, sin re-validar clave en el backend); se conservo el chequeo de limite de credito del cliente. Removido el import muerto de `bcrypt`. `pay-invoice.dto` pierde `creditAuthPassword`.
- **Backend config**: `update-company-config.dto` y `company-config.service` pierden `creditAuthPassword` (y su hasheo). La columna `CompanyConfig.creditAuthPassword` queda **huerfana** en la BD (inofensiva, Prisma la ignora); no se dropea para evitar migracion.
- **Frontend POS** (`sales/pos/page.tsx`): el modal de credito ya no pide contraseña de texto; "Confirmar credito" abre el `DynamicKeyModal` con permiso `ALLOW_CREDIT_INVOICE` (entityType Customer). Al autorizar, se procesa el credito y queda log en `DynamicKeyLog` (trazabilidad que antes no existia).
- **Frontend config** (`config/page.tsx`): eliminada la tarjeta "Ventas a Credito" + su estado/imports (`Eye/EyeOff`). API + Web typecheck 0 errores.

## Sesion 98 (2026-07-01) — POS: los articulos de servicio no piden autorizacion de stock negativo (DESPLEGADA 2026-07-01)

> Bug reportado por Diego tras la S92: con "Permitir ventas sin stock" apagado, los articulos de **servicio** (FLETE, RECUPERACION DE GASTOS...) pedian clave de supervisor porque no manejan inventario (siempre "sin stock"), asi que un vendedor no podia meter un flete a la factura.
- **Frontend** (`sales/pos/page.tsx`): el bloqueo `blockNoStock` ahora exige ademas `!product.isService` en los 4 puntos (`addToCart`, `pickProduct`, grid desktop, lista de resultados). Un servicio ya no muestra "Sin stock · Autorizar" ni pide clave. Los productos fisicos siguen igual.
- **Backend** (`invoices.service` pay, red de seguridad): la validacion de stock salta los items de servicio (consulta `isService: true` y los excluye del chequeo), asi el cobro no falla aunque un servicio quede en una factura con el bloqueo activo. API + Web typecheck 0 errores. Sin cambios de schema.

## ✅ DEPLOY a PRODUCCION — 2026-06-30 (tarde) — commit `c7f76cd`

Desplegadas las **Sesiones 92 a 97** (segundo deploy del dia, hecho por Diego). Incluye: autorizar venta sin stock con clave de supervisor al agregar (S92, migracion `SELL_NEGATIVE_STOCK`), inventario KPIs arriba + toggle Costo/Brecha (S93), cotizacion PDF "Sin IVA" (S94), cotizacion compartible en movil + Firma y Sello en el PDF (S95), buscador en proveedores (S96), y el bloque grande de recibos: fix duplicados/doble-pago + tasa editable + eliminar borradores + lista de pendientes con fechas/total/orden por vencimiento (S97).

- **Verificar en prod (pendiente):** (1) flujo completo de recibo de cobro/pago con la tasa editable (afecta CxC/CxP y diferencial cambiario); (2) eliminar los borradores **RPG-0001/0002** desde Recibos de Pago -> filtro Borrador -> Trash (el doc ya lo pago RPG-0003); (3) la venta sin stock con clave (S92) en caja real.

## Sesion 97 (2026-06-30) — Recibos (cobro/pago): fix bug duplicados + tasa editable + eliminar + lista pendientes (DESPLEGADA 2026-06-30)

> Bloque grande pedido por Diego tras detectar en prod 3 recibos de pago al MISMO documento (RPG-0001/2/3: 0003 procesado, 0001/0002 borradores). Se trajo copia fresca de prod a local para investigar y probar (prod intacto).

**Bug recibos duplicados (lo critico):** la causa era doble — (1) `getPendingDocuments` no excluia documentos ya incluidos en un recibo en BORRADOR, asi que se podian crear varios borradores del mismo doc; (2) `post` sumaba el pago al `paidAmountUsd` sin validar saldo, asi que postear un borrador viejo doble-pagaba. Fix:
- `post`: re-lee el doc fresco dentro de la tx y RECHAZA si `payAmount > saldo` ("ya no tiene saldo suficiente, posiblemente ya fue pagado por otro recibo"). Para receivables y payables.
- `getPendingDocuments`: excluye payables/receivables que ya estan en un recibo DRAFT (consultando `ReceiptItem` con `receipt.status='DRAFT'`).

**Eliminar recibos borrador:** nuevo `remove(id)` en service + `@Delete(':id')` en controller. Borra el recibo y sus items SOLO si NO esta POSTED (borradores/anulados). Botones de Trash en las listas de Cobro y Pago (status DRAFT o CANCELLED). Verificado: borrar un POSTED -> 400.

**Tasa editable** (`create-receipt.dto` gana `exchangeRate?`): `create` usa la tasa enviada (o la de hoy como fallback) para los Bs "de hoy" y el diferencial, y la guarda en `Receipt.exchangeRate`; `post` usa la tasa del recibo (no la de hoy) para los pagos. Frontend (`new/page.tsx`): estado `rate` editable + `rateDate`. COBRO: selector de fecha que trae la tasa de ese dia (`/exchange-rate/by-date`) + editable. PAGO: tasa manual (proveedor). Recalcula los Bs de los docs al cambiar la tasa; envia `exchangeRate`.

**Lista de pendientes:** columnas Fecha (documento) y Vence (con `dueDate` agregado al mapping de payables en el backend); "Total de la deuda" abajo (suma de saldos CxC/CxP de los PENDIENTES, decrece al sacar docs); ordenados por fecha de vencimiento ascendente (los que vencen primero, arriba); fecha "Vence" en ROJO si esta vencida.

- Probado E2E en la copia de prod: by-date OK (607/623), DELETE protege POSTED, post valida saldo. API + Web typecheck 0 errores. Sin cambios de schema. **Importante**: probar bien el flujo completo de cobro/pago antes de desplegar (afecta CxC/CxP y diferencial cambiario).

## Sesion 96 (2026-06-30) — Proveedores: buscador (como en clientes) (DESPLEGADA 2026-06-30)

> Pedido de Diego: filtro en `/catalog/suppliers` como el de `/sales/customers`. Solo frontend (`catalog/suppliers/page.tsx`): el backend (`suppliers.service findAll`) YA soportaba `?search=` (name + rif, case-insensitive), solo faltaba cablearlo.
- Se agrego un input "Buscar por nombre o RIF..." arriba de la tabla (mismo patron que clientes). `fetchSuppliers` paso a `useCallback([search])` y manda `?search=`; refetch al escribir. Imports: `useCallback`, `Search`.
- Probado: 56 proveedores, filtrar por "ACEROS" devuelve 3. Web typecheck 0 errores. Sin backend ni schema.

## Sesion 95 (2026-06-30) — Cotizaciones: compartir PDF en movil (WhatsApp/correo) + Firma y Sello en el PDF (DESPLEGADA 2026-06-30)

> Dos pedidos de Diego sobre el PDF de cotizacion (continuacion de S94).
- **Compartir en movil** (`quotations/page.tsx`, `handlePrint` ahora async): antes `window.open` solo dejaba VER el PDF en movil (no compartir). Ahora, si es movil (UA Android/iPhone) y soporta `navigator.canShare`, baja el PDF como `File` y abre el **menu nativo de compartir** (`navigator.share({files})`) → WhatsApp, correo, Drive. En desktop o sin Web Share: `window.open` (ver/imprimir), como antes. Cae con gracia si cancela (AbortError) o no soporta archivos. Modal renombrado a "Imprimir / Compartir".
- **Firma y Sello en el PDF** (`quotation-pdf.service.ts`): se renderiza `config.stampImage` (campo "Firma y Sello (Retenciones)" de Configuracion) a la IZQUIERDA de los totales, con rotulo "Firma y Sello", para darle seriedad. Mismo patron base64→Buffer que el logo, guardado en try/catch. Ajusta el cursor `y = max(y, totalsTopY+95)` para no encimar la nota.
- Probado: PDF genera 200 valido en todos los modos; el sello se embebe sin error (probado con sello temporal, restaurado a NULL). La copia LOCAL tiene `stampImage` NULL, asi que el sello solo se ve en prod (donde esta configurado) o si se carga en Config. API + Web typecheck 0 errores. Sin cambios de schema.

## Sesion 94 (2026-06-30) — Cotizaciones: PDF con opcion "Sin IVA" (vendedor elige al imprimir) (DESPLEGADA 2026-06-30)

> Pedido de Diego: poder mandar la cotizacion sin que el reporte muestre el IVA, para que el vendedor elija cual ver/enviar. Decision (confirmada): "sin IVA" = MISMO total, solo se oculta el impuesto (precios finales, el cliente paga lo mismo), NO precios netos.
- **Backend** (`quotation-pdf.service.ts` + `quotations.controller.ts`): `generatePdf(id, hideIva=false)`; el endpoint `GET :id/pdf` acepta `?hideIva=true`. En modo sin IVA: se oculta la columna "% IVA", el desglose de IVA y la linea Subtotal; queda solo el TOTAL (= `quotation.totalUsd`, con IVA incluido). El precio unitario se muestra con IVA (`totalUsd/cant`) para que cant x unitario = total quede consistente.
- **Frontend** (`quotations/page.tsx`): los botones de impresora (tabla desktop + tarjeta movil) ahora abren un modal "Imprimir cotizacion" con 2 opciones: **Con IVA** (PDF de siempre) / **Sin IVA**. `handlePrint(id, hideIva)` agrega el query param.
- Probado E2E: ambos PDFs generan 200 `application/pdf` validos (sin IVA sale mas liviano). API + Web typecheck 0 errores. Sin cambios de schema.

## Sesion 93 (2026-06-30) — Inventario/Stock: KPIs arriba + toggle Costo/Brecha en valuacion (DESPLEGADA 2026-06-30)

> Dos pedidos de Diego en `/inventory/stock` (solo frontend, `inventory/stock/page.tsx`).
- **KPIs arriba**: el "Reporte Valorizado" (Productos, Unidades, Valor USD, Valor Bs) se movio de DESPUES de la tabla a ARRIBA (debajo del selector de almacen), para verlo sin scrollear toda la lista.
- **Toggle Costo / Brecha**: en la cabecera del reporte. "Costo" = costo puro; "Brecha" = costo + brecha (`bregaGlobalPct` global) sumada SOLO a productos con `bregaApplies`. **Arranca en "Brecha" por defecto** (la valuacion que el negocio mira). Afecta el total USD/Bs y las columnas Costo USD + Valor USD por fila (coherente: stock x costo = valor). Muestra "Brecha +X%" cuando esta activo.
- Sin backend: el endpoint de stock ya devolvia `bregaApplies` (include product:true); solo se trajo `bregaGlobalPct` del `/config`. Web typecheck 0 errores.

## Sesion 92 (2026-06-30) — POS: autorizar venta sin stock con clave de supervisor al agregar (DESPLEGADA 2026-06-30)

> Pedido de Diego (2da iteracion; la 1ra se revirtio). El 1er intento pedia la clave AL COBRAR, pero el vendedor no se enteraba de que no habia stock hasta el final. Este enfoque autoriza **al agregar el producto**: el vendedor ve "Sin stock" al instante y un boton discreto "Autorizar" que pide la clave del supervisor (que esta ahi mismo).

- **Permiso nuevo** `SELL_NEGATIVE_STOCK` ("Vender sin stock (negativo)") en el enum `DynamicKeyPerm` (migracion `20260630183000_sell_negative_stock_perm`, solo `ADD VALUE IF NOT EXISTS`, + en `fix-schema.sql`; tambien se agrego el faltante `MANUAL_CASH_MOVEMENT` a fix-schema). **Sin columna nueva, sin config de 3 modos**: se reusa el toggle "Permitir ventas sin stock".
- **Flujo**: con el toggle apagado, el producto sin stock en el POS muestra "Sin stock · Autorizar 🔒". Click → `DynamicKeyModal` (modo normal, valida contra `/dynamic-keys/validate` + log de auditoria, igual que las otras claves). Al autorizar, `addToCart(product, true)` lo agrega marcando la linea `authorizedNegative`. Por producto.
- **Backend** (`invoices.service` pay): el bloqueo de stock ahora es `if (allowNegativeStock===false && !dto.negativeStockAuthorized)`. El POS manda `negativeStockAuthorized: cart.some(i => i.authorizedNegative)` en cobro contado Y credito. `pay-invoice.dto` gana `negativeStockAuthorized?: boolean`. NO se re-valida la clave en el backend (frontend-gated, como el resto de claves dinamicas).
- Probado E2E el eslabon nuevo: crear clave + validar `SELL_NEGATIVE_STOCK` autoriza; el flujo en POS lo confirmo Diego. API + Web typecheck 0 errores. **Nota**: el 1er intento (clave al cobrar + columna `negativeStockRequiresAuth` + config 3 modos) tuvo un bug (el evento del click se pasaba como authKey → "circular JSON") y se revirtio entero; quedo una columna huerfana `negativeStockRequiresAuth` solo en la BD LOCAL (no en prod, no en schema).

## ✅ DEPLOY a PRODUCCION — 2026-06-30 (mediodia) — commit `b6ea75e`

Desplegadas las **Sesiones 86 a 91** (deploy hecho por Diego al mediodia, en el descanso de 2h de los vendedores). Ya en uso en la nube. Incluye: Precio venta + Descuento en movimientos (S86), vuelto en efectivo USD + fix base IGTF sobre sobrepago (S87), emails de usuario normalizados/login case-insensitive + tasa de cambio a 4 decimales (S88), boton imprimir en cotizaciones movil (S89), y navegacion con teclado (flechas + Enter) en los buscadores de compras (S90) y POS (S91).

- **Verificar en prod (pendiente del cliente):** (1) IGTF en caja fiscal real usa la base correcta sin contar el vuelto; (2) el vuelto en efectivo USD deja la caja cuadrada; (3) opcional para uniformar emails: `UPDATE "User" SET email = lower(email) WHERE email <> lower(email);` (el login ya es case-insensitive, nadie queda bloqueado sin esto).

## ✅ DEPLOY a PRODUCCION — 2026-06-29 (noche) — commit `4ad88bf`

Desplegadas las **Sesiones 78 a 85** (primer dia de Trinity en produccion en El Trebol). Verificado por SSH: migracion `20260629160000_invoice_pending_indexes` aplicada, PM2 (`trinity-api`/`trinity-web`) online y estable, health `ok` + `database: ok`. Sin incidentes.

- **Ya estaba en prod sin deploy (aplicado a mano por SSH durante el dia):** metodo de pago `pm_saldo_favor` (desbloqueo de caja, Sesion 80) e indice GIN `Product_searchVector_idx` (busqueda de productos). Ambos confirmados + en `fix-schema.sql` como red de seguridad.

### 🔜 Para continuar mañana (2026-06-30)
1. **Reporte Z + Libro (Sesion 84)** — PROBAR en la HKA80 real. Si imprime y guarda → OK. Si da error → usar **"Reporte Z simple"** (siempre cierra) y capturar el log de consola (`[FISCAL] U0X raw:` y `readReportData: N paquete(s)`) para afinar offsets / pasar a `U0Z`. (El fix del timeout fue: los comandos de extraccion usan protocolo multi-paquete ETB/EOT, no la trama simple ETX.)
2. **Cuadre de caja (Sesion 83)** — confirmar que ya NO da sobrante falso cuando hay facturas devueltas (PARTIAL_RETURN/RETURNED ahora cuentan en el esperado). El sobrante que anotaron a mano hoy queda a criterio de Diego.
3. **Verificaciones rapidas en prod:** reimpresion de ticket 80mm de nota de entrega (Sesion 82, el boton de impresora ahora saca ticket en no fiscales), comanda con cliente/vendedor/firma (Sesion 78), "Disponible" en POS (Sesion 81), busqueda POS completa (Sesion 79), KPI Ventas monto completo (Sesion 85).
4. **Pendientes menores documentados (NO urgentes):** drift FK `onDelete RESTRICT` en `Receivable.invoiceId` y `RetentionVoucherLine.purchaseOrderId` (solo afecta si se BORRAN facturas/compras con relaciones; las facturas se anulan, no se borran); columnas `NOT NULL` en `PurchaseOrder`/`PurchaseOrderItem` con 0 NULLs reales hoy; opcion de monto completo en las mini-cards de caja del dashboard (Ingresos/Egresos/Neto) si lo piden.

---

## ✅ DEPLOY a PRODUCCION — 2026-06-27 (noche) — commit `8ff02e5`

Se desplegó a produccion todo lo que estaba en `main` (server paso de `80ad634` a `8ff02e5`): **Sesiones 69 a 76** (y lo que quedaba pendiente de 66-68). Las **5 migraciones** se aplicaron correctamente y el schema quedo sincronizado.

- **Incidente (resuelto)**: el `deploy.sh` **se salto el `pnpm install`** (paso [2/9] "sin cambios en dependencias") porque se hizo `git pull` antes y el pull interno del script vio "Already up to date" → su deteccion de cambios concluyo que no habia dependencias nuevas. Resultado: **`bwip-js` no se instalo** → el build de la API fallo y la API entro en crash-loop (`MODULE_NOT_FOUND: bwip-js` en `labels.service`). **Fix aplicado a mano**: `pnpm install && pnpm --filter @trinity/api build && pm2 restart trinity-api` → API estable (uptime subiendo, ↺ sin crecer). Datos y migraciones intactos.
- **Leccion / pendiente**: ajustar `deploy.sh` para que el `pnpm install` **no dependa** de su deteccion de cambios (que siempre lo intente, o que compare `pnpm-lock.yaml` contra el ultimo commit desplegado). Mientras tanto: si un deploy trae dependencia nueva, correr `pnpm install` aparte.
- **Paso manual post-deploy PENDIENTE**: en *Configuracion → Permisos por rol*, dejar **WAREHOUSE** en "Inventario (solo consulta)" (la BD de prod no se actualiza sola) y que el usuario cierre sesion y vuelva a entrar.
- **Pendientes de prueba E2E del cliente en prod**: etiquetas (PDF), reemplazos, transferencias (TRF-0001), ventas perdidas (boton POS), compra con costo bajo (6 decimales).

---

## Sesion 91 (2026-06-30) — POS: navegacion con teclado en buscadores de producto y cliente (DESPLEGADA 2026-06-30)

> Continuacion de la S90: mismo patron de teclado replicado en el POS (`sales/pos/page.tsx`) para consistencia. Solo las vistas DESKTOP (lista de una columna); la grilla movil de productos (2 columnas, tactil) se dejo como estaba.
- Estados `productHighlight` / `customerHighlight`. Helpers `pickProduct` (sin stock → venta perdida, con stock → carrito) y `pickCustomer` (asigna cliente), reusados en click y Enter.
- `onKeyDown` en los inputs desktop de producto y cliente: ArrowDown/ArrowUp (mueve y topa), Enter (selecciona el resaltado + preventDefault), Escape (cierra resultados). Resaltado visual + `scrollIntoView({block:'nearest'})` + `onMouseEnter` unifica mouse/teclado.
- Reset del indice a 0 al teclear y al llegar resultados (producto async con debounce; cliente via useEffect de `customerSearch`).
- Lector de codigo de barras sin conflicto: si Enter llega antes de cargar resultados (`length===0`), el handler retorna sin hacer nada (igual que antes). Solo frontend, Web typecheck 0 errores.

## Sesion 90 (2026-06-30) — Compras: navegacion con teclado en buscadores de proveedor y producto (DESPLEGADA 2026-06-30)

> Pedido de Diego: los usuarios venian de un sistema donde buscaban el proveedor y bajaban con las flechas del teclado para seleccionar sin mouse. Se agrego navegacion con teclado a los dos autocompletes de `purchases/new/page.tsx`.
- **Proveedor** (dropdown sincronico, lista `filteredSuppliers`): estado `supplierHighlight`; `onKeyDown` en el input con ArrowDown/ArrowUp (mueve y topa el indice), Enter (selecciona el resaltado + `preventDefault` para no enviar el form), Escape (cierra). Resaltado visual del item activo, `scrollIntoView({block:'nearest'})` para auto-scroll, y `onMouseEnter` unifica mouse+teclado. Reset del indice a 0 en onChange/onFocus.
- **Productos** (busqueda async con debounce, lista `productResults` por fila `activeSearchRow`): estado `productHighlight`; misma logica en `onKeyDown` del input de producto (guard `activeSearchRow === idx`), Enter llama `selectProduct`, Escape limpia resultados. Reset del indice a 0 al teclear y al llegar los resultados async.
- Solo frontend, Web typecheck 0 errores. Mismo patron reusable para POS (cliente/producto) si lo piden.

## Sesion 89 (2026-06-30) — Cotizaciones: boton de imprimir en la vista movil (DESPLEGADA 2026-06-30)

> El listado de cotizaciones (`quotations/page.tsx`) tenia boton de imprimir PDF en cada fila del desktop, pero la vista movil (tarjetas) no lo tenia (ni el modal de detalle). Se agrego un boton "Imprimir" a cada tarjeta movil.
- La tarjeta era un `<button>` (abria el detalle); se convirtio en `<div>` clickeable (no se puede anidar un boton dentro de otro). El boton de imprimir usa `e.stopPropagation()` para imprimir sin abrir el detalle. Misma accion `handlePrint` (abre `/quotations/:id/pdf`). Solo frontend, Web typecheck 0 errores.

## Sesion 88 (2026-06-30) — Emails de usuario estandarizados + tasa de cambio a 4 decimales (DESPLEGADA 2026-06-30)

> Dos pedidos chicos de Diego. Probado en local con copia de la BD de prod.

**1. Emails estandarizados** (Diego no podia entrar por poner una mayuscula sin querer). Helper nuevo `apps/api/src/common/email.ts` → `normalizeEmail()` (trim + lowercase).
- Al **crear/editar** usuario se guarda el email normalizado (`users.service.ts`).
- **Login** y chequeos de duplicado: busqueda **case-insensitive** (`findFirst` + `mode: 'insensitive'`), asi el casing nunca bloquea el acceso aunque el email guardado tenga mayusculas (`auth.service.ts`, `users.service.ts`). Verificado en local: login con `ROXANA@gmail.com` (mayusculas) → 401 por clave, no 500 → la query insensitive corre OK.
- Datos existentes: pasado a lower() el unico email con mayusculas en la copia local (`Roxana@gmail.com`). **En prod**, al desplegar correr una vez: `UPDATE "User" SET email = lower(email) WHERE email <> lower(email);` (opcional: el login ya es case-insensitive, asi que nadie queda bloqueado sin esto).

**2. Tasa de cambio con 4 decimales** en TODOS los sitios donde se muestra el VALOR de la tasa (no montos en Bs). Helper nuevo `apps/web/src/lib/format.ts` → `fmtRate()` (4 dec, es-VE).
- `.toFixed(2)` → `.toFixed(4)` en displays de tasa; `fmt(tasa)` → `fmtRate(tasa)` (con import). Cubre POS, config (tasa de hoy + historial), banner BCV, gastos, dashboard home, facturas (detalle + listado + tabla de pagos), CxC/CxP, recibos, notas credito/debito, cronogramas de pago, retenciones ISLR, y el **ticket termico impreso** (`print-receipt.ts`, helper local `fmtRate4` estilo VE). 22 archivos + 2 helpers.
- Los montos en Bs (`monto × tasa`) se dejaron en 2 decimales a proposito.
- Sweep mecanico hecho con subagente bajo reglas estrictas (solo valor de tasa, nunca montos, no tocar `fmt`); revisado y verificado typecheck 0 errores.

- Sin cambios de schema. API + Web typecheck 0 errores.

## Sesion 87 (2026-06-30) — POS: vuelto en efectivo USD (ayuda de calculo) + fix base IGTF sobre sobrepago (DESPLEGADA 2026-06-30)

> Dos cambios en el cobro del POS (`sales/pos/page.tsx`) + backend de IGTF (`invoices.service.ts`). Probado en local con copia de la BD de prod.

**1. Vuelto en efectivo USD** (pedido de Diego): cuando el cliente paga en divisa y sobra, el cajero podia antes dar TODO el vuelto en Bs. Ahora puede dar **parte en billetes USD** y solo el resto en Bs (ej. factura $17.63, paga $20, da $2 USD + $0.37 en Bs). 
- **Enfoque (decidido con Diego): ayuda de calculo que guarda el NETO, sin campo nuevo ni migracion ni cambio de backend.** A la caja entran $18 (20 − 2), no $20. Al confirmar, el frontend **resta el vuelto USD al pago en divisa** antes de enviar; la logica de vuelto existente calcula sola el resto en Bs. La caja cuadra exacto (+$18 USD − Bs del resto = total) reutilizando el arqueo actual.
- UI: input "Vuelto en efectivo USD" topado al vuelto total + boton "Todo USD"; muestra el Bs restante; el "Metodo de vuelto (Bs)" solo se exige si queda resto en Bs. Limpieza de pagos en $0 tras la reduccion (evita pagos fantasma).
- Tradeoff aceptado: no se guarda el bruto ("$20 entregados"); en la factura el pago USD figura como el neto. Correcto para arqueo/reportes.

**2. Fix IGTF sobre sobrepago** (bug pre-existente detectado por Diego): el IGTF (3%) se calculaba sobre el monto entregado en divisa (`firstForeignPayment.amountUsd`), asi que cobraba 3% tambien del vuelto. Ahora la base se topa a lo que realmente paga la factura: `baseIGTF = max(0, min(divisaPagada, totalBienesIVA − otrosMetodos))`. Ej: factura $17.61 pagada con $20 → IGTF pasa de $0.60 (sobre $20) a **$0.53** (sobre $17.61). Aplicado **identico en frontend (display) y backend (autoritativo)**. Maneja pago mixto (IGTF solo sobre la porcion en divisa).

- API + Web typecheck 0 errores. Sin cambios de schema. **Pendiente probar en caja fiscal real** antes de confiar el IGTF en produccion.

## Sesion 86 (2026-06-30) — Movimientos de Stock: quitar "Referencia", agregar "Precio venta" + "Descuento" (DESPLEGADA 2026-06-30)

> Pedido de Diego: en `/inventory/movements` las columnas "Motivo" y "Referencia" eran casi lo mismo (ej. reason "Venta factura X-001" / reference "X-001", y el numero ya esta dentro del Motivo + la columna "Origen" enlaza al documento). Se **elimino "Referencia"** (se dejo "Motivo", la mas descriptiva) y se agregaron dos columnas para auditar descuentos de cajeros: **"Precio venta"** y **"Descuento"**.

- **Backend** (`stock-movements.service.ts`, `findAll`): el `StockMovement` no guarda precio ni descuento, asi que se **enriquecen** los movimientos de venta buscando su `InvoiceItem` por `(invoiceId, productId)`. Una sola query extra por pagina (`invoiceId IN [...]`), solo para `sourceType='SALE_INVOICE'`. Devuelve `salePrice` y `discountPct` (null en compras/ajustes/transferencias).
- **Precio CON IVA** (decision de Diego): `salePrice = totalUsd / quantity` de la linea = precio unitario final que paga el cliente, **con IVA incluido y descuento ya aplicado**. (Primero se hizo neto sin IVA y quedaba "en menos" vs lo que el supervisor espera; se corrigio a con-IVA. Maneja exentos OK: IVA 0 sin recargo.)
- **Frontend** (`inventory/movements/page.tsx`): nuevas columnas "Precio venta" (`$x.xx`) y "Descuento" (% en ambar si >0, gris si 0%, `—` si no aplica). colSpan 8→9. Solo ventas traen datos; compras/ajustes salen con `—`.
- Sin cambios de schema. API + Web typecheck 0 errores. Probado en local (Diego valido el numero con IVA).
- **Pendiente**: ¿incluir tambien precio/descuento en devoluciones (`CREDIT_DEBIT_NOTE`)? Hoy salen con `—`.

## Sesion 85 (2026-06-29) — Dashboard: KPI de Ventas muestra monto completo (no $2.8K / Bs 1.7M) (DESPLEGADO 2026-06-29)

> El KPI "Ventas" del dashboard abreviaba con `fmtCompact` ($2.8K, Bs 1.7M). Se cambio a `fmt` (monto completo con separadores VE: $2.800,00 / Bs 1.700.000,00), igual que ya hacian "Devoluciones" y "Ticket Promedio". Solo el value y sub de la card Ventas (`dashboard/page.tsx`). Los ejes de los graficos SIGUEN compactos (si no, no caben las etiquetas). Solo frontend, deploy Web. Typecheck 0 errores.

## Sesion 84 (2026-06-29) — Reporte Z: 2 botones (simple seguro + "Z + Libro") + fix protocolo multi-paquete (DESPLEGADO 2026-06-29)

> El boton Reporte Z fallaba con "Timeout esperando ETX en trama de respuesta". **Causa raiz (confirmada con el manual The Factory HKA, §10.3 Tabla 11)**: los comandos de extraccion de reporte (`U0X`/`U0Z`) responden con protocolo **multi-paquete** — varios paquetes `STX-DATA-ETB-LRC` (ETB=0x17), ACK por paquete, cerrando con `EOT` (0x04). El codigo solo sabia leer la trama simple terminada en `ETX` (0x03, Tabla 10, que usan S1/SV) -> `readFrame` nunca hallaba ETX -> timeout. Por eso la deteccion (S1/SV) funcionaba pero el Z no. `U0X` NO era inventado (manual §21.1, valido para HKA80).

- **Fix protocolo** (`fiscal-printer.ts`): constantes `ETB`/`EOT`; nuevo `SerialIO.readReportData()` que lee los paquetes ETB, ACK-ea cada uno y termina en EOT, concatenando el DATA; nuevo `sendReportReadCommand()`. `extractAndPrintZReport` ahora lee `U0X` con ese protocolo (+ logs del raw para afinar offsets si hiciera falta). Se mantiene `U0X` (lee acumuladores actuales antes de cerrar) y el parseo existente.
- **UX — 2 botones de Z** (decision del usuario, patron seguro):
  - **"Reporte Z + Libro"** (`'Z'`): extrae datos (multi-paquete) + imprime + guarda en libro. Experimental hasta validar contra la HKA80 real.
  - **"Reporte Z simple"** (`'Zs'`): solo manda `I0Z` (como el X), imprime el cierre SIN leer ni guardar. **Respaldo garantizado** si el "+ Libro" falla. Como el "+ Libro" lee ANTES de cerrar, si falla la lectura el Z no se cierra -> el simple lo cierra sin doble cierre.
- Solo frontend, sin schema/backend. Web typecheck 0 errores. No se pudo probar local (no hay impresora fiscal): se valida manana en caja; si "+ Libro" da error, usan el simple y se itera con el log del raw.

## Sesion 83 (2026-06-29) — Caja: facturas devueltas desaparecian del reporte Y del arqueo (sobrante falso) (DESPLEGADO 2026-06-29)

> **Bug grave detectado en produccion hoy**: al cuadrar caja "sobraba dinero". Causa: el modulo de caja contaba pagos de ventas filtrando `status: 'PAID'`. Cuando una factura se devuelve (parcial o total) pasa a `PARTIAL_RETURN`/`RETURNED` y se caia de esos calculos, PERO el pago original SI entro a la caja (la nota de credito no saca efectivo de la gaveta; los pagos no se borran). Resultado: el **esperado** del arqueo quedaba subestimado -> Real > Esperado = **sobrante falso**. Ej. real: NE-26-00000573 (PARTIAL_RETURN) con pagos P.V Bancaribe $167.70 + Cashea $251.55 no aparecia en el reporte de movimientos.

- **Fix** (`cash-registers.service.ts` x3 + `cash-session-pdf.service.ts` x1): `status: 'PAID'` -> `status: { in: ['PAID','PARTIAL_RETURN','RETURNED'] }` en: reporte global de movimientos, reporte de sesion (PDF), lista de pagos de sesion, y `getSessionSalesData` (calculo del arqueo/esperado).
- **Por que es correcto**: una factura pagada-y-luego-devuelta FUE pagada; ese movimiento de dinero ocurrio y debe contarse. La devolucion es un evento aparte (si entrega efectivo, ya se registra como movimiento de salida). Verificado: la NCV no crea CashMovement ni borra los Payment, asi que NO hay doble conteo.
- **Alcance**: solo modulo de caja (movimiento de dinero). NO toca reportes de ventas (donde una devolucion si debe restar ventas netas). Solo backend, sin schema. API typecheck 0 errores.
- *Nota*: corrige hacia adelante; sesiones ya cerradas con el sobrante falso quedan como estan (el calculo del esperado se recomputa bien al re-consultar).

## Sesion 82 (2026-06-29) — Reimprimir ticket 80mm de notas de entrega (no fiscales) (DESPLEGADO 2026-06-29)

> Pedido: poder reimprimir el ticket termico de una factura cuando es **nota de entrega** (no fiscal). Antes solo se podia: reimprimir si era fiscal (impresora fiscal) o "Imprimir PDF" que sale tamaño **carta**. La funcion `printReceipt()` (ticket 80mm, ya usada por el POS al cobrar) existia pero no estaba cableada para reimprimir. Solo frontend, deploy **solo Web**. Web typecheck 0 errores.

- **Decision UX**: NO se agrega un boton aparte; se reusa el **boton de impresora que ya existia**. Para no fiscales imprime el ticket 80mm; para fiscales mantiene el PDF carta.
- **Detalle de factura** (`sales/invoices/[id]`): el item de impresion en "Mas acciones" ahora ramifica: `serie.isFiscal` -> "Imprimir PDF (carta)" (window.open pdf); no fiscal -> "Imprimir ticket" via `handleReprintTicket()` -> `printReceipt(invoice, companyConfig)` (agente termico, o window.print() 80mm). Mismo icono Printer.
- **Listado de facturas** (`sales/invoices`): el boton de impresora de cada fila ramifica igual (fiscal -> PDF, no fiscal -> ticket). Como el listado solo trae resumen, para el ticket **pide la factura completa** (`GET /invoices/:id`) + `/config` antes de imprimir. Estado `ticketBusyId` para el spinner por fila. (La tarjeta movil no tiene boton de impresion; en movil se imprime desde el detalle, como era antes.)
- Las fiscales siguen con su "Reimprimir Fiscal" (impresora fiscal) ademas del PDF.

## Sesion 81 (2026-06-29) — POS: "Disponible" = stock real - reservado en facturas en espera (DESPLEGADO 2026-06-29)

> Pedido: en el POS ver, ademas del stock real, cuanto queda DISPONIBLE descontando lo que otros vendedores ya pusieron en facturas en espera (PENDING). Ej: 80 tubos reales, 5 en una factura en espera y 7 en otra -> "Stock: 80 / Disponible: 68". El stock solo se descuenta al PAGAR, asi que las en-espera no reservaban nada. **Cambio de schema** (2 indices). API + Web typecheck 0 errores. Migracion aplicada y validada en local.

- **Backend** (`invoices`): nuevo `GET /invoices/reserved-stock` -> `getReservedStock()` hace `groupBy InvoiceItem by productId where invoice.status='PENDING' _sum quantity`, devuelve `{productId: cantidadReservada}` (todas las pendientes, de cualquier dia/vendedor/caja). Escala con # de pendientes, NO con el catalogo.
- **Frontend** (`sales/pos/page.tsx`): estado `reservedStock`, se carga junto al sondeo de pendientes (cada 30s, `Promise.all`). En resultados de busqueda (movil grid y escritorio lista) muestra "Disponible: X (N en espera)" debajo del stock, **solo si reserved>0**; en rojo si queda negativo (sobrevendido en espera). No cuenta el carrito en construccion.
- **Indices** (migracion `20260629160000_invoice_pending_indexes` + `@@index` en schema + `fix-schema.sql`): `Invoice(status)` e `InvoiceItem(invoiceId)`. No afectan nada existente (aditivos/transparentes); aceleran esta consulta Y la lista de facturas en espera. Especialmente valiosos en la tienda grande por VOLUMEN de ventas (no por catalogo). Nombres = defaults de Prisma para evitar drift.
- **Follow-up GIN (RESUELTO en prod):** se descubrio que el indice GIN `Product_searchVector_idx` (que crea la migracion 20260510000000) **faltaba en prod** — la columna `searchVector` y el trigger estaban, el indice no -> la busqueda hacia seq scan. Se **re-creo directo en prod por SSH** (instantaneo, sin deploy, no bloquea lecturas) y se agrego a `fix-schema.sql` con `IF NOT EXISTS` para que no vuelva a faltar. (Optimizacion mas profunda futura, NO hecha: indice trigram pg_trgm para el `ILIKE '%...%'`; no urgente.)

## Sesion 80 (2026-06-29) — Cobro con "Saldo a Favor" reventaba: faltaba el metodo en prod (DESPLEGADO 2026-06-29)

> En produccion, al cobrar una factura cruzando el saldo a favor del cliente, fallaba con *"Metodo de pago con id 'pm_saldo_favor' no encontrado"* (`invoices.service.pay` linea ~421). **Causa raiz = dato faltante, no codigo**: el sistema usa el id fijo `pm_saldo_favor` (seed.ts:505) y `Payment.methodId` es FK a `PaymentMethod`, asi que esa fila DEBE existir. La BD de prod (sembrada antes de que el seed lo incluyera) NO la tenia. Verificado por SSH: habia 20 metodos, ninguno el saldo a favor.

- **Fix inmediato (YA aplicado en prod por SSH)**: `INSERT` de `pm_saldo_favor` (Saldo a Favor, isDivisa=false, isActive=true, sortOrder=99) con `ON CONFLICT DO NOTHING`. La caja quedo desbloqueada al instante (el backend lee el metodo fresco en cada cobro, sin reinicio).
- **Auto-reparacion** (`deploy/fix-schema.sql`): se agrego el mismo INSERT idempotente para que cualquier BD sin el metodo se repare en el proximo deploy.
- **Frontend** (`sales/pos/page.tsx`): el dropdown de **metodo de vuelto** filtraba solo por `!isDivisa && isActive`, asi que "Saldo a Favor" (que es ambas) se colaba como opcion de vuelto. Se agrego `&& pm.id !== 'pm_saldo_favor'` (igual que ya hacian los selectores de pago y de anticipo). El selector principal de pago ya lo excluia: el cajero NO lo ve como metodo normal, solo via el boton "Saldo a favor del cliente" cuando el cliente tiene saldo.
- *Sin cambio de codigo backend ni de schema.* Web typecheck 0 errores.

## Sesion 79 (2026-06-29) — POS: busqueda mostraba solo 10 resultados (DESPLEGADO 2026-06-29)

> Reporte de vendedores en el arranque en produccion: buscar "clavo" en el POS mostraba **10** articulos, pero en `/catalog/products` salian **40** ("donde estan los demas?"). Causa: el POS pedia `&limit=10` sin paginacion; POS y catalogo usan **la misma busqueda del API** (full-text + ILIKE sobre name/code/barcode/supplierRef), la unica diferencia era el limite. Los productos nunca faltaron. Solo frontend, deploy **solo Web**. Web typecheck 0 errores.

- **Frontend** (`sales/pos/page.tsx`, `handleProductSearch`): limite **10 → 500** para que el cajero scrollee todos los resultados de su busqueda (ej. "tubo"/"cable" pasan de 50). El dropdown ya era scrollable. No se quita el tope del todo para no arriesgar pintar miles de tarjetas si el termino es muy generico (tablet de caja).
- **Aviso de seguridad**: nuevo estado `searchTotal` (del `total` que ya devuelve el API). Si los resultados superan el tope, muestra "Mostrando X de Y. Refiná la búsqueda para ver el resto." en las **dos** vistas del POS (grid desktop y lista). Se resetea al limpiar busqueda / agregar al carrito.
- **Sin cambio de backend**: el DTO de products (`limit`) solo tiene `@Min(1)`, sin `@Max`, asi que acepta 500.

## Sesion 78 (2026-06-29) — Comanda de despacho: cliente, vendedor y firma (DESPLEGADO 2026-06-29)

> Pedido de la gente de despacho en el arranque de Trinity en produccion: la comanda debe mostrar **cliente** y **vendedor**, mas una **seccion para firmar quien despacha**. Sin cambio de schema (solo se incluyen relaciones ya existentes). API typecheck 0 errores, Web typecheck 0 errores. El **agente termico NO cambia** (el texto se arma en el web y se le envia listo): solo deploy de **API + Web**.

- **Backend** (`print-jobs.service.ts`, `findPending`): el `include` de la factura ahora trae `customer { name }` y `seller { name }` para que la comanda pendiente los tenga al imprimirse.
- **Frontend** (`print-monitor.tsx`): interfaz `PrintJob` ampliada + las **dos** rutas de impresion actualizadas: (1) `buildTicketText` (markup ESC/POS del agente termico) y (2) el fallback HTML de `window.print()`. Se agrega bajo Factura/fecha: `Cliente: <nombre>` (o "Contado" si null) y `Vendedor: <nombre>` (solo si la factura tiene vendedor). Al final, tras Renglones/Unidades, bloque de firma: linea + "Despachado por (firma)".
- *Nota*: las comandas que ya esten `PENDING` antes del deploy no traeran cliente/vendedor; las nuevas y las reimpresiones si. El vendedor se preserva en el flujo POS (vendedor→cajero), asi que viene poblado en ventas reales.

## Sesion 77 (2026-06-28) — Descartar pagos en cero en el POS (filas fantasma) (DESPLEGADO 2026-06-28)

> Bug de datos detectado al revisar la factura NE-26-00000443: tenia **3 registros de pago pero 2 en $0** (Transferencia y Efectivo USD), aunque el cobro real fue 100% Efectivo Bs. El POS pre-llena un metodo recien agregado con el **restante**; si el total ya estaba cubierto, ese metodo entra en $0 y se persistia igual, **inflando los reportes por metodo de pago** (no afecta total ni cuadre). La pantalla de cobranzas (`receipts/new`) ya filtraba; el POS no. Sin cambio de schema. API typecheck 0 errores, watcher recompilo limpio. Commit `8ba484a`.

- **Frontend** (`sales/pos/page.tsx`, `handleConfirmPayment`): `finalPayments` ahora filtra las filas con `amountUsd <= 0 && amountBs <= 0` antes de enviar (igual que cobranzas) + corta si no queda ningun pago real. **No rompe el pago dividido**: el cajero sigue pudiendo agregar metodos y repartir montos; solo se descartan las filas realmente vacias. Se descarto la idea de "bloquear al agregar cuando el restante es 0" porque romperia justamente el flujo de dividir el pago.
- **Backend** (`invoices.service.pay`): red de seguridad — filtra los mismos pagos en cero al inicio del metodo, antes de validar/persistir, para que **ninguna ruta** pueda volver a guardar filas fantasma. Toda la logica posterior (validacion de total, ajuste de redondeo del ultimo pago, guardado) opera solo sobre pagos reales.
- *Pendiente*: las facturas viejas que ya tienen filas de pago en $0 quedan como estan (el usuario indico que el conteo/limpieza global no era necesario).

## Sesion 76 (2026-06-27) — Costos unitarios de compra a 6 decimales (articulos de costo muy bajo) (DESPLEGADO 2026-06-27)

> Bug real: en compras el **costo unitario** se redondeaba a 2 decimales, rompiendo los articulos de costo muy bajo. Ej. factura FER01752: 10 paquetes x 100 uds = 1000 uds a $2.33/paquete = **$0.0233/unidad**, pero `round2(0.0233)=0.02` → la linea daba **$20** cuando debe ser **$23.30**. Sin cambio de schema (los campos ya son Float). Probado E2E. Web/API **0 errores**.

- **Backend** (`purchase-orders.service`): nuevo helper `round6`. En `calculateItemValues` y `applySurchargeLandedCost`, los costos **UNITARIOS** (costUsd, costBs, netCostUsd/Bs, discountUsd/Bs, landedCostUsd/Bs) redondean a **6 decimales**; los **TOTALES** de linea/factura siguen en **round2** (dinero real). Los totales fiscales usan los totales de linea, asi que el IVA cuadra. Verificado: 0.0233 x 1000 -> linea $23.30 (+ IVA = factura $27.03).
- **Frontend**: detalle de compra (`/purchases/[id]`) usa nuevo `fmtCost` (formateo inteligente min 2 / max 6 decimales, sin ceros de relleno) para los **costos unitarios** → muestra `0.0233`; los totales siguen con `fmt` (2 dec). Form de compra (`/purchases/new`): input de costo `step="any"`.
- **Decision**: los **precios de venta se dejan en 2 decimales** (el precio es lo que se cobra, limpio; el costo ahora preciso ya da margenes reales). Asimetria a proposito: costo 6 dec, precio 2 dec.
- *Pendiente*: la factura vieja FER01752 quedo en $20 (procesada con el bug) — corregir aparte si se quiere. Otros displays de costo del producto (detalle/stock) siguen en 2 dec.

## 🚧 Sesion 75 (2026-06-27) — Pagina de detalle de transferencias + correlativo + clicables (DESPLEGADO 2026-06-27)

> Se completo lo que quedo pendiente en la Sesion 70 ("luego hacemos transferencias como debe de ser"). Probado E2E en local (crear TRF-0001, aprobar, movimientos con sourceType). Web typecheck **0 errores**, API **0 errores**. **Cambio de schema** (campo `Transfer.number`).

- **Schema**: `Transfer.number String? @unique` (TRF-0001). Migracion `20260627180000_transfer_number` con `IF NOT EXISTS` + `fix-schema.sql`. Nullable: las transferencias viejas quedan sin numero (muestran "—"); las nuevas reciben correlativo.
- **Backend** (`transfers.service`): correlativo **TRF-0001** al crear (SELECT FOR UPDATE). Al aprobar, los movimientos `TRANSFER_OUT/IN` ahora guardan `sourceType:'TRANSFER'` + `sourceId` + `reference:TRF-XXXX` (antes no, por eso no eran clicables). Mensaje de **stock insuficiente legible**: "codigo - nombre" (+ disponible vs requerido al crear) en vez del id.
- **Pagina de detalle** `/inventory/transfers/[id]`: cabecera (N°, origen → destino, estado, fecha, notas), tabla de items (codigo, ref. proveedor, nombre, cantidad, total) y botones **Aprobar/Cancelar** si esta PENDING (aprobar solo ADMIN/SUPERVISOR).
- **Lista**: filas **clicables al detalle** + columna **N°**; acciones inline con `stopPropagation`.
- **Nueva transferencia** de **modal a pagina propia** `/inventory/transfers/new` (consistente con Ajustes/Reemplazos). Buscador de productos (todos, antes el modal cargaba solo 200) que **muestra las existencias del almacen origen elegido**; columna "Disponible" en los items y aviso visual si la cantidad supera el stock. Al crear redirige al detalle.
- **Movimientos clicables**: activado `TRANSFER` en `lib/movement-source.ts`.

## 🚧 Sesion 74 (2026-06-27) — Ventas perdidas / demanda insatisfecha (DESPLEGADO 2026-06-27)

> Feature nueva: el vendedor registra lo que el cliente quiso comprar y no se vendio, para analizar cuanto se dejo de facturar. Se desarrollo en rama `feat/ventas-perdidas` (checkpoint), el cliente la aprobo y se **mergeo a main** (rama eliminada). Probado E2E en local. Web/API **0 errores**. **Cambio de schema** (tabla `LostSale` + enum).

- **Schema**: enum `LostSaleReason` (SIN_STOCK, PRECIO_ALTO, DESCONTINUADO, PEDIDO_NO_RECIBIDO) + modelo `LostSale` (producto opcional/texto libre, cantidad, motivo, **precio del momento USD+Bs snapshot**, **valor estimado**, existencia al momento, cliente opcional, nota, vendedor, fecha). Migracion `20260627160000_lost_sales` con `IF NOT EXISTS` + `fix-schema.sql`.
- **Backend** modulo `lost-sales`: `POST /lost-sales` (congela precio del producto y calcula Bs con la tasa del dia, no bloquea si no hay tasa), `GET /lost-sales` (lista con filtros), `GET /lost-sales/report` (agregado por producto + por motivo + totales), `DELETE`.
- **POS (lo importante: rapido)**: boton **"Venta perdida"** (icono PackageX) junto al escaner, en layout movil Y desktop. Modal `lost-sale-modal.tsx`: producto **del catalogo** (buscar) o **texto libre** (con precio aprox opcional), cantidad (default 1), **motivo en chips** (default Sin stock), nota opcional. Caso tipico = 3 toques. **Atajo contextual**: en el buscador del POS, un producto **sin stock** ahora es clicable y abre el modal **pre-llenado** con ese producto (en vez de quedar deshabilitado).
- **Reporte** `/reports/ventas-perdidas` (seccion Reportes, ADMIN/SUPERVISOR): filtro por fecha, tarjetas de resumen (registros, unidades, $ y Bs estimados), desglose por motivo, y tabla **por producto** ordenada por $ perdido (lo que mas se dejo de vender → sirve para decidir que comprar).
- Motivos: por ahora los 4 que pidio el cliente (sin "Otro").

## 🚧 Sesion 73 (2026-06-27) — Modulo de etiquetas + escaner en consulta + permiso de inventario solo-lectura (DESPLEGADO 2026-06-27)

> Tres cosas pedidas por el cliente. Frontend + backend, probado E2E en local (login admin/warehouse, endpoints reales, PDF de etiquetas `%PDF-`, bloqueo de permisos verificado). Web typecheck **0 errores**, API **0 errores**. **Nueva dependencia `bwip-js`** en `apps/api` (el deploy.sh corre `pnpm install`). **FALTA DEPLOY + prueba E2E del cliente.**

### Modulo de Etiquetas (`/inventory/etiquetas`)
- **Etiquetas internas SIN precio** (uso interno): nombre, codigo, ref. proveedor y **codigo de barras Code128** (codifica el `code` interno para que coincida con el "CODIGO" impreso; si no tuviera, cae al `barcode`). Se descarto el QR: el escaner del POS hoy lee solo 1D y agregar QR lo haria mas lento (decision del cliente: Code128).
- **Backend** `POST /labels/pdf` (modulo nuevo `labels`, pdfkit + **bwip-js**): una etiqueta por copia, pagina = tamano exacto (57x40mm default, configurable ancho x alto en mm). Diseno con borde, nombre con auto-ajuste de letra (2 lineas), columnas **CODIGO | REF. PROVEEDOR** y el codigo de barras. Tope 2000 etiquetas/lote.
- **Frontend**: buscar/filtrar productos por **proveedor, categoria, marca** + busqueda; agregar individual o **"Agregar todos los filtrados"** (tope 1000). **Toggle "Cantidad = existencias"** (al agregar carga la cantidad = stock total; si no, 1). **"Importar de una compra"** (modal): se escribe el proveedor → lista sus compras (filtrable por N° de factura) → "Cargar" trae los articulos con la **cantidad comprada** (suma si se repite). Genera el PDF y lo abre para imprimir. Sin tocar Compras ni otros modulos.

### Escaner del POS en la consulta de articulos
- Componente reutilizable `components/barcode-scanner.tsx` con el **mismo motor hibrido del POS** (BarcodeDetector nativo + fallback ZXing, formatos 1D, doble lectura). Boton **"Escanear"** junto al buscador en `/inventory/articulos`: lee un codigo y lo pone en la busqueda.

### Permiso de inventario SOLO-LECTURA (real: menu + backend)
- Pedido: el personal de inventario (rol **WAREHOUSE**) debe ver **solo** Consultar articulos + Etiquetas; el **AUDITOR** maneja las modificaciones. Antes el permiso `inventory` era todo-o-nada (por seccion) y solo ocultaba el menu (no bloqueaba el API).
- **Nuevo permiso `inventory-consult`** (solo esas 2 paginas). Agregado a `VALID_MODULES` y al catalogo de "Permisos por rol" ("Inventario (solo consulta: articulos + etiquetas)"). Default de **WAREHOUSE** cambiado a `['dashboard','inventory-consult']` (AUDITOR sigue con `inventory`).
- **Sidebar con permiso por ITEM**: quien tenga `inventory-consult` ve solo esas 2; quien tenga `inventory` ve todo.
- **Middleware de rutas** (`middleware.ts`): `/inventory/articulos` y `/inventory/etiquetas` admiten `inventory` **o** `inventory-consult`; el resto de `/inventory/*` sigue exigiendo `inventory`. (Era la causa de un 403 al entrar a la consulta con solo `inventory-consult`.)
- **Bloqueo REAL en backend**: guarda reutilizable `ModuleGuard` + decorador `@RequireModule` (lee de "Permisos por rol", respeta la config de la UI). `RolePermissionsModule` hecho `@Global`. Aplicada a los controllers que modifican inventario (ajustes, reemplazos, transferencias, conteo) y a `POST /stock/adjust` con `@RequireModule('inventory')`. Verificado E2E: WAREHOUSE recibe **403** en todos los modify y **200** en consulta/etiquetas; ADMIN/AUDITOR pasan. (Lo de modificar productos/catalogo se dejo fuera: el AUDITOR no tiene `catalog` hoy, es decision aparte.)
- **Nota de permisos (importante)**: los permisos viajan en el token JWT; un cambio de permiso de rol aplica al **proximo login** del usuario (logout + login). El backend (guarda) usa el valor de BD al instante, asi que no hay hueco de seguridad. **Post-deploy**: en *Permisos por rol* dejar **WAREHOUSE** en "Inventario (solo consulta)" (la BD de prod no se actualiza sola).
- *Pendiente menor*: la pagina de **inicio** muestra accesos rapidos hardcodeados por rol (Stock/Movimientos/Transferencias/Conteo) que un `inventory-consult` no puede abrir (daria 403). Hacerlos respetar el permiso queda para otra pasada.

## 🚧 Sesion 72 (2026-06-27) — Pagina de consulta de articulos para inventario (solo lectura) (DESPLEGADO 2026-06-27)

> Pedido del cliente: una pantalla para el personal de inventario (rol WAREHOUSE) que puedan **ver y buscar** articulos, **solo lectura** (no modifican nada). Frontend puro — reutiliza endpoints GET existentes, sin cambios de backend. Web typecheck **0 errores**, smoke test de los 3 endpoints OK (2368 productos, tasa, kardex).

- **Pagina nueva `/inventory/articulos`** ("Consultar articulos" en sidebar INVENTARIO; WAREHOUSE ya tiene permiso `inventory`, no se tocaron permisos). Distinta de `/inventory/stock` (esa muestra costo/valor y tiene modal de ajuste; esta muestra Ref. proveedor + precio de VENTA y es 100% lectura).
- **Lista con buscador** (codigo/nombre/referencia, busqueda + paginacion del lado del servidor via `GET /products?search=&page=&limit=25&isActive=true`). Columnas: **Codigo, Ref. proveedor, Nombre, Existencias** (suma de `stock[]` de todos los almacenes), **Precio USD** (priceDetal) y **Precio Bs** (priceDetal x tasa de `GET /exchange-rate/today`).
- **Clic en fila → panel lateral (drawer)** con cabecera del articulo + **kardex** (`GET /stock-movements/kardex/:productId`): Fecha, Tipo (badge), Cantidad, Saldo corrido, Almacen, Referencia. Con paginacion del kardex. Sin links a documentos editables ni botones de edicion (solo lectura).

## 🚧 Sesion 71 (2026-06-27) — Reemplazos de inventario (canje de un articulo por otro) (DESPLEGADO 2026-06-27)

> Feature nueva pedida por el cliente: cambiar un articulo por otro en el inventario (ej. vende cable por rollo y por metro; cuando no hay metros, saca 2 rollos y mete 200 metros). Documento con pagina de detalle propia (no modal). Calcado de Ajustes de inventario. Backend typecheck **0 errores**, web **0 errores TS**. **Probado E2E en local con datos reales** (login admin local + endpoints reales: correlativo, stock, movimientos, costo derivado, recalculo de precio, PDF 200/`%PDF-`). **FALTA DEPLOY + prueba E2E del cliente.**

- **Schema**: enum `ReplacementStatus`, `MovementType` += `REPLACEMENT_IN`/`REPLACEMENT_OUT`, modelos `InventoryReplacement` (number `REP-0001`, warehouse, date date-only, notes, status) + `InventoryReplacementItem` (outProduct/outQuantity/outCostUsd, inProduct/inQuantity/inCostUsd). Migracion `20260627140000_inventory_replacements` con `IF NOT EXISTS` (+ `ALTER TYPE ... ADD VALUE IF NOT EXISTS` para los enums) y replicada en `deploy/fix-schema.sql`.
- **API** (modulo nuevo `inventory-replacements`, calcado de adjustments): CRUD cabecera + lineas (cada linea = 1 sale ↔ 1 entra), correlativo **REP-0001** con `SELECT FOR UPDATE` (parsea sufijo). **Procesar** (transaccion): valida stock suficiente del que sale, resta su stock (`REPLACEMENT_OUT`) y suma al que entra (`REPLACEMENT_IN`); ambos movimientos con `sourceType:'REPLACEMENT'`+`sourceId`+`reference:REP-XXXX` (clic en Movimientos abre el reemplazo, infra de Sesion 70).
- **COSTO DERIVADO + UTILIDAD REAL** (clave): los "metros" no se compran, no tienen costo propio. Al procesar, el **costo del que ENTRA = (cantidad que sale × costo del que sale) ÷ cantidad que entra** (ej. 2 rollos × $10 / 200 metros = $0.10/metro). Se actualiza el `costUsd` del que entra **y se recalcula su precio** de venta (costo+brega+ganancia%+IVA, mismo criterio que una compra). Si un producto entra en varias lineas, se agrega (valor total / cantidad total). Asi el valor del inventario se conserva (no se crea/destruye valor fantasma) y la utilidad del metro es real.
- **Validacion anti-robo por CANTIDADES**: se quito la idea inicial de "valor total/diferencia" (siempre daria diferencia porque el que entra no tiene costo previo → falso positivo). Administracion valida con las **cantidades** (lado que sale vs lado que entra). El reporte muestra el **costo asignado** al que entra (informativo para contabilidad), sin columna de diferencia.
- **Reporte PDF** (`GET /inventory-replacements/:id/pdf`): 2 columnas **SALIDA** (codigo, nombre, cantidad) | **ENTRADA** (codigo, nombre, cantidad, costo asignado), con linea de Responsable/Firma. Paginacion automatica.
- **Frontend**: sidebar INVENTARIO → **Reemplazos**. Paginas `/inventory/replacements` (lista), `/new` (cabecera: almacen, fecha, observacion) y `/[id]` (detalle). En el detalle, seccion "Agregar linea de canje" en **vertical** (Salida con cantidad arriba, Entrada con cantidad abajo, boton debajo) con doble buscador de producto; tabla de lineas con columna **Costo asign.** (en vivo en borrador, congelado al procesar); botones Procesar/Cancelar/Eliminar e **Imprimir reporte**. Textos "Salida"/"Entrada" (no "Sale"/"Entra"). **Fix z-index**: el dropdown del buscador quedaba detras de la tabla porque `.card` usa `backdrop-blur` (crea stacking context); se resolvio con `relative z-30` en la tarjeta de agregar linea.
- **Badges** `Reemplazo +/−` (y se completaron `Devolucion +/−`) en `/inventory/movements` y en la pestaña Movimientos del producto.
- **Notas de prueba (solo LOCAL)**: se reseteo el password del `admin@trinity.com` **LOCAL** a `Test1234!` para el smoke test (prod intacto). Quedaron reemplazos de prueba REP-0001..0003 con movimientos en la BD local; un producto de prueba (CON00957) se modifico y luego se **restauro** a su costo/precio original.

## 🚧 Sesion 70 (2026-06-27) — Movimientos con link al documento origen + Reporte PDF de ajuste (DESPLEGADO 2026-06-27)

> Dos pedidos del cliente. Backend typecheck limpio (API 0 errores, Web 0 errores TS). Migracion `20260627120000_stock_movement_source` aplicada en LOCAL; render del PDF de ajuste probado con datos reales (ajuste real procesado: 2 items, total importe $11.84, `%PDF-` OK). **FALTA DEPLOY + prueba E2E del cliente.**

### Trazabilidad: clic en un movimiento de inventario abre su documento origen
- Pedido: en la pestaña **Movimientos** del detalle de producto (`/catalog/products/[code]`) y en `/inventory/movements`, poder **hacer clic** en un movimiento y abrir el documento que lo genero (factura de venta/compra, ajuste, conteo, nota de credito), para auditar.
- **Schema**: 2 campos nuevos en `StockMovement` → `sourceType` (`SALE_INVOICE | PURCHASE_ORDER | INVENTORY_ADJUSTMENT | INVENTORY_COUNT | CREDIT_DEBIT_NOTE | TRANSFER | REPLACEMENT`) y `sourceId` (ID real del documento). Migracion con `IF NOT EXISTS` + agregado a `deploy/fix-schema.sql`.
- **API**: se setean `sourceType`/`sourceId` al crear el movimiento en: ventas (`invoices.service`), compras (`purchase-orders.service`), ajustes (`inventory-adjustments.service`), conteo fisico (`inventory-counts.service`, ademas se le agrego `reference` `CNT-xxxxxxxx`) y notas de credito venta/compra (`credit-debit-notes.service`). Los endpoints ya devuelven los campos (usan `include`).
- **Decision: SOLO movimientos nuevos** (forward-only). Los viejos no traen origen → no son clicables (muestran "—"). Sin backfill por ahora. La **carga inicial Wensoft**, los ajustes manuales y las **transferencias** quedan sin link (transferencias: pendiente hasta hacer su pagina de detalle). **Reemplazos de inventario** (a futuro) ya quedan contemplados: basta setear `sourceType: 'REPLACEMENT'` + `sourceId`.
- **Frontend**: helper unico `lib/movement-source.ts` mapea `sourceType` → ruta + etiqueta. En ambas vistas: **fila clicable** (cursor + hover, solo si hay origen) **+ boton "Ver ..."** con icono. Se quito la logica rota previa de prefijos `FAC-`/`PO-` (nunca existieron en los datos). En `/inventory/movements` se agrego columna **Origen**.

### Reporte PDF del ajuste de inventario (`/inventory/adjustments/[id]`)
- Pedido: un reporte como el de diferencias de conteo, con **Codigo, Ref. Proveedor, Producto, Cantidad, Costo, Importe** y **TOTAL** al final.
- **Backend**: `inventory-adjustments-pdf.service.ts` (carta vertical, paginacion, encabezado con almacen/fecha/tipo/estado/proveedor-cliente/descripcion). Importe = `cantidad × costo` (costo actual del producto); Total = suma de importes + total de unidades. Endpoint `GET /inventory-adjustments/:id/pdf` (JWT), servicio registrado en el modulo.
- **Frontend**: boton **"Imprimir reporte"** 🖨️ en el header del detalle (si el ajuste tiene productos), abre `/api/proxy/inventory-adjustments/:id/pdf` en pestaña nueva (mismo patron que conteo).

## 🚧 Sesion 69 (2026-06-26) — Alertas de Inventario + boton "¿Como se calcula?" (DESPLEGADO 2026-06-27)

> Feature nueva pedida por el cliente, en rama `feat/alertas-inventario` (no en `main` aun). Backend **probado en local con datos reales** (login admin local + curl al endpoint: 2367 productos, conteos correctos; PDF 200/`%PDF-`). **Build de produccion API+Web limpio (exit 0).** **FALTA: merge a `main` + DEPLOY + prueba E2E del cliente.** Spec: `docs/superpowers/specs/2026-06-26-alertas-inventario-design.md`; Plan: `docs/superpowers/plans/2026-06-26-alertas-inventario.md`.

- **Pantalla nueva `/inventory/alerts`** (entrada en sidebar, seccion INVENTARIO): 4 reportes seleccionables/filtrables — **Agotados** (stock ≤ 0), **Bajo minimo** (0 < stock ≤ min), **Sin rotacion** y **Exceso** (vende pero >180 dias de inventario) — mas "Todos". Buscador por codigo/nombre, selector de periodo (afecta solo Exceso) y export a **Excel** (client-side `xlsx`) y **PDF** (server-side `pdfkit`).
- **Stock muerto rehecho por antiguedad de ULTIMA COMPRA** (antes era binario `0 ventas && stock>0`, injusto con productos recien comprados). Nuevo: la antiguedad cuenta desde el ultimo `StockMovement` tipo `PURCHASE` (o `createdAt` si nunca se compro). 3 niveles: **<10 dias** ⚪ Recien ingresado · **10-28** 🟠 Nuevo sin rotacion · **>28** 🔴 Stock muerto. "Ha vendido desde la entrada" se mide con el ultimo `StockMovement` tipo `SALE`. Una compra reciente reinicia el reloj (opcion "simple" elegida por el cliente). Umbrales **fijos en codigo** (`DIAS_RECIEN_INGRESADO`/`DIAS_STOCK_MUERTO`/`DIAS_EXCESO` en `inventory-analysis.service.ts`).
- **Backend** (`inventory-analysis` extendido): metodo `getInventoryAlerts` + ruta `GET /inventory-analysis/alerts` + `GET /inventory-analysis/alerts/pdf` + `inventory-alerts-pdf.service.ts`. Una sola consulta devuelve toda la lista; el front filtra por reporte. Fechas con helpers Caracas.
- **Boton "¿Como se calcula?"** (modal reusable `components/metrics-help-modal.tsx`) en **Alertas** y en **Analisis** (`/purchases/analysis`). Glosario con formula + explicacion simple de cada metrica (ABC, rotacion, dias inventario, rentabilidad, margen, valor inventario, sugerencia compra, y las alertas). Fuente unica de verdad en `lib/metrics-help.ts` — al cambiar un umbral en codigo, actualizar tambien ese texto.
- **Nota datos**: en la copia LOCAL casi todo cae al fallback `createdAt` (solo 99 movimientos `PURCHASE` vs 1424 `ADJUSTMENT_IN` de la importacion), asi que el "stock muerto" local sale subestimado; en prod los `createdAt` reales son mas viejos y la clasificacion sera correcta. El cliente confirmo que el dato de importacion no importa (la feature es para compras futuras). Tambien: se reseteo el password del `admin@trinity.com` **LOCAL** a `Test1234!` para el smoke test (prod intacto).

### Mejoras al PDF de Alertas (mismo dia)
- **Altura de fila dinamica** (`inventory-alerts-pdf.service.ts`): los nombres/proveedores largos hacian 2 lineas y se encimaban con la fila siguiente (altura fija 14px). Ahora cada fila mide su celda mas alta con `heightOfString` y avanza esa altura.
- **Carta vertical** (antes A4 horizontal): `size: 'LETTER', layout: 'portrait'`. Se **quito la columna Proveedor** y en la columna de codigo se muestra el codigo del articulo + `Ref: <supplierRef>` (campo "Ref. Proveedor"). Se agrego `supplierRef` al `getInventoryAlerts`.
- **Paginacion** "Pagina X de Y" al pie de cada pagina (`bufferPages: true` + `bufferedPageRange`, con `margins.bottom=0` temporal para no agregar paginas de mas).

### Ajuste de precios por SELECCION de articulos (`/catalog/price-adjustment`)
- **Antes** el "Aplicar" mandaba los filtros y el backend reajustaba **TODOS** los que coincidian. **Ahora** se eligen articulos puntuales con **checkbox** (default **desmarcados**) y solo esos se modifican. Pedido del cliente: "no siempre son todos los de una categoria o marca".
- **Backend** (`apply-price-adjustment.dto.ts` + `products.service.applyPriceAdjustment`): nuevo `productIds: string[]` opcional; si viene, `where = { id: { in: productIds }, isActive: true }` (si no, cae al filtro, compatible). Tope de carga del preview subido 500 -> 5000 (`findForPriceAdjustment`). Verificado: enviar 2 IDs afecta exactamente 2.
- **Frontend** rediseñado: filtros en **barra horizontal arriba**, barra de ajuste con contador "N seleccionados", y **tabla a ancho completo y alta** (scroll + header fijo) que muestra **todos** los filtrados (sin paginacion — el cliente pidio verlos todos, no por pagina). Clic en fila o checkbox marca; "seleccionar todos" en el header; el preview de precios nuevos solo se muestra en filas marcadas.
- **Columna + filtro de Brecha**: la tabla muestra **Brecha Si/No** por articulo y hay un filtro **Todas/Con brecha/Sin brecha** (`bregaApplies` en query DTO + `buildPriceAdjustmentWhere`). **Bug arreglado**: el booleano se corrompia con `enableImplicitConversion` (`Boolean('false')===true`); se dejo el param como **string** interpretado en el `where`. Verificado: con brecha 438, sin brecha 93.
- **Columnas de la lista**: se quitaron **P. Mayor** y **Gan. Mayor%**, y se agrego **P. sin IVA** (costo+brecha+ganancia sin el multiplicador de IVA) antes de **P. Detal**. El input de ganancia mayor sigue disponible para aplicar; solo se saco de las columnas.

### Dashboard del vendedor: SOLO porcentajes + meta mensual (`/dashboard/seller`)
- Pedido del cliente: **los vendedores no deben ver montos en $**, todo en **%**; cada uno **pone su meta mensual** y el % se calcula sobre ella (entero, sin decimales).
- **Seguridad real (backend)**: `getVendedor` ya **NO devuelve montos** (ni `totalUsd`, neto, ticket, pendientes ni CxC); solo %. Verificado con un vendedor real: cero fugas de $ en la respuesta. Asi no se ven ni mirando la red.
- **Meta mensual**: campo nuevo `monthlyGoalUsd` en `Seller` (migracion `20260626210000_seller_monthly_goal` con `IF NOT EXISTS` + agregado a `deploy/fix-schema.sql`). El vendedor la pone/edita desde el dashboard (ruta `PATCH /dashboard/vendedor/meta`, DTO `set-seller-goal.dto.ts`).
- **Prorrateo por dias** (param `period`): Hoy = meta/30, Semana = meta×7/30, Mes = meta completa. `goalPct = ventas/periodGoal`.
- **Frontend**: hero con **% de meta** + barra de progreso + vs periodo anterior + editor de meta; Devoluciones como **% de ventas**; Top productos como **% de participacion**; grafico en **% de meta**; Facturas como conteo. Ocultados: ticket, pendientes, CxC, neto.

### Correcciones puntuales en PRODUCCION (por SSH, este dia)
- **Factura NE-26-00000505**: vendedor LENNYS MEJIA → **VIRGINIA CRESPO** (el usuario se equivoco de vendedor).
- **8 facturas montadas la mañana del 26/06 que eran ventas del 25/06**: `createdAt`/`paidAt` movidos al 25/06 21:00 Caracas (tasa identica entre ambos dias, no fiscales, caja abierta → sin efectos colaterales). Numeros: VTA-214..217, NE-525..528.
- **Factura NE-26-00000539**: vendedor YULEINI RODRIGUEZ → **Roxana Marrero**.

## 🚧 Sesion 68 (2026-06-25) — CxP/Libro de Compras/Retenciones: fixes + UTC + totales + modales en /purchases/new (DESPLEGADO 2026-06-27)

> Continuacion de Tanda A (Sesion 66). Todo **probado en local con datos reales** (consultas SQL a la BD local), typecheck API+Web limpio (exit 0). **FALTA DEPLOY + prueba E2E del cliente.** Va junto con Tanda A en `main`. Nota: hubo un **backfill SOLO en la BD local** (numero de comprobante de retencion); prod NO lo necesita (ver punto de retencion abajo).

- **Retencion sigue la fecha de declaracion de la factura** (`purchase-book.service.update`): al editar la fecha de una factura en el Libro de Compras, ahora arrastra en la misma transaccion el `entryDate`/`documentDate` a su(s) linea(s) de retencion del libro y el `issueDate` del/los comprobante(s) (IVA e ISLR), emparejando por `payableId`/`purchaseOrderId`. Antes la factura y la retencion quedaban en meses distintos. El **numero** del comprobante (prefijo YYYYMM) se mantiene.
- **Fix crash en pantalla de Retenciones con CxP manual** (`purchases/retentions/page.tsx` + `[id]`): la pagina asumia que toda linea venia de una orden de compra (`line.purchaseOrder.id`), pero las retenciones de **CxP manual** se enlazan a un `payable` y no tienen `purchaseOrder` → `TypeError: Cannot read properties of null`. Se tipo `purchaseOrder` como nullable y se hace fallback al **N° de factura del proveedor** (texto) cuando no hay orden. (El PDF ya usaba `?.`.)
- **Correlativo de retencion editable desde Configuracion** (`update-company-config.dto.ts` + `config/page.tsx`): nuevos campos **Proximo correlativo IVA** (`retentionNextNumber`) e **ISLR** (`islrRetentionNextNumber`) con **vista previa en vivo** del numero (`YYYYMM` + consecutivo 8 digitos). Permite continuar la numeracion del sistema anterior al ir a usar Trinity oficialmente. El consecutivo es **corrido** (no se reinicia por mes). Antes no habia UI; solo se podia por BD.
- **Borrar una CxP elimina su retencion + devuelve el correlativo + avisa** (`payables.service.remove` + `payables/[id]/page.tsx`): antes al borrar la CxP, su `RetentionVoucher` quedaba **huerfano** (Prisma solo ponia `payableId=null` en la linea por SetNull). Ahora se borra el comprobante en cascada y, si era el **ultimo emitido** (consecutivo == `retentionNextNumber - 1`), se **devuelve el correlativo** (no se quema el numero). El boton Eliminar **avisa** nombrando la retencion antes de pedir la clave.
- **Fechas date-only sin corrimiento UTC (display)**: las fechas fiscales/date-only se guardan a **medianoche UTC** pero se mostraban en hora Caracas → **un dia atras** (23/05 se veia 22/05). Corregido en: Libro de Compras (lista/PDF/Excel) via helper `fmtFiscalDate`; Libro de Ventas (lista/Excel) con `{ timeZone: 'UTC' }`; CxP detalle+lista y CxC detalle+lista (helper `fmtDateOnly` con `getUTC*`, dejando `createdAt` en local). **No** se toco la logica de "vencido" (comparaciones) ni los formularios (parsean por partes). *Pendiente opcional reportado: historial de tasa en Config y lista de Gastos tienen el mismo patron.*
- **Libro de Compras — orden cronologico** (`purchase-book.service.findAll`): ordenaba por `entryDate` (declaracion) sin desempate, pero la columna que se MUESTRA es `documentDate`; con varias en el mismo periodo la fecha salia saltada. Ahora ordena por `documentDate ?? entryDate` + `createdAt` (desempate estable). Afecta lista, PDF y Excel (todos consumen ese orden).
- **Libro de Compras — totales en BRUTO + retencion aparte** (`purchase-book.service.findAll` + render lista/PDF/Excel): los totales **neteaban** el IVA y el total con las lineas de retencion (que guardan IVA negativo), y "Retenciones" salia 0 (`retentionAmountBs` nunca se llenaba). Ahora exento/base/credito-fiscal/total suman **solo facturas** (bruto), y la retencion se acumula aparte (de `retentionAmountBs` o, si es 0, del `-ivaAmountBs` de la linea). Las filas de retencion muestran su monto en la **columna Retencion** y quedan en blanco en Total, asi **sumar a mano cuadra con los totales**. (Ej. real junio: Credito Fiscal 227.132 neto → **908.531 bruto**; Retenciones 0 → **681.398**; Total 6.255.805 → **6.937.203**.)
- **Comprobante de retencion en el libro** (`payables.service` create): la CxP manual guardaba el `retentionVoucherId` pero **no** el `retentionVoucherNumber`, asi que la columna "Comp. de Retencion" salia vacia. Ahora se guarda el numero al crear. El flujo de comprobantes de factura de compra ya lo guardaba. **Backfill aplicado en LOCAL** para los 10 registros viejos; prod no lo necesita (sus retenciones vienen del flujo de comprobantes).
- **Serie fiscal obligatoria en CxP** (`payables/new/page.tsx`): el boton **Guardar CxP** queda deshabilitado si no hay serie fiscal; validacion con mensaje claro; el select muestra "Seleccione una serie..." y etiqueta con `*`. (Solo frontend; el backend aun la acepta opcional — se puede reforzar si se pide.)
- **Botones agregar/editar Proveedor y Articulos en `/purchases/new`** (2 componentes nuevos `components/supplier-form-modal.tsx` y `product-form-modal.tsx`): modales en la misma pagina (no se pierde la compra en progreso). Proveedor: **＋ Nuevo** y **✎ Editar** (del seleccionado) junto al selector → al guardar refresca lista y autoselecciona. Articulos: **＋ Nuevo articulo** (form de producto COMPLETO; al guardar lo agrega como renglon con costo/IVA) y **✎ por renglon** (edita ese producto y refresca su costo/IVA). Reutilizan los endpoints existentes (POST/PATCH suppliers/products); sin cambios de backend.

### Tanda 2 (mismo dia) — tasa por fecha en CxP/CxC, fix UTC restante, y PERMISO configurable para la tasa
- **Tasa por fecha de origen en CxP y CxC** (`payables/new`, `receivables/new`): al cambiar "Fecha original" ahora busca la tasa de ESE dia (`/exchange-rate/by-date`) y la precarga (editable), igual que la factura de compra. Antes ponia solo la de hoy.
- **Fix UTC restante (display)**: historial de tasa en Configuracion (`config:484`, `ExchangeRate.date` es `@db.Date`) y lista de Gastos (`expenses:457`, `Expense.date` confirmado a medianoche UTC) ya no muestran la fecha un dia atras (`{ timeZone: 'UTC' }`).
- **Actualizar la tasa: de solo-ADMIN hardcodeado → PERMISO configurable** `MANAGE_EXCHANGE_RATE`. **Causa del bloqueo de los probadores**: el banner "No hay tasa BCV" se muestra a todos y el boton "Obtener del BCV" funciona, pero `exchange-rate.service.create` tenia `if (user.role !== ADMIN) throw Forbidden` y el banner se **comia el error** (catch vacio) → "no me deja guardar" sin mensaje. Ahora: (1) ADMIN siempre puede, los demas roles si tienen el permiso `MANAGE_EXCHANGE_RATE` (via `RolePermissionsService.getModulesForRole`, `ExchangeRateModule` importa `RolePermissionsModule`); (2) agregado a `VALID_MODULES` (backend) y al catalogo de "Permisos por rol" (frontend, grupo Administracion, label "Actualizar tasa de cambio"); (3) el banner `exchange-rate-banner.tsx` ahora **muestra el error** si el guardado falla. **PASO POST-DEPLOY**: en *Permisos por rol* activar "Actualizar tasa de cambio" para **Cajero** (y los roles que se quiera) para que puedan registrar la tasa desde el banner sin el admin.

## 🚧 Sesion 67 (2026-06-25) — POS: precios en Bs en movil + eliminar articulo en la franja (DESPLEGADO 2026-06-27)

> Dos observaciones de los **vendedores probando el sistema** en el cliente. Solo frontend (`sales/pos/page.tsx`), typecheck Web limpio (exit 0). **FALTA DEPLOY** (al deployar tambien sube lo de Tanda A de la Sesion 66, que sigue sin probarse E2E — son del mismo `main`).

- **Precios en Bs en la vista movil/tablet (la que usan los vendedores)**: antes los precios salian **solo en USD** en movil; en escritorio ya mostraba Bs debajo del $. Se replico ese patron (Bs en gris, pequeno, debajo del verde) en: tarjeta de producto del buscador, renglones de "Mi carrito", la franja de agregados, el total del renglon, subtotales y botones de total ("Ir a cobrar"/"Cobrar"). Se agrego helper `fmtBs` (formato venezolano `1.234,56` via `toLocaleString('es-VE')`) y se unifico el formato Bs en escritorio (antes `.toFixed(2)`). Todo usa la `tasa` que el POS ya tenia cargada; si `exchangeRate` es 0, no se muestra Bs.
- **Boton de eliminar en la franja de abajo del movil ("En esta factura")**: no tenia forma de quitar un articulo si el vendedor se equivocaba. Se reestructuro cada renglon a **2 lineas** (elegido por Diego sobre 1-linea-apretada y swipe): arriba el nombre + **papelera roja** (`removeItem`), abajo los controles de cantidad + total ($ y Bs). Mas alto pero legible y cabe todo. El carrito completo ("Mi carrito") ya tenia papelera; ahora la franja rapida tambien.

## 🚧 Sesion 66 (2026-06-24) — CxC/CxP fechas+tasa, Libro de Compras fecha doc vs declaracion (Tanda A). **Tanda B (montos fiscales al procesar) REVERTIDA por pedido del cliente (2026-06-25).**

> **ACTUALIZACION 2026-06-25**: el cliente indico que la pantalla de "Montos fiscales del documento" al procesar la factura **no le sirve** ("no podia ser asi por varios problemas, mejor dejarlo como trabajan ya"). Se **revirtio la Tanda B** (`3cb4a97`) con `git revert` (commit `d84195e`): los 3 archivos afectados volvieron **byte-identicos a `c89da2e`**. **Tanda A se queda.** No hubo cambio de schema (las columnas fiscales de `Payable` ya existian; la columna `documentDate` del libro es de Tanda A y se conserva). Sin referencias colgantes en el codigo fuente.

> Tanda A (`c89da2e`) sigue en `main`, pusheada y typechequeada, pero **NO se ha deployado ni probado E2E**. Quedo pendiente porque Docker Desktop local se cayo (se llevo el Postgres `trinity-postgres-1`) al intentar levantar el sistema para probar. **Al volver: levantar local y correr el checklist de prueba (solo lo de Tanda A), luego deployar.**

### Commits de esta sesion (en `main`)
- `7cb9d79` — fix: cuadro de totales SENIAT no se parte entre paginas (PDFs de libro de ventas detallado + reporte Z, y libro de compras) — `page-break-inside: avoid`. Solo CSS.
- `c89da2e` — **Tanda A**: CxC/CxP vencimiento desde Fecha original + Tasa del dia editable; Libro de Compras nuevo campo `documentDate` (fecha que se MUESTRA) vs `entryDate` (periodo/declaracion). Incluye **migracion Prisma** `20260624120000_purchasebook_document_date` + `deploy/fix-schema.sql`.
- ~~`3cb4a97` — **Tanda B**: pantalla de "Montos fiscales del documento" al procesar factura de compra~~ → **REVERTIDA** (`d84195e`, 2026-06-25) por pedido del cliente. No deployar.
- Plan completo: `docs/superpowers/plans/2026-06-24-cxp-libro-compras-montos-fiscales-exactos.md`.

### Operaciones en PRODUCCION ya aplicadas hoy (cerradas, solo registro)
- Reasignacion de vendedor por error de carga: facturas **NE-26-00000487** y **NE-26-00000488** de LENNYS MEJIA → **YULEINI RODRIGUEZ** (VEN-005); factura **NE-26-00000449** de YULEINI → **Roxana Marrero** (VEN-006). Solo `sellerId`+`updatedAt`.

### PENDIENTE al volver (en orden)
1. **Levantar local**: arrancar Docker Desktop → `docker start trinity-postgres-1` (la columna `documentDate` ya se aplico a la BD local, persiste en el volumen) → `pnpm -C apps/api dev` (puerto 4000) → `pnpm -C apps/web dev` (puerto 3000). Web `http://localhost:3000`, `admin@trinity.com` / `Test1234!`. NOTA: el Postgres local usa el **puerto 5432**; el proyecto "romana" usa el 5433 (no chocan).
2. **Correr el checklist de prueba E2E** (ver abajo).
3. **Deployar** (lleva migracion, el deploy normal la corre): `ssh root@134.209.220.233 "cd /opt/Trinity && git pull origin main && bash deploy.sh"`.
4. Opcional futuro: montos fiscales exactos tambien en compras de **contado** (hoy contado fiscal sigue usando montos de lineas, a proposito).

### Checklist de prueba E2E (solo Tanda A — Tanda B revertida)
- **CxC/CxP manual**: vencimiento se mueve con Fecha **original** (no recepcion); Tasa editable (precargada, recalcula totales, no deja guardar en 0).
- **CxP fiscal con original 28/05 + recepcion 02/06**: aparece en Libro de Compras de **junio** mostrando **28/05**; NO en mayo; linea de retencion en junio junto a su factura.
- **Libro de Compras**: modal con 2 fechas (documento=se muestra / declaracion=periodo); PDF y Excel muestran fecha documento; entradas viejas sin cambios.
- **Regresion (procesar factura de compra)**: el modal **NO** debe mostrar ninguna seccion de "Montos fiscales del documento" (volvio al flujo previo); CxP y libro salen de las lineas como siempre.

## ✅ Sesion 65 (2026-06-23) — Fix timezone UTC→Caracas en TODA la API (DEPLOYADO 2026-06-23, commit 82f3ea0)

> Detectado por Diego: el dashboard mezclaba las ventas de hoy con las de ayer cuando las de ayer se cargaron despues de las 8 PM. **Causa raiz**: el server corre en UTC y el negocio es en Caracas (UTC-4, sin DST). Calcular "hoy"/rangos con `new Date()` + `setUTCHours(0/23)` hace que todo lo posterior a las 8 PM Caracas (= medianoche UTC) caiga en el dia UTC siguiente. Mismo patron del fix de "facturas en espera" de la Sesion 64, pero ahora resuelto a nivel de toda la API.

- **Helper compartido nuevo** `apps/api/src/common/timezone.ts`: `caracasToday()`, `caracasDayStart()/caracasDayEnd()` (rangos sobre campos TIMESTAMP), `caracasDateKey()` (lookups de `ExchangeRate.date` y comparaciones "hoy" contra campos date-only), `caracasParts()` (agrupar timelines por hora/dia). Venezuela no tiene horario de verano, offset fijo `-04:00`.
- **Dashboard** (`dashboard.service.ts`): rango gerencial/vendedor anclado al dia-calendario Caracas; gráficos por hora/dia en hora Caracas (antes corridos 4h); periodo-anterior recalculado sin `setUTCHours` (se rompia al cambiar from/to a instantes Caracas); lookup de tasa en `getHome` y rango "due this week" anclados.
- **~30 servicios del API** corregidos en 3 categorias: (1) **lookups de "tasa de hoy"** → `caracasDateKey()` — esto arregla un **segundo bug serio**: de noche fallaban con *"No hay tasa de cambio registrada para hoy"* al crear facturas/recibos/gastos/movimientos de caja/anticipos/cotizaciones/CxC/CxP, porque buscaban la tasa del dia UTC siguiente; (2) **rangos sobre TIMESTAMP** (`createdAt`/`paidAt`/`openedAt`): invoices, quotations, receipts, payables, receivables, sellers (comisiones por `paidAt`), retenciones (IVA/ISLR/vouchers), stock-movements, dynamic-keys, cash-registers (`openedAt`), credit-debit-notes, customer-iva-retentions, reports (`parseDateRange`), inventory-analysis, invoice-pdf, print-jobs; (3) **comparaciones de vencidos** (`markOverdue` de payables/receivables, `cancelOldPendingInvoices`) ancladas a Caracas. La creacion/upsert de tasa (`exchange-rate.service.create`) ahora guarda con la fecha Caracas.
- **NO se toco (a proposito)**: rangos sobre campos **date-only** guardados a medianoche UTC (libros fiscales `date` en fiscal/sales-book/purchase-book, `invoiceDate`, `dueDate` en rangos, `reportDate`, `voucherDate`) — son timezone-independientes y anclarlos romperia los reportes contables. Hallazgo util: `CreditDebitNote.documentDate` es `DateTime` (timestamp), no date-only, asi que SI va con rango Caracas (valida el cambio del dashboard `getReturns`). El unico `@db.Date` real del schema es `ExchangeRate.date`.
- **Regla anti-recurrencia**: se reescribio la seccion "Fechas y timezone" de `CLAUDE.md` (antes decia, erroneamente, "siempre usar setUTCHours") para que prohiba ese patron y obligue a usar el helper.
- Typecheck API limpio (`tsc --noEmit` exit 0). **DEPLOYADO a produccion el 2026-06-23.** (El frontend del dashboard ya estaba bien: usa la fecha local del navegador = Caracas.) **Verificar post-deploy de noche (>8 PM Caracas)**: que el dashboard NO mezcle ventas de hoy con ayer y que ya no salga "No hay tasa de cambio registrada para hoy" al facturar/cobrar.

## 📌 PENDIENTE PARA MAÑANA (Sesion 62 — 2026-06-19)
- **Operaciones en PRODUCCION ya aplicadas hoy (cerradas, solo registro)**: (a) **Reasignacion de vendedor**: las 10 facturas en estado PENDING que tenian a **LENNYS MEJIA** (`VEN-001`) se cambiaron a **YULEINI RODRIGUEZ** (`VEN-005`) — solo `sellerId`+`updatedAt`, las PAID no se tocaron. (b) **Fix factura NE-26-00000410**: el item `PIN01291` (ESMALTE 1/4GL) estaba en cantidad 1 y debia ser 2; se corrigio item (qty/iva/totales), totales de factura ($20.28->$33.55), se desconto 1 unidad mas de inventario (stock 22->21 + movimiento -1->-2), y el faltante ($13.27) se cargo al pago **Cashea** con su **CxC** ajustada (6.86->20.13). Todo cuadra: items=total, pagos=total, CxC=pago. Respaldo de filas en el server: `/opt/Trinity/fix-NE410-20260620-020507.txt`.
- **Cotejo de precios Wensoft vs sistema — DECISION PENDIENTE**: se cruzo el Excel `lista-pre.xlsx` (2.375 productos, columnas Referencia/Articulo/Existencias/Precio $ en USD) contra produccion por `code`. Resultado: **el STOCK esta sano** (solo 8 diferencias >=1, casi todas items de servicio tipo FLETE/RECUPERACION con stock negativo a proposito). **El problema son los PRECIOS: 424 productos (~18%) tienen el `priceDetal` desfasado** respecto a Wensoft, en ambas direcciones (no es una tasa ni un % sistematico, son cambios de precio reales no reflejados). Reportes CSV generados en la raiz del repo (no commiteados): `reporte-precios.csv` (424, ordenado por diferencia), `reporte-stock.csv` (8), `reporte-no-en-sistema.csv` (13 codigos del Excel que no existen en el sistema, incluye un codigo literal "0" invalido), `reporte-no-en-excel-activos.csv` (6 activos sin contraparte). **Duplicados en el Excel**: `PIN01316`, `PLO02402` (confirmar con encargado cual registro es el bueno, segun checklist de importacion). Casos raros a revisar a mano antes de tocar: `ELE12888` ENCHUFE METALICO (Excel $1.76 vs sistema $25.33 — huele a error de carga). **Opciones para retomar**: (1) desglosar los 424 por direccion (sistema mas barato = pierde margen / mas caro = espanta ventas); (2) actualizar precios en lote en prod desde el Excel con respaldo previo (total o por umbral); (3) revisar primero los casos raros. Script de cruce: se uso `node` con `xlsx@0.18.5` (cargado por ruta directa desde `.pnpm`), parseando `lista-pre.xlsx` y un dump psql de `code|priceDetal|SUM(stock)|isActive`.

## 🧪 Sesion 64 (2026-06-22) — pruebas en cliente: fixes de categorias + comandas (agente ya aplicado, web/api PENDIENTE DEPLOY)

> Probando facturacion/agente en el cliente antes de produccion. El **agente v1.1.3 ya se copio y probo en la PC de despacho** (imprime perfecto con el formato nuevo). Lo de **web + api (categorias + HTML de respaldo) FALTA DEPLOYAR** al server.

- **Codigo de categoria de longitud variable (2 a 6 letras)**: estaba forzado a **exactamente 3** y el cliente tiene categorias de 3, 4 y 5 caracteres (no podia crear las de 4/5). Se relajo a **2–6 letras** en: DTO backend (`categories/dto/create-category.dto.ts`, `@MinLength(2)/@MaxLength(6)/^[A-Za-z]{2,6}$`), y frontend (`catalog/categories/page.tsx` las 2 validaciones + los 2 inputs `maxLength`/`slice(0,6)`/ancho; `catalog/categories/[id]/page.tsx` input + label "2 a 6 letras"). La generacion de codigo de producto (`{COD}{00001}`) y `syncCorrelatives` ya eran agnosticas a la longitud. **Cuidado**: no crear prefijos que sean inicio de otro (ej. `EL` y `ELE`) porque el correlativo usa `LIKE 'EL%'` y se solaparian. **Necesita deploy web+api.**
- **Comandas: el agente NO imprimia solo (CAUSA RAIZ encontrada)**. Sintoma: salia el diálogo de `window.print()` del navegador y/o un archivo llamado `POS-80C` con el markup `{{...}}` crudo adentro. Diagnostico por capas: (1) **PNA** — Chrome bloqueaba el `fetch` de la pagina HTTPS (`eltrebol.app`) al agente en `http://localhost:8765` por *Private Network Access*; se agrego el header `Access-Control-Allow-Private-Network: true` en `apps/agent/src/server.ts`. (2) **CAUSA REAL del no-imprime** — `sendRawToPrinter` (`apps/agent/src/raw-print.ts`) pasaba TODO el C# de winspool por `powershell.exe -EncodedCommand <base64>`; ese comando superaba el **limite de longitud de linea de cmd.exe (~8191 chars)** → error "La linea de comandos es demasiado larga" → el RAW ESC/POS fallaba **siempre** y caia al fallback de texto plano (que manda el markup literal). **Fix**: escribir el script a un `.ps1` temporal y ejecutarlo con `powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "<ps1>"` (linea corta) — confirmado el nombre `POS-80C` (USB002) coincide exacto con `config.json`. Agente subido a **v1.1.3** (health + banner) y reempaquetado (`apps/agent/trinity-agent.exe`). **Probado en cliente: imprime solo, en ESC/POS, negrita/grande/codigos apilados + corte.** El agente ya esta puesto en la PC de despacho; el exe queda commiteado para repartir.
- **Fixes detectados probando en local (Sesion 64)**: (1) **Facturas en espera vacias de noche (BUG de timezone)**: `findPending(todayOnly)` en `invoices.service.ts` armaba el rango "de hoy" con la fecha LOCAL del servidor pero en UTC (`Date.UTC(now.getFullYear()...)`), asi que una factura aparcada de noche en Caracas (que en UTC ya es del dia siguiente) se caia del filtro y "no salia nada". Ahora calcula "hoy" en **America/Caracas** (`Intl.DateTimeFormat('en-CA', {timeZone})` + offset `-04:00`). (2) **Aviso de cliente por defecto no detectaba al RETOMAR (BUG)**: el "cliente por defecto" se define por `config.defaultCustomerId` (= "*** Cliente Final ***"), pero el frontend lo detectaba por el flag `Customer.isDefault` que en ese cliente esta en **false** (ningun cliente lo tiene en true). Al retomar una factura ya aparcada venia `customerId` = Cliente Final con `isDefault=false` -> no avisaba. Fix: el POS ahora compara `customerId === companyConfig.defaultCustomerId` (se agrego `defaultCustomerId` a la config que ya cargaba de `/config`). El aviso ahora dispara en venta nueva Y al retomar. (3) **En PC el "Si, asignar cliente" no llevaba al buscador**: el input del carrito aparecia pero no se enfocaba; se agrego `customerSearchInputRef` y `goAssignCustomer` lo enfoca tras el re-render (en movil/tablet el modal full-screen ya hacia autoFocus). Typecheck API+Web limpio. **Necesita deploy API+Web.** (Nota pendiente opcional: marcar `isDefault=true` en el Cliente Final alinearia el flag con `config.defaultCustomerId` y ademas ocultaria el toggle "Contribuyente?" en ese cliente.)
- **Aviso de cliente por defecto al aparcar (POS, no bloqueante)**: al hacer clic en **Guardar/Aparcar** (`handleSaveInvoice`), si la factura quedaria con el **cliente por defecto** sale un modal informativo "Cliente no asignado — ¿Deseas asignarle un cliente?". Disparo: `!customerId || customerIsDefault` (cubre los dos casos que terminan en el cliente por defecto: sin cliente elegido → el backend asigna `config.defaultCustomerId` en `invoices.service.ts`, o el cliente marcado `isDefault`). **No bloquea**: boton "No, aparcar asi" → aparca igual (`doSaveInvoice`); "Si, asignar cliente" (`goAssignCustomer`) → limpia el cliente y abre el buscador en el sitio del dispositivo (movil/tablet: modal "Seleccionar Cliente" full-screen via `setShowCustomerSearch(true)`; PC: input del carrito que queda visible al limpiar). Si hay **otro cliente real**, no dice nada. Se separo `handleSaveInvoice` (chequeo) de `doSaveInvoice` (guardado real). Typecheck Web limpio. **Necesita deploy web.**
- **Ticket de venta segun moneda (serie NO fiscal): contado en Bs / credito en USD**: a pedido del cliente, el recibo 80mm de **serie no fiscal** muestra los montos en **Bs si es de CONTADO** y en **USD si es a CREDITO** (`cur = invoice.isCredit ? 'USD' : 'BS'`), dejando la **Tasa** como referencia en ambos. Las series fiscales no se tocan (van por la maquina fiscal, otro archivo). En `print-receipt.ts`: helper generico `computeReceipt(invoice, cur)` (antes `computeReceiptBs`) que calcula items/total/igtf en la moneda elegida y lo usan **ambos** generadores (`buildReceiptHTML` y `buildReceiptText`) para no desincronizarse. **Anti-descuadre (el miedo del cliente)**: el TOTAL sale SIEMPRE del campo guardado (`invoice.totalBs`/`invoice.totalUsd` = lo cobrado, lo que cubren los pagos), nunca de la suma de lineas; y el **residual de redondeo** (1-2 centimos) se carga a la **ultima linea** para que la suma NETA de lineas impresas == (total - IGTF). Asi, si el cliente suma lo que ve, da el total exacto. IGTF como linea aparte **solo si > 0**. Pagos y vuelto tambien en la moneda elegida (usan `amountBs`/`amountUsd`/`changeBs` guardados). Helpers `round2`, `fmtBs` (formato `1.234,56`) y `curFmt`. Typecheck Web limpio. **Necesita deploy web.** (El ticket de DEVOLUCION sigue en USD — pendiente si se quiere igual.)
- **Ticket de venta del AGENTE no coincidia con el aprobado (recibo 80mm, serie no fiscal)**: en `apps/web/src/lib/print-receipt.ts` hay 2 generadores — `buildReceiptHTML` (el de `window.print()`, **el aprobado por el cliente**) y `buildReceiptText` (el ESC/POS que manda el agente). El ESC/POS llevaba **cosas de mas que el aprobado no tiene**: encabezado de columnas `ARTICULO/TOTAL`, linea **Subtotal**, **desglose de IVA** (IVA 16%...), linea **IGTF**, linea extra **"Total recibido USD"** en el vuelto, y el sello de credito en `{{BIG}}*** CREDITO ***` (el aprobado dice `*** VENTA A CREDITO ***`). Se reescribio `buildReceiptText` para **espejar exactamente** el HTML: va directo de items a **TOTAL USD/TOTAL Bs** (IVA e IGTF incluidos, sin desglosar), vuelto = monto Bs + `USD x tasa = Bs` + metodo, credito = `*** VENTA A CREDITO ***`, pie "Gracias por su compra" + "*** No constituye factura fiscal ***". Se elimino el const `IVA_LABELS` que quedo sin uso. Typecheck Web limpio. **Necesita deploy web.** (Nota: el doble-ticket que se vio —primero el del navegador y luego el del agente— era transitorio por el agente que aun no respondia; con el agente v1.1.3 andando, `printReceipt` imprime SOLO por el agente y no cae al `window.print()`.)
- **Formato de comanda mas legible (problemas 3 y 4: codigos ocupaban media hoja, letras chicas sin negrita)**: el HTML de respaldo `window.print()` (`apps/web/src/components/print-monitor.tsx`) usaba una tabla de 4 columnas (Cant/Cod/Ref.Prov/Descripcion) a 10–11px sin negrita. Rediseñado a **bloques verticales** (cada producto: `N x NOMBRE` 18px bold y debajo `Cod: … Ref: …` 13px bold), base 15px bold, COMANDA 26px / zona 20px, con `print-color-adjust: exact`. Con el agente andando esta via ni se usa (sale por ESC/POS, que ya venia bold+apilado), pero queda como respaldo legible. **Necesita deploy web** (cosmetico, no urgente).

## ✅ HECHO y DEPLOYADO — Sesiones 58-63 (deployado 2026-06-21)

> Todo lo de abajo ya esta en PRODUCCION (deploy de Diego el 2026-06-21, commit `c912206` = todo `main`). El escaner hibrido se probo en tablet y quedo perfecto; el resto venia probado E2E en local.

- **Sesion 63** (escaner de codigos de barras HIBRIDO en el POS): el escaner de la camara (`sales/pos/page.tsx`, `toggleScanner`) usaba ZXing `BrowserMultiFormatReader` **sin configurar** → tardaba 30-60s en leer y a veces leia mal (ponia otro codigo). Rediseñado a **hibrido**: usa el motor NATIVO del navegador (`BarcodeDetector`) cuando existe — **instantaneo** en Android/Chrome (tablets y telefonos Android, el grueso del mostrador) — y cae a **ZXing calibrado** en iPhone/Safari (que no trae `BarcodeDetector`). Mejoras aplicadas en ambos motores: (1) **formatos restringidos** a los 1D de tienda (EAN-13/EAN-8/UPC-A/UPC-E de fabrica + CODE-128/CODE-39 para etiquetas propias) — antes probaba TODOS los formatos (QR, DataMatrix, PDF417...) en cada frame, lo que lo volvia lento; (2) **camara trasera forzada** (`facingMode: environment`) + resolucion 1280x720 para enfoque nitido; (3) **confirmacion de 2 lecturas iguales seguidas** antes de aceptar (mata el bug de "lee otro codigo"). El boton de la camara y la UI quedan identicos; solo cambia el motor por debajo. Helpers nuevos: `startNativeDetector()`, `startZxingScanner()`, `confirmScan()`, `finishScan()`, `stopScanner()`. **Frontend puro, sin backend, sobre el HTTPS que ya existe.** Typecheck Web limpio. **PROBADO en tablet (Diego, 2026-06-21): quedo instantaneo y con lectura perfecta — "nada que ver con el anterior, completamente diferente".** `BarcodeDetector` requiere Chrome/WebView Android >= 83 (las tablets ya cumplen).
- **Sesion 63** (vista GLOBAL de movimientos de caja + reporte PDF): nueva pantalla `/cash/movements` (item **"Movimientos"** en el submenu CAJA) para ver los pagos/movimientos **cruzando todas las cajas y sesiones**, sin tener que ir cuadrando caja por caja (ej. cotejar **todos los Zelle** de varias cajas juntos). **Filtros**: Caja, Cajero (= dueno de la sesion), rango de fechas (Desde/Hasta) y **Metodos de pago (multi-select por chips)**. Por defecto muestra todo. Incluye tarjetas de resumen (pagos USD/Bs, ingresos/egresos manuales, total) + desglose por metodo, tabla paginada (50/pag) y boton **"Reporte PDF"** (A4 horizontal, agrupado por metodo con subtotales + total general + seccion de movimientos manuales) que **respeta los filtros activos**. **Alcance (importante)**: la vista refleja SOLO lo que hoy toca la caja = **pagos de ventas (POS) + movimientos manuales de gaveta (ingresos/egresos/gastos/anticipos)**. **NO incluye** cobros CxC, pagos CxP ni compras al contado porque esos documentos **hoy no generan `CashMovement`** aunque pidan la caja (ver pendiente nuevo en la lista de abajo — es un cambio aparte que SI afecta el arqueo). El filtro por metodo aplica a los pagos; al seleccionar metodo(s) se ocultan los movimientos manuales (no tienen metodo). Backend: `getGlobalMovementsData()`/`findGlobalMovements()` en `cash-registers.service.ts` (reconstruye pago->sesion con la misma ventana `paidAt ∈ [openedAt, closedAt]` del arqueo; 3 queries, sin N+1), endpoints `GET /cash/movements` (JSON paginado) y `GET /cash/movements-report` (PDF) en el controller, `generateGlobalReport()` en `cash-session-pdf.service.ts` (landscape). **100% aditivo y de solo lectura**: no toca `closeSession`/`getSessionSalesData`/arqueo. Typecheck limpio API+Web. **Probado E2E** contra copia local de la BD de prod: 632 movimientos (631 pagos + 1 egreso), suma por paginas == summary (62.229,92 USD), filtros de fecha/caja/cajero/multi-metodo OK, PDF valido (54 KB sin filtro / 4.6 KB filtrado). **Sin cambios de schema.** *(Nota: para probar se reseteo la clave del admin LOCAL — no afecta prod.)*
- **Sesion 63** (pagina propia de sesion de caja + fix scroll del modal de cierre): el detalle de un cierre solo se veia como un **mini-modal resumido** (sin pagos, ni vueltos, ni movimientos, ni reporte) y tras cerrar la caja ya no se podia sacar el reporte; ademas el **modal de "Cerrar caja"** no scrolleaba cuando era largo (muchos vueltos/canales) y no se llegaba al boton. **(1) Fix scroll** (`cash/[id]/page.tsx`): el modal de cierre ahora es `max-h-[90vh] overflow-y-auto` (ancho original `max-w-lg`). **(2) Pagina propia por sesion** nueva ruta `cash/sessions/[id]/page.tsx` (read-only, sirve para sesiones abiertas y cerradas): replica la vista de "Sesion actual" — fondos de apertura, ventas, por metodo, efectivo esperado en gaveta (+ nota de vueltos), vueltos entregados (con metodo), otros canales, movimientos, y para cerradas un bloque de **Arqueo** (esperado/contado/diferencia USD+Bs + notas) — mas el listado de pagos con filtro/paginacion y el boton **"Reporte detallado"** (PDF), de modo que el reporte se puede sacar aunque la caja este cerrada. Usa los endpoints ya existentes `cash-sessions/:id/summary` y `/payments`. **(3) Navegacion**: el historial global (`cash/sessions/page.tsx`) y el tab "Historial de cierres" de la caja (`cash/[id]`) ahora abren esa pagina propia; se elimino el mini-modal `historyDetail` y sus estados. Cubierto por el permiso `cash` del middleware (esta bajo `/cash/`). Typecheck Web limpio. **Solo frontend, sin backend ni schema.**
- **Sesion 63** (vueltos visibles en el cierre + fix gaveta Bs): los vueltos/cambios (cuando se paga de mas en divisa y el cajero da el cambio por algun metodo) solo se veian en el panel izquierdo en vivo; quien **cuadra la caja** (modal de cierre) o imprime el reporte no los veia, asi que la gaveta Bs aparecia reducida/negativa sin explicacion. **(A) Modal de cierre** (`cash/[id]/page.tsx`): nueva seccion "Vueltos entregados" (factura · metodo · monto + total) y nota bajo "Efectivo Bs" ("Incluye -Bs X de vueltos dados en efectivo"). **(B) PDF del cierre** (`cash-session-pdf.service.ts`): nueva seccion "VUELTOS / CAMBIOS ENTREGADOS" (Factura/Metodo/Bs + total); el query de pagos ahora incluye `changeMethod`. **(C) Panel en vivo**: a cada vuelto se le agrego el metodo de vuelto + la misma nota. **FIX gaveta** (`cash-registers.service.ts`, `getSessionSalesData`): el "Efectivo esperado en gaveta" en Bs restaba **todos** los vueltos (`totalChangeBs`) sin importar el metodo de vuelto; ahora resta solo los dados **en efectivo** (`cashChangeBs`, metodo de vuelto con `isCash`), y los vueltos por canal no-efectivo reducen **ese canal** (`electronicByMethod`), no la gaveta. `changeOutflows` ahora lleva `isCash` y `getSessionSalesData` expone `cashChangeBs`. Comportamiento sin cambios cuando el vuelto es en efectivo (caso actual: 6 vueltos verificados, cashChangeBs==totalChangeBs==4532, gaveta igual). Typecheck limpio API+Web; PDF y summary probados E2E contra la sesion real con vueltos. **Sin cambios de schema.**
- **Sesion 63** (detalles POS facturacion + 2 fixes de cobro): todo en `sales/pos/page.tsx` salvo donde se indica. **(1) Referencia obligatoria en metodos que generan CxC**: cada linea de pago arrastra el flag `createsReceivable` del metodo (generico — cubre Cashea/Crediagro y cualquier futuro, sin hardcodear); si falta la referencia, el campo se pone rojo con texto "Referencia obligatoria para credito" y el boton "Confirmar cobro" queda deshabilitado. Verificado en BD: Cashea y Crediagro tienen `createsReceivable=true` y son metodos de nivel superior. **(2) Filtro de vendedor en el drawer de facturas en espera**: toggle "Mis facturas / Todas" (por defecto "Mis facturas" filtrando por el vendedor del usuario), solo aparece si el usuario tiene vendedor propio (`mySellerId`); es solo visual, no cambia la propiedad de la factura. **(3) Busqueda de cliente -> modal nuevo cliente**: helper `openCreateClient()` (usado por los 3 botones "+": desktop, modal movil y boton inferior movil) que si lo escrito parece documento (prefijo opcional V/E/J/G/C/P + 5+ digitos) lo precarga en RIF con el tipo detectado, si no lo pone en Nombre. **(4) Boton "Usar este cliente"** en el aviso de duplicado de RIF: ahora guarda el cliente encontrado completo y lo asigna directo a la factura; ademas el chequeo excluye el `customerId` actual (en edicion ya no se marca a si mismo como duplicado). **FIX A — descuento/ediciones no se guardaban antes de cobrar**: al cobrar una factura que **ya existe** (retomada/cargada), `handleConfirmPayment`/`handleConfirmCredit` iban directo a `pay` sin reenviar el carrito, asi que `pay()` validaba contra el `invoice.totalUsd` **guardado** (viejo, sin el descuento editado) y rechazaba el cobro en divisa con "El monto pagado es menor al total". Fix: nuevo helper `syncExistingInvoiceItems()` que hace `update-items` del carrito actual **antes** de `pay` en ambos flujos (contado y credito). Las ventas nuevas (carrito desde cero) no cambian. **FIX B — rama exenta ignoraba el descuento** (`apps/api/.../invoices.service.ts`, `pay()`): el recalculo del total para series `isVatExempt` usaba `item.unitPrice * item.quantity` sin aplicar `discountPct` (el `unitPrice` guardado es el precio base SIN descuento), cobrando de mas; ahora multiplica por `(1 - discountPct/100)`. Typecheck limpio en API y Web. **Sin cambios de schema.** Probado en local con copia de la BD de produccion.
- **Sesion 63** (reporte detallado de cierre de caja en PDF): el cierre de caja (`cash/[id]/page.tsx`) no tenia forma de exportar los movimientos con su **referencia** (el listado en pantalla muestra Hora/Factura/Cliente/Metodo/USD/Bs, sin referencia, paginado y sin agrupar) — necesario para cotejar contra Wensoft. Nuevo **PDF imprimible** agrupado por metodo de pago: por cada metodo una tabla Hora/Factura/Cliente/**Referencia**/USD/Bs con subtotal, y un TOTAL PAGOS general; ademas seccion **Movimientos de caja** (ingresos/egresos/gastos manuales: Hora/Tipo/Concepto/Usuario/USD/Bs con totales). Backend: nuevo `cash-session-pdf.service.ts` (`CashSessionPdfService`, PDFKit) registrado en `cash-registers.module.ts`; endpoint `GET /cash-sessions/:id/movements-report` (`@Res` stream `application/pdf`) en `cash-registers.controller.ts`. Usa la **misma ventana de la sesion** (`paidAt` >= openedAt, <= closedAt) que el arqueo, asi cuadra. Horas/fechas fijadas a `America/Caracas`. `Payment.reference` ya existia en BD (solo no se mostraba). Frontend: boton "Reporte detallado" en la cabecera de la seccion Pagos que abre el PDF (`window.open`). Typecheck limpio API+Web. **Probado E2E**: PDF valido (17.7 KB) generado contra una sesion cerrada real de 263 pagos. **Sin cambios de schema.**
- **Sesion 62** (editor de precios completo en el tab "Precios" del producto): el tab "Precios" del detalle de producto (`catalog/products/[code]/page.tsx`) ahora permite editar **toda** la configuracion de precio en un solo sitio: **Costo USD, IVA, Aplica brecha y Precio manual** (antes eran solo lectura ahi y habia que ir a "Informacion general"). Recalcula los precios en vivo al cambiar la base, mantiene la edicion en dos vias ganancia<->precio final, y en modo manual deja escribir los precios finales directos. El boton "Guardar precios" ahora guarda todo junto (costo/iva/brecha/manual/ganancias y, si es manual, los precios finales). Se **elimino** la seccion "Precios" del tab "Informacion general" (su `handleSave` ya no toca precios) para evitar duplicacion. Backend sin cambios: `PATCH /products/:id` ya soportaba todos los campos y recalcula con la misma formula que el preview (`costo x (1+brecha%) x (1+ganancia%) x IVA`). Limpieza: se quitaron variables/constantes de calculo que quedaron sin uso. Typecheck Web limpio. **Sin cambios de schema.**
- **Sesion 62** (correlativos por familia + fixes ajuste de inventario): (A) **Boton "Sincronizar correlativos"** en la lista de Categorias (`catalog/categories/page.tsx`) que llama al endpoint ya existente `POST /import/sync-correlatives` y muestra el detalle de lo corregido (ej. "ELE 15077→15084, REV 69→94"). (B) **Correlativo por familia** en el detalle de categoria raiz (`catalog/categories/[id]/page.tsx`): tarjeta con ultimo numero usado + proximo codigo (ej. REV00095) y boton Sincronizar. Ambos **solo suben** el contador al codigo mas alto existente, nunca lo bajan. (C) **Ajuste de inventario** (`inventory/adjustments/[id]/page.tsx`): fix del bug de que al agregar/eliminar un producto se **borraban las cantidades** ya escritas y no guardadas — `fetchAdjustment` ahora preserva las cantidades locales en edicion y solo toma del server los items nuevos. (D) **Eliminar ajuste en borrador**: nuevo endpoint `DELETE /inventory-adjustments/:id` (borra items+ajuste en transaccion, bloquea si PROCESSED) y boton "Eliminar ajuste" siempre visible en borrador (incluso sin productos) y en ajustes cancelados. Typecheck limpio en API y Web. **Sin cambios de schema.** Operacion en prod aplicada hoy: se corrigieron a mano los correlativos de ELE (→15084) y REV (→94) que estaban desfasados.
- **Sesion 62** (fix modal de pago — punto decimal): los inputs de monto USD/Bs del modal de cobro eran `type=number` controlados por numero; al escribir el punto (`12.`) el browser devuelve `""`, `Number("")` daba 0 y **borraba todo**. Fix: nuevo componente `MoneyInput` (hermano de `QtyInput`, en `sales/pos/page.tsx`) que mantiene el **texto crudo** mientras se edita, avisa el numero parseado en **cada tecla** (para que el campo enlazado USD<->Bs se recalcule en vivo), respeta el `readOnly` del campo calculado y normaliza al salir (`12.`->`12`, vacio->`0`). Reemplaza los dos inputs en `payments.map` (~1709/1722). Typecheck limpio. Pusheado (commit `d103804`).
- **Sesion 62** (boton Guardar pre-factura en la tira): en la tira de agregados del POS movil, al lado de "Ir a cobrar" se agrego un boton **"Guardar"** (icono reloj, secundario) que llama directo a `handleSaveInvoice` — el vendedor guarda sin entrar al carrito. Mismo `disabled`/"Guardando..." que el boton del carrito. Commit `881e2e1`.
- **Sesion 62** (mejoras POS tablet/movil): 4 fricciones resueltas en la vista angosta (<768px) del POS (`apps/web/src/app/(dashboard)/sales/pos/page.tsx`). (1) **Cantidad decimal editable**: nuevo componente compartido `QtyInput` (a nivel de modulo) reemplaza los dos `<input type=number>` de cantidad (carrito movil y escritorio); mantiene el texto crudo mientras se edita, permite borrar y escribir el punto (`0.25`, `0.50`) en el teclado de tablet, y al salir del campo **revierte** al ultimo valor valido si quedo vacio/0 (nunca queda 0/negativo; `setQuantity`/`updateQuantity` ademas ya clampean a 0.01). (2) **Guardar pre-factura vuelve a la busqueda**: `handleSaveInvoice` ahora hace `setMobileView('search')` tras guardar, listo para la siguiente factura (no afecta escritorio; conserva el vendedor). (3) **Boton "+" verde de cliente** al lado del buscador del modal "Seleccionar Cliente" (abre el form de nuevo cliente sin depender del boton inferior que tapa el teclado). (4) **Tira de agregados fija y colapsable** en la vista de busqueda (reemplaza el boton flotante "Ver carrito"): muestra los items de la factura con sus cantidades editables ahi mismo (reusa `QtyInput`), +/-, subtotal por linea y "Ir a cobrar"; cabecera con chevron para colapsar/expandir; el contenedor de resultados lleva `pb-64` cuando hay carrito para que el ultimo resultado no quede tapado. Iconos `ChevronUp/ChevronDown` agregados a los imports. Typecheck del POS limpio. **Sin cambios de backend ni schema.** Verificacion manual pendiente en viewport de tablet. Plan: `docs/superpowers/plans/2026-06-19-pos-tablet-mejoras.md`.
- **Sesion 62** (PWA instalable): la app ahora se puede **instalar** en las tablets (Android, vertical) y abrir a **pantalla completa sin la barra del navegador**. Se agrego `app/manifest.ts` (sirve `/manifest.webmanifest`, `display: standalone`, fondo blanco, theme `#0f172a`), un **service worker minimo** (`public/sw.js`, sin offline — solo para que sea instalable) registrado via `components/pwa-register.tsx` en el layout raiz, **iconos** del trebol generados desde `favicon.png` sobre fondo blanco (`public/icons/`: 192, 512, maskable-512 con safe-area, apple-touch-icon) con el script `scripts/gen-pwa-icons.cjs` (Node puro, sin dependencias). El **middleware** ahora deja pasar sin login `/manifest.webmanifest`, `/sw.js` e `/icons` (si no, redirigia a /login y rompia la instalacion). Verificado en local (manifest/sw/iconos 200 + tags inyectados). Requiere HTTPS (ya esta: `https://eltrebol.app`). **Para el deploy**: poner `COOKIE_SECURE=true` en el `.env` del server (ahora que es HTTPS) para que la sesion persista dentro de la app instalada. Siguiente paso aparte: rediseño del layout del POS para tablet vertical (carrito persistente, menos modales).
- **Sesion 61** (rediseño del Recargo en facturas de compra + eliminar pendientes): el "Recargo $" estaba **sumandose al total** y duplicando montos. Nuevo modelo confirmado con el cliente: **el recargo NUNCA afecta la factura** (total ni montos de linea — la factura debe quedar identica a la del proveedor por temas legales), solo se **reparte entre los articulos no-servicio** subiendo su **costo de inventario** (costo aterrizado), que es lo que define el precio de venta. Implementacion: nuevo campo `PurchaseOrderItem.landedCostUsd/landedCostBs` (migracion `20260619190000_add_landed_cost_purchase_item`, idempotente + backfill); helper `applySurchargeLandedCost` reparte el recargo (PROPORCIONAL/EQUITATIVO) en el costo aterrizado **sin tocar** los totales de linea; `calculateFiscalTotals` deja de sumar el recargo al total (ramas USD y BS); `process()` usa el costo aterrizado para `Product.costUsd`, el recalculo de `priceDetal/priceMayor` y el `StockMovement`. Frontend: formularios de nueva/editar compra ya no suman el recargo al total y **auto-rellenan** el campo "Recargo $" con la suma de las lineas de servicio (flag "tocado" para edicion manual / flete externo); el detalle de la factura muestra una columna **"Costo c/recargo"** (solo si hay recargo) y el modo de reparto. El **modal de precios** del boton "Procesar" (`getSuggestedPrices`) ahora calcula "Costo nuevo" y los precios sugeridos con el **costo aterrizado** (antes usaba `netCostUsd` sin recargo y mostraba un costo/precio menor al que realmente aplicaba `process()`). Ademas: **eliminar facturas de compra en estado PENDIENTE** (endpoint `DELETE /purchases/:id` con guard de estado; reemplaza el boton "Cancelar" en lista y detalle, ya que canceladas solo se acumulaban; las PROCESSED no se pueden borrar). Verificado E2E en local (escenario A con servicio, escenario B con recargo manual, recepcion, y guards de borrado). Plan: `docs/superpowers/plans/2026-06-19-recargo-compras-rediseno.md`. **Pendiente post-deploy**: corregir FC-00026 en prod (re-guardar para que pase de $545.47 a $528.26 con costos aterrizados).
- **Sesion 60** (arqueo de caja por moneda — fix del faltante fantasma): el cierre calculaba el esperado sumando `invoice.totalUsd` Y `invoice.totalBs` (la misma venta en ambas monedas), ignorando el metodo de pago → un dia 100% Efectivo Bs mostraba un faltante en USD igual al valor en dolares de las ventas. Ahora el esperado es **solo el efectivo fisico recibido por moneda**: nuevo flag `PaymentMethod.isCash` (sembrado en Efectivo USD/Bs); `getSessionSalesData` separa efectivo de gaveta (`cashExpectedUsd/Bs`, restando vuelto en Bs y segregando movimientos por `currency`) de los canales electronicos (`electronicByMethod`: Zelle/punto/pago movil/transferencia, **informativos**, se cuadran contra banco/plataforma). `closeSession`/`getSessionSummary` usan el efectivo esperado y **persisten** `expectedUsd/expectedBs/differenceUsd/differenceBs` en `CashSession` (antes el descuadre no se guardaba, se recalculaba con la formula mala). Frontend: el modal de cierre muestra "Efectivo esperado en gaveta" vs "Otros canales (cuadrar aparte)" y la diferencia se calcula contra el efectivo esperado (antes el front duplicaba la formula mala). Migracion `20260618120000_cash_arqueo_by_currency` + `fix-schema.sql`. **No se tocaron** los botones Reporte X/Z (comandos a la maquina fiscal). Incluye **reporte de descuadres**: el historial de sesiones (`/cash/sessions`) ahora tiene columna "Descuadre" (verde "Cuadra" / rojo con monto / "s/d" para cerradas antes del cambio) y filtro "Solo descuadradas" (sin cambio de backend: `findAllSessions` ya devuelve los campos). **Arqueo en vivo (sesion abierta)**: el desglose "Por metodo" muestra cada metodo en su moneda nativa (Efectivo Bs en Bs, no su equivalente en USD) — `byMethod` ahora lleva `isDivisa`/`isCash` — y se agrego un bloque "Efectivo esperado en gaveta" (USD+Bs) para cuadrar a medio dia sin cerrar. Mismo arreglo de moneda nativa en el detalle de historial. Plan: `docs/superpowers/plans/2026-06-18-arqueo-caja-por-moneda-y-canal.md`.
- **Sesion 59e** (reporte de ventas por vendedor en pantalla de Facturas): boton "Reporte por vendedor" en `/sales/invoices` que abre un PDF agrupado por vendedor -> por factura (correlativo - cliente) -> items (articulo, cantidad, precio con IVA de lista, descuento), con subtotal por factura, total por vendedor y total general. **Respeta los filtros activos** de la pantalla (estado, tipo de pago, vendedor, busqueda, fechas); si no se filtra estado, incluye solo ventas concretadas (PAID/PARTIAL_RETURN/RETURNED), no PENDING/CANCELLED. Backend: `GET /invoices/report/by-seller` (colocado antes de `:id/pdf` para evitar colision de rutas) + `InvoicePdfService.generateSellerReport()` con PDFKit. Sin cambios de schema.
- **Sesion 59d** (dashboard vendedor: ventas brutas + netas): "Mis Ventas" mostraba el total bruto pero excluia las facturas totalmente devueltas (`RETURNED`), creando inconsistencia (parciales contaban completas, totales desaparecian). Ahora `getSellerSales` incluye `RETURNED` por su total original (bruto real) y `getVendedor` expone `sales.netUsd = bruto - devoluciones`. La tarjeta "Mis Ventas" muestra el bruto grande + "Neto real" debajo. Nota: el neto del periodo puede ser negativo si se devuelve mas de lo vendido ese dia (correcto: la devolucion se registra cuando ocurre). El conteo "Facturas" ahora incluye las totalmente devueltas.
- **Sesion 59c** (fix devoluciones en dashboard + comision neta): (A) **dashboard y "Ventas por vendedor" no mostraban las devoluciones** porque filtraban las NCV por `appliedAt` (que solo se llena cuando la nota se cruza en un recibo; el `post` no lo setea). Verificado en prod: las 4 devoluciones tenian `appliedAt` nulo. Fix: filtrar por `documentDate` en `dashboard.getReturns/getSellerReturns` y `reports.salesBySeller`. (B) **El reporte de comisiones perdia la factura completa** al recibir una devolucion: `getCommissionReport` filtraba `status: 'PAID'` estricto, asi que una factura `PARTIAL_RETURN`/`RETURNED` desaparecia y el vendedor perdia la comision de todo (incluido lo que el cliente SI se quedo). Fix: incluir `PARTIAL_RETURN`/`RETURNED` y comisionar sobre la **cantidad neta** (`quantity - returnedQty`) con prorrateo de IVA-notas y total vendido; mismo neteo al "vendido al grupo". Las facturas **totalmente devueltas no se cuentan** (`commissionableCount`) ni se listan. `getAllCommissionReports` se corrige solo (reusa el metodo). Sin cambios de schema.
- **Sesion 59b** (fix visibilidad del vendedor al retomar factura en espera): el `sellerId` SÍ se guardaba y preservaba en BD (`create` lo asigna, `updateItems` hace `dto.sellerId || invoice.sellerId`, `pay` no lo toca) — verificado en prod: facturas creadas por el Admin quedaron con vendedor LENNYS. El problema era **solo de UI**: al retomar no se veia de quien era la factura y el Admin veia "Sin vendedor" en el selector (riesgo de reasignar mal y machacar al vendedor real). Fix: `retake()` y el endpoint `pending` ahora incluyen `seller`; el POS precarga `selectedSellerId` desde `fullInvoice.seller` al retomar; y cada tarjeta de "Facturas en espera" muestra el nombre del vendedor. Sin cambios de schema.
- **Sesion 59** (fix caja/serie en cobro vendedor→cajero): el vendedor monta la factura en espera sin elegir caja; al crearla el backend le asignaba **la primera caja activa arbitraria** (la cual podia no tener serie). Al cobrar, `invoices.pay()` priorizaba esa caja de la factura sobre la del cajero → error **"La caja del cajero no tiene serie configurada"**. Fix: `PayInvoiceDto` ahora lleva `cashRegisterId` opcional; el POS lo envia en ambos cobros (contado/credito) con la **caja activa en pantalla** (resuelve el caso de cajero con 2+ cajas abiertas). `pay()` resuelve la caja con prioridad `dto.cashRegisterId` → `invoice.cashRegisterId` → sesion abierta del cajero, **exige sesion OPEN** en esa caja (en compartidas de cualquiera, en no-compartidas del propio cajero) y nombra la caja real en los mensajes de error. La linea 885 ya reescribia `invoice.cashRegisterId`, asi que la factura queda asignada a la caja del cobro. Ademas el **arqueo** (`getSessionSalesData` + `findSessionPayments`) ahora cuenta ventas por **`paidAt`** en vez de `createdAt`, para que la venta caiga en la sesion donde realmente se cobro (antes una pre-factura creada antes de abrir la sesion del cajero no aparecia en su cierre). Sin cambios de schema. **Pre-deploy**: verificar que las facturas PAID en prod tengan `paidAt` poblado.
- **Sesion 58** (Control de Comandas): pantalla nueva `/commands` (menu **COMANDAS**, permiso de seccion `commands`) para ver el estado de las comandas y **reimprimir por factura**. La reimpresion **clona** las comandas como registros nuevos `PENDING` (sello "REIMPRESION") y reencola **a todas las zonas** de la factura; la PC de cada zona las imprime en su poll. Ciclo de vida real: `claim`→`PRINTING`, y el monitor reporta `PRINTED`/`FAILED` segun el agente (antes se marcaba `PRINTED` antes de imprimir → los fallos eran invisibles). La pantalla ancla **fallidas/pendientes** arriba, filtra por fecha/zona/estado/factura y auto-refresca. BD: enum `PrintStatus` +`PRINTING`, `PrintJob` +`isReprint`/`reprintOfId`/`failureReason`/`updatedAt` (migracion `20260616000000_print_jobs_control` + `fix-schema.sql`). Permiso `commands` agregado al middleware (`ROUTE_PERMISSION_MAP`) y a `VALID_MODULES` del backend. Spec/plan en `docs/superpowers/`.

## ✅ HECHO y DEPLOYADO — Sesiones 49-57 (probado 2026-06-15/16)
- **Sesion 57** (comandas de despacho): `PrintMonitor` aplica el cambio de zona al instante (CustomEvent `printAreaChanged`, sin recargar). Comanda con formato ESC/POS (`{{BIG}}/{{BOLD}}/{{LINE}}/{{CUT}}`) + corte automatico. Indicador visible "Comandas: <zona>". **Anti-duplicados**: reserva atomica `PATCH /print-jobs/:id/claim`. **Agente v1.1.1**: fix critico — el `.exe` (pkg) ahora lee el `config.json` externo (`process.execPath`, antes `__dirname` apuntaba al snapshot) y tolera BOM; lanzador portable `iniciar-agente.vbs` (sin consola); guias `INSTALACION-CLIENTE.md`/`SETUP.md`/`README.md` actualizadas. Instalar en cliente: copiar exe+config.json+.vbs a `C:\Trinity\`, editar impresora, acceso directo del .vbs en shell:startup.
- **Sesion 56** (retenciones): TXT SENIAT de retenciones de IVA en compras (declaracion quincenal) + detalle del comprobante mostrando montos en Bs.

### Sesiones 49-55 (probado 2026-06-15)
Resumen (detalle tecnico completo en los logs de cada sesion mas abajo):
- **Sesion 49** — Libro de ventas editable, ticket de devolucion no fiscal, correcciones fiscales.
- **Sesion 50** — Retenciones de IVA de clientes (contribuyente especial, RVC, cruce en recibo, comprobante, caso reintegro). Verificado 2026-06-13.
- **Sesion 51** — Libros fiscales detalle SENIAT: libro de ventas detallado (Tipo / Doc. Afect. / IVA Ret. / Comprob.), NCV en negativo y NDV en positivo, retenciones, PDF apaisado, fix Reportes Z, libro de compras con NCC.
- **Sesion 52** — Correlativos por tipo de documento dentro de la serie, serie en notas de compra, fecha editable de notas, NCC/NDC entran al libro de compras.
- **Sesion 53** — Libro de compras formato SENIAT (PDF/Excel + cuadro de totales), serie del proveedor en facturas/CxP, Excel=PDF en los 3 libros, menus separados de Notas Cr/Db con N° de nota del proveedor, rediseño y eliminacion de CxC/CxP (clave dinamica), no-sacar-sesion, eliminar conteo fisico, boton "Mas acciones" en factura de compra.
- **Sesion 54** — Reporte de comisiones: columna IVA Notas (serie no fiscal), Comision = (Base + IVA Notas) × %, empresas del grupo (toggle en cliente, no comisionan, tarjeta + badge). Migracion `20260615120000_customer_is_group_company`.
- **Sesion 55** — Comisiones a PDF (individual + todos los vendedores con TOTAL GENERAL). *Nota: desfase conocido de 1 centavo por redondeo, decidido dejar asi.*

## 🔨 PENDIENTE — no implementado aun (para proximas sesiones)
- [x] **Comandas automaticas por area de despacho** (Sesion 57): al pagar en POS el ticket 80mm imprime solo y las comandas por area se mandan solas al agente. Arquitectura: 1 PC por despacho (cada una fija a su zona via Configuracion) + su propio agente con su impresora. Pendiente real para futuro: que UN solo agente reparta a varias impresoras por zona (hoy 1 agente = 1 impresora).
- [ ] **Cobros CxC / pagos CxP / compras al contado deben afectar la CAJA (arqueo)** — IMPORTANTE: hoy estos documentos **piden la caja** (`Receipt`/`ReceivablePayment`/`PayablePayment` guardan `cashSessionId`) pero ese dato **NO genera un `CashMovement`**, así que el dinero **no entra al cuadre/arqueo** ni a `getSessionSalesData`. Solo el caso de recibo de cobro NEGATIVO (reintegro) crea egreso. Resultado: un cobro de CxC en efectivo, un pago a proveedor o una compra al contado **no aparecen en el cierre de caja** aunque se haya elegido la caja. Objetivo: que al postear un recibo/compra con `cashSessionId` se cree el `CashMovement` correspondiente (INCOME para cobros, EXPENSE para pagos), respetando moneda/`isCash` del método, para que el arqueo cuadre. OJO: esto **modifica qué entra al arqueo** — coordinar con Diego antes de tocar el cierre. (Detectado en Sesion 63 al construir la vista global de Movimientos de caja, que por ahora solo refleja lo que YA toca la caja: ventas + movimientos manuales/gastos/anticipos.) **➡️ YA HAY PLAN DETALLADO PARA RETOMAR (Fase 1 = recibos CxC/CxP, SIN compras)**: `docs/superpowers/plans/2026-06-21-recibos-afectan-caja.md`. Enfoque: solo-lectura sobre `Receipt` POSTED (inmutable, sin migración, sin lógica de reversa); `getSessionSalesData` lee los `ReceiptPayment` de la sesión y ajusta el efectivo de gaveta (cobros suman, pagos restan, solo el efectivo; electrónicos informativos). 6 tareas con código completo: arqueo, verificación de cierre, display en modal/paneles/PDF y vista global (con cotejo por método). Excluye reintegros (ya crean su `CashMovement`) para no duplicar. **Compras al contado = Fase 2 aparte** (requieren migración + UI porque `PayablePayment` no tiene `cashSessionId`).
- [ ] **Modulo de etiquetas en Trinity** (impresion de etiquetas con codigo de barras propio): el cliente ya imprime sus propias etiquetas por fuera; a futuro hacer un modulo dentro de Trinity para generar/imprimir etiquetas de producto con codigo de barras. **Recomendacion de formato**: estandarizar en **CODE-128** (denso, alfanumerico, con digito verificador — el tipico para codigos internos) o **EAN-13** si se quieren "estilo producto". El escaner del POS ya lee CODE-128/CODE-39 ademas de EAN/UPC (ver entrada de escaner hibrido en deploy), asi que el formato que se elija debe estar en esa lista. Definir: contenido del codigo (¿el `code` del producto?), tamaño de etiqueta, impresora (termica de etiquetas tipo Zebra/rollo), y si se imprime por lote o por producto.
- [ ] **Facturas anuladas en el libro de ventas** (mostrar con monto 0 / marca ANULADA).
- [ ] **XML de retenciones de ISLR en compras** para el portal SENIAT (equivalente al TXT de IVA pero para ISLR, en formato XML). FALTA generarlo.
- [ ] **Backups automaticos de la BD de produccion (PENDIENTE — profundizar mas adelante)**: hoy (2026-06-21) se hizo una copia **manual** de la BD de prod para traerla a local (ver nota abajo), pero NO hay respaldo periodico automatico. Objetivo a futuro: (1) cron diario en el server con `pg_dump | gzip` + rotacion (borrar >N dias); (2) copia **fuera del droplet** (scp a otra maquina / DigitalOcean Spaces / S3) porque un backup en el mismo server no protege si se pierde el droplet; (3) idealmente snapshot semanal del droplet en el panel de DO como complemento; (4) **probar un restore** para validar que el backup sirve (paso que casi nadie hace). Decidir frecuencia, retencion y destino off-site con Diego. Comando base de dump (solo lectura) ya validado: `pg_dump "${DATABASE_URL%%\?*}" --clean --if-exists --no-owner --no-acl | gzip > backup.sql.gz`.

### Nota — copia manual prod→local (2026-06-21)
- Se trajo la BD de produccion a local para pruebas. **Respaldo de seguridad de prod quedo EN el server** antes de bajarla: `/opt/Trinity/backups/prod-20260621-154811.dump` (custom -Fc) y `/opt/Trinity/backups/prod-plain-20260621-154911.sql.gz` (SQL plano). A prod **solo se le hizo `pg_dump` (lectura)**, nunca nada destructivo.
- Detalle de versiones: prod server es **PostgreSQL 15.17**, pero su binario `pg_dump` genera header de formato **1.15** (PG16+) que el `pg_restore` del contenedor local (postgres:15) **no lee** → por eso se uso **dump en SQL plano** (`-Fp`, agnostico de version) restaurado con `psql`. El `-Fc` (custom) fallo con "unsupported version (1.15)".
- Restore local: `gunzip -c prod.sql.gz | docker exec -i trinity-postgres-1 psql -U trebol -d trebol_db` (0 errores). Datos cargados: 2368 productos, 614 facturas, 15 clientes, 8 usuarios, 17 metodos de pago. Para repetir: detener la API local (`npx kill-port 4000`) antes del restore y reiniciarla despues.
- [ ] **Desglose por alicuota** 8%/31% en libros (hoy todo 16%) — deuda tecnica.
- [ ] **Ventas automaticas** (post-produccion): catalogo web, chatbot WhatsApp/Instagram, tienda online, difusion de ofertas.
- [ ] **Refresh deslizante en middleware** (opcional): reabrir tras >1h sin re-login. Hoy el trabajo activo ya esta cubierto.
- [ ] **Importaciones** en libro de compras (DUA / IVA de aduana) — solo si importan directo.
- [ ] **Compras sin derecho a credito fiscal** como columna separada de exentas.
- [ ] **Toggle para ocultar lineas ISLR** al exportar el libro de IVA "legal".

> Nota local: Web http://localhost:3000 (admin@trinity.com) · API :4000. **La BD local es copia de prod (2026-06-21), por eso la clave del admin LOCAL se reseteo a `Test1234!` en sesion 63 para poder probar — solo afecta local, nunca prod.** Si no levanta: `pnpm -C apps/api start:prod` y `pnpm -C apps/web dev`. El fix de login local (`apps/web/.env.local`) es SOLO local, no se commitea.

---

## ✅ Auditoria libros fiscales (sesion 50-52) — CONCLUIDA
Resuelto y deployado: NCC/NDC de compras entran al libro de compras (heredan serie, fix sesion 52);
NCV/NDV generan linea en el libro de ventas detallado; fix del bug de retencion en Reportes Z;
columnas SENIAT completas en el detallado + PDF apaisado.
Lo que la auditoria dejo abierto ya esta listado arriba en **🔨 PENDIENTE** (facturas anuladas,
desglose por alicuota, TXT de retenciones, importaciones, compras sin credito fiscal, toggle ISLR).

---

## Sesion 52 — Correlativo por tipo de documento + serie en notas de compra + fecha editable

### Problema detectado
- Las notas (NCV/NDV/NCC/NDC) compartian el contador `Serie.lastNumber` con las facturas: si la factura iba en 80, una nota salia 81 y la siguiente factura 82. Cada tipo debe tener su propio correlativo dentro de la serie.
- Las NCC/NDC de compra no heredaban serie → nunca entraban al libro de compras (ver auditoria).
- La fecha de las notas no era editable (siempre hoy).

### Base de datos
- **Serie**: nuevos contadores por tipo `lastInvoiceNumber`, `lastCreditNoteNumber`, `lastDebitNoteNumber` (el viejo `lastNumber` queda deprecado; backfill: `lastInvoiceNumber = lastNumber`).
- **CreditDebitNote**: nuevo campo `documentDate` (fecha editable del documento).
- **Migracion**: `20260613100000_per_type_serie_correlatives` (IF NOT EXISTS + backfill). Replicada en `deploy/fix-schema.sql`.

### Backend
- **credit-debit-notes.service.create()**:
  - Hereda `serieId` de la factura (NCV/NDV) **o de la orden de compra** (NCC/NDC).
  - Numeracion por tipo: `{prefijoSerie}-{NC|ND}-{año}-{correlativo8}` (ej. `VF-NC-26-00000001`). NC = credito (NCV/NCC), ND = debito (NDV/NDC). Cada tipo incrementa su propio contador con SELECT FOR UPDATE.
  - `documentDate` editable (DTO `date`); rige la fecha del libro (`entryDate`) y la tasa de cambio aplicada.
  - Fallback `nextSequentialNoteNumber()` (`TIPO-0001`) solo si el padre no tiene serie.
- **invoices.service** y **quotations.service**: las facturas usan `lastInvoiceNumber`.
- **import.service** y `scripts/clean-sales-data.sql`: reset de los 3 contadores.

### Frontend
- `/credit-debit-notes/new`: selector "Fecha del documento" (default hoy) enviado como `date`.

### Verificado E2E (local)
- NCV → `VF-NC-26-00000001`, NDV → `VF-ND-26-00000001`, contador de facturas intacto en 2.
- NCC sobre compra fiscal (serie CMP) → `CMP-NC-26-00000001` → linea negativa en libro de compras.
- Notas con fecha del documento reflejada en el libro.
- **PENDIENTE DEPLOY** (lo hace Diego): la migracion corre sola con backfill. Serie de compra fiscal "CMP" creada en local para pruebas de UI.

---

## Sesion 50 — Retenciones de IVA en ventas (retenciones sufridas de clientes)

### Base de datos
- **Modelo CustomerIvaRetention**: Retenciones de IVA que clientes contribuyentes especiales aplican a facturas de venta
  - `number` (unique, correlativo `RVC-0001`), `invoiceId`, `customerId`
  - `taxableBase/ivaAmount/retention` en USD y Bs + `retentionPct` (75/100) + `exchangeRate`
  - Comprobante del cliente: `voucherNumber` (14 dígitos), `voucherDate`, `voucherReceivedAt`
  - Ciclo de vida: `appliedAt` (cruzada en recibo), `cancelledAt`, `salesBookEntryId?` (unique, línea del libro)
- **Customer.isSpecialTaxpayer**: flag de contribuyente especial (default false)
- **ReceiptItemType**: nuevo valor `SALES_IVA_RETENTION` + FK `customerIvaRetentionId` en ReceiptItem
- **Migracion**: `20260612000000_add_customer_iva_retentions` con IF NOT EXISTS (replicada en deploy/fix-schema.sql)

### Backend (NestJS)
- **CustomerIvaRetentionsModule**: nuevo modulo
  - `POST /customer-iva-retentions` — crear contra factura (valida serie fiscal, IVA > 0, suma de retenciones ≤ IVA, tolerancia ±1 Bs vs % teorico); acepta comprobante inline (caso reintegro)
  - `GET /customer-iva-retentions?status=pending-voucher|voucher-received|cancelled&search&from&to`
  - `GET /customer-iva-retentions/pending-count` — para alertas
  - `PATCH /:id/voucher` — registra comprobante (14 dígitos) + crea SalesBookEntry con isRetentionLine=true y numero de comprobante en notes (fecha del comprobante como entryDate)
  - `PATCH /:id/cancel` — solo ADMIN, solo si no aplicada; elimina la linea del libro si existia
- **InvoicesService.pay()**: al facturar a credito a cliente con isSpecialTaxpayer + serie fiscal + IVA > 0, auto-crea la retencion (75% del IVA o ivaRetentionPct de config) dentro de la transaccion
- **ReceiptsService**:
  - `getPendingDocuments` (modo cobro) devuelve array `retentions` con sign -1 (appliedAt null, no anuladas)
  - `create()` acepta `customerIvaRetentionId` en itemIds (valida no aplicada/no anulada)
  - `post()` marca `appliedAt`; si el recibo de cobro queda con total negativo y tiene cashSessionId, crea CashMovement tipo EXPENSE "Reintegro recibo RCB-XXXX" (salida de caja justificada)
- **SalesBookService.findAll()**: excluye lineas isRetentionLine de los totales (el IVA retenido no es debito fiscal)

### Frontend (Next.js)
- **POS**: toggle "Contribuyente especial" junto al cliente seleccionado (desktop y movil); PATCH directo al cliente; oculto para el cliente default de factura
- **Recibos de cobro** (`/receipts/new`): retenciones del cliente aparecen como documentos cruzables (moradas, sign -1); nota de reintegro cuando el total es negativo; detalle del recibo muestra "Ret. IVA Cliente"
- **Nueva pagina `/sales/customer-retentions`** (sidebar VENTAS → "Retenciones clientes"):
  - Tabs: Pendientes de comprobante / Con comprobante / Anuladas / Todas
  - Alerta ambar con contador de retenciones sin comprobante; columna de dias transcurridos (rojo > 7 dias)
  - Modal "Registrar comprobante": 14 dígitos + fecha + monto ajustable (tolerancia ±1 Bs)
  - Modal "Nueva retencion (reintegro)": busca factura pagada fiscal con IVA, % 75/100, comprobante opcional inline
  - Anulacion con confirmacion (solo no aplicadas)

### Flujos de negocio cubiertos
1. **Cliente conocido / credito**: factura a credito → retencion auto-creada → recibo de cobro cruza CxC (+) y retencion (−) → cobra neto → comprobante llega despues → se registra → linea en libro de ventas
2. **Cliente pago completo (reintegro)**: trae comprobante → "Nueva retencion" con comprobante → recibo de cobro solo con la retencion (total negativo) → salida de dinero registrada en sesion de caja
3. **Alerta**: retenciones descontadas sin comprobante visibles con dias transcurridos para exigirlo al cliente

### Verificacion E2E (local)
- Creacion con validaciones (serie no fiscal rechazada, monto fuera de tolerancia rechazado), correlativo RVC-0001, 75% del IVA correcto
- Recibo de cobro con total negativo posteado OK; retencion marcada aplicada y fuera de pendientes
- Comprobante registrado con ajuste de monto (120 → 120.50 dentro de tolerancia); SalesBookEntry creada con numero en notes; totales del libro la excluyen

## Sesion 49 — Libro de ventas editable, ticket de devolucion y correcciones fiscales

### Base de datos
- **Modelo SalesBookEntry**: Nuevo modelo para registros editables del libro de ventas
  - `invoiceId?`, `entryDate`, `invoiceNumber`, `controlNumber?`, `customerName`, `customerRif?`
  - `exemptAmountBs`, `taxableBaseBs`, `ivaAmountBs`, `igtfAmountBs`, `totalBs`
  - `isManual`, `isRetentionLine`, `notes?`, `createdById`
  - Relaciones con Invoice y User
- **Migracion**: `20260526020000_add_sales_book_entry` con IF NOT EXISTS

### Backend (NestJS)
- **SalesBookModule**: Nuevo modulo CRUD para el libro de ventas (patron identico a PurchaseBookModule)
  - `GET /sales-book?from&to` — lista entradas por rango de fechas
  - `GET /sales-book/pdf?from&to` — datos para PDF con resumen fiscal
  - `POST /sales-book` — crear entrada manual
  - `PATCH /sales-book/:id` — editar entrada
  - `DELETE /sales-book/:id` — solo ADMIN
- **InvoicesService.pay()**: Al pagar factura fiscal, crea automaticamente SalesBookEntry
  - Calcula montos en Bs por tipo IVA (exento, base imponible, IVA, IGTF)
  - No falla el pago si la creacion del entry falla (try/catch)
- **DTOs**: create-sales-book-entry.dto.ts, update-sales-book-entry.dto.ts

### Frontend (Next.js)
- **Pagina `/fiscal/libro-ventas`**: Reescrita completamente
  - Reemplaza selector mes/año por date pickers "Desde" y "Hasta"
  - Botones rapidos: "Este mes", "Quincena 1 (1-15)", "Quincena 2 (16-fin)", "Mes anterior"
  - Tabla editable con columnas: N° | Fecha | N° Control | N° Factura | Cliente | RIF | Exento Bs | Base Imp Bs | IVA Bs | IGTF Bs | Total Bs
  - Cada fila con boton editar (lapiz) y eliminar
  - Badges "MANUAL" (amber) y "AUTO" (sky) para distinguir origen
  - Fila de totales al pie en negrita
  - Modal editar/crear con todos los campos + nota "Los cambios no afectan la factura original"
  - Boton "+ Agregar entrada manual"
  - Exportar PDF con segunda pagina de resumen fiscal
- **Pagina `/credit-debit-notes/[id]`**: Ticket de devolucion no fiscal
  - Al confirmar NCV MERCHANDISE no fiscal, imprime ticket via Trinity Agent
  - Nuevo boton "Imprimir Ticket" (verde) para reimpresion manual
- **print-receipt.ts**: Nuevas funciones exportadas
  - `buildReturnReceiptText(note, invoice, company)` — formato ESC/POS para devolucion
  - `printReturnReceipt(note, invoice, company)` — envia ticket via Trinity Agent

### Archivos creados
- `apps/api/src/modules/sales-book/sales-book.module.ts`
- `apps/api/src/modules/sales-book/sales-book.controller.ts`
- `apps/api/src/modules/sales-book/sales-book.service.ts`
- `apps/api/src/modules/sales-book/dto/create-sales-book-entry.dto.ts`
- `apps/api/src/modules/sales-book/dto/update-sales-book-entry.dto.ts`
- `packages/database/prisma/migrations/20260526020000_add_sales_book_entry/migration.sql`

### Archivos modificados
- `packages/database/prisma/schema.prisma` — SalesBookEntry model, relacion en Invoice y User
- `apps/api/src/app.module.ts` — Registro de SalesBookModule
- `apps/api/src/modules/invoices/invoices.service.ts` — Auto-crear SalesBookEntry al pagar
- `apps/web/src/app/(dashboard)/fiscal/libro-ventas/page.tsx` — Reescrito con entradas editables
- `apps/web/src/app/(dashboard)/credit-debit-notes/[id]/page.tsx` — Ticket no fiscal + boton reimprimir
- `apps/web/src/lib/print-receipt.ts` — buildReturnReceiptText + printReturnReceipt

---

## Sesion 48 — Modelo Serie para configuracion de documentos fiscales

### Base de datos
- **Modelo Serie**: Nuevo modelo que centraliza la configuracion fiscal de documentos
  - `name` (unique), `prefix`, `isFiscal`, `isVatExempt`, `lastNumber`, `isActive`
  - Relacion 1:1 con CashRegister via `cashRegisterId` (unique)
  - Relaciones con Invoice, CreditDebitNote, RetentionVoucher
- **CashRegister**: Eliminados campos `isFiscal` y `lastInvoiceNumber` — ahora viven en Serie
- **Invoice**: Agregado `serieId` con relacion a Serie
- **CreditDebitNote**: Agregado `serieId` con relacion a Serie
- **RetentionVoucher**: Agregado `serieId` con relacion a Serie
- **Migracion**: `20260526000000_add_serie_model` con IF NOT EXISTS para seguridad
- **Limpieza**: Script SQL para limpiar datos de prueba y resetear correlativos

### Backend (NestJS)
- **SeriesModule**: Nuevo modulo con CRUD completo
  - `GET /series` — lista todas las series con caja vinculada
  - `GET /series/:id` — detalle
  - `POST /series` — crear (solo ADMIN)
  - `PATCH /series/:id` — editar (solo ADMIN)
  - `PATCH /series/:id/toggle-active` — activar/desactivar
- **InvoicesService**: Correlativos ahora usan Serie
  - Obtiene serie de la caja seleccionada, error si no tiene serie
  - Numero de factura: `{prefix}-{year2}-{correlativo8}` (ej: VTA-26-00000001)
  - SELECT FOR UPDATE en Serie para incrementar lastNumber
  - Si serie.isVatExempt = true, fuerza IVA 0% en todos los items
- **CreditDebitNotesService**: Hereda serieId de la factura origen
  - Notas de venta usan la serie de la factura padre para generar numero
  - Notas de compra mantienen numeracion secuencial por tipo
- **QuotationsService**: Conversion cotizacion->factura usa serie de la caja
- **FiscalService**: Libro de ventas solo incluye facturas con serie fiscal
- **CashRegistersService**: Eliminado isFiscal del create/update, incluye serie en queries

### Frontend (Next.js)
- **Nueva pagina `/settings/series`**: Tabla con nombre, prefijo, fiscal (badge), exenta IVA (badge), caja vinculada, ultimo numero, estado. Modal crear/editar con nombre, prefijo, caja, checkboxes fiscal y exenta IVA
- **Sidebar**: Agregado "Series" bajo CONFIGURACION con icono Layers
- **POS**: `selectedCashRegister?.serie?.isFiscal` reemplaza `selectedCashRegister?.isFiscal`. Badge "Sin serie" para cajas sin serie
- **Invoices list/detail**: Muestra serie con badge Fiscal/No Fiscal
- **Credit/Debit notes**: Muestra serie heredada con badge fiscal
- **Cash register pages**: isFiscal removido, ahora muestra info de serie
- **fiscal-printer.ts**: NO modificado (verificado)

### Series iniciales (seed)
- Serie NE: prefix NE, no fiscal, vinculada a Caja Notas
- Serie VTA: prefix VTA, fiscal, vinculada a Fiscal 1
- Serie VF: prefix VF, fiscal, vinculada a Fiscal 2

### Archivos creados
- `apps/api/src/modules/series/series.module.ts`
- `apps/api/src/modules/series/series.controller.ts`
- `apps/api/src/modules/series/series.service.ts`
- `apps/api/src/modules/series/dto/create-serie.dto.ts`
- `apps/web/src/app/(dashboard)/settings/series/page.tsx`
- `packages/database/prisma/migrations/20260526000000_add_serie_model/migration.sql`
- `scripts/clean-test-data.sql`

### Archivos modificados
- `packages/database/prisma/schema.prisma` — Serie model, serieId en Invoice/CreditDebitNote/RetentionVoucher, CashRegister sin isFiscal/lastInvoiceNumber
- `packages/database/prisma/seed.ts` — Series iniciales, cajas sin isFiscal
- `apps/api/src/app.module.ts` — Registro de SeriesModule
- `apps/api/src/modules/invoices/invoices.service.ts` — Correlativos con Serie, VAT exempt
- `apps/api/src/modules/credit-debit-notes/credit-debit-notes.service.ts` — Herencia de serieId, includes
- `apps/api/src/modules/quotations/quotations.service.ts` — Conversion con Serie
- `apps/api/src/modules/fiscal/fiscal.service.ts` — Filtro serie fiscal en libro de ventas
- `apps/api/src/modules/cash-registers/cash-registers.service.ts` — Sin isFiscal, include serie
- `apps/api/src/modules/cash-registers/dto/create-cash-register.dto.ts` — Sin isFiscal
- `apps/web/src/components/sidebar.tsx` — Series en CONFIGURACION
- `apps/web/src/app/(dashboard)/sales/pos/page.tsx` — serie.isFiscal
- `apps/web/src/app/(dashboard)/sales/invoices/page.tsx` — serie.isFiscal
- `apps/web/src/app/(dashboard)/sales/invoices/[id]/page.tsx` — serie info y badge
- `apps/web/src/app/(dashboard)/credit-debit-notes/page.tsx` — serie.isFiscal
- `apps/web/src/app/(dashboard)/credit-debit-notes/[id]/page.tsx` — serie info y badge
- `apps/web/src/app/(dashboard)/cash/page.tsx` — serie.isFiscal
- `apps/web/src/app/(dashboard)/cash/[id]/page.tsx` — serie.isFiscal
- `apps/web/src/app/(dashboard)/settings/cash-registers/page.tsx` — serie info
- `apps/web/src/app/(dashboard)/settings/cash-registers/[id]/page.tsx` — serie info

## Sesion 47 — Modulo completo de reportes de ventas con PDF

### Backend (NestJS)
- **ReportsModule**: Nuevo modulo con 9 endpoints GET para reportes de ventas
  - `GET /reports/sales-by-period?from=&to=&groupBy=` — Ventas agrupadas por hora/dia/semana/mes con KPIs
  - `GET /reports/sales-by-seller?from=&to=&sellerId=` — Ventas por vendedor con top productos
  - `GET /reports/sales-by-customer?from=&to=&customerId=` — Ventas por cliente con CxC pendiente
  - `GET /reports/sales-by-product?from=&to=&categoryId=` — Ventas por producto con costo y margen
  - `GET /reports/comparison?period1From=&period1To=&period2From=&period2To=` — Comparativo entre 2 periodos
  - `GET /reports/profit-margin?from=&to=&categoryId=` — Margen de ganancia por producto
  - `GET /reports/top-customers?from=&to=&limit=` — Top clientes por monto
  - `GET /reports/peak-hours?from=&to=` — Horas pico de ventas (24 horas)
  - `GET /reports/sales-by-cash-register?from=&to=` — Ventas por caja registradora
  - PDF export para 5 reportes: sales-by-period, sales-by-seller, sales-by-customer, sales-by-product, profit-margin
  - PDFKit con layout landscape A4, header con nombre empresa y periodo, tablas formateadas

- **ReportsPdfService**: Servicio de generacion PDF con helpers reutilizables
  - `createDoc()`, `drawHeader()`, `drawTableHeader()`, `drawTableRow()`, `checkPage()`, `toBuffer()`
  - Columnas con alineacion derecha para montos, paginacion automatica

### Frontend (Next.js)
- **9 paginas de reportes** bajo `/reports/`:
  - `/reports/sales-period` — AreaChart con filtro groupBy, tabla 7 columnas, KPIs
  - `/reports/sales-seller` — BarChart por vendedor, dropdown de vendedores, tabla con devoluciones
  - `/reports/sales-customer` — Tabla ordenable con CxC pendiente, filtro por cliente
  - `/reports/sales-product` — BarChart horizontal top 10, margen% con colores (verde >30%, amarillo >15%, rojo)
  - `/reports/comparison` — Dos periodos lado a lado, BarChart comparativo, badges de variacion %
  - `/reports/profit-margin` — BarChart horizontal por margen%, celdas color-coded
  - `/reports/top-customers` — Tabla rankeada con selector de limite (10/20/50/100)
  - `/reports/peak-hours` — BarChart 24 horas con horas pico resaltadas en verde
  - `/reports/sales-cash` — BarChart por caja, badges de metodos de pago
  - Todas con: filtros de fecha, boton PDF, loading states, KPI cards
  - Graficos recharts con tema oscuro (tooltips slate-800, grids slate-700)

- **Sidebar**: 9 nuevos items bajo seccion REPORTES

### Archivos creados
- `apps/api/src/modules/reports/reports.module.ts`
- `apps/api/src/modules/reports/reports.controller.ts`
- `apps/api/src/modules/reports/reports.service.ts`
- `apps/api/src/modules/reports/reports-pdf.service.ts`
- `apps/web/src/app/(dashboard)/reports/sales-period/page.tsx`
- `apps/web/src/app/(dashboard)/reports/sales-seller/page.tsx`
- `apps/web/src/app/(dashboard)/reports/sales-customer/page.tsx`
- `apps/web/src/app/(dashboard)/reports/sales-product/page.tsx`
- `apps/web/src/app/(dashboard)/reports/comparison/page.tsx`
- `apps/web/src/app/(dashboard)/reports/profit-margin/page.tsx`
- `apps/web/src/app/(dashboard)/reports/top-customers/page.tsx`
- `apps/web/src/app/(dashboard)/reports/peak-hours/page.tsx`
- `apps/web/src/app/(dashboard)/reports/sales-cash/page.tsx`

### Archivos modificados
- `apps/api/src/app.module.ts` — Registro de ReportsModule
- `apps/web/src/components/sidebar.tsx` — 9 items de reportes en sidebar

## Sesion 46 — POS Mobile-first y vistas responsive

### Frontend (Next.js)
- **POS Mobile** (`/sales/pos`): Vista mobile completa detectada automaticamente en <768px
  - Vista Busqueda: header compacto con boton opciones, barra de busqueda prominente, grid 2 columnas de productos con stock check, boton flotante "Ver carrito" con conteo de items
  - Vista Carrito: seccion de cliente, items con controles [-/+] y eliminar, totales fijos en footer, boton "Cobrar $XX.XX" (o solo "Guardar pre-factura" para SELLER)
  - Bottom sheet de opciones: cliente, facturas en espera, cotizacion, caja, vendedor (solo ADMIN/SUPERVISOR)
  - Modales compartidos (renderSharedModals): Payment, Credit, Client, Pending Drawer, SeniatModal — todos full-screen en mobile, centrados en desktop
  - Deteccion via useState + resize listener, threshold 768px
  - NO crea URL separada — mismo /sales/pos renderiza version correcta

- **Bottom Navigation Mobile**: Barra de navegacion inferior para pantallas <768px
  - SELLER: POS, Facturas, Cotizaciones, Clientes, Mas
  - CASHIER: POS, Facturas, Pendientes, Caja, Mas
  - ADMIN/SUPERVISOR: Dashboard, POS, Facturas, Inventario, Mas
  - "Mas" abre el sidebar como drawer via CustomEvent
  - Boton hamburguesa oculto en mobile (reemplazado por bottom nav)
  - Integrado en dashboard layout, padding bottom ajustado

- **Listas mobile-friendly**: Invoices, Quotations, Customers
  - Cards en lugar de tabla en <768px con info clave (numero, cliente, total, estado, fecha)
  - Tabla original oculta con `hidden md:block`
  - Modales de detalle full-screen en mobile
  - Paginacion incluida en vista cards

- **Layout responsive**: Padding reducido en mobile (p-4 vs p-6/p-8), pb-20 para no ocultar contenido tras bottom nav

### Archivos modificados
- `apps/web/src/app/(dashboard)/sales/pos/page.tsx` — Mobile POS + shared modals
- `apps/web/src/components/mobile-bottom-nav.tsx` — NUEVO: bottom navigation mobile
- `apps/web/src/components/sidebar.tsx` — Escucha evento para abrir drawer, hamburguesa oculta en mobile
- `apps/web/src/app/(dashboard)/layout.tsx` — Bottom nav + padding responsive
- `apps/web/src/app/(dashboard)/sales/invoices/page.tsx` — Cards mobile + modal fullscreen
- `apps/web/src/app/(dashboard)/quotations/page.tsx` — Cards mobile + modal fullscreen
- `apps/web/src/app/(dashboard)/sales/customers/page.tsx` — Cards mobile

## Sesion 45 — Pagina de inicio para roles secundarios con accesos directos

### Backend (NestJS)
- **DashboardService.getHome()**: Nuevo metodo que retorna info rapida segun rol del usuario
  - `GET /dashboard/home`: Retorna tasa BCV del dia + datos especificos del rol
  - CASHIER: cajas abiertas (nombre, quien abrio, hora)
  - WAREHOUSE: top 5 productos bajo stock minimo, cantidad de transferencias pendientes
  - BUYER: total CxP vencidas con monto, pagos por vencer esta semana
  - ACCOUNTANT: totales CxC y CxP pendientes con conteo
  - AUDITOR: top 5 productos bajo stock minimo, ultimos 5 ajustes de inventario
  - Query raw SQL para low stock con HAVING para eficiencia

### Frontend (Next.js)
- **Pagina de inicio** (`/dashboard/home`): Nueva pagina para roles secundarios
  - Header con saludo personalizado, fecha actual, badge de rol coloreado, tasa BCV
  - Grid de 4 tarjetas de acceso rapido por rol con iconos, titulos, descripciones
    - CASHIER: POS, Facturas de hoy, Cajas, CxC
    - WAREHOUSE: Stock, Movimientos, Transferencias, Conteo fisico
    - BUYER: Facturas de compra, CxP, Programacion de pagos, Proveedores
    - ACCOUNTANT: CxC, CxP, Libro de ventas, Libro de compras
    - AUDITOR: Stock, Movimientos, Analisis ABC, Conteo fisico
  - Seccion inferior con info relevante por rol
  - Hover con efecto de escala, gradientes por rol, responsive grid
- **Dashboard principal** (`/dashboard`): Redireccion actualizada
  - ADMIN/SUPERVISOR → /dashboard (gerencial)
  - SELLER → /dashboard/seller
  - CASHIER, WAREHOUSE, BUYER, ACCOUNTANT, AUDITOR → /dashboard/home

## Sesion 44 — Dashboard del Vendedor mobile-first

### Backend (NestJS)
- **DashboardService.getVendedor()**: Nuevo metodo que retorna datos exclusivos del vendedor actual
  - `GET /dashboard/vendedor?from&to`: Busca Seller vinculado al userId del JWT, retorna 404 si no tiene
  - Datos: sales (con vsLastPeriod), pendingInvoices (pre-facturas sin cobrar), returns (NCVs del vendedor), topProducts (5 mas vendidos), salesTimeline (por hora/dia), receivables (CxC de facturas del vendedor)
  - Todas las queries filtradas por sellerId
  - Receivables se filtran via relacion Invoice.sellerId

### Frontend (Next.js)
- **Dashboard del Vendedor** (`/dashboard/seller`): Pagina mobile-first nueva
  - Header con saludo personalizado (Buenos dias/tardes/noches + nombre) y fecha actual
  - Selector de periodo compacto: Hoy / Semana / Mes (pills)
  - 2 tarjetas KPI: Mis Ventas (con gradiente esmeralda y vsLastPeriod), Facturas (con ticket promedio)
  - 2 tarjetas info: Pendientes (pre-facturas), Devoluciones (NCVs)
  - Grafico de area (recharts) ventas por hora/dia, altura 200px en movil
  - Tarjeta CxC con alerta de vencidas y boton "Ver detalle" a /receivables
  - Top 5 productos como lista con barras de progreso (sin grafico complejo en movil)
  - Responsive: columna unica en movil, max-w-3xl centrado
- **Dashboard Gerencial** (`/dashboard`): Agregada redireccion automatica
  - Si usuario es SELLER, redirige a /dashboard/seller via fetch /api/auth/me

## Sesion 43 — Dashboard Gerencial con KPIs, graficos y selector de periodo

### Backend (NestJS)
- **DashboardModule**: Nuevo modulo con controller y service
  - `GET /dashboard/gerencial?from&to`: Endpoint unico que retorna datos agregados del periodo
  - Comparacion automatica con periodo anterior de igual duracion (vsLastPeriod)
  - Queries en paralelo con Promise.all para performance
  - Secciones: sales, returns, salesBySeller, topProducts, cashSummary, expenses, receivables, payables, salesTimeline
  - Timeline inteligente: agrupa por hora (dia unico) o por dia (multiples dias)
  - CxC y CxP siempre retorna datos actuales, independiente del periodo seleccionado

### Frontend (Next.js)
- **Dashboard Gerencial** (`/dashboard`): Pagina completa reescrita
  - Selector de periodo: Hoy, Esta semana, Este mes, Personalizado (con date pickers)
  - 4 tarjetas KPI principales: Ventas USD, Facturas, Devoluciones, Ticket Promedio
  - Flechas de comparacion vs periodo anterior (verde arriba / rojo abajo)
  - Tarjetas CxC y CxP con badge "TIEMPO REAL" y alertas de vencidos
  - Grafico de ventas (AreaChart recharts): por hora o por dia segun periodo
  - Tabla de vendedores con barras de progreso y porcentaje de participacion
  - Top 5 productos (BarChart horizontal) con colores por producto
  - Resumen de caja: Ingresos, Egresos, Neto con desglose por metodo de pago
  - Seccion de gastos con barras por categoria y grafico comparativo Ingresos vs Gastos
  - Estados de carga (skeleton) y error con boton de reintento

### Correccion formato correlativo retenciones
- Cambiado de `RET-XXXX` a formato `YYYYMM` + 8 digitos secuenciales globales
- Ejemplo: `20260500000001`, `20260500000002`, etc.
- Secuencia global continua desde `CompanyConfig.retentionNextNumber`
- El prefijo YYYYMM cambia con el mes pero el correlativo nunca se reinicia

## Sesion 42 — Modulo de Comprobantes de Retencion IVA con integracion al Libro de Compras

### Migracion de base de datos
- `20260524200000_add_retention_voucher_module`: Crea enum RetentionStatus (PENDING/ISSUED/CANCELLED), tabla RetentionVoucher con campos id, number (unique), purchaseOrderId (unique FK), status, issueDate, retentionAmountUsd, retentionAmountBs, exchangeRate, notes, createdById (FK a User), timestamps. Agrega isRetentionLine (Boolean default false) y retentionVoucherId (FK opcional) a PurchaseBookEntry.

### Schema
- RetentionVoucher: nuevo modelo — comprobantes de retencion IVA vinculados 1:1 a PurchaseOrder
- RetentionStatus: nuevo enum (PENDING, ISSUED, CANCELLED)
- PurchaseBookEntry: nuevos campos isRetentionLine y retentionVoucherId para lineas de retencion
- PurchaseOrder: nueva relacion retentionVoucher (1:1)
- User: nueva relacion retentionVouchers

### Backend (NestJS)
- **RetentionVouchersModule**: Nuevo modulo con controller y service
  - `GET /retention-vouchers`: Lista comprobantes con filtros status, supplierId, from, to, paginacion
  - `GET /retention-vouchers/:id`: Detalle de un comprobante con relaciones
  - `PATCH /retention-vouchers/:id/issue`: Emite comprobante (cambia a ISSUED, crea PurchaseBookEntry con isRetentionLine=true y totalBs negativo)
  - `PATCH /retention-vouchers/:id/cancel`: Anula comprobante (elimina linea del libro si existia, cambia a CANCELLED)
  - `GET /retention-vouchers/:id/pdf`: Datos para PDF del comprobante
- **PurchaseOrdersService.process()**: Al procesar factura fiscal de proveedor agente de retencion, crea automaticamente RetentionVoucher en estado PENDING con monto calculado (75% del IVA por defecto). La retencion NO se agrega al libro hasta ser emitida.

### Frontend (Next.js)
- **Retenciones IVA** (`/purchases/retentions`): Nueva pagina
  - Contadores de estado: pendientes (amarillo), emitidos (verde), anulados (rojo)
  - Filtros: estado, fecha desde/hasta
  - Tabla: N° Retencion, Factura, Proveedor, Monto USD, Monto Bs, Fecha emision, Estado, Acciones
  - Modal de emision con selector de fecha
  - Modal de detalle con datos completos
  - Accion de anulacion con confirmacion
- **Detalle de compra** (`/purchases/[id]`): Seccion de retencion actualizada
  - Muestra datos del RetentionVoucher (numero, monto USD/Bs, fecha emision, estado)
  - Boton "Emitir" si estado PENDING, con modal para seleccionar fecha
  - Boton "Anular" si estado ISSUED
  - Estados con badges coloreados: Pendiente (amarillo), Emitido (verde), Anulado (rojo)
- **Libro de compras** (`/fiscal/libro-compras`): Lineas de retencion diferenciadas
  - Entradas con isRetentionLine=true se muestran con fondo purpura sutil
  - Sin datos de proveedor repetidos, solo muestra "↳ Retencion IVA" en columna proveedor
  - N° comprobante en color purpura, total en purpura (negativo)
  - Sin botones de editar/eliminar en lineas de retencion
  - PDF exportado tambien diferencia lineas de retencion visualmente
- **Sidebar**: Agregada entrada "Retenciones IVA" bajo seccion COMPRAS con icono Shield

## Sesion 41 — Libro de Compras con entradas editables, filtro por rango de fechas y resumen fiscal PDF

### Migracion de base de datos
- `20260524100000_add_purchase_book_entries`: Crea tabla PurchaseBookEntry con campos id, purchaseOrderId (FK opcional a PurchaseOrder), entryDate, supplierControlNumber, supplierInvoiceNumber, supplierName, supplierRif, exemptAmountBs, taxableBaseBs, ivaAmountBs, retentionVoucherNumber, retentionAmountBs, totalBs, isManual, notes, createdById (FK a User), timestamps

### Schema
- PurchaseBookEntry: nuevo modelo — registros independientes del libro de compras, vinculados opcionalmente a PurchaseOrder
- User: nueva relacion purchaseBookEntries
- PurchaseOrder: nueva relacion purchaseBookEntries

### Backend (NestJS)
- **PurchaseBookModule**: Nuevo modulo con controller y service
  - `GET /purchase-book?from&to`: Lista entradas del libro filtradas por rango de fechas en entryDate, ordenadas ASC, con totales agregados
  - `POST /purchase-book`: Crear entrada manual (isManual=true) para facturas que el contador agrega directamente sin factura de compra
  - `PATCH /purchase-book/:id`: Editar cualquier campo de una entrada, no afecta la factura de compra original
  - `DELETE /purchase-book/:id`: Eliminar entrada (solo ADMIN)
  - `GET /purchase-book/pdf?from&to`: Genera datos para PDF con tabla completa + resumen fiscal del periodo
- **PurchaseOrdersService.process()**: Al procesar una factura de compra fiscal, crea automaticamente un PurchaseBookEntry con los datos de la factura convertidos a Bs usando la tasa de la factura. Incluye retencion IVA calculada de IvaRetention documents.
- **FiscalService.libroCompras()**: Actualizado para leer desde PurchaseBookEntry en vez de PurchaseOrder directamente, manteniendo compatibilidad con el resumen fiscal existente

### Frontend (Next.js)
- **Libro de compras** (`/fiscal/libro-compras`): Rediseno completo
  - Filtros: Date pickers "Desde" y "Hasta" reemplazan selector mes/ano
  - Botones rapidos: "Este mes", "Quincena 1 (1-15)", "Quincena 2 (16-fin)", "Mes anterior"
  - Tabla: columnas N°, Fecha, N° Control, N° Factura, Proveedor, RIF, Exento Bs, Base Imp. Bs, Cred. Fiscal Bs, N° Comp., Ret. IVA Bs, Total Bs, Acciones
  - Badges: MANUAL (amarillo) para entradas creadas manualmente, AUTO (azul) para entradas desde facturas de compra
  - Fila de totales al pie con sumas de cada columna numerica
  - Boton editar (lapiz) por fila, abre modal de edicion con todos los campos
  - Boton eliminar (basura) por fila con confirmacion
  - Boton "+ Agregar entrada manual" abre modal vacio para crear entrada directa
  - Modal con campos: fecha, N° control, N° factura, proveedor, RIF, exento Bs, base imponible Bs, credito fiscal Bs, N° comprobante retencion, retencion Bs, total Bs, notas
  - Nota al pie del modal: "Los cambios en el libro no afectan la factura de compra original"
  - Boton "Exportar PDF": genera PDF con tabla completa + segunda pagina con resumen fiscal del periodo (compras exentas, base imponible, credito fiscal, retenciones IVA, credito fiscal neto, total compras)

## Sesion 40 — Rediseno modulo de compras como Facturas de Compra

### Migracion de base de datos
- `20260522200000_redesign_purchase_bill_module`: Recrea enum PurchaseStatus (PENDING/PROCESSED/CANCELLED reemplaza DRAFT/SENT/PARTIAL/RECEIVED/CANCELLED), agrega 18 campos a PurchaseOrder (purchaseNumber, supplierSerialNumber, supplierInvoiceNumber, discountGlobal%, subtotal, exemptAmount, taxableBase, totalIva, totalSurcharge, retentionVoucherNumber, responsibleId, processedAt, warehouseId), agrega 5 campos a PurchaseOrderItem (discountPct, discountUsd, discountBs, netCostUsd, netCostBs), backfill de datos existentes

### Schema
- PurchaseStatus: cambia de DRAFT/SENT/PARTIAL/RECEIVED/CANCELLED a PENDING/PROCESSED/CANCELLED
- PurchaseOrder: nuevos campos purchaseNumber (Int, correlativo), supplierSerialNumber, supplierInvoiceNumber, discountGlobalPct/Usd/Bs, subtotalUsd/Bs, exemptAmountUsd/Bs, taxableBaseUsd/Bs, totalIvaUsd/Bs, totalSurchargeUsd/Bs, retentionVoucherNumber, responsibleId (relacion User), processedAt, warehouseId (relacion Warehouse)
- PurchaseOrderItem: nuevos campos discountPct, discountUsd, discountBs, netCostUsd, netCostBs
- User: nueva relacion purchaseBills
- Warehouse: nueva relacion purchaseBills

### Backend (NestJS)
- **PurchaseOrdersController**: Ruta cambia de `/purchase-orders` a `/purchases`, nuevos endpoints POST `:id/process` y PATCH `:id/cancel`, eliminados changeStatus y receive
- **PurchaseOrdersService**: Reescritura completa
  - `generatePurchaseNumber(tx)`: Correlativo FC-XXXXX con SELECT FOR UPDATE
  - `calculateItemValues()`: Calcula descuentos por linea, neto USD/Bs
  - `calculateFiscalTotals()`: Subtotal, descuento global prorrateado, exento, base imponible, IVA total, recargo, total con conversion dual USD/Bs
  - `create()`: Transaccion con purchaseNumber, items con descuentos, distribucion de recargos, totales fiscales precalculados, status PENDING
  - `process()`: Verifica PENDING, actualiza inventario (skip servicios), crea StockMovement, actualiza costo/precios producto, crea Payable si credito (con retenciones IVA/ISLR)
  - `cancel()`: Solo permite cancelar PENDING
  - `findAll()`: Filtra por invoiceDate, incluye responsible y payables
  - `update()`: Recalcula items y totales fiscales
  - `getSuggestedPrices()`: Usa netCostUsd en vez de costUsd
- **CreatePurchaseOrderDto**: Nuevos campos supplierSerialNumber, supplierInvoiceNumber, receivedDate, warehouseId, discountGlobalPct, retentionVoucherNumber, discountPct en items
- **ProcessPurchaseBillDto**: Reemplaza ReceivePurchaseOrderDto, contiene opcional priceUpdates[]
- **FiscalService.libroCompras()**: Filtra por PROCESSED y invoiceDate, usa campos precalculados (exemptAmountUsd, taxableBaseUsd, totalIvaUsd), retorna purchaseNumber, comprasExentas, baseImponible, creditoFiscal, comprobanteRetencion, retencionIva
- **FiscalService.resumen()**: Actualizado para usar nuevos nombres de campos

### Frontend (Next.js)
- **Sidebar**: "Ordenes de compra" renombrado a "Facturas de compra"
- **Lista compras** (`/purchases`): Nuevas columnas (N° Doc, N° Factura prov., Proveedor, Fecha, Total USD, Estado), badges PENDING/PROCESSED/CANCELLED, accion cancelar via PATCH
- **Nueva factura** (`/purchases/new`): Grid 3x4 header (proveedor, moneda, tasa, almacen, fechas, credito, numeros fiscales, responsable), tabla items con descuento por linea + IVA + badge servicio, footer fiscal (descuento global, recargo, exento, base imponible, IVA, total USD/Bs, retenciones), modal actualizacion precios, botones guardar/procesar/cancelar
- **Detalle factura** (`/purchases/[id]`): 3 tabs (Informacion General con items y totales fiscales, Cuenta por pagar lazy, Notas Cr/Db lazy), modal procesar con comparacion precios
- **Libro de compras** (`/fiscal/libro-compras`): Columnas actualizadas a nuevo formato (N° Doc, N° Factura Prov., Compras Exentas, Base Imponible, Credito Fiscal, Comp. Retencion, Ret. IVA)
- **Pagina edit eliminada**: `/purchases/[id]/edit` removida (edicion se hace desde detalle)
- **Referencias actualizadas**: Todas las paginas que referenciaban `/api/proxy/purchase-orders` actualizadas a `/api/proxy/purchases`, labels actualizados en suppliers, payables, credit-debit-notes, config, products

## Sesion 39 — Analisis de Inventario ABC con rotacion, rentabilidad y sugerencias de compra

### Backend (NestJS)
- **InventoryAnalysisModule**: Nuevo modulo con controller y service
  - `GET /inventory-analysis/abc?from&to`: Clasificacion ABC — calcula ventas por producto en el periodo, ordena por ventas DESC, clasifica A (80%), B (95%), C (resto), incluye stock, costo, margen, valor inventario
  - `GET /inventory-analysis/rotation?from&to`: Rotacion de inventario — rotationRate, daysOfInventory, dailySalesAvg, alertas (stock bajo, stock muerto, exceso >180 dias)
  - `GET /inventory-analysis/profitability?from&to`: Rentabilidad — revenue, cost, grossProfit, grossMarginPct por producto
  - `GET /inventory-analysis/summary?from&to`: Resumen ejecutivo — totales por clase ABC, valor inventario, alertas, top producto, mas rentable
  - `GET /inventory-analysis/purchase-suggestions?from&to`: Sugerencias de compra — productos bajo minStock, cantidad sugerida (30 dias), agrupado por proveedor
- **StockMovementsController**: Nuevo endpoint `GET /stock-movements/kardex/:productId` con balance acumulado computado

### Frontend (Next.js)
- **Analisis de inventario** (`/purchases/analysis`):
  - Selector de periodo: 30/60/90 dias o personalizado con date pickers
  - 4 tarjetas resumen: productos analizados, valor inventario, alertas stock, stock muerto
  - Tab "Clasificacion ABC": grafico barras + pie chart distribucion, tabla con clase/codigo/producto/ventas/margen, filtro por clase
  - Tab "Rotacion": tabla con stock/ventas/rotacion/dias inventario/alertas, badges de alerta (Stock bajo, Exceso, Sin movimiento), filtro solo alertas
  - Tab "Rentabilidad": grafico barras horizontal top 10, tabla con ventas/costo/ganancia/margen con totales al pie
  - Tab "Sugerencias de compra": agrupado por proveedor, boton "Crear orden" por proveedor, total inversion estimada
- **Sidebar**: Entrada "Analisis ABC" bajo COMPRAS con icono BarChart3

## Sesion 38 — Mejoras modulo de compras: recargos, servicios, precios editables y kardex

### Migracion de base de datos
- `20260521200000_improve_purchase_order_module`: Agrega `isService` a Product, nuevos campos a PurchaseOrder (invoiceDate, receivedDate, currency, surchargeUsd, surchargeDistribution, totalWithSurchargeUsd), cambia exchangeRate default a 1, agrega stockAfter y costUsd no-nullable a StockMovement

### Schema
- Product: nuevo campo `isService Boolean @default(false)` — productos tipo servicio no manejan inventario
- PurchaseOrder: nuevos campos `invoiceDate DateTime?`, `receivedDate DateTime?`, `currency String @default("USD")`, `surchargeUsd Float @default(0)`, `surchargeDistribution String @default("PROPORTIONAL")`, `totalWithSurchargeUsd Float @default(0)`, `exchangeRate` cambia default de 0 a 1
- StockMovement: `costUsd` cambia de `Float?` a `Float @default(0)`, nuevo campo `stockAfter Float @default(0)`

### Backend (NestJS)
- **ProductsService.search()**: Incluye `isService` en query y response
- **CreateProductDto**: Nuevo campo `isService?: boolean`
- **CreatePurchaseOrderDto**: Nuevos campos `invoiceDate`, `currency` (USD/BS), `exchangeRate`, `surchargeUsd`, `surchargeDistribution` (PROPORTIONAL/EQUAL)
- **ReceivePurchaseOrderDto**: Nuevo campo `receivedDate?: string`
- **PurchaseOrdersService.create()**: Soporta moneda BS (convierte a USD dividiendo por tasa), calcula y distribuye recargos (proporcional o equitativo, excluyendo servicios)
- **PurchaseOrdersService.update()**: Misma logica de conversion y recargos que create
- **PurchaseOrdersService.findOne()**: Incluye isService, gananciaPct, gananciaMayorPct, ivaType, bregaApplies del producto
- **PurchaseOrdersService.findAll()**: Incluye isService en producto
- **PurchaseOrdersService.receive()**: Usa receivedDate, busca tasa para esa fecha, skip stock/movements para isService, calcula stockAfter (suma total entre almacenes), guarda receivedDate
- **PurchaseOrdersService.getSuggestedPrices()**: Nuevo endpoint — retorna comparacion de costos y precios sugeridos para items no-servicio
- **PurchaseOrdersService.updatePrices()**: Nuevo endpoint — actualiza ganancia% y recalcula precios por producto
- **PurchaseOrdersController**: Nuevos endpoints `GET :id/suggested-prices`, `PATCH :id/update-prices`
- **StockMovementsService**: Ordena ASC cuando filtra por productId (kardex), DESC para listado general

### Frontend (Next.js)
- **Nuevo producto** (`/catalog/products/new`): Toggle `isService` con descripcion explicativa
- **Detalle producto** (`/catalog/products/[code]`):
  - Info tab: toggle isService, badge SERVICIO en header
  - Movimientos tab (Kardex): nuevas columnas "Costo unit." y "Stock despues", colores verde/rojo para entradas/salidas, totales de pagina al pie
  - Precios tab: completamente rediseñada — editable con ganancia% ↔ precio bidireccional, formula inversa, boton "Guardar precios"
- **Nueva compra** (`/purchases/new`): Fecha factura, selector moneda USD/BS, tasa de cambio, conversion automatica, seccion de recargos (monto + distribucion), items muestran badge SERVICIO, recargo por item y costo final
- **Editar compra** (`/purchases/[id]/edit`): Reescrita con mismos campos que nueva compra, carga valores existentes
- **Detalle compra** (`/purchases/[id]`):
  - Info tab: muestra fecha factura, fecha recepcion, moneda, tasa, info de recargos, badges servicio
  - Recepciones tab: columna "Stock despues"
  - Modal recepcion rediseñado con dos tabs: "Confirmar recepcion" (almacen + fecha + items) y "Actualizar precios de venta" (tabla comparativa con ganancia%/precio editable bidireccional)
  - Dos botones: "Recibir sin actualizar precios" y "Aplicar precios y recibir"

## Sesion 37 — Movimientos manuales de caja con clave dinamica y gastos desde caja

### Migracion de base de datos
- `20260521100000_add_cash_movements_and_expense_payment`: Agrega enum `CashMovementType` (INCOME, EXPENSE), modelo `CashMovement` con relaciones a CashSession/User/Expense, agrega `MANUAL_CASH_MOVEMENT` a DynamicKeyPerm, agrega campos `cashSessionId`, `methodId`, `cashMovement` a Expense

### Schema
- CashMovement: nuevo modelo con id, cashSessionId, type, amountUsd, amountBs, exchangeRate, currency, reason, isManual, expenseId (unique), dynamicKeyId, createdById, createdAt
- Expense: nuevos campos opcionales `cashSessionId`, `methodId`, relacion `cashMovement`
- CashSession: nueva relacion `cashMovements[]` y `expenses[]`

### Backend (NestJS)
- **CashMovementsModule**: Nuevo modulo con controller, service y DTO
  - `GET /cash-movements?cashSessionId=`: Lista movimientos de una sesion
  - `POST /cash-movements`: Crea movimiento manual con validacion de clave dinamica (MANUAL_CASH_MOVEMENT), verificacion de sesion abierta, calculo dual USD/Bs
- **ExpensesService.create()**: Si se recibe `cashSessionId`, valida sesion abierta y crea CashMovement de tipo EXPENSE con `isManual=false` vinculado al gasto (transaccion Prisma)
- **CashRegistersService.getSessionSalesData()**: Ahora incluye movimientos de caja en el resumen: `cashMovements[]`, `movementsIncomeUsd/Bs`, `movementsExpenseUsd/Bs`, `salesTotalUsd/Bs` separado del `totalUsd/Bs` neto

### Frontend (Next.js)
- **Sesion de caja** (`/cash/[id]`):
  - Boton "Movimiento manual" en barra de acciones
  - Modal con selector Ingreso/Egreso, monto + moneda, razon, y campo de clave dinamica
  - Tabla de movimientos con badges de color: MANUAL (amarillo), GASTO (naranja)
  - Resumen actualizado: "Ventas del dia" separado de "Movimientos de caja" y "Balance neto"
- **Gastos** (`/expenses`):
  - Modal rediseñado con tabs: "Informacion" (campos existentes) y "Pago desde caja" (selector de sesion abierta + metodo de pago)
  - Al vincular gasto a caja, se crea movimiento de egreso automatico
- **Claves dinamicas** (`/settings/dynamic-keys`): Agregado label `MANUAL_CASH_MOVEMENT: 'Movimiento manual caja'`

## Sesion 36 — Consulta SENIAT automatica via proxy backend

### Backend (NestJS)
- **CustomersService.getSeniatCaptcha()**: Endpoint proxy que hace GET a SENIAT para obtener cookie de sesion, luego descarga la imagen del captcha con esa cookie. Almacena la cookie en un Map en memoria (auto-limpieza 5min). Retorna `{ sessionId, captchaBase64 }`.
- **CustomersService.lookupSeniat()**: Recibe sessionId + RIF + captcha, recupera la cookie almacenada, hace POST a SENIAT con los datos del formulario, parsea el HTML de respuesta con `parseSeniatHtml()`. Retorna datos estructurados (name, documentType, documentNumber).
- **CustomersController**: Nuevos endpoints `GET /customers/seniat-captcha` y `POST /customers/seniat-lookup`
- Usa modulo `http` de Node.js para las peticiones (SENIAT es HTTP, no HTTPS)
- Decodifica respuesta como latin1 (windows-1252) ya que SENIAT usa ese charset

### Frontend (Next.js)
- **SeniatModal** (`/components/seniat-modal.tsx`): Componente reutilizable con:
  - Campo RIF con pre-llenado desde el formulario padre
  - Imagen de captcha cargada via proxy backend
  - Boton de recarga de captcha
  - Busqueda que llama al backend y auto-llena el formulario padre con los datos
  - Manejo de errores con recarga automatica de captcha para reintentar
- **Nuevo cliente** (`/sales/customers/new`): Reemplazado popup SENIAT + polling localStorage por SeniatModal
- **Detalle cliente** (`/sales/customers/[id]`): Mismo cambio
- **POS** (`/sales/pos`): Mismo cambio — openSeniatFromPos() reemplazado por SeniatModal

### Eliminado
- Toda la logica de `window.open()` + `localStorage.setItem('seniat_result')` + `setInterval` polling que nunca funcionaba (problema de cross-origin entre SENIAT y localhost)

## Sesion 35 — Manejo de vuelto en pagos USD con cambio en Bs (Completada)

### Migracion de base de datos
- `20260521000000_add_change_management_to_payments`: Agrega `totalPaidUsd` y `changeBs` a Invoice, `changeAmountBs` y `changeMethodId` a Payment con relacion a PaymentMethod

### Schema
- Invoice: nuevos campos `totalPaidUsd Float @default(0)`, `changeBs Float @default(0)`
- Payment: nuevos campos `changeAmountBs Float @default(0)`, `changeMethodId String?`, relacion `changeMethod PaymentMethod?`
- PaymentMethod: nueva relacion `changePayments Payment[] @relation("ChangeMethod")`

### Backend (NestJS)
- **InvoicesService.pay()**: Calcula vuelto cuando pagos en divisas (isDivisa=true) exceden el total de la factura. changeUsd = totalPaidDivisaUsd - totalFactura, changeBs = changeUsd × tasa. Valida que changeMethodId sea proporcionado y no sea divisa. Guarda totalPaidUsd y changeBs en Invoice, changeAmountBs y changeMethodId en Payment. Omite ajuste de ultimo pago cuando hay sobrepago.
- **PayInvoiceDto**: Nuevo campo opcional `changeMethodId?: string`
- **InvoicesService.findOne()**: Include de payments actualizado para cargar relacion `changeMethod`
- **CashRegistersService.getSessionSalesData()**: Agrega tracking de vueltos (changeOutflows) con numero de factura, monto y metodo. Retorna `changeOutflows[]` y `totalChangeBs` en el summary de sesion.

### Frontend (Next.js)
- **POS** (`/sales/pos`):
  - Calculo en tiempo real de vuelto: totalPaidDivisaUsd vs grandTotalUsd
  - Seccion "Vuelto" con fondo amarillo mostrando: $X.XX × tasa Bs/$ = Bs X.XX
  - Selector de metodo de vuelto (solo metodos isDivisa=false)
  - Boton confirmar deshabilitado si hay vuelto y no se selecciono metodo
  - Envia changeMethodId al backend en el body del pago
- **Detalle factura** (`/sales/invoices/[id]`):
  - Si changeBs > 0, muestra barra amarilla en tab Pagos con "Total recibido USD" y "Vuelto dado: Bs X.XX (metodo)"
  - Interfaces actualizadas con totalPaidUsd, changeBs, changeAmountBs, changeMethod
- **Arqueo de caja** (`/cash/[id]`):
  - Seccion "Vueltos (egresos)" en el sidebar de resumen de sesion
  - Lista cada vuelto con numero de factura y monto negativo en Bs
  - Total de vueltos al final de la seccion

## Sesion 34 — Integración fiscal directa por Web Serial (Completada)

### Mejoras en apps/web/src/lib/fiscal-printer.ts
- **MEJORA 1 — Leer S1 directo del puerto serial:** Nueva función `readStatusS1()` lee el número fiscal, serial de máquina y RIF directamente del puerto serial después de imprimir, eliminando la dependencia de `C:/IntTFHKA/Status.txt`
- **MEJORA 2 — Detectar modelo con SV:** Nueva función `detectPrinterModel()` identifica automáticamente el modelo de impresora (HKA80, HKA112, SRP-350, etc.) y su familia (A o B) al conectar
- **MEJORA 3 — Validar LRC:** Nueva función `validateLRC()` verifica la integridad de todas las tramas recibidas, con reintento automático (NAK + retry) en caso de corrupción
- **MEJORA 4 — Polling con ENQ:** Nueva función `waitForReady()` verifica que la impresora esté lista antes de cada operación, con detección de errores (sin papel, error mecánico, memoria llena)
- **MEJORA 5 — Detección de navegador:** Nueva función `isFiscalPrinterSupported()` verifica Web Serial API y contexto seguro (HTTPS/localhost)
- Nueva clase `SerialIO` con buffer para lectura robusta de bytes fragmentados del puerto serial
- Nueva función `sendReadCommand()` implementa flujo tipo 2 (comando de lectura simple) del protocolo The Factory
- `sendToFiscalPrinter()` ahora retorna `FiscalStatusResult | null` con los datos fiscales leídos del S1

### Integración en frontend
- **POS** (`/sales/pos`): 2 puntos de integración actualizados — ya no llaman a `readFiscalStatus()` del trinity-agent, usan directamente el retorno de `sendToFiscalPrinter(commands, comPort, true)`
- **Notas de crédito** (`/credit-debit-notes/[id]`): 2 puntos de integración actualizados — mismo cambio
- `trinity-agent.ts`: eliminada la función `readFiscalStatus()` — solo queda `isAgentRunning()` y `printTicket()` para tickets térmicos

### Limpieza del agent
- `apps/agent/src/fiscal.ts`: eliminada la lógica de lectura de `Status.txt`
- `apps/agent/src/server.ts`: eliminado endpoint `GET /status`, eliminada importación de `readFiscalStatus`, versión actualizada a 1.1.0
- `apps/agent/src/config.ts`: eliminados campos `fiscalEnabled` y `fiscalStatusPath` del tipo `AgentConfig`
- `apps/agent/config.json`: eliminados campos `fiscalEnabled` y `fiscalStatusPath`
- `apps/agent/README.md`: actualizado para reflejar que la comunicación fiscal es via Web Serial

## Sesion 33 — Cliente por defecto, notas en recibos y saldo a favor (Completada)

### Migracion de base de datos
- `20260516250000_add_missing_tables`: Crea tablas faltantes (CreditDebitNote, CreditDebitNoteItem, PrintArea, PrintJob, PriceAdjustmentLog) que existian via db push pero sin migracion
- `20260517200000_add_default_customer_config`: Agrega `isDefault` a Customer y `defaultCustomerId` a CompanyConfig

### Schema
- Customer: nuevo campo `isDefault Boolean @default(false)`
- CompanyConfig: nuevo campo `defaultCustomerId String?`

### Backend (NestJS)
- **InvoicesService.create()**: Auto-asigna `defaultCustomerId` de CompanyConfig cuando no se proporciona cliente
- **InvoicesService.pay()**: Soporte para metodo `pm_saldo_favor` — consume NCV (notas de credito venta) no aplicadas del cliente, marcando `appliedAt`
- **CustomersService.getCreditBalance()**: Nuevo metodo que calcula saldo a favor del cliente basado en NCV POSTED sin aplicar
- **CustomersController**: Nuevo endpoint `GET /customers/:id/credit-balance`
- **UpdateCompanyConfigDto**: Nuevo campo `defaultCustomerId?: string | null`

### Frontend (Next.js)
- **Config page** (`/config`):
  - Nueva seccion "Cliente por defecto" con combobox de busqueda
  - Muestra cliente seleccionado con badge verde
  - Busqueda con debounce y dropdown de resultados
  - Guarda `defaultCustomerId` en CompanyConfig
- **Receipts** (`/receipts/new`):
  - Fix: NCV/NDV ahora aparecen en documentos pendientes al crear recibo
  - Merge de `json.notes` con `json.receivables` en fetchPendingDocs
  - Correccion de logica de signo para notas (NCV=-1, NDV=+1)
  - Inclusion de `creditDebitNoteId` en payload de creacion
- **POS** (`/sales/pos`):
  - Fetch automatico de saldo a favor al seleccionar cliente
  - Badge verde junto al nombre del cliente mostrando saldo disponible
  - Banner en modal de pago con boton "Usar saldo" que agrega pago tipo `pm_saldo_favor`
  - Monto auto-calculado como minimo entre saldo y monto pendiente

### Seed
- Nuevo cliente por defecto: `***CLIENTE FINAL***` (isDefault: true)
- CompanyConfig actualizado con `defaultCustomerId`
- Nuevo metodo de pago: "Saldo a Favor" (id: `pm_saldo_favor`, sortOrder: 99)

## Sesion 32 — Sistema de Claves Dinamicas de Autorizacion (Completada)

### Migracion de base de datos
- Nuevo enum: `DynamicKeyPerm` (13 permisos: DELETE_CREDIT_NOTE_SALE, DELETE_DEBIT_NOTE_SALE, DELETE_CREDIT_NOTE_PURCHASE, DELETE_DEBIT_NOTE_PURCHASE, DELETE_RECEIPT_COLLECTION, DELETE_RECEIPT_PAYMENT, DELETE_EXPENSE, MODIFY_PRODUCT_PRICE, CANCEL_CASH_SESSION, CHANGE_EXCHANGE_RATE, MANUAL_STOCK_ADJUSTMENT, GIVE_DISCOUNT, ALLOW_CREDIT_INVOICE)
- Nuevos modelos: `DynamicKey`, `DynamicKeyPermission`, `DynamicKeyLog`
- DynamicKey: name, keyHash (bcrypt), isActive, relacion con User
- DynamicKeyPermission: dynamicKeyId + permission (DynamicKeyPerm), unique constraint
- DynamicKeyLog: dynamicKeyId, permission, action, entityType, entityId, createdAt
- Relacion: User → dynamicKeys
- Migracion: `add_dynamic_keys_system`

### Backend (NestJS)
- Nuevo modulo: `DynamicKeysModule` con controller, service, DTOs
- DTOs: CreateDynamicKeyDto, UpdateDynamicKeyDto, ValidateKeyDto
- Endpoints (solo ADMIN excepto validate):
  - `GET /dynamic-keys` — lista claves con permisos, logCount, createdBy (sin hash)
  - `GET /dynamic-keys/:id/logs` — historial de uso con filtros from/to, paginacion
  - `POST /dynamic-keys` — crear clave (hashea con bcrypt, crea permisos en transaccion)
  - `PATCH /dynamic-keys/:id` — editar nombre, permisos, clave opcional (transaccion: borra permisos viejos + recrea)
  - `PATCH /dynamic-keys/:id/toggle-active` — activar/desactivar
  - `DELETE /dynamic-keys/:id` — eliminar clave
  - `POST /dynamic-keys/validate` — validar clave (abierto a autenticados): itera claves activas, bcrypt.compare, verifica permiso, crea log, retorna { authorized, keyName } o 401
- Registrado en AppModule

### Frontend (Next.js)
- Componente reutilizable: `DynamicKeyModal` (apps/web/src/components/dynamic-key-modal.tsx)
  - Props: isOpen, onClose, onAuthorized, permission, title, description, entityType, entityId, action
  - Campo password con toggle mostrar/ocultar, autoFocus
  - Llama POST /dynamic-keys/validate, ejecuta onAuthorized() si autorizado
  - Muestra error y limpia campo si falla
- Pagina `/settings/dynamic-keys` — Gestion de claves:
  - Tabla: Nombre, Permisos (badges), Estado (Activa/Inactiva), Creada por, Usos, Acciones
  - Acciones: Editar, Activar/Desactivar, Ver logs, Eliminar
  - Modal crear/editar: nombre, clave (password, opcional en edicion), grid checkboxes permisos en espanol
- Pagina `/settings/dynamic-keys/[id]/logs` — Historial de uso:
  - Filtros: rango de fechas
  - Tabla: Fecha, Permiso usado, Accion, Tipo registro, ID registro
  - Paginacion 20 por pagina
- Sidebar: nueva entrada "Claves de autorizacion" (KeyRound) bajo CONFIGURACION
- Integracion del modal en acciones protegidas:
  - `/credit-debit-notes/[id]`: boton "Anular" abre DynamicKeyModal con permiso segun tipo (NCV→DELETE_CREDIT_NOTE_SALE, NDV→DELETE_DEBIT_NOTE_SALE, NCC→DELETE_CREDIT_NOTE_PURCHASE, NDC→DELETE_DEBIT_NOTE_PURCHASE)
  - `/receipts/[id]`: boton "Cancelar" abre DynamicKeyModal con DELETE_RECEIPT_COLLECTION o DELETE_RECEIPT_PAYMENT segun tipo
  - `/expenses`: boton "Eliminar" abre DynamicKeyModal con DELETE_EXPENSE

## Sesion 31 — Separar tipo de pago del estado en facturas (Completada)

### Migracion de base de datos
- Nuevo enum: `InvoicePaymentType` (CASH, CREDIT)
- Nuevo campo: `Invoice.paymentType` con default CASH
- Enum `InvoiceStatus` actualizado: eliminados DRAFT, PARTIAL, CREDIT; renombrado PARTIALLY_RETURNED a PARTIAL_RETURN
- Estados finales: PENDING, PAID, PARTIAL_RETURN, RETURNED, CANCELLED
- Migracion de datos existentes:
  - CREDIT → PAID + paymentType=CREDIT
  - DRAFT → PENDING
  - PARTIALLY_RETURNED → PARTIAL_RETURN
  - PARTIAL → PENDING
- Migracion: `separate_invoice_payment_type_from_status`

### Backend (NestJS)
- `InvoicesService`:
  - `create()`: siempre status=PENDING (eliminado DRAFT)
  - `pay()`: status=PAID + paymentType=CASH/CREDIT (ya no usa status=CREDIT)
  - `cancel()`: valida solo PENDING (eliminado DRAFT)
  - `retake()`, `updateItems()`, `delete()`: valida solo PENDING
  - `findAll()`: nuevo filtro `?paymentType=`
  - `findPending()`: solo filtra PENDING
- `InvoicesController`: nuevo query param `paymentType`
- `CreditDebitNotesService`:
  - NCV MANUAL y NDV: valida `paymentType=CREDIT` en vez de `status=CREDIT`
  - NCV MERCHANDISE: permite PAID y PARTIAL_RETURN
  - Post: actualiza a RETURNED o PARTIAL_RETURN
- `CashRegistersService`: filtros cambiados de `{ in: ['PAID','CREDIT'] }` a `'PAID'`
- `FiscalService`: libro de ventas filtra `status='PAID'`, incluye `tipoPago` en response
- `CustomersService`: filtro de facturas activas actualizado
- `QuotationsService`: conversion a factura siempre status=PENDING

### Frontend (Next.js)
- `/sales/invoices` (lista):
  - Nuevos STATUS_COLORS/LABELS: PENDING=amarillo, PAID=verde, PARTIAL_RETURN=naranja, RETURNED=rojo, CANCELLED=gris
  - Nuevo badge de tipo de pago separado: CASH=azul "Contado", CREDIT=morado "Credito"
  - Ambos badges mostrados juntos en tabla
  - Nuevo filtro dropdown "Tipo de pago" (CASH/CREDIT) separado del filtro de estado
- `/sales/invoices/[id]` (detalle):
  - Badges de estado y tipo de pago separados en header
  - Botones actualizados:
    - "Devolver factura" → status=PAID + paymentType=CASH
    - "Devolver mercancia" → status=PAID + paymentType=CREDIT
    - "Nota de credito" → paymentType=CREDIT
    - "Nota de debito" → paymentType=CREDIT
- `/sales/customers/[id]`: badges actualizados con nuevos estados
- `/fiscal/libro-ventas`: nueva columna "Tipo" (Contado/Credito) en tabla y PDF

## Sesion 30 — Modulo de Programacion de Pagos (Completada)

### Migracion de base de datos
- Nuevos modelos: `PaymentSchedule`, `PaymentScheduleItem`
- Nuevo enum: `PaymentScheduleStatus` (DRAFT, APPROVED, EXECUTED, CANCELLED)
- Campo `budgetCurrency` para seleccion USD/Bs del presupuesto
- Relaciones: User → paymentSchedules, Payable → paymentScheduleItems, CreditDebitNote → paymentScheduleItems
- Migracion: `add_payment_schedule_module`

### Backend (NestJS)
- Nuevo modulo: `PaymentSchedulesModule` con controller, service, PDF service
- Endpoints:
  - `GET /payment-schedules` — lista con filtros (status, from, to, search, page, limit)
  - `GET /payment-schedules/:id` — detalle con items agrupados por proveedor
  - `POST /payment-schedules` — crear programacion (numeracion PSC-0001, tasa del dia, presupuesto USD/Bs)
  - `POST /payment-schedules/:id/items` — agregar CxP o NDC a la programacion
  - `DELETE /payment-schedules/:id/items/:itemId` — eliminar item (solo DRAFT/APPROVED)
  - `PATCH /payment-schedules/:id/items/:itemId` — editar monto planificado
  - `PATCH /payment-schedules/:id/status` — cambiar estado (DRAFT→APPROVED→EXECUTED, solo ADMIN/SUPERVISOR)
  - `GET /payment-schedules/:id/pdf` — generar PDF A4 agrupado por proveedor
  - `GET /payment-schedules/pending-payables` — documentos disponibles (CxP PENDING/PARTIAL + NDC POSTED sin aplicar)
- Validaciones: monto no excede saldo, documento no duplicado, transiciones de estado validas
- Recalculo automatico de totales USD/Bs al agregar/editar/eliminar items
- Presupuesto en USD o Bs con conversion automatica usando tasa del dia

### Frontend (Next.js)
- Nueva entrada en sidebar bajo CxP: "Programacion de pagos" → /payment-schedules
- Pagina `/payment-schedules` — Lista:
  - Tabla: Numero, Titulo, Total USD, Total Bs, Presupuesto, Estado (badge coloreado), Creado por, Fecha, Items
  - Filtros: estado, busqueda por numero/titulo
  - Paginacion, click en fila navega al detalle
- Pagina `/payment-schedules/new` — Crear:
  - Campo titulo, presupuesto con toggle USD/Bs y conversion automatica, notas
  - Muestra tasa del dia y equivalente en la otra moneda
- Pagina `/payment-schedules/[id]` — Detalle:
  - Header: numero, titulo, estado badge, botones segun estado (Aprobar, Ejecutar, Cancelar, PDF)
  - Panel informativo: fecha, tasa, creador, cantidad de documentos
  - Panel resumen: presupuesto (moneda elegida + equivalente), total a pagar, diferencia con alerta roja si excedido
  - Documentos agrupados por proveedor con subtotales
  - Cada item muestra tipo (CxP/NDC), referencia, vencimiento, saldo, monto a pagar USD/Bs
  - Edicion inline del monto a pagar por item
  - Filas vencidas con fondo rojo, items pagados con fondo verde
  - Panel colapsable "Agregar documentos" con filtros (proveedor, fecha vencimiento, busqueda)
  - Documentos disponibles con campo monto editable pre-llenado con saldo pendiente

### PDF (PDFKit)
- Formato A4 con header empresa, titulo "PROGRAMACION DE PAGOS", numero, fecha, tasa
- Seccion presupuesto vs total con diferencia
- Items agrupados por proveedor con tabla: referencia, tipo, vencimiento, saldo, monto USD, monto Bs
- Subtotal por proveedor, gran total USD y Bs al final
- Footer con creador y datos empresa

### Permisos
- Modulo `payment-schedules` agregado a VALID_MODULES
- Defaults: ADMIN (*), SUPERVISOR, BUYER, ACCOUNTANT tienen acceso
- Middleware de ruta: /payment-schedules → permission 'payment-schedules'
- Pagina role-permissions: nuevo item en "Acceso a Modulos"

## Sesion 29 — Modulo de Control de Gastos (Completada)

### Migracion de base de datos
- Nuevos modelos: `ExpenseCategory`, `Expense`
- Nuevo valor en `PermissionKey`: `MANAGE_EXPENSES`
- Relacion `expenses Expense[]` en User
- Migracion: `add_expenses_module`
- 10 categorias predefinidas seeded via migracion (isDefault=true)

### Backend (NestJS)
- Nuevo modulo: `ExpensesModule` con controller y service
- Endpoints de categorias:
  - `GET /expense-categories` — todas las categorias
  - `GET /expense-categories/active` — solo activas
  - `POST /expense-categories` — crear (solo ADMIN)
  - `PATCH /expense-categories/:id` — editar (solo ADMIN)
  - `PATCH /expense-categories/:id/toggle-active` — activar/desactivar (solo ADMIN)
- Endpoints de gastos:
  - `GET /expenses` — lista con filtros (categoryId, from, to, search, page, limit), ordenado por date DESC
  - `GET /expenses/summary?from&to` — resumen con totalUsd, totalBs, byCategory, byMonth
  - `GET /expenses/:id` — detalle
  - `POST /expenses` — crear (requiere MANAGE_EXPENSES). Calcula Bs o USD automaticamente con tasa del dia
  - `PATCH /expenses/:id` — editar (creador o ADMIN)
  - `DELETE /expenses/:id` — eliminar (solo ADMIN)
- `VALID_MODULES` actualizado con 'expenses' y 'MANAGE_EXPENSES'
- Defaults: ADMIN (*), SUPERVISOR: expenses + MANAGE_EXPENSES

### Frontend (Next.js)
- Nueva seccion en sidebar: GASTOS (icono Wallet) con items Gastos y Categorias
- Pagina `/expenses`:
  - 3 tarjetas resumen (Total USD rojo, Total Bs rojo, Cantidad gris)
  - Filtros: categoria, rango de fechas (default mes actual), busqueda por descripcion/referencia
  - Tabla: Fecha, Categoria (badge), Descripcion, Referencia, USD, Bs, Registrado por, Acciones
  - Boton "+ Registrar gasto" (solo con permiso MANAGE_EXPENSES)
  - Modal crear/editar con conversion automatica USD<>Bs usando tasa del dia
  - Grafico de barras horizontal por categoria (recharts) mostrando total USD del periodo
- Pagina `/expenses/categories`:
  - Solo visible para ADMIN
  - Tabla: Nombre, Descripcion, Predefinida (badge), Estado, Acciones
  - Toggle activar/desactivar, Editar
  - Modal crear/editar categoria
- Pagina `/settings/role-permissions`: nuevo grupo "Administracion" con MANAGE_EXPENSES
- Modulo 'expenses' agregado al grupo "Acceso a Modulos"

### Dependencias
- `recharts` agregado a apps/web

## Sesion 28b — Notas de Credito/Debito como Documentos Independientes (Completada)

### Cambio de arquitectura
- Las notas de credito/debito ya NO modifican CxC/CxP automaticamente al confirmarse
- Son documentos independientes que se aplican a traves del recibo de cobro/pago
- Al confirmar (post): solo hacen movimientos de inventario (RETURN_IN/RETURN_OUT) y cambian status a POSTED

### Schema
- Nuevos valores en `ReceiptItemType`: CREDIT_NOTE, DEBIT_NOTE
- Campo `creditDebitNoteId` en ReceiptItem (relacion con CreditDebitNote)
- Campo `appliedAt DateTime?` en CreditDebitNote (marca cuando fue aplicada en un recibo)
- Migracion: `fix_credit_debit_notes_receipt_integration`

### Backend
- `CreditDebitNotesService.post()`: eliminada toda logica de CxC/CxP (Receivable/Payable)
- `ReceiptsService.getPendingDocuments()`:
  - Para clientes: retorna notas NCV (sign -1) y NDV (sign +1) como documentos seleccionables
  - Para proveedores: retorna notas NCC (sign -1) y NDC (sign +1) como documentos seleccionables
  - Solo notas con status POSTED y appliedAt null
- `ReceiptsService.create()`: acepta items con creditDebitNoteId
- `ReceiptsService.post()`: marca notas como aplicadas (appliedAt = now)
- `CreateReceiptDto`: campo creditDebitNoteId en ReceiptItemDto

## Sesion 28 — Permisos Granulares para Notas y Devoluciones + Logo + Ticket POS (Completada)

### Permisos granulares para notas de credito/debito
- Nuevos valores en `PermissionKey` enum: RETURN_INVOICE, CREDIT_NOTE_SALE, DEBIT_NOTE_SALE, RETURN_PURCHASE, CREDIT_NOTE_PURCHASE, DEBIT_NOTE_PURCHASE
- Migracion: `add_credit_debit_note_permissions`
- Permisos por defecto en `role-permissions.ts`: ADMIN/SUPERVISOR todos, CASHIER/SELLER solo RETURN_INVOICE, BUYER: RETURN_PURCHASE + notas compra, WAREHOUSE: RETURN_PURCHASE, ACCOUNTANT: todos
- VALID_MODULES actualizado en `role-permissions.service.ts`
- Pagina `/settings/role-permissions`: nuevo grupo visual "Notas y Devoluciones"

### Factura de venta — botones corregidos
- Eliminado boton "Anular" (las facturas no se anulan)
- Status PAID: solo muestra "Devolver factura" (permiso RETURN_INVOICE) → navega a `/credit-debit-notes/new?type=NCV&origin=MERCHANDISE&invoiceId=x`
- Status CREDIT: muestra "Devolver mercancia" (RETURN_INVOICE), "Nota de credito" (CREDIT_NOTE_SALE, origin=MANUAL), "Nota de debito" (DEBIT_NOTE_SALE, origin=MANUAL)
- Permisos verificados via fetch `/api/auth/me`

### Orden de compra — botones corregidos
- Status RECEIVED: "Devolver mercancia" (RETURN_PURCHASE), "Nota de credito" (CREDIT_NOTE_PURCHASE, origin=MANUAL), "Nota de debito" (DEBIT_NOTE_PURCHASE, origin=MANUAL)

### Pagina crear nota — query param origin
- Lee `origin` de la URL: si MERCHANDISE solo muestra tab devolucion, si MANUAL solo muestra tab ajuste manual
- Sin origin: muestra ambos tabs (acceso directo desde menu)
- NDV/NDC siempre forzados a MANUAL

### Validacion backend
- `CreditDebitNotesService.create()`: NCV con origin=MANUAL solo aplica a facturas CREDIT
- NDV solo aplica a facturas CREDIT
- NCV con origin=MERCHANDISE aplica a PAID y CREDIT

### Logo de empresa en reportes PDF
- Campo `logo String? @db.Text` en CompanyConfig (base64)
- UI de upload en `/config` con preview, limite 500KB
- 4 PDF services (factura, cotizacion, recibo, notas) muestran solo logo sin texto cuando existe

### Ticket POS 80mm
- Precios incluyen IVA, no se muestra desglose IVA/IGTF al cliente
- IGTF solo se aplica cuando `cashRegister.isFiscal === true`

### Body parser
- Aumentado limite a 2MB en main.ts via NestExpressApplication.useBodyParser()

## Sesion 27 — Notas de Crédito y Débito (Completada)

### Migracion de base de datos
- Nuevos enums: `NoteType` (NCV, NDV, NCC, NDC), `NoteOrigin` (MERCHANDISE, MANUAL), `NoteStatus` (DRAFT, POSTED, CANCELLED)
- Agregado `RETURN_IN`, `RETURN_OUT` a `MovementType`
- Nuevo modelo `CreditDebitNote`: numero, tipo, origen, status, factura/OC vinculada, subtotales/IVA/total en USD y Bs, tasa, monto manual o porcentaje
- Nuevo modelo `CreditDebitNoteItem`: producto, cantidad, precios unitarios, IVA, totales
- Relaciones: `creditDebitNotes` en Invoice, PurchaseOrder y CashRegister

### Backend (NestJS)
- Nuevo modulo `CreditDebitNotesModule` con endpoints:
  - `GET /credit-debit-notes` — lista con filtros: type, status, invoiceId, purchaseOrderId, search, from, to, page, limit
  - `GET /credit-debit-notes/:id` — detalle con items y documento vinculado
  - `POST /credit-debit-notes` — crear nota en DRAFT:
    - MERCHANDISE: valida items originales, calcula precios sin IVA, IVA, totales
    - MANUAL: monto fijo o porcentaje del documento padre, IVA proporcional
    - Genera correlativo: NCV-0001, NDV-0001, NCC-0001, NDC-0001
  - `POST /credit-debit-notes/:id/post` — confirmar nota (transaccion):
    - NCV: RETURN_IN inventario + reduce CxC
    - NDV: crea nueva CxC al cliente
    - NCC: RETURN_OUT inventario + reduce CxP
    - NDC: crea nueva CxP al proveedor
  - `PATCH /credit-debit-notes/:id/cancel` — anular nota DRAFT
  - `GET /credit-debit-notes/:id/pdf` — PDF con PDFKit
- DTOs: CreateNoteDto (type, origin, items, manualAmountUsd, manualPct), QueryNotesDto

### Frontend (Next.js)
- Sidebar: "Notas Cr/Db" en seccion VENTAS con icono FileX2
- `/credit-debit-notes` — lista con filtros tipo, estado, fecha, busqueda por numero, paginacion
- `/credit-debit-notes/new?type=NCV&invoiceId=xxx` — crear nota:
  - Muestra datos del documento origen (factura/OC)
  - Tab "Devolucion de mercancia": tabla items con cantidad editable, totales en tiempo real
  - Tab "Ajuste manual": monto fijo o porcentaje con calculo automatico
  - Resumen con subtotal, IVA, total USD/Bs
  - Botones: "Guardar borrador" y "Crear y confirmar"
- `/credit-debit-notes/[id]` — detalle:
  - Tab "Informacion General": tipo, origen, documento vinculado, items o detalle manual, totales
  - Tab "Efectos contables": muestra efectos en inventario y CxC/CxP segun tipo
  - Botones: Confirmar (DRAFT), Anular (DRAFT), Imprimir PDF (POSTED)
- Factura detalle (`/sales/invoices/[id]`): botones "Nota de credito"/"Nota de debito" + tab "Notas Cr/Db"
- OC detalle (`/purchases/[id]`): botones "Nota de credito"/"Nota de debito" + tab "Notas Cr/Db"

### Pendientes para futuras sesiones
- Validacion IGTF: si NCV y factura tiene IGTF, total debe == factura.totalUsd (solo reversal completo)
- Fiscal: enviar a impresora fiscal al confirmar
- Acumular notas: validar que suma de notas previas + nueva no exceda total del documento

## Sesion 26 — Recibos de Cobro y Pago con Diferencial Cambiario (Completada)

### Migracion de base de datos
- Nuevos enums: `ReceiptType` (COLLECTION, PAYMENT), `ReceiptStatus` (DRAFT, POSTED, CANCELLED), `ReceiptItemType` (RECEIVABLE, PAYABLE, DIFFERENTIAL)
- Nuevo modelo `Receipt`: numero, tipo, cliente/proveedor, totales USD/Bs historico/Bs hoy, tasa del dia, diferencial cambiario, items, pagos
- Nuevo modelo `ReceiptItem`: tipo documento (CxC/CxP/Diferencial), montos USD y Bs, signo (+1/-1)
- Nuevo modelo `ReceiptPayment`: metodo de pago, montos USD/Bs, referencia
- Relaciones agregadas: `receiptItems` en Receivable y Payable, `receipts` en Customer y Supplier, `receiptPayments` en PaymentMethod
- Migracion: `20260516000000_add_receipts_module`

### Backend (NestJS)
- Nuevo modulo `ReceiptsModule` con endpoints:
  - `GET /receipts` — lista con filtros: type, status, customerId, supplierId, from, to, page, limit
  - `GET /receipts/pending-documents?type&entityId` — documentos pendientes (CxC o CxP) de un cliente/proveedor
  - `GET /receipts/:id` — detalle completo con items, pagos, cliente/proveedor
  - `POST /receipts` — crear recibo en borrador:
    - Obtiene tasa del dia (error si no existe)
    - Por cada item: calcula amountBsHistoric (proporcional al original) y amountBsToday (USD x tasa hoy)
    - Calcula totales y diferencial cambiario (totalBsToday - totalBsHistoric)
    - Si diferencial != 0 → crea item adicional tipo DIFFERENTIAL
    - Genera numero correlativo: RCB-XXXX (cobro) o RPG-XXXX (pago)
  - `POST /receipts/:id/post` — confirmar y procesar recibo:
    - Valida que suma de pagos >= saldo neto
    - Por cada item RECEIVABLE → crea ReceivablePayment y actualiza estado
    - Por cada item PAYABLE → crea PayablePayment y actualiza estado
    - Items DIFFERENTIAL no generan movimiento en CxC/CxP
    - Registra pagos del recibo, cambia status a POSTED
    - Todo en transaccion Prisma
  - `PATCH /receipts/:id/cancel` — cancelar recibo DRAFT unicamente

### Frontend (Next.js)
- Sidebar: "Recibos de cobro" bajo CxC, "Recibos de pago" bajo CxP
- `/receipts/collection` — lista recibos de cobro con filtros, paginacion
- `/receipts/payment` — lista recibos de pago con filtros, paginacion
- `/receipts/new?type=COLLECTION|PAYMENT` — crear recibo:
  - Seccion 1: selector de cliente/proveedor con busqueda
  - Seccion 2: dos listas lado a lado (pendientes ← → seleccionados)
    - CxC con fondo verde, CxP con fondo rojo
    - Monto editable para abonos parciales
    - Columna "Bs a tasa hoy" en seleccionados
  - Seccion 3: resumen con totales USD, Bs historico, tasa, Bs hoy, diferencial cambiario
    - Indicador "SE COBRA" (verde) o "SE PAGA" (rojo)
    - Botones "Guardar borrador" y "Procesar recibo"
  - Modal de cobro/pago: multiples metodos, monto pre-llenado, referencia
- `/receipts/[id]` — detalle con tabs:
  - Tab "Informacion General": datos recibo, tabla documentos (con fila diferencial en amarillo), totales
  - Tab "Pagos registrados": tabla metodos de pago usados
  - Botones: Procesar (DRAFT), Cancelar (DRAFT)

## Sesion 25 — Rediseno modulo de cajas con sesiones compartidas/exclusivas (Completada)

### Migracion de base de datos
- Agregado campo `isShared` a CashRegister (Boolean, default false)
- Split de balances en CashSession: `openingBalance` → `openingBalanceUsd` + `openingBalanceBs`, `closingBalance` → `closingBalanceUsd` + `closingBalanceBs`
- Migracion SQL preserva datos existentes (copia openingBalance a openingBalanceUsd, etc.)

### Backend (NestJS)
- Rediseño completo de CashRegistersModule:
  - `GET /cash-registers` — lista todas las cajas con sesion activa
  - `GET /cash-registers/available` — cajas disponibles para el usuario (propias + compartidas abiertas)
  - `GET /cash-registers/:id` — detalle de caja con sesion activa
  - `POST /cash-registers` — crear caja (ADMIN)
  - `PATCH /cash-registers/:id` — editar caja con isShared (ADMIN)
  - `PATCH /cash-registers/:id/toggle-active` — activar/desactivar
  - `POST /cash-registers/:id/open` — abrir sesion con balanceUsd y balanceBs
  - `POST /cash-sessions/:id/close` — cerrar sesion con conteo fisico USD y Bs
  - `GET /cash-sessions/:id/summary` — resumen detallado con diferencias USD/Bs
  - `GET /cash-registers/:id/sessions` — historial de sesiones de una caja
  - `GET /cash-sessions` — historial global con filtros (caja, usuario, estado, rango fechas)
  - `GET /cash-sessions/:id/payments` — pagos de una sesion con paginacion 20/pagina y filtro por metodo
- Una caja solo puede tener UNA sesion OPEN a la vez
- DTOs actualizados: OpenSessionDto (balanceUsd, balanceBs), CloseSessionDto (balanceUsd, balanceBs), CreateCashRegisterDto (isShared)

### Frontend (Next.js)
- `/cash` — Lista de cajas en tabla: nombre, codigo, tipo (Fiscal/Normal), compartida (Si/No), estado (Abierta/Cerrada), abierta por, hora apertura. Click navega a detalle. Boton abrir caja con modal USD/Bs.
- `/cash/[id]` — Detalle de caja con tabs:
  - Tab "Sesion actual": layout 2 columnas (30% resumen fondos/totales/metodos + 70% tabla pagos paginada con filtro por metodo). Botones Reporte X/Z (solo fiscal), Cerrar caja.
  - Tab "Historial de cierres": tabla de sesiones pasadas, click abre modal con detalle completo.
  - Modal cerrar caja: resumen ventas, campos conteo fisico USD/Bs, diferencia automatica (verde/rojo), notas.
- `/cash/sessions` — Historial global con filtros: caja, estado, rango de fechas.
- POS: selector de caja usa endpoint `/available` (solo cajas propias + compartidas). SELLERs no ven selector ni boton cobrar. Si no hay cajas disponibles muestra boton "Ir a cajas".
- Sidebar: seccion CAJA con items "Cajas" y "Sesiones".

## Sesion 24 — Migracion metodos de pago de enum a tabla dinamica (Completada)

### Migracion de base de datos
- Eliminado enum `PaymentMethod` de Prisma, reemplazado por modelo `PaymentMethod` (tabla)
- Modelo soporta jerarquia padre/hijo (grupos y variantes): ej. "Punto de Venta" > "PDV Banesco", "PDV Mercantil"
- Campos: `name`, `isDivisa`, `createsReceivable`, `isActive`, `sortOrder`, `fiscalCode`, `parentId`
- Migracion SQL: convierte columnas enum a FK `methodId` en Payment, ReceivablePayment, PayablePayment preservando datos existentes
- Eliminado modelo `FiscalPaymentMethod` (reemplazado por campo `fiscalCode` en PaymentMethod)
- Seed actualizado con metodos por defecto y variantes iniciales (PDV Banesco/Mercantil/Provincial, PM Banesco/Mercantil)

### Backend (NestJS)
- Nuevo modulo `PaymentMethodsModule` con CRUD completo:
  - `GET /payment-methods` — lista padres con hijos anidados
  - `GET /payment-methods/flat` — lista plana de metodos seleccionables (hojas activas)
  - `POST /payment-methods` — crear (ADMIN)
  - `PATCH /payment-methods/:id` — editar (ADMIN)
  - `PATCH /payment-methods/:id/toggle-active` — activar/desactivar (ADMIN)
  - `DELETE /payment-methods/:id` — eliminar si no tiene pagos ni hijos activos (ADMIN)
- `InvoicesService.pay()`: IGTF ahora usa `paymentMethod.isDivisa` en vez de lista hardcodeada; CxC usa `paymentMethod.createsReceivable`; pagos usan `methodId`
- `ReceivablesService` y `PayablesService`: pagos usan `methodId`, incluyen relacion `method` en queries
- `CashRegistersService`: resumen de sesion agrupa por `method.name` (dinamico)
- `InvoicePdfService`: labels de metodos vienen de relacion `payment.method.name`
- Eliminado modulo `FiscalPaymentMethodsModule` (redundante)

### Frontend (Next.js)
- POS — modal de cobro rediseñado:
  - Metodos de pago cargados desde API (`GET /payment-methods`)
  - Padres sin hijos: boton directo
  - Padres con hijos: desplegable con submenu de variantes
  - `isDivisa` determina campo principal (USD vs Bs) y calculo IGTF
  - Envio de pagos usa `methodId` en vez de enum
- Eliminados TODOS los diccionarios hardcodeados `PAYMENT_LABELS`/`METHOD_LABELS` de:
  - `sales/pos/page.tsx`, `sales/invoices/[id]/page.tsx`
  - `receivables/page.tsx`, `receivables/[id]/page.tsx`, `receivables/platforms/page.tsx`
  - `payables/page.tsx`, `payables/[id]/page.tsx`
  - `cash/sessions/page.tsx`
  - `lib/print-receipt.ts`, `lib/fiscal-printer.ts`
- Dropdowns de metodo de pago en CxC y CxP ahora cargan desde API (`/payment-methods/flat`)
- Nueva pagina `/settings/payment-methods` (solo ADMIN):
  - Lista metodos padres con hijos anidados (estilo arbol)
  - Badges: Divisa/Bolivares, Genera CxC, Codigo Fiscal
  - Acciones: crear, editar, activar/desactivar, eliminar, agregar variante
  - Modal de creacion/edicion con todos los campos
- `fiscal-printer.ts`: obtiene `fiscalCode` de `payment.method.fiscalCode` (relacion) — codigo de impresion NO modificado
- `print-receipt.ts`: obtiene nombre de `payment.method.name` y moneda de `payment.method.isDivisa`
- Sidebar: agregado enlace "Metodos de pago" en seccion CONFIGURACION

## Sesion 19 — Auto-impresion ticket 80mm al cobrar (Completada)

### Auto-impresion de ticket al cobrar en POS
- Backend: `invoices.pay()` ahora incluye seller, cashier y cashRegister en la respuesta
- Nuevo archivo `apps/web/src/lib/print-receipt.ts`: genera ticket HTML 80mm e imprime via iframe aislado (evita conflicto CSS con print-monitor de comandas)
- Ticket incluye: encabezado empresa (nombre, RIF, direccion, telefono), numero factura, fecha/hora, caja, vendedor, cajero, cliente, items detallados, subtotal, IVA desglosado, IGTF, totales USD/Bs, tasa de cambio, metodos de pago, badge credito si aplica
- POS: companyConfig ampliado para guardar datos de empresa (companyName, rif, address, phone)
- Solo imprime en cajas NO fiscales (`isFiscal === false`)
- Import dinamico de print-receipt para no afectar el bundle

### Pendiente para sesion futura
- **QZ Tray (impresion silenciosa)**: instalar QZ Tray en cada PC para imprimir directo a impresora termica sin dialogo del navegador. Configuracion por PC (localStorage) para seleccionar impresora. Aplica tanto para tickets de venta como para comandas de despacho.

## Sesion 18 — Rol Auditor, Scraping BCV y Consulta SENIAT (Completada)

### Rol AUDITOR
- Nuevo valor `AUDITOR` en enum `UserRole` de Prisma
- Migracion: `20260513000000_add_auditor_role`
- Permisos por defecto: `dashboard`, `inventory`
- ROLE_LABELS en espanol en toda la interfaz:
  - Tabla de usuarios, selectores de rol, pagina de permisos por rol, sidebar
  - ADMIN=Administrador, SUPERVISOR=Supervisor, CASHIER=Cajero, SELLER=Vendedor, WAREHOUSE=Almacenista, BUYER=Comprador, ACCOUNTANT=Contador, AUDITOR=Auditor
- Color del badge AUDITOR: cyan

### Scraping BCV
- Endpoint `GET /exchange-rate/fetch-bcv` mejorado con `cheerio` para parseo robusto de la pagina del BCV
- Selector: `#dolar strong` para obtener la tasa del dolar
- User-Agent configurado para evitar bloqueo
- Respuesta mejorada: incluye rate, source, date; o error descriptivo si falla
- Frontend: boton "Obtener del BCV" en pagina de config y en banner de tasa faltante
- Flujo: fetch → muestra tasa obtenida en campo editable → usuario confirma con "Confirmar y guardar"
- Si falla el scraping: mensaje de error con opcion de ingresar manualmente
- Source se guarda correctamente como 'BCV' cuando viene del scraping

### Consulta SENIAT
- Backend: `POST /customers/seniat-parse` parsea HTML de respuesta del SENIAT
  - Extrae: documentType, documentNumber, name, commercialName, fiscalName
  - Usa regex + cheerio como fallback para multiples patrones del SENIAT
- Frontend: boton "SENIAT" junto al campo RIF en:
  - `/sales/customers/new` (crear cliente)
  - `/sales/customers/[id]` (editar cliente)
- Flujo: window.open() al SENIAT → usuario completa formulario y captcha → app hace polling de localStorage cada 500ms → parsea y pre-llena campos

## Sesion 17 — Vendedores, Comisiones, CRUD Cajas, Campos Factura (Completada)

### Migracion Prisma
- Nuevo modelo `Seller` (code, name, phone, isActive, userId unico vinculado a User)
- `commissionPct Float @default(0)` en Category para calculo de comisiones
- Invoice: `sellerId` ahora apunta a Seller (no a User), nuevo `cashierId` apunta a User
- InvoiceItem: +unitPriceWithoutIva, +unitPriceWithoutIvaBs, +costUsd, +costBs
- Migracion: `20260512210000_add_sellers_commissions_and_invoice_fields`

### Backend (NestJS)
- **SellersModule** completo: CRUD, toggle-active, assign-user, generateCode (VEN-001, VEN-002...)
- **Reporte de comisiones**: `GET /sellers/:id/commission-report?from&to` calcula comision por categoria usando unitPriceWithoutIva × cantidad × commissionPct/100 sobre facturas PAID
- **InvoicesService**: auto-asigna seller desde user.seller al crear, guarda cashierId al cobrar, calcula nuevos campos InvoiceItem (unitPriceWithoutIva, costUsd con brega)
- **QuotationsService**: convertToInvoice actualizado con misma logica de seller y campos nuevos
- **CashRegistersService**: CRUD admin completo (findAllAdmin, createRegister, updateRegister, toggleActiveRegister)
- **CategoriesService**: DTO actualizado para incluir commissionPct
- **UsersService**: findOne incluye seller vinculado

### Frontend
- `/settings/sellers` — CRUD vendedores con modal crear/editar/vincular usuario
- `/settings/cash-registers` — CRUD cajas con toggle fiscal y activar/desactivar
- `/reports/commissions` — Reporte de comisiones por vendedor con desglose por categoria
- **POS**: selector de vendedor (dropdown para ADMIN/SUPERVISOR, solo lectura para SELLER/CASHIER)
- **Categorias**: campo commissionPct en formularios inline de crear/editar, badge visual
- **Sidebar**: seccion REPORTES (ADMIN/SUPERVISOR), items Vendedores y Cajas en CONFIGURACION

### Datos de prueba
- Vendedor VEN-001 (Carlos Mendez) vinculado a seller@trinity.com
- Vendedor VEN-002 (Ana Rodriguez) sin vincular

## Sesion 16 — Lazy Loading Tabs + Montos Bs estandarizados (Completada)

### Lazy Loading en Tabs
- Todas las paginas de detalle ahora cargan datos de cada tab solo cuando el usuario hace clic (lazy loading)
- Paginas corregidas: Producto, Cliente, Proveedor, Orden de Compra
- Implementado via `onValueChange` de Radix Tabs + useEffect condicional por tab activa

### Paginacion estandarizada (20 por pagina)
- Movimientos de producto: 10 → 20 por pagina
- Historial compras producto: sin paginacion → 20 por pagina (backend + frontend)
- Facturas de cliente: 10 client-side → 20 server-side via `/invoices?customerId=`
- CxC de cliente: sin paginacion → 20 por pagina (client-side)
- Compras de proveedor: 10 → 20 por pagina
- CxP de proveedor: sin paginacion → 20 por pagina (client-side)

### Ordenamiento
- Todas las listas en tabs ya estaban ordenadas por `createdAt DESC` — verificado sin cambios

### Montos Bs estandarizados en todos los modelos monetarios
- Migracion `add_bs_amounts_to_all_models` agrega campos Bs faltantes
- Modelos actualizados:
  - `PurchaseOrder`: +totalBs, +exchangeRate
  - `PurchaseOrderItem`: +costBs, +totalBs
  - `Payable`: +netPayableBs, +paidAmountBs
  - `Receivable`: +paidAmountBs
  - `Quotation`: +subtotalBs, +ivaBs, +totalBs, +exchangeRate
  - `QuotationItem`: +unitPriceBs, +ivaAmountBs, +totalBs
  - `PayablePayment` y `ReceivablePayment`: ya tenian amountBs — sin cambios
- Servicios actualizados para calcular y guardar Bs al crear/actualizar:
  - `purchase-orders.service.ts` (create, update, receive)
  - `payables.service.ts` (pay → paidAmountBs)
  - `receivables.service.ts` (pay → paidAmountBs)
  - `quotations.service.ts` (create, update)

### Regla agregada a CLAUDE.md
- "Todo campo monetario en USD debe tener su campo equivalente en Bs. Los montos en Bs se calculan y guardan al momento de crear/actualizar usando la tasa del dia. Nunca calcular Bs en tiempo de ejecucion."

## Sesion 15 — UX Correctiva: Paginas dedicadas con tabs (Completada)

### Concepto
Conversion de CRUD basado en modales a paginas dedicadas con URLs navegables y componente Tabs (Radix UI). Los modales solo se usan para confirmaciones rapidas. Cada entidad tiene pagina de listado, detalle con tabs, y formulario de creacion.

### Componente Tabs
- `apps/web/src/components/ui/tabs.tsx` — componente shadcn/ui con estilos dark theme
- Basado en `@radix-ui/react-tabs`

### Backend (NestJS)
- `GET /products/by-code/:code` — buscar producto por codigo (para URL `/catalog/products/[code]`)
- `GET /products/:id/purchases` — historial de compras de un producto (PurchaseOrderItems con PO y proveedor)

### Modulo 1: Productos
- `/catalog/products` — listado sin modales, nombres son Links al detalle
- `/catalog/products/new` — formulario de creacion, redirige al detalle al crear
- `/catalog/products/[code]` — detalle con 5 tabs:
  - Info General (formulario editable), Existencias (stock por almacen), Movimientos (paginado con badges por tipo), Historial de compras, Precios (formula paso a paso)

### Modulo 2: Ordenes de Compra
- `/purchases` — listado sin modales, numeros de orden son Links
- `/purchases/new` — formulario con busqueda de productos, proveedor, items
- `/purchases/[id]` — detalle con 3 tabs + modal de recepcion:
  - Info General (resumen + items), Recepciones (movimientos filtrados), CxP (si es credito)
- `/purchases/[id]/edit` — edicion de orden en borrador/enviada

### Modulo 3: Clientes
- `/sales/customers` — listado con busqueda y paginacion, sin modales
- `/sales/customers/new` — formulario de creacion
- `/sales/customers/[id]` — detalle con 3 tabs:
  - Info General (formulario editable), Ventas (facturas paginadas), CxC (resumen de deuda + cobro inline)

### Modulo 4: Proveedores
- `/catalog/suppliers` — listado sin modales
- `/catalog/suppliers/new` — formulario de creacion
- `/catalog/suppliers/[id]` — detalle con 3 tabs:
  - Info General (formulario editable), Compras (ordenes paginadas), CxP (resumen + tabla de pagares)

## Sesion 14 — IGTF y Estandarizacion de Montos en Bs (Completada)

### Migracion de Base de Datos
- Campos IGTF en CompanyConfig: `isIGTFContributor`, `igtfPct`
- Campos IGTF en Invoice: `igtfUsd`, `igtfBs`, `subtotalBs`, `ivaBs`
- Campos Bs en InvoiceItem: `unitPriceBs`, `ivaAmountBs`, `totalBs`
- Campos IGTF en Payment: `igtfUsd`, `igtfBs`
- Migracion: `add_igtf_and_bs_amounts`

### Backend (NestJS)
- DTO de CompanyConfig actualizado con campos IGTF (`isIGTFContributor`, `igtfPct`)
- Servicio de facturas guarda montos en Bs al crear y actualizar (InvoiceItem y Invoice)
- Calculo automatico de IGTF al procesar pago:
  - Solo aplica si `isIGTFContributor = true`
  - Solo en metodos de pago en divisas: `CASH_USD`, `ZELLE`
  - Se calcula una sola vez por factura
  - IGTF se registra por payment y en el total de la factura
- PDF de factura muestra linea de IGTF entre IVA y Total
- Libro de ventas fiscal incluye columna IGTF

### Frontend (Next.js)
- Pagina de configuracion: toggle "Contribuyente IGTF" con porcentaje configurable
- Modal de cobro POS:
  - Calculo en tiempo real del IGTF segun metodos de pago seleccionados
  - Resumen de factura con Subtotal, IVA, IGTF y Total en USD y Bs
  - Total y pendiente se actualizan automaticamente con IGTF
- Detalle de factura: muestra IGTF si aplica
- Libro de ventas: columna IGTF en tabla y exportacion PDF

### Mejora adicional
- Escaner de camara del POS: mensajes de error mejorados (detecta contexto inseguro HTTP, permisos denegados, camara no encontrada)

## Sesion 1 — Setup, Auth y Configuracion Base (Completada)
- Scaffold monorepo pnpm + Turborepo
- Docker Compose (PostgreSQL 15 + Redis 7)
- NestJS base con Swagger, ValidationPipe, CORS
- PrismaModule/Service global
- AuthModule: login, refresh, JWT strategy, get profile
- UsersModule: CRUD con roles
- CompanyConfigModule: GET y PATCH /config (singleton)
- Next.js 14 App Router con layout autenticado
- Sidebar colapsable con navegacion
- Pagina de login con cookies httpOnly
- Pagina de configuracion de empresa
- Prisma schema completo Fase 1
- Seed con datos iniciales (3 usuarios, 5 categorias, 3 marcas, 2 proveedores, 10 productos)

## Sesion 2 — Catalogo de Productos (Completada)
### Backend
- **CategoriesModule**: CRUD completo con soporte arbol 2 niveles (padre + subcategorias)
- **BrandsModule**: CRUD simple con conteo de productos
- **SuppliersModule**: CRUD completo con RIF, telefono, email, direccion, contacto, isRetentionAgent
- **ProductsModule**:
  - CRUD completo con todos los campos del schema
  - Trigger PostgreSQL para searchVector (tsvector) al crear/actualizar producto
  - `GET /products` con filtros: categoryId, brandId, supplierId, search (full-text), lowStock, isActive, page, limit
  - `GET /products/search?q=` — busqueda rapida para POS, top 20 con id, code, name, priceDetal, priceMayor, stock total
  - `POST /products/import` — importacion masiva desde JSON
  - Recalculo automatico de priceDetal y priceMayor usando formula de precios

### Frontend
- Seccion CATALOGO en sidebar con items: Productos, Categorias, Marcas, Proveedores
- Pagina `/catalog/products`: tabla con columnas (Codigo, Nombre, Categoria, Marca, Proveedor, Precio USD, Precio Bs, Stock, Estado), filtros, busqueda, paginacion
- Modal crear/editar producto con todos los campos y vista previa de precio en tiempo real
- Pagina `/catalog/categories`: arbol visual con categorias y subcategorias, CRUD inline
- Pagina `/catalog/brands`: tabla simple con CRUD inline
- Pagina `/catalog/suppliers`: tabla con todos los campos, modal crear/editar

### Migraciones
- `20260510000000_add_product_search_vector`: columna tsvector, indice GIN, trigger para busqueda full-text

### Verificaciones
- Busqueda full-text funciona por nombre ("martillo" -> PROD-001) y por codigo ("PROD-003" -> Taladro DeWalt)
- Formula de precios verificada: Martillo costUsd=12, ganancia=35%, IVA=16% -> priceDetal=$18.79
- 15 productos de prueba con diferentes categorias, marcas e IVA types (GENERAL, EXEMPT, REDUCED, SPECIAL)

## Sesion 3 — Inventario y Almacenes (Completada)
### Backend
- **WarehousesModule**: CRUD completo con toggle isDefault (transaccion para unset previo), ADMIN-only para escritura
- **StockModule**:
  - `GET /stock?warehouseId` — stock por almacen con info de producto y almacen
  - `GET /stock/global` — stock agregado por producto con totalStock y minStock
  - `GET /stock/low` — productos bajo stock minimo
  - `POST /stock/adjust` — ajuste manual en transaccion Prisma (SUPERVISOR/ADMIN para salidas)
- **TransfersModule**:
  - `POST /transfers` — crear solicitud con items
  - `GET /transfers` — listar con filtro por status
  - `PATCH /transfers/:id/approve` — aprobar y mover stock en transaccion (ADMIN/SUPERVISOR)
  - `PATCH /transfers/:id/cancel` — cancelar transferencia pendiente
- **InventoryCountsModule**:
  - `POST /inventory-counts` — crear sesion de conteo (carga productos del almacen)
  - `GET /inventory-counts` — listar sesiones con conteo de items
  - `GET /inventory-counts/:id` — detalle con items, cantidades sistema y contadas
  - `PATCH /inventory-counts/:id/items` — registrar cantidades contadas (cambia a IN_PROGRESS)
  - `PATCH /inventory-counts/:id/approve` — aprobar y ajustar stock automaticamente (ADMIN/SUPERVISOR)
- **StockMovementsModule**: `GET /stock-movements` con filtros (productId, warehouseId, type, from, to) y paginacion

### Frontend
- Seccion INVENTARIO en sidebar con 5 items: Stock, Almacenes, Transferencias, Conteo Fisico, Movimientos
- Pagina `/inventory/stock`: vista de stock por almacen con tabs, tabla con producto/cantidad/min/estado, resumen valorizado, modal de ajuste rapido
- Pagina `/inventory/warehouses`: tabla con nombre/ubicacion/por defecto/estado, CRUD con modal, toggle default
- Pagina `/inventory/transfers`: lista con filtros por estado, modal crear con selector origen/destino y productos multiples, acciones aprobar/cancelar
- Pagina `/inventory/count`: sesiones de conteo fisico, modal crear, detalle con tabla de conteo inline, aprobar con ajuste automatico
- Pagina `/inventory/movements`: historial con filtros por fecha (hoy/semana/mes/custom), almacen, tipo, producto; paginacion; badges por tipo

### Schema (Prisma)
- Enums: `TransferStatus` (PENDING, APPROVED, CANCELLED), `CountStatus` (DRAFT, IN_PROGRESS, APPROVED, CANCELLED)
- Modelos: `Transfer`, `TransferItem`, `InventoryCount`, `InventoryCountItem`
- Migracion: `20260509235441_add_transfers_and_inventory_counts`

### Verificaciones
- Login y autenticacion JWT funcionan correctamente
- `GET /warehouses` retorna almacen principal con stockCount
- `GET /stock?warehouseId=default-warehouse` retorna 15 productos con cantidades
- `GET /stock/global` retorna stock agregado por producto
- `POST /stock/adjust` ADJUSTMENT_IN +5 unidades → stock actualizado de 80 a 85
- `GET /stock-movements` muestra el movimiento generado con tipo, cantidad y razon
- Flujo completo verificado: ajustar stock → movimiento creado → stock actualizado

## Sesion 4 — Compras (Completada)
### Backend
- **PurchaseOrdersModule**:
  - `POST /purchase-orders` — crear orden con numeracion automatica PO-0001 correlativa
  - `GET /purchase-orders` — lista con filtros: supplierId, status, from, to, page, limit (usa setUTCHours para rangos de fecha)
  - `GET /purchase-orders/:id` — detalle con items, proveedor y producto info
  - `PATCH /purchase-orders/:id` — editar solo si status es DRAFT (elimina y recrea items)
  - `PATCH /purchase-orders/:id/status` — cambiar a SENT o CANCELLED (valida transiciones)
  - `PATCH /purchase-orders/:id/receive` — recibir orden en transaccion Prisma:
    - Actualiza receivedQty en PurchaseOrderItem
    - Actualiza stock (upsert) en almacen seleccionado
    - Actualiza costUsd del producto con el nuevo costo
    - Recalcula priceDetal y priceMayor usando formula (costo × brecha × ganancia × IVA)
    - Crea StockMovement tipo PURCHASE con referencia al numero de orden
    - Si todos items recibidos completamente → RECEIVED, sino → PARTIAL
  - `GET /purchase-orders/reorder-suggestions` — productos donde stock total <= minStock, ordenados por criticidad

### Frontend
- Seccion COMPRAS en sidebar con 2 items: Ordenes de Compra, Sugerencias de Reorden
- Pagina `/purchases`:
  - Tabla con columnas: Numero, Proveedor, Items, Total USD, Estado, Fecha, Acciones
  - Filtros por proveedor y estado
  - Badge de estado: gris DRAFT, azul SENT, amarillo PARTIAL, verde RECEIVED, rojo CANCELLED
  - Acciones: Ver detalle, Editar (solo DRAFT), Enviar (solo DRAFT), Recibir (SENT/PARTIAL), Cancelar (DRAFT/SENT)
  - Modal crear/editar con busqueda de producto full-text, selector proveedor, items con cantidad y costo
  - Modal recibir: selector almacen, tabla con cantidades a recibir y costos editables, badge "Precio actualizado" si cambia
  - Modal detalle: tabla completa con recibido vs pedido
- Pagina `/purchases/reorder`:
  - Tabla: Producto, Categoria, Proveedor, Stock actual, Minimo, Diferencia, Costo USD
  - Filas con fondo rojo si stock = 0
  - Boton "Crear orden" por fila que crea orden pre-llenada

### Verificaciones
- Flujo completo verificado: crear PO-0001 → marcar enviada → recibir 10 unidades con costo $15 (antes $5)
- Stock actualizado: 92 → 102 (+10 unidades)
- Costo producto actualizado: $5 → $15
- Precio recalculado: priceDetal $8.12 → $24.36, priceMayor $7.25 → $21.75
- StockMovement tipo PURCHASE creado con referencia PO-0001
- Status transiciono correctamente: DRAFT → SENT → RECEIVED

## Sesion 4b — Tasa de Cambio (Completada)
### Migracion
- Modelo `ExchangeRate` con campos: rate, date (unique, tipo DATE), source (BCV/MANUAL), createdById
- Enum `ExchangeRateSource` (BCV, MANUAL)
- Eliminados campos `exchangeRate` y `exchangeRateUpdatedAt` de CompanyConfig

### Backend
- **ExchangeRateModule**:
  - `GET /exchange-rate/today` — retorna tasa del dia actual (UTC) o null
  - `GET /exchange-rate` — historial de tasas (ultimas 60 entradas), filtrable por from/to
  - `GET /exchange-rate/by-date?date=` — obtener tasa de fecha especifica
  - `GET /exchange-rate/fetch-bcv` — intento de scraping de bcv.org.ve
  - `POST /exchange-rate` — registrar/actualizar tasa del dia (solo ADMIN), con source BCV o MANUAL
  - Usa upsert por date para evitar duplicados

### Frontend
- Banner amarillo prominente en layout cuando no hay tasa para hoy: "No hay tasa BCV registrada para hoy. Sin tasa no se puede facturar." con boton "Registrar tasa"
- Modal de registro rapido con campo de monto y boton "Obtener del BCV"
- Pagina `/config` actualizada: seccion "Tasa de Cambio" con tasa de hoy, formulario de registro, e historial reciente
- Paginas de productos y stock actualizadas para obtener tasa desde `/exchange-rate/today` en vez de CompanyConfig
- Eliminado campo exchangeRate del DTO de CompanyConfig

### Verificaciones
- `GET /exchange-rate/today` retorna null cuando no hay tasa
- `POST /exchange-rate` con rate=36.50 → registra correctamente con fecha UTC del dia
- `GET /exchange-rate/today` retorna la tasa registrada
- `GET /exchange-rate/by-date?date=2026-05-10` retorna la tasa correcta
- `GET /exchange-rate/fetch-bcv` endpoint funciona (retorna null si BCV no disponible)
- Historial muestra todas las tasas registradas ordenadas desc

## Sesion 5 — Ventas y POS (Completada)
### Schema Prisma
- Enums: `CustomerType`, `SessionStatus`, `InvoiceStatus`, `InvoiceType`, `PaymentMethod`, `ReceivableType`, `ReceivableStatus`
- Modelos: `Customer`, `CashRegister`, `CashSession`, `Invoice`, `InvoiceItem`, `Payment`, `Receivable`
- Migracion: `20260510020000_add_receivable`

### Backend
- **CustomersModule**:
  - `GET /customers` — lista con filtros: search, isActive, page, limit
  - `GET /customers/:id` — detalle con ultimas 10 facturas, receivables pendientes, deuda y credito disponible calculados
  - `POST /customers` — crear con name, rif, phone, email, address, type, creditLimit, creditDays
  - `PATCH /customers/:id` — editar cualquier campo
  - `DELETE /customers/:id` — soft delete (solo si no tiene facturas activas)

- **CashRegistersModule**:
  - `GET /cash-registers` — lista de cajas con sesion activa
  - `GET /cash-registers/active-session` — sesion activa del usuario actual
  - `POST /cash-registers/:id/open` — abrir turno con openingBalance, valida que no haya sesion activa
  - `POST /cash-registers/:id/close` — cerrar turno con resumen de ventas del turno desglosado por metodo de pago

- **InvoicesModule**:
  - `GET /invoices` — lista con filtros: status, customerId, cashRegisterId, from, to, page, limit (usa setUTCHours)
  - `GET /invoices/pending` — pre-facturas con status PENDING
  - `GET /invoices/:id` — detalle completo con items, pagos, cliente y receivables
  - `POST /invoices` — crear factura:
    - Obtiene tasa del dia de ExchangeRate (error 400 si no existe)
    - Calcula subtotalUsd, IVA desglosado por tipo, totalUsd, totalBs
    - Genera numero con SELECT FOR UPDATE: FAC-{code}-{year}-{correlativo8}
    - SELLER crea → status PENDING; CASHIER/ADMIN → status DRAFT
  - `PATCH /invoices/:id/pay` — cobro completo en transaccion:
    - Valida suma de pagos >= totalUsd (tolerancia 0.01)
    - Si isCredit → valida creditAuthPassword contra hash bcrypt, verifica cupo
    - Cashea/Crediagro → crea Receivable tipo FINANCING_PLATFORM
    - isCredit → crea Receivable tipo CUSTOMER_CREDIT con dueDate
    - Descuenta stock por cada item del almacen por defecto
    - Crea StockMovements tipo SALE
    - Status final: PAID o CREDIT
  - `PATCH /invoices/:id/cancel` — solo ADMIN/SUPERVISOR, solo PENDING/DRAFT
  - `GET /invoices/:id/pdf` — genera PDF con pdfkit

- **InvoicePdfService**: genera PDF A4 con:
  - Header: nombre empresa, RIF, direccion, telefono
  - Numero de factura, numero de control, fecha, tasa del dia
  - Datos del cliente
  - Tabla de items: producto, cantidad, precio unitario, tipo IVA, total
  - Desglose IVA por tipo, subtotal, total USD, total Bs
  - Metodos de pago utilizados
  - Footer con datos empresa

### Frontend
- Seccion VENTAS en sidebar con 4 items: POS, Pre-facturas, Facturas, Clientes

- Pagina `/sales/pos` — POS principal:
  - Layout dos paneles: izquierdo catalogo/busqueda, derecho carrito
  - Busqueda full-text de productos con debounce 300ms
  - Boton escaner codigo de barras con BarcodeDetector API
  - Resultados: codigo, nombre, precio USD/Bs, stock
  - Click agrega al carrito con cantidades editables
  - Selector de cliente con busqueda
  - Solo ADMIN puede modificar precio unitario
  - Desglose IVA por tipo en tiempo real
  - Boton "Guardar pre-factura" (SELLER) o "Cobrar" (CASHIER/ADMIN)
  - Carga pre-factura existente via query param ?invoiceId=

- Modal de cobro:
  - Total USD y Bs con tasa del dia
  - 8 metodos de pago: Efectivo USD/Bs, Punto de Venta, Pago Movil, Zelle, Transferencia, Cashea, Crediagro
  - Mezcla multiples metodos
  - Conversion automatica USD<->Bs segun metodo
  - Pendiente por cobrar en tiempo real
  - Toggle "Factura a credito" con clave de autorizacion y dias de credito

- Pagina `/sales/pending` — Pre-facturas pendientes:
  - Cards con numero, cliente, items resumidos, total, tiempo transcurrido
  - Boton "Cobrar" redirige al POS con la pre-factura cargada
  - Auto-refresh cada 30 segundos

- Pagina `/sales/invoices` — Historial de facturas:
  - Tabla con filtros: estado, rango de fechas
  - Acciones: ver detalle, imprimir PDF, cancelar
  - Modal detalle con items, totales y pagos

- Pagina `/sales/customers` — Clientes:
  - Tabla con busqueda, tipo, credito
  - Modal crear/editar con todos los campos
  - Vista detalle: datos, limite credito, deuda pendiente, credito disponible, ultimas facturas

## Sesion 5b — Importacion masiva, codigos de categoria y areas de impresion (Completada)
### Migracion Prisma
- Modelo `PrintArea`: id, name, description, isActive, categories[], printJobs[]
- Modelo `PrintJob`: id, invoiceId, printAreaId, status (PENDING/PRINTED/FAILED), items (Json)
- Modelo `PriceAdjustmentLog`: id, filters (Json), adjustmentType, gananciaPct, gananciaMayorPct, productsAffected, createdById
- Enum `PrintStatus`: PENDING, PRINTED, FAILED
- Category actualizada: `code String? @unique`, `lastProductNumber Int @default(0)`, `printAreaId String?`, `printArea PrintArea?`
- Invoice actualizada: `printJobs PrintJob[]`

### Migracion de datos
- Asignacion de codigos 3 letras a categorias raiz: HER (Herramientas), PIN (Pinturas), ELE (Electricidad), PLO (Plomeria), FER (Ferreteria General)
- Reasignacion de codigos de productos de PROD-XXX a nuevo formato: HER00001, PIN00001, ELE00001, etc.
- Actualizacion de lastProductNumber por categoria
- Limpieza de categorias duplicadas del seed multiple
- Regeneracion de searchVector para todos los productos

### Backend
- **PrintAreasModule**: CRUD completo (GET/POST/PATCH/DELETE /print-areas) con conteo de categorias, validacion de borrado
- **ImportModule**:
  - `POST /import/validate` — validacion sin insertar, retorna preview de creados/saltados/errores
  - `POST /import` — importacion real en transaccion con timeout 60s
  - Orden de importacion: categorias -> marcas -> proveedores -> productos
  - Soporta creacion de categorias con subcategorias, marcas y proveedores si no existen
  - DTO con ImportCategoryDto, ImportBrandDto, ImportSupplierDto, ImportProductDto
- **PrintJobsModule**:
  - `GET /print-jobs/pending?printAreaId=` — trabajos pendientes por area
  - `PATCH /print-jobs/:id/printed` — marcar como impreso
- **CategoriesService** actualizado:
  - Validacion de codigo: 3 letras, uppercase, unico
  - Soporte printAreaId en create/update
  - Subcategorias no requieren codigo
- **ProductsService** actualizado:
  - `generateCodeFromCategory()` con UPDATE...RETURNING atomico para incremento seguro del correlativo
  - Si no se proporciona code, se genera automaticamente desde la categoria
  - Si se proporciona code, se valida unicidad
  - Include de printArea en relacion category en todas las queries
- **InvoicesService.pay()** actualizado:
  - Al cobrar, agrupa items por area de impresion de su categoria
  - Crea PrintJob por cada area con items JSON: [{code, supplierRef, name, quantity}]

### Frontend
- Pagina `/catalog/categories` actualizada:
  - Campo codigo (3 letras, uppercase) para categorias raiz
  - Selector de area de impresion
  - Display formato "HER — Herramientas" con badge area de impresion
- Pagina `/settings/print-areas` (nueva):
  - CRUD de areas de impresion con tabla, modal crear/editar, toggle activo, eliminar
- Pagina `/import` (nueva):
  - Zona drag&drop para archivos JSON
  - Textarea para pegar JSON manualmente
  - Boton Validar (preview) y boton Importar
  - Reporte de resultados: creados, saltados, errores
- Componente `PrintMonitor` (nuevo):
  - Polling /print-jobs/pending cada 5 segundos
  - Usa localStorage 'printAreaId' para filtrar por area
  - Abre window.print() con formato ticket 80mm (codigo, ref proveedor, nombre, cantidad)
  - Marca automaticamente como PRINTED despues de imprimir
- Pagina `/catalog/products` actualizada:
  - Columna "Area de impresion" (readonly, desde category.printArea.name)
  - Placeholder de codigo: "Auto (segun categoria)"
- Sidebar: 2 nuevos items — "Areas de Impresion" y "Importacion Masiva"
- Layout: PrintMonitor agregado como componente global
- Pagina `/config` actualizada: seccion "Area de Impresion de esta PC" con dropdown guardado en localStorage

### Verificaciones
- Codigo de producto HER00007 generado correctamente al crear producto en categoria "Herramientas"
- Importacion JSON valida y ejecuta correctamente (validate retorna preview, import crea productos)
- Endpoint /print-jobs/pending funcional
- Print areas CRUD funcional
- API compila sin errores

## Sesion 5c — Ajuste masivo de precios (Completada)
### Backend
- **ProductsModule** — 3 nuevos endpoints:
  - `GET /products/price-adjustment` — lista productos con filtros combinables (categoryId, subcategoryId, brandId, supplierId, costMin, costMax), maximo 500 resultados, incluye category/brand/supplier
  - `POST /products/price-adjustment` — aplica ajuste masivo en transaccion Prisma:
    - adjustmentType: REPLACE (reemplaza ganancia) o ADD (suma/resta al existente)
    - Recalcula priceDetal y priceMayor con formula completa (costo × brega × ganancia × IVA)
    - Crea PriceAdjustmentLog con filtros, tipo, valores y productos afectados
    - Solo ADMIN (RolesGuard)
    - Timeout transaccion 60s
  - `GET /products/price-adjustment/history` — historial de ajustes con nombre de usuario enriquecido, ultimos 50 ordenados por fecha DESC
- DTOs: `PriceAdjustmentQueryDto` (con Transform para parseo de query params), `ApplyPriceAdjustmentDto` (con ValidateNested para filtros)

### Frontend
- Pagina `/catalog/price-adjustment` — layout 3 paneles:
  - Panel izquierdo — Filtros: selectores categoria (con subcategoria dinamica), marca, proveedor, rango costo USD, boton "Ver productos afectados"
  - Panel central — Preview: tabla con codigo, nombre, categoria, marca, costo, ganancia%, precios; muestra nuevos valores en tiempo real (flechas con color verde/rojo); contador "X productos seran afectados"
  - Panel derecho — Configuracion: toggle REPLACE/ADD, inputs ganancia detal% y mayor% con preview del primer producto, boton "Aplicar cambio"
  - Modal de confirmacion: resumen de productos afectados, tipo de ajuste, valores, advertencia "no se puede deshacer", botones cancelar/confirmar
  - Banner de exito con link a historial
  - Seccion historial al final: tabla con fecha, filtros (texto legible), tipo (badge color), ganancia%, productos afectados, usuario
- Sidebar actualizado: "Ajuste de precios" con icono SlidersHorizontal bajo seccion CATALOGO

### Verificaciones
- GET /products/price-adjustment?categoryId=HER retorna 7 productos con todos los campos requeridos
- POST /products/price-adjustment REPLACE gananciaPct=45 → 7 productos actualizados, precios recalculados correctamente
- Verificacion post-ajuste: gananciaPct cambio de 40% a 45%, priceDetal de Martillo cambio de $19.49 a $20.18
- GET /products/price-adjustment/history retorna logs con createdByName "Administrador"
- TypeScript compila sin errores en ambos apps (api y web)
- API levanta correctamente con todos los endpoints mapeados

## Sesion 6d — Estados de factura en español y eliminacion de pendientes (Completada)
### Backend
- **InvoicesService**:
  - `cancel()` restringido a PENDING/DRAFT solamente — PAID/CREDIT retorna 400 "Las facturas pagadas no pueden cancelarse. Emite una nota de credito."
  - TODO comment: facturas PAID se cancelaran via Notas de Credito en futuras sesiones
  - `delete()` nuevo metodo: hard-delete de facturas PENDING/DRAFT (elimina items, payments e invoice en transaccion)
- **InvoicesController**: nuevo endpoint `DELETE /invoices/:id`

### Frontend
- Pagina `/sales/invoices`:
  - STATUS_LABELS en español: DRAFT/PENDING="En Espera", PAID="Procesado", CREDIT="Credito", CANCELLED="Cancelado"
  - STATUS_COLORS: En Espera (amarillo), Procesado (verde), Credito (azul), Cancelado (rojo)
  - Boton eliminar (Trash2) para facturas PENDING/DRAFT
  - Eliminado boton cancelar de facturas PAID/CREDIT
- Pagina `/sales/customers`: estados en español con colores actualizados (CREDIT ahora azul)

## Sesion 7 — Modulo de Cotizaciones (Completada)
### Migracion Prisma
- Enum `QuotationStatus`: DRAFT, SENT, APPROVED, REJECTED, EXPIRED
- Modelo `Quotation`: id, number (unique), customerId?, status, subtotalUsd, ivaUsd, totalUsd, notes, expiresAt, convertedToInvoiceId?, items[], createdById, timestamps
- Modelo `QuotationItem`: id, quotationId, productId, productName, productCode, quantity, unitPriceUsd, ivaType, ivaAmount, totalUsd (onDelete: Cascade)
- CompanyConfig: campo `quotationValidityDays Int @default(30)`
- Customer: relacion `quotations Quotation[]`
- Migracion: `20260510180000_add_quotations_module`

### Backend
- **QuotationsModule** con controller, service, PDF service y cron service
- **QuotationsService**:
  - `findAll()` — paginado con filtros: status, customerId, from, to, search
  - `findOne()` — detalle con items, customer, createdBy
  - `create()` — numeracion automatica COT-XXXX (correlativo global), calcula IVA extraido de priceDetal, fecha expiracion segun quotationValidityDays
  - `update()` — solo DRAFT, actualiza items y totales
  - `changeStatus()` — transiciones validas: DRAFT→SENT, SENT→APPROVED/REJECTED, cualquiera→EXPIRED
  - `convertToInvoice()` — obtiene tasa del dia, crea factura con SELECT FOR UPDATE para numero, copia items, marca quotation con convertedToInvoiceId
  - `expireOldQuotations()` — marca expiradas las que pasaron expiresAt
  - `cancelOldPendingInvoices()` — cancela facturas PENDING de dias anteriores
- **QuotationPdfService**: PDF con pdfkit — header empresa, datos cotizacion/cliente, tabla items con codigos, desglose IVA, totales USD, nota sobre tasa BCV
- **QuotationsCronService**: cron diario a medianoche (@Cron EVERY_DAY_AT_MIDNIGHT) — expira cotizaciones y cancela facturas pendientes
- **QuotationsController**: GET /, GET /:id, POST /, PATCH /:id, PATCH /:id/status, POST /:id/convert, GET /:id/pdf
- AppModule: agregado ScheduleModule.forRoot() y QuotationsModule

### Frontend
- Pagina `/quotations`:
  - Tabla con filtros: status, rango de fechas
  - Badges de estado con colores: Borrador (gris), Enviada (azul), Aprobada (verde), Rechazada (rojo), Expirada (amarillo)
  - Modal detalle con items, totales, acciones por estado
  - Botones contextuales: Marcar Enviada (DRAFT), Aprobar/Rechazar (SENT), Convertir a Factura (APPROVED)
  - Boton imprimir PDF
  - Paginacion
- POS `/sales/pos`:
  - Boton "Guardar cotizacion" (icono FileCheck) visible para todos los roles
  - POST /quotations con items del carrito y cliente seleccionado
  - Dialogo post-guardado: "¿Limpiar carrito para nueva venta?"
- Sidebar: seccion COTIZACIONES con enlace a /quotations
- Config `/config`: campo "Validez de cotizaciones (dias)" en seccion parametros financieros

### Verificaciones
- Cotizacion creada: COT-0001 status=DRAFT total=$10.22
- Cambio de estado: DRAFT → SENT → APPROVED
- Conversion a factura: COT-0001 → FAC-02-26-00000007 status=DRAFT total=$10.22 totalBs=Bs5110.00
- PDF generado: 200 OK, content-type=application/pdf, size=2235 bytes
- TypeScript compila sin errores en ambos apps

## Sesion 6 — POS Improvements (Completada)
### Migracion Prisma
- Enum `PermissionKey` con valor `OVERRIDE_PRICE`
- Modelo `UserPermission`: id, userId, permissionKey, createdAt, @@unique([userId, permissionKey])
- Customer: eliminado enum `CustomerType`, campo `type` reemplazado por `documentType String @default("V")` (V, E, J, G, C, P)
- Migracion: `20260510140000_add_override_price_permission`

### Backend
- **AuthModule**:
  - `GET /auth/me` ahora retorna `permissions: string[]` del usuario
  - Fix: `@CurrentUser('id')` en vez de `@CurrentUser('sub')` (JWT strategy retorna `{id, email, role}`)
- **UsersModule**:
  - `PATCH /users/:id/permissions` — asignar permisos granulares (ADMIN-only)
  - `findAll()` y `findOne()` incluyen permissions en response
- **CustomersModule**:
  - DTO actualizado: `documentType` con `@IsIn(['V', 'E', 'J', 'G', 'C', 'P'])` reemplaza `type`
- **InvoicesModule**:
  - `GET /invoices/pending?today=true` — filtra por fecha UTC del dia actual
  - Response incluye `customer.documentType`, primeros 3 items, y `totalItems` count

### Frontend
- Pagina `/sales/pos` — mejoras completas:
  - **Modal cliente inline**: crear/editar cliente directamente desde POS con selector documentType (V/E/J/G/C/P)
  - **Override de precio**: boton ⋯ en items del carrito, edicion inline con badge "Precio modificado", solo visible si `canOverridePrice` (ADMIN o permiso OVERRIDE_PRICE)
  - **Dos botones de guardado**: "En espera" (guarda sin limpiar carrito, status DRAFT) y "Pre-factura" (guarda y limpia, status depende de rol)
  - **Drawer de facturas pendientes**: panel derecho con polling 30s, muestra facturas PENDING de hoy, acciones Retomar (carga en POS) y Cancelar (con confirmacion)
  - **Badge contador**: boton "En espera" en header muestra count de pendientes
  - Fetch de permisos del usuario via `/auth/me` al cargar
- Pagina `/sales/customers` — actualizada:
  - Selector documentType (V/E/J/G/C/P) reemplaza selector tipo NATURAL/JURIDICA
  - Display en tabla con formato "{documentType}-{rif}"

### Verificaciones
- Login retorna permissions correctamente
- `PATCH /users/:id/permissions` asigna OVERRIDE_PRICE
- `GET /auth/me` retorna profile con permissions array
- Customers CRUD con documentType funciona (crear J, actualizar a V)
- `GET /invoices/pending?today=true` filtra correctamente
- Invoices se crean con customer asociado y numero correlativo
- TypeScript compila sin errores

## Sesion 6b — POS Buttons Simplification & Invoice Lock System (Completada)
### Migracion Prisma
- Invoice: campos `lockedById String?` y `lockedAt DateTime?`
- Migracion: `20260510160000_add_invoice_lock`

### Backend
- **InvoicesModule**:
  - `PATCH /invoices/:id/retake` — bloquea factura para el usuario actual. Si ya esta bloqueada por otro (y no expirada), retorna 409 Conflict con nombre del usuario que la tiene
  - `PATCH /invoices/:id/update-items` — actualiza items de factura existente (recalcula totales), libera bloqueo
  - `findPending()` ahora incluye facturas DRAFT y PENDING, muestra `lockedById`, `lockedAt`, `lockedByName`
  - Auto-expiracion de bloqueos > 10 minutos (verificado al consultar, no con cron)
  - `pay()` y `cancel()` liberan bloqueo automaticamente

### Frontend
- Pagina `/sales/pos` — botones simplificados:
  - **SELLER**: un solo boton "Guardar pre-factura" (guarda + limpia carrito)
  - **CASHIER/ADMIN**: "En espera" (guarda + limpia) + "Cobrar" (pago directo)
  - Eliminado boton duplicado "Pre-factura" de la vista CASHIER/ADMIN
  - Al guardar factura retomada: llama `PATCH /update-items` en vez de crear nueva (actualiza + libera bloqueo)
  - Al retomar: llama `PATCH /retake` para bloquear antes de cargar
- Drawer de pendientes — sistema de bloqueo visual:
  - Factura bloqueada por otro: opacidad reducida, badge rojo "Editando: {nombre}", botones deshabilitados
  - Factura bloqueada por mi: badge azul "Editando por ti", permitido retomar
  - Error 409 mostrado como mensaje si alguien mas la tomo primero

### Verificaciones
- Retake bloquea correctamente (lockedById se setea)
- Update-items actualiza totales y libera bloqueo
- Mismo usuario puede retomar su propio bloqueo
- Cancel libera bloqueo
- findPending incluye DRAFT y PENDING con info de bloqueo
- Auto-expiracion: bloqueos > 10min se ignoran en la respuesta
- TypeScript compila sin errores en ambos apps

## Sesion 6c — Fix IVA Double Calculation & Default Profit Margins (Completada)
### Migracion Prisma
- CompanyConfig: campos `defaultGananciaPct Float @default(0)` y `defaultGananciaMayorPct Float @default(0)`
- Migracion: `20260510170000_add_default_ganancia_to_config`

### Backend
- **InvoicesService** — fix calculo IVA:
  - Bug: `priceDetal` ya incluye IVA (formula: costo × brecha × ganancia × IVA), pero al facturar se aplicaba IVA otra vez sobre ese precio
  - Fix: extraer precio base con `baseUnitPrice = priceWithIva / (1 + ivaRate)` antes de calcular IVA
  - Aplicado en `create()` y `updateItems()`
  - IVA rates mapeados: EXEMPT=0, REDUCED=0.08, GENERAL=0.16, SPECIAL=0.31
- **ProductsService** — defaults de ganancia:
  - `create()` ahora consulta CompanyConfig para obtener defaults
  - Si `gananciaPct` o `gananciaMayorPct` no se proveen en el DTO, usa los valores de config
  - Almacena los valores resueltos en el producto creado
- **CompanyConfigDto** — nuevos campos opcionales: `defaultGananciaPct`, `defaultGananciaMayorPct`

### Frontend
- Pagina `/sales/pos` — fix calculo IVA frontend:
  - Misma logica: extrae base price antes de calcular desglose IVA en tiempo real
  - Subtotal + IVA = total correcto sin doble aplicacion
- Pagina `/config` — seccion "Precios por defecto":
  - Inputs para ganancia detal y mayor por defecto (%)
  - Descripcion: "Se aplicara automaticamente a los productos nuevos que no tengan ganancia configurada"
  - Se guarda con el resto de la configuracion
- Pagina `/catalog/products` — pre-llenado:
  - Al abrir modal de crear producto, se pre-llenan gananciaPct y gananciaMayorPct con los defaults de config
  - El usuario puede sobreescribirlos manualmente

### Verificaciones
- Test con producto existente: priceDetal=$1.22 → subtotal=$1.05, IVA=$0.17, total=$1.22 (correcto, sin doble IVA)
- Test ejemplo del prompt: costo $25.99, brecha 50%, ganancia 30%, IVA 16% → priceDetal=$58.79, subtotal=$50.68, IVA=$8.11, total=$58.79
- Config defaults: defaultGananciaPct=35, defaultGananciaMayorPct=25 se guardan y cargan correctamente
- TypeScript compila sin errores en ambos apps

## Sesion 8 — Caja y Arqueo (Completada)
### Migracion Prisma
- CashRegister: eliminados campos `currentUserId` y `openedAt`, agregado `isFiscal Boolean @default(false)`
- CashSession: renombrado `userId` a `openedById`, agregado `closedById String?`, relaciones `openedBy` y `closedBy` con User
- User: agregadas relaciones `sessionsOpened` y `sessionsClosed`
- Migracion: `20260510190000_update_cash_register_sessions`

### Backend
- **CashRegistersService** — reescrito completo:
  - `findAll()` — lista cajas activas con sesiones OPEN y openedBy
  - `findOpen()` — solo cajas con al menos una sesion activa
  - `findOne(id)` — detalle con sesiones activas + resumen de ventas del dia
  - `openSession()` — abre nueva sesion, multiples sesiones por caja permitidas
  - `closeSession()` — cierra sesion por sessionId, calcula resumen y diferencia
  - `getSessionSummary()` — resumen detallado: ventas por metodo de pago, totales, balance esperado, diferencia
  - `findAllSessions()` — lista todas las sesiones con filtros (cashRegisterId, status)
  - Helper `getSessionSalesData()` — agrupa pagos de facturas PAID/CREDIT del periodo de la sesion
- **CashRegistersController** — endpoints:
  - `GET /cash-registers` — todas las cajas
  - `GET /cash-registers/open` — cajas con sesion activa
  - `GET /cash-registers/:id` — detalle con todaySummary
  - `POST /cash-registers/:id/open-session` — abrir sesion
  - `GET /cash-sessions` — historial de sesiones (filtrable por caja y estado)
  - `GET /cash-sessions/:id/summary` — arqueo detallado
  - `POST /cash-sessions/:id/close` — cerrar sesion con closingBalance
- Fix: `InvoicesService` y `QuotationsService` — cambiado `userId` a `openedById` en queries de CashSession

### Seed
- 3 cajas: Caja Notas (01, isFiscal:false), Fiscal 1 (02, isFiscal:true), Fiscal 2 (03, isFiscal:true)

### Frontend
- **POS `/sales/pos`** — modal de seleccion de caja:
  - Al entrar al POS verifica localStorage `selectedCashRegisterId`
  - Si no hay caja → modal fullscreen no-dismissable con lista de cajas
  - Cajas con sesion activa: card con nombre, codigo, fiscal badge, sesiones activas, boton "Usar esta caja"
  - Cajas cerradas: boton "Abrir caja" con input de fondo inicial
  - Header del POS muestra caja seleccionada + boton "Cambiar caja"
  - cashRegisterId incluido en creacion de facturas y cobros
- **Pagina `/cash`** — gestion de cajas:
  - Tabla de cajas con nombre, codigo, tipo fiscal, sesiones activas
  - Boton "Abrir sesion" con modal (monto apertura + notas)
  - Indicador visual de estado (verde si activa, gris si cerrada)
- **Pagina `/cash/sessions`** — historial de sesiones:
  - Filtros por caja y estado (OPEN/CLOSED)
  - Tabla: caja, abierta por, fechas, montos, estado (badge verde/gris)
  - Boton "Ver arqueo" → modal detallado
  - Modal de arqueo: datos sesion, tabla ventas por metodo de pago, totales USD/Bs, balance esperado vs fisico, diferencia
  - Si sesion abierta: campo monto fisico + boton "Cerrar sesion"
- **Sidebar**: seccion CAJA con 2 items (Gestion de cajas, Sesiones)

### Verificaciones
- GET /cash-registers retorna 3 cajas con datos correctos (Caja Notas, Fiscal 1, Fiscal 2)
- POST /cash-registers/:id/open-session crea sesion con openingBalance=$50
- GET /cash-registers/open retorna solo cajas con sesiones activas
- GET /cash-sessions/:id/summary retorna resumen correcto (openingBalance, expectedBalance, difference)
- POST /cash-sessions/:id/close cierra sesion con closingBalance, calcula diferencia=$0 (cuadra)
- GET /cash-sessions retorna historial con cashRegister, openedBy, closedBy
- TypeScript compila sin errores en ambos apps (API y Web)

## Sesion 7 — Cuentas por Cobrar (Completada)
### Migracion Prisma
- Receivable: agregado campo `paidAmountUsd Float @default(0)`
- Modelo `ReceivablePayment`: id, receivableId, amountUsd, amountBs, exchangeRate, method, reference, cashSessionId, notes, createdById, createdAt
- CompanyConfig: agregado `overdueWarningDays Int @default(3)`
- Migracion: `20260510200000_update_receivables_module`

### Backend
- **ReceivablesModule** completo con controller, service, cron:
  - `GET /receivables` — lista con filtros: type, status, customerId, platformName, from, to, overdue, page, limit. Retorna balanceUsd calculado
  - `GET /receivables/summary` — resumen global: totalPendingUsd, totalOverdueUsd, byPlatform (Cashea/Crediagro), byStatus
  - `GET /receivables/:id` — detalle con historial de pagos completo
  - `POST /receivables/:id/pay` — registrar cobro parcial o total en transaccion:
    - Calcula amountBs con tasa del dia
    - Crea ReceivablePayment
    - Actualiza paidAmountUsd
    - Si completado → status PAID + paidAt
    - Si parcial → status PARTIAL
    - Valida que monto no exceda saldo
  - `GET /receivables/customer/:customerId` — estado de cuenta: deuda total, vencida, credito disponible, lista de CxC
- **ReceivablesCronService**: cron diario a las 00:01 — marca como OVERDUE receivables con dueDate < hoy y status PENDING/PARTIAL
- CompanyConfig DTO: agregado campo `overdueWarningDays`

### Frontend
- **Sidebar**: nueva seccion CXC con 2 items (Cuentas por cobrar, Por plataforma)
- **Pagina `/receivables`** — Cuentas por cobrar:
  - 4 tarjetas resumen: Total por cobrar (azul), Vencidas (rojo), Cashea pendiente (verde), Crediagro pendiente (verde)
  - Filtros: tipo, estado, desde, hasta, toggle solo vencidas
  - Tabla con columnas: Tipo (badge), Cliente/Plataforma, Factura, Monto USD, Cobrado USD, Saldo USD, Vence, Estado, Acciones
  - Badges de estado: Pendiente (amarillo), Parcial (azul), Pagado (verde), Vencido (rojo)
  - Filas vencidas con fondo rojo, proximas a vencer con fondo amarillo (segun overdueWarningDays)
  - Modal "Registrar cobro": info CxC, monto editable, metodo pago, referencia, tasa del dia, monto Bs
  - Modal "Ver detalle": info completa + tabla historial de pagos (fecha, USD, Bs, metodo, ref)
  - Paginacion
- **Pagina `/receivables/platforms`** — Por plataforma:
  - Tabs: Cashea | Crediagro
  - Tarjetas resumen por plataforma (pendiente, cobros completados)
  - Tabla filtrada por plataforma con acciones cobrar/detalle
  - Modales de cobro y detalle
- **Pagina `/sales/customers`** — Estado de cuenta agregado:
  - Seccion "Estado de Cuenta" en modal detalle del cliente
  - 3 tarjetas: Deuda Total, Vencido, Credito Disponible
  - Lista de CxC pendientes con boton "Cobrar" inline (expansion con input monto, metodo, boton confirmar)
- **Pagina `/config`** — nuevo campo:
  - "Alerta de vencimiento CxC (dias antes)" con descripcion

### Verificaciones
- Flujo credito completo: crear factura credito → CxC generada (PENDING, $13.95) → cobro parcial ($6.97, PARTIAL) → cobro total ($6.98, PAID, balance=$0) → credito disponible restaurado ($500)
- Flujo Cashea completo: factura pagada con Cashea → CxC a plataforma generada ($4.65) → cobro registrado → status PAID
- GET /receivables/summary retorna totalPendingUsd y byPlatform correctos
- GET /receivables/customer/:id retorna estado de cuenta con deuda y credito
- Detalle con historial de 2 pagos (TRANSFERENCIA ref=REF-001, PAGO_MOVIL ref=REF-002)
- TypeScript compila sin errores en ambos apps (API y Web)

## Sesion 8 — Cuentas por Pagar con Retencion IVA (Completada)
### Migracion Prisma
- Enum `PayableStatus`: PENDING, PARTIAL, PAID, OVERDUE
- Modelo `Payable`: id, supplierId, purchaseOrderId, amountUsd, amountBs, exchangeRate, retentionUsd, retentionBs, netPayableUsd, dueDate, status, paidAmountUsd, paidAt, notes, payments[], timestamps
- Modelo `PayablePayment`: id, payableId, amountUsd, amountBs, exchangeRate, method, reference, notes, createdById, createdAt
- PurchaseOrder: agregados `isCredit Boolean @default(false)`, `creditDays Int @default(0)`, relacion `payables Payable[]`
- CompanyConfig: agregado `ivaRetentionPct Float @default(75)`
- Supplier: agregada relacion `payables Payable[]`
- Migracion: `20260510210000_add_payables_module`

### Backend
- **PayablesModule** completo con controller, service, cron:
  - `GET /payables` — lista con filtros: supplierId, status, from, to, overdue, page, limit. Retorna balanceUsd calculado (netPayableUsd - paidAmountUsd)
  - `GET /payables/summary` — resumen global: totalPendingUsd, totalOverdueUsd, totalRetentionUsd, supplierCount, bySupplier
  - `GET /payables/:id` — detalle con historial de pagos, proveedor y orden vinculada
  - `POST /payables/:id/pay` — registrar pago parcial o total en transaccion:
    - Calcula amountBs con tasa del dia
    - Crea PayablePayment
    - Actualiza paidAmountUsd
    - Si completado → status PAID + paidAt
    - Si parcial → status PARTIAL
  - `GET /payables/supplier/:supplierId` — estado de cuenta: totalDebt, totalOverdue, totalRetention, lista de CxP
- **PayablesCronService**: cron diario a las 00:02 — marca como OVERDUE payables con dueDate < hoy y status PENDING/PARTIAL
- **PurchaseOrdersService** actualizado:
  - CreatePurchaseOrderDto: agregados `isCredit` y `creditDays`
  - `create()` guarda isCredit y creditDays
  - `receive()` al recibir orden completa con isCredit=true:
    - Obtiene tasa del dia
    - Calcula IVA total de los items recibidos
    - Si supplier.isRetentionAgent → calcula retencion IVA (ivaRetentionPct% del IVA total)
    - Crea Payable con amountUsd, retentionUsd, netPayableUsd, dueDate (receivedAt + creditDays)
- CompanyConfig DTO: agregado campo `ivaRetentionPct`

### Frontend
- **Sidebar**: nueva seccion CXP con item "Cuentas por pagar" (icono Receipt)
- **Pagina `/payables`** — Cuentas por pagar:
  - 4 tarjetas resumen: Total por pagar (rojo), Vencidas (rojo oscuro), Retenciones IVA (naranja), Proveedores con deuda (azul)
  - Filtros: proveedor, estado, rango de fechas, toggle solo vencidas
  - Tabla: Proveedor, Orden, Monto USD, Retencion, Neto USD, Pagado, Saldo, Vence, Estado, Acciones
  - Filas vencidas con fondo rojo, proximas a vencer con fondo amarillo
  - Modal "Registrar pago": info CxP con retencion desglosada, monto editable, metodo, referencia, tasa del dia
  - Modal "Ver detalle": info completa, seccion Retencion IVA (si aplica), tabla historial de pagos
  - Paginacion
- **Pagina `/purchases`** — actualizada:
  - Toggle "Compra a credito" en modal crear/editar
  - Campo "Dias de credito" cuando isCredit=true
  - Badge "Se generara CxP al recibir" + "Aplicara retencion IVA" si proveedor es agente de retencion
- **Pagina `/catalog/suppliers`** — Estado de cuenta agregado:
  - Boton "Estado de cuenta" (icono Receipt) en acciones
  - Modal con 3 tarjetas: Total adeudado, Vencido, Retenciones
  - Lista de CxP pendientes con orden, neto, saldo, vencimiento, estado
- **Pagina `/config`** — nuevo campo:
  - "Retencion IVA (%)" con default 75 y descripcion de ley venezolana

### Verificaciones
- Flujo completo: crear PO credito con proveedor agente de retencion → enviar → recibir → CxP generada con retencion calculada (amountUsd=$100, retentionUsd=$6, netPayableUsd=$94) → pago parcial $30 (PARTIAL) → pago total $64 (PAID, balance=$0)
- GET /payables/summary: totalPendingUsd, totalRetentionUsd, supplierCount correctos
- GET /payables/supplier/:id: estado de cuenta con deuda $0 despues de pago completo
- ivaRetentionPct=75 en config (configurable)
- TypeScript compila sin errores en ambos apps (API y Web)

## Sesion 9 — Documentos Fiscales Venezolanos (Completada)
### Migracion Prisma
- PurchaseOrder: agregados `supplierControlNumber String?`, `islrRetentionPct Float?`, `islrRetentionUsd Float?`, `islrRetentionBs Float?`
- CompanyConfig: agregado `islrRetentionPct Float @default(0)`
- Invoice: campo `controlNumber` ya existia del schema original
- Migracion: `20260510220000_add_fiscal_documents_fields`

### Backend
- **FiscalModule** nuevo con controller y service:
  - `GET /fiscal/libro-ventas?from&to` — Libro de Ventas formato SENIAT:
    - Filtra facturas PAID y CREDIT en el periodo con setUTCHours
    - Por cada factura: fecha, numero, control, RIF/nombre cliente, bases imponibles (exenta, reducida, general, especial), IVA desglosado (8%, 16%, 31%), total
    - Totales del periodo
  - `GET /fiscal/libro-compras?from&to` — Libro de Compras formato SENIAT:
    - Filtra PurchaseOrders RECEIVED en el periodo
    - Por cada orden: fecha, numero proveedor, control proveedor, RIF/nombre proveedor, bases imponibles, IVA desglosado, retencion IVA, retencion ISLR, total
    - Totales del periodo
  - `GET /fiscal/resumen?from&to` — Resumen fiscal:
    - Ventas: totalFacturas, baseImponibleTotal, ivaTotal, totalVentas
    - Compras: totalOrdenes, baseImponibleTotal, ivaTotal, retencionesIva, retencionesIslr, totalCompras
    - Balance IVA: debito fiscal, credito fiscal, IVA por pagar/recuperar
- **InvoicesModule** actualizado:
  - `PATCH /invoices/:id/control-number` — actualizar numero de control (solo ADMIN)
- **PurchaseOrdersModule** actualizado:
  - CreatePurchaseOrderDto: agregados `supplierControlNumber`, `applyIslr`, `islrRetentionPct`
  - `create()` calcula ISLR si aplica
  - `update()` recalcula ISLR y permite editar supplierControlNumber
  - `receive()` calcula ISLR final sobre monto recibido, descuenta del netPayableUsd en el Payable
- **CompanyConfigDto**: agregado campo `islrRetentionPct`

### Frontend
- **Sidebar**: nueva seccion FISCAL con 3 items: Libro de Ventas, Libro de Compras, Resumen Fiscal
- **Pagina `/fiscal/libro-ventas`**:
  - Selector periodo (mes/ano), boton Generar y Exportar PDF
  - Tabla SENIAT: N, Fecha, Factura, Control, RIF, Cliente, Base Exenta/Reducida/General/Especial, IVA 8%/16%/31%, Total
  - Fila totales en negrita, formato numerico venezolano
  - Exportar PDF A4 horizontal formato SENIAT
- **Pagina `/fiscal/libro-compras`**:
  - Mismo formato con columnas adicionales: Ret. IVA (naranja), Ret. ISLR (purpura)
  - Exportar PDF horizontal
- **Pagina `/fiscal/resumen`**:
  - 2 cards: Ventas (verde) y Compras (azul)
  - Tabla balance IVA: debito vs credito = IVA por pagar/recuperar
  - Seccion retenciones del periodo
- **Pagina `/purchases`** — modal crear/editar:
  - Campo "N Control del proveedor"
  - Toggle "Aplica retencion ISLR" con porcentaje pre-llenado desde config
  - Calculo ISLR en tiempo real
- **Pagina `/config`**: campo "Retencion ISLR por defecto (%)"

### Verificaciones
- 5 facturas de venta con diferentes IVA types (EXEMPT, REDUCED, GENERAL, mixtas)
- Numeros de control asignados: 00-001234, 00-001235, 00-001236
- Libro de ventas: 12 facturas con desglose correcto por tipo IVA
- 2 ordenes de compra: PO-0004 con IVA+ISLR (retIVA=$16.20, retISLR=$2.70), PO-0005 sin retenciones
- Libro de compras: 5 ordenes, retenciones IVA=$22.20, ISLR=$2.70
- Resumen fiscal: IVA debito=$61.64, credito=$96.78, saldo a recuperar=-$35.14
- TypeScript compila sin errores en ambos apps (API y Web)

## Sesion 12 — Gestion de Usuarios y Menu Colapsable (Completada)
### Backend
- **Role Permissions** (`apps/api/src/modules/auth/role-permissions.ts`):
  - Mapa fijo ROLE_PERMISSIONS por rol: ADMIN=['*'], SUPERVISOR=[dashboard,sales,quotations,catalog,inventory,purchases,cash,receivables,payables,fiscal], CASHIER=[dashboard,sales,quotations,cash,receivables], SELLER=[dashboard,sales,quotations], WAREHOUSE=[dashboard,inventory,purchases], BUYER=[dashboard,catalog,purchases,payables], ACCOUNTANT=[dashboard,receivables,payables,fiscal]
  - Permisos incluidos en JWT payload al hacer login y refresh
- **AuthModule** actualizado:
  - JWT payload expandido: sub, name, email, role, permissions, mustChangePassword
  - Login: retorna 403 "Usuario inactivo" si isActive=false (antes retornaba 401 generico)
  - Login: actualiza lastLoginAt
  - Login: retorna permissions y mustChangePassword en response body
  - `PATCH /auth/change-password` — nuevo endpoint:
    - Si mustChangePassword=true: no requiere contrasena actual
    - Si mustChangePassword=false: requiere y verifica contrasena actual
    - Validacion: minimo 8 caracteres, al menos una mayuscula y un numero
    - Al cambiar: mustChangePassword=false
  - jwt.strategy.ts: ahora pasa permissions y mustChangePassword al request.user
  - refreshToken: recalcula permissions y mustChangePassword frescos desde DB
- **UsersModule** actualizado:
  - `POST /users` — contrasena opcional, genera temporal si no se especifica (10 chars alfanumericos)
  - `POST /users` — siempre mustChangePassword=true, retorna temporaryPassword en texto plano
  - `GET /users` — ahora incluye lastLoginAt, ordenado por createdAt DESC
  - `PATCH /users/:id` — solo actualiza name, email, role, isActive (no contrasena)
  - `PATCH /users/:id/reset-password` — genera nueva contrasena temporal, mustChangePassword=true
  - `PATCH /users/:id/toggle-active` — alterna isActive
  - `DELETE /users/:id` — verifica que no sea el ultimo ADMIN activo antes de eliminar
  - Validacion de email unico en create y update

### Frontend
- **Middleware** (`middleware.ts`) — completamente reescrito:
  - Decodifica JWT payload sin libreria externa (atob)
  - Si mustChangePassword=true y ruta no es /change-password → redirige a /change-password
  - Mapa de permisos por ruta: /sales→sales, /quotations→quotations, /catalog→catalog, /inventory→inventory, /purchases→purchases, /cash→cash, /receivables→receivables, /payables→payables, /fiscal→fiscal, /settings|/config|/users|/import→settings
  - Si usuario no tiene permiso para la ruta → redirige a /403
  - Rutas sin restriccion: /dashboard, /change-password, /403, /api/*
- **Sidebar colapsable** (`components/sidebar.tsx`) — rediseñado completamente:
  - Estructura de acordeon: secciones colapsables individualmente
  - Dashboard siempre visible como item principal
  - 10 secciones: VENTAS, COTIZACIONES, CATALOGO, INVENTARIO, COMPRAS, CAJA, CxC, CxP, FISCAL, CONFIGURACION
  - CONFIGURACION solo visible para ADMIN (Empresa, Usuarios, Areas de impresion, Importacion masiva)
  - Estado de secciones guardado en localStorage (trinity-sidebar-sections)
  - Estado de colapso guardado en localStorage (trinity-sidebar-collapsed)
  - Animacion suave de expand/collapse con max-height transition
  - Click en seccion colapsada expande sidebar y abre la seccion
  - Indicador visual: seccion con item activo se resalta en verde
  - ChevronDown con rotacion animada para indicar estado abierto/cerrado
  - Filtrado por permisos del rol (solo muestra secciones con permiso)
- **Pagina `/settings/users`** — gestion de usuarios:
  - Solo accesible para ADMIN
  - Header con titulo + boton "Nuevo usuario"
  - Barra de busqueda por nombre, email o rol
  - Tabla: Nombre, Email, Rol (badge con color por rol), Ultimo acceso, Estado, Acciones
  - Colores de badge: ADMIN=rojo, SUPERVISOR=naranja, CASHIER=azul, SELLER=verde, WAREHOUSE=amarillo, BUYER=morado, ACCOUNTANT=gris
  - Acciones: Editar, Resetear contrasena, Activar/Desactivar, Eliminar
  - Modal "Nuevo usuario": nombre, email, rol, contrasena temporal (opcional)
  - Modal "Editar usuario": nombre, email, rol, estado activo/inactivo
  - Modal "Resetear contrasena": confirmacion → muestra nueva contrasena
  - Modal "Contrasena generada": contrasena en mono font con boton copiar
  - Modal "Eliminar usuario": confirmacion con advertencia
- **Pagina `/change-password`** — cambio de contrasena:
  - Fuera del layout del dashboard (accesible sin sidebar)
  - Si mustChangePassword=true: no muestra campo de contrasena actual, mensaje amarillo
  - Si mustChangePassword=false: muestra campo de contrasena actual
  - Validacion en tiempo real: minimo 8 chars (check verde), mayuscula (check verde), numero (check verde)
  - Campo confirmar contrasena con validacion de match
  - Toggles de visibilidad (ojo) en cada campo
  - Al guardar exitosamente → redirige a login para obtener token fresco
- **Pagina `/403`** — acceso denegado:
  - Icono ShieldX rojo
  - Mensaje "No tienes permiso para acceder a esta seccion"
  - Boton "Volver al inicio" → /dashboard
- **Login** (`login/page.tsx`) — actualizado:
  - Si mustChangePassword=true → redirige a /change-password
  - Si mustChangePassword=false → redirige a /dashboard
- **Login API route** actualizada: retorna mustChangePassword en response
- **Dashboard layout** actualizado: pasa permissions al Sidebar

### Verificaciones
- Login ADMIN: permissions=['*'], mustChangePassword=false — acceso total
- Login SELLER: permissions=['dashboard','sales','quotations'], mustChangePassword=true — redirige a /change-password
- Inactive user login: retorna 403 "Usuario inactivo"
- Change password con mustChangePassword=true: funciona sin contrasena actual
- Post change: mustChangePassword=false en siguiente login
- SELLER intenta /inventory: redirigido a /403
- SELLER intenta /settings/users: redirigido a /403
- SELLER accede /dashboard: 200 OK
- SELLER accede /sales/pos: 200 OK
- GET /users: lista 9 usuarios con lastLoginAt
- Reset password: genera nueva contrasena temporal
- Toggle active: alterna isActive correctamente
- Usuarios creados: Maria (SUPERVISOR), Pedro (CASHIER), Ana (SELLER), Carlos (WAREHOUSE), Luis (BUYER), Rosa (ACCOUNTANT)
- TypeScript compila sin errores en ambos apps (API y Web)

## Sesion 12b — Permisos por Rol Configurables desde UI con Redis Cache (Completada)

### Base de datos
- **Modelo RolePermission**: tabla con role (unique) y modules (String[])
- Migracion `20260510230000_add_role_permissions_table`
- Seed actualizado: inserta permisos por defecto para los 7 roles via upsert

### Backend
- **RedisModule** (global): servicio wrapper sobre ioredis con get/set/del y TTL opcional
- **RolePermissionsModule**:
  - `GET /role-permissions` — lista todos los permisos por rol (requiere ADMIN)
  - `PATCH /role-permissions/:role` — actualiza modulos de un rol (requiere ADMIN, bloquea edicion de ADMIN)
  - Servicio con cache Redis (prefix `role-permissions:`, TTL 5 min)
  - `getModulesForRole(role)` — lee de Redis cache, fallback a DB
  - Al actualizar: invalida cache del rol modificado
  - Validacion de modulos contra whitelist (VALID_MODULES)
- **AuthService** actualizado:
  - Login, refreshToken y getProfile ahora leen permisos desde DB (via RolePermissionsService con cache)
  - Permisos se incluyen en JWT payload y response del login
  - Eliminada dependencia de mapa estatico ROLE_PERMISSIONS

### Frontend
- **Pagina `/settings/role-permissions`** — editor de permisos:
  - Card por cada rol con badge de color
  - Grid de checkboxes con los 12 modulos disponibles
  - ADMIN: todos marcados + deshabilitados + badge "Acceso total"
  - Boton "Guardar cambios" por rol, solo habilitado si hay cambios pendientes
  - Toast de confirmacion al guardar
- **Sidebar**: agregado link "Permisos por rol" en seccion CONFIGURACION (con icono Shield)
- Reorganizacion de sidebar: Cotizaciones movido a submenu VENTAS, Proveedores movido a submenu COMPRAS
- **Middleware**: ROUTE_PERMISSION_MAP cambiado a array de tuplas para soportar overrides especificos (/catalog/suppliers→purchases, /quotations→sales)

### Verificaciones
- GET /role-permissions: retorna 7 roles con sus modulos
- PATCH /role-permissions/CASHIER: actualiza modulos, cache Redis invalidado
- PATCH /role-permissions/ADMIN: retorna 400 "No se pueden modificar los permisos de ADMIN"
- Login refleja permisos de DB (no estaticos)
- TypeScript compila sin errores en web app

## Sesion 13 — Deployment en DigitalOcean (Completada)

### Servidor
- **Droplet**: Ubuntu 24.04, 1 vCPU, 2GB RAM, NYC1
- **IP**: 134.209.220.233
- **Acceso**: `ssh root@134.209.220.233` (llave SSH ed25519)

### Infraestructura instalada
- Docker + Docker Compose (PostgreSQL 15 + Redis 7 en contenedores)
- Node.js 20.x (via nodesource)
- pnpm (gestor de paquetes)
- PM2 (process manager con auto-restart al reboot)
- Nginx (reverse proxy puerto 80 → Next.js:3000)

### Servicios corriendo
| Servicio | Puerto | PM2 Name | Descripcion |
|----------|--------|----------|-------------|
| PostgreSQL | 5432 | Docker | Base de datos |
| Redis | 6379 | Docker | Cache de permisos |
| NestJS API | 4000 | trinity-api | Backend REST |
| Next.js Web | 3000 | trinity-web | Frontend SSR |
| Nginx | 80 | systemd | Reverse proxy |

### Archivos de configuracion en servidor
- `/opt/Trinity/packages/database/.env` — DATABASE_URL
- `/opt/Trinity/apps/api/.env` — DATABASE_URL, REDIS_URL, JWT_SECRET, JWT_REFRESH_SECRET, API_PORT
- `/opt/Trinity/apps/web/.env` — NEXT_PUBLIC_API_URL=http://localhost:4000, COOKIE_SECURE=false
- `/etc/nginx/sites-available/trinity` — config Nginx

### Fix aplicado
- Cookies `secure` flag controlado por env `COOKIE_SECURE=false` (necesario porque no hay HTTPS aun)
- Archivos modificados: `apps/web/src/app/api/auth/login/route.ts`, `apps/web/src/app/api/auth/refresh/route.ts`

### Migracion adicional creada en servidor
- `20260511010038_add_category_last_product_number` — campo `lastProductNumber` + unique constraint en `code` para Category

### Pendiente para futuro
- Comprar dominio y apuntar DNS a 134.209.220.233
- Configurar HTTPS con certbot (y cambiar COOKIE_SECURE=true)
- Configurar firewall (ufw): solo puertos 22, 80, 443

### Comandos utiles para mantenimiento
```bash
# Conectar al servidor
ssh root@134.209.220.233

# Ver estado de servicios
pm2 status
pm2 logs trinity-api --lines 20
pm2 logs trinity-web --lines 20

# Actualizar codigo (despues de push a GitHub)
cd /opt/Trinity && git pull && cd apps/api && npm run build && pm2 restart trinity-api && cd ../web && npm run build && pm2 restart trinity-web

# Reiniciar todo
pm2 restart all

# Ver contenedores Docker (DB + Redis)
docker ps
```
