## Why

La app del corredor necesita su modelo (solicitudes, lotes, asignaciones, eventos del transportista e historial del productor), datos de ejemplo que den casos verdes, amarillos y rojos, y un lugar donde guardar lo que el corredor acepta. Además, `/corredor` es otra app: no puede heredar el título, la descripción ni el color de la app del productor que hoy están en el layout raíz.

## What Changes

- Tipos nuevos en `lib/tipos-corredor.ts`: `Grano`, `Solicitud`, `Lote`, `Asignacion`, `EstadoAsignacion`, `EventoTransportista`, `TipoEvento` y `EntregaHistorica`.
- `data/corredor.ts`: 8 solicitudes con ventanas **relativas al día 1** (para que sirvan en demo y en vivo), 36 lotes sobre la red de caminos (4 sin confirmar), el historial de entregas, los transportistas, la humedad base de cada grano y el destino (`puerto-sl`).
- `lib/server/almacen-corredor.ts`: asignaciones y eventos con el mismo patrón que los pins (Supabase si está configurado; si no, en memoria y en `.data/asignaciones.json` y `.data/eventos.json`), separados por modo.
- Layout raíz mínimo: el título, la descripción y el `themeColor` de la app del productor pasan a `app/page.tsx`.
- `app/corredor/layout.tsx` con su propio título y color, su CSS Module, y una página inicial que lista solicitudes y lotes (la reemplazan los cambios 14 y 15).

## Capabilities

### New Capabilities
- `corredor-datos`: el modelo de la app del corredor, los datos de ejemplo, el almacén de asignaciones y eventos, y la ruta `/corredor` con su layout propio.

### Modified Capabilities

## Impact

- Archivos nuevos: `lib/tipos-corredor.ts`, `data/corredor.ts`, `lib/server/almacen-corredor.ts`, `app/corredor/layout.tsx`, `app/corredor/page.tsx`, `app/corredor/corredor.module.css`, `components/corredor/Encabezado.tsx`, `spike/lotes-corredor.ts`, `tests/corredor-datos.test.ts`, `tests/almacen-corredor.test.ts`.
- Archivos que cambian: `app/layout.tsx` (queda `html`, `body`, `globals.css` y el viewport de ancho y escala), `app/page.tsx` (exporta `metadata` y `viewport` con `themeColor`) y `supabase/schema.sql` (tablas `corredor_asignaciones` y `corredor_eventos`).
- La app del productor tiene que verse y comportarse igual, con el mismo título y color: se verifica en el navegador y con sus tests.
- Depende del cambio 11 (`FECHA_DEMO`, `ModoCorredor`).
