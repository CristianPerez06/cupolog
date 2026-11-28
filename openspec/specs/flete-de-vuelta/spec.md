## Purpose
Que el camionero que descargó en el puerto y vuelve vacío a su base vea qué cargas puede levantar en el camino, ordenadas por cuánto le agregan al viaje, teniendo en cuenta el barro del día.

## Requirements

### Requirement: Desvío de una carga
Con A el acopio donde descargó, B su base, O el origen de la carga y D su destino, el desvío SHALL ser `t(A→O) + t(O→D) + t(D→B) − t(A→B)`, en minutos, con los tiempos de la matriz de Valhalla en camión. Se calcula dos veces: sin cortes (desvío base, día seco) y con los cortes del día (desvío de hoy). Si falta algún tiempo, el desvío es null.

#### Scenario: Carga en el camino
- **WHEN** t(A→O)=10, t(O→D)=20, t(D→B)=40 y t(A→B)=60
- **THEN** el desvío es 10 minutos

### Requirement: Estado de una carga
Cada carga SHALL tener un estado:
- `cortado`: no hay desvío de hoy o base, o la pierna O→D tiene 0,3 km o más de rojo en la salida del origen o la entrada al destino. El motivo es "No hay camino sin barro hasta el destino" o "Camino cortado al destino".
- `retirable`: el desvío de hoy no supera 1,5 veces el desvío base, contando un piso de 10 minutos para la base.
- `demora`: en otro caso, con el motivo "Se llega, pero con desvíos por barro".

#### Scenario: Desvío base chico
- **WHEN** el desvío base es 4 min y el de hoy es 14 min
- **THEN** la carga es `retirable` (tope de 15 min por el piso de 10)

#### Scenario: Entrada al campo en rojo
- **WHEN** la entrada al destino de la carga tiene 0,4 km de rojo
- **THEN** la carga es `cortado`, aunque Valhalla encuentre camino

### Requirement: Cortes del día para el flete
Los cortes SHALL calcularse sobre las rutas de un día seco A→B y A→O→D→B de cada carga: primero los pins `cortado` a 80 m o menos de alguna de esas rutas, y después los solapes rojos cortables, priorizando los que suman más metros entre todas las rutas, hasta el tope de cortes por pedido. La salida y la entrada de cada campo MUST no cortarse.

#### Scenario: Tramo rojo que usan varias cargas
- **WHEN** un tramo rojo aparece en las rutas de cinco cargas
- **THEN** se corta antes que un tramo rojo que usa una sola

### Requirement: Pedido de flete
`POST /api/flete` SHALL recibir el `escenario` y devolver el tiempo directo A→B base y de hoy, las cargas con su desvío base, de hoy, estado, km de barro en el acceso y motivo, los cortes y su perímetro. Las cargas MUST ordenarse: primero las retirables, después las con demora y al final las cortadas; dentro de cada grupo, por desvío ascendente. Un escenario inválido MUST responder 400, y un error de Valhalla, 502.

#### Scenario: Tormenta de agosto
- **WHEN** se pide el flete del escenario `2025-08-20`
- **THEN** la lista empieza por las retirables y termina con las cortadas, con su motivo

### Requirement: Caché del flete
El resultado SHALL guardarse en el servidor por escenario y conjunto de pins (ids y tipos), con hasta 30 claves. Un resultado con error MUST descartarse para que el próximo pedido lo reintente.

#### Scenario: Ver el recorrido de una carga
- **WHEN** se pide el recorrido de una carga con el mismo escenario y los mismos pins
- **THEN** se reutilizan los cortes del flete ya calculado, sin recalcularlo

### Requirement: Recorrido de una carga
`POST /api/flete/recorrido` SHALL recibir `escenario` y `cargaId`, y devolver los km, minutos y las piernas del recorrido A→O→D→B con los cortes del día. Si con los cortes no hay camino, MUST devolverse el recorrido de un día seco. Una carga o escenario inválido responde 400, y si Valhalla no responde, 502.

#### Scenario: Entrada al campo cortada
- **WHEN** el recorrido con cortes devuelve "sin camino"
- **THEN** se muestra el recorrido de un día seco

### Requirement: Lista de cargas en pantalla
La pestaña "Flete de vuelta" SHALL mostrar el camión, el puerto donde descargó, la base y el tiempo directo; un resumen "N de M cargas se pueden levantar hoy"; y por cada carga, el productor, el desvío, las toneladas, el detalle, la tarifa en ARS, el origen y el destino, la hora límite y una etiqueta de estado. Al tocar una carga MUST dibujarse su recorrido con los marcadores A, O, D y B, con el desvío en un día seco cuando difiere en un minuto o más. Las cargas no cortadas MUST tener un botón "Me interesa" que se marca y desmarca, sólo en el navegador.

#### Scenario: Elegir una carga
- **WHEN** el usuario toca una carga retirable
- **THEN** el mapa encuadra el recorrido A→O→D→B y la tarjeta muestra "Recorrido A → O → D → B: X min, Y km"

### Requirement: Duración de cada pierna del recorrido
La respuesta de `POST /api/flete/recorrido` SHALL incluir, además de la línea de cada pierna, sus km y minutos, para poder estimar a qué hora pasa el camión por cada tramo.

#### Scenario: Recorrido de una carga
- **WHEN** se pide el recorrido de una carga
- **THEN** la respuesta incluye tres piernas (A→O, O→D y D→B), cada una con su línea, sus km y sus minutos

### Requirement: Alerta de viento en el recorrido de una carga
La alerta de viento del recorrido de una carga SHALL evaluar cada pierna con su carga, encadenando las horas desde la hora de salida: A→O **vacío**, O→D **cargado** y D→B **vacío**. La alerta MUST indicar en qué pierna está el viento cruzado máximo. No cambia el desvío, el estado ni el orden de las cargas.

#### Scenario: Viento fuerte en la vuelta vacía
- **WHEN** el viento cruzado máximo del recorrido es 65 km/h en la pierna D→B
- **THEN** la alerta es `peligro`, porque en esa pierna el camión va vacío, e indica la pierna D→B

#### Scenario: Viento fuerte solo con carga
- **WHEN** el viento cruzado máximo es 65 km/h en la pierna O→D y en las piernas vacías no pasa de 50 km/h
- **THEN** la alerta es `aviso`

### Requirement: Alerta de viento en la tarjeta de la carga
Al elegir una carga, la tarjeta SHALL mostrar junto al recorrido la alerta de viento cuando es `aviso` o `peligro`: el viento cruzado máximo, la hora, la pierna, si el camión va vacío y la próxima ventana de salida.

#### Scenario: Carga con peligro por viento
- **WHEN** el usuario elige una carga cuyo recorrido tiene alerta `peligro`
- **THEN** la tarjeta muestra, en rojo, un aviso como "Viento cruzado de 82 km/h a las 16 h en la vuelta, con el camión vacío. Con menos viento desde las 19 h"
