## Context

Ver proposal.md. Términos de FOSSGIS: un pedido por segundo, header `X-Client-Id` con el nombre de la aplicación, y crédito a OpenStreetMap, Valhalla y FOSSGIS. Los límites reales se probaron el 27/11/2026 y no son los que dice la documentación general:

| Límite | Valor | Error al pasarse |
|---|---|---|
| Vértices en total en `exclude_polygons` | 100 | 176 |
| Perímetro total de los polígonos | 10 km | |
| `exclude_locations` | 50 | 157 con 51 |
| Puntos por ruta | 10 | 150 |
| Celdas por matriz (sources × targets) | 100 | 150 |

## Goals / Non-Goals

**Goals:**
- Nunca pasarse de los límites.
- Nunca dos pedidos iguales.
- Que la demo ande sin red hacia FOSSGIS.

**Non-Goals:**
- Un Valhalla propio.
- Elegir la ruta por otros criterios que el tiempo (eso lo hace el cambio 06 cortando).

## Decisions

### Cuerpos (`lib/valhalla.ts`)
- `VALHALLA_URL = process.env.VALHALLA_URL?.trim() || 'https://valhalla1.openstreetmap.de'` y `CLIENT_ID` igual, con `'transitar-demo'` por defecto. Se usa `||` y no `??`, porque en Vercel una variable cargada vacía tiene que contar como ausente.
- `costing: 'truck'` con `costing_options.truck.use_tracks = 0.5`.
- `OpcionesRuteo = { exclusiones?: Anillo[], puntosExcluidos?: LngLat[], dePaso?: boolean }`:
  - `exclusiones` se manda como `exclude_polygons`;
  - `puntosExcluidos` como `exclude_locations`;
  - con `dePaso`, los puntos intermedios van con `type: 'through'`.
- Ruta: `units: 'kilometers'` y `directions_type: 'none'`. Coordenadas con 6 decimales.
- `leerRuta`:
  - lee `trip.status === 0`, `summary.length` (km) y `summary.time` (s), y por cada leg su `shape` decodificada a precisión 6 y su `summary`;
  - la línea total concatena las piernas sin repetir el punto de unión;
  - devuelve `{ km, minutos, linea, piernas: [{ km, minutos, linea }] }`.
- `leerMatriz` acepta `sources_to_targets` como lista de filas o plana, y devuelve minutos o null.
- `esSinCamino(status, body)`: status 400 con `error_code` en {154, 170, 171, 442, 443}.
- **`exclude_unpaved` no sirve:** Valhalla trata como pavimentados los caminos sin `surface`. No usarlo para esquivar la tierra.

### Exclusiones (`lib/exclusiones.ts`)
- `LADO_CORTE_M = 30`, `LADO_PIN_M = 60`, `MAX_VERTICES = 100`, `VERTICES_POR_CORTE = 4`, `MAX_POLIGONOS = 25`, `MAX_PUNTOS = 50` y `MAX_CORTES = 75`.
- `Corte = { centro, ladoM, tramoId, motivo: 'rojo' | 'pin' }`.
- `excluir(cortes)`:
  - los primeros 50 de motivo `rojo` van como `puntosExcluidos`;
  - el resto (primero los pins) como triángulos de su lado, hasta 25.
- `perimetroKm(cortes)`.
- Por qué triángulos: Valhalla cierra el anillo por dentro, así que un triángulo gasta 4 vértices y un cuadrado 5. 30 m de lado alcanza para cortar el camino sin tocar el que se cruza en la esquina. `triangulo(centro, ladoM)` va en `lib/geo.ts` como anillo abierto.

### Cliente (`lib/server/valhalla-cliente.ts`)
- La clave de caché es `sha1(endpoint + JSON(cuerpo))`. Se busca en orden: memoria (LRU de 500), `data/valhalla-congelado.json` y FOSSGIS.
- Turnos: `proximoTurno = max(ahora, proximoTurno) + 1100`. Después de esperar el turno, `signal?.throwIfAborted()`.
- `fetch` con `AbortSignal.timeout(TIMEOUT_MS)`, donde `TIMEOUT_MS = Number(env) > 0 ? Number(env) : 8000`, y headers `X-Client-Id` y `User-Agent: <CLIENT_ID>/0.1`.
- Los errores no se guardan.
- Con `TRANSITAR_GRABAR=1`, las respuestas nuevas se agregan al respaldo y `guardarRespaldo()` lo escribe.
- Las líneas de las rutas se redondean a 5 decimales.
- `estadisticas = { enVivo, respaldo, memoria, errores }`.
- `ruta(puntos, opciones, signal?)` y `matriz(sources, targets, opciones)` devuelven `{ tipo: 'ok', valor } | { tipo: 'sin-camino' } | { tipo: 'error', detalle }`.
- Si el pedido se cancela, el `AbortError` se vuelve a lanzar, no se convierte en error.

## Risks / Trade-offs

- [FOSSGIS lento] → con cortes, una ruta tarda de 3 a 6 s en vivo. El respaldo congelado cubre la demo.
- [El respaldo queda viejo si cambia la red o el algoritmo] → volver a grabarlo con `pnpm congelar` (cambio 09).
