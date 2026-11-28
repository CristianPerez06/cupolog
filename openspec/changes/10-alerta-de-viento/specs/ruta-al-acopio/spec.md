## ADDED Requirements

### Requirement: Alerta de viento en el veredicto
El veredicto de la ruta SHALL mostrar la alerta de viento de la ruta elegida (la alternativa si la hay, si no la normal), considerando el camión **cargado** y la hora de salida elegida. Cuando el nivel es `aviso` o `peligro`, MUST mostrar debajo de la tabla el viento cruzado máximo, su hora, la dirección y la próxima ventana de salida (o que no hay ventana): `peligro` destacado en rojo y `aviso` en amarillo. La alerta no cambia la elección de la ruta ni el veredicto de barro (verde, amarillo o rojo).

#### Scenario: Aviso de viento con ruta limpia
- **WHEN** la ruta no tiene barro y su viento cruzado máximo, a la hora de salida elegida, es 65 km/h
- **THEN** se ve "Hoy se llega" y, debajo, un aviso amarillo como "Ráfagas de 65 km/h de costado a las 15 h, del SO. Con menos viento desde las 18 h"

#### Scenario: La alerta no cambia la ruta
- **WHEN** la alerta de viento de la ruta es `peligro`
- **THEN** la ruta y la alternativa mostradas son las mismas que sin viento

#### Scenario: Sin viento fuerte
- **WHEN** la alerta de la ruta es `ninguno`
- **THEN** el veredicto no muestra ningún aviso de viento
