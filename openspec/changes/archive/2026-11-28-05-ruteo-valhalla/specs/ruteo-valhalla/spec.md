## Purpose
Ser el único punto de contacto con Valhalla (instancia pública de FOSSGIS) para rutas y matrices de tiempos en camión: respetar sus términos y límites, evitar pedidos repetidos y permitir que la demo funcione aunque FOSSGIS esté lento o caído.

## ADDED Requirements

### Requirement: Términos de uso de FOSSGIS
El cliente SHALL hacer como máximo un pedido por segundo a Valhalla (un turno cada 1,1 s), enviar `X-Client-Id` y `User-Agent` con el nombre de la aplicación (`VALHALLA_CLIENT_ID`, por defecto `transitar-demo`), y la interfaz MUST dar crédito a OpenStreetMap, Valhalla (FOSSGIS) y Open-Meteo. La URL MUST poder cambiarse con `VALHALLA_URL`; una variable vacía cuenta como ausente.

#### Scenario: Dos pedidos simultáneos
- **WHEN** llegan dos pedidos nuevos a la vez
- **THEN** el segundo sale al menos 1,1 s después del primero

### Requirement: Perfil de camión
Las rutas y matrices SHALL pedirse con `costing: truck` y `use_tracks: 0.5`, para que el camión considere los caminos rurales. Los puntos intermedios MUST poder marcarse como `through`, sin partir la ruta en piernas.

#### Scenario: Ruta con puntos de paso
- **WHEN** se pide una ruta con `dePaso: true` y cuatro puntos
- **THEN** el segundo y el tercer punto van con `type: 'through'`

### Requirement: Exclusiones dentro de los límites de FOSSGIS
Los cortes SHALL enviarse respetando los límites verificados de FOSSGIS: hasta 100 vértices en total en `exclude_polygons` (25 triángulos, de 4 vértices cada uno), hasta 50 `exclude_locations`, hasta 10 puntos por ruta y hasta 100 celdas por matriz. Los cortes de barro MUST ir primero como `exclude_locations`, y los pins y el sobrante como triángulos (30 m de lado para barro, 60 m para pins), para un total de 75 cortes por pedido.

#### Scenario: 60 cortes de barro y 3 pins
- **WHEN** hay 60 cortes rojos y 3 pins
- **THEN** 50 rojos van como `exclude_locations`, y los 3 pins y los otros 10 rojos como triángulos

#### Scenario: Matriz grande
- **WHEN** se necesitan los tiempos O→D de 14 cargas
- **THEN** se piden en bloques de hasta 10×10 celdas

### Requirement: Sin camino y errores
Una respuesta 400 con `error_code` 154, 170, 171, 442 o 443 SHALL interpretarse como "sin camino". Cualquier otra respuesta no válida, un timeout (`VALHALLA_TIMEOUT_MS`, 8000 ms por defecto) o un fallo de red MUST devolverse como error con un detalle legible.

#### Scenario: Campo aislado por los cortes
- **WHEN** Valhalla responde 400 con `error_code: 442`
- **THEN** el resultado es `{ tipo: 'sin-camino' }`

#### Scenario: Demasiados puntos
- **WHEN** Valhalla responde 400 con `error_code: 150`
- **THEN** el resultado es `{ tipo: 'error' }` con el status y el cuerpo en el detalle

### Requirement: Caché y respaldo congelado
Cada pedido SHALL identificarse por el hash de su endpoint y su cuerpo, y buscarse en orden: en memoria (LRU de 500), en el respaldo `data/valhalla-congelado.json` y, por último, en FOSSGIS. Los errores MUST no guardarse. Con `TRANSITAR_GRABAR=1`, cada respuesta nueva se agrega al respaldo (`pnpm congelar`).

#### Scenario: FOSSGIS caído durante la demo
- **WHEN** FOSSGIS no responde y se pide una ruta de la demo ya grabada
- **THEN** la respuesta sale del respaldo congelado

### Requirement: Cancelación
Un pedido de ruta SHALL poder cancelarse con un `AbortSignal`: si el que lo pidió se fue mientras esperaba turno, MUST no enviarse a FOSSGIS y se lanza un AbortError.

#### Scenario: El usuario cambia de campo
- **WHEN** el navegador cancela `POST /api/ruta` mientras el servidor espera turno
- **THEN** ese pedido no llega a FOSSGIS

### Requirement: Estadísticas de uso
`GET /api/estado` SHALL devolver si se usa Supabase y cuántos pedidos salieron de FOSSGIS, del respaldo y de memoria, y cuántos fallaron.

#### Scenario: Consultar estado
- **WHEN** se hace `GET /api/estado`
- **THEN** la respuesta es `{ supabase, valhalla: { enVivo, respaldo, memoria, errores } }`
