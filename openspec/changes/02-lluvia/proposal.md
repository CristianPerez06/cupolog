## Why

El estado de un camino de tierra depende de cuánto llovió los últimos tres días. Hace falta la lluvia de cada celda de la grilla, en vivo para "Hoy" y fija para escenarios históricos que permitan mostrar la app aunque hoy no llueva.

## What Changes

- Copia TypeScript de la grilla para la app.
- Escenarios: `hoy`, `2025-08-20` (Tormenta de agosto) y `2025-05-19` (Lluvia de mayo).
- Un script que baja del archivo histórico de Open-Meteo la lluvia de los tres días de cada escenario.
- La lluvia de hoy desde el pronóstico de Open-Meteo, con una hora de caché y respaldo seco.
- `GET /api/lluvia?escenario=`.

## Capabilities

### New Capabilities
- `lluvia`: la grilla de lluvia, los escenarios y la lluvia de tres días por celda, en vivo e histórica.

### Modified Capabilities

## Impact

- Archivos nuevos: `lib/grilla.ts`, `lib/tipos.ts` (tipos compartidos), `data/demo.ts` (`ESCENARIOS`), `lib/server/datos.ts`, `scripts/lluvia.mjs`, `public/lluvia/*.json` y `app/api/lluvia/route.ts`.
- `next.config.ts`: los route handlers leen archivos de `public/` del disco, así que hay que incluirlos con `outputFileTracingIncludes`.
- Externos: Open-Meteo forecast (una vez por hora) y archive (solo en el script).
