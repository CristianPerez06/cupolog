## Context

Ver proposal.md y `docs/plan-corredor.md` (secciones 4.3 a 4.5). En `lib/salida.ts` ya están:

- `red(tramos)`: grafo en caché por `WeakMap` con nodos por coordenada (`clave6`) y aristas `{ a, m, tramo }`. Deja afuera los tramos con `camion === false`.
- `enganche(punto, tramos, maxM)`: el punto más cercano sobre un tramo (`t`, segmento `i`, fracción `f`, distancia `d`).
- `caminoConMenosBarro(origen, destino, tramos, est)`: Dijkstra con `PESOS = { rojo: 20, amarillo: 2, pavimento: 0.6, otro: 1 }` por metro. Engancha el origen a 300 m y el destino a 2.000 m, arranca por los dos nodos del segmento del origen con la fracción que corresponde y termina en cualquiera de los dos nodos del segmento del destino. Devuelve `barroM` (metros sobre tramos en rojo) y `largoM`.

**La red es no dirigida:** `red()` agrega cada arista en los dos sentidos con el mismo largo, y el peso depende solo del tramo. Entonces el costo mínimo de A a B es el mismo que de B a A, y un Dijkstra desde el destino da, para cada nodo, el mismo camino de menos barro que daría `caminoConMenosBarro` desde ese nodo. No hace falta invertir aristas.

Tamaño: unos 21.700 tramos con unos 106.000 puntos, así que un poco menos de 100.000 nodos.

## Goals / Non-Goals

**Goals:** la tabla para ~36 lotes hacia un destino en menos de 3 s en frío y al instante desde la caché, con el mismo criterio de "barro" que la ruta del productor; y el camino de un lote para dibujarlo al instante.

**Non-Goals:** rutas por calles con Valhalla (la pantalla del corredor no lo usa), modelar camiones o un tope diario en el destino, o cambiar los pesos.

## Decisions

### Cambios en `lib/salida.ts`
- Se exportan `red`, `enganche`, `nodoDe` y `Monticulo`, y los tipos `Red` y `Arista`.
- `pesoTramo(tramo, est, tramos)` sale del closure `peso` de `caminoConMenosBarro`, que lo pasa a usar. No cambia ninguna cuenta.

### `barroDesdeDestino(destino, tramos, est)`
- Engancha el destino a 2.000 m (como hoy) y siembra **sus dos nodos** con costo 0. Es equivalente a "llegar por cualquiera de los dos".
- Corre el Dijkstra completo y devuelve `Recorrida = { costo, barro, largo, minutos: Float64Array; previa: Int32Array }` por nodo. `previa` es el índice de la arista por la que se llegó a cada nodo (−1 en la siembra), para reconstruir el camino. `barro`, `largo` y `minutos` se acumulan sobre el camino de costo mínimo, como en `caminoConMenosBarro`. Devuelve null si el destino no engancha.
- **Corte temprano opcional:** recibe un `Set` de nodos objetivo y para cuando los saldó todos. Con 36 lotes repartidos por el departamento casi siempre recorre casi todo el grafo, pero no cuesta nada.

### Lectura de cada lote
- El enganche de cada lote (300 m, como el campo del productor) se calcula **una sola vez**, porque no depende del día.
- Para el segmento `(a, b)` con fracción `f` y largo `s`: `costo = min(costo[a] + f·s·w, costo[b] + (1−f)·s·w)`, con `w = pesoTramo(tramo del lote)`. El barro, el largo y los minutos son los del lado elegido más el pedazo parcial (barro solo si el tramo está en rojo). Es lo mismo que la siembra del origen en `caminoConMenosBarro`.
- Un lote que no engancha queda con `enRed: false` y probabilidad 0 todos los días. La interfaz lo marca como "lejos de un camino". El cambio 13 tiene un test para que no pase con los datos de ejemplo.

### Varios destinos
Los lugares de entrega son los 3 puertos del departamento que ya están en `ACOPIOS` (`puerto-sl`, `puerto-pgsm` y `puerto-timbues`, ver cambio 13). Cada tabla es **de un destino**: `tablaSalida()` recibe uno y el servidor arma una por cada destino que tenga solicitudes. Las corridas se deduplican por destino (la firma lleva el id del destino adelante). Con 3 destinos son a lo sumo 3 × 217 corridas sin deduplicar; con la tormenta, muchas menos. Los tres puertos están a menos de 10 km entre sí, así que muchas veces las probabilidades se parecen, pero los minutos y los km cambian.

### Camino de un lote (para dibujar)
`caminoDelLote(recorrida, lectura, tramos, est)` reconstruye con `previa` el camino del lote al destino y lo devuelve como `TramoCamino[] = { tramoId, nombre, clase, estado, largoM, coords }[]`, en orden del lote al destino, con el pedazo parcial del tramo del lote recortado en la fracción `f`. Tramos seguidos con el mismo `nombre` y `estado` se juntan. El servidor lo usa con los estados de la **mediana** del día (`archivoLluviaMediano`, cambio 11), que es lo que se muestra en el mapa. Reemplaza a Valhalla en la pantalla del corredor: es instantáneo y usa el mismo criterio que la probabilidad, así que lo que se dibuja coincide con lo que se calcula.

### Tolerancia de barro
`TOLERANCIA_BARRO_M = ACCESO_CORTADO_KM * 1000` (300 m), importado de `lib/flete.ts`. **Sale si `barroM < 300`.** No se usa 0 porque el enganche del lote ya admite hasta 300 m fuera de la red: los últimos metros de la salida del campo casi siempre son de tierra, y con 0 cualquier llovizna sobre esos metros daría "no sale". Además, es el mismo criterio con el que el flete decide que un acceso está cortado.

### Tiempo de viaje
Hipótesis sin calibrar, en km/h para un camión cargado: pavimento 60, consolidado 35, tierra 25, y en rojo 10 sobre cualquier superficie no pavimentada. Se acumulan los minutos sobre el camino elegido. En la tabla va la **mediana de los minutos entre los escenarios en que sale** (null si no sale en ninguno). Alcanza para la explicación ("1 h 40 min hasta el puerto") y para el aviso de lluvia en el viaje.

### `tablaSalida(p, puntos, destino, tramos, pins = [])`
```ts
export type SalidaDia = { dia: number; fecha: string; prob: number; barroM: number; largoM: number | null; minutos: number | null };
export type SalidaLote = { id: string; celda: string; enRed: boolean; dias: SalidaDia[] };
export type TablaSalida = {
  destinoId: string;
  fecha: string;
  dias: string[];          // las 7 fechas
  escenarios: number;
  fuente: ArchivoPronostico["fuente"];
  toleranciaM: number;
  corridas: number;        // corridas reales, después de deduplicar
  lotes: SalidaLote[];
};
```
Para cada día `d` y escenario `e`:
1. `est = estados(tramos, archivoLluviaDelDia(p, d, e), pins)`. Los pins (`cortado` o `barro`) valen para todos los días.
2. **Firma:** el estado se decide por celda y clase. La firma es, celda por celda, el estado de `consolidado` y de `tierra` (50 letras), más un sufijo con los pins. Si la firma ya se calculó, se reusa la `Recorrida`. Si no, se corre `barroDesdeDestino`.
3. Se lee cada lote.

`prob` es la proporción de escenarios en que sale, `barroM` es la mediana del barro y `largoM` es la mediana del largo del camino entre los escenarios en que sale (null si no sale en ninguno). El largo es la distancia que se muestra en km. Sin deduplicar serían 7 × 31 = 217 corridas. Con la tormenta, muchos días quedan todos en rojo o todos en verde, y la deduplicación los colapsa.

### Servidor
`lib/server/salida-por-dia.ts`: `tablaDe({ modo, destinoId, puntos, ajustes, pins })` usa `pronostico(modo)`, `aplicarAjustes`, `caminos()` y el destino de `ACOPIOS`. Guarda en un `Map` hasta 20 resultados, con la clave `destinoId | firmaPronostico | firma de ajustes | firma de pins | ids de puntos`. `caminoDe({ modo, destinoId, punto, dia, pins })` corre una sola vez el Dijkstra con la mediana del día (también en caché por la misma clave, sin los puntos) y devuelve `caminoDelLote()`. Si el pronóstico vivo cambia, la firma cambia y se recalcula solo.

## Risks / Trade-offs

- [Tiempo en frío] → si las corridas únicas pasan de ~50, puede tardar varios segundos. Se mide con `spike/salida-por-dia.ts`. Si hace falta: corte temprano, `Float32Array`, o precalcular la tabla del demo al arrancar.
- [Camino de menos costo ≠ camino de menos barro] → el Dijkstra minimiza el costo ponderado, no los metros de barro, igual que la ruta del productor. Puede haber un camino con un poco menos de barro y mucho más largo. Se acepta por coherencia entre las dos apps.
- [Tres destinos triplican el tiempo en frío] → se calculan en paralelo al primer pedido y quedan en caché; si hace falta, se precalculan las del demo al arrancar.
- [Pins viejos] → un pin `cortado` pesa todos los días. No hay vencimiento de pins (fuera de alcance).

## Medición (spike/salida-por-dia.ts, red real y pronóstico demo)

- Red: 39 ms la primera vez. Una corrida completa desde el destino: 17 ms.
- Tabla de los 36 lotes por destino, en frío: 1,4 a 1,6 s, con 103 corridas únicas de 210 (7 días × 30 escenarios). Los tres puertos, en el primer pedido de sugerencias: unos 5,5 s; después, 5 ms desde la caché.
- Equivalencia con `caminoConMenosBarro` en 6 lotes: el mismo barro y el mismo largo (diferencia < 1 m). El camino dibujado suma el mismo barro.
- Probabilidad media por día hacia San Lorenzo: 1,00 · 0,91 · 0,01 · 0,10 · 0,51 · 1,00 · 1,00.

### Notas de implementación
- `caminoDelLote()` recibe también el enganche del destino, para que el último pedazo llegue hasta el punto del destino sobre su tramo (el Dijkstra termina en los nodos de su segmento, como `caminoConMenosBarro`).
- Si los 5,5 s del primer pedido molestan en la demo, se pueden precalcular las tablas al arrancar el servidor.
