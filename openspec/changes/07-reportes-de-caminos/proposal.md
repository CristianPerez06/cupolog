## Why

El modelo de lluvia es genérico; los que andan por los caminos saben cuál se corta. Los reportes ("cortado" o "con barro") convierten el mapa en uno que conoce cada camino, cambian el estado de los tramos y hacen que la ruta y el flete los esquiven.

## What Changes

- `GET`, `POST` y `DELETE /api/pins`, con validación y versión.
- Almacenamiento en Supabase (tabla `pins`, Realtime) si hay variables válidas; si no, en memoria del servidor y en `.data/pins.json`.
- Detección de variables de Supabase de ejemplo para no intentar conectarse con valores falsos.
- Lectura resistente: si los pins no se pueden leer, la ruta y el flete se calculan sin ellos.
- Sincronización en el navegador por Realtime o consultando cada 3 s.
- Flujo de marcado en el mapa (imán al camino, tipo, nota) y detalle del pin con "Ya se puede pasar".

## Capabilities

### New Capabilities
- `reportes-de-caminos`: crear, ver, borrar y sincronizar en vivo los reportes de caminos cortados o con barro, y usarlos en los cálculos.

### Modified Capabilities

## Impact

- Archivos nuevos: `supabase/schema.sql`, `lib/config-supabase.ts` y su test, `lib/server/almacen.ts`, `lib/cliente/usePins.ts` y `app/api/pins/route.ts`.
- Archivos que cambian: `app/api/ruta/route.ts` (pins reales), `app/api/estado/route.ts` (`supabase`), `components/App.tsx` (sección de reportes, hoja de pin y estados con pins) y `components/Mapa.tsx` (capas de pins y borrador).
- Dependencia nueva: `@supabase/supabase-js`. Variables opcionales `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
