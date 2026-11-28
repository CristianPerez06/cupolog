## ADDED Requirements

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
