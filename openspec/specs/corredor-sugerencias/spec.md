## Purpose
Proponerle al corredor a qué lotes darle los cupos de cada día para cubrir cada solicitud antes de que venza, explicando por qué, y dejarlo ajustar el reparto a mano y confirmarlo, con la pantalla de CupoLog.

## Requirements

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

### Requirement: Cupos
Las reglas y la pantalla SHALL contar en cupos, donde un cupo es un camión de 30 t. Las toneladas MUST mostrarse como dato complementario.

#### Scenario: Solicitud en cupos
- **WHEN** una solicitud es de 180 t y tiene 60 t confirmadas
- **THEN** la pantalla muestra 4 cupos por cubrir y "120 tn pendientes"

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

### Requirement: Entrega parcial no cuenta
Una solicitud SHALL contar como cubierta solo cuando sus asignaciones confirmadas suman todos sus cupos. Este es un supuesto, pendiente de validar con el rubro.

#### Scenario: Parcialmente confirmada
- **WHEN** una solicitud de 4 cupos tiene 3 confirmados
- **THEN** no figura como cubierta y el reparto propone el cupo que falta

### Requirement: Criterios de elección de lotes
Entre los lotes que sirven, el plan SHALL preferir, en este orden: celdas de lluvia distintas de las que ya usa la solicitud, lotes secos si la solicitud vence en el día 3 o antes, los días 1 y 2, mayor probabilidad, productores más confiables y días más tempranos. Si un lote tiene más humedad que la base de su grano, MUST mostrarse la merma estimada.

#### Scenario: Repartir el riesgo
- **WHEN** una solicitud necesita dos lotes y hay candidatos equivalentes en la misma celda y en otra
- **THEN** el segundo lote elegido es el de la otra celda

#### Scenario: Lotes secos para lo urgente
- **WHEN** una solicitud vence el día 2 y hay un lote seco y uno con 17 % de humedad que salen los dos el día 1
- **THEN** se elige el seco

### Requirement: Cupos del día y ranking
Para cada solicitud y día, la pantalla SHALL mostrar los cupos del día (los confirmados más los que sugiere el plan sin ediciones) y el ranking de los lotes del grano: primero los que reciben cupo ese día, después los que pueden cargar pero no reciben cupo, y al final los que no pueden cargar, con el motivo (camino con barro y cuándo vuelve a salir, atraso, sin mercadería o lejos de un camino). Cada lote MUST mostrar los datos que tenemos: clima del día en su celda, estado del camino, tiempo de viaje, km, % de entregas cumplidas, mercadería libre y humedad. Si la solicitud no tiene cupos en ningún día, la vista Por día MUST mostrar solo el motivo por el que no llega a tiempo, sin ranking ni mapa.

#### Scenario: Día de tormenta
- **WHEN** el corredor pasa al día en que el camino del primer lote del ranking tiene barro
- **THEN** ese lote baja al final con "Camino con barro: sale el {día}" y otro lote recibe su cupo

#### Scenario: Solicitud sin cupos
- **WHEN** el corredor abre una solicitud en rojo, sin nada confirmado, cuyos lotes juntan 4 de 6 cupos
- **THEN** todos los días aparecen deshabilitados, ninguno está elegido, y en lugar del ranking y el mapa se ve "Con los lotes que salen a tiempo se juntan 4 de 6 cupos"

### Requirement: Semáforo de solicitudes
Cada solicitud SHALL mostrarse en verde si queda cubierta con los días 1 y 2, con alta confianza (90 % o más) y productores sin atraso, o si ya está cubierta por lo confirmado; en amarillo si se cubre, pero con algún cupo en los días 3 a 7, menos confianza o un productor que se atrasa; y en rojo si no se puede cubrir completa a tiempo. El color MUST verse en el estado del reparto y en el selector de producto del inicio. Los textos del estado MUST ser "Se cubre" (verde), "Se cubre, con menos confianza" (amarillo) y "No llega a tiempo" con el motivo (rojo), sin hablar de días firmes o tentativos.

#### Scenario: Demo inicial
- **WHEN** se abre `/` en modo demo sin nada confirmado
- **THEN** hay al menos una solicitud de cada color

#### Scenario: Texto del amarillo
- **WHEN** una solicitud se cubre con un cupo el día 5
- **THEN** está en amarillo y su estado dice "Se cubre, con menos confianza"

### Requirement: Explicación de cada sugerencia
Cada sugerencia SHALL incluir una frase con el motivo principal y la lista de motivos con datos: probabilidad, lluvia que viene y días de secado, espera hasta que se seque, atraso del productor, humedad y merma, zona distinta, distancia y tiempo de viaje. La sugerencia del día MUST explicar con qué lote empieza el reparto y por qué.

#### Scenario: Antes de la lluvia
- **WHEN** un lote sale el día 1 y el día 2 su celda tiene una mediana de 22 mm y vuelve a salir recién el día 5
- **THEN** la frase es del tipo "Traé a {productor} hoy: mañana llueve 22 mm y su camino tarda 3 días en secarse"

### Requirement: Plan B
Cada sugerencia de baja confianza SHALL mostrar un lote de reemplazo del mismo grano que no esté usado en esa solicitud y que pueda cargar el mismo día de la sugerencia, si existe, para que el cambio no pase el tope de cupos por día. El plan B MUST NOT consumir cupos.

#### Scenario: Reemplazo
- **WHEN** una sugerencia es para el día 4 con 82 % y hay otro lote apto libre ese día
- **THEN** la fila muestra ese lote como plan B, con el día 4 y su probabilidad

### Requirement: Ajustes a mano
El corredor SHALL poder sacarle un cupo a un lote un día (−), que queda libre, y dárselo a otro lote que pueda cargar ese día (+), sin pasar los cupos del día. Los días que no editó MUST recalcularse con lo que dejan las ediciones. "Volver a la sugerencia" MUST descartar las ediciones de la solicitud. Las ediciones no son una simulación: se confirman.

#### Scenario: Cupo libre
- **WHEN** el corredor le saca un cupo a un lote el día 2
- **THEN** el día 2 muestra un cupo libre, el recuadro se marca en rojo y el + de los lotes que pueden cargar ese día queda habilitado

#### Scenario: Sin cupos libres
- **WHEN** el día no tiene cupos libres y el corredor toca + en un lote
- **THEN** no cambia nada y se avisa "No hay cupos libres: quitale uno a otro lote"

#### Scenario: Días siguientes
- **WHEN** el corredor le da al lote A, el día 1, el cupo que el plan le daba el día 3, y A ya no tiene más mercadería
- **THEN** el día 3 se llena con otro lote o queda con un cupo libre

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

### Requirement: Elegir qué repartir
La pantalla SHALL empezar en un inicio donde se eligen el lugar de entrega (los 3 puertos), el comprador y el producto, encadenados. En el reparto, los mismos tres selectores MUST estar arriba, y al cambiar cualquiera, el reparto MUST actualizarse sin volver al inicio. Si se vuelve al inicio desde un reparto ("Cambiar"), MUST poder cerrarse sin elegir de nuevo (con una X, "Cancelar" o Escape) y volver al reparto que estaba.

#### Scenario: Cambiar de comprador
- **WHEN** en el reparto el corredor cambia el comprador
- **THEN** el reparto pasa a la solicitud de ese comprador, con un producto que tenga en ese lugar, sin volver al inicio y conservando las ediciones de la solicitud anterior

#### Scenario: Cancelar el cambio
- **WHEN** desde un reparto el corredor toca "Cambiar", cambia el lugar de entrega y toca la X
- **THEN** vuelve al reparto de antes, con la misma solicitud

### Requirement: Horizonte de 7 días
La pantalla SHALL mostrar los 7 días del horizonte, todos con el mismo aspecto, sin marcarlos como firmes, tentativos o completos. Lo único que MUST distinguir a un día es si está deshabilitado: los días fuera de la ventana de la solicitud y los días dentro de la ventana con 0 cupos (ni confirmados ni sugeridos por el plan sin ediciones) MUST aparecer deshabilitados y no poder elegirse, mostrando igual sus 0 cupos. Al abrir una solicitud, el día elegido MUST ser el primer día con cupos; si el día elegido deja de tener cupos, MUST pasar al primer día con cupos. Las ediciones a mano no cambian qué días tienen cupos.

#### Scenario: Ventana corta
- **WHEN** la solicitud vence el día 3
- **THEN** los días 4 a 7 aparecen deshabilitados como fuera de la ventana

#### Scenario: Días sin cupos
- **WHEN** la ventana de la solicitud va del día 2 al 7 y el plan le da los 10 cupos al día 2
- **THEN** los días 3 a 7 muestran 0 cupos, aparecen deshabilitados y tocarlos no cambia el día elegido

#### Scenario: Primer día con cupos
- **WHEN** el corredor abre una solicitud cuya ventana empieza el día 1 y cuyo primer día con cupos es el día 3
- **THEN** el día elegido es el día 3

#### Scenario: Quitar todos los cupos de un lote
- **WHEN** el corredor le saca con − todos los cupos del día elegido a sus lotes
- **THEN** el día sigue habilitado y elegido, con sus cupos libres

#### Scenario: Sin firme ni tentativo
- **WHEN** el corredor mira la tira de días o la vista Semana de cualquier solicitud
- **THEN** ningún día dice "firme", "tentativo" o "completo" ni aparece rayado, y los días 1 y 2 se ven igual que los días 3 a 7

### Requirement: Vista Semana
La pantalla SHALL tener una vista Semana con los lotes × los 7 días y los cupos de cada uno, que marque los editados y los que no pueden cargar. Tocar un lote MUST abrir la vista por día con ese lote elegido.

#### Scenario: Ir al día
- **WHEN** el corredor toca un lote en la vista Semana
- **THEN** se abre la vista Por día con ese lote elegido y su ruta en el mapa

### Requirement: Mapa de la ruta
La pantalla SHALL mostrar, en un mapa MapLibre, la ruta del lote elegido a su lugar de entrega el día elegido, tramo por tramo con el estado típico (mediana) de ese día, los pines de carga y de entrega, y la lista de tramos con sus km. La ruta MUST salir del cálculo local y aparecer sin esperar a un servicio externo.

#### Scenario: Por qué no sale
- **WHEN** el corredor elige un lote con barro el día de la tormenta
- **THEN** los tramos de tierra con barro de su ruta aparecen en rojo en el mapa y en la lista

### Requirement: Prorrateo deshabilitado
La barra de herramientas SHALL mostrar el selector "Prorrateo / Por puntaje" con "Por puntaje" elegido y "Prorrateo" siempre deshabilitado.

#### Scenario: Tocar Prorrateo
- **WHEN** el corredor toca "Prorrateo"
- **THEN** no cambia nada y se ve que la opción no está disponible

### Requirement: Recorrido guiado
En modo demo, la pantalla SHALL ofrecer el recorrido guiado del diseño, que se abre solo la primera vez y con el botón "Recorrido". Al empezar, MUST borrar lo confirmado en la demo y volver al inicio. No MUST afectar al modo vivo. El recorrido MUST pedir solo acciones posibles en la solicitud del guion; no incluye el cambio de día.

#### Scenario: Primera visita
- **WHEN** alguien abre `/` en demo por primera vez
- **THEN** ve la bienvenida del recorrido y, al seguir los pasos, recorre la elección, el reparto, el mapa, un ajuste a mano y la confirmación, sin que ningún paso le pida tocar un día deshabilitado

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
