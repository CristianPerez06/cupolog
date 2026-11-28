## Context

Ver proposal.md. Los pins (tipo `Pin = { id, lat, lon, tipo: 'cortado' | 'barro', nota, creado_en }`) llegan en el cambio 07. Acá alcanza con el tipo y con recibirlos como parámetro.

## Goals / Non-Goals

**Goals:** el estado de los ~21.700 tramos en milisegundos, en el navegador y en el servidor.

**Non-Goals:** calibrar los umbrales (son hipótesis) ni tener en cuenta el secado por sol o viento.

## Decisions

### Fórmula y umbrales (`lib/transitabilidad.ts`)
- `indiceLluvia([anteayer, ayer, hoy]) = 1.0·hoy + 0.6·ayer + 0.35·anteayer`.
- `UMBRALES`:
  - pavimento: amarillo y rojo en `Infinity`
  - consolidado: amarillo 25, rojo 50
  - tierra: amarillo 10, rojo 25
- `RADIO_PIN_M = 50`.
- `estadoTramo(clase, lluvias, pinCerca)`:
  - con un pin `cortado` cerca, rojo;
  - si no, el estado que da la lluvia;
  - con un pin `barro`, sube como mínimo a amarillo.

Comentar en el código que los umbrales son hipótesis a calibrar.

### Geometría (`lib/geo.ts`)
Proyección equirectangular centrada en lat −32,78 (`M_POR_GRADO = 111_320`). A 50 km el error es menor a un metro, y así no hace falta Turf. Funciones:
- `aXY(lng, lat)`, `aLngLat([x, y])` y `distanciaM(a, b)`.
- `bboxDe(coords)`.

Los cambios 05 y 06 agregan `LineaIndexada`, `solapes`, `preferirPavimento` y `triangulo`.

### Caminos (`lib/caminos.ts`)
- `aTramos(fc)` convierte el geojson a `Tramo[]` con su bbox.
- `tramosConPin(tramos, pins)` busca el tramo más cercano a cada pin, filtrando antes por bbox con un margen de 0,001°. Si está a 50 m o menos, lo marca; `cortado` gana sobre `barro`.
- `estados(tramos, lluvia, pins)` devuelve `Estado[]` indexado por `props.id`. Una celda sin datos cuenta como `[0, 0, 0]`.

### Servidor
`caminos()` lee `public/caminos.geojson` una vez y lo guarda en memoria. `estadosDe(escenario, pins)` combina la red, la lluvia del escenario y los pins.

## Risks / Trade-offs

- [Umbrales sin calibrar] → se documentan como hipótesis en el código y en la interfaz.
