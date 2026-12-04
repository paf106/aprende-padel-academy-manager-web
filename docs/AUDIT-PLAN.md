# Plan de mejoras (auditoría de noviembre de 2026)

Origen: auditoría con `impeccable`, `modern-web-guidance`, `vercel-react-best-practices` y buenas prácticas de
Supabase/Postgres, más un recorrido en navegador. Cada punto es un commit atómico y se verifica con tests
(`bun run lint`, `bun run typecheck` y `bun run test`; la interfaz se revisa en el navegador).

Leyenda: `[x]` hecho y verificado, `[ ]` pendiente, `[~]` hecho en parte o aplazado (con motivo).

## Fase A. Accesibilidad que axe no detecta

- [x] A1. Los avisos (toast) se muestran por encima de los diálogos modales (popover en la capa superior)
- [x] A2. Al fallar un envío el foco va al primer campo con error; los errores no se anuncian todos a la vez
- [x] A3. Campos obligatorios marcados con `*` y nota "Obligatorio" en los formularios
- [x] A4. Desplegables y campos de dinero enlazan etiqueta, error y ayuda (`aria-invalid`, `aria-describedby`)
- [x] A5. Rejillas de formularios a una columna en pantallas estrechas (320px)
- [x] A6. Alto contraste (`forced-colors`): foco, selección y opción activa visibles
- [x] A7. Texto en rem (no en px fijos) y `text-scale`; cabecera sin altura fija
- [x] A8. "Saltar al contenido" con destino en todas las páginas (404, error, plataforma)
- [x] A9. `autocomplete`, `inputMode` y `spellCheck` correctos en formularios
- [x] A10. Bloqueo del scroll de fondo con un diálogo abierto
- [x] A11. Calendario: eventos agrupados por día y vía de teclado para crear una clase
- [x] A12. Sesión caducada: aviso claro en lugar de fallo silencioso; éxito solo tras confirmar el guardado

## Fase B. Fallos de UX

- [x] B1. Estados vacíos de primera vez con botones de crear e importar; lista de primeros pasos en el Resumen
- [x] B2. El toast admite una acción "Deshacer" (baja de alumno, profesor sustituto, "Todos asistieron")
- [x] B3. Las filas de "Hoy" enlazan a la clase; el calendario lee `?date=&session=&view=` de la URL
- [x] B4. Pagos: pestaña, búsqueda y estado en la URL; calendario recuerda fecha, vista y filtros
- [x] B5. Cobros en móvil: botón "Cobrar" visible, importe con coma, botón que se desactiva al guardar
- [x] B6. Resumen de cierre de mes en Pagos y "Registrar y siguiente"
- [x] B7. Las tarjetas del Resumen enlazan a su origen; el margen se explica y no asusta con el mes sin cobrar
- [x] B8. Ficha del alumno con enlace al cobro e historial de pagos
- [x] B9. Terminología unificada (Asiste / No asiste, deuda)
- [x] B10. Login: ver contraseña; títulos y selector de mes que no se cortan en móvil; etiquetas de 12px o más
- [x] B11. Importación: tildes y mayúsculas tolerantes, duplicados avisados, descarga de errores
- [x] B12. Día sin clases en el calendario muestra un mensaje

## Fase C. Rendimiento

- [x] C1. El layout del panel pinta el menú al instante (Suspense) y espera los datos después
- [x] C2. El guardado compara solo las tablas que cambian (por referencia)
- [x] C3. Tras un pago no se recarga todo el panel (se fusionan los campos que rellena el servidor)
- [x] C4. Búsquedas con `useDeferredValue`
- [x] C5. `content-visibility` en filas y tarjetas largas
- [x] C6. Calendario: columnas de día memoizadas y posiciones calculadas una vez
- [x] C7. Formularios y paleta de comandos cargados bajo demanda
- [x] C8. Barra lateral: colapso por CSS desde el script de arranque (sin salto al cargar)
- [x] C9. Imágenes con dimensiones y carga diferida; `transition-all` fuera
- [x] C10. Lecturas de notas sin acciones de servidor en cola

## Fase D. Base de datos y seguridad

- [x] D1. `apply_changes_as`: lista cerrada de tablas, comprobar que el actor es de la organización
- [x] D2. `private.audit` solo para administradores; `rate_limits` UNLOGGED, con índice y RLS; limpieza fuera de la ruta crítica
- [x] D3. Índices `(organization_id, month)` y `tournaments.players(event_id)`
- [x] D4. Regex de mes válido (01-12) y límites de longitud
- [x] D5. `db-verify.ts` no se ejecuta contra la base real sin confirmación explícita
- [x] D6. `import 'server-only'` en el cliente de servicio; `config.toml` con registro y contraseñas más estrictos
- [x] D7. Retención de `audit_log` e `idempotency_keys` (función de limpieza)
- [x] D8. Migración con bloqueo consultivo; tipos de Supabase regenerados
- [~] D9. MFA para administradores de plataforma y protección de contraseñas filtradas: se configuran en el panel de Supabase, no en el repositorio

## Verificación final

- [x] V1. Lint sin errores, typecheck, tests unitarios y cobertura
- [~] V2. Suite E2E completa (escritorio, móvil, axe en claro y oscuro): se pasó y después se eliminó la suite E2E, porque escribía en la base de datos real
- [x] V3. Revisión en navegador a 1440, 768 y 375px

# Plan de mejoras de diseño (auditoría con `software-design`, noviembre de 2026)

Origen: cuatro revisiones en paralelo (lógica de negocio, API y seguridad, interfaz, base de datos y tests) con la
skill `software-design`. Cada punto es un commit atómico. Leyenda igual que arriba.

## Fase 1. Seguridad

- [x] S1. El login aplica el límite de intentos por email y por dirección
- [x] S2. Cerrar sesión en la web solo cierra la sesión local (no la de la app móvil)
- [x] S3. La API vuelve a comprobar profesor, alumno y cuenta del token
- [x] S4. El panel confirma el rol del administrador en cada acción (`requireAdminOrg`)
- [x] S5. Las liquidaciones de la API exigen el módulo de pagos
- [x] S6. Una sola función de módulos activos para API y panel; los errores de base de datos no se ocultan
- [x] S7. El límite anónimo por IP solo cuenta autenticaciones fallidas
- [x] S8. `db-types.ts` no pasa la contraseña por la línea de comandos
- [x] S9. `apply_changes` con la misma lista cerrada de tablas que `apply_changes_as`
- [x] S10. Contraseña mínima de 10 caracteres en el login
- [x] S11. El seed no contiene datos personales reales y no toca usuarios de otras organizaciones
- [~] S12. Limpiar el historial de git de los datos personales: decisión del propietario (reescribe el historial)

## Fase 2. Reglas de negocio

- [~] N1. El preaviso de baja se aplica al calcular la cuota: aplazado, hoy no se guarda ninguna fecha de aviso de baja ni de última clase y hay que decidir dónde se registra y cómo se pide en pantalla
- [x] N2. Los bloqueos de borrado cuentan filas reales (alumno, profesor, sede)
- [x] N3. Cancelar una clase respeta la política de motivos en los cargos extra
- [x] N4. Una tabla única de política de cancelación
- [x] N5. Una sola definición de temporada
- [x] N6. Una sola constante de historial de facturación
- [x] N7. Validadores únicos de fecha, mes y hora
- [x] N8. Eliminar `prorateFee` y `services/schemas.ts` sin uso
- [x] N9. El formulario envía una sola vez (doble clic) y gestiona errores
- [x] N10. Errores de base de datos de torneos no se ignoran
- [x] N11. Las claves de idempotencia caducan si se quedan en curso
- [x] N12. Textos de la interfaz acordes con las reglas
- [x] N13. Mismo cálculo del margen y de los liquidaciones pendientes en todas las pantallas

## Fase 3. Tests fiables

- [x] T1. Fecha fija en los tests y `today` como parámetro
- [x] T2. Fuera los avisos de aserción no nula en el código de producción; regla desactivada en tests; el lint falla con cualquier aviso
- [x] T3. Test de tiempo fuera del flujo normal
- [x] T4. Pre-commit ligero; typecheck y tests en `pre-push` y CI
- [x] T5. CI con permisos mínimos y concurrencia

## Fase 4. Un solo lugar para las reglas

- [x] U1. Las reglas de liquidar un mes y de anular un pago están en un solo sitio (`lib/data/ledger-rules.ts`) y las usan el panel y la API. Terminar una clase futura se permite en el panel, en la API y en la app, siempre pidiendo confirmación

## Fase 5. Duplicación y estructura

- [x] D1. `ORG_TIME_ZONE` y `todayInOrg()`
- [x] D2. Una sola definición de UUID, duraciones, métodos de pago y días de la semana
- [x] D3. Filtros y estado de listas compartidos en `components/crud`
- [x] D4. Partidos por responsabilidad: los reductores de `lib/data/mutations/`, las rutas de la API de pagos y de torneos, la vista de clases (detalle, cancelar un día, textos) y el calendario. El servicio de torneos se partió después en `store` y `entries`; siguen por encima de 400 líneas `classes-view` y `tournament-detail` (ya menos) y las pestañas de pagos
- [x] D5. Sacar de `lib/core` lo que usa React o el navegador

# Plan de diciembre de 2026 (segunda pasada con todas las skills)

Origen: cuatro revisiones en paralelo (código web, interfaz web, código de la app, interfaz nativa de la app) sobre el
código ya mejorado. Notas: interfaz web 28 a 31 sobre 40, app nativa 26 a 31 sobre 40.

## Web

- [x] R1. Seguridad: el enlace de recuperación usa `NEXT_PUBLIC_SITE_URL` (no la cabecera Host), el token se borra de la
      dirección y la sesión de recuperación se cierra, una sola regla de contraseña (10, con mayúsculas, minúsculas y
      números), la foto de la sede se valida en el servidor y en la carpeta de la organización, y un administrador sin rol
      no entra en un bucle entre `/login` y `/`
- [x] R2. Menú de acciones colocado después de mostrarse y cerrado al hacer scroll, Escape que no se salta con cambios sin
      guardar
- [x] R3. Errores dentro de los diálogos en vez de toasts, errores de campo que se borran al editar, pestañas de la sede con
      recuento de errores, `MoneyInput` que avisa, foco inicial, acciones de torneo sin doble disparo, aviso de notas
      que no se pudieron contar
- [x] R4. Desplegables en la capa superior, columnas que se ocultan en móvil, región `aria-live` en los diálogos,
      resumen de lo que implica cancelar, etiquetas enlazadas, tema sincronizado entre pestañas
- [x] R5. Un solo orden de inscripción y una sola regla de "busca pareja", enums de la API desde `core/types`,
      `requireEnv` y opciones de cookies compartidas, código muerto fuera, `knip.json`
- [~] R5b. Se dejó como estaba la barra lateral plegada (el ancho ya es CSS; solo parpadean las etiquetas un frame)

## App

- Ver el plan de la app en su repositorio (A1 a A4).

## Pasada de diciembre

- [x] B1/B2. Errores de web y app (toasts, drawers, foco, pagos reintentables por cuenta+mes+importe, pestañas de la app siempre visibles con aviso de módulo desactivado)
- [x] R7/A5. Reglas de negocio fuera de los componentes y con tests (torneos, personas de clase, pagos, inicio, lista de clases), `useFormValues`, `useServerAction`, `useAction` con reintento, pagos y clases divididos en pestañas y diálogos
- [x] R8/A6. Formato y plurales unificados, `BackLink`/`RecordNotFound`, deshacer en bajas, `QuerySection`/`IconRow`/`DetailGate` en la app
