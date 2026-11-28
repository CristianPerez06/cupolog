## 1. Modelo

- [ ] 1.1 Crear `lib/transitabilidad.ts` con `indiceLluvia`, `UMBRALES`, `RADIO_PIN_M` y `estadoTramo`, y su test. Verificar con vitest los escenarios del spec: [10, 20, 30] da 45,5; tierra con índice 30 da rojo; consolidado con 30 da amarillo; pavimento siempre verde; pin cortado en día seco da rojo; pin barro sobre rojo sigue rojo. Agregar un caso con la tormenta ([2.3, 86.1, 11.8] da ~64,3).
- [ ] 1.2 Crear `lib/geo.ts` con `aXY`, `aLngLat`, `distanciaM` y `bboxDe`, y verificar con un test que 0,01° de latitud son unos 1.113 m.
- [ ] 1.3 Agregar el tipo `Pin` y `TipoPin` en `lib/tipos.ts`, y crear `lib/caminos.ts` con `aTramos`, `tramosConPin` y `estados`. Verificar con tests: un pin a más de 50 m no cambia nada, y una celda sin datos se evalúa seca.

## 2. Servidor

- [ ] 2.1 Agregar `caminos()` y `estadosDe()` a `lib/server/datos.ts`. Verificar desde `spike/` que en `2025-08-20` casi toda la tierra queda en rojo y en `hoy` (sin lluvia) queda verde, sumando km por estado de los tramos no pavimentados.
