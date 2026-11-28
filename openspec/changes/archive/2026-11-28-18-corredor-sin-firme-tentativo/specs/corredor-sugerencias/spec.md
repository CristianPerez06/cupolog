## RENAMED Requirements

- FROM: `### Requirement: Horizonte firme y tentativo`
- TO: `### Requirement: Horizonte de 7 días`

## MODIFIED Requirements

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

### Requirement: Semáforo de solicitudes
Cada solicitud SHALL mostrarse en verde si queda cubierta con los días 1 y 2, con alta confianza (90 % o más) y productores sin atraso, o si ya está cubierta por lo confirmado; en amarillo si se cubre, pero con algún cupo en los días 3 a 7, menos confianza o un productor que se atrasa; y en rojo si no se puede cubrir completa a tiempo. El color MUST verse en el estado del reparto y en el selector de producto del inicio. Los textos del estado MUST ser "Se cubre" (verde), "Se cubre, con menos confianza" (amarillo) y "No llega a tiempo" con el motivo (rojo), sin hablar de días firmes o tentativos.

#### Scenario: Demo inicial
- **WHEN** se abre `/` en modo demo sin nada confirmado
- **THEN** hay al menos una solicitud de cada color

#### Scenario: Texto del amarillo
- **WHEN** una solicitud se cubre con un cupo el día 5
- **THEN** está en amarillo y su estado dice "Se cubre, con menos confianza"

### Requirement: Criterios de elección de lotes
Entre los lotes que sirven, el plan SHALL preferir, en este orden: celdas de lluvia distintas de las que ya usa la solicitud, lotes secos si la solicitud vence en el día 3 o antes, los días 1 y 2, mayor probabilidad, productores más confiables y días más tempranos. Si un lote tiene más humedad que la base de su grano, MUST mostrarse la merma estimada.

#### Scenario: Repartir el riesgo
- **WHEN** una solicitud necesita dos lotes y hay candidatos equivalentes en la misma celda y en otra
- **THEN** el segundo lote elegido es el de la otra celda

#### Scenario: Lotes secos para lo urgente
- **WHEN** una solicitud vence el día 2 y hay un lote seco y uno con 17 % de humedad que salen los dos el día 1
- **THEN** se elige el seco
