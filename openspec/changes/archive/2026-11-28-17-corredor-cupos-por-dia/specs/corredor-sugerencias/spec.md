## ADDED Requirements

### Requirement: Tope de cupos por día
Si una solicitud tiene cupos por día, el plan SHALL darle, cada día, como mucho ese tope, contando los cupos ya confirmados ese día. El plan MUST llenar los días de la ventana en orden, desde el primero, hasta el tope, con los mejores lotes que pueden cargar ese día según los criterios de elección, y pasar al día siguiente lo que no entra. La pantalla MUST mostrar el tope en el encabezado del reparto.

#### Scenario: Reparte en varios días
- **WHEN** una solicitud de 10 cupos con 3 cupos por día y ventana del día 1 al 7 tiene lotes que salen todos los días
- **THEN** el plan le da 3 cupos el día 1, 3 el día 2, 3 el día 3 y 1 el día 4

#### Scenario: Día con barro
- **WHEN** en el ejemplo anterior ningún lote sale el día 2
- **THEN** el día 2 queda en 0 y el plan le da 3 cupos los días 1, 3 y 4, y 1 el día 5

#### Scenario: Lo confirmado cuenta para el tope
- **WHEN** una solicitud con 3 cupos por día ya tiene 2 cupos confirmados el día 1
- **THEN** el plan le sugiere como mucho 1 cupo más el día 1

#### Scenario: Sin tope
- **WHEN** una solicitud no tiene cupos por día
- **THEN** el plan pone cada lote en el primer día en que puede cargar, como antes del tope

## MODIFIED Requirements

### Requirement: Fecha comprometible
Para cada lote y solicitud, un día SHALL ser comprometible si está dentro de la ventana, el lote sale ese día hacia el destino de la solicitud con una probabilidad igual o mayor al umbral (80 %) y la entrega esperada (ese día más el atraso histórico redondeado del productor) cae dentro de la ventana. El plan MUST proponer cada lote solo en días comprometibles: el primero que tenga lugar bajo el tope de cupos por día de la solicitud.

#### Scenario: Espera a que se seque
- **WHEN** un lote tiene probabilidad 0,1, 0,3 y 0,85 en los días 1, 2 y 3, y la ventana es del día 1 al 5
- **THEN** la fecha propuesta es el día 3

#### Scenario: Productor que se atrasa
- **WHEN** el productor se atrasa 2 días en promedio, el lote sale el día 4 y la solicitud vence el día 5
- **THEN** ese lote no se propone para esa solicitud

#### Scenario: Día lleno
- **WHEN** un lote sale los días 1 y 2, y el día 1 la solicitud ya tiene todos sus cupos por día
- **THEN** el plan puede proponer ese lote el día 2

### Requirement: Prioridad por vencimiento
Las solicitudes SHALL atenderse en orden de vencimiento, todas juntas, aunque la pantalla muestre una por vez. Una solicitud que no se puede cubrir completa a tiempo MUST quedar en rojo, con el motivo, y sin consumir lotes. El motivo MUST distinguir si no alcanzan los lotes que salen a tiempo o si no alcanza el tope de cupos por día hasta el vencimiento. Una solicitud se puede cubrir con varios lotes, y un lote se puede repartir entre varias solicitudes, aunque sean de lugares de entrega distintos.

#### Scenario: No llega completa
- **WHEN** a una solicitud de 6 cupos solo le sirven lotes que suman 4
- **THEN** queda en rojo con "No llega: se juntan 4 de 6 cupos", y esos lotes quedan disponibles para la siguiente

#### Scenario: No entra por el tope
- **WHEN** una solicitud de 10 cupos con 3 cupos por día tiene lotes de sobra, pero solo hay 2 días comprometibles antes del vencimiento
- **THEN** queda en rojo con "Con 3 cupos por día, hasta el vencimiento entran 6 de 10 cupos", y no consume lotes

#### Scenario: Lote repartido
- **WHEN** un lote de 4 cupos cubre los últimos 2 de una solicitud
- **THEN** le quedan 2 cupos libres para otras solicitudes

### Requirement: Plan B
Cada sugerencia de baja confianza SHALL mostrar un lote de reemplazo del mismo grano que no esté usado en esa solicitud y que pueda cargar el mismo día de la sugerencia, si existe, para que el cambio no pase el tope de cupos por día. El plan B MUST NOT consumir cupos.

#### Scenario: Reemplazo
- **WHEN** una sugerencia es para el día 4 con 82 % y hay otro lote apto libre ese día
- **THEN** la fila muestra ese lote como plan B, con el día 4 y su probabilidad

### Requirement: Confirmar el reparto
El corredor SHALL confirmar todo el reparto de una solicitud junto. Si quedan cupos libres, la pantalla MUST avisar antes y pedir "Confirmar igual". El servidor MUST validar que cada lote esté confirmado y sea del mismo grano, que los cupos no superen los libres de cada lote ni lo que falta de la solicitud, que cada día esté dentro de la ventana y del horizonte, y que los cupos de cada día, sumados a los ya confirmados ese día, no superen los cupos por día de la solicitud; y MUST guardar todas las asignaciones o ninguna, con la probabilidad de ese momento.

#### Scenario: Confirmar
- **WHEN** el corredor confirma el reparto de una solicitud
- **THEN** se crea una asignación `planificada` por lote y día, los cupos se descuentan de los lotes para las demás solicitudes y se ve "Plan confirmado" con el cronograma de cada productor

#### Scenario: Cupos de más
- **WHEN** se intenta confirmar 3 cupos de un lote al que le quedan 2
- **THEN** la API responde 409 con un error y no se guarda ninguna asignación del reparto

#### Scenario: Pasa el tope del día
- **WHEN** una solicitud tiene 3 cupos por día y se intenta confirmar 4 cupos el día 2
- **THEN** la API responde 409 con un error y no se guarda ninguna asignación del reparto
