## 1. Base

- [ ] 1.1 Crear `lib/tipos.ts` con los tipos del diseño y `lib/grilla.ts` con `FILAS`, `COLUMNAS`, `PASO` y `celdasGrilla()` iguales a `scripts/grilla.mjs`. Verificar con un test que `celdasGrilla()` da 25 celdas y `r2c2` en (−32,775, −60,875).
- [ ] 1.2 Crear `data/demo.ts` con `ESCENARIOS` y verificar con `pnpm typecheck`.

## 2. Datos de lluvia

- [ ] 2.1 Crear `scripts/lluvia.mjs` (fechas por argumento, por defecto `2025-08-20` y `2025-05-19`) y el script `datos:lluvia`. Correrlo y verificar que `public/lluvia/2025-08-20.json` tiene las 25 celdas y que el centro (`r2c2`) da un índice de unos 59 a 64 mm.
- [ ] 2.2 Crear `lib/server/datos.ts` con `lluviaDeHoy()`, `lluvia(escenario)` y `esEscenario()`. Verificar desde un script en `spike/` los tres escenarios, y que "hoy" devuelve las 25 celdas.
- [ ] 2.3 Crear `GET /api/lluvia` (por defecto `hoy`, 400 con `{ error: 'Escenario desconocido' }`) y agregar `outputFileTracingIncludes` en `next.config.ts`. Verificar con curl los tres escenarios, uno inválido y sin parámetro.
