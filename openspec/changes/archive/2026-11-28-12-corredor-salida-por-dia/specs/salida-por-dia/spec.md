## Purpose
Calcular, para cada lote, cada lugar de entrega y cada uno de los próximos 7 días, la probabilidad de llegar sin barro, el barro típico, la distancia y el tiempo de viaje, y el camino para dibujarlo, usando la red de caminos local y el pronóstico por escenarios.

## ADDED Requirements

### Requirement: Dijkstra desde el destino
El cálculo SHALL correr un Dijkstra de un origen a todos sobre la red de `caminos.geojson`, desde el destino y con los mismos pesos por estado y superficie que la ruta de menos barro del productor, y leer de ahí el barro hasta cada lote. MUST correrse a lo sumo una vez por destino y combinación distinta de estados de la red (día y escenario), y nunca una vez por lote.

#### Scenario: Mismo barro que la ruta del productor
- **WHEN** se compara el barro hasta un lote leído de la corrida desde el destino con el `barroM` de `caminoConMenosBarro` desde ese lote, con los mismos estados
- **THEN** los dos valores coinciden (con menos de 1 m de diferencia)

#### Scenario: Escenarios iguales comparten corrida
- **WHEN** dos escenarios del mismo día dejan todas las celdas en el mismo estado para consolidado y tierra
- **THEN** se hace una sola corrida para los dos

### Requirement: Sale sin barro
Un lote SHALL contar como que sale un día en un escenario si el camino de menos barro hasta el destino tiene menos de 300 m de barro, la misma tolerancia que el acceso cortado del flete. La probabilidad del día MUST ser la proporción de escenarios en que sale.

#### Scenario: Camino seco
- **WHEN** todos los escenarios del día dejan en verde los tramos entre el lote y el destino
- **THEN** la probabilidad del lote ese día es 1

#### Scenario: Acceso embarrado corto
- **WHEN** el único tramo en rojo del camino tiene 200 m
- **THEN** el lote sale en ese escenario

### Requirement: Tabla lote × día
`tablaSalida()` SHALL devolver, para un destino, para cada lote y cada día del 1 al 7, la fecha, la probabilidad, el barro mediano en metros, la mediana del largo del camino y la mediana de los minutos de viaje entre los escenarios en que sale (null si no sale en ninguno), junto con la cantidad de escenarios, la fuente del pronóstico y la tolerancia usada.

#### Scenario: Lote lejos de un camino
- **WHEN** un lote está a más de 300 m de cualquier tramo apto para camiones
- **THEN** queda con `enRed: false` y probabilidad 0 los 7 días

#### Scenario: Otro destino
- **WHEN** se arma la tabla de los mismos lotes hacia `puerto-timbues` en lugar de `puerto-sl`
- **THEN** se hace otra corrida por día y escenario desde ese destino y los minutos y el largo cambian para los lotes más cerca de uno que del otro

### Requirement: Camino de un lote para dibujar
`caminoDelLote()` SHALL devolver el camino de menos barro de un lote a un destino con los estados de la mediana de un día, tramo por tramo y en orden, con el nombre, la clase, el estado, el largo y las coordenadas de cada tramo, sin llamar a Valhalla. Su barro MUST coincidir con el que da la corrida desde el destino para ese lote.

#### Scenario: Ruta con barro
- **WHEN** se pide el camino de un lote el día en que su camino de tierra está en rojo
- **THEN** los tramos en rojo vienen con estado `rojo` y la suma de sus largos es el barro de ese lote

### Requirement: Pins en el cálculo
Los pins de los usuarios SHALL afectar el estado de los tramos todos los días, igual que en la app del productor.

#### Scenario: Camino cortado
- **WHEN** hay un pin `cortado` sobre el único camino de un lote al destino
- **THEN** la probabilidad de ese lote baja en todos los días en que ese camino no tiene alternativa

### Requirement: Sin cambios en la ruta del productor
Exportar y reorganizar piezas de `lib/salida.ts` MUST NOT cambiar el resultado de `caminoConMenosBarro`.

#### Scenario: Tests del productor
- **WHEN** se corren los tests existentes después del cambio
- **THEN** pasan todos sin modificarlos
