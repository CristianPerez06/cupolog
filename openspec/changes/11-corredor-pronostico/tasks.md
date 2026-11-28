## 1. Tipos y funciones puras

- [ ] 1.1 Agregar `ModoCorredor`, `ArchivoPronostico` y `AjusteLluvia` a `lib/tipos.ts`.
- [ ] 1.2 Crear `lib/pronostico.ts` con `lluviasDelDia`, `archivoLluviaDelDia`, `medianaDelDia`, `archivoLluviaMediano`, `aplicarAjustes` y `firmaPronostico`.
- [ ] 1.3 `tests/pronostico.test.ts`: la ventana de los días 1 y 3, el día 1 igual a `[anteayer, ayer, hoy]`, `estados()` con el archivo del día, la mediana, los ajustes por celda y para todas (sin negativos y sin tocar el original), y que con ajustes vacíos devuelve el mismo objeto.

## 2. Escenario congelado

- [ ] 2.1 Crear `scripts/pronostico.mjs` (archivo histórico, escenario 0 real, 29 perturbados con mulberry32) y el script `datos:pronostico` en `package.json`.
- [ ] 2.2 Generar `public/pronostico/2025-08-17.json`. Verificar que correrlo dos veces da el mismo archivo y que el escenario 0 coincide con el histórico el 19/08. Anotar en el design las medianas de `r2c2` que imprime.

## 3. Modo vivo

- [ ] 3.1 `spike/pronostico.ts`: pedir el ensamble para 2 coordenadas y confirmar los nombres de los campos, la cantidad de miembros y las horas locales.
- [ ] 3.2 Crear `lib/server/pronostico.ts` con `pronostico(modo)`, `FECHA_DEMO`, la caché de una hora con el pedido compartido, el respaldo `sin-ensamble` y el seco.
- [ ] 3.3 Crear `GET /api/corredor/pronostico`. Verificar con curl `?modo=demo`, `?modo=vivo` (31 escenarios, `fuente: "ensamble"`) y `?modo=otro` (400).

## 4. Cierre

- [ ] 4.1 Correr `pnpm typecheck` y `pnpm test`. Los tests de la app del productor tienen que seguir pasando sin cambios.
