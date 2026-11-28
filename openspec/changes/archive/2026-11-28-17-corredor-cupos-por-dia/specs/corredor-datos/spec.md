## MODIFIED Requirements

### Requirement: Modelo del corredor
El sistema SHALL modelar solicitudes (lugar de entrega, comprador, grano, toneladas, ventana `desde`–`hasta` y, opcionalmente, los cupos por día que recibe el comprador), lotes (productor, ubicación, grano, toneladas disponibles, humedad estimada y si está confirmado), asignaciones (solicitud, lote, toneladas, día de retiro, transportista, estado y probabilidad al confirmar), eventos del transportista (`sali`, `llegue`, `me_encaje`, `demorado`, con momento y ubicación opcional) y el historial de entregas por productor (fecha y toneladas prometidas contra las reales). El estado de una asignación MUST ser `planificada`, `en_viaje`, `entregada` o `quitada`. Un cupo SHALL equivaler a un camión de 30 t. Los cupos por día, si están, MUST ser un entero mayor que 0; si no están, la solicitud no tiene tope diario.

#### Scenario: Estado inválido
- **WHEN** se intenta guardar una asignación con estado `cancelada`
- **THEN** el almacén lo rechaza

#### Scenario: Solicitud sin tope
- **WHEN** una solicitud no tiene cupos por día
- **THEN** el reparto no le pone tope diario

### Requirement: Datos de ejemplo
`data/corredor.ts` SHALL tener 8 solicitudes repartidas en los 3 puertos del departamento (San Lorenzo, Pto. Gral. San Martín y Timbúes), con ventanas relativas al día 1 del pronóstico, cupos por día y como mucho una por combinación de lugar de entrega, comprador y grano; 36 lotes repartidos por el departamento (4 sin confirmar); el historial de entregas, los transportistas y la humedad base de cada grano (soja, maíz, trigo y sorgo). Las toneladas de las solicitudes y de los lotes MUST ser múltiplos de 30. Todos los nombres MUST ser genéricos o llevar "(ejemplo)". Cada lote MUST estar a menos de 300 m de un tramo apto para camiones. Los cupos por día de cada solicitud MUST ser menores que sus cupos totales, para que el reparto use más de un día.

#### Scenario: Ventanas en el demo
- **WHEN** se resuelven las solicitudes para el modo demo
- **THEN** sus fechas se cuentan desde el 17/08/2025 como día 1

#### Scenario: Una solicitud por combinación
- **WHEN** se eligen un lugar de entrega, un comprador y un grano
- **THEN** hay como mucho una solicitud que coincide

#### Scenario: Cupos enteros
- **WHEN** se pasan a cupos las toneladas de cualquier solicitud o lote de ejemplo
- **THEN** el resultado es un número entero

#### Scenario: Lotes sobre la red
- **WHEN** se corre el test de los datos con la red de `caminos.geojson`
- **THEN** los 36 lotes enganchan a un tramo apto a menos de 300 m

#### Scenario: Tope menor que la solicitud
- **WHEN** se mira cualquier solicitud de ejemplo
- **THEN** tiene cupos por día, y son menos que sus cupos totales
