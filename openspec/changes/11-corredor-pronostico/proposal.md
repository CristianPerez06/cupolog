## Why

La app del corredor (`/corredor`, ver `docs/plan-corredor.md`) responde **cuándo** sale cada lote, no por dónde. Para eso no alcanza la lluvia de los últimos tres días: hace falta, para cada celda de la grilla, la lluvia de los 2 días pasados y de los 7 próximos, en varios escenarios (ensamble), para estimar con qué probabilidad un camino está seco cada día. Además, la demo tiene que ser reproducible: el pronóstico real cambia cada hora y puede estar seco.

## What Changes

- Tipo nuevo `ArchivoPronostico`: por celda, la lluvia diaria de 9 días (anteayer, ayer y los días 1 a 7, donde el día 1 es hoy) en N escenarios.
- `lib/pronostico.ts` (puro): la ventana de 3 días que termina en cada día futuro como `Lluvias`, el `ArchivoLluvia` de un día y escenario (para reusar `estados()` de `lib/caminos.ts`), la mediana por celda y día, y los ajustes del simulador ("sumar X mm el día d").
- `lib/server/pronostico.ts`: el modo **vivo** pide el ensamble de Open-Meteo (GFS 0,25°, 31 miembros) y toma los 2 días pasados de `lluviaDeHoy()`. Guarda el resultado una hora en memoria. El modo **demo** lee un archivo congelado.
- `scripts/pronostico.mjs` (`pnpm datos:pronostico`): arma el escenario congelado con la lluvia real del archivo histórico de Open-Meteo y genera los escenarios perturbándola con una semilla fija. Lo escribe en `public/pronostico/<fecha>.json`.
- `GET /api/corredor/pronostico?modo=demo|vivo`.

## Capabilities

### New Capabilities
- `pronostico`: la lluvia por celda de 2 días pasados más 7 de pronóstico en varios escenarios, en vivo o congelada para la demo, y las funciones para pasarla al modelo de transitabilidad.

### Modified Capabilities

## Impact

- Archivos nuevos: `lib/pronostico.ts`, `lib/server/pronostico.ts`, `app/api/corredor/pronostico/route.ts`, `scripts/pronostico.mjs`, `public/pronostico/2025-08-17.json`, `spike/pronostico.ts`, `tests/pronostico.test.ts`.
- Archivos que cambian: `lib/tipos.ts` (agrega `ArchivoPronostico`, `ModoCorredor`, `AjusteLluvia`) y `package.json` (script `datos:pronostico`).
- `indiceLluvia()`, `estadoTramo()`, el tipo `Lluvias` y la capability `lluvia` no cambian. La app del productor no se toca.
- Servicio externo nuevo: `ensemble-api.open-meteo.com`, gratuito y sin key. Para el modo vivo se hace un pedido por hora como mucho.
