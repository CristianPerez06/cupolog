## Why

Con la tabla `lote × día → probabilidad` (cambio 12) y los datos (cambio 13), falta lo que el corredor usa de verdad: a qué lotes darle los cupos de cada día para cumplir cada solicitud antes de que venza, con un semáforo, una explicación, la posibilidad de ajustar el reparto a mano y de confirmarlo. La pantalla sigue la propuesta de la designer (`CupoLog.html`): un inicio para elegir qué repartir, y el reparto por día, con el ranking de lotes y la ruta en el mapa.

## What Changes

- `lib/sugerencias.ts` (puro, testeable con Vitest): fecha comprometible, confiabilidad del productor, merma por humedad, el greedy por vencimiento contado en **cupos** (camiones de 30 t), los **cupos del día** de cada solicitud, las **ediciones a mano** (−/+ por lote y día, con cupos libres), el ranking de lotes de cada día, el semáforo, las explicaciones y el plan B.
- `POST /api/corredor/sugerencias`: arma las tablas de los 3 destinos con los lotes libres y devuelve el plan de todas las solicitudes. Acepta las ediciones de la pantalla.
- `POST /api/corredor/asignaciones`: confirma **todo el reparto de una solicitud junto** (todas las asignaciones o ninguna), validando cupos, grano, ventana y lote confirmado.
- `GET /api/corredor/ruta`: el camino de un lote a su destino un día, con el Dijkstra local (cambio 12), para dibujarlo al instante. No usa Valhalla.
- `POST /api/corredor/reiniciar`: solo en demo, borra lo confirmado para volver a empezar (lo usa el recorrido guiado).
- La pantalla de CupoLog en `/corredor`: inicio (lugar de entrega, comprador y producto); el reparto con los mismos selects arriba para cambiar de solicitud, el estado de la solicitud, la tira de 7 días (firmes y tentativos), el ranking del día con el recuadro de los que reciben cupo y el stepper −/+, la sugerencia del día, el mapa con la ruta (MapLibre), la vista Semana, el pie con "Confirmar y avisar", la confirmación y el recorrido guiado.

## Capabilities

### New Capabilities
- `corredor-sugerencias`: las reglas que reparten los cupos de cada día entre los lotes para cada solicitud, la API, y la pantalla de reparto de CupoLog con el semáforo, las ediciones a mano y la confirmación.

### Modified Capabilities

## Impact

- Archivos nuevos: `lib/sugerencias.ts`, `app/api/corredor/sugerencias/route.ts`, `app/api/corredor/asignaciones/route.ts`, `app/api/corredor/ruta/route.ts`, `app/api/corredor/reiniciar/route.ts`, `components/corredor/Corredor.tsx`, `components/corredor/Inicio.tsx`, `components/corredor/BarraSeleccion.tsx`, `components/corredor/Reparto.tsx`, `components/corredor/TiraDias.tsx`, `components/corredor/RankingDia.tsx`, `components/corredor/VistaSemana.tsx`, `components/corredor/MapaRuta.tsx`, `components/corredor/Confirmado.tsx`, `components/corredor/Recorrido.tsx`, `components/corredor/iconos.tsx`, `lib/cliente/formato-corredor.ts`, `tests/sugerencias.test.ts`.
- Archivos que cambian: `app/corredor/page.tsx` (pasa a ser la pantalla de CupoLog), `components/corredor/Encabezado.tsx` (botón "Recorrido") y `data/corredor.ts` (se ajustan las cifras hasta que el demo dé los tres colores).
- Depende de los cambios 11, 12 (`tablaDe` por destino y `caminoDe`) y 13. Reusa `setWorkerUrl` y el armado del mapa de `components/Mapa.tsx`, y `useJson`.
- **Fuera de este cambio, por decisión con la designer:** el simulador "¿y si…?", el deslizador del umbral (queda fijo en 80 %), el aviso de la fuente del pronóstico, las pestañas y la pantalla de Planificación (cambio 15, postergado). El modo "Prorrateo" se muestra, pero siempre deshabilitado.
- Los supuestos de la sección 11 del plan que usa (entrega parcial y merma) están marcados en el design.
