## Why

La ruta al acopio y el flete necesitan rutas y tiempos de camión. Valhalla de FOSSGIS es gratis y sin key, pero tiene límites estrictos y a veces está lento. Hace falta un único cliente que respete sus términos, no repita preguntas y deje andar la demo aunque FOSSGIS esté caído.

## What Changes

- Cliente de Valhalla con un turno cada 1,1 s, caché en memoria (LRU de 500), respaldo congelado en un archivo y modo de grabación.
- Rutas y matrices con perfil camión, puntos de paso (`through`), exclusiones dentro de los límites de FOSSGIS y lectura de errores ("sin camino" frente a error).
- Cancelación con `AbortSignal` y estadísticas en `GET /api/estado`.

## Capabilities

### New Capabilities
- `ruteo-valhalla`: el acceso a Valhalla (FOSSGIS) para rutas y matrices en camión, con sus límites, caché, respaldo y cancelación.

### Modified Capabilities

## Impact

- Archivos nuevos: `lib/valhalla.ts` (armado de cuerpos y lectura de respuestas, puro), `lib/polyline.ts` (decodificador de polyline de precisión 6), `lib/server/valhalla-cliente.ts`, `lib/exclusiones.ts` (constantes de límites y `excluir()`), `lib/geo.ts` (`triangulo`), `app/api/estado/route.ts`, `data/valhalla-congelado.json` (arranca como `{}`) y `.env.example`.
- `next.config.ts` incluye `./data/valhalla-congelado.json` para las API routes.
- Variables opcionales: `VALHALLA_URL`, `VALHALLA_CLIENT_ID` y `VALHALLA_TIMEOUT_MS`.
