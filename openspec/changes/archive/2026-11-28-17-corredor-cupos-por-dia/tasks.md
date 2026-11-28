## 1. Modelo y reglas

- [x] 1.1 Agregar `cuposPorDia?: number` a `Solicitud` (`lib/tipos-corredor.ts`) y `diasComprometibles()` en `lib/sugerencias.ts`, con `fechaComprometible` como su primer elemento. Verificar con `pnpm typecheck` y que pasan los tests de fecha comprometible.
- [x] 1.2 `planBase`: candidatos con su primer día comprometible con lugar bajo el tope (contando confirmados y lo ya elegido), tomando `min(libres, falta, lugar)` y recalculando cada vuelta (decisión 2 de `design.md`). Verificar con `pnpm test`: todos los tests actuales de `tests/sugerencias.test.ts` pasan sin cambios.
- [x] 1.3 Factibilidad con el greedy en seco y los dos motivos del rojo (decisión 3). Plan B del mismo día (decisión 4). Verificar con `pnpm test`.
- [x] 1.4 Tests nuevos en `tests/sugerencias.test.ts` para los escenarios del spec: reparte en varios días (3, 3, 3, 1), día con barro (3, 0, 3, 3, 1), lo confirmado cuenta para el tope, sin tope como antes, día lleno que pasa al siguiente, rojo por tope con su motivo y sin consumir, plan B del mismo día, que las ediciones no pasan el tope, y un caso documentado en que el greedy en seco da rojo y un reparto mejor entraba. Verificar con `pnpm test`.

## 2. API y pantalla

- [x] 2.1 `POST /api/corredor/asignaciones`: rechazar con 409 si los cupos de un día, más los confirmados activos de la solicitud ese día, pasan `cuposPorDia`. Verificar con curl en demo: 409 con un día de más sin guardar nada, y 201 con el reparto sugerido.
- [x] 2.2 `Reparto.tsx`: "N cupos por día" en el encabezado, y el motivo corto del rojo por tope en el estado ("entran X de N cupos"). Verificar con `pnpm typecheck` y en el navegador.

## 3. Demo

- [x] 3.1 Elegir los topes de las 8 solicitudes con un script de una vez en el scratchpad que imprima color y cupos por día (decisión 8), cargarlos en `SOLICITUDES_BASE` y agregar a `tests/corredor-datos.test.ts` que todas tienen tope y que es menor que sus cupos. Verificar con `pnpm test`.
- [x] 3.2 Actualizar el comentario de cifras de `data/corredor.ts`, los textos del recorrido que citan cifras (`Recorrido.tsx`), y `docs/pendientes.md` (cerrar el punto 1 y anotar lo que quede).

## 4. Verificación

- [x] 4.1 En el navegador (demo y vivo): las solicitudes muestran cupos en varios días; el tope se ve en el encabezado; los tres colores en el inicio; el recorrido completo llega a "Listo"; − y + en un día con tope no lo pasan; confirmar funciona y lo confirmado se descuenta en otra solicitud.
- [x] 4.2 Correr `pnpm typecheck`, `pnpm test` y `openspec validate 17-corredor-cupos-por-dia --strict`.
