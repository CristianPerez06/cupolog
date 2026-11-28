## Context

El repo está vacío. Ver proposal.md. La red se baja una sola vez y queda como archivo estático: la app nunca consulta a Overpass mientras funciona (la consulta tarda de 10 a 60 s, las instancias públicas piden no usarse como backend y los caminos cambian poco).

## Goals / Non-Goals

**Goals:** un geojson completo y reproducible con `pnpm datos:caminos`.

**Non-Goals:** actualización automática de la red, otros departamentos, vector tiles.

## Decisions

### Proyecto base
Next.js 16 App Router con `"type": "module"`, TypeScript `~6`, React 19, vitest y `tsx` para correr scripts TS. Scripts de package.json: `dev`, `build`, `start`, `typecheck` (`tsc --noEmit`), `test` (`vitest run`), `datos:caminos` (`node scripts/caminos.mjs`). Alias `@/*` a la raíz. Agregar `data-raw/` y `.data/` al `.gitignore`.

### La grilla
`scripts/grilla.mjs` exporta `BBOX = { sur: -33.0, oeste: -61.1, norte: -32.55, este: -60.65 }`, `FILAS = COLUMNAS = 5`, `PASO = 0.1`, `celdas()` (fila 0 al norte desde lat −32,575; columna 0 al oeste desde lon −61,075; ids `r<fila>c<columna>`) y `celdaDe(lon, lat)` (redondeo al índice más cercano, acotado a la grilla). El cambio 02 crea la copia TypeScript (`lib/grilla.ts`) para la app.

### La consulta
```
[out:json][timeout:120];way[highway~"^(track|unclassified|tertiary|tertiary_link|residential|living_street|road|motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link)$"](sur,oeste,norte,este);out tags geom;
```
Mirrors en orden: `https://overpass-api.de/api/interpreter` y `https://overpass.kumi.systems/api/interpreter`. POST `application/x-www-form-urlencoded` con `data=<query>`. **Sin header `User-Agent`, Overpass responde 406**: mandar uno con el nombre de la app.

**Lección aprendida:** la primera versión bajaba solo track, unclassified y tertiary. La ruta "limpia" de la demo hacía 2,6 km por calles de tierra de un pueblo que no estaban en la red, y ese barro no se contaba. La red tiene que tener todo por donde rutea Valhalla, incluidas calles, rutas y autopista.

### Clasificación
Las reglas están en el spec. Conjuntos:
- Pavimento: asphalt, concrete, paved, paving_stones, sett, concrete:plates, metal, wood, unhewn_cobblestone.
- Consolidado: compacted, gravel, fine_gravel, pebblestone, rock.
- Las rutas mayores (motorway, trunk, primary, secondary y sus `_link`) están para saber dónde un camino de tierra toca el asfalto.
- Hipótesis a revisar: en la zona, el 87 % de los tertiary etiquetados y el 70 % de las calles etiquetadas son de asfalto u hormigón. Por eso, sin `surface`, cuentan como pavimento.

### Aptitud para camiones
`hgv=discouraged` también cuenta como prohibido, porque así lo interpreta Valhalla. Por ejemplo, la vieja RN9 (RN 1V09) tiene la autopista al lado y tramos así (la primera versión contó unos 1.200; la descarga del 28/11/2026 da 267 con `hgv=discouraged` en todo el departamento, de 2.858 sin paso de camión, la mayoría por `access=private`). Orden de evaluación: `hgv` no o discouraged da false; `hgv` designated o yes da true; `motor_vehicle` o `access` no o private da false; `maxweight` menor a 20 da false.

### Formato
Un Feature por way, con `id` correlativo igual a su índice (la app indexa los estados por ese id), `km` con 3 decimales y coordenadas a 5 decimales. `--local` convierte `data-raw/overpass.json` sin red.

## Risks / Trade-offs

- [Overpass caído o 502] → se prueba el otro mirror; reintentar más tarde.
- [El id correlativo cambia al regenerar] → no persistir ids; si algún día se guarda algo por tramo, usar `osm_id`.
- [Calles sin `surface` asumidas pavimento] → hipótesis documentada, a revisar con datos.
