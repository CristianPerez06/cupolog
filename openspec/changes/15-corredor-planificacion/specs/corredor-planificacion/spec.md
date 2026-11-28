## Purpose
Seguir lo que el corredor aceptó, con fecha fija y estado, actualizado por el clima y los eventos del transportista, con avisos y errores que el corredor resuelve a mano, y los indicadores del plan.

## ADDED Requirements

### Requirement: Solo lo aceptado
La pantalla Planificación SHALL listar solo las asignaciones aceptadas del modo, cada una con su fecha de retiro fija, sus toneladas, su lote y productor, su solicitud, su transportista, su estado, la probabilidad al aceptar y la actual. Las quitadas MUST listarse aparte, como historial.

#### Scenario: Después de aceptar
- **WHEN** el corredor acepta una sugerencia en Sugerencias y abre Planificación
- **THEN** la asignación aparece como `planificada` con el día que tenía la sugerencia

### Requirement: Eventos del transportista
El sistema SHALL registrar los eventos `sali`, `llegue`, `me_encaje` y `demorado` de una asignación, con el momento y la ubicación opcional, y actualizar su estado: `sali` lleva de `planificada` a `en_viaje`, `llegue` lleva a `entregada`, y `me_encaje` deja la asignación `en_viaje`. Un evento sobre una asignación `entregada` o `quitada` MUST rechazarse. En la demo, los eventos se simulan con botones.

#### Scenario: Salí y llegué
- **WHEN** se registran `sali` y después `llegue` sobre una asignación planificada
- **THEN** pasa a `en_viaje` y después a `entregada`

#### Scenario: Evento sobre una quitada
- **WHEN** se registra `sali` sobre una asignación quitada
- **THEN** la API responde 409 y el estado no cambia

### Requirement: Alertas por clima y por eventos
Cada asignación activa SHALL evaluarse con el pronóstico actual y sus eventos. Los **warnings** son: la confianza bajó (más de 10 puntos o por debajo del umbral), lluvia durante el viaje (2 mm o más de mediana en la celda del lote o del destino, solo como aviso) y demora avisada. Los **errores** son: camino cortado (probabilidad del día por debajo de 20 %), transportista encajado y que ya no llega a la ventana.

#### Scenario: Me encajé
- **WHEN** se registra `me_encaje` sobre una asignación en viaje
- **THEN** la asignación muestra un error "se encajó" hasta que llegue un `sali` o un `llegue`

#### Scenario: Pronóstico peor
- **WHEN** en la demo se elige "Pronóstico peor" con una asignación planificada para un día que se moja
- **THEN** esa asignación pasa a warning o error y muestra la probabilidad nueva

#### Scenario: Demorado fuera de la ventana
- **WHEN** una asignación del día 3 de una solicitud que vence el día 3 recibe `demorado`
- **THEN** muestra el error "Ya no llega a la ventana"

### Requirement: Cambios siempre manuales
El sistema MUST NOT quitar, reprogramar ni reemplazar una asignación por su cuenta, aunque tenga errores: solo avisa y sugiere quitarla.

#### Scenario: Error sin acción
- **WHEN** una asignación queda con el error de camino cortado
- **THEN** sigue `planificada` con sus toneladas hasta que el corredor la quite

### Requirement: Quitar una asignación
El corredor SHALL poder quitar una asignación que no esté entregada. Queda `quitada`, sus toneladas vuelven a estar libres y el lote MUST volver a aparecer como opción en Sugerencias.

#### Scenario: El lote vuelve
- **WHEN** el corredor quita una asignación y abre Sugerencias
- **THEN** el lote vuelve a tener esas toneladas libres y puede aparecer en las sugerencias

#### Scenario: Entregada
- **WHEN** se intenta quitar una asignación entregada
- **THEN** la API responde 409

### Requirement: Indicadores
La pantalla SHALL mostrar: solicitudes cubiertas a tiempo (cantidad y toneladas, sin contar las parciales, que es un supuesto), toneladas planificadas por día contra lo que piden las ventanas en los 7 días, solicitudes en riesgo y la confiabilidad de cada productor con lotes en el plan (atraso medio y cumplimiento).

#### Scenario: Cubierta completa
- **WHEN** las asignaciones activas de una solicitud de 120 t suman 120 t y ninguna está fuera de la ventana
- **THEN** cuenta como cubierta a tiempo

### Requirement: Actualización del pronóstico
En vivo, la pantalla SHALL volver a evaluar las asignaciones cada 60 s y al recuperar el foco. En la demo, "Pronóstico peor", "Pronóstico mejor" y "Reiniciar demo" MUST cambiar el pronóstico de las dos pantallas (o volver a empezar), y solo están disponibles en el modo demo.

#### Scenario: Reiniciar demo
- **WHEN** se elige "Reiniciar demo"
- **THEN** no quedan asignaciones ni eventos del modo demo y el pronóstico vuelve al congelado, sin tocar el modo vivo
