## Purpose
Proponer al corredor qué lotes traer qué día para cubrir cada solicitud antes de que venza, explicando por qué, y dejarlo aceptar, rechazar, editar y simular escenarios sin tocar lo comprometido.

## ADDED Requirements

### Requirement: Fecha comprometible
Para cada lote y solicitud, la fecha propuesta SHALL ser el primer día dentro de la ventana en que el lote sale con una probabilidad igual o mayor al umbral (80 % por defecto, ajustable), y la entrega esperada (ese día más el atraso histórico redondeado del productor) MUST caer dentro de la ventana. Esa es la fecha que queda fija al aceptar.

#### Scenario: Espera a que se seque
- **WHEN** un lote tiene probabilidad 0,1, 0,3 y 0,85 en los días 1, 2 y 3, y la ventana es del día 1 al 5
- **THEN** la fecha propuesta es el día 3

#### Scenario: Productor que se atrasa
- **WHEN** el productor se atrasa 2 días en promedio, el lote sale el día 4 y la solicitud vence el día 5
- **THEN** ese lote no se propone para esa solicitud

### Requirement: Prioridad por vencimiento
Las solicitudes SHALL atenderse en orden de vencimiento. Una solicitud que no se puede cubrir completa con los lotes disponibles a tiempo MUST quedar en rojo, con el motivo, y sin consumir lotes, para que sigan disponibles para las siguientes. Una solicitud se puede cubrir con varios lotes, y un lote se puede repartir entre varias solicitudes.

#### Scenario: No llega completa
- **WHEN** a una solicitud de 200 t solo le sirven lotes que suman 140 t
- **THEN** queda en rojo con "Con los lotes que salen a tiempo se juntan 140 de 200 t", y esos lotes quedan disponibles para la siguiente

#### Scenario: Lote repartido
- **WHEN** un lote de 100 t cubre las últimas 40 t de una solicitud
- **THEN** le quedan 60 t libres para otras solicitudes

### Requirement: Entrega parcial no cuenta
Una solicitud SHALL contar como cubierta solo cuando sus asignaciones aceptadas suman todas sus toneladas. Este es un supuesto, pendiente de validar con el rubro.

#### Scenario: Parcialmente aceptada
- **WHEN** una solicitud de 120 t tiene 80 t aceptadas
- **THEN** no figura como cubierta y las sugerencias proponen las 40 t que faltan

### Requirement: Criterios de elección de lotes
Entre los lotes que sirven, el plan SHALL preferir, en este orden: celdas de lluvia distintas de las que ya usa la solicitud, lotes secos si la solicitud vence en el día 3 o antes, días firmes, mayor probabilidad, productores más confiables y días más tempranos. Si un lote tiene más humedad que la base de su grano, MUST mostrarse la merma estimada.

#### Scenario: Repartir el riesgo
- **WHEN** una solicitud necesita dos lotes y hay candidatos equivalentes en la misma celda y en otra
- **THEN** el segundo lote elegido es el de la otra celda

#### Scenario: Lotes secos para lo urgente
- **WHEN** una solicitud vence el día 2 y hay un lote seco y uno con 17 % de humedad que salen los dos el día 1
- **THEN** se elige el seco

### Requirement: Semáforo de solicitudes
Cada solicitud SHALL mostrarse en verde si queda cubierta con días firmes (1 y 2), con alta confianza (90 % o más) y productores sin atraso, o si ya está cubierta por lo aceptado; en amarillo si se cubre, pero con algún día tentativo (3 a 7), menos confianza, un productor que se atrasa o un lote fijado a mano; y en rojo si no se puede cubrir completa a tiempo.

#### Scenario: Demo inicial
- **WHEN** se abre `/corredor` en modo demo sin nada aceptado
- **THEN** hay al menos una solicitud de cada color

### Requirement: Explicación de cada sugerencia
Cada sugerencia SHALL incluir una frase con el motivo principal y la lista de motivos con datos: probabilidad, lluvia que viene y días de secado, espera hasta que se seque, atraso del productor, humedad y merma, zona distinta y tiempo de viaje.

#### Scenario: Antes de la lluvia
- **WHEN** un lote sale el día 1 y el día 2 su celda tiene una mediana de 22 mm y vuelve a salir recién el día 5
- **THEN** la frase es del tipo "Traé a {productor} hoy: mañana llueve 22 mm y su camino tarda 3 días en secarse"

### Requirement: Plan B
Cada sugerencia de baja confianza SHALL mostrar un lote de reemplazo del mismo grano que no esté usado en esa solicitud, si existe. El plan B MUST NOT consumir toneladas.

#### Scenario: Reemplazo
- **WHEN** una sugerencia es para el día 4 con 82 % y hay otro lote apto libre
- **THEN** la sugerencia muestra ese lote como plan B, con su día y su probabilidad

### Requirement: Aceptar, rechazar y editar
El corredor SHALL poder aceptar una sugerencia tal cual o editada (toneladas, día dentro de la ventana o lote del mismo grano), y rechazarla para que el plan se recalcule sin ese lote para esa solicitud. Al aceptar, el servidor MUST validar que el lote esté confirmado y sea del mismo grano, que las toneladas no superen las libres del lote ni lo que falta de la solicitud, y que el día esté dentro de la ventana y del horizonte. Lo aceptado pasa a Planificación con la fecha fija y la probabilidad de ese momento.

#### Scenario: Aceptar
- **WHEN** el corredor acepta una sugerencia
- **THEN** se crea una asignación `planificada`, las toneladas del lote se descuentan de las sugerencias y la asignación aparece en Planificación

#### Scenario: Toneladas de más
- **WHEN** se intenta aceptar 80 t de un lote al que le quedan 50 t libres
- **THEN** la API responde 409 con un error y no se guarda nada

#### Scenario: Rechazar
- **WHEN** el corredor rechaza la sugerencia de un lote para una solicitud
- **THEN** el plan de esa solicitud se recalcula sin ese lote, y el lote puede seguir apareciendo en otras

### Requirement: Simulador "¿y si…?"
La pantalla SHALL permitir sumar lluvia a un día (en todo el departamento o en una celda) y fijar la fecha de un lote, y recalcular el semáforo y las fechas con esos cambios, sin modificar las asignaciones aceptadas. Mientras hay una simulación activa, MUST verse como tal y no se puede aceptar.

#### Scenario: Más lluvia
- **WHEN** en el demo se suman 30 mm al día 2 en todo el departamento
- **THEN** cambia el color de al menos una solicitud o la fecha de al menos una sugerencia, y lo planificado queda igual

### Requirement: Horizonte firme y tentativo
La pantalla SHALL mostrar los 7 días del horizonte con los días 1 y 2 como firmes y los días 3 a 7 como tentativos, marcados distinto, y la fuente del pronóstico (demo congelado, ensamble en vivo o sin ensamble).

#### Scenario: Sin ensamble
- **WHEN** el pronóstico vivo viene con `fuente: "sin-ensamble"`
- **THEN** la pantalla avisa que las probabilidades salen de un solo escenario

### Requirement: Mapa de apoyo
La pantalla SHALL tener un mapa secundario con los lotes coloreados según su probabilidad en el día elegido, los caminos según el estado típico (mediana) de ese día y el destino. Al elegir un lote, MUST poder verse su fila de probabilidades y pedir su ruta al destino.

#### Scenario: Por qué no sale
- **WHEN** el corredor elige el día 3 en el mapa durante la tormenta
- **THEN** los lotes con caminos de tierra en rojo aparecen en rojo
