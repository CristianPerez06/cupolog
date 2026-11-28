## Purpose

Advertir a productores y camioneros cuando el viento cruzado sobre su recorrido puede volcar un camión, sobre todo vacío, y sugerir a qué hora conviene salir. Usa el viento por hora de la misma grilla que la lluvia.

## ADDED Requirements

### Requirement: Datos de viento por hora
El sistema SHALL tener, para cada celda de la grilla de lluvia y cada hora, la velocidad media del viento, la ráfaga máxima (las dos en km/h a 10 m) y la dirección de donde viene (en grados meteorológicos). Para `hoy` MUST usarse el pronóstico de Open-Meteo de hoy y mañana, en hora de Argentina, guardado una hora en memoria. Para los escenarios históricos MUST usarse el archivo histórico de Open-Meteo del día del escenario, leído de un archivo estático.

#### Scenario: Viento de hoy en caché
- **WHEN** se piden los datos de viento de hoy dos veces con menos de una hora de diferencia
- **THEN** la segunda vez no se consulta a Open-Meteo

#### Scenario: Tormenta de agosto
- **WHEN** se piden los datos de viento del escenario `2025-08-20`
- **THEN** se devuelven las 24 horas del 20/08/2025 para las 25 celdas

#### Scenario: Open-Meteo no responde
- **WHEN** Open-Meteo devuelve error o no responde
- **THEN** se devuelven los últimos datos guardados o, si no hay ninguno, se indica que no hay datos de viento

### Requirement: Consulta del viento de un escenario
`GET /api/viento?escenario=<id>` SHALL devolver los datos de viento por hora del escenario, y la ráfaga máxima del día en el departamento con su hora y su dirección. Un escenario desconocido MUST responder 400.

#### Scenario: Escenario desconocido
- **WHEN** se hace `GET /api/viento?escenario=2024-01-01`
- **THEN** la respuesta es 400

### Requirement: Viento cruzado sobre una ruta
El viento cruzado en cada segmento de una ruta SHALL calcularse como `ráfaga × |sen(dirección del viento − rumbo del segmento)|`, con la ráfaga de la celda más cercana al segmento en la hora en que el camión pasa por ahí. Esa hora MUST estimarse a partir de la hora de salida, avanzando en proporción a la distancia recorrida sobre la duración de la ruta.

#### Scenario: Viento de frente
- **WHEN** un segmento va hacia el sur y el viento viene del sur con ráfagas de 90 km/h
- **THEN** el viento cruzado en ese segmento es 0 km/h

#### Scenario: Viento de costado
- **WHEN** un segmento va hacia el norte y el viento viene del oeste con ráfagas de 70 km/h
- **THEN** el viento cruzado en ese segmento es 70 km/h

#### Scenario: Viaje que cruza un cambio de hora
- **WHEN** el camión sale a las 13:40 y la ruta dura 40 minutos
- **THEN** la primera parte de la ruta se evalúa con el viento de las 13 h y la última con el de las 14 h

### Requirement: Nivel de alerta
El nivel de alerta de un recorrido SHALL ser `peligro` si en algún segmento el viento cruzado alcanza 80 km/h, `aviso` si alcanza 60 km/h, y `ninguno` en otro caso. Si el camión va vacío, un `aviso` MUST subir a `peligro`. Los umbrales son hipótesis a calibrar, y la interfaz MUST decirlo. La alerta MUST incluir el viento cruzado máximo, su hora, la dirección del viento y los km de la ruta en aviso y en peligro.

#### Scenario: Camión cargado con 65 km/h cruzados
- **WHEN** el viento cruzado máximo de una ruta con el camión cargado es 65 km/h
- **THEN** el nivel es `aviso`

#### Scenario: Camión vacío con 65 km/h cruzados
- **WHEN** el viento cruzado máximo de una ruta con el camión vacío es 65 km/h
- **THEN** el nivel es `peligro`

#### Scenario: Viento suave
- **WHEN** el viento cruzado máximo es 40 km/h
- **THEN** el nivel es `ninguno`

### Requirement: Próxima ventana de salida
Cuando el nivel es `aviso` o `peligro`, el sistema SHALL buscar, hora por hora desde la hora de salida y dentro de los datos disponibles, la primera hora de salida en la que todo el recorrido queda en nivel `ninguno`. Si no hay ninguna, MUST indicarse que no hay ventana en los datos disponibles.

#### Scenario: El viento afloja a la tarde
- **WHEN** el camión vacío sale a las 14 h con peligro, y desde las 18 h todo el recorrido queda por debajo de 60 km/h cruzados
- **THEN** la próxima ventana es las 18 h

#### Scenario: Viento fuerte todo el día
- **WHEN** ninguna hora de salida de los datos disponibles deja el recorrido sin alerta
- **THEN** se indica que no hay ventana

### Requirement: Viento sin bloquear el cálculo
Si no hay datos de viento, la ruta y el flete SHALL calcularse igual, y la alerta MUST indicar que no hay datos en lugar de nivel `ninguno`.

#### Scenario: Sin datos de viento
- **WHEN** no hay datos de viento para el escenario
- **THEN** la ruta se muestra con su veredicto de barro y la tarjeta dice "Sin datos de viento"
