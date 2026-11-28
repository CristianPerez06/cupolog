## 1. Proyecto base

- [x] 1.1 Crear el proyecto Next.js 16 (App Router, TypeScript estricto, pnpm, `"type": "module"`, alias `@/*`) con una página mínima, vitest y tsx, y los scripts `dev`, `build`, `start`, `typecheck` y `test`. Verificar que `pnpm typecheck`, `pnpm build` y `pnpm test` (con un test trivial) pasan.
- [x] 1.2 Agregar `data-raw/` y `.data/` al `.gitignore` y verificar con `git status` que no aparecen.

## 2. Red de caminos

- [x] 2.1 Crear `scripts/grilla.mjs` con `BBOX`, `FILAS`, `COLUMNAS`, `PASO`, `celdas()` y `celdaDe()` como dice el diseño. Verificar con node que `celdas()` da 25 celdas y que `r2c2` está en (−32,775, −60,875).
- [x] 2.2 Crear `scripts/caminos.mjs` con la descarga (dos mirrors, User-Agent, `--local`), `clase(highway, surface)`, `pasaCamion(tags)` y la conversión a Features, y el script `datos:caminos`. Verificar con tests de vitest de `clase` los escenarios del spec (track sin surface → tierra; residential sin surface → pavimento; secondary con gravel → consolidado).
- [x] 2.3 Correr `pnpm datos:caminos` y verificar que `public/caminos.geojson` tiene unos 21.700 tramos, que el resumen impreso da del orden de 1.800 km de tierra, 900 de consolidado y 3.800 de pavimento, y que hay tramos con `camion: false`.
