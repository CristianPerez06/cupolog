## Why

Con la tabla `lote × día → probabilidad` (cambio 12) y los datos (cambio 13), falta lo que el corredor usa de verdad: qué lotes traer qué día para cumplir cada solicitud antes de que venza, con un semáforo, una explicación de cada sugerencia, la opción de aceptarla, rechazarla o editarla, y un simulador "¿y si…?" para probar escenarios sin tocar lo ya comprometido.

## What Changes

- `lib/sugerencias.ts` (puro, testeable con Vitest): fecha comprometible, confiabilidad del productor, merma por humedad, el greedy por vencimiento con reparto de lotes y de riesgo, el semáforo, las explicaciones y el plan B.
- `POST /api/corredor/sugerencias`: arma la tabla con los lotes libres y devuelve el semáforo y el plan sugerido. Acepta ajustes de lluvia, fechas forzadas de lotes y pares rechazados (para el simulador).
- `POST /api/corredor/asignaciones`: acepta una sugerencia, tal cual o editada, validando toneladas, grano, ventana y lote confirmado.
- `GET /api/corredor/ruta?loteId=`: la ruta de un lote para dibujarla (Valhalla, bajo pedido).
- La pantalla **Sugerencias** en `/corredor`: semáforo de solicitudes, plan por solicitud con aceptar, rechazar y editar, el horizonte con los días firmes y tentativos, la tabla de lotes × días, el simulador y el mapa de apoyo.

## Capabilities

### New Capabilities
- `corredor-sugerencias`: las reglas que proponen qué lote traer qué día para cada solicitud, la API y la pantalla de Sugerencias con el semáforo y el simulador.

### Modified Capabilities

## Impact

- Archivos nuevos: `lib/sugerencias.ts`, `app/api/corredor/sugerencias/route.ts`, `app/api/corredor/asignaciones/route.ts`, `app/api/corredor/ruta/route.ts`, `components/corredor/Sugerencias.tsx`, `components/corredor/TarjetaSolicitud.tsx`, `components/corredor/TablaDias.tsx`, `components/corredor/Simulador.tsx`, `components/corredor/MapaLotes.tsx`, `lib/cliente/formato-corredor.ts`, `tests/sugerencias.test.ts`.
- Archivos que cambian: `app/corredor/page.tsx` (pasa a ser Sugerencias) y `data/corredor.ts` (se ajustan las cifras hasta que el demo dé los tres colores).
- Depende de los cambios 11, 12 y 13. Reusa `rutear` de `lib/server/rutear.ts` para dibujar la ruta, `setWorkerUrl` y el estilo de `components/Mapa.tsx`, y `useJson`.
- Los supuestos de la sección 11 del plan que usa (entrega parcial y merma) están marcados en el design.
