## Why

Para presentar la app hacen falta casos reproducibles: uno realista (en la tormenta no se llega sin barro) y uno optimista (hay un desvío limpio). Además, la demo no puede depender de que FOSSGIS responda en el momento.

## What Changes

- `?demo=realista|optimista` en la URL elige el campo y el acopio iniciales. La app normal no lo usa.
- `DEMOS` en `data/demo.ts`, en reemplazo del campo inicial fijo del cambio 06.
- `pnpm congelar`: graba en `data/valhalla-congelado.json` todas las respuestas de Valhalla de la demo.

## Capabilities

### New Capabilities
- `casos-demo`: los casos de demostración elegibles por URL, los datos de ejemplo y el respaldo grabado de Valhalla.

### Modified Capabilities

## Impact

- Archivos nuevos: `scripts/congelar.ts`.
- Archivos que cambian: `data/demo.ts` (`DEMOS`, `DemoId` y `esDemo`), `app/page.tsx` (async: lee `searchParams`, que en Next 16 es una Promise), `components/App.tsx` (prop `demo`), `package.json` (`"congelar": "TRANSITAR_GRABAR=1 tsx scripts/congelar.ts"`) y `data/valhalla-congelado.json`, que se vuelve a grabar.
