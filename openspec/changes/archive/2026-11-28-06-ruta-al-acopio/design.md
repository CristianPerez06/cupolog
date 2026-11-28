## Context

Ver proposal.md. Es el cambio más delicado. Las decisiones de abajo salen de bugs reales encontrados al probar contra FOSSGIS; respetarlas evita repetirlos.

## Goals / Non-Goals

**Goals:**
- Una medición honesta del barro.
- La alternativa con menos barro en pocos segundos.
- Que un campo metido en la tierra nunca quede "sin camino" por culpa de los cortes.

**Non-Goals:**
- Prometer siempre una ruta sin barro. En la tormenta casi ningún campo de tierra sale limpio, y lo correcto es decir "no se llega sin barro".

## Decisions

### Acopios (`data/demo.ts`)
```ts
export const ACOPIOS: Acopio[] = [
  { id: 'puerto-sl', nombre: 'Terminal portuaria San Lorenzo', lat: -32.735, lon: -60.722, puerto: true },
  { id: 'puerto-pgsm', nombre: 'Terminal Puerto Gral. San Martín', lat: -32.7, lon: -60.727, puerto: true },
  { id: 'puerto-timbues', nombre: 'Terminal Timbúes', lat: -32.66, lon: -60.765, puerto: true },
  { id: 'acopio-aldao', nombre: 'Acopio Aldao', lat: -32.7046, lon: -60.816, puerto: false },
  { id: 'acopio-lp', nombre: 'Acopio Luis Palacios', lat: -32.7798, lon: -60.9072, puerto: false },
  { id: 'acopio-sjs', nombre: 'Acopio San Jerónimo Sud', lat: -32.8789, lon: -61.023, puerto: false },
  { id: 'acopio-lvl', nombre: 'Acopio Lucio V. López', lat: -32.7126, lon: -61.0216, puerto: false },
  { id: 'acopio-serodino', nombre: 'Acopio Serodino', lat: -32.6037, lon: -60.9474, puerto: false },
]
```
Campo inicial (el cambio 09 lo pasa a `DEMOS.realista`): "Campo La Esperanza (ejemplo)", lat −32,87129, lon −61,06793, con destino `puerto-sl`.

### Medición (`lib/geo.ts`)
- `LineaIndexada(linea, celdaM = 200)`: segmentos en metros, metros acumulados y una grilla de celdas para buscar cerca. Expone `ubicar(p) → { dist, pos, punto }` (Infinity a más de una celda), `distancia(p)`, `largoM`, `bbox` y `cerca(bbox)`.
- `solapes(ruta, tramos, { toleranciaM = 15, minimoM = 60 })`:
  - filtra antes por bbox y por `cerca()`, sin lo cual con ~21.700 tramos tardaba 200 ms;
  - muestrea cada tramo cada 10 m, y las corridas de muestras a 15 m o menos de la ruta, de 60 m o más, son partes recorridas;
  - devuelve `Solape = { tramoId, largoM, centro, puntos (cada ~100 m), desdeM, hastaM }`.
- `preferirPavimento(solapes, esPavimento, ruta)`:
  - une los intervalos de la ruta que van por pavimento, con una tolerancia de 20 m;
  - resta esos intervalos de los solapes de tierra, y descarta los que quedan con menos de 60 m.
  - **Por qué:** al costado de muchas rutas corre una colectora de tierra a menos de 15 m. Un camión por el asfalto contaba como barro, y el corte en la colectora cortaba la ruta nacional.

### Salida y llegada (`lib/exclusiones.ts`)
- `cruces(tramos)`: los nodos compartidos por dos o más tramos y las puntas de cada tramo (clave con 6 decimales, en caché por `WeakMap`).
- `extremos(linea, nodos)`:
  - `salidaM` es el primer cruce a 8 m o menos de la ruta y a 25 m o más del origen;
  - `llegadaM` es el último a 25 m o más del destino;
  - sin cruces, 400 m (o media ruta).
- `enExtremos(solape, e)` da los metros del solape en la salida o la llegada.
- `cortable(solape, linea, e)` da la parte del solape a más de 60 m de los extremos, o null si queda menos de 30 m.
- **Lección:** antes la salida era "el tramo rojo que arranca a menos de 400 m", y eximía caminos enteros de 5 km. Desde un campo sobre un camino de tierra largo, la ruta iba kilómetros por el barro sin probar otra.

### Cortes
- `puntosDeCorte(s)`: el centro, o un punto cada ~900 m si el solape es largo, para que la ruta no vuelva a entrar más adelante.
- `nuevosCortes(rojos, previos, max = 75)`: primero los solapes más largos, sin repetir a menos de 100 m de otro corte.

### `rutear(origen, destino, tramos, est, pins, signal?)` (`lib/server/rutear.ts`)
1. Pide la ruta normal y la mide con `medir()`. Resultado: `{ resumen: { km, minutos, linea, rojoKm, amarilloKm, rojoExtremoKm }, rojos: cortables }`.
2. Pins `cortado` a 150 m o menos de la ruta: se cortan proyectados sobre la ruta, con triángulos de 60 m. Un pin marcado con el dedo rara vez cae sobre el camino.
3. `buscar(puntos, base, dePaso, protegida?)`, hasta `MAX_VUELTAS = 8`:
   - el primer lote son los pins;
   - después, los pins nuevos y `nuevosCortes` de los rojos de la ruta actual;
   - se pide con `excluir()` de todos los cortes acumulados;
   - si da "sin camino" y hay más de un rojo en el lote, se reintenta con la mitad; si hay uno solo, se marca inevitable y no se vuelve a probar; si eran solo pins, se corta.
   - Se queda la candidata de menor puntaje (`rojoKm + rojoExtremoKm + 1000` si pasa por un pin), cuando mejora en más de 0,05.
4. Si el mejor puntaje sigue por encima de 0,3, `caminoConMenosBarro()` (abajo). Si ese camino tiene al menos 0,1 km menos de barro, se pide una ruta por sus `pasos` con `dePaso: true` y se repite `buscar` sin cortar a menos de 30 m de ese camino.
5. Resultado:
   - `normal`, y `alternativa` (null si la normal ya era la mejor);
   - `extraMin` y `extraKm`;
   - `sinCaminoLimpio` (si quedan más de 0,2 km de rojo o pasa por un pin);
   - `normalPasaPorPin`;
   - `cortes` (centro, lado y motivo), `perimetroKm` y `vueltas`.
   - Con `TRANSITAR_DEBUG`, se loguea cada vuelta.

**Por qué el paso 4:** cortar los rojos empuja a Valhalla al siguiente camino de tierra, el resultado depende del orden de los cortes, y muchos lotes encierran al campo (442).

### `caminoConMenosBarro` (`lib/salida.ts`)
- Grafo de la red sin los tramos con `camion: false`, con nodos por coordenada de 6 decimales y en caché por `WeakMap`.
- Pesos por metro: rojo 20, amarillo 2, pavimento 0,6 y lo demás 1.
- El origen se engancha al segmento más cercano a 300 m o menos, y el destino a 2.000 m o menos. El prefiltro por bbox tiene un margen de `maxM / 90_000` grados: con un margen fijo de 0,003° no encontraba nada.
- Dijkstra con un montículo binario, arrancando por los dos nodos del segmento del origen.
- El camino se agrupa en corridas por tramo; la primera arranca en el origen, porque sin eso la salida no tenía punto de paso.
- Un punto de paso en la mitad de cada corrida de 60 m o más: primero las de tierra, después las de asfalto más largas, hasta 8, en el orden del camino.
- Devuelve `{ pasos, linea, barroM, largoM }` o null.

### API e interfaz
- `POST /api/ruta` recibe `{ escenario, origen: { lat, lng }, acopioId }`:
  - pasa `req.signal` a `rutear`, y si el pedido se cancela responde 499 sin cuerpo;
  - un resultado con error responde 502;
  - fuera de producción agrega una línea a `.data/rutas.jsonl`.
- `maxDuration = 60`.
- En `App.tsx`, la pestaña de ruta tiene:
  - "Desde" con "Cambiar", que pasa a modo `campo` y toma el próximo clic como "Campo elegido en el mapa";
  - "Hasta" con un select de acopios;
  - `VeredictoRuta` con los cuatro veredictos del spec, la tabla (la ruta de siempre tachada si hay alternativa), los avisos y el detalle de cortes y vueltas.
- El mapa dibuja la normal y la alternativa, los marcadores de campo y acopio, y los cortes si la casilla está activa.
- La clave de encuadre es `ruta|escenario|campo|acopio|hayAlternativa`.
- El pedido se repite al cambiar escenario, campo, acopio o la firma de los pins.

## Risks / Trade-offs

- [Tiempo en vivo: de 3 a 6 s por la cadencia de 1 pedido/s] → tarjeta de "calculando" y respaldo congelado.
- [Barro fuera del geojson] → medir la cobertura con un spike (qué parte de la ruta no está a 15 m o menos de ningún tramo) al revisar casos raros.
