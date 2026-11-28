## Purpose
Mantener la red de caminos del departamento San Lorenzo (Santa Fe) que usan el mapa, la medición de barro y el ruteo local. La red sale de OpenStreetMap (Overpass) y se publica como `public/caminos.geojson`, con un Feature por way de OSM.

## ADDED Requirements

### Requirement: Descarga completa de la red
El script `scripts/caminos.mjs` SHALL descargar de Overpass todos los ways dentro del bbox de la grilla con `highway` en: track, unclassified, tertiary, tertiary_link, residential, living_street, road, motorway, motorway_link, trunk, trunk_link, primary, primary_link, secondary y secondary_link. La red MUST estar completa: si falta un tipo de calle, la parte de una ruta que pasa por él no se mide y el barro queda subestimado.

#### Scenario: Descarga con mirror caído
- **WHEN** el primer mirror de Overpass responde con error o no responde
- **THEN** el script prueba el siguiente mirror y guarda la respuesta cruda en `data-raw/overpass.json`

#### Scenario: Conversión sin red
- **WHEN** se ejecuta `node scripts/caminos.mjs --local`
- **THEN** el geojson se genera a partir de `data-raw/overpass.json`, sin pedir nada a Overpass

#### Scenario: Ningún mirror responde
- **WHEN** ningún mirror de Overpass devuelve una respuesta válida
- **THEN** el script falla con el error "Ningún mirror de Overpass respondió"

### Requirement: Clase de superficie de cada tramo
Cada tramo SHALL tener una `clase`, que es `pavimento`, `consolidado` o `tierra`, según estas reglas, en orden:
1. Rutas mayores (motorway, trunk, primary, secondary y sus `_link`) son `pavimento`, salvo que `surface` sea consolidado, `unpaved`, `dirt` o `ground`.
2. Con `surface` de pavimento (asphalt, concrete, paved, paving_stones, sett, concrete:plates, metal, wood, unhewn_cobblestone) son `pavimento`.
3. Con `surface` consolidado (compacted, gravel, fine_gravel, pebblestone, rock) son `consolidado`.
4. Con cualquier otro `surface` son `tierra`.
5. Sin `surface`, tertiary, tertiary_link, residential y living_street son `pavimento`, y el resto es `tierra`.

#### Scenario: Track sin etiqueta de superficie
- **WHEN** un way es `highway=track` sin `surface`
- **THEN** su clase es `tierra`

#### Scenario: Calle de pueblo sin etiqueta
- **WHEN** un way es `highway=residential` sin `surface`
- **THEN** su clase es `pavimento` (es una hipótesis a revisar: el 70 % de las etiquetadas son de asfalto u hormigón)

#### Scenario: Ruta secundaria de ripio
- **WHEN** un way es `highway=secondary` con `surface=gravel`
- **THEN** su clase es `consolidado`

### Requirement: Aptitud para camiones
Cada tramo SHALL llevar `camion: false` cuando Valhalla no deja pasar un camión por ahí: `hgv` es `no` o `discouraged`, `motor_vehicle` o `access` es `no` o `private`, o `maxweight` es menor a 20 t. `hgv=designated` o `hgv=yes` MUST marcarlo como apto aunque otras etiquetas lo restrinjan.

#### Scenario: Ruta con hgv=discouraged
- **WHEN** un way tiene `hgv=discouraged`
- **THEN** su propiedad `camion` es `false`

#### Scenario: Puente con límite de peso
- **WHEN** un way tiene `maxweight=10`
- **THEN** su propiedad `camion` es `false`

### Requirement: Propiedades de cada Feature
Cada Feature del geojson SHALL incluir `id` (índice correlativo), `osm_id`, `highway`, `surface` (o null), `nombre` (o null), `clase`, `camion`, `celda` (la celda de lluvia más cercana al centro del tramo) y `km`. Las coordenadas MUST redondearse a 5 decimales (~1 m).

#### Scenario: Asignación de celda
- **WHEN** se convierte un way
- **THEN** su `celda` es el id `r<fila>c<columna>` de la celda de la grilla de lluvia más cercana al promedio de sus coordenadas
