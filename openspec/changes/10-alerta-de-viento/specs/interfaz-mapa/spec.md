## ADDED Requirements

### Requirement: Hora de salida
El panel SHALL tener un selector "Salgo a las", de 0 a 23 h, que por defecto es la hora actual en Argentina. En los escenarios históricos, la hora se aplica al día del escenario. Cambiar la hora MUST actualizar al instante la alerta de viento de la ruta o del recorrido de la carga elegida, sin volver a calcular la ruta ni el flete.

#### Scenario: Cambiar la hora de salida
- **WHEN** el usuario cambia la hora de salida de 14 a 19 con una ruta en pantalla
- **THEN** la alerta de viento se actualiza sin que aparezca el estado de carga ni se pida una ruta nueva

### Requirement: Viento en el resumen del escenario
El resumen del escenario SHALL mostrar, junto a la lluvia, la ráfaga máxima del día en el departamento, con su hora y la dirección de donde viene, o "Sin datos de viento". El pie MUST aclarar que los umbrales de viento son hipótesis del modelo.

#### Scenario: Tormenta de agosto
- **WHEN** se elige "Tormenta de agosto"
- **THEN** el resumen muestra la ráfaga máxima del 20/08/2025 con su hora y su dirección
