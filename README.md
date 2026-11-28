# transitar

Transitar, desde cero: "¿llego hoy al acopio?". Estado de los caminos rurales
del departamento San Lorenzo (Santa Fe) según la lluvia, ruta en camión con
menos barro, flete de vuelta, reportes de caminos cortados y alerta de viento.

Todavía no hay código: el plan está en [`openspec/changes/`](openspec/changes),
como diez cambios de OpenSpec que se aplican **en orden**. Cada uno asume
aplicados los anteriores.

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

## Cómo aplicarlos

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
