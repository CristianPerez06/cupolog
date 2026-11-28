## Why

Lo que el corredor acepta tiene que poder seguirse: si el pronóstico empeora, si el transportista se encaja o se demora, o si ya no se llega a la ventana, el corredor se tiene que enterar enseguida y decidir. Por las decisiones del plan, el sistema avisa pero nunca cambia nada solo: quitar una asignación es manual y devuelve el lote a Sugerencias.

## What Changes

- `lib/planificacion.ts` (puro): el estado que sigue a cada evento del transportista, la evaluación de cada asignación con el pronóstico actual (warnings y errores) y los indicadores.
- `GET /api/corredor/planificacion?modo=`: las asignaciones activas con su evaluación, las quitadas, los indicadores y la confiabilidad por productor.
- `POST /api/corredor/eventos`: registra un evento del transportista y actualiza el estado de la asignación.
- `DELETE /api/corredor/asignaciones?id=`: quita una asignación (estado `quitada`) y el lote vuelve a estar disponible.
- `POST /api/corredor/demo { accion: "empeorar" | "mejorar" | "reiniciar" }`: solo en demo, simula un pronóstico nuevo, peor o mejor, que afecta a las dos pantallas, o vuelve a empezar la demo.
- La pantalla **Planificación** en `/corredor/planificacion`, con los indicadores arriba, las asignaciones con su estado y sus alertas, los botones para simular eventos del transportista y "Quitar".

## Capabilities

### New Capabilities
- `corredor-planificacion`: el seguimiento de lo aceptado, con los eventos del transportista, las alertas por clima y por eventos, quitar asignaciones y los indicadores.

### Modified Capabilities
- `corredor-sugerencias`: el pronóstico de la demo puede estar "actualizado" (empeorado o mejorado) y las sugerencias lo usan. No es una simulación: Aceptar sigue habilitado.

## Impact

- Archivos nuevos: `lib/planificacion.ts`, `app/api/corredor/planificacion/route.ts`, `app/api/corredor/eventos/route.ts`, `app/api/corredor/demo/route.ts`, `lib/server/demo-corredor.ts`, `app/corredor/planificacion/page.tsx`, `components/corredor/Planificacion.tsx`, `components/corredor/TarjetaAsignacion.tsx`, `components/corredor/Indicadores.tsx`, `tests/planificacion.test.ts`.
- Archivos que cambian: `app/api/corredor/asignaciones/route.ts` (DELETE), `app/api/corredor/sugerencias/route.ts` (aplica el ajuste de la demo) y `components/corredor/Sugerencias.tsx` (muestra "Pronóstico actualizado").
- Depende de los cambios 11 a 14.
