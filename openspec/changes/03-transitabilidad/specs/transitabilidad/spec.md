## Purpose
Clasificar cada tramo de camino como verde (transitable), amarillo (regular) o rojo (barro, no transitable para un camión) a partir de la lluvia reciente, la superficie del camino y los reportes de los usuarios.

## ADDED Requirements

### Requirement: Índice de lluvia
El índice de lluvia de un tramo SHALL calcularse con la lluvia de su celda como `I = 1,0 × hoy + 0,6 × ayer + 0,35 × anteayer`, en mm. Los valores faltantes MUST contarse como 0, y un tramo cuya celda no tiene datos MUST tratarse como seco.

#### Scenario: Lluvia de tres días
- **WHEN** la celda tiene `[10, 20, 30]` (anteayer, ayer, hoy)
- **THEN** el índice es 30 + 12 + 3,5 = 45,5 mm

#### Scenario: Celda sin datos
- **WHEN** la lluvia no trae la celda del tramo
- **THEN** el tramo se evalúa con `[0, 0, 0]`

### Requirement: Umbrales por clase
El estado por lluvia SHALL ser rojo si `I ≥ rojo`, amarillo si `I ≥ amarillo`, y verde en otro caso, con estos umbrales: tierra, amarillo 10 y rojo 25; consolidado, amarillo 25 y rojo 50; pavimento nunca cambia de verde. Los umbrales son hipótesis del modelo, a calibrar con los reportes, y la interfaz MUST decirlo.

#### Scenario: Tierra después de una tormenta
- **WHEN** un tramo de tierra tiene índice 30
- **THEN** su estado es rojo

#### Scenario: Ripio con la misma lluvia
- **WHEN** un tramo consolidado tiene índice 30
- **THEN** su estado es amarillo

#### Scenario: Asfalto
- **WHEN** un tramo de pavimento tiene cualquier índice
- **THEN** su estado es verde

### Requirement: Efecto de los reportes en el estado
Cada pin SHALL asignarse al tramo más cercano si está a 50 m o menos. Un pin `cortado` MUST poner su tramo en rojo sin importar la lluvia; un pin `barro` MUST ponerlo como mínimo en amarillo. Si un tramo tiene pins de los dos tipos, gana `cortado`.

#### Scenario: Pin cortado en día seco
- **WHEN** hay un pin `cortado` a 20 m de un tramo de tierra y no llovió
- **THEN** ese tramo está en rojo

#### Scenario: Pin barro sobre un tramo ya rojo
- **WHEN** hay un pin `barro` sobre un tramo que por lluvia está en rojo
- **THEN** el tramo sigue en rojo

#### Scenario: Pin lejos de todo camino
- **WHEN** un pin está a más de 50 m del tramo más cercano
- **THEN** no cambia el estado de ningún tramo

### Requirement: Mismo cálculo en cliente y servidor
El cálculo de estados SHALL ser el mismo en el navegador (para pintar el mapa) y en el servidor (para rutear y calcular el flete), con la misma red, la misma lluvia del escenario y los mismos pins.

#### Scenario: Cambio de escenario
- **WHEN** el usuario cambia de escenario
- **THEN** el mapa se repinta con los estados del nuevo escenario y la ruta o el flete se recalculan con esos mismos estados

### Requirement: Resumen de km por estado
La interfaz SHALL mostrar los km de caminos no pavimentados en verde, amarillo y rojo para el escenario actual, como barra proporcional y como leyenda con km redondeados.

#### Scenario: Tormenta de agosto
- **WHEN** se elige "Tormenta de agosto"
- **THEN** la barra muestra casi toda la tierra en rojo
