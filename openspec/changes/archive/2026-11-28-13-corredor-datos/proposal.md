## Why

La app del corredor necesita su modelo (solicitudes, lotes, asignaciones, eventos del transportista e historial del productor), datos de ejemplo que den casos verdes, amarillos y rojos, y un lugar donde guardar lo que el corredor confirma. Además, `/corredor` es otra app, **CupoLog**, con el sistema de diseño de `CupoLog.html` (la propuesta de la designer): no puede heredar el título, la descripción, el color ni los estilos de la app del productor (Transitar), que hoy están en el layout raíz.

## What Changes

- Tipos nuevos en `lib/tipos-corredor.ts`: `Grano`, `Solicitud`, `Lote`, `Asignacion`, `EstadoAsignacion`, `EventoTransportista`, `TipoEvento` y `EntregaHistorica`.
- **Cupos:** la unidad de la pantalla es el cupo, un camión de 30 t (`TN_CAMION`). Las toneladas de las solicitudes y de los lotes de ejemplo son múltiplos de 30.
- `data/corredor.ts`: 8 solicitudes repartidas en los **3 puertos del departamento** (lugares de entrega), una por combinación de lugar, comprador y producto, con ventanas **relativas al día 1** (para que sirvan en demo y en vivo); 36 lotes sobre la red de caminos (4 sin confirmar); el historial de entregas, los transportistas y la humedad base de cada grano. Los granos son soja, maíz, trigo y sorgo (los íconos del diseño).
- `lib/server/almacen-corredor.ts`: asignaciones y eventos con el mismo patrón que los pins (Supabase si está configurado; si no, en memoria y en `.data/asignaciones.json` y `.data/eventos.json`), separados por modo, con alta de varias asignaciones juntas.
- Layout raíz mínimo: el título, la descripción y el `themeColor` de la app del productor pasan a `app/page.tsx`.
- `app/corredor/layout.tsx` con el título "CupoLog", sus colores claro y oscuro, las fuentes Sora e Inter con `next/font`, los tokens del diseño en un CSS Module, el encabezado de CupoLog (logo, fecha del modo y botón claro/oscuro) y una página inicial que lista solicitudes y lotes (la reemplaza el cambio 14).

## Capabilities

### New Capabilities
- `corredor-datos`: el modelo de la app del corredor, los datos de ejemplo, el almacén de asignaciones y eventos, y la ruta `/corredor` con su layout y su sistema de diseño propios.

### Modified Capabilities

## Impact

- Archivos nuevos: `lib/tipos-corredor.ts`, `data/corredor.ts`, `lib/server/almacen-corredor.ts`, `app/corredor/layout.tsx`, `app/corredor/page.tsx`, `app/corredor/corredor.module.css`, `components/corredor/Encabezado.tsx`, `components/corredor/tema.ts`, `spike/lotes-corredor.ts`, `tests/corredor-datos.test.ts`, `tests/almacen-corredor.test.ts`.
- Archivos que cambian: `app/layout.tsx` (queda `html`, `body`, `globals.css` y el viewport de ancho y escala), `app/page.tsx` (exporta `metadata` y `viewport` con `themeColor`) y `supabase/schema.sql` (tablas `corredor_asignaciones` y `corredor_eventos`).
- La app del productor tiene que verse y comportarse igual, con el mismo título y color: se verifica en el navegador y con sus tests.
- Depende del cambio 11 (`FECHA_DEMO`, `ModoCorredor`). Los 3 destinos los usa el cambio 12.
- Fuente de diseño: `CupoLog.html` (tokens, tipografías, componentes y modo oscuro). El mapa no sale de ahí: se usa MapLibre (cambio 14).
