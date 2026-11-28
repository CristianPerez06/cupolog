# CupoLog

**CupoLog le dice al corredor de granos qué lotes cargar cada día para cumplir
sus cupos a tiempo, aunque llueva.**

En producción: **https://cupolog.vercel.app/**

## Qué hace

CupoLog es una herramienta de gestión para el corredor de granos del
departamento San Lorenzo (Santa Fe). Después de una tormenta, la tierra queda
en rojo y no hay ruta alternativa: lo que importa no es **por dónde** ir, sino
**cuándo** y **desde qué lote**. CupoLog cruza las solicitudes de entrega con
los lotes de los productores y el pronóstico de lluvia, y propone el reparto.

- **Solicitudes y lotes.** Cada solicitud tiene un lugar de entrega (los puertos
  de San Lorenzo, Pto. Gral. San Martín y Timbúes), un comprador, un grano, las
  toneladas y una ventana de fechas. La unidad es el cupo: un camión de 30 t.
- **Salida por día.** Para cada lote, destino y uno de los próximos 7 días,
  calcula la probabilidad de salir sin barro, el barro típico, los km y el
  tiempo de viaje, con el pronóstico por ensamble de Open-Meteo y la red de
  caminos de OSM.
- **Sugerencias de reparto.** Atiende las solicitudes por vencimiento y propone
  a qué lotes darles los cupos de cada día, explicando por qué: reparte el
  riesgo entre celdas de lluvia, usa lotes secos para lo urgente, prefiere días
  firmes y productores que cumplen, y avisa la merma por humedad. Las
  solicitudes que no llegan quedan en rojo con el motivo.
- **Ajuste y confirmación.** El corredor ve los cupos del día, el ranking de
  lotes (con el clima, el estado del camino y el camino en el mapa) y la vista
  de la semana, ajusta a mano y confirma las asignaciones en bloque.
- **Demo y vivo.** `?modo=demo` (por defecto) usa una tormenta real congelada
  (17/08/2025) y un recorrido guiado; `?modo=vivo` usa el pronóstico de hoy.

### Transitar, la app del productor

En [`/transitar`](https://cupolog.vercel.app/transitar) sigue la primera app,
Transitar: "¿llego hoy al acopio?". Estado de los caminos rurales según la
lluvia, ruta en camión con menos barro, flete de vuelta, reportes de caminos
cortados y alerta de viento. CupoLog reusa su motor (`lib/`).

## Tecnologías

- **[Next.js 16](https://nextjs.org/)** (App Router y route handlers en
  `app/api/`), **React 19** y **TypeScript**.
- **[MapLibre GL](https://maplibre.org/)** para los mapas.
- **[Supabase](https://supabase.com/)** (opcional) para pins, asignaciones y
  eventos; sin configurarlo, se guardan en memoria y en `.data/`. Esquema en
  [`supabase/schema.sql`](supabase/schema.sql).
- **Datos abiertos:** red de caminos de [OpenStreetMap](https://www.openstreetmap.org/)
  (Overpass), lluvia, pronóstico por ensamble (GFS) y viento de
  [Open-Meteo](https://open-meteo.com/), y ruteo en camión con
  [Valhalla](https://valhalla.github.io/valhalla/) (instancia pública de FOSSGIS).
- **[Vitest](https://vitest.dev/)**, Testing Library y happy-dom para los tests.
- **pnpm** y **[OpenSpec](https://github.com/Fission-AI/OpenSpec)** para planificar
  cada cambio.
- Deploy en **[Vercel](https://vercel.com/)**.

## Desarrollo

```sh
pnpm install
pnpm dev        # http://localhost:3000 (CupoLog) y /transitar
pnpm test
pnpm typecheck
```

Todas las variables de entorno son opcionales: ver [`.env.example`](.env.example).

## Cambios de OpenSpec

El plan se armó como cambios de OpenSpec que se aplican **en orden**
(cada uno asume aplicados los anteriores). Los aplicados quedan en
[`openspec/changes/archive/`](openspec/changes/archive) y sus specs en
[`openspec/specs/`](openspec/specs).

| # | Cambio | Qué construye |
|---|---|---|
| 01 | `red-de-caminos` | Proyecto Next.js base y la red de caminos de OSM (Overpass) |
| 02 | `lluvia` | Grilla, escenarios y lluvia de Open-Meteo |
| 03 | `transitabilidad` | Estado verde, amarillo o rojo de cada tramo |
| 04 | `interfaz-mapa` | Mapa, panel, escenarios y estados de carga |
| 05 | `ruteo-valhalla` | Cliente de Valhalla (FOSSGIS) con límites, caché y respaldo |
| 06 | `ruta-al-acopio` | Ruta con menos barro y su veredicto |
| 07 | `reportes-de-caminos` | Pins "cortado" y "con barro", en vivo |
| 08 | `flete-de-vuelta` | Cargas ordenadas por desvío con el barro del día |
| 09 | `casos-demo` | `?demo=realista\|optimista` y respaldo grabado de Valhalla |
| 10 | `alerta-de-viento` | Viento cruzado, aviso de vuelco y hora de salida |
| 11 | `corredor-pronostico` | Pronóstico por ensamble a 7 días y escenario congelado para la demo |
| 12 | `corredor-salida-por-dia` | Tabla lote × día desde cada destino |
| 13 | `corredor-datos` | Modelo, datos de ejemplo, almacén y sistema de diseño de CupoLog |
| 14 | `corredor-sugerencias` | Reparto de cupos, ranking de lotes y pantalla de CupoLog |
| 15 | `corredor-planificacion` | Seguimiento de las asignaciones (postergado) |
| 16 | `corredor-dias-sin-cupos` | Días sin cupos deshabilitados (en curso) |

### Cómo aplicarlos

Para cada cambio, en orden:

1. `/opsx:apply <cambio>`: implementa las tareas de `tasks.md`.
2. Verificar lo que pide cada tarea.
3. `/opsx:archive <cambio>`: pasa sus specs a `openspec/specs/`.

Los `design.md` traen las decisiones y las lecciones aprendidas en la primera
versión (límites reales de FOSSGIS, la salida del campo hasta el primer cruce,
las colectoras de tierra, el worker de MapLibre). Leerlos antes de aplicar.

## Límites de Valhalla (FOSSGIS)

La instancia pública de FOSSGIS (`valhalla1.openstreetmap.de`) pide un pedido
por segundo y el header `X-Client-Id`. Sus límites reales no son los de la
documentación general. Se verificaron en vivo con `pnpm tsx spike/valhalla.ts`:

| Límite | Valor | Error al pasarse | Verificado |
|---|---|---|---|
| Vértices en total en `exclude_polygons` | 100 | 176 | 27/11/2026 |
| Perímetro total de los polígonos | 10 km | | 27/11/2026 |
| `exclude_locations` | 50 | 157 con 51 | 28/11/2026 |
| Puntos por ruta | 10 | 150 con 11 | 28/11/2026 |
| Celdas por matriz (sources × targets) | 100 | 150 | 27/11/2026 |

`lib/exclusiones.ts` y `lib/valhalla.ts` se quedan siempre dentro de estos
límites: hasta 50 cortes como puntos y 25 como triángulos (75 en total), y las
matrices en bloques de hasta 10×10.

Variables opcionales en [`.env.example`](.env.example).

## Casos de demo

`?demo=realista` (por defecto) u `?demo=optimista` eligen el campo y el
acopio iniciales. En "Tormenta de agosto", hacia la Terminal portuaria San
Lorenzo:

| Caso | Campo | Resultado |
|---|---|---|
| realista | Campo La Esperanza (ejemplo) | "No se llega hoy sin pasar por barro": 5,8 km de barro en la ruta de siempre y 2,8 km en la de menos barro |
| optimista | Campo Los Aromos (ejemplo) | "Se llega, con desvío": de 56 min con 5,2 km de barro a 61 min sin barro |

## Red de caminos y respaldo de Valhalla

Las rutas dependen de la red de caminos y de las respuestas de Valhalla, así
que las dos están fijas en el repo para que los resultados sean reproducibles:

- `public/caminos.geojson` es una descarga de OSM con 21.749 tramos. `pnpm
  datos:caminos` baja la red de hoy, que ya es otra (21.822 tramos el
  28/11/2026): regenerarla cambia las rutas.
- `data/valhalla-congelado.json` guarda las respuestas de Valhalla de los
  casos de demo y del flete. Las respuestas de FOSSGIS cambian con el tiempo,
  así que sin el respaldo algunos desvíos del flete dan distinto.
- Los cuerpos de los pedidos se arman siempre igual (coordenadas redondeadas
  con `toFixed(6)`, sin `type` en los puntos de corte), porque la clave del
  respaldo es el hash del endpoint y el cuerpo.

`pnpm congelar` agrega al respaldo las respuestas que falten sin pisar las que
ya están. Hay que volver a correrlo si cambia la red o el algoritmo de ruteo.

## Datos de viento

`pnpm datos:viento` baja del archivo histórico de Open-Meteo el viento por
hora (ráfaga, velocidad y dirección a 10 m) de cada escenario para las 25
celdas y lo escribe en `public/viento/<fecha>.json`. Para "Hoy" se usa el
pronóstico de hoy y mañana (48 h), guardado una hora en memoria.

La alerta de viento cruzado se calcula en el navegador sobre la ruta o el
recorrido que ya llegó (`lib/viento.ts`), con la hora de salida elegida en
"Salgo a las": aviso desde 60 km/h de ráfaga cruzada y peligro desde 80, y con
el camión vacío el aviso pasa a peligro. **Los umbrales son hipótesis del
modelo**, igual que los de lluvia: hay que calibrarlos con referencias de
Vialidad o de transportistas antes de mostrarlos a usuarios reales. El viento
no cambia la elección de la ruta. Más detalle en
[`docs/presentacion.md`](docs/presentacion.md).
