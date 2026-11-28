## Purpose
Responder "¿llego hoy al acopio?": calcular la ruta en camión desde un campo hasta un acopio o puerto, medir cuánto barro tiene y, si pasa por barro o por un camino reportado como cortado, buscar la alternativa con menos barro.

## Requirements

### Requirement: Pedido de ruta
`POST /api/ruta` SHALL recibir `escenario`, `origen: { lat, lng }` y `acopioId`, y calcular la ruta con la lluvia del escenario y los pins actuales. Si el escenario o el acopio no existen, o el origen no tiene coordenadas numéricas, MUST responder 400 con `{ tipo: 'error', detalle: 'Pedido inválido' }`. Un error de Valhalla MUST responder 502 con el detalle.

#### Scenario: Acopio desconocido
- **WHEN** se envía `acopioId: 'no-existe'`
- **THEN** la respuesta es 400 con `detalle: 'Pedido inválido'`

#### Scenario: Pedido cancelado
- **WHEN** el navegador cancela el pedido antes de que termine
- **THEN** el servidor deja de calcular y responde 499 sin cuerpo

### Requirement: Medición del barro de una ruta
El barro de una ruta SHALL medirse sumando los metros en que recorre tramos en rojo (a 15 m o menos, en corridas de 60 m o más) y, aparte, los km en amarillo. Un tramo de tierra que corre paralelo a un camino pavimentado que la ruta ya está recorriendo MUST no contarse como barro (colectoras de tierra junto a rutas nacionales).

#### Scenario: Colectora junto a la ruta nacional
- **WHEN** la ruta va por el asfalto de una ruta nacional y a 10 m corre una colectora de tierra en rojo
- **THEN** esos metros no se cuentan como barro

### Requirement: Salida del campo y llegada al acopio
La salida del campo SHALL ser el pedazo de ruta desde el origen hasta el primer cruce de la red (a más de 25 m del punto), y la llegada, desde el último cruce hasta el destino; sin cruces, 400 m (o media ruta, si es más corta). El barro de la salida y la llegada MUST informarse aparte (`rojoExtremoKm`) y nunca cortarse, porque Valhalla engancha el punto a ese tramo y cortarlo deja al campo sin camino. Los cortes MUST quedar a más de 60 m de esos extremos.

#### Scenario: Campo sobre un camino de tierra largo
- **WHEN** el campo está sobre un camino de tierra en rojo de 5 km, con un cruce a 300 m
- **THEN** solo esos 300 m cuentan como salida, y el resto del camino se puede cortar para buscar otra salida

### Requirement: Búsqueda de alternativa por cortes
Si la ruta normal pasa por barro cortable o a 150 m o menos de un pin `cortado`, el sistema SHALL cortar esos lugares (primero los pins, proyectados sobre la ruta; después los solapes rojos más largos, uno cada ~900 m en los largos, sin repetir a menos de 100 m de otro corte), pedir otra ruta y repetir, hasta 8 vueltas. Si un lote de cortes deja al campo sin camino, MUST reintentarse con la mitad de los cortes rojos del lote, y un único corte que aísla al campo se marca como inevitable y no se vuelve a probar.

#### Scenario: Alternativa sin barro
- **WHEN** la ruta normal pasa por 5,2 km de rojo y hay un camino de asfalto unos minutos más largo
- **THEN** tras cortar el barro, la alternativa va por el asfalto sin barro

#### Scenario: Corte que aísla el campo
- **WHEN** un lote de 10 cortes devuelve "sin camino"
- **THEN** se reintenta con 5 de ellos, más los pins del lote

### Requirement: Camino con menos barro sobre la red local
Si después de la búsqueda por cortes la mejor ruta todavía tiene más de 0,3 km de barro (o pasa por un pin), el sistema SHALL calcular con Dijkstra, sobre la red sin tramos prohibidos para camiones, el camino con menos barro (un metro en rojo pesa 20, en amarillo 2, de asfalto 0,6 y de otro camino seco 1). Si ese camino tiene al menos 0,1 km menos de barro, MUST pedirse a Valhalla una ruta que pase por hasta 8 puntos de paso sobre él (primero los de tierra), y repetir la búsqueda por cortes sin cortar a menos de 30 m de ese camino.

#### Scenario: Búsqueda por cortes atascada
- **WHEN** los cortes mandan la ruta de un camino de tierra a otro y quedan 3 km de barro
- **THEN** se prueba el camino local con menos barro y, si Valhalla lo sigue con menos barro, gana ese

### Requirement: Elección del resultado
De todas las rutas vistas, el sistema SHALL quedarse con la de menor puntaje, donde puntaje = km rojos + km rojos en los extremos + 1000 si pasa por un pin `cortado`. Una candidata MUST mejorar en más de 0,05 para reemplazar a la anterior. El resultado incluye la ruta normal, la alternativa (null si la normal ya era la mejor), los minutos y km extra, si la normal pasa por un pin, los cortes usados, su perímetro y la cantidad de vueltas a Valhalla.

#### Scenario: Sin camino limpio
- **WHEN** la mejor ruta todavía tiene más de 0,2 km de rojo o pasa por un pin `cortado`
- **THEN** `sinCaminoLimpio` es true

#### Scenario: Ruta normal limpia
- **WHEN** la ruta normal no pasa por rojo ni por pins
- **THEN** `alternativa` es null y `extraMin` es 0

### Requirement: Veredicto en pantalla
La interfaz SHALL mostrar uno de estos veredictos:
- verde, "Hoy se llega": la ruta de siempre está transitable;
- amarillo, "Se llega, con desvío: +N min": nombra el barro y el pin que se esquivan;
- rojo, "No se llega hoy sin pasar por barro": km de rojo de la ruta con menos barro, contra los de la normal;
- rojo, "No hay camino": Valhalla no encuentra cómo llegar en camión.

Debajo MUST ir una tabla de tiempo, km y barro de la ruta de siempre (tachada si hay alternativa) y de la alternativa, un aviso si hay más de 0,1 km en amarillo, un aviso si la salida del campo tiene 0,3 km de barro o más, y la cantidad de cortes y vueltas usados.

#### Scenario: Demo realista en la tormenta
- **WHEN** se elige "Tormenta de agosto" con el campo de la demo realista
- **THEN** se ve "No se llega hoy sin pasar por barro", con 2,8 km en la ruta con menos barro y 5,8 km en la normal

### Requirement: Registro en desarrollo
Fuera de producción, cada pedido de ruta SHALL agregarse como una línea en `.data/rutas.jsonl`, con escenario, origen, acopio, tipo de resultado, minutos y barro de la normal y la alternativa, vueltas y cortes, para poder reproducirlo.

#### Scenario: Pedido en pnpm dev
- **WHEN** se calcula una ruta con `pnpm dev`
- **THEN** se agrega una línea JSON a `.data/rutas.jsonl`

### Requirement: Alerta de viento en el veredicto
El veredicto de la ruta SHALL mostrar la alerta de viento de la ruta elegida (la alternativa si la hay, si no la normal), considerando el camión **cargado** y la hora de salida elegida. Cuando el nivel es `aviso` o `peligro`, MUST mostrar debajo de la tabla el viento cruzado máximo, su hora, la dirección y la próxima ventana de salida (o que no hay ventana): `peligro` destacado en rojo y `aviso` en amarillo. La alerta no cambia la elección de la ruta ni el veredicto de barro (verde, amarillo o rojo).

#### Scenario: Aviso de viento con ruta limpia
- **WHEN** la ruta no tiene barro y su viento cruzado máximo, a la hora de salida elegida, es 65 km/h
- **THEN** se ve "Hoy se llega" y, debajo, un aviso amarillo como "Ráfagas de 65 km/h de costado a las 15 h, del SO. Con menos viento desde las 18 h"

#### Scenario: La alerta no cambia la ruta
- **WHEN** la alerta de viento de la ruta es `peligro`
- **THEN** la ruta y la alternativa mostradas son las mismas que sin viento

#### Scenario: Sin viento fuerte
- **WHEN** la alerta de la ruta es `ninguno`
- **THEN** el veredicto no muestra ningún aviso de viento
