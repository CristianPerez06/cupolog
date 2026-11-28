## MODIFIED Requirements

### Requirement: Horizonte firme y tentativo
La pantalla SHALL mostrar los 7 días del horizonte con los días 1 y 2 como firmes y los días 3 a 7 como tentativos, marcados distinto, y los días fuera de la ventana de la solicitud deshabilitados. Los días dentro de la ventana con 0 cupos (ni confirmados ni sugeridos por el plan sin ediciones) MUST aparecer deshabilitados y no poder elegirse, mostrando igual sus 0 cupos. Al abrir una solicitud, el día elegido MUST ser el primer día con cupos; si el día elegido deja de tener cupos, MUST pasar al primer día con cupos. Las ediciones a mano no cambian qué días tienen cupos.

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

### Requirement: Cupos del día y ranking
Para cada solicitud y día, la pantalla SHALL mostrar los cupos del día (los confirmados más los que sugiere el plan sin ediciones) y el ranking de los lotes del grano: primero los que reciben cupo ese día, después los que pueden cargar pero no reciben cupo, y al final los que no pueden cargar, con el motivo (camino con barro y cuándo vuelve a salir, atraso, sin mercadería o lejos de un camino). Cada lote MUST mostrar los datos que tenemos: clima del día en su celda, estado del camino, tiempo de viaje, km, % de entregas cumplidas, mercadería libre y humedad. Si la solicitud no tiene cupos en ningún día, la vista Por día MUST mostrar solo el motivo por el que no llega a tiempo, sin ranking ni mapa.

#### Scenario: Día de tormenta
- **WHEN** el corredor pasa al día en que el camino del primer lote del ranking tiene barro
- **THEN** ese lote baja al final con "Camino con barro: sale el {día}" y otro lote recibe su cupo

#### Scenario: Solicitud sin cupos
- **WHEN** el corredor abre una solicitud en rojo, sin nada confirmado, cuyos lotes juntan 4 de 6 cupos
- **THEN** todos los días aparecen deshabilitados, ninguno está elegido, y en lugar del ranking y el mapa se ve "Con los lotes que salen a tiempo se juntan 4 de 6 cupos"

### Requirement: Recorrido guiado
En modo demo, la pantalla SHALL ofrecer el recorrido guiado del diseño, que se abre solo la primera vez y con el botón "Recorrido". Al empezar, MUST borrar lo confirmado en la demo y volver al inicio. No MUST afectar al modo vivo. El recorrido MUST pedir solo acciones posibles en la solicitud del guion; no incluye el cambio de día.

#### Scenario: Primera visita
- **WHEN** alguien abre `/` en demo por primera vez
- **THEN** ve la bienvenida del recorrido y, al seguir los pasos, recorre la elección, el reparto, el mapa, un ajuste a mano y la confirmación, sin que ningún paso le pida tocar un día deshabilitado
