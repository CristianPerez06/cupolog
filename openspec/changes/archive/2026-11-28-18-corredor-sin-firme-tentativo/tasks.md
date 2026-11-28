## 1. Pantalla

- [x] 1.1 `TiraDias.tsx` y `VistaSemana.tsx`: sacar "firme", "tentativo", "completo", el rayado y su texto de ayuda; sacar `.tent` de `corredor.module.css`. Verificar con `pnpm typecheck` y en el navegador que los 7 días se ven iguales salvo los deshabilitados.
- [x] 1.2 Textos del semáforo en `Reparto.tsx` e `Inicio.tsx` ("Se cubre", "Se cubre, con menos confianza") y del recorrido en `Recorrido.tsx`. Verificar con `grep -ri "firme\|tentativ" components` sin resultados.

## 2. Datos

- [x] 2.1 Sacar `firme` de `DiaPlan` y `Sugerencia` (`lib/sugerencias.ts`), de `dias` en `app/api/corredor/sugerencias/route.ts` y de `components/corredor/tipos.ts`. Verificar con `pnpm typecheck` y `pnpm test`.

## 3. Verificación

- [x] 3.1 En el navegador (demo, claro y oscuro): la tira y la Semana sin firme, tentativo, completo ni rayado; los colores del semáforo iguales que antes con los textos nuevos; el recorrido completo. Correr `openspec validate 18-corredor-sin-firme-tentativo --strict`.
