## ADDED Requirements

### Requirement: Pronóstico actualizado en la demo
En modo demo, las sugerencias SHALL calcularse con el pronóstico actualizado de la demo ("Pronóstico peor" o "Pronóstico mejor" en Planificación), mostrando "Pronóstico actualizado (demo)". A diferencia del simulador, no es una hipótesis: Aceptar MUST seguir habilitado.

#### Scenario: Pronóstico peor
- **WHEN** en Planificación se elige "Pronóstico peor" y se vuelve a Sugerencias
- **THEN** las fechas y el semáforo reflejan la lluvia nueva, se ve "Pronóstico actualizado (demo)" y se puede aceptar
