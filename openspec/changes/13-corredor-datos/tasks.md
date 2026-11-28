## 1. Modelo y datos

- [x] 1.1 Crear `lib/tipos-corredor.ts` con los tipos del design y `TN_CAMION`.
- [x] 1.2 Crear `spike/lotes-corredor.ts` y correrlo para obtener 36 puntos sobre tramos de tierra y consolidado aptos para camiones, repartidos en las celdas que tienen caminos rurales (22).
- [x] 1.3 Crear `data/corredor.ts` con `DESTINOS_CORREDOR`, `destinosCorredor()`, `SOLICITUDES_BASE` (con `destinoId`, una por combinación de lugar, comprador y grano), `solicitudesPara(fecha)`, `LOTES`, `HISTORIAL`, `TRANSPORTISTAS` y `HUMEDAD_BASE` (con sorgo, marcada como supuesto).
- [x] 1.4 `tests/corredor-datos.test.ts`: los 36 lotes enganchan a menos de 300 m de la red real, hay 4 sin confirmar, ids únicos, todas las toneladas son múltiplos de 30, cada combinación de lugar, comprador y grano tiene como mucho una solicitud, los 3 destinos existen en `ACOPIOS` y tienen solicitudes, todos los productores tienen historial, las ventanas caen en los días 1 a 7 con `desde ≤ hasta`, y los nombres llevan "(ejemplo)" o son genéricos.

## 2. Almacén

- [x] 2.1 Crear `lib/server/almacen-corredor.ts` (local y Supabase, por modo, `crearAsignaciones` todas o ninguna, `reiniciar`, `versionCorredor`, quitar como cambio de estado).
- [x] 2.2 Agregar `corredor_asignaciones` y `corredor_eventos` a `supabase/schema.sql`, con la RLS abierta y la advertencia.
- [x] 2.3 `tests/almacen-corredor.test.ts` sin Supabase, con un directorio temporal: crear, crear varias con una inválida (no guarda ninguna), listar por modo, cambiar estado, rechazar un estado inválido, eventos por asignación y `reiniciar` solo del modo pedido.

## 3. Layout y sistema de diseño

- [x] 3.1 Dejar mínimo `app/layout.tsx` y mover el `metadata` y el `themeColor` a `app/page.tsx`. Verificar en el navegador que `/` tiene el mismo título y `theme-color` que antes y que el mapa anda igual.
- [x] 3.2 Crear `app/corredor/layout.tsx` (título "CupoLog", `themeColor` claro y oscuro, Sora e Inter con `next/font/google`, script de tema sin parpadeo) y `corredor.module.css` con el contenedor con scroll, los tokens de `CupoLog.html` en `.corredor` (claro, oscuro por `data-theme` y por `prefers-color-scheme`) y las clases de componentes del diseño.
- [x] 3.3 Crear `components/corredor/tema.ts` y `components/corredor/Encabezado.tsx` (logo, fecha del modo, botón claro/oscuro), y `app/corredor/page.tsx` con las solicitudes (lugar, comprador, grano, cupos y ventana) y los lotes del modo. Verificar en el navegador `/corredor`, `/corredor?modo=vivo`, `/corredor?modo=otro` (que cae en demo), el cambio de tema, que se recuerda, y que `/` no cambia al volver.
- [x] 3.4 Correr `pnpm typecheck` y `pnpm test`.
