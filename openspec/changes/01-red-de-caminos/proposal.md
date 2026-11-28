## Why

Para pintar los caminos según la lluvia y medir cuánto barro tiene una ruta hace falta una red propia de caminos, con su geometría, su superficie y si pasa un camión. El mapa de fondo solo sirve para mirar y Valhalla no dice qué km son de tierra. Es la base de todos los cambios siguientes.

## What Changes

- Proyecto Next.js 16 vacío con TypeScript, pnpm y vitest (no existe nada todavía).
- La grilla de 5×5 celdas sobre el departamento San Lorenzo, compartida por los scripts y la app.
- Un script que baja de Overpass las calles, caminos y rutas del departamento, clasifica la superficie (pavimento, consolidado o tierra), marca dónde no pasa un camión, asigna la celda de lluvia y escribe `public/caminos.geojson`.

## Capabilities

### New Capabilities
- `red-de-caminos`: la red de caminos del departamento como geojson estático, con clase de superficie, aptitud para camiones y celda de lluvia por tramo.

### Modified Capabilities

## Impact

- Archivos nuevos: el esqueleto del proyecto, `scripts/grilla.mjs`, `scripts/caminos.mjs`, `public/caminos.geojson` (~7,5 MB, ~21.700 tramos) y `data-raw/overpass.json` (gitignoreado).
- Externos: Overpass, solo al correr el script.
