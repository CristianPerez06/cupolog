## Why

Las sugerencias del corredor se basan en una sola pregunta: **¿sale este lote este día?** Hay que responderla para unos 36 lotes × 7 días × ~30 escenarios, hacia cada uno de los 3 puertos del departamento (San Lorenzo, Pto. Gral. San Martín y Timbúes), que son los lugares de entrega que se eligen en la pantalla (cambio 14). Valhalla no sirve para eso (FOSSGIS: 1 pedido/s, 3 a 6 s por ruta con cortes). El Dijkstra local sobre `caminos.geojson` sí, y como todos los viajes de una solicitud van al mismo destino, alcanza con una corrida por (destino, día, escenario) desde el destino.

## What Changes

- `lib/salida-por-dia.ts` (puro): `barroDesdeDestino()`, un Dijkstra de un origen a todos que sale del destino con los mismos pesos que `caminoConMenosBarro`, y `tablaSalida()`, que arma la tabla `lote × día → probabilidad de salir sin barro` hacia un destino, con el barro mediano, la distancia y el tiempo de viaje.
- **"Sale sin barro"** = menos de 300 m de barro en el camino de menos barro, la misma tolerancia que `ACCESO_CORTADO_KM` del flete.
- Las corridas se deduplican por la firma de estados de la grilla: dos escenarios que dejan cada celda en el mismo estado comparten la corrida.
- `lib/salida.ts` exporta lo que hoy es interno (`red`, `enganche`, `nodoDe`, `Monticulo`) y saca el peso por tramo a `pesoTramo()`. `caminoConMenosBarro` no cambia de comportamiento.
- `caminoDelLote()`: el camino de menos barro de un lote al destino un día, tramo por tramo y con su estado, leído de la misma corrida, para dibujarlo en el mapa sin Valhalla.
- `lib/server/salida-por-dia.ts`: la tabla en caché por destino, pronóstico, ajustes, pins y lotes.

## Capabilities

### New Capabilities
- `salida-por-dia`: la probabilidad de que cada punto salga sin barro hacia un destino en cada uno de los 7 días, su distancia, su tiempo de viaje y el camino para dibujarlo.

### Modified Capabilities

## Impact

- Archivos nuevos: `lib/salida-por-dia.ts`, `lib/server/salida-por-dia.ts`, `tests/salida-por-dia.test.ts`, `spike/salida-por-dia.ts`.
- Archivos que cambian: `lib/salida.ts`. Solo exporta piezas y extrae `pesoTramo()`, sin cambios de comportamiento: los tests de ruteo tienen que seguir pasando igual.
- Depende del cambio 11 (`ArchivoPronostico`, `archivoLluviaDelDia`). No depende de los datos del corredor: recibe una lista de puntos `{ id, lat, lon }`.
- Sin servicios externos nuevos. La pantalla del corredor dibuja la ruta con `caminoDelLote()` y no usa Valhalla: la ruta aparece al instante al elegir un lote, como en el diseño CupoLog.
