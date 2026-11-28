## 1. Modelo y datos

- [ ] 1.1 Crear `lib/tipos-corredor.ts` con los tipos del design.
- [ ] 1.2 Crear `spike/lotes-corredor.ts` y correrlo para obtener 36 puntos sobre tramos de tierra y consolidado aptos para camiones, repartidos en las 25 celdas.
- [ ] 1.3 Crear `data/corredor.ts` con `SOLICITUDES_BASE`, `solicitudesPara(fecha)`, `LOTES`, `HISTORIAL`, `TRANSPORTISTAS`, `HUMEDAD_BASE` (marcada como supuesto), `DESTINO_ID` y `destinoCorredor()`.
- [ ] 1.4 `tests/corredor-datos.test.ts`: los 36 lotes enganchan a menos de 300 m de la red real, hay 4 sin confirmar, ids únicos, todos los productores tienen historial, las ventanas caen en los días 1 a 7 con `desde ≤ hasta`, y los nombres llevan "(ejemplo)" o son genéricos.

## 2. Almacén

- [ ] 2.1 Crear `lib/server/almacen-corredor.ts` (local y Supabase, por modo, `reiniciar`, `versionCorredor`, quitar como cambio de estado).
- [ ] 2.2 Agregar `corredor_asignaciones` y `corredor_eventos` a `supabase/schema.sql`, con la RLS abierta y la advertencia.
- [ ] 2.3 `tests/almacen-corredor.test.ts` sin Supabase, con un directorio temporal: crear, listar por modo, cambiar estado, rechazar un estado inválido, eventos por asignación y `reiniciar` solo del modo pedido.

## 3. Layout

- [ ] 3.1 Dejar mínimo `app/layout.tsx` y mover el `metadata` y el `themeColor` a `app/page.tsx`. Verificar en el navegador que `/` tiene el mismo título y `theme-color` que antes y que el mapa anda igual.
- [ ] 3.2 Crear `app/corredor/layout.tsx`, `corredor.module.css` (contenedor con scroll), `components/corredor/Encabezado.tsx` y `app/corredor/page.tsx` con las solicitudes y los lotes del modo. Verificar en el navegador `/corredor`, `/corredor?modo=vivo` y `/corredor?modo=otro` (que cae en demo).
- [ ] 3.3 Correr `pnpm typecheck` y `pnpm test`.
